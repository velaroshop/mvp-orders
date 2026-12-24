// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated", data: { user: { activeRole: "owner", isSuperadminOrg: true } } }),
}));

type Req = [string, string, unknown];
let reqs: Req[] = [];

const settings = {
  helpship_client_id: "client-1",
  helpship_client_secret: "x",
  vat_enabled: false,
  meta_ads_access_token: "tok",
  meta_ads_account_id: "act_1",
  meta_ads_token_expires_at: null,
  courier_cost: 15,
  packaging_cost: 3,
  show_helpship_postcode: false,
  whatsapp_confirmation_enabled: false,
};

beforeEach(() => {
  reqs = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method || "GET";
    reqs.push([method, url, init?.body ? JSON.parse(init.body as string) : undefined]);
    if (url === "/api/settings" && method === "GET") return { ok: true, json: async () => ({ settings }) };
    if (url === "/api/settings/duplicate-days" && method === "GET") return { ok: true, json: async () => ({ duplicate_check_days: 10 }) };
    if (url === "/api/settings/validate-credentials") return { ok: true, json: async () => ({ valid: true }) };
    if (url.startsWith("/api/ads/accounts")) return { ok: true, json: async () => ({ accounts: [{ id: "act_2", name: "Cont 2", currency: "RON" }] }) };
    return { ok: true, json: async () => ({}) };
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });


async function scenario(mod: string) {
  reqs = [];
  const { default: Page } = await import(mod);
  render(createElement(Page));
  await waitFor(() => expect((screen.getAllByDisplayValue("client-1")).length).toBe(1));
  await screen.findByText(/Neplătitor de TVA/);

  // credentials: test + save
  fireEvent.change(screen.getByPlaceholderText("Introdu secretul nou pentru a actualiza"), { target: { value: "sec" } });
  fireEvent.click(screen.getAllByRole("button", { name: "Testează conexiunea" })[0]);
  await waitFor(() => expect(reqs.some((r) => r[1] === "/api/settings/validate-credentials")).toBe(true));
  fireEvent.click(screen.getByRole("button", { name: "Salvează credențialele" }));
  await waitFor(() => expect(reqs.some((r) => r[1] === "/api/settings/credentials")).toBe(true));

  // meta ads: test + save
  fireEvent.click(screen.getAllByRole("button", { name: "Testează conexiunea" })[1]);
  await waitFor(() => expect(reqs.some((r) => r[1].startsWith("/api/ads/accounts"))).toBe(true));
  await screen.findByText(/Cont 2/);
  const metaSave = screen.getByText("Meta Ads Dashboard").closest("div")!.parentElement!.querySelectorAll("button");
  fireEvent.click(Array.from(metaSave).find((b) => b.textContent === "Salvează")!);
  await waitFor(() => expect(reqs.some((r) => r[0] === "PUT" && r[1] === "/api/settings")).toBe(true));

  // duplicate days
  fireEvent.change(screen.getByDisplayValue("10"), { target: { value: "20" } });
  // postcode switch, whatsapp switch
  const switches = Array.from(document.querySelectorAll<HTMLInputElement>("input[type=checkbox]"));
  fireEvent.click(switches[0]);
  fireEvent.click(switches[1]);
  const saves = screen.getAllByRole("button", { name: "Salvează" });
  // order in the DOM differs between pages; find each save by its card title instead
  const saveOf = (title: string) =>
    Array.from(screen.getByText(title).closest("form")!.querySelectorAll("button")).find((b) => b.textContent === "Salvează")!;
  void saves;
  fireEvent.click(saveOf("Detectare comenzi duplicate"));
  await waitFor(() => expect(reqs.some((r) => r[1] === "/api/settings/duplicate-days" && r[0] === "PUT")).toBe(true));
  fireEvent.click(saveOf("Cod poștal sugerat de Helpship"));
  await waitFor(() => expect(reqs.some((r) => r[1] === "/api/settings/helpship-postcode")).toBe(true));
  fireEvent.click(saveOf("Confirmare comandă pe WhatsApp"));
  await waitFor(() => expect(reqs.some((r) => r[1] === "/api/settings/whatsapp")).toBe(true));

  // shipping
  fireEvent.change(screen.getByPlaceholderText("ex. 15.00"), { target: { value: "16.5" } });
  const shipCard = screen.getByText("Costuri livrare").closest("div")!.parentElement!;
  fireEvent.click(Array.from(shipCard.querySelectorAll("button")).find((b) => b.textContent === "Salvează")!);
  await waitFor(() => expect(reqs.some((r) => r[1] === "/api/settings/shipping-costs")).toBe(true));

  // VAT dialog: button disabled until phrase typed
  fireEvent.click(screen.getByRole("button", { name: "Modifică" }));
  const confirm = screen.getByRole("button", { name: "Confirmă modificarea" }) as HTMLButtonElement;
  expect(confirm.disabled).toBe(true);
  const input = screen.getByText("PLATITOR TVA").closest("div")!.parentElement!.querySelector("input")!;
  fireEvent.change(input, { target: { value: "platitor tva" } });
  expect((screen.getByRole("button", { name: "Confirmă modificarea" }) as HTMLButtonElement).disabled).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Confirmă modificarea" }));
  await waitFor(() => expect(reqs.some((r) => r[1] === "/api/settings/vat")).toBe(true));

  return reqs.filter((r) => r[0] !== "GET" || r[1].startsWith("/api/ads/accounts"));
}

describe("Settings", () => {
  it("new page sends the same requests as the classic one", async () => {
    const classic = await scenario("../SettingsClassic");
    cleanup();
    const next = await scenario("../SettingsNew");
    expect(next).toEqual(classic);
    expect(next.map((r) => r[1])).toEqual(expect.arrayContaining([
      "/api/settings/credentials", "/api/settings/duplicate-days", "/api/settings/helpship-postcode",
      "/api/settings/whatsapp", "/api/settings/shipping-costs", "/api/settings/vat",
    ]));
    expect(next.find((r) => r[1] === "/api/settings/vat")![2]).toEqual({ vatEnabled: true, confirmText: "platitor tva" });
  });

  it("typing in the VAT dialog keeps focus (dialog is not remounted)", async () => {
    const { default: Page } = await import("../SettingsNew");
    render(createElement(Page));
    await screen.findByText(/Neplătitor de TVA/);
    fireEvent.click(screen.getByRole("button", { name: "Modifică" }));
    const input = screen.getByText("PLATITOR TVA").closest("div")!.parentElement!.querySelector("input")!;
    input.focus();
    fireEvent.change(input, { target: { value: "P" } });
    expect(document.activeElement).toBe(screen.getByText("PLATITOR TVA").closest("div")!.parentElement!.querySelector("input"));
  });
});
