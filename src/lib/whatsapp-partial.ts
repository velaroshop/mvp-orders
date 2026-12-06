import { after } from "next/server";
import { supabaseAdmin } from "./supabase";
import { syncOrderToHelpship } from "./helpship-sync";
import { convertPartialToOrder, offerQuantityAndPrice, partialUpsellsTotal, resolveVariations } from "./partial-conversion";
import {
  MAX_PRODUCTS_TEXT,
  bucharestNow,
  buildLines,
  formatProducts,
  greetingName,
  sanitizeVariable,
  toRomanianMobileE164,
  truncate,
} from "./whatsapp-confirmation";
import type { OfferCode } from "./types";

// WhatsApp message for a complete partial order ("you started an order, finish it?") with two buttons.
// Sent by the cron after the same 10-minute wait the agents have; the buttons come back through the Twilio webhook.

export const FINALIZE_PAYLOAD = "finalize_partial";
export const THINK_PAYLOAD = "think_partial";

export const PARTIAL_YES_REPLY = "Mulțumim! Comanda ta a fost înregistrată. Un agent te va suna pentru confirmarea ei.";
export const PARTIAL_ALREADY_REPLY = "Comanda ta este deja înregistrată. Un agent te va suna pentru confirmare.";
export const PARTIAL_THINK_REPLY = "În regulă, mulțumim! Un agent te va suna pentru comanda ta.";

// "Mă mai gândesc" is followed by one question with three buttons: why is the customer hesitating
export const REASON_PRICE_PAYLOAD = "reason_price";
export const REASON_PRODUCT_PAYLOAD = "reason_product";
export const REASON_LATER_PAYLOAD = "reason_later";
export const REASON_PAYLOADS: Record<string, { reason: string; reply: string }> = {
  [REASON_PRICE_PAYLOAD]: {
    reason: "price",
    reply: "Mulțumim că ne-ai spus! Un agent te va suna și îți va explica tot ce ține de preț și livrare.",
  },
  [REASON_PRODUCT_PAYLOAD]: {
    reason: "product",
    reply: "Mulțumim! Un agent te va suna și îți va răspunde la întrebările despre produs.",
  },
  [REASON_LATER_PAYLOAD]: {
    reason: "later",
    reply: "Nicio problemă, mulțumim! Un agent te va suna și veți stabili împreună când finalizezi comanda.",
  },
};
const REASON_QUESTION = "În regulă, mulțumim! Ca să înțelegem exact, ce te face să te mai gândești?";
const REASON_BUTTONS = [
  { title: "Prețul / livrarea", id: REASON_PRICE_PAYLOAD },
  { title: "Întrebări despre produs", id: REASON_PRODUCT_PAYLOAD },
  { title: "Comand mai târziu", id: REASON_LATER_PAYLOAD },
];

const MIN_AGE_MS = 10 * 60 * 1000; // same wait as the confirm button in the partials list
const MIN_IDLE_MS = 3 * 60 * 1000; // the customer may still be typing
const MAX_AGE_MS = 13 * 60 * 60 * 1000; // covers an evening form answered at 07:00 the next morning
const QUIET_UNTIL_HOUR = 7; // nothing is sent between 00:00 and 07:00 (Bucharest); it goes out after 07:00
const MAX_PER_RUN = 25;
const PHONE_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const PHONE_FALLBACK_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const REPLY_MAX_LENGTH = 1000;
const ACK_COOLDOWN_MS = 60 * 60 * 1000;
const APP_HOST_MARKER = "ecom-society";

const SECOND_LEVEL_LABELS = new Set(["com", "org", "net", "gov", "edu", "co"]);

/** comanda.reduxio.ro -> reduxio.ro, www.velaro-shop.ro -> velaro-shop.ro, shop.firma.com.ro -> firma.com.ro */
export function registrableDomain(hostname: string): string {
  const parts = hostname.trim().toLowerCase().replace(/\.$/, "").split(".").filter(Boolean);
  if (parts.length <= 2) return parts.join(".");
  const keep = parts[parts.length - 1] === "ro" && SECOND_LEVEL_LABELS.has(parts[parts.length - 2]) ? 3 : 2;
  return parts.slice(-keep).join(".");
}

function hostOf(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname;
  } catch {
    return null;
  }
}

// The site the customer ordered on: the custom domain of the own page, else the host of the landing's latest orders
async function resolveSiteDomain(organizationId: string, landingKey: string, landingPageId: string | null): Promise<string | null> {
  if (landingPageId) {
    const { data: content } = await supabaseAdmin
      .from("landing_page_content")
      .select("page_domains(hostname)")
      .eq("organization_id", organizationId)
      .eq("landing_page_id", landingPageId)
      .not("domain_id", "is", null)
      .limit(1)
      .maybeSingle();
    const hostname = (content as any)?.page_domains?.hostname as string | undefined;
    if (hostname) return registrableDomain(hostname);
  }

  const { data: orders } = await supabaseAdmin
    .from("orders")
    .select("event_source_url")
    .eq("organization_id", organizationId)
    .eq("landing_key", landingKey)
    .not("event_source_url", "is", null)
    .order("created_at", { ascending: false })
    .limit(20);
  for (const row of orders || []) {
    const host = hostOf(row.event_source_url);
    if (host && !host.includes(APP_HOST_MARKER) && host !== "localhost") return registrableDomain(host);
  }
  return null;
}

async function enabledOrganizationIds(): Promise<string[]> {
  const { data: settings } = await supabaseAdmin
    .from("settings")
    .select("organization_id")
    .eq("whatsapp_partial_enabled", true);
  const ids = (settings || []).map((s: any) => s.organization_id as string);
  if (ids.length === 0) return [];
  const { data: orgs } = await supabaseAdmin
    .from("organizations")
    .select("id")
    .in("id", ids)
    .eq("is_superadmin", true);
  return (orgs || []).map((o: any) => o.id as string);
}

async function superadminOrganizationIds(): Promise<string[]> {
  const { data: orgs } = await supabaseAdmin.from("organizations").select("id").eq("is_superadmin", true);
  return (orgs || []).map((o: any) => o.id as string);
}

function isComplete(p: any): boolean {
  return [p.full_name, p.phone, p.county, p.city, p.address].every((v) => typeof v === "string" && v.trim() !== "");
}

function nationalPhone(raw: string): string | null {
  const e164 = toRomanianMobileE164(raw);
  return e164 ? `0${e164.slice(3)}` : null;
}

export interface PartialMessageRun {
  enabled: boolean;
  candidates: number;
  sent: number;
  skipped: Record<string, number>;
  wouldSend?: string[]; // dry run only
}

/**
 * Sends the "finish your order?" message to complete partial orders that are still unanswered.
 * Called by the cron every minute; with the switch off (or outside the superadmin org) it does nothing.
 */
export async function sendPartialFinalizeMessages(options: { dryRun?: boolean } = {}): Promise<PartialMessageRun> {
  const dryRun = options.dryRun === true;
  const run: PartialMessageRun = { enabled: false, candidates: 0, sent: 0, skipped: {}, ...(dryRun ? { wouldSend: [] } : {}) };
  const skip = (reason: string) => {
    run.skipped[reason] = (run.skipped[reason] || 0) + 1;
  };

  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_WHATSAPP_FROM;
  const contentSid = process.env.TWILIO_WA_PARTIAL_FINALIZE_SID;
  if (!dryRun && (!accountSid || !authToken || !from || !contentSid)) return run;

  // A dry run (tests) ignores the switch and the quiet hours and never claims or sends anything
  const organizationIds = dryRun ? await superadminOrganizationIds() : await enabledOrganizationIds();
  if (organizationIds.length === 0) return run;
  run.enabled = true;

  const now = bucharestNow();
  if (!dryRun && now.hour < QUIET_UNTIL_HOUR) return run;

  // Test mode: while WHATSAPP_PARTIAL_ONLY_PHONES is set (comma separated, 07xxxxxxxx), only those phones get the message
  const onlyPhones = (process.env.WHATSAPP_PARTIAL_ONLY_PHONES || "")
    .split(",")
    .map((v) => v.replace(/\D/g, ""))
    .filter(Boolean);

  const nowMs = Date.now();
  const { data: partials, error } = await supabaseAdmin
    .from("partial_orders")
    .select("*")
    .in("organization_id", organizationIds)
    .eq("status", "pending")
    .is("converted_to_order_id", null)
    .is("whatsapp_sent_at", null)
    .gte("created_at", new Date(nowMs - MAX_AGE_MS).toISOString())
    .lte("created_at", new Date(nowMs - MIN_AGE_MS).toISOString())
    .lte("updated_at", new Date(nowMs - MIN_IDLE_MS).toISOString())
    .order("created_at", { ascending: true })
    .limit(MAX_PER_RUN);
  if (error) {
    console.error("[WhatsApp Partial] Query failed:", error.message);
    return run;
  }

  const landingCache = new Map<string, { landing: any; domain: string | null } | null>();

  for (const partial of partials || []) {
    run.candidates++;
    if (!isComplete(partial)) { skip("incomplete"); continue; }

    const national = nationalPhone(partial.phone);
    const to = toRomanianMobileE164(partial.phone);
    if (!national || !to) { skip("bad_phone"); continue; }
    if (onlyPhones.length > 0 && !onlyPhones.includes(national)) { skip("not_in_test_list"); continue; }

    // The customer already ordered (same phone, same landing) after starting this form
    const { count: laterOrders } = await supabaseAdmin
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", partial.organization_id)
      .eq("landing_key", partial.landing_key)
      .in("phone", [national, partial.phone])
      .gte("created_at", partial.created_at);
    if (laterOrders) { skip("already_ordered"); continue; }

    // One message per phone per day, even when the customer started the form twice
    const { count: recentMessages } = await supabaseAdmin
      .from("partial_orders")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", partial.organization_id)
      .eq("phone", partial.phone)
      .gte("whatsapp_sent_at", new Date(nowMs - PHONE_COOLDOWN_MS).toISOString());
    if (recentMessages) { skip("phone_cooldown"); continue; }

    const cacheKey = `${partial.organization_id}:${partial.landing_key}`;
    if (!landingCache.has(cacheKey)) {
      const { data: landing } = await supabaseAdmin
        .from("landing_pages")
        .select("*, products(*)")
        .eq("slug", partial.landing_key)
        .eq("organization_id", partial.organization_id)
        .maybeSingle();
      const domain = landing ? await resolveSiteDomain(partial.organization_id, partial.landing_key, landing.id) : null;
      landingCache.set(cacheKey, landing ? { landing, domain } : null);
    }
    const cached = landingCache.get(cacheKey);
    if (!cached) { skip("no_landing"); continue; }
    if (!cached.domain) { skip("no_domain"); continue; }

    const offer = partial.offer_code as OfferCode;
    const { quantity, price } = offerQuantityAndPrice(cached.landing, offer);
    const variationResult = await resolveVariations(cached.landing, partial, quantity);
    if ("error" in variationResult) { skip("variation_needed"); continue; }

    const total = price + partialUpsellsTotal(partial) + (cached.landing.shipping_price || 0);
    const lines = buildLines(
      {
        selected_variations: variationResult.variations,
        product_name: cached.landing.products?.name || partial.product_name,
        product_sku: cached.landing.products?.sku || partial.product_sku,
        product_quantity: quantity,
      },
      partial.upsells || []
    );

    if (dryRun) {
      run.wouldSend!.push(partial.id);
      continue;
    }

    // Atomic claim: at most one message per partial order, even with overlapping cron runs
    const { data: claimed, error: claimError } = await supabaseAdmin
      .from("partial_orders")
      .update({ whatsapp_sent_at: new Date().toISOString() })
      .eq("id", partial.id)
      .is("whatsapp_sent_at", null)
      .eq("status", "pending")
      .is("converted_to_order_id", null)
      .select("id");
    if (claimError) {
      console.error("[WhatsApp Partial] Claim failed:", claimError.message);
      continue;
    }
    if (!claimed || claimed.length === 0) { skip("claimed_elsewhere"); continue; }

    const variables = Object.fromEntries(
      Object.entries({
        "1": greetingName(partial.full_name),
        "2": cached.domain,
        "3": truncate(formatProducts(lines), MAX_PRODUCTS_TEXT),
        "4": new Intl.NumberFormat("ro-RO", { maximumFractionDigits: 2 }).format(total),
      }).map(([k, v]) => [k, sanitizeVariable(v)])
    );

    try {
      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
        method: "POST",
        headers: {
          Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          From: from!,
          To: `whatsapp:${to}`,
          ContentSid: contentSid!,
          ContentVariables: JSON.stringify(variables),
        }),
        signal: AbortSignal.timeout(10_000),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.sid) {
        throw new Error(`Twilio ${res.status}: ${data.message || "unknown error"}`);
      }
      await supabaseAdmin.from("partial_orders").update({ whatsapp_message_sid: data.sid }).eq("id", partial.id);
      run.sent++;
      console.log("[WhatsApp Partial] Message sent:", { partialId: partial.id, sid: data.sid });
    } catch (err) {
      // whatsapp_sent_at stays set on purpose: a timed-out request may still have been delivered,
      // and a duplicate message to the customer is worse than a missing one.
      console.error("[WhatsApp Partial] Send failed:", { partialId: partial.id, error: String(err) });
    }
  }

  return run;
}

export async function findPartialBySid(sid?: string | null): Promise<any | null> {
  if (!sid) return null;
  const { data } = await supabaseAdmin.from("partial_orders").select("*").eq("whatsapp_message_sid", sid).maybeSingle();
  return data ?? null;
}

// Fallback when Twilio does not say which message was replied to: latest message we sent to this phone
export async function findPartialByPhone(from?: string | null): Promise<any | null> {
  const digits = (from || "").replace(/\D/g, "");
  if (!/^407\d{8}$/.test(digits)) return null;
  const national = `0${digits.slice(2)}`;
  const { data } = await supabaseAdmin
    .from("partial_orders")
    .select("*")
    .in("phone", [national, `40${digits.slice(2)}`, `+40${digits.slice(2)}`])
    .not("whatsapp_message_sid", "is", null)
    .gte("whatsapp_sent_at", new Date(Date.now() - PHONE_FALLBACK_WINDOW_MS).toISOString())
    .order("whatsapp_sent_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data ?? null;
}

/**
 * "Da, finalizez comanda": the partial becomes an order exactly as if an agent had confirmed it
 * (the agent still calls the customer). Returns the reply text for the customer.
 */
export async function handlePartialFinalize(partial: any): Promise<string> {
  if (partial.converted_to_order_id) return PARTIAL_ALREADY_REPLY;

  // Only the first tap converts; a second tap while nothing changed gets the same friendly answer
  const { data: claimed } = await supabaseAdmin
    .from("partial_orders")
    .update({ whatsapp_confirmed_at: new Date().toISOString() })
    .eq("id", partial.id)
    .is("whatsapp_confirmed_at", null)
    .is("converted_to_order_id", null)
    .select("id");
  if (!claimed || claimed.length === 0) return PARTIAL_YES_REPLY;

  // An agent already worked on it (refused / duplicate / unanswered...): keep the tap for the agent, do not create an order
  if (partial.status !== "pending") return PARTIAL_YES_REPLY;

  const phone = nationalPhone(partial.phone || "");
  if (!phone || !isComplete(partial)) return PARTIAL_YES_REPLY;

  const result = await convertPartialToOrder(
    partial.id,
    partial.organization_id,
    {
      fullName: partial.full_name,
      phone,
      county: partial.county,
      city: partial.city,
      address: partial.address,
      selectedOffer: partial.offer_code as OfferCode,
    },
    { confirmedBy: null, whatsappConfirmed: true }
  );

  if (!result.ok) {
    // The tap stays on the partial order (whatsapp_confirmed_at), so the agent sees it and handles the call as usual
    console.error("[WhatsApp Partial] Conversion failed:", { partialId: partial.id, error: result.error });
    return PARTIAL_YES_REPLY;
  }

  console.log("[WhatsApp Partial] Order created from customer confirmation:", { partialId: partial.id, orderId: result.order.id });
  const sync = () =>
    syncOrderToHelpship(result.order.id, { sendWhatsApp: false }).catch((err) =>
      console.error("[WhatsApp Partial] Helpship sync failed:", err)
    );
  try {
    after(sync);
  } catch {
    void sync();
  }
  return PARTIAL_YES_REPLY;
}

// Content with the three reason buttons: created once through the Twilio API and its SID kept in settings
async function reasonContentSid(organizationId: string, accountSid: string, authToken: string): Promise<string | null> {
  if (process.env.TWILIO_WA_PARTIAL_REASON_SID) return process.env.TWILIO_WA_PARTIAL_REASON_SID;

  const { data: settings } = await supabaseAdmin
    .from("settings")
    .select("whatsapp_reason_content_sid")
    .eq("organization_id", organizationId)
    .maybeSingle();
  if (settings?.whatsapp_reason_content_sid) return settings.whatsapp_reason_content_sid;

  const res = await fetch("https://content.twilio.com/v1/Content", {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      friendly_name: "partial_order_reason",
      language: "ro",
      types: { "twilio/quick-reply": { body: REASON_QUESTION, actions: REASON_BUTTONS } },
    }),
    signal: AbortSignal.timeout(10_000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.sid) throw new Error(`Twilio content ${res.status}: ${data.message || "unknown error"}`);

  await supabaseAdmin
    .from("settings")
    .update({ whatsapp_reason_content_sid: data.sid })
    .eq("organization_id", organizationId);
  return data.sid;
}

async function sendReasonQuestion(partial: any): Promise<boolean> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_WHATSAPP_FROM;
  const to = toRomanianMobileE164(partial.phone || "");
  if (!accountSid || !authToken || !from || !to) return false;

  try {
    const contentSid = await reasonContentSid(partial.organization_id, accountSid, authToken);
    if (!contentSid) return false;
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ From: from, To: `whatsapp:${to}`, ContentSid: contentSid }),
      signal: AbortSignal.timeout(10_000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.sid) throw new Error(`Twilio ${res.status}: ${data.message || "unknown error"}`);
    return true;
  } catch (err) {
    console.error("[WhatsApp Partial] Reason question failed:", { partialId: partial.id, error: String(err) });
    return false;
  }
}

/**
 * "Mă mai gândesc": the partial stays in the agent's list, with a marker, and the customer is asked why
 * (one message with three buttons). Returns the reply text for the customer, or null when the question was sent instead.
 */
export async function handlePartialThink(partial: any): Promise<string | null> {
  if (partial.converted_to_order_id) return PARTIAL_ALREADY_REPLY;
  const alreadyAsked = !!partial.whatsapp_declined_at;
  await supabaseAdmin
    .from("partial_orders")
    .update({ whatsapp_declined_at: new Date().toISOString() })
    .eq("id", partial.id);
  if (alreadyAsked) return PARTIAL_THINK_REPLY;
  return (await sendReasonQuestion(partial)) ? null : PARTIAL_THINK_REPLY;
}

/** One of the three reason buttons: saved on the partial order; the agent sees it before calling. */
export async function handlePartialReason(partial: any, payload: string): Promise<string> {
  if (!Object.hasOwn(REASON_PAYLOADS, payload)) return PARTIAL_THINK_REPLY;
  const choice = REASON_PAYLOADS[payload];
  if (partial.converted_to_order_id) return PARTIAL_ALREADY_REPLY;
  await supabaseAdmin
    .from("partial_orders")
    .update({ whatsapp_decline_reason: choice.reason, whatsapp_declined_at: partial.whatsapp_declined_at || new Date().toISOString() })
    .eq("id", partial.id);
  return choice.reply;
}

// Appends a free-text reply (text, voice note...) to the partial order; returns whether to send the auto-acknowledgement
export async function savePartialReply(partial: any, text: string): Promise<boolean> {
  const combined = partial.whatsapp_reply ? `${partial.whatsapp_reply}\n${text}` : text;
  const { error } = await supabaseAdmin
    .from("partial_orders")
    .update({
      whatsapp_reply: combined.slice(-REPLY_MAX_LENGTH),
      whatsapp_reply_at: new Date().toISOString(),
    })
    .eq("id", partial.id);
  if (error) {
    console.error("[WhatsApp Partial] Saving reply failed:", error.message);
    return false;
  }
  const lastReplyAt = partial.whatsapp_reply_at ? new Date(partial.whatsapp_reply_at).getTime() : 0;
  return Date.now() - lastReplyAt > ACK_COOLDOWN_MS;
}
