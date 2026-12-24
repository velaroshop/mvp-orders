import { beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

// Server-render the shell for each role with the browser-only pieces replaced by stubs.
const state = { role: "owner", superOrg: true, path: "/admin/orders" };

vi.mock("next/navigation", () => ({ usePathname: () => state.path }));
vi.mock("next/image", () => ({ default: (p: { alt: string }) => createElement("img", { alt: p.alt }) }));
vi.mock("next/link", () => ({ default: (p: { href: string; children?: unknown; className?: string; "aria-current"?: string }) => createElement("a", { href: p.href, className: p.className, "aria-current": p["aria-current"] }, p.children as never) }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { name: "Andrei Velaro", email: "a@b.ro", activeRole: state.role, isSuperadminOrg: state.superOrg, activePlan: "pro" } } }),
  signOut: vi.fn(),
}));
vi.mock("@/contexts/OrganizationContext", () => ({
  useOrganization: () => ({ organizations: [{ id: "1", name: "Org" }, { id: "2", name: "Org 2" }], activeOrganization: { id: "1", name: "REDUXIO SRL", plan: "pro" }, setActiveOrganization: vi.fn() }),
}));

async function render(role: string, superOrg: boolean, path = "/admin/orders") {
  state.role = role; state.superOrg = superOrg; state.path = path;
  const { default: NewShell } = await import("../NewShell");
  return renderToStaticMarkup(createElement(NewShell, null, createElement("div", { id: "page" }, "PAGINA")));
}

describe("NewShell", () => {
  beforeEach(() => vi.resetModules());

  it("renders the page content and the bottom tabs for an owner in a superadmin organization", async () => {
    const html = await render("owner", true);
    expect(html).toContain("PAGINA");
    for (const t of ["Dashboard", "Comenzi", "Parțiale", "Clienți", "Meniu"]) expect(html).toContain(t);
    expect(html).toContain('aria-current="page"');
    expect(html).toContain("Catalog");
    expect(html).toContain("Marketing");
    expect(html).not.toMatch(/undefined|NaN|\[object/);
  });

  it("store manager: no Dashboard, Returnări is the 4th tab", async () => {
    const html = await render("store_manager", false);
    expect(html).not.toContain("/admin/dashboard");
    expect(html).toContain('href="/admin/refunds"');
    expect(html).not.toContain("Catalog");
    expect(html).not.toContain("Marketing");
  });

  it("owner of a normal organization has no superadmin links", async () => {
    const html = await render("owner", false);
    expect(html).not.toContain("/admin/superadmin/billing");
    expect(html).not.toContain("/admin/tutorial");
    expect(html).not.toContain("/admin/ads-dashboard");
  });

  it("does not crash on pages that are not in the menu", async () => {
    const html = await render("owner", true, "/admin/ui-demo");
    expect(html).toContain("PAGINA");
  });
});
