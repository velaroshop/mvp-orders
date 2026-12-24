// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({
    status: "authenticated",
    data: { user: { activePlan: "pro", activeRole: "owner", isSuperadminOrg: true, activeOrganizationId: "o1", organizations: [{ id: "o1", slug: "reduxio" }] } },
  }),
}));

type Req = [string, string, unknown];
let reqs: Req[] = [];
const alerts: string[] = [];
const clip: string[] = [];

const lps = () => [
  { id: "lp1", name: "LP Uno", slug: "uno", status: "published", product_id: "p1", store_id: "s1", price_1: 100, price_2: 180, price_3: 250, shipping_price: 15, post_purchase_status: true, whatsapp_confirmation_enabled: false, sales_page_url: "https://x.ro/uno", products: { id: "p1", name: "Produs 1", sku: "SKU1" }, created_at: "x", updated_at: "x", form_variant: 1, show_thank_you_cta: false },
  { id: "lp2", name: "LP Due", slug: "due", status: "draft", product_id: "p1", store_id: "s1", products: { id: "p1", name: "Produs 1", sku: "SKU1", status: "inactive" }, created_at: "x", updated_at: "x" },
];
const upsells = () => [
  { id: "u1", title: "Upsell A", type: "presale", quantity: 2, price: 10, srp: 20, active: true, display_order: 0, product_id: "p1", landing_page_id: "lp1", product: { id: "p1", name: "Produs 1", sku: "SKU1" } },
  { id: "u2", title: "Upsell B", type: "postsale", quantity: 1, price: 0, srp: 30, active: false, display_order: 0, product_id: "p1", landing_page_id: "lp1", product: { id: "p1", name: "Produs 1" } },
];

beforeEach(() => {
  reqs = []; alerts.length = 0; clip.length = 0; push.mockReset();
  vi.stubGlobal("alert", (m: string) => alerts.push(m));
  Object.defineProperty(navigator, "clipboard", { value: { writeText: async (t: string) => { clip.push(t); } }, configurable: true });
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method || "GET";
    reqs.push([method, url, init?.body ? JSON.parse(init.body as string) : undefined]);
    if (method === "GET") {
      if (url === "/api/landing-pages") return { ok: true, json: async () => ({ landingPages: lps() }) };
      if (url === "/api/upsells") return { ok: true, json: async () => ({ upsells: upsells() }) };
      if (url.startsWith("/api/products")) return { ok: true, json: async () => ({ products: [{ id: "p1", name: "Produs 1", sku: "SKU1" }] }) };
      if (url === "/api/own-pages") return { ok: true, json: async () => ({ pages: [] }) };
      if (url === "/api/domains") return { ok: true, json: async () => ({ domains: [{ id: "d1", hostname: "comanda.ro", status: "verified" }] }) };
    }
    return { ok: true, json: async () => ({ page: { id: "own1" } }) };
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const writes = () => reqs.filter((r) => r[0] !== "GET");

async function scenario(mod: string) {
  reqs = []; alerts.length = 0; clip.length = 0; push.mockReset();
  const { default: Page } = await import(mod);
  render(createElement(Page));
  await screen.findByText("LP Uno");
  await screen.findByText("LP Due");
  await waitFor(() => expect(reqs.some((r) => r[1] === "/api/domains")).toBe(true));

  // WhatsApp toggle on the row
  fireEvent.click(screen.getAllByTitle(/Confirmare WhatsApp oprită/)[0]);
  await waitFor(() => expect(writes().length).toBe(1));

  // expand the first page
  fireEvent.click(screen.getByText("LP Uno"));
  await screen.findByText("Upsell A");

  // form variant + thank-you button
  fireEvent.change(screen.getByDisplayValue("V1 — Clasic"), { target: { value: "2" } });
  await waitFor(() => expect(writes().length).toBe(2));
  fireEvent.click(screen.getByLabelText(/Buton spre homepage/));
  await waitFor(() => expect(writes().length).toBe(3));

  // upsell: toggle active
  fireEvent.click(screen.getAllByTitle("Dezactivează")[0]);
  await waitFor(() => expect(writes().length).toBe(4));

  // upsell: edit and save
  fireEvent.click(screen.getAllByTitle("Editează upsell")[0]);
  await waitFor(() => expect(reqs.some((r) => r[1].startsWith("/api/products"))).toBe(true));
  await screen.findByRole("option", { name: /Produs 1 \(SKU1\)/ });
  fireEvent.change(screen.getByDisplayValue("Upsell A"), { target: { value: "Upsell A2" } });
  fireEvent.click(screen.getByRole("button", { name: "Salvează" }));
  await waitFor(() => expect(writes().length).toBe(5));

  // upsell: copy into the other landing page
  fireEvent.click(screen.getAllByTitle("Copiază în alt LP")[0]);
  await screen.findByText(/Copiază presale upsell/);
  fireEvent.click(screen.getAllByText("due").at(-1)!);
  fireEvent.click(screen.getByRole("button", { name: /Copiază în 1 LP/ }));
  await waitFor(() => expect(writes().length).toBe(6));
  await waitFor(() => expect(alerts.length).toBe(1));

  // upsell: delete
  fireEvent.click(screen.getAllByTitle("Șterge upsell")[0]);
  fireEvent.click(screen.getAllByRole("button", { name: "Șterge" }).at(-1)!);
  await waitFor(() => expect(writes().length).toBe(7));

  // embed code
  fireEvent.click(screen.getByRole("button", { name: "Embed formular" }));
  await screen.findByText(/Cod embed pentru formular/);
  fireEvent.click(screen.getByRole("button", { name: "Copiază cod" }));
  await waitFor(() => expect(clip.length).toBe(1));
  fireEvent.click(screen.getByRole("button", { name: "Închide" }));

  // own page
  fireEvent.click(screen.getByRole("button", { name: "+ Pagină proprie" }));
  const slug = await screen.findByDisplayValue("uno");
  fireEvent.change(slug, { target: { value: "UNO-2" } });
  fireEvent.click(screen.getByRole("button", { name: "Creează și deschide editorul" }));
  await waitFor(() => expect(writes().length).toBe(8));
  await waitFor(() => expect(push).toHaveBeenCalledWith("/admin/pages/own1"));

  // delete the landing page
  fireEvent.click(screen.getByRole("button", { name: "Șterge" }));
  fireEvent.click(screen.getAllByRole("button", { name: "Șterge" }).at(-1)!);
  await waitFor(() => expect(writes().length).toBe(9));

  return { w: writes(), alerts: [...alerts], clip: [...clip], push: push.mock.calls };
}

describe("Landing pages list", () => {
  it("new page sends the same requests as the classic one", async () => {
    const classic = await scenario("../LandingPagesClassic");
    cleanup();
    const next = await scenario("../LandingPagesNew");
    expect(next).toEqual(classic);
    expect(next.w.map((r) => `${r[0]} ${r[1]}`)).toEqual([
      "PATCH /api/landing-pages/lp1/whatsapp",
      "PUT /api/landing-pages/lp1",
      "PUT /api/landing-pages/lp1",
      "PUT /api/upsells/u1",
      "PUT /api/upsells/u1",
      "POST /api/upsells",
      "DELETE /api/upsells/u1",
      "POST /api/own-pages",
      "DELETE /api/landing-pages/lp1",
    ]);
    expect(next.clip[0]).toContain("reduxio-widget-uno");
  });

  it("shows the empty state", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => ({ ok: true, json: async () => (url === "/api/landing-pages" ? { landingPages: [] } : {}) })));
    const { default: Page } = await import("../LandingPagesNew");
    render(createElement(Page));
    expect(await screen.findByText("Nicio pagină de vânzare adăugată.")).toBeTruthy();
    expect(within(document.body).getByRole("link", { name: "Creează prima pagină" })).toBeTruthy();
  });
});
