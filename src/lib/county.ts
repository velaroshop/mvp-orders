/**
 * Maps the county typed in an order to one of the 41 counties + Bucharest, as a lowercase key without diacritics
 * ("bistrita nasaud", "caras severin"), or null when it cannot be told safely.
 * Handles prefixes ("Jud Iasi"), extra text ("Cluj Napoca", "Covasna Com Zagon"), a missing space ("Mara Mureș"),
 * sectors, county seats and a single mistyped letter. It never guesses from a short code like "Mh" or "Db".
 */

const COUNTIES = [
  "alba", "arges", "arad", "bacau", "bihor", "bistrita nasaud", "braila",
  "botosani", "bucuresti", "brasov", "buzau", "cluj", "calarasi",
  "caras severin", "constanta", "covasna", "dambovita", "dolj", "gorj",
  "galati", "giurgiu", "hunedoara", "harghita", "ilfov", "ialomita",
  "iasi", "mehedinti", "maramures", "mures", "neamt", "olt", "prahova",
  "sibiu", "salaj", "satu mare", "suceava", "tulcea", "timis",
  "teleorman", "valcea", "vrancea", "vaslui",
];

const COUNTY_SET = new Set(COUNTIES);
const BY_COMPACT = new Map(COUNTIES.map((c) => [c.replace(/ /g, ""), c]));

// County seats that are often typed instead of the county
const SEATS: Record<string, string> = {
  timisoara: "timis", pitesti: "arges", bistrita: "bistrita nasaud", oradea: "bihor", ploiesti: "prahova",
  craiova: "dolj", targoviste: "dambovita", "baia mare": "maramures", slobozia: "ialomita", alexandria: "teleorman",
  focsani: "vrancea", deva: "hunedoara", resita: "caras severin",
};

const fold = (raw: string) =>
  raw
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[-.,;:_/\\|]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

function withinOneEdit(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (i === a.length && i === b.length) return true;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1);
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : b.slice(i + 1) === a.slice(i);
}

export function normalizeCountyName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  // "Mara Mures" is Maramures with a space, not Mures
  const t = fold(raw).replace(/^(?:judetul|judetu|judatul|judet|jud)\s+/, "").replace(/\bmara mures\b/g, "maramures");
  if (!t) return null;

  if (COUNTY_SET.has(t)) return t;
  const compact = t.replace(/ /g, "");
  if (BY_COMPACT.has(compact)) return BY_COMPACT.get(compact)!;

  if (/^sector\s*[1-6]$/.test(t) || t.startsWith("bucuresti")) return "bucuresti";
  if (SEATS[t]) return SEATS[t];

  // A county name standing as whole words inside longer text; ambiguous when two counties match
  const padded = ` ${t} `;
  const inside = COUNTIES.filter((c) => padded.includes(` ${c} `));
  if (inside.length === 1) return inside[0];
  if (inside.length > 1) return null;

  // One mistyped letter, only for names of 5+ letters and only when a single county is that close
  if (t.length >= 5) {
    const close = COUNTIES.filter((c) => withinOneEdit(compact, c.replace(/ /g, "")));
    if (close.length === 1) return close[0];
  }
  return null;
}
