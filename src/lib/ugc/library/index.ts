import type { Category, CustomOption, Library, Option, Pick } from "../types";
import { OPTIONS } from "./options";

export { OPTIONS } from "./options";
export { KEYWORDS } from "./keywords";
export { HOOKS, renderHook } from "./hooks";

/** Fixed options from code + the user's own options from the DB (shown as "(al meu)") */
export function mergeLibrary(custom: CustomOption[] = []): Library {
  const lib = Object.fromEntries((Object.keys(OPTIONS) as Category[]).map((c) => [c, [...OPTIONS[c]]])) as Library;
  for (const c of custom) {
    if (c.archived || !lib[c.category]) continue;
    const opt: Option = {
      key: `custom:${c.id}`,
      category: c.category,
      label_ro: `${c.label_ro} (al meu)`,
      prompt_en: c.prompt_en,
      tags: c.tags ?? [],
      meta: c.meta ?? {},
      custom: true,
    };
    lib[c.category].push(opt);
  }
  return lib;
}

export function getOption(lib: Library, category: Category, key?: string): Option | undefined {
  return key ? lib[category].find((o) => o.key === key) : undefined;
}

export type Resolved = { text: string; option?: Option; isFreeText: boolean };

/** A pick is either free text ("Altceva…") or a library option (with the chosen wording variant) */
export function resolve(lib: Library, category: Category, pick?: Pick): Resolved | null {
  if (!pick) return null;
  const free = pick.custom?.trim();
  if (free) return { text: free, isFreeText: true };
  const option = getOption(lib, category, pick.key);
  if (!option) return null;
  const text = option.variants?.[pick.variant ?? 0] ?? option.prompt_en;
  return { text, option, isFreeText: false };
}
