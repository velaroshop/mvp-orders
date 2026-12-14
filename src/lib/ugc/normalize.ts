/** Lowercase, no diacritics, hyphens and punctuation become spaces: "Nepoata m-a întrebat" -> "nepoata m a intrebat" */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Words as spoken: hyphenated words ("dacă-s", "n-o") count as one */
export function countWords(text: string): number {
  return text
    .split(/\s+/)
    .filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

/** Splits a line into sentences at . ! ? … and keeps the punctuation */
export function splitSentences(text: string): string[] {
  const parts = text.replace(/\s+/g, " ").trim().match(/[^.!?…]+(?:[.!?…]+["”»]?|$)/g) ?? [];
  return parts.map((p) => p.trim()).filter((p) => /[\p{L}\p{N}]/u.test(p));
}
