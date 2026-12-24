// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const nav = { push: vi.fn(), replace: vi.fn() };
const sess = { superOrg: true, role: "owner" };
vi.mock("next/navigation", () => ({ useRouter: () => nav }));
vi.mock("next/link", () => ({ default: (p: { href: string; children?: unknown; className?: string }) => createElement("a", { href: p.href, className: p.className }, p.children as never) }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated", data: { user: { activeRole: sess.role, isSuperadminOrg: sess.superOrg } } }) }));

const camp = (id: string, name: string, spend: number, purchases: number, value: number, status = "ACTIVE") => ({ campaignId: id, campaignName: name, campaignStatus: status, campaignObjective: "SALES", spend, impressions: 10000, linkClicks: 300, cpm: 20, ctr: 1.5, cpc: 1.2, metaPurchases: purchases, metaPurchaseValue: value, metaRoas: spend > 0 ? value / spend : null });
const campaigns = () => [camp("c1", "SlimGel CBO", 500, 10, 1800), camp("c2", "Herbazen test", 200, 2, 300, "PAUSED"), camp("c3", "Retargeting", 100, 0, 0)];
const kpis = () => ({ adSpend: 800, revenue: 2500, roas: 3.125, metaRevenue: 2100, metaRoas: 2.625, cpa: 66.6, cpm: 20, ctr: 1.5, cpc: 1.2, impressions: 30000, linkClicks: 900, orders: 12 });

type Req = [string, string, unknown];
let reqs: Req[] = [];
let tokenDays = 30;

beforeEach(() => {
  reqs = []; nav.push.mockClear(); sess.superOrg = true; sess.role = "owner"; tokenDays = 30;
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method || "GET";
    reqs.push([method, url, init?.body ? JSON.parse(init.body as string) : undefined]);
    const u = url.split("?")[0];
    const payload =
      u === "/api/settings" ? { settings: { meta_ads_access_token: "tok", meta_ads_account_id: "act_2", meta_ads_token_expires_at: new Date(Date.now() + tokenDays * 86400000 + 3600000).toISOString() } }
      : u === "/api/ads/accounts" ? { accounts: [{ id: "act_1", name: "Cont 1", currency: "RON" }, { id: "act_2", name: "Cont 2", currency: "RON" }] }
      : u === "/api/landing-pages" ? { landingPages: [{ id: "l1", name: "SlimGel LP", slug: "slimgel" }] }
      : u === "/api/products" ? { products: [{ id: "p1", name: "SlimGel Gel", sku: "SLG-1", status: "active" }, { id: "p2", name: "Alt produs", sku: null, status: "active" }] }
      : u === "/api/ads/campaigns" ? { kpis: kpis(), campaigns: campaigns(), lastFetchedAt: new Date().toISOString() }
      : u === "/api/ads/analyze" ? { analysis: "Analiza arată bine." }
      : {};
    return { ok: true, json: async () => payload };
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const sig = () => reqs.filter((r) => r[0] !== "GET" || r[1].startsWith("/api/ads/campaigns")).map((r) => [r[0], r[1], r[2]]);

async function scenario(mod: string) {
  reqs = [];
  const { default: Page } = await import(mod);
  const { container } = render(createElement(Page));
  await screen.findAllByText("SlimGel CBO");
  fireEvent.click(screen.getByRole("button", { name: "Ieri" }));
  await waitFor(() => expect(reqs.filter((r) => r[1].startsWith("/api/ads/campaigns")).length).toBe(2));
  const lp = Array.from(container.querySelectorAll("select")).find((s) => Array.from(s.options).some((o) => o.text === "Toate LP-urile")) as HTMLSelectElement;
  fireEvent.change(lp, { target: { value: "slimgel" } });
  await waitFor(() => expect(reqs.filter((r) => r[1].startsWith("/api/ads/campaigns")).length).toBe(3));
  fireEvent.click(screen.getByRole("button", { name: /Actualizează/ }));
  await waitFor(() => expect(reqs.some((r) => r[1] === "/api/ads/refresh")).toBe(true));
  await waitFor(() => expect(reqs.filter((r) => r[1].startsWith("/api/ads/campaigns")).length).toBe(4));
  fireEvent.click(screen.getByRole("button", { name: /AI Analysis/ }));
  await screen.findByText("Analiza arată bine.");
  fireEvent.change(screen.getByPlaceholderText("Caută campanii..."), { target: { value: "slim" } });
  fireEvent.click(screen.getAllByTitle("Atribuie cheltuielile unui produs pentru ROAS")[0]);
  const prod = Array.from(container.querySelectorAll("select")).find((s) => Array.from(s.options).some((o) => o.text.startsWith("Selectează produsul"))) as HTMLSelectElement;
  fireEvent.change(prod, { target: { value: "p2" } });
  fireEvent.click(screen.getByRole("button", { name: "Atribuie" }));
  await waitFor(() => expect(reqs.some((r) => r[1] === "/api/roas/dates")).toBe(true));
  return sig();
}

describe("Ads dashboard (new)", () => {
  it("shows the KPIs with ROAS tiers, the campaigns, the totals and the token chip", async () => {
    const { default: Page } = await import("../AdsDashboardNew");
    const { container } = render(createElement(Page));
    await screen.findAllByText("SlimGel CBO");
    expect(container.textContent).toContain("Rezultate");
    expect(container.textContent).toContain("Trafic și comenzi");
    expect(container.textContent).toContain("2.63x");
    expect(container.textContent).toContain("TOTAL (3 campanii)");
    expect(screen.getAllByText("TARGET").length).toBeGreaterThan(0); // campaign ROAS 3.6 = target
    expect(screen.getAllByText("POOR").length).toBeGreaterThan(0); // 1.5 = poor
    expect(container.textContent).toContain("30z rămase");
    expect(screen.queryByText(/Renew/)).toBeNull();
  });

  it("token chip turns amber close to expiry and shows a Settings link when expired", async () => {
    tokenDays = 5;
    const { default: Page } = await import("../AdsDashboardNew");
    const first = render(createElement(Page));
    await screen.findAllByText("SlimGel CBO");
    expect(first.container.textContent).toContain("5z rămase");
    cleanup();
    tokenDays = -2;
    const second = render(createElement(Page));
    await screen.findAllByText("SlimGel CBO");
    expect(second.container.textContent).toContain("Token expirat");
    expect(screen.getAllByRole("link", { name: /Setări/ }).length).toBeGreaterThan(0);
  });

  it("sorts by a column and filters by search", async () => {
    const { default: Page } = await import("../AdsDashboardNew");
    const { container } = render(createElement(Page));
    await screen.findAllByText("SlimGel CBO");
    const names = () => Array.from(container.querySelectorAll("tbody tr td:first-child")).map((t) => t.textContent).filter((t) => t && !t.startsWith("TOTAL"));
    expect(names()[0]).toBe("SlimGel CBO"); // by spend, descending
    fireEvent.click(screen.getByRole("button", { name: /Campanie/ }));
    expect(names()[0]).toBe("SlimGel CBO"); // by name, descending
    fireEvent.click(screen.getByRole("button", { name: /Campanie/ }));
    expect(names()[0]).toBe("Herbazen test"); // ascending
    fireEvent.change(screen.getByPlaceholderText("Caută campanii..."), { target: { value: "retarg" } });
    expect(names()).toEqual(["Retargeting"]);
  });

  it("sends the same requests as the classic page (campaign loads, refresh, analysis, spend attribution)", async () => {
    const classic = await scenario("../AdsDashboardClassic");
    cleanup();
    const fresh = await scenario("../AdsDashboardNew");
    expect(fresh).toEqual(classic);
    expect(classic.some((r) => String(r[1]).includes("landingKey=slimgel"))).toBe(true);
    expect(classic.find((r) => r[1] === "/api/roas/dates")![2]).toMatchObject({ productId: "p2", amountSpent: 500 });
  });

  it("sends a non-superadmin away", async () => {
    sess.superOrg = false;
    const { default: Page } = await import("../AdsDashboardNew");
    render(createElement(Page));
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/admin/dashboard"));
  });
});
