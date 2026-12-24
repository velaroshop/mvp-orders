// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const nav = { replace: vi.fn() };
const sess = { user: true };
vi.mock("next/navigation", () => ({ useRouter: () => nav }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated", data: sess.user ? { user: { activeRole: "owner" } } : null }) }));

const stat = (county: string, total: number, returned: number, value: number, pending = 0) => ({ county, totalOrders: total, returnedOrders: returned, returnRate: (returned / total) * 100, returnedValue: value, pendingOrders: pending });
const payload = () => ({
  stats: [stat("Iași", 100, 30, 5400, 4), stat("Cluj", 80, 4, 700), stat("Vâlcea", 60, 9, 1500), stat("Neclar", 20, 1, 100)],
  summary: { totalOrders: 260, totalReturned: 44, overallRate: 16.9, totalReturnedValue: 7700, pendingOrders: 4, unmappedOrders: 3 },
  isPartial: true, productNames: ["SlimGel", "Herbazen"],
});

let urls: Array<[string, string]> = [];
beforeEach(() => {
  urls = []; nav.replace.mockClear(); sess.user = true;
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    urls.push([init?.method || "GET", url]);
    return { ok: true, json: async () => (url.includes("bulk-sync") ? { synced: 12, errors: 1 } : payload()) };
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("Returns map (new)", () => {
  it("shows the summary, the partial-data notice, the top lists and the county table", async () => {
    const { default: Page } = await import("../ReturnsMapNew");
    const { container } = render(createElement(Page));
    await screen.findByText("Rată generală");
    expect(container.textContent).toContain("16.9%");
    expect(container.textContent).toContain("Date parțiale.");
    expect(container.textContent).toContain("3 colete expediate nu au putut fi încadrate");
    expect(screen.getByText("Top 5 — Rată mare de retur")).toBeTruthy();
    expect(container.textContent).toContain("Toate județele (4)");
    const first = container.querySelector("tbody tr td") as HTMLElement;
    expect(first.textContent).toContain("Iași"); // highest rate first
  });

  it("selecting a county shows its rate against the national average, its rank and value lost", async () => {
    const { default: Page } = await import("../ReturnsMapNew");
    const { container } = render(createElement(Page));
    await screen.findByText("Rată generală");
    fireEvent.click(container.querySelector("tbody tr") as HTMLElement);
    expect(container.textContent).toContain("30.0%");
    expect(container.textContent).toContain("Peste media națională (16.9%), 13.1 puncte mai mult");
    expect(container.textContent).toContain("Locul 1 din 4");
    expect(container.textContent).toContain("5.400 RON");
    expect(container.textContent).toContain("+4 în livrare");
    fireEvent.click(screen.getByRole("button", { name: "Închide" }));
    expect(container.textContent).toContain("Apasă un județ pe hartă");
  });

  it("clicking a county on the map selects it; search and sort work on the table", async () => {
    const { default: Page } = await import("../ReturnsMapNew");
    const { container } = render(createElement(Page));
    await screen.findByText("Rată generală");
    fireEvent.click(container.querySelector('path[aria-label="Iași"]') as Element);
    expect(container.textContent).toContain("Locul 1 din 4");
    fireEvent.change(screen.getByLabelText("Caută județ"), { target: { value: "cluj" } });
    expect(container.textContent).toContain("Toate județele (1)");
    fireEvent.change(screen.getByLabelText("Caută județ"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: /Rată/ })); // same key: toggles to ascending
    const names = () => Array.from(container.querySelectorAll("tbody tr")).map((r) => r.querySelector("td")?.textContent?.replace(/^\d+/, ""));
    expect(names()[0]).toBe("Cluj");
  });

  it("makes the same requests as the classic page for every filter and for the historical import", async () => {
    const run = async (mod: string) => {
      urls = [];
      const { default: Page } = await import(mod);
      const { container } = render(createElement(Page));
      await screen.findByText("Rată generală");
      const selects = container.querySelectorAll("select");
      fireEvent.change(selects[0], { target: { value: "all" } });
      await waitFor(() => expect(urls.length).toBe(2));
      const prod = Array.from(selects).find((s) => Array.from((s as HTMLSelectElement).options).some((o) => o.text === "Toate produsele")) as HTMLSelectElement;
      fireEvent.change(prod, { target: { value: "SlimGel" } });
      await waitFor(() => expect(urls.length).toBe(3));
      const min = Array.from(selects).find((s) => Array.from((s as HTMLSelectElement).options).some((o) => o.value === "50" && o.text === "50")) as HTMLSelectElement;
      fireEvent.change(min, { target: { value: "20" } });
      await waitFor(() => expect(urls.length).toBe(4));
      fireEvent.click(screen.getByRole("button", { name: /Import date istorice/ }));
      await waitFor(() => expect(urls.length).toBe(6));
      await screen.findByText(/Sincronizare completă/);
      const out = [...urls].map((u) => [u[0], u[1].replace(/month=\d{4}-\d{2}/, "month=CUR")]);
      cleanup();
      return out;
    };
    const classic = await run("../ReturnsMapClassic");
    const fresh = await run("../ReturnsMapNew");
    expect(fresh).toEqual(classic);
    expect(classic[1][1]).toContain("month=all");
    expect(classic[2][1]).toContain("productName=SlimGel");
    expect(classic[3][1]).toContain("minOrders=20");
    expect(classic[4]).toEqual(["POST", "/api/admin/bulk-sync-tracking"]);
  });

  it("sends someone without a session away", async () => {
    sess.user = false;
    const { default: Page } = await import("../ReturnsMapNew");
    const { container } = render(createElement(Page));
    expect(container.textContent).toBe("");
    expect(nav.replace).toHaveBeenCalledWith("/admin/orders");
  });
});
