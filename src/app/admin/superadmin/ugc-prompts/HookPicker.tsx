"use client";

import { useState } from "react";
import { HOOKS, renderHook } from "@/lib/ugc/library/hooks";
import { inputCls, labelCls } from "./shared";

/** The 10 hook openers in Romanian; picking one puts it at the start of the line (the user keeps writing the rest) */
export default function HookPicker({ productName, onInsert }: { productName: string; onInsert: (text: string) => void }) {
  const [key, setKey] = useState("");
  const [vars, setVars] = useState<Record<string, string>>({});
  const hook = HOOKS.find((h) => h.key === key);
  const text = hook ? renderHook(hook, { ...vars, produs: productName }) : "";
  const missing = !!text && /\{\w+\}/.test(text);
  return (
    <div className="rounded-lg border border-zinc-800 p-3 space-y-2">
      <label className={labelCls}>Hook de început (opțional)</label>
      <select className={inputCls} value={key} onChange={(e) => setKey(e.target.value)}>
        <option value="">— alege un hook —</option>
        {HOOKS.map((h) => (
          <option key={h.key} value={h.key}>
            {h.ro}
          </option>
        ))}
      </select>
      {hook?.placeholders.map((p) => (
        <input key={p} className={inputCls} placeholder={`Completează: ${p.replace("_", " ")}`} value={vars[p] ?? ""} onChange={(e) => setVars({ ...vars, [p]: e.target.value })} />
      ))}
      {hook && (
        <div className="flex items-center gap-3">
          <span className="text-sm text-zinc-300 flex-1">{text}</span>
          <button
            disabled={missing}
            className="rounded-lg bg-zinc-800 px-3 py-1.5 text-sm text-zinc-100 hover:bg-zinc-700 disabled:opacity-40"
            onClick={() => {
              onInsert(text);
              setKey("");
            }}
          >
            Pune la începutul replicii
          </button>
        </div>
      )}
    </div>
  );
}
