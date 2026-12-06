// What the panel says after a justETF page is pasted (paste-findings.ts): another fund's page fills nothing, unless the number is the one an
// earlier page filled, which the new page then replaces; the page's index set against the index's name; the fund's years far from the
// index's; the same ISIN already saved; what each leaves the save; and that the findings follow what the form holds, not the last paste.
import { describe, expect, it } from "vitest";
import { assertNever, type ParameterRecord } from "@finance-tool/schema";
import type { FundDraft, SavedFund } from "./custom-entries";
import { readFundNumber, type Isin } from "./fund-id";
import { readPastedPage, type PastedFund } from "./justetf-paste";
import { isharesEurope, isharesEuropeLive, xtrackersEurope } from "./justetf-paste-fixtures";
import { confirmKeyOf, NO_PASTE, pasteFindings, pasteOnto, replaceWithRefused, sameIndexName, saveGateOf, yearGapCutoffOf, yearsFromPage, type PasteContext, type PasteFinding, type PasteState } from "./paste-findings";
import { draftOf, fundFromDraft, indexYearsOf } from "./typed-fund-fixtures";

const t = "2026-12-06";
// the index's years in dollars, near the live page's own (35.71, 2.34, 20.33, -14.76)
const usd = indexYearsOf(t, [36.25, 2.43, 20.66, -14.53], "USD");
const live = readPastedPage(isharesEuropeLive);
const fresh = draftOf(null, { buyAt: null, country: null }, false, usd);
const ctx = (over: Partial<PasteContext> = {}): PasteContext => ({ index: { name: "MSCI Europe", years: usd }, indexId: "custom-europe", id: null, funds: [], indexNames: { "custom-europe": "MSCI Europe", "custom-world": "MSCI World" }, cutoff: 4, ...over });
const paste = (d: FundDraft, page: PastedFund, s: PasteState = NO_PASTE, years = usd) => pasteOnto(d, s, page, years, true);
const filled = paste(fresh, live);
const kinds = (fs: readonly PasteFinding[]) => fs.map((f) => f.kind);

/** A fund's ISIN, as the reader reads it. */
function isin(text: string): Isin {
  const read = readFundNumber(text);
  switch (read.kind) {
    case "isin":
      return read.isin;
    case "tase":
    case "not-isin":
    case "none":
      return expect.unreachable(`${text} is no ISIN`);
    default:
      return assertNever(read);
  }
}
const IE = isin("IE00B4K48X80");
const LU = isin("LU0274209237");

/** A fund saved with the live page's ISIN on an index, bought where `buyAt` says. */
function savedOn(indexId: string, id: string, name: string, buyAt: FundDraft["buyAt"] = "europe-eur"): SavedFund {
  return fundFromDraft({ ...filled.draft, name, buyAt }, id, indexId, t, null, usd);
}

describe("another fund's page", () => {
  it("is not filled in where the number typed is another ISIN, and says whose page it is and whose number", () => {
    const typed = { ...fresh, number: "LU0274209237", name: "Xtrackers Europe" };
    const r = paste(typed, live);
    expect(r.draft).toBe(typed);
    expect(pasteFindings(r.draft, r.state, ctx())).toEqual([{ kind: "other-fund", name: "iShares Core MSCI Europe UCITS ETF EUR (Acc)", isin: IE, own: LU, ownName: "Xtrackers Europe" }]);
  });
  it("is not filled into a saved fund opened for editing whose number is another ISIN", () => {
    const xtrackers = fundFromDraft({ ...filled.draft, number: "LU0274209237", name: "Xtrackers" }, "custom-fund-x", "custom-europe", t, null, usd);
    expect(kinds(pasteFindings(draftOf(xtrackers, { buyAt: null, country: null }, false, usd), paste(draftOf(xtrackers, { buyAt: null, country: null }, false, usd), live).state, ctx()))).toEqual(["other-fund"]);
  });
  it("is the fund's own page where the number typed is the same ISIN, a Tel Aviv number of a fund not said to be Israeli, or none", () => {
    for (const number of ["IE00B4K48X80", "ie00b4k48x80", "1159250", ""]) expect(paste({ ...fresh, number }, live).state.refused, number).toBeNull();
  });
  it("replaces the page an earlier paste filled, the number still its, from the form as it was before that paste", () => {
    const wrong = paste(fresh, readPastedPage(xtrackersEurope));
    expect(wrong.draft.number).toBe("LU0274209237");
    const right = paste(wrong.draft, live, wrong.state);
    expect([right.draft.number, right.draft.name, right.state.refused]).toEqual(["IE00B4K48X80", "iShares Core MSCI Europe UCITS ETF EUR (Acc)", null]);
    // nothing of the wrong fund stays where the right page is silent: its two European lines left the place to the person, as before it
    expect(right.draft.buyAt).toBe("europe-eur");
    expect(paste(fresh, live).draft).toEqual(right.draft);
  });
  it("is refused where the person typed the number over the one an earlier page filled, and the refusal offers to switch to the page's fund", () => {
    const first = paste(fresh, readPastedPage(xtrackersEurope));
    const typed = { ...first.draft, number: "LU1681042609" };
    const r = paste(typed, live, first.state);
    expect(kinds(pasteFindings(r.draft, r.state, ctx()))).toContain("other-fund");
    const switched = replaceWithRefused(r.draft, r.state, usd, true);
    expect([switched.draft.number, switched.draft.name, switched.state.refused]).toEqual(["IE00B4K48X80", "iShares Core MSCI Europe UCITS ETF EUR (Acc)", null]);
  });
  it("is refused where the number is a Tel Aviv one of a fund said to be Israeli, the page's fund registered abroad", () => {
    const israeli = { ...draftOf(null, { buyAt: "manager", country: "IL" }, false, usd), number: "5129275" };
    const r = paste(israeli, live);
    expect(r.draft).toBe(israeli);
    expect(pasteFindings(r.draft, r.state, ctx())).toEqual([{ kind: "israeli-number", name: "iShares Core MSCI Europe UCITS ETF EUR (Acc)", isin: IE, own: "5129275", country: "IE" }]);
  });
  it("says nothing more of it once the number is cleared", () => {
    const r = paste({ ...fresh, number: "LU0274209237" }, live);
    expect(pasteFindings({ ...r.draft, number: "" }, r.state, ctx())).toEqual([]);
  });
});

describe("the findings follow what the form holds, not the last paste", () => {
  const sp = ctx({ index: { name: "Solactive US Large Cap", years: usd } });
  it("another fund's page pasted after the page that filled the form keeps that page's warning, and the save still asks", () => {
    // the number typed, so another fund's page is refused rather than replacing the first
    const a = paste({ ...fresh, number: "IE00B4K48X80" }, live);
    expect(saveGateOf(pasteFindings(a.draft, a.state, sp), false)).toEqual({ kind: "confirm" });
    const b = paste(a.draft, readPastedPage(xtrackersEurope), a.state);
    const fs = pasteFindings(b.draft, b.state, sp);
    expect(kinds(fs)).toEqual(["other-fund", "index-differs"]);
    expect(saveGateOf(fs, false)).toEqual({ kind: "confirm" });
  });
  it("a part of a page with no ISIN or index fills what it says, and keeps the index the fund's page gave", () => {
    const a = paste(fresh, live);
    const part = paste(a.draft, readPastedPage("Total expense ratio\t0.20% p.a."), a.state);
    expect(part.draft.fixed).toBe(0.2);
    expect(kinds(pasteFindings(part.draft, part.state, sp))).toEqual(["index-differs"]);
  });
  it("the page's findings go once the number is changed to another fund", () => {
    expect(kinds(pasteFindings({ ...filled.draft, number: "LU0274209237" }, filled.state, sp))).toEqual([]);
  });
});

describe("the page's index against the index's name", () => {
  it("a match is said quietly, in the page's words", () => {
    expect(pasteFindings(filled.draft, filled.state, ctx())).toContainEqual({ kind: "index-same", page: "MSCI Europe" });
  });
  it("another index is a warning naming both", () => {
    expect(pasteFindings(filled.draft, filled.state, ctx({ index: { name: "MSCI World", years: usd } }))).toContainEqual({ kind: "index-differs", page: "MSCI Europe", own: "MSCI World" });
  });
  it("a page whose index is not read says so quietly, with the index's name", () => {
    const r = paste(fresh, readPastedPage(isharesEurope));
    const fs = pasteFindings(r.draft, r.state, ctx());
    expect(fs).toContainEqual({ kind: "index-unread", own: "MSCI Europe" });
    expect(kinds(fs)).not.toContain("index-same");
  });
  it("on a collected index, which has no name of the person's to set it against, says nothing of it", () => {
    expect(kinds(pasteFindings(filled.draft, filled.state, ctx({ index: null })))).toEqual([]);
  });
  // [the page's index, the person's name for it]
  const same = [
    ["MSCI Europe", "msci europe"],
    ["MSCI World", "MSCI World Index"],
    ["MSCI World", "MSCI World Net TR"],
    ["MSCI World", "MSCI World (USD)"],
    ["MSCI World", "MSCI World NR USD"],
    ["MSCI World", "MSCI World Net Total Return USD Index"],
    ["MSCI World", "MSCI World GBP"],
    ["MSCI World", "MSCI World ILS"],
    ["MSCI World", "MSCI World דולר"],
    ["MSCI USA", "MSCI USA Index (Net)"],
    ["S&P 500", "S&P500"],
    ["S&P 500®", "SP500"],
    ["S&P 500", "SP 500 Net Total Return"],
    ["S&P 500", "מדד S&P 500"],
    ["NASDAQ-100®", "Nasdaq 100"],
    ["FTSE All-World", "FTSE All World Gross"],
    ["Nikkei 225®", "Nikkei 225"],
  ] as const;
  const differ = [
    ["MSCI Europe Small Cap", "MSCI Europe"],
    ["MSCI World Momentum", "MSCI World"],
    ["MSCI World ESG Leaders", "MSCI World"],
    ["MSCI World Value", "MSCI World"],
    ["MSCI World ex USA", "MSCI World"],
    ["S&P 500 Equal Weight", "S&P 500"],
    ["NASDAQ-100 Technology Sector", "Nasdaq-100"],
    ["STOXX® Europe 600 Banks", "STOXX Europe 600"],
    ["MSCI ACWI", "MSCI World"],
    ["MSCI Emerging Markets", "MSCI World"],
    ["MSCI USA", "MSCI USA Small Cap"],
    ["FTSE All-World", "FTSE All-World High Dividend Yield"],
    ["MSCI Europe", "אירופה"],
    ["MSCI Europe", "MSCI אירופה"],
    ["MSCI Europe", "Index"],
    ["S&P 500", "500"],
    ["S&P 500", "S&P"],
    ["S&P 500", "S&P 400"],
    ["MSCI World", "MSCI"],
    ["MSCI World", "World"],
    ["MSCI Europe", "MSCI EUR"],
    ["MSCI EM", "MSCI EMU"],
    ["NASDAQ-100®", "NDX"],
    // abbreviations ask one confirmation: no table of aliases, each of which would be one more way to silence the warning
    ["MSCI Emerging Markets", "MSCI EM"],
    ["S&P 500", "SPX"],
    ["STOXX® Europe 600", "Stoxx 600"],
    ["MSCI World", "MSCI World 2025"],
  ] as const;
  it.each(same)("%s and %s are one index: the same words, less those of a version or a currency, with or without spaces", (page, own) => {
    expect(sameIndexName(page, own)).toBe(true);
  });
  it.each(differ)("%s and %s are not: one name inside the other, a part of it, or an abbreviation", (page, own) => {
    expect(sameIndexName(page, own)).toBe(false);
  });
});

describe("the fund's years far from the index's", () => {
  const far = indexYearsOf(t, [20.3, 8.7, 16.2, -9.4], "USD");
  const at = (years = far) => ctx({ index: { name: "MSCI Europe", years } });
  it("names each year whose return is further from the index's than the cutoff, with both returns", () => {
    const r = paste(draftOf(null, { buyAt: null, country: null }, false, far), live, NO_PASTE, far);
    expect(pasteFindings(r.draft, r.state, at())).toContainEqual({
      kind: "years-far",
      years: [
        { year: 2025, fund: 35.71, index: 20.3 },
        { year: 2024, fund: 2.34, index: 8.7 },
        { year: 2023, fund: 20.33, index: 16.2 },
        { year: 2022, fund: -14.76, index: -9.4 },
      ],
    });
  });
  it("a gap of the cutoff exactly, to hundredths, is not far", () => {
    const four = indexYearsOf(t, [31.71, -1.66, 24.33, -10.76], "USD");
    const r = paste(draftOf(null, { buyAt: null, country: null }, false, four), live, NO_PASTE, four);
    expect(kinds(pasteFindings(r.draft, r.state, at(four)))).not.toContain("years-far");
  });
  it("says nothing of years within the cutoff, or where the cutoff is not set", () => {
    expect(kinds(pasteFindings(filled.draft, filled.state, ctx()))).not.toContain("years-far");
    const r = paste(draftOf(null, { buyAt: null, country: null }, false, far), live, NO_PASTE, far);
    expect(kinds(pasteFindings(r.draft, r.state, ctx({ index: { name: "MSCI Europe", years: far }, cutoff: null })))).not.toContain("years-far");
  });
  it("reads the years as they stand in the form: a year the person corrected is no longer far", () => {
    const close = indexYearsOf(t, [35, 2, 20, -9.4], "USD");
    const r = paste(draftOf(null, { buyAt: null, country: null }, false, close), live, NO_PASTE, close);
    expect(pasteFindings(r.draft, r.state, at(close))).toContainEqual({ kind: "years-far", years: [{ year: 2022, fund: -14.76, index: -9.4 }] });
    const corrected = { ...r.draft, years: r.draft.years.map((y) => (y.year === 2022 ? { ...y, fund: -9.5 } : y)) };
    expect(kinds(pasteFindings(corrected, r.state, at(close)))).not.toContain("years-far");
  });
  it("leaves years in another currency than the index's to the block that stops them", () => {
    const eur = indexYearsOf(t, [20.3, 8.7, 16.2, -9.4], "EUR");
    const r = paste(draftOf(null, { buyAt: null, country: null }, false, eur), live, NO_PASTE, eur);
    expect(r.draft.yearsCurrency).toBe("USD");
    expect(kinds(pasteFindings(r.draft, r.state, ctx({ index: { name: "MSCI Europe", years: eur } })))).not.toContain("years-far");
  });
});

describe("the same ISIN already saved", () => {
  it("on this index, bought in the same place, names the fund saved, whether the number was pasted or typed", () => {
    const funds = [savedOn("custom-europe", "custom-fund-a", "iShares Europe")];
    expect(pasteFindings(filled.draft, filled.state, ctx({ funds }))).toContainEqual({ kind: "added-here", fund: { id: "custom-fund-a", name: "iShares Europe" } });
    const typed = { ...fresh, number: "IE00B4K48X80", buyAt: "europe-eur" as const };
    expect(pasteFindings(typed, NO_PASTE, ctx({ funds }))).toEqual([{ kind: "added-here", fund: { id: "custom-fund-a", name: "iShares Europe" } }]);
  });
  it("on this index, bought in another place or currency, is a line only", () => {
    const funds = [savedOn("custom-europe", "custom-fund-a", "iShares Europe", "europe-usd")];
    expect(pasteFindings(filled.draft, filled.state, ctx({ funds }))).toContainEqual({ kind: "added-here-elsewhere", fund: { id: "custom-fund-a", name: "iShares Europe" } });
  });
  it("on another index, names the fund and that index", () => {
    const funds = [savedOn("custom-world", "custom-fund-b", "iShares Europe")];
    expect(pasteFindings(filled.draft, filled.state, ctx({ funds }))).toContainEqual({ kind: "added-elsewhere", fund: { id: "custom-fund-b", name: "iShares Europe" }, index: "MSCI World" });
  });
  it("is not the fund edited itself", () => {
    const funds = [savedOn("custom-europe", "custom-fund-a", "iShares Europe")];
    expect(kinds(pasteFindings(filled.draft, filled.state, ctx({ funds, id: "custom-fund-a" })))).not.toContain("added-here");
  });
});

describe("what the findings leave the save", () => {
  const same = { kind: "index-same", page: "MSCI Europe" } as const;
  const differs = { kind: "index-differs", page: "S&P 500", own: "MSCI Europe" } as const;
  const year = usd.rows[0]?.year ?? expect.unreachable("the index's first year");
  const far = { kind: "years-far", years: [{ year, fund: 35.71, index: 20.3 }] } as const;
  const here = { kind: "added-here", fund: { id: "custom-fund-a", name: "A" } } as const;
  it("saves on a match, an info line or another fund's page left unfilled", () => {
    const lines: readonly PasteFinding[] = [same, { kind: "index-unread", own: "MSCI Europe" }, { kind: "added-elsewhere", fund: { id: "b", name: "B" }, index: "MSCI World" }, { kind: "added-here-elsewhere", fund: { id: "b", name: "B" } }, { kind: "other-fund", name: null, isin: IE, own: LU, ownName: null }];
    expect(saveGateOf(lines, false)).toEqual({ kind: "go" });
  });
  it("asks to confirm another index or years far from the index's, until confirmed", () => {
    expect(saveGateOf([differs], false)).toEqual({ kind: "confirm" });
    expect(saveGateOf([far], false)).toEqual({ kind: "confirm" });
    expect(saveGateOf([differs, far], true)).toEqual({ kind: "go" });
  });
  it("holds the save of a fund already on this index in the same place, confirmed or not", () => {
    expect(saveGateOf([differs, here], true)).toEqual({ kind: "held", fund: here.fund });
  });
  it("a confirmation holds for the page, the index and the years it was given on: another year typed asks again", () => {
    const index = { name: "MSCI Europe", years: usd };
    const key = confirmKeyOf(filled.draft, filled.state, index);
    expect(confirmKeyOf(filled.draft, filled.state, index)).toBe(key);
    expect(confirmKeyOf({ ...filled.draft, years: filled.draft.years.map((y, i) => (i === 0 ? { ...y, fund: 1 } : y)) }, filled.state, index)).not.toBe(key);
    expect(confirmKeyOf(filled.draft, filled.state, { ...index, name: "MSCI World" })).not.toBe(key);
    // another page, which replaces the one the number came from, asks again; the same page pasted again does not
    expect(confirmKeyOf(filled.draft, paste(filled.draft, readPastedPage(xtrackersEurope), filled.state).state, index)).not.toBe(key);
    expect(confirmKeyOf(filled.draft, paste(filled.draft, live, filled.state).state, index)).toBe(key);
  });
});

describe("the years from the page", () => {
  it("are the years the page filled, in the currency it showed them in; years the person typed, or another currency, are not", () => {
    expect(yearsFromPage(filled.draft, filled.state)).toBe(true);
    expect(yearsFromPage({ ...filled.draft, yearsCurrency: "EUR" }, filled.state)).toBe(false);
    const part = paste(fresh, readPastedPage("Total expense ratio\t0.20% p.a."));
    expect(yearsFromPage({ ...part.draft, yearsCurrency: "USD" }, part.state)).toBe(false);
  });
});

describe("the cutoff for years far from the index (P-12)", () => {
  const record = (value: number | null): ParameterRecord => ({ id: "year-gap-warning", method_id: "P-12", rationale: "x", shown_as: "site parameter", value: { value, unit: "percentage_points", source: { url: "docs/parameters-rationale.md#years-far-from-the-index", title: "x", publisher: "founder", strength: "primary" }, checked: t, effective_from: t, effective_to: null, update_rule: "founder", state: "sourced", notes: "x" } });
  it("is its value in percentage points, or none while it is not set", () => {
    expect([yearGapCutoffOf(record(4)), yearGapCutoffOf(record(null))]).toEqual([4, null]);
  });
});
