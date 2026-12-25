// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { filterNav } from "../menu-config";
import { MAX_TABS, defaultTabs, resolveTabs, sanitizeTabs } from "../mobile-tabs";
import MobileTabsDialog from "../MobileTabsDialog";

afterEach(() => cleanup());

const ownerItems = filterNav("owner", false).flatMap((g) => g.items);
const storeItems = filterNav("store_manager", false).flatMap((g) => g.items);
const hrefs = (items: { href: string }[]) => items.map((i) => i.href);

describe("shortcut choice", () => {
  it("defaults: four main pages; a role without Dashboard gets Returnări as the 4th", () => {
    expect(hrefs(defaultTabs(ownerItems))).toEqual(["/admin/dashboard", "/admin/orders", "/admin/partials", "/admin/customers"]);
    const store = hrefs(defaultTabs(storeItems));
    expect(store).not.toContain("/admin/dashboard");
    expect(store).toContain("/admin/refunds");
    expect(store.length).toBeLessThanOrEqual(MAX_TABS);
  });

  it("uses the saved choice, in order, without duplicates and at most four", () => {
    const saved = ["/admin/refunds", "/admin/orders", "/admin/orders", "/admin/settings", "/admin/store", "/admin/roas"];
    expect(hrefs(resolveTabs(saved, ownerItems))).toEqual(["/admin/refunds", "/admin/orders", "/admin/settings", "/admin/store"]);
  });

  it("drops pages the user can no longer see; falls back to the defaults when nothing usable is left", () => {
    expect(hrefs(resolveTabs(["/admin/dashboard", "/admin/orders"], storeItems))).toEqual(["/admin/orders"]);
    expect(hrefs(resolveTabs(["/admin/dashboard"], storeItems))).toEqual(hrefs(defaultTabs(storeItems)));
    expect(hrefs(resolveTabs(null, ownerItems))).toEqual(hrefs(defaultTabs(ownerItems)));
    expect(hrefs(resolveTabs([], ownerItems))).toEqual(hrefs(defaultTabs(ownerItems)));
  });

  it("server check accepts only known, allowed, distinct addresses (1 to 4)", () => {
    const allowed = hrefs(ownerItems);
    expect(sanitizeTabs(["/admin/orders", "/admin/refunds"], allowed)).toEqual(["/admin/orders", "/admin/refunds"]);
    expect(sanitizeTabs([], allowed)).toBeNull();
    expect(sanitizeTabs(allowed.slice(0, 5), allowed)).toBeNull();
    expect(sanitizeTabs(["/admin/orders", "/admin/orders"], allowed)).toBeNull();
    expect(sanitizeTabs(["/admin/superadmin/billing"], allowed)).toBeNull();
    expect(sanitizeTabs(["/evil"], allowed)).toBeNull();
    expect(sanitizeTabs("nope", allowed)).toBeNull();
  });
});

describe("shortcut window", () => {
  const groups = filterNav("owner", false);
  const open = (current: string[], onSave = vi.fn(async () => null as string | null), onClose = vi.fn()) => {
    render(createElement(MobileTabsDialog, { groups, current, onClose, onSave }));
    return { onSave, onClose };
  };

  it("adds, removes and reorders, up to four, and saves the order", async () => {
    const { onSave, onClose } = open(["/admin/dashboard", "/admin/orders", "/admin/partials", "/admin/customers"]);
    // full: nothing can be added
    expect((screen.getByRole("button", { name: "Adaugă Produse" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Scoate Dashboard" }));
    fireEvent.click(screen.getByRole("button", { name: "Adaugă Produse" }));
    fireEvent.click(screen.getByRole("button", { name: "Mută Produse mai sus" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvează" }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith(["/admin/orders", "/admin/partials", "/admin/products", "/admin/customers"]));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it("reset asks for the defaults (null); an error stays in the window", async () => {
    const onSave = vi.fn(async () => "Nu am putut salva.");
    const { onClose } = open(["/admin/orders"], onSave);
    fireEvent.click(screen.getByRole("button", { name: /Resetează la implicit/ }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith(null));
    await screen.findByText("Nu am putut salva.");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("cannot save an empty list", () => {
    open(["/admin/orders"]);
    fireEvent.click(screen.getByRole("button", { name: "Scoate Comenzi" }));
    expect((screen.getByRole("button", { name: "Salvează" }) as HTMLButtonElement).disabled).toBe(true);
    expect(within(document.body).getByText(/Alege cel puțin o pagină/)).toBeTruthy();
  });
});
