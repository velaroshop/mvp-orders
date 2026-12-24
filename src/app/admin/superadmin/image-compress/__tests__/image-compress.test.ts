// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const nav = { replace: vi.fn() };
const sess = { user: true };
vi.mock("next/navigation", () => ({ useRouter: () => nav }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated", data: sess.user ? { user: { activeRole: "owner" } } : null }) }));

type Sent = Record<string, string>;
let sent: Sent[] = [];

beforeEach(() => {
  sent = []; nav.replace.mockClear(); sess.user = true;
  (URL as unknown as { createObjectURL: unknown }).createObjectURL = vi.fn(() => "blob:x");
  (URL as unknown as { revokeObjectURL: unknown }).revokeObjectURL = vi.fn();
  vi.stubGlobal("fetch", vi.fn(async (_url: string, init?: RequestInit) => {
    const fd = init?.body as FormData;
    const entry: Sent = {};
    fd.forEach((v, k) => { entry[k] = v instanceof File ? `file:${v.name}` : String(v); });
    sent.push(entry);
    if ((entry.file || entry.url || "").includes("bad")) return { ok: false, json: async () => ({ error: "Fișier invalid" }), headers: { get: () => null }, blob: async () => new Blob() };
    const h: Record<string, string> = { "X-Compressed-Size": "400", "X-Original-Size": "1000", "X-Is-Animated": entry.file?.includes("anim") ? "true" : "false", "X-Pages": "12" };
    return { ok: true, json: async () => ({}), headers: { get: (k: string) => h[k] ?? null }, blob: async () => new Blob(["x"]) };
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

function pick(container: HTMLElement, names: string[]) {
  const input = container.querySelector('input[type="file"]') as HTMLInputElement;
  const files = names.map((n) => new File(["abc"], n));
  Object.defineProperty(input, "files", { value: files, configurable: true });
  fireEvent.change(input);
}

async function scenario(mod: string) {
  sent = [];
  const { default: Page } = await import(mod);
  const { container } = render(createElement(Page));
  pick(container, ["a.png", "notes.txt", "anim.webp", "bad.jpg"]);
  const urlInput = container.querySelector('input[type="url"]') as HTMLInputElement;
  fireEvent.change(urlInput, { target: { value: "nu-e-url" } });
  fireEvent.click(screen.getByRole("button", { name: "Adaugă" }));
  const errs = [screen.getByText("URL invalid").textContent];
  fireEvent.change(urlInput, { target: { value: "https://x.ro/img/poza.jpg?v=1" } });
  fireEvent.click(screen.getByRole("button", { name: "Adaugă" }));
  fireEvent.change(urlInput, { target: { value: "https://x.ro/img/poza.jpg?v=1" } });
  fireEvent.click(screen.getByRole("button", { name: "Adaugă" }));
  errs.push(screen.getByText("URL deja adăugat").textContent);
  const ranges = container.querySelectorAll('input[type="range"]');
  fireEvent.change(ranges[0], { target: { value: "55" } });
  fireEvent.change(ranges[1], { target: { value: "6" } });
  fireEvent.click(screen.getByRole("button", { name: /Comprimă 4 element/ }));
  await waitFor(() => expect(sent.length).toBe(4));
  await screen.findByText("Fișier invalid", { exact: false });
  const shown = { err: container.textContent?.includes("bad.jpg") ?? false, results: container.querySelectorAll("img").length, total: container.textContent?.includes("Economie totală: 60%") ?? false };
  return { sent: sent.map((s) => ({ ...s })), errs, shown };
}

describe("Image converter", () => {
  it("new page: queues files and links, rejects bad links, sends each item with the chosen settings", async () => {
    const r = await scenario("../ImageCompressNew");
    expect(r.errs).toEqual(["URL invalid", "URL deja adăugat"]);
    expect(r.sent).toEqual([
      { quality: "55", effort: "6", file: "file:a.png" },
      { quality: "55", effort: "6", file: "file:anim.webp" },
      { quality: "55", effort: "6", file: "file:bad.jpg" },
      { quality: "55", effort: "6", url: "https://x.ro/img/poza.jpg?v=1" },
    ]);
    expect(r.shown.err).toBe(true);
    expect(r.shown.results).toBe(3);
    expect(r.shown.total).toBe(true);
  });

  it("new page sends exactly the same requests and shows the same results as the classic page", async () => {
    const classic = await scenario("../ImageCompressClassic");
    cleanup();
    const fresh = await scenario("../ImageCompressNew");
    expect(fresh).toEqual(classic);
  });

  it("redirects when there is no session", async () => {
    sess.user = false;
    const { default: Page } = await import("../ImageCompressNew");
    const { container } = render(createElement(Page));
    expect(container.textContent).toBe("");
    expect(nav.replace).toHaveBeenCalledWith("/admin/orders");
  });
});
