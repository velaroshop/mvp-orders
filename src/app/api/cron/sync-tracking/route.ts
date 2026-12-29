import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { getHelpshipCredentials } from "@/lib/helpship-credentials";
import { HelpshipClient } from "@/lib/helpship";
import { recalcCustomerLoyalty } from "@/lib/loyalty";

// Helpship answers for ~40 orders per call, so a run is short; maxDuration stays as a safety margin
export const maxDuration = 300;

const PAGE_SIZE = 1000;
const CONCURRENCY = 5; // batch calls at once (each covers ~40 orders)
const CHUNK_SIZE = 100; // orders per round; also the size of the "checked" update, kept small for the URL length
// No new round starts after this, so the run ends before maxDuration; the orders left are the first ones next time
const TIME_BUDGET_MS = 250_000;

// Statusuri finale — nu se mai schimbă, nu are rost să re-sincronizăm
const FINAL_STATUSES = ["Returned", "Delivered", "Cancelled"];

// Velaro: organizația veche, dinainte de sincronizare; comenzile ei nu se mai actualizează
const EXCLUDED_ORG_IDS = ["70b85f98-b22c-40bb-a368-68985baf7e73"];

/**
 * Cron job pentru sincronizarea tracking status din Helpship
 * Rulează de 5 ori pe zi: 03, 09, 13, 17 și 21 UTC (vezi vercel.json)
 * Procesează comenzile cu helpship_order_id din ultimele 6 luni, fără status final și neanulate la noi, pentru toate organizațiile în afară de cele excluse.
 * Începe cu cele verificate cel mai demult (tracking_checked_at, migrația 120), deci o rulare oprită de limita de timp continuă data viitoare.
 */
type SyncOrder = { id: string; helpship_order_id: string | null; organization_id: string; tracking_status: string | null; customer_id: string | null };

export async function GET(request: NextRequest) {
  const startedAt = Date.now();
  try {
    // Verificare autorizare cron job (Vercel trimite header Authorization: Bearer <CRON_SECRET>)
    const authHeader = request.headers.get("authorization");
    const cronSecret = process.env.CRON_SECRET;

    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Extindem lookback la 6 luni pentru a acoperi retururi istorice (necesar pentru harta retururi)
    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - 6);
    const cutoffDate = cutoff.toISOString();

    console.log(`[Cron Tracking] Starting tracking sync for orders since ${cutoffDate}`);

    // Găsește comenzile cu helpship_order_id din ultimele 6 luni (exclusiv testing/queue/anulate la noi) care nu au status final.
    // Paginat: o singură interogare returnează cel mult 1000 de rânduri, deci comenzile mai vechi nu ar ajunge niciodată aici.
    // Fără coloana tracking_checked_at (migrația 120 neexecutată) ordinea rămâne după data comenzii.
    let hasCheckedColumn = true;
    let orders: SyncOrder[] = [];
    let fetchError: { message: string } | null = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      orders = [];
      fetchError = null;
      for (let from = 0; ; from += PAGE_SIZE) {
        let query = supabaseAdmin
          .from("orders")
          .select("id, helpship_order_id, organization_id, tracking_status, customer_id")
          .not("organization_id", "in", `(${EXCLUDED_ORG_IDS.join(",")})`)
          .not("helpship_order_id", "is", null)
          .not("status", "in", '("testing","queue","cancelled")')
          .or(`tracking_status.is.null,tracking_status.not.in.(${FINAL_STATUSES.join(",")})`)
          .gte("created_at", cutoffDate);
        if (hasCheckedColumn) query = query.order("tracking_checked_at", { ascending: true, nullsFirst: true });
        const { data, error } = await query
          .order("created_at", { ascending: false })
          .order("id")
          .range(from, from + PAGE_SIZE - 1);
        if (error) {
          fetchError = error;
          break;
        }
        orders.push(...(data || []));
        if (!data || data.length < PAGE_SIZE) break;
      }
      if (fetchError && hasCheckedColumn && /tracking_checked_at/.test(fetchError.message)) {
        console.warn("[Cron Tracking] tracking_checked_at missing (migration 120 not run), falling back to creation order");
        hasCheckedColumn = false;
        continue;
      }
      break;
    }

    if (fetchError) {
      console.error("[Cron Tracking] Error fetching orders:", fetchError);
      return NextResponse.json(
        { error: "Failed to fetch orders" },
        { status: 500 },
      );
    }

    if (!orders || orders.length === 0) {
      console.log("[Cron Tracking] No orders to sync");
      return NextResponse.json({
        success: true,
        message: "No orders to sync",
        processed: 0,
      });
    }

    console.log(`[Cron Tracking] Found ${orders.length} orders to sync`);

    // Customers whose orders changed status, to refresh their loyalty afterwards
    const changedCustomerIds: (string | null)[] = [];

    const results = {
      total: orders.length,
      updated: 0,
      unchanged: 0,
      failed: 0,
      notReached: 0, // left for the next run by the time budget
      errors: [] as Array<{ orderId: string; error: string }>,
    };

    const clients = new Map<string, HelpshipClient>();

    // Rounds of CHUNK_SIZE orders, in the order of the list; inside a round the orders are grouped by organization (own credentials)
    for (let i = 0; i < orders.length; i += CHUNK_SIZE) {
      if (Date.now() - startedAt > TIME_BUDGET_MS) {
        results.notReached = orders.length - i;
        console.warn(`[Cron Tracking] Time budget reached, ${results.notReached} orders left for the next run`);
        break;
      }

      const chunk = orders.slice(i, i + CHUNK_SIZE);
      const chunkByOrg = new Map<string, SyncOrder[]>();
      for (const order of chunk) {
        if (!chunkByOrg.has(order.organization_id)) chunkByOrg.set(order.organization_id, []);
        chunkByOrg.get(order.organization_id)!.push(order);
      }

      const checkedNow = new Date().toISOString();
      const checkedIds: string[] = []; // asked about, status unchanged or no answer

      for (const [orgId, orgOrders] of chunkByOrg) {
        try {
          let helpshipClient = clients.get(orgId);
          if (!helpshipClient) {
            helpshipClient = new HelpshipClient(await getHelpshipCredentials(orgId));
            clients.set(orgId, helpshipClient);
          }

          const trackingResults = await helpshipClient.getTrackingStatusBatch(
            orgOrders.map((o) => o.helpship_order_id!),
            CONCURRENCY,
          );

          for (const order of orgOrders) {
            try {
              const tracking = trackingResults.get(order.helpship_order_id!);

              if (!tracking) {
                console.log(`[Cron Tracking] No tracking info for order ${order.id}`);
                results.unchanged++;
                checkedIds.push(order.id);
                continue;
              }

              // Verificăm dacă tracking status s-a schimbat
              if (tracking.trackingStatus === order.tracking_status) {
                results.unchanged++;
                checkedIds.push(order.id);
                continue;
              }

              // Actualizăm în DB
              const { error: updateError } = await supabaseAdmin
                .from("orders")
                .update({
                  tracking_status: tracking.trackingStatus,
                  tracking_updated_at: checkedNow,
                  ...(hasCheckedColumn ? { tracking_checked_at: checkedNow } : {}),
                })
                .eq("id", order.id);

              if (updateError) {
                throw updateError;
              }

              console.log(`[Cron Tracking] Order ${order.id}: ${order.tracking_status || 'null'} -> ${tracking.trackingStatus}`);
              results.updated++;
              changedCustomerIds.push(order.customer_id);
            } catch (error) {
              console.error(`[Cron Tracking] Error updating order ${order.id}:`, error);
              const errorMessage = error instanceof Error ? error.message : "Unknown error";
              results.failed++;
              results.errors.push({
                orderId: order.id,
                error: errorMessage,
              });
            }
          }
        } catch (orgError) {
          console.error(`[Cron Tracking] Error processing org ${orgId}:`, orgError);
          // Mark all orders from this org as failed; they are still marked as checked, so a broken organization does not block the others every run
          for (const order of orgOrders) {
            results.failed++;
            results.errors.push({
              orderId: order.id,
              error: `Org error: ${orgError instanceof Error ? orgError.message : "Unknown"}`,
            });
            checkedIds.push(order.id);
          }
        }
      }

      if (hasCheckedColumn && checkedIds.length > 0) {
        const { error: checkedError } = await supabaseAdmin
          .from("orders")
          .update({ tracking_checked_at: checkedNow })
          .in("id", checkedIds);
        if (checkedError) console.error("[Cron Tracking] Error saving tracking_checked_at:", checkedError);
      }
    }

    await recalcCustomerLoyalty(changedCustomerIds);

    console.log(
      `[Cron Tracking] Finished. Updated: ${results.updated}, Unchanged: ${results.unchanged}, Failed: ${results.failed}, Not reached: ${results.notReached}`
    );

    return NextResponse.json({
      success: true,
      message: "Tracking sync completed",
      results,
    });
  } catch (error) {
    console.error("[Cron Tracking] Error in tracking sync:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
