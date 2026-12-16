/**
 * Cleans the full name typed in the order form, before it is saved.
 * - the customer's own phone number glued to the name is removed ("Preda Tatiana0761869318")
 * - dots, commas, underscores and repeated spaces between words become one space ("Cananau.lucica")
 * - a word repeated in the name is kept once, first occurrence wins, ignoring case and diacritics
 *   ("Stan Daniela Stan" -> "Stan Daniela", "Popoiu Zoica Popoiu Zoica" -> "Popoiu Zoica")
 * Never returns an empty name: if nothing is left, the trimmed original is kept.
 */

const SEPARATORS = /[\s.,;_/\\|]+/;

const fold = (word: string) =>
  word
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();

const last9 = (digits: string) => digits.slice(-9);

export function cleanFullName(name: unknown, phone?: unknown): string {
  if (typeof name !== "string") return name == null ? "" : String(name);

  const phoneDigits = typeof phone === "string" || typeof phone === "number" ? String(phone).replace(/\D/g, "") : "";
  const withoutPhone =
    phoneDigits.length >= 9
      ? name.replace(/\+?\d{9,13}/g, (run) => (last9(run) === last9(phoneDigits) ? " " : run))
      : name;

  const seen = new Set<string>();
  const words: string[] = [];
  for (const word of withoutPhone.split(SEPARATORS)) {
    if (!word) continue;
    const key = fold(word);
    if (seen.has(key)) continue;
    seen.add(key);
    words.push(word);
  }

  return words.length > 0 ? words.join(" ") : name.trim();
}

/** True when the name still holds digits after cleaning (a different number, a quantity...): worth a look by the operator */
export const nameHasDigits = (name: unknown, phone?: unknown): boolean => /\d/.test(cleanFullName(name, phone));
