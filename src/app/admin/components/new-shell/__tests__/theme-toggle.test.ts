// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ThemeScope } from "@/lib/ui-theme-context";
import { parseTheme } from "@/lib/ui-theme";

vi.mock("@/lib/supabase", () => ({ supabaseAdmin: {} }));
vi.mock("next/navigation", () => ({ usePathname: () => "/admin/orders" }));
vi.mock("next/image", () => ({ default: (p: { alt: string }) => createElement("img", { alt: p.alt }) }));
vi.mock("next/link", () => ({ default: (p: { href: string; children?: unknown }) => createElement("a", { href: p.href }, p.children as never) }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { name: "Ion Pop", email: "a@b.ro", activeRole: "owner", isSuperadminOrg: true, activePlan: "pro" } } }),
  signOut: vi.fn(),
}));
vi.mock("@/contexts/OrganizationContext", () => ({
  useOrganization: () => ({ organizations: [{ id: "1", name: "Org" }], activeOrganization: { id: "1", name: "REDUXIO SRL", plan: "pro" }, setActiveOrganization: vi.fn() }),
}));

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

async function mount(canChoose: boolean) {
  const { default: NewShell } = await import("../NewShell");
  const view = render(createElement(ThemeScope, { initial: "dark", canChoose }, createElement(NewShell, null, createElement("div", null, "PAGINA"))));
  fireEvent.click(within(screen.getByRole("navigation", { name: "Navigare rapidă" })).getByRole("button", { name: /Meniu/ }));
  return view;
}

describe("Theme", () => {
  it("parseTheme treats anything but 'light' as dark", () => {
    expect(parseTheme("light")).toBe("light");
    expect(parseTheme(null)).toBe("dark");
    expect(parseTheme("blue")).toBe("dark");
  });

  it("does not offer the switch to users who cannot choose", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({}) })));
    await mount(false);
    expect(screen.queryByText("Temă luminoasă")).toBeNull();
  });

  it("switches to light, saves it, and takes it back when saving fails", async () => {
    const fetchMock = vi.fn(async (_u: string, init?: RequestInit) => init?.method === "PUT"
      ? { ok: true, json: async () => ({ theme: "light" }) } : { ok: true, json: async () => ({}) });
    vi.stubGlobal("fetch", fetchMock);
    const { container } = await mount(true);
    expect(container.querySelector('[data-ui="new"]')?.getAttribute("data-theme")).toBe("dark");
    fireEvent.click(screen.getAllByText("Temă luminoasă")[0]);
    await waitFor(() => expect(container.querySelector('[data-ui="new"]')?.getAttribute("data-theme")).toBe("light"));
    expect(fetchMock).toHaveBeenCalledWith("/api/user/theme", expect.objectContaining({ method: "PUT", body: JSON.stringify({ theme: "light" }) }));

    fetchMock.mockImplementation(async () => ({ ok: false, json: async () => ({ error: "Nu merge" }) }) as never);
    fireEvent.click(screen.getAllByText("Temă întunecată")[0]);
    await waitFor(() => expect(screen.getAllByText("Nu merge").length).toBeGreaterThan(0));
    expect(container.querySelector('[data-ui="new"]')?.getAttribute("data-theme")).toBe("light");
  });
});
