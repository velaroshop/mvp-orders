// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

// The new Billing page must send exactly the same requests as the classic one. Both are driven through the same scenario.
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }), useParams: () => ({ orgId: "org1" }) }));
vi.mock("next/link", () => ({ default: (p: { href: string; children?: unknown }) => createElement("a", { href: p.href }, p.children as never) }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated", data: { user: { activeRole: "owner", isSuperadminOrg: true } } }) }));

const TODAY = "2026-12-24";
const detail = () => ({
  organization: { id: "org1", name: "Velaro Shop SRL", plan: "pro", isActive: true, isPending: false, createdAt: "2026-03-05T10:00:00Z" },
  billing: { company_name: "Velaro Shop SRL", cui: "25011510", is_vat_payer: true, address: "Str. Fabricii 21", city: "București", county: "București", postal_code: "010101", billing_email: "a@b.ro, c@d.ro", contact_name: "Ana", contact_phone: "0722", invoice_plan: "ultra", monthly_price: 650.5, discount_percent: 10, vat_rate: 19, currency: "EUR", billing_enabled: true, paused: true, billing_timing: "start", billing_start_date: "2026-01-10", billing_day: 15, free_until: "2027-02-01", notes: "n" },
  invoices: [
    { id: "i1", series: "EMS", number: "0007", period_start: "2026-11-01", period_end: "2026-11-30", amount: 650, currency: "RON", issued_at: "2026-11-30", due_date: "2026-12-15", status: "issued", paid_at: null, paid_method: null, source: "smartbill", external_id: "x", emailed_at: null, note: null },
    { id: "i2", series: "EMS", number: "0003", period_start: null, period_end: null, amount: 500, currency: "RON", issued_at: "2026-10-30", due_date: "2026-11-14", status: "issued", paid_at: null, paid_method: null, source: "manual", external_id: null, emailed_at: null, note: "test" },
  ],
  saved: true, today: TODAY,
});
const issue = () => ({ configured: true, missing: [], series: "EMS", nextNumber: 8, seriesError: null, warnings: [], client: { name: "V", cui: "1", isVatPayer: true, address: "", city: "", county: "" }, product: { code: "c", name: "n", unit: "luna" }, emailTo: ["a@b.ro"], defaults: { issue_date: TODAY, period_start: "2026-12-01", period_end: "2026-12-31", amount: 650, due_date: "x", currency: "RON" } });

type Req = [string, string, unknown];
let reqs: Req[] = [];
beforeEach(() => {
  reqs = [];
  vi.stubGlobal("confirm", () => true);
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method || "GET";
    reqs.push([method, url, init?.body ? JSON.parse(init.body as string) : undefined]);
    const payload = url === "/api/superadmin/billing/org1" && method === "GET" ? detail() : url.endsWith("/issue") && method === "GET" ? issue() : url.endsWith("/issue") ? { invoice: { series: "EMS", number: "0008" } } : {};
    return { ok: true, json: async () => payload };
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

async function scenario(mod: string) {
  const { default: Page } = await import(mod);
  const { container } = render(createElement(Page));
  await screen.findByText("Velaro Shop SRL", { selector: "h1" });
  // save without touching anything
  fireEvent.click(screen.getAllByRole("button", { name: /^Salvează$|^Se salvează/ })[0]);
  await waitFor(() => expect(reqs.filter((r) => r[0] === "PUT").length).toBe(1));
  // pay, cancel, delete, email
  fireEvent.click(screen.getAllByRole("button", { name: /Marchează achitată/ })[0]);
  const dateInputs = Array.from(container.querySelectorAll('input[type="date"]'));
  expect(dateInputs.length).toBeGreaterThan(0);
  fireEvent.click(screen.getAllByRole("button", { name: "Confirmă" })[0]);
  await waitFor(() => expect(reqs.filter((r) => r[0] === "PATCH").length).toBe(1));
  const pickConfirm = async (name: RegExp | string) => {
    const dialog = screen.queryByRole("dialog");
    if (dialog) fireEvent.click(within(dialog).getByRole("button", { name }));
  };
  fireEvent.click(screen.getAllByRole("button", { name: "Anulează" })[0]); await pickConfirm("Anulează factura");
  fireEvent.click(screen.getAllByRole("button", { name: /Șterge/ })[0]); await pickConfirm("Șterge înregistrarea");
  fireEvent.click(screen.getAllByRole("button", { name: /Trimite email/ })[0]); await pickConfirm("Trimite emailul");
  // issue in SmartBill
  fireEvent.click(screen.getByRole("button", { name: "Emite factura în SmartBill" }));
  await screen.findByText(/următorul număr/);
  fireEvent.click(screen.getByRole("button", { name: "Emite factura" })); await pickConfirm("Emite factura");
  await waitFor(() => expect(reqs.filter((r) => r[0] === "POST" && r[1].endsWith("/issue")).length).toBe(1));
  await waitFor(() => expect(reqs.filter((r) => r[0] === "DELETE").length).toBe(1));
  await waitFor(() => expect(reqs.filter((r) => r[1].endsWith("/email")).length).toBe(1));
  return reqs.filter((r) => r[0] !== "GET");
}

describe("Billing: new page sends the same requests as the classic one", () => {
  it("same writes for the same clicks", async () => {
    const classic = await scenario("../[orgId]/OrgBillingClassic");
    cleanup(); reqs = [];
    const fresh = await scenario("../[orgId]/OrgBillingNew");
    expect(fresh).toEqual(classic);
    expect(classic.length).toBeGreaterThanOrEqual(6);
  });
});
