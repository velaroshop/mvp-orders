// Scene settlement of the UGC generator (superadmin tool): what the format and the filming setting mean for the scene.
//  - FORMAT_TRAITS says WHO is in the scene, who speaks and where it can take place
//  - FILMING_TRAITS says WHAT the place and the props are and how the phone is held
//  - resolveSetup() settles combinations that cannot exist together and says what it changed
// The prompts themselves are written by ugc-prompt.ts, which builds on this module.

export type CamMode = "SELFIE" | "PROPPED" | "COMPANION" | "TRIPOD" | "NONE";

export interface Setup {
  title: string;
  camera: string;
  format: string;
  filming: string;
  editing: string;
  hookTip?: string;
}

// ---------------------------------------------------------------------------
// Clips
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Traits
// ---------------------------------------------------------------------------

// solo: one person speaks to the lens; interviewed: someone off camera asks, she answers; pair: two people on screen;
// voiceover: she is seen doing everyday things and heard over them; faceless: no person at all
export type Cast = "solo" | "interviewed" | "pair" | "voiceover" | "faceless";

interface FormatTrait {
  style: string;
  cast: Cast;
  asker?: "offscreen" | "onscreen"; // who asks the question (interviewed, and the host of a podcast)
  place?: "street" | "table"; // the format only works in this kind of place
  mic?: "interviewer-hand" | "desk"; // microphone that belongs to the format
  defaultFilming?: string; // used when the chosen filming does not fit the place of the format
  noCamera?: boolean; // AI formats: never a phone or studio camera
  stage?: string; // scene of a camera-free format when no location is typed
  flavor?: string; // extra action in the middle of the first clip
  partnerRole?: "listens" | "host"; // what the second person does (pair)
}

export const FORMAT_TRAITS: Record<string, FormatTrait> = {
  "Vorbit direct la cameră": { cast: "solo", style: "a person speaks straight into the lens, mid-thought, natural expressions" },
  "UGC": { cast: "solo", style: "an everyday customer shows and talks about the product as if recording for friends" },
  "Reel cu text pe ecran": { cast: "solo", style: "short reel, the message carried by what the person says and does, quick natural moves" },
  "Fragment de podcast": {
    cast: "pair", asker: "onscreen", place: "table", mic: "desk", defaultFilming: "La birou", partnerRole: "host",
    style: "two people at a table with microphones, a clip from a longer conversation: the host asks, the guest answers",
  },
  "Voce peste imagini": { cast: "voiceover", style: "real everyday scenes with a calm voice-over speaking over them" },
  "Mărturie client": { cast: "solo", style: "a customer tells their own situation, simple and sincere" },
  "Reacție la ceva": {
    cast: "solo",
    style: "a person reacts to something on a phone, then explains why it matters",
    flavor: "a second phone in one hand, its screen angled away from the camera and never readable: she looks at it, reacts, then looks back to the lens",
  },
  "Interviu": { cast: "interviewed", asker: "offscreen", style: "an interviewer off-camera asks questions, the expert answers directly" },
  "Scenetă": { cast: "pair", partnerRole: "listens", style: "a short two-person sketch that plays out the problem in a relatable situation" },
  "Întrebări pe stradă": {
    cast: "interviewed", asker: "offscreen", place: "street", mic: "interviewer-hand", defaultFilming: "Cu microfon în mână",
    style: "a street interviewer with a microphone asks passers-by one question",
  },
  "Animație 3D fără față": {
    cast: "faceless", noCamera: true,
    style: "faceless 3D animation, a visual metaphor that explains the problem and the fix",
    stage: "an abstract designed 3D stage with soft studio lighting",
  },
  "Avatar AI": {
    cast: "solo", noCamera: true,
    style: "a realistic AI presenter speaks to camera, neutral background",
    stage: "a clean neutral studio background",
  },
  "Mini-dramă AI": {
    cast: "pair", noCamera: true, partnerRole: "listens",
    style: "a short AI-generated drama that starts in the middle of the conflict",
    stage: "an everyday home interior",
  },
};

export type FilmKind = "home" | "walk" | "desk" | "laptop" | "car" | "board" | "screen" | "free";

interface FilmingTrait {
  kind: FilmKind;
  mode: CamMode; // how the phone is held for this setting
  base: string; // the place; a typed location replaces it
  detail?: string; // what makes the setting (always kept)
  placeDetail?: string; // kept when the format brings its own place (table, street)
}

export const FILMING_TRAITS: Record<string, FilmingTrait> = {
  "Selfie, stând pe loc": { kind: "home", mode: "SELFIE", base: "an ordinary room at home", detail: "the person standing still" },
  "Selfie, în mers": { kind: "walk", mode: "SELFIE", base: "an ordinary place the person walks through", detail: "the person walks slowly while talking" },
  "La birou": { kind: "desk", mode: "PROPPED", base: "a calm indoor setting", detail: "sitting at a desk" },
  "Birou cu laptop": {
    kind: "laptop", mode: "PROPPED", base: "a home-office setting", detail: "at a desk with an open laptop whose screen is never readable",
    placeDetail: "an open laptop at the side of the table, its screen never readable",
  },
  "În mașină": {
    kind: "car", mode: "PROPPED", base: "a parked car", detail: "the person in the driver or passenger seat, daylight through the windows",
  },
  "La tablă": {
    kind: "board", mode: "PROPPED", base: "an indoor room", detail: "next to a whiteboard with a simple hand-drawn diagram",
  },
  "Cu microfon în mână": { kind: "free", mode: "COMPANION", base: "an everyday place" },
  "Cu obiect în mână": { kind: "free", mode: "SELFIE", base: "an everyday room" },
  "Din spatele scenei": { kind: "free", mode: "COMPANION", base: "a candid everyday place" },
  "Ecran partajat": {
    kind: "screen", mode: "PROPPED", base: "a desk", detail: "a phone or laptop screen in view as proof, its content never readable",
  },
};

const PLACES: Record<"street" | "table", string> = {
  street: "a pedestrian street in a city center, daylight",
  table: "a small table with two chairs in a quiet room",
};

// Which filming kinds fit a format that needs its own place
const PLACE_FITS: Record<"street" | "table", FilmKind[]> = {
  street: ["walk", "free"],
  table: ["desk", "laptop", "free"],
};

// Static idea bank for the spoken lines (plain "tu" Romanian, no invented testimonials or claims)
export const IDEAS: string[][] = [
  [
    "Sincer, {problema} m-a obosit de tot.",
    "Dacă și tu te lupți cu {problema}, ascultă-mă un minut.",
    "Am tot amânat și am zis că așa e și gata.",
    "Nu ești singurul, {problema} e mai des decât crezi.",
  ],
  [
    "Te înțeleg, ți se întâmplă și ție, nu ești singurul.",
    "Există o variantă simplă și puțină lume o știe.",
    "Nu trebuie să te complici cu nimic în plus.",
    "Hai să-ți arăt ce am găsit pentru {problema}.",
  ],
  [
    "Eu l-am luat de pe Facebook.",
  ],
];

// Hook templates for the Atenție beat (first 2 seconds), by type. Plain "tu" Romanian, told as a scene or a question about a situation,
// never as a statement about the viewer's body or condition (Meta's personal-attributes policy) and without invented results.
export const HOOKS: { type: string; hooks: string[] }[] = [
  {
    type: "Oprește scroll-ul",
    hooks: [
      "Stai puțin, nu da mai departe!",
      "Oprește-te o secundă, asta contează pentru {problema}.",
      "Nu mai da bani degeaba pe ce nu merge pentru {problema}.",
      "Nu mai face asta când e vorba de {problema}.",
    ],
  },
  {
    type: "Mărturisire",
    hooks: [
      "Sincer, {problema} m-a obosit de tot.",
      "Am tot amânat {problema} și am zis că așa e și gata.",
      "Nu-mi venea să cred ce mi-a arătat o vecină pentru {problema}.",
      "Mi-a părut rău că n-am aflat asta mai devreme.",
    ],
  },
  {
    type: "Secret / curiozitate",
    hooks: [
      "Ce nu-ți spune nimeni despre {problema}.",
      "Există un lucru simplu despre {problema} pe care puțină lume îl știe.",
      "Am descoperit {produs} din întâmplare.",
      "Asta n-am s-o uit: cum am aflat de {produs}.",
    ],
  },
  {
    type: "Întrebare",
    hooks: [
      "De ce nu ți-a spus nimeni asta despre {problema}?",
      "Câte lucruri ai încercat pentru {problema}, fără să se schimbe ceva?",
      "Știai că {problema} are o explicație mai simplă decât crezi?",
      "Tu ce faci când {problema} te scoate din răbdare?",
    ],
  },
  {
    type: "Adresare directă",
    hooks: [
      "Dacă te lupți și tu cu {problema}, ascultă-mă un minut.",
      "Ție ți-o spun, nu ești singurul cu {problema}.",
      "Dacă ai încercat deja de toate pentru {problema}, uită-te până la capăt.",
      "Mesaj pentru cine a amânat până acum {problema}.",
    ],
  },
];

export interface Avatar {
  gender: "woman" | "man";
  age: "young" | "older";
}

export interface RefOptions {
  location: boolean;
  other: boolean;
}

export interface Ctx {
  product: string;
  problem: string;
  audience: string;
  location: string;
}

export function pronouns(a: Avatar) {
  return a.gender === "woman"
    ? { s: "she", S: "She", o: "her", p: "her", P: "Her", r: "herself", noun: "woman", pp: "hers" }
    : { s: "he", S: "He", o: "him", p: "his", P: "His", r: "himself", noun: "man", pp: "his" };
}

export function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function linesOf(text: string): string[] {
  return text.split("\n").map((l) => l.trim()).filter(Boolean);
}

// ---------------------------------------------------------------------------
// Resolving the combination
// ---------------------------------------------------------------------------

export type PlaceClass = "street" | "outdoor" | "car" | "table" | "indoor";
type MicKind = "interviewer-hand" | "desk" | "self" | null;

export interface Resolved {
  format: string;
  filming: string;
  mode: CamMode;
  modeLabel: string;
  cast: Cast;
  asksQuestion: boolean; // somebody asks a question in this format
  asker: "offscreen" | "onscreen" | null;
  secondPerson: boolean; // a second person is in the picture
  mic: MicKind;
  placeClass: PlaceClass;
  notes: string[]; // what had to be adjusted, for the person using the picker
}

const MODE_LABEL: Record<CamMode, string> = {
  SELFIE: "selfie",
  PROPPED: "telefon pe suport",
  COMPANION: "filmat de un prieten",
  TRIPOD: "pe trepied (cameră pro)",
  NONE: "fără cameră (prompt simplu)",
};

const OUTDOOR_WORDS = /(strad|piat|parc|oras|curte|gradin|trotuar|outdoor|street|park|market|garden|yard|sidewalk|city)/;

function outdoorText(text: string): boolean {
  return OUTDOOR_WORDS.test(text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase());
}

export function resolveSetup(setup: Setup, avatar: Avatar, ctx: Pick<Ctx, "location"> = { location: "" }): Resolved {
  const notes: string[] = [];
  const fmt = FORMAT_TRAITS[setup.format] ?? FORMAT_TRAITS["Vorbit direct la cameră"];
  let filming = setup.filming in FILMING_TRAITS ? setup.filming : "Selfie, stând pe loc";

  // 1. The camera
  let noCamera = setup.camera === "Fără cameră";
  if (fmt.noCamera && !noCamera) {
    noCamera = true;
    notes.push(`„${setup.format}” se generează fără cameră reală, așa că ${setup.camera === "Telefon" ? "telefonul" : "camera pro"} nu se aplică.`);
  }

  // 2. A filming that does not fit the place of the format
  if (fmt.place) {
    const kind = FILMING_TRAITS[filming].kind;
    if (!PLACE_FITS[fmt.place].includes(kind)) {
      const replacement = fmt.defaultFilming ?? "Cu microfon în mână";
      notes.push(`„${setup.format}” se filmează ${fmt.place === "street" ? "afară, pe stradă" : "la o masă"}, deci „${filming}” a fost înlocuit cu „${replacement}”.`);
      filming = replacement;
    }
  }
  // A voice-over person does not talk into a microphone
  if (fmt.cast === "voiceover" && filming === "Cu microfon în mână") {
    notes.push("La „Voce peste imagini” omul nu vorbește într-un microfon, așa că „Cu microfon în mână” a fost înlocuit cu „Din spatele scenei”.");
    filming = "Din spatele scenei";
  }

  const trait = FILMING_TRAITS[filming];

  // 3. How the camera is held
  let mode: CamMode = trait.mode;
  if (noCamera) {
    mode = "NONE";
  } else if (setup.camera === "Cameră pro / studio") {
    mode = "TRIPOD";
    if (trait.mode === "SELFIE") notes.push("Selfie nu se poate cu o cameră pro, deci clipul e filmat pe trepied.");
  } else {
    const someoneElseFilms = fmt.cast === "interviewed" || fmt.cast === "pair" || fmt.cast === "voiceover";
    if (mode === "SELFIE" && someoneElseFilms) {
      mode = "COMPANION";
      notes.push(`La „${setup.format}” altcineva ține telefonul, deci „${filming}” e filmat de un prieten, nu selfie.`);
    } else if (mode === "SELFIE" && avatar.age === "older") {
      mode = "COMPANION";
      notes.push("Avatarele în vârstă nu filmează selfie, așa că clipul e filmat de altcineva.");
    }
  }

  // 4. Microphone
  let mic: MicKind = fmt.mic ?? null;
  if (!mic && filming === "Cu microfon în mână" && fmt.cast !== "faceless") {
    mic = fmt.cast === "interviewed" ? "interviewer-hand" : "self";
  }

  // 5. Place class (sound and background follow from it)
  const locationNorm = ctx.location.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  let placeClass: PlaceClass = "indoor";
  if (fmt.place === "street") placeClass = "street";
  else if (fmt.place === "table") placeClass = "table";
  else if (trait.kind === "car") placeClass = "car";
  else if (trait.kind === "walk" || outdoorText(ctx.location)) placeClass = /(strad|street|trotuar|sidewalk|piat|city|oras)/.test(locationNorm) ? "street" : "outdoor";

  return {
    format: setup.format,
    filming,
    mode,
    modeLabel: MODE_LABEL[mode],
    cast: fmt.cast,
    asksQuestion: !!fmt.asker,
    asker: fmt.asker ?? null,
    secondPerson: fmt.cast === "pair",
    mic,
    placeClass,
    notes,
  };
}

// ---------------------------------------------------------------------------
// Building a clip
// ---------------------------------------------------------------------------

export const AMBIENT: Record<PlaceClass, string> = {
  street: "city street ambience, distant traffic and footsteps, a light breeze",
  outdoor: "soft outdoor ambience, light footsteps and distant traffic",
  car: "car cabin hum and faint road noise",
  table: "quiet room tone, faint sounds from the table",
  indoor: "quiet room tone",
};

export function sceneOf(format: string, filming: string, location: string): string {
  const fmt = FORMAT_TRAITS[format];
  const trait = FILMING_TRAITS[filming];
  const loc = location.trim();
  if (fmt?.place) {
    return [loc || PLACES[fmt.place], trait.placeDetail && trait.kind !== "free" ? trait.placeDetail : ""].filter(Boolean).join(", ");
  }
  return [loc || trait.base, trait.detail ?? ""].filter(Boolean).join(", ");
}
