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
