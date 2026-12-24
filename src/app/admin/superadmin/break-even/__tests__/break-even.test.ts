// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const nav = { replace: vi.fn() };
const sess = { superOrg: true };
vi.mock("next/navigation", () => ({ useRouter: () => nav }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated", data: { user: { activeRole: "owner", isSuperadminOrg: sess.superOrg } } }) }));

const unit = (key: string, name: string, code: string, o: Record<string, unknown> = {}) => ({ key, kind: "campaign", name, parent: null, product: "SlimGel", active: true, dailyBudget: 100, spend: 700, orders: 14, cpa: 50, recent3: { spend: 300, orders: 7 }, cpaMax: 60, scaleBelow: 45, stopAbove: 80, verdict: { code, reason: `motiv ${code}` }, nearScale: false, trend: null, trendPct: null, budgetChange: null, ...o });
const adsPayload = () => ({ connected: true, error: null, periods: { from: "2026-12-17", to: "2026-12-23", from3: "2026-12-21" }, units: [unit("a", "SlimGel CBO", "scale", { nearScale: true }), unit("b", "Herbazen ABO", "stop", { kind: "adset", parent: "Herbazen", orders: 5, active: false, budgetChange: { date: "2026-12-22", until: "2026-12-25", oldBudget: 100, newBudget: 150, pct: 50, active: true } }), unit("c", "Test nou", "early", { scaleBelow: null, stopAbove: null, cpaMax: null })] });
const dataPayload = () => ({
  periods: { start3: "", start7: "", lastDay: "", matureFrom: "2026-09-01", matureTo: "2026-11-24" }, params: { vat: 0, courierPack: 17, returnBack: 0, upsellCost: 5, stopMult: 1.3, scaleMult: 0.75 }, meta: { lastInsightDate: null, fetchedAt: null }, unmappedCampaigns: [],
  rows: [{ product: "SlimGel", verdict: { code: "hold", reason: "" }, cpaMax: 60, stopAbove: 80, scaleBelow: 45, lowSample: true, w3: { spend: 300, orders: 7, cpa: 43 }, w7: { spend: 700, orders: 14, cpa: 50 }, partials3: 0, partials7: 0, detail: { placed: 120, unresolvedRecent: 3, retRateCalculated: 0.18, retRateManual: null, retRateSource: "calculated", matureOrders: 80, offerMix: { offer_1: 40, offer_2: 80 }, avgQty: 1.7, upsellShare: 0.3, aov: 190, net: 190, confirmed: 100, confRate: 0.83, delivered: 60, returned: 13, unresolved: 4, retRate: 0.178, unitCost: 30, productCost: 51, costDelivered: 75, profitDelivered: 115, returnLoss: 17 } }, { product: "Fără prag", verdict: { code: "nocost", reason: "" }, cpaMax: null, stopAbove: null, scaleBelow: null, lowSample: false, w3: { spend: 0, orders: 0, cpa: null }, w7: { spend: 0, orders: 0, cpa: null }, partials3: 0, partials7: 0, detail: { placed: 0 } }],
});

type Req = [string, string];
let reqs: Req[] = [];
beforeEach(() => {
  reqs = []; nav.replace.mockClear(); sess.superOrg = true;
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    reqs.push([init?.method || "GET", url]);
    return { ok: true, json: async () => (url.endsWith("/ads") ? adsPayload() : dataPayload()) };
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("Break-even (new)", () => {
  it("shows verdicts, thresholds and a calculation per product; filters by verdict", async () => {
    const { default: Page } = await import("../BreakEvenNew");
    const { container } = render(createElement(Page));
    await screen.findAllByText("SlimGel CBO");
    expect(screen.getAllByText("Scalează").length).toBeGreaterThan(0);
    expect(container.textContent).toContain("aproape de scalare");
    expect(container.textContent).toContain("Buget schimbat pe 22.12.2026 (100 → 150); nu îl mai schimba până pe 25.12.2026.");
    expect(container.textContent).toContain("45 / 60 / 80");
    // verdict filter
    fireEvent.click(screen.getByRole("button", { name: /Oprește\s*1/ }));
    expect(screen.queryAllByText("SlimGel CBO").length).toBe(0);
    expect(screen.getAllByText("Herbazen ABO").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: /Toate\s*3/ }));
    expect(screen.getAllByText("SlimGel CBO").length).toBeGreaterThan(0);
    // product threshold detail
    expect(screen.queryByText(/Comenzi ultimele 30 de zile/)).toBeNull();
    fireEvent.click(screen.getByText("SlimGel", { selector: "span" }).closest("tr") as HTMLElement);
    expect(screen.getByText(/Comenzi ultimele 30 de zile/)).toBeTruthy();
    expect(container.textContent).toContain("60,00 lei");
    // how it is calculated
    fireEvent.click(screen.getByRole("button", { name: /Cum se calculează/ }));
    expect(container.textContent).toContain("Oprește = după cel puțin 2× CPA maxim");
    // products without a threshold are not listed
    expect(container.textContent).not.toContain("Fără prag");
  });

  it("reload makes the same requests as the classic page", async () => {
    const run = async (mod: string) => {
      reqs = [];
      const { default: Page } = await import(mod);
      render(createElement(Page));
      await screen.findAllByText("SlimGel CBO");
      fireEvent.click(screen.getByRole("button", { name: /Reîncarcă/ }));
      await waitFor(() => expect(reqs.length).toBe(4));
      const out = [...reqs].sort();
      cleanup();
      return out;
    };
    const classic = await run("../BreakEvenClassic");
    const fresh = await run("../BreakEvenNew");
    expect(fresh).toEqual(classic);
    expect(classic).toEqual([["GET", "/api/superadmin/break-even"], ["GET", "/api/superadmin/break-even"], ["GET", "/api/superadmin/break-even/ads"], ["GET", "/api/superadmin/break-even/ads"]]);
  });

  it("redirects a non-superadmin", async () => {
    sess.superOrg = false;
    const { default: Page } = await import("../BreakEvenNew");
    const { container } = render(createElement(Page));
    expect(container.textContent).toBe("");
    expect(nav.replace).toHaveBeenCalledWith("/admin/orders");
  });
});
