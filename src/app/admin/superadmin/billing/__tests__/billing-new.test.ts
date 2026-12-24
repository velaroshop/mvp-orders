// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const nav = { replace: vi.fn(), push: vi.fn() };
const sess = { role: "owner", superOrg: true };

vi.mock("next/navigation", () => ({ useRouter: () => nav, useParams: () => ({ orgId: "org1" }) }));
vi.mock("next/link", () => ({ default: (p: { href: string; children?: unknown; className?: string; onClick?: () => void }) => createElement("a", { href: p.href, className: p.className, onClick: p.onClick }, p.children as never) }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated", data: { user: { activeRole: sess.role, isSuperadminOrg: sess.superOrg } } }) }));

const TODAY = "2026-12-24";
const invoices = () => [
  { id: "i1", series: "EMS", number: "0007", period_start: "2026-11-01", period_end: "2026-11-30", amount: 650, currency: "RON", issued_at: "2026-11-30", due_date: "2026-12-15", status: "issued", paid_at: null, paid_method: null, source: "smartbill", external_id: "x", emailed_at: null, note: null },
  { id: "i2", series: "EMS", number: "0003", period_start: null, period_end: null, amount: 500, currency: "RON", issued_at: "2026-10-30", due_date: "2026-11-14", status: "issued", paid_at: null, paid_method: null, source: "manual", external_id: null, emailed_at: null, note: "test" },
];
const detail = () => ({
  organization: { id: "org1", name: "Velaro Shop SRL", plan: "pro", isActive: true, isPending: false, createdAt: "2026-03-05T10:00:00Z" },
  billing: { company_name: "Velaro Shop SRL", cui: "25011510", is_vat_payer: true, address: "Str. Fabricii 21", city: "București", county: "București", postal_code: "", billing_email: "a@b.ro", contact_name: "", contact_phone: "", invoice_plan: "pro", monthly_price: 650, discount_percent: 0, vat_rate: 0, currency: "RON", billing_enabled: true, paused: false, billing_timing: "end", billing_start_date: "", billing_day: null, free_until: null, notes: "" },
  invoices: invoices(), saved: true, today: TODAY,
});

type Call = { url: string; method: string; body?: Record<string, unknown> };
let calls: Call[] = [];
let handlers: Record<string, (c: Call) => unknown> = {};

beforeEach(() => {
  calls = []; nav.replace.mockClear(); nav.push.mockClear(); sess.role = "owner"; sess.superOrg = true; handlers = {};
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method || "GET";
    const c: Call = { url, method, body: init?.body ? JSON.parse(init.body as string) : undefined };
    calls.push(c);
    const key = `${method} ${url}`;
    const h = handlers[key];
    const payload = h ? h(c) : method === "GET" && url === "/api/superadmin/billing/org1" ? detail() : {};
    return { ok: true, json: async () => payload };
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const byMethod = (m: string) => calls.filter((c) => c.method === m);

describe("OrgBillingNew", () => {
  it("shows the organization, its data and the invoices", async () => {
    const { default: Page } = await import("../[orgId]/OrgBillingNew");
    render(createElement(Page));
    expect(await screen.findByRole("heading", { name: "Velaro Shop SRL" })).toBeTruthy();
    expect((screen.getByLabelText("CUI") as HTMLInputElement).value).toBe("25011510");
    expect(screen.getAllByText("EMS0007").length).toBeGreaterThan(0);
    expect(screen.queryByText("Modificări nesalvate")).toBeNull();
  });

  it("flags unsaved changes and saves exactly the edited data", async () => {
    const { default: Page } = await import("../[orgId]/OrgBillingNew");
    render(createElement(Page));
    await screen.findByRole("heading", { name: "Velaro Shop SRL" });
    fireEvent.change(screen.getByLabelText("Preț lunar"), { target: { value: "700" } });
    expect(screen.getAllByText("Modificări nesalvate").length).toBeGreaterThan(0);
    fireEvent.click(screen.getAllByRole("button", { name: "Salvează" })[0]);
    await waitFor(() => expect(byMethod("PUT").length).toBe(1));
    const put = byMethod("PUT")[0];
    expect(put.url).toBe("/api/superadmin/billing/org1");
    expect(put.body).toMatchObject({ cui: "25011510", company_name: "Velaro Shop SRL", monthly_price: 700, discount_percent: 0, billing_mode: "manual", billing_timing: "end", billing_day: null, free_until: null, billing_enabled: true, paused: false });
    await screen.findByText("Datele au fost salvate.");
  });

  it("cancelling an invoice asks first and only then calls the API", async () => {
    const { default: Page } = await import("../[orgId]/OrgBillingNew");
    render(createElement(Page));
    await screen.findByRole("heading", { name: "Velaro Shop SRL" });
    fireEvent.click(screen.getAllByRole("button", { name: "Anulează" })[0]);
    const dialog = await screen.findByRole("dialog");
    expect(byMethod("PATCH").length).toBe(0);
    fireEvent.click(within(dialog).getByRole("button", { name: "Renunță" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(byMethod("PATCH").length).toBe(0);
    fireEvent.click(screen.getAllByRole("button", { name: "Anulează" })[0]);
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Anulează factura" }));
    await waitFor(() => expect(byMethod("PATCH").length).toBe(1));
    expect(byMethod("PATCH")[0]).toMatchObject({ url: "/api/superadmin/billing/invoices/i1", body: { action: "cancel" } });
  });

  it("deleting a manual invoice asks first and then calls DELETE", async () => {
    const { default: Page } = await import("../[orgId]/OrgBillingNew");
    render(createElement(Page));
    await screen.findByRole("heading", { name: "Velaro Shop SRL" });
    fireEvent.click(screen.getAllByRole("button", { name: /Șterge/ })[0]);
    expect(byMethod("DELETE").length).toBe(0);
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Șterge înregistrarea" }));
    await waitFor(() => expect(byMethod("DELETE").length).toBe(1));
    expect(byMethod("DELETE")[0].url).toBe("/api/superadmin/billing/invoices/i2");
  });

  it("marks an invoice as paid with the chosen date and method", async () => {
    const { default: Page } = await import("../[orgId]/OrgBillingNew");
    render(createElement(Page));
    await screen.findByRole("heading", { name: "Velaro Shop SRL" });
    fireEvent.click(screen.getAllByRole("button", { name: /Marchează achitată/ })[0]);
    fireEvent.change(screen.getAllByLabelText("Metoda de plată")[0], { target: { value: "Card" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Confirmă" })[0]);
    await waitFor(() => expect(byMethod("PATCH").length).toBe(1));
    expect(byMethod("PATCH")[0]).toMatchObject({ url: "/api/superadmin/billing/invoices/i1", body: { action: "pay", paid_at: TODAY, paid_method: "Card" } });
  });

  it("resending the invoice email asks first", async () => {
    const { default: Page } = await import("../[orgId]/OrgBillingNew");
    render(createElement(Page));
    await screen.findByRole("heading", { name: "Velaro Shop SRL" });
    fireEvent.click(screen.getAllByRole("button", { name: /Trimite email/ })[0]);
    expect(byMethod("POST").length).toBe(0);
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Trimite emailul" }));
    await waitFor(() => expect(byMethod("POST").length).toBe(1));
    expect(byMethod("POST")[0].url).toBe("/api/superadmin/billing/invoices/i1/email");
  });

  it("issues a SmartBill invoice only after the confirmation dialog", async () => {
    handlers["GET /api/superadmin/billing/org1/issue"] = () => ({
      configured: true, missing: [], series: "EMS", nextNumber: 8, seriesError: null, warnings: [],
      client: { name: "Velaro Shop SRL", cui: "25011510", isVatPayer: true, address: "", city: "", county: "" },
      product: { code: "ems-pro", name: "Abonament EMS PRO", unit: "luna" }, emailTo: ["a@b.ro"],
      defaults: { issue_date: TODAY, period_start: "2026-12-01", period_end: "2026-12-31", amount: 650, due_date: "2027-01-08", currency: "RON" },
    });
    handlers["POST /api/superadmin/billing/org1/issue"] = () => ({ invoice: { series: "EMS", number: "0008" }, email: { ok: true } });
    const { default: Page } = await import("../[orgId]/OrgBillingNew");
    render(createElement(Page));
    await screen.findByRole("heading", { name: "Velaro Shop SRL" });
    fireEvent.click(screen.getByRole("button", { name: "Emite factura în SmartBill" }));
    await screen.findByText(/următorul număr/);
    fireEvent.click(screen.getByRole("button", { name: "Emite factura" }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog.textContent).toContain("EMS0008");
    expect(dialog.textContent).toContain("650 RON");
    expect(byMethod("POST").length).toBe(0);
    fireEvent.click(within(dialog).getByRole("button", { name: "Emite factura" }));
    await waitFor(() => expect(byMethod("POST").length).toBe(1));
    expect(byMethod("POST")[0].body).toMatchObject({ issue_date: TODAY, period_start: "2026-12-01", period_end: "2026-12-31", amount: 650, send_email: true });
    await screen.findByText(/Factura EMS0008 a fost emisă în SmartBill/);
  });

  it("redirects anyone who is not a superadmin owner", async () => {
    sess.superOrg = false;
    const { default: Page } = await import("../[orgId]/OrgBillingNew");
    const { container } = render(createElement(Page));
    expect(container.textContent).toBe("");
    expect(nav.replace).toHaveBeenCalledWith("/admin/orders");
    expect(calls.length).toBe(0);
  });
});

describe("BillingListNew", () => {
  const list = () => ({
    needsMigration: false,
    summary: { overdueCount: 1, overdueSum: 650, outstandingSum: 1150, paidThisMonth: 650, recurring: 1300 },
    organizations: [
      { id: "a", name: "Velaro Shop SRL", isActive: true, isPending: false, invoicePlan: "pro", hasBilling: true, billingEnabled: true, paused: false, freeUntil: null, currency: "RON", price: 650, discountPercent: 0, nextInvoiceDate: "2026-12-31", lastInvoice: { series: "EMS", number: "0007", amount: 650, currency: "RON", issuedAt: "2026-11-30", status: "issued" }, paymentState: "overdue", overdueDays: 9, daysToDue: null, outstanding: 650 },
      { id: "b", name: "Fit Store SRL", isActive: true, isPending: false, invoicePlan: "ultra", hasBilling: true, billingEnabled: true, paused: false, freeUntil: null, currency: "RON", price: 1200, discountPercent: 10, nextInvoiceDate: null, lastInvoice: null, paymentState: "ok", overdueDays: 0, daysToDue: null, outstanding: 0 },
    ],
  });

  it("lists organizations, filters by overdue and by name, and opens an organization", async () => {
    handlers["GET /api/superadmin/billing"] = () => list();
    const { default: Page } = await import("../BillingListNew");
    render(createElement(Page));
    expect((await screen.findAllByText("Velaro Shop SRL")).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Fit Store SRL").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Restantă 9 zile/).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: /Doar restante/ }));
    expect(screen.queryAllByText("Fit Store SRL").length).toBe(0);
    fireEvent.click(screen.getByRole("button", { name: /Doar restante/ }));
    fireEvent.change(screen.getByLabelText("Caută organizație"), { target: { value: "fit" } });
    expect(screen.queryAllByText("Velaro Shop SRL").length).toBe(0);
    expect(screen.getAllByText("Fit Store SRL").length).toBeGreaterThan(0);

    fireEvent.click(screen.getAllByText("Fit Store SRL")[0].closest("tr") as HTMLElement);
    expect(nav.push).toHaveBeenCalledWith("/admin/superadmin/billing/b");
  });

  it("shows the migration notice", async () => {
    handlers["GET /api/superadmin/billing"] = () => ({ needsMigration: true, organizations: [], summary: null });
    const { default: Page } = await import("../BillingListNew");
    render(createElement(Page));
    await screen.findByText(/migrarea 110/);
  });
});
