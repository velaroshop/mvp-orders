import type { NavItem } from "./menu-config";

/** Number of shortcuts in the bottom bar of the phone, before the fixed "Meniu" tab */
export const MAX_TABS = 4;

const DEFAULT_TABS = ["/admin/dashboard", "/admin/orders", "/admin/partials", "/admin/customers"];

/** What a role gets when it has not chosen anything: the four main pages; a role without Dashboard gets Returnări as the 4th */
export function defaultTabs(items: NavItem[]): NavItem[] {
  const byHref = (h: string) => items.find((it) => it.href === h);
  const tabs = DEFAULT_TABS.map(byHref).filter((x): x is NavItem => !!x);
  const refunds = byHref("/admin/refunds");
  if (tabs.length < MAX_TABS && refunds) tabs.push(refunds);
  return tabs;
}

/**
 * The shortcuts to show: the saved choice limited to pages the user can see (no duplicates, at most 4), or the defaults
 * when nothing is saved or nothing saved is usable any more (a role change can remove access to a page).
 */
export function resolveTabs(saved: string[] | null | undefined, items: NavItem[]): NavItem[] {
  if (Array.isArray(saved)) {
    const chosen: NavItem[] = [];
    for (const href of saved) {
      const item = items.find((it) => it.href === href);
      if (item && !chosen.includes(item)) chosen.push(item);
      if (chosen.length === MAX_TABS) break;
    }
    if (chosen.length > 0) return chosen;
  }
  return defaultTabs(items);
}

/** Checks a list sent by the browser: only known addresses the user may see, no duplicates, at most 4. Returns null if invalid. */
export function sanitizeTabs(value: unknown, allowedHrefs: string[]): string[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_TABS) return null;
  const out: string[] = [];
  for (const v of value) {
    if (typeof v !== "string" || !allowedHrefs.includes(v) || out.includes(v)) return null;
    out.push(v);
  }
  return out;
}
