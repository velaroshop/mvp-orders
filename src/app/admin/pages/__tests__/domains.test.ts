// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

type Req = [string, string, unknown];
let reqs: Req[] = [];

const base = { verified_at: null, root_redirect: null, favicon_url: null, pages_total: 0, pages_published: 0 };
const domains = () => [
  { ...base, id: "d1", hostname: "a.ro", status: "pending", vercel_added: false, record: { name: "_velaro-verify.a", value: "tok-a" } },
  { ...base, id: "d2", hostname: "b.ro", status: "verified", vercel_added: false, record: { name: "x", value: "y" } },
  { ...base, id: "d3", hostname: "c.ro", status: "verified", vercel_added: true, record: { name: "x", value: "y" } },
  { ...base, id: "d4", hostname: "d.ro", status: "active", vercel_added: true, favicon_url: "https://x/f.png", pages_total: 1, pages_published: 1, record: { name: "x", value: "y" } },
];

beforeEach(() => {
  reqs = [];
  vi.stubGlobal("confirm", vi.fn(() => true));
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method || "GET";
    const body = init?.body instanceof FormData ? "formdata" : init?.body ? JSON.parse(init.body as string) : undefined;
    reqs.push([method, url, body]);
    const ok = (json: unknown) => ({ ok: true, json: async () => json });
    if (url === "/api/domains" && method === "GET") return ok({ domains: domains(), limit: 5 });
    if (url === "/api/domains" && method === "POST") return ok({ domain: { ...base, id: "d5", hostname: body.hostname, status: "pending", vercel_added: false, record: { name: "n", value: "v" } } });
    if (url.endsWith("/verify")) return ok({ verified: true, status: "verified" });
    if (url.endsWith("/connect")) return ok({ dns: { type: "CNAME", name: "b", value: "cname.vercel-dns.com" }, vercelChallenge: null });
    if (url.endsWith("/status")) return ok({ dns: { type: "CNAME", name: "c", value: "cname.vercel-dns.com" }, vercelChallenge: null, active: false });
    if (url.endsWith("/favicon")) return ok({ faviconUrl: "https://x/new.png" });
    if (url.endsWith("/redirects") && method === "GET") return ok({ redirects: [{ id: "r1", from_path: "/old", to_url: "/new", status_code: 301 }] });
    if (/\/api\/domains\/d4$/.test(url) && method === "PUT") return ok({ rootRedirect: body.rootRedirect });
    return ok({});
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const seen = (re: RegExp, method?: string) => reqs.some((r) => re.test(r[1]) && (!method || r[0] === method));

async function scenario(mod: string) {
  reqs = [];
  const { default: Page } = await import(mod);
  const { container } = render(createElement(Page));
  await screen.findByText("a.ro");
  await waitFor(() => expect(seen(/\/d3\/status$/, "POST")).toBe(true));

  // add a domain
  fireEvent.change(screen.getByPlaceholderText("comanda.firma.ro"), { target: { value: "nou.ro" } });
  fireEvent.click(screen.getByRole("button", { name: "Adaugă domeniu" }));
  await waitFor(() => expect(seen(/^\/api\/domains$/, "POST")).toBe(true));
  await screen.findByText("nou.ro");

  // verify the first pending one
  fireEvent.click(screen.getAllByRole("button", { name: "Verifică" })[0]);
  await waitFor(() => expect(seen(/\/d1\/verify$/, "POST")).toBe(true));

  // connect b.ro
  fireEvent.click(screen.getAllByRole("button", { name: "Conectează la server" })[0]);
  await waitFor(() => expect(seen(/\/connect$/, "POST")).toBe(true));

  // re-check the connection of c.ro
  fireEvent.click(screen.getAllByRole("button", { name: "Verifică conexiunea" }).at(-1)!);
  await waitFor(() => expect(reqs.filter((r) => r[1].endsWith("/status") && r[0] === "POST").length).toBeGreaterThanOrEqual(2));
  await screen.findByText(/Încă nu e gata/);

  // favicon upload on the active domain
  const files = container.ownerDocument.querySelectorAll<HTMLInputElement>("input[type=file]");
  fireEvent.change(files[files.length - 1], { target: { files: [new File(["x"], "f.png", { type: "image/png" })] } });
  await waitFor(() => expect(seen(/favicon$/, "POST")).toBe(true));

  // redirects of the active domain
  fireEvent.click(screen.getAllByRole("button", { name: /Redirecturi/ }).at(-1)!);
  await screen.findByText("/old");
  fireEvent.change(screen.getByPlaceholderText(/products\/slimgel/), { target: { value: "/a" } });
  fireEvent.change(screen.getByPlaceholderText(/\/slimgel, \/\*/), { target: { value: "/b" } });
  fireEvent.click(screen.getByRole("button", { name: "Adaugă" }));
  await waitFor(() => expect(reqs.filter((r) => r[1].endsWith("/d4/redirects") && r[0] === "POST").length).toBe(1));
  fireEvent.click(screen.getByRole("button", { name: "Adaugă redirecturile Shopify uzuale" }));
  await waitFor(() => expect(reqs.filter((r) => r[1].endsWith("/d4/redirects") && r[0] === "POST").length).toBe(2));
  fireEvent.change(screen.getByDisplayValue("301 permanent") as HTMLSelectElement, { target: { value: "308" } });
  await waitFor(() => expect(seen(/redirects\/r1$/, "PUT")).toBe(true));
  const row = screen.getByText("/old").closest("tr,li") as HTMLElement;
  fireEvent.click(within(row).getByRole("button", { name: "Șterge" }));
  await waitFor(() => expect(seen(/redirects\/r1$/, "DELETE")).toBe(true));

  // root redirect
  const roots = screen.getAllByPlaceholderText("https://reduxio.ro");
  fireEvent.change(roots[roots.length - 1], { target: { value: "https://reduxio.ro" } });
  const saves = screen.getAllByRole("button", { name: "Salvează" });
  fireEvent.click(saves[saves.length - 1]);
  await waitFor(() => expect(seen(/\/d4$/, "PUT")).toBe(true));

  // delete the first domain
  fireEvent.click(screen.getAllByRole("button", { name: "Șterge" })[0]);
  await waitFor(() => expect(seen(/\/d1$/, "DELETE")).toBe(true));

  return reqs.filter((r) => r[0] !== "GET" || r[1].endsWith("/redirects"));
}

describe("Domains", () => {
  it("new page sends the same requests as the classic one", async () => {
    const a = await scenario("../domains/DomainsClassic");
    cleanup();
    const b = await scenario("../domains/DomainsNew");
    expect(b).toEqual(a);
    expect(b.map((r) => `${r[0]} ${r[1]}`)).toEqual(expect.arrayContaining([
      "POST /api/domains", "POST /api/domains/d1/verify", "DELETE /api/domains/d1", "PUT /api/domains/d4",
      "DELETE /api/domains/d4/redirects/r1", "PUT /api/domains/d4/redirects/r1",
    ]));
  });
});
