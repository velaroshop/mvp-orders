import type { Angle, IdeaLevel } from "./angles";
import type { NicheBrief, ProductBrief } from "./brief";
import { VOICE_RULES } from "./voice";

// Creative Playbook: the prompt that asks the model for a batch of ideas (pure, testable).

export type Example = { angle_code: string; why: string; hooks: string[]; headline: string; body: string; scene: string };

export type BatchInput = {
  level: IdeaLevel;
  nicheName: string;
  nicheBrief: NicheBrief;
  productName?: string;
  productBrief?: ProductBrief;
  angles: Angle[];
  examples: Example[];
};

const bullet = (items: string[]) => (items.length ? items.map((x) => `- ${x}`).join("\n") : "- (nimic specificat)");

export function buildBatchMessages(i: BatchInput): { system: string; user: string } {
  const system = [
    "Ești un specialist în reclame pentru vânzare la impuls în România (plata la livrare). Scrii idei de reclame în limba română, pentru Meta.",
    "",
    "REGULI DE VOCE (obligatorii):",
    bullet(VOICE_RULES),
    "",
    "FORMAT: răspunzi DOAR cu JSON valid, exact în forma:",
    '{"ideas":[{"angle_code":"V01","why":"...","hooks":["...","..."],"headline":"...","body":"...","scene":"..."}]}',
    "- why: miza ideii, o propoziție (ce simte sau ce se teme omul).",
    "- hooks: exact 2 prime propoziții diferite, care intră direct în situație.",
    "- headline: 3–8 cuvinte, pentru imagine.",
    "- body: text principal de 35–60 de cuvinte, propoziții scurte.",
    "- scene: scena din imagine, 15–35 de cuvinte, concretă: cine, unde, ce face. Fără text pe imagine.",
    "- Câte un obiect pentru fiecare unghi cerut, cu același angle_code. Nu adăuga alte unghiuri.",
    "- Nu scrii niciodată propoziții de tipul „nu avem”, „nu știm”, „nu îți promitem”, „nu avem păreri”. Reclama vorbește doar despre ce există.",
    '- Dacă brief-ul nu are faptele de care are nevoie un unghi (de exemplu mirosul, părerile clientelor, un preț, o garanție), nu inventezi și nu scrii despre lipsa lor. Pentru acel unghi întorci doar {"angle_code":"V40","skip":true,"reason":"ce fapt lipsește"}.',
  ].join("\n");

  const n = i.nicheBrief;
  const p = i.productBrief;
  const parts: string[] = [];
  parts.push(`NIȘA: ${i.nicheName}`);
  parts.push(`Cui i te adresezi: ${n.who || "(nespecificat)"}`);
  parts.push(`Probleme și situații ale ei:\n${bullet(n.problems)}`);
  if (n.avoid.length) parts.push(`Nu spune:\n${bullet(n.avoid)}`);
  if (i.level === "product" && i.productName) {
    parts.push(`PRODUSUL: ${i.productName}`);
    if (p?.what) parts.push(`Ce este: ${p.what}`);
    parts.push(`Fapte despre produs (singurele pe care le ai voie să le folosești):\n${bullet(p?.facts ?? [])}`);
    if (p?.usage) parts.push(`Cum se folosește: ${p.usage}`);
    parts.push(`Plată, livrare, ofertă (fapte):\n${bullet(p?.sales ?? [])}`);
    if (p?.objections.length) parts.push(`Obiecții frecvente:\n${bullet(p.objections)}`);
    if (p?.avoid.length) parts.push(`Nu spune:\n${bullet(p.avoid)}`);
  } else {
    parts.push("Aceste idei sunt pentru ÎNTREAGA nișă, nu pentru un anumit produs: nu pomeni niciun nume de produs și nicio caracteristică a unui produs. Vorbești doar despre om și situația lui.");
  }
  parts.push(
    `EXEMPLE DE TON (din alte nișe, doar ca să prinzi vocea; nu le copia):\n${JSON.stringify({ ideas: i.examples })}`,
  );
  parts.push(`UNGHIURILE PENTRU CARE SCRII ACUM (un obiect pentru fiecare):\n${i.angles.map((a) => `- ${a.code} ${a.title}: ${a.definition}`).join("\n")}`);
  return { system, user: parts.join("\n\n") };
}

export function buildRepairMessages(base: { system: string; user: string }, bad: { code: string; problems: string[] }[]): { system: string; user: string } {
  const list = bad.map((b) => `- ${b.code}: ${b.problems.join("; ")}`).join("\n");
  return {
    system: base.system,
    user: `${base.user}\n\nCORECTURĂ: ideile de mai jos au fost respinse. Rescrie DOAR aceste unghiuri, în același format JSON, cu limbaj și mai simplu, remediind exact problemele:\n${list}`,
  };
}

export type PresetInput = { nicheName: string; who: string };
export function buildPresetMessages(i: PresetInput): { system: string; user: string } {
  return {
    system: [
      "Pregătești setările vizuale pentru prompturi de imagini de reclamă (fotografii amatoare făcute cu telefonul, cu blitz).",
      'Răspunzi DOAR cu JSON: {"ro":{"person":"...","setting":"..."},"en":{"person":"...","setting":"..."},"amb_ro":"...","amb_en":"..."}.',
      "- person: cum arată persoana din imagine (vârstă, aspect natural, ce poartă). Femeie din România, aspect obișnuit, nu model. Poate purta ce cere scena; nu pune restricții de îmbrăcăminte.",
      "- setting: locul tipic în care se petrece situația, într-o casă obișnuită din România.",
      "- amb_*: lumina ambientală din fundal (bec, veioză, fereastră), într-o propoziție scurtă, camera rămâne în semiîntuneric.",
      "- Același conținut în română (ro) și în engleză (en).",
    ].join("\n"),
    user: `Nișa: ${i.nicheName}\nCui i se adresează: ${i.who}`,
  };
}
