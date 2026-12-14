import { spokenSentences } from "./buildPrompt";
import { BEAT_LABEL_RO } from "./defaults";
import { resolve } from "./library";
import { planTimeline } from "./timeline";
import { fmtRo } from "./text";
import type { Category, Library, ModelProfile, Pick, ProjectInput, ShotInput } from "./types";

export type Summary = { header: string; lines: string[]; footer: string[] };

/**
 * Romanian summary of what happens in the shot, built only from the Romanian labels and the time estimates,
 * so the user knows what the video will show before generating it.
 */
export function buildSummary(project: ProjectInput, shot: ShotInput, lib: Library, profile: ModelProfile): Summary {
  const s = shot.settings;
  const label = (cat: Category, p?: Pick) => {
    const r = resolve(lib, cat, p);
    return r ? (r.isFreeText ? r.text : r.option!.label_ro) : "";
  };

  const header = [
    `C${shot.idx} · ${BEAT_LABEL_RO[s.beat]} · ${shot.durationS} s`,
    [label("location", s.location), label("light", s.light)].filter(Boolean).join(", "),
    label("filming", s.filming),
    label("emotion", s.emotion) ? `Emoție: ${label("emotion", s.emotion).toLowerCase()}` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  const events: { from: number; to: number; text: string }[] = [];
  for (const x of spokenSentences(shot, profile)) events.push({ from: x.from, to: x.to, text: `Spune: „${x.text}”` });
  for (const e of planTimeline(shot, lib)) {
    const text = e.pick.custom?.trim() ? e.pick.custom.trim() : e.option!.label_ro;
    events.push({ from: e.from, to: e.to, text: e.kind === "ending" ? `Final: ${text.toLowerCase()}` : text });
  }
  for (const sec of s.secondaryCharacters) {
    const who = label("secondaryWho", sec.who);
    const does = label("secondaryAction", sec.action).toLowerCase();
    events.push({ from: sec.timing.from, to: sec.timing.to, text: `${who}: ${does}${sec.speaks && sec.line ? ` — spune: „${sec.line}”` : ""}` });
  }
  events.sort((a, b) => a.from - b.from || a.to - b.to);
  const lines = events.map((e) => `${fmtRo(e.from)}-${fmtRo(e.to)} s — ${e.text}`);

  const footer: string[] = [];
  const bg = label("background", s.backgroundElement);
  if (bg && s.backgroundElement.key !== "none") footer.push(`Fundal: ${bg.toLowerCase()}`);
  if (s.product.present) {
    const placement = label("productPlacement", s.product.placement).toLowerCase();
    footer.push(`Produs: apare${placement ? ` (${placement})` : ""} · atașează Image ${project.global.references.product.slot}`);
  } else {
    footer.push("Produs: nu apare (nu atașa imaginea produsului)");
  }
  return { header, lines, footer };
}

export const summaryToText = (x: Summary) => [x.header, ...x.lines, ...x.footer].join("\n");
