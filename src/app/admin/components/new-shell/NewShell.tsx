"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSession, signOut } from "next-auth/react";
import { Building2, ChevronDown, CornerDownRight, KeyRound, LogOut, Menu, Moon, SlidersHorizontal, Sun, X } from "lucide-react";
import { useOrganization } from "@/contexts/OrganizationContext";
import { getRoleDisplayName } from "@/lib/permissions";
import type { UserRole } from "@/lib/types";
import { getGreeting, getMotivationalMessage } from "@/app/admin/lib/motivationalMessages";
import UiBadge from "@/components/ui-new/Badge";
import { useUiTheme } from "@/lib/ui-theme-context";
import ChangePasswordDialog from "./ChangePasswordDialog";
import MobileTabsDialog from "./MobileTabsDialog";
import { resolveTabs } from "./mobile-tabs";
import { activeHref, filterNav, type NavGroup, type NavItem } from "./menu-config";

/**
 * Frame of the new interface: top bar with menu on desktop, bottom tab bar with a "Meniu" sheet on mobile.
 * Pages are rendered unchanged inside it. Only used for organizations with ui_version = 'new'.
 */
export default function NewShell({ children, banner }: { children: React.ReactNode; banner?: React.ReactNode }) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const { organizations, activeOrganization, setActiveOrganization } = useOrganization();

  const user = session?.user;
  const role = user?.activeRole as UserRole | undefined;
  const isSuperadminOrg = user?.isSuperadminOrg === true;

  const groups = useMemo(() => filterNav(role, isSuperadminOrg), [role, isSuperadminOrg]);
  const active = activeHref(pathname ?? "", groups);
  const menuGroups = groups.filter((g) => g.label !== "Superadmin");
  const superadminGroup = groups.find((g) => g.label === "Superadmin");

  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [userOpen, setUserOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [orgListOpen, setOrgListOpen] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const { theme, canChoose: canChooseTheme, setTheme } = useUiTheme();
  const [themeError, setThemeError] = useState<string | null>(null);
  const toggleTheme = async () => { setThemeError(await setTheme(theme === "dark" ? "light" : "dark")); };
  // Shortcuts of the bottom bar chosen by this user (null = the defaults of the role)
  const [savedTabs, setSavedTabs] = useState<string[] | null>(null);
  const [tabsOpen, setTabsOpen] = useState(false);
  const [refundsCount, setRefundsCount] = useState(0);
  const [devMode, setDevMode] = useState(false);
  const [billing, setBilling] = useState<{ nextInvoiceDate: string | null; cui: string | null; name: string | null }>({ nextInvoiceDate: null, cui: null, name: null });
  const [message] = useState(() => getMotivationalMessage());
  const barRef = useRef<HTMLDivElement>(null);

  // Close every open menu when the page changes (state adjusted during render, not in an effect)
  const [prevPath, setPrevPath] = useState(pathname);
  if (prevPath !== pathname) {
    setPrevPath(pathname);
    setOpenGroup(null); setUserOpen(false); setSheetOpen(false); setOrgListOpen(false);
  }

  // Click outside / Escape closes the desktop dropdowns and the sheet
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) { setOpenGroup(null); setUserOpen(false); setOrgListOpen(false); }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpenGroup(null); setUserOpen(false); setSheetOpen(false); setOrgListOpen(false); }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, []);

  // Count of new refund requests (owner and admin only), same endpoint and interval as the classic sidebar
  useEffect(() => {
    if (!role || !["owner", "admin"].includes(role)) return;
    async function fetchCount() {
      try {
        const res = await fetch("/api/refunds?count_only=new");
        if (res.ok) { const data = await res.json(); setRefundsCount(data.count || 0); }
      } catch { /* silent */ }
    }
    void fetchCount();
    const interval = setInterval(fetchCount, 30000);
    return () => clearInterval(interval);
  }, [role]);

  // The user's own shortcuts of the bottom bar
  useEffect(() => {
    if (!role) return;
    fetch("/api/user/mobile-tabs")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setSavedTabs(Array.isArray(d?.tabs) ? d.tabs : null))
      .catch(() => setSavedTabs(null));
  }, [role]);

  // Helpship environment indicator (shows only in development mode)
  useEffect(() => {
    fetch("/api/system-settings/environment")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setDevMode(d?.environment === "development"))
      .catch(() => setDevMode(false));
  }, []);

  // Billing data of the active organization: legal name, CUI and next invoice date
  useEffect(() => {
    if (!role) return;
    fetch("/api/billing/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setBilling({ nextInvoiceDate: data?.nextInvoiceDate || null, cui: data?.cui || null, name: data?.companyName || null }))
      .catch(() => setBilling({ nextInvoiceDate: null, cui: null, name: null }));
  }, [role, activeOrganization?.id]);

  if (!user || !role) {
    // Session not ready: render the page area only (pages handle their own loading and redirects)
    return <div className="min-h-screen bg-ui-bg">{children}</div>;
  }

  const userName = user.name || user.email || "User";
  const userEmail = user.email || "";
  const orgName = activeOrganization?.name || "";
  const initials = userName.split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2);
  const plan = (activeOrganization?.plan || user.activePlan || "pro").toUpperCase();
  const cui = billing.cui || activeOrganization?.cui || null;
  const legalName = billing.name || orgName;

  const refundsBadge = (item: NavItem) => item.refundsBadge && refundsCount > 0;
  const groupHasBadge = (g: NavGroup) => g.items.some((it) => it.refundsBadge) && refundsCount > 0;
  const groupActive = (g: NavGroup) => g.items.some((it) => it.href === active || it.subs?.some((s) => s.href === active));

  const countPill = (
    <span className="ml-auto min-w-[18px] rounded-full bg-ui-danger px-1.5 py-0.5 text-center text-[10px] font-bold leading-none text-white">{refundsCount}</span>
  );

  // ----- bottom tabs (mobile): the user's own choice, or Dashboard, Comenzi, Parțiale, Clienți (a role without Dashboard gets Returnări as the 4th) -----
  const all = groups.flatMap((g) => g.items);
  const byHref = (h: string) => all.find((it) => it.href === h);
  const tabs = resolveTabs(savedTabs, all);
  const refundsItem = byHref("/admin/refunds");
  const activeItem = all.find((it) => it.href === active || it.subs?.some((s) => s.href === active));
  const menuTabOn = sheetOpen || !tabs.some((t) => t === activeItem);

  // Save the choice (null = back to the defaults). Returns an error text, or null when it worked.
  async function saveTabs(next: string[] | null): Promise<string | null> {
    try {
      const res = await fetch("/api/user/mobile-tabs", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tabs: next }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return data.error || "Nu am putut salva scurtăturile.";
      setSavedTabs(next);
      return null;
    } catch {
      return "Nu am putut salva scurtăturile.";
    }
  }

  const linkBase = "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13.5px] transition-colors";

  const dropdownRows = (g: NavGroup) =>
    g.items.map((it) => {
      const Icon = it.icon;
      return (
        <div key={it.href}>
          <Link href={it.href} className={`${linkBase} ${it.href === active ? "bg-ui-accent-bg font-semibold text-ui-accent-fg" : "text-ui-t2 hover:bg-ui-raised hover:text-ui-t1"}`}>
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate">{it.name}</span>
            {it.superadminOnly && <span className="rounded bg-ui-raised px-1.5 py-0.5 text-[10px] font-bold text-ui-t3">SA</span>}
            {refundsBadge(it) && countPill}
          </Link>
          {it.subs?.map((s) => (
            <Link key={s.href} href={s.href} className={`${linkBase} ml-6 py-1.5 text-[13px] ${s.href === active ? "bg-ui-accent-bg font-semibold text-ui-accent-fg" : "text-ui-t3 hover:bg-ui-raised hover:text-ui-t1"}`}>
              {s.name}
            </Link>
          ))}
        </div>
      );
    });

  return (
    <div className="min-h-screen bg-ui-bg pb-[calc(76px+env(safe-area-inset-bottom,0px))] lg:pb-0">
      {/* ===== Desktop top bar ===== */}
      <header ref={barRef} onClick={(e) => { if ((e.target as HTMLElement).closest("a")) { setOpenGroup(null); setUserOpen(false); } }} className="sticky top-0 z-40 hidden h-14 items-center gap-1 border-b border-ui-line bg-ui-surface px-4 text-ui-t1 lg:flex">
        <Link href="/admin/orders" className="mr-3 flex shrink-0 items-center gap-2.5" aria-label="EMS, la Comenzi">
          <Image src="/brand/ems-icon-128.png" alt="" width={30} height={30} className="h-[30px] w-[30px] rounded-lg" />
          <span className="text-[15px] font-bold tracking-tight">EMS</span>
        </Link>

        <nav aria-label="Meniu principal" className="flex min-w-0 flex-1 items-center gap-0.5">
          {menuGroups.map((g) => {
            if (g.direct || g.items.length === 1) {
              return g.items.map((it) => (
                <Link key={it.href} href={it.href} aria-current={it.href === active || it.subs?.some((s) => s.href === active) ? "page" : undefined}
                  className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-[13.5px] font-medium transition-colors ${it.href === active || it.subs?.some((s) => s.href === active) ? "bg-ui-accent-bg text-ui-accent-fg" : "text-ui-t2 hover:bg-ui-raised hover:text-ui-t1"}`}>
                  {it.name}
                  {refundsBadge(it) && countPill}
                </Link>
              ));
            }
            const open = openGroup === g.label;
            return (
              <div key={g.label} className="relative">
                <button type="button" aria-expanded={open} aria-haspopup="true" onClick={() => { setOpenGroup(open ? null : g.label); setUserOpen(false); }}
                  className={`flex items-center gap-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-[13.5px] font-medium transition-colors ${groupActive(g) ? "bg-ui-accent-bg text-ui-accent-fg" : "text-ui-t2 hover:bg-ui-raised hover:text-ui-t1"}`}>
                  {g.label}
                  {groupHasBadge(g) && !open && <span className="h-1.5 w-1.5 rounded-full bg-ui-danger" aria-label="Au apărut cereri noi" />}
                  <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
                </button>
                {open && <div className="absolute left-0 top-full z-50 mt-1.5 w-64 rounded-xl border border-ui-line bg-ui-surface p-1.5 shadow-ui">{dropdownRows(g)}</div>}
              </div>
            );
          })}
        </nav>

        {devMode && <UiBadge tone="amber" dot className="mr-2">DEV MODE</UiBadge>}

        <div className="relative">
          <button type="button" aria-expanded={userOpen} aria-haspopup="true" aria-label="Contul meu" onClick={() => { setUserOpen(!userOpen); setOpenGroup(null); setOrgListOpen(false); }}
            className="relative grid h-9 w-9 place-items-center rounded-full bg-ui-accent text-xs font-bold text-white transition-colors hover:bg-ui-accent-h">
            {initials}
            {superadminGroup?.items.some((it) => it.href === active) && <span className="absolute right-0 top-0 h-2.5 w-2.5 rounded-full border-2 border-ui-surface bg-ui-danger" aria-hidden="true" />}
          </button>
          {userOpen && (
            <div className="absolute right-0 top-full z-50 mt-1.5 w-[300px] overflow-hidden rounded-xl border border-ui-line bg-ui-surface shadow-ui">
              <div className="border-b border-ui-line px-4 py-3">
                <p className="truncate text-[13.5px] font-semibold">{legalName}{cui ? ` (${cui})` : ""}</p>
                <p className="mt-0.5 truncate text-xs text-ui-t3">{userEmail}</p>
                <div className="mt-2 flex items-center gap-2">
                  <UiBadge tone="green">{plan}</UiBadge>
                  <span className="text-xs text-ui-t3">{getRoleDisplayName(role)}</span>
                </div>
                {billing.nextInvoiceDate && (
                  <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg bg-ui-green-bg px-3 py-1.5 text-ui-green-fg">
                    <span className="text-xs">Următoarea factură</span>
                    <span className="text-[13px] font-bold">{new Date(`${billing.nextInvoiceDate}T12:00:00`).toLocaleDateString("ro-RO", { day: "numeric", month: "short", year: "numeric" })}</span>
                  </div>
                )}
              </div>
              {superadminGroup && (
                <div className="border-b border-ui-line p-1.5">
                  <p className="px-2.5 pb-1 pt-1.5 text-[10.5px] font-semibold uppercase tracking-widest text-ui-t3">Superadmin</p>
                  {superadminGroup.items.map((it) => {
                    const Icon = it.icon;
                    return (
                      <Link key={it.href} href={it.href} className={`${linkBase} ${it.href === active ? "bg-ui-accent-bg font-semibold text-ui-accent-fg" : "text-ui-t2 hover:bg-ui-raised hover:text-ui-t1"}`}>
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />{it.name}
                      </Link>
                    );
                  })}
                </div>
              )}
              <div className="p-1.5">
                {organizations.length > 1 && (
                  <>
                    <button type="button" onClick={() => setOrgListOpen(!orgListOpen)} aria-expanded={orgListOpen} className={`${linkBase} w-full text-ui-t2 hover:bg-ui-raised hover:text-ui-t1`}>
                      <Building2 className="h-4 w-4" aria-hidden="true" /><span className="flex-1 text-left">Schimbă organizația</span>
                      <ChevronDown className={`h-3.5 w-3.5 transition-transform ${orgListOpen ? "rotate-180" : ""}`} aria-hidden="true" />
                    </button>
                    {orgListOpen && (
                      <div className="mb-1 ml-3 border-l border-ui-line pl-2">
                        {organizations.map((org) => (
                          <button key={org.id} type="button" onClick={() => { setActiveOrganization(org); setOrgListOpen(false); setUserOpen(false); }}
                            className={`block w-full rounded-lg px-2.5 py-1.5 text-left text-[13px] hover:bg-ui-raised ${org.id === activeOrganization?.id ? "font-semibold text-ui-accent-fg" : "text-ui-t2"}`}>
                            {org.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
                {canChooseTheme && (
                  <button type="button" onClick={toggleTheme} className={`${linkBase} w-full text-ui-t2 hover:bg-ui-raised hover:text-ui-t1`}>
                    {theme === "dark" ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}{theme === "dark" ? "Temă luminoasă" : "Temă întunecată"}
                  </button>
                )}
                {themeError && <p role="alert" className="px-2.5 py-1 text-[12px] text-ui-red-fg">{themeError}</p>}
                <button type="button" onClick={() => { setPwOpen(true); setUserOpen(false); }} className={`${linkBase} w-full text-ui-t2 hover:bg-ui-raised hover:text-ui-t1`}>
                  <KeyRound className="h-4 w-4" aria-hidden="true" />Schimbă parola
                </button>
                <button type="button" onClick={() => signOut({ callbackUrl: "/auth/signin" })} className={`${linkBase} w-full text-ui-red-fg hover:bg-ui-red-bg`}>
                  <LogOut className="h-4 w-4" aria-hidden="true" />Deconectare
                </button>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* ===== Mobile top bar ===== */}
      <header className="sticky top-0 z-40 flex h-14 items-center gap-2.5 border-b border-ui-line bg-ui-surface px-4 text-ui-t1 lg:hidden">
        <Image src="/brand/ems-icon-128.png" alt="" width={30} height={30} className="h-[30px] w-[30px] shrink-0 rounded-lg" />
        <div className="min-w-0 flex-1 leading-tight">
          <p className="text-[14px] font-bold">EMS</p>
          <p className="truncate text-[11px] text-ui-t3">{orgName}</p>
        </div>
        {devMode && <UiBadge tone="amber" dot>DEV</UiBadge>}
        <button type="button" onClick={() => setSheetOpen(true)} aria-label="Contul meu și meniul" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ui-accent text-xs font-bold text-white">{initials}</button>
      </header>

      {/* ===== Page ===== */}
      <main className="min-w-0 overflow-x-hidden px-4 py-5 lg:px-8 lg:py-6">
        {banner}
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[13.5px] font-semibold text-ui-t1">{getGreeting(userName)}</p>
            <p className="mt-0.5 max-w-xl text-xs italic text-ui-green-fg">{message}</p>
          </div>
        </div>
        {children}
      </main>

      {/* ===== Mobile bottom tabs ===== */}
      <nav aria-label="Navigare rapidă" className="fixed inset-x-0 bottom-0 z-40 flex border-t border-ui-line bg-ui-surface pb-[env(safe-area-inset-bottom,0px)] lg:hidden">
        {tabs.map((t) => {
          const Icon = t.icon; const on = t === activeItem;
          return (
            <Link key={t.href} href={t.href} aria-current={on ? "page" : undefined} className={`relative flex min-h-[60px] flex-1 flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium ${on ? "text-ui-accent-fg" : "text-ui-t3"}`}>
              {on && <span className="absolute top-0 h-[3px] w-[22px] rounded-b-sm bg-ui-accent" aria-hidden="true" />}
              <Icon className="h-[21px] w-[21px]" aria-hidden="true" />{t.name}
              {t.refundsBadge && refundsCount > 0 && <span className="absolute right-[22%] top-2 h-2 w-2 rounded-full bg-ui-danger" aria-label="Au apărut cereri noi" />}
            </Link>
          );
        })}
        <button type="button" onClick={() => setSheetOpen(true)} aria-haspopup="dialog" className={`relative flex min-h-[60px] flex-1 flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium ${menuTabOn ? "text-ui-accent-fg" : "text-ui-t3"}`}>
          {menuTabOn && <span className="absolute top-0 h-[3px] w-[22px] rounded-b-sm bg-ui-accent" aria-hidden="true" />}
          <Menu className="h-[21px] w-[21px]" aria-hidden="true" />Meniu
          {refundsCount > 0 && !tabs.includes(refundsItem as NavItem) && <span className="absolute right-[26%] top-2 h-2 w-2 rounded-full bg-ui-danger" aria-label="Au apărut cereri noi" />}
        </button>
      </nav>

      {/* ===== Mobile menu sheet ===== */}
      {sheetOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/55" onClick={() => setSheetOpen(false)} aria-hidden="true" />
          <div role="dialog" aria-modal="true" aria-label="Meniu" onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setSheetOpen(false); }} className="absolute inset-x-0 bottom-0 flex max-h-[88%] flex-col rounded-t-[20px] border-t border-ui-line bg-ui-surface text-ui-t1">
            <div className="mx-auto mt-2 h-1 w-[38px] rounded-sm bg-ui-line2" aria-hidden="true" />
            <div className="flex items-center gap-3 px-4 pb-3 pt-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ui-accent text-sm font-bold text-white">{initials}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-bold">{legalName}{cui ? ` (${cui})` : ""}</p>
                <p className="truncate text-xs text-ui-t3">{userEmail} · {getRoleDisplayName(role)} · {plan}</p>
              </div>
              <button type="button" onClick={() => setSheetOpen(false)} aria-label="Închide meniul" className="grid h-9 w-9 place-items-center rounded-lg text-ui-t2 hover:bg-ui-raised"><X className="h-5 w-5" aria-hidden="true" /></button>
            </div>
            {billing.nextInvoiceDate && (
              <div className="mx-4 mb-2 flex items-center justify-between gap-2 rounded-lg bg-ui-green-bg px-3 py-1.5 text-ui-green-fg">
                <span className="text-xs">Următoarea factură</span>
                <span className="text-[13px] font-bold">{new Date(`${billing.nextInvoiceDate}T12:00:00`).toLocaleDateString("ro-RO", { day: "numeric", month: "short", year: "numeric" })}</span>
              </div>
            )}
            <div className="flex-1 overflow-y-auto px-4 pb-3">
              {groups.map((g) => (
                <div key={g.label} className="mb-3">
                  <p className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-widest text-ui-t3">{g.label}</p>
                  <div className="grid grid-cols-2 gap-2">
                    {g.items.flatMap((it) => {
                      const Icon = it.icon;
                      const tile = (key: string, href: string, label: string, IconC: typeof Icon, on: boolean, sub: boolean, badge: boolean) => (
                        <Link key={key} href={href} className={`relative flex min-h-[48px] items-center gap-2.5 rounded-xl border px-3 py-2.5 text-[13.5px] font-medium ${on ? "border-ui-accent bg-ui-accent-bg text-ui-accent-fg" : "border-ui-line bg-ui-bg text-ui-t1"}`}>
                          <IconC className={`h-[18px] w-[18px] shrink-0 ${sub ? "text-ui-t3" : ""}`} aria-hidden="true" />
                          <span className="min-w-0 flex-1 leading-tight">{label}</span>
                          {badge && countPill}
                        </Link>
                      );
                      return [
                        tile(it.href, it.href, it.name, Icon, it.href === active, false, !!refundsBadge(it)),
                        ...(it.subs ?? []).map((s) => tile(s.href, s.href, s.name, CornerDownRight, s.href === active, true, false)),
                      ];
                    })}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-1 border-t border-ui-line px-4 pb-[calc(12px+env(safe-area-inset-bottom,0px))] pt-2">
              {organizations.length > 1 && (
                <div>
                  <button type="button" onClick={() => setOrgListOpen(!orgListOpen)} aria-expanded={orgListOpen} className="flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-2 text-[14px] text-ui-t2">
                    <Building2 className="h-[18px] w-[18px]" aria-hidden="true" /><span className="flex-1 text-left">Schimbă organizația</span>
                    <ChevronDown className={`h-4 w-4 transition-transform ${orgListOpen ? "rotate-180" : ""}`} aria-hidden="true" />
                  </button>
                  {orgListOpen && organizations.map((org) => (
                    <button key={org.id} type="button" onClick={() => { setActiveOrganization(org); setOrgListOpen(false); setSheetOpen(false); }}
                      className={`block min-h-[40px] w-full rounded-lg px-9 text-left text-[14px] ${org.id === activeOrganization?.id ? "font-semibold text-ui-accent-fg" : "text-ui-t2"}`}>{org.name}</button>
                  ))}
                </div>
              )}
              <button type="button" onClick={() => { setTabsOpen(true); setSheetOpen(false); }} className="flex min-h-[44px] items-center gap-2.5 rounded-lg px-2 text-[14px] text-ui-t2"><SlidersHorizontal className="h-[18px] w-[18px]" aria-hidden="true" />Personalizează scurtăturile</button>
              {canChooseTheme && (
                <button type="button" onClick={toggleTheme} className="flex min-h-[44px] items-center gap-2.5 rounded-lg px-2 text-[14px] text-ui-t2">
                  {theme === "dark" ? <Sun className="h-[18px] w-[18px]" aria-hidden="true" /> : <Moon className="h-[18px] w-[18px]" aria-hidden="true" />}{theme === "dark" ? "Temă luminoasă" : "Temă întunecată"}
                </button>
              )}
              {themeError && <p role="alert" className="px-2 text-[12px] text-ui-red-fg">{themeError}</p>}
              <button type="button" onClick={() => { setPwOpen(true); setSheetOpen(false); }} className="flex min-h-[44px] items-center gap-2.5 rounded-lg px-2 text-[14px] text-ui-t2"><KeyRound className="h-[18px] w-[18px]" aria-hidden="true" />Schimbă parola</button>
              <button type="button" onClick={() => signOut({ callbackUrl: "/auth/signin" })} className="flex min-h-[44px] items-center gap-2.5 rounded-lg px-2 text-[14px] text-ui-red-fg"><LogOut className="h-[18px] w-[18px]" aria-hidden="true" />Deconectare</button>
            </div>
          </div>
        </div>
      )}

      {pwOpen && <ChangePasswordDialog onClose={() => setPwOpen(false)} />}
      {tabsOpen && <MobileTabsDialog groups={groups} current={tabs.map((t) => t.href)} onClose={() => setTabsOpen(false)} onSave={saveTabs} />}
    </div>
  );
}
