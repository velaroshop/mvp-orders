// Starting content of the Creative Playbook. Loaded into playbook_items once (only missing items are ever inserted, nothing is overwritten).
// Texts are neutral on purpose: no product, persona or placeholder, so every line works for any product.
import type { Angle, FormatItem, HookItem, Fear, Technique, BuyStep, Effect, TestIdea } from "./types";

export const ANGLES: Angle[] = [
 {
  "code": "V01",
  "category": "p",
  "title": "Durere și agitare",
  "definition": "Face omul să simtă greutatea problemei înainte de orice soluție.",
  "example": "Te uiți în oglindă dimineața și îți vine să te îmbraci în ceva mai larg. Zici că e de la vârstă și treci mai departe.",
  "general": "Ți-e greu cu problema asta și nu mai ai chef să te prefaci că nu e nimic. Zi de zi te apasă, iar în gând ți-e tot mai frică că așa rămâne.",
  "levels": [
   1,
   2
  ],
  "anchor": true,
  "list": false
 },
 {
  "code": "V02",
  "category": "p",
  "title": "Consecința de mâine",
  "definition": "Arată ce devine problema de azi dacă nu se schimbă nimic.",
  "example": "Mai trece un an și burta e tot acolo. Iar de luni începi, zici, dar luni nu mai vine.",
  "general": "Dacă nu faci nimic, peste un an problema asta e tot acolo, poate mai rea. Un gest mic azi e mai ușor decât unul mare mâine.",
  "levels": [
   1,
   2
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V03",
  "category": "p",
  "title": "Dușmanul comun",
  "definition": "Pune vina pe ceva din afara omului și îndreaptă supărarea într-acolo.",
  "example": "Dietele de pe internet te-au făcut să slăbești de peste tot, dar nu de pe burtă. Ele nu știu de unde vrei tu.",
  "general": "Nu e vina ta că problema asta n-a trecut. Ce ți s-a spus până acum nu a fost făcut pentru tine.",
  "levels": [
   1,
   2
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V04",
  "category": "p",
  "title": "Noi contra ei",
  "definition": "Arată două feluri de oameni: cei care se resemnează și cei care fac ceva.",
  "example": "Unele femei zic „asta e” și se întorc la treburi. Altele își fac loc și pentru ele. Tu din care ești?",
  "general": "Unii se resemnează cu problema asta. Alții fac ceva, chiar și un lucru mic. Tu din care ești?",
  "levels": [
   1,
   2
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V05",
  "category": "p",
  "title": "Mitul de demontat",
  "definition": "Ia o credință răspândită și arată de ce nu stă în picioare.",
  "example": "„La vârsta ta nu mai ai ce face.” Ba ai. Pielea se schimbă cu anii, dar contează ce faci în fiecare seară.",
  "general": "Se spune că pentru problema asta nu se poate face nimic. De fapt, lucrurile stau altfel, și produsul acesta arată cum.",
  "levels": [
   1,
   2,
   3
  ],
  "anchor": true,
  "list": false
 },
 {
  "code": "V06",
  "category": "p",
  "title": "Scena de zi cu zi",
  "definition": "Descrie o clipă obișnuită în care problema se simte cel mai tare.",
  "example": "Stai la poartă cu vecina și îți tragi șalul peste gât. Nu vrei să se vadă.",
  "general": "E o clipă obișnuită din zi în care problema asta se simte cel mai tare, iar tu o știi prea bine.",
  "levels": [
   1,
   2
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V07",
  "category": "p",
  "title": "Rușinea ascunsă",
  "definition": "Vorbește despre lucrul pe care omul îl ascunde față de ceilalți.",
  "example": "Nu te plângi nimănui. Doar ții mâna la gât când vorbești cu cineva.",
  "general": "Nu spui nimănui, dar ascunzi problema asta. Ți-ai schimbat gesturile și hainele ca să nu se vadă.",
  "levels": [
   1,
   2
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V08",
  "category": "p",
  "title": "Ce nu mai poate face",
  "definition": "Arată ce haină sau ce activitate a lăsat deoparte din cauza problemei.",
  "example": "Bluza aia cu decolteu a rămas în dulap de trei veri.",
  "general": "Pentru problema asta, ai lăsat deoparte ceva ce îți plăcea. Îți e dor de el.",
  "levels": [
   1,
   2
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V09",
  "category": "p",
  "title": "Privirea celorlalți",
  "definition": "Prinde momentul în care cineva observă sau face o remarcă.",
  "example": "La poartă, vecina te întreabă dacă ești obosită. Tu dormiseși opt ore.",
  "general": "Cineva a observat problema asta, fără răutate. Tu ai zâmbit, dar ai simțit în piept.",
  "levels": [
   1,
   2
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V10",
  "category": "p",
  "title": "Oglinda",
  "definition": "Momentul în care omul se vede în oglindă și nu-i place ce vede.",
  "example": "Ridici bărbia în oglindă și vezi dungile de pe gât. Lași pieptenele jos și mai ridici o dată bărbia.",
  "general": "Te uiți în oglindă și problema asta e primul lucru pe care îl vezi. Ai vrea să vezi altceva.",
  "levels": [
   1,
   2
  ],
  "anchor": true,
  "list": false
 },
 {
  "code": "V11",
  "category": "p",
  "title": "Ce a încercat deja",
  "definition": "Enumeră lucrurile încercate fără rezultat, ca omul să se regăsească.",
  "example": "Ai pus creme de la farmacie, ai ținut dietă, ai așteptat. Și tot așa.",
  "general": "Ai încercat deja multe pentru problema asta, și tot așa. Ai început să crezi că nu mai are rost.",
  "levels": [
   2,
   3
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V12",
  "category": "p",
  "title": "Banii dați degeaba",
  "definition": "Arată cât a cheltuit pe lucruri care nu au ajutat.",
  "example": "Câte creme ai cumpărat anul ăsta? Și câte au ajuns pe raft, aproape pline?",
  "general": "Câți bani ai dat pe lucruri care n-au ajutat la problema asta? Ai vrea să dai o dată, la ceva care merită.",
  "levels": [
   2,
   3
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V13",
  "category": "p",
  "title": "Timpul care trece",
  "definition": "Cât timp a lăsat problema să treacă fără să facă nimic.",
  "example": "Zici de câțiva ani că începi. Anii trec, iar tu tot zici.",
  "general": "Zici de mult că rezolvi problema asta. Au trecut luni, poate ani. Azi poate fi începutul.",
  "levels": [
   1,
   2
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V14",
  "category": "p",
  "title": "Vârsta și schimbarea",
  "definition": "Leagă problema de schimbările firești ale corpului cu anii.",
  "example": "După 40 de ani, pielea nu mai e ca înainte. E firesc. Dar nu trebuie să te lași.",
  "general": "Cu anii, problema asta devine tot mai greu de ignorat. E firesc, dar nu trebuie să te lași.",
  "levels": [
   1,
   2
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V15",
  "category": "p",
  "title": "Compararea cu alții",
  "definition": "Cum se simte când se compară cu cineva de aceeași vârstă.",
  "example": "Prietena ta are aceeași vârstă și pare mai odihnită. Te uiți și taci.",
  "general": "O prietenă de-a ta are aceeași vârstă și nu are problema asta. Te uiți și taci.",
  "levels": [
   1,
   2
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V16",
  "category": "p",
  "title": "Familia observă",
  "definition": "Ce spun sau ce simt cei apropiați.",
  "example": "Fiică-ta îți zice: mamă, de ce nu te mai îmbraci cu rochia aia?",
  "general": "Cei din casă văd problema asta, deși nu spun mereu. Tu simți că se gândesc.",
  "levels": [
   1,
   2
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V17",
  "category": "p",
  "title": "Dimineața grea",
  "definition": "Problema, așa cum apare la începutul zilei.",
  "example": "Te trezești obosită și te uiți în oglindă. Încă n-ai băut cafeaua și deja nu-ți place ce vezi.",
  "general": "Dimineața, înainte de orice, problema asta e prima care te întâmpină. Ziua începe greu.",
  "levels": [
   1,
   2
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V18",
  "category": "p",
  "title": "Seara grea",
  "definition": "Problema, așa cum apare la sfârșitul zilei.",
  "example": "Seara, când rămâi singură în baie, îți dai seama cât ai amânat.",
  "general": "Seara, când se liniștește casa, problema asta se simte cel mai tare. Ai vrea să adormi liniștită.",
  "levels": [
   1,
   2
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V19",
  "category": "p",
  "title": "Lucrul mic care strică ziua",
  "definition": "Un detaliu aparent mărunt care schimbă toată starea zilei.",
  "example": "Un nasture pe care nu-l mai închei. O poză pe care o ștergi. Totul pornește de la un lucru mic.",
  "general": "Un lucru mărunt legat de problema asta îți strică starea întregii zile. Nimeni nu știe.",
  "levels": [
   1,
   2
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V20",
  "category": "p",
  "title": "Întrebarea nespusă",
  "definition": "Întrebarea pe care omul și-o pune în gând și nu o spune nimănui.",
  "example": "Oare mai pot arăta cum arătam? Nu spui nimănui, dar te gândești.",
  "general": "Oare mai pot scăpa de problema asta? Nu spui nimănui, dar te gândești la asta des.",
  "levels": [
   1,
   2
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V21",
  "category": "s",
  "title": "Mecanismul simplu",
  "definition": "Explică în cuvinte de zi cu zi cum se folosește și de ce ajută.",
  "example": "După duș, pui gelul pe burtă și masezi cinci minute. Pielea se simte mai strânsă.",
  "general": "Produsul acesta funcționează simplu: îl folosești așa cum scrie, iar ajutorul vine puțin câte puțin. Fără termeni complicați.",
  "levels": [
   3
  ],
  "anchor": true,
  "list": false
 },
 {
  "code": "V22",
  "category": "s",
  "title": "Metoda nouă",
  "definition": "Prezintă o cale diferită de ce a încercat omul până acum.",
  "example": "Nu mai încerci încă o dietă. Încerci ceva ce faci cu mâna, seara, în cinci minute.",
  "general": "Dacă ce ai încercat nu a mers, produsul acesta e o altă cale pentru problema asta. Altfel decât până acum.",
  "levels": [
   2,
   3
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V23",
  "category": "s",
  "title": "Scurtătura",
  "definition": "Același rezultat dorit, cu mai puțin efort sau mai puțin timp.",
  "example": "Nu ai nevoie de ore în salon. Ai nevoie de câteva minute acasă.",
  "general": "Pentru problema asta, produsul acesta e o cale mai scurtă. Mai puțin efort, mai puțin timp.",
  "levels": [
   2,
   3
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V24",
  "category": "s",
  "title": "Rutina de cinci minute",
  "definition": "Un gest mic, zilnic, ușor de ținut.",
  "example": "Cinci minute seara, în baie. Atât. Restul zilei nu te mai gândești la asta.",
  "general": "Cinci minute pe zi, un singur gest cu produsul acesta. Atât, pentru problema asta.",
  "levels": [
   3
  ],
  "anchor": true,
  "list": false
 },
 {
  "code": "V25",
  "category": "s",
  "title": "Pas cu pas",
  "definition": "Arată exact ce faci în prima zi, în a treia, în a șaptea.",
  "example": "Ziua unu: pui puțin. Ziua trei: te obișnuiești. Ziua șapte: te uiți în oglindă.",
  "general": "Ziua întâi faci un lucru mic. Ziua a treia te obișnuiești. Ziua a șaptea observi singură cum merge.",
  "levels": [
   3
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V26",
  "category": "s",
  "title": "De ce merge acum",
  "definition": "Explică de ce ceva ce nu mergea înainte poate merge acum.",
  "example": "Poate până acum n-a mers pentru că ai luat ceva făcut pentru alt fel de piele.",
  "general": "Poate n-a mers până acum pentru că nu era potrivit pentru tine. Produsul acesta este gândit pentru problema asta.",
  "levels": [
   3
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V27",
  "category": "s",
  "title": "Ce observi primul",
  "definition": "Primul semn mic pe care îl vezi singur, fără promisiuni mari.",
  "example": "Primul lucru pe care îl vezi nu e mare. E că pielea se simte mai fină.",
  "general": "Primul semn nu e mare. E un lucru mic pe care îl vezi singură, după ce începi cu produsul acesta.",
  "levels": [
   3
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V28",
  "category": "s",
  "title": "Fără chin",
  "definition": "Soluția nu cere diete, sport sau sacrificii.",
  "example": "Fără diete. Fără sală. Fără să-ți schimbi ziua.",
  "general": "Pentru problema asta, produsul acesta nu cere sacrificii. Nu-ți schimbi ziua, doar adaugi un gest.",
  "levels": [
   3
  ],
  "anchor": true,
  "list": false
 },
 {
  "code": "V29",
  "category": "s",
  "title": "Intră în ziua ta",
  "definition": "Se potrivește ritmului zilei fără să-l schimbe.",
  "example": "Îl pui după duș, înainte să te îmbraci. Ziua ta rămâne la fel.",
  "general": "Produsul acesta intră în ziua ta fără să o schimbe. Îl faci când ai deja un moment liber.",
  "levels": [
   3
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V30",
  "category": "s",
  "title": "Alegerea celor care știu",
  "definition": "Cum aleg oamenii cu experiență, în cuvinte simple.",
  "example": "Femeile care au încercat de toate ajung să caute ceva simplu, clar, care nu te păcălește.",
  "general": "Femeile cu experiență aleg lucruri simple și clare pentru problema asta. Produsul acesta e exact așa.",
  "levels": [
   3
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V31",
  "category": "s",
  "title": "Schimbarea, descrisă simplu",
  "definition": "Descrie diferența așa cum o simte omul, fără cifre promise.",
  "example": "Nu e vorba că arăți altfel peste noapte. E vorba că te simți mai bine când te uiți în oglindă.",
  "general": "Diferența nu e peste noapte. O simți, cu timpul, în lucruri mici pe care le observi doar tu.",
  "levels": [
   3
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V32",
  "category": "s",
  "title": "Răbdarea plătește",
  "definition": "Constanța contează mai mult decât intensitatea.",
  "example": "Nu merge într-o seară. Merge dacă îl faci în fiecare.",
  "general": "Nu merge într-o seară. Merge dacă ești constantă. De aceea produsul acesta se face un pic în fiecare zi.",
  "levels": [
   3
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V33",
  "category": "s",
  "title": "Ce pui și ce nu pui",
  "definition": "Compară ce conține soluția cu ce se folosea înainte.",
  "example": "În loc de ceva cu miros greu și lipicios, pui ceva ușor, care se întinde repede.",
  "general": "În loc de ce foloseai până acum pentru problema asta, pui ceva simplu. Două coloane, două lumi.",
  "levels": [
   3
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V34",
  "category": "s",
  "title": "Mai simplu decât crezi",
  "definition": "Dărâmă ideea că ar fi complicat sau scump.",
  "example": "Nu e complicat. Iei puțin, pui, masezi, gata.",
  "general": "Produsul acesta nu e complicat și nu e scump de folosit. Pașii sunt puțini și clari.",
  "levels": [
   3
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V35",
  "category": "s",
  "title": "Pentru vârsta ta",
  "definition": "Soluția e gândită pentru etapa în care e omul acum.",
  "example": "E făcut pentru pielea de după 40 de ani, nu pentru una de 20.",
  "general": "Produsul acesta e gândit pentru tine, nu pentru oricine. Se potrivește etapei în care ești.",
  "levels": [
   3
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V36",
  "category": "s",
  "title": "Momentul tău de seară",
  "definition": "Folosirea devine un moment plăcut pentru tine.",
  "example": "Cinci minute doar ale tale, după ce se liniștește casa.",
  "general": "Cinci minute doar ale tale, după ce se liniștește casa. Un gest calm cu produsul acesta.",
  "levels": [
   3
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V37",
  "category": "s",
  "title": "Ce vezi în oglindă",
  "definition": "Ce va observa omul singur, în fiecare zi.",
  "example": "Te uiți în oglindă și, în loc să întorci capul, mai stai o clipă.",
  "general": "Te uiți în oglindă și, în loc să întorci capul, mai stai o clipă. Despre asta e produsul acesta.",
  "levels": [
   3
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V38",
  "category": "s",
  "title": "O singură schimbare",
  "definition": "Nu trebuie să schimbi tot, doar un lucru.",
  "example": "Nu trebuie să-ți schimbi toată ziua. Doar un lucru, seara.",
  "general": "Nu trebuie să schimbi totul pentru problema asta. Doar un lucru: produsul acesta.",
  "levels": [
   3
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V39",
  "category": "pr",
  "title": "Detaliul concret",
  "definition": "Ia ceva concret din produs și arată ce schimbă în ziua omului.",
  "example": "Nu miroase greu și nu lasă pielea lipicioasă. Îl pui, îl masezi și te îmbraci.",
  "general": "Un detaliu din produsul acesta schimbă o clipă din ziua ta. Mic, concret, ușor de închipuit.",
  "levels": [
   4
  ],
  "anchor": true,
  "list": false
 },
 {
  "code": "V40",
  "category": "pr",
  "title": "Textura și mirosul",
  "definition": "Cum se simte pe piele și cum miroase.",
  "example": "Se întinde ușor și nu miroase greu.",
  "general": "Cum se simte produsul acesta când îl atingi și cum miroase: exact ce vei descoperi când îl deschizi.",
  "levels": [
   4
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V41",
  "category": "pr",
  "title": "Ce conține",
  "definition": "Ingredientele pe care le recunoaște omul, explicate pe scurt.",
  "example": "Are colagen și acid hialuronic. Le știi din reclame, dar aici sunt într-o singură cremă.",
  "general": "Ce are produsul acesta în el, spus pe înțelesul tuturor. Fiecare lucru, într-o propoziție.",
  "levels": [
   4
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V42",
  "category": "pr",
  "title": "Cât ține un ambalaj",
  "definition": "Cât durează și cât costă pe zi.",
  "example": "Un tub ține câteva săptămâni, dacă îl folosești în fiecare zi.",
  "general": "Cât ține produsul acesta și cât înseamnă pe zi. Un calcul simplu, fără surprize.",
  "levels": [
   4
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V43",
  "category": "pr",
  "title": "Cum se folosește",
  "definition": "Arată gestul simplu, pas cu pas.",
  "example": "Pui puțin pe deget, apoi pe piele curată. Masezi ușor până se absoarbe.",
  "general": "Cum se folosește produsul acesta: iei, pui, ai terminat. Pași scurți, pe care îi ții minte singură.",
  "levels": [
   4
  ],
  "anchor": true,
  "list": false
 },
 {
  "code": "V44",
  "category": "pr",
  "title": "Ce găsești în colet",
  "definition": "Ce primește omul concret când deschide coletul.",
  "example": "Deschizi coletul și găsești exact ce ai văzut în poză.",
  "general": "Deschizi coletul și găsești exact ce ai văzut. Produsul acesta, așa cum e.",
  "levels": [
   4
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V45",
  "category": "pr",
  "title": "Cum arată ambalajul",
  "definition": "Ambalajul pe care îl recunoaște când vine curierul.",
  "example": "Cutia e simplă, cu numele mare. O recunoști imediat când vine curierul.",
  "general": "Așa arată produsul acesta când vine curierul. Îl recunoști imediat.",
  "levels": [
   4
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V46",
  "category": "pr",
  "title": "Pentru cine este",
  "definition": "Spune clar cui i se potrivește produsul.",
  "example": "E pentru femeile care au peste 40 de ani și vor ceva simplu, de folosit acasă.",
  "general": "Produsul acesta e pentru cine are problema asta și vrea ceva simplu.",
  "levels": [
   4
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V47",
  "category": "pr",
  "title": "Pentru cine nu este",
  "definition": "Sinceritate: cui nu i se potrivește sau ce trebuie să știe.",
  "example": "Dacă ai pielea foarte sensibilă, încearcă mai întâi pe o zonă mică.",
  "general": "Produsul acesta nu e pentru toată lumea. Iată cui nu i se potrivește și ce e bine să știi înainte să comanzi.",
  "levels": [
   4
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V48",
  "category": "pr",
  "title": "Ce spun clientele",
  "definition": "Experiența altor femei, folosind doar ce există deja pe pagina produsului.",
  "example": "Toată lumea mă întreabă ce cremă folosesc.",
  "general": "Femeile care au încercat produsul acesta spun ce le-a plăcut. Cuvintele lor, nu ale noastre.",
  "levels": [
   4
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V49",
  "category": "pr",
  "title": "Întrebarea cea mai pusă",
  "definition": "Răspunsul la întrebarea pe care o pun cei mai mulți.",
  "example": "„Cât ține un tub?” Între patru și șase săptămâni, dacă îl folosești în fiecare zi.",
  "general": "Întrebarea pe care o primim cel mai des despre produsul acesta, cu răspunsul simplu.",
  "levels": [
   4
  ],
  "anchor": true,
  "list": false
 },
 {
  "code": "V50",
  "category": "pr",
  "title": "O singură cremă, mai multe zone",
  "definition": "Arată unde se poate folosi produsul.",
  "example": "O folosești pe față, pe gât și pe decolteu. Un singur tub.",
  "general": "Produsul acesta se folosește în mai multe locuri, nu doar într-unul. Un singur produs, mai multe rosturi.",
  "levels": [
   4
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V51",
  "category": "pr",
  "title": "Față de ce a încercat",
  "definition": "Cum se deosebește de ce a mai folosit omul.",
  "example": "Nu e încă o cremă ca cele de până acum. E un gest simplu pe care îl ții în fiecare seară.",
  "general": "Față de ce ai încercat pentru problema asta, produsul acesta e diferit prin lucrul acesta simplu.",
  "levels": [
   3,
   4
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V52",
  "category": "pr",
  "title": "Prima folosire",
  "definition": "Ce simți la primele aplicări.",
  "example": "Se întinde ușor. Se absoarbe repede. Pielea se simte mai fină.",
  "general": "Prima dată când folosești produsul acesta, simți câteva lucruri mici. Nimic exagerat.",
  "levels": [
   4
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V53",
  "category": "pr",
  "title": "Cât timp până vezi ceva",
  "definition": "Așteptări oneste despre timp, fără promisiuni cu cifre.",
  "example": "Nu îți promitem ce nu putem. Dar pielea se simte mai fină încă din primele zile.",
  "general": "Cât durează până observi ceva cu produsul acesta? Un răspuns cinstit, fără promisiuni cu cifre.",
  "levels": [
   4
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V54",
  "category": "o",
  "title": "Plata la livrare",
  "definition": "Scoate frica de a plăti înainte să vadă coletul.",
  "example": "Nu dai niciun ban până nu ai coletul în mână. Plătești curierului, când vine.",
  "general": "Comanzi produsul acesta acum și plătești la livrare, când ai coletul în mână. Fără risc.",
  "levels": [
   5
  ],
  "anchor": true,
  "list": false
 },
 {
  "code": "V55",
  "category": "o",
  "title": "Riscul nu e al tău",
  "definition": "Ce se întâmplă dacă produsul nu i se potrivește, doar din ce spune pagina.",
  "example": "Dacă nu ți se potrivește, știi dinainte ce poți face.",
  "general": "Dacă produsul acesta nu ți se potrivește, nu rămâi cu pierderea. Iată ce se întâmplă.",
  "levels": [
   4,
   5
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V56",
  "category": "o",
  "title": "Livrare rapidă",
  "definition": "Coletul ajunge repede, direct la ușă.",
  "example": "Comanzi azi și în câteva zile bate curierul la poartă.",
  "general": "Comanzi azi produsul acesta și curierul bate la poartă în câteva zile.",
  "levels": [
   5
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V57",
  "category": "o",
  "title": "Oferta zilei",
  "definition": "Reducerea actuală, spusă simplu și fără grabă falsă.",
  "example": "Azi e reducere la pachetul de trei. Iei trei, plătești mai puțin pe fiecare.",
  "general": "Ofertă la produsul acesta chiar acum. Spusă simplu, fără grabă falsă.",
  "levels": [
   5
  ],
  "anchor": true,
  "list": false
 },
 {
  "code": "V58",
  "category": "o",
  "title": "Pachetul mai avantajos",
  "definition": "Cumperi mai multe bucăți și plătești mai puțin pe bucată.",
  "example": "Iei trei, plătești mai puțin pe fiecare. Ajung pentru toată vara.",
  "general": "Iei mai multe bucăți și plătești mai puțin pe fiecare.",
  "levels": [
   5
  ],
  "anchor": true,
  "list": false
 },
 {
  "code": "V59",
  "category": "o",
  "title": "Cadou pentru cineva drag",
  "definition": "Produsul ca gest pentru o prietenă, o soră sau o mamă.",
  "example": "O prietenă, o soră, o mamă. Cine ar zâmbi dacă ar primi asta?",
  "general": "Produsul acesta, un cadou pentru cineva drag. Un gest mic care spune mult.",
  "levels": [
   4,
   5
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V60",
  "category": "o",
  "title": "Prețul pe zi",
  "definition": "Împarte prețul la zilele de folosire.",
  "example": "Dacă ține patru săptămâni, înseamnă câțiva lei pe zi.",
  "general": "Produsul acesta costă câțiva lei pe zi. Împarte prețul la zilele de folosire și vezi.",
  "levels": [
   5
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V61",
  "category": "o",
  "title": "Fără card online",
  "definition": "Comanda se face fără card și fără cont.",
  "example": "Nu ai nevoie de card. Nici de cont. Doar un nume și o adresă.",
  "general": "Comanzi produsul acesta fără card și fără cont. Doar un nume și o adresă.",
  "levels": [
   5
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V62",
  "category": "o",
  "title": "Comanda în două minute",
  "definition": "Formularul scurt, fără pași în plus.",
  "example": "Un formular scurt. Numele, adresa, telefonul. Gata.",
  "general": "Comanda pentru produsul acesta durează două minute: nume, adresă, telefon. Gata.",
  "levels": [
   5
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V63",
  "category": "o",
  "title": "Coletul vine la ușă",
  "definition": "Imaginea simplă a curierului și a coletului în mână.",
  "example": "Îți sună curierul. Ieși la poartă. Ai coletul în mână.",
  "general": "Îți sună curierul. Ieși la poartă. Ai produsul acesta în mână.",
  "levels": [
   5
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V64",
  "category": "o",
  "title": "Ce primești în plus",
  "definition": "Bonusul sau produsul gratuit din ofertă, doar dacă există în ofertă.",
  "example": "Iei trei, primești al patrulea gratis.",
  "general": "La produsul acesta primești ceva în plus. Spus simplu, doar dacă e adevărat.",
  "levels": [
   5
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V65",
  "category": "o",
  "title": "De ce acum",
  "definition": "Un motiv real să comande acum, fără urgență inventată.",
  "example": "Nu mai amâna pe luni. Azi poți comanda și plătești când vine.",
  "general": "De ce să comanzi produsul acesta chiar acum? Un motiv real, fără grabă inventată.",
  "levels": [
   4,
   5
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V66",
  "category": "o",
  "title": "Frica de a fi păcălită",
  "definition": "Răspunde la frica de comerțul online, cu faptele din ofertă.",
  "example": "Ți-e frică să nu te păcălească? Atunci plătești abia când ai coletul în mână.",
  "general": "Ți-e frică să nu fii păcălită? Plătești produsul acesta abia când îl ai în mână.",
  "levels": [
   4,
   5
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V67",
  "category": "o",
  "title": "Curierul te sună",
  "definition": "Confirmarea și livrarea, ca să știe ce urmează.",
  "example": "Curierul te sună înainte să vină. Știi când ajunge.",
  "general": "După ce comanzi produsul acesta, te sună curierul înainte să vină. Știi ce urmează.",
  "levels": [
   5
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V68",
  "category": "o",
  "title": "Acasă, nu la salon",
  "definition": "Compară comoditatea de acasă cu drumul la salon, fără prețuri inventate.",
  "example": "Nu mai pierzi ziua pe drum. Îți faci gestul acasă, când vrei.",
  "general": "Produsul acesta îl folosești acasă, când vrei. Nu mai pierzi ziua pe drum.",
  "levels": [
   5
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V69",
  "category": "o",
  "title": "Dacă nu ți se potrivește",
  "definition": "Politica de retur, explicată simplu, doar din ce spune pagina.",
  "example": "Dacă nu e pentru tine, nu rămâi blocată.",
  "general": "Dacă produsul acesta nu e pentru tine, spunem simplu ce poți face. Fără termeni juridici.",
  "levels": [
   4,
   5
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V70",
  "category": "g",
  "title": "Curiozitatea",
  "definition": "Deschidere care face omul să vrea să afle ce urmează.",
  "example": "Ce fac femeile care nu mai poartă haine largi?",
  "general": "Am găsit ceva despre problema asta pe care nu l-am mai văzut. Te las să afli ce e.",
  "levels": [
   1,
   2,
   3,
   4,
   5
  ],
  "anchor": true,
  "list": true
 },
 {
  "code": "V71",
  "category": "g",
  "title": "Întreruperea de tipar",
  "definition": "Prima propoziție rupe ritmul derulării.",
  "example": "Stai. Înainte să derulezi mai departe: uită-te la gâtul tău în oglindă.",
  "general": "Stai. Înainte să derulezi mai departe: uită-te o clipă la problema asta.",
  "levels": [
   1,
   2,
   3,
   4,
   5
  ],
  "anchor": false,
  "list": true
 },
 {
  "code": "V72",
  "category": "g",
  "title": "Întrebarea directă",
  "definition": "O întrebare scurtă la care omul răspunde în gând.",
  "example": "Simți pielea uscată pe piept după ce ieși din baie?",
  "general": "Ai problema asta și te-ai săturat să tot amâni?",
  "levels": [
   1,
   2,
   3,
   4,
   5
  ],
  "anchor": true,
  "list": true
 },
 {
  "code": "V73",
  "category": "g",
  "title": "Comparația de zi cu zi",
  "definition": "O imagine simplă din viața de zi cu zi care explică totul.",
  "example": "Pielea e ca rufa lăsată prea mult la soare: se usucă și se strânge.",
  "general": "Problema asta e ca ceva din viața de la țară: ai nevoie de grijă constantă, nu de o singură mișcare mare.",
  "levels": [
   1,
   2,
   3,
   4,
   5
  ],
  "anchor": true,
  "list": false
 },
 {
  "code": "V74",
  "category": "g",
  "title": "Obiceiul bunicii",
  "definition": "Ceva vechi și simplu, înțeles imediat.",
  "example": "Bunica își ungea mâinile seara, în fiecare zi. Nu spunea că e secret. Doar făcea.",
  "general": "Bunica nu avea produsul acesta, dar avea un obicei simplu, în fiecare zi. Produsul acesta e același gând, adus la zi.",
  "levels": [
   1,
   2,
   3,
   4,
   5
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V75",
  "category": "g",
  "title": "Trei lucruri simple",
  "definition": "O listă scurtă, ușor de ținut minte.",
  "example": "Trei lucruri simple: puțin produs, un masaj ușor, un pic de răbdare.",
  "general": "Trei lucruri simple pentru problema asta: fă primul, apoi al doilea, apoi al treilea.",
  "levels": [
   1,
   2,
   3,
   4,
   5
  ],
  "anchor": false,
  "list": true
 },
 {
  "code": "V76",
  "category": "g",
  "title": "Și eu credeam la fel",
  "definition": "O mărturisire care lasă garda jos.",
  "example": "Și eu credeam că la vârsta mea nu mai are rost.",
  "general": "Și eu credeam, ca tine, că pentru problema asta nu se mai poate face nimic. M-am înșelat.",
  "levels": [
   1,
   2,
   3,
   4,
   5
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V77",
  "category": "g",
  "title": "Obiceiul mic",
  "definition": "Un gest mic, repetat zilnic, care schimbă ceva.",
  "example": "Un gest mic, repetat în fiecare seară, face mai mult decât o zi mare.",
  "general": "Un gest mic, repetat în fiecare zi, face mai mult decât o zi mare. Produsul acesta e un astfel de gest.",
  "levels": [
   1,
   2,
   3,
   4,
   5
  ],
  "anchor": false,
  "list": false
 },
 {
  "code": "V78",
  "category": "g",
  "title": "Dialogul scurt",
  "definition": "Două femei vorbesc la poartă sau la telefon.",
  "example": "— Tu ce folosești la gât? — Ceva simplu, seara, cinci minute.",
  "general": "— Cum ai scăpat de problema asta? — Cu produsul acesta, puțin în fiecare zi.",
  "levels": [
   1,
   2,
   3,
   4,
   5
  ],
  "anchor": false,
  "list": false
 }
];

export const FORMATS: FormatItem[] = [
 {
  "code": "F01",
  "name": "Noi contra ei",
  "kind": "Static",
  "what": "Două coloane: ce faci tu / ce se face de obicei. Omul vede diferența dintr-o privire.",
  "why": "Comparația se înțelege fără explicații și pune alternativa într-o lumină proastă.",
  "structure": [
   "Titlu scurt deasupra",
   "Stânga: «Ei» cu 4 puncte slabe",
   "Dreapta: «Noi» cu 4 puncte bune",
   "Un buton sau o frază de ofertă jos"
  ],
  "example": "„Ce se face de obicei: aștepți, amâni, te ascunzi. Cu produsul: un gest, seara, plata la livrare.”"
 },
 {
  "code": "F02",
  "name": "Înainte și după",
  "kind": "Static",
  "what": "Două stări ale aceleiași situații, una lângă alta, fără promisiuni cu cifre.",
  "why": "Creierul completează povestea singur. Funcționează mai ales dacă diferența e în senzație, nu în număr.",
  "structure": [
   "Imagine împărțită în două",
   "Stânga: ziua grea cu problema asta",
   "Dreapta: aceeași zi, mai ușoară",
   "O propoziție sub imagine"
  ],
  "example": "Stânga: o dimineață în care eviți oglinda. Dreapta: aceeași dimineață, mai ușoară. Fără cifre."
 },
 {
  "code": "F03",
  "name": "Problemă și soluție",
  "kind": "Static",
  "what": "Arăți problema într-o scenă, apoi ieșirea, în aceeași imagine.",
  "why": "Cel mai simplu drum de gândire: simt durerea, apoi văd ieșirea.",
  "structure": [
   "Sus: scena cu problema asta",
   "Jos: produsul acesta în mână",
   "Titlu cu problema, nu cu produsul"
  ],
  "example": "Sus: femeia care își acoperă problema. Jos: produsul în mână. Titlu: „Există o ieșire simplă”."
 },
 {
  "code": "F04",
  "name": "Recenzie",
  "kind": "Static",
  "what": "O părere a unei clientele reale, pusă mare, cu steluțe și numele ei mic.",
  "why": "Părerea unei femei ca ea valorează mai mult decât orice spune firma.",
  "structure": [
   "Steluțe sus",
   "Citat mare, cu cuvintele ei",
   "Numele mic și locul",
   "Produsul mic, într-un colț"
  ],
  "example": "★★★★★ „Nu credeam că o să se vadă ceva. Mi-a plăcut că e simplu.” (doar păreri reale)"
 },
 {
  "code": "F05",
  "name": "Listă",
  "kind": "Static",
  "what": "Trei, cinci sau șapte motive, în rânduri scurte.",
  "why": "Se citește în două secunde și se ține minte ușor.",
  "structure": [
   "Titlu cu numărul",
   "Rânduri de cel mult 8 cuvinte",
   "Un rând care deschide curiozitatea"
  ],
  "example": "„5 lucruri pe care nu ți le-a spus nimeni despre asta” și 5 rânduri de câte 6–8 cuvinte."
 },
 {
  "code": "F06",
  "name": "Mit contra adevăr",
  "kind": "Static",
  "what": "Pe o parte ce se crede, pe cealaltă ce e de fapt.",
  "why": "Dărâmă o credință și te face să pari cinstit, nu vânzător.",
  "structure": [
   "«Se zice că...» tăiat",
   "«De fapt...» cu răspunsul",
   "Produsul apare abia la urmă"
  ],
  "example": "„Se zice că nu mai e nimic de făcut. De fapt...” și un rând simplu de explicație."
 },
 {
  "code": "F07",
  "name": "Poza urâtă, făcută de telefon",
  "kind": "Static",
  "what": "O poză care arată ca un cadru real, cu blitz, nu ca o reclamă.",
  "why": "Nu pare reclamă, deci nu se derulează peste ea. E formatul din sistemul tău de imagini 4:5.",
  "structure": [
   "Cadru candid, strâmb",
   "Blitz, fundal întunecat",
   "Titlu mare, simplu"
  ],
  "example": "Un cadru strâmb, cu blitz, într-o baie sau o bucătărie. Titlu mare: „Ce vezi când te uiți mai bine”.",
  "guide": [
   "Fotografie făcută cu telefonul, surprinsă pe nepregătite, nu pozată.",
   "Blitz direct din față: lumină dură pe față, umbre dure pe perete, fundalul cade în întuneric.",
   "Un bec galben sau o lampă în fundal, camera rămâne în semiîntuneric.",
   "Încadrare ușor strâmbă, subiectul nu e perfect centrat, puțin grăunțos.",
   "Piele cu textură naturală, fără netezire. Mâini credibile.",
   "Titlu mare, gros, alb cu umbră, în treimea de sus. Maximum 8 cuvinte.",
   "Când folosești poze reale de referință: ia doar fața și ambalajul, nu lumina sau fundalul."
  ]
 },
 {
  "code": "F08",
  "name": "Oferta pe imagine",
  "kind": "Static",
  "what": "Produsul și oferta mare, clar, fără altceva.",
  "why": "Pentru cine e deja convins: vede prețul și pleacă.",
  "structure": [
   "Produsul mare",
   "Oferta într-un rând",
   "Plata la livrare, într-un rând"
  ],
  "example": "Produsul mare, oferta într-un rând, „Plata la livrare” într-o etichetă. Nimic altceva."
 },
 {
  "code": "F09",
  "name": "Text mare",
  "kind": "Static",
  "what": "Doar o propoziție mare, pe fundal simplu.",
  "why": "Se oprește privirea. Merge cu hookurile bune.",
  "structure": [
   "Fundal o culoare",
   "O propoziție de 6–10 cuvinte",
   "Numele produsului mic jos"
  ],
  "example": "Doar o propoziție: „Nu e vina ta.” Pe fundal o culoare. Numele produsului mic, jos."
 },
 {
  "code": "F10",
  "name": "Detaliu cu indicatoare",
  "kind": "Static",
  "what": "Produsul în prim-plan, cu 3 săgeți către ce are în plus.",
  "why": "Faci produsul concret și ușor de înțeles.",
  "structure": [
   "Produs mare",
   "3 săgeți",
   "Câte 3–4 cuvinte la fiecare"
  ],
  "example": "Produsul în prim-plan, cu 3 săgeți: „foarte puțin produs”, „se întinde ușor”, „un tub ține săptămâni”."
 },
 {
  "code": "F11",
  "name": "Captură de conversație",
  "kind": "Static",
  "what": "Un schimb de mesaje între două femei, ca pe telefon.",
  "why": "Se citește ca un secret dat mai departe, nu ca o reclamă.",
  "structure": [
   "Mesaje scurte, alternate",
   "Prima întreabă",
   "A doua răspunde cu produsul"
  ],
  "example": "— Ce folosești? — Ceva simplu, seara. — Dă-mi și mie numele. (mesaje scurte, ca pe telefon)"
 },
 {
  "code": "F12",
  "name": "Mărturie față în cameră",
  "kind": "Video",
  "what": "O femeie vorbește direct spre cameră despre ce a trăit.",
  "why": "Cel mai de încredere format, mai ales dacă pare spontan.",
  "structure": [
   "Hook în primele 2 secunde",
   "Povestea ei în 3–4 propoziții",
   "Produsul în mână",
   "O singură invitație la final"
  ],
  "example": "O femeie spre cameră: „Nu am spus nimănui, dar de ani de zile mă încurcă asta...”"
 },
 {
  "code": "F13",
  "name": "Demonstrație",
  "kind": "Video",
  "what": "Arăți cum se folosește, în timp real, de la început la sfârșit.",
  "why": "Vede cu ochii și nu mai trebuie să creadă pe cuvânt.",
  "structure": [
   "Hook cu rezultatul dorit",
   "Pașii, 3–4",
   "Un gest de final"
  ],
  "example": "Voce peste imagini: „Iei puțin. Pui. Masezi. Gata. Cinci minute.”"
 },
 {
  "code": "F14",
  "name": "Despachetare",
  "kind": "Video",
  "what": "Deschizi coletul în fața camerei și arăți ce e înăuntru.",
  "why": "Plăcerea de a deschide un colet se transmite.",
  "structure": [
   "Colet închis",
   "Deschidere, 3 lucruri",
   "Reacție"
  ],
  "example": "Coletul se deschide: „Uite ce a venit. Exact ce am comandat.”"
 },
 {
  "code": "F15",
  "name": "Prima reacție",
  "kind": "Video",
  "what": "O persoană încearcă produsul pentru prima dată și spune ce simte.",
  "why": "Autenticitatea reacției contează mai mult decât rezultatul.",
  "structure": [
   "Hook",
   "Prima atingere",
   "Reacția spusă cu voce tare",
   "Ce ar fi vrut să știe mai devreme"
  ],
  "example": "„Hai să-l încerc prima dată. Se simte ușor. Nu miroase greu.”"
 },
 {
  "code": "F16",
  "name": "Povestea ta",
  "kind": "Video",
  "what": "O poveste scurtă care începe cu o clipă proastă și se termină cu o ușă deschisă.",
  "why": "Oamenii rămân la povești. Se ține bine cu buclele deschise.",
  "structure": [
   "Clipa de început",
   "Cotitura",
   "Ce a făcut diferit",
   "Invitația"
  ],
  "example": "„Acum doi ani nu am mai ieșit la nuntă. Azi știu de ce. Și am făcut ceva.”"
 },
 {
  "code": "F17",
  "name": "Sfat rapid",
  "kind": "Video",
  "what": "Un sfat util, simplu, spus în 15 secunde, cu produsul la final.",
  "why": "Oferă ceva util înainte să ceară ceva.",
  "structure": [
   "Hook: «Un lucru pe care nu-l știi...»",
   "Sfatul",
   "Legătura cu produsul"
  ],
  "example": "„Un lucru pe care nu-l știe aproape nimeni: seara, nu dimineața, contează.”"
 },
 {
  "code": "F18",
  "name": "Dialog / scenetă",
  "kind": "Video",
  "what": "Două persoane vorbesc, una cu problema, una cu răspunsul.",
  "why": "Dialogul se urmărește singur. Se potrivește familiilor și vecinelor.",
  "structure": [
   "O replică cu problema",
   "O replică cu răspunsul",
   "Reacție scurtă"
  ],
  "example": "— Ce ai făcut? — Un lucru mic, în fiecare seară. — Zi-mi și mie."
 },
 {
  "code": "F19",
  "name": "Răspuns la comentariu",
  "kind": "Video",
  "what": "Citești un comentariu real și îi răspunzi în video.",
  "why": "Arată că cineva a întrebat deja. E dovadă și răspuns într-una.",
  "structure": [
   "Comentariul pe ecran",
   "Răspunsul în 3 propoziții",
   "Un pas"
  ],
  "example": "Comentariu pe ecran: „Se plătește la livrare?” Răspuns: „Da, când ai coletul în mână.”"
 },
 {
  "code": "F20",
  "name": "Advertorial",
  "kind": "Text lung",
  "what": "O pagină care pare articol, nu reclamă, cu poveste și produsul pe parcurs.",
  "why": "Pentru cei care citesc. Explică mai mult decât o reclamă.",
  "structure": [
   "Titlu de articol",
   "Poveste",
   "Explicația",
   "Dovada",
   "Oferta"
  ],
  "example": "Titlu de articol: „De ce tot mai multe femei renunță la ce făceau înainte” și 200 de cuvinte."
 },
 {
  "code": "F21",
  "name": "Story ad",
  "kind": "Static",
  "what": "3–4 ecrane scurte, vertical, cu un singur gând pe ecran.",
  "why": "Se parcurge cu degetul. Foarte bun pentru ofertă.",
  "structure": [
   "Ecran 1: hook",
   "Ecran 2: problema",
   "Ecran 3: soluția",
   "Ecran 4: oferta"
  ],
  "example": "Ecran 1: hook. 2: problema. 3: soluția. 4: oferta. Câte o propoziție pe ecran."
 },
 {
  "code": "F22",
  "name": "Produsul în mână",
  "kind": "Static",
  "what": "Cadru candid cu produsul ținut firesc în mână, plus un titlu.",
  "why": "Arată produsul real, ca într-o poză trimisă de o prietenă.",
  "structure": [
   "Produs în mână",
   "Titlu mare",
   "Fundal de casă"
  ],
  "example": "O femeie ține produsul în fața ușii, surprinsă pe jumătate. Titlu: „A venit azi”."
 }
];

export const HOOKS: HookItem[] = [
 {
  "code": "H01",
  "name": "Afirmația care contrazice",
  "def": "Spui ceva ce nu se aștepta și o faci curioasă.",
  "model": "Nu problema asta e cea care te supără. E altceva, mai adânc.",
  "examples": [
   "Nu problema e cea care te supără. E ce nu ți-a spus nimeni despre ea.",
   "Greșeala nu e a ta. E a metodei.",
   "Poate că nu ai nevoie de mai mult efort."
  ]
 },
 {
  "code": "H02",
  "name": "Nimeni nu vorbește despre asta",
  "def": "Ceva ce există, dar nu se spune.",
  "model": "Despre problema asta nu vorbește nimeni cinstit. Îți spun eu.",
  "examples": [
   "Despre asta nu vorbește nimeni cinstit.",
   "Ce nu scrie pe ambalajele celorlalte.",
   "Un lucru știut de puține femei, spus simplu."
  ]
 },
 {
  "code": "H03",
  "name": "Numărul exact",
  "def": "Un număr real și precis atrage ochiul.",
  "model": "5 lucruri pe care nu le știai despre problema asta.",
  "examples": [
   "5 lucruri pe care nu le știai despre asta.",
   "3 semne că ai amânat prea mult.",
   "7 greșeli făcute de aproape toate."
  ]
 },
 {
  "code": "H04",
  "name": "Nu cumpăra înainte să verifici",
  "def": "O alertă prietenoasă, nu o amenințare.",
  "model": "Nu cumpăra nimic pentru problema asta înainte să afli asta.",
  "examples": [
   "Nu cumpăra nimic pentru asta înainte să afli ce urmează.",
   "Înainte să mai dai bani, citește asta.",
   "Stai. Nu comanda încă."
  ]
 },
 {
  "code": "H05",
  "name": "Confesiunea de noapte",
  "def": "O mărturisire intimă, la persoana I.",
  "model": "Nu am spus nimănui că problema asta. Azi spun.",
  "examples": [
   "Nu am spus nimănui. Azi spun.",
   "Mi-a luat ani să recunosc asta.",
   "Dacă mă vede cineva, mă ascund. Așa era până acum."
  ]
 },
 {
  "code": "H06",
  "name": "Cea mai mare greșeală",
  "def": "Un lucru pe care îl face aproape toată lumea.",
  "model": "Cea mai mare greșeală cu problema asta e una pe care o facem toate.",
  "examples": [
   "Cea mai mare greșeală pe care o facem toate.",
   "Greșeala asta o fac aproape toate femeile.",
   "Dacă faci asta, oprește-te azi."
  ]
 },
 {
  "code": "H07",
  "name": "Povestea unei schimbări",
  "def": "O singură schimbare mică, cu un efect mare.",
  "model": "Am schimbat un singur lucru la problema asta. Atât.",
  "examples": [
   "Am schimbat un singur lucru. Atât.",
   "Un gest mic, seara. Nimic altceva.",
   "Nu am renunțat la nimic. Am adăugat un lucru."
  ]
 },
 {
  "code": "H08",
  "name": "Juxtapunerea",
  "def": "Împerechezi două lucruri care nu merg împreună.",
  "model": "produsul acesta: simplu ca un obicei, dar face ce credeai că face doar o rutină lungă.",
  "examples": [
   "Simplu ca un obicei, dar face ce credeai că face doar o rutină lungă.",
   "Moale ca o cremă, serios ca un tratament.",
   "Cinci minute, dar nu pare grabă."
  ]
 }
];

export const FEARS: Fear[] = [
 {
  "code": "fear-fin",
  "name": "Frica de bani",
  "def": "Să dea banii și să nu primească nimic.",
  "answer": "Plata la livrare, prețul pe zi, ce se întâmplă dacă nu ți se potrivește."
 },
 {
  "code": "fear-func",
  "name": "Frica „nu merge”",
  "def": "Să nu funcționeze, ca la celelalte.",
  "answer": "Explică de ce e diferit, în două propoziții. Fără promisiuni."
 },
 {
  "code": "fear-phys",
  "name": "Frica de corp",
  "def": "Să-i facă rău, să o irite, să aibă efecte.",
  "answer": "Spune cum se testează întâi, ce conține, pentru cine nu e."
 },
 {
  "code": "fear-time",
  "name": "Frica de timp",
  "def": "Să-i ia prea mult sau să trebuiască să aștepte mult.",
  "answer": "Cinci minute, un gest, livrare în câteva zile."
 },
 {
  "code": "fear-soc",
  "name": "Frica de ce spun alții",
  "def": "Să pară ridicolă sau naivă.",
  "answer": "O vecină care a încercat, comanda discretă, nimeni nu știe."
 },
 {
  "code": "fear-psy",
  "name": "Frica de dezamăgire",
  "def": "Să sufere iar, să-și piardă speranța.",
  "answer": "Fără presiune, fără promisiuni mari, un pas mic."
 }
];

export const TECHNIQUES: Technique[] = [
 {
  "code": "T01",
  "name": "Descrie rezultatul",
  "def": "Spune ce se întâmplă, concret, în ziua ei."
 },
 {
  "code": "T02",
  "name": "Demonstrează",
  "def": "Arată cum se întâmplă, pas cu pas."
 },
 {
  "code": "T03",
  "name": "Pune-o în imagine",
  "def": "O scenă în care se vede deja pe ea."
 },
 {
  "code": "T04",
  "name": "Las-o să testeze",
  "def": "Un mic test pe care îl poate face singură."
 },
 {
  "code": "T05",
  "name": "Întinde beneficiul în timp",
  "def": "Ce înseamnă azi, mâine, peste o lună."
 },
 {
  "code": "T06",
  "name": "Admirația celorlalți",
  "def": "Cum o privesc cei din jur."
 },
 {
  "code": "T07",
  "name": "Părerea unui expert",
  "def": "Doar dacă există una reală."
 },
 {
  "code": "T08",
  "name": "Comparația",
  "def": "Față de ce a folosit sau ce a făcut până acum."
 },
 {
  "code": "T09",
  "name": "Arată alternativa",
  "def": "Ce se întâmplă dacă nu alege asta."
 },
 {
  "code": "T10",
  "name": "Simplitatea",
  "def": "Cât de simplu e, fără pași în plus."
 },
 {
  "code": "T11",
  "name": "Analogia",
  "def": "O imagine din viața de zi cu zi care explică."
 },
 {
  "code": "T12",
  "name": "Rezumă beneficiile",
  "def": "Trei lucruri, într-un singur loc."
 },
 {
  "code": "T13",
  "name": "Garanția",
  "def": "Ce o liniștește dacă nu merge."
 }
];

export const BUY_STEPS: BuyStep[] = [
 {
  "code": "S1",
  "name": "Declanșatorul",
  "def": "Ceva o face să vrea o schimbare: o poză, o remarcă, o dată.",
  "tip": "Începe cu momentul care îi dă startul. Începutul proaspăt: luni, luna nouă."
 },
 {
  "code": "S2",
  "name": "Cercetarea",
  "def": "Caută, compară, întreabă.",
  "tip": "Fii clară și cinstită. Răspunde la ce întreabă, înainte să întrebe."
 },
 {
  "code": "S3",
  "name": "Validarea",
  "def": "Vrea să vadă femei ca ea care au făcut-o.",
  "tip": "Folosește părerile reale, la persoana I, fără exagerări."
 },
 {
  "code": "S4",
  "name": "Justificarea",
  "def": "Își explică de ce merită.",
  "tip": "Dă-i motivele pe care le poate repeta altcuiva: „e pentru mine, nu pentru cheltuială”."
 },
 {
  "code": "S5",
  "name": "Durerea plății",
  "def": "Plata o oprește.",
  "tip": "Plata la livrare, prețul pe zi, ce primește."
 },
 {
  "code": "S6",
  "name": "Finalul",
  "def": "Ce rămâne în minte după.",
  "tip": "Termină cu un moment bun: coletul, primul gest."
 }
];

export const EFFECTS: Effect[] = [
 {
  "code": "E01",
  "name": "Selectivitatea",
  "def": "Vede doar ce o privește pe ea. Începe cu ea, nu cu produsul."
 },
 {
  "code": "E02",
  "name": "Justificarea plăcută",
  "def": "Își permite ceva frumos dacă are un motiv. Dă-i motivul."
 },
 {
  "code": "E03",
  "name": "Cadoul pentru sine",
  "def": "Cumpără pentru ea ca pentru cineva drag."
 },
 {
  "code": "E04",
  "name": "Durerea de a plăti",
  "def": "Cu cât plata e mai ușoară, cu atât mai mare șansa."
 },
 {
  "code": "E05",
  "name": "Dovada prin asemănare",
  "def": "Crede o femeie ca ea mai mult decât orice reclamă."
 },
 {
  "code": "E06",
  "name": "A avea grijă și a se împrieteni",
  "def": "Răspunde la căldură, nu la presiune."
 },
 {
  "code": "E07",
  "name": "Vârf și final",
  "def": "Ține minte momentul cel mai bun și finalul."
 },
 {
  "code": "E08",
  "name": "Efectul Diderot",
  "def": "Un lucru nou o face să vrea și restul. Un obiect cere altul."
 },
 {
  "code": "E09",
  "name": "Gradientul scopului",
  "def": "Se apropie mai repede de țintă cu cât vede că s-a apropiat deja."
 },
 {
  "code": "E10",
  "name": "Începutul proaspăt",
  "def": "Începe mai ușor la o dată nouă."
 },
 {
  "code": "E11",
  "name": "Proprietatea mentală",
  "def": "Dacă și-l închipuie al ei, îl vrea."
 },
 {
  "code": "E12",
  "name": "Multiplicatorul de influență",
  "def": "Spune mai departe, dacă are ceva de spus."
 }
];

export const TESTS: TestIdea[] = [
 {
  "code": "X1",
  "name": "A. Aceeași imagine, 5 oferte",
  "how": "Un set de reclame. 5 reclame cu același aspect, dar cu 5 oferte diferite: reducere, cadou, pachet, alege-ți singură, 20% mai puțin. Câștigătorul primește apoi 5 formate noi.",
  "learn": "Afli ce ofertă o convinge, fără să schimbi altceva."
 },
 {
  "code": "X2",
  "name": "B. O singură variabilă",
  "how": "5 dureri diferite în 5 titluri, restul identic. Schimbi un singur lucru o dată.",
  "learn": "Afli ce durere o mișcă."
 },
 {
  "code": "X3",
  "name": "C. Șase reclame într-o campanie",
  "how": "Un buget, un set de reclame, 6 reclame: durere, rezultat, produsul în acțiune, dovadă socială, stil de viață, ofertă. 4 video și 2 statice, fiecare diferită vizual.",
  "learn": "Cel mai simplu test de unghiuri la început."
 },
 {
  "code": "X4",
  "name": "D. 3 concepte × 10 creative",
  "how": "La buget mare: o campanie de testare, 3 concepte (persoană + unghi + ofertă), fiecare cu 10 creative care schimbă formatul și scriptul.",
  "learn": "Cum scalezi testarea fără haos."
 }
];

export const COPY_RULES = "Reguli de copy: deschide cu ce se întâmplă dacă nu face nimic, apoi arată ieșirea. Mai mult despre ce primește (80%) decât despre cum e făcut (20%). Fii specifică: un gest, o clipă, un lucru, nu fraze generale. Fiecare propoziție răspunde la o întrebare și deschide alta. Evită cuvintele „de reclamă” (revoluționar, transformă, descoperă puterea).";
