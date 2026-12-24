// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated", data: { user: { activeRole: "owner" } } }) }));

const members = () => [
  { id: "m0", role: "owner", isActive: true, createdAt: "2025-03-01T10:00:00Z", user: { name: "Andrei Velaro", email: "andrei@velaro.ro" }, creator: null },
  { id: "m1", role: "admin", isActive: true, createdAt: "2026-01-10T10:00:00Z", user: { name: "Ana Pop", email: "ana@velaro.ro" }, creator: { email: "andrei@velaro.ro" } },
  { id: "m2", role: "store_manager", isActive: false, createdAt: "2026-02-10T10:00:00Z", user: { name: "Ion Rus", email: "ion@velaro.ro" }, creator: null },
];
type Req = [string, string, unknown];
let reqs: Req[] = [];
let failCreate = false;
beforeEach(() => {
  reqs = []; failCreate = false;
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method || "GET";
    reqs.push([method, url, init?.body ? JSON.parse(init.body as string) : undefined]);
    if (failCreate && method === "POST") return { ok: false, json: async () => ({ error: "Email deja folosit" }) };
    return { ok: true, json: async () => (method === "GET" ? { members: members() } : {}) };
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const writes = () => reqs.filter((r) => r[0] !== "GET");

async function scenario(mod: string) {
  reqs = [];
  const { default: Page } = await import(mod);
  const { container } = render(createElement(Page));
  await screen.findAllByText("Ana Pop");
  // add
  fireEvent.click(screen.getByRole("button", { name: /Adaugă utilizator/ }));
  fireEvent.change(screen.getByPlaceholderText("Ion Popescu"), { target: { value: "Maria Test" } });
  fireEvent.change(screen.getByPlaceholderText("utilizator@exemplu.com"), { target: { value: "maria@test.ro" } });
  fireEvent.change(screen.getByPlaceholderText("8–64 caractere"), { target: { value: "parola12345" } });
  fireEvent.change(container.ownerDocument.querySelector("select") as HTMLSelectElement, { target: { value: "admin" } });
  fireEvent.click(screen.getByRole("button", { name: "Creează utilizator" }));
  await waitFor(() => expect(writes().length).toBe(1));
  await waitFor(() => expect(reqs.filter((r) => r[0] === "GET").length).toBe(2));
  // edit (password left empty)
  fireEvent.click(screen.getAllByTitle("Editează")[0]);
  fireEvent.change(screen.getByPlaceholderText("Ion Popescu"), { target: { value: "Ana Popescu" } });
  fireEvent.click(screen.getByRole("button", { name: "Actualizează utilizator" }));
  await waitFor(() => expect(writes().length).toBe(2));
  await waitFor(() => expect(reqs.filter((r) => r[0] === "GET").length).toBe(3));
  // toggle active (Ana is active -> deactivate)
  fireEvent.click(screen.getAllByTitle("Dezactivează")[0]);
  await waitFor(() => expect(writes().length).toBe(3));
  await waitFor(() => expect(reqs.filter((r) => r[0] === "GET").length).toBe(4));
  // delete
  fireEvent.click(screen.getAllByTitle("Șterge")[0]);
  const dialog = screen.getByText(/Ești sigur că vrei să ștergi/).closest("div[class]") as HTMLElement;
  expect(dialog).toBeTruthy();
  fireEvent.click(screen.getAllByRole("button", { name: "Șterge utilizator" }).at(-1)!);
  await waitFor(() => expect(writes().length).toBe(4));
  return writes();
}

describe("Team (new)", () => {
  it("lists the members; the owner has no actions", async () => {
    const { default: Page } = await import("../TeamNew");
    const { container } = render(createElement(Page));
    await screen.findAllByText("Ana Pop");
    expect(container.textContent).toContain("3 membri");
    expect(container.textContent).toContain("Înregistrat singur");
    expect(container.textContent).toContain("Inactiv");
    expect(screen.getAllByTitle("Editează").length).toBe(4); // 2 non-owner members, table + mobile cards
    expect(screen.getAllByText("Owner").length).toBeGreaterThan(0);
  });

  it("keeps the dialog open and shows the error when creating fails", async () => {
    failCreate = true;
    const { default: Page } = await import("../TeamNew");
    render(createElement(Page));
    await screen.findAllByText("Ana Pop");
    fireEvent.click(screen.getByRole("button", { name: /Adaugă utilizator/ }));
    fireEvent.change(screen.getByPlaceholderText("Ion Popescu"), { target: { value: "X" } });
    fireEvent.change(screen.getByPlaceholderText("utilizator@exemplu.com"), { target: { value: "x@x.ro" } });
    fireEvent.change(screen.getByPlaceholderText("8–64 caractere"), { target: { value: "parola12345" } });
    fireEvent.click(screen.getByRole("button", { name: "Creează utilizator" }));
    await within(await screen.findByRole("dialog")).findByText("Email deja folosit");
  });

  it("sends the same requests as the classic page for add, edit, toggle and delete", async () => {
    const classic = await scenario("../TeamClassic");
    cleanup();
    const fresh = await scenario("../TeamNew");
    expect(fresh).toEqual(classic);
    expect(classic[0]).toEqual(["POST", "/api/team/members", { name: "Maria Test", email: "maria@test.ro", password: "parola12345", role: "admin" }]);
    expect(classic[1]).toEqual(["PUT", "/api/team/members/m1", { name: "Ana Popescu", email: "ana@velaro.ro", role: "admin" }]);
    expect(classic[2]).toEqual(["PUT", "/api/team/members/m1/toggle-active", { isActive: false }]);
    expect(classic[3]).toEqual(["DELETE", "/api/team/members/m1", undefined]);
  });
});
