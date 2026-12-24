import { describe, expect, it } from "vitest";
import { activeHref, filterNav } from "../menu-config";

const hrefs = (groups: ReturnType<typeof filterNav>) => groups.flatMap((g) => g.items.flatMap((it) => [it.href, ...(it.subs?.map((s) => s.href) ?? [])]));
const labels = (groups: ReturnType<typeof filterNav>) => groups.map((g) => g.label);

describe("filterNav", () => {
  it("superadmin owner sees everything, including the superadmin group", () => {
    const g = filterNav("owner", true);
    expect(labels(g)).toEqual(["General", "Catalog", "Marketing", "Administrare", "Tools", "Superadmin"]);
    const h = hrefs(g);
    for (const x of ["/admin/superadmin", "/admin/superadmin/billing", "/admin/tutorial", "/admin/pages", "/admin/pages/stats", "/admin/ads-dashboard", "/admin/superadmin/break-even", "/admin/superadmin/profit", "/admin/superadmin/video-convert", "/admin/superadmin/ugc-prompts", "/admin/superadmin/returns-map", "/admin/refunds/settings"]) expect(h).toContain(x);
  });

  it("owner of a normal organization never sees superadmin pages", () => {
    const h = hrefs(filterNav("owner", false));
    for (const x of ["/admin/superadmin", "/admin/superadmin/billing", "/admin/tutorial", "/admin/pages", "/admin/pages/stats", "/admin/ads-dashboard", "/admin/superadmin/break-even", "/admin/superadmin/profit", "/admin/superadmin/video-convert", "/admin/superadmin/ugc-prompts"]) expect(h).not.toContain(x);
    expect(h).toContain("/admin/settings/team");
    expect(h).toContain("/admin/superadmin/image-compress");
    expect(h).toContain("/admin/superadmin/returns-map");
    expect(labels(filterNav("owner", false))).not.toContain("Superadmin");
  });

  it("admin has no Echipă, and no superadmin pages even in a superadmin organization", () => {
    const h = hrefs(filterNav("admin", true));
    expect(h).not.toContain("/admin/settings/team");
    expect(h).not.toContain("/admin/superadmin");
    expect(h).not.toContain("/admin/ads-dashboard");
    expect(h).toContain("/admin/dashboard");
    expect(h).toContain("/admin/products");
  });

  it("store manager only sees Comenzi, Parțiale, Clienți and Returnări (no sub-pages)", () => {
    const g = filterNav("store_manager", false);
    expect(hrefs(g)).toEqual(["/admin/orders", "/admin/partials", "/admin/customers", "/admin/refunds"]);
    expect(labels(g)).toEqual(["General", "Administrare"]);
  });

  it("returns nothing without a role", () => {
    expect(filterNav(undefined, true)).toEqual([]);
  });
});

describe("activeHref", () => {
  const g = filterNav("owner", true);
  it("matches the page and its detail pages", () => {
    expect(activeHref("/admin/orders", g)).toBe("/admin/orders");
    expect(activeHref("/admin/customers/abc", g)).toBe("/admin/customers");
    expect(activeHref("/admin/landing-pages/1/edit", g)).toBe("/admin/landing-pages");
    expect(activeHref("/admin/refunds/123", g)).toBe("/admin/refunds");
  });
  it("prefers the most specific entry", () => {
    expect(activeHref("/admin/refunds/settings", g)).toBe("/admin/refunds/settings");
    expect(activeHref("/admin/pages/stats", g)).toBe("/admin/pages/stats");
    expect(activeHref("/admin/pages/xyz", g)).toBe("/admin/pages");
    expect(activeHref("/admin/settings/team", g)).toBe("/admin/settings/team");
    expect(activeHref("/admin/settings", g)).toBe("/admin/settings");
    expect(activeHref("/admin/superadmin/billing/org-1", g)).toBe("/admin/superadmin/billing");
  });
  it("Organizații only matches exactly", () => {
    expect(activeHref("/admin/superadmin", g)).toBe("/admin/superadmin");
    expect(activeHref("/admin/superadmin/roas-calculator", g)).toBeNull();
  });
  it("unknown pages match nothing", () => {
    expect(activeHref("/admin/ui-demo", g)).toBeNull();
  });
});
