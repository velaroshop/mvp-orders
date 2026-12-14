import { appendNegativeToPrompt, buildNegative } from "./buildNegative";
import { buildPrompt } from "./buildPrompt";
import { buildSummary, summaryToText } from "./buildSummary";
import { BEAT_LABEL_RO } from "./defaults";
import { validateAcross, validateShot } from "./validate";
import type { Library, ModelProfile, ProjectInput, ShotInput } from "./types";

export type ExportOptions = { withNegative: boolean };

export type ExportResult = {
  /** Shots with an error or no line: the export is refused while there are any */
  blocked: { idx: number; reason: string }[];
  /** Prompts of all shots, ready to paste one by one */
  prompts: string;
  /** Romanian overview of the whole project: lines, timings, what to attach */
  summary: string;
  totalSeconds: number;
};

/** All four shots in one text. Pure: nothing is read from the DB or the screen. */
export function buildExport(project: ProjectInput, shots: ShotInput[], lib: Library, profile: ModelProfile, opts: ExportOptions): ExportResult {
  const sorted = [...shots].sort((a, b) => a.idx - b.idx);
  const across = validateAcross(project, sorted, lib) as (ReturnType<typeof validateAcross>[number] & { shot?: number })[];
  const blocked: ExportResult["blocked"] = [];
  const promptBlocks: string[] = [];
  const summaryBlocks: string[] = [];

  for (const shot of sorted) {
    const head = `C${shot.idx} · ${BEAT_LABEL_RO[shot.settings.beat]} · ${shot.durationS} s`;
    if (!shot.lineText.trim()) {
      blocked.push({ idx: shot.idx, reason: "fără replică" });
      continue;
    }
    const issues = [...validateShot(project, shot, lib, profile), ...across.filter((i) => i.shot === shot.idx)];
    const errors = issues.filter((i) => i.level === "error");
    if (errors.length) {
      blocked.push({ idx: shot.idx, reason: errors.map((e) => e.message_ro).join(" ") });
      continue;
    }
    const prompt = buildPrompt(project, shot, lib, profile);
    const negative = buildNegative(project, shot, lib);
    const body = opts.withNegative ? appendNegativeToPrompt(prompt, negative) : `${prompt}\n\nNEGATIVE: ${negative.text}`;
    promptBlocks.push(`===== ${head} =====\n${body}`);
    const warn = issues.filter((i) => i.level === "warning").map((i) => `  ! ${i.message_ro}`);
    summaryBlocks.push([summaryToText(buildSummary(project, shot, lib, profile)), ...warn].join("\n"));
  }

  const g = project.global;
  const intro = [
    `Proiect: ${project.productName || "(fără produs)"}${project.landingUrl ? ` · ${project.landingUrl}` : ""}`,
    `Atașează: Image ${g.references.character.slot} = avatarul${g.references.product.enabled ? `, Image ${g.references.product.slot} = produsul (doar în cadrele unde apare)` : ""}.`,
    `Model: ${profile.label}`,
  ].join("\n");

  return {
    blocked,
    prompts: promptBlocks.join("\n\n"),
    summary: [intro, ...summaryBlocks].join("\n\n"),
    totalSeconds: sorted.reduce((n, s) => n + s.durationS, 0),
  };
}
