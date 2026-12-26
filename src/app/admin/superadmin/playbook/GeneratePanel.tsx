"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import { BATCH_SIZE_UI, estimateRun } from "@/lib/playbook/estimate";

type Failed = { code: string; problems: string[] };

/** Status of one scope (niche ideas or product ideas) with the button that generates the missing ones, batch by batch. */
export default function GeneratePanel({ title, nicheId, productId, total, have, onChanged }: { title: string; nicheId: string; productId: string | null; total: number; have: number; onChanged: () => void }) {
  const [phase, setPhase] = useState<"idle" | "confirm" | "running" | "done">("idle");
  const [saved, setSaved] = useState(0);
  const [failed, setFailed] = useState<Failed[]>([]);
  const [tokens, setTokens] = useState(0);
  const [error, setError] = useState("");
  const missing = total - have;
  const est = estimateRun(missing);

  const run = async () => {
    setPhase("running");
    setSaved(0);
    setFailed([]);
    setTokens(0);
    setError("");
    const skip: string[] = [];
    let ok = 0;
    let used = 0;
    const bad: Failed[] = [];
    try {
      for (let guard = 0; guard < 20; guard++) {
        const r = await fetch("/api/superadmin/playbook/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nicheId, productId, skip }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.error || `Eroare ${r.status}`);
        ok += j.saved.length;
        used += (j.usage?.prompt ?? 0) + (j.usage?.completion ?? 0);
        for (const f of j.failed as Failed[]) { bad.push(f); skip.push(f.code); }
        setSaved(ok);
        setFailed([...bad]);
        setTokens(used);
        if (j.remaining <= 0 || (j.saved.length === 0 && j.failed.length === 0)) break;
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Eroare la generare");
    }
    onChanged();
    setPhase("done");
  };

  return (
    <UiCard className="flex flex-col gap-2 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[14.5px] font-semibold text-ui-t1">{title}</div>
          <div className="text-[13px] text-ui-t2">{have} din {total} idei pregătite</div>
        </div>
        {missing > 0 && phase === "idle" && <UiButton variant="primary" size="sm" onClick={() => setPhase("confirm")}><Sparkles className="h-3.5 w-3.5" aria-hidden="true" />Generează {missing} idei lipsă</UiButton>}
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-ui-raised" aria-hidden="true"><div className="h-full bg-emerald-400" style={{ width: `${Math.round((have / total) * 100)}%` }} /></div>

      {phase === "confirm" && (
        <div className="mt-1 rounded-lg border border-ui-line p-3 text-sm text-ui-t2">
          <p>Se generează {missing} idei, câte {BATCH_SIZE_UI} într-un apel: aproximativ <b className="text-ui-t1">{est.batches} apeluri</b> și <b className="text-ui-t1">{est.tokens.toLocaleString("ro-RO")} tokeni</b> (estimare), în 1–3 minute. Ideile existente nu se schimbă.</p>
          <div className="mt-2 flex gap-2"><UiButton variant="primary" size="sm" onClick={run}>Pornește</UiButton><UiButton size="sm" onClick={() => setPhase("idle")}>Renunță</UiButton></div>
        </div>
      )}
      {phase === "running" && <p className="text-sm text-ui-t2" role="status">Se generează… {saved} idei salvate{failed.length ? `, ${failed.length} respinse` : ""}. Nu închide pagina.</p>}
      {phase === "done" && (
        <div className="flex flex-col gap-2" role="status">
          {error ? <UiBanner tone="error">{error}. Ce s-a salvat rămâne salvat; poți porni din nou pentru restul.</UiBanner> : <p className="text-sm text-ui-t2">Gata: {saved} idei salvate, {tokens.toLocaleString("ro-RO")} tokeni folosiți.</p>}
          {failed.length > 0 && (
            <div className="text-[13px] text-ui-t2">
              <b className="text-ui-t1">{failed.length} idei au fost respinse de verificarea de ton</b> și nu s-au salvat: {failed.map((f) => f.code).join(", ")}. Apasă din nou „Generează” ca să le încerce încă o dată.
              <ul className="mt-1 list-disc pl-5">{failed.slice(0, 4).map((f) => <li key={f.code}>{f.code}: {f.problems[0]}</li>)}</ul>
            </div>
          )}
          <div><UiButton size="sm" onClick={() => setPhase("idle")}>Închide</UiButton></div>
        </div>
      )}
    </UiCard>
  );
}
