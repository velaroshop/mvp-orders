// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import PullToRefresh from "../PullToRefresh";

let phone = true;
beforeEach(() => {
  phone = true;
  vi.stubGlobal("matchMedia", () => ({ matches: phone }));
  Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); document.body.innerHTML = ""; });

const touch = (y: number, x = 100) => ({ touches: [{ clientX: x, clientY: y }] });
const pull = (from: { x?: number; y: number }, to: { x?: number; y: number }) => {
  fireEvent.touchStart(document, touch(from.y, from.x));
  fireEvent.touchMove(document, touch(to.y, to.x));
  fireEvent.touchEnd(document);
};

describe("PullToRefresh", () => {
  it("refreshes after a long pull down from the top of the page, shows the icon while it works", async () => {
    let finish: () => void = () => {};
    const onRefresh = vi.fn(() => new Promise<void>((r) => { finish = r; }));
    render(createElement(PullToRefresh, { onRefresh }));
    pull({ y: 100 }, { y: 320 });
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("status").getAttribute("aria-label")).toBe("Se reîncarcă");
    await act(async () => { finish(); });
    await waitFor(() => expect(screen.queryByRole("status")).toBeNull());
  });

  it("does nothing for a short pull", () => {
    const onRefresh = vi.fn();
    render(createElement(PullToRefresh, { onRefresh }));
    pull({ y: 100 }, { y: 150 });
    expect(onRefresh).not.toHaveBeenCalled();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("does nothing when the page is not at the top", () => {
    Object.defineProperty(window, "scrollY", { value: 120, configurable: true });
    const onRefresh = vi.fn();
    render(createElement(PullToRefresh, { onRefresh }));
    pull({ y: 100 }, { y: 400 });
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it("does nothing for a sideways swipe (cards that scroll sideways)", () => {
    const onRefresh = vi.fn();
    render(createElement(PullToRefresh, { onRefresh }));
    pull({ x: 40, y: 100 }, { x: 300, y: 160 });
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it("does nothing when a window is open, or off the phone", () => {
    const onRefresh = vi.fn();
    render(createElement(PullToRefresh, { onRefresh }));
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    document.body.appendChild(dialog);
    pull({ y: 100 }, { y: 400 });
    expect(onRefresh).not.toHaveBeenCalled();
    dialog.remove();
    phone = false;
    pull({ y: 100 }, { y: 400 });
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it("does not start a second refresh while one is running", () => {
    const onRefresh = vi.fn(() => new Promise<void>(() => {}));
    render(createElement(PullToRefresh, { onRefresh }));
    pull({ y: 100 }, { y: 320 });
    pull({ y: 100 }, { y: 320 });
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });
});
