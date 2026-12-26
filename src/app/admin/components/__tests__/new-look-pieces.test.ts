// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import SalesAnalysisModal from "../SalesAnalysisModal";
import SalesAnalysisModalNew from "../SalesAnalysisModalNew";
import { ScoreBanner } from "../CustomerScoreBadge";
import { ScoreBannerNew } from "../new-order-modals/ScoreBannerNew";
import ImageUploadInput from "../ImageUploadInput";

vi.mock("@/components/page-editor/ImageLibraryModal", () => ({ default: () => createElement("div", null, "biblioteca") }));

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const sales = { totalOrders: 5, totalConfirmed: 3, totalTesting: 0, totalRevenue: 1500, globalAov: 300, includeTesting: false,
  offerStats: [{ code: "o1", label: "2 bucăți", count: 5, pct: 100, confirmedCount: 3, confirmedPct: 60, aov: 300 }] };

function mockFetch(payload: unknown) {
  const calls: string[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string) => { calls.push(url); return { ok: true, json: async () => payload }; }));
  return calls;
}

describe("Sales analysis window", () => {
  it("new window asks for the same data as the classic one, also when the period changes", async () => {
    const run = async (C: typeof SalesAnalysisModal, periodLabel: RegExp) => {
      const calls = mockFetch(sales);
      render(createElement(C, { pageId: "p1", pageName: "SlimGel", onClose: () => {} }));
      await waitFor(() => expect(screen.getAllByText(/2 bucăți/).length).toBeGreaterThan(0));
      fireEvent.click(screen.getByRole("button", { name: periodLabel }));
      await waitFor(() => expect(calls.length).toBeGreaterThan(1));
      fireEvent.click(screen.getByRole("button", { name: /Testing/ }));
      await waitFor(() => expect(calls.length).toBeGreaterThan(2));
      cleanup();
      return calls;
    };
    const a = await run(SalesAnalysisModal, /30 zile/);
    const b = await run(SalesAnalysisModalNew, /30 zile/);
    expect(b).toEqual(a);
    expect(b[0]).toContain("/api/landing-pages/p1/sales-analysis?period=7&includeTesting=false");
  });
});

describe("Customer score banner", () => {
  const score = { level: "BAD", score: 20, returnRatePercent: 60, returnedLast12Months: 3, resolvedLast12Months: 5, totalOrders: 6, ordersLast12Months: 5 };
  it("new banner reads the same endpoint, shows the rate and expands", async () => {
    const calls = mockFetch(score);
    render(createElement(ScoreBannerNew, { orderId: "o9" }));
    await waitFor(() => expect(screen.getByText(/Retur: 60%/)).toBeTruthy());
    expect(calls).toEqual(["/api/orders/o9/customer-score"]);
    fireEvent.click(screen.getByRole("button"));
    expect(screen.getByText("Rata retur")).toBeTruthy();
    cleanup();
    const classicCalls = mockFetch(score);
    render(createElement(ScoreBanner, { orderId: "o9" }));
    await waitFor(() => expect(classicCalls.length).toBe(1));
    expect(classicCalls).toEqual(calls);
  });
  it("shows nothing special for a new customer", async () => {
    mockFetch({ level: "NEW", score: null });
    render(createElement(ScoreBannerNew, { orderId: "o1" }));
    await waitFor(() => expect(screen.getByText(/fără istoric/)).toBeTruthy());
  });
});

describe("Image upload input", () => {
  it("the new look keeps the behavior: typing a URL and picking from the library", () => {
    const onChange = vi.fn();
    render(createElement(ImageUploadInput, { look: "new", value: "", onChange, uploadContext: "x", placeholder: "https://..." }));
    fireEvent.change(screen.getByPlaceholderText("https://..."), { target: { value: "https://a.ro/i.webp" } });
    expect(onChange).toHaveBeenCalledWith("https://a.ro/i.webp");
    fireEvent.click(screen.getByRole("button", { name: /Bibliotecă/ }));
    expect(screen.getByText("biblioteca")).toBeTruthy();
  });
});
