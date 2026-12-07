// Prompt engine of the "Format Video" picker (superadmin tool).
//
// The prompt is composed from the four choices (camera, format, filming, editing), not written per combination:
//  - every format says WHO is in the scene, who speaks and where it can take place (FORMAT_TRAITS)
//  - every filming setting says WHAT the place and the props are and how the phone is held (FILMING_TRAITS)
//  - resolveSetup() settles the combinations that cannot exist together (a street interview at a whiteboard, a selfie with a
//    studio camera, a 3D animation filmed with a phone) and says what it changed, so the picker never needs blocked buttons
//  - everything else (background, sound, hands, timeline, spoken lines) follows from those traits
// scripts/check-video-prompts.ts builds every combination and looks for contradictions.

export type CamMode = "SELFIE" | "PROPPED" | "COMPANION" | "TRIPOD" | "NONE";

export interface Item {
  label: string;
  is2026?: boolean;
}

export interface Column {
  num: string;
  short: string;
  items: Item[];
}

export interface Setup {
  title: string;
  camera: string;
  format: string;
  filming: string;
  editing: string;
  hookTip?: string;
}

// The four columns: 3 x 13 x 10 x 9 = 3.510 combinations
export const MATRIX: Column[] = [
  {
    num: "01",
    short: "CAMERĂ",
    items: [
      { label: "Telefon" },
      { label: "Cameră pro / studio" },
      { label: "Fără cameră", is2026: true },
    ],
  },
  {
    num: "02",
    short: "FORMAT",
    items: [
      { label: "Vorbit direct la cameră" },
      { label: "UGC" },
      { label: "Reel cu text pe ecran" },
      { label: "Fragment de podcast" },
      { label: "Voce peste imagini" },
      { label: "Mărturie client" },
      { label: "Reacție la ceva" },
      { label: "Interviu" },
      { label: "Scenetă" },
      { label: "Întrebări pe stradă", is2026: true },
      { label: "Animație 3D fără față", is2026: true },
      { label: "Avatar AI", is2026: true },
      { label: "Mini-dramă AI", is2026: true },
    ],
  },
  {
    num: "03",
    short: "FILMARE",
    items: [
      { label: "Selfie, stând pe loc" },
      { label: "Selfie, în mers" },
      { label: "La birou" },
      { label: "Birou cu laptop" },
      { label: "În mașină" },
      { label: "La tablă" },
      { label: "Cu microfon în mână" },
      { label: "Cu obiect în mână" },
      { label: "Din spatele scenei" },
      { label: "Ecran partajat" },
    ],
  },
  {
    num: "04",
    short: "EDITARE",
    items: [
      { label: "Inserturi cu imagini" },
      { label: "Text mare în primele secunde" },
      { label: "Fundal înlocuit" },
      { label: "Ecran împărțit" },
      { label: "Subtitrări animate" },
      { label: "Intro cu voce AI" },
      { label: "Imagini generate AI", is2026: true },
      { label: "Hook vizual de 3 secunde", is2026: true },
      { label: "Elemente 3D peste video", is2026: true },
    ],
  },
];

// ---------------------------------------------------------------------------
// Clips
// ---------------------------------------------------------------------------

export const CLIP_SECONDS = 8;
export const MAX_WORDS_PER_CLIP = 18;
export const MAX_WORDS_QUESTION = 10;

export const BEATS = [
  { name: "Durerea", hint: "Începe direct în problemă. Hook în primele 2 secunde." },
  { name: "Identificare + soluție", hint: "„Ți se întâmplă și ție”, apoi apare soluția." },
  { name: "Produs + CTA + cum comanzi", hint: "Produsul în mână, apelul la acțiune și pașii scurți ai comenzii." },
] as const;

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

// Editing settings are done in the editing app after the clips are generated
export const EDITING_NOTE: Record<string, string> = {
  "Inserturi cu imagini": "Taie peste voce imagini cu produsul și situații reale din gospodărie.",
  "Text mare în primele secunde": "Pune în CapCut un banner mare cu hook-ul, sus, în primele secunde.",
  "Fundal înlocuit": "Înlocuiește fundalul în CapCut, ca persoana să stea în fața dovezii sau a unui titlu.",
  "Ecran împărțit": "Montează în CapCut două imagini simultan: persoana și dovada.",
  "Subtitrări animate": "Adaugă în CapCut subtitrări mari, animate pe cuvânt. Nu le cere generatorului.",
  "Intro cu voce AI": "Adaugă în față o intro scurtă cu voce AI, înainte de sunetul real.",
  "Imagini generate AI": "Generează separat imagini sau clipuri AI și folosește-le ca inserturi.",
  "Hook vizual de 3 secunde": "Pune în primele 3 secunde un cadru vizual puternic, înainte de prima replică.",
  "Elemente 3D peste video": "Adaugă elemente 3D și indicatoare peste video, la fiecare câteva secunde.",
};

const BASE_NEGATIVE = [
  "subtitles", "on-screen text", "watermark", "invented logo", "tattoos", "zoom", "jump cut",
  "cinematic look", "gimbal glide", "beauty filter", "plastic skin", "morphing",
];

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
    "Se numește {produs}. Intri pe site, completezi comanda și plătești abia când ți-l aduce curierul.",
    "Nu plătești nimic acum: vine la ușă și plătești la livrare.",
    "Apasă pe butonul de mai jos și completează comanda, durează un minut.",
    "{produs}, comanzi pe site și plătești la livrare.",
  ],
];

// Questions for the formats where somebody asks (street, interview, podcast)
export const QUESTION_IDEAS: string[][] = [
  [
    "Ce vă supără cel mai tare la {problema}?",
    "Dumneavoastră cum faceți față la {problema}?",
    "Ați încercat ceva pentru {problema}?",
  ],
  [
    "Și ce ați face dacă ar exista o soluție simplă?",
    "Ați vrea să aflați cum se rezolvă {problema}?",
  ],
  [
    "Și unde se găsește {produs}?",
    "Cum se comandă {produs}?",
  ],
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

function slug(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase();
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

export interface ClipOutput {
  mode: CamMode;
  json: Record<string, unknown>;
  prompt: string;
  negative: string;
}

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

export function buildClip(
  index: number,
  setup: Setup,
  avatar: Avatar,
  refOpts: RefOptions,
  ctx: Ctx,
  lines: string[],
  question = "",
): ClipOutput {
  const r = resolveSetup(setup, avatar, ctx);
  const fmt = FORMAT_TRAITS[r.format] ?? FORMAT_TRAITS["Vorbit direct la cameră"];
  const mode = r.mode;
  const p = pronouns(avatar);
  const product = ctx.product.trim() || "[PRODUS]";
  const problem = ctx.problem.trim() || "[PROBLEMA CLIENTULUI]";
  const hasProduct = index > 0;
  const faceless = r.cast === "faceless";
  const talksToLens = r.cast !== "voiceover" && !faceless;

  // The question: required in the first clip of a format with a question, optional in the next ones
  const questionText = question.trim() || (index === 0 && r.asksQuestion ? "[ÎNTREBAREA]" : "");
  const hasQuestion = r.asksQuestion && questionText !== "";
  const askerOnScreen = r.asker === "onscreen";

  // Reference slots, face first. The avatar and the product are never described, only their role
  const refs: { file: string; use: string; line: string }[] = [];
  const slotOf: Record<string, number> = {};
  const addRef = (key: string, file: string, use: string, line: (n: number) => string) => {
    slotOf[key] = refs.length + 1;
    refs.push({ file, use, line: line(refs.length + 1) });
  };
  if (!faceless) {
    addRef("avatar", "[AVATAR]", "character identity: ALWAYS FIRST", (n) =>
      `Image ${n}: the ${p.noun}, reproduce ${p.o} exactly as shown: face, hair, glasses, jewelry and outfit.`);
  }
  if (hasProduct) {
    addRef("product", "[PRODUS]", "the product", (n) => `Image ${n}: the product, reproduce it exactly as shown.`);
  }
  if (refOpts.location) {
    addRef("location", "[LOCAȚIE]", "the location", (n) => `Image ${n}: the location, reproduce the setting as shown.`);
  }
  if (refOpts.other) {
    addRef("other", "[ALT PERSONAJ]", "second person", (n) => `Image ${n}: the second person, reproduce them exactly as shown.`);
  }

  const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
  const avatarRef = faceless ? "the narrator" : `the ${p.noun} from image ${slotOf.avatar}`;
  const productRef = hasProduct ? `the product from image ${slotOf.product}` : "";
  const second = refOpts.other ? `the second person from image ${slotOf.other}` : "the second person";
  const secondWord = askerOnScreen ? "the host" : second;
  const placeholderLine = "[REPLICA]";
  const spoken = lines.length > 0 ? lines : [placeholderLine];
  const ambient = AMBIENT[r.placeClass];
  const outdoors = r.placeClass === "street" || r.placeClass === "outdoor";
  const scene = refOpts.location
    ? `the location from image ${slotOf.location}`
    : sceneOf(r.format, r.filming, ctx.location) || "an ordinary everyday place";

  // Hands: a microphone held by the speaker takes one hand
  const selfMic = r.mic === "self";
  const freeHand = mode === "SELFIE" ? "free hand" : "right hand";
  const micLine = ({
    "interviewer-hand": `A hand of the unseen interviewer holds a handheld microphone toward ${p.o}, entering the frame from the lower edge. Only the hand and the microphone are ever visible, the interviewer is never seen.`,
    desk: "Two table microphones on small stands sit between them, fixed in place.",
    self: `${p.S} holds a handheld microphone in ${p.p} left hand near ${p.p} chin and speaks toward it naturally, ${p.p} ${freeHand} stays free.`,
  } as Record<string, string>)[r.mic ?? ""] ?? "";

  const questionVoice = askerOnScreen
    ? `The host's voice, a different voice from ${p.pp},`
    : `The interviewer's off-screen voice, a different voice from ${p.pp},`;
  const voiceOver = r.cast === "voiceover";

  // The camera-free prompt: AI presenter, 3D animation, AI drama, or any format with "Fără cameră"
  if (mode === "NONE") {
    const stage = refOpts.location
      ? `the location from image ${slotOf.location}`
      : ctx.location.trim() || fmt.stage || scene;
    const beatText = (() => {
      const asked = hasQuestion ? `The question is asked off-screen first${askerOnScreen ? " by the host" : ""}, then the answer follows. ` : "";
      if (faceless) {
        return [
          "The scene opens right on the problem, shown as a clear visual metaphor, with the narration starting at about half a second.",
          "The scene shows the viewer recognising the problem, then the solution enters the frame.",
          "The product from the reference image is shown clearly and used, then the closing line tells the viewer how to order.",
        ][index];
      }
      return [
        `${asked}The scene opens right on the problem: ${avatarRef} is already inside it (${problem}), the first spoken line at about half a second.`,
        `${asked}${cap(avatarRef)} shows recognition, then relief, and the solution enters the frame.`,
        `${asked}${cap(avatarRef)} uses the product from the reference image, clearly visible, then the closing line tells the viewer how to order.`,
      ][index];
    })();
    const voiceLine = faceless
      ? `Narration: a warm narrator voice, normal speaking volume, unhurried, the same voice in all three clips. Spoken lines in Romanian, plain everyday words: ${spoken.map((l, i) => `${i + 1}. "${l}"`).join(" ")}`
      : `Voice: warm, normal speaking volume, unhurried, the same voice in all three clips${hasQuestion ? `; the questioner has a different voice` : ""}. Spoken lines in Romanian, plain everyday words: ${[
          ...(hasQuestion ? [`${questionVoice.replace(/,$/, "")} asks: "${questionText}"`] : []),
          ...spoken.map((l) => `${p.s} ${voiceOver ? "says as a calm voice-over, lips closed" : hasQuestion ? "answers" : "says to the camera"}: "${l}"`),
        ].map((l, i) => `${i + 1}. ${l}`).join(" ")}`;
    const plain = [
      `Vertical 9:16 video, ${CLIP_SECONDS} seconds. Style: ${fmt.style}.`,
      `Setting: ${stage}.`,
      `Topic: ${product}, which helps with ${problem}. Viewer: ${ctx.audience.trim() || "[PUBLIC]"}.`,
      refs.map((x) => x.line).join(" "),
      micLine,
      r.secondPerson && !faceless ? `${secondWord.charAt(0).toUpperCase()}${secondWord.slice(1)} is in the scene${refOpts.other ? "" : ", in plain everyday clothing"}${askerOnScreen ? ", asking the question" : ", reacting naturally"}.` : "",
      beatText,
      voiceLine,
      `Ambient sound: ${ambient}.`,
      "Smooth natural motion, consistent look from the first frame to the last.",
    ].filter(Boolean).join("\n");
    const negParts = ["subtitles", "on-screen text", "watermark", "invented logo", "morphing", "garbled text", "distorted hands"];
    if (r.secondPerson) negParts.push("third person");
    const negative = negParts.join(", ");
    return {
      mode,
      prompt: plain,
      negative,
      json: {
        project: "[BRAND]",
        asset_type: "video_ad_clip",
        episode_id: `${slug(product)}_${slug(r.format)}_clip${index + 1}`,
        clip: `${index + 1}/3`,
        beat: BEATS[index].name,
        target_model: "Omniflash",
        duration_seconds: CLIP_SECONDS,
        aspect_ratio: "9:16 vertical",
        reference_upload_order: refs.map((x, i) => ({ slot: i + 1, file: x.file, use: x.use })),
        final_prompt: plain,
        negative_prompt: negative,
        qc_checklist: ["Același look în toate cele 3 clipuri", "Un singur produs, fără etichetă topită", "Replicile exacte, cu buzele sincronizate"],
      },
    };
  }

  // Camera block (one mode per clip)
  const filmer = r.cast === "interviewed" && r.asker === "offscreen"
    ? "Filmed by a friend about one meter away, camera at chest height, reframing a beat late. The interviewer stands next to the friend, just out of frame. Handheld, never smooth. Nobody who is filming or interviewing is ever seen."
    : "Filmed by a friend about one meter away, camera at chest height, reframing a beat late. Handheld, never smooth. The person filming is never seen.";
  const cameraBlock = {
    SELFIE: `${p.S} films ${p.r} with the front camera held at arm's length slightly above eye level, elbow bent. ${p.P} elbow keeps bending and straightening, ${p.p} wrist rotates and the frame swings, small overshoot when ${p.s} stops, then corrects. Handheld, never smooth.`,
    PROPPED: `The picture comes from a fixed camera position about 70 cm in front of ${p.o}, slightly below eye level and tilted a few degrees. The camera itself is never part of the scene: the table and shelves hold only the objects named in the scene map, with no phone, stand, tripod, cable or recording screen anywhere in the picture. ${r.secondPerson ? "both people are" : `both of ${p.p} hands are`} free. A faint hand-placed tilt, never a smooth glide.`,
    COMPANION: filmer,
    TRIPOD: `Locked-off tripod shot at eye level, ${r.secondPerson ? "both people" : p.s} framed from the chest up, steady frame, a very slight settle in the first second, no push-ins and no glides.`,
  }[mode];

  const hand = mode === "SELFIE" ? "free hand" : "right hand";
  const onSurface = !outdoors; // outdoors there is no table to put the product on, it is held from the start
  const toLens = talksToLens ? "straight at the lens" : "at what she is doing, never at the lens";
  const sayTo = talksToLens ? "straight to the lens" : "";
  const expression = [
    `${p.S} is tired and a little annoyed, caught in the middle of the problem. Casual unposed posture, weight on one leg, messy human movement. ${p.P} ${hand} always has a job.`,
    `${p.S} looks ${toLens}, recognition then relief on ${p.p} face, a small natural smile. Casual unposed posture, never frozen.${hasProduct ? "" : ` ${p.P} ${hand} always has a job.`}`,
    `${p.S} is warm and relaxed, speaking plainly like to a neighbor, a small natural smile. Casual unposed posture, never frozen.`,
  ][index];

  const productHand = selfMic ? `${p.p} right hand` : `${p.p} ${freeHand}`;
  const productBlock = hasProduct
    ? (index === 1 && onSurface
        ? `${productRef} sits on the nearest surface, visible from the first frame, at its real size. There is only one product in the whole video.`
        : `${productRef} is in ${productHand} from the first frame, held loosely at chest height${index === 1 ? ", at its real size" : ""}. ${selfMic ? "The microphone stays in the other hand." : `${p.P} other hand is empty.`} There is only one product in the whole video.`)
    : (r.filming === "Cu obiect în mână"
        ? `No product in this clip: ${p.s} holds an ordinary everyday object such as a mug in one hand.`
        : "");

  // What the second person does
  const partner = !r.secondPerson ? ""
    : askerOnScreen ? `${cap(secondWord)} listens between the questions, small nods.`
    : `${secondWord.charAt(0).toUpperCase()}${secondWord.slice(1)} reacts silently with a small nod or a look, never speaking.`;

  const askLead = hasQuestion
    ? (askerOnScreen
        ? `${secondWord.charAt(0).toUpperCase()}${secondWord.slice(1)} asks the question${r.mic === "desk" ? " across the table" : ""}.`
        : `The interviewer's off-screen voice asks the question${r.mic === "interviewer-hand" ? " while the microphone moves toward " + p.o : ""}.`)
    : "";

  const answerStart = hasQuestion ? `${p.S} starts answering right away, mid-thought.` : "";
  const flavorBit = index === 0 && fmt.flavor ? ` ${p.S} has ${fmt.flavor}.` : "";
  const hookVisual = setup.editing === "Hook vizual de 3 secunde" && index === 0;
  const firstLineAt = hookVisual ? "about two seconds, after a strong visual moment of the problem" : "about half a second";

  const timeline = ((): string[] => {
    if (index === 0) {
      if (hasQuestion) {
        return [
          `[00:00-00:02] ${askLead} ${cap(avatarRef)} listens, already inside the problem (${problem}), tired and a little annoyed, mouth just starting to open.`,
          `[00:02-00:05] ${answerStart} ${p.S} reacts with the body: a small head shake, ${p.p} ${hand} goes to the spot or gestures.${flavorBit} ${partner}`.trim(),
          `[00:05-00:08] ${p.S} says the next line ${sayTo}, then ends mid-movement, turning slightly away. Not frozen.`,
        ];
      }
      return [
        talksToLens
          ? `[00:00-00:02] The video starts mid-sentence: ${avatarRef} is already inside the problem (${problem}). First line starts at ${firstLineAt}.`
          : `[00:00-00:02] The video opens on an everyday moment where ${avatarRef} is already inside the problem (${problem}). ${p.P} lips stay closed, ${p.p} voice is heard over the scene as a calm voice-over, first line at ${firstLineAt}.`,
        `[00:02-00:05] ${p.S} reacts with the body: a small head shake, ${p.p} ${hand} goes to the spot or gestures, ${p.s} looks away${talksToLens ? " and comes back to the lens" : " and carries on with what " + p.s + " was doing"}.${flavorBit} ${partner}`.trim(),
        `[00:05-00:08] ${talksToLens ? `${p.S} says the next line straight to the lens` : `The voice-over says the next line while ${p.s} keeps going about ${p.p} moment`}, then ends mid-movement, turning slightly away. Not frozen.`,
      ];
    }
    if (index === 1) {
      return [
        hasQuestion
          ? `[00:00-00:02] ${askLead} ${cap(avatarRef)} nods and starts the answer.`
          : talksToLens
            ? `[00:00-00:02] ${avatarRef} looks ${toLens} and says the first line, a small nod.`
            : `[00:00-00:02] ${avatarRef} looks ${toLens}; the voice-over says the first line while ${p.s} gives a small nod.`,
        onSurface
          ? `[00:02-00:05] Eyebrows lift, a light smile; ${p.s} glances at the surface where ${productRef} has been sitting since the first frame. ${partner}`.trim()
          : `[00:02-00:05] Eyebrows lift, a light smile; ${p.s} glances down at ${productRef} in ${productHand}. ${partner}`.trim(),
        onSurface
          ? `[00:05-00:08] ${p.S} picks up ${productRef} with ${p.p} ${freeHand}, holds it loosely at chest height, slightly tilted, and ${talksToLens ? "says" : "the voice-over says"} the last line. Ends mid-movement.`
          : `[00:05-00:08] ${p.S} lifts ${productRef} a little higher, slightly tilted, and ${talksToLens ? "says" : "the voice-over says"} the last line. Ends mid-movement.`,
      ];
    }
    return [
      hasQuestion
        ? `[00:00-00:02] ${askLead} ${cap(avatarRef)} already holds ${productRef} loosely in ${productHand} and starts the answer.`
        : talksToLens
          ? `[00:00-00:02] ${avatarRef} is already talking, ${productRef} loosely in ${productHand}, first line starts at about half a second.`
          : `[00:00-00:02] ${avatarRef} is already in motion, ${productRef} loosely in ${productHand}, the voice-over starts at about half a second.`,
      `[00:02-00:05] ${p.S} turns the product slightly toward the lens and back, a small natural gesture, while ${talksToLens ? "saying" : "the voice-over says"} the benefit line. ${partner}`.trim(),
      talksToLens
      ? `[00:05-00:08] ${p.S} says the closing line about ordering, lowers the product, glances away. Ends mid-movement, not an ad pose.`
      : `[00:05-00:08] The voice-over says the closing line about ordering while ${p.s} lowers the product and glances away. Ends mid-movement, not an ad pose.`,
    ];
  })();

  const sfx = [
    "soft fabric rustle, small hand sounds",
    hasProduct ? "a light tap as the product is touched" : "",
    r.mic === "interviewer-hand" || r.mic === "self" ? "a faint touch sound as the microphone moves" : "",
  ].filter(Boolean).join(", ");

  // The place sets what else is in the picture
  const secondAction = FILMING_TRAITS[r.filming].kind === "walk" ? `walks next to ${avatarRef} at the same pace` : "stays in the same spot, doing one small continuous action";
  const background = (() => {
    const lines: string[] = [];
    if (refOpts.other) {
      lines.push(`The second person from image ${slotOf.other} ${secondAction}. Nobody is frozen, nobody steps between the camera and ${avatarRef}.`);
    } else if (r.secondPerson) {
      lines.push(`${secondWord.charAt(0).toUpperCase()}${secondWord.slice(1)} (plain everyday clothing, not described further) ${secondAction}. Nobody else is in the picture.`);
    }
    if (outdoors) {
      lines.push(`Real but unremarkable surroundings. A few passers-by far behind ${p.o}, out of focus, walk past without looking at the lens; nobody steps between the camera and ${avatarRef}.`);
    } else if (!refOpts.other && !r.secondPerson) {
      lines.push(`Lived-in but believable, not staged. No other people are in view${r.mic === "interviewer-hand" ? ", apart from the hand with the microphone" : ""}.`);
    }
    return lines.join(" ");
  })();

  const sceneMap = outdoors
    ? `Setting: ${scene}. The place stays the same for the whole video; only distant passers-by move, and nothing is added, removed or rearranged near ${avatarRef}.`
    : `Setting: ${scene}. These same people and objects stay in the same places for the whole video; nothing is added, removed or rearranged.${r.placeClass === "car" ? "" : " Doors stay closed."}`;

  const look = mode === "TRIPOD"
    ? `Clean vertical video, 9:16, ${CLIP_SECONDS} seconds, one continuous take, filmed on a professional camera on a tripod. One constant soft light source, the light never changes. Natural colors, natural skin, shallow depth of field, a live feel and not a polished commercial.`
    : `Raw vertical phone video, 9:16, ${CLIP_SECONDS} seconds, one continuous take, filmed on a recent iPhone. One constant light source, the light never changes. Straight-from-phone colors, soft phone detail, slight digital noise.`;
  const audioOn = hasQuestion ? `${ambient}, ${p.p} voice and the questioner's voice` : talksToLens ? `${ambient} and ${p.p} voice` : `${ambient} and ${p.p} voice-over`;

  const voices = hasQuestion
    ? `Voices: ${avatarRef} speaks in warm, casual, normal speaking volume, the same voice in all three clips. The ${askerOnScreen ? "host" : "interviewer"} asks in a different voice, also the same in all three clips. One person speaks at a time.`
    : `Voices: ${avatarRef} speaks in warm, casual, normal speaking volume, the same voice in all three clips.${talksToLens ? "" : ` ${p.P} lips stay closed, the voice is heard over the scene.`} One person speaks at a time.`;

  const spokenLines = [
    ...(hasQuestion ? [`${questionVoice} asks: "${questionText}"`] : []),
    ...spoken.map((l) =>
      talksToLens
        ? `The ${p.noun} ${hasQuestion ? "answers" : "says to the camera"}: "${l}"`
        : `The ${p.noun}'s calm voice-over, lips closed: "${l}"`),
  ].map((l, i) => `${i + 1}. ${l}`).join("\n");

  const finalPrompt = [
    `[FORMAT & LOOK]\nAUDIO ON: ${audioOn}. ${look} Format: ${fmt.style}.`,
    `[REFERENCES]\n${refs.map((x) => x.line).join("\n")}`,
    `[CREATOR]\n${expression} ${p.P} face matches image ${slotOf.avatar} exactly in every frame.`,
    hasProduct || productBlock ? `[PRODUCT]\n${productBlock}` : "",
    micLine ? `[PROPS]\n${micLine}${FILMING_TRAITS[r.filming].kind === "screen" ? " The screen in view never shows readable text." : ""}` : "",
    `[CAMERA]\n${cameraBlock} The lens never zooms.${mode === "TRIPOD" ? " The camera is never seen." : mode === "PROPPED" ? "" : " The filming phone is never seen."}`,
    `[SCENE MAP]\n${sceneMap}`,
    `[BACKGROUND]\n${background}`,
    `[OBJECTS & PHYSICS]\nSolid objects stay solid: hands, product${r.mic ? ", microphones" : ""} and furniture never pass through each other.`,
    `[TIMELINE]\n${timeline.join("\n")}`,
    `[AUDIO]\nAmbient noise: ${ambient}\nSFX: ${sfx}\n${voices}`,
    `[SPOKEN LINES]\n${spokenLines}`,
  ].filter(Boolean).join("\n\n");

  const negParts = [...BASE_NEGATIVE];
  if ((mode === "PROPPED" || mode === "COMPANION") && FILMING_TRAITS[r.filming].kind !== "screen") negParts.push("visible phone", "recording screen");
  if (hasProduct) negParts.push("second product", "duplicate product", "melting label", "garbled text on the label");
  if (mode === "SELFIE") negParts.push("outstretched arm");
  if (mode === "COMPANION") negParts.push("operator's hands or knees");
  if (mode === "TRIPOD") negParts.push("handheld shake");
  if (r.mic) negParts.push("second microphone", "microphone melting into the hand");
  if (r.mic === "interviewer-hand") negParts.push("interviewer's face");
  if (outdoors) negParts.push("people staring at the camera");
  if (avatar.age === "older") negParts.push("younger face");
  const negative = negParts.slice(0, 20).join(", ");

  const qc = [
    mode === "TRIPOD" ? "Cadru fix pe trepied, fără mișcare lină de dolly" : "Pare filmat cu telefonul: tremur ușor, fără zoom, fără mișcare lină de dolly",
    "Aceeași persoană ca în referință, cu piele cu pori, fără filtru",
    hasProduct ? "Un singur produs, aceeași formă, eticheta nu se topește" : "Niciun produs în cadru în acest clip",
    "Replicile exacte, buzele sincronizate, încap în 8 secunde",
    ...(mode === "PROPPED" || mode === "COMPANION" ? ["Niciun telefon, trepied sau ecran de înregistrare nu apare în cadru"] : []),
    "Final în mișcare, nu înghețat",
    ...(hasQuestion ? ["Întrebarea se aude clar, în prima secundă, cu o altă voce decât a răspunsului"] : []),
  ];

  return {
    mode,
    prompt: finalPrompt,
    negative,
    json: {
      project: "[BRAND]",
      asset_type: "video_ugc",
      episode_id: `${slug(product)}_${slug(r.format)}_clip${index + 1}`,
      version: "1.0",
      clip: `${index + 1}/3`,
      beat: BEATS[index].name,
      target_model: "Omniflash",
      duration_seconds: CLIP_SECONDS,
      aspect_ratio: "9:16 vertical",
      reference_upload_order: refs.map((x, i) => ({ slot: i + 1, file: x.file, use: x.use })),
      final_prompt: finalPrompt,
      negative_prompt: negative,
      qc_checklist: qc,
    },
  };
}
