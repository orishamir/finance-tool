// A fund's justETF page pasted into the panel (justetf-paste.ts): each answer read by the words justETF prints beside it, on three funds'
// pages as a browser copies them (justetf-paste-fixtures.ts), and the draft filled with what was read, its count said.
import { describe, expect, it } from "vitest";
import { draftWithPaste, readPastedPage } from "./justetf-paste";
import { isharesEurope, vanguardAllWorldDist, xtrackersEurope } from "./justetf-paste-fixtures";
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
  it("text that is no fund's page reads nothing", () => {
    expect(readPastedPage("hello\nworld")).toEqual({ name: null, ter: null, hedged: null, payout: null, perYear: null, yield: null, country: null, inception: null, buyAt: [], returns: [] });
  });
});

describe("the draft with the page filled in", () => {
  const years = indexYearsOf(t, [20, 9, 16, -9.5]);
  it("fills each answer read, the line abroad where the listings leave one, and the fund's return in each of the index's years, counted", () => {
    const { draft, read } = draftWithPaste(draftOf(null, { buyAt: null, country: null }, false, years), readPastedPage(isharesEurope), years);
    expect([draft.name, draft.fixed, draft.hedged, draft.payout, draft.country, draft.buyAt, draft.inception]).toEqual(["iShares Core MSCI Europe UCITS ETF EUR (Acc)", 0.12, false, "accumulating", "IE", "europe-eur", "2009-09-25"]);
    expect(draft.years).toEqual([{ year: 2025, fund: 20.07 }, { year: 2024, fund: 8.84 }, { year: 2023, fund: 16.15 }, { year: 2022, fund: -9.42 }]);
    // name, fee, hedge, payout, country, where bought, launch date, and the years as one
    expect(read).toBe(8);
  });
  it("leaves where the fund is bought to the person where its listings leave two lines, and keeps what the page does not say", () => {
    const start = { ...draftOf(null, { buyAt: "europe-usd", country: null }, false, years), unitPrice: { value: 40, unit: "usd" as const } };
    const { draft } = draftWithPaste(start, readPastedPage(xtrackersEurope), years);
    expect([draft.buyAt, draft.unitPrice]).toEqual(["europe-usd", { value: 40, unit: "usd" }]);
    expect([draft.yield, draft.perYear]).toEqual([null, null]);
  });
});
