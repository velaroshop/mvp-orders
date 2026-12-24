// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

type Req = [string, string, unknown];
let reqs: Req[] = [];
const alerts: string[] = [];

const month = (() => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}`; })();
const day = (d: number) => `${month}-${String(d).padStart(2, "0")}`;
const roasData = () => ({
  product: { id: "all", name: "Toate", sku: "" }, month, includeUpsells: true,
  data: [
    { date: day(1), adSpend: 100, revenue: 400, roas: 4, orders: 4, productsSold: 5, avgOrderValue: 100, metaPurchases: 3, metaPurchaseValue: 300 },
    { date: day(2), adSpend: 100, revenue: 150, roas: 1.5, orders: 2, productsSold: 2, avgOrderValue: 75, metaPurchases: 0, metaPurchaseValue: 0 },
  ],
  byProduct: [{ id: "p1", name: "Produs 1", adSpend: 200, revenue: 550, roas: 2.75, orders: 6 }],
  totals: { adSpend: 200, revenue: 550, roas: 2.75, orders: 6, productsSold: 7, avgOrderValue: 91.67, metaPurchases: 3, metaPurchaseValue: 300 },
});

beforeEach(() => {
  reqs = []; alerts.length = 0;
  vi.stubGlobal("alert", (m: string) => alerts.push(m));
  vi.stubGlobal("confirm", () => true);
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method || "GET";
    reqs.push([method, url, init?.body ? JSON.parse(init.body as string) : undefined]);
    const ok = (json: unknown) => ({ ok: true, json: async () => json });
    if (url === "/api/products") return ok({ products: [{ id: "p1", name: "Produs 1", sku: "SKU1" }] });
    if (url.startsWith("/api/roas/data")) return ok(roasData());
    if (url.startsWith("/api/roas/dates") && method === "GET") return ok({ dates: [{ date: day(1), amountSpent: 100, metaPurchases: 3, metaPurchaseValue: 300, updatedAt: "x" }] });
    if (url === "/api/roas/dates" && method === "POST") return ok({ data: { date: day(5), amountSpent: 55, metaPurchases: 0, metaPurchaseValue: 0, updatedAt: "x" } });
    if (url === "/api/roas/upload") return ok({ summary: { rowsImported: 2, dateRange: { start: day(1), end: day(2) }, totalSpent: 200 } });
    return ok({});
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

async function scenario(mod: string) {
  reqs = []; alerts.length = 0;
  const { default: Page } = await import(mod);
  const { container } = render(createElement(Page));

  // report opens by itself
  await screen.findByText("ROAS pe produs");
  expect(screen.getByText("TOTAL")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Generează Raport" }));
  await waitFor(() => expect(reqs.filter((r) => r[1].startsWith("/api/roas/data")).length).toBe(2));

  // upload tab: pick a product, calendar, manual entry, delete
  fireEvent.click(screen.getByRole("button", { name: "Încarcă" }));
  const selects = container.querySelectorAll<HTMLSelectElement>("select");
  fireEvent.change(selects[0], { target: { value: "p1" } });
  await screen.findByText(/Date publicitare/);
  await waitFor(() => expect(reqs.some((r) => r[1].startsWith("/api/roas/dates?"))).toBe(true));
  fireEvent.click(screen.getByText("5", { selector: "span" }).closest("div[title]")!);
  fireEvent.change(await screen.findByPlaceholderText("0.00"), { target: { value: "55" } });
  fireEvent.click(screen.getByRole("button", { name: "Salvează" }));
  await waitFor(() => expect(reqs.some((r) => r[0] === "POST" && r[1] === "/api/roas/dates")).toBe(true));
  await waitFor(() => expect(screen.queryByPlaceholderText("0.00")).toBeNull());

  // CSV upload
  const file = container.querySelector<HTMLInputElement>("input[type=file]")!;
  Object.defineProperty(file, "files", { value: [new File(["a,b\n1,2"], "x.csv", { type: "text/csv" })] });
  fireEvent.change(file);
  await waitFor(() => expect(reqs.some((r) => r[1] === "/api/roas/upload")).toBe(true));
  await screen.findByText(/Importate 2 zile/);

  // delete from the detailed table
  fireEvent.click(screen.getAllByRole("button", { name: "Șterge" })[0]);
  await waitFor(() => expect(reqs.some((r) => r[0] === "DELETE")).toBe(true));
  return [...reqs];
}

describe("ROAS calculator", () => {
  it("new page makes the same requests as the classic one", async () => {
    const a = await scenario("../RoasClassic");
    cleanup();
    const b = await scenario("../RoasNew");
    expect(b).toEqual(a);
    expect(b.find((r) => r[0] === "POST" && r[1] === "/api/roas/dates")![2]).toMatchObject({ productId: "p1", amountSpent: 55 });
    expect(b.some((r) => r[0] === "DELETE" && r[1] === "/api/roas/dates")).toBe(true);
  });
});
