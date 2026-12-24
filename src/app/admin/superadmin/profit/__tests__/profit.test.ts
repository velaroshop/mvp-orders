// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const nav = { replace: vi.fn() };
const sess = { superOrg: true };
vi.mock("next/navigation", () => ({ useRouter: () => nav }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated", data: { user: { activeRole: "owner", isSuperadminOrg: sess.superOrg } } }) }));

const result = (profit: number) => ({ from: "2026-11-01", to: "2026-11-30", placed: 400, unconfirmed: 60, delivered: 250, returned: 50, transit: 10, deliveredRate: 0.83, revenueNet: 60000, productCost: 18000, courier: 8000, ads: 20000, fixed: 3000, profit, estimate: { parcels: 10, profit: 800 }, missingCost: 2, adsDays: 28, days: 30 });
const payload = () => ({
  cutoff: "2026-12-20", params: { vat: 0, courierPack: 17.5, courier: 14, packaging: 3.5, fixedMonthly: 3000, fixedColumn: true }, meta: { lastInsightDate: null },
  months: [{ key: "2026-12", available: false, complete: false, result: null }, { key: "2026-11", available: true, complete: true, result: result(11000) }, { key: "2026-10", available: true, complete: false, result: { ...result(-2500), to: "2026-10-25" } }],
  daily: [{ day: "2026-11-01", placed: 10, delivered: 6, returned: 1, transit: 0, ads: 500, profit: 300 }, { day: "2026-11-02", placed: 8, delivered: 5, returned: 2, transit: 0, ads: 700, profit: -200 }],
});

type Req = [string, string, unknown];
let reqs: Req[] = [];
beforeEach(() => {
  reqs = []; nav.replace.mockClear(); sess.superOrg = true;
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    reqs.push([init?.method || "GET", url, init?.body ? JSON.parse(init.body as string) : undefined]);
    return { ok: true, json: async () => payload() };
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("Profit (new)", () => {
  it("shows the parameters, the months, the cost split and the daily profit", async () => {
    const { default: Page } = await import("../ProfitNew");
    const { container } = render(createElement(Page));
    await screen.findByText("Unde se duce venitul net");
    expect(container.textContent).toContain("noiembrie 2026");
    expect(container.textContent).toContain("încă fără date complete");
    expect(container.textContent).toContain("incomplet · până la 25 oct");
    expect(container.textContent).toContain("11.000 lei");
    expect(container.textContent).toContain("18,3%"); // 11000 / 60000
    expect(container.textContent).toContain("Reclame Meta: 20.000 lei");
    expect(container.textContent).toContain("Date Meta pentru 28 din 30 zile");
    // pick another month
    fireEvent.click(screen.getByText("octombrie 2026").closest("tr") as HTMLElement);
    expect(container.textContent).toContain("−2.500 lei");
    expect(container.textContent).toContain("până la 25 oct");
  });

  it("saves the fixed monthly costs and reloads, like the classic page", async () => {
    const run = async (mod: string) => {
      reqs = [];
      const { default: Page } = await import(mod);
      const { container } = render(createElement(Page));
      await waitFor(() => expect(container.querySelector('input[type="number"]')).toBeTruthy());
      fireEvent.change(container.querySelector('input[type="number"]') as HTMLInputElement, { target: { value: "3500" } });
      fireEvent.click(screen.getByRole("button", { name: "Salvează" }));
      await waitFor(() => expect(reqs.length).toBe(3));
      await screen.findByText("Salvat.");
      const out = reqs.map((r) => [...r]);
      cleanup();
      return out;
    };
    const classic = await run("../ProfitClassic");
    const fresh = await run("../ProfitNew");
    expect(fresh).toEqual(classic);
    expect(classic[1]).toEqual(["PUT", "/api/superadmin/profit", { fixedMonthly: 3500 }]);
  });

  it("redirects a non-superadmin", async () => {
    sess.superOrg = false;
    const { default: Page } = await import("../ProfitNew");
    const { container } = render(createElement(Page));
    expect(container.textContent).toBe("");
    expect(nav.replace).toHaveBeenCalledWith("/admin/orders");
  });
});
