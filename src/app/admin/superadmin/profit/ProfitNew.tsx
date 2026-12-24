"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import UiBadge from "@/components/ui-new/Badge";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import UiInput from "@/components/ui-new/Input";
import { margin, money, monthLabel, shortDate, signed, type MonthRow, type Payload } from "./ProfitClassic";

function Line({ label, value, hint, strong }: { label: string; value: string; hint?: string; strong?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 py-1.5 ${strong ? "mt-1 border-t border-ui-line2 pt-3" : ""}`}>
      <div>
        <span className={strong ? "text-sm font-semibold text-ui-t1" : "text-sm text-ui-t2"}>{label}</span>
        {hint && <span className="block text-xs text-ui-t3">{hint}</span>}
      </div>
      <span className={`tabular-nums ${strong ? "text-lg font-bold text-ui-t1" : "text-sm font-medium text-ui-t1"}`}>{value}</span>
    </div>
  );
}

export default function ProfitNew() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [fixedInput, setFixedInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const isSuperadmin = session?.user?.activeRole === "owner" && session?.user?.isSuperadminOrg === true;

  useEffect(() => {
    if (status === "loading") return;
    if (!isSuperadmin) router.replace("/admin/orders");
  }, [status, isSuperadmin, router]);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/superadmin/profit");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Nu am putut încărca datele.");
      setData(json);
      setFixedInput(String(json.params.fixedMonthly || ""));
      setSelected((prev) => prev ?? json.months.find((m: MonthRow) => m.available)?.key ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Eroare");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (isSuperadmin) load();
  }, [isSuperadmin]);

  async function saveFixed() {
    setSaving(true);
    setSaveMessage(null);
    try {
      const res = await fetch("/api/superadmin/profit", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fixedMonthly: Number(fixedInput || 0) }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Nu am putut salva.");
      setSaveMessage("Salvat.");
      await load();
    } catch (e) {
      setSaveMessage(e instanceof Error ? e.message : "Eroare");
    } finally {
      setSaving(false);
    }
  }

  if (!isSuperadmin) return null;

  const month = data?.months.find((m) => m.key === selected && m.available) ?? null;
  const r = month?.result ?? null;
  const dailyOfMonth = month && data ? data.daily.filter((d) => d.day.startsWith(month.key)) : [];
  const maxAbs = Math.max(1, ...dailyOfMonth.map((d) => Math.abs(d.profit)));
  const tone = (n: number) => (n < 0 ? "text-ui-red-fg" : "text-ui-green-fg");

  // Where the net revenue goes: every cost as a share, and what is left as profit
  const split = r
    ? (() => {
        const total = Math.max(r.revenueNet, r.productCost + r.courier + r.ads + r.fixed, 1);
        const pctOf = (v: number) => `${Math.max(0, (v / total) * 100)}%`;
        return [
          { k: "Cost marfă", v: r.productCost, bar: "bg-ui-blue-fg", w: pctOf(r.productCost) },
          { k: "Curier + ambalare", v: r.courier, bar: "bg-ui-cyan-fg", w: pctOf(r.courier) },
          { k: "Reclame Meta", v: r.ads, bar: "bg-ui-purple-fg", w: pctOf(r.ads) },
          { k: "Costuri fixe", v: r.fixed, bar: "bg-ui-orange-fg", w: pctOf(r.fixed) },
          ...(r.profit > 0 ? [{ k: "Profit net", v: r.profit, bar: "bg-ui-green-fg", w: pctOf(r.profit) }] : []),
        ];
      })()
    : [];

  return (
    <div className="mx-auto flex max-w-[1180px] flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-3xl">
          <h1 className="text-[22px] font-bold tracking-tight text-ui-t1">Profit net</h1>
          <p className="mt-1 text-sm text-ui-t2">Pe luni, fără TVA, din comenzile plasate (inclusiv cele din parțiale). Se calculează doar până în ziua dinaintea celei mai recente zile cu un colet returnat, pentru că retururile ajung după câteva săptămâni.</p>
        </div>
        <UiButton onClick={load} disabled={loading}><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />Reîncarcă</UiButton>
      </div>

      {error && <UiBanner tone="error">{error}</UiBanner>}
      {data && !data.params.fixedColumn && <UiBanner tone="warning">Costurile fixe nu se pot salva încă: rulează migrarea 105 (settings.fixed_costs_monthly). Până atunci se calculează cu 0.</UiBanner>}

      {data && (
        <>
          <UiCard className="flex flex-wrap items-end gap-x-8 gap-y-4 p-4">
            <div><p className="text-xs text-ui-t3">Calculat până la</p><p className="text-sm font-semibold text-ui-t1">{data.cutoff ? shortDate(data.cutoff) : "—"}</p></div>
            <div><p className="text-xs text-ui-t3">Curier + ambalare / colet (fără TVA)</p><p className="text-sm font-semibold tabular-nums text-ui-t1">{data.params.courierPack.toFixed(2)} lei</p></div>
            <div><p className="text-xs text-ui-t3">TVA</p><p className="text-sm font-semibold text-ui-t1">{data.params.vat ? `${Math.round(data.params.vat * 100)}%` : "neplătitor"}</p></div>
            <div className="flex flex-wrap items-end gap-2">
              <div>
                <label htmlFor="profit-fixed" className="mb-1 block text-xs text-ui-t3">Costuri fixe / lună (lei)</label>
                <UiInput id="profit-fixed" type="number" min="0" value={fixedInput} onChange={(e) => setFixedInput(e.target.value)} className="!h-[38px] !w-36" />
              </div>
              <UiButton variant="primary" size="lg" className="!h-[38px]" onClick={saveFixed} loading={saving}>Salvează</UiButton>
              {saveMessage && <span role="status" className="pb-2 text-xs text-ui-t2">{saveMessage}</span>}
            </div>
          </UiCard>

          <UiCard className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-ui-line text-left text-[11px] uppercase tracking-[.06em] text-ui-t3">
                  <th className="px-4 py-3 font-semibold">Luna</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 text-right font-semibold">Comenzi</th>
                  <th className="px-4 py-3 text-right font-semibold">Venit net</th>
                  <th className="px-4 py-3 text-right font-semibold">Profit net</th>
                  <th className="px-4 py-3 text-right font-semibold" title="Profit net / venit net (încasări fără TVA)">Marjă</th>
                </tr>
              </thead>
              <tbody>
                {data.months.map((m) => (
                  <tr key={m.key} tabIndex={m.available ? 0 : undefined} aria-selected={selected === m.key} onClick={() => m.available && setSelected(m.key)}
                    onKeyDown={(e) => { if (m.available && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); setSelected(m.key); } }}
                    className={`border-b border-ui-line last:border-0 ${m.available ? "cursor-pointer hover:bg-ui-raised/60" : "opacity-60"} ${selected === m.key ? "bg-ui-accent-bg/40" : ""}`}>
                    <td className="px-4 py-3 font-medium capitalize text-ui-t1">{monthLabel(m.key)}</td>
                    <td className="px-4 py-3">
                      {!m.available ? <span className="text-xs text-ui-t3">încă fără date complete</span>
                        : m.complete ? <UiBadge tone="green" dot>complet</UiBadge>
                        : <UiBadge tone="amber" dot>incomplet · până la {shortDate(m.result!.to)}</UiBadge>}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-ui-t2">{m.result ? m.result.placed : "—"}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-ui-t2">{m.result ? money(m.result.revenueNet) : "—"}</td>
                    <td className={`px-4 py-3 text-right font-semibold tabular-nums ${m.result ? tone(m.result.profit) : "text-ui-t3"}`}>{m.result ? signed(m.result.profit) : "—"}</td>
                    <td className={`px-4 py-3 text-right tabular-nums ${m.result ? tone(m.result.profit) : "text-ui-t3"}`}>{m.result ? margin(m.result) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </UiCard>

          {r && month && (
            <>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {[["Comenzi plasate", String(r.placed), "text-ui-t1"], ["Venit net", money(r.revenueNet), "text-ui-t1"], ["Profit net", signed(r.profit), tone(r.profit)], ["Marjă de profit", margin(r), tone(r.profit)]].map(([l, v, c]) => (
                  <div key={l} className="rounded-[14px] border border-ui-line bg-ui-surface px-4 py-3.5"><div className="text-[12.5px] text-ui-t3">{l}</div><div className={`text-[22px] font-bold tabular-nums tracking-tight ${c}`}>{v}</div></div>
                ))}
              </div>

              <UiCard className="p-4">
                <h2 className="mb-3 text-sm font-bold text-ui-t1">Unde se duce venitul net</h2>
                <div className="flex h-3.5 overflow-hidden rounded-full bg-ui-raised" role="img" aria-label={split.map((s) => `${s.k} ${money(s.v)}`).join(", ")}>
                  {split.map((s) => <i key={s.k} className={`block h-full ${s.bar}`} style={{ width: s.w }} />)}
                </div>
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[12.5px] text-ui-t2">
                  {split.map((s) => <span key={s.k} className="inline-flex items-center gap-1.5"><i className={`h-2.5 w-2.5 rounded-sm ${s.bar}`} />{s.k}: <b className="tabular-nums text-ui-t1">{money(s.v)}</b></span>)}
                </div>
              </UiCard>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <UiCard className="p-4">
                  <h2 className="mb-2 text-sm font-bold text-ui-t1">
                    <span className="capitalize">{monthLabel(month.key)}</span>
                    {!month.complete && <span className="font-normal text-ui-t3"> · până la {shortDate(r.to)}</span>}
                  </h2>
                  <Line label="Comenzi plasate" value={String(r.placed)} hint={`${r.unconfirmed} neconfirmate sau anulate`} />
                  <Line label="Colete livrate" value={String(r.delivered)} />
                  <Line label="Colete returnate" value={String(r.returned)} hint={`${Math.round((1 - r.deliveredRate) * 1000) / 10}% din coletele finalizate`} />
                  <Line label="Colete în livrare" value={String(r.transit)} hint="numărate cu rata livrate/returnate de mai sus" />
                  <div className="h-2" />
                  <Line label="Venit net (fără TVA)" value={money(r.revenueNet)} />
                  <Line label="− Cost marfă" value={money(r.productCost)} />
                  <Line label="− Curier + ambalare" value={money(r.courier)} hint="pe toate coletele expediate, inclusiv cele returnate (doar dus)" />
                  <Line label="− Reclame Meta" value={money(r.ads)} />
                  <Line label="− Costuri fixe" value={money(r.fixed)} />
                  <Line label="Profit net" value={signed(r.profit)} strong />
                  <Line label="Marjă de profit" value={margin(r)} hint="profit net / venit net (încasări fără TVA)" />
                  {r.estimate.parcels > 0 && <p className="mt-2 text-xs text-ui-t3">Din care estimat: {signed(r.estimate.profit)}, din {r.estimate.parcels} colete încă în livrare.</p>}
                  <div className="mt-3 flex flex-col gap-1">
                    {r.adsDays < r.days && <p className="text-xs text-ui-amber-fg">Date Meta pentru {r.adsDays} din {r.days} zile: reclamele pot fi subestimate.</p>}
                    {r.missingCost > 0 && <p className="text-xs text-ui-amber-fg">{r.missingCost} comenzi au un produs fără preț de achiziție: costul lor de marfă e numărat incomplet.</p>}
                  </div>
                </UiCard>

                <UiCard className="p-4">
                  <h2 className="mb-1 text-sm font-bold text-ui-t1">Profit pe zile</h2>
                  <p className="mb-3 text-xs text-ui-t3">Fiecare zi include cota ei din costurile fixe.</p>
                  <div className="flex h-48 items-stretch gap-[2px]">
                    {dailyOfMonth.map((d) => {
                      const height = Math.max(2, (Math.abs(d.profit) / maxAbs) * 50);
                      return (
                        <div key={d.day} tabIndex={0} className="group relative flex min-w-0 flex-1 flex-col justify-center rounded-sm focus-visible:outline-2 focus-visible:outline-ui-accent" title={`${shortDate(d.day)}: ${signed(d.profit)} · ${d.placed} comenzi · reclame ${money(d.ads)}`} aria-label={`${shortDate(d.day)}: ${signed(d.profit)}, ${d.placed} comenzi, reclame ${money(d.ads)}`}>
                          <div className="flex flex-1 items-end">{d.profit >= 0 && <div className="w-full rounded-t-sm bg-ui-green-fg/80" style={{ height: `${height * 2}%` }} />}</div>
                          <div className="flex flex-1 items-start">{d.profit < 0 && <div className="w-full rounded-b-sm bg-ui-red-fg/80" style={{ height: `${height * 2}%` }} />}</div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-2 flex justify-between text-xs text-ui-t3">
                    <span>{dailyOfMonth[0] ? shortDate(dailyOfMonth[0].day) : ""}</span>
                    <span>{dailyOfMonth.length ? shortDate(dailyOfMonth[dailyOfMonth.length - 1].day) : ""}</span>
                  </div>
                </UiCard>
              </div>
            </>
          )}
        </>
      )}

      {loading && !data && <p className="py-8 text-center text-sm text-ui-t3">Se încarcă...</p>}
    </div>
  );
}
