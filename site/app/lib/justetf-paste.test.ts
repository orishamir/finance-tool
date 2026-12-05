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
  it("text that is no fund's page reads nothing", () => {
    expect(readPastedPage("hello\nworld")).toEqual({ name: null, ter: null, hedged: null, payout: null, perYear: null, yield: null, country: null, inception: null, buyAt: [], returns: [], returnsCurrency: null, quote: null });
  });
});

describe("the draft with the page filled in", () => {
  const years = indexYearsOf(t, [20, 9, 16, -9.5]);
  it("fills each answer read, the line abroad where the listings leave one, and the fund's return in each of the index's years, counted", () => {
    const { draft, read } = draftWithPaste(draftOf(null, { buyAt: null, country: null }, false, years), readPastedPage(isharesEurope), years);
    expect([draft.name, draft.fixed, draft.hedged, draft.payout, draft.country, draft.buyAt, draft.launched]).toEqual(["iShares Core MSCI Europe UCITS ETF EUR (Acc)", 0.12, false, "accumulating", "IE", "europe-eur", "2009"]);
    expect(draft.years).toEqual([{ year: 2025, fund: 20.07 }, { year: 2024, fund: 8.84 }, { year: 2023, fund: 16.15 }, { year: 2022, fund: -9.42 }]);
    // name, fee, hedge, payout, country, where bought, launch date, and the years as one
    expect(read).toBe(8);
  });
  it("fills the years' currency from the switch over them and the unit price from the quote where it is in the currency the fund is bought in", () => {
    const usd = indexYearsOf(t, [36.25, 2.43, 20.66, -14.53], "USD");
    const start = { ...draftOf(null, { buyAt: null, country: null }, false, usd), yearsCurrency: "EUR" as const };
    const { draft, read } = draftWithPaste(start, readPastedPage(isharesEuropeLive), usd);
    expect([draft.buyAt, draft.yearsCurrency, draft.unitPrice]).toEqual(["europe-eur", "USD", { value: 107.03, unit: "eur" }]);
    expect(draft.years.map((y) => y.fund)).toEqual([35.71, 2.34, 20.33, -14.76]);
    // name, fee, hedge, payout, country, where bought, launch date, the years, their currency and the unit price
    expect(read).toBe(10);
  });
  it("leaves the unit price where the quote is in another currency than the fund is bought in, and the years' currency where there is no switch", () => {
    const start = { ...draftOf(null, { buyAt: "europe-usd", country: null }, false, years), unitPrice: { value: 40, unit: "usd" as const } };
    const { draft } = draftWithPaste(start, readPastedPage(isharesEuropeLive.replace(/gettex\tEUR[^]*?…/u, "…")), years);
    expect(draft.unitPrice).toEqual({ value: 40, unit: "usd" });
    expect(draftWithPaste({ ...start, yearsCurrency: "EUR" }, readPastedPage(isharesEurope), years).draft.yearsCurrency).toBeNull();
  });
  it("leaves where the fund is bought to the person where its listings leave two lines, and keeps what the page does not say", () => {
    const start = { ...draftOf(null, { buyAt: "europe-usd", country: null }, false, years), unitPrice: { value: 40, unit: "usd" as const } };
    const { draft } = draftWithPaste(start, readPastedPage(xtrackersEurope), years);
    expect([draft.buyAt, draft.unitPrice]).toEqual(["europe-usd", { value: 40, unit: "usd" }]);
    expect([draft.yield, draft.perYear]).toEqual([null, null]);
  });
});
