"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { Lock, UserRound } from "lucide-react";
import { cleanProfileName } from "@/lib/profile-name";
import { UiField } from "@/components/ui-new/Field";
import UiButton from "@/components/ui-new/Button";
import UiInput from "@/components/ui-new/Input";
import UiModal from "@/components/ui-new/Modal";

/** Account settings of the new interface: profile (display name, email read-only) and password (same endpoint and checks as the classic user menu). */
export default function AccountSettingsDialog({ onClose }: { onClose: () => void }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const { data: session, update } = useSession();
  const email = session?.user?.email || "";
  const [name, setName] = useState(session?.user?.name || "");
  const [nameMessage, setNameMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [nameBusy, setNameBusy] = useState(false);
  const nameUnchanged = name.trim().replace(/\s+/g, " ") === (session?.user?.name || "");

  async function saveName() {
    setNameMessage(null);
    const cleaned = cleanProfileName(name);
    if ("error" in cleaned) { setNameMessage({ type: "error", text: cleaned.error }); return; }
    try {
      setNameBusy(true);
      const res = await fetch("/api/user/profile", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: cleaned.name }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Nu am putut salva numele.");
      setName(data.name);
      await update(); // the greeting and the avatar change at once, without logging in again
      setNameMessage({ type: "success", text: "Numele a fost salvat." });
    } catch (error) {
      setNameMessage({ type: "error", text: error instanceof Error ? error.message : "Nu am putut salva numele." });
    } finally {
      setNameBusy(false);
    }
  }

  async function submit() {
    setMessage(null);
    if (!currentPassword || !newPassword) { setMessage({ type: "error", text: "Completează toate câmpurile." }); return; }
    if (newPassword.length < 8) { setMessage({ type: "error", text: "Parola nouă trebuie să aibă minim 8 caractere." }); return; }
    if (newPassword !== confirmPassword) { setMessage({ type: "error", text: "Parolele noi nu coincid." }); return; }
    try {
      setBusy(true);
      const response = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Eroare la schimbarea parolei.");
      setMessage({ type: "success", text: data.message });
      setCurrentPassword(""); setNewPassword(""); setConfirmPassword("");
      setTimeout(onClose, 2000);
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "Eroare la schimbarea parolei." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <UiModal
      title="Setări cont"
      icon={<UserRound className="h-5 w-5" aria-hidden="true" />}
      size="md"
      busy={busy || nameBusy}
      onClose={onClose}
      footer={<UiButton variant="secondary" size="lg" className="sm:!h-9" onClick={onClose} disabled={busy || nameBusy}>Închide</UiButton>}
    >
      <div className="flex flex-col gap-5">
        <form onSubmit={(e) => { e.preventDefault(); void saveName(); }} className="flex flex-col gap-3">
          <h4 className="text-[13px] font-bold uppercase tracking-wide text-ui-t3">Profil</h4>
          <UiField label="Email" hint="Emailul nu poate fi schimbat.">
            <div className="relative">
              <UiInput type="email" value={email} readOnly disabled className="pr-9" />
              <Lock className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ui-t3" aria-hidden="true" />
            </div>
          </UiField>
          <UiField label="Nume" hint="Salutul folosește primul cuvânt din nume.">
            <UiInput type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Numele tău" />
          </UiField>
          {nameMessage && <p role="status" className={`text-[13px] ${nameMessage.type === "success" ? "text-ui-green-fg" : "text-ui-red-fg"}`}>{nameMessage.text}</p>}
          <div className="flex justify-end">
            <UiButton type="submit" variant="primary" loading={nameBusy} disabled={nameUnchanged}>{nameBusy ? "Se salvează…" : "Salvează numele"}</UiButton>
          </div>
        </form>

        <form onSubmit={(e) => { e.preventDefault(); void submit(); }} className="flex flex-col gap-3 border-t border-ui-line pt-4">
          <h4 className="text-[13px] font-bold uppercase tracking-wide text-ui-t3">Parola</h4>
          <UiInput type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} placeholder="Parola curentă" maxLength={64} aria-label="Parola curentă" />
          <UiInput type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Parola nouă (8-64 caractere)" maxLength={64} aria-label="Parola nouă" />
          <UiInput type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Confirmă parola nouă" maxLength={64} aria-label="Confirmă parola nouă" />
          {message && <p role="status" className={`text-[13px] ${message.type === "success" ? "text-ui-green-fg" : "text-ui-red-fg"}`}>{message.text}</p>}
          <div className="mt-1 flex justify-end">
            <UiButton type="submit" variant="primary" loading={busy}>{busy ? "Se schimbă…" : "Salvează parola"}</UiButton>
          </div>
        </form>
      </div>
    </UiModal>
  );
}
