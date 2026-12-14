"use client";

import { useMemo, useState } from "react";
import { buildExport } from "@/lib/ugc/export";
import { profileFor } from "@/lib/ugc/modelProfiles";
import type { Library, ProjectInput, ShotInput } from "@/lib/ugc/types";
import { copyText } from "./shared";

/** Everything of the project in one place: all prompts, the Romanian overview, a .txt file */
export default function ExportPanel({ project, shots, lib, fileName }: { project: ProjectInput; shots: ShotInput[]; lib: Library; fileName: string }) {
  const [withNegative, setWithNegative] = useState(false);
  const [copied, setCopied] = useState("");
  const out = useMemo(() => buildExport(project, shots, lib, profileFor(project.global), { withNegative }), [project, shots, lib, withNegative]);
  const ok = out.blocked.length === 0 && out.prompts.length > 0;

  const copy = async (what: string, text: string) => {
    await copyText(text);
    setCopied(what);
    setTimeout(() => setCopied(""), 1500);
  };
  const download = () => {
    const blob = new Blob([`${out.summary}\n\n${out.prompts}\n`], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fileName.replace(/[^\w-]+/g, "-").toLowerCase() || "ugc"}-prompturi.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="card p-4 space-y-3">
      <h2 className="text-base font-bold text-white">Export</h2>
      <label className="flex items-center gap-2 text-sm text-zinc-200">
        <input type="checkbox" checked={withNegative} onChange={(e) => setWithNegative(e.target.checked)} />
        Negativul în interiorul promptului (altfel, separat, după fiecare prompt)
      </label>
      {out.blocked.length > 0 && (
        <ul className="space-y-1">
          {out.blocked.map((b) => (
            <li key={b.idx} className="text-sm rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-amber-300">
              C{b.idx} nu intră în export: {b.reason}
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <button disabled={!ok} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-40" onClick={() => copy("all", out.prompts)}>
          {copied === "all" ? "Copiat" : "Copiază toate prompturile"}
        </button>
        <button disabled={!out.summary} className="rounded-lg bg-zinc-800 px-4 py-2 text-sm text-zinc-100 hover:bg-zinc-700" onClick={() => copy("summary", out.summary)}>
          {copied === "summary" ? "Copiat" : "Copiază rezumatul proiectului"}
        </button>
        <button disabled={!ok} className="rounded-lg bg-zinc-800 px-4 py-2 text-sm text-zinc-100 hover:bg-zinc-700 disabled:opacity-40" onClick={download}>
          Descarcă .txt
        </button>
      </div>
      <p className="text-xs text-zinc-300">Total montat: {out.totalSeconds} s. Exportul oprește cadrele cu erori sau fără replică.</p>
    </div>
  );
}
