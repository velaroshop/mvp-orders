// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("next/link", () => ({ default: (p: { href: string; children?: unknown; className?: string }) => createElement("a", { href: p.href, className: p.className }, p.children as never) }));

type Req = [string, string, unknown];
let reqs: Req[] = [];
beforeEach(() => {
  reqs = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    reqs.push([init?.method || "GET", url, init?.body ? JSON.parse(init.body as string) : undefined]);
    return { ok: true, json: async () => ({ settings: { refund_ticket_prefix: "RET", refund_form_title: "Formular Retur", refund_form_subtitle: "Subtitlu", refund_motives: ["Defect", "Greșit", "Altceva"], refund_terms_url: "", refund_primary_color: "#112233", refund_logo_url: "", next_ticket_preview: "RET-2026-0007", org_slug: "reduxio" } }) };
  }));
  Object.assign(navigator, { clipboard: { writeText: vi.fn(async () => undefined) } });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

async function scenario(mod: string, save: RegExp) {
  reqs = [];
  const { default: Page } = await import(mod);
  const { container } = render(createElement(Page));
  await screen.findByText("Număr tichet");
  fireEvent.change(container.querySelector('input[placeholder="RET"]') as HTMLInputElement, { target: { value: "ab1c" } });
  fireEvent.change(screen.getByDisplayValue("Formular Retur"), { target: { value: "Retur produse" } });
  fireEvent.change(screen.getByPlaceholderText("Adaugă motiv nou..."), { target: { value: "Prea mic" } });
  fireEvent.keyDown(screen.getByPlaceholderText("Adaugă motiv nou..."), { key: "Enter" });
  fireEvent.change(container.querySelector('input[placeholder="#000000"]') as HTMLInputElement, { target: { value: "#abcdef" } });
  fireEvent.click(screen.getByRole("button", { name: save }));
  await waitFor(() => expect(reqs.filter((r) => r[0] === "PUT").length).toBe(1));
  await screen.findByText("Setările de returnare au fost salvate!");
  const out = reqs.map((r) => [...r]);
  cleanup();
  return out;
}

describe("Refund settings (new)", () => {
  it("saves exactly the same data as the classic page", async () => {
    const classic = await scenario("../settings/RefundSettingsClassic", /^Salvează setările$/);
    const fresh = await scenario("../settings/RefundSettingsNew", /^Salvează setările$/);
    expect(fresh).toEqual(classic);
    expect(classic.find((r) => r[0] === "PUT")![2]).toEqual({ refund_ticket_prefix: "ABC", refund_form_title: "Retur produse", refund_form_subtitle: "Subtitlu", refund_motives: ["Defect", "Greșit", "Altceva", "Prea mic"], refund_terms_url: "", refund_primary_color: "#abcdef", refund_logo_url: "" });
  });

  it("moves and removes motives with the arrows and the remove button", async () => {
    const { default: Page } = await import("../settings/RefundSettingsNew");
    render(createElement(Page));
    await screen.findByText("Număr tichet");
    fireEvent.click(screen.getByLabelText("Mută mai jos: Defect"));
    fireEvent.click(screen.getByLabelText("Șterge motivul: Altceva"));
    fireEvent.click(screen.getByRole("button", { name: "Salvează setările" }));
    await waitFor(() => expect(reqs.filter((r) => r[0] === "PUT").length).toBe(1));
    expect((reqs.find((r) => r[0] === "PUT")![2] as { refund_motives: string[] }).refund_motives).toEqual(["Greșit", "Defect"]);
  });

  it("shows the embed code and copies it", async () => {
    const { default: Page } = await import("../settings/RefundSettingsNew");
    const { container } = render(createElement(Page));
    await screen.findByText("Cod Embed (iframe)");
    expect(container.textContent).toContain("/widget/refund?org=reduxio");
    fireEvent.click(screen.getByRole("button", { name: /Copiază codul iframe/ }));
    expect((navigator.clipboard.writeText as unknown as { mock: { calls: string[][] } }).mock.calls[0][0]).toContain("org=reduxio");
    await screen.findByText("Copiat!");
  });
});
