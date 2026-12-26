// Creative Playbook: builds the 4:5 image prompt (candid phone photo with direct flash), in Romanian or English.
// Pure functions: the same text is shown, copied and (later) saved.

export type PromptLang = "ro" | "en";
export type PresetText = { person: string; setting: string; prod: string };
export type NichePreset = { ro: PresetText; en: PresetText; amb_ro: string; amb_en: string };

export const EMOTION: Record<string, { ro: string; en: string }> = {
  V01: { ro: "frustrare liniștită și oboseală, sincer, nu dramatic", en: "quiet frustration and tiredness, honest and not dramatic" },
  V02: { ro: "resemnare, timpul care trece, un oftat mic", en: "resigned, time passing, a small sigh" },
  V03: { ro: "enervată și dezamăgită, dar cu speranță", en: "annoyed and let down, but still hopeful" },
  V05: { ro: "speranță hotărâtă, bărbia ușor ridicată", en: "determined hope, chin slightly up" },
  V21: { ro: "concentrare calmă și încredere într-o rutină simplă", en: "calm focus and confidence in a simple routine" },
  V39: { ro: "ușurare, un zâmbet mic și firesc", en: "relief and ease, a small natural smile" },
  V54: { ro: "ușurare și încredere, un zâmbet cald și firesc", en: "relief and trust, a warm natural smile" },
  V70: { ro: "curiozitate, un zâmbet mic, cunoscător", en: "curiosity, a small knowing smile" },
};

/** Small badge text that some angles add on the image */
export const BADGE: Record<string, string> = { V54: "Plată la livrare" };

export type PromptInput = {
  lang: PromptLang;
  preset: NichePreset;
  angleCode: string;
  headline: string;
  scene: string;
  withProduct: boolean;
  /** Name of the product shown, so a niche with several products does not reuse another product's package */
  productName?: string;
};

const emotion = (code: string, lang: PromptLang) => (EMOTION[code] ?? EMOTION.V01)[lang];

const phrase = (i: PromptInput, lang: PromptLang): PresetText => {
  const base = i.preset[lang];
  if (!i.productName || base.prod.toLowerCase().includes(i.productName.toLowerCase())) return base;
  return { ...base, prod: lang === "ro" ? `ambalajul produsului ${i.productName}` : `the ${i.productName} package` };
};

function buildRo(i: PromptInput): string {
  const pr = phrase(i, "ro");
  const badge = BADGE[i.angleCode];
  const L: string[] = [];
  L.push("FORMAT\nImagine verticală 4:5, 1080 x 1350 px, pentru feedul de pe telefon (Facebook și Instagram). Toate elementele importante rămân în centrul cadrului (90%), cu margini curate în jur.");
  L.push("STIL\nFotografie făcută cu telefonul, amatoricească, surprinsă pe nepregătite (candid), ca un cadru din galeria foto a unui om obișnuit, nu o poză regizată. Aspect de poză reală trimisă pe WhatsApp: ușor tremurată, încadrare puțin strâmbă, subiectul nu e perfect centrat și poate fi tăiat de marginea cadrului. Nu randare 3D, nu fotografie de stoc, nu aspect de reclamă lustruit. Piele cu textură naturală, pori, riduri fine, imperfecțiuni firești, fără netezire. Mâini credibile, cu cinci degete.");
  L.push(`PERSOANA\n${pr.person}. Arată ca o vecină reală, nu ca un model. Surprinsă în mijlocul unei mișcări sau al unei reacții (vorbește, râde, se întoarce, face ceva), nu pozează și nu se uită neapărat în cameră. Stare: ${emotion(i.angleCode, "ro")}.`);
  L.push(`SCENA ȘI ACȚIUNEA\n${i.scene} Dacă scena nu spune locul, folosește: ${pr.setting}. Detalii reale dintr-o casă din România, nimic luxos.`);
  L.push(
    i.withProduct
      ? `PRODUS\nArată ${pr.prod}. Folosește imaginea de referință atașată: păstrează forma ambalajului, culorile și eticheta exact ca în referință, nu redesena ambalajul și nu inventa text pe el. Produsul e clar vizibil, cu eticheta spre cameră și lizibilă, ocupă 15–20% din cadru, ținut firesc într-o mână sau așezat la îndemână.`
      : "PRODUS\nFără produs în cadru. Imaginea e despre situație și stare, deci persoana și momentul duc singure imaginea.",
  );
  L.push("COMPOZIȚIE\nCadru de telefon ținut în mână, de aproape (30–80 cm) sau la distanța brațului, ușor de sus sau ușor strâmbat, ca un selfie sau o poză făcută repede. Adâncime de câmp mare, ca la telefon: nu estompa fundalul, el rămâne vizibil dar întunecat. Un singur subiect clar. Lasă o zonă mai întunecată sau mai goală în treimea de sus, unde va intra titlul.");
  L.push(`LUMINĂ ȘI CULORI\nBlitz direct de la telefon, aprins din față: lumină dură și plată pe față, piele lucioasă cu străluciri, umbre dure și tăiate pe perete în spatele subiectului, zonele apropiate de blitz ușor arse, iar fundalul cade repede în întuneric. În fundal se vede lumina ambientală: ${i.preset.amb_ro}. Culori puțin calde în fundal, față luminată rece-neutru de blitz. Contrast mare, ușor granulat, puțin zgomot digital, posibil un ochi roșu discret. Fără filtre, fără retușuri.`);
  L.push(
    `TEXT PE IMAGINE\nAdaugă exact acest titlu, în română, scris identic, cu toate diacriticele: "${i.headline}". Pune-l în treimea de sus, aliniat la stânga sau centrat, maximum 2 rânduri. Font sans-serif gros și curat, destul de mare ca să se citească pe un ecran mic (aproximativ 7–9% din înălțimea imaginii). Text alb cu umbră ușoară închisă, sau text închis pe o zonă luminoasă, cu contrast puternic.` +
      (badge ? ` Adaugă o insignă mică, rotunjită, în partea de jos, cu exact acest text: "${badge}". Insigna nu acoperă persoana${i.withProduct ? " și nici produsul" : ""}.` : "") +
      " Niciun alt text nicăieri în imagine.",
  );
  L.push("EVITĂ\nLumină de studio sau lumină moale, fundal estompat de tip portret, piele netezită, filtre, culori suprasaturate, aspect de reclamă lustruită, poziționare perfectă ca pentru poză de grup, text în plus sau deformat, sigle false, filigran, degete în plus sau deformate, față ciudată, zâmbet de poză de stoc, ecran împărțit, colaje, săgeți, cercuri roșii, forme ale corpului exagerate sau nerealiste.");
  return L.join("\n\n");
}

function buildEn(i: PromptInput): string {
  const pr = phrase(i, "en");
  const badge = BADGE[i.angleCode];
  const L: string[] = [];
  L.push("FORMAT\nVertical 4:5 image, 1080 x 1350 px, made for a mobile Facebook and Instagram feed. Keep every important element inside the central 90% of the frame, with clean margins on all sides.");
  L.push("STYLE\nAmateur smartphone photo, caught candidly and unprepared, like a frame from an ordinary person's camera roll, not a staged shot. Looks like a real picture sent on WhatsApp: slightly shaky, a little crooked framing, the subject not perfectly centered and possibly cut by the edge of the frame. Not a 3D render, not stock photography, not a polished ad look. Natural skin texture, pores, fine lines, honest imperfections, no smoothing. Believable hands with five fingers.");
  L.push(`PERSON\n${pr.person}. Looks like a real neighbor, not a model. Caught in the middle of a movement or reaction (talking, laughing, turning, doing something), not posing and not necessarily looking at the camera. Mood: ${emotion(i.angleCode, "en")}.`);
  L.push(`SCENE AND ACTION (the scene is written in Romanian, follow it exactly)\n${i.scene} If the scene does not name a place, use ${pr.setting}. Show real everyday details of a Romanian home, nothing luxurious.`);
  L.push(
    i.withProduct
      ? `PRODUCT\nShow ${pr.prod}. Use the attached product reference image: keep the packaging shape, colors and label exactly as in the reference, do not redesign or invent text on the package. The product is clearly visible with the label facing the camera and sharp, about 15 to 20% of the frame, held naturally in one hand or placed within easy reach in the scene.`
      : "PRODUCT\nNo product in the frame. This image is about the situation and the feeling, so the person and the moment carry the whole image.",
  );
  L.push("COMPOSITION\nHand-held phone framing, close (30 to 80 cm) or at arm's length, slightly from above or slightly tilted, like a selfie or a quick snapshot. Deep depth of field like a phone: do not blur the background, it stays visible but dark. One clear subject. Leave a darker or emptier area in the top third where the headline will go.");
  L.push(`LIGHT AND COLOR\nDirect on-camera phone flash fired from the front: hard, flat light on the face, shiny skin with specular highlights, hard cut-off shadows on the wall behind the subject, areas near the flash slightly blown out, and the background falling quickly into darkness. The ambient light visible in the background is ${i.preset.amb_en}. Slightly warm colors in the background, the face lit cool-neutral by the flash. High contrast, slightly grainy, a bit of digital noise, a discreet red-eye is acceptable. No filters, no retouching.`);
  L.push(
    `TEXT ON THE IMAGE\nAdd exactly this headline in Romanian, spelled exactly as written, with all diacritics: "${i.headline}". Place it in the top third, left-aligned or centered, maximum 2 lines. Bold, clean sans-serif font, large enough to read on a small phone screen (about 7 to 9% of the image height). White text with a soft dark shadow, or dark text on a light area, with strong contrast against the background.` +
      (badge ? ` Add one small rounded badge in the bottom area with exactly this text: "${badge}". The badge must not cover the person${i.withProduct ? " or the product" : ""}.` : "") +
      " No other text anywhere in the image.",
  );
  L.push("AVOID\nStudio or soft light, portrait-mode blurred background, smoothed skin, filters, oversaturated colors, polished ad look, perfectly posed group-photo positioning, extra or garbled text, fake logos, watermarks, distorted or extra fingers, uncanny face, stock-photo smile, split screens, collages, arrows, red circles, exaggerated or unrealistic body shapes.");
  return L.join("\n\n");
}

export function buildImagePrompt(input: PromptInput): string {
  return input.lang === "ro" ? buildRo(input) : buildEn(input);
}
