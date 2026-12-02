// Builds the clip prompts of the Format Video picker for every combination (3 cameras x 13 formats x 10 filming x 9 editing)
// and looks for contradictions between what was chosen and what the prompt says.
// Run: node scripts/check-video-prompts.mts          (summary)
//      node scripts/check-video-prompts.mts -v       (all examples)
//      node scripts/check-video-prompts.mts "Întrebări pe stradă" "La tablă"   (print the prompt of one combination)

// @ts-ignore: node runs the file directly and needs the .ts extension
import { MATRIX, FORMAT_TRAITS, FILMING_TRAITS, buildClip, resolveSetup } from "../src/lib/format-video-prompt.ts";
// @ts-ignore: same
import type { Avatar, RefOptions, Setup } from "../src/lib/format-video-prompt.ts";

const [cameras, formats, filmings, editings] = MATRIX.map((c) => c.items.map((i) => i.label));

const AVATARS: Avatar[] = [
  { gender: "woman", age: "older" },
  { gender: "man", age: "young" },
];
const REFS: RefOptions[] = [
  { location: false, other: false },
  { location: true, other: true },
];
const LOCATIONS = ["", "pe strada, Piata Unirii, Bucuresti", "bucatarie de casa la tara"];
const BASE = { product: "Prod", problem: "dureri", audience: "femei 45+" };
const LINES = ["Linie unu.", "Linie doi."];
const QUESTION = "Intrebare scurta?";

function make(index: number, setup: Setup, avatar: Avatar, refs: RefOptions, location: string, question: string) {
  return buildClip(index, setup, avatar, refs, { ...BASE, location }, LINES, question);
}

// One combination, printed
const args = process.argv.slice(2).filter((a) => a !== "-v");
if (args.length >= 2) {
  const setup: Setup = { title: "test", camera: args[2] ?? "Telefon", format: args[0], filming: args[1], editing: args[3] ?? "Inserturi cu imagini" };
  const r = resolveSetup(setup, AVATARS[0], { location: "" });
  console.log("RESOLVED:", JSON.stringify(r, null, 2));
  for (let i = 0; i < 3; i++) {
    const c = make(i, setup, AVATARS[0], REFS[0], "", QUESTION);
    console.log(`\n===== CLIP ${i + 1} =====\n${c.prompt}\n\nNEGATIVE: ${c.negative}`);
  }
  process.exit(0);
}

const HEADINGS = /\[(FORMAT & LOOK|REFERENCES|CREATOR|PRODUCT|PROPS|CAMERA|SCENE MAP|BACKGROUND|OBJECTS & PHYSICS|TIMELINE|AUDIO|SPOKEN LINES|\d\d:\d\d-\d\d:\d\d)\]/g;
const KEYWORD: Record<string, RegExp> = {
  board: /whiteboard/,
  car: /driver or passenger/,
  laptop: /laptop/,
  screen: /screen/,
  home: /standing still/,
  walk: /walks/,
  desk: /desk/,
};

const failures = new Map<string, string[]>();
let total = 0;

function fail(id: string, label: string) {
  const list = failures.get(id) ?? [];
  list.push(label);
  failures.set(id, list);
}

for (const camera of cameras) for (const format of formats) for (const filming of filmings) for (const editing of editings) {
  const setup: Setup = { title: "t", camera, format, filming, editing };
  const fmt = FORMAT_TRAITS[format];
  for (const avatar of AVATARS) for (const refs of REFS) for (const location of LOCATIONS) for (let index = 0; index < 3; index++) {
    for (const question of ["", QUESTION]) {
      total++;
      const r = resolveSetup(setup, avatar, { location });
      const c = make(index, setup, avatar, refs, location, question);
      const t = c.prompt;
      const label = `${camera} | ${format} | ${filming} | ${editing} | ${avatar.gender}/${avatar.age} | loc:${refs.location ? "ref" : location || "-"} | other:${refs.other} | clip${index + 1} | q:${question ? "y" : "n"}`;
      const has = (re: RegExp) => re.test(t);
      const outdoors = r.placeClass === "street" || r.placeClass === "outdoor";
      const hasQuestionNow = r.asksQuestion && (question !== "" || index === 0);

      // Text that should never reach the generator
      const placeholderQuestion = r.asksQuestion && index === 0 && question === ""; // the empty question box shows [ÎNTREBAREA] on purpose
      const clean = placeholderQuestion ? t.replace("[ÎNTREBAREA]", "") : t;
      if (/[ăâîșțĂÂÎȘȚşţ]/.test(clean)) fail("romanian-in-prompt", label);
      if (has(/Hook idea/i)) fail("hook-tip-in-prompt", label);
      if (/\. the (woman|man|narrator|second|host)/.test(t)) fail("sentence-starts-lowercase", label);
      if (/a different voice from (her|him) /.test(t)) fail("voice-sentence-broken", label);
      if (/ {2,}/.test(t)) fail("double-space", label);
      if (has(/\[(PRODUS|PROBLEMA|REPLICA|PUBLIC|AVATAR|LOCAȚIE|ALT PERSONAJ)/)) fail("unfilled-placeholder", label);
      if (clean.replace(HEADINGS, "").includes("[")) fail("stray-bracket", label);
      if (t.length > 4500) fail("too-long", label);
      if (!/(^|\n)1\. /.test(t) && c.mode !== "NONE") fail("spoken-lines-not-numbered", label);

      // Place: sound and background follow from where it happens
      if (c.mode !== "NONE") {
        if (outdoors) {
          if (has(/No other people are in view/)) fail("outdoors-but-no-people", label);
          if (has(/Doors stay closed/)) fail("outdoors-but-doors", label);
          if (has(/quiet room tone/)) fail("outdoors-but-room-tone", label);
          if (!has(/passers-by/)) fail("outdoors-without-passers-by", label);
          if (has(/nearest surface|glances at the surface/)) fail("outdoors-product-on-surface", label);
        } else if (has(/passers-by|traffic|breeze|outdoor ambience/) ) {
          fail("indoors-but-outdoor-sound-or-people", label);
        }
        if (r.placeClass === "indoor" && !refs.other && !r.secondPerson && !has(/No other people are in view/)) fail("indoor-solo-without-empty-background", label);
      }

      // Cast
      if (r.secondPerson && !has(/second person|host/)) fail("pair-without-second-person", label);
      if (c.mode !== "NONE" && r.secondPerson && has(/No other people are in view/)) fail("second-person-but-no-people", label);
      if (!r.secondPerson && !refs.other && has(/second person/)) fail("second-person-not-asked", label);
      if (hasQuestionNow && !has(/ asks: "/)) fail("question-missing", label);
      if (!hasQuestionNow && has(/ asks: "/)) fail("question-not-expected", label);
      if (r.cast === "voiceover" && c.mode !== "NONE" && !(has(/voice-over/) && has(/lips/))) fail("voiceover-without-lips-rule", label);
      if (r.cast === "voiceover" && c.mode !== "NONE" && has(/(She|He) says|is already talking|(?<!voice-over )says the (first|last|closing) line|looks straight at the lens/)) fail("voiceover-person-speaks-or-looks-at-lens", label);
      if (r.cast === "faceless" && has(/face matches|Image \d: the (woman|man)/)) fail("faceless-with-face", label);
      if (r.cast === "faceless" && c.mode !== "NONE") fail("faceless-with-camera", label);

      // Microphone
      if (r.mic && !has(/microphone/)) fail("mic-chosen-but-missing", label);
      if (!r.mic && has(/microphone/)) fail("mic-not-chosen-but-present", label);
      if (r.mic === "interviewer-hand" && !has(/hand of the unseen interviewer|A hand of the unseen interviewer/)) fail("mic-without-holder", label);
      if (r.mic === "self" && index > 0 && c.mode !== "NONE" && !(has(/left hand/) && has(/right hand/))) fail("mic-and-product-same-hand", label);
      if (r.mic === "self" && c.mode === "SELFIE") fail("mic-in-selfie", label);

      // Camera
      const phone = c.mode === "SELFIE" || c.mode === "PROPPED" || c.mode === "COMPANION";
      if (phone && !has(/iPhone/)) fail("phone-mode-without-iphone", label);
      if (!phone && has(/iPhone/)) fail("iphone-without-phone", label);
      if (c.mode === "SELFIE" && !has(/front camera/)) fail("selfie-without-front-camera", label);
      if (c.mode === "PROPPED" && !has(/propped/)) fail("propped-without-prop", label);
      if (c.mode === "COMPANION" && !has(/Filmed by a friend/)) fail("companion-without-friend", label);
      if (c.mode === "TRIPOD" && !has(/tripod/)) fail("tripod-without-tripod", label);
      if (c.mode === "NONE" && has(/Handheld|front camera|propped|Filmed by a friend/)) fail("no-camera-but-camera-text", label);
      if (c.mode === "SELFIE" && (r.cast === "interviewed" || r.cast === "pair" || r.cast === "voiceover")) fail("selfie-with-other-person", label);
      if (c.mode === "SELFIE" && avatar.age === "older") fail("older-avatar-selfie", label);
      if (camera === "Cameră pro / studio" && !fmt.noCamera && c.mode !== "TRIPOD") fail("studio-not-tripod", label);
      if (camera === "Telefon" && !fmt.noCamera && c.mode === "TRIPOD") fail("phone-became-tripod", label);

      // Filming setting survives in the scene (when the format does not bring its own place)
      const kind = FILMING_TRAITS[r.filming].kind;
      if (c.mode !== "NONE" && !refs.location && !fmt.place && KEYWORD[kind] && !KEYWORD[kind].test(t)) fail(`filming-lost:${kind}`, label);
      if (c.mode !== "NONE" && !refs.location && fmt.place === "table" && kind === "laptop" && !/laptop/.test(t)) fail("filming-lost:laptop-on-table", label);

      // Clip 1 has no product
      if (index === 0 && has(/product from image/)) fail("product-in-first-clip", label);
      if (index > 0 && c.mode !== "NONE" && !has(/product from image/)) fail("product-missing-in-later-clip", label);

      // Honesty of the notes shown in the page
      if (r.filming !== filming && r.notes.length === 0) fail("filming-changed-without-note", label);
      if (fmt.noCamera && camera !== "Fără cameră" && r.notes.length === 0) fail("camera-changed-without-note", label);
    }
  }
}

const verbose = process.argv.includes("-v");
console.log(`Prompts built: ${total} (combinations x avatars x references x locations x clips x question)`);
if (failures.size === 0) {
  console.log("No contradictions found.");
} else {
  let n = 0;
  for (const [id, list] of [...failures.entries()].sort((a, b) => b[1].length - a[1].length)) {
    n += list.length;
    console.log(`\n${id}: ${list.length}`);
    for (const l of list.slice(0, verbose ? 50 : 3)) console.log(`   ${l}`);
  }
  console.log(`\n${failures.size} kinds of problems, ${n} prompts affected`);
  process.exitCode = 1;
}
