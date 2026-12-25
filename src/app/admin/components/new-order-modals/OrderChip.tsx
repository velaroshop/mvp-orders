import UiBadge, { type UiTone } from "@/components/ui-new/Badge";

const STATUS_TONE: Record<string, UiTone> = {
  queue: "purple", testing: "blue", confirmed: "green", scheduled: "cyan", cancelled: "gray", hold: "orange", sync_error: "red", pending: "amber",
};
const STATUS_LABEL: Record<string, string> = {
  queue: "Coadă", testing: "Testare", pending: "În așteptare", scheduled: "Programată", cancelled: "Anulată", hold: "Hold", sync_error: "Eroare sync", confirmed: "Confirmată",
};

/** Under the title of an order window: the order number and its status, as in the approved design. */
export default function OrderChip({ label, status }: { label?: string; status?: string }) {
  if (!label && !status) return null;
  return (
    <>
      {label && <span className="font-semibold text-ui-t1">{label}</span>}
      {status && <UiBadge tone={STATUS_TONE[status] ?? "amber"} dot>{STATUS_LABEL[status] ?? status}</UiBadge>}
    </>
  );
}
