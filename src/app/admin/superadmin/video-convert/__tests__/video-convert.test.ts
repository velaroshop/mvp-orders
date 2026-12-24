// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const nav = { replace: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => nav }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated", data: { user: { activeRole: "owner" } } }) }));

// Records every call made to ffmpeg, so the two pages can be compared
const log: unknown[][] = [];
const out = { size: 1000 };
vi.mock("@ffmpeg/ffmpeg", () => ({
  FFmpeg: class {
    on() { log.push(["on"]); }
    async load() { log.push(["load"]); }
    async writeFile(n: string) { log.push(["writeFile", n]); }
    async exec(args: string[]) { log.push(["exec", args]); }
    async readFile(n: string) { log.push(["readFile", n]); return new Uint8Array(n.startsWith("firstframe") ? 200 : out.size); }
    async deleteFile(n: string) { log.push(["deleteFile", n]); }
  },
}));
vi.mock("@ffmpeg/util", () => ({ fetchFile: async () => new Uint8Array(3), toBlobURL: async (u: string) => `blob:${u}` }));

beforeEach(() => {
  log.length = 0; out.size = 1000; nav.replace.mockClear();
  Object.defineProperty(window, "crossOriginIsolated", { value: true, configurable: true });
  (URL as unknown as { createObjectURL: unknown }).createObjectURL = vi.fn(() => "blob:r");
});
afterEach(() => cleanup());

const video = () => new File([new Uint8Array(5000)], "clip.mov");
function choose(container: HTMLElement, f: File) {
  const input = container.querySelector('input[type="file"]') as HTMLInputElement;
  Object.defineProperty(input, "files", { value: [f], configurable: true });
  fireEvent.change(input);
}

async function scenario(mod: string, format: "webp" | "mp4", big = false) {
  log.length = 0; out.size = big ? 5 * 1024 * 1024 : 1000;
  const { default: Page } = await import(mod);
  const { container } = render(createElement(Page));
  if (format === "mp4") fireEvent.click(screen.getByRole("button", { name: /MP4 video/ }));
  choose(container, video());
  fireEvent.change(container.querySelector("select") as HTMLSelectElement, { target: { value: "960" } });
  const ranges = container.querySelectorAll('input[type="range"]');
  fireEvent.change(ranges[0], { target: { value: "10" } });
  fireEvent.change(ranges[1], { target: { value: "36" } });
  fireEvent.click(screen.getByRole("button", { name: /^Convertește în/ }));
  await screen.findByText("Rezultat");
  return { calls: log.map((l) => JSON.parse(JSON.stringify(l))), text: container.textContent || "" };
}

describe("Video converter", () => {
  it("new page: animated WebP flow with the chosen settings", async () => {
    const r = await scenario("../VideoConvertNew", "webp");
    const exec = r.calls.filter((c) => c[0] === "exec").map((c) => c[1] as string[]);
    expect(exec[0]).toEqual(["-i", "input.mov", "-c:v", "libwebp", "-loop", "0", "-quality", "58", "-preset", "picture", "-vf", "scale=960:-2,fps=10", "-an", "output.webp"]);
    expect(exec[1]).toEqual(["-i", "input.mov", "-vframes", "1", "-vf", "scale=960:-2", "-c:v", "webp", "-quality", "58", "firstframe.webp"]);
    expect(r.text).toContain("Descarcă clip.webp");
    expect(r.text).toContain("Descarcă clip-firstframe.webp");
    expect(r.text).not.toContain("Prea mare");
  });

  it("new page: MP4 flow, and the 4 MB warning for a big result", async () => {
    const r = await scenario("../VideoConvertNew", "mp4", true);
    const exec = r.calls.filter((c) => c[0] === "exec").map((c) => c[1] as string[]);
    expect(exec[0]).toEqual(["-i", "input.mov", "-c:v", "libx264", "-preset", "fast", "-crf", "36", "-profile:v", "main", "-level", "3.1", "-pix_fmt", "yuv420p", "-vf", "scale=960:-2,fps=10", "-an", "-movflags", "+faststart", "output.mp4"]);
    expect(r.text).toContain("Prea mare pentru încărcare în blocul „Video”");
  });

  it("new page makes exactly the same ffmpeg calls as the classic page (both formats)", async () => {
    for (const format of ["webp", "mp4"] as const) {
      const classic = await scenario("../VideoConvertClassic", format);
      cleanup();
      const fresh = await scenario("../VideoConvertNew", format);
      cleanup();
      expect(fresh.calls).toEqual(classic.calls);
    }
  });

  it("shows an error when ffmpeg fails", async () => {
    const { default: Page } = await import("../VideoConvertNew");
    const { container } = render(createElement(Page));
    choose(container, new File(["x"], "anim.webp"));
    fireEvent.click(screen.getByRole("button", { name: /^Convertește în/ }));
    await waitFor(() => expect(container.textContent).toContain("Eroare:"));
  });

  it("switching format resets the settings to that format's recommended values", async () => {
    const { default: Page } = await import("../VideoConvertNew");
    const { container } = render(createElement(Page));
    expect((container.querySelector("select") as HTMLSelectElement).value).toBe("640");
    fireEvent.click(screen.getByRole("button", { name: /MP4 video/ }));
    expect((container.querySelector("select") as HTMLSelectElement).value).toBe("480");
    expect(container.textContent).toContain("FPS: 12");
  });
});
