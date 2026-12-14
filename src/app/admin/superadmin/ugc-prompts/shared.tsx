"use client";

import type { Category, Library, Pick } from "@/lib/ugc/types";

export const inputCls = "w-full rounded-lg bg-zinc-900 border border-zinc-700 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-emerald-500";
export const labelCls = "block text-xs font-medium text-zinc-300 mb-1";

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
    } catch {
      /* silent */
    }
    ta.remove();
  }
}

export async function api<T>(url: string, method: string = "GET", body?: unknown): Promise<T> {
  const res = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || `Eroare ${res.status}`);
  return json as T;
}

const CUSTOM = "__custom";

/** A library picker with "Nimic" (optional) and "Altceva…" (free text, English) */
export function PickSelect({
  label,
  category,
  lib,
  pick,
  onChange,
  optional,
  suggested,
  filter,
}: {
  label: string;
  category: Category;
  lib: Library;
  pick: Pick;
  onChange: (p: Pick) => void;
  optional?: boolean;
  suggested?: string;
  filter?: (key: string) => boolean;
}) {
  const options = lib[category].filter((o) => !filter || filter(o.key));
  const isCustom = pick.custom !== undefined;
  const value = isCustom ? CUSTOM : pick.key ?? "";
  const current = lib[category].find((o) => o.key === pick.key);
  return (
    <div>
      <label className={labelCls}>
        {label}
        {suggested && <span title={suggested} className="ml-2 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-300">sugerat</span>}
      </label>
      <select
        className={inputCls}
        value={value}
        onChange={(e) => {
          const v = e.target.value;
          if (v === CUSTOM) onChange({ custom: pick.custom ?? "" });
          else if (!v) onChange({});
          else onChange({ key: v });
        }}
      >
        {(optional || !value) && <option value="">{optional ? "— nimic —" : "— alege —"}</option>}
        {options.map((o) => (
          <option key={o.key} value={o.key}>
            {o.label_ro}
          </option>
        ))}
        <option value={CUSTOM}>Altceva… (text liber, în engleză)</option>
      </select>
      {isCustom && <input className={`${inputCls} mt-1.5`} placeholder="Descrie în engleză" value={pick.custom ?? ""} onChange={(e) => onChange({ custom: e.target.value })} />}
      {!isCustom && current?.variants && current.variants.length > 1 && (
        <select className={`${inputCls} mt-1.5`} value={pick.variant ?? 0} onChange={(e) => onChange({ ...pick, variant: Number(e.target.value) })}>
          {current.variants.map((v, i) => (
            <option key={i} value={i}>
              Varianta {i + 1}: {v.length > 70 ? `${v.slice(0, 70)}…` : v}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
