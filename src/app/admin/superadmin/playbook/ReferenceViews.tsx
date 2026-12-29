"use client";

import { useState } from "react";
import type { FormatKind, PlaybookData } from "@/lib/playbook/types";
import { FORMAT_COLOR, FavButton, HOOK_COLOR, Label, MiniCard, PageHead, chip } from "./Common";

const KIND_LABEL: Record<FormatKind | "all", string> = { all: "Toate", Static: "Statice", Video: "Video", "Text lung": "Text" };
const KIND_COLOR: Record<FormatKind, string> = { Static: "#2dc4b2", Video: "#f08a3c", "Text lung": "#a98beb" };

export function FormatsView({ data, favs, onToggle, onUse }: { data: PlaybookData; favs: Set<string>; onToggle: (code: string) => void; onUse: (code: string) => void }) {
  const [kind, setKind] = useState<FormatKind | "all">("all");
  const [onlyFav, setOnlyFav] = useState(false);
  const rows = data.formats.filter((f) => (kind === "all" || f.kind === kind) && (!onlyFav || favs.has(f.code)));
  return (
    <div className="flex flex-col gap-4">
      <PageHead title={`${data.formats.length} de formate`} accent="care vând." text="Același unghi arată altfel într-un static, într-un video sau într-un articol. Alege un format care ți se potrivește azi." />
      <div className="flex flex-wrap gap-2">
        {(Object.keys(KIND_LABEL) as (FormatKind | "all")[]).map((k) => <button key={k} type="button" aria-pressed={kind === k} className={chip(kind === k)} onClick={() => setKind(k)}>{KIND_LABEL[k]}</button>)}
        <button type="button" aria-pressed={onlyFav} className={chip(onlyFav)} onClick={() => setOnlyFav((v) => !v)}>★ Favorite</button>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {rows.length === 0 && <div className="col-span-full rounded-2xl border border-dashed border-ui-line p-8 text-center text-sm text-ui-t3">Niciun format nu se potrivește.</div>}
        {rows.map((f) => (
          <div key={f.code} id={`pb-${f.code}`} className="relative flex flex-col gap-2 overflow-hidden rounded-2xl border border-ui-line bg-ui-surface p-4 pl-5">
            <span className="absolute inset-y-0 left-0 w-[5px]" style={{ background: FORMAT_COLOR }} />
            <span className="flex items-center gap-2 font-mono text-xs text-ui-t3">{f.code}<span className="rounded-full border px-2 py-px text-[11px]" style={{ color: KIND_COLOR[f.kind], borderColor: KIND_COLOR[f.kind] }}>{KIND_LABEL[f.kind]}</span></span>
            <h3 className="text-[20px] font-extrabold leading-tight text-ui-t1">{f.name}</h3>
            <p className="text-sm text-ui-t2">{f.what}</p>
            <ol className="list-decimal pl-5 text-[13.5px] text-ui-t2">{f.structure.map((s) => <li key={s}>{s}</li>)}</ol>
            <p className="text-[13px] text-ui-t2"><b className="text-ui-t1">De ce vinde:</b> {f.why}</p>
            <p className="border-l-2 border-ui-line pl-2.5 text-[15px] leading-snug text-ui-t1"><Label>Cum ar arăta</Label>{f.example}</p>
            {f.guide && (
              <details className="text-[13.5px] text-ui-t2">
                <summary className="cursor-pointer py-1">Stilul pozei, pe scurt</summary>
                <ul className="list-disc pl-5">{f.guide.map((g) => <li key={g}>{g}</li>)}</ul>
              </details>
            )}
            <span className="mt-1 flex items-center justify-between gap-2">
              <FavButton on={favs.has(f.code)} onClick={() => onToggle(f.code)} />
              <button type="button" className="rounded-lg bg-ui-accent px-3 py-1.5 text-[12.5px] font-semibold text-white hover:bg-ui-accent-h" onClick={() => onUse(f.code)}>Folosește într-o combinație</button>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function HooksView({ data, favs, onToggle, onUse }: { data: PlaybookData; favs: Set<string>; onToggle: (code: string) => void; onUse: (code: string) => void }) {
  const [onlyFav, setOnlyFav] = useState(false);
  const rows = data.hooks.filter((h) => !onlyFav || favs.has(h.code));
  return (
    <div className="flex flex-col gap-4">
      <PageHead title="Formule de" accent="hook." text="Primele cuvinte hotărăsc dacă se opresc. Alege o formulă și adaptează-o." />
      <div className="flex gap-2"><button type="button" aria-pressed={onlyFav} className={chip(onlyFav)} onClick={() => setOnlyFav((v) => !v)}>★ Favorite</button></div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {rows.length === 0 && <div className="col-span-full rounded-2xl border border-dashed border-ui-line p-8 text-center text-sm text-ui-t3">Niciun hook nu se potrivește.</div>}
        {rows.map((h) => (
          <div key={h.code} id={`pb-${h.code}`} className="relative flex flex-col gap-2 overflow-hidden rounded-2xl border border-ui-line bg-ui-surface p-4 pl-5">
            <span className="absolute inset-y-0 left-0 w-[5px]" style={{ background: HOOK_COLOR }} />
            <span className="font-mono text-xs text-ui-t3">{h.code}</span>
            <h3 className="text-[20px] font-extrabold leading-tight text-ui-t1">{h.name}</h3>
            <p className="text-sm text-ui-t2">{h.def}</p>
            <p className="border-l-2 border-ui-line pl-2.5 text-[15px] leading-snug text-ui-t1"><Label>Model</Label>{h.model}</p>
            <ul className="list-disc pl-5 text-[13.5px] text-ui-t2">{h.examples.map((x) => <li key={x}>{x}</li>)}</ul>
            <span className="mt-1 flex items-center justify-between gap-2">
              <FavButton on={favs.has(h.code)} onClick={() => onToggle(h.code)} />
              <button type="button" className="rounded-lg bg-ui-accent px-3 py-1.5 text-[12.5px] font-semibold text-white hover:bg-ui-accent-h" onClick={() => onUse(h.code)}>Folosește într-o combinație</button>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PsychologyView({ data }: { data: PlaybookData }) {
  return (
    <div className="flex flex-col gap-4">
      <PageHead title="Cum" accent="cumpără ea." text="Frici de liniștit, tehnici de întărit o idee și felul în care decid femeile. Pentru inspirație, nu se copiază." />
      <Section title="Cele 6 frici" text="O garanție acoperă de obicei o singură frică. Alege-o pe cea la care răspunde reclama ta.">
        {data.fears.map((f) => <MiniCard key={f.code} tag="Frica" title={f.name} lines={[{ text: f.def }, { text: f.answer, strong: true }]} />)}
      </Section>
      <Section title="13 tehnici de întărit o idee" text="Alegi una și o adaugi la un unghi. Nu le pui pe toate odată.">
        {data.techniques.map((t) => <MiniCard key={t.code} tag={t.code} title={t.name} lines={[{ text: t.def }]} />)}
      </Section>
      <Section title="Cum decide o femeie" text="Șase pași, în ordine. Reclama ta răspunde la pasul în care e ea.">
        {data.steps.map((s, i) => <MiniCard key={s.code} tag={`Pasul ${i + 1}`} title={s.name} lines={[{ text: s.def }, { text: s.tip, strong: true }]} />)}
      </Section>
      <Section title="12 lucruri care o influențează" text="">
        {data.effects.map((e, i) => <MiniCard key={e.code} tag={String(i + 1).padStart(2, "0")} title={e.name} lines={[{ text: e.def }]} />)}
      </Section>
    </div>
  );
}

function Section({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <section className="mt-2">
      <h2 className="text-xl font-bold text-ui-t1">{title}</h2>
      {text && <p className="mb-3 mt-1 max-w-[70ch] text-sm text-ui-t2">{text}</p>}
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </section>
  );
}

export function TestsView({ data }: { data: PlaybookData }) {
  return (
    <div className="flex flex-col gap-4">
      <PageHead title="Cum" accent="testezi." text="Patru moduri simple de a afla ce funcționează, fără să schimbi totul odată." />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {data.tests.map((t) => (
          <div key={t.code} className="flex flex-col gap-2 rounded-2xl border border-ui-line bg-ui-surface p-4">
            <h3 className="text-[19px] font-extrabold text-ui-t1">{t.name}</h3>
            <p className="text-sm text-ui-t1">{t.how}</p>
            <p className="text-[13.5px] text-ui-t2"><b className="text-ui-t1">Afli:</b> {t.learn}</p>
          </div>
        ))}
      </div>
      <h2 className="mt-2 text-xl font-bold text-ui-t1">Reguli de copy</h2>
      <p className="rounded-2xl border border-ui-line bg-ui-surface p-4 text-[14.5px] leading-relaxed text-ui-t1">{data.copyRules}</p>
    </div>
  );
}
