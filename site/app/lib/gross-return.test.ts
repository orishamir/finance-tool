// F-133 (f): the index's gross return a person gives beside the net returns of a typed fund's gap, on an index they added with a region:
// what the panel holds a save for, what it saves, and how a saved fund reads back, an older one with none among them, and through the
// export file. The figures are the method's worked example (5 years, net 40%, gross 45%) and the form's own bounds (F-92 (a)).
import { describe, expect, it } from "vitest";
import { fundDraftOf, fundFromDraft, gapProblemOf, grossCounts, recordOfFund, validCustomFunds, type CustomFund, type FundDraft } from "./custom-entries";
import { readsGrossReturn } from "./index-region";
import { emptyState, readState } from "./state";
import { entered } from "./value";
import { invest } from "../copy";
import { asAnswered, withCent } from "./typed-fund-fixtures";

const t = "2026-12-05";
const base: FundDraft = { ...fundDraftOf(null, { buyAt: "europe-usd", country: "IE" }), name: "קרן", fixed: 0.12, payout: "accumulating", tracking: "physical", hedged: false, indexVersion: "net" };
const period = (gross: number | null, more: Partial<FundDraft["gapReturns"]> = {}): FundDraft => ({ ...base, gapForm: "returns", gapReturns: { fund: 41, index: 40, years: 5, gross, ...more } });
const rows = (r: FundDraft["gapRows"]): FundDraft => ({ ...base, gapForm: "years", gapRows: r });
const saved = (d: FundDraft): CustomFund => fundFromDraft(asAnswered(withCent(d)), "custom-fund-gross", "custom-eu", t);
/** A saved fund as the device or an export file gives it back: through JSON, then the state's own check. */
const readBack = (f: unknown): CustomFund => {
  const [one] = validCustomFunds([JSON.parse(JSON.stringify(f))]);
  if (!one || "incomplete" in one) throw new Error("the saved fund did not read back whole");
  return one;
};

describe("which index asks it", () => {
  const yieldOf = entered(2.88, "pct_per_year", t);
  it("an index the person added with a region whose dividends the engine reads; not one country, not one lacking its yield, not Israel", () => {
    for (const region of ["us", "europe", "world"] as const) expect(readsGrossReturn({ region, dividendYield: yieldOf }), region).toBe(true);
    expect(readsGrossReturn({ region: "country", country: "jp", dividendYield: yieldOf })).toBe(false);
    expect(readsGrossReturn({ region: "europe" })).toBe(false);
    expect(readsGrossReturn({ region: "israel", dividendYield: yieldOf })).toBe(false);
  });
  it("only beside a gap against the net version, as the person said it", () => {
    expect([grossCounts({ indexVersion: "net" }), grossCounts({ indexVersion: "unsure" }), grossCounts({ indexVersion: "gross" }), grossCounts({ indexVersion: null })]).toEqual([true, false, false, false]);
  });
});

describe("what holds a save", () => {
  it("a gross return below the net one over the same years, over a period or in a year", () => {
    expect(gapProblemOf(period(39.9), t)).toBe("gross-below");
    expect(gapProblemOf(rows([{ year: 2024, fund: 9, index: 9.4, gross: 9.3 }]), t)).toBe("gross-below");
    expect(gapProblemOf(period(40), t)).toBeNull();
    expect(gapProblemOf(period(45), t)).toBeNull();
  });
  it("a gross return in some years and not others, and one typed beside returns not wholly typed", () => {
    expect(gapProblemOf(rows([{ year: 2024, fund: 9, index: 9.4, gross: 10 }, { year: 2025, fund: 5, index: 5.3, gross: null }]), t)).toBe("gross-partial");
    expect(gapProblemOf(period(45, { fund: null, index: null, years: null }), t)).toBe("partial");
    expect(gapProblemOf(rows([{ year: null, fund: null, index: null, gross: 10 }]), t)).toBe("partial");
  });
  it("nothing where it does not count: against a version not said net, a gross return is not read", () => {
    expect(gapProblemOf({ ...period(39), indexVersion: "unsure" }, t)).toBeNull();
    expect(gapProblemOf({ ...rows([{ year: 2024, fund: 9, index: 9.4, gross: 10 }, { year: 2025, fund: 5, index: 5.3, gross: null }]), indexVersion: "gross" }, t)).toBeNull();
  });
});

describe("what is saved, and how it reads back", () => {
  const f = invest.customEntries.fields;
  it("over a period: the gross return beside the returns, read back as saved, and its record's deduction the method's 0.753 a year, worked out from what was typed", () => {
    const s = saved(period(45));
    const back = readBack(s);
    expect(back.gap).toEqual(s.gap);
    expect(fundDraftOf(back).gapReturns).toEqual({ fund: 41, index: 40, years: 5, gross: 45 });
    const d = recordOfFund(back, "USD").entered_tracking?.deduction;
    expect(Number(d?.value)).toBeCloseTo(0.753, 3);
    expect(Object.keys((d?.computed_from?.inputs ?? {}) as object).sort()).toEqual([f.gapGross, f.gapIndex, f.gapYears].sort());
  });
  it("year by year: on every row, read back as saved; with a gross return in some rows only, none is kept", () => {
    const s = saved(rows([{ year: 2024, fund: 9, index: 9.4, gross: 10.1 }, { year: 2025, fund: 5, index: 5.3, gross: 5.9 }]));
    expect(readBack(s).gap).toEqual(s.gap);
    expect(Number(recordOfFund(s, "USD").entered_tracking?.deduction?.value)).toBeCloseTo(0.65, 9);
    if (s.gap?.kind !== "years") throw new Error("not saved by years");
    const [first, second] = s.gap.rows;
    if (!first || !second) throw new Error("two rows");
    const some = { ...s, gap: { kind: "years", rows: [first, { ...second, gross: undefined }] } };
    const read = readBack(some);
    if (read.gap?.kind !== "years") throw new Error("not read by years");
    expect(read.gap.rows.every((r) => r.gross === undefined)).toBe(true);
    expect(recordOfFund(read, "USD").entered_tracking?.deduction).toBeUndefined();
  });
  it("a gross return saved below the net one is not read, and the gap stands without it", () => {
    const s = saved(period(45));
    if (s.gap?.kind !== "returns" || !s.gap.gross) throw new Error("not saved over a period");
    const low = { ...s, gap: { ...s.gap, gross: { ...s.gap.gross, value: 39 } } };
    const read = readBack(low);
    expect(read.gap).toEqual({ kind: "returns", fund: s.gap.fund, index: s.gap.index, years: s.gap.years });
  });
  it("a fund saved before the question has none, and reads as it did: its record carries no deduction", () => {
    const s = saved(period(null));
    expect(s.gap).toEqual({ kind: "returns", fund: expect.anything(), index: expect.anything(), years: expect.anything() });
    expect(readBack(s)).toEqual(s);
    expect(recordOfFund(s, "USD").entered_tracking).not.toHaveProperty("deduction");
  });
  it("against a version not said net it is not saved, and a tracking difference carries none", () => {
    expect(saved({ ...period(45), indexVersion: "unsure" }).gap).not.toHaveProperty("gross");
    const difference = saved({ ...base, gapForm: "difference", gap: 0.2, gapReturns: { fund: 41, index: 40, years: 5, gross: 45 } });
    expect(difference.gap).toEqual({ kind: "difference", value: expect.anything() });
    expect(recordOfFund(difference, "USD").entered_tracking).not.toHaveProperty("deduction");
  });
  it("the export file carries it: a saved state read back as an imported file of version 3 keeps the gross return", () => {
    const s = saved(period(45));
    const file = JSON.parse(JSON.stringify({ ...emptyState(), customFunds: [s] }));
    const r = readState(file, 3);
    if (!r.ok) throw new Error("the state did not read");
    expect(r.state.customFunds?.[0]).toEqual(s);
  });
});
