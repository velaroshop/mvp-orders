import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase";
import { syncOrderToHelpship } from "@/lib/helpship-sync";
import type { OfferCode } from "@/lib/types";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const activeOrganizationId = (session.user as any).activeOrganizationId;

    if (!activeOrganizationId) {
      return NextResponse.json(
        { error: "No active organization" },
        { status: 400 }
      );
    }

    const { id } = await params;
    const body = await request.json();

    // Data from modal
    const { fullName, phone, county, city, address, addressDetails, selectedOffer, orderNote, variationProductId } = body as {
      fullName: string;
      phone: string;
      county: string;
      city: string;
      address: string;
      addressDetails?: string;
      selectedOffer: OfferCode;
      orderNote?: string;
      variationProductId?: string; // chosen by the agent when the customer did not pick a variation
    };

    // Validate required fields
    if (!fullName || !phone || !county || !city || !address) {
      return NextResponse.json(
        { error: "All fields are required" },
        { status: 400 }
      );
    }

    // Validate phone number (10 digits, starts with 07)
    if (phone.length !== 10 || !phone.startsWith("07")) {
      return NextResponse.json(
        { error: "Invalid phone number format" },
        { status: 400 }
      );
    }

    // Validate order note format if provided
    if (orderNote) {
      const noteLines = orderNote.split("\n");
      if (noteLines.length > 2 || noteLines.some((l) => l.length > 30)) {
        return NextResponse.json(
          { error: "Order note: max 2 lines, 30 chars each" },
          { status: 400 }
        );
      }
    }

    // Get the partial order
    const { data: partialOrder, error: fetchError } = await supabaseAdmin
      .from("partial_orders")
      .select("*")
      .eq("id", id)
      .eq("organization_id", activeOrganizationId)
      .is("converted_to_order_id", null)
      .single();

    if (fetchError || !partialOrder) {
      console.error("Error fetching partial order:", fetchError);
      return NextResponse.json(
        { error: "Partial order not found or already converted" },
        { status: 404 }
      );
    }

    // Fetch landing page to get product details and pricing for selected offer
    const { data: landingPage, error: lpError } = await supabaseAdmin
      .from("landing_pages")
      .select("*, products(*)")
      .eq("slug", partialOrder.landing_key)
      .eq("organization_id", activeOrganizationId)
      .single();

    if (lpError || !landingPage) {
      console.error("Error fetching landing page:", lpError);
      return NextResponse.json(
        { error: "Landing page not found" },
        { status: 404 }
      );
    }

    // Get quantity and price for selected offer
    let quantity = 1;
    let price = 0;

    if (selectedOffer === "offer_1") {
      quantity = landingPage.quantity_offer_1 || 1;
      price = landingPage.price_1 || 0;
    } else if (selectedOffer === "offer_2") {
      quantity = landingPage.quantity_offer_2 || 2;
      price = landingPage.price_2 || 0;
    } else if (selectedOffer === "offer_3") {
      quantity = landingPage.quantity_offer_3 || 3;
      price = landingPage.price_3 || 0;
    }

    // Variations: a product that has them ships the chosen variation (own SKU), never the generic product.
    // The customer's choice is kept when it covers exactly the offer quantity; otherwise the agent picks one for the whole quantity.
    let selectedVariations: { productId: string; name: string; sku: string; quantity: number }[] | null = null;
    if (landingPage.product_id) {
      const { data: variationRows } = await supabaseAdmin
        .from("products")
        .select("id, name, sku, in_stock")
        .eq("parent_product_id", landingPage.product_id)
        .neq("status", "inactive");
      const options = variationRows || [];
      if (options.length > 0) {
        const fromCustomer = (Array.isArray(partialOrder.selected_variations) ? partialOrder.selected_variations : []) as { productId: string; name: string; sku: string; quantity: number }[];
        const customerTotal = fromCustomer.reduce((sum, v) => sum + (Number(v.quantity) || 0), 0);
        const customerValid = fromCustomer.length > 0 && customerTotal === quantity && fromCustomer.every((v) => options.some((o) => o.id === v.productId));
        if (customerValid && !variationProductId) {
          selectedVariations = fromCustomer;
        } else {
          const chosen = options.find((o) => o.id === variationProductId);
          if (!chosen) {
            return NextResponse.json({ error: "Alege variația produsului înainte de confirmare." }, { status: 400 });
          }
          if (chosen.in_stock === false) {
            return NextResponse.json({ error: `Variația „${chosen.name}” nu este în stoc.` }, { status: 400 });
          }
          selectedVariations = [{ productId: chosen.id, name: chosen.name, sku: chosen.sku, quantity }];
        }
      }
    }

    // Calculate upsells total
    let upsellsTotal = 0;
    if (partialOrder.upsells && Array.isArray(partialOrder.upsells)) {
      upsellsTotal = partialOrder.upsells.reduce((sum: number, upsell: any) => {
        const upsellPrice = upsell.price || 0;
        const upsellQuantity = upsell.quantity || 1;
        return sum + (upsellPrice * upsellQuantity);
      }, 0);
    }

    const subtotal = price;
    const shippingCost = landingPage.shipping_price || 0;
    const total = subtotal + upsellsTotal + shippingCost;

    // Fetch order_series from store via landing_page
    let orderSeries = "VLR-"; // Default fallback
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

    // Create or get customer
    let customerId: string;
    const { data: existingCustomer } = await supabaseAdmin
      .from("customers")
      .select("id")
      .eq("phone", phone)
      .eq("organization_id", activeOrganizationId)
      .single();

    if (existingCustomer) {
      customerId = existingCustomer.id;
    } else {
      // Create new customer
      const { data: newCustomer, error: customerError } = await supabaseAdmin
        .from("customers")
        .insert({
          organization_id: activeOrganizationId,
          phone: phone,
          total_orders: 0,
          total_spent: 0,
        })
        .select()
        .single();

      if (customerError || !newCustomer) {
        console.error("Error creating customer:", customerError);
        return NextResponse.json(
          { error: "Failed to create customer" },
          { status: 500 }
        );
      }

      customerId = newCustomer.id;
    }

    // Create the order from partial order with edited data
    const { data: order, error: orderError } = await supabaseAdmin
      .from("orders")
      .insert({
        customer_id: customerId,
        organization_id: activeOrganizationId,
        landing_key: partialOrder.landing_key,
        offer_code: selectedOffer,
        phone: phone,
        full_name: fullName,
        county: county,
        city: city,
        address: address,
        address_details: addressDetails || null,
        postal_code: null, // Will be set by Helpship
        product_name: landingPage.products?.name || partialOrder.product_name,
        product_sku: landingPage.products?.sku || partialOrder.product_sku,
        product_quantity: quantity,
        selected_variations: selectedVariations,
        upsells: partialOrder.upsells || [],
        subtotal: subtotal,
        shipping_cost: shippingCost,
        total: total,
        status: "pending",
        order_series: orderSeries,
        order_note: orderNote || null,
        from_partial_id: id, // Mark that this order comes from a partial
        source: "partial", // Mark that this order was created from a partial order
        confirmed_by: (session.user as any).id, // Track who confirmed this order
      })
      .select()
      .single();

    if (orderError || !order) {
      console.error("Error creating order:", orderError);
      return NextResponse.json(
        { error: "Failed to create order" },
        { status: 500 }
      );
    }

    // Update partial order - mark as accepted and converted
    const { data: updatedPartial, error: updateError } = await supabaseAdmin
      .from("partial_orders")
      .update({
        status: "accepted",
        converted_to_order_id: order.id,
        converted_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select()
      .single();

    if (updateError) {
      console.error("❌ CRITICAL: Failed to update partial order:", updateError);
      console.error("Partial ID:", id);
      console.error("Order ID:", order.id);
      // Don't fail the request if this update fails, order is already created
    } else {
      console.log("✅ Partial order updated successfully:", {
        partialId: id,
        convertedToOrderId: updatedPartial?.converted_to_order_id,
        status: updatedPartial?.status,
      });
    }

    // Sync order to Helpship (will update status to 'pending' on success)
    console.log("[Partial Confirm] Syncing order to Helpship:", order.id);
    const syncResult = await syncOrderToHelpship(order.id);

    if (!syncResult.success) {
      console.error("[Partial Confirm] Failed to sync to Helpship:", syncResult.error);
      // Don't fail the request, order is created but Helpship sync failed
      // User can manually retry sync later
    } else {
      console.log("[Partial Confirm] ✓ Order synced to Helpship successfully:", {
        orderId: order.id,
        helpshipOrderId: syncResult.helpshipOrderId,
      });
    }

    return NextResponse.json({
      order,
      message: "Partial order confirmed and converted to order",
    });
  } catch (error) {
    console.error("Error in POST /api/partial-orders/[id]/confirm:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
