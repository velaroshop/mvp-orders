// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, back: vi.fn() }), useParams: () => ({ id: "lp1" }) }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated", data: { user: { activeRole: "owner", isSuperadminOrg: true } } }) }));

type Req = [string, string, unknown];
let reqs: Req[] = [];
const page = {
  id: "lp1", product_id: "p1", store_id: "s1", name: "Pagina mea", slug: "pagina-mea", status: "draft", thank_you_path: "thank-you",
  quantity_offer_1: 1, quantity_offer_2: 2, quantity_offer_3: 3, offer_heading_1: "Ieftin", offer_heading_2: "Avantajos", offer_heading_3: "Super ofertă",
  numeral_1: "1 bucată", numeral_2: "Două bucăți", numeral_3: "Trei bucăți", offer_description_1: "", offer_description_2: "", offer_description_3: "",
  order_button_text: "Plasează comanda!", srp: 200, price_1: 100, price_2: 180, price_3: 250, shipping_price: 15, post_purchase_status: false,
  client_side_tracking: false, server_side_tracking: false, default_offer: "offer_1", sales_page_url: null, discount_type: "percent",
  products: { name: "SlimGel" }, stores: { url: "reduxio.ro" },
};
beforeEach(() => {
  reqs = [];
  push.mockReset();
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method || "GET";
    reqs.push([method, url, init?.body ? JSON.parse(init.body as string) : undefined]);
    const ok = (json: unknown) => ({ ok: true, json: async () => json });
    if (url === "/api/products") return ok({ products: [{ id: "p1", name: "SlimGel", sku: "SG1", status: "active" }] });
    if (url === "/api/products/p1") return ok({ product: { variations: [{ id: "v" }] } });
    if (url === "/api/stores") return ok({ stores: [{ id: "s1", url: "reduxio.ro" }] });
    if (url === "/api/landing-pages") return ok({ landingPages: [page] });
    if (url === "/api/upsells") return ok({ upsells: [{ id: "u1", landing_page_id: "lp1", type: "postsale" }] });
    if (url.startsWith("/api/landing-pages/check-slug")) return ok({ available: true });
    return ok({});
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

async function scenario(mod: string) {
  reqs = [];
  const { default: Page } = await import(mod);
  const { container } = render(createElement(Page));
  await screen.findByDisplayValue("Pagina mea");
  await waitFor(() => expect(reqs.some((r) => r[1] === "/api/upsells")).toBe(true));
  await screen.findByPlaceholderText("ex. Alege culorile dorite");

  // required field emptied: nothing is saved
  const heading = container.querySelector("#field-offer_heading_2") as HTMLInputElement;
  fireEvent.change(heading, { target: { value: "" } });
  fireEvent.click(screen.getByRole("button", { name: /^Salvează modificările$/ }));
  await screen.findAllByText("Câmpul este obligatoriu");
  expect(reqs.filter((r) => r[0] === "PUT").length).toBe(0);
  fireEvent.change(heading, { target: { value: "Mai bun" } });

  fireEvent.change(screen.getByDisplayValue("Pagina mea"), { target: { value: "Pagina noua" } });
  fireEvent.change(screen.getByDisplayValue("pagina-mea"), { target: { value: "Pagina Noua 2" } });
  await waitFor(() => expect(reqs.some((r) => r[1].startsWith("/api/landing-pages/check-slug") && r[1].includes("excludeId=lp1"))).toBe(true), { timeout: 2000 });
  fireEvent.change(screen.getByDisplayValue("200"), { target: { value: "210" } });
  fireEvent.change(container.querySelector("select")!, { target: { value: "offer_3" } });
  const boxes = Array.from(container.querySelectorAll("input[type=checkbox]")) as HTMLInputElement[];
  fireEvent.click(boxes[0]); // free shipping offer 1
  fireEvent.click(boxes[3]); // post purchase (a postsale upsell exists)
  fireEvent.click(boxes[5]); // server side tracking
  fireEvent.click(screen.getByRole("button", { name: /^REDUCERE \d+ LEI$/ }));
  fireEvent.change(screen.getByPlaceholderText("https://magazin.ro/products/produs"), { target: { value: "https://reduxio.ro/p" } });

  fireEvent.click(screen.getByRole("button", { name: /^Publică$/ }));
  await waitFor(() => expect(reqs.some((r) => r[0] === "PATCH")).toBe(true));
  fireEvent.click(screen.getByRole("button", { name: /^Salvează modificările$/ }));
  await waitFor(() => expect(reqs.some((r) => r[0] === "PUT")).toBe(true));
  return reqs.filter((r) => r[0] !== "GET" || r[1].startsWith("/api/landing-pages/check-slug"));
}

describe("Edit landing page form", () => {
  it("new form sends the same requests as the classic one", async () => {
    const a = await scenario("../[id]/edit/EditLandingPageClassic");
    cleanup();
    const b = await scenario("../[id]/edit/EditLandingPageNew");
    expect(b).toEqual(a);
    const put = b.find((r) => r[0] === "PUT")![2] as Record<string, unknown>;
    expect(put).toMatchObject({ name: "Pagina noua", slug: "pagina-noua-2", srp: 210, defaultOffer: "offer_3", offerHeading2: "Mai bun", free_shipping_offer_1: true, postPurchaseStatus: true, serverSideTracking: true, discountType: "amount", salesPageUrl: "https://reduxio.ro/p" });
  }, 30000);
});
