import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase";
import { normalizeCountyName } from "@/lib/county";
import { orderOutcome } from "@/lib/profit";
import { bucharestDayStartIso, bucharestMonthKey, shiftDateKey } from "@/lib/romania-time";

export interface CountyStat {
  county: string;
  totalOrders: number; // parcels with a final result: delivered + returned
  returnedOrders: number;
  returnRate: number; // 0-100, returned / (delivered + returned)
  returnedValue: number; // RON
  pendingOrders: number; // shipped, no final result yet
}

/** The month after "YYYY-MM" */
function nextMonthKey(monthKey: string): string {
  return shiftDateKey(`${monthKey}-01`, 32).slice(0, 7);
}

/**
 * GET /api/admin/returns-map?month=2026-11&minOrders=5   (month = "all" for every month)
 * Return rate by county for the current user's organization: returned (Returned + Returning) / (delivered + returned).
 * Cancelled orders and parcels without a final result yet are not in the rate; the parcels still travelling are counted
 * apart (pendingOrders), so the current month can be shown as partial.
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const monthParam = searchParams.get("month") || "all";
    const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(monthParam) ? monthParam : "all";
    const minOrders = parseInt(searchParams.get("minOrders") || "5", 10);
    const productName = searchParams.get("productName") || "";

    const organizationId = (session.user as any).activeOrganizationId;
    if (!organizationId) {
      return NextResponse.json({ error: "No organization" }, { status: 400 });
    }

    // Fetch distinct product names for the dropdown (no period filter — always show all products)
    const { data: productRows } = await supabaseAdmin
      .from("orders")
      .select("product_name")
      .eq("organization_id", organizationId)
      .neq("status", "testing")
      .neq("status", "queue")
      .not("product_name", "is", null)
      .neq("product_name", "");

    const productNames = [...new Set((productRows ?? []).map((r) => r.product_name as string))].sort();

    // Supabase has a server-side max_rows cap (default 1000) that ignores .limit().
    // Workaround: paginate with .range() until we get all rows (stable order, or pages can repeat or skip rows).
    const PAGE_SIZE = 1000;
    let allRows: { county: string; status: string; tracking_status: string | null; total: string; helpship_order_id: string | null }[] = [];
    let from = 0;

    while (true) {
      let q = supabaseAdmin
        .from("orders")
        .select("county, status, tracking_status, total, helpship_order_id")
        .eq("organization_id", organizationId)
        .not("status", "in", '("testing","queue","cancelled")')
        .not("county", "is", null)
        .neq("county", "");

      if (productName) {
        q = q.eq("product_name", productName);
      }

      if (month !== "all") {
        q = q
          .gte("created_at", bucharestDayStartIso(`${month}-01`))
          .lt("created_at", bucharestDayStartIso(`${nextMonthKey(month)}-01`));
      }

      const { data: page, error } = await q.order("created_at").order("id").range(from, from + PAGE_SIZE - 1);

      if (error) {
        console.error("[ReturnsMap] DB error:", error);
        return NextResponse.json({ error: "DB error" }, { status: 500 });
      }

      if (!page || page.length === 0) break;
      allRows = allRows.concat(page);
      if (page.length < PAGE_SIZE) break;
      from += PAGE_SIZE;
    }

    // Aggregate by county
    const map = new Map<string, { delivered: number; returned: number; pending: number; returnedValue: number }>();
    let unmappedOrders = 0; // shipped orders whose county could not be recognized
    let pendingTotal = 0; // travelling parcels, whatever their county
    let unsyncedOrders = 0; // travelling parcels with no tracking status yet
    let noHelpshipOrders = 0; // travelling parcels that never reached Helpship

    for (const row of allRows) {
      const outcome = orderOutcome(row.status, row.tracking_status);
      if (outcome === "unconfirmed") continue; // never shipped

      if (outcome === "transit") {
        pendingTotal += 1;
        if (!row.tracking_status) unsyncedOrders += 1;
        if (!row.helpship_order_id) noHelpshipOrders += 1;
      }

      const county = normalizeCountyName(row.county);
      if (!county) {
        unmappedOrders += 1;
        continue;
      }

      const existing = map.get(county) ?? { delivered: 0, returned: 0, pending: 0, returnedValue: 0 };
      if (outcome === "delivered") existing.delivered += 1;
      else if (outcome === "returned") {
        existing.returned += 1;
        existing.returnedValue += parseFloat(row.total) || 0;
      } else existing.pending += 1;
      map.set(county, existing);
    }

    const allData: CountyStat[] = Array.from(map.entries()).map(([county, v]) => {
      const finished = v.delivered + v.returned;
      return {
        county,
        totalOrders: finished,
        returnedOrders: v.returned,
        returnRate: finished > 0 ? (v.returned / finished) * 100 : 0,
        returnedValue: v.returnedValue,
        pendingOrders: v.pending,
      };
    });

    const stats = allData.filter((d) => d.totalOrders >= minOrders).sort((a, b) => b.returnRate - a.returnRate);

    const totalOrders = allData.reduce((s, d) => s + d.totalOrders, 0);
    const totalReturned = allData.reduce((s, d) => s + d.returnedOrders, 0);
    const totalReturnedValue = allData.reduce((s, d) => s + d.returnedValue, 0);
    const currentMonth = bucharestMonthKey(new Date());

    return NextResponse.json({
      stats,
      productNames,
      summary: {
        totalOrders,
        totalReturned,
        overallRate: totalOrders > 0 ? (totalReturned / totalOrders) * 100 : 0,
        totalReturnedValue,
        pendingOrders: pendingTotal,
        unmappedOrders,
        syncedOrders: pendingTotal - unsyncedOrders,
        unsyncedOrders,
        noHelpshipOrders,
      },
      month,
      currentMonth,
      isPartial: month === "all" || month === currentMonth, // the range includes the month still in progress
    });
  } catch (err) {
    console.error("[ReturnsMap] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
