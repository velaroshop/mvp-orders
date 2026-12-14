// The 10 hook openers (screenshot of the user), adapted to Romanian. Placeholders in {braces} are filled by hand.

export type Hook = {
  key: string; // matches the hook_kN tag of keywords.ts and of the options
  en: string;
  ro: string;
  /** Variables the user must fill: {produs} comes from the project, the others are typed */
  placeholders: string[];
};

export const HOOKS: Hook[] = [
  { key: "hook_k1", en: "This is going to piss some people off", ro: "O să-i enerveze pe unii ce spun acum.", placeholders: [] },
  { key: "hook_k2", en: "No one talks about this", ro: "Despre asta nu vorbește nimeni.", placeholders: [] },
  { key: "hook_k3", en: "This might trigger you", ro: "S-ar putea să te supere ce urmează.", placeholders: [] },
  { key: "hook_k4", en: "Never, ever, ever", ro: "Niciodată, dar niciodată să nu faci asta.", placeholders: [] },
  { key: "hook_k5", en: "This is hard for me to talk about", ro: "Îmi e greu să vorbesc despre asta.", placeholders: [] },
  { key: "hook_k6", en: "The worst mistake you can make", ro: "Cea mai mare greșeală pe care o poți face este asta.", placeholders: [] },
  { key: "hook_k7", en: "I went from", ro: "Am trecut de la {inainte} la {dupa}.", placeholders: ["inainte", "dupa"] },
  { key: "hook_k8", en: "Another (x) moisturizer won't help you", ro: "Încă {un_tip} nu te va ajuta.", placeholders: ["un_tip"] },
  { key: "hook_k9", en: "The biggest mistake I made was", ro: "Cea mai mare greșeală pe care am făcut-o a fost aceasta.", placeholders: [] },
  { key: "hook_k10", en: "I almost didn't post this", ro: "Era să nu postez asta.", placeholders: [] },
];

/** Fills {produs} and the typed placeholders; unfilled ones stay visible so they are not forgotten */
export function renderHook(hook: Hook, vars: Record<string, string> & { produs?: string }): string {
  return hook.ro.replace(/\{(\w+)\}/g, (m, k: string) => (vars[k] ? vars[k] : m));
}
