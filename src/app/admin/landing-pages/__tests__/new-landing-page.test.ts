// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, back: vi.fn() }), useParams: () => ({ id: "lp1" }) }));

type Req = [string, string, unknown];
let reqs: Req[] = [];
beforeEach(() => {
  reqs = [];
  push.mockReset();
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method || "GET";
    reqs.push([method, url, init?.body ? JSON.parse(init.body as string) : undefined]);
    const ok = (json: unknown) => ({ ok: true, json: async () => json });
    if (url === "/api/products") return ok({ products: [{ id: "p1", name: "SlimGel", sku: "SG1", status: "active" }, { id: "p2", name: "Vechi", status: "inactive" }] });
    if (url === "/api/products/p1") return ok({ product: { variations: [{ id: "v1" }] } });
    if (url === "/api/stores") return ok({ stores: [{ id: "s1", url: "reduxio.ro" }] });
    if (url.startsWith("/api/landing-pages/check-slug")) return ok({ available: !url.includes("luat"), usedBy: "alta pagina" });
    if (url === "/api/landing-pages" && method === "POST") return ok({ id: "new1" });
    return ok({});
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

async function scenario(mod: string, submitName: RegExp) {
  reqs = [];
  const { default: Page } = await import(mod);
  const { container } = render(createElement(Page));
  await waitFor(() => expect(reqs.some((r) => r[1] === "/api/stores")).toBe(true));

  fireEvent.change(screen.getByPlaceholderText("Nume"), { target: { value: "Oferta test" } });
  // taken slug is shown, then a free one
  fireEvent.change(screen.getByPlaceholderText("Slug"), { target: { value: "Slug Luat" } });
  await screen.findByText(/Deja folosit/, {}, { timeout: 2000 });
  fireEvent.change(screen.getByPlaceholderText("Slug"), { target: { value: "oferta test" } });
  await screen.findByText(/Disponibil$/, {}, { timeout: 2000 });

  // empty required field: nothing is sent
  const heading = container.querySelector("#field-offerHeading1") as HTMLInputElement;
  fireEvent.change(heading, { target: { value: "" } });
  fireEvent.click(screen.getByRole("button", { name: submitName }));
  await screen.findAllByText("Câmpul este obligatoriu");
  expect(reqs.filter((r) => r[0] === "POST").length).toBe(0);
  fireEvent.change(heading, { target: { value: "Ieftin" } });

  // product (inactive ones hidden) and store
  const prodSearch = screen.getByPlaceholderText("Caută produs...");
  fireEvent.focus(prodSearch);
  expect(screen.queryByText("Vechi")).toBeNull();
  fireEvent.click(await screen.findByText("SlimGel"));
  await waitFor(() => expect(reqs.some((r) => r[1] === "/api/products/p1")).toBe(true));
  await screen.findByPlaceholderText("ex. Alege culorile dorite");
  fireEvent.change(screen.getByPlaceholderText("ex. Alege culorile dorite"), { target: { value: "Alege culoarea" } });
  const storeSearch = screen.getByPlaceholderText("Caută magazin...");
  fireEvent.focus(storeSearch);
  fireEvent.click(await screen.findByText("reduxio.ro"));

  const money = screen.getAllByPlaceholderText("0.00");
  ["199", "99", "179", "249", "15"].forEach((v, i) => fireEvent.change(money[i], { target: { value: v } }));
  const boxes = Array.from(container.querySelectorAll("input[type=checkbox]")) as HTMLInputElement[];
  fireEvent.click(boxes[1]); // free shipping offer 2
  fireEvent.click(boxes[4]); // client side tracking
  fireEvent.click(screen.getByRole("button", { name: /^REDUCERE \d+ LEI$/ }));
  fireEvent.change(screen.getAllByPlaceholderText("Lasă gol pentru a folosi setările magazinului.")[0], { target: { value: "123456" } });

  fireEvent.click(screen.getByRole("button", { name: submitName }));
  await waitFor(() => expect(reqs.filter((r) => r[0] === "POST").length).toBe(1));
  return { post: reqs.filter((r) => r[0] === "POST"), slugChecks: reqs.filter((r) => r[1].startsWith("/api/landing-pages/check-slug")).map((r) => r[1]) };
}

describe("New landing page form", () => {
  it("new form sends the same data as the classic one", async () => {
    const a = await scenario("../new/NewLandingPageClassic", /^Creează pagina$/);
    cleanup();
    const b = await scenario("../new/NewLandingPageNew", /^Creează pagina$/);
    expect(b).toEqual(a);
    expect(b.post[0][2]).toMatchObject({
      productId: "p1", storeId: "s1", name: "Oferta test", slug: "oferta-test", srp: 199, price1: 99, price2: 179, price3: 249, shippingPrice: 15,
      freeShippingOffer2: true, clientSideTracking: true, discountType: "amount", fbPixelId: "123456", variationsLabel: "Alege culoarea", offerHeading1: "Ieftin",
    });
  }, 30000);
});
