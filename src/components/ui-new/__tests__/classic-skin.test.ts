// @vitest-environment jsdom
/* eslint-disable react/no-children-prop */
import { afterEach, describe, expect, it } from "vitest";
import { createElement } from "react";
import { cleanup, render } from "@testing-library/react";
import ClassicSkin from "../ClassicSkin";
import { UiVersionProvider } from "@/lib/ui-version-context";

afterEach(cleanup);

function page(version: "new" | "classic") {
  const inner = createElement(ClassicSkin, { children: createElement("p", null, "x") });
  return createElement(UiVersionProvider, { value: version, children: inner });
}

describe("ClassicSkin", () => {
  it("adds the skin only on the new interface", () => {
    const a = render(page("new"));
    expect(a.container.querySelector(".classic-skin p")).toBeTruthy();
    cleanup();
    const b = render(page("classic"));
    expect(b.container.querySelector(".classic-skin")).toBeNull();
    expect(b.container.querySelector("p")).toBeTruthy();
  });
});
