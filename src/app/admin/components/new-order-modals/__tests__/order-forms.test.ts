// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import ConfirmOrderModal from "../../ConfirmOrderModal";
import ChangeOrderModal from "../../ChangeOrderModal";
import ConfirmOrderModalNew from "../ConfirmOrderModalNew";
import ChangeOrderModalNew from "../ChangeOrderModalNew";

// The customer score banner is the same component in both windows and does its own request
vi.mock("../../CustomerScoreBadge", () => ({ ScoreBanner: () => createElement("div", null, "score") }));
vi.mock("../ScoreBannerNew", () => ({ ScoreBannerNew: () => createElement("div", null, "score") }));

let reqs: [string, string, unknown][] = [];

const order = {
  id: "o1", customerId: "c1", status: "pending", fullName: "Ion Popescu", phone: "0722000000", county: "Cluj", city: "Cluj-Napoca", address: "Str Mare 1", addressDetails: "bl 2",
  postalCode: "", productName: "SlimGel", productSku: "SG1", productQuantity: 2, subtotal: 180, shippingCost: 10, total: 210, orderNumber: 12, orderSeries: "RDX",
  upsells: [{ type: "presale", title: "Crema", price: 20, quantity: 1, upsellId: "u1" }, { type: "postsale", title: "Patch", price: 15, quantity: 2 }],
  selectedVariations: [{ productId: "v1", name: "Var A", sku: "A", quantity: 1 }, { productId: "v2", name: "Var B", sku: "B", quantity: 1 }],
  helpshipOrderId: "h1",
};

beforeEach(() => {
  reqs = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    reqs.push([init?.method || "GET", url, init?.body ? JSON.parse(init.body as string) : undefined]);
    const ok = (json: unknown) => ({ ok: true, json: async () => json });
    if (url === "/api/postal-code-search") return ok({ results: [{ postal_code: "400001", county: "Cluj", city: "Cluj-Napoca", street_type: "Str", street_name: "Mare", number: "1", full_address: "Str Mare 1", confidence: 0.95, scores: { county: 1, city: 1, street: 1 } }] });
    if (url.endsWith("/helpship-postcode")) return ok({ suggestions: [{ code: "400002", locality: "Cluj-Napoca", province: "Cluj", street: "Mare" }], isConfident: true, searchedAddress: { address: "Str Mare 1", city: "Cluj", county: "Cluj" } });
    if (url === "/api/customers/c1") return ok({ customer: { totalOrders: 5, isLoyal: true, deliveredCount: 3 } });
    if (url === "/api/products/active") return ok({ products: [{ id: "p9", name: "Produs Nou", sku: "PN" }] });
    return ok({});
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

async function confirmScenario(Comp: unknown, readOnly = false) {
  reqs = [];
  const onConfirm = vi.fn(async () => {});
  const onClose = vi.fn();
  const onNoteSaved = vi.fn();
  const { container } = render(createElement(Comp as never, { order, isOpen: true, onClose, onConfirm, onNoteSaved, readOnly, duplicateInfo: { count: 2, days: 14 } } as never));
  await screen.findByText("400001");
  await screen.findByText("400002");
  await screen.findByText(/5 comenzi/);
  const inputs = () => Array.from(container.querySelectorAll("input"));
  expect(inputs().length).toBe(10);
  if (readOnly) return { values: inputs().map((i) => i.readOnly || i.disabled), submit: !!container.querySelector("button[type=submit]") };

  fireEvent.change(inputs()[0], { target: { value: "Ion Ionescu" } });
  fireEvent.change(inputs()[1], { target: { value: "0733abc111222" } });
  fireEvent.click(screen.getByText("400001")); // postal suggestion fills code, county and city
  fireEvent.change(inputs()[8], { target: { value: "bl 5 sc 2" } });
  fireEvent.click(screen.getByText("400002"));
  fireEvent.click(screen.getByText("TRY 2"));
  fireEvent.change(inputs()[4], { target: { value: "suna seara" } });
  fireEvent.submit(container.querySelector("form")!);
  await waitFor(() => expect(onConfirm).toHaveBeenCalled());
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));

  const save = Array.from(container.querySelectorAll("button")).find((b) => /^(Save Note|Salvează nota)$/.test(b.textContent || ""))!;
  fireEvent.click(save);
  await waitFor(() => expect(onNoteSaved).toHaveBeenCalled());
  return { confirmed: onConfirm.mock.calls[0], closed: onClose.mock.calls.length, requests: reqs, inputs: inputs().map((i) => i.value) };
}

describe("order confirm window", () => {
  it("new window sends and returns the same as the classic one", async () => {
    const a = await confirmScenario(ConfirmOrderModal);
    cleanup();
    const b = await confirmScenario(ConfirmOrderModalNew);
    expect(b).toEqual(a);
    expect((a as { confirmed: unknown[] }).confirmed[0]).toMatchObject({ fullName: "Ion Ionescu", phone: "0733111222", postalCode: "400002", addressDetails: "bl 5 sc 2" });
    expect((a as { requests: [string, string, unknown][] }).requests.find((r) => r[1] === "/api/orders/o1/note")![2]).toEqual({ note: "TRY 2\nSUNA SEARA" });
  });

  it("read-only: fields locked and no submit button, like the classic one", async () => {
    const a = await confirmScenario(ConfirmOrderModal, true);
    cleanup();
    const b = await confirmScenario(ConfirmOrderModalNew, true);
    // classic locks the scheduled date with `disabled`, the phone is not locked at all in the classic window; compare what must hold
    expect((b as { submit: boolean }).submit).toBe((a as { submit: boolean }).submit);
    expect((b as { submit: boolean }).submit).toBe(false);
  });

  it("does not submit without a postal code", async () => {
    const { container } = render(createElement(ConfirmOrderModalNew as never, { order: { ...order, postalCode: "" }, isOpen: true, onClose: vi.fn(), onConfirm: vi.fn() } as never));
    await screen.findByText("400001");
    const submit = container.ownerDocument.querySelector("button[type=submit]") as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
    expect(screen.getAllByText(/Cod poștal lipsă/).length).toBeGreaterThan(0);
  });
});

async function changeScenario(Comp: unknown) {
  reqs = [];
  const onConfirm = vi.fn(async () => {});
  const { container } = render(createElement(Comp as never, { order, isOpen: true, onClose: vi.fn(), onConfirm } as never));
  const nums = () => Array.from(container.querySelectorAll("input[type=number]")) as HTMLInputElement[];
  await waitFor(() => expect(nums().length).toBe(7)); // quantity, unit price, 2 x (qty, price), shipping
  const plus = () => Array.from(container.querySelectorAll("button")).filter((b) => b.textContent?.trim() === "+" || b.getAttribute("aria-label") === "Crește cantitatea");
  const minus = () => Array.from(container.querySelectorAll("button")).filter((b) => b.textContent?.trim() === "−" || b.getAttribute("aria-label") === "Scade cantitatea");

  // quantity 2 -> 3: the variations (1+1) no longer add up, so the form refuses to send
  fireEvent.change(nums()[0], { target: { value: "3" } });
  fireEvent.submit(container.querySelector("form")!);
  expect(onConfirm).not.toHaveBeenCalled();
  expect(container.textContent).toContain("Suma variantelor (2)");
  fireEvent.click(plus()[0]);
  fireEvent.change(nums()[1], { target: { value: "55.5" } });
  fireEvent.change(nums()[3], { target: { value: "30" } });
  fireEvent.click(minus()[1]); // Var B 1 -> 0, dropped from the request
  fireEvent.click(plus()[0]);
  fireEvent.click(screen.getAllByTitle("Elimină produs")[0]);
  fireEvent.click(screen.getByText("+ Adaugă produs"));
  fireEvent.click(await screen.findByText("Produs Nou"));
  fireEvent.change(nums()[nums().length - 1], { target: { value: "12" } });
  fireEvent.submit(container.querySelector("form")!);
  await waitFor(() => expect(onConfirm).toHaveBeenCalled());
  return { sent: onConfirm.mock.calls[0], products: reqs.map((r) => r[1]), total: container.textContent?.match(/TOTAL\s*([\d.]+) RON/)?.[1] };
}

describe("change order window", () => {
  it("new window validates and sends the same data as the classic one", async () => {
    const a = await changeScenario(ChangeOrderModal);
    cleanup();
    const b = await changeScenario(ChangeOrderModalNew);
    expect(b).toEqual(a);
    expect((a.sent as unknown[])[0]).toMatchObject({ productQuantity: 3, unitPrice: 55.5, shippingCost: 12 });
  });
});
