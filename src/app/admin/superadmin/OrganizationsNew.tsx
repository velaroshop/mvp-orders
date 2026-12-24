"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Ban, Check, ChevronDown, CircleCheck, Crown, Hourglass, KeyRound, Lock, Rocket, Wrench } from "lucide-react";
import UiBadge, { type UiTone } from "@/components/ui-new/Badge";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import UiConfirmDialog from "@/components/ui-new/Dialog";
import { UiField, UiSelect } from "@/components/ui-new/Field";
import UiInput from "@/components/ui-new/Input";

type HelpshipEnvironment = "development" | "production";

interface SystemSettings {
  id: string;
  helpshipEnvironment: HelpshipEnvironment;
  createdAt: string;
  updatedAt: string;
}

interface Organization {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  isPending: boolean;
  isSuperadmin: boolean;
  plan: string;
  memberCount: number;
  owner: { id: string; email: string; name: string } | null;
  createdAt: string;
  updatedAt: string;
}

interface WidgetEvent {
  id: string;
  created_at: string;
  session_id: string;
  event_type: string;
  landing_key: string | null;
  order_id: string | null;
  error_message: string | null;
  error_code: number | null;
  field_errors: Record<string, string> | null;
  metadata: Record<string, unknown> | null;
  organizations: { name: string } | null;
}

interface EventSummary {
  counts: Record<string, number>;
  errorBreakdown: { message: string; code: number | null; count: number }[];
  validationBreakdown: { field: string; count: number }[];
}

interface PeopleStats {
  loaded: number;
  pressed: number;
  multiPress: number;
  sent: number;
  success: number;
  blocked: { sessions: number; recovered: number; lost: number; lostEmptyOnly: number; lostPartial: number; emptyEvents: number; partialEvents: number; onlyPhoneEvents: number; onlyPhoneSessions: number; onlyPhoneLost: number };
  byLanding: { landing: string; loaded: number; pressed: number; sent: number; success: number; blocked: number; lost: number }[];
  truncated: boolean;
}

const EVENT_TYPES = ["form_loaded", "submit_attempt", "submit_blocked_validation", "submit_sent", "submit_success", "submit_error", "redirect_sent"];
const PAGE_SIZE = 50;

function generatePassword() {
  const upper = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const lower = "abcdefghijklmnopqrstuvwxyz";
  const digits = "0123456789";
  const symbols = "!@#$%&*";
  const all = upper + lower + digits + symbols;
  // At least one of each type
  const pw = [
    upper[Math.floor(Math.random() * upper.length)],
    lower[Math.floor(Math.random() * lower.length)],
    digits[Math.floor(Math.random() * digits.length)],
    symbols[Math.floor(Math.random() * symbols.length)],
  ];
  for (let i = pw.length; i < 16; i++) pw.push(all[Math.floor(Math.random() * all.length)]);
  for (let i = pw.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pw[i], pw[j]] = [pw[j], pw[i]];
  }
  return pw.join("");
}

const n0 = (v: number) => v.toLocaleString("ro-RO");
const pct = (a: number, b: number) => (b === 0 ? "—" : `${Math.round((a / b) * 100)}%`);
const pct1 = (a: number, b: number) => (b === 0 ? "—" : `${((a / b) * 100).toFixed(1).replace(".0", "")}%`);

function orgStatus(o: Organization): { tone: "ok" | "wn" | "er"; label: string } {
  if (o.isActive) return { tone: "ok", label: "Activă" };
  if (o.isPending) return { tone: "wn", label: "În așteptare" };
  return { tone: "er", label: "Suspendată" };
}

const statusColor = { ok: "text-ui-green-fg", wn: "text-ui-amber-fg", er: "text-ui-red-fg" };

function eventTone(t: string): UiTone {
  if (t === "submit_error") return "red";
  if (t === "submit_blocked_validation") return "amber";
  if (t === "submit_success" || t === "redirect_sent") return "green";
  return "gray";
}

export default function OrganizationsNew() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [systemSettings, setSystemSettings] = useState<SystemSettings | null>(null);
  const [isLoadingSettings, setIsLoadingSettings] = useState(true);
  const [resetPasswordOrgId, setResetPasswordOrgId] = useState<string | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState("");
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [copiedPassword, setCopiedPassword] = useState(false);
  const [updatingPlanId, setUpdatingPlanId] = useState<string | null>(null);
  const [suspendId, setSuspendId] = useState<string | null>(null);

  const [widgetEvents, setWidgetEvents] = useState<WidgetEvent[]>([]);
  const [widgetEventsTotal, setWidgetEventsTotal] = useState(0);
  const [widgetEventsPage, setWidgetEventsPage] = useState(0);
  const [isLoadingEvents, setIsLoadingEvents] = useState(false);
  const [eventsOrgs, setEventsOrgs] = useState<{ id: string; name: string }[]>([]);
  const [eventsFilterTypes, setEventsFilterTypes] = useState<string[]>([]);
  const [eventsTypeDropdownOpen, setEventsTypeDropdownOpen] = useState(false);
  const [eventsSummary, setEventsSummary] = useState<EventSummary | null>(null);
  const [isLoadingSummary, setIsLoadingSummary] = useState(false);
  const [peopleStats, setPeopleStats] = useState<PeopleStats | null>(null);
  const [isLoadingPeople, setIsLoadingPeople] = useState(false);
  const [eventsFilterOrg, setEventsFilterOrg] = useState("all");
  const [eventsFilterLanding, setEventsFilterLanding] = useState("");
  const [eventsFilterStart, setEventsFilterStart] = useState("");
  const [eventsFilterEnd, setEventsFilterEnd] = useState("");
  const [expandedEvent, setExpandedEvent] = useState<string | null>(null);
  const typeDropdownRef = useRef<HTMLDivElement>(null);

  const [scoreThresholdGood, setScoreThresholdGood] = useState(25);
  const [scoreThresholdPoor, setScoreThresholdPoor] = useState(50);
  const [isSavingThresholds, setIsSavingThresholds] = useState(false);
  const [thresholdsMessage, setThresholdsMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const isAllowed = session?.user?.activeRole === "owner" && session?.user?.isSuperadminOrg === true;

  async function handleGenerateAndCopy() {
    const pw = generatePassword();
    setResetPasswordValue(pw);
    try {
      await navigator.clipboard.writeText(pw);
      setCopiedPassword(true);
      setTimeout(() => setCopiedPassword(false), 2000);
    } catch {
      // The password is still in the field; only the automatic copy did not work
    }
  }

  async function fetchSummary() {
    setIsLoadingSummary(true);
    try {
      const params = new URLSearchParams();
      if (eventsFilterOrg !== "all") params.set("organizationId", eventsFilterOrg);
      if (eventsFilterStart) params.set("startDate", eventsFilterStart);
      if (eventsFilterEnd) params.set("endDate", eventsFilterEnd);
      const res = await fetch(`/api/superadmin/widget-events/summary?${params}`);
      if (res.ok) {
        const data = await res.json();
        setEventsSummary(data);
        void fetchPeopleStats();
      }
    } catch (err) {
      console.error("Error fetching summary:", err);
    } finally {
      setIsLoadingSummary(false);
    }
  }

  async function fetchPeopleStats() {
    setIsLoadingPeople(true);
    try {
      const params = new URLSearchParams();
      if (eventsFilterOrg !== "all") params.set("organizationId", eventsFilterOrg);
      if (eventsFilterLanding) params.set("landingKey", eventsFilterLanding);
      if (eventsFilterStart) params.set("startDate", eventsFilterStart);
      if (eventsFilterEnd) params.set("endDate", eventsFilterEnd);
      const res = await fetch(`/api/superadmin/widget-events/people?${params}`);
      setPeopleStats(res.ok ? await res.json() : null);
    } catch (err) {
      console.error("Error fetching people stats:", err);
      setPeopleStats(null);
    } finally {
      setIsLoadingPeople(false);
    }
  }

  async function fetchWidgetEvents(page = 0) {
    setIsLoadingEvents(true);
    try {
      const params = new URLSearchParams({ page: String(page) });
      if (eventsFilterTypes.length > 0) params.set("eventTypes", eventsFilterTypes.join(","));
      if (eventsFilterOrg !== "all") params.set("organizationId", eventsFilterOrg);
      if (eventsFilterLanding) params.set("landingKey", eventsFilterLanding);
      if (eventsFilterStart) params.set("startDate", eventsFilterStart);
      if (eventsFilterEnd) params.set("endDate", eventsFilterEnd);
      const res = await fetch(`/api/superadmin/widget-events?${params}`);
      if (res.ok) {
        const data = await res.json();
        setWidgetEvents(data.events);
        setWidgetEventsTotal(data.total);
        setWidgetEventsPage(page);
        if (data.organizations?.length > 0) setEventsOrgs(data.organizations);
      }
    } catch (err) {
      console.error("Error fetching widget events:", err);
    } finally {
      setIsLoadingEvents(false);
    }
  }

  // Access: superadmin owner only (same rule as before)
  useEffect(() => {
    if (status === "loading") return;
    if (!isAllowed) router.push("/admin/orders");
  }, [status, isAllowed, router]);

  const loadOrganizations = useCallback(async () => {
    try {
      setIsLoading(true);
      const response = await fetch("/api/superadmin/organizations");
      if (!response.ok) {
        if (response.status === 403) {
          router.push("/admin/orders");
          return;
        }
        throw new Error("Failed to load organizations");
      }
      const data = await response.json();
      setOrganizations(data.organizations || []);
    } catch (error) {
      console.error("Error loading organizations:", error);
      setMessage({ type: "error", text: "Failed to load organizations" });
    } finally {
      setIsLoading(false);
    }
  }, [router]);

  const loadSystemSettings = useCallback(async () => {
    try {
      setIsLoadingSettings(true);
      const response = await fetch("/api/superadmin/system-settings");
      if (!response.ok) {
        console.error("Failed to load system settings");
        return;
      }
      const data = await response.json();
      setSystemSettings(data.settings);
      if (data.settings?.scoreThresholdGood !== undefined) setScoreThresholdGood(data.settings.scoreThresholdGood);
      if (data.settings?.scoreThresholdPoor !== undefined) setScoreThresholdPoor(data.settings.scoreThresholdPoor);
    } catch (error) {
      console.error("Error loading system settings:", error);
    } finally {
      setIsLoadingSettings(false);
    }
  }, []);

  useEffect(() => {
    void loadOrganizations();
    void loadSystemSettings();
  }, [loadOrganizations, loadSystemSettings]);

  // Clear message after 5 seconds
  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => setMessage(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [message]);

  // Close the event type dropdown on outside click / Escape
  useEffect(() => {
    if (!eventsTypeDropdownOpen) return;
    const onDown = (e: MouseEvent) => { if (typeDropdownRef.current && !typeDropdownRef.current.contains(e.target as Node)) setEventsTypeDropdownOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setEventsTypeDropdownOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [eventsTypeDropdownOpen]);

  async function handleToggleActive(orgId: string) {
    try {
      setTogglingId(orgId);
      const response = await fetch(`/api/superadmin/organizations/${orgId}/toggle-active`, { method: "POST" });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to update organization");
      }
      const data = await response.json();
      setMessage({ type: "success", text: data.message });
      await loadOrganizations();
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "Failed to update organization" });
    } finally {
      setTogglingId(null);
    }
  }

  async function handleResetPassword(orgId: string) {
    if (!resetPasswordValue || resetPasswordValue.length < 8) {
      setMessage({ type: "error", text: "Parola trebuie să aibă minim 8 caractere." });
      return;
    }
    try {
      setIsResettingPassword(true);
      const response = await fetch(`/api/superadmin/organizations/${orgId}/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword: resetPasswordValue }),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to reset password");
      }
      const data = await response.json();
      setMessage({ type: "success", text: data.message });
      setResetPasswordOrgId(null);
      setResetPasswordValue("");
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "Failed to reset password" });
    } finally {
      setIsResettingPassword(false);
    }
  }

  async function handleUpdatePlan(orgId: string, newPlan: string) {
    try {
      setUpdatingPlanId(orgId);
      const response = await fetch(`/api/superadmin/organizations/${orgId}/update-plan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: newPlan }),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to update plan");
      }
      const data = await response.json();
      setMessage({ type: "success", text: data.message });
      await loadOrganizations();
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "Failed to update plan" });
    } finally {
      setUpdatingPlanId(null);
    }
  }

  async function handleSaveThresholds() {
    setIsSavingThresholds(true);
    setThresholdsMessage(null);
    try {
      const res = await fetch("/api/superadmin/system-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scoreThresholdGood, scoreThresholdPoor }),
      });
      if (!res.ok) throw new Error("Failed to save");
      setThresholdsMessage({ type: "success", text: "Salvat!" });
    } catch {
      setThresholdsMessage({ type: "error", text: "Eroare la salvare" });
    } finally {
      setIsSavingThresholds(false);
    }
  }

  const stats = useMemo(() => {
    const superadminOrgs = organizations.filter((o) => o.isSuperadmin);
    const activeOrgs = organizations.filter((o) => o.isActive && !o.isSuperadmin);
    const pendingOrgs = organizations.filter((o) => !o.isActive && o.isPending);
    const suspendedOrgs = organizations.filter((o) => !o.isActive && !o.isPending && !o.isSuperadmin);
    return { superadminOrgs, activeOrgs, pendingOrgs, suspendedOrgs };
  }, [organizations]);

  if (status === "loading" || isLoading) {
    return <p className="py-12 text-center text-ui-t3">Se încarcă…</p>;
  }
  if (!isAllowed) return null;

  const { superadminOrgs, activeOrgs, pendingOrgs, suspendedOrgs } = stats;
  const suspendTarget = suspendId ? organizations.find((o) => o.id === suspendId) : undefined;
  const isDev = systemSettings?.helpshipEnvironment === "development";

  const statTile = (n: number, label: string, tone: UiTone, icon: React.ReactNode) => (
    <UiCard className="flex items-center gap-3 px-4 py-3.5">
      <UiBadge tone={tone} className="!h-10 !w-10 !justify-center !rounded-[10px] !p-0 [&_svg]:h-5 [&_svg]:w-5">{icon}</UiBadge>
      <div><b className="block text-2xl leading-tight tabular-nums text-ui-t1">{n}</b><span className="text-[12.5px] text-ui-t3">{label}</span></div>
    </UiCard>
  );

  const planCell = (org: Organization) =>
    org.isSuperadmin ? (
      <UiBadge tone="green">PRO</UiBadge>
    ) : (
      <select value={org.plan || "pro"} onChange={(e) => handleUpdatePlan(org.id, e.target.value)} disabled={updatingPlanId === org.id} aria-label={`Plan ${org.name}`}
        className={`h-8 rounded-lg border border-ui-line2 px-2.5 text-[12.5px] font-bold text-ui-t1 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ui-accent disabled:opacity-50 ${org.plan === "pro" ? "bg-ui-green-bg text-ui-green-fg" : "bg-ui-surface"}`}>
        <option value="basic">BASIC</option>
        <option value="pro">PRO</option>
      </select>
    );

  const orgButtons = (org: Organization) =>
    org.isSuperadmin ? (
      <span className="text-[13px] italic text-ui-t3">Protejată</span>
    ) : (
      <>
        <UiButton size="sm" onClick={() => { setResetPasswordOrgId(resetPasswordOrgId === org.id ? null : org.id); setResetPasswordValue(""); setCopiedPassword(false); }}>
          <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />Resetează parola
        </UiButton>
        {org.isActive ? (
          <UiButton size="sm" variant="soft-danger" onClick={() => setSuspendId(org.id)} loading={togglingId === org.id}>
            <Ban className="h-3.5 w-3.5" aria-hidden="true" />Suspendă
          </UiButton>
        ) : (
          <UiButton size="sm" variant="success" onClick={() => handleToggleActive(org.id)} loading={togglingId === org.id}>
            {togglingId !== org.id && <Check className="h-3.5 w-3.5" aria-hidden="true" />}{org.isPending ? "Activează" : "Reactivează"}
          </UiButton>
        )}
      </>
    );

  const resetRow = (org: Organization) => (
    <div className="flex flex-wrap items-center gap-2 border-t border-ui-line bg-ui-raised px-4 py-3">
      <span className="text-[13px] text-ui-t2">Parolă nouă pentru {org.name}:</span>
      <UiInput value={resetPasswordValue} onChange={(e) => setResetPasswordValue(e.target.value)} placeholder="8-64 caractere" maxLength={64} aria-label="Parolă nouă" className="!h-9 !w-full !font-mono sm:!w-[230px]" />
      <UiButton onClick={handleGenerateAndCopy} variant={copiedPassword ? "success" : "secondary"}>{copiedPassword ? "Copiat!" : "Generează"}</UiButton>
      <UiButton variant="primary" onClick={() => handleResetPassword(org.id)} disabled={resetPasswordValue.length < 8} loading={isResettingPassword}>{isResettingPassword ? "Se resetează…" : "Confirmă"}</UiButton>
      <UiButton variant="ghost" onClick={() => { setResetPasswordOrgId(null); setResetPasswordValue(""); setCopiedPassword(false); }}>Anulează</UiButton>
    </div>
  );

  const applyFilters = () => { void fetchSummary(); void fetchWidgetEvents(0); };
  const typeLabel = eventsFilterTypes.length === 0 ? "Toate evenimentele" : eventsFilterTypes.length === 1 ? eventsFilterTypes[0] : `${eventsFilterTypes.length} selectate`;
  const loadingAny = isLoadingEvents || isLoadingSummary;

  const kpi = (label: string, value: string, sub: string | null, color: string) => (
    <div className="rounded-xl border border-ui-line bg-ui-bg px-3.5 py-3">
      <div className="text-xs text-ui-t3">{label}</div>
      <div className={`text-2xl font-bold tabular-nums ${color}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-ui-t3">{sub}</div>}
    </div>
  );

  const sectionTitle = (t: React.ReactNode) => <p className="text-[11.5px] font-semibold uppercase tracking-[.06em] text-ui-t3">{t}</p>;

  const summaryBlock = () => {
    if (!eventsSummary) return null;
    const c = eventsSummary.counts;
    const loaded = c.form_loaded || 0, attempted = c.submit_attempt || 0, sent = c.submit_sent || 0, success = c.submit_success || 0, blocked = c.submit_blocked_validation || 0, errors = c.submit_error || 0;
    const drop = (label: string, value: number, total: number, bar: string) => (
      <div className="rounded-xl border border-ui-line bg-ui-bg px-3.5 py-3">
        <div className="text-xs text-ui-t3">{label}</div>
        <div className="text-xl font-bold tabular-nums text-ui-t1">{value.toLocaleString()}</div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ui-raised"><i className={`block h-full ${bar}`} style={{ width: total > 0 ? `${Math.min(100, Math.round((value / total) * 100))}%` : "0%" }} /></div>
        <div className="mt-1 text-xs text-ui-t3">{pct(value, total)}</div>
      </div>
    );
    return (
      <div className="flex flex-col gap-3">
        {sectionTitle("Funnel conversie")}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {kpi("Formular încărcat", loaded.toLocaleString(), null, "text-ui-t1")}
          {kpi("Buton apăsat", attempted.toLocaleString(), `${pct(attempted, loaded)} din încărcări`, "text-ui-blue-fg")}
          {kpi("Cerere trimisă", sent.toLocaleString(), `${pct(sent, attempted)} din apăsări`, "text-ui-amber-fg")}
          {kpi("Comandă plasată", success.toLocaleString(), `${pct(success, loaded)} conversie totală`, "text-ui-green-fg")}
        </div>
        {loaded > 0 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {drop("Nu au apăsat butonul", loaded - attempted, loaded, "bg-ui-t3")}
            {drop("Blocați la validare", blocked, attempted, "bg-ui-amber-fg")}
            {drop("Erori la trimitere", errors, sent, "bg-ui-red-fg")}
          </div>
        )}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-ui-line bg-ui-bg px-3.5 py-3">
            <div className="mb-2">{sectionTitle(<>Erori API <span className="ml-1 text-ui-red-fg">{errors}</span></>)}</div>
            {eventsSummary.errorBreakdown.length === 0 ? <p className="text-xs text-ui-t3">Nicio eroare în perioada selectată</p> : (
              <div className="flex flex-col gap-2">
                {eventsSummary.errorBreakdown.map((e, i) => (
                  <div key={i} className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-2">
                      {e.code && <UiBadge tone={e.code >= 500 ? "red" : e.code === 429 ? "orange" : e.code === 409 ? "amber" : "gray"} className="!h-5 font-mono">{e.code}</UiBadge>}
                      <span className="truncate text-xs text-ui-t2">{e.message}</span>
                    </span>
                    <b className="shrink-0 text-sm text-ui-t1">{e.count}</b>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="rounded-xl border border-ui-line bg-ui-bg px-3.5 py-3">
            <div className="mb-2">{sectionTitle(<>Câmpuri lipsă la submit <span className="ml-1 text-ui-amber-fg">{blocked}</span></>)}</div>
            {eventsSummary.validationBreakdown.length === 0 ? <p className="text-xs text-ui-t3">Nicio validare blocată în perioada selectată</p> : (
              <div className="flex flex-col gap-2">
                {eventsSummary.validationBreakdown.map(({ field, count }) => (
                  <div key={field} className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 flex-1 items-center gap-2">
                      <code className="text-xs text-ui-t2">{field}</code>
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-ui-raised"><i className="block h-full bg-ui-amber-fg" style={{ width: blocked > 0 ? `${Math.min(100, Math.round((count / blocked) * 100))}%` : "0%" }} /></span>
                    </span>
                    <b className="shrink-0 text-sm text-ui-t1">{count}</b>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const peopleBlock = () => {
    if (!peopleStats && !isLoadingPeople) return null;
    return (
      <div className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-3">{sectionTitle("Pe oameni (sesiuni unice)")}{isLoadingPeople && <span className="text-xs text-ui-t3">Se calculează...</span>}</div>
        {peopleStats && (() => {
          const p = peopleStats, b = p.blocked;
          return (
            <>
              {p.truncated && <UiBanner tone="warning">Perioada are foarte multe evenimente: cifrele sunt calculate pe primele rânduri. Alege o perioadă mai scurtă pentru cifre complete.</UiBanner>}
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {kpi("Au încărcat formularul", n0(p.loaded), null, "text-ui-t1")}
                {kpi("Au apăsat butonul", n0(p.pressed), `${pct1(p.pressed, p.loaded)} din încărcări${p.multiPress > 0 ? ` · ${p.multiPress} au apăsat de mai multe ori` : ""}`, "text-ui-blue-fg")}
                {kpi("Au trimis cererea", n0(p.sent), `${pct1(p.sent, p.pressed)} din cei care au apăsat`, "text-ui-amber-fg")}
                {kpi("Au plasat comanda", n0(p.success), `${pct1(p.success, p.loaded)} din încărcări`, "text-ui-green-fg")}
              </div>
              <div className="rounded-xl border border-ui-line bg-ui-bg px-4 py-3.5">
                <div className="mb-3">{sectionTitle(`Oameni blocați de validare: ${n0(b.sessions)}`)}</div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div><div className="text-xs text-ui-t3">Au comandat totuși după blocare</div><div className="text-xl font-bold text-ui-green-fg">{n0(b.recovered)} <span className="text-sm font-normal text-ui-t3">({pct1(b.recovered, b.sessions)})</span></div></div>
                  <div><div className="text-xs text-ui-t3">Au plecat după blocare</div><div className="text-xl font-bold text-ui-red-fg">{n0(b.lost)} <span className="text-sm font-normal text-ui-t3">({pct1(b.lost, b.sessions)})</span></div></div>
                  <div className="text-[13px] text-ui-t2"><div className="text-xs text-ui-t3">Din cei plecați</div><b className="text-ui-t1">{n0(b.lostEmptyOnly)}</b> au apăsat doar pe formular gol<br /><b className="text-ui-t1">{n0(b.lostPartial)}</b> începuseră să completeze</div>
                </div>
                <p className="mt-3 text-[13px] text-ui-t2"><b className="text-ui-t1">Doar telefonul lipsă</b> (restul completat): {n0(b.onlyPhoneEvents)} blocări la {n0(b.onlyPhoneSessions)} oameni, dintre care {n0(b.onlyPhoneLost)} au plecat.</p>
                <p className="mt-2 text-xs text-ui-t3">Cei care au început să completeze și au plecat sunt cei mai ușor de recuperat. Apăsările pe formular gol sunt, de obicei, curiozitate.</p>
              </div>
              {p.byLanding.length > 0 && (
                <div className="rounded-xl border border-ui-line bg-ui-bg px-4 py-3.5">
                  <div className="mb-3">{sectionTitle("Pe pagină (sortat după cei pierduți după blocare)")}</div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] text-[13px]">
                      <thead><tr className="border-b border-ui-line text-left text-xs text-ui-t3">{["Pagină", "Încărcări", "Au apăsat", "Blocați", "Pierduți", "Comenzi", "Comenzi / încărcări"].map((h, i) => <th key={h} className={`px-2 pb-2 font-medium ${i > 0 ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
                      <tbody>
                        {p.byLanding.map((r) => {
                          const blockedShare = r.pressed > 0 ? r.blocked / r.pressed : 0;
                          return (
                            <tr key={r.landing} className="border-b border-ui-line last:border-0 text-ui-t1">
                              <td className="px-2 py-2 font-mono text-xs">{r.landing}</td>
                              <td className="px-2 py-2 text-right tabular-nums">{n0(r.loaded)}</td>
                              <td className="px-2 py-2 text-right tabular-nums">{r.pressed} <span className="text-xs text-ui-t3">({pct1(r.pressed, r.loaded)})</span></td>
                              <td className={`px-2 py-2 text-right tabular-nums ${blockedShare >= 0.4 ? "font-semibold text-ui-amber-fg" : ""}`}>{r.blocked} <span className="text-xs text-ui-t3">({pct1(r.blocked, r.pressed)})</span></td>
                              <td className="px-2 py-2 text-right font-semibold tabular-nums text-ui-red-fg">{r.lost}</td>
                              <td className="px-2 py-2 text-right font-semibold tabular-nums">{r.success}</td>
                              <td className="px-2 py-2 text-right tabular-nums">{pct1(r.success, r.loaded)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-2 text-xs text-ui-t3">Procente: „Au apăsat” și „Comenzi / încărcări” sunt din încărcări; „Blocați” e din cei care au apăsat și apare în galben peste 40%.</p>
                </div>
              )}
            </>
          );
        })()}
      </div>
    );
  };

  const eventDetails = (ev: WidgetEvent) => (
    <div className="flex flex-col gap-0.5 break-all bg-ui-bg px-4 py-3 font-mono text-xs text-ui-t2">
      <div><b className="text-ui-t3">session_id:</b> {ev.session_id}</div>
      {ev.order_id && <div><b className="text-ui-t3">order_id:</b> {ev.order_id}</div>}
      {ev.error_message && <div><b className="text-ui-t3">error:</b> <span className="text-ui-red-fg">{ev.error_message}</span></div>}
      {ev.error_code && <div><b className="text-ui-t3">error_code:</b> {ev.error_code}</div>}
      {ev.field_errors && <div><b className="text-ui-t3">field_errors:</b> <span className="text-ui-amber-fg">{JSON.stringify(ev.field_errors)}</span></div>}
      {ev.metadata && <div><b className="text-ui-t3">metadata:</b> {JSON.stringify(ev.metadata)}</div>}
    </div>
  );
  const eventSummaryText = (ev: WidgetEvent) => {
    const isError = ev.event_type === "submit_error", isBlocked = ev.event_type === "submit_blocked_validation";
    return (
      <>
        {isError && ev.error_message && <span className="text-ui-red-fg">{ev.error_message}{ev.error_code ? ` (${ev.error_code})` : ""}</span>}
        {isBlocked && ev.field_errors && <span className="text-ui-amber-fg">{Object.keys(ev.field_errors).join(", ")}</span>}
        {ev.order_id && <span className="font-mono text-ui-t3"> {ev.order_id.slice(0, 8)}...</span>}
      </>
    );
  };
  const eventDate = (ev: WidgetEvent) => new Date(ev.created_at).toLocaleString("ro-RO", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const pages = Math.max(1, Math.ceil(widgetEventsTotal / PAGE_SIZE));

  return (
    <div className="mx-auto flex max-w-[1180px] flex-col gap-[18px]">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight text-ui-t1">Organizații</h1>
        <p className="mt-1 max-w-[70ch] text-sm text-ui-t2">Activează organizațiile noi (până atunci utilizatorii nu se pot autentifica), schimbă planurile și urmărește formularul de comandă.</p>
      </div>

      {message && <UiBanner tone={message.type} onDismiss={() => setMessage(null)}>{message.text}</UiBanner>}

      {/* Helpship environment: locked to production */}
      <UiCard className="flex flex-wrap items-center gap-3.5 px-[18px] py-4">
        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${isDev ? "bg-ui-amber-bg text-ui-amber-fg" : "bg-ui-green-bg text-ui-green-fg"}`}>{isDev ? <Wrench className="h-[22px] w-[22px]" aria-hidden="true" /> : <Rocket className="h-[22px] w-[22px]" aria-hidden="true" />}</span>
        <div className="min-w-[220px] flex-1">
          <h3 className="flex flex-wrap items-center gap-2 text-[15px] font-bold text-ui-t1">Mediul API Helpship {isDev ? <UiBadge tone="amber" dot>DEV MODE</UiBadge> : <UiBadge tone="green" dot>PRODUCTION</UiBadge>}</h3>
          <p className="mt-0.5 text-[13.5px] text-ui-t2">{isDev ? "Comenzile se trimit către API-ul Helpship de dezvoltare (mediu de test)." : "Comenzile se trimit către API-ul Helpship de producție (comenzi reale)."}</p>
        </div>
        {isLoadingSettings ? <span className="text-xs text-ui-t3">Se încarcă…</span> : (
          <div className="flex items-center gap-2 rounded-[10px] bg-ui-raised px-3 py-2 text-[12.5px] text-ui-t2"><Lock className="h-4 w-4" aria-hidden="true" /><span>Blocat pe Production. Nu se poate schimba din interfață.</span></div>
        )}
      </UiCard>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {statTile(activeOrgs.length, "Active", "green", <CircleCheck />)}
        {statTile(pendingOrgs.length, "În așteptare", "amber", <Hourglass />)}
        {statTile(suspendedOrgs.length, "Suspendate", "red", <Ban />)}
        {statTile(superadminOrgs.length, "Superadmin", "purple", <Crown />)}
      </div>

      {pendingOrgs.length > 0 && (
        <div className="overflow-hidden rounded-[14px] border border-ui-amber-fg/40 bg-ui-amber-bg/50">
          <div className="px-4 py-3.5">
            <h2 className="flex items-center gap-2 text-base font-bold text-ui-amber-fg"><Hourglass className="h-[18px] w-[18px]" aria-hidden="true" />Așteaptă activarea ({pendingOrgs.length})</h2>
            <p className="mt-0.5 text-[13px] text-ui-t2">Înregistrări noi. Utilizatorii nu se pot autentifica până nu activezi organizația.</p>
          </div>
          {pendingOrgs.map((org) => (
            <div key={org.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-ui-amber-fg/25 px-4 py-3.5">
              <div className="min-w-0">
                <b className="text-ui-t1">{org.name}</b>
                <div className="text-[12.5px] text-ui-t2">Proprietar: {org.owner?.email || "fără proprietar"} · creată {new Date(org.createdAt).toLocaleDateString("ro-RO")}</div>
              </div>
              <UiButton variant="success" onClick={() => handleToggleActive(org.id)} loading={togglingId === org.id}>{togglingId === org.id ? "Se activează…" : <><Check className="h-4 w-4" aria-hidden="true" />Activează</>}</UiButton>
            </div>
          ))}
        </div>
      )}

      {/* All organizations */}
      <UiCard className="overflow-hidden">
        <div className="border-b border-ui-line px-[18px] py-4">
          <h2 className="text-[17px] font-bold text-ui-t1">Toate organizațiile</h2>
          <p className="text-[13px] text-ui-t3">{organizations.length} {organizations.length === 1 ? "organizație" : "organizații"} în total</p>
        </div>
        {organizations.length === 0 ? <p className="px-4 py-12 text-center text-ui-t3">Nu există organizații încă.</p> : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-[13px]">
                <thead><tr className="border-b border-ui-line text-left text-[11px] uppercase tracking-[.06em] text-ui-t3">{["Organizație", "Proprietar", "Membri", "Plan", "Stare", "Creată", "Acțiuni"].map((h, i) => <th key={h} className={`px-3.5 py-3 font-semibold ${i === 2 || i === 6 ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
                <tbody>
                  {organizations.map((org) => {
                    const st = orgStatus(org);
                    return (
                      <React.Fragment key={org.id}>
                        <tr className="border-b border-ui-line align-top last:border-0 hover:bg-ui-raised/50">
                          <td className="px-3.5 py-3.5"><span className="text-sm font-semibold text-ui-t1">{org.name}</span>{org.isSuperadmin && <UiBadge tone="purple" className="ml-2"><Crown className="h-3 w-3" aria-hidden="true" />Superadmin</UiBadge>}<div className="text-[12.5px] text-ui-t3">{org.slug}</div></td>
                          <td className="px-3.5 py-3.5">{org.owner ? <><div className="text-ui-t1">{org.owner.name}</div><div className="text-[12.5px] text-ui-t3">{org.owner.email}</div></> : <span className="italic text-ui-t3">Fără proprietar</span>}</td>
                          <td className="px-3.5 py-3.5 text-right tabular-nums text-ui-t1">{org.memberCount}</td>
                          <td className="px-3.5 py-3.5">{planCell(org)}</td>
                          <td className="px-3.5 py-3.5"><span className={`inline-flex items-center gap-2 text-[13px] font-semibold ${statusColor[st.tone]}`}><i className="h-2 w-2 rounded-full bg-current" />{st.label}</span></td>
                          <td className="px-3.5 py-3.5 tabular-nums text-ui-t2">{new Date(org.createdAt).toLocaleDateString("ro-RO")}</td>
                          <td className="px-3.5 py-3.5"><div className="flex flex-wrap justify-end gap-2">{orgButtons(org)}</div></td>
                        </tr>
                        {resetPasswordOrgId === org.id && <tr><td colSpan={7} className="p-0">{resetRow(org)}</td></tr>}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="md:hidden">
              {organizations.map((org) => {
                const st = orgStatus(org);
                return (
                  <div key={org.id} className="flex flex-col gap-2.5 border-t border-ui-line p-3.5 first:border-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0"><b className="text-ui-t1">{org.name}</b><div className="text-[12.5px] text-ui-t3">{org.slug} · creată {new Date(org.createdAt).toLocaleDateString("ro-RO")}</div></div>
                      <span className={`inline-flex shrink-0 items-center gap-2 text-[13px] font-semibold ${statusColor[st.tone]}`}><i className="h-2 w-2 rounded-full bg-current" />{st.label}</span>
                    </div>
                    {org.isSuperadmin && <UiBadge tone="purple" className="self-start"><Crown className="h-3 w-3" aria-hidden="true" />Superadmin</UiBadge>}
                    <div className="text-[13px] text-ui-t2">{org.owner ? `${org.owner.name} · ${org.owner.email}` : "Fără proprietar"} · {org.memberCount} {org.memberCount === 1 ? "membru" : "membri"}</div>
                    <div className="flex items-center gap-2"><span className="text-[12.5px] text-ui-t3">Plan</span>{planCell(org)}</div>
                    <div className="flex flex-wrap gap-2">{orgButtons(org)}</div>
                    {resetPasswordOrgId === org.id && <div className="-mx-3.5 -mb-3.5 overflow-hidden">{resetRow(org)}</div>}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </UiCard>

      {/* Customer score thresholds */}
      <UiCard className="flex flex-col gap-4 p-[18px]">
        <div>
          <h2 className="text-[17px] font-bold text-ui-t1">Praguri scor client</h2>
          <p className="mt-0.5 text-[13px] text-ui-t2">Plafoane pentru rata de retur (%). PERFECT = 0%, NOU = fără istoric.</p>
        </div>
        <div className="flex flex-wrap items-start gap-[18px]">
          <UiField label="GOOD (max %)" className="w-[140px]" hint={<span className="text-ui-blue-fg">1% – {scoreThresholdGood}%</span>}>
            <UiInput type="number" min={1} max={99} value={scoreThresholdGood} onChange={(e) => setScoreThresholdGood(parseInt(e.target.value) || 25)} />
          </UiField>
          <UiField label="POOR (max %)" className="w-[140px]" hint={<span className="text-ui-amber-fg">{scoreThresholdGood + 1}% – {scoreThresholdPoor}%</span>}>
            <UiInput type="number" min={1} max={99} value={scoreThresholdPoor} onChange={(e) => setScoreThresholdPoor(parseInt(e.target.value) || 50)} />
          </UiField>
          <div className="self-center text-[13px] font-semibold text-ui-red-fg">BAD: peste {scoreThresholdPoor}%</div>
          <UiButton variant="primary" size="lg" className="self-end" onClick={handleSaveThresholds} loading={isSavingThresholds}>Salvează</UiButton>
        </div>
        {thresholdsMessage && <UiBanner tone={thresholdsMessage.type}>{thresholdsMessage.text}</UiBanner>}
      </UiCard>

      {/* Widget events log */}
      <UiCard className="flex flex-col gap-4 p-[18px]">
        <div>
          <h2 className="text-[17px] font-bold text-ui-t1">Widget Events Log</h2>
          <p className="mt-0.5 text-[13px] text-ui-t2">Activitate formular de comandă: erori și comportamentul clienților.</p>
        </div>

        <div className="flex flex-wrap items-end gap-2.5">
          <div className="relative min-w-[200px] flex-1" ref={typeDropdownRef}>
            <label className="mb-[5px] block text-[12.5px] font-semibold text-ui-t2">Tip eveniment</label>
            <button type="button" aria-expanded={eventsTypeDropdownOpen} aria-haspopup="true" onClick={() => setEventsTypeDropdownOpen((v) => !v)}
              className="flex h-[38px] w-full items-center justify-between gap-2 rounded-[10px] border border-ui-line2 bg-ui-surface px-3 text-left text-sm text-ui-t1">
              <span className="truncate">{typeLabel}</span><ChevronDown className={`h-4 w-4 shrink-0 text-ui-t3 transition-transform ${eventsTypeDropdownOpen ? "rotate-180" : ""}`} aria-hidden="true" />
            </button>
            {eventsTypeDropdownOpen && (
              <div className="absolute left-0 top-full z-30 mt-1 w-full min-w-[230px] rounded-xl border border-ui-line bg-ui-surface p-1.5 shadow-ui">
                {EVENT_TYPES.map((type) => (
                  <label key={type} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13px] text-ui-t1 hover:bg-ui-raised">
                    <input type="checkbox" checked={eventsFilterTypes.includes(type)} onChange={(e) => setEventsFilterTypes((prev) => (e.target.checked ? [...prev, type] : prev.filter((t) => t !== type)))} className="h-4 w-4 accent-[var(--ui-accent)]" />
                    {type}
                  </label>
                ))}
                {eventsFilterTypes.length > 0 && <button type="button" onClick={() => setEventsFilterTypes([])} className="mt-1 w-full rounded-lg border-t border-ui-line px-2 py-1.5 text-left text-xs text-ui-t3 hover:text-ui-t1">Resetează selecția</button>}
              </div>
            )}
          </div>
          <UiField label="Organizație" className="min-w-[180px] flex-1">
            <UiSelect className="!h-[38px]" value={eventsFilterOrg} onChange={(e) => setEventsFilterOrg(e.target.value)}>
              <option value="all">Toate organizațiile</option>
              {eventsOrgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </UiSelect>
          </UiField>
          <UiField label="Landing key" className="min-w-[160px] flex-1"><UiInput className="!h-[38px]" placeholder="Landing key..." value={eventsFilterLanding} onChange={(e) => setEventsFilterLanding(e.target.value)} /></UiField>
          <UiField label="De la" className="min-w-[150px] flex-1"><UiInput className="!h-[38px]" type="date" value={eventsFilterStart} onChange={(e) => setEventsFilterStart(e.target.value)} /></UiField>
          <UiField label="Până la" className="min-w-[150px] flex-1"><UiInput className="!h-[38px]" type="date" value={eventsFilterEnd} onChange={(e) => setEventsFilterEnd(e.target.value)} /></UiField>
          <UiButton variant="primary" className="!h-[38px]" onClick={applyFilters} disabled={loadingAny}>{loadingAny ? "Se încarcă…" : "Încarcă"}</UiButton>
        </div>

        {summaryBlock()}
        {peopleBlock()}

        {widgetEvents.length === 0 && !isLoadingEvents ? (
          <p className="py-8 text-center text-sm text-ui-t3">Niciun eveniment. Apasă „Încarcă” sau aplică filtre.</p>
        ) : (
          <>
            <p className="text-xs text-ui-t3">{widgetEventsTotal} evenimente totale</p>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-[13px]">
                <thead><tr className="border-b border-ui-line text-left text-[11px] uppercase tracking-[.06em] text-ui-t3">{["Data", "Tip", "Organizație", "Landing", "Session", "Detalii"].map((h) => <th key={h} className="px-3 py-2.5 font-semibold">{h}</th>)}</tr></thead>
                <tbody>
                  {widgetEvents.map((ev) => {
                    const isError = ev.event_type === "submit_error", isBlocked = ev.event_type === "submit_blocked_validation", open = expandedEvent === ev.id;
                    return (
                      <React.Fragment key={ev.id}>
                        <tr tabIndex={0} aria-expanded={open} onClick={() => setExpandedEvent(open ? null : ev.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setExpandedEvent(open ? null : ev.id); } }}
                          className={`cursor-pointer border-b border-ui-line hover:bg-ui-raised/60 ${isError ? "bg-ui-red-bg/50" : isBlocked ? "bg-ui-amber-bg/50" : ""}`}>
                          <td className="whitespace-nowrap px-3 py-2.5 text-xs tabular-nums text-ui-t2">{eventDate(ev)}</td>
                          <td className="whitespace-nowrap px-3 py-2.5"><UiBadge tone={eventTone(ev.event_type)}>{ev.event_type}</UiBadge></td>
                          <td className="px-3 py-2.5 text-xs text-ui-t1">{ev.organizations?.name || "—"}</td>
                          <td className="px-3 py-2.5 text-xs text-ui-t1">{ev.landing_key || "—"}</td>
                          <td className="px-3 py-2.5 font-mono text-xs text-ui-t3">{ev.session_id.slice(0, 8)}...</td>
                          <td className="px-3 py-2.5 text-xs">{eventSummaryText(ev)}</td>
                        </tr>
                        {open && <tr><td colSpan={6} className="p-0">{eventDetails(ev)}</td></tr>}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="overflow-hidden rounded-xl border border-ui-line md:hidden">
              {widgetEvents.map((ev) => {
                const isError = ev.event_type === "submit_error", isBlocked = ev.event_type === "submit_blocked_validation", open = expandedEvent === ev.id;
                return (
                  <div key={ev.id} className="border-t border-ui-line first:border-0">
                    <button type="button" aria-expanded={open} onClick={() => setExpandedEvent(open ? null : ev.id)} className={`flex w-full flex-col gap-1.5 px-3.5 py-3 text-left ${isError ? "bg-ui-red-bg/50" : isBlocked ? "bg-ui-amber-bg/50" : ""}`}>
                      <span className="flex flex-wrap items-center justify-between gap-2"><UiBadge tone={eventTone(ev.event_type)}>{ev.event_type}</UiBadge><span className="text-xs tabular-nums text-ui-t3">{eventDate(ev)}</span></span>
                      <span className="text-[13px] text-ui-t1">{ev.organizations?.name || "—"} · {ev.landing_key || "—"}</span>
                      <span className="text-[12.5px]">{eventSummaryText(ev)}</span>
                    </button>
                    {open && eventDetails(ev)}
                  </div>
                );
              })}
            </div>
            <div className="flex items-center justify-between gap-2">
              <UiButton size="sm" onClick={() => fetchWidgetEvents(widgetEventsPage - 1)} disabled={widgetEventsPage === 0 || isLoadingEvents}>← Anterior</UiButton>
              <span className="text-xs text-ui-t3">Pagina {widgetEventsPage + 1} din {pages}</span>
              <UiButton size="sm" onClick={() => fetchWidgetEvents(widgetEventsPage + 1)} disabled={(widgetEventsPage + 1) * PAGE_SIZE >= widgetEventsTotal || isLoadingEvents}>Următor →</UiButton>
            </div>
          </>
        )}
      </UiCard>

      <UiBanner tone="info">
        <h3 className="mb-1.5 text-sm font-bold text-ui-t1">Stările organizațiilor</h3>
        <ul className="flex flex-col gap-1">
          <li><b className="text-ui-amber-fg">În așteptare:</b> înregistrări noi, care așteaptă prima activare.</li>
          <li><b className="text-ui-green-fg">Activă:</b> organizația funcționează, utilizatorii se pot autentifica.</li>
          <li><b className="text-ui-red-fg">Suspendată:</b> dezactivată intenționat, utilizatorii nu se pot autentifica.</li>
          <li><b className="text-ui-purple-fg">Superadmin:</b> organizații protejate, care nu pot fi suspendate.</li>
        </ul>
        <p className="mt-1.5 text-xs text-ui-t3">Când o organizație activă este suspendată, apare în secțiunea Suspendate (nu în așteptare).</p>
      </UiBanner>

      {suspendTarget && (
        <UiConfirmDialog tone="red" icon={<Ban className="h-5 w-5" />} title={`Suspenzi „${suspendTarget.name}”?`}
          message={`Cei ${suspendTarget.memberCount} ${suspendTarget.memberCount === 1 ? "utilizator" : "utilizatori"} nu se mai pot autentifica până o reactivezi. Datele rămân neatinse.`}
          confirmLabel="Suspendă" onCancel={() => setSuspendId(null)} onConfirm={() => { const id = suspendTarget.id; setSuspendId(null); void handleToggleActive(id); }} />
      )}
    </div>
  );
}
