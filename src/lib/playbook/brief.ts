// Creative Playbook: the facts the AI may use. A niche brief describes the person and the problem; a product brief describes the product and the offer.
// Defaults come from the real product pages; whatever is saved in the database wins over them.

export type NicheBrief = { who: string; problems: string[]; avoid: string[] };
export type ProductBrief = { what: string; facts: string[]; usage: string; sales: string[]; objections: string[]; avoid: string[] };

const s = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const list = (v: unknown, n: number, max: number) => (Array.isArray(v) ? v.map((x) => s(x, max)).filter(Boolean).slice(0, n) : []);

export const parseNicheBrief = (v: unknown): NicheBrief => {
  const r = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return { who: s(r.who, 300), problems: list(r.problems, 20, 200), avoid: list(r.avoid, 20, 200) };
};
export const parseProductBrief = (v: unknown): ProductBrief => {
  const r = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return { what: s(r.what, 400), facts: list(r.facts, 30, 300), usage: s(r.usage, 500), sales: list(r.sales, 15, 200), objections: list(r.objections, 15, 200), avoid: list(r.avoid, 20, 200) };
};

const WOMEN = "Femei de 45–60 de ani din România, mai ales din mediul rural și orașe mici, cu puțină școală.";
const COD = "Plată la livrare, fără card. Livrare rapidă prin curier, direct la ușă.";

export const DEFAULT_NICHE_BRIEFS: Record<string, NicheBrief> = {
  slabit: { who: WOMEN, problems: ["grăsime pe burtă și pe coapse care nu se duce nici cu dieta", "haine care nu mai stau bine", "se ascunde în haine largi", "a tot amânat, a tot încercat"], avoid: [] },
  cellu: { who: WOMEN, problems: ["celulită pe coapse, fese, șolduri și burtă", "poartă haine largi ca să ascundă celulita", "evită oglinda", "a încercat creme fără efect", "nu are bani de saloane sau intervenții"], avoid: [] },
  somn: { who: WOMEN, problems: ["adoarme greu seara", "se trezește noaptea și nu mai adoarme la loc", "gândurile nu se opresc în pat", "dimineața e obosită"], avoid: [] },
  antiage: { who: "Femei peste 40 de ani din România, mai ales din mediul rural și orașe mici.", problems: ["riduri pe față, gât și decolteu", "ten uscat", "după 40 de ani pielea pierde colagenul", "gât încrețit și decolteu ridat"], avoid: [] },
  riduri: { who: "Femei peste 45 de ani din România, mai ales din mediul rural și orașe mici.", problems: ["piele lăsată sub bărbie", "gât încrețit, cu dungi de la o parte la alta", "„gât de curcan”, chiar dacă e slabă", "decolteu ridat, cu riduri fine pe piept", "pete de la soare și piele uscată pe piept"], avoid: [] },
  cearcane: { who: "Femei peste 40 de ani din România, mai ales din mediul rural și orașe mici (produsul merge și la bărbați).", problems: ["cearcăne chiar dacă doarme noaptea", "pungi și umflături sub ochi", "piele închisă în jurul ochilor", "arată obosită, chiar dacă nu e"], avoid: [] },
};

export const DEFAULT_PRODUCT_BRIEFS: Record<string, ProductBrief> = {
  "slabit/slimgel": {
    what: "Gel de masaj pentru abdomen și coapse.",
    facts: ["topește grăsimea localizată de pe abdomen și coapse", "ajută fermitatea pielii prin masaj", "rezultate vizibile după 2 săptămâni", "formulă simplă și curată"],
    usage: "După duș, pui gelul pe burtă și pe coapse și masezi cu mișcări rotunde, cinci minute.",
    sales: [COD, "Livrare în 1–3 zile."], objections: ["am mai încercat și n-a mers", "nu am încredere să plătesc înainte"], avoid: [],
  },
  "somn/goodsleep": {
    what: "Roll-on cu uleiuri esențiale, pentru liniștire înainte de somn.",
    facts: ["blend de uleiuri esențiale alese să susțină relaxarea", "se aplică pe încheieturi și pe gât, înainte de culcare", "ajută la un somn mai odihnitor, când adormi mai ușor și fără gânduri", "mic, încape în poșetă sau pe noptieră"],
    usage: "Treci roll-on-ul pe încheieturi și pe gât, apoi respiri adânc de trei ori.",
    sales: [COD, "Livrare în 1–3 zile."], objections: ["nu cred că ajută un roll-on", "nu am încredere să plătesc înainte"], avoid: [],
  },
  "cellu/cellusmooth": {
    what: "Cremă anti-celulitică de masaj, 150 g, cu unt de shea, ulei de cocos, jojoba și acid hialuronic.",
    facts: ["reduce vizibil celulita de pe coapse, fese, șolduri și abdomen", "întinde și netezește pielea, dă fermitate și hidratare", "fără diete și fără chin", "nu arde și nu înroșește pielea, nu e cremă „termică”", "formulă cu doar 6 ingrediente, fără extract de ardei iute", "pielea e mai fină încă din primele zile", "rezultate vizibile după câteva săptămâni de folosire zilnică", "merge la orice vârstă, și la piele lăsată", "după ce ajungi la rezultat, o poți folosi de câteva ori pe săptămână, de întreținere"],
    usage: "Seara, după duș: pui puțină cremă pe zonă și masezi în cercuri 2–3 minute, până se absoarbe.",
    sales: [COD, "Pe pagină: oferta zilei, reducere 50%. Se recomandă pachetul de 3, ca să nu te oprești la jumătatea drumului."], objections: ["am încercat tot felul de creme fără efect", "arde sau înroșește pielea?", "trebuie să țin dietă?", "dacă mă opresc, revine celulita?"], avoid: [],
  },
  "antiage/skinfix": {
    what: "Cremă cu colagen și acid hialuronic pentru față, gât și decolteu, 70 g.",
    facts: ["netezește ridurile vizibile de pe față, gât și decolteu", "redă fermitatea și elasticitatea pielii", "hidratează intens și îmbunătățește textura pielii", "ajută la un aspect mai tânăr și mai luminos", "conține colagen, acid hialuronic, niacinamidă, unt de shea", "se absoarbe rapid", "pielea e mai hidratată și mai fină încă de la primele folosiri; ridurile se văd treptat, cu folosire constantă", "un recipient ține în medie 2–4 săptămâni", "pe pagină scrie: peste 9800 de cliente mulțumite"],
    usage: "Pui o cantitate mică pe pielea curată, pe față, gât sau decolteu, și masezi ușor până se absoarbe.",
    sales: [COD, "Pe pagină: reducere de 70 lei, valabilă azi."], objections: ["după 40 de ani nu mai ajută nimic", "cât de repede se văd rezultatele", "nu am încredere să plătesc înainte"], avoid: [],
  },
  "riduri/novalift": {
    what: "Cremă NovaLift pentru gât și decolteu, cu colagen hidrolizat.",
    facts: ["pielea de pe gât se strânge", "pielea lăsată de sub bărbie se ridică", "dungile de pe gât se netezesc", "ridurile de pe decolteu încep să se reducă", "un aspect mai tânăr al gâtului și pieptului", "folosești foarte puțin produs la fiecare aplicare", "un tub ține în medie 4–6 săptămâni la folosire zilnică", "merge și la bărbați"],
    usage: "Pe piele curată și uscată, o cantitate foarte mică, tapotată ușor, fără să freci. Aștepți câteva minute până se usucă.",
    sales: [COD, "Pe pagină: oferta zilei 3+1 gratis și reducere de 70 lei, valabile azi."], objections: ["apar urme albe? folosești mai puțin produs", "nu am încredere să plătesc înainte"], avoid: [],
  },
  "cearcane/novalift2": {
    what: "Cremă NovaLift pentru zona ochilor, cu colagen hidrolizat.",
    facts: ["reduce aspectul cearcănelor", "diminuează pungile de sub ochi", "netezește și luminează zona ochilor, pentru un aspect odihnit al feței", "ajută și la ridurile fine de pe față", "folosești foarte puțin produs la fiecare aplicare", "un tub ține în medie 4–6 săptămâni la folosire zilnică", "se poate pune machiaj deasupra, după ce se usucă", "merge și la bărbați"],
    usage: "Pe piele curată și uscată, o cantitate foarte mică, tapotată ușor, fără să freci. Ții fața relaxată 2–3 minute, până se usucă.",
    sales: [COD, "Pe pagină: oferta zilei 3+1 gratis și reducere de 70 lei, valabile azi."], objections: ["am cearcăne chiar dacă dorm", "apar urme albe? folosești mai puțin produs", "nu am încredere să plătesc înainte"], avoid: [],
  },
};

export const nicheBriefFor = (slug: string, saved: unknown): NicheBrief => {
  const parsed = saved ? parseNicheBrief(saved) : null;
  return parsed && (parsed.who || parsed.problems.length) ? parsed : DEFAULT_NICHE_BRIEFS[slug] ?? { who: "", problems: [], avoid: [] };
};
export const productBriefFor = (nicheSlug: string, productSlug: string, saved: unknown): ProductBrief => {
  const parsed = saved ? parseProductBrief(saved) : null;
  return parsed && (parsed.what || parsed.facts.length) ? parsed : DEFAULT_PRODUCT_BRIEFS[`${nicheSlug}/${productSlug}`] ?? { what: "", facts: [], usage: "", sales: [], objections: [], avoid: [] };
};
