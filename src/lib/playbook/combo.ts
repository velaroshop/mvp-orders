import type { Angle } from "./types";
import { compatFormats, compatHooks } from "./compat";

// The "combination of the day": one angle, one format, one hook and one awareness level

export type Rng = () => number;
export type ComboPick = { angle: string; format: string; hook: string; level: number };
export type ComboPart = "angle" | "format" | "hook" | "level";

const pick = <T,>(list: T[], rng: Rng): T => list[Math.floor(rng() * list.length)];

/** Picks from the list, avoiding the current value when there is anything else to choose */
const pickOther = <T,>(list: T[], current: T, rng: Rng): T => {
  const others = list.filter((x) => x !== current);
  return pick(others.length ? others : list, rng);
};

/** Angles that give a full ad (list angles are only lines of text, so they are left out of combinations) */
export const comboAngles = (angles: Angle[]) => angles.filter((a) => !a.list);

export function randomCombo(angles: Angle[], rng: Rng = Math.random): ComboPick {
  const a = pick(comboAngles(angles), rng);
  return { angle: a.code, format: pick(compatFormats(a), rng), hook: pick(compatHooks(a), rng), level: pick(a.levels, rng) };
}

/** A combination around a chosen angle */
export function comboForAngle(a: Angle, rng: Rng = Math.random): ComboPick {
  return { angle: a.code, format: pick(compatFormats(a), rng), hook: pick(compatHooks(a), rng), level: pick(a.levels, rng) };
}

/** Changes only one part and keeps the rest valid for the (possibly new) angle */
export function reroll(current: ComboPick, part: ComboPart, angles: Angle[], rng: Rng = Math.random): ComboPick {
  const a = angles.find((x) => x.code === current.angle);
  if (!a) return randomCombo(angles, rng);
  if (part === "angle") {
    const n = pickOther(comboAngles(angles), a, rng);
    const formats = compatFormats(n);
    const hooks = compatHooks(n);
    return {
      angle: n.code,
      format: formats.includes(current.format) ? current.format : pick(formats, rng),
      hook: hooks.includes(current.hook) ? current.hook : pick(hooks, rng),
      level: n.levels.includes(current.level) ? current.level : pick(n.levels, rng),
    };
  }
  if (part === "format") return { ...current, format: pickOther(compatFormats(a), current.format, rng) };
  if (part === "hook") return { ...current, hook: pickOther(compatHooks(a), current.hook, rng) };
  return { ...current, level: pickOther(a.levels, current.level, rng) };
}
