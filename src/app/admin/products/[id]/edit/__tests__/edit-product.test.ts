// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const nav = { push: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => nav, useParams: () => ({ id: "p1" }) }));
vi.mock("next/link", () => ({ default: (p: { href: string; children?: unknown; className?: string }) => createElement("a", { href: p.href, className: p.className }, p.children as never) }));
vi.mock("@/app/admin/components/ImageUploadInput", () => ({ default: (p: { value: string; onChange: (v: string) => void }) => createElement("input", { "aria-label": "URL imagine variație", value: p.value, onChange: (e: { target: { value: string } }) => p.onChange(e.target.value) }) }));

const product = () => ({
  id: "p1", name: "Ruj", sku: "RUJ-001", status: "active", import_price: 24.5, manual_return_rate: null, is_virtual: false, variations_label: "", variation_selection_mode: "single",
  variations: [
    { id: "v1", name: "Roșu", sku: "RUJ-001-ROSU", status: "active", in_stock: true, variation_visual_type: "color", variation_visual_value: "#ff0000", variation_display_order: 0 },
    { id: "v2", name: "Nude", sku: "RUJ-001-NUDE", status: "inactive", in_stock: false, variation_visual_type: "image", variation_visual_value: "https://x.ro/n.jpg", variation_display_order: 1 },
  ],
});

type Req = [string, string, unknown];
let reqs: Req[] = [];
beforeEach(() => {
  reqs = []; nav.push.mockClear();
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method || "GET";
    const body = init?.body ? JSON.parse(init.body as string) : undefined;
    reqs.push([method, url, body]);
    if (method === "GET") return { ok: true, json: async () => ({ product: product() }) };
    if (method === "POST") return { ok: true, json: async () => ({ product: { id: "v3", name: body.name, sku: body.sku, status: body.status, variation_visual_type: body.variation_visual_type, variation_visual_value: body.variation_visual_value, variation_display_order: body.variation_display_order } }) };
    return { ok: true, json: async () => ({}) };
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

async function scenario(mod: string) {
  reqs = [];
  const { default: Page } = await import(mod);
  const { container } = render(createElement(Page));
  await screen.findAllByText("Roșu");
  fireEvent.click(screen.getAllByTitle(/În stoc —/)[0]);
  await waitFor(() => expect(reqs.filter((r) => r[0] === "PUT").length).toBe(1));
  fireEvent.click(screen.getAllByTitle(/Activ — apasă pentru dezactivare/)[0]);
  await waitFor(() => expect(reqs.filter((r) => r[0] === "PUT").length).toBe(2));
  fireEvent.click(screen.getAllByRole("button", { name: "Editează" })[0]);
  fireEvent.change(screen.getByDisplayValue("Roșu"), { target: { value: "Roșu închis" } });
  fireEvent.click(screen.getByRole("button", { name: "Salvează" }));
  await waitFor(() => expect(reqs.filter((r) => r[0] === "PUT").length).toBe(3));
  fireEvent.click(screen.getByRole("button", { name: /Adaugă variație$/ }));
  fireEvent.change(screen.getByPlaceholderText("ex. Verde"), { target: { value: "Verde" } });
  fireEvent.change(screen.getByPlaceholderText("RUJ-001-VERDE"), { target: { value: "ruj-001-verde" } });
  fireEvent.click(screen.getByRole("button", { name: "Adaugă variația" }));
  await waitFor(() => expect(reqs.filter((r) => r[0] === "POST").length).toBe(1));
  await screen.findByText("Verde");
  const label = screen.getByPlaceholderText('ex. "Alege culoarea dorită"');
  fireEvent.change(label, { target: { value: "Alege nuanța" } });
  fireEvent.blur(label);
  await waitFor(() => expect(reqs.filter((r) => r[0] === "PUT").length).toBe(4));
  fireEvent.click(screen.getByRole("button", { name: "Selecție multiplă" }));
  await waitFor(() => expect(reqs.filter((r) => r[0] === "PUT").length).toBe(5));
  fireEvent.click(screen.getAllByTitle("Șterge variația")[1]);
  const dlg = screen.queryByRole("dialog");
  fireEvent.click(dlg ? within(dlg).getByRole("button", { name: "Șterge variația" }) : screen.getByRole("button", { name: "Confirmă" }));
  await waitFor(() => expect(reqs.filter((r) => r[0] === "DELETE").length).toBe(1));
  fireEvent.change(container.querySelector('input[type="text"]') as HTMLInputElement, { target: { value: "Ruj nou" } });
  fireEvent.change(container.querySelector('input[type="number"]') as HTMLInputElement, { target: { value: "30" } });
  fireEvent.change(screen.getByPlaceholderText("ex. 18"), { target: { value: "20" } });
  fireEvent.click(container.querySelector('input[type="checkbox"]') as HTMLInputElement);
  fireEvent.click(screen.getByRole("button", { name: "Salvează modificările" }));
  await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/admin/products"));
  const out = reqs.filter((r) => r[0] !== "GET").map((r) => [...r]);
  nav.push.mockClear();
  return out;
}

describe("Edit product (new)", () => {
  it("manages variations and saves the product with the same requests as the classic page", async () => {
    const classic = await scenario("../EditProductClassic");
    cleanup();
    const fresh = await scenario("../EditProductNew");
    expect(fresh).toEqual(classic);
    expect(classic.length).toBe(8);
    expect(classic[7]).toEqual(["PUT", "/api/products/p1", { name: "Ruj nou", sku: "RUJ-001", status: "active", import_price: 30, is_virtual: true, manual_return_rate: 20 }]);
    expect(classic[0]).toEqual(["PUT", "/api/products/v1", { in_stock: false }]);
    expect(classic[3]).toEqual(["POST", "/api/products", expect.objectContaining({ name: "Verde", sku: "RUJ-001-VERDE", parent_product_id: "p1", variation_display_order: 2 })]);
  });

  it("deleting a variation asks first", async () => {
    const { default: Page } = await import("../EditProductNew");
    render(createElement(Page));
    await screen.findAllByText("Roșu");
    fireEvent.click(screen.getAllByTitle("Șterge variația")[0]);
    const dlg = await screen.findByRole("dialog");
    expect(reqs.filter((r) => r[0] === "DELETE").length).toBe(0);
    fireEvent.click(within(dlg).getByRole("button", { name: "Renunță" }));
    expect(reqs.filter((r) => r[0] === "DELETE").length).toBe(0);
  });
});
