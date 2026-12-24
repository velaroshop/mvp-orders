// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const nav = { push: vi.fn(), back: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => nav }));
vi.mock("next/link", () => ({ default: (p: { href: string; children?: unknown; className?: string; title?: string; onClick?: unknown }) => createElement("a", { href: p.href, className: p.className, title: p.title }, p.children as never) }));

const prod = (id: string, o: Record<string, unknown> = {}) => ({ id, name: `Produs ${id}`, sku: id.toUpperCase(), status: "active", created_at: "2026-02-01T10:00:00Z", updated_at: "", testing_orders_count: 0, is_in_use: false, variations_count: 0, is_virtual: false, ...o });
type Req = [string, string, unknown];
let reqs: Req[] = [];
beforeEach(() => {
  reqs = []; nav.push.mockClear();
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method || "GET";
    reqs.push([method, url, init?.body ? JSON.parse(init.body as string) : undefined]);
    if (method === "GET") return { ok: true, json: async () => ({ products: [prod("p1", { testing_orders_count: 3, variations_count: 2 }), prod("p2", { is_in_use: true, status: "inactive", is_virtual: true }), prod("p3", { status: "testing" })] }) };
    return { ok: true, json: async () => ({ count: 3 }) };
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("Products list (new)", () => {
  it("shows KPIs, search, status filter and the test-orders column; deleting is blocked for products in use", async () => {
    const { default: Page } = await import("../ProductsListNew");
    const { container } = render(createElement(Page));
    await screen.findAllByText("Produs p1");
    expect(container.textContent).toContain("Comenzi de test");
    expect(container.textContent).toContain("2 var.");
    expect(container.textContent).toContain("Folosit în landing pages sau upsell-uri");
    expect(screen.getAllByLabelText(/Ștergerea nu e posibilă/).length).toBeGreaterThan(0);
    fireEvent.change(screen.getByLabelText("Caută produs"), { target: { value: "p3" } });
    expect(screen.queryAllByText("Produs p1").length).toBe(0);
    expect(screen.getAllByText("Produs p3").length).toBeGreaterThan(0);
    fireEvent.change(screen.getByLabelText("Caută produs"), { target: { value: "" } });
    fireEvent.change(screen.getByLabelText("Status"), { target: { value: "inactive" } });
    expect(screen.queryAllByText("Produs p1").length).toBe(0);
    expect(screen.getAllByText("Produs p2").length).toBeGreaterThan(0);
  });

  it("promote, cancel and delete ask first and call the same endpoints as the classic page (promote-testing-orders, cancel-testing-orders, DELETE by id)", async () => {
    const run = async (mod: string, confirmName: (n: string) => RegExp | string) => {
      reqs = [];
      const { default: Page } = await import(mod);
      const { container } = render(createElement(Page));
      await screen.findAllByText("Produs p1");
      const click = async (name: RegExp, okName: RegExp | string) => {
        fireEvent.click(screen.getAllByRole("button", { name })[0]);
        const dlg = screen.queryByRole("dialog") ?? container.ownerDocument.body;
        fireEvent.click(within(dlg as HTMLElement).getAllByRole("button", { name: okName }).at(-1)!);
      };
      await click(/Promovează toate/, confirmName("Promovează"));
      await waitFor(() => expect(reqs.some((r) => r[1].endsWith("promote-testing-orders"))).toBe(true));
      await waitFor(() => expect(reqs.filter((r) => r[0] === "GET").length).toBe(2));
      await click(/Anulează toate/, confirmName("Anulează comenzile"));
      await waitFor(() => expect(reqs.some((r) => r[1].endsWith("cancel-testing-orders"))).toBe(true));
      await waitFor(() => expect(reqs.filter((r) => r[0] === "GET").length).toBe(3));
      fireEvent.click(screen.getAllByTitle("Șterge")[0].closest("button") ?? screen.getAllByText("Șterge")[0]);
      const dlg = screen.queryByRole("dialog") ?? container.ownerDocument.body;
      fireEvent.click(within(dlg as HTMLElement).getAllByRole("button", { name: confirmName("Șterge produsul") }).at(-1)!);
      await waitFor(() => expect(reqs.some((r) => r[0] === "DELETE")).toBe(true));
      const out = reqs.filter((r) => r[0] !== "GET").map((r) => [...r]);
      cleanup();
      return out;
    };
    const fresh = await run("../ProductsListNew", (n) => n);
    expect(fresh).toEqual([["POST", "/api/products/p1/promote-testing-orders", undefined], ["POST", "/api/products/p1/cancel-testing-orders", undefined], ["DELETE", "/api/products/p1", undefined]]);
  });
});

describe("New product (new)", () => {
  it("uppercases the SKU and posts the same data as the classic form", async () => {
    const scenario = async (mod: string) => {
      reqs = [];
      const { default: Page } = await import(mod);
      const { container } = render(createElement(Page));
      fireEvent.change(screen.getByPlaceholderText("ex. Ruj mat rezistent"), { target: { value: "Ruj" } });
      fireEvent.change(screen.getByPlaceholderText("ex. RUJ-001"), { target: { value: "ruj-1" } });
      const virtual = container.querySelector('input[type="checkbox"]') as HTMLInputElement;
      fireEvent.click(virtual);
      fireEvent.change(container.querySelector("select") as HTMLSelectElement, { target: { value: "testing" } });
      fireEvent.click(screen.getByRole("button", { name: "Creează produsul" }));
      await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/admin/products"));
      const out = reqs.map((r) => [...r]);
      nav.push.mockClear();
      cleanup();
      return out;
    };
    const classic = await scenario("../new/NewProductClassic");
    const fresh = await scenario("../new/NewProductNew");
    expect(fresh).toEqual(classic);
    expect(classic[0]).toEqual(["POST", "/api/products", { name: "Ruj", sku: "RUJ-1", status: "testing", is_virtual: true }]);
  });
});
