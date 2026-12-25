"use client";

import { useEffect, useId, useState } from "react";
import { Ban, Check, NotebookPen, Pause } from "lucide-react";
import UiBanner from "@/components/ui-new/Banner";
import OrderChip from "./OrderChip";
import UiButton from "@/components/ui-new/Button";
import { UiField } from "@/components/ui-new/Field";
import UiInput from "@/components/ui-new/Input";
import UiModal from "@/components/ui-new/Modal";

export interface NoteLinesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (note: string) => Promise<void>;
  orderId: string;
  /** Shown under the title: the order number and its status */
  orderLabel?: string;
  orderStatus?: string;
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
  icon: React.ReactNode;
  iconTone: "red" | "orange" | "blue";
  submitIcon: React.ReactNode;
  /** Ready-made notes for line 1 (order note window) */
  presets?: { label: string; cls: string }[];
}

/** Two short lines of text (hold reason, cancel reason, order note): same behavior as the classic windows, new look. */
export default function NoteLinesModal({
  isOpen, onClose, onConfirm, orderId, orderLabel, orderStatus, title, intro, maxChars, placeholders, submitLabel, submittingLabel, closeLabel, submitVariant, errorFallback, initialNote = "", icon, iconTone, submitIcon, presets,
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
      icon={icon}
      iconTone={iconTone}
      subtitle={<OrderChip label={orderLabel} status={orderStatus} />}
      onClose={onClose}
      busy={isSubmitting}
      footer={
        <>
          <UiButton size="lg" className="sm:!h-9" onClick={onClose} disabled={isSubmitting}>{closeLabel}</UiButton>
          <UiButton size="lg" className="sm:!h-9" type="submit" form={formId} variant={submitVariant} loading={isSubmitting}>
            {!isSubmitting && submitIcon}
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
        {presets && (
          <div className="-mt-2 flex flex-wrap gap-1">
            {presets.map((preset) => (
              <button key={preset.label} type="button" onClick={() => { setLine1(preset.label.slice(0, maxChars)); setError(null); }} className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors hover:brightness-95 ${preset.cls}`}>
                {preset.label}
              </button>
            ))}
          </div>
        )}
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

const NOTE_PRESETS = [
  { label: "OK", cls: "bg-ui-green-bg text-ui-green-fg" },
  { label: "TRY 1", cls: "bg-ui-amber-bg text-ui-amber-fg" },
  { label: "TRY 2", cls: "bg-ui-orange-bg text-ui-orange-fg" },
  { label: "TRY 3", cls: "bg-ui-red-bg text-ui-red-fg" },
  { label: "ANULEAZA", cls: "bg-ui-red-bg text-ui-red-fg" },
  { label: "NR. GRESIT", cls: "bg-ui-red-bg text-ui-red-fg" },
  { label: "DUPLICAT", cls: "bg-ui-purple-bg text-ui-purple-fg" },
];

export function HoldOrderModalNew(props: NoteLinesModalProps) {
  return (
    <NoteLinesModal
      {...props}
      title="Pune comanda pe hold"
      intro="Spune de ce o pui pe hold. Motivul se vede în listă."
      icon={<Pause className="h-5 w-5" />}
      iconTone="orange"
      submitIcon={<Pause className="h-4 w-4" aria-hidden="true" />}
      maxChars={20}
      placeholders={["Motivul hold-ului...", "Detalii adiționale..."]}
      submitLabel="Pune hold"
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
      icon={<NotebookPen className="h-5 w-5" />}
      iconTone="blue"
      submitIcon={<Check className="h-4 w-4" aria-hidden="true" />}
      presets={NOTE_PRESETS}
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
      title="Anulează comanda"
      intro="Poți adăuga un motiv pentru anulare. E opțional."
      icon={<Ban className="h-5 w-5" />}
      iconTone="red"
      submitIcon={<Ban className="h-4 w-4" aria-hidden="true" />}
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
