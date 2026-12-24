// @vitest-environment jsdom
/* eslint-disable react/no-children-prop */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, render, screen } from "@testing-library/react";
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
    expect(screen.getByText(/＋ Adaugă bloc/)).toBeTruthy();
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
});
