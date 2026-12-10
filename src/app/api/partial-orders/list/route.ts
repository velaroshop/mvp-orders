import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase";
import type { PartialOrderStatus } from "@/lib/types";

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const activeOrganizationId = (session.user as any).activeOrganizationId;

    if (!activeOrganizationId) {
      return NextResponse.json(
        { error: "No active organization" },
        { status: 400 },
      );
    }

    // Get query params for pagination and search
    const { searchParams } = new URL(request.url);
    const searchQuery = searchParams.get("q") || "";
    const statusesParam = searchParams.get("statuses") || ""; // Multiple statuses filter
    const dateRangeParam = searchParams.get("dateRange") || "";
    const limit = parseInt(searchParams.get("limit") || "50", 10);
    const offset = parseInt(searchParams.get("offset") || "0", 10);

    // Parse statuses for filtering
    const statuses = statusesParam.trim()
      ? statusesParam.split(",").map(s => s.trim()).filter(Boolean)
      : [];

    // Build base query - show ALL partials including converted/accepted ones
    let query = supabaseAdmin
      .from("partial_orders")
      .select("*", { count: "exact" })
      .eq("organization_id", activeOrganizationId);

    // Filter by statuses if provided
    if (statuses.length > 0) {
      query = query.in("status", statuses);
    }

    // Add date range filter when searching (for performance optimization)
    if (searchQuery.trim() && dateRangeParam) {
      const days = parseInt(dateRangeParam);
      if (!isNaN(days) && days > 0) {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - days);
        query = query.gte("created_at", cutoffDate.toISOString());
      }
    }

    // Add search filter if query provided
    if (searchQuery.trim()) {
      query = query.or(
        `phone.ilike.%${searchQuery}%,` +
        `full_name.ilike.%${searchQuery}%,` +
        `county.ilike.%${searchQuery}%,` +
        `city.ilike.%${searchQuery}%,` +
        `address.ilike.%${searchQuery}%`
      );
    }

    // Add ordering and pagination
    const { data, error, count } = await query
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      console.error("Error listing partial orders:", error);
      return NextResponse.json(
        { error: "Failed to list partial orders" },
        { status: 500 },
      );
    }

    console.log(`[Partials List] Returned ${data?.length || 0} records (offset: ${offset}, limit: ${limit}, total: ${count})`);

    // Get unique landing keys to fetch store URLs (only for current page)
    const landingKeys = [...new Set(data?.map(row => row.landing_key).filter(Boolean))];

    // Fetch landing pages with stores for current page only
    const { data: landingPagesData } = await supabaseAdmin
      .from("landing_pages")
      .select("slug, product_id, shipping_price, quantity_offer_1, quantity_offer_2, quantity_offer_3, price_1, price_2, price_3, stores(url)")
      .in("slug", landingKeys);

    // Variations of the products of these landing pages (children of the product), to show the choice or let the agent pick one
    const productIds = [...new Set((landingPagesData || []).map((lp: any) => lp.product_id).filter(Boolean))] as string[];
    const { data: variationRows } = productIds.length
      ? await supabaseAdmin
          .from("products")
          .select("id, name, sku, in_stock, parent_product_id, variation_display_order")
          .in("parent_product_id", productIds)
          .neq("status", "inactive")
          .order("variation_display_order", { ascending: true })
      : { data: [] as any[] };
    const variationsByProduct = new Map<string, { productId: string; name: string; sku: string; inStock: boolean }[]>();
    for (const v of variationRows || []) {
      const list = variationsByProduct.get(v.parent_product_id) || [];
      list.push({ productId: v.id, name: v.name, sku: v.sku, inStock: v.in_stock !== false });
      variationsByProduct.set(v.parent_product_id, list);
    }
    const variationsByLanding = new Map<string, { productId: string; name: string; sku: string; inStock: boolean }[]>(
      (landingPagesData || []).map((lp: any) => [lp.slug, variationsByProduct.get(lp.product_id) || []])
    );

    // Offers of each landing page (quantity and price), so the agent can correct the order on the phone
    const offersByLanding = new Map<string, { code: string; quantity: number; price: number }[]>(
      (landingPagesData || []).map((lp: any) => [
        lp.slug,
        [
          { code: "offer_1", quantity: lp.quantity_offer_1 || 1, price: Number(lp.price_1) || 0 },
          { code: "offer_2", quantity: lp.quantity_offer_2 || 2, price: Number(lp.price_2) || 0 },
          { code: "offer_3", quantity: lp.quantity_offer_3 || 3, price: Number(lp.price_3) || 0 },
        ],
      ])
    );
    const shippingByLanding = new Map<string, number>(
      (landingPagesData || []).map((lp: any) => [lp.slug, Number(lp.shipping_price) || 0])
    );

    // Create a map of landing_key -> store_url
    const storeUrlMap = new Map<string, string | null>(
      landingPagesData?.map(lp => [lp.slug, (lp.stores as any)?.url || null]) || []
    );

    // Map to PartialOrder type
    const partialOrders = (data || []).map((row) => ({
      id: row.id,
      organizationId: row.organization_id,
      partialNumber: row.partial_number,
      landingKey: row.landing_key,
      offerCode: row.offer_code,
      phone: row.phone,
      fullName: row.full_name,
      county: row.county,
      city: row.city,
      address: row.address,
      postalCode: row.postal_code,
      productName: row.product_name,
      productSku: row.product_sku,
      productQuantity: row.product_quantity,
      upsells: row.upsells || [],
      subtotal: row.subtotal ? parseFloat(row.subtotal.toString()) : undefined,
      shippingCost: row.shipping_cost
        ? parseFloat(row.shipping_cost.toString())
        : undefined,
      total: row.total ? parseFloat(row.total.toString()) : undefined,
      lastCompletedField: row.last_completed_field,
      completionPercentage: row.completion_percentage || 0,
      status: row.status as PartialOrderStatus,
      convertedToOrderId: row.converted_to_order_id,
      convertedAt: row.converted_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      abandonedAt: row.abandoned_at,
      storeUrl: storeUrlMap.get(row.landing_key) || null,
      selectedVariations: Array.isArray(row.selected_variations) ? row.selected_variations : [],
      variationOptions: variationsByLanding.get(row.landing_key) || [],
      offers: offersByLanding.get(row.landing_key) || [],
      landingShippingCost: shippingByLanding.get(row.landing_key) ?? 0,
      whatsappSentAt: row.whatsapp_sent_at ?? null,
      whatsappConfirmedAt: row.whatsapp_confirmed_at ?? null,
      whatsappDeclinedAt: row.whatsapp_declined_at ?? null,
      whatsappReply: row.whatsapp_reply ?? null,
      whatsappDeclineReason: row.whatsapp_decline_reason ?? null,
    }));

    return NextResponse.json({
      partialOrders,
      total: count || 0,
      limit,
      offset,
    });
  } catch (error) {
    console.error("Error in GET /api/partial-orders/list:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
