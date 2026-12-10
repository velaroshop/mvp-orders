import { supabaseAdmin } from "./supabase";
import { updateCustomerStats } from "./customer";
import type { OfferCode } from "./types";

export interface PartialConversionInput {
  fullName: string;
  phone: string;
  county: string;
  city: string;
  address: string;
  addressDetails?: string;
  selectedOffer: OfferCode;
  orderNote?: string;
  variationProductId?: string; // chosen by the agent when the customer did not pick a variation
  overrides?: unknown; // quantity, price, shipping and upsells corrected by the agent on the phone (validated by parseOverrides)
}

/** What the agent corrected in the confirm modal; replaces the values derived from the offer the customer picked. */
export interface PartialOverrides {
  productQuantity: number;
  productTotal: number; // total price of the main product (quantity included)
  shippingCost?: number;
  upsells: Record<string, any>[];
}

type VariationLine = { productId: string; name: string; sku: string; quantity: number };

export type PartialConversionResult =
  | { ok: true; order: any }
  | { ok: false; status: number; error: string };

const fail = (status: number, error: string): PartialConversionResult => ({ ok: false, status, error });

/**
 * Quantity and price of the chosen offer on a landing page.
 */
export function offerQuantityAndPrice(landingPage: any, selectedOffer: OfferCode): { quantity: number; price: number } {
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
  return { quantity, price };
}

/**
 * Variations: a product that has them ships the chosen variation (own SKU), never the generic product.
 * The customer's choice is kept when it covers exactly the offer quantity; otherwise the agent picks one for the whole quantity.
 * Returns an error message when a variation is required but none can be used.
 */
export async function resolveVariations(
  landingPage: any,
  partialOrder: any,
  quantity: number,
  variationProductId?: string
): Promise<{ variations: VariationLine[] | null } | { error: string }> {
  if (!landingPage.product_id) return { variations: null };

  const { data: variationRows } = await supabaseAdmin
    .from("products")
    .select("id, name, sku, in_stock")
    .eq("parent_product_id", landingPage.product_id)
    .neq("status", "inactive");
  const options = variationRows || [];
  if (options.length === 0) return { variations: null };

  const fromCustomer = (Array.isArray(partialOrder.selected_variations) ? partialOrder.selected_variations : []) as VariationLine[];
  const customerTotal = fromCustomer.reduce((sum, v) => sum + (Number(v.quantity) || 0), 0);
  const customerValid = fromCustomer.length > 0 && customerTotal === quantity && fromCustomer.every((v) => options.some((o) => o.id === v.productId));
  if (customerValid && !variationProductId) {
    return { variations: fromCustomer };
  }

  const chosen = options.find((o) => o.id === variationProductId);
  if (!chosen) {
    return { error: "Alege variația produsului înainte de confirmare." };
  }
  if (chosen.in_stock === false) {
    return { error: `Variația „${chosen.name}” nu este în stoc.` };
  }
  return { variations: [{ productId: chosen.id, name: chosen.name, sku: chosen.sku, quantity }] };
}

const roundMoney = (n: number) => Math.round(n * 100) / 100;

/**
 * Validates what the agent sent from the confirm modal. Numbers are checked and rounded here,
 * and the order total is always recalculated from them on the server.
 */
export function parseOverrides(raw: unknown): { overrides: PartialOverrides } | { error: string } {
  if (!raw || typeof raw !== "object") return { error: "Invalid order changes" };
  const o = raw as Record<string, any>;

  const productQuantity = Number(o.productQuantity);
  if (!Number.isInteger(productQuantity) || productQuantity < 1 || productQuantity > 99) {
    return { error: "Cantitatea produsului trebuie să fie un număr întreg între 1 și 99" };
  }
  const productTotal = Number(o.productTotal);
  if (!Number.isFinite(productTotal) || productTotal < 0 || productTotal > 100000) {
    return { error: "Prețul produsului nu este valid" };
  }
  let shippingCost: number | undefined;
  if (o.shippingCost !== undefined && o.shippingCost !== null) {
    shippingCost = Number(o.shippingCost);
    if (!Number.isFinite(shippingCost) || shippingCost < 0 || shippingCost > 1000) {
      return { error: "Costul de livrare nu este valid" };
    }
  }
  if (!Array.isArray(o.upsells) || o.upsells.length > 20) {
    return { error: "Lista de produse adiționale nu este validă" };
  }
  const upsells: Record<string, any>[] = [];
  for (const raw of o.upsells) {
    const quantity = Number(raw?.quantity);
    const price = Number(raw?.price);
    const title = typeof raw?.title === "string" ? raw.title.trim().slice(0, 200) : "";
    if (!title || !Number.isInteger(quantity) || quantity < 1 || quantity > 99 || !Number.isFinite(price) || price < 0 || price > 100000) {
      return { error: "Un produs adițional nu este valid" };
    }
    upsells.push({
      upsellId: typeof raw.upsellId === "string" ? raw.upsellId : null,
      title,
      ...(typeof raw.productName === "string" ? { productName: raw.productName.slice(0, 200) } : {}),
      productSku: typeof raw.productSku === "string" && raw.productSku ? raw.productSku : null,
      quantity,
      price: roundMoney(price),
      type: typeof raw.type === "string" ? raw.type : "presale",
    });
  }

  return {
    overrides: {
      productQuantity,
      productTotal: roundMoney(productTotal),
      shippingCost: shippingCost === undefined ? undefined : roundMoney(shippingCost),
      upsells,
    },
  };
}

/** After a correction the order records the offer whose quantity matches (the customer's own pick wins when it matches too). */
function offerCodeForQuantity(landingPage: any, quantity: number, preferred: OfferCode): OfferCode {
  if (offerQuantityAndPrice(landingPage, preferred).quantity === quantity) return preferred;
  const codes: OfferCode[] = ["offer_1", "offer_2", "offer_3"];
  return codes.find((code) => offerQuantityAndPrice(landingPage, code).quantity === quantity) ?? preferred;
}

export function partialUpsellsTotal(partialOrder: any): number {
  if (!partialOrder.upsells || !Array.isArray(partialOrder.upsells)) return 0;
  return partialOrder.upsells.reduce((sum: number, upsell: any) => {
    const upsellPrice = upsell.price || 0;
    const upsellQuantity = upsell.quantity || 1;
    return sum + upsellPrice * upsellQuantity;
  }, 0);
}

/**
 * Creates the order from a partial order (same rules whether an agent or the customer confirms it)
 * and marks the partial as accepted. Does not sync to Helpship: the caller does that.
 */
export async function convertPartialToOrder(
  partialId: string,
  organizationId: string,
  input: PartialConversionInput,
  options: { confirmedBy: string | null; whatsappConfirmed?: boolean }
): Promise<PartialConversionResult> {
  const { fullName, phone, county, city, address, addressDetails, selectedOffer, orderNote, variationProductId } = input;

  // Validate required fields
  if (!fullName || !phone || !county || !city || !address) {
    return fail(400, "All fields are required");
  }

  // Validate phone number (10 digits, starts with 07)
  if (phone.length !== 10 || !phone.startsWith("07")) {
    return fail(400, "Invalid phone number format");
  }

  // Validate order note format if provided
  if (orderNote) {
    const noteLines = orderNote.split("\n");
    if (noteLines.length > 2 || noteLines.some((l) => l.length > 30)) {
      return fail(400, "Order note: max 2 lines, 30 chars each");
    }
  }

  // Get the partial order
  const { data: partialOrder, error: fetchError } = await supabaseAdmin
    .from("partial_orders")
    .select("*")
    .eq("id", partialId)
    .eq("organization_id", organizationId)
    .is("converted_to_order_id", null)
    .single();

  if (fetchError || !partialOrder) {
    console.error("Error fetching partial order:", fetchError);
    return fail(404, "Partial order not found or already converted");
  }

  // Fetch landing page to get product details and pricing for selected offer
  const { data: landingPage, error: lpError } = await supabaseAdmin
    .from("landing_pages")
    .select("*, products(*)")
    .eq("slug", partialOrder.landing_key)
    .eq("organization_id", organizationId)
    .single();

  if (lpError || !landingPage) {
    console.error("Error fetching landing page:", lpError);
    return fail(404, "Landing page not found");
  }

  let { quantity, price } = offerQuantityAndPrice(landingPage, selectedOffer);
  let shippingCost = landingPage.shipping_price || 0;
  let orderUpsells: any[] = partialOrder.upsells || [];
  let orderOfferCode: OfferCode = selectedOffer;

  // Corrections made by the agent on the phone: the order is created with them, so what the customer is told afterwards is right
  if (input.overrides !== undefined) {
    const parsed = parseOverrides(input.overrides);
    if ("error" in parsed) return fail(400, parsed.error);
    const { overrides } = parsed;
    quantity = overrides.productQuantity;
    price = overrides.productTotal;
    if (overrides.shippingCost !== undefined) shippingCost = overrides.shippingCost;
    orderUpsells = overrides.upsells;
    orderOfferCode = offerCodeForQuantity(landingPage, quantity, selectedOffer);
  }

  const variationResult = await resolveVariations(landingPage, partialOrder, quantity, variationProductId);
  if ("error" in variationResult) {
    return fail(400, variationResult.error);
  }
  const selectedVariations = variationResult.variations;

  const upsellsTotal = partialUpsellsTotal({ upsells: orderUpsells });
  const subtotal = price;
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
    .eq("organization_id", organizationId)
    .single();

  if (existingCustomer) {
    customerId = existingCustomer.id;
  } else {
    const { data: newCustomer, error: customerError } = await supabaseAdmin
      .from("customers")
      .insert({
        organization_id: organizationId,
        phone: phone,
        total_orders: 0,
        total_spent: 0,
      })
      .select()
      .single();

    if (customerError || !newCustomer) {
      console.error("Error creating customer:", customerError);
      return fail(500, "Failed to create customer");
    }

    customerId = newCustomer.id;
  }

  // Traffic source saved with the partial: same split as a form order (own columns + the rest in tracking_data)
  const tracking: Record<string, any> = partialOrder.tracking && typeof partialOrder.tracking === "object" ? partialOrder.tracking : {};
  const OWN_COLUMNS = ["fbclid", "fbc", "gclid", "ttclid", "utm_campaign", "landing_url"];
  const extraTracking = Object.fromEntries(Object.entries(tracking).filter(([key]) => !OWN_COLUMNS.includes(key)));

  // Create the order from partial order with edited data
  const { data: order, error: orderError } = await supabaseAdmin
    .from("orders")
    .insert({
      customer_id: customerId,
      organization_id: organizationId,
      landing_key: partialOrder.landing_key,
      offer_code: orderOfferCode,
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
      upsells: orderUpsells,
      subtotal: subtotal,
      shipping_cost: shippingCost,
      total: total,
      status: "pending",
      order_series: orderSeries,
      order_note: orderNote || null,
      from_partial_id: partialId, // Mark that this order comes from a partial
      source: "partial", // Mark that this order was created from a partial order
      fbclid: tracking.fbclid || null,
      fbc: tracking.fbc || null,
      gclid: tracking.gclid || null,
      ttclid: tracking.ttclid || null,
      utm_campaign: tracking.utm_campaign || null,
      landing_url: tracking.landing_url || null,
      tracking_data: Object.keys(extraTracking).length > 0 ? extraTracking : null,
      confirmed_by: options.confirmedBy, // Track who confirmed this order (null = the customer, from WhatsApp)
      ...(options.whatsappConfirmed ? { whatsapp_confirmed_at: new Date().toISOString() } : {}),
    })
    .select()
    .single();

  if (orderError || !order) {
    console.error("Error creating order:", orderError);
    return fail(500, "Failed to create order");
  }

  // Same customer stats as a form order (total_orders, total_spent, last_order_date); never blocks the conversion
  try {
    await updateCustomerStats({ customerId, orderTotal: total });
  } catch (statsError) {
    console.error("Failed to update customer stats after partial conversion:", statsError);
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
    .eq("id", partialId)
    .select()
    .single();

  if (updateError) {
    console.error("❌ CRITICAL: Failed to update partial order:", updateError);
    console.error("Partial ID:", partialId);
    console.error("Order ID:", order.id);
    // Don't fail the request if this update fails, order is already created
  } else {
    console.log("✅ Partial order updated successfully:", {
      partialId,
      convertedToOrderId: updatedPartial?.converted_to_order_id,
      status: updatedPartial?.status,
    });
  }

  return { ok: true, order };
}
