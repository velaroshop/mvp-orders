"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, RotateCcw, X } from "lucide-react";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiModal from "@/components/ui-new/Modal";
import type { NavGroup } from "./menu-config";
import { MAX_TABS } from "./mobile-tabs";

/** Choose which pages sit in the bottom bar of the phone (up to 4, "Meniu" is always the last one). */
export default function MobileTabsDialog({ groups, current, onClose, onSave }: {
  groups: NavGroup[];
  /** Addresses of the shortcuts shown now */
  current: string[];
  onClose: () => void;
  /** tabs = the chosen addresses, or null to go back to the defaults of the role */
  onSave: (tabs: string[] | null) => Promise<string | null>;
}) {
  const items = groups.flatMap((g) => g.items);
  const [draft, setDraft] = useState<string[]>(current);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const item = (href: string) => items.find((it) => it.href === href);
  const move = (index: number, delta: number) =>
    setDraft((prev) => {
      const to = index + delta;
      if (to < 0 || to >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[to]] = [next[to], next[index]];
      return next;
    });

  async function submit(tabs: string[] | null) {
    setSaving(true);
    setError(null);
    const err = await onSave(tabs);
    setSaving(false);
    if (err) setError(err);
    else onClose();
  }

  const full = draft.length >= MAX_TABS;

  return (
    <UiModal
      size="md"
      title="Scurtături pe telefon"
      subtitle={<span>{draft.length} din {MAX_TABS} alese. „Meniu” rămâne mereu ultima.</span>}
      onClose={onClose}
      busy={saving}
      footer={
        <>
          <UiButton variant="ghost" size="lg" className="sm:!h-9 sm:mr-auto" onClick={() => submit(null)} disabled={saving}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" /> Resetează la implicit
          </UiButton>
          <UiButton size="lg" className="sm:!h-9" onClick={onClose} disabled={saving}>Renunță</UiButton>
          <UiButton size="lg" className="sm:!h-9" variant="primary" onClick={() => submit(draft)} loading={saving} disabled={draft.length === 0}>Salvează</UiButton>
        </>
      }
    >
      <div className="space-y-5">
        {error && <UiBanner tone="error">{error}</UiBanner>}

        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-ui-t3">În bara de jos</p>
          {draft.length === 0 && <p className="rounded-xl bg-ui-raised p-3 text-sm text-ui-t3">Alege cel puțin o pagină din lista de mai jos.</p>}
          <ol className="space-y-1.5">
            {draft.map((href, i) => {
              const it = item(href);
              if (!it) return null;
              const Icon = it.icon;
              return (
                <li key={href} className="flex items-center gap-2.5 rounded-xl border border-ui-line bg-ui-bg px-3 py-2">
                  <Icon className="h-[18px] w-[18px] shrink-0 text-ui-t2" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-ui-t1">{it.name}</span>
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Mută ${it.name} mai sus`} className="grid h-8 w-8 place-items-center rounded-lg text-ui-t2 hover:bg-ui-raised disabled:opacity-30"><ArrowUp className="h-4 w-4" aria-hidden="true" /></button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === draft.length - 1} aria-label={`Mută ${it.name} mai jos`} className="grid h-8 w-8 place-items-center rounded-lg text-ui-t2 hover:bg-ui-raised disabled:opacity-30"><ArrowDown className="h-4 w-4" aria-hidden="true" /></button>
                  <button type="button" onClick={() => setDraft((prev) => prev.filter((h) => h !== href))} aria-label={`Scoate ${it.name}`} className="grid h-8 w-8 place-items-center rounded-lg text-ui-red-fg hover:bg-ui-red-bg"><X className="h-4 w-4" aria-hidden="true" /></button>
                </li>
              );
            })}
          </ol>
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-ui-t3">Pagini disponibile</p>
          {full && <p className="mb-2 text-xs text-ui-amber-fg">Ai 4 scurtături. Scoate una ca să adaugi alta.</p>}
          <div className="space-y-3">
            {groups.map((g) => {
              const available = g.items.filter((it) => !draft.includes(it.href));
              if (available.length === 0) return null;
              return (
                <div key={g.label}>
                  <p className="mb-1 text-[11px] font-semibold uppercase tracking-widest text-ui-t3">{g.label}</p>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {available.map((it) => {
                      const Icon = it.icon;
                      return (
                        <button
                          key={it.href}
                          type="button"
                          onClick={() => setDraft((prev) => (prev.length >= MAX_TABS ? prev : [...prev, it.href]))}
                          disabled={full}
                          aria-label={`Adaugă ${it.name}`}
                          className="flex min-h-[44px] items-center gap-2.5 rounded-xl border border-ui-line px-3 py-2 text-left text-sm text-ui-t1 hover:bg-ui-raised disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Icon className="h-[18px] w-[18px] shrink-0 text-ui-t3" aria-hidden="true" />
                          <span className="min-w-0 flex-1 truncate">{it.name}</span>
                          <Plus className="h-4 w-4 shrink-0 text-ui-t3" aria-hidden="true" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </UiModal>
  );
}
