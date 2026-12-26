/** Name of a user as shown in the app: trimmed, inner spaces collapsed, 2-60 characters. Returns the clean name or an error text. */
export function cleanProfileName(raw: unknown): { name: string } | { error: string } {
  if (typeof raw !== "string") return { error: "Numele este obligatoriu." };
  const name = raw.trim().replace(/\s+/g, " ");
  if (name.length < 2) return { error: "Numele trebuie să aibă minim 2 caractere." };
  if (name.length > 60) return { error: "Numele poate avea cel mult 60 de caractere." };
  return { name };
}
