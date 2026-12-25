import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { EMS_APP_METADATA, EMS_VIEWPORT } from "../brand";

const root = process.cwd();
const manifest = JSON.parse(readFileSync(join(root, "public/ems-admin.webmanifest"), "utf8"));

describe("Admin as an app on the home screen", () => {
  it("the manifest opens the admin without browser bars and its icons exist", () => {
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/admin/orders");
    expect(manifest.start_url.startsWith(manifest.scope === "/" ? "/" : manifest.scope)).toBe(true);
    expect(manifest.icons.some((i: { sizes: string }) => i.sizes === "512x512")).toBe(true);
    for (const icon of manifest.icons) expect(existsSync(join(root, "public", icon.src)), icon.src).toBe(true);
  });

  it("the admin points at the manifest and asks iOS for the app mode", () => {
    expect(EMS_APP_METADATA.manifest).toBe("/ems-admin.webmanifest");
    expect(EMS_APP_METADATA.appleWebApp).toMatchObject({ capable: true, title: "EMS" });
    expect(EMS_VIEWPORT.viewportFit).toBe("cover");
  });

  it("the manifest file is not behind sign-in (a path with a dot skips the middleware)", () => {
    const matcher = readFileSync(join(root, "src/middleware.ts"), "utf8");
    expect(matcher).toContain(".*\\\\..*");
  });
});
