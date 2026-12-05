// F-107 and F-133: the tax a fund bears on what it receives from its index (A-11), a net index's deduction, and a fund's gap measured from
// that net index. Pure arithmetic; `variants/inside-tax.ts` decides which applies and reads the rates from the rules.
import { gapOverPeriod, gapToIndex } from "./fund-gap.ts";

/** One part of an index at one rate: the rate on its dividends, their yield and the part's share of the index, all fractions. */
export interface RatedPart {
  readonly rate: number;
  readonly yield: number;
  readonly weight: number;
}

const weighted = (parts: readonly RatedPart[]): number => parts.reduce((a, p) => a + p.rate * p.yield * p.weight, 0);

/**
 * F-107 The tax a fund bears on what it receives from its index (A-11): `w = Σ_p ρ_p y_p s_p`, over the parts of the index the site holds,
 * each at the fund's rate on that part's dividends. A fraction of the fund a year.
 */
export function heldDividendTax(parts: readonly RatedPart[]): number {
  return weighted(parts);
}

/**
 * F-133 A net index's deduction, and a fund's gap measured from it: `D = Σ_p τ_p y_p s_p`, each part at the rate the index's provider
 * deducts from it. A fraction of the fund a year.
 */
export function netDeduction(parts: readonly RatedPart[]): number {
  return weighted(parts);
}

/**
 * F-133 (b) A fund's years, or the gap entered for a fund the person typed, against a net index whose deduction is known: its whole cost
 * beyond its fees, the fund's tax and gap together as one figure, `max(0, s + D)`, with `s` F-92 (b)'s mean shortfall beyond the fees
 * charged, before its floor, and `D` the index's deduction. Whatever the fund bore on its dividends is in its years, so no tax of its own is
 * counted beside it. Fractions a year.
 */
export function gapFromNet(shortfall: number, deduction: number): number {
  return Math.max(0, shortfall + deduction);
}

/**
 * F-133 (f) What a net index took off in the years of a fund's gap, from the index's own returns: over one period of `n` years, its gross
 * and net cumulative returns, percent, each taken to the yearly rate it compounds to, gross less net (`gapOverPeriod`'s arithmetic, F-92
 * (a)): `D = ((1 + R_g/100)^(1/n) − (1 + T/100)^(1/n)) × 100`, percent a year. Null for a period of no length.
 */
export function deductionOverPeriod(grossPct: number, netPct: number, years: number): number | null {
  return gapOverPeriod(grossPct, netPct, years);
}

/** One calendar year of an index's own table: its gross return and its net return that year, percent. */
export interface GrossNetYear {
  readonly year: number;
  readonly gross_pct: number;
  readonly net_pct: number;
}

/** F-133 (f) year by year: the mean over the years typed of the gross return less the net one (`gapToIndex`'s mean), percent a year. Null with no year. */
export function deductionOverYears(years: readonly GrossNetYear[]): number | null {
  return gapToIndex(years.map((y) => ({ year: y.year, fund_pct: y.gross_pct, tracking_pct: y.net_pct })));
}
