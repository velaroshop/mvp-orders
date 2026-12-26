// Creative Playbook: the angle library (stable codes) and the two levels of an idea.
// "niche" ideas (Problemă, General) are shared by every product of a niche; "product" ideas (Soluție, Produs, Ofertă) belong to one product.

export type CategoryKey = "p" | "s" | "pr" | "o" | "g";
export type IdeaLevel = "niche" | "product";

export const CATEGORIES: Record<CategoryKey, { name: string; range: string; count: number; level: IdeaLevel; description: string }> = {
  p: { name: "Problemă", range: "01–20", count: 20, level: "niche", description: "Omul simte durerea, încă nu a numit-o." },
  s: { name: "Soluție", range: "21–38", count: 18, level: "product", description: "Știe că există o ieșire, nu a ta." },
  pr: { name: "Produs", range: "39–53", count: 15, level: "product", description: "Cunoaște deja produsul." },
  o: { name: "Ofertă", range: "54–69", count: 16, level: "product", description: "E gata să decidă, ceva îl oprește." },
  g: { name: "General", range: "70–78", count: 9, level: "niche", description: "Deschideri bune la orice nivel." },
};

export type Angle = { code: string; category: CategoryKey; title: string; definition: string };

/** First 8 angles of the library (the rest is generated in phase 2). */
export const ANGLES: Angle[] = [
  { code: "V01", category: "p", title: "Durere și agitare", definition: "Face omul să simtă greutatea problemei înainte de orice soluție." },
  { code: "V02", category: "p", title: "Consecința de mâine", definition: "Arată ce devine problema de azi dacă nu se schimbă nimic." },
  { code: "V03", category: "p", title: "Dușmanul comun", definition: "Pune vina pe ceva din afara omului și îndreaptă supărarea într-acolo." },
  { code: "V05", category: "p", title: "Mitul de demontat", definition: "Ia o credință răspândită și arată de ce nu stă în picioare." },
  { code: "V21", category: "s", title: "Mecanismul simplu", definition: "Explică în cuvinte de zi cu zi cum se folosește și de ce ajută." },
  { code: "V39", category: "pr", title: "Detaliul concret", definition: "Ia ceva concret din produs și arată ce schimbă în ziua omului." },
  { code: "V54", category: "o", title: "Plata la livrare", definition: "Scoate frica de a plăti înainte să vadă coletul." },
  { code: "V70", category: "g", title: "Curiozitatea", definition: "Deschidere care face omul să vrea să afle ce urmează." },
];

export const angleByCode = (code: string) => ANGLES.find((a) => a.code === code);
export const angleLevel = (code: string): IdeaLevel => {
  const a = angleByCode(code);
  return a ? CATEGORIES[a.category].level : "niche";
};
