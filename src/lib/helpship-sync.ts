import { supabaseAdmin } from "./supabase";
import { HelpshipClient } from "./helpship";
import { getHelpshipCredentials } from "./helpship-credentials";
import { scheduleOrderConfirmationWhatsApp } from "./whatsapp-confirmation";

export const HELPSHIP_UNAVAILABLE_MESSAGE = "Helpship indisponibil (503). Se va reîncerca automat.";
export const SYNC_IN_PROGRESS_MESSAGE = "Comanda este deja în curs de trimitere către Helpship.";

// While a queue order is being sent, its queue_expires_at is pushed forward so no other run (cron every minute, manual
// finalize) picks it up and creates a second order in Helpship. It is restored when the attempt ends.
const SYNC_CLAIM_MS = 5 * 60 * 1000;

/**
 * Syncs an order to Helpship with all its products (main + presale + postsale upsells)
 * Updates order status to 'pending' and stores helpship_order_id
 */
export async function syncOrderToHelpship(
  orderId: string,
  options: { sendWhatsApp?: boolean } = {}
): Promise<{
  success: boolean;
  helpshipOrderId?: string;
  error?: string;
}> {
  // undefined = the order was not claimed (only queue orders are); otherwise the original queue_expires_at to restore
  let claimedExpiry: string | null | undefined;

  try {
    console.log("[Helpship Sync] Starting sync for order:", orderId);

    // Get the complete order with all details
    const { data: order, error: orderError } = await supabaseAdmin
      .from("orders")
      .select("*")
      .eq("id", orderId)
      .single();

    if (orderError || !order) {
      console.error("[Helpship Sync] Order not found:", orderError);
      return { success: false, error: "Order not found" };
    }

    // Get landing page details for organization_id and store_id
    const { data: landingPage, error: landingError } = await supabaseAdmin
      .from("landing_pages")
      .select("organization_id, store_id")
      .eq("slug", order.landing_key)
      .eq("organization_id", order.organization_id)
      .single();

    if (landingError || !landingPage) {
      console.error("[Helpship Sync] Landing page not found:", landingError);
      return { success: false, error: "Landing page not found" };
    }

    // Get store order_email if store exists
    let orderEmail: string | null = null;
    if (landingPage.store_id) {
      const { data: store } = await supabaseAdmin
        .from("stores")
        .select("order_email")
        .eq("id", landingPage.store_id)
        .single();

      orderEmail = store?.order_email || null;
    }

    // Use order_series from order (snapshot saved at creation time)
    const orderSeries = order.order_series || "VLR"; // Default fallback

    // Fetch product names for upsells based on SKU
    const upsellsArray = Array.isArray(order.upsells) ? order.upsells : [];
    const upsellsWithProductNames = await Promise.all(
      upsellsArray.map(async (upsell: any) => {
        if (!upsell.productSku) {
          return {
            ...upsell,
            productName: upsell.title, // Fallback to upsell title if no SKU
          };
        }

        // Fetch product by SKU
        const { data: product } = await supabaseAdmin
          .from("products")
          .select("name, sku")
          .eq("sku", upsell.productSku)
          .eq("organization_id", landingPage.organization_id)
          .single();

        return {
          ...upsell,
          productName: product?.name || upsell.title, // Use product name or fallback to upsell title
        };
      })
    );

    // Calculate actual total including all upsells (presale + postsale)
    // Each upsell has price and quantity, so total = price * quantity
    const upsellsTotal = upsellsWithProductNames.reduce(
      (sum, upsell) => sum + (Number(upsell.price) || 0) * (Number(upsell.quantity) || 1),
      0
    );
    const actualTotal = Number(order.subtotal) + Number(order.shipping_cost) + upsellsTotal;

    console.log("[Helpship Sync] Total calculation:", {
      subtotal: Number(order.subtotal),
      shippingCost: Number(order.shipping_cost),
      upsellsTotal: upsellsTotal,
      calculatedTotal: actualTotal,
      originalTotal: Number(order.total),
    });

    // Get VAT settings for this organization
    const { data: settings } = await supabaseAdmin
      .from("settings")
      .select("vat_enabled")
      .eq("organization_id", landingPage.organization_id)
      .single();

    const vatPercentage = (settings?.vat_enabled ?? false) ? 21 : 0;

    // Only one run may send a queue order: the claim is a compare-and-swap on queue_expires_at
    if (order.status === "queue") {
      const claim = supabaseAdmin
        .from("orders")
        .update({ queue_expires_at: new Date(Date.now() + SYNC_CLAIM_MS).toISOString() })
        .eq("id", orderId)
        .eq("status", "queue");
      const { data: claimed, error: claimError } = await (order.queue_expires_at
        ? claim.eq("queue_expires_at", order.queue_expires_at)
        : claim.is("queue_expires_at", null)
      ).select("id");

      if (claimError) {
        console.error("[Helpship Sync] Failed to claim order:", claimError);
        return { success: false, error: "Failed to claim order" };
      }
      if (!claimed || claimed.length === 0) {
        console.warn("[Helpship Sync] Order already being sent by another run, skipping:", orderId);
        return { success: false, error: SYNC_IN_PROGRESS_MESSAGE };
      }
      claimedExpiry = order.queue_expires_at ?? null;
    }

    // Get Helpship credentials and create client
    const credentials = await getHelpshipCredentials(landingPage.organization_id);
    const helpshipClient = new HelpshipClient(credentials);

    // Create order in Helpship
    const helpshipResult = await helpshipClient.createOrder({
      orderId: order.id,
      orderNumber: order.order_number || 0,
      orderSeries: orderSeries,
      orderEmail: orderEmail, // Email from store settings
      customerName: order.full_name,
      customerPhone: order.phone,
      county: order.county,
      city: order.city,
      address: order.address,
      addressDetails: order.address_details || undefined,
      postalCode: order.postal_code || undefined,
      offerCode: order.offer_code,
      productSku: order.product_sku || null,
      productName: order.product_name || null,
      productQuantity: order.product_quantity || 1,
      selectedVariations: Array.isArray(order.selected_variations) && order.selected_variations.length > 0
        ? order.selected_variations
        : undefined,
      subtotal: Number(order.subtotal) || 0,
      shippingCost: Number(order.shipping_cost) || 0,
      total: actualTotal, // Use calculated total including all upsells
      upsells: upsellsWithProductNames,
      vatPercentage,
    });

    console.log("[Helpship Sync] Order created successfully:", helpshipResult);

    // Update order with helpship_order_id and status 'pending'
    const { error: updateError } = await supabaseAdmin
      .from("orders")
      .update({
        helpship_order_id: helpshipResult.orderId,
        status: "pending",
        sync_error_message: null,
        ...(claimedExpiry !== undefined ? { queue_expires_at: claimedExpiry } : {}),
        updated_at: new Date().toISOString(),
      })
      .eq("id", orderId);

    if (updateError) {
      console.error("[Helpship Sync] Failed to update order:", updateError);
      return {
        success: false,
        error: "Failed to update order in database",
      };
    }

    console.log("[Helpship Sync] Order synced successfully");

    if (options.sendWhatsApp !== false) {
      try {
        scheduleOrderConfirmationWhatsApp(order, upsellsWithProductNames, actualTotal);
      } catch (waErr) {
        console.error("[Helpship Sync] WhatsApp scheduling failed (ignored):", waErr);
      }
    }

    return {
      success: true,
      helpshipOrderId: helpshipResult.orderId,
    };
  } catch (error) {
    console.error("[Helpship Sync] Failed to sync order:", error);

    const rawMessage = error instanceof Error ? error.message : String(error);
    const gatewayCode = rawMessage.match(/\b50[234]\b/)?.[0];
    // Only 503 is retried automatically: on 502/504 Helpship may have created the order anyway
    const errorMessage =
      gatewayCode === "503" || (!gatewayCode && rawMessage.includes("Service Unavailable"))
        ? HELPSHIP_UNAVAILABLE_MESSAGE
        : gatewayCode
        ? `Helpship nu a răspuns corect (${gatewayCode}). Verifică în Helpship dacă comanda există deja, apoi apasă Resync.`
        : rawMessage;

    // Update order status to 'sync_error' and store the error message
    try {
      await supabaseAdmin
        .from("orders")
        .update({
          status: "sync_error",
          sync_error_message: errorMessage,
          ...(claimedExpiry !== undefined ? { queue_expires_at: claimedExpiry } : {}),
          updated_at: new Date().toISOString(),
        })
        .eq("id", orderId);
    } catch (updateErr) {
      console.error("[Helpship Sync] Failed to update status to sync_error:", updateErr);
    }

    return {
      success: false,
      error: errorMessage,
    };
  }
}
