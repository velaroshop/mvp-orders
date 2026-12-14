import type { ProjectInput, ShotInput } from "./types";

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** One clean sentence: single spaces, capital letter, a final period only when missing */
export function sentence(s: string): string {
  const t = s.replace(/\s+/g, " ").trim();
  if (!t) return "";
  const c = cap(t);
  return /[.!?…"”]$/.test(c) ? c : `${c}.`;
}

/** Same without the capital, for text that follows a time prefix ("0-0.5s: she turns...") */
export function clause(s: string): string {
  const t = s.replace(/\s+/g, " ").trim();
  if (!t) return "";
  return /[.!?…"”]$/.test(t) ? t : `${t}.`;
}

export const fmt = (n: number) => String(Math.round(n * 10) / 10);
export const fmtRo = (n: number) => fmt(n).replace(".", ",");

/** Pronoun and reference context used by every placeholder */
export function makeFiller(project: ProjectInput, shot: ShotInput) {
  const g = project.global;
  const man = g.references.character.label === "man";
  const label = g.references.character.label;
  const charRef = g.references.character.enabled ? ` from image ${g.references.character.slot}` : "";
  const prodRef = g.references.product.enabled ? ` from image ${g.references.product.slot}` : "";
  const hand = shot.settings.product.hand;
  const her = man ? "his" : "her";
  const map: Record<string, string> = {
    subj: `the ${label}${charRef}`,
    she: man ? "he" : "she",
    She: man ? "He" : "She",
    her,
    Her: cap(her),
    herself: man ? "himself" : "herself",
    her_husband: man ? "his wife" : "her husband",
    her_daughter: man ? "his daughter" : "her daughter",
    product: `the product${prodRef}`,
    handPhrase: hand === "left" ? `${her} left hand` : hand === "both" ? `both of ${her} hands` : `${her} right hand`,
  };
  return (text: string) => text.replace(/\{(\w+)\}/g, (m, k: string) => map[k] ?? m);
}

export const speakerLabel = (project: ProjectInput) => (project.global.references.character.label === "man" ? "The man" : "The woman");
