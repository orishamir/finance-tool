// A fund's justETF page pasted into the panel (justetf-paste.ts): each answer read by the words justETF prints beside it, on three funds'
// pages as a browser copies them (justetf-paste-fixtures.ts), and the draft filled with what was read, its count said.
import { describe, expect, it } from "vitest";
import { draftWithPaste, readPastedPage } from "./justetf-paste";
import { isharesEurope, isharesEuropeLive, vanguardAllWorldDist, xtrackersEurope } from "./justetf-paste-fixtures";
import { draftOf, indexYearsOf } from "./typed-fund-fixtures";

const t = "2026-12-05";

describe("what a pasted page says", () => {
  it("Xtrackers MSCI Europe 1C: its name, TER, no hedge, accumulating, Luxembourg, launched 10 January 2007, four calendar years; listed in Europe in euros and dollars", () => {
    expect(readPastedPage(xtrackersEurope)).toEqual({
      name: "Xtrackers MSCI Europe UCITS ETF 1C",
      isin: "LU0274209237",
      index: null,
      ter: 0.12,
      hedged: false,
      payout: "accumulating",
      perYear: null,
      yield: null,
      country: "LU",
      inception: "2007-01-10",
      buyAt: ["europe-eur", "europe-usd"],
      returns: [{ year: 2025, pct: 20.05 }, { year: 2024, pct: 8.52 }, { year: 2023, pct: 16 }, { year: 2022, pct: -9.59 }],
      returnsCurrency: null,
      quote: null,
    });
  });
  it("iShares Core MSCI Europe: Ireland, listed in Europe in euros alone", () => {
    const p = readPastedPage(isharesEurope);
    expect([p.country, p.inception, p.buyAt, p.returns.at(-1)]).toEqual(["IE", "2009-09-25", ["europe-eur"], { year: 2022, pct: -9.42 }]);
  });
  it("Vanguard FTSE All-World Distributing: pays out quarterly, its current dividend yield read", () => {
    const p = readPastedPage(vanguardAllWorldDist);
    expect([p.payout, p.perYear, p.yield, p.ter, p.country]).toEqual(["distributing", 4, 1.3, 0.14, "IE"]);
  });
  it("with the page's script on, the returns table's currency is its switch's line over the heading, and the quote is read", () => {
    const p = readPastedPage(isharesEuropeLive);
    expect([p.returnsCurrency, p.quote, p.returns[0]]).toEqual(["USD", { currency: "EUR", value: 107.03 }, { year: 2025, pct: 35.71 }]);
    // the chart's switch ("EUR" under "in %") and the risk section's ("EUR" over "Risk") are not the returns table's
    expect(readPastedPage(isharesEuropeLive.replace("USD\nPerformance", "Performance")).returnsCurrency).toBeNull();
  });
  it("with the script off there is no switch or quote in the text, and neither is guessed", () => {
    const p = readPastedPage(isharesEurope);
    expect([p.returnsCurrency, p.quote]).toEqual([null, null]);
  });
  it("the ISIN under the title and the index of the Basics table, its value on the line after its label", () => {
    const p = readPastedPage(isharesEuropeLive);
    expect([p.isin, p.index]).toEqual(["IE00B4K48X80", "MSCI Europe"]);
    // the page's script off: the Basics table was left out of the excerpt, and no index is guessed from the name or the description
    expect(readPastedPage(isharesEurope).index).toBeNull();
  });
  it("an index row with its value missing reads no index, not the next row's label", () => {
    expect(readPastedPage(isharesEuropeLive.replace("Index\t\nMSCI Europe\n", "Index\t\n")).index).toBeNull();
    expect(readPastedPage(isharesEuropeLive.replace("Index\t\nMSCI Europe\n", "Index\t\nInvestment focus\tEquity, Europe\n")).index).toBeNull();
  });
  it("an index row the page does not print again under Similar ETFs, or a line pushed between the row's label and its value, reads none", () => {
    expect(readPastedPage(isharesEuropeLive.replace(" Index: MSCI Europe\n", "")).index).toBeNull();
    expect(readPastedPage(isharesEuropeLive.replace("Index\t\nMSCI Europe\n", "Index\t\nAdvertisement\nMSCI Europe\n")).index).toBeNull();
    expect(readPastedPage(isharesEuropeLive.replace(" Index: MSCI Europe\n", " Index: MSCI World\n")).index).toBeNull();
  });
  it("an index printed twice with two names, or a line that is no index's name, reads none", () => {
    expect(readPastedPage(`${isharesEuropeLive}\nSimilar ETF\nIndex\tS&P 500`).index).toBeNull();
    expect(readPastedPage(isharesEuropeLive.replace("MSCI Europe\nInvestment focus", "MSCI Europe\tsee more\nInvestment focus")).index).toBeNull();
    // the same name again agrees: the page pasted twice
    expect(readPastedPage(`${isharesEuropeLive}\n${isharesEuropeLive}`).index).toBe("MSCI Europe");
  });
  it("a second fund's ISIN reads no ISIN, and the only ISIN line not shaped as one reads none", () => {
    expect(readPastedPage(isharesEuropeLive.replace("ISIN IE00B4K48X80 ", "ISIN IE00B4K48X8")).isin).toBeNull();
    expect(readPastedPage(`${isharesEuropeLive}\nCompare with\nISIN LU1681042609`).isin).toBeNull();
  });
  it("a line after the word ISIN that is not shaped as one is left aside, as are the name and the ISIN beside it", () => {
    for (const line of ["ISIN / WKN", "ISIN copied", "ISIN IE00B4K48X8"]) {
      const p = readPastedPage(`${isharesEuropeLive}\n${line}`);
      expect([p.isin, p.name], line).toEqual(["IE00B4K48X80", "iShares Core MSCI Europe UCITS ETF EUR (Acc)"]);
    }
  });
  it("an index's name may carry the euro sign", () => {
    const bonds = isharesEuropeLive.replaceAll("Index\t\nMSCI Europe\n", "Index\t\nMarkit iBoxx € Liquid Corporates\n").replace(" Index: MSCI Europe", " Index: Markit iBoxx € Liquid Corporates");
    expect(readPastedPage(bonds).index).toBe("Markit iBoxx € Liquid Corporates");
  });
  it("text that is no fund's page reads nothing", () => {
    expect(readPastedPage("hello\nworld")).toEqual({ name: null, isin: null, index: null, ter: null, hedged: null, payout: null, perYear: null, yield: null, country: null, inception: null, buyAt: [], returns: [], returnsCurrency: null, quote: null });
  });
});

describe("the draft with the page filled in", () => {
  const years = indexYearsOf(t, [20, 9, 16, -9.5]);
  it("fills each answer read, the line abroad where the listings leave one, and the fund's return in each of the index's years, counted", () => {
    const { draft, read } = draftWithPaste(draftOf(null, { buyAt: null, country: null }, false, years), readPastedPage(isharesEurope), years, true);
    expect([draft.name, draft.number, draft.fixed, draft.hedged, draft.payout, draft.country, draft.buyAt, draft.launched]).toEqual(["iShares Core MSCI Europe UCITS ETF EUR (Acc)", "IE00B4K48X80", 0.12, false, "accumulating", "IE", "europe-eur", "2009"]);
    expect(draft.years).toEqual([{ year: 2025, fund: 20.07 }, { year: 2024, fund: 8.84 }, { year: 2023, fund: 16.15 }, { year: 2022, fund: -9.42 }]);
    // name, number, fee, hedge, payout, country, where bought, launch date, and the years as one
    expect(read).toBe(9);
  });
  it("fills the years' currency from the switch over them and the unit price from the quote where it is in the currency the fund is bought in", () => {
    const usd = indexYearsOf(t, [36.25, 2.43, 20.66, -14.53], "USD");
    const start = { ...draftOf(null, { buyAt: null, country: null }, false, usd), yearsCurrency: "EUR" as const };
    const { draft, read } = draftWithPaste(start, readPastedPage(isharesEuropeLive), usd, true);
    expect([draft.buyAt, draft.yearsCurrency, draft.unitPrice]).toEqual(["europe-eur", "USD", { value: 107.03, unit: "eur" }]);
    expect(draft.years.map((y) => y.fund)).toEqual([35.71, 2.34, 20.33, -14.76]);
    // name, number, fee, hedge, payout, country, where bought, launch date, the years, their currency and the unit price
    expect(read).toBe(11);
  });
  it("leaves the unit price where the quote is in another currency than the fund is bought in, and the years' currency where there is no switch", () => {
    const start = { ...draftOf(null, { buyAt: "europe-usd", country: null }, false, years), unitPrice: { value: 40, unit: "usd" as const } };
    const { draft } = draftWithPaste(start, readPastedPage(isharesEuropeLive.replace(/gettex\tEUR[^]*?…/u, "…")), years, true);
    expect(draft.unitPrice).toEqual({ value: 40, unit: "usd" });
    expect(draftWithPaste({ ...start, yearsCurrency: "EUR" }, readPastedPage(isharesEurope), years, true).draft.yearsCurrency).toBeNull();
  });
  it("fills the number from the page's ISIN where none is typed, or what is typed is no fund's number, and the country from its letters where the page names no domicile", () => {
    const empty = draftOf(null, { buyAt: null, country: null }, false, years);
    const noDomicile = readPastedPage(isharesEurope.replace("Fund domicile\tIreland\n", ""));
    const { draft, read } = draftWithPaste(empty, noDomicile, years, true);
    expect([draft.number, draft.country, draft.fromNumber.country]).toEqual(["IE00B4K48X80", "IE", true]);
    // name, number, fee, hedge, payout, where bought, launch date, and the years as one
    expect(read).toBe(8);
    expect(draftWithPaste({ ...empty, number: "IE00B4K4" }, readPastedPage(isharesEurope), years, true).draft.number).toBe("IE00B4K48X80");
  });
  it("keeps a Tel Aviv security number typed, which the page's ISIN does not replace, and fills no place abroad, which that number rules out", () => {
    const start = { ...draftOf(null, { buyAt: null, country: null }, false, years), number: "1159250" };
    const { draft, read } = draftWithPaste(start, readPastedPage(isharesEurope), years, true);
    // name, fee, hedge, payout, country, launch date, and the years as one: not the number, nor the European line
    expect([draft.number, draft.buyAt, read]).toEqual(["1159250", null, 7]);
  });
  it("keeps the place the person chose for a Tel Aviv number, and a country that place rules the page's out of", () => {
    const inTelAviv = { ...draftOf(null, { buyAt: "tase", country: null }, false, years), number: "1159250" };
    expect(draftWithPaste(inTelAviv, readPastedPage(isharesEurope), years, true).draft.buyAt).toBe("tase");
    const manager = { ...draftOf(null, { buyAt: "manager", country: "IL" }, false, years), number: "5129275" };
    expect(draftWithPaste(manager, readPastedPage(isharesEurope), years, true).draft).toMatchObject({ buyAt: "manager", country: "IL" });
  });
  it("says whether it filled the fund's years", () => {
    const empty = draftOf(null, { buyAt: null, country: null }, false, years);
    expect([draftWithPaste(empty, readPastedPage(isharesEurope), years, true).yearsRead, draftWithPaste(empty, readPastedPage("Total expense ratio\t0.20% p.a."), years, true).yearsRead]).toEqual([true, false]);
  });
  it("leaves where the fund is bought to the person where its listings leave two lines, and keeps what the page does not say", () => {
    const start = { ...draftOf(null, { buyAt: "europe-usd", country: null }, false, years), unitPrice: { value: 40, unit: "usd" as const } };
    const { draft } = draftWithPaste(start, readPastedPage(xtrackersEurope), years, true);
    expect([draft.buyAt, draft.unitPrice]).toEqual(["europe-usd", { value: 40, unit: "usd" }]);
    expect([draft.yield, draft.perYear]).toEqual([null, null]);
  });
});
