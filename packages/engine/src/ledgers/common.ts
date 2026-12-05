// Pieces every ledger shares: the taxpayer profile, the exit-year tax on "maximum rate" income (F-40 with
// F-42 and F-43), the cash between orders of a run that buys by amount (F-12), and assembling the result.
import { pointsFloor, pointsUnused } from "../formulas/deposit-side.ts";
import { bracketTaxOnTopSlice, surtax } from "../formulas/exit-tax.ts";
import { buyWithCash, type Commission, type TradeTerms } from "../formulas/fees.ts";
import { lastMonthOfTaxYear, taxYearOf } from "../formulas/time.ts";
import { BlockedError, type RuleBook } from "../resolver.ts";
import { emptyFees, flagKey, type AccountFlag, type CreditPoints, type FeeType, type Flag, type FlagForm, type FundStatement, type MonthPoint, type Outcome, type PointsTax, type RunContext, type RunResult } from "../result.ts";
import { assertNever } from "@finance-tool/schema";

/** The taxpayer inputs (A-12 to A-14). */
export interface Profile {
  /** A-12: age at the start, in whole years. Needed only for the age-60 rules (F-42). */
  readonly ageAtStart?: number;
  /** A-12: gross yearly income of the person (and spouse, for TXI-20). Unknown means TXI-20 is not applied. */
  readonly annualIncome?: number;
  /** A-13: other taxable income in the exit year, Y. Defaults to `annualIncome`, else 12 × the salary where a run has one, else 0 (`otherIncomeOf`). */
  readonly otherIncome?: number;
  /** Other capital-source income in the exit year (F-43). Default 0. */
  readonly otherCapitalIncome?: number;
  /** A-14: refund of over-withheld tax is claimed. Default true. */
  readonly refundClaimed?: boolean;
}

/**
 * A-13: the person's other taxable income in a year, `Y`: the income entered, else twelve months of `salary`, the monthly salary a run holds
 * (a study fund's employee), else 0. Every tax and every bound beside it reads `Y` here, so they read one income.
 */
export const otherIncomeOf = (p: Profile, salary = 0): number => p.otherIncome ?? p.annualIncome ?? 12 * salary;

/**
 * What a computation of a capital gain may count beside the price (TXS-06): the purchase commission in the cost, the sale's off the
 * consideration (form 1325 notes 3 and 5), and the custody (F-14) and the account's periodic fee (F-17) of the sale's tax year off the gain
 * (reg. 6(א)).
 */
export type GainItem = "purchase" | "sale" | "custody" | "account";

export const GAIN_ITEMS: readonly GainItem[] = ["purchase", "sale", "custody", "account"];

/**
 * Who computes the capital gains tax on a sale in the account, which decides what its gain counts (method F-09, G-20). `self`: the person,
 * in the annual return, where no Israeli tax is withheld (form 1325 and reg. 6(א), TXS-06), counting every item. `withholder`: a bank or TASE
 * member withholding it (TXS-05), counting each item its own documents say it counts, with the rules that record them (`counts`, TXS-47), and
 * no item they do not say, the cautious reading of TXS open question 12 (guidelines/research.md step 6).
 */
export type GainTax =
  | { readonly by: "self" }
  | {
      readonly by: "withholder";
      readonly counts: Partial<Readonly<Record<GainItem, readonly string[]>>>;
      /**
       * Whether the house's documents were read for what its computation counts (its record's `gain_tax.searched_in`), so an item they do
       * not name was not found there; absent, they were not read (an account typed by hand, or a house whose record names no search).
       */
      readonly read?: boolean;
    };

/** A house that withholds and whose documents confirm no item in the gain: every run whose house is not known is run so. */
export const WITHHELD_NOTHING_CONFIRMED: GainTax = { by: "withholder", counts: {} };

/** The gain's computation of a run that names none: the person's own where the account is at a foreign broker, else a withholder's that confirms nothing. */
export const gainTaxOf = (given: GainTax | undefined, broker?: "israeli" | "foreign"): GainTax => given ?? (broker === "foreign" ? { by: "self" } : WITHHELD_NOTHING_CONFIRMED);

/** F-09: whether a computation counts each item in the gain, and the rules a withholder's counting of each rests on (none for `self`, whose counting is TXS-06's). */
export type GainCounted = Readonly<Record<GainItem, boolean>> & { readonly rules: Partial<Readonly<Record<GainItem, readonly string[]>>>; readonly read: boolean };

/** Every item counted, as the person's own computation counts them (TXS-06). */
export const ALL_COUNTED: GainCounted = { purchase: true, sale: true, custody: true, account: true, rules: {}, read: true };

/** F-09: what a computation counts in the gain. */
export function gainCounted(g: GainTax): GainCounted {
  switch (g.by) {
    case "self":
      return ALL_COUNTED;
    case "withholder":
      return { purchase: g.counts.purchase !== undefined, sale: g.counts.sale !== undefined, custody: g.counts.custody !== undefined, account: g.counts.account !== undefined, rules: g.counts, read: g.read === true };
    default:
      return assertNever(g);
  }
}

/**
 * F-09, method §13: the rules a withholder's counting rests on, of each item that went into the gain (`entered`), read and taken on the exit's
 * book, so a figure resting on a house's own words carries that rule's strength (an institution's, TXS-47).
 */
export function takeCounted(book: RuleBook, counted: GainCounted, entered: Partial<Readonly<Record<GainItem, boolean>>>): void {
  for (const item of GAIN_ITEMS) {
    if (!counted[item] || !entered[item]) continue;
    for (const id of counted.rules[item] ?? []) {
      book.cite(id);
      book.took(id);
    }
  }
}

/**
 * G-20: the rules a computation made on a book of its own read (the same run with every item counted), looked at on the run's `book`, so the
 * rules a run lists hold every rule it reads and a bundle built from them can run it again (method §13).
 */
export function lookedAt(book: RuleBook, used: readonly { readonly id: string }[]): void {
  for (const u of used) book.peek.cite(u.id);
}

/**
 * G-20: how much more the run could leave had the computation counted every item it leaves out: `lower`, the tax as computed less the tax
 * with every item counted, surtax and the age-60 brackets included (nominal, at the exit). Raised as G-20, in today's shekels (`÷ I_T`, then
 * rounded to the agora, so the rounding of two computations raises nothing), where it is above 0. The caller tests it first against P-01 of
 * what is left with the run's other bounds on the same figure (`boundsRaised`): a smaller doubt changes no choice (method §13).
 */
export function flagLeftOut(tally: Tally, a: { readonly lower: number; readonly indexAtExit: number; readonly exitMonth: number; readonly read: boolean }): void {
  const amount = Math.round((a.lower / a.indexAtExit) * 100) / 100;
  if (!(amount > 0)) return;
  // the words say the site did not check where the house's documents were not read for it (`GainTax.read`)
  // the commissions the tax leaves out are the account's own
  tally.accountFlag("G-20", a.exitMonth, {}, amount, a.read ? undefined : "unread");
}

/**
 * Method G-23: how far apart two grosses of one tax year found by F-30 may be and still be one deposit (`equalNetOutlay` reads a linear
 * piece off its two end points, so two reliefs equal up to the order of their sums give grosses a small fraction of this apart). A run whose
 * every year buys the same deposit at the floor of credit points as without it leaves the same, and is not made again: what it would leave
 * less, a millionth of a shekel a year grown to the exit, stays below `ROUNDING`.
 */
export const SAME_GROSS = 1e-6;

/**
 * A noise floor, half an agora nominal at the exit: two runs or two tax computations in full-precision arithmetic that differ only by how
 * their sums were ordered leave a difference of a fraction of an agora, which is no bound on anything.
 */
const ROUNDING = 0.005;

/**
 * Method §13, P-01: whether a flag that bounds how much more a run could leave, alone on its figure, is raised: where its bound `own`,
 * nominal at the exit, is at least half an agora and at least P-01's tie threshold of the figure it sits on, `left` (`ctx.tieThreshold`).
 */
export function reachesTie(ctx: Pick<RunContext, "tieThreshold">, own: number, left: number): boolean {
  return own >= ROUNDING && own >= (ctx.tieThreshold ?? 0) * Math.max(0, left);
}

/**
 * Method §13, P-01: which of the bounds on one figure that push the same way are raised (G-20, G-23's tax side, G-32 and G-39 each bound how
 * much lower a tax could be, so how much more the run leaves). `bounds` holds each, nominal at the exit; `left` is the figure; `tax` the tax
 * the bounds lower, the run's whole tax. A bound is raised where it is at least half an agora and either reaches P-01's tie threshold of
 * `left` alone, or is below it and reaches it added to the other bounds below it: two doubts each too small to change a choice may change
 * one together, and a bound that reaches it alone is raised anyway, so a small doubt does not ride on it. The sum is never more than `tax`:
 * a tax cannot fall by more than itself.
 */
export function boundsRaised<K extends string>(ctx: Pick<RunContext, "tieThreshold">, bounds: Readonly<Record<K, number>>, left: number, tax: number): Readonly<Record<K, boolean>> {
  const tie = (ctx.tieThreshold ?? 0) * Math.max(0, left);
  const keys = Object.keys(bounds) as K[];
  const below = keys.reduce((sum, k) => (bounds[k] >= ROUNDING && bounds[k] < tie ? sum + bounds[k] : sum), 0);
  const together = Math.min(below, Math.max(0, tax)) >= tie;
  return Object.fromEntries(keys.map((k) => [k, bounds[k] >= ROUNDING && (bounds[k] >= tie || together)])) as Readonly<Record<K, boolean>>;
}

/**
 * Method G-23, the tax side: the income a tax the run charges sits beside in the person's computation, and the schedule that computation
 * taxes it at, as the run's own tax reads them: the points the tax on that income leaves unused are what can come off the run's tax
 * (`pointsUnused`, TXG-05). Every tax of a run names it through `taxedBeside`, so a bound and its tax read one income.
 */
export interface TaxedBeside {
  readonly income: number;
  /** The person's income from personal effort under 60 (TXG-02), or all of it from 60 (TXG-04). */
  readonly schedule: "TXG-02" | "TXG-04";
}

/**
 * The income beside a tax of month `month` and its schedule (`TaxedBeside`): `income`, the one the tax itself reads, the person's other
 * income `Y` (A-12, A-13, `otherIncomeOf`; a ledger with a salary passes it) unless the tax reads another (F-52's twelve months of salary); at the
 * personal-effort brackets (TXG-02), or from the year the person reaches 60 at TXG-04's, as F-42 stacks a "maximum rate" income on it.
 * `sixty` false for a tax that reads TXG-02 at any age (F-52).
 */
export function taxedBeside(book: RuleBook, profile: Profile, month: number, firstMonth = 1, income = otherIncomeOf(profile), sixty = true): TaxedBeside {
  return { income, schedule: sixty && reachesSixty(book, profile, month, firstMonth) ? "TXG-04" : "TXG-02" };
}

/**
 * Method G-23, the tax side, over taxes that may be several runs' of one person (`RunResult.creditPoints`): the points come off the person's
 * whole tax of a year once, so each tax year gives the year's taxes together, at most the fewest points any of them leaves unused that year,
 * `min(Σ T_y, min U_y)`, summed at face, nominal. A lower tax during the run would also have earned until the exit, which the sum leaves out.
 */
export function pointsUnusedTogether(taxes: readonly PointsTax[]): number {
  const byYear = new Map<number, { readonly tax: number; readonly unused: number }>();
  for (const t of taxes) {
    const seen = byYear.get(t.year);
    byYear.set(t.year, seen ? { tax: seen.tax + t.tax, unused: Math.min(seen.unused, t.unused) } : { tax: t.tax, unused: t.unused });
  }
  let bound = 0;
  for (const y of byYear.values()) bound += Math.min(Math.max(0, y.tax), y.unused);
  return bound;
}

/**
 * Method G-23 on a figure that adds what several runs leave, nominal at the exit, `left` (§13: a mark is tested against the figure it sits
 * on): G-23 on the relief where the runs made again at the floor of credit points leave together at least P-01 of it less
 * (`CreditPoints.floor`), and in its tax wording where the points the person's income leaves unused could lower the runs' taxes together
 * by that much (`pointsUnusedTogether`, each year's points shared by the runs). For runs that bound no other doubt on what they leave
 * (provident and pension runs): the flags of one run are its own (`Tally`).
 */
export function creditPointsOnSum(runs: readonly Pick<RunResult, "nominal" | "creditPoints">[], ctx: Pick<RunContext, "tieThreshold">, left = runs.reduce((a, r) => a + r.nominal, 0)): readonly Flag[] {
  const fall = runs.reduce((a, r) => a + (r.creditPoints?.floor ? r.nominal - r.creditPoints.floor.nominal : 0), 0);
  const unused = pointsUnusedTogether(runs.flatMap((r) => r.creditPoints?.taxes ?? []));
  return [...(reachesTie(ctx, fall, left) ? [{ code: "G-23" }, ...floorReadingsOf(runs)] : []), ...(reachesTie(ctx, unused, left) ? [{ code: "G-23", form: "tax" as const }] : [])];
}

/**
 * Method G-23 on a figure of the relief itself, the tax back on the runs' deposits in today's money (`detail.reliefToday`, §13: a mark is
 * tested against the figure it sits on): G-23 where the runs made again at the floor of credit points get at least P-01 of it less back.
 */
export function creditPointsOnRelief(runs: readonly Pick<RunResult, "detail" | "creditPoints">[], ctx: Pick<RunContext, "tieThreshold">): readonly Flag[] {
  const relief = runs.reduce((a, r) => a + (r.detail.reliefToday ?? 0), 0);
  const fall = runs.reduce((a, r) => a + (r.creditPoints?.floor ? (r.detail.reliefToday ?? 0) - (r.creditPoints.floor.detail.reliefToday ?? 0) : 0), 0);
  return reachesTie(ctx, fall, relief) ? [{ code: "G-23" }, ...floorReadingsOf(runs)] : [];
}

/** The readings the runs at the floor rest on and their own runs do not (`CreditPoints.floor`), each once, in its floor wording. */
function floorReadingsOf(runs: readonly Pick<RunResult, "creditPoints">[]): readonly Flag[] {
  return [...new Map(runs.flatMap((r) => r.creditPoints?.floor?.readings ?? []).map((f) => [flagKey(f), f])).values()];
}

/**
 * Flags without G-23 in either wording and the readings only a run at the floor rests on, which carry their floor wording
 * (`ReliefReading.atFloor`) and are raised only with G-23, for a figure that tests G-23 against itself (`creditPointsOnSum`). A reading a
 * run's own relief rests on keeps its own wording, and stays, whichever run of the figure raised it.
 */
export function withoutCreditPoints<F extends Pick<Flag, "code" | "form">>(flags: readonly F[]): readonly F[] {
  return flags.filter((f) => f.code !== "G-23" && f.form !== "floor");
}

/** Records on the run's book that the person's income changed a figure (`RunResult.profileUsed`), where the profile holds one. */
function incomeUsed(book: RuleBook, p: Profile): void {
  if (otherIncomeOf(p) > 0) book.profile("income");
}

/**
 * Records that the age-60 brackets (F-42) lowered a tax below the flat rate: the run rests on the age, which brought them in, and on the
 * income, above which the slice starts, and the rules that bring them in (`took`, on the book given: the book of the tax year whose
 * brackets were read, `inYear`) changed the number. Brackets that give the flat rate (an income above the 20% band, a gain of nothing,
 * A-14 off) change nothing, and are not recorded.
 */
export function sixtyLowered(book: RuleBook, profile: Profile, tax: number, flat: number, rules: readonly string[]): void {
  if (tax >= flat - 1e-9) return;
  book.profile("age");
  incomeUsed(book, profile);
  for (const id of rules) book.took(id);
}

/**
 * Whether the person reaches the age-60 rules' age (TXG-04) in the tax year containing month m. The age is looked at (`peek`) whether or not
 * the profile holds an age: the caller takes TXG-04 where its brackets change a tax.
 */
export function reachesSixty(book: RuleBook, profile: Profile, month: number, firstMonth = 1): boolean {
  return reachesAgeInYear(profile, month, book.peek.amount("TXG-04", "age"), firstMonth);
}

/** Whether the person reaches the age in the tax year containing month m (TXG-04: "reached 60 in the tax year"). */
function reachesAgeInYear(profile: Profile, month: number, age: number, firstMonth = 1): boolean {
  if (profile.ageAtStart === undefined) return false;
  // Whole years at the start, birthday unknown: the age at the end of that tax year is at least this.
  return profile.ageAtStart + Math.floor(lastMonthOfTaxYear(month, firstMonth) / 12) >= age;
}

/**
 * F-42 for "maximum rate" income in one tax year: the tax at the person's brackets on the slice above Y,
 * each part capped at ρ (TXG-04, TXG-07), when the person is 60 or over that year; else ρ × income.
 * With A-14 off the flat withholding is final. `atBrackets` says whether the brackets were used.
 */
export function maxRateTax(book: RuleBook, profile: Profile, month: number, income: number, rate: number, firstMonth = 1) {
  const withheld = rate * Math.max(0, income);
  if (!reachesSixty(book, profile, month, firstMonth)) return { tax: withheld, withheld, atBrackets: false };
  book.peek.cite("TXS-23");
  book.peek.cite("TXG-07");
  // F-119: the brackets of the tax year the income falls in
  const ofYear = book.inYear(taxYearOf(month, firstMonth));
  const brackets = bracketTaxOnTopSlice(otherIncomeOf(profile), Math.max(0, income), ofYear.peek.brackets("TXG-04", "brackets"), rate);
  const tax = profile.refundClaimed === false ? withheld : brackets;
  sixtyLowered(ofYear, profile, tax, withheld, ["TXG-04", "TXS-23", "TXG-07"]);
  return { tax, withheld, atBrackets: true };
}

/**
 * F-43 Surtax owed because of `income` in tax year `year` of the run's grid (`taxYearOf`), in which `alreadyThisYear` of special-rate
 * income from the same run has been received: the surtax on the total less the surtax on what came before, at that year's threshold (F-119).
 * TXG-09 and TXG-10 are looked at (`peek`) and taken on the year's book where the part the caller uses (`use`) is above 0: TXG-09 for the
 * general surtax, TXG-10 for the one on capital income. A threshold moved past its freeze (F-119) also went into the figure where the part
 * is 0 at it but above 0 at the threshold as read for the run's own year, the frozen one: the moved threshold is what made it 0, so the rule
 * is taken then too.
 */
export function surtaxOn(book: RuleBook, profile: Profile, income: number, alreadyThisYear: number, year: number, markIncome = true, use: "both" | "general" | "onCapital" = "both") {
  const ofYear = book.inYear(year);
  const part = (reads: RuleBook["peek"]) => {
    const at = (x: number) =>
      surtax(
        otherIncomeOf(profile),
        x,
        profile.otherCapitalIncome ?? 0,
        { rate: reads.rate("TXG-09", "rate"), threshold: reads.amount("TXG-09", "threshold") },
        { rate: reads.rate("TXG-10", "rate"), threshold: reads.amount("TXG-10", "threshold") },
      );
    const before = at(Math.max(0, alreadyThisYear));
    const after = at(Math.max(0, alreadyThisYear) + Math.max(0, income));
    return { general: after.general - before.general, onCapital: after.onCapital - before.onCapital };
  };
  const { general, onCapital } = part(ofYear.peek);
  // a caller whose `profile` holds an income it made up (F-47's 12 × salary) says so with `markIncome` and records the person's own itself
  if (markIncome && general + onCapital > 0) incomeUsed(book, profile);
  const frozen = ofYear.taxYear === book.taxYear ? { general, onCapital } : part(book.peek);
  if (use !== "onCapital" && (general > 0 || frozen.general > 0)) ofYear.took("TXG-09");
  if (use !== "general" && (onCapital > 0 || frozen.onCapital > 0)) ofYear.took("TXG-10");
  return { general, onCapital };
}

/**
 * Exit tax on a capital gain at rate ρ (F-40), with the age-60 brackets for "maximum rate" items (F-42) and
 * the surtax on the exit year's total (F-43). `fixedRate` items (unlinked interest and bonds) keep their
 * rate at 60 (TXG-08 case (c); for sale gains TXG OQ10 is open, so no reduction is applied).
 * `settledByReturn` is true when part of the tax is settled through the annual return (G-21).
 */
export function exitTax(
  book: RuleBook,
  profile: Profile,
  exitMonth: number,
  taxableGain: number,
  rate: number,
  fixedRate = false,
  specialIncomeThisYear = 0,
  firstMonth = 1,
) {
  const flat = rate * Math.max(0, taxableGain);
  const m = fixedRate ? { tax: flat, withheld: flat, atBrackets: false } : maxRateTax(book, profile, exitMonth, taxableGain, rate, firstMonth);
  const s = surtaxOn(book, profile, taxableGain, specialIncomeThisYear, taxYearOf(exitMonth, firstMonth));
  return {
    tax: m.tax + s.general + s.onCapital,
    withheld: m.withheld,
    refund: m.withheld - m.tax,
    capitalGainsTax: m.tax,
    surtax: s.general,
    capitalSurtax: s.onCapital,
    settledByReturn: m.atBrackets || s.general + s.onCapital > 0,
  };
}

/** Surtax on special-rate income that falls during the holding period (F-43), one tax year at a time: `year` on the run's grid. */
export function yearlySurtax(book: RuleBook, profile: Profile, incomeInYear: number, year: number): number {
  const s = surtaxOn(book, profile, incomeInYear, 0, year);
  return s.general + s.onCapital;
}

/**
 * Runs the exit-tax step. If a rule it needs is open (a rule of strength open, an open question whose readings split, a method gap), the
 * tax is not charged and `outcome` lists the run, not ranked, on that rule, with the question or the gap where one stopped it. The run
 * then returns its value before the exit tax, and its notes on what came before the sale (G-07) stand. No figure reads that value as the
 * end value (`endValue` gives the rule instead): the provider workbench does not compare such a run (F-118 is not built), the timeline
 * stops on it, and the makam guide shows its tax and what is left as blocked, beside a line saying the tax is not computed.
 */
export function unlessBlocked<T>(step: () => T): { readonly value: T; readonly blocked?: undefined; readonly outcome?: undefined } | { readonly value?: undefined; readonly blocked: string; readonly outcome: Outcome } {
  try {
    return { value: step() };
  } catch (e) {
    if (e instanceof BlockedError) return { blocked: e.ruleId, outcome: { code: "listed-not-ranked", reason: e.ruleId, ...(e.question ? { question: e.question } : {}), ...(e.gap ? { gap: e.gap } : {}) } };
    throw e;
  }
}

/**
 * F-08 step 5, F-43: the sales a run makes during it to pay its fees and its yearly surtax, each a sale for tax (units oldest first, its gain
 * as any sale's, `saleGain`), and the tax of their year. Within a tax year the gains and losses of its sales are one base, less the year's
 * custody and account fees the computation counts, up to that base (TXS-06); its tax at `rate` is withheld at the sales as they are made
 * (TXS-05), each paying the tax its own gain adds, the year's gains and losses set against each other at the withholder (TXS-19, reg.
 * 9(א)(1)-(2)), the year as a whole (`owed`). A year whose sales end in a loss leaves it unused, carried nowhere (G-07), the cautious side:
 * TXS-18 would carry it only through returns the run does not assume. In the exit's year the sales' base joins the exit sale's, and what they
 * withheld comes off the exit's tax. A year whose sales drained the account before they paid its tax leaves the rest unpaid (`total.unpaid`,
 * half an agora or more), which the exit pays.
 */
export class SalesDuringRun {
  /** This tax year's sales: their gains (losses below 0), the fees the computation counts, what they withheld. */
  gains = 0;
  fees = 0;
  withheld = 0;
  /** Over the run: every sale's gain, what the fees took off the years' gains, the gains taxed at the sales, the losses no year used, the tax withheld. */
  readonly total = { gain: 0, deductedFees: 0, taxedAtSales: 0, lossUnused: 0, withheld: 0, unpaid: 0 };

  private readonly rate: () => number;

  constructor(rate: () => number) {
    this.rate = rate;
  }

  /** The year's tax on its sales with `g` more gain, less what its sales withheld so far. */
  owed(g: number): number {
    const base = this.gains + g - this.fees;
    // the rate is read only where there is a gain to tax: a base within rounding of 0 (a sale at par, at the index) has none
    return (base > 1e-9 ? this.rate() * base : 0) - this.withheld;
  }

  /**
   * The value to sell, at most `cap`, to pay `pay` and the tax the sale's own gain adds, `v = pay + owed(gain(v)) + more(gain(v))`, solved by
   * repeating it until it settles, as the makam's slice is (F-24); where the year's later fees take back tax withheld, the sale is that much
   * smaller. `gainOf` is the gain of selling `v` (`saleGain`); `more`, what else its gain adds to what it pays (a surtax sale's own surtax).
   */
  solve(pay: number, cap: number, gainOf: (v: number) => number, more: (g: number) => number = () => 0): { readonly value: number; readonly gain: number; readonly tax: number; readonly extra: number } {
    let v = pay;
    for (let k = 0; k < 60; k++) {
      const g = gainOf(v);
      const next = Math.min(cap, Math.max(0, pay + this.owed(g) + more(g)));
      if (Math.abs(next - v) <= 1e-12 * Math.max(1, v)) {
        v = next;
        break;
      }
      v = next;
    }
    const gain = gainOf(v);
    if (v < cap) {
      const extra = more(gain);
      return { value: v, gain, tax: v - pay - extra, extra };
    }
    // the whole holding sold and short of what the fee and the tax ask: its proceeds pay the year's tax first, never below 0, then what
    // `more` adds, then the fee; what the tax is still short of stays owed for the year (`closeYear`)
    const tax = Math.max(0, Math.min(this.owed(gain), v));
    const extra = Math.max(0, Math.min(more(gain), v - tax));
    return { value: v, gain, tax, extra };
  }

  /** Records a sale's gain and the tax it withheld. */
  record(gain: number, tax: number): void {
    this.gains += gain;
    this.withheld += tax;
    this.total.gain += gain;
    this.total.withheld += tax;
  }

  /** The year's loss on its sales, measured as a sale's (`saleGain`); under an agora it is none, as an exit's is. */
  loss(): number {
    const l = Math.max(0, -this.gains);
    return l < 0.005 ? 0 : l;
  }

  /** The year's base above its fees, which its tax and a year's surtax are on (F-43). */
  taxed(): number {
    return Math.max(0, this.gains - this.fees);
  }

  /** Closes a tax year with no exit sale: what its fees took, what was taxed, the loss it leaves unused (G-07), less `used` of it (TXI-17). */
  closeYear(used = 0): void {
    this.total.deductedFees += Math.min(this.fees, Math.max(0, this.gains));
    this.total.taxedAtSales += this.taxed();
    this.total.lossUnused += Math.max(0, this.loss() - used);
    // under half an agora is the arithmetic's noise on a year its sales paid in full, not tax left unpaid
    const unpaid = this.owed(0);
    if (unpaid >= ROUNDING) this.total.unpaid += unpaid;
    this.gains = this.fees = this.withheld = 0;
  }
}

/**
 * F-12 with F-24 and F-25: the account's cash between the orders of a run that buys by amount (makam, a government bond). An order's cash
 * is what it brings and what waits from earlier orders. An order its cash cannot pay is not placed (`buyWithCash`): its cash stays in the
 * account, earning nothing, joins the next order placed, pays the part of the account's monthly fee the holdings cannot (F-17, `pay`), and
 * at the horizon is part of what is left (`waiting`).
 */
export class OrderCash {
  private readonly line: Commission | undefined;
  private readonly terms: TradeTerms;
  private held = 0;

  constructor(line: Commission | undefined, terms: TradeTerms) {
    this.line = line;
    this.terms = terms;
  }

  /** One order with `cash` and what waits; a call with no cash places no order and leaves the waiting cash as it is. */
  buy(cash: number): { readonly trade: number; readonly commission: number } {
    if (!(cash > 0)) return { trade: 0, commission: 0 };
    const total = cash + this.held;
    const order = buyWithCash(total, this.line, this.terms);
    this.held = order.trade > 0 ? 0 : total;
    return order;
  }

  /** Pays up to `amount` out of the waiting cash and returns what it paid: never more than waits. */
  pay(amount: number): number {
    const paid = Math.min(this.held, Math.max(0, amount));
    this.held -= paid;
    return paid;
  }

  /** The cash of the orders not placed, waiting for the next one. */
  get waiting(): number {
    return this.held;
  }
}

/** Running totals a ledger keeps while it steps through the months. */
export class Tally {
  // oxlint-disable-next-line finance/mutable-field -- each fee line's running total, added to by every charge in the hot loop
  fees: Record<FeeType, number> = emptyFees();
  taxDuring = 0;
  paidIn = 0;
  // oxlint-disable-next-line finance/mutable-array -- the run's flags, raised as each month meets one; `result` hands them out at the end
  flags: Flag[] = [];
  // oxlint-disable-next-line finance/mutable-array -- the run's month-by-month series, a point added each month in the hot loop
  series: MonthPoint[] = [];
  // oxlint-disable-next-line finance/mutable-array -- the fund statements the run read, added as it reads each
  statements: FundStatement[] = [];

  /** F-91 on a run in whole units: each fee in units of the fund's total-return index at the time it was paid (`grow`), so `feesCarried` is what it would be worth at the exit. */
  // oxlint-disable-next-line finance/mutable-field -- each fee line's running total in index units, added to by every charge in the hot loop
  private carried: Record<FeeType, number> = emptyFees();
  private growth = 1;
  private grows = false;
  /** F-109 on a run in whole units: the waiting cash in units of the same index, entered at a month's start and left at its end (`waitFrom`, `waitTo`). */
  private waited = 0;
  private waits = false;
  /** F-128 on a run of a deal account: each of the deal's fees in units of the same index (`feeBy`), by its index in the deal. */
  // oxlint-disable-next-line finance/mutable-array -- added to in place by each charge of the deal's fee, in the hot loop
  private carriedBy: number[] = [];
  /** F-91: the tax on distributions the money each pot carries would have paid, nominal, as `tax_real` counts tax (`distributionTaxed`). */
  // oxlint-disable-next-line finance/mutable-field -- each fee line's tax on distributions, added to by every distribution in the hot loop
  private carriedTax: Record<FeeType, number> = emptyFees();
  private waitedTax = 0;
  // oxlint-disable-next-line finance/mutable-array -- added to in place by each distribution's tax, in the hot loop
  private carriedByTax: number[] = [];

  fee(type: FeeType, amount: number) {
    // nothing to add: a total that starts at 0 never becomes -0, so adding 0 leaves it as it is, and 0 over a growth that is a number other
    // than 0 is 0 (over 0 or NaN it is NaN, which is added as before). Most months charge several kinds of fee nothing.
    if (amount === 0 && this.growth !== 0 && this.growth === this.growth) return;
    this.fees[type] += amount;
    this.carried[type] += amount / this.growth;
  }

  /** F-128: a deal fee's part of a charge already added by its line (`fee`), carried as `fee` carries the line. */
  feeBy(i: number, amount: number) {
    if (amount === 0) return;
    this.carriedBy[i] = (this.carriedBy[i] ?? 0) + amount / this.growth;
  }

  /** The fund's total return in a month (its growth less its own costs, a distribution kept in): a ledger that calls it reports `feesCarried`. */
  grow(factor: number) {
    this.growth *= factor;
    this.grows = true;
  }

  /**
   * F-91: a month's distribution, taxed at `s` of what is held (its share of the holding × the tax on a shekel of it). The money each pot
   * carries, fees and the waiting cash, would have paid that tax, which a value before tax counts at face (`tax_real`), and kept the rest:
   * the tax is added to the pot as paid, and the return the pots grow at shrinks by it, so a pot is what the holder keeps of it plus the tax
   * it paid, as `B` counts it.
   */
  distributionTaxed(s: number) {
    if (s === 0) return;
    for (const k of Object.keys(this.carried) as FeeType[]) this.carriedTax[k] += this.carried[k] * this.growth * s;
    this.carriedBy.forEach((v, i) => {
      this.carriedByTax[i] = (this.carriedByTax[i] ?? 0) + v * this.growth * s;
    });
    this.waitedTax += this.waited * this.growth * s;
    this.grow(1 - s);
  }

  /** F-109: the cash waiting for a whole unit at a month's start, before the month's growth: what it would have become in the fund. */
  waitFrom(cash: number) {
    this.waited += cash / this.growth;
    this.waits = true;
  }

  /** F-109: the same cash at the month's end, after every share of the month (`grow`), as it joins the next order. */
  waitTo(cash: number) {
    this.waited -= cash / this.growth;
  }

  /** D84: a fund statement the run reads in place of a rule, carried on its result (`RunResult.statements`). */
  state(statement: FundStatement) {
    if (!this.statements.includes(statement)) this.statements.push(statement);
  }

  /**
   * Method G-23's tax side: each tax the run charged that credit points could lower, by tax year of its grid, nominal, with the income it
   * sits beside (`capitalTax`); the surtax and the tax withheld abroad are not among them.
   */
  // oxlint-disable-next-line finance/mutable-array -- each tax credit points could lower, added as the run charges it
  private readonly pointTaxes: { readonly year: number; readonly tax: number; readonly beside: TaxedBeside }[] = [];
  /** Method G-23's bounds the run carries (`RunResult.creditPoints`), once worked out (`pointsUnused`, `floorRun`). */
  private creditPoints: CreditPoints | undefined;

  /** Adds `amount` to the taxes credit points could lower (`pointTaxes`): the tax on capital income and interest, an exit's, F-47's or F-52's. */
  capitalTax(year: number, amount: number, beside: TaxedBeside) {
    if (amount === 0) return;
    this.pointTaxes.push({ year, tax: amount, beside });
  }

  /**
   * Method G-23, the tax side: what the credit points every resident has (`pointsFloor`, TXG-36 at TXG-05's value) that the year's income
   * tax on the income beside each tax leaves unused (`pointsUnused`, at that tax's schedule) could take off the run's taxes
   * (`pointsUnusedTogether`), nominal; the taxes with their points are kept for the result (`RunResult.creditPoints`). With the refund not
   * claimed (A-14 off) no return is filed and no point comes back: 0. The figures are looked at on `book` in every run that may charge such
   * a tax, so a page ships them whatever the plan, and taken nowhere: they decide only the flag (method §13).
   */
  pointsUnused(book: RuleBook, profile: Profile, taken: ReadonlyMap<number, number> = new Map()): number {
    pointsFloor(book);
    book.peek.brackets("TXG-02", "brackets");
    book.peek.brackets("TXG-04", "brackets");
    const taxes: PointsTax[] = this.pointTaxes.map(({ year, tax, beside }) => {
      const ofYear = book.inYear(year);
      const unused = profile.refundClaimed === false ? 0 : pointsUnused(ofYear.peek.brackets(beside.schedule, "brackets"), beside.income, pointsFloor(ofYear));
      return { year, tax, unused };
    });
    this.creditPoints = { ...this.creditPoints, taxes };
    // a year's tax is lowered once: what another bound takes off it (`taken`, G-20) comes off what the points can take off it (method §13)
    const less = [...taken].filter(([, v]) => v > 0).map(([year, v]) => ({ year, tax: -v, unused: Number.POSITIVE_INFINITY }));
    return pointsUnusedTogether([...taxes, ...less]);
  }

  /**
   * Method G-23, the relief side: the same run made with its relief at the floor of credit points, kept for the result (`CreditPoints.floor`),
   * with `readings`, the open readings its relief rests on that this run's does not, in their floor wording (`floorOnlyReadings`).
   */
  floorRun(run: Pick<RunResult, "nominal" | "detail">, readings: readonly Flag[] = []) {
    this.creditPoints = { taxes: this.creditPoints?.taxes ?? [], floor: { nominal: run.nominal, detail: run.detail, readings: [...readings] } };
  }

  /** The open readings the run at the floor rests on that this run does not (`CreditPoints.floor`): a G-23 its fall raises rests on them too. */
  floorReadings(): readonly Flag[] {
    return this.creditPoints?.floor?.readings ?? [];
  }

  /**
   * Raises a flag once (`flagKey`: G-23 once in each of its wordings); a later raise with a month gives it the earliest month any raise named (a raise with
   * none names no month).
   */
  flag(code: string, month?: number, amount?: number, form?: FlagForm) {
    const key = flagKey({ code, form });
    const i = this.flags.findIndex((f) => flagKey(f) === key);
    const seen = this.flags[i];
    if (seen === undefined) {
      this.flags.push({ code, ...(month === undefined ? {} : { month }), ...(amount === undefined ? {} : { amount }), ...(form === undefined ? {} : { form }) });
      return;
    }
    if (month !== undefined && (seen.month === undefined || month < seen.month)) this.flags[i] = { ...seen, month };
  }

  /** `flag`, for a flag that rests on the account rather than the fund, the plan or the law alone (`Flag.account`). */
  accountFlag(code: string, month: number | undefined, account: AccountFlag, amount?: number, form?: FlagForm) {
    this.flag(code, month, amount, form);
    const key = flagKey({ code, form });
    this.flags = this.flags.map((f) => (flagKey(f) === key ? { ...f, account } : f));
  }

  point(month: number, index: number, balance: number) {
    // every kind, added in the order `emptyFees` lists them (as a loop over the keys added them)
    const f = this.fees;
    const fees = 0 + f.deposit + f.balance + f.direct + f.trade + f.spread + f.custody + f.fixed + f.account + f.fund + f.fx + f.manager;
    const providerFees = f.trade + f.custody + f.fx + f.fixed + f.account;
    this.series.push({ month, index, paidIn: this.paidIn, balance, fees, providerFees, taxDuring: this.taxDuring });
  }

  result(
    book: RuleBook,
    r: {
      readonly exitMonth: number;
      readonly nominal: number;
      readonly index: readonly number[];
      readonly taxAtExit: number;
      readonly detail?: Readonly<Record<string, number>>;
      readonly outcome?: Outcome;
      readonly formulas: readonly string[];
    },
  ): RunResult {
    // G-36: an amount s.120ב moves read for a year after its freeze (F-119) is not exact (TXG open question 16); the run raises no flag
    // for it, and the site says nothing of it (method G-36)
    return {
      exitMonth: r.exitMonth,
      nominal: r.nominal,
      real: r.nominal / r.index[r.exitMonth]!,
      paidIn: this.paidIn,
      fees: this.fees,
      taxDuring: this.taxDuring,
      taxAtExit: r.taxAtExit,
      series: this.series,
      detail: r.detail ?? {},
      flags: this.flags,
      labels: book.labels(),
      outcome: r.outcome ?? { code: "eligible" },
      formulas: r.formulas,
      rules: book.used(),
      profileUsed: book.profileUsed(),
      ...(this.statements.length ? { statements: this.statements } : {}),
      ...(this.creditPoints ? { creditPoints: this.creditPoints } : {}),
      ...(this.grows ? { feesCarried: Object.fromEntries(Object.entries(this.carried).map(([k, v]) => [k, v * this.growth + this.carriedTax[k as FeeType]])) as Readonly<Record<FeeType, number>> } : {}),
      ...(this.grows && this.waits ? { waitingCarried: this.waited * this.growth + this.waitedTax } : {}),
      ...(this.carriedBy.length ? { feesCarriedBy: Array.from(this.carriedBy, (v, i) => (v ?? 0) * this.growth + (this.carriedByTax[i] ?? 0)) } : {}),
    };
  }
}
