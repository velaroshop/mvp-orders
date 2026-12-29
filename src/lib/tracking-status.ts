// Helpship fills its status field later than the courier scans arrive: a parcel can have events for a day and still show an empty status.
// When the status is empty (or "Unknown") and there are events, the status is taken from the latest event.

export type TrackingEventLike = { recordedOn?: string | null; description?: string | null; message?: string | null };

const normalize = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function deriveTrackingStatus(status: string | null | undefined, events: TrackingEventLike[] | null | undefined): string | null {
  if (status && status !== "Unknown") return status;
  const dated = (events ?? []).filter((e) => !!e?.recordedOn);
  if (!dated.length) return status ?? null;
  const latest = dated.reduce((a, b) => ((b.recordedOn ?? "") > (a.recordedOn ?? "") ? b : a));
  const text = normalize(`${latest.description ?? ""} ${latest.message ?? ""}`);
  if (text.includes("livrat la destinatar")) return "Delivered";
  if (text.includes("spre destinatar")) return "OnDelivery";
  return "InTransit";
}
