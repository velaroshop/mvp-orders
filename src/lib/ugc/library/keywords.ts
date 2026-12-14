// Keyword dictionary of the suggestion engine. Keys are tags; values are normalized fragments
// (no diacritics, hyphens as spaces) searched inside the normalized line, so "cearcan" also catches "cearcanele".
// Generic words like "asta" are NOT product mentions: "despre asta" would mark the product as present.

export const KEYWORDS: Record<string, string[]> = {
  // emotion / tone
  embarrassed: ["greu sa vorbesc", "rusine", "mi era rusine", "jena"],
  troubled: ["suparat", "trist", "obosit", "bolnav", "batran", "nu mai stiam", "m am saturat", "greseala"],
  annoyed: ["enerv", "prostii", "teapa", "bani aruncati", "m am saturat"],
  confident: ["recomand", "incredere", "sigur", "garantez", "o sa mi multumesti", "o sa imi multumesti"],
  relieved: ["in sfarsit", "am scapat", "nu se mai vad", "aproape ca nu"],
  curious: ["ce e asta", "am vazut", "pe facebook", "am auzit"],
  // people mentioned (only reported, never added to the frame by themselves)
  person_granddaughter: ["nepoata"],
  person_grandson: ["nepotul"],
  person_daughter: ["fata mea", "fiica"],
  person_husband: ["sotul", "barbatu", "omul meu"],
  person_neighbour: ["vecina", "vecinul"],
  // product mention (the product name is added per project)
  product_mention: ["crema", "gelul", "capsulele", "uleiul", "o pun", "o folosesc", "o dau"],
  explain: ["pentru ca", "de fapt", "adica", "uite", "mecanism", "functioneaza"],
  // CTA
  cta: ["comand", "apasa", "curier", "livrare", "platesti", "nu dai niciun ban", "link", "ramburs"],
  // places mentioned
  kitchen: ["bucatarie", "aragaz"],
  car: ["masina", "parcat"],
  yard: ["curte", "gaini"],
  garden: ["gradina"],
  gate: ["poarta", "la gard"],
  bathroom: ["oglinda", "baie"],
  // hooks (see hooks.ts)
  hook_k1: ["o sa i enerveze", "o sa enerveze", "o sa te enerveze"],
  hook_k2: ["nu vorbeste nimeni", "despre asta nu vorbeste"],
  hook_k3: ["s ar putea sa te supere", "ar putea sa te supere"],
  hook_k4: ["niciodata dar niciodata", "niciodata niciodata"],
  hook_k5: ["greu sa vorbesc"],
  hook_k6: ["cea mai mare greseala pe care o poti"],
  hook_k7: ["am trecut de la"],
  hook_k8: ["nu te va ajuta", "nu te mai ajuta"],
  hook_k9: ["cea mai mare greseala pe care am"],
  hook_k10: ["era sa nu postez"],
};
