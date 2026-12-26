// Creative Playbook: the angle library (stable codes V01-V78) and the two levels of an idea.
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

export const ANGLES: Angle[] = [
  { code: "V01", category: "p", title: "Durere și agitare", definition: "Face omul să simtă greutatea problemei înainte de orice soluție." },
  { code: "V02", category: "p", title: "Consecința de mâine", definition: "Arată ce devine problema de azi dacă nu se schimbă nimic." },
  { code: "V03", category: "p", title: "Dușmanul comun", definition: "Pune vina pe ceva din afara omului și îndreaptă supărarea într-acolo." },
  { code: "V04", category: "p", title: "Noi contra ei", definition: "Arată două feluri de oameni: cei care se resemnează și cei care fac ceva." },
  { code: "V05", category: "p", title: "Mitul de demontat", definition: "Ia o credință răspândită și arată de ce nu stă în picioare." },
  { code: "V06", category: "p", title: "Scena de zi cu zi", definition: "Descrie o clipă obișnuită în care problema se simte cel mai tare." },
  { code: "V07", category: "p", title: "Rușinea ascunsă", definition: "Vorbește despre lucrul pe care omul îl ascunde față de ceilalți." },
  { code: "V08", category: "p", title: "Ce nu mai poate face", definition: "Arată ce haină sau ce activitate a lăsat deoparte din cauza problemei." },
  { code: "V09", category: "p", title: "Privirea celorlalți", definition: "Prinde momentul în care cineva observă sau face o remarcă." },
  { code: "V10", category: "p", title: "Oglinda", definition: "Momentul în care omul se vede în oglindă și nu-i place ce vede." },
  { code: "V11", category: "p", title: "Ce a încercat deja", definition: "Enumeră lucrurile încercate fără rezultat, ca omul să se regăsească." },
  { code: "V12", category: "p", title: "Banii dați degeaba", definition: "Arată cât a cheltuit pe lucruri care nu au ajutat." },
  { code: "V13", category: "p", title: "Timpul care trece", definition: "Cât timp a lăsat problema să treacă fără să facă nimic." },
  { code: "V14", category: "p", title: "Vârsta și schimbarea", definition: "Leagă problema de schimbările firești ale corpului cu anii." },
  { code: "V15", category: "p", title: "Compararea cu alții", definition: "Cum se simte când se compară cu cineva de aceeași vârstă." },
  { code: "V16", category: "p", title: "Familia observă", definition: "Ce spun sau ce simt cei apropiați." },
  { code: "V17", category: "p", title: "Dimineața grea", definition: "Problema, așa cum apare la începutul zilei." },
  { code: "V18", category: "p", title: "Seara grea", definition: "Problema, așa cum apare la sfârșitul zilei." },
  { code: "V19", category: "p", title: "Lucrul mic care strică ziua", definition: "Un detaliu aparent mărunt care schimbă toată starea zilei." },
  { code: "V20", category: "p", title: "Întrebarea nespusă", definition: "Întrebarea pe care omul și-o pune în gând și nu o spune nimănui." },
  { code: "V21", category: "s", title: "Mecanismul simplu", definition: "Explică în cuvinte de zi cu zi cum se folosește și de ce ajută." },
  { code: "V22", category: "s", title: "Metoda nouă", definition: "Prezintă o cale diferită de ce a încercat omul până acum." },
  { code: "V23", category: "s", title: "Scurtătura", definition: "Același rezultat dorit, cu mai puțin efort sau mai puțin timp." },
  { code: "V24", category: "s", title: "Rutina de cinci minute", definition: "Un gest mic, zilnic, ușor de ținut." },
  { code: "V25", category: "s", title: "Pas cu pas", definition: "Arată exact ce faci în prima zi, în a treia, în a șaptea." },
  { code: "V26", category: "s", title: "De ce merge acum", definition: "Explică de ce ceva ce nu mergea înainte poate merge acum." },
  { code: "V27", category: "s", title: "Ce observi primul", definition: "Primul semn mic pe care îl vezi singur, fără promisiuni mari." },
  { code: "V28", category: "s", title: "Fără chin", definition: "Soluția nu cere diete, sport sau sacrificii." },
  { code: "V29", category: "s", title: "Intră în ziua ta", definition: "Se potrivește ritmului zilei fără să-l schimbe." },
  { code: "V30", category: "s", title: "Alegerea celor care știu", definition: "Cum aleg oamenii cu experiență, în cuvinte simple." },
  { code: "V31", category: "s", title: "Schimbarea, descrisă simplu", definition: "Descrie diferența așa cum o simte omul, fără cifre promise." },
  { code: "V32", category: "s", title: "Răbdarea plătește", definition: "Constanța contează mai mult decât intensitatea." },
  { code: "V33", category: "s", title: "Ce pui și ce nu pui", definition: "Compară ce conține soluția cu ce se folosea înainte." },
  { code: "V34", category: "s", title: "Mai simplu decât crezi", definition: "Dărâmă ideea că ar fi complicat sau scump." },
  { code: "V35", category: "s", title: "Pentru vârsta ta", definition: "Soluția e gândită pentru etapa în care e omul acum." },
  { code: "V36", category: "s", title: "Momentul tău de seară", definition: "Folosirea devine un moment plăcut pentru tine." },
  { code: "V37", category: "s", title: "Ce vezi în oglindă", definition: "Ce va observa omul singur, în fiecare zi." },
  { code: "V38", category: "s", title: "O singură schimbare", definition: "Nu trebuie să schimbi tot, doar un lucru." },
  { code: "V39", category: "pr", title: "Detaliul concret", definition: "Ia ceva concret din produs și arată ce schimbă în ziua omului." },
  { code: "V40", category: "pr", title: "Textura și mirosul", definition: "Cum se simte pe piele și cum miroase." },
  { code: "V41", category: "pr", title: "Ce conține", definition: "Ingredientele pe care le recunoaște omul, explicate pe scurt." },
  { code: "V42", category: "pr", title: "Cât ține un ambalaj", definition: "Cât durează și cât costă pe zi." },
  { code: "V43", category: "pr", title: "Cum se folosește", definition: "Arată gestul simplu, pas cu pas." },
  { code: "V44", category: "pr", title: "Ce găsești în colet", definition: "Ce primește omul concret când deschide coletul." },
  { code: "V45", category: "pr", title: "Cum arată ambalajul", definition: "Ambalajul pe care îl recunoaște când vine curierul." },
  { code: "V46", category: "pr", title: "Pentru cine este", definition: "Spune clar cui i se potrivește produsul." },
  { code: "V47", category: "pr", title: "Pentru cine nu este", definition: "Sinceritate: cui nu i se potrivește sau ce trebuie să știe." },
  { code: "V48", category: "pr", title: "Ce spun clientele", definition: "Experiența altor femei, folosind doar ce există deja pe pagina produsului." },
  { code: "V49", category: "pr", title: "Întrebarea cea mai pusă", definition: "Răspunsul la întrebarea pe care o pun cei mai mulți." },
  { code: "V50", category: "pr", title: "O singură cremă, mai multe zone", definition: "Arată unde se poate folosi produsul." },
  { code: "V51", category: "pr", title: "Față de ce a încercat", definition: "Cum se deosebește de ce a mai folosit omul." },
  { code: "V52", category: "pr", title: "Prima folosire", definition: "Ce simți la primele aplicări." },
  { code: "V53", category: "pr", title: "Cât timp până vezi ceva", definition: "Așteptări oneste despre timp, fără promisiuni cu cifre." },
  { code: "V54", category: "o", title: "Plata la livrare", definition: "Scoate frica de a plăti înainte să vadă coletul." },
  { code: "V55", category: "o", title: "Riscul nu e al tău", definition: "Ce se întâmplă dacă produsul nu i se potrivește, doar din ce spune pagina." },
  { code: "V56", category: "o", title: "Livrare rapidă", definition: "Coletul ajunge repede, direct la ușă." },
  { code: "V57", category: "o", title: "Oferta zilei", definition: "Reducerea actuală, spusă simplu și fără grabă falsă." },
  { code: "V58", category: "o", title: "Pachetul mai avantajos", definition: "Cumperi mai multe bucăți și plătești mai puțin pe bucată." },
  { code: "V59", category: "o", title: "Cadou pentru cineva drag", definition: "Produsul ca gest pentru o prietenă, o soră sau o mamă." },
  { code: "V60", category: "o", title: "Prețul pe zi", definition: "Împarte prețul la zilele de folosire." },
  { code: "V61", category: "o", title: "Fără card online", definition: "Comanda se face fără card și fără cont." },
  { code: "V62", category: "o", title: "Comanda în două minute", definition: "Formularul scurt, fără pași în plus." },
  { code: "V63", category: "o", title: "Coletul vine la ușă", definition: "Imaginea simplă a curierului și a coletului în mână." },
  { code: "V64", category: "o", title: "Ce primești în plus", definition: "Bonusul sau produsul gratuit din ofertă, doar dacă există în ofertă." },
  { code: "V65", category: "o", title: "De ce acum", definition: "Un motiv real să comande acum, fără urgență inventată." },
  { code: "V66", category: "o", title: "Frica de a fi păcălită", definition: "Răspunde la frica de comerțul online, cu faptele din ofertă." },
  { code: "V67", category: "o", title: "Curierul te sună", definition: "Confirmarea și livrarea, ca să știe ce urmează." },
  { code: "V68", category: "o", title: "Acasă, nu la salon", definition: "Compară comoditatea de acasă cu drumul la salon, fără prețuri inventate." },
  { code: "V69", category: "o", title: "Dacă nu ți se potrivește", definition: "Politica de retur, explicată simplu, doar din ce spune pagina." },
  { code: "V70", category: "g", title: "Curiozitatea", definition: "Deschidere care face omul să vrea să afle ce urmează." },
  { code: "V71", category: "g", title: "Întreruperea de tipar", definition: "Prima propoziție rupe ritmul derulării." },
  { code: "V72", category: "g", title: "Întrebarea directă", definition: "O întrebare scurtă la care omul răspunde în gând." },
  { code: "V73", category: "g", title: "Comparația de zi cu zi", definition: "O imagine simplă din viața de zi cu zi care explică totul." },
  { code: "V74", category: "g", title: "Obiceiul bunicii", definition: "Ceva vechi și simplu, înțeles imediat." },
  { code: "V75", category: "g", title: "Trei lucruri simple", definition: "O listă scurtă, ușor de ținut minte." },
  { code: "V76", category: "g", title: "Și eu credeam la fel", definition: "O mărturisire care lasă garda jos." },
  { code: "V77", category: "g", title: "Obiceiul mic", definition: "Un gest mic, repetat zilnic, care schimbă ceva." },
  { code: "V78", category: "g", title: "Dialogul scurt", definition: "Două femei vorbesc la poartă sau la telefon." },
];

export const angleByCode = (code: string) => ANGLES.find((a) => a.code === code);
export const angleLevel = (code: string): IdeaLevel => {
  const a = angleByCode(code);
  return a ? CATEGORIES[a.category].level : "niche";
};
export const anglesOfLevel = (level: IdeaLevel) => ANGLES.filter((a) => CATEGORIES[a.category].level === level);
