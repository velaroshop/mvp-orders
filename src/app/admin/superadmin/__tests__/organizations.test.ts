// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const nav = { replace: vi.fn(), push: vi.fn() };
const sess = { role: "owner", superOrg: true };
vi.mock("next/navigation", () => ({ useRouter: () => nav }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated", data: { user: { activeRole: sess.role, isSuperadminOrg: sess.superOrg } } }) }));

const orgs = () => [
  { id: "sa", name: "Velaro Trading", slug: "velaro", isActive: true, isPending: false, isSuperadmin: true, plan: "pro", memberCount: 3, owner: { id: "u1", email: "a@b.ro", name: "Andrei" }, createdAt: "2025-03-12T10:00:00Z", updatedAt: "" },
  { id: "o2", name: "Reduxio Shop", slug: "reduxio", isActive: true, isPending: false, isSuperadmin: false, plan: "pro", memberCount: 5, owner: { id: "u2", email: "m@r.ro", name: "Maria" }, createdAt: "2025-06-02T10:00:00Z", updatedAt: "" },
  { id: "o4", name: "Magnifit Media", slug: "magnifit", isActive: false, isPending: true, isSuperadmin: false, plan: "basic", memberCount: 1, owner: null, createdAt: "2026-12-22T10:00:00Z", updatedAt: "" },
  { id: "o5", name: "Test Studio", slug: "test", isActive: false, isPending: false, isSuperadmin: false, plan: "basic", memberCount: 1, owner: null, createdAt: "2025-11-04T10:00:00Z", updatedAt: "" },
];
const events = () => ({
  total: 120, organizations: [{ id: "o2", name: "Reduxio Shop" }],
  events: [
    { id: "e1", created_at: "2026-12-24T09:41:12Z", session_id: "a91f03c277de", event_type: "submit_error", landing_key: "slimgel", order_id: null, error_message: "cod poștal invalid", error_code: 422, field_errors: null, metadata: null, organizations: { name: "Reduxio Shop" } },
    { id: "e2", created_at: "2026-12-24T09:40:55Z", session_id: "b7714ae01c2e", event_type: "submit_blocked_validation", landing_key: "slimgel", order_id: null, error_message: null, error_code: null, field_errors: { phone: "x", county: "y" }, metadata: null, organizations: { name: "Reduxio Shop" } },
  ],
});
const summary = () => ({ counts: { form_loaded: 100, submit_attempt: 50, submit_sent: 30, submit_success: 25, submit_blocked_validation: 10, submit_error: 2 }, errorBreakdown: [{ message: "cod poștal invalid", code: 422, count: 2 }], validationBreakdown: [{ field: "phone", count: 6 }] });
const people = () => ({ loaded: 90, pressed: 45, multiPress: 3, sent: 28, success: 24, blocked: { sessions: 9, recovered: 4, lost: 5, lostEmptyOnly: 3, lostPartial: 2, emptyEvents: 3, partialEvents: 4, onlyPhoneEvents: 2, onlyPhoneSessions: 2, onlyPhoneLost: 1 }, byLanding: [{ landing: "slimgel", loaded: 60, pressed: 30, sent: 20, success: 17, blocked: 12, lost: 4 }], truncated: false });

type Req = [string, string, unknown];
let reqs: Req[] = [];
beforeEach(() => {
  reqs = []; nav.push.mockClear(); sess.role = "owner"; sess.superOrg = true;
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method || "GET";
    reqs.push([method, url, init?.body ? JSON.parse(init.body as string) : undefined]);
    const u = url.split("?")[0];
    const payload = u === "/api/superadmin/organizations" ? { organizations: orgs() }
      : u === "/api/superadmin/system-settings" && method === "GET" ? { settings: { id: "1", helpshipEnvironment: "production", scoreThresholdGood: 20, scoreThresholdPoor: 40 } }
      : u === "/api/superadmin/widget-events/summary" ? summary()
      : u === "/api/superadmin/widget-events/people" ? people()
      : u === "/api/superadmin/widget-events" ? events()
      : { message: "ok" };
    return { ok: true, status: 200, json: async () => payload };
  }));
  vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText: vi.fn(async () => undefined) } });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const writes = () => reqs.filter((r) => r[0] !== "GET");

describe("OrganizationsNew", () => {
  it("shows the counts, the pending organizations and the table", async () => {
    const { default: Page } = await import("../OrganizationsNew");
    render(createElement(Page));
    expect((await screen.findAllByText("Reduxio Shop")).length).toBeGreaterThan(0);
    expect(screen.getByText("Așteaptă activarea (1)")).toBeTruthy();
    expect(screen.getAllByText("Magnifit Media").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Protejată").length).toBeGreaterThan(0);
    expect(screen.getByText("PRODUCTION")).toBeTruthy();
    expect((screen.getByLabelText("GOOD (max %)") as HTMLInputElement).value).toBe("20");
  });

  it("activates a pending organization with one click", async () => {
    const { default: Page } = await import("../OrganizationsNew");
    render(createElement(Page));
    await screen.findByText("Așteaptă activarea (1)");
    fireEvent.click(screen.getAllByRole("button", { name: /Activează/ })[0]);
    await waitFor(() => expect(writes().length).toBe(1));
    expect(writes()[0]).toEqual(["POST", "/api/superadmin/organizations/o4/toggle-active", undefined]);
  });

  it("suspending asks first, then calls the same endpoint", async () => {
    const { default: Page } = await import("../OrganizationsNew");
    render(createElement(Page));
    await screen.findByText("Așteaptă activarea (1)");
    fireEvent.click(screen.getAllByRole("button", { name: /Suspendă/ })[0]);
    const dialog = await screen.findByRole("dialog");
    expect(writes().length).toBe(0);
    fireEvent.click(within(dialog).getByRole("button", { name: "Renunță" }));
    expect(writes().length).toBe(0);
    fireEvent.click(screen.getAllByRole("button", { name: /Suspendă/ })[0]);
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Suspendă" }));
    await waitFor(() => expect(writes().length).toBe(1));
    expect(writes()[0][1]).toBe("/api/superadmin/organizations/o2/toggle-active");
  });

  it("changes the plan from the select", async () => {
    const { default: Page } = await import("../OrganizationsNew");
    render(createElement(Page));
    await screen.findByText("Așteaptă activarea (1)");
    fireEvent.change(screen.getAllByLabelText("Plan Reduxio Shop")[0], { target: { value: "basic" } });
    await waitFor(() => expect(writes().length).toBe(1));
    expect(writes()[0]).toEqual(["POST", "/api/superadmin/organizations/o2/update-plan", { plan: "basic" }]);
  });

  it("resets a password: needs 8 characters, can generate one", async () => {
    const { default: Page } = await import("../OrganizationsNew");
    render(createElement(Page));
    await screen.findByText("Așteaptă activarea (1)");
    fireEvent.click(screen.getAllByRole("button", { name: /Resetează parola/ })[0]);
    const confirm = screen.getAllByRole("button", { name: "Confirmă" })[0] as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    fireEvent.click(screen.getAllByRole("button", { name: "Generează" })[0]);
    const input = screen.getAllByLabelText("Parolă nouă")[0] as HTMLInputElement;
    expect(input.value.length).toBe(16);
    fireEvent.click(screen.getAllByRole("button", { name: "Confirmă" })[0]);
    await waitFor(() => expect(writes().length).toBe(1));
    expect(writes()[0][1]).toBe("/api/superadmin/organizations/o2/reset-password");
    expect((writes()[0][2] as { newPassword: string }).newPassword).toBe(input.value);
  });

  it("saves the score thresholds", async () => {
    const { default: Page } = await import("../OrganizationsNew");
    render(createElement(Page));
    await screen.findByText("Așteaptă activarea (1)");
    fireEvent.change(screen.getByLabelText("POOR (max %)"), { target: { value: "55" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Salvează" })[0]);
    await waitFor(() => expect(writes().length).toBe(1));
    expect(writes()[0]).toEqual(["PUT", "/api/superadmin/system-settings", { scoreThresholdGood: 20, scoreThresholdPoor: 55 }]);
    await screen.findByText("Salvat!");
  });

  it("loads the widget log with the funnel, people stats and events, and expands an event", async () => {
    const { default: Page } = await import("../OrganizationsNew");
    render(createElement(Page));
    await screen.findByText("Așteaptă activarea (1)");
    fireEvent.click(screen.getByRole("button", { name: "Încarcă" }));
    await screen.findByText("Funnel conversie");
    await screen.findByText("Pe oameni (sesiuni unice)");
    expect(screen.getAllByText("submit_error").length).toBeGreaterThan(0);
    expect(screen.getByText("120 evenimente totale")).toBeTruthy();
    expect(screen.getByText("Pagina 1 din 3")).toBeTruthy();
    fireEvent.click(screen.getAllByText("submit_error")[0].closest("tr") as HTMLElement);
    expect(screen.getAllByText(/session_id:/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: /Următor/ }));
    await waitFor(() => expect(reqs.some((r) => r[1] === "/api/superadmin/widget-events?page=1")).toBe(true));
  });

  it("does nothing for someone who is not a superadmin owner", async () => {
    sess.superOrg = false;
    const { default: Page } = await import("../OrganizationsNew");
    const { container } = render(createElement(Page));
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/admin/orders"));
    expect(container.textContent).not.toContain("Toate organizațiile");
  });
});

describe("Organizations: new page makes the same requests as the classic one", () => {
  async function scenario(mod: string) {
    reqs = [];
    const { default: Page } = await import(mod);
    const { container } = render(createElement(Page));
    await screen.findByText("Magnifit Media", { selector: "h3, b, span, td, div" }).catch(() => undefined);
    await waitFor(() => expect(screen.getAllByText("Reduxio Shop").length).toBeGreaterThan(0));
    fireEvent.click(screen.getAllByRole("button", { name: /Activează|Activate/ })[0]);
    await waitFor(() => expect(reqs.some((r) => r[0] === "POST" && r[1].endsWith("/toggle-active"))).toBe(true));
    fireEvent.change(container.querySelectorAll("select")[0] as HTMLSelectElement, { target: { value: "basic" } });
    await waitFor(() => expect(reqs.some((r) => r[1].endsWith("/update-plan"))).toBe(true));
    fireEvent.click(screen.getAllByRole("button", { name: /Reset\S* parol/ })[0]);
    const pw = container.querySelector('input[placeholder="8-64 caractere"]') as HTMLInputElement;
    fireEvent.change(pw, { target: { value: "ParolaNoua123!" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Confirmă" })[0]);
    await waitFor(() => expect(reqs.some((r) => r[1].endsWith("/reset-password"))).toBe(true));
    const num = container.querySelectorAll('input[type="number"]');
    fireEvent.change(num[0], { target: { value: "30" } });
    fireEvent.change(num[1], { target: { value: "60" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Salvează" })[0]);
    await waitFor(() => expect(reqs.some((r) => r[0] === "PUT")).toBe(true));
    // widget log with every filter set
    fireEvent.change(container.querySelector('input[placeholder="Landing key..."]') as HTMLInputElement, { target: { value: "slimgel" } });
    const dates = container.querySelectorAll('input[type="date"]');
    fireEvent.change(dates[0], { target: { value: "2026-12-01" } });
    fireEvent.change(dates[1], { target: { value: "2026-12-20" } });
    fireEvent.click(screen.getByRole("button", { name: /Toate evenimentele/ }));
    fireEvent.click(screen.getByLabelText("submit_error"));
    fireEvent.click(screen.getByLabelText("submit_blocked_validation"));
    fireEvent.click(screen.getAllByRole("button", { name: /^Încarcă$/ })[0]);
    await waitFor(() => expect(reqs.some((r) => r[1].startsWith("/api/superadmin/widget-events/people"))).toBe(true));
    await waitFor(() => expect(reqs.some((r) => r[1].startsWith("/api/superadmin/widget-events?"))).toBe(true));
    const out = reqs.filter((r) => r[0] !== "GET" || r[1].includes("widget-events")).map((r) => [r[0], r[1], r[2]]);
    // the reset-password body has the typed password in both; the order of the two parallel GETs may differ
    return out.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  }

  it("same writes and same log queries for the same clicks", async () => {
    vi.stubGlobal("confirm", () => true);
    const classic = await scenario("../OrganizationsClassic");
    cleanup();
    const fresh = await scenario("../OrganizationsNew");
    expect(fresh).toEqual(classic);
    expect(classic.length).toBeGreaterThanOrEqual(7);
    expect(classic.some((r) => String(r[1]).includes("eventTypes=submit_error%2Csubmit_blocked_validation"))).toBe(true);
  });
});
