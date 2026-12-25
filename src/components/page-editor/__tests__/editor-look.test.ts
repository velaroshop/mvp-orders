// @vitest-environment jsdom
/* eslint-disable react/no-children-prop */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import PageEditor from "../PageEditor";
import FooterEditor from "../FooterEditor";
import { UiVersionProvider } from "@/lib/ui-version-context";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ stores: [], footers: [] }) })));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const wrap = (version: "new" | "classic", child: React.ReactElement) => createElement(UiVersionProvider, { value: version, children: child });
const pageEditor = () =>
  createElement(PageEditor, {
    kind: "thank_you",
    initial: { title: "", background: "#0f172a", blocks: [] },
    onSave: async () => ({ ok: true as const }),
    backHref: "/admin/pages",
    backLabel: "Pagini proprii",
  });

describe("Editors keep working in both looks", () => {
  it("page editor: classic keeps the old classes, new gets the new ones", () => {
    const a = render(wrap("classic", pageEditor()));
    expect(a.container.innerHTML).toContain("bg-emerald-600");
    expect(a.container.innerHTML).not.toContain("bg-ui-");
    expect(screen.getByRole("button", { name: "Salvează" })).toBeTruthy();
    cleanup();
    const b = render(wrap("new", pageEditor()));
    expect(b.container.innerHTML).toContain("bg-ui-accent");
    expect(b.container.innerHTML).not.toContain("bg-emerald-600");
    expect(screen.getByRole("button", { name: "Salvează" })).toBeTruthy();
    expect(screen.getByText("Adaugă bloc")).toBeTruthy();
  });

  it("footer editor renders in both looks", () => {
    const footer = () => createElement(FooterEditor, { initial: { id: "f1", name: "REDUXIO", block: {}, is_default: true } });
    const a = render(wrap("classic", footer()));
    expect(a.container.innerHTML).toContain("bg-emerald-600");
    cleanup();
    const b = render(wrap("new", footer()));
    expect(b.container.innerHTML).toContain("bg-ui-accent");
    expect(screen.getByRole("button", { name: "Salvează" })).toBeTruthy();
  });

  it("new look: line icons instead of emoji, and blocks can be moved with the arrows", () => {
    const { container } = render(wrap("new", pageEditor()));
    const list = () => Array.from(container.querySelectorAll("ul li")).map((li) => li.textContent);
    const addButtons = () => Array.from(container.querySelectorAll("details button")) as HTMLElement[];
    fireEvent.click(addButtons()[0]);
    fireEvent.click(addButtons()[1]);
    expect(list().length).toBe(2);
    expect(container.querySelector("ul li svg")).toBeTruthy(); // line icon of the block
    expect(container.innerHTML).not.toContain("🗑");
    const before = list();
    // the second block is selected: moving it up swaps the two
    fireEvent.click(screen.getByRole("button", { name: "Mută în sus" }));
    expect(list()).toEqual([before[1], before[0]]);
    expect((screen.getByRole("button", { name: "Mută în sus" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("classic look is unchanged: emoji buttons and no move arrows", () => {
    const { container } = render(wrap("classic", pageEditor()));
    fireEvent.click((Array.from(container.querySelectorAll("details button")) as HTMLElement[])[0]);
    expect(container.innerHTML).toContain("👁");
    expect(screen.queryByRole("button", { name: "Mută în sus" })).toBeNull();
  });
});
