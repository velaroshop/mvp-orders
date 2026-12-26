import {
  LayoutDashboard, ShoppingCart, Clock, Users, Tag, FileText, LayoutTemplate, TrendingUp, Megaphone, Gauge, Wallet,
  Store, UserCog, RotateCcw, Activity, Settings, ImageDown, Film, Clapperboard, Lightbulb, Building2, Receipt, BookOpen,
  type LucideIcon,
} from "lucide-react";
import { hasRoutePermission } from "@/lib/permissions";
import type { UserRole } from "@/lib/types";

export interface NavSub {
  name: string;
  href: string;
  superadminOnly?: boolean;
}

export interface NavItem {
  name: string;
  href: string;
  icon: LucideIcon;
  superadminOnly?: boolean;
  /** Shows the count of new refund requests */
  refundsBadge?: boolean;
  subs?: NavSub[];
}

export interface NavGroup {
  label: string;
  /** Items are shown as direct links in the top bar (no dropdown) */
  direct?: boolean;
  items: NavItem[];
}

/**
 * Menu of the new interface. Same pages and same access rules as the classic sidebar (hasRoutePermission + superadminOnly);
 * what changes is the grouping: "Hartă retururi" sits under Returnări, "Superadmin" moves to the account menu.
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: "General",
    direct: true,
    items: [
      { name: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
      { name: "Comenzi", href: "/admin/orders", icon: ShoppingCart },
      { name: "Parțiale", href: "/admin/partials", icon: Clock },
      { name: "Clienți", href: "/admin/customers", icon: Users },
    ],
  },
  {
    label: "Catalog",
    items: [
      { name: "Produse", href: "/admin/products", icon: Tag },
      { name: "Landing Pages", href: "/admin/landing-pages", icon: FileText },
      { name: "Pagini proprii", href: "/admin/pages", icon: LayoutTemplate, superadminOnly: true, subs: [{ name: "Statistici", href: "/admin/pages/stats", superadminOnly: true }] },
    ],
  },
  {
    label: "Marketing",
    items: [
      { name: "ROAS", href: "/admin/roas", icon: TrendingUp },
      { name: "Ads", href: "/admin/ads-dashboard", icon: Megaphone, superadminOnly: true },
      { name: "CPA Break-even", href: "/admin/superadmin/break-even", icon: Gauge, superadminOnly: true },
      { name: "Profit net", href: "/admin/superadmin/profit", icon: Wallet, superadminOnly: true },
    ],
  },
  {
    label: "Administrare",
    items: [
      { name: "Magazin", href: "/admin/store", icon: Store },
      { name: "Echipă", href: "/admin/settings/team", icon: UserCog },
      {
        name: "Returnări", href: "/admin/refunds", icon: RotateCcw, refundsBadge: true,
        subs: [{ name: "Hartă retururi", href: "/admin/superadmin/returns-map" }, { name: "Setări returnări", href: "/admin/refunds/settings" }],
      },
      { name: "Activity Log", href: "/admin/activity-log", icon: Activity },
      { name: "Setări", href: "/admin/settings", icon: Settings },
    ],
  },
  {
    label: "Tools",
    items: [
      { name: "Convertor Imagini", href: "/admin/superadmin/image-compress", icon: ImageDown },
      { name: "Convertor Video", href: "/admin/superadmin/video-convert", icon: Film, superadminOnly: true },
      { name: "Generator UGC", href: "/admin/superadmin/ugc-prompts", icon: Clapperboard, superadminOnly: true },
      { name: "Creative Playbook", href: "/admin/superadmin/playbook", icon: Lightbulb, superadminOnly: true },
    ],
  },
  {
    label: "Superadmin",
    items: [
      { name: "Organizații", href: "/admin/superadmin", icon: Building2, superadminOnly: true },
      { name: "Billing", href: "/admin/superadmin/billing", icon: Receipt, superadminOnly: true },
      { name: "Tutorial", href: "/admin/tutorial", icon: BookOpen, superadminOnly: true },
    ],
  },
];

function canSee(href: string, superadminOnly: boolean | undefined, role: UserRole, isSuperadminOrg: boolean): boolean {
  if (superadminOnly) return role === "owner" && isSuperadminOrg;
  return hasRoutePermission(href, role);
}

/** The groups the user may see, with the same rules as the classic sidebar. Empty groups are dropped. */
export function filterNav(role: UserRole | undefined, isSuperadminOrg: boolean): NavGroup[] {
  if (!role) return [];
  return NAV_GROUPS
    .map((g) => ({
      ...g,
      items: g.items
        .filter((it) => canSee(it.href, it.superadminOnly, role, isSuperadminOrg))
        .map((it) => ({ ...it, subs: it.subs?.filter((s) => canSee(s.href, s.superadminOnly, role, isSuperadminOrg)) })),
    }))
    .filter((g) => g.items.length > 0);
}

/**
 * The menu entry the current page belongs to: the longest matching href among all items and sub-items.
 * "/admin/superadmin" (Organizații) only matches exactly, because other pages live under it.
 */
export function activeHref(pathname: string, groups: NavGroup[]): string | null {
  const hrefs = groups.flatMap((g) => g.items.flatMap((it) => [it.href, ...(it.subs?.map((s) => s.href) ?? [])]));
  let best: string | null = null;
  for (const h of hrefs) {
    const match = h === "/admin/superadmin" ? pathname === h : pathname === h || pathname.startsWith(h + "/");
    if (match && (best === null || h.length > best.length)) best = h;
  }
  return best;
}
