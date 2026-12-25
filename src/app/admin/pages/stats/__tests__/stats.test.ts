// @vitest-environment jsdom
/* eslint-disable react/no-children-prop */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { UiVersionProvider } from "@/lib/ui-version-context";
import StatsClassic from "../StatsClassic";
import StatsNew from "../StatsNew";

const counts = { visits: 100, formSeen: 40, started: 20, ordered: 5 };
const ad = (code: string, name: string) => ({
  key: name, name, campaign: "Camp", campaignId: "c1", adset: "Set", slug: "slimgel", product: "SlimGel", active: true, spend: 300, visits: 80, formSeen: 30, started: 15, ordered: 4,
  cpa: 75, cpaMax: 100, scaleBelow: 70, stopAbove: 150, verdict: { code, reason: "Motiv " + name }, trend: "better", trendPct: -10, recent3: { spend: 90, orders: 2 }, diagnosis: null,
});
const payload = () => ({
  ads: {
    connected: true,
    rows: [ad("scale", "Reclama Buna"), ad("stop", "Reclama Rea")],
    campaigns: [{ key: "c1", name: "Campanie 1", slug: "slimgel", product: "SlimGel", active: true, spend: 600, visits: 160, formSeen: 60, started: 30, ordered: 8, cpa: 75, cpaMax: 100, scaleBelow: 70, stopAbove: 150, verdict: { code: "watch", reason: "Motiv campanie" }, trend: null, trendPct: null, recent3: null, budgetChange: null, adCount: 2, idleAds: { count: 0, spend: 0 } }],
  },
  total: counts,
  byPage: [{ key: "slimgel", ...counts }], byDay: [{ key: "2026-12-20", ...counts }], bySource: [{ key: "facebook", ...counts }], byCampaign: [], byDevice: [],
  byHour: Array.from({ length: 24 }, (_, hour) => ({ hour, visits: hour, formSeen: 0, started: 0, ordered: hour % 5 === 0 ? 1 : 0 })),
  errors: [{ message: "Script error", count: 2, browsers: ["Chrome"] }],
  speed: { fcpMedianMs: 1200, formMedianMs: 2500, timeMedianS: 40, scrollMedian: 55, visitsWithErrors: 2 },
  truncated: false,
});

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => payload() })));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const page = (version: "new" | "classic") => createElement(UiVersionProvider, { value: version, children: createElement(StatsClassic) });

describe("Statistics page", () => {
  it("shows the same content in both looks; only the classes differ", async () => {
    const a = render(page("classic"));
    await screen.findByText("Pâlnia de conversie");
    const classicText = a.container.textContent;
    expect(a.container.innerHTML).toContain("bg-zinc-800");
    expect(a.container.innerHTML).not.toContain("bg-ui-surface");
    cleanup();
    const b = render(page("new"));
    await screen.findByText("Pâlnia de conversie");
    expect(b.container.textContent).toBe(classicText);
    expect(b.container.innerHTML).toContain("bg-ui-surface");
  });

  it("works with a 7 day period (verdicts, filters, campaigns and ads)", async () => {
    render(page("new"));
    await screen.findByText("Pâlnia de conversie");
    fireEvent.click(screen.getByRole("button", { name: "Ultimele 7 zile" }));
    await screen.findByText("Cum se decide verdictul");
    expect(screen.getAllByText("Campanie 1").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Reclame" }));
    await waitFor(() => expect(screen.getAllByText("Reclama Buna").length).toBeGreaterThan(0));
    fireEvent.click(screen.getByRole("button", { name: /^Oprește/ }));
    expect(screen.getByText("Motiv Reclama Rea")).toBeTruthy();
    expect(screen.queryByText("Motiv Reclama Buna")).toBeNull();
  });
});

describe("Statistics page, redesigned", () => {
  const urls = () => (fetch as unknown as { mock: { calls: [string][] } }).mock.calls.map((c) => c[0]);

  async function scenario(Comp: typeof StatsClassic) {
    (fetch as unknown as { mockClear: () => void }).mockClear();
    render(createElement(UiVersionProvider, { value: "new", children: createElement(Comp) }));
    await screen.findByText("Pâlnia de conversie");
    fireEvent.click(screen.getByRole("button", { name: "Ultimele 7 zile" }));
    await screen.findByText("Cum se decide verdictul");
    fireEvent.click(screen.getByRole("button", { name: "Ieri" }));
    await waitFor(() => expect(urls().length).toBeGreaterThanOrEqual(3));
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "slimgel" } });
    await waitFor(() => expect(urls().some((u) => u.includes("slug=slimgel"))).toBe(true));
    fireEvent.click(screen.getByRole("button", { name: "Reîncarcă" }));
    await waitFor(() => expect(urls().filter((u) => u.includes("slug=slimgel")).length).toBeGreaterThanOrEqual(2));
    return urls();
  }

  it("asks for the same data as the classic page", async () => {
    const a = await scenario(StatsClassic);
    cleanup();
    const b = await scenario(StatsNew);
    expect(b).toEqual(a);
  });

  it("shows verdict columns, filters, campaigns, ads, funnel, tabbed tables, errors and the hours chart", async () => {
    render(createElement(StatsNew));
    await screen.findByText("Pâlnia de conversie");
    expect(screen.getByText("Erori JavaScript")).toBeTruthy();
    expect(screen.getByText("Vizite și comenzi pe ore (ora României)")).toBeTruthy();
    // tabs of the tables: the page tab is first, then the others
    fireEvent.click(screen.getByRole("tab", { name: "Pe zi" }));
    expect(screen.getAllByText("2026-12-20").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("tab", { name: "Pe sursă" }));
    expect(screen.getAllByText("facebook").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Ultimele 7 zile" }));
    await screen.findByText("Cum se decide verdictul");
    expect(screen.getAllByText("Campanie 1").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Reclame" }));
    await waitFor(() => expect(screen.getAllByText("Reclama Buna").length).toBeGreaterThan(0));
    fireEvent.click(screen.getByRole("button", { name: /^Oprește/ }));
    expect(screen.getByText("Motiv Reclama Rea")).toBeTruthy();
    expect(screen.queryByText("Motiv Reclama Buna")).toBeNull();
    // choosing a single page hides the per-page tab and the ads analysis
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "slimgel" } });
    await screen.findByText(/Analiza reclamelor e pe toate paginile odată/);
    expect(screen.queryByRole("tab", { name: "Pe pagină" })).toBeNull();
  });
});
