// Picks the automatic WhatsApp reply to a free-text customer message.
// Prudent on purpose: no promises about price, discounts, dates or refunds, only that a colleague follows up.
// The operator always sees the customer's real message in the orders list.

export const REPLY_GENERAL = "Am primit mesajul tău, mulțumim! Un coleg te va contacta telefonic cât mai curând. 📞";
export const REPLY_MEDIA = "Am primit mesajul tău, mulțumim! Un coleg îl vede și te sună cât mai curând. 📞";
export const REPLY_THANKS = "Cu plăcere! 🙏 Și noi vă mulțumim";
export const REPLY_CANCEL =
  "Am înțeles. Un coleg te sună înainte să închidem comanda, ca să vedem dacă putem rezolva ceva. 🙏";
export const REPLY_PARCEL = "Mulțumim! Verificăm unde e coletul tău și un coleg te sună cu informații. 📦";
export const REPLY_DELIVERY = "Am notat, te sunăm noi să stabilim ziua potrivită pentru livrare. 📅";
export const REPLY_CHANGE = "Am notat. Un coleg te sună să modificăm comanda împreună. ✏️";
export const REPLY_PRICE = "Mulțumim că ne-ai scris. Un coleg te sună să-ți explice și să vedem ce putem face. 🙏";
export const REPLY_PRODUCT = "Mulțumim pentru întrebare! Un coleg te sună și îți explică tot. 🙏";

const WRONG_NUMBER = /\b(nu apartine|numar gresit|nu e numarul|nu sunt persoana)\b/;
// Customers who say they do not want a call get no automatic reply
const NO_CALL =
  /\b(nu (e|este|i) nevoie sa ma (contacteze|sune|suna|sunati|contactati)\w*|nu (trebuie|e nevoie) sa ma (contacteze|sune)\w*|nu ma (sunati|contactati))\b|nu e nevoie sa ma contacteze nimeni/;
const CANCEL =
  /\b(nu (o |il |l )?mai (vreau|iau|doresc|doreste|trimiteti)|numai (mai )?(vreau|doresc)|nu doreste|anul\w+|renunt\w*|refuz\w*|razgandit\w*|retur\w*|nu confirm|nu se confirma|din greseala|gresit\w*|am gresit)\b/;
const PARCEL =
  /\b(nu am (mai )?primit|nu (a|mi-?a) (venit|ajuns|sosit)|nu mi-?a (ajuns|venit)|cand (va |o sa )?(ajunge|vine|soseste|primesc)|mai primesc|curier\w* nu (vine|a venit)|in cate zile|mai vine|(ce|cu ce|care) (firma|curier)\w*|firma de curier\w*|curierul nu|nu m-?a gasit|awb|unde (e|este) (coletul|comanda))\b/;
const DELIVERY =
  /\b(luni|marti|miercuri|joi|vineri|sambata|duminica|maine|miine|poimaine|lucrez|pe la ora|mai devreme|mai tarziu|alta zi|alta data|dupa ora|pana (in|la) ora|la serviciu|plec\w*|programare|nu sunt acasa|nu voi fi acasa|nu pot (sa )?(primesc|primi))\b/;
const CHANGE =
  /\b((\d+|o|doua|trei|patru|cinci|sase) ?(bc|buc\w*|creme|crema|seturi|set|tuburi|cutii)|mai vreau|inca (o|un|doua)|alta adresa|schimb\w*|gratis|in loc de)\b|\+ ?1/;
const PRICE = /\b(scump\w*|prea mult|nu am bani|ieftin\w*|pret\w*|cat costa)\b/;
const PRODUCT =
  /\b(ingredient\w*|cum (se )?(aplica|folosesc|foloseste|folosim)|pentru ce|despre ce|ce produs\w*|ce am comandat|uleiuri|retinol|culoare|marime|marimi|cearcan\w*|de cate ori)\b/;

// Words that make up a plain thank-you / acknowledgement; if nothing else is left, the message is just that
const THANKS_WORDS = new Set(
  (
    "buna ziua dimineata seara ok oke bine da nu multumesc multumim multumeste va frumos si eu noi cu drag o zi " +
    "frumoasa minunata buna astept comanda coletul e este i nevoie cazul trebuie sper sa fie bun de folos foarte " +
    "folosesc produsele sunt f mult tuturor doresc apreciez promptitudinea calitatea produselor ajuns mi a"
  ).split(" ")
);

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

function isThanksOnly(body: string): boolean {
  const words = body.match(/[a-z]+/g) ?? [];
  return words.every((w) => THANKS_WORDS.has(w) || /^(ok+|multum\w*)$/.test(w));
}

// null = no automatic reply
export function pickTextReply(rawBody: string, hasMedia: boolean): string | null {
  const body = normalize(rawBody);

  if (!body.trim()) return hasMedia ? REPLY_MEDIA : REPLY_THANKS;
  if (WRONG_NUMBER.test(body)) return null;
  if (CANCEL.test(body)) return REPLY_CANCEL;
  if (PARCEL.test(body)) return REPLY_PARCEL;
  if (DELIVERY.test(body)) return REPLY_DELIVERY;
  if (NO_CALL.test(body)) return null;
  if (CHANGE.test(body)) return REPLY_CHANGE;
  if (PRICE.test(body)) return REPLY_PRICE;
  if (PRODUCT.test(body)) return REPLY_PRODUCT;
  if (isThanksOnly(body)) return REPLY_THANKS;
  return REPLY_GENERAL;
}
