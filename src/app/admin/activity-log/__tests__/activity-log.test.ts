// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

let urls: string[] = [];
let empty = false;
const entry = (id: string, o: Record<string, unknown> = {}) => ({ id, user_email: "ana@firma.ro", entity_type: "product", entity_id: "abcdef1234567890", action: "update", changes: { price: { old: 100, new: 120 }, active: { old: false, new: true } }, metadata: { name: "SlimGel" }, created_at: "2026-12-22T10:30:00Z", ...o });

beforeEach(() => {
  urls = []; empty = false;
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    urls.push(url);
    return { ok: true, json: async () => (empty ? { logs: [], total: 0 } : { logs: [entry("e1"), entry("e2", { entity_type: "settings", action: "create", changes: {}, metadata: {} })], total: 95 }) };
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("Activity log (new)", () => {
  it("shows the entries and expands the old/new values of one", async () => {
    const { default: Page } = await import("../ActivityLogNew");
    const { container } = render(createElement(Page));
    await screen.findAllByText("SlimGel");
    expect(container.textContent).toContain("95 înregistrări");
    expect(container.textContent).toContain("Pagina 1 din 4");
    expect(container.textContent).toContain("Modificat");
    expect(container.textContent).toContain("abcdef12"); // entity without a name falls back to the id
    expect(screen.queryByText("Valoare veche")).toBeNull();
    fireEvent.click(screen.getAllByText("SlimGel")[0].closest("tr") as HTMLElement);
    expect(screen.getAllByText("Valoare veche").length).toBeGreaterThan(0);
    expect(container.textContent).toContain("100");
    expect(container.textContent).toContain("120");
    expect(container.textContent).toContain("Nu"); // false -> "Nu"
    expect(container.textContent).toContain("Da"); // true -> "Da"
  });

  it("requests the same pages and filters as the classic page", async () => {
    const run = async (mod: string) => {
      urls = [];
      const { default: Page } = await import(mod);
      const { container } = render(createElement(Page));
      await screen.findAllByText("SlimGel");
      fireEvent.click(screen.getByRole("button", { name: /Următor/ }));
      await waitFor(() => expect(urls.length).toBe(2));
      fireEvent.click(screen.getByRole("button", { name: /^»$|Ultima pagină/ }));
      await waitFor(() => expect(urls.length).toBe(3));
      fireEvent.change(container.querySelector("select") as HTMLSelectElement, { target: { value: "store" } });
      await waitFor(() => expect(urls.length).toBe(4));
      const out = [...urls];
      cleanup();
      return out;
    };
    const classic = await run("../ActivityLogClassic");
    const fresh = await run("../ActivityLogNew");
    expect(fresh).toEqual(classic);
    expect(classic).toEqual(["/api/activity-logs?page=1&limit=30", "/api/activity-logs?page=2&limit=30", "/api/activity-logs?page=4&limit=30", "/api/activity-logs?page=1&limit=30&entity_type=store"]);
  });

  it("shows a message when there is nothing", async () => {
    empty = true;
    const { default: Page } = await import("../ActivityLogNew");
    render(createElement(Page));
    await screen.findByText("Nu există înregistrări.");
  });
});
