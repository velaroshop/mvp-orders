import type { Metadata } from "next";

// Icons of the application itself (admin and sign-in pages). Pages shown to a customer's visitors do not use these:
// they have the icon set for the domain, or none. "?v=" lets browsers drop an older cached icon when the files change.
const V = "?v=2";

export const EMS_METADATA: Pick<Metadata, "title" | "icons"> = {
  title: { default: "EMS | Ecom Made Simple", template: "%s | EMS" },
  icons: {
    icon: [
      { url: `/brand/ems-favicon.ico${V}`, sizes: "any" },
      { url: `/brand/ems-icon-32.png${V}`, type: "image/png", sizes: "32x32" },
      { url: `/brand/ems-icon-512.png${V}`, type: "image/png", sizes: "512x512" },
    ],
    apple: `/brand/ems-apple-touch-icon.png${V}`,
  },
};

/**
 * "Add to Home Screen": the admin opens without the browser's address bar and buttons, like an app.
 * The manifest is a file in /public (a path with a dot skips the middleware, so it is served without signing in).
 */
export const EMS_APP_METADATA: Pick<Metadata, "manifest" | "appleWebApp"> = {
  manifest: "/ems-admin.webmanifest",
  appleWebApp: { capable: true, title: "EMS", statusBarStyle: "black" },
};

export const EMS_VIEWPORT = { themeColor: "#0d0e11", viewportFit: "cover" as const };
