import { describe, expect, it } from "vitest";
import { fundDraftOf, type BuyAt, type CountryAnswer, type FundDraft } from "./custom-entries";
import { boxText, collectedOf, draftWithChosenCountry, draftWithChosenPlace, draftWithNumber, numberFromBox, numberNoteOf, prefixOf, readFundNumber } from "./fund-number";
import { buildIndicesBundle } from "./providers.server";

// ISINs of a shape the rule base backs reading (ETF-133, ETF-134): twelve characters, two letters, a final digit
const IE = "IE00B6R52259";
const LU = "LU0274208692";
const US = "US9229083632";
const IL = "IL0011437006";
const DE = "DE000A0F5UF5";

const fresh = (buyAt: BuyAt | null = null, country: CountryAnswer = "unsure"): FundDraft => fundDraftOf(null, { buyAt, country });
/** The draft after the person types this into the number's box, behind the prefix it shows. */
const typed = (d: FundDraft, box: string, asksCountry = true): FundDraft => draftWithNumber(d, numberFromBox(box, prefixOf(d)), null, asksCountry);

describe("an ISIN typed while the country is not chosen fills it from its first two letters (ETF-133)", () => {
  it("fills Ireland, Luxembourg, the United States and Israel, and another country's letters as another country, said as filled from the ISIN", () => {
    for (const [isin, country] of [[IE, "IE"], [LU, "LU"], [US, "US"], [IL, "IL"], [DE, "other"]] as const) {
      const d = typed(fresh(), isin);
      expect([d.country, d.fromNumber.country], isin).toEqual([country, true]);
      expect(d.number, isin).toBe(isin);
    }
  });
  it("fills nothing from letters that name no country, nor where the panel does not ask the country", () => {
    for (const code of ["XS", "EU", "EZ", "XT", "QZ", "XA", "XB", "XC", "XD"]) expect(typed(fresh(), `${code}0000000001`).country, code).toBe("unsure");
    expect(typed(fresh("manager", "IL"), IE, false).country).toBe("IL");
  });
  it("bought abroad, another country's letters are the answer that stands for another country, and Israel's, closed there, fill nothing", () => {
    const other = typed(fresh("abroad"), DE);
    expect([other.country, other.fromNumber.country]).toEqual(["unsure", true]);
    const israel = typed(fresh("abroad"), IL);
    expect([israel.country, israel.fromNumber.country]).toEqual(["unsure", false]);
  });
  it("a country the person chose stays theirs; one the ISIN filled follows the ISIN, and goes back to not sure when the number is no ISIN", () => {
    const chosen = typed(draftWithChosenCountry(fresh(), "IE"), LU);
    expect([chosen.country, chosen.fromNumber.country]).toEqual(["IE", false]);
    const filled = typed(fresh(), IE);
    const refilled = draftWithNumber(filled, LU, null, true);
    expect([refilled.country, refilled.fromNumber.country]).toEqual(["LU", true]);
    const cleared = draftWithNumber(refilled, "", null, true);
    expect([cleared.country, cleared.fromNumber.country]).toEqual(["unsure", false]);
    // choosing a country makes it the person's
    expect(draftWithChosenCountry(filled, "IE").fromNumber.country).toBe(false);
    expect(draftWithChosenPlace(filled, { buyAt: "tase", country: "IE" }, "country", null).fromNumber.country).toBe(false);
  });
});

describe("a country chosen first puts its letters before the number's box, and an ISIN typed with them keeps them once", () => {
  it("shows the chosen country's letters before an empty box and before the rest of its ISIN", () => {
    const d = draftWithChosenCountry(fresh(), "IE");
    expect(prefixOf(d)).toBe("IE");
    const after = typed(d, IE.slice(2));
    expect(after.number).toBe(IE);
    expect(boxText(after.number, prefixOf(after))).toBe(IE.slice(2));
  });
  it("drops the letters typed or pasted again, whatever their case: no LULU", () => {
    const d = draftWithChosenCountry(fresh(), "LU");
    expect(typed(d, LU).number).toBe(LU);
    expect(typed(d, LU.toLowerCase()).number.toUpperCase()).toBe(LU);
    // typed by hand, the letters as they go in, before the ISIN is whole
    expect(typed(d, "LU02").number).toBe("LU02");
    expect(typed(d, "02").number).toBe("LU02");
  });
  it("no letters for another country or not sure", () => {
    for (const country of ["other", "unsure"] as const) expect(prefixOf({ country, number: "" }), country).toBeNull();
  });
});

describe("an ISIN of another country than the one chosen is kept as pasted, the person's country stands, and one line says both", () => {
  it("keeps the pasted ISIN whole, with no letters before the box, and names its country beside the one chosen, with a tap to it", () => {
    const d = typed(draftWithChosenCountry(fresh("tase"), "IE"), LU);
    expect(d.number).toBe(LU);
    expect(d.country).toBe("IE");
    expect(prefixOf(d)).toBeNull();
    expect(boxText(d.number, prefixOf(d))).toBe(LU);
    expect(numberNoteOf(d, true)).toEqual({ kind: "other-country", letters: "LU", isin: "LU", chosen: "IE", switchTo: "LU" });
  });
  it("offers no tap to a country the answer to where it is bought closes, and says nothing where they agree or the country is not chosen", () => {
    const abroad = typed(draftWithChosenPlace(fresh("abroad"), { buyAt: "abroad", country: "IE" }, "country", null), IL);
    expect(numberNoteOf(abroad, true)).toMatchObject({ kind: "other-country", isin: "IL", switchTo: null });
    expect(numberNoteOf(typed(draftWithChosenCountry(fresh(), "IE"), IE.slice(2)), true)).toBeNull();
    expect(numberNoteOf(typed(fresh(), LU), true)).toBeNull();
  });
  it("a text that starts as an ISIN would and is not one says so instead, since a typo can make its letters wrong", () => {
    for (const wrong of ["IE00B6R5225X", "IE00B6R522591", "IE00B6R5-259"]) {
      const d = typed(draftWithChosenCountry(fresh(), "LU"), wrong);
      expect(numberNoteOf(d, true), wrong).toEqual({ kind: "not-isin" });
    }
    // still being typed: nothing yet
    expect(numberNoteOf({ ...fresh(), number: "IE00B6" }, true)).toBeNull();
  });
  it.todo("a twelfth character that is not the ISIN's check digit says it may be a typo: waits for ISO 6166 Annex C's steps (ETF-134, ETF OQ67)");
});

describe("a TASE security number is no ISIN, and means Tel Aviv", () => {
  it("fills no country and puts no letters before it, and a number typed behind the letters stands alone", () => {
    expect(readFundNumber("1159235")).toEqual({ kind: "tase" });
    const d = typed(draftWithChosenCountry(fresh(), "IE"), "1159235");
    expect(d.number).toBe("1159235");
    expect(prefixOf(d)).toBeNull();
    expect(typed(fresh(), "1159235").country).toBe("unsure");
  });
  it("seven or eight digits typed while where it is bought is empty choose Tel Aviv, said as filled from the number; a choice stands", () => {
    for (const n of ["1159235", "11592350"]) {
      const d = typed(fresh(), n);
      expect([d.buyAt, d.fromNumber.buyAt], n).toEqual(["tase", true]);
    }
    expect(typed(fresh(), "115923").buyAt).toBeNull();
    expect(typed(fresh("us-usd"), "1159235").buyAt).toBe("us-usd");
    // a number no longer one takes its fill back; a choice made is the person's
    const filled = typed(fresh(), "1159235");
    expect(draftWithNumber(filled, "115923", null, true).buyAt).toBeNull();
    const chosen = draftWithChosenPlace(filled, { buyAt: "tase", country: "unsure" }, "buyAt", null);
    expect(chosen.fromNumber.buyAt).toBe(false);
    expect(draftWithNumber(chosen, "115923", null, true).buyAt).toBe("tase");
  });
});

describe("a number that is a collected fund's names it, on any index", () => {
  const bundle = buildIndicesBundle();
  it("finds a collected fund by its ISIN or its TASE security number, whatever index it is on, and no fund the person typed", () => {
    const withIsin = bundle.funds.find((f) => f.identifiers.isin);
    const withNumber = bundle.funds.find((f) => f.identifiers.tase_number);
    if (!withIsin?.identifiers.isin || !withNumber?.identifiers.tase_number) throw new Error("the records hold an ISIN and a TASE security number");
    expect(collectedOf(withIsin.identifiers.isin.toLowerCase(), bundle.funds)?.identifiers.isin).toBe(withIsin.identifiers.isin);
    expect(collectedOf(` ${withNumber.identifiers.tase_number} `, bundle.funds)?.identifiers.tase_number).toBe(withNumber.identifiers.tase_number);
    expect(new Set(bundle.funds.map((f) => f.exposure_id)).size).toBeGreaterThan(1);
    expect(collectedOf("", bundle.funds)).toBeNull();
    const typedTwin = { ...withNumber, id: "custom-fund-twin" };
    expect(collectedOf(withNumber.identifiers.tase_number, [typedTwin])).toBeNull();
  });
});
