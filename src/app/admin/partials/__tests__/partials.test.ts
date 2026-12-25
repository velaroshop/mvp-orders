// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated", data: { user: { activeRole: "owner" } } }),
}));
// The long confirmation form is the same component in both pages: a stand-in drives the page callbacks
vi.mock("../../components/ConfirmPartialOrderModal", () => ({
  default: ({ isOpen, onConfirm, onStatusChange }: { isOpen: boolean; onConfirm: (d: object) => void; onStatusChange: (s: string) => void }) =>
    isOpen
      ? createElement("div", null,
          createElement("button", { onClick: () => onConfirm({ fullName: "Ion" }) }, "stub-confirm"),
          createElement("button", { onClick: () => onStatusChange("duplicate") }, "stub-status"))
      : null,
}));

vi.mock("../../components/new-order-modals/ConfirmPartialOrderModalNew", () => ({
  default: ({ isOpen, onConfirm, onStatusChange }: { isOpen: boolean; onConfirm: (d: object) => void; onStatusChange: (s: string) => void }) =>
    isOpen
      ? createElement("div", null,
          createElement("button", { onClick: () => onConfirm({ fullName: "Ion" }) }, "stub-confirm"),
          createElement("button", { onClick: () => onStatusChange("duplicate") }, "stub-status"))
      : null,
}));

type Req = [string, string, unknown];
let reqs: Req[] = [];

const partial = (id: string, over: object = {}) => ({
  id, organizationId: "o", partialNumber: 7, landingKey: "k", phone: "0722000000", fullName: "Ion Popescu", county: "Cluj", city: "Cluj", address: "",
  productName: "Produs", productSku: "SKU1", productQuantity: 2, upsells: ["u1"], subtotal: 90, shippingCost: 10, total: 100, completionPercentage: 80,
  status: "pending", createdAt: "2026-12-01T10:00:00Z", updatedAt: "2026-12-01T10:00:00Z", storeUrl: "shop.ro", ...over,
});

beforeEach(() => {
  reqs = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method || "GET";
    reqs.push([method, url, init?.body ? JSON.parse(init.body as string) : undefined]);
    const ok = (json: unknown) => ({ ok: true, json: async () => json });
    if (url.startsWith("/api/partial-orders/list")) return ok({ partialOrders: [partial("p1"), partial("p2", { fullName: "Nou", createdAt: new Date().toISOString() })], total: 60 });
    if (url.startsWith("/api/partial-orders/stats")) return ok({ total: 3, statusBreakdown: [{ status: "pending", count: 2 }, { status: "accepted", count: 1 }] });
    if (url.startsWith("/api/partial-orders/conversion-stats")) {
      return ok({ totalPartials: 10, totalConverted: 4, conversionRate: 40, returns: { partial: { final: 5, returned: 1, rate: 20 }, direct: { final: 5, returned: 2, rate: 40 } }, agentBreakdown: [{ id: "a1", name: "Ana", email: "a@x.ro", converted: 4 }], period: "30" });
    }
    return ok({});
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

async function scenario(mod: string) {
  reqs = [];
  const { default: Page } = await import(mod);
  const { container } = render(createElement(Page));
  await screen.findAllByText("Ion Popescu");
  await screen.findByText("Ana");
  const sent = (method: string, url: string) => reqs.some((r) => r[0] === method && r[1] === url);
  const menuButtons = () => Array.from(container.querySelectorAll("tbody button")).filter((b) => !b.textContent?.trim() || /^Acțiuni$/.test(b.textContent.trim())) as HTMLElement[];

  // period filters of both cards
  fireEvent.click(screen.getAllByRole("button", { name: "7 zile" })[0]);
  fireEvent.click(screen.getAllByRole("button", { name: "Tot" }).at(-1)!);
  await waitFor(() => expect(reqs.some((r) => r[1] === "/api/partial-orders/conversion-stats?period=all")).toBe(true));

  // confirm the old partial (the new one is still locked for 10 minutes)
  fireEvent.click(screen.getAllByRole("button", { name: "Confirmă" })[0]);
  fireEvent.click(await screen.findByText("stub-confirm"));
  await waitFor(() => expect(sent("POST", "/api/partial-orders/p1/confirm")).toBe(true));

  // status from the row menu
  await screen.findAllByText("Ion Popescu");
  fireEvent.click(menuButtons()[0]);
  fireEvent.click(screen.getAllByText("Refuză")[0]);
  await waitFor(() => expect(sent("PATCH", "/api/partial-orders/p1/status")).toBe(true));

  // status from the modal
  fireEvent.click(screen.getAllByRole("button", { name: "Confirmă" })[0]);
  fireEvent.click(await screen.findByText("stub-status"));
  await waitFor(() => expect(reqs.filter((r) => r[0] === "PATCH").length).toBe(2));

  // status filter, search, date range, next page
  fireEvent.click(screen.getByRole("button", { name: /^Status/ }));
  fireEvent.click(screen.getByLabelText("Acceptat"));
  await waitFor(() => expect(reqs.some((r) => r[1].includes("statuses=accepted"))).toBe(true));
  fireEvent.change(screen.getByPlaceholderText(/Caută telefon/), { target: { value: "ion" } });
  await waitFor(() => expect(reqs.some((r) => r[1].includes("q=ion"))).toBe(true), { timeout: 2000 });
  fireEvent.change(container.querySelector("select")!, { target: { value: "all" } });
  fireEvent.click(await screen.findByRole("button", { name: /Următor|Înainte/ }));
  await waitFor(() => expect(reqs.some((r) => r[1].includes("offset=25"))).toBe(true));
  await screen.findAllByText("Ion Popescu");
  return reqs;
}

describe("Partials", () => {
  it("new page sends the same requests as the classic one", async () => {
    const classic = await scenario("../PartialsClassic");
    cleanup();
    const next = await scenario("../PartialsNew");
    // The cards above the list differ on purpose: the classic page has a period selector on each card (today / 30 days),
    // the new one has a single selector in the header for all three cards (30 days). Everything else must be identical.
    const isCard = (r: Req) => r[1].startsWith("/api/partial-orders/stats") || r[1].startsWith("/api/partial-orders/conversion-stats");
    expect(next.filter((r) => !isCard(r))).toEqual(classic.filter((r) => !isCard(r)));
    expect(next.filter(isCard).map((r) => r[1])).toEqual(expect.arrayContaining([
      "/api/partial-orders/stats?period=30", "/api/partial-orders/conversion-stats?period=30",
      "/api/partial-orders/stats?period=7", "/api/partial-orders/conversion-stats?period=7",
      "/api/partial-orders/stats?period=all", "/api/partial-orders/conversion-stats?period=all",
    ]));
    expect(next.find((r) => r[1] === "/api/partial-orders/p1/status")![2]).toEqual({ status: "refused" });
  });
});
