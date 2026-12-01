"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Clapperboard, Copy, Dices, Lightbulb, Shuffle } from "lucide-react";

type Camera = "phone" | "studio" | "nocam";
type Goal = "proven" | "newformat" | "fatigue";
type Speed = "fast" | "batch" | "team";
type Tab = "picker" | "matrix" | "clips";
type CamMode = "SELFIE" | "PROPPED" | "COMPANION" | "NONE";

interface Item {
  label: string;
  is2026?: boolean;
}

interface Column {
  num: string;
  short: string;
  items: Item[];
}

interface Setup {
  title: string;
  camera: string;
  format: string;
  filming: string;
  editing: string;
  hookTip?: string;
}

interface Blueprint extends Setup {
  tags: string[];
  is2026?: boolean;
  why: string;
  hookTip: string;
}

// The four columns: 3 x 13 x 10 x 9 = 3.510 combinations
const MATRIX: Column[] = [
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

const BLUEPRINTS: Blueprint[] = [
  {
    title: "Mărturisire din mașină",
    camera: "Telefon", format: "Vorbit direct la cameră", filming: "În mașină", editing: "Text mare în primele secunde",
    tags: ["phone", "fast", "proven", "fatigue"],
    why: "Arată ca un videoclip trimis de o cunoștință, nu ca o reclamă. Omul nu dă scroll pentru că nu „simte” publicitatea.",
    hookTip: "Începe din mijlocul propoziției, cu o problemă spusă pe nume, și pune pe ecran aceeași frază scrisă mare.",
  },
  {
    title: "Povestea spusă din mers",
    camera: "Telefon", format: "Vorbit direct la cameră", filming: "Selfie, în mers", editing: "Subtitrări animate",
    tags: ["phone", "fast", "proven", "fatigue"],
    why: "Mișcarea și fundalul care se schimbă țin ochiul pe ecran mai mult decât un cadru fix.",
    hookTip: "Intră în cadru vorbind, fără pauză înainte de primul cuvânt.",
  },
  {
    title: "Voce din off peste viața de zi cu zi",
    camera: "Telefon", format: "Voce peste imagini", filming: "Din spatele scenei", editing: "Inserturi cu imagini",
    tags: ["phone", "fast", "team", "fatigue"],
    why: "Scene reale din gospodărie sau din curte, cu o voce calmă peste ele. Pentru public mai în vârstă se simte sincer și liniștit.",
    hookTip: "Prima imagine trebuie să arate exact momentul în care apare problema.",
  },
  {
    title: "Produsul în mână, spus simplu",
    camera: "Telefon", format: "UGC", filming: "Cu obiect în mână", editing: "Inserturi cu imagini",
    tags: ["phone", "team", "proven", "fatigue"],
    why: "O altă față pe ecran schimbă și cui îi este arătată reclama. Oamenii au încredere în cineva care seamănă cu ei.",
    hookTip: "Ține produsul în cadru din prima secundă și spune ce face, într-o singură frază.",
  },
  {
    title: "Mesaj vocal pus pe ecran",
    camera: "Telefon", format: "Reel cu text pe ecran", filming: "Ecran partajat", editing: "Text mare în primele secunde",
    tags: ["phone", "fast", "batch", "newformat"],
    why: "Un schimb de mesaje cu un client mulțumit, citit cu voce tare, are aer de dovadă reală și se face în câteva minute.",
    hookTip: "Arată prima replică a clientului în primele 2 secunde, cu fraza cea mai puternică subliniată.",
  },
  {
    title: "Înainte și după, la tablă",
    camera: "Telefon", format: "Vorbit direct la cameră", filming: "La tablă", editing: "Hook vizual de 3 secunde",
    tags: ["phone", "studio", "batch", "proven", "newformat"],
    why: "Un desen simplu cu problema și soluția explică mecanismul fără cuvinte complicate.",
    hookTip: "Ai deja jumătate din desen făcut când începe videoclipul, ca omul să încerce să-l citească.",
  },
  {
    title: "Interviu de studio cu expertul",
    camera: "Cameră pro / studio", format: "Interviu", filming: "Cu microfon în mână", editing: "Ecran împărțit",
    tags: ["studio", "batch", "proven", "newformat"],
    why: "Când cineva altcineva pune întrebările, mesajul pare confirmat din exterior, nu auto-lăudat.",
    hookTip: "Deschide cu cea mai sceptică întrebare pe care o are cumpărătorul, pusă de cineva din afara cadrului.",
  },
  {
    title: "Întrebări pe stradă",
    camera: "Telefon", format: "Întrebări pe stradă", filming: "Cu microfon în mână", editing: "Subtitrări animate",
    tags: ["phone", "studio", "batch", "newformat", "fatigue"],
    is2026: true,
    why: "Răspunsurile unor oameni obișnuiți opresc scroll-ul, pentru că fiecare vrea să audă ce spun alții.",
    hookTip: "Pune întrebarea în prima secundă și taie direct la cel mai tare răspuns.",
  },
  {
    title: "Animație 3D care explică problema",
    camera: "Fără cameră", format: "Animație 3D fără față", filming: "Scenă vizuală", editing: "Elemente 3D peste video",
    tags: ["nocam", "team", "proven", "newformat", "fatigue"],
    is2026: true,
    why: "Nu cere filmare și se deosebește clar de toate reclamele cu oameni care vorbesc la cameră.",
    hookTip: "Pune o metaforă vizuală clară în primul cadru, de exemplu durerea ca un obiect care apasă.",
  },
  {
    title: "Mini-dramă cu problema clientului",
    camera: "Fără cameră", format: "Mini-dramă AI", filming: "Scenă vizuală", editing: "Imagini generate AI",
    tags: ["nocam", "team", "newformat", "fatigue"],
    is2026: true,
    why: "Se citește ca divertisment și arată exact situația în care se recunoaște cumpărătorul.",
    hookTip: "Începe în plin conflict, cu o replică scurtă și directă, apoi treci la soluție.",
  },
  {
    title: "Avatar AI cu 10 deschideri diferite",
    camera: "Fără cameră", format: "Avatar AI", filming: "Scenă vizuală", editing: "Hook vizual de 3 secunde",
    tags: ["nocam", "team", "fast", "fatigue"],
    is2026: true,
    why: "Poți testa zece deschideri și zece tipuri de persoană într-o după-amiază, fără să filmezi nimic.",
    hookTip: "Combină avatarul din intro cu dovadă reală (poze sau mărturii) până în secunda 5.",
  },
  {
    title: "Birou de expert cu elemente 3D",
    camera: "Cameră pro / studio", format: "Vorbit direct la cameră", filming: "Birou cu laptop", editing: "Elemente 3D peste video",
    tags: ["studio", "batch", "proven"],
    is2026: true,
    why: "Un cadru clasic de birou, dar cu cifre și diagrame care apar pe parcurs, ca atenția să nu scadă după secunda 30.",
    hookTip: "Fă să apară un element vizual la fiecare 2–3 secunde, legat de o cifră sau de un mecanism concret.",
  },
];

const CAMERA_OPTS: { val: Camera; title: string; sub: string }[] = [
  { val: "phone", title: "Telefon", sub: "Rapid, arată ca o postare normală" },
  { val: "studio", title: "Cameră pro / studio", sub: "Calitate mai bună, mai multă autoritate" },
  { val: "nocam", title: "Fără cameră", sub: "Animație 3D, avatar AI, mini-dramă" },
];

const GOAL_OPTS: { val: Goal; title: string; sub: string }[] = [
  { val: "proven", title: "Unghi care deja vinde", sub: "Vreau variație vizuală ca să scalez" },
  { val: "newformat", title: "Format nou de testat", sub: "Vreau un rezultat clar, fără amestec" },
  { val: "fatigue", title: "Reclamele obosesc", sub: "Frecvența crește, CPA-ul urcă" },
];

const SPEED_OPTS: { val: Speed; title: string; sub: string }[] = [
  { val: "fast", title: "5–15 minute", sub: "Filmez singur, azi" },
  { val: "batch", title: "1–2 ore", sub: "O sesiune cu un editor sau videograf" },
  { val: "team", title: "Fără să filmez eu", sub: "Editor, creatori UGC sau instrumente AI" },
];

const QUESTIONS = [
  { key: "camera", title: "Cu ce vrei să filmezi?", opts: CAMERA_OPTS },
  { key: "goal", title: "Ce testezi acum?", opts: GOAL_OPTS },
  { key: "speed", title: "Cât timp de producție ai?", opts: SPEED_OPTS },
] as const;

// ---------------------------------------------------------------------------
// Video prompts for OmniFlash: 3 clips of 8 seconds, one per beat of the ad
// ---------------------------------------------------------------------------

const CLIP_SECONDS = 8;
const MAX_WORDS_PER_CLIP = 18;

const BEATS = [
  { name: "Durerea", hint: "Începe direct în problemă. Hook în primele 2 secunde." },
  { name: "Identificare + soluție", hint: "„Ți se întâmplă și ție”, apoi apare soluția." },
  { name: "Produs + CTA + cum comanzi", hint: "Produsul în mână, apelul la acțiune și pașii scurți ai comenzii." },
] as const;

const FORMAT_SCENE: Record<string, string> = {
  "Vorbit direct la cameră": "a person speaks straight into the lens, mid-thought, natural expressions",
  "UGC": "an everyday customer shows and talks about the product as if recording for friends",
  "Reel cu text pe ecran": "short reel, the message carried by what the person says and does, quick natural moves",
  "Fragment de podcast": "two people at a table with microphones, a clip from a longer conversation",
  "Voce peste imagini": "real everyday scenes with a calm voice-over speaking over them",
  "Mărturie client": "a customer tells their own situation, simple and sincere",
  "Reacție la ceva": "a person reacts to something on a phone or screen, then explains why it matters",
  "Interviu": "an interviewer off-camera asks questions, the expert answers directly",
  "Scenetă": "a short two-person sketch that plays out the problem in a relatable situation",
  "Întrebări pe stradă": "a street interviewer with a microphone asks passers-by one question",
  "Animație 3D fără față": "faceless 3D animation, a visual metaphor that explains the problem and the fix",
  "Avatar AI": "a realistic AI presenter speaks to camera, neutral background",
  "Mini-dramă AI": "a short AI-generated drama that starts in the middle of the conflict",
};

const FILMING_SCENE: Record<string, string> = {
  "Selfie, stând pe loc": "an ordinary room at home, the person standing still",
  "Selfie, în mers": "an ordinary place the person walks through while talking",
  "La birou": "sitting at a desk in a calm indoor setting",
  "Birou cu laptop": "a desk with an open laptop, home-office feel",
  "În mașină": "a parked car, the person in the driver or passenger seat, daylight through the windows",
  "La tablă": "next to a whiteboard with a simple hand-drawn diagram",
  "Cu microfon în mână": "an everyday place, a handheld microphone held toward the speaker",
  "Cu obiect în mână": "an everyday room, the person holding the product casually",
  "Din spatele scenei": "a candid everyday place, as if a friend is filming",
  "Ecran partajat": "a desk with a phone or laptop screen in view as proof",
  "Scenă vizuală": "a designed visual stage with no real location",
};

// Which phone camera mode each filming setting uses (the guide allows one mode per clip)
const FILMING_MODE: Record<string, CamMode> = {
  "Selfie, stând pe loc": "SELFIE",
  "Selfie, în mers": "SELFIE",
  "La birou": "PROPPED",
  "Birou cu laptop": "PROPPED",
  "În mașină": "PROPPED",
  "La tablă": "PROPPED",
  "Cu microfon în mână": "COMPANION",
  "Cu obiect în mână": "SELFIE",
  "Din spatele scenei": "COMPANION",
  "Ecran partajat": "PROPPED",
};

const PROPPED_ON: Record<string, string> = {
  "În mașină": "the dashboard",
  "La birou": "a mug on the desk",
  "Birou cu laptop": "the laptop screen",
  "La tablă": "a shelf",
  "Ecran partajat": "a stand on the desk",
};

const AMBIENT: Record<string, string> = {
  "În mașină": "car cabin hum and faint road noise",
  "Selfie, în mers": "light footsteps and soft outdoor ambience",
};

// Editing settings are done in the editing app after the clips are generated
const EDITING_NOTE: Record<string, string> = {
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
const IDEAS: string[][] = [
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

interface Avatar {
  gender: "woman" | "man";
  age: "young" | "older";
}

interface RefOptions {
  location: boolean;
  other: boolean;
}

interface Ctx {
  product: string;
  problem: string;
  audience: string;
  location: string;
}

function pronouns(a: Avatar) {
  return a.gender === "woman"
    ? { s: "she", S: "She", o: "her", p: "her", P: "Her", r: "herself", noun: "woman" }
    : { s: "he", S: "He", o: "him", p: "his", P: "His", r: "himself", noun: "man" };
}

function cameraModeFor(setup: Setup, avatar: Avatar): CamMode {
  if (setup.camera === "Fără cameră") return "NONE";
  const base = FILMING_MODE[setup.filming] ?? "SELFIE";
  // Older avatars do not film selfies: somebody else holds the phone
  return base === "SELFIE" && avatar.age === "older" ? "COMPANION" : base;
}

function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function linesOf(text: string): string[] {
  return text.split("\n").map((l) => l.trim()).filter(Boolean);
}

function slug(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase();
}

interface ClipOutput {
  mode: CamMode;
  json: Record<string, unknown>;
  prompt: string;
  negative: string;
}

function buildClip(
  index: number,
  setup: Setup,
  avatar: Avatar,
  refOpts: RefOptions,
  ctx: Ctx,
  lines: string[],
): ClipOutput {
  const mode = cameraModeFor(setup, avatar);
  const p = pronouns(avatar);
  const product = ctx.product.trim() || "[PRODUS]";
  const problem = ctx.problem.trim() || "[PROBLEMA CLIENTULUI]";
  const hasProduct = index > 0;

  // Reference slots, face first. The avatar and the product are never described, only their role
  const refs: { file: string; use: string; line: string }[] = [];
  const slotOf: Record<string, number> = {};
  const addRef = (key: string, file: string, use: string, line: (n: number) => string) => {
    slotOf[key] = refs.length + 1;
    refs.push({ file, use, line: line(refs.length + 1) });
  };
  addRef("avatar", "[AVATAR]", "character identity: ALWAYS FIRST", (n) =>
    `Image ${n}: the ${p.noun}, reproduce ${p.o} exactly as shown: face, hair, glasses, jewelry and outfit.`);
  if (hasProduct) {
    addRef("product", "[PRODUS]", "the product", (n) => `Image ${n}: the product, reproduce it exactly as shown.`);
  }
  if (refOpts.location) {
    addRef("location", "[LOCAȚIE]", "the location", (n) => `Image ${n}: the location, reproduce the setting as shown.`);
  }
  if (refOpts.other) {
    addRef("other", "[ALT PERSONAJ]", "second person", (n) => `Image ${n}: the second person, reproduce them exactly as shown.`);
  }

  const avatarRef = `the ${p.noun} from image ${slotOf.avatar}`;
  const productRef = hasProduct ? `the product from image ${slotOf.product}` : "";
  const freeHand = mode === "SELFIE" ? "free hand" : "right hand";
  const placeholderLine = "[REPLICA]";
  const spoken = lines.length > 0 ? lines : [placeholderLine];
  const ambient = AMBIENT[setup.filming] ?? "quiet room tone";
  const scene = ctx.location.trim() || FILMING_SCENE[setup.filming] || "an ordinary everyday place";

  // The simpler prompt for formats without a camera (3D, AI avatar, AI drama)
  if (mode === "NONE") {
    const beatText = [
      "The scene opens right on the problem, shown as a clear visual situation, with the first spoken line at about half a second.",
      "The scene shows the viewer recognising the problem, then the solution enters the frame.",
      "The product from the reference image is shown clearly and used, then the closing line tells the viewer how to order.",
    ][index];
    const plain = [
      `Vertical 9:16 video, ${CLIP_SECONDS} seconds. Style: ${FORMAT_SCENE[setup.format] ?? setup.format}.`,
      `Topic: ${product}, which helps with ${problem}. Viewer: ${ctx.audience.trim() || "[PUBLIC]"}.`,
      refs.map((r) => r.line).join(" "),
      beatText,
      setup.hookTip && index === 0 ? `First 3 seconds: ${setup.hookTip}` : "",
      `Voice: warm, normal speaking volume, unhurried, the same voice in all three clips. Spoken lines in Romanian, plain everyday words: ${spoken.map((l, i) => `${i + 1}. "${l}"`).join(" ")}`,
      "Smooth natural motion, consistent look from the first frame to the last.",
    ].filter(Boolean).join("\n");
    const negative = ["subtitles", "on-screen text", "watermark", "invented logo", "morphing", "garbled text", "distorted hands"].join(", ");
    return {
      mode,
      prompt: plain,
      negative,
      json: {
        project: "[BRAND]",
        asset_type: "video_ad_clip",
        episode_id: `${slug(product)}_${slug(setup.format)}_clip${index + 1}`,
        clip: `${index + 1}/3`,
        beat: BEATS[index].name,
        target_model: "Omniflash",
        duration_seconds: CLIP_SECONDS,
        aspect_ratio: "9:16 vertical",
        reference_upload_order: refs.map((r, i) => ({ slot: i + 1, file: r.file, use: r.use })),
        final_prompt: plain,
        negative_prompt: negative,
        qc_checklist: ["Același look în toate cele 3 clipuri", "Un singur produs, fără etichetă topită", "Replicile exacte, cu buzele sincronizate"],
      },
    };
  }

  // Camera block (one mode per clip)
  const proppedOn = PROPPED_ON[setup.filming] ?? "a mug";
  const cameraBlock = {
    SELFIE: `${p.S} films ${p.r} with the front camera, phone at arm's length slightly above eye level, elbow bent. ${p.P} elbow keeps bending and straightening, ${p.p} wrist rotates and the frame swings, small overshoot when ${p.s} stops, then corrects. Handheld, never smooth.`,
    PROPPED: `The phone is propped against ${proppedOn}, fixed angle, slightly tilted, both of ${p.p} hands are free. A faint hand-placed tilt, never a smooth glide.`,
    COMPANION: `Filmed by a friend about one meter away, phone at chest height, reframing a beat late. Handheld, never smooth. The person filming is never seen.`,
  }[mode];

  const expression = [
    `${p.S} is tired and a little annoyed, caught in the middle of the problem. Casual unposed posture, weight on one leg, messy human movement. ${p.P} free hand always has a job.`,
    `${p.S} looks straight at the lens, recognition then relief on ${p.p} face, a small natural smile. Casual unposed posture, never frozen. ${p.P} free hand always has a job.`,
    `${p.S} is warm and relaxed, speaking plainly like to a neighbor, a small natural smile. Casual unposed posture, never frozen.`,
  ][index];

  const productBlock = hasProduct
    ? (index === 1
        ? `${productRef} sits on the nearest surface, visible from the first frame, at its real size. There is only one product in the whole video.`
        : `${productRef} is in ${p.p} ${freeHand} from the first frame, held loosely at chest height. ${p.P} other hand is empty. There is only one product in the whole video.`)
    : "";

  const timeline = [
    [
      `[00:00-00:02] The video starts mid-sentence: ${avatarRef} is already inside the problem (${problem}). First line starts at about half a second.`,
      `[00:02-00:05] ${p.S} reacts with the body: a small head shake, ${p.p} free hand goes to the spot or gestures, ${p.s} looks away and comes back to the lens.${setup.hookTip ? ` Hook idea: ${setup.hookTip}` : ""}`,
      `[00:05-00:08] ${p.S} says the next line straight to the lens, then ends mid-movement, turning slightly away. Not frozen.`,
    ],
    [
      `[00:00-00:02] ${avatarRef} looks straight at the lens and says the first line, a small nod.`,
      `[00:02-00:05] Eyebrows lift, a light smile; ${p.s} glances at the surface where ${productRef} has been sitting since the first frame.`,
      `[00:05-00:08] ${p.S} picks up ${productRef} with ${p.p} ${freeHand}, holds it loosely at chest height, slightly tilted, and says the last line. Ends mid-movement.`,
    ],
    [
      `[00:00-00:02] ${avatarRef} is already talking, ${productRef} loosely in ${p.p} ${freeHand}, first line starts at about half a second.`,
      `[00:02-00:05] ${p.S} turns the product slightly toward the lens and back, a small natural gesture, while saying the benefit line.`,
      `[00:05-00:08] ${p.S} says the closing line about ordering, lowers the product, glances away. Ends mid-movement, not an ad pose.`,
    ],
  ][index];

  const sfx = hasProduct
    ? "soft fabric rustle, small hand sounds, a light tap as the product is touched"
    : "soft fabric rustle, small hand sounds";

  const finalPrompt = [
    `[FORMAT & LOOK]\nAUDIO ON: ${ambient} and ${p.p} voice. Raw vertical phone video, 9:16, ${CLIP_SECONDS} seconds, one continuous take, filmed on a recent iPhone. Format: ${FORMAT_SCENE[setup.format] ?? setup.format}. One constant light source, the light never changes. Straight-from-phone colors, soft phone detail, slight digital noise.`,
    `[REFERENCES]\n${refs.map((r) => r.line).join("\n")}`,
    `[CREATOR]\n${expression} ${p.P} face matches image ${slotOf.avatar} exactly in every frame.`,
    hasProduct ? `[PRODUCT]\n${productBlock}` : "",
    `[CAMERA]\n${cameraBlock} The lens never zooms. The filming phone is never seen.`,
    `[SCENE MAP]\nSetting: ${refOpts.location ? `the location from image ${slotOf.location}` : scene}. These same people and objects stay in the same places for the whole video; nothing is added, removed or rearranged. Doors stay closed.`,
    refOpts.other
      ? `[BACKGROUND]\nThe second person from image ${slotOf.other} stays in the same spot doing one small continuous action. Nobody is frozen, nobody steps between the camera and ${avatarRef}.`
      : "[BACKGROUND]\nLived-in but believable, not staged. No other people are in view.",
    `[OBJECTS & PHYSICS]\nSolid objects stay solid: hands, product and furniture never pass through each other.`,
    `[TIMELINE]\n${timeline.join("\n")}`,
    `[AUDIO]\nAmbient noise: ${ambient}\nSFX: ${sfx}\nVoices: ${avatarRef} speaks in warm, casual, normal speaking volume, the same voice in all three clips. One person speaks at a time.`,
    `[SPOKEN LINES]\n${spoken.map((l, i) => `${i + 1}. The ${p.noun} says to the camera: "${l}"`).join("\n")}`,
  ].filter(Boolean).join("\n\n");

  const negParts = [...BASE_NEGATIVE];
  if (hasProduct) negParts.push("second product", "duplicate product", "melting label", "garbled text on the label");
  if (mode === "SELFIE") negParts.push("outstretched arm");
  if (mode === "COMPANION") negParts.push("operator's hands or knees");
  if (avatar.age === "older") negParts.push("younger face");
  const negative = negParts.slice(0, 20).join(", ");

  const qc = [
    "Pare filmat cu telefonul: tremur ușor, fără zoom, fără mișcare lină de dolly",
    "Aceeași persoană ca în referință, cu piele cu pori, fără filtru",
    hasProduct ? "Un singur produs, aceeași formă, eticheta nu se topește" : "Niciun produs în cadru în acest clip",
    "Replicile exacte, buzele sincronizate, încap în 8 secunde",
    "Final în mișcare, nu înghețat",
  ];

  return {
    mode,
    prompt: finalPrompt,
    negative,
    json: {
      project: "[BRAND]",
      asset_type: "video_ugc",
      episode_id: `${slug(product)}_${slug(setup.format)}_clip${index + 1}`,
      version: "1.0",
      clip: `${index + 1}/3`,
      beat: BEATS[index].name,
      target_model: "Omniflash",
      duration_seconds: CLIP_SECONDS,
      aspect_ratio: "9:16 vertical",
      reference_upload_order: refs.map((r, i) => ({ slot: i + 1, file: r.file, use: r.use })),
      final_prompt: finalPrompt,
      negative_prompt: negative,
      qc_checklist: qc,
    },
  };
}

const INITIAL_PICK = ["Telefon", "Vorbit direct la cameră", "În mașină", "Text mare în primele secunde"];

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch { /* silent */ }
    ta.remove();
  }
}

export default function FormatPickerPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [tab, setTab] = useState<Tab>("picker");
  const [camera, setCamera] = useState<Camera>("phone");
  const [goal, setGoal] = useState<Goal>("proven");
  const [speed, setSpeed] = useState<Speed>("fast");
  const [custom, setCustom] = useState<string[]>(INITIAL_PICK);
  const [product, setProduct] = useState("");
  const [problem, setProblem] = useState("");
  const [audience, setAudience] = useState("");
  const [location, setLocation] = useState("");
  const [setup, setSetup] = useState<Setup>({
    title: "Mărturisire din mașină",
    camera: INITIAL_PICK[0],
    format: INITIAL_PICK[1],
    filming: INITIAL_PICK[2],
    editing: INITIAL_PICK[3],
    hookTip: BLUEPRINTS[0].hookTip,
  });
  const [avatar, setAvatar] = useState<Avatar>({ gender: "woman", age: "older" });
  const [refOpts, setRefOpts] = useState<RefOptions>({ location: false, other: false });
  const [clipText, setClipText] = useState<string[]>(["", "", ""]);
  const [ideasOpen, setIdeasOpen] = useState<number | null>(null);
  const [toast, setToast] = useState("");
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const sessionUser = session?.user as { activeRole?: string; isSuperadminOrg?: boolean } | undefined;
  const isSuperadmin = sessionUser?.activeRole === "owner" && sessionUser?.isSuperadminOrg === true;

  useEffect(() => {
    if (status === "loading") return;
    if (!isSuperadmin) router.replace("/admin/orders");
  }, [status, isSuperadmin, router]);

  const top5 = useMemo(() => {
    return BLUEPRINTS.map((bp) => {
      let score = 0;
      if (bp.tags.includes(camera)) score += 5;
      if (bp.tags.includes(goal)) score += 3;
      if (bp.tags.includes(speed)) score += 3;
      if (camera === "nocam" && bp.camera === "Fără cameră") score += 4;
      if (camera === "phone" && bp.camera === "Telefon") score += 2;
      if (camera === "studio" && bp.camera === "Cameră pro / studio") score += 3;
      return { ...bp, score };
    })
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  }, [camera, goal, speed]);

  const mode = cameraModeFor(setup, avatar);
  const clips = useMemo(
    () => [0, 1, 2].map((i) => buildClip(i, setup, avatar, refOpts, { product, problem, audience, location }, linesOf(clipText[i]))),
    [setup, avatar, refOpts, product, problem, audience, location, clipText],
  );

  const launchRule =
    goal === "newformat"
      ? "Lansează fiecare format nou separat, în propriul ad set ABO, ca să primească buget dedicat și să ai un rezultat clar."
      : "Pune cele 5 formate în același ad set ABO. Dacă unul cheltuiește și nu atinge CPA-ul țintă, oprește-l ca Meta să testeze restul.";

  if (status === "loading" || !isSuperadmin) return null;

  function showToast(msg: string) {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2200);
  }

  function copyBrief(c: Blueprint) {
    const text = [
      `BRIEF VIDEO – ${c.title}`,
      `• Cameră: ${c.camera}`,
      `• Format: ${c.format}`,
      `• Filmare: ${c.filming}`,
      `• Editare: ${c.editing}`,
      `• Primele 3 secunde: ${c.hookTip}`,
      `• Lansare pe Meta: ${launchRule}`,
    ].join("\n");
    copyText(text);
    showToast(`Brief copiat: ${c.title}`);
  }

  function startClips(s: Setup) {
    setSetup(s);
    setClipText(["", "", ""]);
    setIdeasOpen(null);
    setTab("clips");
  }

  function surprise() {
    setCamera(pick<Camera>(["phone", "studio", "nocam"]));
    setGoal(pick<Goal>(["proven", "newformat", "fatigue"]));
    setSpeed(pick<Speed>(["fast", "batch", "team"]));
  }

  function spinMatrix() {
    setCustom(MATRIX.map((col) => pick(col.items).label));
  }

  function copyCustom() {
    const text = [
      "COMBINAȚIE PERSONALIZATĂ",
      `• Cameră: ${custom[0]}`,
      `• Format: ${custom[1]}`,
      `• Filmare: ${custom[2]}`,
      `• Editare: ${custom[3]}`,
    ].join("\n");
    copyText(text);
    showToast("Combinație copiată");
  }

  function addIdea(clip: number, idea: string) {
    const filled = idea
      .replace(/\{problema\}/g, problem.trim() || "problema")
      .replace(/\{produs\}/g, product.trim() || "produsul");
    setClipText((prev) => prev.map((t, i) => (i === clip ? (t.trim() ? `${t.trim()}\n${filled}` : filled) : t)));
  }

  function copyAll() {
    const text = clips
      .map((c, i) => `=== CLIP ${i + 1}/3: ${BEATS[i].name} ===\n${c.prompt}\n\nNEGATIVE: ${c.negative}`)
      .join("\n\n");
    copyText(text);
    showToast("Cele 3 prompturi copiate");
  }

  const selected = { camera, goal, speed } as const;
  const setters = { camera: setCamera, goal: setGoal, speed: setSpeed } as const;
  const maxLines = mode === "SELFIE" ? 2 : 4;

  return (
    <div className="fp-root">
      <style>{`
        @import url('https://api.fontshare.com/v2/css?f[]=satoshi@400,500,700,900&display=swap');
        .fp-root {
          --bg: #050807;
          --surface: #0b110e;
          --border: rgba(255,255,255,0.12);
          --green: #00a852;
          --green-bright: #00d46a;
          --green-soft: rgba(0,192,96,0.15);
          --indigo: #4f46e5;
          --indigo-bright: #6366f1;
          --text: #ffffff;
          --muted: rgba(255,255,255,0.7);
          --dim: rgba(255,255,255,0.5);
          --warn: #f87171;
          font-family: 'Satoshi', system-ui, -apple-system, sans-serif;
          background: var(--bg);
          color: var(--text);
          min-height: 100%;
          padding: 28px 20px 60px;
        }
        .fp-wrap { max-width: 980px; margin: 0 auto; }
        .fp-brand { display: flex; align-items: center; gap: 10px; margin-bottom: 18px; }
        .fp-logo { width: 32px; height: 32px; border-radius: 8px; background: var(--indigo-bright); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 14px; box-shadow: 0 6px 18px rgba(79,70,229,0.4); }
        .fp-brand b { font-size: 14px; display: block; line-height: 1.1; }
        .fp-brand small { font-size: 10px; color: var(--dim); }
        .fp-eyebrow { font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--green-bright); }
        .fp-h1 { font-size: 34px; font-weight: 900; line-height: 1.1; margin: 8px 0 10px; }
        .fp-lead { color: var(--muted); font-size: 16px; max-width: 640px; line-height: 1.5; }
        .fp-ctx { margin-top: 20px; }
        .fp-ctx-grid { display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap: 10px; margin-top: 8px; }
        .fp-ctx-grid input, .fp-input, .fp-select, .fp-textarea { background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 10px 12px; color: var(--text); font: 500 14px 'Satoshi', sans-serif; outline: none; width: 100%; }
        .fp-ctx-grid input:focus, .fp-input:focus, .fp-select:focus, .fp-textarea:focus { border-color: var(--indigo-bright); }
        .fp-ctx-grid input::placeholder, .fp-textarea::placeholder { color: var(--dim); }
        .fp-textarea { resize: vertical; min-height: 84px; line-height: 1.5; }
        .fp-tabs { display: inline-flex; flex-wrap: wrap; gap: 6px; margin: 22px 0 18px; padding: 4px; border: 1px solid var(--border); border-radius: 999px; background: var(--surface); }
        .fp-tab { border: 0; background: transparent; color: var(--muted); font: 700 13px 'Satoshi', sans-serif; padding: 9px 16px; border-radius: 999px; cursor: pointer; }
        .fp-tab.active { background: var(--indigo); color: #fff; }
        .fp-q { margin-bottom: 22px; }
        .fp-q h3 { font-size: 15px; font-weight: 700; margin-bottom: 10px; }
        .fp-q h3 span { color: var(--green-bright); margin-right: 8px; }
        .fp-grid { display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap: 10px; }
        .fp-opt { text-align: left; background: var(--surface); border: 2px solid var(--border); border-radius: 14px; padding: 14px 16px; color: var(--text); cursor: pointer; font-family: inherit; transition: border-color .15s, background .15s; }
        .fp-opt:hover { border-color: rgba(0,192,96,0.45); }
        .fp-opt.sel { border-color: var(--green-bright); background: var(--green-soft); }
        .fp-opt b { display: block; font-size: 15px; }
        .fp-opt small { display: block; margin-top: 3px; color: var(--muted); font-size: 12px; }
        .fp-actions { display: flex; gap: 10px; flex-wrap: wrap; margin: 6px 0 26px; }
        .fp-btn { display: inline-flex; align-items: center; gap: 8px; font: 700 14px 'Satoshi', sans-serif; padding: 11px 20px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface); color: var(--text); cursor: pointer; }
        .fp-btn.primary { background: var(--indigo); border-color: var(--indigo); }
        .fp-btn.primary:hover { background: var(--indigo-bright); }
        .fp-btn:hover { border-color: var(--green-bright); }
        .fp-banner { border: 1px solid rgba(0,192,96,0.55); background: var(--green-soft); border-radius: 16px; padding: 16px 18px; margin-bottom: 16px; }
        .fp-banner h4 { font-size: 16px; margin: 4px 0 6px; }
        .fp-banner p { color: var(--muted); font-size: 14px; line-height: 1.5; }
        .fp-card { background: var(--surface); border: 1px solid var(--border); border-radius: 18px; padding: 18px; margin-bottom: 12px; }
        .fp-card-head { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start; }
        .fp-num { font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--green-bright); }
        .fp-title { font-size: 20px; font-weight: 900; margin-top: 2px; }
        .fp-mini { border: 1px solid var(--border); background: transparent; color: var(--text); font: 700 12px 'Satoshi', sans-serif; padding: 7px 12px; border-radius: 999px; cursor: pointer; display: inline-flex; gap: 6px; align-items: center; flex-shrink: 0; }
        .fp-mini:hover { border-color: var(--indigo-bright); color: #c7d2fe; }
        .fp-mini.prompt { background: var(--indigo); border-color: var(--indigo); }
        .fp-mini.prompt:hover { background: var(--indigo-bright); color: #fff; }
        .fp-card-btns { display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end; }
        .fp-chips { display: grid; grid-template-columns: repeat(4, minmax(0,1fr)); gap: 8px; margin: 14px 0; }
        .fp-chip { border: 1px solid var(--border); border-radius: 12px; padding: 9px 11px; }
        .fp-chip.new { border-color: rgba(99,102,241,0.7); background: rgba(79,70,229,0.14); }
        .fp-chip small { display: block; font-size: 10px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--dim); }
        .fp-chip strong { font-size: 13px; }
        .fp-why { color: var(--muted); font-size: 14px; line-height: 1.5; }
        .fp-why b { color: #fff; }
        .fp-tip { margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--border); font-size: 13px; color: var(--muted); }
        .fp-tip b { color: var(--green-bright); }
        .fp-matrix { display: grid; grid-template-columns: repeat(4, minmax(0,1fr)); gap: 10px; }
        .fp-col-head { margin-bottom: 8px; }
        .fp-col-head small { display: block; font-size: 10px; color: var(--dim); letter-spacing: 0.08em; }
        .fp-col-head strong { font-size: 14px; }
        .fp-tile { width: 100%; text-align: left; display: flex; justify-content: space-between; align-items: center; gap: 6px; margin-bottom: 6px; padding: 9px 11px; border-radius: 10px; border: 1px solid var(--border); background: var(--surface); color: var(--text); font: 500 13px 'Satoshi', sans-serif; cursor: pointer; }
        .fp-tile:hover { border-color: rgba(0,192,96,0.45); }
        .fp-tile.picked { border-color: var(--green-bright); background: var(--green-soft); font-weight: 700; }
        .fp-b26 { font-size: 9px; font-weight: 700; color: #c7d2fe; background: rgba(79,70,229,0.4); padding: 2px 6px; border-radius: 999px; flex-shrink: 0; }
        .fp-remix { margin: 18px 0 14px; padding: 16px 18px; border: 1px solid rgba(0,192,96,0.55); background: var(--green-soft); border-radius: 16px; }
        .fp-remix div { font-size: 18px; font-weight: 900; margin-top: 4px; line-height: 1.4; }
        .fp-row { display: grid; grid-template-columns: repeat(4, minmax(0,1fr)); gap: 10px; margin-top: 10px; }
        .fp-field label { display: block; font-size: 11px; color: var(--dim); margin-bottom: 4px; }
        .fp-check { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--muted); padding-top: 22px; }
        .fp-note { font-size: 13px; color: var(--muted); line-height: 1.5; margin-top: 10px; }
        .fp-note b { color: #fff; }
        .fp-counter { font-size: 12px; color: var(--dim); margin-top: 6px; }
        .fp-counter.bad { color: var(--warn); font-weight: 700; }
        .fp-ideas { margin-top: 8px; display: grid; gap: 6px; }
        .fp-idea { text-align: left; background: transparent; border: 1px dashed var(--border); border-radius: 10px; color: var(--muted); font: 500 13px 'Satoshi', sans-serif; padding: 8px 10px; cursor: pointer; }
        .fp-idea:hover { border-color: var(--green-bright); color: #fff; }
        .fp-out { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 12px; }
        .fp-details { margin-top: 10px; }
        .fp-details summary { cursor: pointer; font-size: 12px; color: var(--muted); }
        .fp-pre { margin-top: 8px; max-height: 320px; overflow: auto; background: #020403; border: 1px solid var(--border); border-radius: 10px; padding: 12px; font: 12px/1.5 ui-monospace, Menlo, monospace; color: rgba(255,255,255,0.8); white-space: pre-wrap; word-break: break-word; }
        .fp-toast { position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%); background: var(--green); color: #fff; font-weight: 700; font-size: 13px; padding: 10px 18px; border-radius: 999px; z-index: 50; }
        @media (max-width: 760px) {
          .fp-grid, .fp-chips, .fp-matrix, .fp-row { grid-template-columns: 1fr 1fr; }
          .fp-ctx-grid { grid-template-columns: 1fr; }
          .fp-h1 { font-size: 26px; }
        }
        @media (max-width: 480px) {
          .fp-grid, .fp-row { grid-template-columns: 1fr; }
        }
      `}</style>

      <div className="fp-wrap">
        <div className="fp-brand">
          <div className="fp-logo">E</div>
          <div>
            <b>EMS</b>
            <small>Ecom Made Simple</small>
          </div>
        </div>

        <div className="fp-eyebrow">Tool intern · 4 coloane · 3.510 combinații</div>
        <h1 className="fp-h1">Alegere format video</h1>
        <p className="fp-lead">
          Același scenariu bun, filmat în 5 feluri diferite. Alege cum filmezi, ce testezi și cât timp ai, apoi transformă
          formatul ales în 3 clipuri de 8 secunde pentru OmniFlash.
        </p>

        <div className="fp-ctx">
          <div className="fp-eyebrow">Pentru prompturi</div>
          <div className="fp-ctx-grid">
            <input value={product} onChange={(e) => setProduct(e.target.value)} placeholder="Produs (ex: SlimGel)" />
            <input value={problem} onChange={(e) => setProblem(e.target.value)} placeholder="Problema pe care o rezolvă" />
            <input value={audience} onChange={(e) => setAudience(e.target.value)} placeholder="Publicul (ex: femei 45+, rural)" />
          </div>
        </div>

        <div className="fp-tabs">
          <button className={`fp-tab ${tab === "picker" ? "active" : ""}`} onClick={() => setTab("picker")}>
            1. Alege-mi 5 formate
          </button>
          <button className={`fp-tab ${tab === "matrix" ? "active" : ""}`} onClick={() => setTab("matrix")}>
            2. Matrice interactivă
          </button>
          <button className={`fp-tab ${tab === "clips" ? "active" : ""}`} onClick={() => setTab("clips")}>
            3. Clipuri 3 × 8s
          </button>
        </div>

        {tab === "picker" && (
          <>
            {QUESTIONS.map((q, i) => (
              <div className="fp-q" key={q.key}>
                <h3><span>{i + 1}.</span>{q.title}</h3>
                <div className="fp-grid">
                  {q.opts.map((o) => (
                    <button
                      key={o.val}
                      className={`fp-opt ${selected[q.key] === o.val ? "sel" : ""}`}
                      onClick={() => (setters[q.key] as (v: string) => void)(o.val)}
                    >
                      <b>{o.title}</b>
                      <small>{o.sub}</small>
                    </button>
                  ))}
                </div>
              </div>
            ))}

            <div className="fp-actions">
              <button className="fp-btn primary" onClick={surprise}>
                <Dices className="w-4 h-4" /> Surprinde-mă
              </button>
            </div>

            <div className="fp-banner">
              <div className="fp-eyebrow">Cum lansezi pe Meta</div>
              <h4>{goal === "newformat" ? "Fiecare format nou, separat" : "Toate cele 5 formate într-un singur ad set"}</h4>
              <p>{launchRule}</p>
            </div>

            {top5.map((c, idx) => (
              <article className="fp-card" key={c.title}>
                <div className="fp-card-head">
                  <div>
                    <div className="fp-num">Formatul 0{idx + 1}{c.is2026 ? " · NOU 2026" : ""}</div>
                    <div className="fp-title">{c.title}</div>
                  </div>
                  <div className="fp-card-btns">
                    <button className="fp-mini" onClick={() => copyBrief(c)}>
                      <Copy className="w-3 h-3" /> Copiază brief
                    </button>
                    <button className="fp-mini prompt" onClick={() => startClips(c)}>
                      <Clapperboard className="w-3 h-3" /> Creează clipuri
                    </button>
                  </div>
                </div>
                <div className="fp-chips">
                  <div className={`fp-chip ${c.camera === "Fără cameră" ? "new" : ""}`}><small>01 Cameră</small><strong>{c.camera}</strong></div>
                  <div className={`fp-chip ${c.is2026 ? "new" : ""}`}><small>02 Format</small><strong>{c.format}</strong></div>
                  <div className="fp-chip"><small>03 Filmare</small><strong>{c.filming}</strong></div>
                  <div className="fp-chip"><small>04 Editare</small><strong>{c.editing}</strong></div>
                </div>
                <p className="fp-why"><b>De ce merge:</b> {c.why}</p>
                <div className="fp-tip"><b>Primele 3 secunde:</b> {c.hookTip}</div>
              </article>
            ))}
          </>
        )}

        {tab === "matrix" && (
          <>
            <div className="fp-remix">
              <div className="fp-eyebrow">Combinația ta</div>
              <div>{custom.join("  +  ")}</div>
            </div>
            <div className="fp-actions">
              <button className="fp-btn primary" onClick={spinMatrix}>
                <Shuffle className="w-4 h-4" /> Combinație aleatoare
              </button>
              <button className="fp-btn" onClick={copyCustom}>
                <Copy className="w-4 h-4" /> Copiază brief
              </button>
              <button
                className="fp-btn"
                onClick={() =>
                  startClips({
                    title: "Combinație personalizată",
                    camera: custom[0],
                    format: custom[1],
                    filming: custom[2],
                    editing: custom[3],
                  })
                }
              >
                <Clapperboard className="w-4 h-4" /> Creează clipuri
              </button>
            </div>
            <div className="fp-matrix">
              {MATRIX.map((col, ci) => (
                <div key={col.num}>
                  <div className="fp-col-head"><small>COLOANA {col.num}</small><strong>{col.short}</strong></div>
                  {col.items.map((it) => (
                    <button
                      key={it.label}
                      className={`fp-tile ${custom[ci] === it.label ? "picked" : ""}`}
                      onClick={() => setCustom((prev) => prev.map((v, i) => (i === ci ? it.label : v)))}
                    >
                      <span>{it.label}</span>
                      {it.is2026 && <span className="fp-b26">2026</span>}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </>
        )}

        {tab === "clips" && (
          <>
            <div className="fp-remix">
              <div className="fp-eyebrow">Setup ales: {setup.title}</div>
              <div>{[setup.camera, setup.format, setup.filming, setup.editing].join("  +  ")}</div>
              <p className="fp-note">
                Poți schimba setup-ul din tab-ul 1 sau 2 (butonul „Creează clipuri”). Mod de cameră ales automat:{" "}
                <b>{mode === "NONE" ? "fără cameră (prompt simplu)" : mode === "SELFIE" ? "selfie" : mode === "PROPPED" ? "telefon pe suport" : "filmat de un prieten"}</b>
                {avatar.age === "older" && FILMING_MODE[setup.filming] === "SELFIE" && mode === "COMPANION"
                  ? ". Avatarele în vârstă nu filmează selfie, așa că clipul e filmat de altcineva."
                  : "."}
              </p>
              {EDITING_NOTE[setup.editing] && (
                <p className="fp-note"><b>Montaj (în CapCut, nu în generator):</b> {EDITING_NOTE[setup.editing]}</p>
              )}
            </div>

            <div className="fp-card">
              <div className="fp-eyebrow">Avatar și referințe</div>
              <div className="fp-row">
                <div className="fp-field">
                  <label>Avatar</label>
                  <select className="fp-select" value={avatar.gender} onChange={(e) => setAvatar((a) => ({ ...a, gender: e.target.value as Avatar["gender"] }))}>
                    <option value="woman">Femeie</option>
                    <option value="man">Bărbat</option>
                  </select>
                </div>
                <div className="fp-field">
                  <label>Vârsta avatarului</label>
                  <select className="fp-select" value={avatar.age} onChange={(e) => setAvatar((a) => ({ ...a, age: e.target.value as Avatar["age"] }))}>
                    <option value="young">Tânăr</option>
                    <option value="older">În vârstă</option>
                  </select>
                </div>
                <label className="fp-check">
                  <input type="checkbox" checked={refOpts.location} onChange={(e) => setRefOpts((r) => ({ ...r, location: e.target.checked }))} />
                  Referință de locație
                </label>
                <label className="fp-check">
                  <input type="checkbox" checked={refOpts.other} onChange={(e) => setRefOpts((r) => ({ ...r, other: e.target.checked }))} />
                  Al doilea personaj
                </label>
              </div>
              {!refOpts.location && (
                <div className="fp-field" style={{ marginTop: 10 }}>
                  <label>Locația (descriere scurtă, doar dacă n-ai poză de referință)</label>
                  <input className="fp-input" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="ex: bucătărie de casă la țară, lumină de zi de la fereastră" />
                </div>
              )}
              <p className="fp-note">
                Încarci în generator, în ordine: avatarul primul, apoi produsul (doar în clipurile 2 și 3), apoi locația și al doilea personaj,
                dacă le folosești. Avatarul și produsul <b>nu sunt descrise în prompt</b>, vin exact din pozele de referință, deci fiecare poză
                trebuie să arate exact ce vrei pe ecran.
              </p>
            </div>

            {BEATS.map((beat, i) => {
              const lines = linesOf(clipText[i]);
              const words = wordCount(clipText[i]);
              const overWords = words > MAX_WORDS_PER_CLIP;
              const overLines = lines.length > maxLines;
              const clip = clips[i];
              return (
                <article className="fp-card" key={beat.name}>
                  <div className="fp-card-head">
                    <div>
                      <div className="fp-num">Clipul {i + 1} din 3 · {CLIP_SECONDS} secunde</div>
                      <div className="fp-title">{beat.name}</div>
                    </div>
                  </div>
                  <p className="fp-note" style={{ marginTop: 6 }}>{beat.hint}</p>

                  <div className="fp-field" style={{ marginTop: 12 }}>
                    <label>Replicile din clip (câte una pe rând, în română, cu diacritice)</label>
                    <textarea
                      className="fp-textarea"
                      value={clipText[i]}
                      onChange={(e) => setClipText((prev) => prev.map((t, k) => (k === i ? e.target.value : t)))}
                      placeholder={i === 0 ? "ex: Sincer, mă doare de nu mai pot." : i === 1 ? "ex: Te înțeleg, ți se întâmplă și ție." : "ex: Intri pe site și plătești la livrare."}
                    />
                  </div>
                  <div className={`fp-counter ${overWords || overLines ? "bad" : ""}`}>
                    {lines.length} / {maxLines} replici · {words} / {MAX_WORDS_PER_CLIP} cuvinte
                    {overWords && " · prea multe cuvinte pentru 8 secunde"}
                    {overLines && ` · maximum ${maxLines} replici în acest mod`}
                  </div>

                  <div className="fp-out">
                    <button className="fp-mini" onClick={() => setIdeasOpen(ideasOpen === i ? null : i)}>
                      <Lightbulb className="w-3 h-3" /> Idei de replici
                    </button>
                  </div>
                  {ideasOpen === i && (
                    <div className="fp-ideas">
                      {IDEAS[i].map((idea) => {
                        const text = idea
                          .replace(/\{problema\}/g, problem.trim() || "problema")
                          .replace(/\{produs\}/g, product.trim() || "produsul");
                        return (
                          <button key={idea} className="fp-idea" onClick={() => addIdea(i, idea)}>
                            {text}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className="fp-out">
                    <button className="fp-mini prompt" onClick={() => { copyText(JSON.stringify(clip.json, null, 2)); showToast(`JSON copiat: clipul ${i + 1}`); }}>
                      <Copy className="w-3 h-3" /> Copiază JSON
                    </button>
                    <button className="fp-mini" onClick={() => { copyText(clip.prompt); showToast(`Prompt copiat: clipul ${i + 1}`); }}>
                      <Copy className="w-3 h-3" /> Copiază prompt
                    </button>
                    <button className="fp-mini" onClick={() => { copyText(clip.negative); showToast(`Negative copiat: clipul ${i + 1}`); }}>
                      <Copy className="w-3 h-3" /> Copiază negative
                    </button>
                  </div>

                  <details className="fp-details">
                    <summary>Vezi promptul</summary>
                    <pre className="fp-pre">{clip.prompt}{"\n\nNEGATIVE: "}{clip.negative}</pre>
                  </details>
                </article>
              );
            })}

            <div className="fp-actions">
              <button className="fp-btn primary" onClick={copyAll}>
                <Copy className="w-4 h-4" /> Copiază toate cele 3 prompturi
              </button>
            </div>
            <p className="fp-note">
              Promptul din „Copiază prompt” intră în generator. Negative-ul merge în câmpul separat. JSON-ul îl păstrezi ca fișă.
              Sunt ciorne de testat: verifică același avatar, aceeași voce și produsul neschimbat între clipuri.
              Tăieturile dintre clipuri se văd, e normal pentru UGC.
            </p>
          </>
        )}
      </div>

      {toast && <div className="fp-toast">{toast}</div>}
    </div>
  );
}
