// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement, Suspense } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("next/link", () => ({ default: (p: { href: string; children?: unknown; className?: string }) => createElement("a", { href: p.href, className: p.className }, p.children as never) }));

const refund = (id: string, o: Record<string, unknown> = {}) => ({ id, ticket_number: `RET-2026-000${id}`, full_name: `Client ${id}`, email: `c${id}@x.ro`, phone: "0722000111", order_number: "RDX-1", product_name: "SlimGel", motive: "Produs defect", description: "Nu merge", status: "new", admin_notes: "notă veche", resolved_by: null, resolved_at: null, ip_address: "1.2.3.4", created_at: "2026-12-20T10:00:00Z", updated_at: "2026-12-21T10:00:00Z", ...o });
type Req = [string, string, unknown];
let reqs: Req[] = [];
beforeEach(() => {
  reqs = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method || "GET";
    const body = init?.body ? JSON.parse(init.body as string) : undefined;
    reqs.push([method, url, body]);
    if (url.startsWith("/api/refunds?")) return { ok: true, json: async () => ({ refunds: [refund("1"), refund("2", { status: "in_progress" }), refund("3", { status: "completed" })] }) };
    if (url.startsWith("/api/refunds/") && method === "GET") return { ok: true, json: async () => ({ refund: refund("1") }) };
    if (url.startsWith("/api/refunds/") && method === "PATCH") return { ok: true, json: async () => ({ refund: refund("1", body.status ? { status: body.status } : { admin_notes: body.admin_notes }) }) };
    return { ok: true, json: async () => ({}) };
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("Refunds list (new)", () => {
  it("shows tabs with the new-requests count, the primary action per status and the details link", async () => {
    const { default: Page } = await import("../RefundsListNew");
    const { container } = render(createElement(Page));
    await screen.findAllByText("Client 1");
    expect(container.textContent).toContain("Noi1");
    expect(screen.getAllByRole("button", { name: "Preia cererea" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: "Finalizează" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: "Detalii" })[0].getAttribute("href")).toBe("/admin/refunds/1");
  });

  it("filters, searches and changes status with the same requests as the classic page", async () => {
    const run = async (mod: string, takeName: RegExp, finishName: RegExp) => {
      reqs = [];
      const { default: Page } = await import(mod);
      render(createElement(Page));
      await screen.findAllByText("Client 1");
      fireEvent.click(screen.getByRole("button", { name: /^Finalizate/ }));
      await waitFor(() => expect(reqs.length).toBe(2));
      fireEvent.click(screen.getByRole("button", { name: /^Toate/ }));
      await waitFor(() => expect(reqs.length).toBe(3));
      fireEvent.change(screen.getByPlaceholderText(/Caută după nume/), { target: { value: "maria" } });
      fireEvent.click(screen.getByRole("button", { name: "Caută" }));
      await waitFor(() => expect(reqs.length).toBe(4));
      fireEvent.click(screen.getAllByRole("button", { name: takeName }).at(-1)!);
      await waitFor(() => expect(reqs.filter((r) => r[0] === "PATCH").length).toBe(1));
      fireEvent.click(screen.getAllByRole("button", { name: finishName })[0]);
      await waitFor(() => expect(reqs.filter((r) => r[0] === "PATCH").length).toBe(2));
      const out = reqs.map((r) => [...r]);
      cleanup();
      return out;
    };
    const classic = await run("../RefundsListClassic", /^În lucru$/, /^Finalizează$/);
    const fresh = await run("../RefundsListNew", /^Preia cererea$/, /^Finalizează$/);
    expect(fresh.filter((r) => r[0] === "PATCH" || String(r[1]).includes("?"))).toEqual(classic.filter((r) => r[0] === "PATCH" || String(r[1]).includes("?")));
    expect(classic[1][1]).toBe("/api/refunds?status=completed");
    expect(classic[3][1]).toBe("/api/refunds?search=maria");
    expect(classic.filter((r) => r[0] === "PATCH")).toEqual([["PATCH", "/api/refunds/1", { status: "in_progress" }], ["PATCH", "/api/refunds/2", { status: "completed" }]]);
  });
});

describe("Refund detail (new)", () => {
  const mount = async (mod: string) => {
    const { default: Page } = await import(mod);
    // A promise React can read at once (status/value are what React itself sets on resolved promises), so `use(params)` does not suspend
    const value = { id: "1" };
    const params = Object.assign(Promise.resolve(value), { status: "fulfilled", value });
    const view = render(createElement(Suspense, { fallback: "…" }, createElement(Page, { params })));
    await act(async () => { await params; });
    return view;
  };

  it("shows the request, the steps and the contact links", async () => {
    const { container } = await mount("../[id]/RefundDetailNew");
    await screen.findByText("Date client");
    expect(container.textContent).toContain("RET-2026-0001");
    expect(container.querySelector('a[href="mailto:c1@x.ro"]')).toBeTruthy();
    expect(container.querySelector('a[href="tel:0722000111"]')).toBeTruthy();
    expect(screen.getByRole("button", { name: "Preia cererea" })).toBeTruthy();
    expect(container.textContent).toContain("IP: 1.2.3.4");
  });

  it("changes status and saves notes with the same requests as the classic page", async () => {
    const run = async (mod: string, take: RegExp, cancelBack = false) => {
      reqs = [];
      await mount(mod);
      await screen.findByText("Date client");
      fireEvent.click(screen.getByRole("button", { name: take }));
      await waitFor(() => expect(reqs.filter((r) => r[0] === "PATCH").length).toBe(1));
      fireEvent.change(screen.getByPlaceholderText("Adaugă note interne..."), { target: { value: "Am sunat clientul" } });
      fireEvent.click(screen.getByRole("button", { name: "Salvează notele" }));
      await waitFor(() => expect(reqs.filter((r) => r[0] === "PATCH").length).toBe(2));
      await screen.findByText("Notele au fost salvate.");
      void cancelBack;
      const out = reqs.map((r) => [...r]);
      cleanup();
      return out;
    };
    const classic = await run("../[id]/RefundDetailClassic", /În lucru/);
    const fresh = await run("../[id]/RefundDetailNew", /Preia cererea/);
    expect(fresh).toEqual(classic);
    expect(classic.filter((r) => r[0] === "PATCH")).toEqual([["PATCH", "/api/refunds/1", { status: "in_progress" }], ["PATCH", "/api/refunds/1", { admin_notes: "Am sunat clientul" }]]);
  });
});
