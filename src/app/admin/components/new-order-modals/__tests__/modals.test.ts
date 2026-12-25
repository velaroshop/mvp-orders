// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import HoldOrderModal from "../../HoldOrderModal";
import OrderNoteModal from "../../OrderNoteModal";
import CancelOrderModal from "../../CancelOrderModal";
import SyncStatusModal from "../../SyncStatusModal";
import ConfirmScheduledOrderModal from "../../ConfirmScheduledOrderModal";
import DuplicateOrderWarningModal from "../../DuplicateOrderWarningModal";
import { HoldOrderModalNew, OrderNoteModalNew, CancelOrderModalNew } from "../NoteLinesModal";
import SyncStatusModalNew from "../SyncStatusModalNew";
import ConfirmScheduledOrderModalNew from "../ConfirmScheduledOrderModalNew";
import DuplicateOrderWarningModalNew from "../DuplicateOrderWarningModalNew";
import WhatsAppInfoModalNew from "../WhatsAppInfoModalNew";

vi.mock("next/link", () => ({ default: ({ children, ...p }: { children: unknown }) => createElement("a", p as object, children as never) }));

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const noteCases: [string, unknown, unknown, object][] = [
  ["hold", HoldOrderModal, HoldOrderModalNew, {}],
  ["note", OrderNoteModal, OrderNoteModalNew, { currentNote: "veche\na doua" }],
  ["cancel", CancelOrderModal, CancelOrderModalNew, {}],
];

async function noteScenario(Comp: unknown, extra: object, fail: boolean) {
  const calls: string[] = [];
  const onClose = vi.fn();
  const onConfirm = vi.fn(async (note: string) => { calls.push(note); if (fail) throw new Error("boom"); });
  const { container } = render(createElement(Comp as never, { isOpen: true, onClose, onConfirm, orderId: "o1", ...extra } as never));
  const inputs = container.querySelectorAll("input");
  fireEvent.change(inputs[0], { target: { value: "x".repeat(50) } });
  fireEvent.change(inputs[1], { target: { value: "  linia doi " } });
  const valuesAfterTyping = [(inputs[0] as HTMLInputElement).value.length, (inputs[1] as HTMLInputElement).value];
  fireEvent.submit(container.querySelector("form")!);
  await waitFor(() => expect(onConfirm).toHaveBeenCalled());
  await waitFor(() => (fail ? expect(screen.getByText("boom")).toBeTruthy() : expect(onClose).toHaveBeenCalled()));
  return { calls, closed: onClose.mock.calls.length, valuesAfterTyping };
}

describe("two-line note windows", () => {
  it.each(noteCases)("%s: new window behaves like the classic one", async (_n, Classic, New, extra) => {
    const a = await noteScenario(Classic, extra, false);
    cleanup();
    const b = await noteScenario(New, extra, false);
    expect(b).toEqual(a);
    cleanup();
    const c = await noteScenario(Classic, extra, true);
    cleanup();
    const d = await noteScenario(New, extra, true);
    expect(d).toEqual(c);
    expect(d.closed).toBe(0);
  });

  it("note window shows the current note in both lines", () => {
    const { container } = render(createElement(OrderNoteModalNew, { isOpen: true, onClose: vi.fn(), onConfirm: vi.fn(), orderId: "o1", currentNote: "prima\na doua" }));
    const inputs = container.querySelectorAll("input");
    expect([(inputs[0] as HTMLInputElement).value, (inputs[1] as HTMLInputElement).value]).toEqual(["prima", "a doua"]);
  });

  it("closed windows render nothing", () => {
    const { container } = render(createElement(HoldOrderModalNew, { isOpen: false, onClose: vi.fn(), onConfirm: vi.fn(), orderId: "o1" }));
    expect(container.innerHTML).toBe("");
  });
});

describe("sync status window", () => {
  async function scenario(Comp: unknown) {
    const urls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      urls.push(url);
      return { ok: true, json: async () => ({ currentMvpStatus: "pending", helpshipStatus: "Confirmed", suggestedMvpStatus: "confirmed", needsSync: true }) };
    }));
    const onSync = vi.fn(async () => {});
    const onClose = vi.fn();
    render(createElement(Comp as never, { isOpen: true, onClose, onSync, orderId: "o9" } as never));
    const btn = await waitFor(() => {
      const b = screen.getAllByRole("button").find((x) => /^(Sync Status|Sincronizează statusul)$/.test(x.textContent || ""));
      expect(b).toBeTruthy();
      return b!;
    });
    fireEvent.click(btn);
    await waitFor(() => expect(onSync).toHaveBeenCalledWith("confirmed"));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    return urls;
  }
  it("new window sends the same requests", async () => {
    const a = await scenario(SyncStatusModal);
    cleanup();
    const b = await scenario(SyncStatusModalNew);
    expect(b).toEqual(a);
    expect(b).toEqual(["/api/orders/o9/sync-status"]);
  });
  it("shows the error and retries", async () => {
    let n = 0;
    vi.stubGlobal("fetch", vi.fn(async () => (++n === 1 ? { ok: false, json: async () => ({ error: "cade" }) } : { ok: true, json: async () => ({ currentMvpStatus: "pending", helpshipStatus: "Pending", suggestedMvpStatus: "pending", needsSync: false }) })));
    render(createElement(SyncStatusModalNew, { isOpen: true, onClose: vi.fn(), onSync: vi.fn(), orderId: "o9" }));
    await screen.findByText("cade");
    fireEvent.click(screen.getByText("Încearcă din nou"));
    await screen.findByText(/deja sincronizate/);
  });
});

describe("scheduled order window", () => {
  it("confirms and closes like the classic one", () => {
    const order = { id: "abcdef123456", orderNumber: 7, orderSeries: "RDX-", scheduledDate: "2026-12-30", fullName: "Ion", phone: "0722", city: "Cluj", county: "Cluj" };
    const run = (Comp: unknown) => {
      const onConfirm = vi.fn(async () => {});
      const onClose = vi.fn();
      const { container } = render(createElement(Comp as never, { order, isOpen: true, onClose, onConfirm, isConfirming: false } as never));
      const buttons = Array.from(container.querySelectorAll("button")).filter((b) => b.textContent?.trim());
      fireEvent.click(buttons[buttons.length - 1]); // confirm
      fireEvent.click(buttons[buttons.length - 2]); // cancel
      return [onConfirm.mock.calls.length, onClose.mock.calls.length, container.textContent?.includes("RDX-00007")];
    };
    const a = run(ConfirmScheduledOrderModal);
    cleanup();
    expect(run(ConfirmScheduledOrderModalNew)).toEqual(a);
  });
});

describe("duplicate warning window", () => {
  it("proceed and cancel call the same callbacks; extra orders are counted", () => {
    const mk = (i: number) => ({ id: "id" + i, status: "pending", total: 100, fullName: "Ion", city: "Cluj", county: "Cluj", createdAt: new Date().toISOString(), orderNumber: i, orderSeries: "RDX" });
    const run = (Comp: unknown) => {
      const onProceed = vi.fn();
      const onClose = vi.fn();
      const { container } = render(createElement(Comp as never, { isOpen: true, onClose, onProceed, duplicateOrders: [1, 2, 3, 4, 5].map(mk), duplicateOrderDays: 14, customerId: "c1" } as never));
      const bs = Array.from(container.querySelectorAll("button")).filter((b) => b.textContent?.trim() && !b.getAttribute("aria-label"));
      fireEvent.click(bs[bs.length - 1]);
      fireEvent.click(bs[bs.length - 2]);
      return [onProceed.mock.calls.length, onClose.mock.calls.length, container.textContent?.includes("RDX-00003"), container.textContent?.includes("RDX-00004"), container.querySelector("a")?.getAttribute("href")];
    };
    const a = run(DuplicateOrderWarningModal);
    cleanup();
    expect(run(DuplicateOrderWarningModalNew)).toEqual(a);
    expect(a).toEqual([1, 1, true, false, "/admin/customers/c1"]);
  });
});

describe("WhatsApp window", () => {
  it("shows title, date, message and hint, and closes with Escape", () => {
    const onClose = vi.fn();
    render(createElement(WhatsAppInfoModalNew, { info: { title: "Vrea alta zi", color: "text-fuchsia-400", date: "azi", message: "Mesaj client", hint: "Sună-l" }, onClose }));
    expect(screen.getByText("Vrea alta zi")).toBeTruthy();
    expect(screen.getByText("Mesaj client")).toBeTruthy();
    expect(screen.getByText("Sună-l")).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });
  it("renders nothing without info", () => {
    const { container } = render(createElement(WhatsAppInfoModalNew, { info: null, onClose: vi.fn() }));
    expect(container.innerHTML).toBe("");
  });
});
