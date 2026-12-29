"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import UiBanner from "@/components/ui-new/Banner";
import { comboForAngle, randomCombo, reroll, type ComboPart, type ComboPick } from "@/lib/playbook/combo";
import type { Angle, Combo, PlaybookData } from "@/lib/playbook/types";
import AnglesView from "./AnglesView";
import AziView, { type ViewKey } from "./AziView";
import ListView, { comboLine } from "./ListView";
import { FormatsView, HooksView, PsychologyView, TestsView } from "./ReferenceViews";

const VIEWS: { key: ViewKey; label: string }[] = [
  { key: "azi", label: "Azi" },
  { key: "ung", label: "Unghiuri" },
  { key: "fmt", label: "Formate" },
  { key: "hook", label: "Hookuri" },
  { key: "psy", label: "Psihologie" },
  { key: "test", label: "Teste" },
  { key: "lista", label: "Lista mea" },
];

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

async function send(url: string, method: string, body: unknown) {
  const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `Eroare ${r.status}`);
  return j;
}

/** Creative Playbook: an inspiration library (angles, formats, hooks, psychology, tests) with a daily combination and a personal list */
export default function PlaybookNew() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [data, setData] = useState<PlaybookData | null>(null);
  const [error, setError] = useState("");
  const [view, setView] = useState<ViewKey>("azi");
  const [combo, setCombo] = useState<ComboPick | null>(null);
  const [openCode, setOpenCode] = useState<string | null>(null);
  const [favs, setFavs] = useState<Set<string>>(new Set());
  const [done, setDone] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState("");
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const isSuperadmin = session?.user?.activeRole === "owner" && session?.user?.isSuperadminOrg === true;

  useEffect(() => {
    if (status === "loading") return;
    if (!isSuperadmin) router.replace("/admin/orders");
  }, [status, isSuperadmin, router]);

  useEffect(() => {
    if (!isSuperadmin) return;
    fetch("/api/superadmin/playbook")
      .then(async (r) => {
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.error || `Eroare ${r.status}`);
        return j as PlaybookData;
      })
      .then((d) => {
        setData(d);
        setFavs(new Set(d.favorites));
        setDone(new Set(d.done));
        setCombo(randomCombo(d.angles));
      })
      .catch((e) => setError(e.message));
  }, [isSuperadmin]);

  const flash = useCallback((m: string) => {
    setToast(m);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2200);
  }, []);
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const toggleMark = async (mark: "fav" | "done", code: string) => {
    const setter = mark === "fav" ? setFavs : setDone;
    const on = !(mark === "fav" ? favs : done).has(code);
    const apply = (add: boolean) => setter((s) => { const n = new Set(s); if (add) n.add(code); else n.delete(code); return n; });
    apply(on);
    try {
      await send("/api/superadmin/playbook/mark", "POST", { mark, code, on });
    } catch {
      apply(!on);
      flash("Nu am putut salva");
    }
  };

  const setCombos = (fn: (c: Combo[]) => Combo[]) => setData((d) => (d ? { ...d, combos: fn(d.combos) } : d));

  const saveCombo = async () => {
    if (!combo) return;
    try {
      const saved = (await send("/api/superadmin/playbook/combo", "POST", { angle_code: combo.angle, format_code: combo.format, hook_code: combo.hook, level: combo.level })) as Combo;
      setCombos((c) => [...c, saved]);
      flash("Salvat în lista mea");
    } catch (e) {
      flash(e instanceof Error ? e.message : "Nu am putut salva");
    }
  };
  const patchCombo = async (id: string, patch: { note?: string; done?: boolean }) => {
    const before = data?.combos.find((c) => c.id === id);
    setCombos((list) => list.map((c) => (c.id === id ? { ...c, ...patch } : c)));
    try {
      await send("/api/superadmin/playbook/combo", "PATCH", { id, ...patch });
    } catch {
      if (before) setCombos((list) => list.map((c) => (c.id === id ? before : c)));
      flash("Nu am putut salva");
    }
  };
  const removeCombo = async (id: string) => {
    const before = data?.combos;
    setCombos((list) => list.filter((c) => c.id !== id));
    try {
      await send("/api/superadmin/playbook/combo", "DELETE", { id });
    } catch {
      if (before) setCombos(() => before);
      flash("Nu am putut șterge");
    }
  };

  /** Opens a view; with a code it scrolls to that card and highlights it for a moment */
  const go = (next: ViewKey, code?: string) => {
    setOpenCode(null);
    setView(next);
    window.scrollTo(0, 0);
    if (next === "ung" && code) {
      setOpenCode(code);
      return;
    }
    if (code) {
      setTimeout(() => {
        const el = document.getElementById(`pb-${code}`);
        if (!el) return;
        el.scrollIntoView({ block: "center" });
        el.classList.add("ring-2", "ring-ui-accent");
        setTimeout(() => el.classList.remove("ring-2", "ring-ui-accent"), 1700);
      }, 60);
    }
  };

  if (status === "loading" || !isSuperadmin) return null;

  return (
    <div className="mx-auto flex max-w-[1040px] flex-col gap-5">
      <nav aria-label="Secțiuni Playbook" className="flex flex-wrap gap-1 self-start rounded-2xl border border-ui-line bg-ui-surface p-1">
        {VIEWS.map((v) => (
          <button key={v.key} type="button" aria-current={view === v.key} onClick={() => go(v.key)}
            className={`rounded-xl px-3.5 py-1.5 text-[13.5px] font-semibold transition-colors ${view === v.key ? "bg-ui-t1 text-ui-bg" : "text-ui-t2 hover:text-ui-t1"}`}>
            {v.label}
            {v.key === "lista" && !!data?.combos.length && <span className="ml-1.5 font-mono text-[11px] opacity-80">{data.combos.length}</span>}
          </button>
        ))}
      </nav>

      {error && <UiBanner tone="error" onDismiss={() => setError("")}>{error}</UiBanner>}

      {data && combo && (
        <>
          {view === "azi" && (
            <AziView data={data} combo={combo} onReroll={(p: ComboPart) => setCombo((c) => (c ? reroll(c, p, data.angles) : c))} onNew={() => setCombo(randomCombo(data.angles))} onSave={saveCombo} onGo={go} onView={go} />
          )}
          {view === "ung" && (
            <AnglesView data={data} favs={favs} done={done} openCode={openCode} onOpen={setOpenCode} onToggle={toggleMark} onGo={go}
              onUse={(a: Angle) => { setCombo(comboForAngle(a)); go("azi"); flash(`Combinație nouă cu unghiul „${a.title}”`); }} />
          )}
          {view === "fmt" && <FormatsView data={data} favs={favs} onToggle={(c) => toggleMark("fav", c)} onUse={(c) => { setCombo({ ...combo, format: c }); go("azi"); flash("Formatul a intrat în combinația de azi."); }} />}
          {view === "hook" && <HooksView data={data} favs={favs} onToggle={(c) => toggleMark("fav", c)} onUse={(c) => { setCombo({ ...combo, hook: c }); go("azi"); flash("Hookul a intrat în combinația de azi."); }} />}
          {view === "psy" && <PsychologyView data={data} />}
          {view === "test" && <TestsView data={data} />}
          {view === "lista" && (
            <ListView data={data} onNote={(id, note) => patchCombo(id, { note })} onDone={(id, d) => patchCombo(id, { done: d })} onRemove={removeCombo}
              onCopy={async () => flash((await copyText(data.combos.map((c, i) => `${i + 1}. ${comboLine(data, c)}${c.note ? ` (${c.note})` : ""}${c.done ? " [făcută]" : ""}`).join("\n"))) ? "Copiat" : "Nu am putut copia automat")} />
          )}
        </>
      )}
      {toast && <div role="status" className="fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-lg bg-ui-t1 px-4 py-2 text-sm text-ui-bg">{toast}</div>}
    </div>
  );
}
