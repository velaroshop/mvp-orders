// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn() }),
  useParams: () => ({ id: "c1" }),
}));
// Shared order modals (redesigned together with the Orders page): tiny stand-ins that drive the page callbacks
vi.mock("../../components/ConfirmOrderModal", () => ({
  default: ({ isOpen, onConfirm }: { isOpen: boolean; onConfirm: (o: object) => void }) =>
    isOpen ? createElement("button", { onClick: () => onConfirm({ orderNote: "x" }) }, "stub-confirm") : null,
}));
vi.mock("../../components/CancelOrderModal", () => ({
  default: ({ isOpen, onConfirm }: { isOpen: boolean; onConfirm: (n: string) => void }) =>
    isOpen ? createElement("button", { onClick: () => onConfirm("motiv") }, "stub-cancel") : null,
}));

vi.mock("../../components/new-order-modals/ConfirmOrderModalNew", () => ({
  default: ({ isOpen, onConfirm }: { isOpen: boolean; onConfirm: (o: object) => void }) =>
    isOpen ? createElement("button", { onClick: () => onConfirm({ orderNote: "x" }) }, "stub-confirm") : null,
}));
vi.mock("../../components/new-order-modals/NoteLinesModal", () => ({
  CancelOrderModalNew: ({ isOpen, onConfirm }: { isOpen: boolean; onConfirm: (n: string) => void }) =>
    isOpen ? createElement("button", { onClick: () => onConfirm("motiv") }, "stub-cancel") : null,
}));

type Req = [string, string, unknown];
let reqs: Req[] = [];

const customer = (over: object = {}) => ({
  id: "c1", organizationId: "o", phone: "0722000000", name: "Ion Popescu", firstOrderDate: "2026-01-02T10:00:00Z", lastOrderDate: "2026-12-01T10:00:00Z",
  totalOrders: 4, totalSpent: 400, createdAt: "", updatedAt: "", isBlacklisted: false, isLoyal: false, loyalOverride: null, deliveredCount: 3, returnedCount: 0, ...over,
});
const order = (id: string, status: string, over: object = {}) => ({
  id, status, fullName: "Ion", phone: "0722000000", address: "Str 1", city: "Cluj", county: "Cluj", total: 100, subtotal: 90, shippingCost: 10,
  createdAt: "2026-12-01T10:00:00Z", productName: "Produs", productQuantity: 2, upsells: [], ...over,
});

beforeEach(() => {
  reqs = [];
  vi.stubGlobal("prompt", () => "client rau");
  vi.stubGlobal("confirm", () => true);
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method || "GET";
    reqs.push([method, url, init?.body ? JSON.parse(init.body as string) : undefined]);
    const ok = (json: unknown) => ({ ok: true, json: async () => json });
    if (url.startsWith("/api/customers/list")) {
      return ok({
        customers: [customer(), customer({ id: "c2", name: "Maria", phone: "0733", isBlacklisted: true, blacklistedAt: "2026-11-01T10:00:00Z", blacklistedReason: "refuz" }), customer({ id: "c3", name: "Vasile", isLoyal: true })],
        total: 60, counts: { all: 120, blacklisted: 4, loyal: 9 },
      });
    }
    if (url === "/api/customers/c1") {
      return ok({
        customer: customer(),
        orders: [
          order("o1", "pending"),
          order("o2", "cancelled"),
          order("o3", "hold"),
          order("o4", "confirmed", { orderNumber: 4, orderSeries: "R", helpshipOrderId: "h4", trackingStatus: null }),
        ],
      });
    }
    if (url.endsWith("/sync-tracking")) return ok({ trackingStatus: "InTransit", trackingNumber: "AWB1", deliveryService: "fan", trackingEvents: [], changed: false });
    return ok({});
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

async function listScenario(mod: string) {
  reqs = [];
  const { default: Page } = await import(mod);
  render(createElement(Page));
  await screen.findAllByText("Ion Popescu", {}, { timeout: 2000 });
  await waitFor(() => expect(reqs.length).toBeGreaterThanOrEqual(3), { timeout: 2000 }); // mount + debounce

  fireEvent.click(screen.getByRole("button", { name: /Doar blacklist/ }));
  await waitFor(() => expect(reqs.some((r) => r[1].includes("blacklisted=true"))).toBe(true));
  fireEvent.click(screen.getByRole("button", { name: /Doar fideli/ }));
  await waitFor(() => expect(reqs.some((r) => r[1].includes("loyal=true"))).toBe(true));
  fireEvent.click(screen.getByRole("button", { name: /Doar blacklist/ }));
  fireEvent.click(screen.getByRole("button", { name: /Doar fideli/ }));

  fireEvent.change(screen.getByPlaceholderText("Caută după nume sau telefon..."), { target: { value: "0722" } });
  await waitFor(() => expect(reqs.some((r) => r[1].includes("q=0722"))).toBe(true), { timeout: 2000 });

  fireEvent.click(await screen.findByRole("button", { name: /Următor|Înainte/ }));
  await waitFor(() => expect(reqs.some((r) => r[1].includes("offset=25"))).toBe(true));
  await screen.findAllByText("Vezi detalii");
  return reqs.map((r) => [r[0], r[1]]);
}

async function detailScenario(mod: string) {
  reqs = [];
  const { default: Page } = await import(mod);
  render(createElement(Page));
  await screen.findByText("Comenzi (4)");

  const rowsReady = async () => {
    await screen.findByText("Comenzi (4)");
    return screen.getAllByRole("button", { name: /^(Actions|Acțiuni)/ });
  };
  const sent = (method: string, url: string) => reqs.some((r) => r[0] === method && r[1] === url);

  // order details + tracking
  fireEvent.click(screen.getAllByText("R-00004")[0]);
  fireEvent.click(await screen.findByRole("button", { name: /Vezi tracking/ }));
  await waitFor(() => expect(sent("POST", "/api/orders/o4/sync-tracking")).toBe(true));
  fireEvent.click(await screen.findByRole("button", { name: "Închide" }));

  // The menu: classic buttons are in English, the new ones in Romanian; both are `w-full` buttons
  const menuItem = (re: RegExp) => {
    const b = Array.from(document.querySelectorAll("button")).find((x) => re.test((x.textContent || "").trim()) && x.className.includes("w-full"));
    if (!b) throw new Error("menu item not found: " + re);
    fireEvent.click(b);
  };

  // confirm (pending order) through the menu and the shared modal
  fireEvent.click((await rowsReady())[0]);
  menuItem(/^(Order Confirm|Confirmă)$/);
  fireEvent.click(await screen.findByText("stub-confirm"));
  await waitFor(() => expect(sent("POST", "/api/orders/o1/confirm")).toBe(true));

  // cancel
  fireEvent.click((await rowsReady())[0]);
  menuItem(/^(Order Cancel|Anulează)$/);
  fireEvent.click(await screen.findByText("stub-cancel"));
  await waitFor(() => expect(sent("POST", "/api/orders/o1/cancel")).toBe(true));

  // uncancel (cancelled order)
  fireEvent.click((await rowsReady())[1]);
  menuItem(/^(Order Uncancel|Restabilește)$/);
  await waitFor(() => expect(sent("POST", "/api/orders/o2/uncancel")).toBe(true));

  // hold (the classic page asks with a browser box, the new one with a window) / unhold
  fireEvent.click((await rowsReady())[0]);
  menuItem(/^(Order Hold|Pune pe hold)$/);
  const holdDialog = screen.queryByRole("dialog");
  if (holdDialog) fireEvent.click(within(holdDialog).getByRole("button", { name: "Pune pe hold" }));
  await waitFor(() => expect(sent("POST", "/api/orders/o1/hold")).toBe(true));
  fireEvent.click((await rowsReady())[2]);
  menuItem(/^(Order Unhold|Scoate din hold)$/);
  await waitFor(() => expect(sent("POST", "/api/orders/o3/unhold")).toBe(true));

  // loyal + blacklist
  await rowsReady();
  fireEvent.click(screen.getByRole("button", { name: /Marchează fidel/ }));
  await waitFor(() => expect(sent("POST", "/api/customers/c1/loyal")).toBe(true));
  await rowsReady();
  fireEvent.click(screen.getByRole("button", { name: /Blacklist/ }));
  const reasonDialog = screen.queryByRole("dialog");
  if (reasonDialog) {
    fireEvent.change(within(reasonDialog).getByRole("textbox"), { target: { value: "client rau" } });
    fireEvent.click(within(reasonDialog).getByRole("button", { name: "Adaugă pe blacklist" }));
  }
  await waitFor(() => expect(sent("POST", "/api/customers/c1/blacklist")).toBe(true));
  await rowsReady();
  return reqs;
}

describe("Customers", () => {
  it("new list sends the same requests as the classic one and shows the three counts", async () => {
    const classic = await listScenario("../CustomersClassic");
    cleanup();
    const next = await listScenario("../CustomersNew");
    expect(next).toEqual(classic);
    expect(next.every((r) => r[1].startsWith("/api/customers/list"))).toBe(true);
    cleanup();
    const { default: Page } = await import("../CustomersNew");
    render(createElement(Page));
    await screen.findAllByText("120");
    expect(screen.getAllByText("4").length).toBeGreaterThan(0);
    expect(screen.getAllByText("9").length).toBeGreaterThan(0);
    expect(screen.getAllByText("BLACKLIST").length).toBeGreaterThan(0);
  });

  it("new detail page sends the same requests as the classic one", async () => {
    const classic = await detailScenario("../[id]/CustomerDetailClassic");
    cleanup();
    const next = await detailScenario("../[id]/CustomerDetailNew");
    expect(next).toEqual(classic);
    expect(next.find((r) => r[1] === "/api/customers/c1/blacklist")![2]).toEqual({ reason: "client rau" });
    expect(next.find((r) => r[1] === "/api/customers/c1/loyal")![2]).toEqual({ action: "mark" });
    expect(next.find((r) => r[1] === "/api/orders/o1/cancel")![2]).toEqual({ note: "motiv" });
  });
});
