"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Dices, Search, X } from "lucide-react";
import UiButton from "@/components/ui-new/Button";
import UiInput from "@/components/ui-new/Input";
import { compatFears, compatFormats, compatHooks } from "@/lib/playbook/compat";
import { CATEGORIES, LEVELS, type Angle, type CategoryKey, type PlaybookData } from "@/lib/playbook/types";
import { CAT_COLOR, FavButton, Label, chip, linkChip } from "./Common";
import type { ViewKey } from "./AziView";

const norm = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** The 78 angles: filters by awareness level and category, search, favorites and "tested" marks; details in a side panel */
export default function AnglesView({ data, favs, done, openCode, onOpen, onToggle, onUse, onGo }: {
  data: PlaybookData;
  favs: Set<string>;
  done: Set<string>;
  openCode: string | null;
  onOpen: (code: string | null) => void;
  onToggle: (mark: "fav" | "done", code: string) => void;
  onUse: (a: Angle) => void;
  onGo: (view: ViewKey, code?: string) => void;
}) {
  const [level, setLevel] = useState(0);
  const [cat, setCat] = useState<CategoryKey | "all">("all");
  const [query, setQuery] = useState("");
  const [onlyFav, setOnlyFav] = useState(false);
  const [onlyDone, setOnlyDone] = useState(false);

  const rows = useMemo(() => {
    const q = norm(query.trim());
    return data.angles.filter(
      (a) =>
        (cat === "all" || a.category === cat) &&
        (!level || a.levels.includes(level)) &&
        (!onlyFav || favs.has(a.code)) &&
        (!onlyDone || done.has(a.code)) &&
        (!q || norm(`${a.title} ${a.definition} ${a.example} ${a.general}`).includes(q)),
    );
  }, [data.angles, cat, level, onlyFav, onlyDone, query, favs, done]);

  const open = data.angles.find((a) => a.code === openCode) ?? null;
  const step = (d: number) => {
    if (!rows.length) return;
    const i = rows.findIndex((a) => a.code === openCode);
    onOpen(rows[(i + d + rows.length) % rows.length].code);
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-ui-t1">78 de <span className="text-ui-accent">unghiuri.</span></h1>
        <p className="mt-1.5 max-w-[66ch] text-sm text-ui-t2">Fiecare unghi e un motiv pentru care cineva ar cumpăra. Filtrează după cât știe omul, apoi alege unul care ți se potrivește azi.</p>
      </div>

      <div className="grid grid-cols-2 items-end gap-2 md:grid-cols-5" role="group" aria-label="Cât știe omul înainte de reclamă">
        {LEVELS.map((l, i) => (
          <button key={l.name} type="button" aria-pressed={level === i + 1} onClick={() => setLevel(level === i + 1 ? 0 : i + 1)}
            className={`flex flex-col justify-end gap-1 rounded-xl border p-3 text-left transition-transform hover:-translate-y-0.5 ${level === i + 1 ? "border-transparent bg-ui-t1 text-ui-bg" : "border-ui-line bg-ui-surface text-ui-t1"}`}
            style={{ minHeight: 76 + i * 14 }}>
            <span className="font-mono text-[11px] opacity-80">NIVELUL {i + 1}</span>
            <b className="text-[14.5px] leading-tight">{l.name}</b>
            <span className={`text-xs ${level === i + 1 ? "opacity-80" : "text-ui-t2"}`}>{l.hint}</span>
            <span className="mt-1 block h-[5px] rounded-sm bg-gradient-to-r from-[#6c9bef] to-[#d5fa41]" style={{ width: `${(i + 1) * 20}%` }} />
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" aria-pressed={cat === "all"} className={chip(cat === "all")} onClick={() => setCat("all")}>Toate <span className="font-mono text-[11px] opacity-70">{data.angles.length}</span></button>
        {(Object.keys(CATEGORIES) as CategoryKey[]).map((k) => (
          <button key={k} type="button" aria-pressed={cat === k} className={chip(cat === k)} onClick={() => setCat(k)}>
            <span className="mr-1.5 inline-block h-[8px] w-[8px] rounded-full" style={{ background: CAT_COLOR[k] }} aria-hidden="true" />{CATEGORIES[k].name} <span className="font-mono text-[11px] opacity-70">{CATEGORIES[k].total}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ui-t3" aria-hidden="true" />
          <UiInput className="!pl-9" placeholder="Caută un unghi sau o idee" aria-label="Caută" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <button type="button" aria-pressed={onlyFav} className={chip(onlyFav)} onClick={() => setOnlyFav((v) => !v)}>★ Favorite</button>
        <button type="button" aria-pressed={onlyDone} className={chip(onlyDone)} onClick={() => setOnlyDone((v) => !v)}>✓ Testate</button>
        <UiButton variant="primary" size="md" onClick={() => rows.length && onOpen(rows[Math.floor(Math.random() * rows.length)].code)}><Dices className="h-4 w-4" aria-hidden="true" />Surprinde-mă</UiButton>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {rows.length === 0 && <div className="col-span-full rounded-2xl border border-dashed border-ui-line p-8 text-center text-sm text-ui-t3">Niciun unghi nu se potrivește. Schimbă nivelul sau căutarea.</div>}
        {rows.map((a) => {
          const color = CAT_COLOR[a.category];
          return (
            <div key={a.code} id={`pb-${a.code}`} role="button" tabIndex={0} aria-label={`Deschide ${a.title}`}
              onClick={() => onOpen(a.code)} onKeyDown={(e) => { if (e.key === "Enter") onOpen(a.code); }}
              className="relative flex cursor-pointer flex-col gap-2 overflow-hidden rounded-2xl border border-ui-line bg-ui-surface p-4 pl-5 text-left transition-colors hover:border-ui-t2">
              <span className="absolute inset-y-0 left-0 w-[5px]" style={{ background: color }} />
              {a.anchor && <span className="absolute right-3 top-3 rounded-full bg-[#d5fa41] px-2.5 py-0.5 text-[11px] font-bold text-[#10140a]">★ Ancoră</span>}
              <span className="font-mono text-xs" style={{ color }}>{a.code} · {CATEGORIES[a.category].name.toUpperCase()}{done.has(a.code) ? " · ✓ TESTAT" : ""}</span>
              <h3 className="text-[20px] font-extrabold leading-tight text-ui-t1">{a.title}</h3>
              <span className="text-sm text-ui-t2">{a.definition}</span>
              <span className="border-l-2 border-ui-line pl-2.5 text-[15px] leading-snug text-ui-t1"><Label>Model general</Label>{a.general}</span>
              <span className="mt-1 flex items-center justify-between gap-2">
                <span className="inline-flex gap-[3px]" title="Niveluri potrivite">
                  {[1, 2, 3, 4, 5].map((n) => <i key={n} className="h-1.5 w-3.5 rounded-sm" style={{ background: a.levels.includes(n) ? color : "var(--ui-line, #28313c)" }} />)}
                </span>
                <span className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                  <FavButton on={favs.has(a.code)} onClick={() => onToggle("fav", a.code)} />
                  <span className="rounded-full border border-ui-line px-2.5 py-0.5 text-xs text-ui-t2">Detalii →</span>
                </span>
              </span>
            </div>
          );
        })}
      </div>

      {open && (
        <>
          <div className="fixed inset-0 z-40 bg-black/55" onClick={() => onOpen(null)} aria-hidden="true" />
          <aside role="dialog" aria-label={`Detalii ${open.title}`} className="fixed inset-y-0 right-0 z-50 w-full max-w-[560px] overflow-auto border-l border-ui-line bg-ui-surface p-5 pt-6">
            <button type="button" aria-label="Închide" className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-ui-raised text-ui-t2 hover:text-ui-t1" onClick={() => onOpen(null)}><X className="h-4 w-4" aria-hidden="true" /></button>
            <span className="font-mono text-xs" style={{ color: CAT_COLOR[open.category] }}>{open.code} · {CATEGORIES[open.category].name.toUpperCase()}</span>
            <h2 className="mt-1 pr-10 text-[28px] font-extrabold leading-tight text-ui-t1">{open.title}</h2>
            <p className="mt-2 text-sm text-ui-t2">{open.definition}</p>

            <PanelSection title="Model general"><p className="rounded-xl border border-ui-line bg-ui-bg p-3.5 text-[16px] leading-relaxed text-ui-t1">{open.general}</p></PanelSection>
            <PanelSection title="Un exemplu concret"><p className="rounded-xl border border-ui-line bg-ui-bg p-3.5 text-[15px] leading-relaxed text-ui-t1">„{open.example}”</p></PanelSection>
            <PanelSection title="Se potrivește cu omul care...">
              <div className="flex flex-wrap gap-1.5">{open.levels.map((n) => <span key={n} className="rounded-full border border-ui-line bg-ui-raised px-3 py-1.5 text-[13px] text-ui-t1">{n}. {LEVELS[n - 1].name}</span>)}</div>
            </PanelSection>
            <PanelSection title="Merge bine cu formatele">
              <div className="flex flex-wrap gap-1.5">{compatFormats(open).map((c) => { const f = data.formats.find((x) => x.code === c); return f ? <button key={c} type="button" className={linkChip} onClick={() => onGo("fmt", c)}>{f.name}</button> : null; })}</div>
            </PanelSection>
            <PanelSection title="și cu hookurile">
              <div className="flex flex-wrap gap-1.5">{compatHooks(open).map((c) => { const h = data.hooks.find((x) => x.code === c); return h ? <button key={c} type="button" className={linkChip} onClick={() => onGo("hook", c)}>{h.name}</button> : null; })}</div>
            </PanelSection>
            <PanelSection title="Liniștește frica">
              <div className="flex flex-wrap gap-1.5">
                {compatFears(open).map((c) => { const f = data.fears.find((x) => x.code === c); return f ? <span key={c} className="rounded-full border border-ui-line bg-ui-raised px-3 py-1.5 text-[13px] text-ui-t1">{f.name}</span> : null; })}
                {compatFears(open).length === 0 && <span className="text-[13px] text-ui-t3">Nicio frică anume.</span>}
              </div>
            </PanelSection>

            <div className="mt-6 flex flex-wrap gap-2">
              {!open.list && <UiButton variant="primary" onClick={() => onUse(open)}>Folosește într-o combinație</UiButton>}
              <UiButton onClick={() => onToggle("fav", open.code)}>{favs.has(open.code) ? "★ Favorit" : "☆ Favorit"}</UiButton>
              <UiButton onClick={() => onToggle("done", open.code)}>{done.has(open.code) ? "✓ Testat (scoate)" : "✓ Marchează testat"}</UiButton>
            </div>
            <div className="mt-3 flex justify-between">
              <UiButton size="sm" variant="ghost" onClick={() => step(-1)}><ChevronLeft className="h-4 w-4" aria-hidden="true" />Anterior</UiButton>
              <UiButton size="sm" variant="ghost" onClick={() => step(1)}>Următor<ChevronRight className="h-4 w-4" aria-hidden="true" /></UiButton>
            </div>
          </aside>
        </>
      )}
    </div>
  );
}

function PanelSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-4">
      <Label>{title}</Label>
      <div className="mt-1.5">{children}</div>
    </section>
  );
}
