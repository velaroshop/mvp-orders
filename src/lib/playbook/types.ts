// Shared types of the Creative Playbook (inspiration library: angles, formats, hooks, psychology, tests)

export type CategoryKey = "p" | "s" | "pr" | "o" | "g";

export const CATEGORIES: Record<CategoryKey, { name: string; total: number }> = {
  p: { name: "Problemă", total: 20 },
  s: { name: "Soluție", total: 18 },
  pr: { name: "Produs", total: 15 },
  o: { name: "Ofertă", total: 16 },
  g: { name: "General", total: 9 },
};

/** How much the person knows before seeing the ad (index + 1 = level 1..5) */
export const LEVELS: { name: string; hint: string }[] = [
  { name: "Nu știe problema", hint: "simte ceva, dar n-a numit-o" },
  { name: "Știe problema", hint: "o recunoaște, caută o ieșire" },
  { name: "Știe că există soluții", hint: "compară ce a văzut" },
  { name: "Cunoaște produsul", hint: "mai are o îndoială" },
  { name: "Gata să cumpere", hint: "o oprește o frică" },
];

export type Angle = {
  code: string;
  category: CategoryKey;
  title: string;
  definition: string;
  /** a concrete example, written for one product */
  example: string;
  /** a neutral example that fits any product */
  general: string;
  levels: number[];
  anchor: boolean;
  /** true for angles that produce a list of lines, not a full ad */
  list: boolean;
};
export type FormatKind = "Static" | "Video" | "Text lung";
export type FormatItem = { code: string; name: string; kind: FormatKind; what: string; why: string; structure: string[]; example: string; guide?: string[] };
export type HookItem = { code: string; name: string; def: string; model: string; examples: string[] };
export type Fear = { code: string; name: string; def: string; answer: string };
export type Technique = { code: string; name: string; def: string };
export type BuyStep = { code: string; name: string; def: string; tip: string };
export type Effect = { code: string; name: string; def: string };
export type TestIdea = { code: string; name: string; how: string; learn: string };

export type Combo = { id: string; angle_code: string; format_code: string; hook_code: string; level: number; note: string; done: boolean };

export type PlaybookData = {
  angles: Angle[];
  formats: FormatItem[];
  hooks: HookItem[];
  fears: Fear[];
  techniques: Technique[];
  steps: BuyStep[];
  effects: Effect[];
  tests: TestIdea[];
  copyRules: string;
  favorites: string[];
  done: string[];
  combos: Combo[];
};

export type ItemKind = "angle" | "format" | "hook" | "fear" | "technique" | "step" | "effect" | "test" | "rule";
