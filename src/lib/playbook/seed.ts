import * as seed from "./content";
import type { ItemKind } from "./types";

export type SeedRow = { kind: ItemKind; code: string; sort: number; data: Record<string, unknown> };

/** All library items as rows of playbook_items */
export function seedRows(): SeedRow[] {
  const rows: SeedRow[] = [];
  const add = (kind: ItemKind, list: { code: string }[]) => list.forEach((item, i) => rows.push({ kind, code: item.code, sort: i, data: item as unknown as Record<string, unknown> }));
  add("angle", seed.ANGLES);
  add("format", seed.FORMATS);
  add("hook", seed.HOOKS);
  add("fear", seed.FEARS);
  add("technique", seed.TECHNIQUES);
  add("step", seed.BUY_STEPS);
  add("effect", seed.EFFECTS);
  add("test", seed.TESTS);
  rows.push({ kind: "rule", code: "copy", sort: 0, data: { code: "copy", text: seed.COPY_RULES } });
  return rows;
}

