import { NextRequest, NextResponse } from "next/server";
import { createOrder } from "@/lib/store";
import { HelpshipClient } from "@/lib/helpship";
import { supabaseAdmin } from "@/lib/supabase";
import { getHelpshipCredentials } from "@/lib/helpship-credentials";
import { cleanFullName } from "@/lib/clean-name";
import { findOrCreateCustomer, updateCustomerStats } from "@/lib/customer";
import { checkRateLimit, getClientIP, getRateLimitHeaders } from "@/lib/rate-limit";
import { detectBot } from "@/lib/bot-detection";
import type { OfferCode } from "@/lib/types";

// Rate limit config: 10 comenzi per IP per minut
const RATE_LIMIT_CONFIG = {
  limit: 10,
  windowSeconds: 60,
};

// In-flight order lock: prevents concurrent order creation for same phone+landing
const orderLocks = new Set<string>();

export async function POST(request: NextRequest) {
  // Rate limiting - verifică înainte de orice procesare
  const clientIP = getClientIP(request);
  const rateLimitResult = checkRateLimit(`orders:${clientIP}`, RATE_LIMIT_CONFIG);

  if (!rateLimitResult.allowed) {
    console.warn(`[Rate Limit] Blocked IP ${clientIP} - too many order requests`);
    return NextResponse.json(
      { error: "Too many requests. Please try again later." },
      {
        status: 429,
        headers: getRateLimitHeaders(rateLimitResult),
      }
    );
  }

  try {
    const body = await request.json();

    const {
      landingKey,
      organizationId,
      offerCode,
      phone,
      fullName,
      county,
      city,
      address,
      upsells = [],
      subtotal,
      shippingCost,
      total,
      selectedVariations,
      tracking: rawTracking,
      eventSourceUrl,
    } = body;

    // Enrich tracking data with client IP and User-Agent from browser request
    // Prefer IPv6 for Meta CAPI matching (Meta recommends IPv6 over IPv4)
    const userAgent = request.headers.get("user-agent") || undefined;
    const ipv6 = request.headers.get("x-forwarded-for")?.split(",").map(ip => ip.trim()).find(ip => ip.includes(":")) || undefined;
    const tracking = {
      ...(rawTracking || {}),
      clientIpAddress: ipv6 || clientIP || undefined,
      clientUserAgent: userAgent,
    };

    // Bot detection — flag suspected bots in tracking_data (order still created, CAPI skipped)
    const botCheck = detectBot({
      userAgent: userAgent || null,
      clientIP: clientIP,
      formSubmittedAt: rawTracking?.formSubmittedAt,
      phone,
    });
    if (botCheck.isSuspectedBot) {
      tracking.botSuspected = true;
      tracking.botReasons = botCheck.reasons;
      console.warn(`[Bot Detection] Suspected bot order from IP ${clientIP}:`, botCheck.reasons);
    }

    if (
      !landingKey ||
      !offerCode ||
      !phone ||
      !fullName ||
      !county ||
      !city ||
      !address
    ) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 },
      );
    }

    // Clean phone: keep only digits
    const cleanPhone = String(phone).replace(/\D/g, '');
    // Name without the phone glued to it, with each repeated word kept once
    const orderName = cleanFullName(fullName, cleanPhone);

    // Validare lungime câmpuri pentru a preveni abuse
    if (String(fullName).length > 200) {
      return NextResponse.json(
        { error: "Full name too long (max 200 characters)" },
        { status: 400 },
      );
    }
    if (String(address).length > 500) {
      return NextResponse.json(
        { error: "Address too long (max 500 characters)" },
        { status: 400 },
      );
    }
    if (String(county).length > 100 || String(city).length > 100) {
      return NextResponse.json(
        { error: "County or city too long (max 100 characters)" },
        { status: 400 },
      );
    }

    // Validare numere - trebuie să fie pozitive
    if (subtotal !== undefined && (typeof subtotal !== 'number' || subtotal < 0)) {
      return NextResponse.json(
        { error: "Invalid subtotal value" },
        { status: 400 },
      );
    }
    if (total !== undefined && (typeof total !== 'number' || total < 0)) {
      return NextResponse.json(
        { error: "Invalid total value" },
        { status: 400 },
      );
    }

    const validOfferCodes: OfferCode[] = ["offer_1", "offer_2", "offer_3"];
    if (!validOfferCodes.includes(offerCode)) {
      return NextResponse.json(
        { error: "Invalid offer code" },
        { status: 400 },
      );
    }

    // Obține organization_id, store_id, SKU și cantități din landing page
    let lpQuery = supabaseAdmin
      .from("landing_pages")
      .select("organization_id, store_id, product_id, main_sku, quantity_offer_1, quantity_offer_2, quantity_offer_3")
      .eq("slug", landingKey);

    // Filter by organizationId if provided (prevents ambiguity when same slug exists in multiple orgs)
    if (organizationId) {
      lpQuery = lpQuery.eq("organization_id", organizationId);
    }

    const { data: landingPage } = await lpQuery.single();

    if (!landingPage) {
      return NextResponse.json(
        { error: "Landing page not found" },
        { status: 404 },
      );
    }

    // Determine quantity based on offer code
    const quantityMap: Record<string, number> = {
      offer_1: landingPage.quantity_offer_1 || 1,
      offer_2: landingPage.quantity_offer_2 || 2,
      offer_3: landingPage.quantity_offer_3 || 3,
    };
    const productQuantity = quantityMap[offerCode] || 1;
    const productSku = landingPage.main_sku || null;

    // Obține numele produsului din baza de date
    let productName: string | null = null;
    if (landingPage.product_id) {
      const { data: product } = await supabaseAdmin
        .from("products")
        .select("name")
        .eq("id", landingPage.product_id)
        .single();
      productName = product?.name || null;
    }

    let orderSeries = "VLR"; // Default fallback
    if (landingPage.store_id) {
      const { data: store } = await supabaseAdmin
        .from("stores")
        .select("order_series")
        .eq("id", landingPage.store_id)
        .single();

      if (store?.order_series) {
        orderSeries = store.order_series;
      }
    }

    // Step 0.5: In-flight lock to prevent concurrent duplicate submissions
    const lockKey = `${cleanPhone}:${landingKey}`;
    if (orderLocks.has(lockKey)) {
      return NextResponse.json(
        { error: "Comanda se proceseaza deja" },
        { status: 409 },
      );
    }
    orderLocks.add(lockKey);
    // Auto-release lock after 10 seconds
    setTimeout(() => orderLocks.delete(lockKey), 10000);

    // Step 1: Check for duplicate order (same phone + landing page within last 2 minutes)
    const twoMinutesAgo = new Date(Date.now() - 2 * 60 * 1000).toISOString();
    const { data: recentOrder } = await supabaseAdmin
      .from("orders")
      .select("id, status, queue_expires_at")
      .eq("organization_id", landingPage.organization_id)
      .eq("landing_key", landingKey)
      .eq("phone", cleanPhone)
      .gte("created_at", twoMinutesAgo)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (recentOrder) {
      console.log("[Order] Duplicate detected, returning existing order:", recentOrder.id);
      return NextResponse.json(
        {
          orderId: recentOrder.id,
          status: recentOrder.status,
          queueExpiresAt: recentOrder.queue_expires_at,
        },
        { status: 200 },
      );
    }

    // Step 2: Find or create customer
    const customer = await findOrCreateCustomer({
      organizationId: landingPage.organization_id,
      phone,
    });

    // Step 2.5: If customer is blacklisted, create order as cancelled immediately
    if (customer.isBlacklisted) {
      console.log("[Order] Blacklisted customer detected:", phone);
      const order = await createOrder({
        organizationId: landingPage.organization_id,
        customerId: customer.id,
        landingKey,
        offerCode,
        phone,
        fullName: orderName,
        county,
        city,
        address,
        upsells,
        subtotal: Number(subtotal) || 0,
        shippingCost: Number(shippingCost) || 0,
        total: Number(total) || 0,
        productName,
        productSku,
        productQuantity,
        selectedVariations: Array.isArray(selectedVariations) ? selectedVariations : undefined,
        trackingData: tracking,
        eventSourceUrl,
      });

      // Cancel the order immediately with BLACKLIST note
      await supabaseAdmin
        .from("orders")
        .update({
          status: "cancelled",
          cancelled_note: "BLACKLIST",
          updated_at: new Date().toISOString(),
        })
        .eq("id", order.id);

      // Still return success to the client (don't reveal blacklist status)
      return NextResponse.json(
        {
          orderId: order.id,
          status: "queue",
          queueExpiresAt: order.queueExpiresAt,
        },
        { status: 201 },
      );
    }

    // Step 3: Create order with customer reference
    const order = await createOrder({
      organizationId: landingPage.organization_id,
      customerId: customer.id,
      landingKey,
      offerCode,
      phone,
      fullName: orderName,
      county,
      city,
      address,
      upsells,
      subtotal: Number(subtotal) || 0,
      shippingCost: Number(shippingCost) || 0,
      total: Number(total) || 0,
      productName,
      productSku,
      productQuantity,
      selectedVariations: Array.isArray(selectedVariations) ? selectedVariations : undefined,
      trackingData: tracking,
      eventSourceUrl,
    });

    // Step 4: Update customer stats
    await updateCustomerStats({
      customerId: customer.id,
      orderTotal: Number(total) || 0,
    });

    // Step 5: Mark associated partial order as converted (if exists)
    // Find the most recent partial order for this phone + landing page that hasn't been converted yet
    try {
      // Normalize phone for comparison (remove all non-digits)
      const normalizedPhone = phone.replace(/\D/g, "");

      // Search for partial orders with matching phone number
      // We need to handle phone variations (with/without leading 0) since partial orders
      // might store phone differently than the final order
      console.log("[Partial Order] Searching for partial order:", {
        organizationId: landingPage.organization_id,
        landingKey: landingKey,
        phone: normalizedPhone,
      });

      // Get all unconverted partial orders for this landing page from the last hour
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
      const { data: partialOrders } = await supabaseAdmin
        .from("partial_orders")
        .select("id, phone, created_at")
        .eq("organization_id", landingPage.organization_id)
        .eq("landing_key", landingKey)
        .is("converted_to_order_id", null)
        .gte("created_at", oneHourAgo)
        .order("created_at", { ascending: false });

      // Find matching partial order by normalizing phone numbers
      let matchedPartialOrder = null;
      if (partialOrders && partialOrders.length > 0) {
        matchedPartialOrder = partialOrders.find(po => {
          if (!po.phone) return false;
          const partialPhone = po.phone.replace(/\D/g, "");
          // Match if phones are identical after removing non-digits
          return partialPhone === normalizedPhone;
        });
      }

      if (matchedPartialOrder) {
        // Delete the partial order - it's no longer needed since client completed the order
        const { error: deleteError } = await supabaseAdmin
          .from("partial_orders")
          .delete()
          .eq("id", matchedPartialOrder.id);

        if (deleteError) {
          console.error("❌ Failed to delete partial order:", deleteError);
        } else {
          console.log("✅ Deleted partial order (client completed order):", {
            partialId: matchedPartialOrder.id,
            partialPhone: matchedPartialOrder.phone,
            orderPhone: phone,
            orderId: order.id,
          });
        }
      } else {
        console.log("ℹ️ No partial order found to convert (direct order)", {
          phone: normalizedPhone,
          partialOrdersChecked: partialOrders?.length || 0,
        });
      }
    } catch (err) {
      // Don't fail the order creation if partial update fails
      console.error("Error updating partial order:", err);
    }

    // Order created with status "queue" - will be synced to Helpship after postsale decision
    // Helpship sync is handled by:
    // - /api/orders/[id]/finalize (if user declines postsale or timeout)
    // - /api/orders/[id]/add-postsale-upsell (if user accepts postsale)
    console.log("[Order] Created with status 'queue', awaiting postsale decision");

    return NextResponse.json(
      {
        orderId: order.id,
        status: "queue",
        queueExpiresAt: order.queueExpiresAt,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Error creating order", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

