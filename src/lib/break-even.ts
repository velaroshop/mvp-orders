// CPA break-even per product + scale/stop verdict.
// Two separate windows feed the thresholds: order value, pieces, upsell share and confirmation rate come from the
// orders of the last 30 days; the return rate comes from the orders of 30-120 days ago (final delivery/return status),
// unless a manual return rate is set on the product (and 18% when there is neither). The CPA that gets compared to the thresholds comes from the last
// closed days (ad spend / placed orders), so recent returns don't matter. Thresholds are rounded down to whole lei.

import { REDUCE_CPA7_SHARE, minOrders3ForScale } from "@/lib/ads-verdict";

export interface BreakEvenParams {
  vat: number;         // VAT applied to AOV: net = AOV / (1 + vat)
  courierPack: number; // courier + packaging per shipped order (no VAT)
  returnBack: number;  // courier paid on the way back for a refused parcel (0: returns cost nothing)
  upsellCost: number;  // product cost of the upsell, per order that has one
  stopMult: number;
  scaleMult: number;
  minOrdersThreshold: number; // mature orders below this => unreliable threshold
  minOrdersScale: number;     // no longer used by decide(): scaling needs minOrders3ForScale() orders in 3 days
  minSpendStopMult: number;   // spend in the 3-day window needed to recommend stopping, as multiple of CPA max
  defaultReturnRate: number;  // used when a product has no manual return rate and no order with a final status yet
}

export const DEFAULT_PARAMS: BreakEvenParams = {
  vat: 0.21,
  courierPack: 15,
  returnBack: 0,
  upsellCost: 5,
  stopMult: 1.5,
  scaleMult: 0.7,
  minOrdersThreshold: 30,
  minOrdersScale: 10,
  minSpendStopMult: 2,
  defaultReturnRate: 0.18,
};

export interface OrderForThreshold {
  total: number | string | null;
  status: string;
  tracking_status: string | null;
  offer_code: string | null;
  upsells: unknown;
  quantity: number;
}

export interface ThresholdResult {
  placed: number;          // orders of the last 30 days
  confirmed: number;       // of those, confirmed
  unresolvedRecent: number; // of those, confirmed but without a final delivery/return status yet
  matureOrders: number;    // orders of 30-120 days ago, the base of the return rate
  delivered: number;       // mature window
  returned: number;        // mature window
  unresolved: number;      // mature window
  retRateCalculated: number | null;
  retRateManual: number | null;
  retRateSource: "manual" | "calculated" | "default";
  aov: number;
  net: number;
  avgQty: number;
  upsellShare: number;
  confRate: number;
  retRate: number;
  productCost: number | null;
  costDelivered: number | null;
  returnLoss: number;
  profitDelivered: number | null;
  cpaMax: number | null;
  stopAbove: number | null;
  scaleBelow: number | null;
  mix: Record<string, number>;
}

const CONFIRMED_STATUSES = ["confirmed", "scheduled"];
const SHIPPED_FINAL = ["Delivered", "Returned", "Returning"];
const RETURNED = ["Returned", "Returning"];

const num = (v: unknown) => (v == null || v === "" ? 0 : Number(v));

function hasUpsell(u: unknown): boolean {
  let x = u;
  if (typeof x === "string") {
    try { x = JSON.parse(x); } catch { return false; }
  }
  return Array.isArray(x) && x.length > 0;
}

const floorLei = (v: number) => Math.floor(v);

/**
 * recent: orders of the last 30 days (value, pieces, upsell, confirmation).
 * mature: orders of 30-120 days ago (return rate). manualRetRate (0..1) replaces the calculated return rate when set.
 */
export function computeThreshold(
  recent: OrderForThreshold[],
  mature: OrderForThreshold[],
  unitCost: number | null,
  p: BreakEvenParams,
  manualRetRate: number | null = null
): ThresholdResult {
  const isConfirmed = (o: OrderForThreshold) =>
    CONFIRMED_STATUSES.includes(o.status) || (o.tracking_status != null && SHIPPED_FINAL.includes(o.tracking_status));
  const hasFinal = (o: OrderForThreshold) => o.tracking_status != null && SHIPPED_FINAL.includes(o.tracking_status);

  const placed = recent.length;
  const confirmed = recent.filter(isConfirmed);
  const unresolvedRecent = confirmed.filter((o) => !hasFinal(o)).length;

  const matureConfirmed = mature.filter(isConfirmed);
  const delivered = matureConfirmed.filter((o) => o.tracking_status === "Delivered").length;
  const returned = matureConfirmed.filter((o) => o.tracking_status != null && RETURNED.includes(o.tracking_status)).length;
  const resolved = delivered + returned;
  const retRateCalculated = resolved > 0 ? returned / resolved : null;
  const retRate = manualRetRate ?? retRateCalculated ?? p.defaultReturnRate;
  const retRateSource = manualRetRate != null ? "manual" : retRateCalculated != null ? "calculated" : "default";

  const aov = placed ? recent.reduce((s, o) => s + num(o.total), 0) / placed : 0;
  const net = aov / (1 + p.vat);
  const avgQty = placed ? recent.reduce((s, o) => s + num(o.quantity), 0) / placed : 0;
  const upsellShare = placed ? recent.filter((o) => hasUpsell(o.upsells)).length / placed : 0;
  const confRate = placed ? confirmed.length / placed : 0;

  const productCost = unitCost == null ? null : unitCost * avgQty;
  const costDelivered = productCost == null ? null : productCost + p.courierPack + p.upsellCost * upsellShare;
  const returnLoss = p.courierPack + p.returnBack; // the product comes back to stock

  // Stop and scale are taken from the unrounded CPA max, then each is rounded down on its own
  let profitDelivered: number | null = null;
  let rawMax: number | null = null;
  if (costDelivered != null && placed > 0) {
    profitDelivered = net - costDelivered;
    rawMax = profitDelivered * confRate * (1 - retRate) - returnLoss * confRate * retRate;
  }

  const mix: Record<string, number> = {};
  for (const o of recent) {
    const k = o.offer_code || "?";
    mix[k] = (mix[k] || 0) + 1;
  }

  return {
    placed, confirmed: confirmed.length, unresolvedRecent,
    matureOrders: mature.length, delivered, returned, unresolved: matureConfirmed.length - resolved,
    retRateCalculated, retRateManual: manualRetRate, retRateSource,
    aov, net, avgQty, upsellShare, confRate, retRate,
    productCost, costDelivered, returnLoss, profitDelivered,
    cpaMax: rawMax == null ? null : floorLei(rawMax),
    stopAbove: rawMax == null ? null : floorLei(rawMax * p.stopMult),
    scaleBelow: rawMax == null ? null : floorLei(rawMax * p.scaleMult),
    mix,
  };
}

export type VerdictCode = "stop" | "reduce" | "scale" | "hold" | "insufficient" | "nocost" | "nohistory" | "inactive";

export interface Verdict {
  code: VerdictCode;
  reason: string;
}

export interface RecentWindow {
  spend: number;
  orders: number;
  cpa: number | null;
}

export function recentWindow(spend: number, orders: number): RecentWindow {
  return { spend, orders, cpa: orders > 0 && spend > 0 ? spend / orders : null };
}

export function decide(
  t: ThresholdResult,
  unitCostKnown: boolean,
  w3: RecentWindow,
  w7: RecentWindow,
  p: BreakEvenParams
): Verdict {
  if (!unitCostKnown) return { code: "nocost", reason: "Lipsește cost produs (import_price)" };
  if (t.placed === 0 || t.cpaMax == null) return { code: "nohistory", reason: "Nicio comandă în ultimele 30 de zile" };
  if (w7.spend === 0) return { code: "inactive", reason: "Fără cheltuială mapată în ultimele 7 zile" };

  const max = t.cpaMax;
  if (max <= 0) return { code: "stop", reason: "Pierdere pe comandă chiar înainte de reclame" };

  const stopAbove = t.stopAbove as number;
  const scaleBelow = t.scaleBelow as number;

  // Stop needs both windows bad (3 weak days alone can be a fluctuation); reduce when the last 3 days are over the max and
  // the 7 days are close to it. Same rules as the campaign verdicts (ads-verdict.ts).
  const enoughSpend3 = w3.spend >= p.minSpendStopMult * max;
  if (enoughSpend3 && (w3.orders === 0 || (w3.cpa as number) > stopAbove) && (w7.cpa == null || w7.cpa > max)) {
    return { code: "stop", reason: `CPA 3z ${w3.cpa == null ? "fără comenzi" : w3.cpa.toFixed(1)} peste ${stopAbove.toFixed(1)}, CPA 7z ${w7.cpa == null ? "fără comenzi" : w7.cpa.toFixed(1)} peste ${max.toFixed(1)}` };
  }
  if (enoughSpend3 && w3.cpa != null && w3.cpa > max && w7.cpa != null && w7.cpa >= REDUCE_CPA7_SHARE * max) {
    return { code: "reduce", reason: `CPA 3z ${w3.cpa.toFixed(1)} peste ${max.toFixed(1)}, CPA 7z ${w7.cpa.toFixed(1)} aproape de maxim: scade bugetul cu 20%` };
  }
  // Same rule as the campaign verdicts (ads-verdict.ts): scale on the last 3 days, with enough orders for the budget,
  // and the 7-day CPA under the CPA max only as a safety net. The daily budget of a product is its average 3-day spend.
  const need = minOrders3ForScale(w3.spend / 3, scaleBelow);
  if (w3.cpa != null && w3.cpa < scaleBelow) {
    if (w3.orders >= need && w7.cpa != null && w7.cpa < max) {
      return { code: "scale", reason: `CPA 3z ${w3.cpa.toFixed(1)} sub ${scaleBelow.toFixed(1)}, ${w3.orders} comenzi (minim ${need}), 7z sub CPA maxim` };
    }
  }
  if (w3.cpa != null && w3.cpa > stopAbove) {
    return { code: "insufficient", reason: "CPA 3z mare, dar cheltuiala e încă prea mică pentru decizie" };
  }
  if (w3.cpa != null && w3.cpa < scaleBelow) {
    return w3.orders < need
      ? { code: "insufficient", reason: `CPA 3z bun, dar doar ${w3.orders} comenzi în 3 zile (minim ${need} pentru acest buget)` }
      : { code: "insufficient", reason: `CPA 3z bun, dar CPA 7z ${w7.cpa == null ? "fără comenzi" : w7.cpa.toFixed(1)} nu e sub CPA maxim (${max.toFixed(1)})` };
  }
  return { code: "hold", reason: "Între praguri" };
}

// ---- Campaign -> product matching by name ----

export function normalizeName(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Returns the matched product name, "ambiguous", or null. */
export function matchCampaign(campaignName: string, productNames: string[]): string | "ambiguous" | null {
  const camp = ` ${normalizeName(campaignName)} `;
  const full: string[] = [];
  const partial: string[] = [];
  for (const name of productNames) {
    const norm = normalizeName(name);
    if (!norm) continue;
    if (camp.includes(` ${norm} `)) { full.push(name); continue; }
    const tokens = norm.split(" ").filter((t) => t.length >= 5);
    if (tokens.some((t) => camp.includes(` ${t} `))) partial.push(name);
  }
  const hits = full.length ? full : partial;
  if (hits.length === 1) return hits[0];
  if (hits.length > 1) return "ambiguous";
  return null;
}
