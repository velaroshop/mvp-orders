"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import UiBadge, { type UiTone } from "@/components/ui-new/Badge";
import UiCard from "@/components/ui-new/Card";
import UiSegmented from "@/components/ui-new/Segmented";
import type { AdRow, AdsPayload, AdVerdictCode, CampaignRow } from "./AdsSection";

type Scored = Pick<AdRow, "key" | "name" | "spend" | "cpa" | "cpaMax" | "scaleBelow" | "stopAbove">;

const lei = (n: number) => `${Math.round(n).toLocaleString("ro-RO")} lei`;
const pct = (part: number, whole: number) => (whole > 0 ? `${((part / whole) * 100).toFixed(1).replace(".0", "").replace(".", ",")}%` : "–");

const VERDICTS: Record<AdVerdictCode, { label: string; tone: UiTone; text: string; bar: string; top: string; hint: string }> = {
  scale: { label: "Scalează", tone: "green", text: "text-ui-green-fg", bar: "border-l-ui-green-fg", top: "border-t-ui-green-fg", hint: "Aduce comenzi mult sub costul maxim" },
  watch: { label: "Urmărește", tone: "amber", text: "text-ui-amber-fg", bar: "border-l-ui-amber-fg", top: "border-t-ui-amber-fg", hint: "Nu e nici de scalat, nici de oprit încă" },
  stop: { label: "Oprește", tone: "red", text: "text-ui-red-fg", bar: "border-l-ui-red-fg", top: "border-t-ui-red-fg", hint: "A cheltuit destul și iese peste pragul de oprire" },
  reduce: { label: "Redu", tone: "orange", text: "text-ui-orange-fg", bar: "border-l-ui-orange-fg", top: "border-t-ui-orange-fg", hint: "Ultimele 3 zile peste costul maxim: scade bugetul" },
  early: { label: "Prea devreme", tone: "gray", text: "text-ui-gray-fg", bar: "border-l-ui-line2", top: "border-t-ui-line2", hint: "Prea puține date pentru o decizie" },
  paused: { label: "Pauzată", tone: "gray", text: "text-ui-gray-fg", bar: "border-l-ui-line2", top: "border-t-ui-line2", hint: "Nu mai rulează" },
  cooldown: { label: "Așteaptă", tone: "cyan", text: "text-ui-cyan-fg", bar: "border-l-ui-cyan-fg", top: "border-t-ui-cyan-fg", hint: "Buget schimbat de curând: nu mai schimba încă" },
  nospend: { label: "Fără cheltuială", tone: "gray", text: "text-ui-gray-fg", bar: "border-l-ui-line2", top: "border-t-ui-line2", hint: "Nu am găsit reclama la Meta" },
  noprice: { label: "Fără prag", tone: "gray", text: "text-ui-gray-fg", bar: "border-l-ui-line2", top: "border-t-ui-line2", hint: "Lipsește pragul de CPA" },
};

// Inside a campaign (CBO) the budget is shared by Meta, so an ad is judged by what it does to the campaign
const ROLE_LABELS: Partial<Record<AdVerdictCode, string>> = { scale: "Câștigătoare", watch: "Neutră", stop: "De scos" };
const CAMPAIGN_LABELS: Partial<Record<AdVerdictCode, string>> = { scale: "Scalează campania", watch: "Urmărește", stop: "Oprește / scade bugetul", reduce: "Redu bugetul cu 20%", cooldown: "Așteaptă după schimbarea de buget" };

const FILTERS: { id: "all" | AdVerdictCode | "quiet"; label: string }[] = [
  { id: "all", label: "Toate" },
  { id: "scale", label: "Scalează" },
  { id: "watch", label: "Urmărește" },
  { id: "stop", label: "Oprește" },
  { id: "reduce", label: "Redu" },
  { id: "cooldown", label: "Așteaptă după schimbare" },
  { id: "quiet", label: "Prea puține date / pauză" },
];

const QUIET: AdVerdictCode[] = ["early", "paused", "nospend", "noprice"];
const ORDER: AdVerdictCode[] = ["stop", "reduce", "scale", "cooldown", "watch", "early", "paused", "nospend", "noprice"];

function cpaColor(ad: Scored): string {
  if (ad.cpa === null || ad.scaleBelow === null || ad.stopAbove === null || ad.cpaMax === null) return "text-ui-t1";
  if (ad.cpa < ad.scaleBelow) return "text-ui-green-fg";
  if (ad.cpa <= ad.cpaMax) return "text-ui-green-fg";
  if (ad.cpa <= ad.stopAbove) return "text-ui-amber-fg";
  return "text-ui-red-fg";
}

function Recent3({ r, cpaMax }: { r: { spend: number; orders: number } | null; cpaMax: number | null }) {
  if (!r) return null;
  const cpa = r.orders > 0 ? r.spend / r.orders : null;
  const bad = cpaMax !== null && (cpa === null ? r.spend >= cpaMax : cpa > cpaMax);
  return (
    <span className={bad ? "text-ui-red-fg" : "text-ui-t3"}>
      Ultimele 3 zile: {lei(r.spend)} · {r.orders} {r.orders === 1 ? "comandă" : "comenzi"} · CPA {cpa === null ? "–" : lei(cpa)}
    </span>
  );
}

function Trend({ trend, pctValue }: { trend: "better" | "worse" | "same" | null; pctValue: number | null }) {
  if (!trend || pctValue === null) return null;
  return (
    <span className={trend === "better" ? "text-ui-green-fg" : trend === "worse" ? "text-ui-red-fg" : "text-ui-t3"}>
      {trend === "better" ? "▲ mai bun" : trend === "worse" ? "▼ mai slab" : "≈ la fel"}: CPA {pctValue > 0 ? "+" : ""}{pctValue}% față de perioada dinainte
    </span>
  );
}

function Numbers({ spend, ordered, item }: { spend: number; ordered: number; item: Scored }) {
  return (
    <div className="flex shrink-0 gap-5 text-right">
      <div><div className="text-[11px] uppercase tracking-wide text-ui-t3">Cheltuit</div><div className="font-bold tabular-nums text-ui-t1">{spend > 0 ? lei(spend) : "–"}</div></div>
      <div><div className="text-[11px] uppercase tracking-wide text-ui-t3">Comenzi</div><div className="font-bold tabular-nums text-ui-t1">{ordered}</div></div>
      <div><div className="text-[11px] uppercase tracking-wide text-ui-t3">CPA</div><div className={`font-bold tabular-nums ${cpaColor(item)}`}>{item.cpa === null ? "–" : lei(item.cpa)}</div></div>
    </div>
  );
}

function AdCard({ ad, role = false, plain = false }: { ad: AdRow; role?: boolean; plain?: boolean }) {
  const v = VERDICTS[ad.verdict.code];
  const label = (role && ROLE_LABELS[ad.verdict.code]) || v.label;
  return (
    <UiCard className={`border-l-4 p-3.5 sm:p-4 ${plain ? "border-l-ui-line2" : v.bar}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {!plain && <UiBadge tone={v.tone}>{label}</UiBadge>}
            <b className="break-words text-ui-t1">{ad.name}</b>
          </div>
          <p className="mt-1 break-words text-[12.5px] text-ui-t3">
            {!role && <>{ad.campaign} · </>}
            {ad.adset && <>{ad.adset} · </>}pagina <b className="font-semibold text-ui-t2">/{ad.slug}</b>
            {ad.product && <> · {ad.product}</>}
          </p>
        </div>
        <Numbers spend={ad.spend} ordered={ad.ordered} item={ad} />
      </div>
      {!plain && <p className="mt-2 text-sm text-ui-t2">{ad.verdict.reason}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ui-t3">
        <span>{ad.visits} vizite · {pct(ad.formSeen, ad.visits)} văd formularul · {pct(ad.started, ad.formSeen)} încep · {pct(ad.ordered, ad.visits)} comandă</span>
        {ad.cpaMax !== null && <span>Cost maxim pe comandă (echilibru): {lei(ad.cpaMax)}</span>}
        {!plain && <Recent3 r={ad.recent3} cpaMax={ad.cpaMax} />}
        <Trend trend={ad.trend} pctValue={ad.trendPct} />
      </div>
      {ad.diagnosis && (
        <p className="mt-2 rounded-lg bg-ui-raised px-3 py-2 text-xs text-ui-t2"><b className="text-ui-t1">Diagnostic: </b>{ad.diagnosis}</p>
      )}
    </UiCard>
  );
}

function ActionColumn({ code, ads, what }: { code: "scale" | "watch" | "stop"; ads: Scored[]; what: string }) {
  const v = VERDICTS[code];
  const spend = ads.reduce((sum, a) => sum + a.spend, 0);
  const top = [...ads].sort((a, b) => b.spend - a.spend).slice(0, 4);
  return (
    <UiCard className={`border-t-4 p-4 ${v.top}`}>
      <div className="flex items-baseline justify-between">
        <h3 className="text-[15px] font-bold text-ui-t1">{v.label}</h3>
        <span className={`text-2xl font-bold tabular-nums ${v.text}`}>{ads.length}</span>
      </div>
      <p className="text-xs text-ui-t3">{v.hint}{ads.length > 0 && <> · {lei(spend)} cheltuiți</>}</p>
      {top.length > 0 ? (
        <ul className="mt-3 space-y-1.5 text-sm">
          {top.map((a) => (
            <li key={a.key} className="flex items-baseline justify-between gap-2">
              <span className="min-w-0 truncate text-ui-t2" title={a.name}>{a.name}</span>
              <b className={`shrink-0 text-xs ${cpaColor(a)}`}>{a.cpa === null ? "fără comenzi" : `CPA ${lei(a.cpa)}`}</b>
            </li>
          ))}
          {ads.length > top.length && <li className="text-xs text-ui-t3">+ încă {ads.length - top.length} mai jos</li>}
        </ul>
      ) : (
        <p className="mt-3 text-[13px] text-ui-t3">Nicio {what} în această categorie.</p>
      )}
    </UiCard>
  );
}

function CampaignCard({ campaign, ads, plain = false }: { campaign: CampaignRow; ads: AdRow[]; plain?: boolean }) {
  const v = VERDICTS[campaign.verdict.code];
  const label = CAMPAIGN_LABELS[campaign.verdict.code] ?? v.label;
  const sorted = [...ads].sort((a, b) => ORDER.indexOf(a.verdict.code) - ORDER.indexOf(b.verdict.code) || b.spend - a.spend);
  const toRemove = plain ? [] : ads.filter((a) => a.verdict.code === "stop");
  const winners = plain ? [] : ads.filter((a) => a.verdict.code === "scale");
  const dateShort = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("ro-RO", { day: "numeric", month: "short", timeZone: "UTC" });
  return (
    <UiCard className={`border-l-4 p-3.5 sm:p-4 ${plain ? "border-l-ui-line2" : v.bar}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {!plain && <UiBadge tone={v.tone}>{label}</UiBadge>}
            <b className="break-words text-ui-t1">{campaign.name}</b>
            {campaign.active === false && <span className="text-xs text-ui-t3">(pauză)</span>}
          </div>
          <p className="mt-1 text-[12.5px] text-ui-t3">
            pagina <b className="font-semibold text-ui-t2">/{campaign.slug}</b>
            {campaign.product && <> · {campaign.product}</>} · {campaign.adCount} {campaign.adCount === 1 ? "reclamă" : "reclame"} cu cheltuială
          </p>
        </div>
        <Numbers spend={campaign.spend} ordered={campaign.ordered} item={campaign} />
      </div>

      {!plain && <p className="mt-2 text-sm text-ui-t2">{campaign.verdict.reason}</p>}
      {campaign.budgetChange && (
        <p className="mt-1 text-[12.5px] text-ui-cyan-fg">
          Ultima schimbare de buget: {dateShort(campaign.budgetChange.date)}
          {campaign.budgetChange.oldBudget !== null && campaign.budgetChange.newBudget !== null && <> ({lei(campaign.budgetChange.oldBudget)} → {lei(campaign.budgetChange.newBudget)} pe zi{campaign.budgetChange.pct !== null && <>, {campaign.budgetChange.pct > 0 ? "+" : ""}{campaign.budgetChange.pct}%</>})</>}
          {campaign.budgetChange.active && <> · următoarea schimbare după {dateShort(campaign.budgetChange.until)}</>}
        </p>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ui-t3">
        <span>{campaign.visits} vizite · {pct(campaign.formSeen, campaign.visits)} văd formularul · {pct(campaign.started, campaign.formSeen)} încep · {pct(campaign.ordered, campaign.visits)} comandă</span>
        {campaign.cpaMax !== null && <span>Cost maxim pe comandă (echilibru): {lei(campaign.cpaMax)}</span>}
        {!plain && <Recent3 r={campaign.recent3} cpaMax={campaign.cpaMax} />}
        <Trend trend={campaign.trend} pctValue={campaign.trendPct} />
      </div>

      {(toRemove.length > 0 || winners.length > 0 || campaign.idleAds.count > 0) && (
        <p className="mt-2 rounded-lg bg-ui-raised px-3 py-2 text-xs text-ui-t2">
          <b className="text-ui-t1">În campanie: </b>
          {winners.length > 0 && <>{winners.length} {winners.length === 1 ? "reclamă câștigătoare" : "reclame câștigătoare"}. </>}
          {toRemove.length > 0 && <>{toRemove.length} {toRemove.length === 1 ? "reclamă de scos" : "reclame de scos"} ({lei(toRemove.reduce((sum, a) => sum + a.spend, 0))} cheltuiți). </>}
          {campaign.idleAds.count > 0 && <>{campaign.idleAds.count} {campaign.idleAds.count === 1 ? "reclamă" : "reclame"} au cheltuit {lei(campaign.idleAds.spend)} fără vizite pe paginile tale.</>}
        </p>
      )}

      {sorted.length > 0 && (
        <details className="group mt-2">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 text-sm font-medium text-ui-t2 [&::-webkit-details-marker]:hidden">
            Reclamele din campanie ({sorted.length}) <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className="mt-2 space-y-2">
            {sorted.map((ad) => <AdCard key={ad.key} ad={ad} role plain={plain} />)}
          </div>
        </details>
      )}
    </UiCard>
  );
}

// Verdicts only for the periods they are made for (3 and 7 days); Today is incomplete, Yesterday is one noisy day, 30 days mixes old budgets
export default function AdsSectionNew({ ads, slugFiltered, decide }: { ads: AdsPayload; slugFiltered: boolean; decide: boolean }) {
  const [view, setView] = useState<"campaigns" | "ads">("campaigns");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");

  if (slugFiltered) {
    return (
      <UiCard className="p-4 text-sm text-ui-t2">
        Analiza reclamelor e pe toate paginile odată (cheltuiala unei reclame sau campanii nu se poate împărți pe pagini). Alege „Toate paginile” ca să o vezi.
      </UiCard>
    );
  }
  if (!ads) return null;
  if (!ads.connected) {
    return <div className="rounded-xl border border-ui-amber-fg/30 bg-ui-amber-bg p-4 text-sm text-ui-amber-fg">{ads.error}</div>;
  }

  const inCampaigns = view === "campaigns";
  const items: (AdRow | CampaignRow)[] = inCampaigns ? ads.campaigns : ads.rows;
  const byCode = (codes: AdVerdictCode[]) => items.filter((r) => codes.includes(r.verdict.code));
  const activeFilter = decide ? filter : "all"; // a verdict filter chosen on 3/7 days does not stay hidden on the other periods
  const visible = activeFilter === "all" ? items : activeFilter === "quiet" ? byCode(QUIET) : byCode([activeFilter]);
  const sorted = [...visible].sort((a, b) => (decide ? ORDER.indexOf(a.verdict.code) - ORDER.indexOf(b.verdict.code) : 0) || b.spend - a.spend);
  const what = inCampaigns ? "campanie" : "reclamă";

  return (
    <UiCard className="space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold text-ui-t1">Ce faci cu {inCampaigns ? "campaniile" : "reclamele"}</h2>
          <p className="mt-1 max-w-[70ch] text-[13px] text-ui-t3">
            Cheltuiala vine de la Meta, comenzile din paginile tale. Costul pe comandă (CPA) e comparat cu pragul de echilibru al produsului din pagina Break-even (preț, cost produs, confirmări, retururi).
            {inCampaigns && " Bugetul se decide pe campanie; reclamele din ea arată ce o trage în sus și ce o strică."}
          </p>
        </div>
        <UiSegmented<"campaigns" | "ads"> label="Vedere" value={view} onChange={(id) => { setView(id); setFilter("all"); }} options={[{ value: "campaigns", label: "Campanii" }, { value: "ads", label: "Reclame" }]} />
      </div>

      {ads.error && <div className="rounded-xl border border-ui-amber-fg/30 bg-ui-amber-bg p-3 text-sm text-ui-amber-fg">{ads.error}</div>}

      {!decide && (
        <div className="rounded-xl bg-ui-raised p-3 text-sm text-ui-t2">
          Pe această perioadă vezi doar cifrele. Verdictele (scalează / urmărește / oprește) se văd pe <b className="text-ui-t1">3 zile</b> sau <b className="text-ui-t1">Ultimele 7 zile</b>, singurele perioade pe care o decizie de buget are sens.
        </div>
      )}

      {decide && (
        <div className="grid gap-3 md:grid-cols-3">
          <ActionColumn code="scale" ads={byCode(["scale"])} what={what} />
          <ActionColumn code="watch" ads={byCode(["watch"])} what={what} />
          <ActionColumn code="stop" ads={byCode(["stop"])} what={what} />
        </div>
      )}

      {decide && (
        <details className="group rounded-xl border border-ui-line p-3 text-sm text-ui-t2">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 font-semibold text-ui-t1 [&::-webkit-details-marker]:hidden">
            Cum se decide verdictul <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li><b className="text-ui-green-fg">Scalează</b>: CPA din perioada aleasă sub 70% din costul maxim pe comandă, cu cel puțin 10 comenzi pe campanie (5 pe o reclamă singură), <b>și</b> ultimele 3 zile sub costul maxim (nu scalezi o campanie care tocmai s-a stricat).</li>
            <li><b className="text-ui-red-fg">Oprește</b>: a cheltuit cel puțin de 2 ori costul maxim și are zero comenzi sau CPA peste 150% din el, fie în toată perioada, fie (doar la campanii) în ultimele 3 zile.</li>
            <li><b className="text-ui-cyan-fg">Așteaptă</b>: ai schimbat bugetul campaniei de curând (detectat automat din jurnalul Meta). Nu o mai propun pentru scalare timp de 3 zile, ziua schimbării numărând ca prima.</li>
            <li><b className="text-ui-amber-fg">Urmărește</b>: tot ce e între; nu e încă nici de scalat, nici de oprit.</li>
            <li><b>Prea devreme</b>: sub 50 de vizite și sub costul maxim cheltuit; nu o judecăm.</li>
            <li>Verificarea pe ultimele 3 zile se face automat când perioada aleasă e mai lungă de 3 zile. Pe „3 zile”, „Ieri” sau „Azi” perioada însăși e verificarea.</li>
            <li>Trendul compară CPA-ul cu perioada de aceeași lungime dinainte. În vederea pe reclame, diagnosticul compară pașii reclamei (formular văzut, început, trimis) cu media paginii.</li>
          </ul>
        </details>
      )}

      {decide && (
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtre">
          {FILTERS.map((f) => {
            const count = f.id === "all" ? items.length : f.id === "quiet" ? byCode(QUIET).length : byCode([f.id]).length;
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-semibold ${filter === f.id ? "border-ui-accent bg-ui-accent-bg text-ui-accent-fg" : "border-ui-line bg-ui-surface text-ui-t2 hover:bg-ui-raised"}`}
              >
                {f.label} <span className="tabular-nums text-ui-t3">{count}</span>
              </button>
            );
          })}
        </div>
      )}

      {sorted.length === 0 ? (
        <p className="text-[13.5px] text-ui-t3">Nicio {what} în această categorie, în perioada aleasă.</p>
      ) : (
        <div className="space-y-2.5">
          {inCampaigns
            ? (sorted as CampaignRow[]).map((c) => <CampaignCard key={c.key} campaign={c} ads={ads.rows.filter((r) => r.campaignId === c.key)} plain={!decide} />)
            : (sorted as AdRow[]).map((ad) => <AdCard key={ad.key} ad={ad} plain={!decide} />)}
        </div>
      )}

      {ads.otherSpend && ads.otherSpend.total > 0 && (
        <p className="text-xs text-ui-t3">
          Alte {ads.otherSpend.count} reclame au cheltuit {lei(ads.otherSpend.total)} fără să aducă vizite pe paginile proprii (alte pagini sau magazine). Nu sunt judecate aici.
        </p>
      )}
    </UiCard>
  );
}
