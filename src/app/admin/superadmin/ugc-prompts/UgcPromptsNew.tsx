"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Copy, Plus, Trash2 } from "lucide-react";
import type { UgcPresetRow, UgcProjectRow } from "@/lib/ugc-data";
import type { CustomOption } from "@/lib/ugc/types";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import UiConfirmDialog from "@/components/ui-new/Dialog";
import { UiField } from "@/components/ui-new/Field";
import UiInput from "@/components/ui-new/Input";
import CustomOptionsManager from "./CustomOptionsManager";
import ProjectEditor from "./ProjectEditor";
import { api } from "./shared";

/**
 * Project list of the Generator UGC. The project editor and the options manager are the same components as before
 * (they carry the autosave and all the prompt logic); they are shown inside the "ugc-skin" wrapper that gives them the new colors.
 */
export default function UgcPromptsNew() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [projects, setProjects] = useState<UgcProjectRow[]>([]);
  const [customOptions, setCustomOptions] = useState<CustomOption[]>([]);
  const [presets, setPresets] = useState<UgcPresetRow[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [product, setProduct] = useState("");
  const [error, setError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<UgcProjectRow | null>(null);

  const isSuperadmin = session?.user?.activeRole === "owner" && session?.user?.isSuperadminOrg === true;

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

  const duplicate = async (p: UgcProjectRow) => {
    try {
      await api(`/api/superadmin/ugc/projects/${p.id}/duplicate`, "POST");
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Eroare");
    }
  };

  const remove = async (p: UgcProjectRow) => {
    try {
      await api(`/api/superadmin/ugc/projects/${p.id}`, "DELETE");
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Eroare");
    }
  };

  return (
    <div className="ugc-skin mx-auto flex max-w-[1000px] flex-col gap-4">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight text-ui-t1">Generator UGC</h1>
        <p className="mt-1 max-w-[70ch] text-sm text-ui-t2">Prompturi pentru OmniFlash 1.2, construite din replicile tale și din alegerile tale. Fără AI: aceleași alegeri dau mereu același prompt.</p>
      </div>
      {error && <UiBanner tone="error" onDismiss={() => setError("")}>{error}</UiBanner>}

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
          <UiCard className="flex flex-col gap-3 p-[18px]">
            <h2 className="text-[15px] font-bold text-ui-t1">Proiect nou</h2>
            <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
              <UiField label="Nume proiect"><UiInput placeholder="Nume proiect" value={name} onChange={(e) => setName(e.target.value)} /></UiField>
              <UiField label="Numele produsului"><UiInput placeholder="Numele produsului" value={product} onChange={(e) => setProduct(e.target.value)} /></UiField>
              <UiButton variant="primary" onClick={create} className="!h-[42px]"><Plus className="h-4 w-4" aria-hidden="true" />Creează</UiButton>
            </div>
          </UiCard>

          <UiCard className="overflow-hidden">
            <div className="border-b border-ui-line px-3.5 py-3"><b className="text-ui-t1">Proiectele tale</b> <span className="text-ui-t3">· {projects.length}</span></div>
            {projects.length === 0 && <div className="p-6 text-center text-sm text-ui-t3">Niciun proiect încă.</div>}
            {projects.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center gap-2.5 border-t border-ui-line px-3.5 py-3 first:border-0">
                <button type="button" className="min-w-0 flex-1 basis-[200px] text-left" onClick={() => setOpenId(p.id)}>
                  <div className="truncate text-[14.5px] font-semibold text-ui-t1">{p.name}</div>
                  <div className="text-[12.5px] text-ui-t3">{p.product_name || "fără produs"} · modificat {new Date(p.updated_at).toLocaleDateString("ro-RO")}</div>
                </button>
                <UiButton size="sm" title="Duplică" onClick={() => duplicate(p)}><Copy className="h-3.5 w-3.5" aria-hidden="true" />Duplică</UiButton>
                <UiButton size="sm" variant="soft-danger" title="Șterge" onClick={() => setDeleteTarget(p)}><Trash2 className="h-3.5 w-3.5" aria-hidden="true" />Șterge</UiButton>
              </div>
            ))}
          </UiCard>
          <CustomOptionsManager options={customOptions} onChanged={load} />
        </>
      )}

      {deleteTarget && (
        <UiConfirmDialog tone="red" icon={<Trash2 className="h-5 w-5" />} title="Ștergi proiectul?"
          message={`Ștergi proiectul „${deleteTarget.name}” cu cele 4 cadre? Nu se poate anula.`}
          confirmLabel="Șterge proiectul" onCancel={() => setDeleteTarget(null)}
          onConfirm={() => { const p = deleteTarget; setDeleteTarget(null); void remove(p); }} />
      )}
    </div>
  );
}
