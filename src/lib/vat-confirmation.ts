// Phrase the owner types to confirm a VAT status change (same check in the dialog and on the server).
export function vatConfirmationPhrase(vatEnabled: boolean): string {
  return vatEnabled ? "PLATITOR TVA" : "NEPLATITOR TVA";
}

function normalize(text: unknown): string {
  return String(text ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toUpperCase();
}

export function vatConfirmationMatches(vatEnabled: boolean, typed: unknown): boolean {
  return normalize(typed) === vatConfirmationPhrase(vatEnabled);
}
