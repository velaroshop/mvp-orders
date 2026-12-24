// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const nav = { push: vi.fn(), back: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => nav, useParams: () => ({ id: "s1" }) }));
vi.mock("next/link", () => ({ default: (p: { href: string; children?: unknown; className?: string; title?: string }) => createElement("a", { href: p.href, className: p.className, title: p.title }, p.children as never) }));

const store = (id: string, o: Record<string, unknown> = {}) => ({ id, url: `${id}.ro`, order_series: "RDX", order_email: "c@s.ro", primary_color: "#ff6b35", accent_color: "#00d68f", background_color: "#1a1f36", text_on_dark_color: "#f8f9fa", duplicate_order_days: 14, client_side_tracking: true, server_side_tracking: false, landing_pages_count: 0, created_at: "2026-01-05T10:00:00Z", updated_at: "", thank_you_cta_message: null, thank_you_cta_button_text: null, thank_you_cta_button_color: null, thank_you_cta_button_text_color: null, thank_you_cta_url: null, ...o });

type Req = [string, string, unknown];
let reqs: Req[] = [];
beforeEach(() => {
  reqs = []; nav.push.mockClear();
  vi.stubGlobal("confirm", () => true);
  vi.stubGlobal("alert", () => undefined);
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method || "GET";
    reqs.push([method, url, init?.body ? JSON.parse(init.body as string) : undefined]);
    return { ok: true, json: async () => (method === "GET" ? { stores: [store("s1"), store("s2", { landing_pages_count: 3, server_side_tracking: true, client_side_tracking: false })] } : {}) };
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("Stores list (new)", () => {
  it("shows the stores, disables deleting a store that has landing pages, and asks before deleting", async () => {
    const { default: Page } = await import("../StoreListNew");
    const { container } = render(createElement(Page));
    await screen.findAllByText("s1.ro");
    expect(container.textContent).toContain("Landing pages");
    expect(screen.getAllByLabelText(/Ștergerea nu e posibilă/).length).toBeGreaterThan(0);
    expect(screen.getAllByTitle("Șterge").length).toBe(2); // s1 only (table + card)
    fireEvent.click(screen.getAllByTitle("Șterge")[0]);
    const dialog = await screen.findByRole("dialog");
    expect(reqs.filter((r) => r[0] === "DELETE").length).toBe(0);
    fireEvent.click(within(dialog).getByRole("button", { name: "Renunță" }));
    fireEvent.click(screen.getAllByTitle("Șterge")[0]);
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Șterge magazinul" }));
    await waitFor(() => expect(reqs.filter((r) => r[0] === "DELETE").length).toBe(1));
    expect(reqs.find((r) => r[0] === "DELETE")![1]).toBe("/api/stores/s1");
  });

  it("sends the same delete request as the classic page", async () => {
    const run = async (mod: string) => {
      reqs = [];
      const { default: Page } = await import(mod);
      render(createElement(Page));
      await screen.findAllByText("s1.ro");
      fireEvent.click(screen.getAllByTitle("Șterge")[0]);
      const d = screen.queryByRole("dialog");
      if (d) fireEvent.click(within(d).getByRole("button", { name: "Șterge magazinul" }));
      await waitFor(() => expect(reqs.some((r) => r[0] === "DELETE")).toBe(true));
      const out = reqs.map((r) => [...r]);
      cleanup();
      return out;
    };
    expect(await run("../StoreListNew")).toEqual(await run("../StoreListClassic"));
  });
});

describe("New store form", () => {
  const scenario = async (mod: string) => {
    reqs = [];
    const { default: Page } = await import(mod);
    const { container } = render(createElement(Page));
    fireEvent.change(screen.getByPlaceholderText("ex: yourstore.com"), { target: { value: "magazin.ro" } });
    fireEvent.change(screen.getByPlaceholderText("ex: ABC"), { target: { value: "MGZ" } });
    fireEvent.change(screen.getByPlaceholderText("ex: comenzi@store.com"), { target: { value: "nu-e-email" } });
    const submit = screen.getByRole("button", { name: /Creează magazin/ }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
    expect(container.textContent).toContain("Adresa de email nu este validă");
    fireEvent.change(screen.getByPlaceholderText("ex: comenzi@store.com"), { target: { value: "comenzi@magazin.ro" } });
    expect(submit.disabled).toBe(false);
    fireEvent.change(container.querySelectorAll('input[placeholder="#000000"]')[0], { target: { value: "#123456" } });
    fireEvent.change(screen.getByPlaceholderText("14"), { target: { value: "30" } });
    fireEvent.click(submit);
    await waitFor(() => expect(reqs.length).toBe(1));
    const out = reqs.map((r) => [...r]);
    cleanup();
    return out;
  };
  it("validates the email and posts the same data as the classic form", async () => {
    const classic = await scenario("../new/NewStoreClassic");
    const fresh = await scenario("../new/NewStoreNew");
    expect(fresh).toEqual(classic);
    expect(classic[0]).toEqual(["POST", "/api/stores", { url: "magazin.ro", orderSeries: "MGZ", orderEmail: "comenzi@magazin.ro", primaryColor: "#123456", accentColor: "#00A854", backgroundColor: "#2C3E50", textOnDarkColor: "#FFFFFF", duplicateOrderDays: 30 }]);
  });
});

describe("Edit store form", () => {
  const scenario = async (mod: string) => {
    reqs = [];
    const { default: Page } = await import(mod);
    const { container } = render(createElement(Page));
    await waitFor(() => expect((container.querySelector('input[type="text"]') as HTMLInputElement | null)?.value).toBe("s1.ro"));
    fireEvent.click(screen.getByText("Roșu Pasional").closest("button") as HTMLElement);
    fireEvent.change(screen.getByPlaceholderText(/Comanda ta este înregistrată/), { target: { value: "Mulțumim!" } });
    fireEvent.change(screen.getByPlaceholderText("Implicit: #ffffff"), { target: { value: "#000000" } });
    fireEvent.click(screen.getByRole("button", { name: /Save Changes|Salvează modificările/ }));
    await waitFor(() => expect(reqs.filter((r) => r[0] === "PUT").length).toBe(1));
    const out = reqs.map((r) => [...r]);
    cleanup();
    return out;
  };
  it("applies a palette and sends the same update as the classic form", async () => {
    const classic = await scenario("../[id]/edit/EditStoreClassic");
    const fresh = await scenario("../[id]/edit/EditStoreNew");
    expect(fresh).toEqual(classic);
    expect(classic[1]).toEqual(["PUT", "/api/stores/s1", expect.objectContaining({ primaryColor: "#dc2626", accentColor: "#16a34a", backgroundColor: "#1c1917", textOnDarkColor: "#fafaf9", thankYouCtaMessage: "Mulțumim!", thankYouCtaButtonTextColor: "#000000", duplicateOrderDays: 14, orderEmail: "c@s.ro" })]);
  });

  it("shows a message for a store that does not exist", async () => {
    const { default: Page } = await import("../[id]/edit/EditStoreNew");
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ stores: [] }) })));
    render(createElement(Page));
    await screen.findByText(/nu a fost găsit/);
  });
});
