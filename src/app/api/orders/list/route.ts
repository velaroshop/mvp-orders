import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase";
import type { OrderStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    // Obține session-ul utilizatorului
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Obține organization_id activ din session
    const activeOrganizationId = (session.user as any).activeOrganizationId;

    if (!activeOrganizationId) {
      return NextResponse.json(
        { error: "No active organization" },
        { status: 400 },
      );
    }

    // Get search query and pagination params from URL
    const { searchParams } = new URL(request.url);
    const searchQuery = searchParams.get("q") || "";
    const statusesParam = searchParams.get("statuses") || "";
    const productsParam = searchParams.get("products") || "";
    const limit = parseInt(searchParams.get("limit") || "100");
    const offset = parseInt(searchParams.get("offset") || "0");

    // Parse statuses
    const statuses = statusesParam.trim()
      ? statusesParam.split(",").map(s => s.trim()).filter(Boolean)
      : null;

    // Parse product SKUs
    const productSkus = productsParam.trim()
      ? productsParam.split(",").map(s => s.trim()).filter(Boolean)
      : null;

    // Use RPC for diacritics-insensitive search
    const { data, error } = await supabaseAdmin.rpc("search_orders", {
      p_organization_id: activeOrganizationId,
      p_search_query: searchQuery.trim(),
      p_statuses: statuses,
      p_date_cutoff: null,
      p_limit: limit,
      p_offset: offset,
      p_product_skus: productSkus,
    });

    if (error) {
      // Fallback to regular query if RPC doesn't exist yet (migration not run)
      console.warn("RPC search_orders failed, falling back to regular query:", error.message);
      return await fallbackSearch(
        activeOrganizationId,
        searchQuery,
        statuses,
        productSkus,
        null,
        limit,
        offset
      );
    }

    // Get total count from first row (all rows have same total_count)
    const totalCount = data && data.length > 0 ? Number(data[0].total_count) : 0;

    // Map rows to Order type
    const orders = (data || []).map((row: any) => ({
      id: row.id,
      customerId: row.customer_id,
      landingKey: row.landing_key,
      offerCode: row.offer_code,
      phone: row.phone,
      fullName: row.full_name,
      county: row.county,
      city: row.city,
      address: row.address,
      addressDetails: row.address_details ?? undefined,
      postalCode: row.postal_code ?? undefined,
      productName: row.product_name ?? undefined,
      productSku: row.product_sku ?? undefined,
      productQuantity: row.product_quantity ?? undefined,
      upsells: row.upsells,
      selectedVariations: row.selected_variations ?? undefined,
      subtotal: parseFloat(row.subtotal?.toString() || "0"),
      shippingCost: parseFloat(row.shipping_cost?.toString() || "0"),
      total: parseFloat(row.total?.toString() || "0"),
      status: row.status as OrderStatus,
      helpshipOrderId: row.helpship_order_id ?? undefined,
      orderNumber: row.order_number ?? undefined,
      orderSeries: row.order_series ?? undefined,
      orderNote: row.order_note ?? undefined,
      promotedFromTesting: row.promoted_from_testing ?? undefined,
      fromPartialId: row.from_partial_id ?? undefined,
      confirmerName: row.confirmer_name ?? undefined,
      cancellerName: row.canceller_name ?? undefined,
      cancelledNote: row.cancelled_note ?? undefined,
      scheduledDate: row.scheduled_date ?? undefined,
      fbclid: row.fbclid ?? undefined,
      gclid: row.gclid ?? undefined,
      ttclid: row.ttclid ?? undefined,
      trackingData: row.tracking_data ?? undefined,
      trackingStatus: row.tracking_status ?? undefined,
      trackingUpdatedAt: row.tracking_updated_at ?? undefined,
      syncErrorMessage: row.sync_error_message ?? undefined,
      callStatus: row.call_status ?? undefined,
      callAttempts: row.call_attempts ?? 0,
      lastCallAt: row.last_call_at ?? undefined,
      createdAt: row.created_at,
      updatedAt: row.updated_at ?? undefined,
    }));

    if ((session.user as any).isSuperadminOrg && orders.length > 0) {
      await attachWhatsAppState(orders);
    }
    await attachLoyalCustomers(orders);

    return NextResponse.json({
      orders,
      total: totalCount,
      limit,
      offset
    });
  } catch (error) {
    console.error("Error listing orders", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

// Kept outside search_orders RPC on purpose; failures (e.g. migration not applied) are ignored
async function attachWhatsAppState(
  orders: {
    id: string;
    whatsappConfirmedAt?: string;
    whatsappRescheduleAt?: string;
    whatsappModifyAt?: string;
    whatsappReply?: string;
    whatsappReplyAt?: string;
  }[]
) {
  try {
    const { data, error } = await supabaseAdmin
      .from("orders")
      .select("id, whatsapp_confirmed_at, whatsapp_reschedule_at, whatsapp_modify_at, whatsapp_reply, whatsapp_reply_at")
      .in("id", orders.map((o) => o.id))
      .or("whatsapp_confirmed_at.not.is.null,whatsapp_reschedule_at.not.is.null,whatsapp_modify_at.not.is.null,whatsapp_reply_at.not.is.null");
    if (error || !data) return;

    const byId = new Map(data.map((r) => [r.id, r]));
    for (const order of orders) {
      const row = byId.get(order.id);
      if (!row) continue;
      order.whatsappConfirmedAt = row.whatsapp_confirmed_at ?? undefined;
      order.whatsappRescheduleAt = row.whatsapp_reschedule_at ?? undefined;
      order.whatsappModifyAt = row.whatsapp_modify_at ?? undefined;
      order.whatsappReply = row.whatsapp_reply ?? undefined;
      order.whatsappReplyAt = row.whatsapp_reply_at ?? undefined;
    }
  } catch (err) {
    console.warn("[Orders List] WhatsApp state lookup failed:", err);
  }
}

// Marks orders of loyal customers; failures (e.g. migration 109 not applied) are ignored
async function attachLoyalCustomers(
  orders: { customerId?: string | null; customerIsLoyal?: boolean; customerDeliveredCount?: number }[]
) {
  try {
    const ids = [...new Set(orders.map((o) => o.customerId).filter((id): id is string => !!id))];
    if (ids.length === 0) return;

    const { data, error } = await supabaseAdmin
      .from("customers")
      .select("id, delivered_count")
      .in("id", ids)
      .eq("is_loyal", true);
    if (error || !data) return;

    const byId = new Map(data.map((r) => [r.id, r]));
    for (const order of orders) {
      const row = order.customerId ? byId.get(order.customerId) : undefined;
      if (!row) continue;
      order.customerIsLoyal = true;
      order.customerDeliveredCount = row.delivered_count ?? 0;
    }
  } catch (err) {
    console.warn("[Orders List] Loyal customers lookup failed:", err);
  }
}

/**
 * Fallback search using regular Supabase query (before migration is run)
 */
async function fallbackSearch(
  organizationId: string,
  searchQuery: string,
  statuses: string[] | null,
  productSkus: string[] | null,
  dateCutoff: string | null,
  limit: number,
  offset: number
) {
  let query = supabaseAdmin
    .from("orders")
    .select("*, selected_variations, confirmer:users!confirmed_by(name)", { count: "exact" })
    .eq("organization_id", organizationId);

  if (statuses && statuses.length > 0) {
    query = query.in("status", statuses);
  }

  if (productSkus && productSkus.length > 0) {
    query = query.in("product_sku", productSkus);
  }

  if (dateCutoff) {
    query = query.gte("created_at", dateCutoff);
  }

  if (searchQuery.trim()) {
    // Extract digits from query for order_number search (e.g. "VEL-01234" -> 1234)
    const digits = searchQuery.replace(/\D/g, "");
    const orderNumberFilter = digits ? `order_number.eq.${parseInt(digits, 10)},` : "";
    query = query.or(
      `${orderNumberFilter}` +
      `phone.ilike.%${searchQuery}%,` +
      `full_name.ilike.%${searchQuery}%,` +
      `county.ilike.%${searchQuery}%,` +
      `city.ilike.%${searchQuery}%,` +
      `address.ilike.%${searchQuery}%`
    );
  }

  const { data, error, count } = await query
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    throw new Error(`Failed to list orders: ${error.message}`);
  }

  const orders = (data || []).map((row: any) => ({
    id: row.id,
    customerId: row.customer_id,
    landingKey: row.landing_key,
    offerCode: row.offer_code,
    phone: row.phone,
    fullName: row.full_name,
    county: row.county,
    city: row.city,
    address: row.address,
    addressDetails: row.address_details ?? undefined,
    postalCode: row.postal_code ?? undefined,
    productName: row.product_name ?? undefined,
    productSku: row.product_sku ?? undefined,
    productQuantity: row.product_quantity ?? undefined,
    upsells: row.upsells,
    selectedVariations: row.selected_variations ?? undefined,
    subtotal: parseFloat(row.subtotal.toString()),
    shippingCost: parseFloat(row.shipping_cost.toString()),
    total: parseFloat(row.total.toString()),
    status: row.status as OrderStatus,
    helpshipOrderId: row.helpship_order_id ?? undefined,
    orderNumber: row.order_number ?? undefined,
    orderSeries: row.order_series ?? undefined,
    orderNote: row.order_note ?? undefined,
    promotedFromTesting: row.promoted_from_testing ?? undefined,
    fromPartialId: row.from_partial_id ?? undefined,
    confirmerName: row.confirmer?.name ?? undefined,
    cancellerName: row.canceller_name ?? undefined,
    cancelledNote: row.cancelled_note ?? undefined,
    scheduledDate: row.scheduled_date ?? undefined,
    fbclid: row.fbclid ?? undefined,
    gclid: row.gclid ?? undefined,
    ttclid: row.ttclid ?? undefined,
    trackingData: row.tracking_data ?? undefined,
    trackingStatus: row.tracking_status ?? undefined,
    trackingUpdatedAt: row.tracking_updated_at ?? undefined,
    syncErrorMessage: row.sync_error_message ?? undefined,
    callStatus: row.call_status ?? undefined,
    callAttempts: row.call_attempts ?? 0,
    lastCallAt: row.last_call_at ?? undefined,
    whatsappConfirmedAt: row.whatsapp_confirmed_at ?? undefined,
    whatsappReply: row.whatsapp_reply ?? undefined,
    whatsappReplyAt: row.whatsapp_reply_at ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at ?? undefined,
  }));

  await attachLoyalCustomers(orders);

  return NextResponse.json({
    orders,
    total: count || 0,
    limit,
    offset
  });
}
