// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), useParams: () => ({ id: "lp1" }) }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated", data: { user: { activePlan: "pro" } } }) }));

type Req = [string, string, unknown];
let reqs: Req[] = [];
beforeEach(() => {
  reqs = []; push.mockReset();
  window.history.pushState({}, "", "/admin/landing-pages/lp1/upsells/add?type=postsale");
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method || "GET";
    reqs.push([method, url, init?.body ? JSON.parse(init.body as string) : undefined]);
    const ok = (json: unknown) => ({ ok: true, json: async () => json });
    if (url.startsWith("/api/products")) return ok({ products: [{ id: "p1", name: "Produs 1", sku: "SKU1", status: "active" }, { id: "p2", name: "Inactiv", status: "inactive" }] });
    if (url === "/api/landing-pages") return ok({ landingPages: [{ id: "lp1", slug: "uno", name: "LP Uno" }] });
    if (url.startsWith("/api/upsells?")) return ok({ upsells: [{ display_order: 2 }, { display_order: 4 }] });
    return ok({});
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

async function scenario(mod: string) {
  reqs = []; push.mockReset();
  const { default: Page } = await import(mod);
  render(createElement(Page));
  await screen.findByText("LP Uno");
  await waitFor(() => expect(reqs.some((r) => r[1].startsWith("/api/upsells?landing_page_id=lp1&type=postsale"))).toBe(true));

  // submitting empty shows the errors and sends nothing
  fireEvent.click(screen.getByRole("button", { name: /^(Create Upsell|Creează upsell-ul)$/ }));
  await screen.findByText(/Please fix the errors before submitting|Corectează erorile înainte de a trimite/);
  expect(reqs.filter((r) => r[0] === "POST").length).toBe(0);

  // pick the product (inactive ones are hidden)
  const search = screen.getByPlaceholderText(/Search for product\.\.\.|Caută produs\.\.\./);
  fireEvent.focus(search);
  expect(screen.queryByText("Inactiv")).toBeNull();
  fireEvent.click(await screen.findByText("Produs 1"));
  fireEvent.change(screen.getByPlaceholderText(/Enter upsell title|Titlul upsell-ului/), { target: { value: "Oferta X" } });
  fireEvent.change(screen.getByPlaceholderText(/Enter upsell description \(optional\)|Descriere \(opțional\)/), { target: { value: "Descriere" } });
  const [srp, price] = screen.getAllByPlaceholderText("0.00");
  fireEvent.change(srp, { target: { value: "99.5" } });
  fireEvent.change(price, { target: { value: "49" } });
  fireEvent.click(screen.getByRole("button", { name: /^(Create Upsell|Creează upsell-ul)$/ }));
  await waitFor(() => expect(reqs.filter((r) => r[0] === "POST").length).toBe(1));
  return reqs.filter((r) => r[0] === "POST");
}

describe("Add upsell", () => {
  it("new page sends the same request as the classic one", async () => {
    const a = await scenario("../[id]/upsells/add/AddUpsellClassic");
    cleanup();
    const b = await scenario("../[id]/upsells/add/AddUpsellNew");
    expect(b).toEqual(a);
    expect(b[0][2]).toMatchObject({ landing_page_id: "lp1", type: "postsale", product_id: "p1", title: "Oferta X", description: "Descriere", quantity: 1, srp: 99.5, price: 49, active: true, display_order: 5 });
  });
});
