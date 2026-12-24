"use client";

import { Fragment, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronRight, RefreshCw } from "lucide-react";

export type VerdictCode = "stop" | "reduce" | "scale" | "hold" | "insufficient" | "nocost" | "nohistory" | "inactive";

export interface Window {
  spend: number;
  orders: number;
  cpa: number | null;
}

export interface Row {
  product: string;
  verdict: { code: VerdictCode; reason: string };
  cpaMax: number | null;
  stopAbove: number | null;
  scaleBelow: number | null;
  lowSample: boolean;
  w3: Window;
  w7: Window;
  partials3: number;
  partials7: number;
  detail: {
    placed: number;
    unresolvedRecent: number;
    retRateCalculated: number | null;
    retRateManual: number | null;
    retRateSource: "manual" | "calculated" | "default";
    matureOrders: number;
    offerMix: Record<string, number>;
    avgQty: number;
    upsellShare: number;
    aov: number;
    net: number;
    confirmed: number;
    confRate: number;
    delivered: number;
    returned: number;
    unresolved: number;
    retRate: number;
    unitCost: number | null;
    productCost: number | null;
    costDelivered: number | null;
    profitDelivered: number | null;
    returnLoss: number;
  };
}

export interface Payload {
  periods: { start3: string; start7: string; lastDay: string; matureFrom: string; matureTo: string };
  params: { vat: number; courierPack: number; returnBack: number; upsellCost: number; stopMult: number; scaleMult: number };
  meta: { lastInsightDate: string | null; fetchedAt: string | null };
  rows: Row[];
  unmappedCampaigns: { name: string; spend7: number; reason: "unmapped" | "ambiguous" }[];
}

// Same verdicts as the daily email, per campaign (CBO) or ad set (ABO)
export type UnitVerdictCode = "scale" | "watch" | "stop" | "reduce" | "early" | "paused" | "nospend" | "noprice" | "cooldown";

export interface Unit {
  key: string;
  kind: "campaign" | "adset";
  name: string;
  parent: string | null;
  product: string | null;
  active: boolean | null;
  dailyBudget: number | null;
  spend: number;
  orders: number;
  cpa: number | null;
  recent3: { spend: number; orders: number } | null;
  cpaMax: number | null;
  scaleBelow: number | null;
  stopAbove: number | null;
  verdict: { code: UnitVerdictCode; reason: string };
  nearScale: boolean;
  trend: "better" | "worse" | "same" | null;
  trendPct: number | null;
  budgetChange: { date: string; until: string; oldBudget: number | null; newBudget: number | null; pct: number | null; active: boolean } | null;
}

export interface AdsPayload {
  connected: boolean;
  error: string | null;
  units: Unit[];
  periods: { from: string; to: string; from3: string };
}

const UNIT_VERDICTS: Record<UnitVerdictCode, { label: string; className: string }> = {
  stop: { label: "Oprește", className: "bg-red-500/15 text-red-400 border-red-500/30" },
  reduce: { label: "Redu", className: "bg-orange-500/15 text-orange-400 border-orange-500/30" },
  scale: { label: "Scalează", className: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" },
  watch: { label: "Urmărește", className: "bg-amber-500/15 text-amber-400 border-amber-500/30" },
  cooldown: { label: "Așteaptă", className: "bg-sky-500/15 text-sky-400 border-sky-500/30" },
  early: { label: "Prea devreme", className: "bg-zinc-700/40 text-zinc-300 border-zinc-600" },
  paused: { label: "Oprită", className: "bg-zinc-700/40 text-zinc-300 border-zinc-600" },
  nospend: { label: "Fără cheltuială", className: "bg-zinc-700/40 text-zinc-400 border-zinc-600" },
  noprice: { label: "Lipsește prag", className: "bg-zinc-700/40 text-zinc-400 border-zinc-600" },
};

export const f0 = (x: number | null | undefined) => (x == null ? "—" : String(Math.round(x)));
export const f1 = (x: number | null | undefined) => (x == null ? "—" : x.toFixed(1).replace(".", ","));
export const f2 = (x: number | null | undefined) => (x == null ? "—" : x.toFixed(2).replace(".", ","));
export const pct = (x: number) => `${(x * 100).toFixed(1).replace(".", ",")}%`;

export function fmtDate(d: string) {
  const [y, m, day] = d.split("-");
  return `${day}.${m}.${y}`;
}

function unitCpa(spend: number, orders: number, unit: Unit) {
  if (orders === 0) return <span className="text-zinc-400">{spend > 0 ? `${f0(spend)} / 0` : "—"}</span>;
  const cpa = spend / orders;
  let color = "text-zinc-200";
  if (unit.stopAbove != null && cpa > unit.stopAbove) color = "text-red-400";
  else if (unit.scaleBelow != null && cpa < unit.scaleBelow) color = "text-emerald-400";
  return (
    <span className={`font-semibold ${color}`}>
      {f0(cpa)} <span className="text-zinc-400 font-normal text-xs">({orders})</span>
    </span>
  );
}

export default function BreakEvenPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [data, setData] = useState<Payload | null>(null);
  const [ads, setAds] = useState<AdsPayload | null>(null);
  const [adsLoading, setAdsLoading] = useState(true);
  const [adsError, setAdsError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  const isSuperadmin =
    (session?.user as any)?.activeRole === "owner" && (session?.user as any)?.isSuperadminOrg === true;

  useEffect(() => {
    if (status === "loading") return;
    if (!isSuperadmin) router.replace("/admin/orders");
  }, [status, isSuperadmin, router]);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/superadmin/break-even");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Eroare la încărcare");
      setData(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Eroare la încărcare");
    } finally {
      setLoading(false);
    }
  }

  async function loadAds() {
    setAdsLoading(true);
    setAdsError(null);
    try {
      const res = await fetch("/api/superadmin/break-even/ads");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Eroare la încărcare");
      setAds(json);
    } catch (e) {
      setAdsError(e instanceof Error ? e.message : "Eroare la încărcare");
    } finally {
      setAdsLoading(false);
    }
  }

  useEffect(() => {
    if (status === "loading" || !isSuperadmin) return;
    load();
    loadAds();
  }, [status, isSuperadmin]);

  if (status === "loading" || !isSuperadmin) return null;

  const units = ads?.units ?? [];

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">CPA Break-even</h1>
          <p className="text-sm text-zinc-400 mt-1">
            Aceleași verdicte ca în emailul de dimineață, pe campanie (CBO) sau pe adset (ABO, unde se setează bugetul).
            CPA = cheltuiala din Meta / comenzile de pe paginile proprii, pe zile încheiate (fără azi).
          </p>
        </div>
        <button
          onClick={() => { load(); loadAds(); }}
          disabled={loading || adsLoading}
          className="flex items-center gap-2 px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-sm text-zinc-300 transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading || adsLoading ? "animate-spin" : ""}`} />
          Reîncarcă
        </button>
      </div>

      {error && <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-400">{error}</div>}
      {adsError && <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-400">{adsError}</div>}
      {ads && ads.error && <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-sm text-amber-400">{ads.error}</div>}

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-zinc-400 border-b border-zinc-800">
              <th className="p-3 font-semibold">Campanie / adset</th>
              <th className="p-3 font-semibold text-right">Buget/zi</th>
              <th className="p-3 font-semibold text-right">Cheltuit 7z</th>
              <th className="p-3 font-semibold text-right">CPA 3z</th>
              <th className="p-3 font-semibold text-right">CPA 7z</th>
              <th className="p-3 font-semibold text-right">Scalare / max / oprire</th>
              <th className="p-3 font-semibold">Verdict</th>
            </tr>
          </thead>
          <tbody>
            {adsLoading && !ads && (
              <tr><td colSpan={7} className="p-6 text-center text-zinc-400">Se încarcă din Meta…</td></tr>
            )}
            {units.map((u) => {
              const v = UNIT_VERDICTS[u.verdict.code];
              return (
                <tr key={u.key} className={`border-b border-zinc-800/60 align-top ${u.active === false ? "opacity-60" : ""}`}>
                  <td className="p-3">
                    <span className="text-white font-medium">{u.name}</span>
                    <span className="block text-xs text-zinc-400">
                      {u.kind === "adset" ? `Adset în ${u.parent ?? "—"}` : "Campanie CBO"}
                      {u.product ? ` · ${u.product}` : ""}
                      {u.active === false ? " · oprită" : ""}
                    </span>
                  </td>
                  <td className="p-3 text-right text-zinc-200">{u.dailyBudget ? f0(u.dailyBudget) : "—"}</td>
                  <td className="p-3 text-right text-zinc-200">{f0(u.spend)}</td>
                  <td className="p-3 text-right">{u.recent3 ? unitCpa(u.recent3.spend, u.recent3.orders, u) : <span className="text-zinc-400">—</span>}</td>
                  <td className="p-3 text-right">{unitCpa(u.spend, u.orders, u)}</td>
                  <td className="p-3 text-right text-zinc-200 whitespace-nowrap">
                    {u.scaleBelow ?? "—"} / {u.cpaMax ?? "—"} / {u.stopAbove ?? "—"}
                  </td>
                  <td className="p-3">
                    <span className={`inline-block px-2 py-0.5 rounded border text-xs font-medium ${v.className}`}>{v.label}</span>
                    {u.nearScale && <span className="ml-1 text-xs text-emerald-400">aproape de scalare</span>}
                    <p className="text-xs text-zinc-400 mt-0.5 max-w-md">{u.verdict.reason}</p>
                    {u.budgetChange?.active && (
                      <p className="text-xs text-sky-400 mt-0.5">
                        Buget schimbat pe {fmtDate(u.budgetChange.date)}
                        {u.budgetChange.oldBudget != null && u.budgetChange.newBudget != null ? ` (${f0(u.budgetChange.oldBudget)} → ${f0(u.budgetChange.newBudget)})` : ""}; nu îl mai schimba până pe {fmtDate(u.budgetChange.until)}.
                      </p>
                    )}
                  </td>
                </tr>
              );
            })}
            {ads && units.length === 0 && (
              <tr><td colSpan={7} className="p-6 text-center text-zinc-400">Nicio campanie sau adset cu vizite pe paginile proprii în perioadă.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {ads && (
        <p className="text-xs text-zinc-400">
          CPA 7z: {fmtDate(ads.periods.from)}–{fmtDate(ads.periods.to)}, CPA 3z: {fmtDate(ads.periods.from3)}–{fmtDate(ads.periods.to)} (între paranteze: comenzile din perioadă).
          Pragurile sunt ale produsului paginii. Oprește = după cel puțin 2× CPA maxim cheltuiți în 3 zile, CPA 7z peste maxim și CPA 3z peste pragul de oprire.
          Redu = CPA 3z peste maxim și CPA 7z la cel puțin 85% din maxim. Scalează = CPA 3z sub pragul de scalare, destule comenzi în 3 zile pentru buget
          (jumătate din cât cumpără bugetul, între 8 și 15 la campanii, între 3 și 15 la adset-uri) și CPA 7z sub maxim. Campaniile și adset-urile mai noi de 3 zile
          sau cu buget schimbat în ultimele 3 zile nu primesc verdict de scalare sau oprire.
        </p>
      )}

      <div className="pt-2">
        <h2 className="text-base font-semibold text-white">Praguri pe produs</h2>
        <p className="text-sm text-zinc-400 mt-1">De aici vin pragurile de mai sus. Apasă un produs pentru calcul.</p>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-zinc-400 border-b border-zinc-800">
              <th className="p-3 font-semibold">Produs</th>
              <th className="p-3 font-semibold text-right">Retur</th>
              <th className="p-3 font-semibold text-right">CPA maxim</th>
              <th className="p-3 font-semibold text-right">Oprește peste</th>
              <th className="p-3 font-semibold text-right">Scalează sub</th>
            </tr>
          </thead>
          <tbody>
            {loading && !data && (
              <tr><td colSpan={5} className="p-6 text-center text-zinc-400">Se încarcă…</td></tr>
            )}
            {data?.rows.filter((row) => row.cpaMax != null).map((row) => {
              const isOpen = open === row.product;
              return (
                <Fragment key={row.product}>
                  <tr
                    onClick={() => setOpen(isOpen ? null : row.product)}
                    className="border-b border-zinc-800/60 hover:bg-zinc-800/30 cursor-pointer"
                  >
                    <td className="p-3 text-white font-medium">
                      <span className="inline-flex items-center gap-1.5">
                        {isOpen ? <ChevronDown className="w-3.5 h-3.5 text-zinc-400" /> : <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />}
                        {row.product}
                      </span>
                    </td>
                    <td className="p-3 text-right text-zinc-200">
                      {pct(row.detail.retRate)} <span className="text-xs text-zinc-400">({row.detail.retRateSource === "manual" ? "manual" : row.detail.retRateSource === "default" ? "implicit" : "calculat"})</span>
                    </td>
                    <td className="p-3 text-right text-zinc-200">
                      {f0(row.cpaMax)}
                      {row.lowSample && <span title="Sub 30 de comenzi în ultimele 30 de zile sau sub 30 de comenzi cu status final pentru retur: prag nesigur" className="ml-1 text-amber-400">⚠</span>}
                    </td>
                    <td className="p-3 text-right text-zinc-200">{f0(row.stopAbove)}</td>
                    <td className="p-3 text-right text-zinc-200">{f0(row.scaleBelow)}</td>
                  </tr>
                  {isOpen && (
                    <tr className="border-b border-zinc-800/60 bg-zinc-900/60">
                      <td colSpan={5} className="p-4 text-xs text-zinc-300">
                        <DetailBlock row={row} data={data} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {data && (
        <p className="text-xs text-zinc-400">
          Pragurile vin din comenzile {fmtDate(data.periods.matureFrom)}–{fmtDate(data.periods.matureTo)}, cu statusul de livrare final.
          Oprește peste = {data.params.stopMult}× CPA maxim, scalează sub = {data.params.scaleMult}× CPA maxim.
        </p>
      )}
    </div>
  );
}

function DetailBlock({ row, data }: { row: Row; data: Payload }) {
  const d = row.detail;
  const p = data.params;
  if (d.placed === 0) return <p>Nicio comandă în ultimele 30 de zile pentru acest produs.</p>;
  return (
    <div className="space-y-1">
      <p>
        <span className="text-zinc-400">Comenzi ultimele 30 de zile:</span> {d.placed} · mix:{" "}
        {Object.entries(d.offerMix).map(([k, v]) => `${k.replace("offer_", "oferta ")}=${v}`).join(", ")} · {f2(d.avgQty)} buc/comandă ·{" "}
        {pct(d.upsellShare)} cu upsell
      </p>
      <p><span className="text-zinc-400">AOV:</span> {f2(d.aov)} lei → venit net {f2(d.net)} lei{p.vat > 0 ? ` (fără TVA ${Math.round(p.vat * 100)}%)` : ""}</p>
      <p>
        <span className="text-zinc-400">Confirmare:</span> {d.confirmed} / {d.placed} = {pct(d.confRate)}
        {d.unresolvedRecent > 0 && ` · ${d.unresolvedRecent} confirmate încă fără livrare sau retur`}
      </p>
      <p>
        <span className="text-zinc-400">Retur (comenzi de acum 30-120 zile):</span>{" "}
        {d.retRateSource === "manual"
          ? <>rată manuală {pct(d.retRate)}{d.retRateCalculated != null && ` (calculată ar fi ${pct(d.retRateCalculated)}: ${d.returned} / ${d.delivered + d.returned})`}</>
          : d.retRateSource === "default"
          ? <>nicio comandă cu status final și nicio rată manuală: folosesc {pct(d.retRate)} (implicit)</>
          : <>{d.returned} refuzate / ({d.delivered} livrate + {d.returned} refuzate) = {pct(d.retRate)}</>}
        {d.unresolved > 0 && ` · ${d.unresolved} încă nerezolvate`}
      </p>
      <p>
        <span className="text-zinc-400">Cost / comandă livrată:</span> {f2(d.productCost)} produs ({f2(d.unitCost)} × {f2(d.avgQty)}) + {f2(p.courierPack)} curier și ambalare + {f2(p.upsellCost * d.upsellShare)} upsell = {f2(d.costDelivered)} lei
      </p>
      <p><span className="text-zinc-400">Profit / comandă livrată:</span> {f2(d.profitDelivered)} lei · pierdere pe retur {f2(d.returnLoss)} lei (curierul de dus; returul nu costă, produsul se recuperează)</p>
      <p>
        <span className="text-zinc-400">CPA maxim</span> = {f2(d.profitDelivered)} × {pct(d.confRate)} × (1 − {pct(d.retRate)}) − {f2(d.returnLoss)} × {pct(d.confRate)} × {pct(d.retRate)} = <span className="text-white font-semibold">{f2(row.cpaMax)} lei</span>
      </p>
      <p><span className="text-zinc-400">Cheltuială:</span> 3z {f1(row.w3.spend)} lei / {row.w3.orders} comenzi · 7z {f1(row.w7.spend)} lei / {row.w7.orders} comenzi</p>
    </div>
  );
}
