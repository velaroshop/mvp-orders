// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated", data: { user: { activeRole: "owner", isSuperadminOrg: true } } }),
}));
// Chart measures the screen; the order windows are shared with other pages: small stand-ins drive the page callbacks
vi.mock("../../components/CompactRevenueChart", () => ({ default: () => createElement("div", null, "chart") }));
vi.mock("../RevenueCompareCardNew", () => ({ default: () => createElement("div", null, "chart") }));
const stub = (name: string, label: string, call: (p: Record<string, (...a: unknown[]) => unknown>) => unknown) => ({
  default: (p: Record<string, unknown>) => (p.isOpen ? createElement("button", { onClick: () => call(p as never) }, label) : null),
  __name: name,
});
vi.mock("../../components/ConfirmOrderModal", () => stub("c", "stub-confirm", (p) => p.onConfirm({ fullName: "Ion" })));
vi.mock("../../components/HoldOrderModal", () => stub("h", "stub-hold", (p) => p.onConfirm("nota hold")));
vi.mock("../../components/OrderNoteModal", () => stub("n", "stub-note", (p) => p.onConfirm("o nota")));
vi.mock("../../components/CancelOrderModal", () => stub("x", "stub-cancel", (p) => p.onConfirm("motiv")));
vi.mock("../../components/ChangeOrderModal", () => ({ default: () => null }));
vi.mock("../../components/ConfirmScheduledOrderModal", () => ({ default: () => null }));
vi.mock("../../components/DuplicateOrderWarningModal", () => ({ default: () => null }));
vi.mock("../../components/SyncStatusModal", () => stub("s", "stub-sync", (p) => p.onSync("confirmed")));
// The new page uses redesigned windows with the same props: same stand-ins
vi.mock("../../components/new-order-modals/NoteLinesModal", () => ({
  HoldOrderModalNew: stub("h", "stub-hold", (p) => p.onConfirm("nota hold")).default,
  OrderNoteModalNew: stub("n", "stub-note", (p) => p.onConfirm("o nota")).default,
  CancelOrderModalNew: stub("x", "stub-cancel", (p) => p.onConfirm("motiv")).default,
}));
vi.mock("../../components/new-order-modals/ConfirmOrderModalNew", () => stub("c", "stub-confirm", (p) => p.onConfirm({ fullName: "Ion" })));
vi.mock("../../components/new-order-modals/ChangeOrderModalNew", () => ({ default: () => null }));
vi.mock("../../components/new-order-modals/SyncStatusModalNew", () => stub("s", "stub-sync", (p) => p.onSync("confirmed")));
vi.mock("../../components/new-order-modals/DuplicateOrderWarningModalNew", () => ({ default: () => null }));
vi.mock("../../components/new-order-modals/ConfirmScheduledOrderModalNew", () => ({ default: () => null }));

type Req = [string, string, unknown];
let reqs: Req[] = [];

const order = (id: string, status: string, over: object = {}) => ({
  id, status, customerId: "c-" + id, fullName: "Client " + id, phone: "0722000000", landingKey: "slimgel", subtotal: 90, shippingCost: 10, total: 100, productQuantity: 1,
  upsells: [{ price: 20, quantity: 1, type: "presale" }], createdAt: "2026-12-20T10:00:00Z", orderNumber: Number(id.slice(1)), orderSeries: "RDX", ...over,
});

beforeEach(() => {
  reqs = [];
  vi.stubGlobal("prompt", () => "client rau");
  vi.stubGlobal("confirm", () => true);
  vi.stubGlobal("scrollTo", () => {});
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method || "GET";
    reqs.push([method, url, init?.body ? JSON.parse(init.body as string) : undefined]);
    const ok = (json: unknown) => ({ ok: true, json: async () => json });
    if (url.startsWith("/api/orders/list")) {
      return ok({
        orders: [
          order("o1", "pending"), order("o2", "cancelled", { cancelledNote: "nu mai vrea" }), order("o3", "hold", { orderNote: "TRY 2\nsuna seara" }),
          order("o4", "confirmed", { helpshipOrderId: "h4", trackingStatus: "InTransit", confirmerName: "Ana" }),
          order("o5", "queue"), order("o6", "testing"), order("o7", "sync_error", { syncErrorMessage: "adresa" }),
          order("o8", "testing"),
        ],
        total: 60,
      });
    }
    if (url.startsWith("/api/dashboard/stats")) return ok({ totalRevenue: 1234.5, avgOrderValue: 123.4, orderCount: 10, productsSold: 14, upsellRate: 12.5, ordersByStatus: { pending: 3, sync_error: 1, confirmed: 5 }, partialsByStatus: {} });
    if (url.startsWith("/api/dashboard/revenue-growth")) return ok({ data: [], granularity: "hourly" });
    if (url.startsWith("/api/landing-pages")) return ok({ landingPages: [{ id: "lp", name: "LP" }] });
    if (url.startsWith("/api/products/active")) return ok({ products: [{ id: "p1", name: "Produs Unu", sku: "SKU1" }] });
    if (url.endsWith("/sync-tracking")) return ok({ trackingStatus: "Delivered", trackingNumber: "AWB1", deliveredService: "fan", trackingEvents: [], changed: true });
    if (url.endsWith("/resync")) return ok({ helpshipOrderId: "H9" });
    if (url.startsWith("/api/orders/check-duplicates")) return ok({ hasDuplicates: false, orders: [] });
    return ok({});
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

async function scenario(mod: string) {
  reqs = [];
  const { default: Page } = await import(mod);
  const { container } = render(createElement(Page));
  await screen.findAllByText("Client o1");
  await screen.findByText(/1\.234,50|1234\.50/);
  const sent = (method: string, url: string) => reqs.some((r) => r[0] === method && r[1] === url);
  // the new page also renders phone cards after the table, so the i-th order's button is the i-th one on both pages
  const menu = (i: number) => fireEvent.click(screen.getAllByTitle("Acțiuni")[i]);
  const item = (re: RegExp) => {
    const b = Array.from(document.querySelectorAll("button")).find((x) => re.test(x.textContent || "") && x.className.includes("w-full"));
    if (!b) throw new Error("menu item not found: " + re);
    fireEvent.click(b);
  };

  // KPI presets and dates
  const before = reqs.length;
  fireEvent.click(screen.getByRole("button", { name: "Ieri" }));
  await waitFor(() => expect(reqs.length).toBeGreaterThan(before));
  fireEvent.click(screen.getByRole("button", { name: "Aplică" }));

  // row click opens the read-only window and looks for duplicates
  fireEvent.click(screen.getAllByText("Client o1")[0]);
  await waitFor(() => expect(reqs.some((r) => r[1].startsWith("/api/orders/check-duplicates?customerId=c-o1"))).toBe(true));
  fireEvent.click(await screen.findByText("stub-confirm"));
  await waitFor(() => expect(reqs.filter((r) => r[0] === "POST").length).toBeGreaterThan(0));

  // o1: note, hold, unhold, cancel
  menu(0); item(/^Notă$/); fireEvent.click(await screen.findByText("stub-note"));
  await waitFor(() => expect(sent("POST", "/api/orders/o1/note")).toBe(true));
  menu(0); item(/Pune Hold/); fireEvent.click(await screen.findByText("stub-hold"));
  await waitFor(() => expect(sent("POST", "/api/orders/o1/hold")).toBe(true));
  menu(0); item(/Scoate Hold/);
  await waitFor(() => expect(sent("POST", "/api/orders/o1/unhold")).toBe(true));
  menu(0); item(/Anulează/); fireEvent.click(await screen.findByText("stub-cancel"));
  await waitFor(() => expect(sent("POST", "/api/orders/o1/cancel")).toBe(true));

  // o2: uncancel, o3: unhold
  menu(1); item(/Restabilește/);
  await waitFor(() => expect(sent("POST", "/api/orders/o2/uncancel")).toBe(true));
  menu(2); item(/Scoate Hold/);
  await waitFor(() => expect(sent("POST", "/api/orders/o3/unhold")).toBe(true));

  // o4: blacklist, sync tracking, sync status, tracking window
  menu(3); item(/Blacklist Client/);
  await waitFor(() => expect(sent("POST", "/api/customers/c-o4/blacklist")).toBe(true));
  menu(3); item(/Sync Tracking/);
  await waitFor(() => expect(sent("POST", "/api/orders/o4/sync-tracking")).toBe(true));
  menu(3); item(/Sync from Helpship/); fireEvent.click(await screen.findByText("stub-sync"));
  await waitFor(() => expect(sent("POST", "/api/orders/o4/sync-status")).toBe(true));
  const trackingBefore = reqs.filter((r) => r[1] === "/api/orders/o4/sync-tracking").length;
  fireEvent.click(screen.getAllByTitle("Click pentru detalii tracking")[0]);
  await waitFor(() => expect(reqs.filter((r) => r[1] === "/api/orders/o4/sync-tracking").length).toBe(trackingBefore + 1));
  fireEvent.click(await screen.findByRole("button", { name: "Închide" }));

  // o5 queue: finalize; o6 testing: promote; o7 sync error: resync; o1 (cancelled): mark as test; o8 testing: delete
  menu(4); item(/Finalize Queue/);
  fireEvent.click(await screen.findByRole("button", { name: /^Finaliz/ }));
  await waitFor(() => expect(sent("POST", "/api/orders/o5/finalize")).toBe(true));
  menu(5); item(/Make Real Order/);
  await waitFor(() => expect(sent("POST", "/api/orders/o6/promote")).toBe(true));
  menu(6); item(/Resync to Helpship/);
  await waitFor(() => expect(sent("POST", "/api/orders/o7/resync")).toBe(true));
  menu(0); item(/Mark as Test/);
  fireEvent.click(await screen.findByRole("button", { name: /^(Mark as Test|Marchează ca test)$/ }));
  await waitFor(() => expect(sent("POST", "/api/orders/o1/mark-test")).toBe(true));
  menu(7); item(/Delete Test Order/);
  fireEvent.click(await screen.findByRole("button", { name: /^(Delete|Șterge)$/ }));
  await waitFor(() => expect(sent("DELETE", "/api/orders/o8/delete-test")).toBe(true));

  // search, status and product filters, next page
  fireEvent.change(screen.getByPlaceholderText(/Caută după ID/), { target: { value: "ion" } });
  await waitFor(() => expect(reqs.some((r) => r[1].includes("q=ion"))).toBe(true), { timeout: 2000 });
  fireEvent.click(container.querySelector(".status-filter-dropdown button")!);
  fireEvent.click(screen.getByLabelText(/^Coadă/));
  await waitFor(() => expect(reqs.some((r) => r[1].includes("statuses=queue"))).toBe(true));
  fireEvent.click(container.querySelector(".product-filter-dropdown button")!);
  fireEvent.click(screen.getByLabelText(/Produs Unu/));
  await waitFor(() => expect(reqs.some((r) => r[1].includes("products=SKU1"))).toBe(true));
  fireEvent.click(screen.getByRole("button", { name: /Următor|Înainte/ }));
  await waitFor(() => expect(reqs.some((r) => r[1].includes("offset=25"))).toBe(true));
  return reqs;
}

describe("Orders", () => {
  it("new page sends the same requests as the classic one", async () => {
    const classic = await scenario("../OrdersClassic");
    cleanup();
    const next = await scenario("../OrdersNew");
    // One deliberate difference: clicking the tracking pill in the classic page also opened the order window behind it
    // (the click reached the row), and looked for duplicates. The new page only opens the tracking window.
    const sameAsNew = classic.filter((r) => r[1] !== "/api/orders/check-duplicates?customerId=c-o4&currentOrderId=o4");
    expect(classic.length - sameAsNew.length).toBe(1);
    expect(next).toEqual(sameAsNew);
    expect(next.find((r) => r[1] === "/api/orders/o1/cancel")![2]).toEqual({ note: "motiv" });
    expect(next.find((r) => r[1] === "/api/customers/c-o4/blacklist")![2]).toEqual({ reason: "client rau" });
  }, 30000); // two long walkthroughs: slow when the whole suite runs in parallel
});
