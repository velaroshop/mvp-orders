"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Copy, Plus, Trash2 } from "lucide-react";
import type { UgcPresetRow, UgcProjectRow } from "@/lib/ugc-data";
import type { CustomOption } from "@/lib/ugc/types";
import CustomOptionsManager from "./CustomOptionsManager";
import ProjectEditor from "./ProjectEditor";
import { api, inputCls } from "./shared";

export default function UgcPromptsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [projects, setProjects] = useState<UgcProjectRow[]>([]);
  const [customOptions, setCustomOptions] = useState<CustomOption[]>([]);
  const [presets, setPresets] = useState<UgcPresetRow[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [product, setProduct] = useState("");
  const [error, setError] = useState("");

  const user = session?.user as { activeRole?: string; isSuperadminOrg?: boolean } | undefined;
  const isSuperadmin = user?.activeRole === "owner" && user?.isSuperadminOrg === true;

  useEffect(() => {
    if (status === "loading") return;
    if (!isSuperadmin) router.replace("/admin/orders");
  }, [status, isSuperadmin, router]);

  const load = useCallback(() => {
    api<{ projects: UgcProjectRow[] }>("/api/superadmin/ugc/projects")
      .then((d) => setProjects(d.projects))
      .catch((e) => setError(e.message));
    api<{ options: CustomOption[] }>("/api/superadmin/ugc/options")
      .then((d) => setCustomOptions(d.options))
      .catch(() => {});
    api<{ presets: UgcPresetRow[] }>("/api/superadmin/ugc/presets")
      .then((d) => setPresets(d.presets))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (isSuperadmin) load();
  }, [isSuperadmin, load]);

  if (status === "loading" || !isSuperadmin) return null;

  const create = async () => {
    try {
      const d = await api<{ project: UgcProjectRow }>("/api/superadmin/ugc/projects", "POST", { name: name || product || "Proiect nou", product_name: product });
      setName("");
      setProduct("");
      setOpenId(d.project.id);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Eroare");
    }
  };

  return (
    <div className="space-y-4 max-w-5xl">
      <div>
        <h1 className="text-xl font-bold text-white">Generator UGC</h1>
        <p className="text-sm text-zinc-300 mt-1">Prompturi pentru OmniFlash 1.2, construite din replicile tale și din alegerile tale. Fără AI: aceleași alegeri dau mereu același prompt.</p>
      </div>
      {error && <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-300">{error}</div>}

      {openId ? (
        <ProjectEditor
          key={openId}
          projectId={openId}
          customOptions={customOptions}
          presets={presets}
          onPresetsChanged={load}
          onOpen={(id) => {
            setOpenId(id);
            load();
          }}
          onBack={() => {
            setOpenId(null);
            load();
          }}
          onRenamed={load}
        />
      ) : (
        <>
          <div className="card p-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] items-end">
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1">Proiect nou</label>
              <input className={inputCls} placeholder="Nume proiect" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <input className={inputCls} placeholder="Numele produsului" value={product} onChange={(e) => setProduct(e.target.value)} />
            <button className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500" onClick={create}>
              <Plus className="w-4 h-4" /> Creează
            </button>
          </div>
          <div className="card divide-y divide-zinc-800">
            {projects.length === 0 && <div className="p-4 text-sm text-zinc-300">Niciun proiect încă.</div>}
            {projects.map((p) => (
              <div key={p.id} className="flex items-center gap-3 p-3">
                <button className="flex-1 text-left" onClick={() => setOpenId(p.id)}>
                  <div className="text-sm font-semibold text-white">{p.name}</div>
                  <div className="text-xs text-zinc-300">
                    {p.product_name || "fără produs"} · modificat {new Date(p.updated_at).toLocaleDateString("ro-RO")}
                  </div>
                </button>
                <button
                  title="Duplică"
                  className="p-2 text-zinc-300 hover:text-white"
                  onClick={async () => {
                    try {
                      await api(`/api/superadmin/ugc/projects/${p.id}/duplicate`, "POST");
                      load();
                    } catch (e) {
                      setError(e instanceof Error ? e.message : "Eroare");
                    }
                  }}
                >
                  <Copy className="w-4 h-4" />
                </button>
                <button
                  title="Șterge"
                  className="p-2 text-zinc-300 hover:text-red-400"
                  onClick={async () => {
                    if (!window.confirm(`Ștergi proiectul „${p.name}” cu cele 4 cadre? Nu se poate anula.`)) return;
                    try {
                      await api(`/api/superadmin/ugc/projects/${p.id}`, "DELETE");
                      load();
                    } catch (e) {
                      setError(e instanceof Error ? e.message : "Eroare");
                    }
                  }}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
          <CustomOptionsManager options={customOptions} onChanged={load} />
        </>
      )}
    </div>
  );
}
