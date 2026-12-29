import { describe, expect, it } from "vitest";
import { deriveTrackingStatus } from "../tracking-status";

const ev = (recordedOn: string, description: string) => ({ recordedOn, description });

describe("deriveTrackingStatus", () => {
  it("keeps a real status from Helpship", () => {
    expect(deriveTrackingStatus("Returned", [ev("2026-12-29T10:00:00", "Livrat la destinatar")])).toBe("Returned");
    expect(deriveTrackingStatus("InTransit", [])).toBe("InTransit");
  });

  it("uses the events when the status is empty or Unknown", () => {
    const scanned = [ev("2026-12-28T10:47:00", "Intrare in depozit")];
    expect(deriveTrackingStatus("", scanned)).toBe("InTransit");
    expect(deriveTrackingStatus(null, scanned)).toBe("InTransit");
    expect(deriveTrackingStatus("Unknown", scanned)).toBe("InTransit");
  });

  it("reads the delivery and the last mile from the latest event, whatever the order of the list", () => {
    const events = [
      ev("2026-12-29T14:52:00", "Livrat la destinatar (confirmat) 29.12.2026 15:52"),
      ev("2026-12-29T07:34:00", "Spre destinatar 29.12.2026 08:34"),
      ev("2026-12-28T10:47:00", "Intrare in depozit"),
    ];
    expect(deriveTrackingStatus("", events)).toBe("Delivered");
    expect(deriveTrackingStatus("", events.slice().reverse())).toBe("Delivered");
    expect(deriveTrackingStatus("", events.slice(1))).toBe("OnDelivery");
  });

  it("does not take an earlier delivery event over a later one", () => {
    expect(deriveTrackingStatus("", [ev("2026-12-29T10:00:00", "Livrat la destinatar"), ev("2026-12-30T09:00:00", "Intrare in depozit")])).toBe("InTransit");
  });

  it("matches the text without diacritics or case", () => {
    expect(deriveTrackingStatus(null, [ev("2026-12-29T10:00:00", "LIVRAT LA DESTINATAR")])).toBe("Delivered");
    expect(deriveTrackingStatus(null, [{ recordedOn: "2026-12-29T10:00:00", message: "Spre destinatar" }])).toBe("OnDelivery");
  });

  it("leaves the status as it is when there are no events", () => {
    expect(deriveTrackingStatus("", [])).toBe("");
    expect(deriveTrackingStatus(null, null)).toBeNull();
    expect(deriveTrackingStatus("Unknown", undefined)).toBe("Unknown");
    expect(deriveTrackingStatus("", [{ recordedOn: null, description: "Livrat la destinatar" }])).toBe("");
  });
});
