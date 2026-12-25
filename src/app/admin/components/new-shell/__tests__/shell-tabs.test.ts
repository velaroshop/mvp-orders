// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

vi.mock("next/navigation", () => ({ usePathname: () => "/admin/orders" }));
vi.mock("next/image", () => ({ default: (p: { alt: string }) => createElement("img", { alt: p.alt }) }));
vi.mock("next/link", () => ({ default: (p: { href: string; children?: unknown; className?: string }) => createElement("a", { href: p.href, className: p.className }, p.children as never) }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { name: "Ion Pop", email: "a@b.ro", activeRole: "owner", isSuperadminOrg: false, activePlan: "pro" } } }),
  signOut: vi.fn(),
}));
vi.mock("@/contexts/OrganizationContext", () => ({
  useOrganization: () => ({ organizations: [{ id: "1", name: "Org" }], activeOrganization: { id: "1", name: "REDUXIO SRL", plan: "pro" }, setActiveOrganization: vi.fn() }),
}));

let saved: string[] | null = null;
let puts: unknown[] = [];
beforeEach(() => {
  puts = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (url === "/api/user/mobile-tabs" && init?.method === "PUT") {
      const body = JSON.parse(init.body as string);
      puts.push(body);
      saved = body.tabs;
      return { ok: true, json: async () => ({ tabs: body.tabs }) };
    }
    if (url === "/api/user/mobile-tabs") return { ok: true, json: async () => ({ tabs: saved }) };
    return { ok: true, json: async () => ({}) };
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); saved = null; });

const bar = () => screen.getByRole("navigation", { name: "Navigare rapidă" });

describe("Bottom bar shortcuts", () => {
  it("shows the saved choice and lets the user change it from the menu sheet", async () => {
    saved = ["/admin/refunds", "/admin/orders"];
    const { default: NewShell } = await import("../NewShell");
    render(createElement(NewShell, null, createElement("div", null, "PAGINA")));
    await waitFor(() => expect(within(bar()).getByText("Returnări")).toBeTruthy());
    expect(within(bar()).queryByText("Dashboard")).toBeNull();
    expect(within(bar()).getByText("Meniu")).toBeTruthy();

    fireEvent.click(within(bar()).getByRole("button", { name: /Meniu/ }));
    fireEvent.click(await screen.findByRole("button", { name: /Personalizează scurtăturile/ }));
    const dialog = await screen.findByRole("dialog", { name: /Scurtături pe telefon/ });
    fireEvent.click(within(dialog).getByRole("button", { name: "Scoate Returnări" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Adaugă Parțiale" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Salvează" }));
    await waitFor(() => expect(puts).toEqual([{ tabs: ["/admin/orders", "/admin/partials"] }]));
    await waitFor(() => expect(within(bar()).getByText("Parțiale")).toBeTruthy());
    expect(within(bar()).queryByText("Returnări")).toBeNull();
  });

  it("without a saved choice the default four are shown", async () => {
    const { default: NewShell } = await import("../NewShell");
    render(createElement(NewShell, null, createElement("div", null, "PAGINA")));
    for (const t of ["Dashboard", "Comenzi", "Parțiale", "Clienți"]) expect(within(bar()).getByText(t)).toBeTruthy();
  });
});
