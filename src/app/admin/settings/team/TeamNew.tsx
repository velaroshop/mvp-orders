"use client";

import { useEffect, useState } from "react";
import { Ban, CircleCheck, Pencil, Plus, Trash2, TriangleAlert } from "lucide-react";
import type { OrganizationMember, UserRole } from "@/lib/types";
import UiBadge, { type UiTone } from "@/components/ui-new/Badge";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import UiConfirmDialog from "@/components/ui-new/Dialog";
import { UiField, UiSelect } from "@/components/ui-new/Field";
import UiInput from "@/components/ui-new/Input";

const ROLE_TONE: Record<string, UiTone> = { owner: "purple", admin: "blue", store_manager: "green" };

function roleLabel(role: UserRole): string {
  switch (role) {
    case "owner": return "Owner";
    case "admin": return "Administrator";
    case "store_manager": return "Store Manager";
    default: return role;
  }
}

function roleHint(role: UserRole): string {
  switch (role) {
    case "admin": return "Acces complet la toate funcționalitățile, exceptând gestionarea echipei";
    case "store_manager": return "Poate gestiona comenzi și vizualiza clienți (doar citire)";
    default: return "";
  }
}

export default function TeamNew() {
  const [members, setMembers] = useState<OrganizationMember[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [dialog, setDialog] = useState<{ k: "add" } | { k: "edit"; member: OrganizationMember } | { k: "delete"; member: OrganizationMember } | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  async function loadMembers() {
    try {
      setIsLoading(true);
      const response = await fetch("/api/team/members");
      if (!response.ok) throw new Error("Failed to load team members");
      const data = await response.json();
      setMembers(data.members || []);
    } catch {
      setMessage({ type: "error", text: "Eroare la încărcarea membrilor echipei" });
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadMembers();
  }, []);

  async function handleToggleActive(memberId: string, currentStatus: boolean) {
    try {
      const response = await fetch(`/api/team/members/${memberId}/toggle-active`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !currentStatus }),
      });
      if (!response.ok) { const e = await response.json(); throw new Error(e.error || "Failed to update user status"); }
      setMessage({ type: "success", text: `Utilizator ${!currentStatus ? "activat" : "dezactivat"} cu succes` });
      await loadMembers();
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "Eroare la actualizarea statusului" });
    }
  }

  async function handleDeleteMember(member: OrganizationMember) {
    try {
      const response = await fetch(`/api/team/members/${member.id}`, { method: "DELETE" });
      if (!response.ok) { const e = await response.json(); throw new Error(e.error || "Failed to delete user"); }
      setMessage({ type: "success", text: "Utilizator șters cu succes" });
      await loadMembers();
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "Eroare la ștergerea utilizatorului" });
    }
  }

  const actions = (m: OrganizationMember) =>
    m.role !== "owner" ? (
      <div className="flex items-center justify-end gap-1">
        <button type="button" onClick={() => setDialog({ k: "edit", member: m })} title="Editează" aria-label={`Editează ${m.user?.name || m.user?.email}`} className="grid h-9 w-9 place-items-center rounded-lg text-ui-t2 hover:bg-ui-raised hover:text-ui-t1"><Pencil className="h-4 w-4" aria-hidden="true" /></button>
        <button type="button" onClick={() => handleToggleActive(m.id, m.isActive)} title={m.isActive ? "Dezactivează" : "Activează"} aria-label={`${m.isActive ? "Dezactivează" : "Activează"} ${m.user?.name || m.user?.email}`} className={`grid h-9 w-9 place-items-center rounded-lg hover:bg-ui-raised ${m.isActive ? "text-ui-t2 hover:text-ui-t1" : "text-ui-green-fg"}`}>{m.isActive ? <Ban className="h-4 w-4" aria-hidden="true" /> : <CircleCheck className="h-4 w-4" aria-hidden="true" />}</button>
        <button type="button" onClick={() => setDialog({ k: "delete", member: m })} title="Șterge" aria-label={`Șterge ${m.user?.name || m.user?.email}`} className="grid h-9 w-9 place-items-center rounded-lg text-ui-t2 hover:bg-ui-red-bg hover:text-ui-red-fg"><Trash2 className="h-4 w-4" aria-hidden="true" /></button>
      </div>
    ) : <span className="text-xs italic text-ui-t3">Owner</span>;

  const status = (m: OrganizationMember) => (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${m.isActive ? "text-ui-green-fg" : "text-ui-t3"}`}><i className="h-1.5 w-1.5 rounded-full bg-current" />{m.isActive ? "Activ" : "Inactiv"}</span>
  );
  const creator = (m: OrganizationMember) => (m.creator ? <span className="text-xs text-ui-t2">{m.creator.email}</span> : <span className="text-xs italic text-ui-t3">Înregistrat singur</span>);

  return (
    <div className="mx-auto flex max-w-[1180px] flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-ui-t1">Echipă</h1>
          <p className="mt-1 text-sm text-ui-t2">Gestionează utilizatorii și rolurile din organizație</p>
        </div>
        <UiButton variant="primary" size="lg" onClick={() => setDialog({ k: "add" })}><Plus className="h-4 w-4" aria-hidden="true" />Adaugă utilizator</UiButton>
      </div>

      {message && <UiBanner tone={message.type} onDismiss={() => setMessage(null)}>{message.text}</UiBanner>}

      <UiCard className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-ui-line px-5 py-4">
          <h2 className="text-[15px] font-bold text-ui-t1">Membri echipă</h2>
          <span className="text-xs text-ui-t3">{members.length} {members.length === 1 ? "membru" : "membri"}</span>
        </div>
        {isLoading ? (
          <p className="p-12 text-center text-sm text-ui-t3">Se încarcă membrii echipei...</p>
        ) : members.length === 0 ? (
          <div className="p-12 text-center"><p className="text-sm text-ui-t2">Niciun membru în echipă.</p><p className="mt-1 text-xs text-ui-t3">Apasă „Adaugă utilizator” pentru a invita primul membru.</p></div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-[13px]">
                <thead><tr className="border-b border-ui-line text-left text-[11px] uppercase tracking-[.06em] text-ui-t3">{["Utilizator", "Rol", "Creat de", "Status", "Creat", "Acțiuni"].map((h, i) => <th key={h} className={`px-4 py-3 font-semibold ${i === 5 ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
                <tbody>
                  {members.map((m) => (
                    <tr key={m.id} className="border-b border-ui-line last:border-0 hover:bg-ui-raised/50">
                      <td className="px-4 py-3"><div className="font-semibold text-ui-t1">{m.user?.name || m.user?.email}</div><div className="text-xs text-ui-t3">{m.user?.email}</div></td>
                      <td className="px-4 py-3"><UiBadge tone={ROLE_TONE[m.role] || "gray"}>{roleLabel(m.role)}</UiBadge></td>
                      <td className="px-4 py-3">{creator(m)}</td>
                      <td className="px-4 py-3">{status(m)}</td>
                      <td className="px-4 py-3 tabular-nums text-ui-t2">{new Date(m.createdAt).toLocaleDateString("ro-RO")}</td>
                      <td className="px-4 py-3">{actions(m)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="md:hidden">
              {members.map((m) => (
                <div key={m.id} className="flex flex-col gap-2 border-t border-ui-line p-3.5 first:border-0">
                  <div className="flex items-start justify-between gap-2"><div className="min-w-0"><div className="font-semibold text-ui-t1">{m.user?.name || m.user?.email}</div><div className="truncate text-xs text-ui-t3">{m.user?.email}</div></div><UiBadge tone={ROLE_TONE[m.role] || "gray"}>{roleLabel(m.role)}</UiBadge></div>
                  <div className="flex flex-wrap items-center justify-between gap-2">{status(m)}<span className="text-xs text-ui-t3">Creat {new Date(m.createdAt).toLocaleDateString("ro-RO")}</span></div>
                  <div className="flex items-center justify-between gap-2"><span>{creator(m)}</span>{actions(m)}</div>
                </div>
              ))}
            </div>
          </>
        )}
      </UiCard>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {[["Owner", "purple", "Acces complet la toate funcționalitățile, inclusiv gestionarea echipei."], ["Administrator", "blue", "Poate gestiona comenzi, clienți, produse, magazine, landing pages și setări."], ["Store Manager", "green", "Poate gestiona comenzi parțiale și vizualiza clienți (doar citire)."]].map(([t, tone, d]) => (
          <UiCard key={t} className="flex flex-col gap-1.5 p-4"><UiBadge tone={tone as UiTone} className="self-start">{t}</UiBadge><p className="text-[13px] text-ui-t2">{d}</p></UiCard>
        ))}
      </div>

      {(dialog?.k === "add" || dialog?.k === "edit") && (
        <MemberDialog
          member={dialog.k === "edit" ? dialog.member : null}
          onClose={() => setDialog(null)}
          onSuccess={() => { const added = dialog.k === "add"; setDialog(null); setMessage({ type: "success", text: added ? "Utilizator creat cu succes" : "Utilizator actualizat cu succes" }); loadMembers(); }}
        />
      )}
      {dialog?.k === "delete" && (
        <UiConfirmDialog tone="red" icon={<TriangleAlert className="h-5 w-5" />} title="Șterge utilizator"
          message={<>Ești sigur că vrei să ștergi <b className="text-ui-t1">{dialog.member.user?.name || dialog.member.user?.email}</b>? Utilizatorul va pierde accesul la organizație și la toate datele asociate. Această acțiune nu poate fi anulată.</>}
          confirmLabel="Șterge utilizator" onCancel={() => setDialog(null)} onConfirm={() => { const m = dialog.member; setDialog(null); void handleDeleteMember(m); }} />
      )}
    </div>
  );
}

function MemberDialog({ member, onClose, onSuccess }: { member: OrganizationMember | null; onClose: () => void; onSuccess: () => void }) {
  const editing = !!member;
  const [name, setName] = useState(member?.user?.name || "");
  const [email, setEmail] = useState(member?.user?.email || "");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>(member?.role || "store_manager");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !isSubmitting) onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isSubmitting, onClose]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    try {
      const response = editing
        ? await fetch(`/api/team/members/${member!.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, email, password: password || undefined, role }) })
        : await fetch("/api/team/members", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, email, password, role }) });
      if (!response.ok) { const err = await response.json(); throw new Error(err.error || (editing ? "Failed to update user" : "Failed to create user")); }
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : editing ? "Failed to update user" : "Failed to create user");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/55 sm:items-center sm:p-4" onMouseDown={(e) => { if (e.target === e.currentTarget && !isSubmitting) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="member-title" className="max-h-[92vh] w-full overflow-y-auto rounded-t-[20px] border border-ui-line bg-ui-surface text-ui-t1 shadow-ui sm:max-w-md sm:rounded-2xl">
        <form onSubmit={handleSubmit}>
          <div className="border-b border-ui-line px-6 py-5">
            <h2 id="member-title" className="text-base font-bold">{editing ? "Editează utilizator" : "Utilizator nou"}</h2>
            <p className="mt-0.5 text-xs text-ui-t3">{editing ? "Actualizează informațiile utilizatorului" : "Creează un cont nou pentru un membru al echipei"}</p>
          </div>
          <div className="flex flex-col gap-4 px-6 py-5">
            {error && <UiBanner tone="error">{error}</UiBanner>}
            <UiField label="Nume complet"><UiInput type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ion Popescu" required autoFocus /></UiField>
            <UiField label="Adresă email"><UiInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="utilizator@exemplu.com" required /></UiField>
            {editing ? (
              <UiField label="Parolă nouă (opțional)" hint="Lasă gol pentru a păstra parola curentă"><UiInput type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Lasă gol pentru a păstra parola curentă" minLength={8} maxLength={64} /></UiField>
            ) : (
              <UiField label="Parolă" hint="8–64 de caractere"><UiInput type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="8–64 caractere" minLength={8} maxLength={64} required /></UiField>
            )}
            <UiField label="Rol" hint={roleHint(role)}>
              <UiSelect value={role} onChange={(e) => setRole(e.target.value as UserRole)} required>
                <option value="store_manager">Store Manager</option>
                <option value="admin">Administrator</option>
              </UiSelect>
            </UiField>
          </div>
          <div className="flex flex-col-reverse gap-2 border-t border-ui-line px-6 py-4 pb-[calc(16px+env(safe-area-inset-bottom,0px))] sm:flex-row sm:justify-end sm:gap-3">
            <UiButton onClick={onClose} disabled={isSubmitting} size="lg">Anulează</UiButton>
            <UiButton type="submit" variant="primary" size="lg" loading={isSubmitting}>{isSubmitting ? (editing ? "Se actualizează..." : "Se creează...") : editing ? "Actualizează utilizator" : "Creează utilizator"}</UiButton>
          </div>
        </form>
      </div>
    </div>
  );
}
