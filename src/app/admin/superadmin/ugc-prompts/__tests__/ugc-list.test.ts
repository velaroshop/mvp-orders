// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const nav = { replace: vi.fn() };
const sess = { superOrg: true };
vi.mock("next/navigation", () => ({ useRouter: () => nav }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated", data: { user: { activeRole: "owner", isSuperadminOrg: sess.superOrg } } }) }));
// The editor and the options manager are shared, unchanged components; here only the list page is under test
vi.mock("../ProjectEditor", () => ({ default: (p: { projectId: string; onBack: () => void }) => createElement("div", null, createElement("span", null, `EDITOR ${p.projectId}`), createElement("button", { onClick: p.onBack }, "Înapoi")) }));
vi.mock("../CustomOptionsManager", () => ({ default: () => createElement("div", null, "OPTIONS") }));

type Req = [string, string, unknown];
let reqs: Req[] = [];
const projects = () => [
  { id: "p1", name: "SlimGel unghi 1", product_name: "SlimGel", updated_at: "2026-12-21T10:00:00Z" },
  { id: "p2", name: "Herbazen test", product_name: "", updated_at: "2026-12-18T10:00:00Z" },
];

beforeEach(() => {
  reqs = []; nav.replace.mockClear(); sess.superOrg = true;
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method || "GET";
    reqs.push([method, url, init?.body ? JSON.parse(init.body as string) : undefined]);
    const payload = url === "/api/superadmin/ugc/projects" && method === "GET" ? { projects: projects() } : url === "/api/superadmin/ugc/projects" ? { project: { id: "pNew" } } : url.endsWith("/options") ? { options: [] } : url.endsWith("/presets") ? { presets: [] } : {};
    return { ok: true, status: 200, json: async () => payload };
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const writes = () => reqs.filter((r) => r[0] !== "GET");

async function scenario(mod: string) {
  reqs = [];
  const { default: Page } = await import(mod);
  const { container } = render(createElement(Page));
  await screen.findByText("SlimGel unghi 1");
  fireEvent.change(container.querySelector('input[placeholder="Nume proiect"]') as HTMLInputElement, { target: { value: "Proiect X" } });
  fireEvent.change(container.querySelector('input[placeholder="Numele produsului"]') as HTMLInputElement, { target: { value: "Produs X" } });
  fireEvent.click(screen.getByRole("button", { name: /Creează/ }));
  await screen.findByText("EDITOR pNew");
  fireEvent.click(screen.getByRole("button", { name: "Înapoi" }));
  await screen.findByText("SlimGel unghi 1");
  fireEvent.click(screen.getAllByTitle("Duplică")[0]);
  await waitFor(() => expect(writes().some((r) => r[1].endsWith("/duplicate"))).toBe(true));
  fireEvent.click(screen.getAllByTitle("Șterge")[1]);
  const dialog = screen.queryByRole("dialog");
  if (dialog) fireEvent.click(within(dialog).getByRole("button", { name: "Șterge proiectul" }));
  await waitFor(() => expect(writes().some((r) => r[0] === "DELETE")).toBe(true));
  return writes();
}

describe("Generator UGC list (new)", () => {
  it("creates, opens, duplicates and deletes a project; delete asks first", async () => {
    const { default: Page } = await import("../UgcPromptsNew");
    render(createElement(Page));
    await screen.findByText("SlimGel unghi 1");
    fireEvent.click(screen.getAllByTitle("Șterge")[0]);
    const dialog = await screen.findByRole("dialog");
    expect(dialog.textContent).toContain("SlimGel unghi 1");
    expect(writes().length).toBe(0);
    fireEvent.click(within(dialog).getByRole("button", { name: "Renunță" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(writes().length).toBe(0);
    fireEvent.click(screen.getByText("SlimGel unghi 1"));
    await screen.findByText("EDITOR p1");
  });

  it("sends the same requests as the classic page", async () => {
    vi.stubGlobal("confirm", () => true);
    const classic = await scenario("../UgcPromptsClassic");
    cleanup();
    const fresh = await scenario("../UgcPromptsNew");
    expect(fresh).toEqual(classic);
    expect(classic[0]).toEqual(["POST", "/api/superadmin/ugc/projects", { name: "Proiect X", product_name: "Produs X" }]);
    expect(classic.length).toBe(3);
  });

  it("redirects anyone who is not a superadmin owner", async () => {
    sess.superOrg = false;
    const { default: Page } = await import("../UgcPromptsNew");
    const { container } = render(createElement(Page));
    expect(container.textContent).toBe("");
    expect(nav.replace).toHaveBeenCalledWith("/admin/orders");
  });
});
