import { describe, expect, it } from "vitest";
import { normalizeCountyName } from "../county";

describe("normalizeCountyName", () => {
  it("accepts the plain names, with diacritics, hyphens and case", () => {
    expect(normalizeCountyName("Iași")).toBe("iasi");
    expect(normalizeCountyName("Bistrița-Năsăud")).toBe("bistrita nasaud");
    expect(normalizeCountyName("BISTRITA NASAUD")).toBe("bistrita nasaud");
    expect(normalizeCountyName("Caraș-Severin")).toBe("caras severin");
    expect(normalizeCountyName("Satu. Mare")).toBe("satu mare");
  });

  it("strips the county prefix", () => {
    expect(normalizeCountyName("Jud Iasi")).toBe("iasi");
    expect(normalizeCountyName("Judetu Iasi")).toBe("iasi");
    expect(normalizeCountyName("Județul Valcea")).toBe("valcea");
    expect(normalizeCountyName("Jud Călărași")).toBe("calarasi");
  });

  it("finds a county inside extra text", () => {
    expect(normalizeCountyName("Cluj Napoca")).toBe("cluj");
    expect(normalizeCountyName("Alba Iulia")).toBe("alba");
    expect(normalizeCountyName("Covasna Com Zagon")).toBe("covasna");
    expect(normalizeCountyName("Jud Timiș Loc Deta")).toBe("timis");
    expect(normalizeCountyName("Bihor Com.derna")).toBe("bihor");
    expect(normalizeCountyName("Tg Jiu Judatul Gorj")).toBe("gorj");
    expect(normalizeCountyName("Harghita Megye")).toBe("harghita");
    expect(normalizeCountyName("Targu Mureș")).toBe("mures");
  });

  it("tells Maramureș from Mureș when the space is missing", () => {
    expect(normalizeCountyName("Mara Mureș")).toBe("maramures");
    expect(normalizeCountyName("Mara Mureș Mara Mureș")).toBe("maramures");
    expect(normalizeCountyName("Mureș")).toBe("mures");
  });

  it("maps sectors and Bucharest variants", () => {
    expect(normalizeCountyName("Sector 2")).toBe("bucuresti");
    expect(normalizeCountyName("București Gata")).toBe("bucuresti");
  });

  it("maps county seats typed as the county", () => {
    expect(normalizeCountyName("Timișoara")).toBe("timis");
    expect(normalizeCountyName("Pitesti")).toBe("arges");
    expect(normalizeCountyName("Bistrita")).toBe("bistrita nasaud");
  });

  it("fixes a single mistyped letter", () => {
    expect(normalizeCountyName("Vilcea")).toBe("valcea");
    expect(normalizeCountyName("Valce")).toBe("valcea");
    expect(normalizeCountyName("Prajova")).toBe("prahova");
    expect(normalizeCountyName("Argesi")).toBe("arges");
    expect(normalizeCountyName("Calaras")).toBe("calarasi");
    expect(normalizeCountyName("Suceva")).toBe("suceava");
    expect(normalizeCountyName("Costanta")).toBe("constanta");
    expect(normalizeCountyName("Ilvov")).toBe("ilfov");
    expect(normalizeCountyName("Dîmbovița")).toBe("dambovita");
  });

  it("does not guess short codes or unclear text", () => {
    expect(normalizeCountyName("Mh")).toBeNull();
    expect(normalizeCountyName("Db")).toBeNull();
    expect(normalizeCountyName("BN")).toBeNull();
    expect(normalizeCountyName("Gor")).toBeNull();
    expect(normalizeCountyName("Bravo")).toBeNull();
    expect(normalizeCountyName("705200")).toBeNull();
    expect(normalizeCountyName("")).toBeNull();
    expect(normalizeCountyName(undefined)).toBeNull();
  });

  it("returns null when two counties are named", () => {
    expect(normalizeCountyName("Cluj Mureș")).toBeNull();
  });
});
