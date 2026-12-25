import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase";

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

    // Get search query and pagination params from URL
    const { searchParams } = new URL(request.url);
    const searchQuery = searchParams.get("q") || "";
    const limit = parseInt(searchParams.get("limit") || "25");
    const offset = parseInt(searchParams.get("offset") || "0");
    const onlyBlacklisted = searchParams.get("blacklisted") === "true";
    const onlyLoyal = searchParams.get("loyal") === "true";

    let totalCount = 0;
    let customersData: any[] = [];

    if (searchQuery.trim()) {
      // OPTIMIZED: Search using SQL ILIKE (case-insensitive) on phone field
      // Phone search is direct on customers table
      let phoneQuery = supabaseAdmin
        .from("customers")
        .select("*", { count: "exact" })
        .eq("organization_id", activeOrganizationId)
        .ilike("phone", `%${searchQuery}%`)
        .order("total_orders", { ascending: false })
        .range(offset, offset + limit - 1);
      if (onlyBlacklisted) phoneQuery = phoneQuery.eq("is_blacklisted", true);
      if (onlyLoyal) phoneQuery = phoneQuery.eq("is_loyal", true);
      const { data: phoneMatches, error: phoneError, count } = await phoneQuery;

      if (phoneError) {
        throw new Error(`Failed to search customers: ${phoneError.message}`);
      }

      // For name search, we need to query orders table since names are stored there
      // Use a more efficient approach with SQL joins
      const { data: nameMatches, error: nameError } = await supabaseAdmin
        .from("orders")
        .select("customer_id, full_name, created_at")
        .eq("organization_id", activeOrganizationId)
        .ilike("full_name", `%${searchQuery}%`)
        .order("created_at", { ascending: false });

      if (nameError) {
        console.error("Name search error:", nameError);
      }

      // Get unique customer IDs from name matches
      const customerIdsFromNames = [...new Set(nameMatches?.map(o => o.customer_id) || [])];

      // Fetch customer details for name matches
      let nameMatchCustomers: any[] = [];
      if (customerIdsFromNames.length > 0) {
        let nameQuery = supabaseAdmin
          .from("customers")
          .select("*")
          .in("id", customerIdsFromNames)
          .eq("organization_id", activeOrganizationId)
          .order("total_orders", { ascending: false });
        if (onlyBlacklisted) nameQuery = nameQuery.eq("is_blacklisted", true);
        if (onlyLoyal) nameQuery = nameQuery.eq("is_loyal", true);
        const { data: nameCustomers } = await nameQuery;

        nameMatchCustomers = nameCustomers || [];
      }

      // Combine phone and name matches, deduplicate by customer ID
      const customerMap = new Map();

      phoneMatches?.forEach(c => customerMap.set(c.id, c));
      nameMatchCustomers.forEach(c => {
        if (!customerMap.has(c.id)) {
          customerMap.set(c.id, c);
        }
      });

      customersData = Array.from(customerMap.values());
      totalCount = customersData.length;

      // Apply pagination to combined results
      customersData = customersData.slice(offset, offset + limit);

    } else {
      // No search - optimized query with pagination in DB
      let listQuery = supabaseAdmin
        .from("customers")
        .select("*", { count: "exact" })
        .eq("organization_id", activeOrganizationId);
      if (onlyLoyal) listQuery = listQuery.eq("is_loyal", true);
      listQuery = onlyBlacklisted
        ? listQuery.eq("is_blacklisted", true).order("blacklisted_at", { ascending: false })
        : onlyLoyal
        ? listQuery.order("delivered_count", { ascending: false })
        : listQuery.order("total_orders", { ascending: false });
      const { data, error, count } = await listQuery.range(offset, offset + limit - 1);

      if (error) {
        throw new Error(`Failed to list customers: ${error.message}`);
      }

      customersData = data || [];
      totalCount = count || 0;
    }

    // Get latest order name and calculate confirmed totals for customers in current page (batch query)
    const customerIds = customersData.map(c => c.id);
    const customerNames = new Map<string, string>();
    const customerConfirmedTotals = new Map<string, number>();

    if (customerIds.length > 0) {
      // Get all orders for these customers to calculate confirmed totals and get names
      const { data: customerOrders } = await supabaseAdmin
        .from("orders")
        .select("customer_id, full_name, total, status, created_at")
        .in("customer_id", customerIds)
        .order("created_at", { ascending: false });

      // Process orders: get latest name and sum confirmed totals
      customerOrders?.forEach(order => {
        // Map customer_id -> name (first occurrence is latest due to ORDER BY)
        if (!customerNames.has(order.customer_id)) {
          customerNames.set(order.customer_id, order.full_name);
        }

        // Sum only confirmed orders for totalSpent
        if (order.status === "confirmed") {
          const currentTotal = customerConfirmedTotals.get(order.customer_id) || 0;
          customerConfirmedTotals.set(
            order.customer_id,
            currentTotal + parseFloat(order.total?.toString() || "0")
          );
        }
      });
    }

    // Map to Customer type with names and confirmed-only totals
    const mappedCustomers = customersData.map((row) => ({
      id: row.id,
      organizationId: row.organization_id,
      phone: row.phone,
      name: customerNames.get(row.id) || null,
      firstOrderDate: row.first_order_date,
      lastOrderDate: row.last_order_date,
      totalOrders: row.total_orders || 0,
      totalSpent: customerConfirmedTotals.get(row.id) || 0,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      isBlacklisted: row.is_blacklisted || false,
      blacklistedAt: row.blacklisted_at || null,
      blacklistedReason: row.blacklisted_reason || null,
      isLoyal: row.is_loyal || false,
      loyalSince: row.loyal_since || null,
      loyalOverride: row.loyal_override ?? null,
      deliveredCount: row.delivered_count || 0,
      returnedCount: row.returned_count || 0,
    }));

    // Unfiltered counts for the summary cards of the new interface (head queries, no rows fetched)
    const [{ count: allCount }, { count: blacklistedCount }, { count: loyalCount }] = await Promise.all([
      supabaseAdmin.from("customers").select("id", { count: "exact", head: true }).eq("organization_id", activeOrganizationId),
      supabaseAdmin.from("customers").select("id", { count: "exact", head: true }).eq("organization_id", activeOrganizationId).eq("is_blacklisted", true),
      supabaseAdmin.from("customers").select("id", { count: "exact", head: true }).eq("organization_id", activeOrganizationId).eq("is_loyal", true),
    ]);

    console.log(`[Customers List] Returned ${mappedCustomers.length} customers (search: "${searchQuery}", total: ${totalCount})`);

    return NextResponse.json({
      customers: mappedCustomers,
      total: totalCount,
      counts: {
        all: allCount || 0,
        blacklisted: blacklistedCount || 0,
        loyal: loyalCount || 0,
      },
      limit,
      offset,
    });
  } catch (error) {
    console.error("Error listing customers", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
