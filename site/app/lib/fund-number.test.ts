import { describe, expect, it } from "vitest";
import { draftOf } from "./typed-fund-fixtures";
import { type BuyAt, type CountryAnswer, type FundDraft } from "./custom-entries";
import { boxText, collectedOf, draftWithChosenCountry, draftWithChosenPlace, draftWithNumber, numberFromBox, numberNoteOf, prefixOf } from "./fund-number";
import { readFundNumber } from "./fund-id";
import { buildIndicesBundle } from "./providers.server";

// ISINs of a shape the rule base backs reading (ETF-133, ETF-134): twelve characters, two letters, a final digit
const IE = "IE00B6R52259";
const LU = "LU0274208692";
const US = "US9229083632";
const IL = "IL0011437006";
const DE = "DE000A0F5UF5";

const fresh = (buyAt: BuyAt | null = null, country: CountryAnswer | null = null): FundDraft => draftOf(null, { buyAt, country });
/** The draft after the person types this into the number's box, behind the prefix it shows. */
const typed = (d: FundDraft, box: string, asksCountry = true): FundDraft => draftWithNumber(d, numberFromBox(box, prefixOf(d)), asksCountry);

describe("an ISIN typed while the country is not chosen fills it from its first two letters (ETF-133)", () => {
  it("fills Ireland, Luxembourg, the United States and Israel, and another country's letters as another country, said as filled from the ISIN", () => {
    for (const [isin, country] of [[IE, "IE"], [LU, "LU"], [US, "US"], [IL, "IL"], [DE, "other"]] as const) {
      const d = typed(fresh(), isin);
      expect([d.country, d.fromNumber.country], isin).toEqual([country, true]);
      expect(d.number, isin).toBe(isin);
    }
  });
  it("fills nothing from letters that name no country, nor where the panel does not ask the country", () => {
    for (const code of ["XS", "EU", "EZ", "XT", "QZ", "XA", "XB", "XC", "XD"]) expect(typed(fresh(), `${code}0000000001`).country, code).toBeNull();
    // an Irish ISIN is no fund bought from its manager, which is Israeli: both answers go back to unanswered
    const manager = typed(fresh("manager", "IL"), IE, false);
    expect([manager.buyAt, manager.country]).toEqual([null, null]);
  });
  it("bought abroad, another country's letters fill another country; Israel's, a fund bought only in Israel, clear the line abroad and fill Israel", () => {
    const other = typed(fresh("europe-eur"), DE);
    expect([other.country, other.fromNumber.country]).toEqual(["other", true]);
    const israel = typed(fresh("europe-eur"), IL);
    expect([israel.buyAt, israel.country, israel.fromNumber.country]).toEqual([null, "IL", true]);
  });
  it("a country the person chose stays theirs; one the ISIN filled follows the ISIN, and goes back to unanswered when the number is no ISIN", () => {
    const chosen = typed(draftWithChosenCountry(fresh(), "IE"), LU);
    expect([chosen.country, chosen.fromNumber.country]).toEqual(["IE", false]);
    const filled = typed(fresh(), IE);
    const refilled = draftWithNumber(filled, LU, true);
    expect([refilled.country, refilled.fromNumber.country]).toEqual(["LU", true]);
    const cleared = draftWithNumber(refilled, "", true);
    expect([cleared.country, cleared.fromNumber.country]).toEqual([null, false]);
    // choosing a country makes it the person's
    expect(draftWithChosenCountry(filled, "IE").fromNumber.country).toBe(false);
    expect(draftWithChosenPlace(filled, { buyAt: "tase", country: "IE" }, "country").fromNumber.country).toBe(false);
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
    // typed by hand, the letters as they go in, before the ISIN is whole; behind the letters, what is typed until it makes a whole ISIN
    expect(typed(d, "LU02").number).toBe("LU02");
    expect(typed(d, "02").number).toBe("02");
    expect(prefixOf(typed(d, "02"))).toBe("LU");
  });
  it("no letters for another country or none chosen", () => {
    for (const country of ["other", null] as const) expect(prefixOf({ country, number: "" }), String(country)).toBeNull();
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
  it("an ISIN that rules the answers out clears them rather than notes them; a note taps to a country left open, and says nothing where they agree or the country is not chosen", () => {
    // an Israeli ISIN is a fund bought in Israel: the line abroad and the country it closes go back, and its letters fill Israel
    const abroad = typed(draftWithChosenPlace(fresh("europe-eur"), { buyAt: "europe-eur", country: "IE" }, "country"), IL);
    expect([abroad.buyAt, abroad.country, numberNoteOf(abroad, true)]).toEqual([null, "IL", null]);
    // Luxembourg's letters against Ireland chosen in Tel Aviv: the note, with the tap to Luxembourg, open there
    const lu = typed(draftWithChosenPlace(fresh("tase"), { buyAt: "tase", country: "IE" }, "country"), LU);
    expect(numberNoteOf(lu, true)).toMatchObject({ kind: "other-country", isin: "LU", switchTo: "LU" });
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

describe("a number of digits alone is a Tel Aviv security number: it says the fund is bought in Israel, not where there", () => {
  it("fills no country and no place: an Israeli open tracking fund bought from its manager has seven digits too; a line abroad it clears", () => {
    for (const n of ["1159235", "11592350", "5124573"]) {
      expect(readFundNumber(n), n).toEqual({ kind: "tase", number: n });
      const d = typed(fresh(), n);
      expect([d.buyAt, d.country, d.number], n).toEqual([null, null, n]);
    }
    expect(typed(fresh("us-usd"), "1159235").buyAt).toBeNull();
  });
  it("typed or fixed digit by digit, never clears where the fund is bought nor its unit price", () => {
    let d: FundDraft = { ...fresh("tase", "IL"), unitPrice: { value: 4250, unit: "agorot" } };
    for (const n of ["1", "11", "115", "1159", "11592", "115923", "1159235", "1159285", "115928", "1159287"]) {
      d = typed(d, n);
      expect([d.buyAt, d.country, d.unitPrice], n).toEqual(["tase", "IL", { value: 4250, unit: "agorot" }]);
    }
    expect([d.number, prefixOf(d)]).toEqual(["1159287", null]);
  });
});

describe("behind a country's letters, the rest of its ISIN typed key by key keeps them, and editing an ISIN that filled the country keeps it", () => {
  it("keeps LU before every prefix of 0274208692, at its seventh and eighth digits among them, stores each as typed, and ends on the whole ISIN", () => {
    let d = draftWithChosenCountry(fresh("europe-eur"), "LU");
    const rest = LU.slice(2);
    for (let k = 1; k <= rest.length; k++) {
      const box = boxText(d.number, prefixOf(d)) + rest[k - 1];
      d = typed(d, box);
      // the letters join only where the two make a whole ISIN, at the tenth character
      expect([prefixOf(d), d.number, d.country], box).toEqual(["LU", k < rest.length ? rest.slice(0, k) : LU, "LU"]);
      expect(boxText(d.number, prefixOf(d)), box).toBe(rest.slice(0, k));
    }
    expect(d.number).toBe(LU);
  });
  it("a TASE security number or a ticker typed behind a country's letters is stored as typed, and the TASE number finds the site's fund", () => {
    const bundle = buildIndicesBundle();
    const ie = draftWithChosenPlace(fresh("tase"), { buyAt: "tase", country: "IE" }, "country");
    expect(prefixOf(ie)).toBe("IE");
    const tase = typed(ie, "1183441");
    expect([tase.number, tase.country, prefixOf(tase)]).toEqual(["1183441", "IE", "IE"]);
    expect(collectedOf(tase.number, bundle.funds)?.id).toBe("1183441");
    const ticker = typed(draftWithChosenCountry(fresh("us-usd"), "US"), "VOO");
    expect([ticker.number, prefixOf(ticker), boxText(ticker.number, prefixOf(ticker))]).toEqual(["VOO", "US", "VOO"]);
  });
  it("deleting a character inside an ISIN that filled the country keeps the country and its letters, so the box holds what was left in it", () => {
    const filled = typed(fresh("europe-eur"), LU);
    expect([filled.country, filled.fromNumber.country, prefixOf(filled)]).toEqual(["LU", true, "LU"]);
    const box = boxText(filled.number, prefixOf(filled));
    const cut = box.slice(0, 4) + box.slice(5);
    const after = typed(filled, cut);
    expect([after.country, after.fromNumber.country, prefixOf(after)]).toEqual(["LU", true, "LU"]);
    expect(boxText(after.number, prefixOf(after))).toBe(cut);
    // emptied, the fill goes back to unanswered
    expect(typed(after, "").country).toBeNull();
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
