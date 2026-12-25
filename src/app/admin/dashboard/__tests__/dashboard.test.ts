// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

// The chart library measures the screen; a stub is enough here, the chart is the same component in both pages
vi.mock("../../components/MonthlyRevenueChart", () => ({ default: () => createElement("div", null, "chart") }));
vi.mock("../MonthlyRevenueCardNew", () => ({ default: () => createElement("div", null, "chart") }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated", data: { user: { name: "Andrei Test" } } }) }));

let reqs: string[] = [];
const stats = () => ({
  totalRevenue: 1234.5, avgOrderValue: 123.45, orderCount: 10, productsSold: 14, upsellRate: 12.5, ordersByStatus: {},
  revenueByProduct: Array.from({ length: 8 }, (_, i) => ({ name: `Produs ${i + 1}`, revenue: 1000 - i * 100, unitsSold: 5, orders: 4, partialOrders: i === 0 ? 2 : 0 })),
  upsellsSplit: [
    { name: "Upsell A", presale: 3, postsale: 0, total: 3, presaleRevenue: 30, postsaleRevenue: 0, totalRevenue: 30 },
    { name: "Upsell B", presale: 0, postsale: 2, total: 2, presaleRevenue: 0, postsaleRevenue: 40, totalRevenue: 40 },
  ],
  productStockAnalysis: [],
});

beforeEach(() => {
  reqs = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    reqs.push(url);
    const ok = (json: unknown) => ({ ok: true, json: async () => json, text: async () => "" });
    if (url.startsWith("/api/dashboard/stats")) return ok(stats());
    if (url.startsWith("/api/dashboard/revenue-growth")) return ok({ data: [] });
    if (url.startsWith("/api/dashboard/stock-analysis")) return ok({ name: "Produs 1", totalSold: 20, dailyAverage: 2.5, daysInPeriod: 7, currentStock: 40, daysUntilStockout: 5, stockValue: 1200 });
    if (url === "/api/landing-pages") return ok({ landingPages: [{ id: "lp1", name: "LP Uno" }] });
    if (url === "/api/products/active") return ok({ products: [{ id: "p1", name: "Produs 1" }, { id: "p2", name: "Virtual", is_virtual: true }] });
    return ok({});
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

async function scenario(mod: string) {
  reqs = [];
  const { default: Page } = await import(mod);
  const { container } = render(createElement(Page));
  await screen.findByText(/1\.234,50|1234\.50/);
  await waitFor(() => expect(reqs.some((r) => r.startsWith("/api/dashboard/revenue-growth"))).toBe(true));

  for (const label of ["Ieri", "3 zile", "Săptămâna", "Luna", "Tot", "Azi"]) {
    const before = reqs.length;
    fireEvent.click(screen.getAllByRole("button", { name: label })[0]);
    await waitFor(() => expect(reqs.length).toBeGreaterThan(before));
  }

  // manual range + landing page
  const dates = container.querySelectorAll<HTMLInputElement>("input[type=date]");
  fireEvent.change(dates[0], { target: { value: "2026-12-01" } });
  fireEvent.change(dates[1], { target: { value: "2026-12-10" } });
  const selects = container.querySelectorAll<HTMLSelectElement>("select");
  fireEvent.change(selects[0], { target: { value: "lp1" } });
  const before = reqs.length;
  fireEvent.click(screen.getByRole("button", { name: "Aplică" }));
  await waitFor(() => expect(reqs.length).toBeGreaterThan(before));

  // lists
  fireEvent.click(screen.getByRole("button", { name: /Arată toate \(8\)/ }));
  await screen.findByText("Produs 8");
  for (const label of ["Pre", "Post", "Toate"]) fireEvent.click(screen.getAllByRole("button", { name: label })[0]);

  // stock analysis (virtual products are not offered)
  expect(Array.from(selects[1].options).map((o) => o.textContent)).toEqual(["Alege un produs", "Produs 1"]);
  fireEvent.change(selects[1], { target: { value: "Produs 1" } });
  await screen.findByText(/Critic: stoc în 5 zile/);
  fireEvent.click(screen.getByRole("button", { name: /^14 ?(z|zile)$/ }));
  await waitFor(() => expect(reqs.some((r) => r.includes("stock-analysis") && r.includes("days=14"))).toBe(true));
  return [...reqs];
}

describe("Dashboard", () => {
  it("new page makes the same requests as the classic one", async () => {
    const a = await scenario("../DashboardClassic");
    cleanup();
    const b = await scenario("../DashboardNew");
    expect(b).toEqual(a);
    expect(b.some((r) => r.includes("landingPage=lp1") && r.includes("startDate=2026-12-01") && r.includes("endDate=2026-12-10"))).toBe(true);
  });

  it("shows the figures", async () => {
    const { default: Page } = await import("../DashboardNew");
    render(createElement(Page));
    expect(await screen.findByText(/1\.234,50|1234\.50/)).toBeTruthy();
    expect(screen.getByText(/12[.,]5%/)).toBeTruthy();
  });
});
