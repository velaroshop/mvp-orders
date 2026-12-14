// Block model for own landing pages (/p/[slug]).
// A page is an ordered list of blocks stored as JSON; normalizeBlocks() turns whatever is stored
// into safe, fully-defaulted blocks, so rendering never breaks on malformed data.

export type TextSize = "sm" | "base" | "lg" | "xl" | "2xl";

export type TopbarSpeed = "slow" | "medium" | "fast";
export type TopbarBlock = {
  type: "topbar";
  /** "fixed": one message ("text"). "scroll": several messages ("messages") that rotate or run as a marquee */
  mode: "fixed" | "scroll";
  text: string;
  messages: string[];
  effect: "rotate" | "marquee";
  speed: TopbarSpeed;
  /** Text size in px */
  size: number;
  /** Stays at the top of the screen while the page scrolls */
  sticky: boolean;
  href: string | null;
  bg: string;
  color: string;
};
/**
 * Top bar with a discount badge, an offer name and a countdown. `days` = days from today until the offer ends:
 * 0 = tonight at 00:00 (Romania time), 1 = tomorrow night at 00:00, and so on. The countdown restarts every day.
 */
export type TopbarTimerBlock = {
  type: "topbar_timer";
  label: string;
  discount: string;
  discountBg: string;
  discountColor: string;
  expiresLabel: string;
  /** "timer" = countdown, "text" = highlighted text (expiresText) instead of the countdown */
  mode: "timer" | "text";
  /** Text of the "text" mode; {azi}, {mâine}, {data} and {zi} are replaced with dates (Romania time) */
  expiresText: string;
  textBg: string;
  textColor: string;
  offerName: string;
  days: number;
  size: number;
  sticky: boolean;
  /** Radius in px of the bottom corners */
  radius: number;
  bg: string;
  color: string;
};
/** Product card of the "products" grid: everything is typed by hand (price included) */
export type ProductCard = {
  image: string | null;
  width: number | null;
  height: number | null;
  title: string;
  price: string;
  oldPrice: string;
  badge: string;
  badgeBg: string;
  badgeColor: string;
  href: string;
};
/** Grid of product cards (homepage). Two columns on a phone by default. */
export type ProductsBlock = {
  type: "products";
  title: string;
  items: ProductCard[];
  columnsMobile: number;
  columnsDesktop: number;
  /** CSS aspect-ratio of the card images, e.g. "1 / 1" */
  ratio: string;
  buttonLabel: string;
  buttonBg: string;
  buttonColor: string;
  bg: string;
  color: string;
  radius: number;
};
export type ImageBlock = {
  type: "image";
  src: string;
  alt: string;
  width: number | null;
  height: number | null;
  /** Corner radius in px (0 = square) */
  radius: number;
  /** Side margin in px around the image (0 = edge to edge) */
  inset: number;
  /** Widest the image may get, in px, centered (null = the whole width of the page). For tall images on wide pages. */
  maxWidth: number | null;
  href: string | null;
  /** Colored band glued under the image (empty = no band). **bold** works inside. */
  caption: string;
  captionBg: string;
  captionColor: string;
  captionSize: number;
  captionAlign: "left" | "center" | "right";
  /** The whole band text in bold */
  captionBold: boolean;
};
export type TextBlock = {
  type: "text";
  text: string;
  align: "left" | "center" | "right";
  size: TextSize;
  /** Exact size in px: when set it wins over "size" (only present when set, so older pages are unchanged) */
  sizePx?: number;
  color: string;
  bold: boolean;
  /** Background of text written as ==marked== */
  highlightColor: string;
};
export type ListBlock = {
  type: "list";
  items: string[];
  icon: string;
  iconColor: string;
  color: string;
  size: TextSize;
  /** Exact size in px: when set it wins over "size" (only present when set, so older pages are unchanged) */
  sizePx?: number;
  /** Space between points */
  gap: "tight" | "normal" | "loose";
  /** Thin line between points (not after the last one) */
  divider: boolean;
  dividerColor: string;
};
export type ButtonBlock = {
  type: "button";
  text: string;
  href: string;
  bg: string;
  color: string;
  /** Short reassurances in small print under the button ("Plătești la curier", ...) */
  notes: string[];
  notesColor: string;
  /** Optional price line above the button: new price, old price (struck through) and a discount badge, all free text */
  price: string;
  oldPrice: string;
  badge: string;
  priceColor: string;
  oldPriceColor: string;
  priceSize: number;
  badgeBg: string;
  badgeColor: string;
};
/** Small rounded labels in a row ("NU ARDE PIELEA", "PLATA LA LIVRARE", ...) */
export type ChipsBlock = { type: "chips"; items: string[]; bg: string; color: string; size: number; align: "left" | "center" | "right" };
/**
 * Standalone price block: old price struck through in red, new price large in green, discount badge, optional line under it.
 * All prices are free text typed by hand ("139 lei"); the saving shown in the badge can be computed from them (badgeMode).
 */
export type PriceBadgeMode = "auto_lei" | "auto_percent" | "custom" | "none";
export type PriceBlock = {
  type: "price";
  layout: "row" | "stack";
  /** Small heading above the prices (stack layout only) */
  title: string;
  oldPrice: string;
  price: string;
  badgeMode: PriceBadgeMode;
  /** Badge text when badgeMode is "custom" */
  badge: string;
  /** Optional line under the prices ("Plata la livrare · Transport gratuit") */
  note: string;
  size: number;
  oldColor: string;
  priceColor: string;
  badgeBg: string;
  badgeColor: string;
  noteColor: string;
  /** Optional call-to-action button between the prices and the note; empty text hides it */
  ctaText: string;
  ctaHref: string;
  ctaBg: string;
  ctaColor: string;
  /** Empty space above and below the block, in px */
  padTop: number;
  padBottom: number;
};
const PRICE_BADGE_MODES: readonly string[] = ["auto_lei", "auto_percent", "custom", "none"];

/** First number of a typed price ("1.299,99 lei" -> 1299.99, "139 lei" -> 139), or null */
function priceNumber(text: string): number | null {
  const m = text.match(/\d[\d.,]*/);
  if (!m) return null;
  let t = m[0].replace(/[.,]$/, "");
  const lastComma = t.lastIndexOf(","), lastDot = t.lastIndexOf(".");
  const decimalAt = Math.max(lastComma, lastDot);
  // A separator followed by exactly 3 digits is a thousands separator ("1.299"), otherwise a decimal point
  if (decimalAt >= 0 && t.length - decimalAt - 1 !== 3) t = t.slice(0, decimalAt).replace(/[.,]/g, "") + "." + t.slice(decimalAt + 1);
  else t = t.replace(/[.,]/g, "");
  const n = parseFloat(t);
  return Number.isFinite(n) ? n : null;
}

/** Saving between the old and the new price, as the badge shows it ("-70 LEI" / "-50%"), or "" when it cannot be computed */
export function priceSaving(oldPrice: string, price: string, mode: PriceBadgeMode): string {
  const old = priceNumber(oldPrice), now = priceNumber(price);
  if (old === null || now === null || old <= now) return "";
  if (mode === "auto_percent") return `-${Math.round(((old - now) / old) * 100)}%`;
  const saved = Math.round((old - now) * 100) / 100;
  return `${new Intl.NumberFormat("ro-RO", { maximumFractionDigits: 2 }).format(saved)} LEI`;
}

/** Attention animation of the fixed bottom button: none, a soft pulse, a light streak, an expanding ring, a small hop or a moving arrow */
export type StickyAnimation = "none" | "pulse" | "shine" | "ring" | "bounce" | "arrow";
const STICKY_ANIMATIONS: readonly string[] = ["pulse", "shine", "ring", "bounce", "arrow"];
export type StickySpeed = "slow" | "medium" | "fast";
export type StickyFooterBlock = {
  type: "sticky_footer";
  text: string;
  href: string;
  bg: string;
  color: string;
  animation: StickyAnimation;
  speed: StickySpeed;
  /** Background of the bar around the button (white by default) */
  barBg: string;
  /** Optional second line under the main text */
  text2: string;
  /** Text sizes in px */
  size: number;
  size2: number;
  /** Spacing in px: inside the button (above and below the text), inside the bar (above and below the button), between the two lines */
  padY: number;
  barPadY: number;
  gap2: number;
};
/** Full-width colored strip (edge to edge) with text, optional gradient, optional link and optional attention animation */
export type BandAnimation = "none" | "pulse" | "shine" | "arrow";
export type BandBlock = {
  type: "band";
  text: string;
  href: string | null;
  newTab: boolean;
  /** Minimum height in px */
  height: number;
  /** Text size in px */
  size: number;
  bold: boolean;
  align: "left" | "center" | "right";
  bg: string;
  /** Second color: when set, the background is a left-to-right gradient from bg to bg2 */
  bg2: string | null;
  color: string;
  animation: BandAnimation;
  speed: StickySpeed;
  /** Optional second line, with its own size, weight and color (empty color = same as the first line) */
  text2: string;
  size2: number;
  bold2: boolean;
  color2: string;
  /** Space between the two lines in px */
  gap2: number;
};
/** Cards: title + text in bordered boxes, on 1 or 2 columns */
export type CardsBlock = {
  type: "cards";
  items: { title: string; text: string }[];
  columns: 1 | 2;
  bg: string;
  border: string;
  borderWidth: number;
  radius: number;
  titleColor: string;
  textColor: string;
  titleSize: number;
  textSize: number;
  gap: number;
};
/** Steps: numbered circle + bold title + text */
export type StepsBlock = {
  type: "steps";
  items: { title: string; text: string }[];
  badgeBg: string;
  badgeColor: string;
  titleColor: string;
  textColor: string;
  titleSize: number;
  textSize: number;
};
/** Comparison of our product against one alternative: rows with a yes / no / partly mark in each of the two columns */
export type ComparisonMark = "yes" | "no" | "partial";
export type ComparisonBlock = {
  type: "comparison";
  productLabel: string;
  otherLabel: string;
  rows: { label: string; product: ComparisonMark; other: ComparisonMark }[];
  /** Header of our column, background of our column, text, row lines, mark colors */
  headBg: string;
  headColor: string;
  highlightBg: string;
  color: string;
  lineColor: string;
  yesColor: string;
  noColor: string;
  size: number;
};
/** Timeline: colored label + text, joined by a vertical line on the left */
export type TimelineBlock = {
  type: "timeline";
  items: { label: string; text: string }[];
  lineColor: string;
  labelColor: string;
  textColor: string;
  labelSize: number;
  textSize: number;
};
export type HtmlBlock = { type: "html"; html: string };
/** Formatted text (legal pages, long texts). html is cleaned on the server (see sanitize-rich-text.ts) */
export type RichTextBlock = { type: "rich_text"; html: string; color: string; size: number };

export const FB_REACTIONS = ["like", "love", "care", "haha", "wow", "sad", "angry"] as const;
export type FbReaction = (typeof FB_REACTIONS)[number];
export type FbCommentPerson = { name: string; text: string; when: string; avatar: string | null };
export type FbComment = FbCommentPerson & {
  reactions: FbReaction[];
  count: number;
  verified: boolean;
  /** Optional answer under the comment (for example from the store) */
  reply: FbCommentPerson | null;
};
export type FbCommentsBlock = {
  type: "fb_comments";
  title: string;
  items: FbComment[];
  /** Card, comment bubble and text colors; text size in px */
  cardBg: string;
  bubbleBg: string;
  color: string;
  size: number;
  /** The static "Like · Reply" line under each comment */
  showActions: boolean;
};

export type ReviewItem = { name: string; text: string; rating: number; avatar: string | null; verified: boolean };
export type ReviewsBlock = {
  type: "reviews";
  title: string;
  items: ReviewItem[];
  accent: string;
  showRating: boolean;
  /** "classic": card with photo and name on top; "compact": stars, quote, then "Name · verified" (no photo) */
  style: "classic" | "compact";
  /** Compact style: first card with a thick colored border and a bold quote */
  highlightFirst: boolean;
  cardBg: string;
  cardBorder: string;
  textColor: string;
  mutedColor: string;
};
export type FaqBlock = {
  type: "faq";
  title: string;
  items: { q: string; a: string }[];
  openFirst: boolean;
  accent: string;
};
export type VideoBlock = {
  type: "video";
  src: string;
  poster: string | null;
  /** Size of the cover image: reserves the space (no layout jump) before anything has loaded */
  width: number | null;
  height: number | null;
  autoplay: boolean;
  radius: number;
  inset: number;
};
export const GALLERY_CAPTION_MAX = 40;
export type GalleryBlock = {
  type: "gallery";
  images: { src: string; alt: string; caption: string }[];
  /** One line under each photo; these settings are shared by the whole gallery */
  captionColor: string;
  captionSize: number;
  /** A colored strip under the photo (same width as the photo) */
  captionBox: boolean;
  captionBg: string;
  captionAlign: "center" | "left";
};
export type BeforeAfterBlock = {
  type: "before_after";
  before: { src: string; alt: string };
  after: { src: string; alt: string };
  beforeLabel: string;
  afterLabel: string;
};
// Order form (the landing page configuration with this slug drives offers, prices, upsells, tracking)
// thankYouPath: own thank-you page on this site (for example "/thank-you"); empty = the store's thank-you page, as the iframe widget does
/** Look of the V4 order form (all colors and texts can be set; the fields and their order stay those of V3) */
export type FormV4Style = {
  title: string;
  titleBold: boolean;
  pill: string;
  pillPulse: boolean;
  /** Text size of the label above the title in px (0 = the usual size) */
  pillSize: number;
  /** Heading above the add-on products (empty = the usual heading) */
  upsellTitle: string;
  /** Label under the price of an offer: background (empty = the accent color), text color (empty = automatic, light or dark by the background), corner radius in px */
  tagBg: string;
  tagColor: string;
  tagRadius: number;
  /** Band under the title with the full one-piece price struck through and the saving badge (off by default) */
  refBand: boolean;
  refColor: string;
  /** Saving badge: background (empty = the accent color) and text color (empty = automatic) */
  refBadgeBg: string;
  refBadgeColor: string;
  /** Show the saving badge in the band (on by default); off = the struck-through price stands alone, emphasized */
  refBadge: boolean;
  /** "OFERTĂ SELECTATĂ" pill on the top edge of the chosen offer (on by default) */
  selectedPill: boolean;
  /** Small "price / piece" note under the price of offers with more than one piece (off by default); in the card style only under the chosen offer */
  perPiece: boolean;
  /** Clean card look: big radio, thick border on the chosen offer, tonal cards, fully rounded button (off by default) */
  cardStyle: boolean;
  /** Price of the chosen offer in the button text, e.g. "COMANDĂ ACUM — 149 LEI" (off by default) */
  buttonPrice: boolean;
  /** Corner radius of the order button: "auto" = fully rounded in the card style, the usual corners otherwise; or "0", "8", "16", "pill" */
  buttonRadius: "auto" | "0" | "8" | "16" | "pill";
  /** Card style: background of the chosen / not chosen offer (empty = automatic, from the "chosen offer" color and the form background) and color of the radio (empty = the accent) */
  cardSelectedBg: string;
  cardUnselectedBg: string;
  radioColor: string;
  /** Background of the form card in the card style */
  formBg: string;
  pillBg: string;
  pillColor: string;
  frameColor: string;
  frameWidth: number;
  titleColor: string;
  accent: string;
  selectedBg: string;
  offerBorder: string;
  priceColor: string;
  descColor: string;
  inputBorder: string;
  buttonBg: string;
  buttonColor: string;
  notes: string[];
  notesColor: string;
};
export type FormBlock = { type: "form"; landingSlug: string; org: string | null; thankYouPath: string | null; variant: 1 | 2 | 3 | 4; style: FormV4Style };
// Thank-you page only: order details from the order in the URL (renders nothing elsewhere)
export type OrderSummaryBlock = { type: "order_summary"; heading: string; bg: string; color: string; accent: string };
export type SpacerBlock = { type: "spacer"; height: number };
// The product return form (widget of the organization with this slug, same as the one embedded in the Shopify page)
export type RefundFormBlock = { type: "refund_form"; org: string };
/** Footer chosen from the organization's footer library; footerId null = the organization's default footer */
export type SharedFooterBlock = { type: "shared_footer"; footerId: string | null };
export type FooterBlock = {
  type: "footer";
  logo: { src: string; alt: string; width: number | null } | null;
  company: string;
  links: { label: string; href: string }[];
  showAnpc: boolean;
  badges: { src: string; alt: string; href: string | null }[];
  copyright: string;
  bg: string;
  color: string;
};

// Thank-you page only: the postsale offer (accept / decline / countdown), same flow as the Shopify embed
export type PostsaleOfferBlock = {
  type: "postsale_offer";
  confirmedText: string;
  headline: string;
  timerLabel: string;
  urgencyText: string;
  acceptText: string;
  declineText: string;
  accent: string;
};

// Thank-you page only: the "see all products" message + button from the store settings
// (shown only when the order's landing page has the switch on; renders nothing otherwise)
export type StoreCtaBlock = { type: "store_cta" };

/** Thank-you page: show a block only while the offer is open ("offer") or after it is settled ("final") */
export type BlockPhase = "offer" | "final";

/** Thank-you page: show a block only when the store button is available ("cta") or when it is not ("no_cta") */
export type BlockCondition = "cta" | "no_cta";

export type BlockVariant =
  | TopbarBlock
  | TopbarTimerBlock
  | ProductsBlock
  | ImageBlock
  | TextBlock
  | ListBlock
  | ButtonBlock
  | StickyFooterBlock
  | BandBlock
  | ChipsBlock
  | PriceBlock
  | CardsBlock
  | ComparisonBlock
  | TimelineBlock
  | StepsBlock
  | SharedFooterBlock
  | HtmlBlock
  | RichTextBlock
  | ReviewsBlock
  | FbCommentsBlock
  | FaqBlock
  | VideoBlock
  | GalleryBlock
  | BeforeAfterBlock
  | SpacerBlock
  | RefundFormBlock
  | OrderSummaryBlock
  | PostsaleOfferBlock
  | StoreCtaBlock
  | FormBlock
  | FooterBlock;

/** spaceBelow: empty space in px under the block (only set when above 0, so older pages are unchanged) */
/** label: name given in the editor, to recognise the block in the list (never rendered) */
/** hidden: switched off in the editor; kept in the page with all its settings, but not shown to visitors (only set when true) */
/** sectionBg / sectionPad: full-width background behind the block and the space (px) above and below it; consecutive blocks with the same color form one section (only set when a color is chosen) */
export type PageBlock = BlockVariant & {
  phase?: BlockPhase;
  showWhen?: BlockCondition;
  spaceBelow?: number;
  label?: string;
  hidden?: boolean;
  sectionBg?: string;
  sectionPad?: number;
};

export const ANPC_LINKS = [
  { label: "ANPC – Soluționarea alternativă a litigiilor", href: "https://anpc.ro/ce-este-sal/", src: "/anpc/sal.webp" },
  { label: "Soluționarea online a litigiilor", href: "https://ec.europa.eu/consumers/odr", src: "/anpc/sol.webp" },
];

const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const SAFE_HREF = /^(?:https?:\/\/|\/(?!\/)|#|tel:|mailto:)/i;
const TEXT_SIZES: TextSize[] = ["sm", "base", "lg", "xl", "2xl"];
/** "circle" is not a character: it is drawn as a check mark inside a circle (see BlockRenderer) */
const LIST_ICONS: Record<string, string> = { check: "✓", dot: "•", star: "★", circle: "circle", cross: "✕" };

const MAX_ITEMS = 30;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG = /^[a-z0-9][a-z0-9-]{0,79}$/i;
const imageSrc = (value: unknown): string | null =>
  typeof value === "string" && /^(https?:\/\/|\/(?!\/))/i.test(value.trim()) ? value.trim() : null;
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value.slice(0, MAX_ITEMS) : []);
/** Exact text size in px as an optional key: nothing is added when it is missing or invalid */
const sizePx = (value: unknown): { sizePx?: number } =>
  typeof value === "number" && Number.isFinite(value) ? { sizePx: Math.min(80, Math.max(10, Math.round(value))) } : {};
const obj = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" ? (value as Record<string, unknown>) : {};

/**
 * Corner radius and side margin of an image/video. Old pages only had "rounded: true", which meant a 12px radius
 * with a 16px margin: that is still what they get, until a value is set explicitly.
 */
function radiusAndInset(b: Record<string, unknown>): { radius: number; inset: number } {
  const legacy = b.rounded === true;
  const bounded = (value: unknown, fallback: number, max: number) =>
    typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(0, Math.round(value))) : fallback;
  return { radius: bounded(b.radius, legacy ? 12 : 0, 48), inset: bounded(b.inset, legacy ? 16 : 0, 32) };
}

const str = (value: unknown, fallback = ""): string => (typeof value === "string" ? value : fallback);
const color = (value: unknown, fallback: string): string =>
  typeof value === "string" && HEX_COLOR.test(value.trim()) ? value.trim() : fallback;
const href = (value: unknown, fallback: string): string =>
  typeof value === "string" && SAFE_HREF.test(value.trim()) ? value.trim() : fallback;
const dimension = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) && value > 0 && value <= 10000 ? Math.round(value) : null;
const size = (value: unknown, fallback: TextSize): TextSize =>
  TEXT_SIZES.includes(value as TextSize) ? (value as TextSize) : fallback;

function formV4Style(raw: unknown): FormV4Style {
  const v = obj(raw);
  return {
    title: str(v.title, "ALEGE OFERTA TA").slice(0, 60),
    titleBold: v.titleBold !== false,
    pill: str(v.pill).slice(0, 60),
    pillPulse: v.pillPulse === true,
    upsellTitle: typeof v.upsellTitle === "string" ? v.upsellTitle.slice(0, 80) : "",
    pillSize: typeof v.pillSize === "number" && Number.isFinite(v.pillSize) ? Math.min(60, Math.max(0, Math.round(v.pillSize))) : 0,
    tagBg: color(v.tagBg, ""),
    tagColor: color(v.tagColor, ""),
    tagRadius: typeof v.tagRadius === "number" && Number.isFinite(v.tagRadius) ? Math.min(20, Math.max(0, Math.round(v.tagRadius))) : 6,
    refBand: v.refBand === true,
    refColor: color(v.refColor, "#3f3f46"),
    refBadgeBg: color(v.refBadgeBg, ""),
    refBadgeColor: color(v.refBadgeColor, ""),
    refBadge: v.refBadge !== false,
    selectedPill: v.selectedPill !== false,
    perPiece: v.perPiece === true,
    cardStyle: v.cardStyle === true,
    buttonPrice: v.buttonPrice === true,
    buttonRadius: v.buttonRadius === "0" || v.buttonRadius === "8" || v.buttonRadius === "16" || v.buttonRadius === "pill" ? v.buttonRadius : "auto",
    cardSelectedBg: color(v.cardSelectedBg, ""),
    cardUnselectedBg: color(v.cardUnselectedBg, ""),
    radioColor: color(v.radioColor, ""),
    formBg: color(v.formBg, "#ffffff"),
    pillBg: color(v.pillBg, "#ffe14d"),
    pillColor: color(v.pillColor, "#141414"),
    frameColor: color(v.frameColor, "#141414"),
    frameWidth: typeof v.frameWidth === "number" && Number.isFinite(v.frameWidth) ? Math.min(6, Math.max(0, Math.round(v.frameWidth))) : 3,
    titleColor: color(v.titleColor, "#141414"),
    accent: color(v.accent, "#d93f0f"),
    selectedBg: color(v.selectedBg, "#fff4d1"),
    offerBorder: color(v.offerBorder, "#d4d4d8"),
    priceColor: color(v.priceColor, "#141414"),
    descColor: color(v.descColor, "#52525b"),
    inputBorder: color(v.inputBorder, "#141414"),
    buttonBg: color(v.buttonBg, "#d93f0f"),
    buttonColor: color(v.buttonColor, "#ffffff"),
    notes: list(v.notes)
      .filter((n): n is string => typeof n === "string" && n.trim() !== "")
      .map((n) => n.slice(0, 40))
      .slice(0, 4),
    notesColor: color(v.notesColor, "#3f3f46"),
  };
}

/** The V4 form look with every value at its default (used when a form is rendered without a block, and as the editor default) */
export const DEFAULT_FORM_V4: FormV4Style = formV4Style({});

function normalizeBlock(raw: unknown): PageBlock | null {
  if (!raw || typeof raw !== "object") return null;
  const b = raw as Record<string, unknown>;
  const block = normalizeVariant(b);
  if (!block) return null;
  return {
    ...block,
    ...(b.phase === "offer" || b.phase === "final" ? { phase: b.phase } : {}),
    ...(b.showWhen === "cta" || b.showWhen === "no_cta" ? { showWhen: b.showWhen } : {}),
    ...(b.hidden === true ? { hidden: true } : {}),
    ...(typeof b.sectionBg === "string" && HEX_COLOR.test(b.sectionBg.trim())
      ? { sectionBg: b.sectionBg.trim(), sectionPad: typeof b.sectionPad === "number" && Number.isFinite(b.sectionPad) ? Math.min(120, Math.max(0, Math.round(b.sectionPad))) : 32 }
      : {}),
    ...(typeof b.label === "string" && b.label.trim() ? { label: b.label.trim().slice(0, 30) } : {}),
    ...(typeof b.spaceBelow === "number" && b.spaceBelow >= 1 ? { spaceBelow: Math.min(80, Math.round(b.spaceBelow)) } : {}),
  };
}

function normalizeVariant(b: Record<string, unknown>): BlockVariant | null {
  switch (b.type) {
    case "topbar":
      return {
        type: "topbar",
        // Bars saved before the scrolling option only have "text": they stay a fixed, non-sticky bar
        mode: b.mode === "scroll" ? "scroll" : "fixed",
        text: str(b.text),
        messages: list(b.messages)
          .filter((m): m is string => typeof m === "string" && m.trim() !== "")
          .map((m) => m.slice(0, 200)),
        effect: b.effect === "marquee" ? "marquee" : "rotate",
        speed: b.speed === "slow" || b.speed === "fast" ? b.speed : "medium",
        size: typeof b.size === "number" && Number.isFinite(b.size) ? Math.min(20, Math.max(11, Math.round(b.size))) : 14,
        sticky: b.sticky === true,
        href: typeof b.href === "string" && SAFE_HREF.test(b.href.trim()) ? b.href.trim() : null,
        bg: color(b.bg, "#111827"),
        color: color(b.color, "#ffffff"),
      };

    case "topbar_timer": {
      const bounded = (value: unknown, fallback: number, min: number, max: number) =>
        typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : fallback;
      return {
        type: "topbar_timer",
        label: str(b.label, "REDUCERE").slice(0, 40),
        discount: str(b.discount).slice(0, 30),
        discountBg: color(b.discountBg, "#16a34a"),
        discountColor: color(b.discountColor, "#ffffff"),
        expiresLabel: str(b.expiresLabel, "Oferta expiră în").slice(0, 60),
        mode: b.mode === "text" ? "text" : "timer",
        expiresText: str(b.expiresText, "OFERTĂ VALABILĂ DOAR AZI").slice(0, 80),
        textBg: color(b.textBg, "#16a34a"),
        textColor: color(b.textColor, "#ffffff"),
        offerName: str(b.offerName).slice(0, 80),
        days: bounded(b.days, 0, 0, 60),
        size: bounded(b.size, 14, 11, 20),
        sticky: b.sticky === true,
        radius: bounded(b.radius, 0, 0, 24),
        bg: color(b.bg, "#111827"),
        color: color(b.color, "#ffffff"),
      };
    }

    case "products": {
      const items: ProductCard[] = [];
      for (const raw of list(b.items)) {
        const c = obj(raw);
        const title = str(c.title).trim().slice(0, 120);
        if (!title) continue;
        items.push({
          image: imageSrc(c.image),
          width: dimension(c.width),
          height: dimension(c.height),
          title,
          price: str(c.price).trim().slice(0, 30),
          oldPrice: str(c.oldPrice).trim().slice(0, 30),
          badge: str(c.badge).trim().slice(0, 30),
          badgeBg: color(c.badgeBg, "#e9ff0e"),
          badgeColor: color(c.badgeColor, "#000000"),
          href: href(c.href, "#"),
        });
      }
      const ratio = ["1 / 1", "4 / 5", "3 / 4"].includes(str(b.ratio)) ? str(b.ratio) : "1 / 1";
      const cols = (value: unknown, fallback: number, min: number, max: number) =>
        typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : fallback;
      return {
        type: "products",
        title: str(b.title).slice(0, 120),
        items,
        columnsMobile: cols(b.columnsMobile, 2, 1, 2),
        columnsDesktop: cols(b.columnsDesktop, 4, 2, 4),
        ratio,
        buttonLabel: str(b.buttonLabel, "Vezi produsul").slice(0, 40),
        buttonBg: color(b.buttonBg, "#ff7a00"),
        buttonColor: color(b.buttonColor, "#ffffff"),
        bg: color(b.bg, "#ffffff"),
        color: color(b.color, "#1a1a1a"),
        radius: cols(b.radius, 12, 0, 24),
      };
    }

    case "image": {
      const src = str(b.src).trim();
      if (!/^(https?:\/\/|\/)/i.test(src)) return null;
      return {
        type: "image",
        src,
        alt: str(b.alt),
        width: dimension(b.width),
        height: dimension(b.height),
        ...radiusAndInset(b),
        maxWidth: typeof b.maxWidth === "number" && Number.isFinite(b.maxWidth) && b.maxWidth >= 100 ? Math.min(1200, Math.round(b.maxWidth)) : null,
        href: typeof b.href === "string" && SAFE_HREF.test(b.href.trim()) ? b.href.trim() : null,
        caption: str(b.caption).replace(/\s+/g, " ").trim().slice(0, 200),
        captionBg: color(b.captionBg, "#111827"),
        captionColor: color(b.captionColor, "#ffffff"),
        captionSize: typeof b.captionSize === "number" && Number.isFinite(b.captionSize) ? Math.min(40, Math.max(10, Math.round(b.captionSize))) : 16,
        captionAlign: b.captionAlign === "left" || b.captionAlign === "right" ? b.captionAlign : "center",
        captionBold: b.captionBold === true,
      };
    }

    case "text":
      return {
        type: "text",
        text: str(b.text),
        align: b.align === "center" || b.align === "right" ? b.align : "left",
        size: size(b.size, "base"),
        ...sizePx(b.sizePx),
        color: color(b.color, "#18181b"),
        bold: b.bold === true,
        highlightColor: color(b.highlightColor, "#ffe14d"),
      };

    case "list": {
      const items = Array.isArray(b.items) ? b.items.filter((i): i is string => typeof i === "string" && i.trim() !== "") : [];
      const icon = str(b.icon, "check");
      return {
        type: "list",
        items,
        icon: LIST_ICONS[icon] ?? (icon.length <= 4 ? icon : "✓"),
        iconColor: color(b.iconColor, "#16a34a"),
        color: color(b.color, "#18181b"),
        size: size(b.size, "base"),
        ...sizePx(b.sizePx),
        gap: b.gap === "tight" || b.gap === "loose" ? b.gap : "normal",
        divider: b.divider === true,
        dividerColor: color(b.dividerColor, "#e4e4e7"),
      };
    }

    case "button":
      return {
        type: "button",
        text: str(b.text, "Comandă acum"),
        href: href(b.href, "#"),
        bg: color(b.bg, "#16a34a"),
        color: color(b.color, "#ffffff"),
        notes: list(b.notes)
          .filter((n): n is string => typeof n === "string" && n.trim() !== "")
          .map((n) => n.slice(0, 40))
          .slice(0, 4),
        notesColor: color(b.notesColor, "#3f3f46"),
        price: str(b.price).slice(0, 30),
        oldPrice: str(b.oldPrice).slice(0, 30),
        badge: str(b.badge).slice(0, 20),
        priceColor: color(b.priceColor, "#18181b"),
        oldPriceColor: color(b.oldPriceColor, "#52525b"),
        priceSize: typeof b.priceSize === "number" && Number.isFinite(b.priceSize) ? Math.min(60, Math.max(16, Math.round(b.priceSize))) : 28,
        badgeBg: color(b.badgeBg, "#141414"),
        badgeColor: color(b.badgeColor, "#ffffff"),
      };

    case "chips": {
      const items = list(b.items)
        .filter((n): n is string => typeof n === "string" && n.trim() !== "")
        .map((n) => n.slice(0, 40));
      if (items.length === 0) return null;
      return {
        type: "chips",
        items,
        bg: color(b.bg, "#141414"),
        color: color(b.color, "#ffffff"),
        size: typeof b.size === "number" && Number.isFinite(b.size) ? Math.min(20, Math.max(10, Math.round(b.size))) : 12,
        align: b.align === "left" || b.align === "right" ? b.align : "center",
      };
    }

    case "price": {
      const layout = b.layout === "stack" ? "stack" : "row";
      return {
        type: "price",
        layout,
        title: str(b.title).slice(0, 40),
        oldPrice: str(b.oldPrice).slice(0, 30),
        price: str(b.price, "69 lei").slice(0, 30),
        badgeMode: typeof b.badgeMode === "string" && PRICE_BADGE_MODES.includes(b.badgeMode) ? (b.badgeMode as PriceBadgeMode) : "auto_lei",
        badge: str(b.badge).slice(0, 30),
        note: str(b.note).slice(0, 80),
        size: typeof b.size === "number" && Number.isFinite(b.size) ? Math.min(90, Math.max(24, Math.round(b.size))) : layout === "stack" ? 56 : 40,
        oldColor: color(b.oldColor, "#dc2626"),
        priceColor: color(b.priceColor, "#16a34a"),
        badgeBg: color(b.badgeBg, "#dc2626"),
        badgeColor: color(b.badgeColor, "#ffffff"),
        noteColor: color(b.noteColor, "#3f3f46"),
        ctaText: str(b.ctaText).slice(0, 40),
        ctaHref: href(b.ctaHref, "#comanda"),
        ctaBg: color(b.ctaBg, "#16a34a"),
        ctaColor: color(b.ctaColor, "#ffffff"),
        padTop: typeof b.padTop === "number" && Number.isFinite(b.padTop) ? Math.min(80, Math.max(0, Math.round(b.padTop))) : layout === "stack" ? 16 : 12,
        padBottom: typeof b.padBottom === "number" && Number.isFinite(b.padBottom) ? Math.min(80, Math.max(0, Math.round(b.padBottom))) : layout === "stack" ? 16 : 12,
      };
    }

    case "band":
      return {
        type: "band",
        text: str(b.text, "Textul benzii").slice(0, 300),
        href: typeof b.href === "string" && SAFE_HREF.test(b.href.trim()) ? b.href.trim() : null,
        newTab: b.newTab === true,
        height: typeof b.height === "number" && Number.isFinite(b.height) ? Math.min(300, Math.max(24, Math.round(b.height))) : 56,
        size: typeof b.size === "number" && Number.isFinite(b.size) ? Math.min(40, Math.max(11, Math.round(b.size))) : 18,
        bold: b.bold !== false,
        align: b.align === "left" || b.align === "right" ? b.align : "center",
        bg: color(b.bg, "#af3a10"),
        bg2: typeof b.bg2 === "string" && HEX_COLOR.test(b.bg2.trim()) ? b.bg2.trim() : null,
        color: color(b.color, "#ffffff"),
        animation: b.animation === "pulse" || b.animation === "shine" || b.animation === "arrow" ? b.animation : "none",
        speed: b.speed === "slow" || b.speed === "fast" ? b.speed : "medium",
        text2: str(b.text2).slice(0, 300),
        size2: typeof b.size2 === "number" && Number.isFinite(b.size2) ? Math.min(40, Math.max(10, Math.round(b.size2))) : 14,
        bold2: b.bold2 === true,
        color2: color(b.color2, ""),
        gap2: typeof b.gap2 === "number" && Number.isFinite(b.gap2) ? Math.min(24, Math.max(0, Math.round(b.gap2))) : 2,
      };

    case "sticky_footer":
      return {
        type: "sticky_footer",
        text: str(b.text, "Comandă acum"),
        href: href(b.href, "#"),
        bg: color(b.bg, "#16a34a"),
        color: color(b.color, "#ffffff"),
        animation: typeof b.animation === "string" && STICKY_ANIMATIONS.includes(b.animation) ? (b.animation as StickyAnimation) : "none",
        speed: b.speed === "slow" || b.speed === "fast" ? b.speed : "medium",
        barBg: color(b.barBg, "#ffffff"),
        text2: str(b.text2).slice(0, 120),
        size: typeof b.size === "number" && Number.isFinite(b.size) ? Math.min(32, Math.max(11, Math.round(b.size))) : 18,
        size2: typeof b.size2 === "number" && Number.isFinite(b.size2) ? Math.min(24, Math.max(10, Math.round(b.size2))) : 13,
        padY: typeof b.padY === "number" && Number.isFinite(b.padY) ? Math.min(24, Math.max(4, Math.round(b.padY))) : 16,
        barPadY: typeof b.barPadY === "number" && Number.isFinite(b.barPadY) ? Math.min(24, Math.max(0, Math.round(b.barPadY))) : 12,
        gap2: typeof b.gap2 === "number" && Number.isFinite(b.gap2) ? Math.min(12, Math.max(0, Math.round(b.gap2))) : 4,
      };

    case "html":
      return { type: "html", html: str(b.html) };

    case "rich_text":
      return {
        type: "rich_text",
        html: str(b.html).slice(0, 200_000),
        color: color(b.color, "#18181b"),
        size: typeof b.size === "number" && Number.isFinite(b.size) ? Math.min(22, Math.max(13, Math.round(b.size))) : 16,
      };

    case "reviews": {
      const items: ReviewItem[] = [];
      for (const raw of list(b.items)) {
        const r = obj(raw);
        const name = str(r.name).trim();
        const text = str(r.text).trim();
        if (!name && !text) continue;
        const rating = typeof r.rating === "number" ? Math.min(5, Math.max(1, Math.round(r.rating))) : 5;
        items.push({ name, text, rating, avatar: imageSrc(r.avatar), verified: r.verified === true });
      }
      return items.length === 0
        ? null
        : {
            type: "reviews",
            title: str(b.title),
            items,
            accent: color(b.accent, "#f59e0b"),
            showRating: b.showRating !== false,
            style: b.style === "compact" ? "compact" : "classic",
            highlightFirst: b.highlightFirst === true,
            cardBg: color(b.cardBg, "#ffffff"),
            cardBorder: color(b.cardBorder, "#e4e4e7"),
            textColor: color(b.textColor, "#18181b"),
            mutedColor: color(b.mutedColor, "#52525b"),
          };
    }

    case "fb_comments": {
      const person = (raw: unknown): FbCommentPerson => {
        const p = obj(raw);
        return { name: str(p.name).trim().slice(0, 80), text: str(p.text).trim().slice(0, 1000), when: str(p.when).trim().slice(0, 20), avatar: imageSrc(p.avatar) };
      };
      const items: FbComment[] = [];
      for (const raw of list(b.items)) {
        const c = obj(raw);
        const main = person(c);
        if (!main.name && !main.text) continue;
        const reactions = [...new Set(list(c.reactions))].filter((r): r is FbReaction => FB_REACTIONS.includes(r as FbReaction)).slice(0, 3);
        const reply = person(c.reply);
        items.push({
          ...main,
          reactions,
          count: typeof c.count === "number" && Number.isFinite(c.count) ? Math.min(999999, Math.max(0, Math.round(c.count))) : 0,
          verified: c.verified === true,
          reply: reply.text ? reply : null,
        });
      }
      return items.length === 0
        ? null
        : {
            type: "fb_comments",
            title: str(b.title),
            items,
            cardBg: color(b.cardBg, "#ffffff"),
            bubbleBg: color(b.bubbleBg, "#f0f2f5"),
            color: color(b.color, "#050505"),
            size: typeof b.size === "number" && Number.isFinite(b.size) ? Math.min(18, Math.max(13, Math.round(b.size))) : 15,
            showActions: b.showActions !== false,
          };
    }

    case "faq": {
      const items: { q: string; a: string }[] = [];
      for (const raw of list(b.items)) {
        const f = obj(raw);
        const q = str(f.q).trim();
        if (q) items.push({ q, a: str(f.a) });
      }
      return items.length === 0
        ? null
        : { type: "faq", title: str(b.title), items, openFirst: b.openFirst === true, accent: color(b.accent, "#18181b") };
    }

    case "cards": {
      const items: { title: string; text: string }[] = [];
      for (const raw of list(b.items)) {
        const c = obj(raw);
        const title = str(c.title).slice(0, 120);
        const text = str(c.text).slice(0, 600);
        if (title.trim() || text.trim()) items.push({ title, text });
      }
      if (items.length === 0) return null;
      const num = (v: unknown, fallback: number, min: number, max: number) =>
        typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;
      return {
        type: "cards",
        items,
        columns: Number(b.columns) === 2 ? 2 : 1,
        bg: color(b.bg, "#ffffff"),
        border: color(b.border, "#18181b"),
        borderWidth: num(b.borderWidth, 2, 0, 6),
        radius: num(b.radius, 12, 0, 32),
        titleColor: color(b.titleColor, "#18181b"),
        textColor: color(b.textColor, "#27272a"),
        titleSize: num(b.titleSize, 16, 11, 32),
        textSize: num(b.textSize, 15, 11, 28),
        gap: num(b.gap, 12, 0, 32),
      };
    }

    case "steps": {
      const items: { title: string; text: string }[] = [];
      for (const raw of list(b.items)) {
        const c = obj(raw);
        const title = str(c.title).slice(0, 160);
        const text = str(c.text).slice(0, 600);
        if (title.trim() || text.trim()) items.push({ title, text });
      }
      if (items.length === 0) return null;
      const num = (v: unknown, fallback: number, min: number, max: number) =>
        typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;
      return {
        type: "steps",
        items,
        badgeBg: color(b.badgeBg, "#18181b"),
        badgeColor: color(b.badgeColor, "#ffffff"),
        titleColor: color(b.titleColor, "#18181b"),
        textColor: color(b.textColor, "#27272a"),
        titleSize: num(b.titleSize, 16, 11, 32),
        textSize: num(b.textSize, 15, 11, 28),
      };
    }

    case "comparison": {
      const mark = (v: unknown): ComparisonMark => (v === "yes" || v === "partial" ? v : "no");
      const rows: ComparisonBlock["rows"] = [];
      for (const raw of list(b.rows)) {
        const r = obj(raw);
        const label = str(r.label).slice(0, 120);
        if (label.trim()) rows.push({ label, product: mark(r.product), other: mark(r.other) });
      }
      if (rows.length === 0) return null;
      return {
        type: "comparison",
        productLabel: str(b.productLabel, "Produsul nostru").slice(0, 40),
        otherLabel: str(b.otherLabel, "Alte produse").slice(0, 40),
        rows,
        headBg: color(b.headBg, "#141414"),
        headColor: color(b.headColor, "#ffffff"),
        highlightBg: color(b.highlightBg, "#fff4d1"),
        color: color(b.color, "#18181b"),
        lineColor: color(b.lineColor, "#e4e4e7"),
        yesColor: color(b.yesColor, "#16a34a"),
        noColor: color(b.noColor, "#52525b"),
        size: typeof b.size === "number" && Number.isFinite(b.size) ? Math.min(24, Math.max(12, Math.round(b.size))) : 15,
      };
    }

    case "timeline": {
      const items: TimelineBlock["items"] = [];
      for (const raw of list(b.items)) {
        const c = obj(raw);
        const label = str(c.label).slice(0, 60);
        const text = str(c.text).slice(0, 600);
        if (label.trim() || text.trim()) items.push({ label, text });
      }
      if (items.length === 0) return null;
      const num = (v: unknown, fallback: number, min: number, max: number) =>
        typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;
      return {
        type: "timeline",
        items,
        lineColor: color(b.lineColor, "#d93f0f"),
        labelColor: color(b.labelColor, "#d93f0f"),
        textColor: color(b.textColor, "#18181b"),
        labelSize: num(b.labelSize, 14, 11, 28),
        textSize: num(b.textSize, 15, 11, 28),
      };
    }

    case "video": {
      const src = imageSrc(b.src);
      if (!src) return null;
      return {
        type: "video",
        src,
        poster: imageSrc(b.poster),
        width: dimension(b.width),
        height: dimension(b.height),
        autoplay: b.autoplay === true,
        ...radiusAndInset(b),
      };
    }

    case "gallery": {
      const images: { src: string; alt: string; caption: string }[] = [];
      for (const raw of list(b.images)) {
        const i = obj(raw);
        const src = imageSrc(i.src);
        if (src) images.push({ src, alt: str(i.alt), caption: str(i.caption).replace(/\s+/g, " ").trim().slice(0, GALLERY_CAPTION_MAX) });
      }
      return images.length === 0
        ? null
        : {
            type: "gallery",
            images,
            captionColor: color(b.captionColor, "#18181b"),
            captionSize: typeof b.captionSize === "number" && Number.isFinite(b.captionSize) ? Math.min(20, Math.max(11, Math.round(b.captionSize))) : 14,
            captionBox: b.captionBox === true,
            captionBg: color(b.captionBg, "#f4f4f5"),
            captionAlign: b.captionAlign === "left" ? "left" : "center",
          };
    }

    case "before_after": {
      const before = obj(b.before);
      const after = obj(b.after);
      const beforeSrc = imageSrc(before.src);
      const afterSrc = imageSrc(after.src);
      if (!beforeSrc || !afterSrc) return null;
      return {
        type: "before_after",
        before: { src: beforeSrc, alt: str(before.alt) },
        after: { src: afterSrc, alt: str(after.alt) },
        beforeLabel: str(b.beforeLabel, "Înainte"),
        afterLabel: str(b.afterLabel, "După"),
      };
    }

    case "form": {
      const landingSlug = str(b.landingSlug).trim();
      if (!SLUG.test(landingSlug)) return null;
      const org = str(b.org).trim();
      const thankYouPath = str(b.thankYouPath).trim();
      return {
        type: "form",
        landingSlug,
        org: SLUG.test(org) ? org : null,
        thankYouPath: /^\/[a-z0-9\-_/]*$/i.test(thankYouPath) ? thankYouPath : null,
        // Blocks saved before the variant existed keep the V3 form they always had
        variant: Number(b.variant) === 1 ? 1 : Number(b.variant) === 2 ? 2 : Number(b.variant) === 4 ? 4 : 3,
        style: formV4Style(b.style),
      };
    }

    case "order_summary":
      return {
        type: "order_summary",
        heading: str(b.heading, "Comanda ta"),
        bg: color(b.bg, "#13322c"),
        color: color(b.color, "#e2e8f0"),
        accent: color(b.accent, "#22c55e"),
      };

    case "store_cta":
      return { type: "store_cta" };

    case "postsale_offer":
      return {
        type: "postsale_offer",
        confirmedText: str(b.confirmedText, "COMANDA TA A FOST TRIMISĂ CU SUCCES!"),
        headline: str(b.headline, "AI DEBLOCAT O OFERTĂ SPECIALĂ!"),
        timerLabel: str(b.timerLabel, "OFERTA EXPIRĂ ÎN"),
        urgencyText: str(b.urgencyText, "Această ofertă dispare când părăsești pagina!"),
        acceptText: str(b.acceptText, "DA, ADAUGĂ LA COMANDĂ"),
        // Pages saved with the old default text get the new default; any other text the user wrote stays
        declineText: b.declineText === "NU, MULȚUMESC" ? "NU DORESC OFERTA SPECIALĂ" : str(b.declineText, "NU DORESC OFERTA SPECIALĂ"),
        accent: color(b.accent, "#22c55e"),
      };

    case "spacer":
      return { type: "spacer", height: typeof b.height === "number" ? Math.min(200, Math.max(4, Math.round(b.height))) : 24 };

    case "refund_form": {
      const org = str(b.org).trim();
      return /^[a-z0-9-]{1,60}$/.test(org) ? { type: "refund_form", org } : null;
    }

    case "shared_footer":
      return { type: "shared_footer", footerId: typeof b.footerId === "string" && UUID.test(b.footerId) ? b.footerId : null };

    case "footer": {
      const logoRaw = obj(b.logo);
      const logoSrc = imageSrc(logoRaw.src);
      const links: { label: string; href: string }[] = [];
      for (const raw of list(b.links)) {
        const l = obj(raw);
        const label = str(l.label).trim();
        if (label) links.push({ label, href: href(l.href, "#") });
      }
      const badges: { src: string; alt: string; href: string | null }[] = [];
      for (const raw of list(b.badges)) {
        const bd = obj(raw);
        const src = imageSrc(bd.src);
        if (src) {
          badges.push({
            src,
            alt: str(bd.alt),
            href: typeof bd.href === "string" && SAFE_HREF.test(bd.href.trim()) ? bd.href.trim() : null,
          });
        }
      }
      return {
        type: "footer",
        logo: logoSrc ? { src: logoSrc, alt: str(logoRaw.alt), width: dimension(logoRaw.width) } : null,
        company: str(b.company),
        links,
        showAnpc: b.showAnpc === true,
        badges,
        copyright: str(b.copyright),
        bg: color(b.bg, "#18181b"),
        color: color(b.color, "#d4d4d8"),
      };
    }

    default:
      return null;
  }
}

/** Keeps only well-formed blocks, with defaults filled in. Never throws. */
export function normalizeBlocks(raw: unknown): PageBlock[] {
  if (!Array.isArray(raw)) return [];
  const blocks: PageBlock[] = [];
  for (const item of raw) {
    const block = normalizeBlock(item);
    if (block) blocks.push(block);
  }
  return blocks;
}

export function normalizePageBackground(value: unknown): string {
  return color(value, "#ffffff");
}
