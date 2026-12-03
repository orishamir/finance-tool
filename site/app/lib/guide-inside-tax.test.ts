// A-11 by F-107 and F-133 on the guides: a fund the method counts the tax inside for runs on it as the indices page runs it (`fundOf`),
// with F-133 (b)'s A-07 from its years against a net index, and the terms block shows the inside tax and that A-07 as the indices page's
// sheets do. Over the live data: each figure is held to the formula worked from the record's own years and the rule's own rate.
import { describe, expect, it } from "vitest";
import { comparedYears, tieThreshold, dividendsOf, gapFromNet, gapListOf, netDeduction, shortfallBeyondFees, sumFees, usDividendsOf } from "@finance-tool/engine";
import type { FundRecord } from "@finance-tool/schema";
import { invest as investCopy } from "../copy";
import { loadFees, loadParameters, loadProducts, loadRules, today } from "./data.server";
import { runTimeline } from "./engine";
import { buildInstrumentTerms, loadExposures, loadFunds } from "./instruments.server";
import type { SiteValue } from "./value";

const BRK = "brokerage-account";
const runDate = today();
const rules = loadRules();
const funds = loadFunds();
function need<T>(v: T | null | undefined, what: string): T {
  if (v === null || v === undefined) throw new Error(`missing: ${what}`);
  return v;
}
const record = need(loadProducts().find((w) => w.id === BRK), "the brokerage account's record");
const p05 = need(loadParameters().find((p) => p.method_id === "P-05"), "P-05");

/** The guide's terms and its run for a fund in the brokerage account, on Leumi's tariff, as P-05 names it. */
function guideRun(rec: FundRecord) {
  const built = buildInstrumentTerms(BRK, "securities", { fund: rec.id, tariff: "leumi" }, { fees: loadFees(), funds, deposits: [], rules, today: runDate });
  if (!("terms" in built)) throw new Error(built.missing.join("; "));
  const run = runTimeline({ record, p05, terms: built.terms, feeValues: built.feeValues, rules: Object.values(rules), runDate, tieThreshold: tieThreshold(loadParameters()) }, { entered: {}, age: null });
  if (run.kind !== "ok") throw new Error(`the guide's run of ${rec.id} stops`);
  return { ...built, last: need(run.years.at(-1), "the run's last year") };
}

/** F-133's D on a fund's index: the net rule's US rate on the index's US part. */
function workedDeduction(rec: FundRecord): number {
  const exposure = need(loadExposures().find((e) => e.id === rec.exposure_id), `${rec.id}'s index`);
  const netRule = need(dividendsOf(exposure).netRule, `${exposure.id}'s net rule`);
  const us = need(usDividendsOf(exposure), `${exposure.id}'s US part`);
  const tau = need(rules[netRule]?.figures?.us as { value: number } | undefined, `${netRule}'s US rate`).value / 100;
  return netDeduction([{ rate: tau, ...us }]);
}

/** F-133 (b) worked from the record: its shortfall beyond the fees charged against the net index, and that index's deduction on its US part. */
function workedGap(rec: FundRecord, w: number): { s: number; D: number; a07: number; years: number[] } {
  const D = workedDeduction(rec);
  const list = gapListOf(rec, { id: rec.exposure_id }, funds.filter((f) => f.exposure_id === rec.exposure_id));
  const years = need(comparedYears(rec.tracking_record, list), `${rec.id}'s years`);
  const s = need(shortfallBeyondFees(years, sumFees(rec)), `${rec.id}'s shortfall`);
  return { s, D, a07: gapFromNet(s, D, w), years: years.map((y) => y.year) };
}

/** The index provider its net rule's record names (D30: a figure resting on an institution's rule names it): S&P Dow Jones Indices, MSCI. */
function providerOf(rec: FundRecord): string {
  const exposure = need(loadExposures().find((e) => e.id === rec.exposure_id), `${rec.id}'s index`);
  const rule = need(rules[need(dividendsOf(exposure).netRule, `${exposure.id}'s net rule`)], "the net rule's record");
  expect(rule.scope).toBe("institution");
  return need(rule.scope_institutions?.[0]?.name_he, "the net rule's institution");
}

const fund = (id: string) => need(funds.find((f) => f.id === id), `fund ${id}`);

describe("the tax inside a fund on the guides (A-11, F-107, F-133)", () => {
  it("charges a swap fund with years against a net index F-133 (b)'s A-07, and shows it with the net index's deduction among its inputs", () => {
    // MTF's MSCI World swap fund: years against MSCI's net index, w = 0
    const rec = fund("5122569");
    const { D, a07, years } = workedGap(rec, 0);
    const { terms, feeValues, feeLabels, last } = guideRun(rec);
    expect(terms.fund?.drag?.insideTax?.basis).toEqual({ kind: "none" });
    expect(last.detail.trackingGap).toBeCloseTo(a07, 12);
    expect(last.detail.insideTax).toBe(0);
    const shown = need(feeValues.fundReportGap, "the terms block's A-07");
    expect(shown.computed_from?.formula).toBe("F-133");
    expect(Number(shown.value)).toBeCloseTo(a07 * 100, 3);
    // its row is under the figure's own label, with the years it rests on, and its sentences name MSCI, whose rule sets D (TXF-59, D30)
    expect(feeLabels.fundReportGap).toBe(investCopy.pair.fundInputs.beyond(years, rec.domicile === "IL"));
    expect(shown.about).toBe(investCopy.pair.fundInputs.beyondNetAbout(years, providerOf(rec), true));
    const inputs = (shown.computed_from?.inputs ?? {}) as Record<string, SiteValue>;
    const deduction = need(inputs[investCopy.pair.fundInputs.netDeduction], "the net index's deduction");
    expect(Number(deduction.value)).toBeCloseTo(D * 100, 6);
    expect(deduction.about).toContain(providerOf(rec));
    // a swap fund's years carry what it bore: no inside tax of its own is shown
    expect(feeValues.fundInsideTax).toBeUndefined();
  });

  it("charges the guides' own fund (P-05's S&P 500 swap fund) F-133 (b)'s A-07 against S&P's net index, and shows it in sentences that name S&P Dow Jones Indices (ETF-126, D30)", () => {
    const rec = fund(need(p05.instruments?.[BRK]?.fund, "P-05's fund for the brokerage account"));
    const { feeValues, feeLabels, last } = guideRun(rec);
    const { a07, years } = workedGap(rec, 0);
    expect(last.detail.trackingGap).toBeCloseTo(a07, 12);
    const shown = need(feeValues.fundReportGap, "the terms block's A-07");
    expect(shown.computed_from?.formula).toBe("F-133");
    expect(Number(shown.value)).toBeCloseTo(a07 * 100, 3);
    expect(feeLabels.fundReportGap).toBe(investCopy.pair.fundInputs.beyond(years, rec.domicile === "IL"));
    expect(providerOf(rec)).toBe("S&P Dow Jones Indices");
    expect(shown.about).toContain("S&P Dow Jones Indices");
    const inputs = (shown.computed_from?.inputs ?? {}) as Record<string, SiteValue>;
    expect(need(inputs[investCopy.pair.fundInputs.netDeduction], "D").about).toContain("S&P Dow Jones Indices");
    // the table's generic word for a published 12-month gap is not the row's
    expect(feeValues.fundTracking).toBeUndefined();
  });

  it("raises the A-07 of a fund that fell short of the net index by D (Harel's 5127527, w = 0): the run charges s + D, and the terms block shows it", () => {
    const rec = fund("5127527");
    const { feeValues, last } = guideRun(rec);
    const { s, D } = workedGap(rec, 0);
    expect(s).toBeGreaterThan(0);
    expect(last.detail.trackingGap).toBeCloseTo(s + D, 12);
    expect(Number(need(feeValues.fundReportGap, "the terms block's A-07").value)).toBeCloseTo((s + D) * 100, 2);
  });

  it("charges a swap fund with no years the net index's deduction as its inside tax, shown as the indices page shows it", () => {
    // MTF's MSCI World swap fund whose report names MSCI's net index its tracking asset and prints no full year (F-133 (a))
    const rec = fund("5140165");
    const { feeValues, last } = guideRun(rec);
    const D = workedDeduction(rec);
    expect(last.detail.insideTax).toBeCloseTo(D, 12);
    const shown = need(feeValues.fundInsideTax, "the terms block's inside tax");
    expect(shown.computed_from?.formula).toBe("F-133");
    expect(Number(shown.value)).toBeCloseTo(D * 100, 3);
    expect(shown.about).toBe(investCopy.pair.fundInputs.insideTaxNetAbout(providerOf(rec)));
  });
});
