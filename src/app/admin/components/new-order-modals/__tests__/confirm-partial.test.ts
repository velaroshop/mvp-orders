// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import ConfirmPartialOrderModal from "../../ConfirmPartialOrderModal";
import ConfirmPartialOrderModalNew from "../ConfirmPartialOrderModalNew";

let reqs: [string, string, unknown][] = [];

const partial = {
  id: "p1", partialNumber: 7, landingKey: "k", phone: "0722000000", fullName: "Ion Popescu", county: "Cluj", city: "Cluj-Napoca", address: "Str Mare 1", productName: "SlimGel",
  productSku: "SG1", productQuantity: 1, upsells: [{ upsellId: "u1", title: "Crema", price: 20, quantity: 1, type: "presale" }], subtotal: 149, shippingCost: 10, total: 179, offerCode: "offer_1",
  offers: [{ code: "offer_1", quantity: 1, price: 149 }, { code: "offer_2", quantity: 2, price: 249 }], landingShippingCost: 10, completionPercentage: 100, status: "pending",
  createdAt: "2026-12-01T10:00:00Z", updatedAt: "", variationOptions: [{ productId: "v1", name: "Var A", sku: "A", inStock: true }, { productId: "v2", name: "Var B", sku: "B", inStock: false }],
};

beforeEach(() => {
  reqs = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    reqs.push([init?.method || "GET", url, init?.body ? JSON.parse(init.body as string) : undefined]);
    const ok = (json: unknown) => ({ ok: true, json: async () => json });
    if (url === "/api/products/active") return ok({ products: [{ id: "p9", name: "Produs Nou", sku: "PN" }] });
    if (url.includes("/check-duplicates")) return ok({ hasOrders: url.includes("phone=0733"), ordersCount: 2, duplicateCheckDays: 14 });
    return ok({});
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

async function scenario(Comp: unknown) {
  reqs = [];
  const onConfirm = vi.fn();
  const onStatusChange = vi.fn(async () => {});
  const onClose = vi.fn();
  const onPhoneSaved = vi.fn();
  const { container } = render(createElement(Comp as never, { isOpen: true, onClose, onConfirm, onStatusChange, onPhoneSaved, statusLabel: "În așteptare", partialOrder: partial, isConfirming: false } as never));
  await waitFor(() => expect(reqs.some((r) => r[1] === "/api/partial-orders/p1/check-duplicates")).toBe(true));
  const inputs = () => Array.from(container.querySelectorAll("input")) as HTMLInputElement[];
  const btn = (re: RegExp) => screen.getAllByRole("button").find((b) => re.test(b.textContent || ""))!;

  // phone: locked until edited, then saved with a duplicate check on the new number
  expect(inputs()[1].disabled).toBe(true);
  fireEvent.click(btn(/^(.*Edit|.*Editează)$/));
  expect(inputs()[1].disabled).toBe(false);
  fireEvent.change(inputs()[1], { target: { value: "0733111222" } });
  fireEvent.click(btn(/^(.*Save|.*Salvează)$/));
  await waitFor(() => expect(reqs.some((r) => r[0] === "PATCH" && r[1] === "/api/partial-orders/p1/phone")).toBe(true));
  await waitFor(() => expect(onPhoneSaved).toHaveBeenCalled());
  await waitFor(() => expect(reqs.some((r) => r[1].includes("check-duplicates?phone=0733111222"))).toBe(true));

  // name, address, note, quantity (2 = an offer of the page), extra product, shipping
  fireEvent.change(inputs()[0], { target: { value: "Ion Ionescu" } });
  fireEvent.change(inputs()[4], { target: { value: "Str Noua 5" } });
  fireEvent.change(inputs()[5], { target: { value: "bl 2" } });
  fireEvent.change(inputs()[6], { target: { value: "suna seara" } });
  fireEvent.change(inputs()[8], { target: { value: "2" } });
  fireEvent.click(btn(/\+ Adaugă produs/));
  fireEvent.click(await screen.findByText("Produs Nou"));
  const shipping = inputs()[inputs().length - 1];
  fireEvent.change(shipping, { target: { value: "0" } });

  // missing variation blocks the confirmation (the product has variations and none was chosen)
  fireEvent.click(btn(/^(CONFIRMĂ COMANDA|Confirmă comanda)$/));
  expect(onConfirm).not.toHaveBeenCalled();
  fireEvent.change(container.querySelector("select")!, { target: { value: "v1" } });
  fireEvent.click(btn(/^(CONFIRMĂ COMANDA|Confirmă comanda)$/));

  // call outcome
  fireEvent.click(btn(/^Refuză$/));
  await waitFor(() => expect(onStatusChange).toHaveBeenCalledWith("refused"));
  fireEvent.click(btn(/^(Închide|Închide fereastra)$/));
  return { confirmed: onConfirm.mock.calls[0], closed: onClose.mock.calls.length, requests: reqs };
}

describe("Confirm partial window", () => {
  it("new window behaves like the classic one", async () => {
    const a = await scenario(ConfirmPartialOrderModal);
    cleanup();
    const b = await scenario(ConfirmPartialOrderModalNew);
    expect(b).toEqual(a);
    expect(b.confirmed[0]).toMatchObject({ fullName: "Ion Ionescu", phone: "0733111222", address: "Str Noua 5", addressDetails: "bl 2", orderNote: "suna seara", selectedOffer: "offer_2", variationProductId: "v1" });
    expect(b.confirmed[0].overrides).toMatchObject({ productQuantity: 2, productTotal: 249, shippingCost: 0 });
  }, 30000);

  it("closed window renders nothing", () => {
    const { container } = render(createElement(ConfirmPartialOrderModalNew as never, { isOpen: false, onClose: vi.fn(), onConfirm: vi.fn(), onStatusChange: vi.fn(), partialOrder: null, isConfirming: false } as never));
    expect(container.innerHTML).toBe("");
  });
});
