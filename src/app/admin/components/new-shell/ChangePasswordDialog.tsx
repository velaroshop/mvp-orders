"use client";

import { useEffect, useState } from "react";
import UiButton from "@/components/ui-new/Button";
import UiInput from "@/components/ui-new/Input";

/** Change-password dialog of the new interface. Same endpoint and same checks as the classic user menu. */
export default function ChangePasswordDialog({ onClose }: { onClose: () => void }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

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
    <div className="fixed inset-0 z-[100] grid place-items-center bg-black/55 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="pw-title" className="w-full max-w-[420px] overflow-hidden rounded-2xl border border-ui-line bg-ui-surface text-ui-t1 shadow-ui">
        <form onSubmit={(e) => { e.preventDefault(); void submit(); }} className="flex flex-col gap-3 p-5">
          <h3 id="pw-title" className="text-base font-bold">Schimbă parola</h3>
          <UiInput type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} placeholder="Parola curentă" maxLength={64} aria-label="Parola curentă" autoFocus />
          <UiInput type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Parola nouă (8-64 caractere)" maxLength={64} aria-label="Parola nouă" />
          <UiInput type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Confirmă parola nouă" maxLength={64} aria-label="Confirmă parola nouă" />
          {message && <p role="status" className={`text-[13px] ${message.type === "success" ? "text-ui-green-fg" : "text-ui-red-fg"}`}>{message.text}</p>}
          <div className="mt-1 flex justify-end gap-2.5">
            <UiButton variant="secondary" onClick={onClose} disabled={busy}>Renunță</UiButton>
            <UiButton type="submit" variant="primary" loading={busy}>{busy ? "Se schimbă…" : "Salvează parola"}</UiButton>
          </div>
        </form>
      </div>
    </div>
  );
}
