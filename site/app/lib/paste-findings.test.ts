// What the panel says after a justETF page is pasted (paste-findings.ts): another fund's page fills nothing; the page's index set against
// the index's name; the fund's years far from the index's; the same ISIN already saved; and what each leaves the save.
import { describe, expect, it } from "vitest";
import { assertNever, type ParameterRecord } from "@finance-tool/schema";
import type { SavedFund } from "./custom-entries";
import { readFundNumber, type Isin } from "./fund-id";
import { readPastedPage } from "./justetf-paste";
import { isharesEurope, isharesEuropeLive } from "./justetf-paste-fixtures";
import { pasteFindings, pasteInto, sameIndexName, saveGateOf, yearGapCutoffOf, type PasteContext, type PasteFinding } from "./paste-findings";
import { draftOf, fundFromDraft, indexYearsOf } from "./typed-fund-fixtures";

const t = "2026-12-06";
// the index's years in dollars, near the live page's own (35.71, 2.34, 20.33, -14.76)
const usd = indexYearsOf(t, [36.25, 2.43, 20.66, -14.53], "USD");
const live = readPastedPage(isharesEuropeLive);
const fresh = draftOf(null, { buyAt: null, country: null }, false, usd);
const ctx = (over: Partial<PasteContext> = {}): PasteContext => ({ index: { name: "MSCI Europe", years: usd }, indexId: "custom-europe", id: null, funds: [], indexNames: { "custom-europe": "MSCI Europe", "custom-world": "MSCI World" }, cutoff: 5, ...over });
const filled = pasteInto(fresh, live, usd, true);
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
const kinds = (fs: readonly PasteFinding[]) => fs.map((f) => f.kind);

/** A fund saved with the live page's ISIN on an index. */
function savedOn(indexId: string, id: string, name: string): SavedFund {
  return fundFromDraft({ ...filled.draft, name }, id, indexId, t, null, usd);
}

describe("another fund's page", () => {
  it("is not filled in where the number typed is another ISIN, and says whose page it is", () => {
    const typed = { ...fresh, number: "LU0274209237" };
    const r = pasteInto(typed, live, usd, true);
    expect(r.draft).toBe(typed);
    expect(pasteFindings(r.draft, r.pasted, ctx())).toEqual([{ kind: "other-fund", name: "iShares Core MSCI Europe UCITS ETF EUR (Acc)", isin: "IE00B4K48X80", own: "LU0274209237" }]);
  });
  it("is not filled into a saved fund opened for editing whose number is another ISIN", () => {
    const xtrackers = fundFromDraft({ ...filled.draft, number: "LU0274209237", name: "Xtrackers" }, "custom-fund-x", "custom-europe", t, null, usd);
    const r = pasteInto(draftOf(xtrackers, { buyAt: null, country: null }, false, usd), live, usd, true);
    expect(r.pasted.kind).toBe("other-fund");
  });
  it("is the fund's own page where the number typed is the same ISIN, a Tel Aviv number, or none", () => {
    for (const number of ["IE00B4K48X80", "ie00b4k48x80", "1159250", ""]) expect(pasteInto({ ...fresh, number }, live, usd, true).pasted.kind, number).toBe("filled");
  });
  it("says nothing once the number typed is cleared, the page left unfilled", () => {
    const r = pasteInto({ ...fresh, number: "LU0274209237" }, live, usd, true);
    expect(pasteFindings({ ...r.draft, number: "" }, r.pasted, ctx())).toEqual([]);
  });
});

describe("the page's index against the index's name", () => {
  it("a match is said quietly, in the page's words", () => {
    expect(pasteFindings(filled.draft, filled.pasted, ctx())).toContainEqual({ kind: "index-same", page: "MSCI Europe" });
  });
  it("another index is a warning naming both", () => {
    expect(pasteFindings(filled.draft, filled.pasted, ctx({ index: { name: "S&P 500", years: usd } }))).toContainEqual({ kind: "index-differs", page: "MSCI Europe", own: "S&P 500" });
  });
  it("a page that names no index says nothing of it", () => {
    const r = pasteInto(fresh, readPastedPage(isharesEurope), usd, true);
    expect(kinds(pasteFindings(r.draft, r.pasted, ctx({ index: { name: "S&P 500", years: usd } })))).not.toContain("index-differs");
  });
  it("on a collected index, which has no name of the person's to set it against, says nothing of it", () => {
    expect(kinds(pasteFindings(filled.draft, filled.pasted, ctx({ index: null })))).toEqual([]);
  });
  it("compares leniently: case, punctuation, spacing and the words of a version or a currency", () => {
    for (const [page, own] of [
      ["MSCI Europe", "msci europe"],
      ["MSCI Europe", "MSCI Europe Index (USD)"],
      ["MSCI Europe", "MSCI Europe NR"],
      ["S&P 500", "S&P 500 TR"],
      ["S&P 500", "S&P500"],
      ["S&P 500", "SP 500 Net Total Return"],
      ["NASDAQ-100®", "Nasdaq 100"],
      ["FTSE All-World", "FTSE All World Gross"],
      ["S&P 500", "מדד S&P 500"],
      // one containing the other
      ["MSCI World", "MSCI World ex USA"],
    ] as const)
      expect(sameIndexName(page, own), `${page} / ${own}`).toBe(true);
  });
  it("does not take a name that only shares a word or a prefix for the same", () => {
    for (const [page, own] of [
      ["MSCI World", "MSCI ACWI"],
      ["MSCI EM", "MSCI EMU"],
      ["S&P 500", "S&P 400"],
      ["MSCI Europe", "אירופה"],
      ["MSCI Europe", "Index"],
    ] as const)
      expect(sameIndexName(page, own), `${page} / ${own}`).toBe(false);
  });
});

describe("the fund's years far from the index's", () => {
  it("names each year whose return is further from the index's than the cutoff, with both returns", () => {
    const eur = indexYearsOf(t, [20.3, 8.7, 16.2, -9.4], "USD");
    const r = pasteInto(draftOf(null, { buyAt: null, country: null }, false, eur), live, eur, true);
    expect(pasteFindings(r.draft, r.pasted, ctx({ index: { name: "MSCI Europe", years: eur } }))).toContainEqual({
      kind: "years-far",
      years: [
        { year: 2025, fund: 35.71, index: 20.3 },
        { year: 2024, fund: 2.34, index: 8.7 },
        { year: 2022, fund: -14.76, index: -9.4 },
      ],
    });
  });
  it("says nothing of years within the cutoff, or where the cutoff is not set yet", () => {
    expect(kinds(pasteFindings(filled.draft, filled.pasted, ctx()))).not.toContain("years-far");
    const eur = indexYearsOf(t, [20.3, 8.7, 16.2, -9.4], "USD");
    const r = pasteInto(draftOf(null, { buyAt: null, country: null }, false, eur), live, eur, true);
    expect(kinds(pasteFindings(r.draft, r.pasted, ctx({ index: { name: "MSCI Europe", years: eur }, cutoff: null })))).not.toContain("years-far");
  });
  it("reads the years as they stand in the form: a year the person corrected is no longer far", () => {
    const eur = indexYearsOf(t, [35, 2, 20, -9.4], "USD");
    const r = pasteInto(draftOf(null, { buyAt: null, country: null }, false, eur), live, eur, true);
    const at = ctx({ index: { name: "MSCI Europe", years: eur } });
    expect(pasteFindings(r.draft, r.pasted, at)).toContainEqual({ kind: "years-far", years: [{ year: 2022, fund: -14.76, index: -9.4 }] });
    const corrected = { ...r.draft, years: r.draft.years.map((y) => (y.year === 2022 ? { ...y, fund: -9.5 } : y)) };
    expect(kinds(pasteFindings(corrected, r.pasted, at))).not.toContain("years-far");
  });
  it("leaves years in another currency than the index's to the block that stops them", () => {
    const eur = indexYearsOf(t, [20.3, 8.7, 16.2, -9.4], "EUR");
    const r = pasteInto(draftOf(null, { buyAt: null, country: null }, false, eur), live, eur, true);
    expect(r.draft.yearsCurrency).toBe("USD");
    expect(kinds(pasteFindings(r.draft, r.pasted, ctx({ index: { name: "MSCI Europe", years: eur } })))).not.toContain("years-far");
  });
});

describe("the same ISIN already saved", () => {
  it("on this index, names the fund saved", () => {
    const funds = [savedOn("custom-europe", "custom-fund-a", "iShares Europe")];
    expect(pasteFindings(filled.draft, filled.pasted, ctx({ funds }))).toContainEqual({ kind: "added-here", fund: { id: "custom-fund-a", name: "iShares Europe" } });
  });
  it("on another index, names the fund and that index", () => {
    const funds = [savedOn("custom-world", "custom-fund-b", "iShares Europe")];
    expect(pasteFindings(filled.draft, filled.pasted, ctx({ funds }))).toContainEqual({ kind: "added-elsewhere", fund: { id: "custom-fund-b", name: "iShares Europe" }, index: "MSCI World" });
  });
  it("is not the fund edited itself", () => {
    const funds = [savedOn("custom-europe", "custom-fund-a", "iShares Europe")];
    expect(kinds(pasteFindings(filled.draft, filled.pasted, ctx({ funds, id: "custom-fund-a" })))).not.toContain("added-here");
  });
});

describe("what the findings leave the save", () => {
  const same = { kind: "index-same", page: "MSCI Europe" } as const;
  const differs = { kind: "index-differs", page: "S&P 500", own: "MSCI Europe" } as const;
  const year = usd.rows[0]?.year ?? expect.unreachable("the index's first year");
  const far = { kind: "years-far", years: [{ year, fund: 35.71, index: 20.3 }] } as const;
  const here = { kind: "added-here", fund: { id: "custom-fund-a", name: "A" } } as const;
  it("saves on a match, an info line or another fund's page left unfilled", () => {
    expect(saveGateOf([same, { kind: "added-elsewhere", fund: { id: "b", name: "B" }, index: "MSCI World" }, { kind: "other-fund", name: null, isin: IE, own: LU }], false)).toEqual({ kind: "go" });
  });
  it("asks to confirm another index or years far from the index's, until confirmed", () => {
    expect(saveGateOf([differs], false)).toEqual({ kind: "confirm" });
    expect(saveGateOf([far], false)).toEqual({ kind: "confirm" });
    expect(saveGateOf([differs, far], true)).toEqual({ kind: "go" });
  });
  it("holds the save of a fund already on this index, confirmed or not", () => {
    expect(saveGateOf([differs, here], true)).toEqual({ kind: "held", fund: here.fund });
  });
});

describe("the cutoff for years far from the index (P-12)", () => {
  const record = (value: number | null): ParameterRecord => ({ id: "year-gap-warning", method_id: "P-12", rationale: "x", shown_as: "site parameter", value: { value, unit: "percentage_points", source: { url: "docs/parameters-rationale.md#year-gap-warning", title: "x", publisher: "site", strength: "secondary" }, checked: t, effective_from: t, effective_to: null, update_rule: "founder", state: "sourced", notes: "x" } });
  it("is its value in percentage points, or none while it is not set", () => {
    expect([yearGapCutoffOf(record(5)), yearGapCutoffOf(record(null))]).toEqual([5, null]);
  });
});
