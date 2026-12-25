"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { UiTheme } from "@/lib/ui-theme";

interface ThemeValue {
  theme: UiTheme;
  /** Only some users are offered the choice for now */
  canChoose: boolean;
  /** Saves the choice. Returns an error text, or null when it worked. */
  setTheme: (next: UiTheme) => Promise<string | null>;
}

const ThemeContext = createContext<ThemeValue>({ theme: "dark", canChoose: false, setTheme: async () => null });

export function useUiTheme() {
  return useContext(ThemeContext);
}

const PAGE_BACKGROUND: Record<UiTheme, string> = { dark: "#0d0e11", light: "#f5f6f8" };

/**
 * The element that carries the tokens of the new interface (data-ui="new") and the chosen theme.
 * The page behind it (overscroll on phones, the browser's color bar) follows the theme too.
 */
export function ThemeScope({ initial, canChoose, children }: { initial: UiTheme; canChoose: boolean; children?: ReactNode }) {
  const [theme, setThemeState] = useState<UiTheme>(initial);

  useEffect(() => {
    const previous = document.body.style.backgroundColor;
    document.body.style.backgroundColor = PAGE_BACKGROUND[theme];
    const meta = document.querySelector('meta[name="theme-color"]');
    const previousColor = meta?.getAttribute("content") ?? null;
    meta?.setAttribute("content", PAGE_BACKGROUND[theme]);
    return () => {
      document.body.style.backgroundColor = previous;
      if (meta && previousColor !== null) meta.setAttribute("content", previousColor);
    };
  }, [theme]);

  const setTheme = useCallback(async (next: UiTheme): Promise<string | null> => {
    const before = theme;
    setThemeState(next); // shown at once, taken back if saving fails
    try {
      const res = await fetch("/api/user/theme", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ theme: next }) });
      if (res.ok) return null;
      const data = await res.json().catch(() => ({}));
      setThemeState(before);
      return data.error || "Nu am putut salva tema.";
    } catch {
      setThemeState(before);
      return "Nu am putut salva tema.";
    }
  }, [theme]);

  return (
    <ThemeContext.Provider value={{ theme, canChoose, setTheme }}>
      <div data-ui="new" data-theme={theme}>{children}</div>
    </ThemeContext.Provider>
  );
}
