// Creative Playbook: the voice rules (impulse sale, very simple Romanian for 50+ readers) and the checks that enforce them.
// The same rules are written into the generation prompt and checked on every idea that comes back.

export const VOICE_RULES = [
  "Scrii pentru femei de 50+ de ani din mediul rural și orașe mici, cu puțină școală. Limbaj de zi cu zi, ca și cum vorbești la poartă.",
  "Propoziții scurte: cel mult 14 cuvinte. Un gând pe propoziție.",
  "Cuvinte simple, pe care le știe oricine. Fără englezisme (anti-aging, lifting, detox, premium, booster, glow, skincare) și fără termeni de specialitate.",
  "Vorbești direct cu omul, cu „tu”. Scene concrete: oglinda, bucătăria, curierul la poartă. Nu idei abstracte.",
  "Textul trebuie să sune bine și spus cu voce tare, ca într-un mesaj vocal.",
  "Un singur motiv de cumpărare pe idee. Intri în situație din prima propoziție.",
  "Folosești DOAR faptele din brief. Nu inventezi cifre, procente, termene de rezultat, studii, premii, nume de clienți sau mărturii.",
];

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Words and phrases that are too hard or foreign for the target reader (matched without diacritics) */
export const BANNED = [
  "anti-aging", "antiaging", "anti-age", "lifting", "detox", "premium", "booster", "glow", "skincare", "skin care", "routine",
  "nu avem", "nu stim", "nu stiu", "drenaj", "limfatic", "regenerare celulara", "antioxidant", "epiderm", "dermic", "bioactiv", "revolutionar", "miraculos",
];

export const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const sentences = (s: string) => s.split(/(?<=[.!?…])\s+/).map((x) => x.trim()).filter(Boolean);

/** skip is set when the model says the brief has no facts for this angle */
export type IdeaDraft = { angle_code: string; why: string; hooks: string[]; headline: string; body: string; scene: string; skip?: string };

/** Returns the list of problems found (empty = the idea passes) */
export function checkIdea(d: Partial<IdeaDraft>): string[] {
  const p: string[] = [];
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const hooks = Array.isArray(d.hooks) ? d.hooks.map(str).filter(Boolean) : [];
  const headline = str(d.headline);
  const body = str(d.body);
  const scene = str(d.scene);
  const why = str(d.why);

  if (!why) p.push("lipsește miza ideii");
  else if (wordCount(why) > 28) p.push("miza e prea lungă (max 28 de cuvinte)");
  if (hooks.length !== 2) p.push("trebuie exact 2 hook-uri");
  hooks.forEach((h, i) => { if (wordCount(h) > 18) p.push(`hook-ul ${i + 1} e prea lung (max 18 cuvinte)`); });
  if (hooks.length === 2 && fold(hooks[0]) === fold(hooks[1])) p.push("cele două hook-uri sunt identice");
  const hw = wordCount(headline);
  if (hw < 2 || hw > 8) p.push("headline-ul trebuie să aibă între 2 și 8 cuvinte");
  const bw = wordCount(body);
  if (bw < 15) p.push("textul e prea scurt");
  if (bw > 70) p.push("textul e prea lung (max 70 de cuvinte)");
  sentences(body).forEach((s) => { if (wordCount(s) > 16) p.push(`propoziție prea lungă în text (${wordCount(s)} cuvinte): „${s.slice(0, 50)}…”`); });
  const sw = wordCount(scene);
  if (sw < 8 || sw > 45) p.push("scena trebuie să aibă între 8 și 45 de cuvinte");

  const all = fold([why, ...hooks, headline, body].join(" \n "));
  for (const b of BANNED) if (all.includes(b)) p.push(`cuvânt interzis: „${b}”`);
  return p;
}

/** Cleans what the model returned into a draft (does not judge it) */
export function toDraft(raw: unknown): IdeaDraft | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const s = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const code = s(r.angle_code ?? r.code);
  if (!/^V\d{2}$/.test(code)) return null;
  if (r.skip === true) return { angle_code: code, why: "", hooks: [], headline: "", body: "", scene: "", skip: s(r.reason) || "fapte lipsă în brief" };
  return { angle_code: code, why: s(r.why), hooks: Array.isArray(r.hooks) ? r.hooks.map(s).filter(Boolean) : [], headline: s(r.headline), body: s(r.body ?? r.text), scene: s(r.scene) };
}
