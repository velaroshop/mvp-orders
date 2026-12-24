// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";

const nav = { replace: vi.fn(), push: vi.fn() };
const sess = { role: "owner", superOrg: true };

vi.mock("next/navigation", () => ({ useRouter: () => nav }));
vi.mock("next/image", () => ({ default: (p: { alt: string }) => createElement("img", { alt: p.alt }) }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated", data: { user: { activeRole: sess.role, isSuperadminOrg: sess.superOrg } } }) }));

beforeEach(() => { nav.replace.mockClear(); sess.role = "owner"; sess.superOrg = true; Element.prototype.scrollTo = vi.fn(); window.scrollTo = vi.fn() as never; });
afterEach(() => cleanup());

describe("TutorialNew", () => {
  it("shows the first section with its lessons open", async () => {
    const { default: Page } = await import("../TutorialNew");
    render(createElement(Page));
    expect(screen.getByRole("heading", { name: "Ce este această aplicație?" })).toBeTruthy();
    expect(screen.getByText("Prezentare generală")).toBeTruthy();
    expect(screen.getByText(/sistem complet de gestionare a comenzilor/)).toBeTruthy();
  });

  it("opens a section from the contents and goes forward and back", async () => {
    const { default: Page } = await import("../TutorialNew");
    render(createElement(Page));
    fireEvent.click(screen.getAllByRole("button", { name: /Setup inițial/ })[0]);
    fireEvent.click(screen.getAllByRole("button", { name: "1.1 Configurarea Magazinului" })[0]);
    expect(screen.getByRole("heading", { name: "1.1 Configurarea Magazinului" })).toBeTruthy();
    expect(screen.getByText(/Crearea primului magazin/)).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: /1.2 Conectarea cu WMS-ul/ }).at(-1)!); // the "next" link under the article
    expect(screen.getByRole("heading", { name: "1.2 Conectarea cu WMS-ul (Helpship)" })).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: /1.1 Configurarea Magazinului/ }).at(-1)!); // the "previous" link
    expect(screen.getByRole("heading", { name: "1.1 Configurarea Magazinului" })).toBeTruthy();
  });

  it("collapses and reopens a lesson", async () => {
    const { default: Page } = await import("../TutorialNew");
    render(createElement(Page));
    const lesson = screen.getByRole("button", { name: /Prezentare generală/ });
    expect(screen.queryByText(/sistem complet de gestionare/)).toBeTruthy();
    fireEvent.click(lesson);
    expect(screen.queryByText(/sistem complet de gestionare/)).toBeNull();
    fireEvent.click(lesson);
    expect(screen.queryByText(/sistem complet de gestionare/)).toBeTruthy();
  });

  it("searches lesson titles and jumps to the result", async () => {
    const { default: Page } = await import("../TutorialNew");
    render(createElement(Page));
    fireEvent.change(screen.getAllByLabelText("Caută în tutorial")[0], { target: { value: "TVA" } });
    const hit = screen.getAllByRole("button", { name: /Setarea TVA-ului/ })[0];
    fireEvent.click(hit);
    expect(screen.getByRole("heading", { name: "1.2 Conectarea cu WMS-ul (Helpship)" })).toBeTruthy();
    fireEvent.change(screen.getAllByLabelText("Caută în tutorial")[0], { target: { value: "zzzz" } });
    expect(screen.getAllByText("Niciun rezultat").length).toBeGreaterThan(0);
  });

  it("opens the contents panel on phones", async () => {
    const { default: Page } = await import("../TutorialNew");
    render(createElement(Page));
    fireEvent.click(screen.getByRole("button", { name: /Cuprins/ }));
    const dialog = screen.getByRole("dialog", { name: "Cuprins" });
    fireEvent.click(within(dialog).getByRole("button", { name: /Catalog/ }));
    fireEvent.click(within(dialog).getByRole("button", { name: "2.1 Crearea Produselor" }));
    expect(screen.queryByRole("dialog", { name: "Cuprins" })).toBeNull();
    expect(screen.getByRole("heading", { name: "2.1 Crearea Produselor" })).toBeTruthy();
  });

  it("redirects anyone who is not a superadmin owner", async () => {
    sess.superOrg = false;
    const { default: Page } = await import("../TutorialNew");
    const { container } = render(createElement(Page));
    expect(container.textContent).toBe("");
    expect(nav.replace).toHaveBeenCalledWith("/admin/orders");
  });
});

describe("Tutorial content is shared by both interfaces", () => {
  it("the classic page still renders the same content", async () => {
    const { default: Classic } = await import("../TutorialClassic");
    render(createElement(Classic));
    expect(screen.getByText("Ce este această aplicație?", { selector: "h1" })).toBeTruthy();
    expect(screen.getByText(/sistem complet de gestionare a comenzilor/)).toBeTruthy();
  });
});
