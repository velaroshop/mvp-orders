// Types of the UGC prompt generator (OmniFlash): library options, project/shot settings

export type Beat = "hook" | "pain" | "demo" | "cta";

export type Category =
  | "look"
  | "location"
  | "light"
  | "ambient"
  | "filming"
  | "cameraMove"
  | "action"
  | "gesture"
  | "emotion"
  | "background"
  | "secondaryWho"
  | "secondaryPosition"
  | "secondaryAction"
  | "sfx"
  | "voiceTone"
  | "voice"
  | "productPlacement"
  | "ending";

export type OptionMeta = {
  /** How many body actions it uses up (rule: max 4 per 10 s) */
  actions?: number;
  needsProduct?: boolean;
  /** EXTRA hands it occupies, beyond the hand that already holds the product / the phone */
  needsHands?: 0 | 1 | 2;
  forbiddenWith?: string[];
  beats?: Beat[];
  /** Filming modes: false = never suggested/allowed for a senior avatar */
  seniorOk?: boolean;
  /** Filming modes: the camera is fixed (propped phone), so camera moves other than static are wrong */
  staticMount?: boolean;
  /** Camera move that only works on a fixed mount */
  staticOnly?: boolean;
  /** Locations */
  defaultLight?: string;
  defaultAmbient?: string;
  env?: "indoor" | "outdoor" | "car";
  /** Actions: where in the take it fits */
  phase?: "open" | "mid" | "close";
  /** Secondary characters: short noun used in lines like "The courier keeps their mouth closed" */
  noun?: string;
  /** Product placements: the product sits in a hand (occupies 1 hand, 2 when held with both) */
  inHand?: boolean;
  /** Secondary actions that take one of the main character's hands */
  occupiesHand?: boolean;
  /** Terms added to the negative when this option is chosen */
  negativeAdds?: string[];
};

export type Option = {
  key: string;
  category: Category;
  label_ro: string;
  prompt_en: string;
  /** Alternative wordings (emotions): the user picks one by index */
  variants?: string[];
  tags: string[];
  meta?: OptionMeta;
  custom?: boolean;
};

export type Library = Record<Category, Option[]>;

export type CustomOption = {
  id: string;
  category: Category;
  label_ro: string;
  prompt_en: string;
  tags: string[];
  meta: OptionMeta;
  archived?: boolean;
};

/** Either a library option (key) or free text ("Altceva…") */
export type Pick = { key?: string; custom?: string; variant?: number };

export type TimelineSegment = {
  from: number;
  to: number;
  /** A segment without an action is left out of the prompt (the voice carries it) */
  action?: Pick;
  sfx?: Pick;
};

export type SecondaryCharacter = {
  who: Pick;
  hasReference: boolean;
  refSlot?: number;
  position: Pick;
  action: Pick;
  speaks: boolean;
  line?: string;
  timing: { from: number; to: number };
};

export type ShotSettings = {
  beat: Beat;
  location: Pick;
  light: Pick;
  filming: Pick;
  cameraMove: Pick;
  intensity: "subtle" | "normal" | "strong";
  emotion: Pick;
  timeline: TimelineSegment[];
  gestures: Pick[];
  secondaryCharacters: SecondaryCharacter[];
  backgroundElement: Pick;
  product: {
    present: boolean;
    hand: "left" | "right" | "both" | "none";
    placement: Pick;
  };
  ambient: Pick;
  voiceTone: Pick;
  ending: Pick;
  extraText: { camera?: string; creator?: string; scene?: string; free?: string };
  linesSplit?: string[];
  negativeExtra: string[];
  negativeRemoved: string[];
};

export type GlobalSettings = {
  references: {
    character: { enabled: boolean; label: "woman" | "man"; slot: number };
    product: { enabled: boolean; slot: number };
  };
  characterAge: "young" | "middle" | "senior";
  voice: Pick;
  look: Pick;
  lockLocation: boolean;
  lockLight: boolean;
  lockFilming: boolean;
  /** Free note appended to the voice (e.g. "Moldovan accent") */
  dialect?: string;
  /** Speaking pace in words per minute (150-200): drives the auto duration and the pace wording of the voice */
  speechWpm?: number;
};

/** What the engine needs to know about the project */
export type ProjectInput = {
  productName: string;
  landingUrl?: string;
  /** Name printed on the packaging in the reference image, if different from productName */
  packagingName?: string;
  global: GlobalSettings;
};

export type ShotInput = {
  idx: number;
  lineText: string;
  durationS: number;
  settings: ShotSettings;
};

export type ModelProfile = {
  key: string;
  label: string;
  maxDurationS: number;
  minDurationS: number;
  wordsPerSecond: number;
  maxSpokenSentencesPer10s: number;
  maxSpokenSentencesSelfie: number;
  maxBodyActionsPer10s: number;
  supportsNegativeField: boolean;
  diacriticsInDialogue: boolean;
  requiresNeverStill: boolean;
  volumeRampInEdit: boolean;
  referenceSlots: number;
};

export type Issue = { level: "error" | "warning"; field: string; message_ro: string };
