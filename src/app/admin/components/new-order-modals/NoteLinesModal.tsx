"use client";

import { useEffect, useId, useState } from "react";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import { UiField } from "@/components/ui-new/Field";
import UiInput from "@/components/ui-new/Input";
import UiModal from "@/components/ui-new/Modal";

export interface NoteLinesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (note: string) => Promise<void>;
  orderId: string;
}

interface Props extends NoteLinesModalProps {
  title: string;
  intro?: string;
  maxChars: number;
  placeholders: [string, string];
  submitLabel: string;
  submittingLabel: string;
  closeLabel: string;
  submitVariant: "primary" | "danger";
  errorFallback: string;
  /** Text the two lines start with (the note window shows the current note) */
  initialNote?: string;
}

/** Two short lines of text (hold reason, cancel reason, order note): same behavior as the classic windows, new look. */
export default function NoteLinesModal({
  isOpen, onClose, onConfirm, orderId, title, intro, maxChars, placeholders, submitLabel, submittingLabel, closeLabel, submitVariant, errorFallback, initialNote = "",
}: Props) {
  const [line1, setLine1] = useState("");
  const [line2, setLine2] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const formId = useId();

  // Populate fields when the window opens
  useEffect(() => {
    if (isOpen) {
      const lines = initialNote.split("\n");
      setLine1(lines[0]?.slice(0, maxChars) || "");
      setLine2(lines[1]?.slice(0, maxChars) || "");
      setError(null);
      setIsSubmitting(false);
    }
  }, [isOpen, orderId, initialNote, maxChars]);

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    try {
      // Combine lines into note (filter empty lines)
      const note = [line1.trim(), line2.trim()].filter((line) => line.length > 0).join("\n");
      await onConfirm(note);
      onClose();
    } catch (err) {
      console.error(errorFallback, err);
      setError(err instanceof Error ? err.message : errorFallback);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <UiModal
      size="md"
      title={title}
      onClose={onClose}
      busy={isSubmitting}
      footer={
        <>
          <UiButton size="lg" className="sm:!h-9" onClick={onClose} disabled={isSubmitting}>{closeLabel}</UiButton>
          <UiButton size="lg" className="sm:!h-9" type="submit" form={formId} variant={submitVariant} loading={isSubmitting}>
            {isSubmitting ? submittingLabel : submitLabel}
          </UiButton>
        </>
      }
    >
      <form id={formId} onSubmit={handleSubmit} className="space-y-4">
        {intro && <p className="text-sm text-ui-t2">{intro}</p>}
        <UiField label={`Linia 1 (${line1.length}/${maxChars})`}>
          <UiInput
            type="text"
            value={line1}
            onChange={(e) => { setLine1(e.target.value.slice(0, maxChars)); setError(null); }}
            maxLength={maxChars}
            placeholder={placeholders[0]}
            autoFocus
          />
        </UiField>
        <UiField label={`Linia 2 (${line2.length}/${maxChars})`}>
          <UiInput
            type="text"
            value={line2}
            onChange={(e) => { setLine2(e.target.value.slice(0, maxChars)); setError(null); }}
            maxLength={maxChars}
            placeholder={placeholders[1]}
          />
        </UiField>
        {error && <UiBanner tone="error">{error}</UiBanner>}
      </form>
    </UiModal>
  );
}

export function HoldOrderModalNew(props: NoteLinesModalProps) {
  return (
    <NoteLinesModal
      {...props}
      title="Pune comanda pe hold"
      maxChars={20}
      placeholders={["Motivul hold-ului...", "Detalii adiționale..."]}
      submitLabel="Pune pe hold"
      submittingLabel="Se salvează..."
      closeLabel="Renunță"
      submitVariant="primary"
      errorFallback="Eroare la punerea comenzii pe hold"
    />
  );
}

export function OrderNoteModalNew(props: NoteLinesModalProps & { currentNote?: string }) {
  const { currentNote = "", ...rest } = props;
  return (
    <NoteLinesModal
      {...rest}
      title="Notă comandă"
      maxChars={30}
      placeholders={["Notă linia 1...", "Notă linia 2..."]}
      submitLabel="Salvează nota"
      submittingLabel="Se salvează..."
      closeLabel="Renunță"
      submitVariant="primary"
      errorFallback="Eroare la salvarea notei"
      initialNote={currentNote}
    />
  );
}

export function CancelOrderModalNew(props: NoteLinesModalProps) {
  return (
    <NoteLinesModal
      {...props}
      title="Anulare comandă"
      intro="Adaugă un motiv pentru anularea comenzii (opțional):"
      maxChars={20}
      placeholders={["Motivul anulării...", "Detalii adiționale..."]}
      submitLabel="Anulează comanda"
      submittingLabel="Se anulează..."
      closeLabel="Renunță"
      submitVariant="danger"
      errorFallback="Eroare la anularea comenzii"
    />
  );
}
