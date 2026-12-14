import { resolve } from "./library";
import type { Category, Library, Option, Pick, ShotInput } from "./types";

export type TimelineEntry = {
  from: number;
  to: number;
  kind: "action" | "gesture" | "ending";
  category: Category;
  pick: Pick;
  /** Library wording (unfilled placeholders) or the user's free text */
  text: string;
  option?: Option;
};

const MIN_GESTURE_GAP = 0.8;
const GESTURE_WINDOW = 1.5;
const ENDING_WINDOW = 1.5;

/** Time ranges inside [start, end] not covered by any of the busy ranges */
function freeIntervals(start: number, end: number, busy: [number, number][]): [number, number][] {
  const out: [number, number][] = [];
  let cursor = start;
  for (const [from, to] of [...busy].sort((a, b) => a[0] - b[0])) {
    if (from > cursor) out.push([cursor, Math.min(from, end)]);
    cursor = Math.max(cursor, to);
  }
  if (cursor < end) out.push([cursor, end]);
  return out.filter(([a, b]) => b - a > 0);
}

/**
 * One ordered list of what the main character does: the segments the user set, the gestures (placed in the
 * longest free gaps, never over a segment that already has an action) and the ending of the take.
 */
export function planTimeline(shot: ShotInput, lib: Library): TimelineEntry[] {
  const s = shot.settings;
  const dur = shot.durationS;
  const entries: TimelineEntry[] = [];

  for (const seg of s.timeline) {
    const r = seg.action ? resolve(lib, "action", seg.action) : null;
    if (r) entries.push({ from: seg.from, to: seg.to, kind: "action", category: "action", pick: seg.action!, text: r.text, option: r.option });
  }

  const busy = entries.map((e): [number, number] => [e.from, e.to]);
  const free = freeIntervals(0.5, dur - 1, busy).sort((a, b) => b[1] - b[0] - (a[1] - a[0]));
  s.gestures.forEach((pick, i) => {
    const r = resolve(lib, "gesture", pick);
    if (!r) return;
    const gap = free[i];
    let from: number;
    let to: number;
    if (gap && gap[1] - gap[0] >= MIN_GESTURE_GAP) {
      const len = Math.min(GESTURE_WINDOW, gap[1] - gap[0]);
      const mid = (gap[0] + gap[1]) / 2;
      from = mid - len / 2;
      to = mid + len / 2;
    } else {
      from = dur / 2 - GESTURE_WINDOW / 2;
      to = dur / 2 + GESTURE_WINDOW / 2;
    }
    entries.push({ from: Math.round(from * 10) / 10, to: Math.round(to * 10) / 10, kind: "gesture", category: "gesture", pick, text: r.text, option: r.option });
  });

  const end = resolve(lib, "ending", s.ending);
  if (end) entries.push({ from: dur - ENDING_WINDOW, to: dur, kind: "ending", category: "ending", pick: s.ending, text: end.text, option: end.option });

  return entries.sort((a, b) => a.from - b.from || a.to - b.to);
}

/** Body actions of the main character (segments + gestures): the "max 4 per 10 s" rule counts these */
export function countBodyActions(entries: TimelineEntry[]): number {
  return entries.filter((e) => e.kind !== "ending").reduce((n, e) => n + (e.option?.meta?.actions ?? 1), 0);
}

export function maxBodyActions(durationS: number, maxPer10s: number): number {
  return Math.round((maxPer10s * durationS) / 10);
}
