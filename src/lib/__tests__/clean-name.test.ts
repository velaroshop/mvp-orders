import { describe, expect, it } from "vitest";
import { cleanFullName, nameHasDigits } from "../clean-name";

describe("cleanFullName", () => {
  it("keeps the first occurrence of a repeated word", () => {
    expect(cleanFullName("Stan Daniela Stan")).toBe("Stan Daniela");
    expect(cleanFullName("Elena Fasie Fasie Elena")).toBe("Elena Fasie");
    expect(cleanFullName("Borsandi Eugenia Eugenia")).toBe("Borsandi Eugenia");
    expect(cleanFullName("Carmen Suceava Suceava Suceava")).toBe("Carmen Suceava");
  });

  it("collapses a whole name typed twice, whatever the case", () => {
    expect(cleanFullName("Popoiu Zoica Popoiu Zoica")).toBe("Popoiu Zoica");
    expect(cleanFullName("BAIRAM ALINA NICOLETA Bairam Alina Nicoleta")).toBe("BAIRAM ALINA NICOLETA");
    expect(cleanFullName("IGNAT Jenica IGNAT JENICA")).toBe("IGNAT Jenica");
  });

  it("ignores diacritics when comparing words", () => {
    expect(cleanFullName("Toderaș Elisabeta Toderas")).toBe("Toderaș Elisabeta");
  });

  it("leaves a normal name untouched", () => {
    expect(cleanFullName("Popescu Maria")).toBe("Popescu Maria");
    expect(cleanFullName("Aurica-Gabi Nedelciu")).toBe("Aurica-Gabi Nedelciu");
    expect(cleanFullName("Ion Ștefan Popa")).toBe("Ion Ștefan Popa");
  });

  it("turns dots, commas and repeated spaces into one space", () => {
    expect(cleanFullName("Cananau.lucica")).toBe("Cananau lucica");
    expect(cleanFullName("GULIGA.   PETRONELA")).toBe("GULIGA PETRONELA");
    expect(cleanFullName("Farkas, Iuliu")).toBe("Farkas Iuliu");
    expect(cleanFullName("Mihaela  Ciornei Ciornei")).toBe("Mihaela Ciornei");
    expect(cleanFullName("Chertic Liliana.")).toBe("Chertic Liliana");
  });

  it("removes the customer's own phone glued to the name", () => {
    expect(cleanFullName(".Preda Tatiana0761869318", "0761869318")).toBe("Preda Tatiana");
    expect(cleanFullName("Preda Tatiana 0761869318", "0761-869-318")).toBe("Preda Tatiana");
    expect(cleanFullName("Preda Tatiana +40761869318", "0761869318")).toBe("Preda Tatiana");
  });

  it("keeps digits that are not the order's phone", () => {
    expect(cleanFullName("Szabo Ioan 0722111222", "0761869318")).toBe("Szabo Ioan 0722111222");
    expect(cleanFullName("Florina 2buc crema", "0761869318")).toBe("Florina 2buc crema");
  });

  it("never returns an empty name", () => {
    expect(cleanFullName("  ...  ")).toBe("...");
    expect(cleanFullName("0761869318", "0761869318")).toBe("0761869318");
  });

  it("passes through a missing name", () => {
    expect(cleanFullName(undefined)).toBe("");
    expect(cleanFullName(null)).toBe("");
  });
});

describe("nameHasDigits", () => {
  it("flags digits that are not the order's phone", () => {
    expect(nameHasDigits("Szabo Ioan 0722111222", "0761869318")).toBe(true);
    expect(nameHasDigits("Florina 2buc crema", "0761869318")).toBe(true);
  });
  it("does not flag a clean name or the order's own phone", () => {
    expect(nameHasDigits("Popescu Maria", "0761869318")).toBe(false);
    expect(nameHasDigits("Preda Tatiana0761869318", "0761869318")).toBe(false);
  });
});
