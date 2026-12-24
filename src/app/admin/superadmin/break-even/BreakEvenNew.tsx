"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronRight, RefreshCw } from "lucide-react";
import UiBadge, { type UiTone } from "@/components/ui-new/Badge";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import { f0, f1, f2, fmtDate, pct, type AdsPayload, type Payload, type Row, type Unit, type UnitVerdictCode } from "./BreakEvenClassic";

const UNIT_VERDICTS: Record<UnitVerdictCode, { label: string; tone: UiTone }> = {
  stop: { label: "Oprește", tone: "red" },
  reduce: { label: "Redu", tone: "orange" },
  scale: { label: "Scalează", tone: "green" },
  watch: { label: "Urmărește", tone: "amber" },
  cooldown: { label: "Așteaptă", tone: "cyan" },
  early: { label: "Prea devreme", tone: "gray" },
  paused: { label: "Oprită", tone: "gray" },
  nospend: { label: "Fără cheltuială", tone: "gray" },
  noprice: { label: "Lipsește prag", tone: "gray" },
};

function unitCpa(spend: number, orders: number, unit: Unit) {
  if (orders === 0) return <span className="text-ui-t3">{spend > 0 ? `${f0(spend)} / 0` : "—"}</span>;
  const cpa = spend / orders;
  let color = "text-ui-t1";
  if (unit.stopAbove != null && cpa > unit.stopAbove) color = "text-ui-red-fg";
  else if (unit.scaleBelow != null && cpa < unit.scaleBelow) color = "text-ui-green-fg";
  return <span className={`font-semibold ${color}`}>{f0(cpa)} <span className="text-xs font-normal text-ui-t3">({orders})</span></span>;
}

/** Where the 7-day CPA sits against the thresholds: green below "scale", gray up to the maximum, amber up to "stop", red beyond. */
function Gauge({ unit }: { unit: Unit }) {
  const { scaleBelow, cpaMax, stopAbove } = unit;
  if (scaleBelow == null || cpaMax == null || stopAbove == null || unit.orders === 0) return <span className="text-ui-t3">—</span>;
  const cpa = unit.spend / unit.orders;
  const top = Math.max(stopAbove * 1.25, cpa * 1.05);
  const at = (v: number) => `${Math.min(100, Math.max(0, (v / top) * 100))}%`;
  return (
    <div className="w-40" role="img" aria-label={`CPA 7 zile ${f0(cpa)}; scalare sub ${scaleBelow}, maxim ${cpaMax}, oprire peste ${stopAbove}`}>
      <div className="relative h-2 overflow-hidden rounded-full bg-ui-raised">
        <i className="absolute inset-y-0 left-0 bg-ui-green-fg/60" style={{ width: at(scaleBelow) }} />
        <i className="absolute inset-y-0 bg-ui-amber-fg/50" style={{ left: at(cpaMax), width: `calc(${at(stopAbove)} - ${at(cpaMax)})` }} />
        <i className="absolute inset-y-0 right-0 bg-ui-red-fg/55" style={{ left: at(stopAbove) }} />
        <i className="absolute inset-y-[-2px] w-0.5 bg-ui-t1" style={{ left: at(cpa) }} />
      </div>
    </div>
  );
}

function DetailBlock({ row, data }: { row: Row; data: Payload }) {
  const d = row.detail;
  const p = data.params;
  if (d.placed === 0) return <p>Nicio comandă în ultimele 30 de zile pentru acest produs.</p>;
  const k = (t: string) => <span className="text-ui-t3">{t}</span>;
  return (
    <div className="flex flex-col gap-1 text-[13px] text-ui-t2">
      <p>{k("Comenzi ultimele 30 de zile:")} {d.placed} · mix: {Object.entries(d.offerMix).map(([key, v]) => `${key.replace("offer_", "oferta ")}=${v}`).join(", ")} · {f2(d.avgQty)} buc/comandă · {pct(d.upsellShare)} cu upsell</p>
      <p>{k("AOV:")} {f2(d.aov)} lei → venit net {f2(d.net)} lei{p.vat > 0 ? ` (fără TVA ${Math.round(p.vat * 100)}%)` : ""}</p>
      <p>{k("Confirmare:")} {d.confirmed} / {d.placed} = {pct(d.confRate)}{d.unresolvedRecent > 0 && ` · ${d.unresolvedRecent} confirmate încă fără livrare sau retur`}</p>
      <p>
        {k("Retur (comenzi de acum 30-120 zile):")}{" "}
        {d.retRateSource === "manual"
          ? <>rată manuală {pct(d.retRate)}{d.retRateCalculated != null && ` (calculată ar fi ${pct(d.retRateCalculated)}: ${d.returned} / ${d.delivered + d.returned})`}</>
          : d.retRateSource === "default"
          ? <>nicio comandă cu status final și nicio rată manuală: folosesc {pct(d.retRate)} (implicit)</>
          : <>{d.returned} refuzate / ({d.delivered} livrate + {d.returned} refuzate) = {pct(d.retRate)}</>}
        {d.unresolved > 0 && ` · ${d.unresolved} încă nerezolvate`}
      </p>
      <p>{k("Cost / comandă livrată:")} {f2(d.productCost)} produs ({f2(d.unitCost)} × {f2(d.avgQty)}) + {f2(p.courierPack)} curier și ambalare + {f2(p.upsellCost * d.upsellShare)} upsell = {f2(d.costDelivered)} lei</p>
      <p>{k("Profit / comandă livrată:")} {f2(d.profitDelivered)} lei · pierdere pe retur {f2(d.returnLoss)} lei (curierul de dus; returul nu costă, produsul se recuperează)</p>
      <p className="rounded-lg bg-ui-accent-bg px-3 py-2 text-ui-accent-fg">
        {k("CPA maxim")} = {f2(d.profitDelivered)} × {pct(d.confRate)} × (1 − {pct(d.retRate)}) − {f2(d.returnLoss)} × {pct(d.confRate)} × {pct(d.retRate)} = <b className="text-ui-t1">{f2(row.cpaMax)} lei</b>
      </p>
      <p>{k("Cheltuială:")} 3z {f1(row.w3.spend)} lei / {row.w3.orders} comenzi · 7z {f1(row.w7.spend)} lei / {row.w7.orders} comenzi</p>
    </div>
  );
}

export default function BreakEvenNew() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [data, setData] = useState<Payload | null>(null);
  const [ads, setAds] = useState<AdsPayload | null>(null);
  const [adsLoading, setAdsLoading] = useState(true);
  const [adsError, setAdsError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [filter, setFilter] = useState<UnitVerdictCode | "all">("all");
  const [howOpen, setHowOpen] = useState(false);

  const isSuperadmin = session?.user?.activeRole === "owner" && session?.user?.isSuperadminOrg === true;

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

  const units = useMemo(() => ads?.units ?? [], [ads]);
  const counts = useMemo(() => {
    const c: Partial<Record<UnitVerdictCode, number>> = {};
    for (const u of units) c[u.verdict.code] = (c[u.verdict.code] || 0) + 1;
    return c;
  }, [units]);
  const shown = filter === "all" ? units : units.filter((u) => u.verdict.code === filter);

  if (status === "loading" || !isSuperadmin) return null;

  const busy = loading || adsLoading;

  const verdictCell = (u: Unit) => {
    const v = UNIT_VERDICTS[u.verdict.code];
    return (
      <>
        <UiBadge tone={v.tone}>{v.label}</UiBadge>
        {u.nearScale && <span className="ml-1.5 text-xs text-ui-green-fg">aproape de scalare</span>}
        <p className="mt-1 max-w-md text-xs text-ui-t3">{u.verdict.reason}</p>
        {u.budgetChange?.active && (
          <p className="mt-1 text-xs text-ui-cyan-fg">
            Buget schimbat pe {fmtDate(u.budgetChange.date)}
            {u.budgetChange.oldBudget != null && u.budgetChange.newBudget != null ? ` (${f0(u.budgetChange.oldBudget)} → ${f0(u.budgetChange.newBudget)})` : ""}; nu îl mai schimba până pe {fmtDate(u.budgetChange.until)}.
          </p>
        )}
      </>
    );
  };
  const kindLine = (u: Unit) => `${u.kind === "adset" ? `Adset în ${u.parent ?? "—"}` : "Campanie CBO"}${u.product ? ` · ${u.product}` : ""}${u.active === false ? " · oprită" : ""}`;
  const chip = (code: UnitVerdictCode | "all", label: string, n: number) => (
    <button key={code} type="button" aria-pressed={filter === code} onClick={() => setFilter(code)}
      className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold ${filter === code ? "border-ui-accent bg-ui-accent-bg text-ui-accent-fg" : "border-ui-line2 text-ui-t2 hover:bg-ui-raised"}`}>
      {label}<span className="rounded-full bg-ui-raised px-1.5 text-xs text-ui-t3">{n}</span>
    </button>
  );
  const codesPresent = (Object.keys(UNIT_VERDICTS) as UnitVerdictCode[]).filter((c) => counts[c]);

  return (
    <div className="mx-auto flex max-w-[1320px] flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-3xl">
          <h1 className="text-[22px] font-bold tracking-tight text-ui-t1">CPA Break-even</h1>
          <p className="mt-1 text-sm text-ui-t2">Aceleași verdicte ca în emailul de dimineață, pe campanie (CBO) sau pe adset (ABO, unde se setează bugetul). CPA = cheltuiala din Meta / comenzile de pe paginile proprii, pe zile încheiate (fără azi).</p>
        </div>
        <UiButton onClick={() => { load(); loadAds(); }} disabled={busy}><RefreshCw className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} aria-hidden="true" />Reîncarcă</UiButton>
      </div>

      {error && <UiBanner tone="error">{error}</UiBanner>}
      {adsError && <UiBanner tone="error">{adsError}</UiBanner>}
      {ads && ads.error && <UiBanner tone="warning">{ads.error}</UiBanner>}

      {units.length > 0 && (
        <div role="group" aria-label="Filtrează după verdict" className="flex flex-wrap gap-2">
          {chip("all", "Toate", units.length)}
          {codesPresent.map((c) => chip(c, UNIT_VERDICTS[c].label, counts[c] as number))}
        </div>
      )}

      {/* Desktop table */}
      <UiCard className="hidden overflow-x-auto md:block">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="border-b border-ui-line text-left text-[11px] uppercase tracking-[.06em] text-ui-t3">
              <th className="p-3 font-semibold">Campanie / adset</th>
              <th className="p-3 text-right font-semibold">Buget/zi</th>
              <th className="p-3 text-right font-semibold">Cheltuit 7z</th>
              <th className="p-3 text-right font-semibold">CPA 3z</th>
              <th className="p-3 text-right font-semibold">CPA 7z</th>
              <th className="p-3 font-semibold">Față de praguri</th>
              <th className="p-3 text-right font-semibold">Scalare / max / oprire</th>
              <th className="p-3 font-semibold">Verdict</th>
            </tr>
          </thead>
          <tbody>
            {adsLoading && !ads && <tr><td colSpan={8} className="p-6 text-center text-ui-t3">Se încarcă din Meta…</td></tr>}
            {shown.map((u) => (
              <tr key={u.key} className={`border-b border-ui-line align-top last:border-0 ${u.active === false ? "opacity-60" : ""}`}>
                <td className="p-3"><span className="font-semibold text-ui-t1">{u.name}</span><span className="block text-xs text-ui-t3">{kindLine(u)}</span></td>
                <td className="p-3 text-right tabular-nums text-ui-t1">{u.dailyBudget ? f0(u.dailyBudget) : "—"}</td>
                <td className="p-3 text-right tabular-nums text-ui-t1">{f0(u.spend)}</td>
                <td className="p-3 text-right tabular-nums">{u.recent3 ? unitCpa(u.recent3.spend, u.recent3.orders, u) : <span className="text-ui-t3">—</span>}</td>
                <td className="p-3 text-right tabular-nums">{unitCpa(u.spend, u.orders, u)}</td>
                <td className="p-3"><Gauge unit={u} /></td>
                <td className="whitespace-nowrap p-3 text-right tabular-nums text-ui-t1">{u.scaleBelow ?? "—"} / {u.cpaMax ?? "—"} / {u.stopAbove ?? "—"}</td>
                <td className="p-3">{verdictCell(u)}</td>
              </tr>
            ))}
            {ads && shown.length === 0 && <tr><td colSpan={8} className="p-6 text-center text-ui-t3">{units.length === 0 ? "Nicio campanie sau adset cu vizite pe paginile proprii în perioadă." : "Niciun rezultat pentru filtrul ales."}</td></tr>}
          </tbody>
        </table>
      </UiCard>

      {/* Mobile cards */}
      <div className="flex flex-col gap-2.5 md:hidden">
        {adsLoading && !ads && <UiCard className="p-6 text-center text-ui-t3">Se încarcă din Meta…</UiCard>}
        {shown.map((u) => (
          <div key={u.key} className={`flex flex-col gap-2 rounded-[14px] border border-ui-line bg-ui-surface p-3 ${u.active === false ? "opacity-60" : ""}`}>
            <div><span className="font-semibold text-ui-t1">{u.name}</span><span className="block text-xs text-ui-t3">{kindLine(u)}</span></div>
            <div className="grid grid-cols-2 gap-2 text-[13px]">
              <span className="text-ui-t3">Buget/zi <b className="block text-ui-t1">{u.dailyBudget ? f0(u.dailyBudget) : "—"}</b></span>
              <span className="text-ui-t3">Cheltuit 7z <b className="block text-ui-t1">{f0(u.spend)}</b></span>
              <span className="text-ui-t3">CPA 3z <b className="block">{u.recent3 ? unitCpa(u.recent3.spend, u.recent3.orders, u) : "—"}</b></span>
              <span className="text-ui-t3">CPA 7z <b className="block">{unitCpa(u.spend, u.orders, u)}</b></span>
            </div>
            <Gauge unit={u} />
            <div className="text-xs text-ui-t3">Scalare / max / oprire: <b className="text-ui-t1">{u.scaleBelow ?? "—"} / {u.cpaMax ?? "—"} / {u.stopAbove ?? "—"}</b></div>
            <div>{verdictCell(u)}</div>
          </div>
        ))}
        {ads && shown.length === 0 && <UiCard className="p-6 text-center text-ui-t3">{units.length === 0 ? "Nicio campanie sau adset cu vizite pe paginile proprii în perioadă." : "Niciun rezultat pentru filtrul ales."}</UiCard>}
      </div>

      {ads && (
        <div className="rounded-xl border border-ui-line bg-ui-surface">
          <button type="button" aria-expanded={howOpen} onClick={() => setHowOpen(!howOpen)} className="flex w-full items-center gap-2 px-4 py-3 text-left text-[13.5px] font-semibold text-ui-t1">
            {howOpen ? <ChevronDown className="h-4 w-4" aria-hidden="true" /> : <ChevronRight className="h-4 w-4" aria-hidden="true" />}Cum se calculează
          </button>
          {howOpen && (
            <p className="border-t border-ui-line px-4 py-3 text-xs leading-relaxed text-ui-t3">
              CPA 7z: {fmtDate(ads.periods.from)}–{fmtDate(ads.periods.to)}, CPA 3z: {fmtDate(ads.periods.from3)}–{fmtDate(ads.periods.to)} (între paranteze: comenzile din perioadă).
              Pragurile sunt ale produsului paginii. Oprește = după cel puțin 2× CPA maxim cheltuiți în 3 zile, CPA 7z peste maxim și CPA 3z peste pragul de oprire.
              Redu = CPA 3z peste maxim și CPA 7z la cel puțin 85% din maxim. Scalează = CPA 3z sub pragul de scalare, destule comenzi în 3 zile pentru buget
              (jumătate din cât cumpără bugetul, între 8 și 15 la campanii, între 3 și 15 la adset-uri) și CPA 7z sub maxim. Campaniile și adset-urile mai noi de 3 zile
              sau cu buget schimbat în ultimele 3 zile nu primesc verdict de scalare sau oprire.
            </p>
          )}
        </div>
      )}

      <div className="pt-2">
        <h2 className="text-base font-bold text-ui-t1">Praguri pe produs</h2>
        <p className="mt-1 text-sm text-ui-t2">De aici vin pragurile de mai sus. Apasă un produs pentru calcul.</p>
      </div>

      <UiCard className="overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="border-b border-ui-line text-left text-[11px] uppercase tracking-[.06em] text-ui-t3">
              <th className="p-3 font-semibold">Produs</th>
              <th className="p-3 text-right font-semibold">Retur</th>
              <th className="p-3 text-right font-semibold">CPA maxim</th>
              <th className="p-3 text-right font-semibold">Oprește peste</th>
              <th className="p-3 text-right font-semibold">Scalează sub</th>
            </tr>
          </thead>
          <tbody>
            {loading && !data && <tr><td colSpan={5} className="p-6 text-center text-ui-t3">Se încarcă…</td></tr>}
            {data?.rows.filter((row) => row.cpaMax != null).map((row) => {
              const isOpen = open === row.product;
              return (
                <Fragment key={row.product}>
                  <tr tabIndex={0} aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : row.product)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen(isOpen ? null : row.product); } }}
                    className="cursor-pointer border-b border-ui-line hover:bg-ui-raised/60">
                    <td className="p-3 font-semibold text-ui-t1"><span className="inline-flex items-center gap-1.5">{isOpen ? <ChevronDown className="h-3.5 w-3.5 text-ui-t3" aria-hidden="true" /> : <ChevronRight className="h-3.5 w-3.5 text-ui-t3" aria-hidden="true" />}{row.product}</span></td>
                    <td className="p-3 text-right tabular-nums text-ui-t1">{pct(row.detail.retRate)} <span className="text-xs text-ui-t3">({row.detail.retRateSource === "manual" ? "manual" : row.detail.retRateSource === "default" ? "implicit" : "calculat"})</span></td>
                    <td className="p-3 text-right tabular-nums text-ui-t1">{f0(row.cpaMax)}{row.lowSample && <span title="Sub 30 de comenzi în ultimele 30 de zile sau sub 30 de comenzi cu status final pentru retur: prag nesigur" className="ml-1 text-ui-amber-fg">⚠</span>}</td>
                    <td className="p-3 text-right tabular-nums text-ui-t1">{f0(row.stopAbove)}</td>
                    <td className="p-3 text-right tabular-nums text-ui-t1">{f0(row.scaleBelow)}</td>
                  </tr>
                  {isOpen && <tr className="border-b border-ui-line bg-ui-bg"><td colSpan={5} className="p-4"><DetailBlock row={row} data={data} /></td></tr>}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </UiCard>

      {data && (
        <p className="text-xs text-ui-t3">Pragurile vin din comenzile {fmtDate(data.periods.matureFrom)}–{fmtDate(data.periods.matureTo)}, cu statusul de livrare final. Oprește peste = {data.params.stopMult}× CPA maxim, scalează sub = {data.params.scaleMult}× CPA maxim.</p>
      )}
    </div>
  );
}
