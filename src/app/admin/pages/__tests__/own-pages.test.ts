// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

type Req = [string, string, unknown];
let reqs: Req[] = [];
const pageRows = () => [
  { id: "p1", slug: "slimgel", title: "SlimGel", status: "published", domain_id: "d1", updated_at: "2026-12-01T10:00:00Z" },
  { id: "p2", slug: "alta", title: "Alta", status: "draft", domain_id: "d1", updated_at: "2026-12-02T10:00:00Z" },
];
beforeEach(() => {
  reqs = []; push.mockReset();
  vi.stubGlobal("prompt", vi.fn(() => "copie-1"));
  vi.stubGlobal("confirm", vi.fn(() => true));
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method || "GET";
    reqs.push([method, url, init?.body ? JSON.parse(init.body as string) : undefined]);
    if (method === "GET") {
      if (url === "/api/own-pages") return { ok: true, json: async () => ({ pages: pageRows() }) };
      if (url === "/api/domains") return { ok: true, json: async () => ({ domains: [{ id: "d1", hostname: "comanda.ro", status: "verified" }] }) };
      if (url === "/api/page-footers") return { ok: true, json: async () => ({ footers: [{ id: "f1", name: "REDUXIO", is_default: true, usage: 2, updated_at: "x" }] }) };
      if (url === "/api/legal-pages") return { ok: true, json: async () => ({ pages: [{ id: "l1", slug: "termeni", title: "Termeni", status: "draft", updated_at: "2026-12-01T10:00:00Z" }] }) };
    }
    return { ok: true, json: async () => ({ page: { id: "new1" }, footer: { id: "new2" } }) };
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const writes = () => reqs.filter((r) => r[0] !== "GET");

async function ownPages(mod: string) {
  reqs = []; push.mockReset();
  const { default: Page } = await import(mod);
  render(createElement(Page));
  await screen.findByText("SlimGel");
  await waitFor(() => expect(screen.getByPlaceholderText("slimgel-2")).toBeTruthy());
  fireEvent.change(screen.getByPlaceholderText("SlimGel"), { target: { value: "Nou" } });
  fireEvent.change(screen.getByPlaceholderText("slimgel-2"), { target: { value: "NOU-1" } });
  fireEvent.click(screen.getByRole("button", { name: "Creează pagină" }));
  await waitFor(() => expect(writes().length).toBe(1));
  fireEvent.click(screen.getAllByLabelText("Duplică")[0]);
  await waitFor(() => expect(writes().length).toBe(2));
  fireEvent.click(screen.getAllByLabelText("Șterge")[1]);
  const input = screen.getByPlaceholderText("STERGE");
  const del = screen.getByRole("button", { name: "Șterge definitiv" }) as HTMLButtonElement;
  expect(del.disabled).toBe(true);
  fireEvent.change(input, { target: { value: "sterge" } });
  fireEvent.click(screen.getByRole("button", { name: "Șterge definitiv" }));
  await waitFor(() => expect(writes().length).toBe(3));
  return { w: writes(), nav: push.mock.calls };
}

async function simpleList(mod: string, actions: () => Promise<void>) {
  reqs = []; push.mockReset();
  const { default: Page } = await import(mod);
  render(createElement(Page));
  await actions();
  return { w: writes(), nav: push.mock.calls };
}

describe("Own pages family: new pages send the same requests as the classic ones", () => {
  it("own pages list", async () => {
    const a = await ownPages("../OwnPagesClassic"); cleanup();
    const b = await ownPages("../OwnPagesNew");
    expect(b).toEqual(a);
    expect(b.w.map((r) => r[0])).toEqual(["POST", "POST", "DELETE"]);
  });

  it("footers", async () => {
    const run = async () => {
      await screen.findByText("REDUXIO");
      fireEvent.change(screen.getByPlaceholderText("REDUXIO"), { target: { value: "NOU" } });
      fireEvent.click(screen.getByRole("button", { name: "Creează footer" }));
      await waitFor(() => expect(writes().length).toBe(1));
      fireEvent.click(screen.getByRole("button", { name: "Duplică" }));
      await waitFor(() => expect(writes().length).toBe(2));
      fireEvent.click(screen.getByRole("button", { name: "Șterge" }));
      await waitFor(() => expect(writes().length).toBe(3));
    };
    const a = await simpleList("../footers/FootersClassic", run); cleanup();
    const b = await simpleList("../footers/FootersNew", run);
    expect(b).toEqual(a);
  });

  it("legal pages", async () => {
    const run = async () => {
      await screen.findByText("Termeni");
      await waitFor(() => expect((screen.getByRole("button", { name: "Creează pagină legală" }) as HTMLButtonElement).disabled).toBe(false));
      fireEvent.change(screen.getByPlaceholderText("termeni-si-conditii"), { target: { value: "Retur" } });
      fireEvent.click(screen.getByRole("button", { name: "Creează pagină legală" }));
      await waitFor(() => expect(writes().length).toBe(1));
      fireEvent.click(screen.getByRole("button", { name: "Șterge" }));
      await waitFor(() => expect(writes().length).toBe(2));
    };
    const a = await simpleList("../legal/LegalClassic", run); cleanup();
    const b = await simpleList("../legal/LegalNew", run);
    expect(b).toEqual(a);
  });
});
