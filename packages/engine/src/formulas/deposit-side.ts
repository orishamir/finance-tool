// docs/method.md §6: deposit-side tax effects under equal net outlay (B1). The person's outlay is net money;
// where a wrapper returns part of a deposit as tax relief, these formulas find the gross deposit whose net
// cost is the outlay. Every figure is read from the rule bundle by rule ID and tax year.
import type { Bracket, RuleBook } from "../resolver.ts";
import type { Flag, FlagForm } from "../result.ts";

/** Income tax on `income` by a schedule of bands (TXG-02 for personal-effort income). */
export function incomeTax(brackets: readonly Bracket[], income: number): number {
  let tax = 0;
  let lower = 0;
  for (const b of brackets) {
    const upper = b.upTo ?? Infinity;
    if (income > lower) tax += (Math.min(income, upper) - lower) * b.rate;
    lower = upper;
    if (income <= upper) break;
  }
  return tax;
}

/** The part of the person's tax a deduction of `deduction` from `income` saves: `tax(Y) − tax(Y − ded)`. */
export function deductionValue(brackets: readonly Bracket[], income: number, deduction: number): number {
  return incomeTax(brackets, income) - incomeTax(brackets, Math.max(0, income - deduction));
}

/**
 * The person's income tax for one tax year before the s.45A credit. It is what a s.47 deduction saves and what the
 * credit is worth at most: the credit takes the year's tax down to zero and no further, and the rest is lost (TXP-01,
 * the cautious reading of TXP OQ20). `on(taxable)` is the tax on a taxable income. `gap` names what the figure leaves
 * out: method G-23 when it is the tax at the brackets without the person's credit points, which the engine has no input
 * for, so it is an upper bound on the tax and a credit capped at it may be larger than the credit the person gets.
 */
export interface YearTax {
  readonly on: (taxable: number) => number;
  readonly gap: "G-23" | null;
}

/** The year's tax at a schedule of brackets (TXG-02), with no credit points taken off (G-23). */
export function taxAtBrackets(brackets: readonly Bracket[]): YearTax {
  return { on: (taxable) => incomeTax(brackets, Math.max(0, taxable)), gap: "G-23" };
}

/**
 * F-30 Equal net outlay. `D = C + benefit(D)`: the gross deposit `D` whose net cost `D − benefit(D)` is the
 * outlay `C`. The benefit is piecewise linear in `D` with slopes below 1, so `D − benefit(D)` rises
 * steadily; the piece holding the answer is found by bisection down to a width of 1e-7 NIS and the answer
 * is read off that piece by its two end points, which is exact for a linear piece (and within 1e-7 NIS at
 * a kink). A relief that jumps (the beneficiary-member test,
 * TXP-03) is solved once per side of the jump by the caller, never across it.
 */
export function equalNetOutlay(netOutlay: number, benefit: (gross: number) => number): number {
  if (netOutlay <= 0) return Math.max(0, netOutlay);
  const net = (d: number) => d - benefit(d);
  let lo = 0;
  let hi = Math.max(1, netOutlay);
  while (net(hi) < netOutlay) hi *= 2;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (net(mid) < netOutlay) lo = mid;
    else hi = mid;
    if (hi - lo <= 1e-7) break;
  }
  const nl = net(lo);
  const nh = net(hi);
  return nh === nl ? hi : lo + ((netOutlay - nl) * (hi - lo)) / (nh - nl);
}

/** A person's pension-side facts for one tax year (A-12, A-13). Annual NIS. */
export interface PensionRelief {
  /** Taxable work income (salary, or business income): the base of the caps. */
  readonly taxableIncome: number;
  /** The part of it that is insured income, on which an employer pays into a provident fund for annuity (TXP-04). */
  readonly insuredIncome: number;
  /** Own deposits already made through work this year: the credit cap is used on these first (TXP-02). */
  readonly existingOwn: number;
  /** Employer deposits this year: they count toward the beneficiary-member test (TXP-03). */
  readonly employer: number;
  /**
   * The income is business income (self-employed), not work income: TXP-05 limb (1) and the "no work income"
   * credit rate of TXP-02 apply below the beneficiary threshold, not limb (2). Absent or false: work income.
   */
  readonly businessIncome?: boolean;
}

/** What one gross deposit earns on the deposit side, and how. */
export interface ReliefResult {
  /** Which formula gave it: F-31 (employee credit) or F-32 (beneficiary member, or self-employed). */
  readonly formula: "F-31" | "F-32";
  readonly beneficiary: boolean;
  /** Amount the s.45A credit is counted on, for the new deposit only. */
  readonly credited: number;
  /** The credit for the new deposit, after the cap at the year's tax (`creditCap`). */
  readonly credit: number;
  /**
   * The cap on the credit: the year's tax before the credit, after any deduction (TXP-01, TXP OQ20), and whether it bound. On F-31 the
   * brackets the tax is counted at (TXG-02) change the relief only where it bound: the caller takes them then.
   */
  readonly creditCap: { readonly tax: number; readonly binds: boolean; readonly gap: YearTax["gap"] };
  /** s.47 deduction in two tiers (TXP-06) or the TXP-05 deduction (in `tier1`). */
  readonly tier1: number;
  readonly tier2: number;
  readonly deduction: number;
  /** The tax the deduction saves, at the person's brackets (TXG-02). */
  readonly deductionValue: number;
  /** Credit plus the value of the deduction: what the person gets back for this gross deposit. */
  readonly relief: number;
}

/** The rule of an amount s.120ב moves (F-119), which `RuleBook.took` takes. */
type Moved = string;

/**
 * `min(x, cap)` for a cap that is or rests on amounts s.120ב moves (F-119), each read through `peek`: they set the figure only where the
 * cap binds, and are taken (`took`) there alone, so a cap above the income it limits leaves its rule's use unchanged.
 */
function upTo(book: RuleBook, x: number, cap: number, ...moved: readonly Moved[]): number {
  if (cap < x) for (const id of moved) book.took(id);
  return Math.min(x, cap);
}

/** `max(x, floor)` for a floor that is such an amount, taken where it binds (`upTo`). */
function atLeast(book: RuleBook, x: number, floor: number, ...moved: readonly Moved[]): number {
  if (floor > x) for (const id of moved) book.took(id);
  return Math.max(x, floor);
}

/**
 * The amount on which the credit is counted: the paid amount up to the higher of the floor and the cap (TXP-02, TXP-04). The floor, an
 * amount s.120ב moves read through `peek`, sets that amount where it is above the cap and the cap is below what was paid, and is taken there.
 */
function creditedUpTo(book: RuleBook, paid: number, floor: number, cap: number): number {
  const amount = Math.max(0, paid);
  return Math.min(amount, amount > cap ? atLeast(book, cap, floor, "TXP-02") : cap);
}

/**
 * The credit for the new deposit: the year's credit with the new money less the year's credit without it, each worth at most the year's
 * tax before the credit (TXP-01, TXP OQ20). With the new money the tax is `taxWith`, after any deduction the new money brings; without it,
 * `taxWithout`, the tax on the whole income: `min(rate × credited(all), taxWith) − min(rate × credited(existing), taxWithout)`. Where the new
 * money's deduction takes tax the existing deposits' credit would have used, the difference is below zero, and the deduction's value
 * (`tax(Y) − tax(Y − d)`) holds it: their sum, the relief, is what the new money changes in the year's tax.
 */
function cappedCredit(rate: number, creditedAll: number, creditedExisting: number, taxWith: number, taxWithout: number, gap: YearTax["gap"]) {
  const credit = Math.min(rate * creditedAll, taxWith) - Math.min(rate * creditedExisting, taxWithout);
  const uncapped = rate * (creditedAll - creditedExisting);
  return { credit, creditCap: { tax: taxWith, binds: credit < uncapped - 1e-9, gap } };
}

/**
 * An open reading a deposit's relief rests on (method §13): `code`, the flag a run whose own relief rests on it raises, and `atFloor`, the
 * wording that flag takes where only the relief at the floor of credit points rests on it (method G-23 (a)): the person's figure then
 * counts the whole relief and leaves nothing out, and only the fall G-23 bounds rests on the reading.
 */
export interface ReliefReading {
  readonly code: string;
  readonly atFloor: FlagForm;
}

/**
 * TXP OQ20: the credit is worth at most the year's tax, the part above it lost on the cautious reading (TXP-01). Where only the floor's cap
 * binds, the fall at the floor rests on that reading: on a reading that refunds or carries the part above the tax, the credit would not fall.
 */
const CREDIT_ABOVE_TAX: ReliefReading = { code: "TXP-OQ20", atFloor: "floor" };

/**
 * The open readings a deposit's relief rests on: TXP OQ20 where the credit's cap bound, so that the part of the credit above the year's tax
 * is lost on the cautious reading and the relief is smaller than the uncapped credit. Where it did not bind, that reading changes nothing
 * and raises nothing (design.md, "Say a catch only where it earns it"). G-23, that credit points could lower the relief, is the run's, from
 * the run made with the relief at the floor (`pointsFloor`).
 */
export function reliefReadings(r: Pick<ReliefResult, "creditCap">): readonly ReliefReading[] {
  return r.creditCap.binds ? [CREDIT_ABOVE_TAX] : [];
}

/**
 * Method G-23 (a): the readings the relief at the floor of credit points rests on and the person's own does not (`own`), each as the flag a
 * G-23 its fall raises carries beside it, in the reading's floor wording (`ReliefReading.atFloor`).
 */
export function floorOnlyReadings(atFloor: readonly ReliefReading[], own: readonly ReliefReading[]): readonly Flag[] {
  const codes = new Set(own.map((o) => o.code));
  const only = new Map(atFloor.filter((r) => !codes.has(r.code)).map((r) => [r.code, r]));
  return [...only.values()].map((r) => ({ code: r.code, form: r.atFloor }));
}

/**
 * The flags about the relief on deposits (`reliefReadings`, in either wording, and G-23 in its own wording, on any relief): they move what the
 * deposits buy and so what is left, never a tax the run charges, so no figure of that tax carries them.
 */
export const RELIEF_FLAG_CODES: readonly string[] = ["G-23", "TXP-OQ20"];

/**
 * Method G-23: whether credit points could lower a year's relief at all. The relief is a credit capped at the year's tax, or a deduction valued
 * at the brackets, against a tax at the brackets with no credit points taken off (`YearTax.gap`); credit points come off that same tax
 * (TXG-05), so the relief, the deduction's value and the credit together, can be lower wherever it rests on such a tax and is above 0: an
 * F-32 credit below 0, the tax a deduction takes from the existing deposits' credit, nets it to 0 and leaves nothing to lower. Whether it falls by enough to say is the run's bound:
 * the same run with the relief at the floor (`taxLessPoints`), against what it leaves (method G-23, §13, `reachesTie`).
 */
export function creditPointsMayLower(r: Pick<ReliefResult, "relief" | "creditCap">): boolean {
  return r.creditCap.gap === "G-23" && r.relief > 1e-9;
}

/**
 * Method G-23: the credit points every resident individual has, a year's worth in shekels, as `book` reads them in its tax year: the two
 * points for residence and the quarter for travel (TXG-36), at twelve times the month's value of a point (TXG-05; F-119 moves it after its
 * freeze). The site does not know the person's points beyond these, so they are the floor below which their tax cannot be cut by points it
 * does not know of. Looked at (`peek`): the floor decides only whether G-23 is raised, never a figure.
 */
export function pointsFloor(book: Pick<RuleBook, "peek">): number {
  const points = book.peek.amount("TXG-36", "resident_points") + book.peek.amount("TXG-36", "travel_points");
  return points * 12 * book.peek.amount("TXG-05", "value_per_month");
}

/**
 * The year's tax at a schedule of brackets (TXG-02) less `points`, a year's worth of credit points, never below 0 (TXG-05: the points come
 * off the tax computed). The tax a relief is valued against at the floor (method G-23): a credit is capped at what it leaves, and a
 * deduction saves `max(0, τ(Y) − P) − max(0, τ(Y − d) − P)`.
 */
export function taxLessPoints(brackets: readonly Bracket[], points: number): YearTax {
  return { on: (taxable) => Math.max(0, incomeTax(brackets, Math.max(0, taxable)) - points), gap: null };
}

/**
 * Method G-23: the part of `points`, a year's worth of credit points, that the year's tax at the brackets on `income` does not use,
 * `max(0, P − τ(Y))`. It is what the points could take off the year's tax on capital income or interest (TXG-05: the computation adds
 * special-rate income into the tax computed and subtracts the points from the whole).
 */
export function pointsUnused(brackets: readonly Bracket[], income: number, points: number): number {
  return Math.max(0, points - incomeTax(brackets, Math.max(0, income)));
}

/**
 * F-31 Pension and provident fund for annuity, employee who is not a beneficiary member. The credit is
 * `35% × credited`, `credited = min(paid, max(floor, 7% × E))`, `E = min(eligible income, 116,400)`
 * (TXP-01, TXP-02). Own deposits already made through work use the cap first: the credit for new money
 * is `credited(existing + new) − credited(existing)`. The credit is worth at most the year's tax on the
 * taxable income, `tax.on(income)` (TXP-01, TXP OQ20): the credit for new money is the year's capped credit with it less the year's
 * capped credit without it.
 *
 * The method writes `max(floor, min(paid, 7% × E))`, which would credit the floor on money never paid;
 * the independent check and the guide ("a minimum deposit of 2,268 paid to the fund") read it as capped
 * by what was paid, and so does this function. The two agree whenever the deposit exceeds the floor.
 */
export function employeeCredit(book: RuleBook, p: PensionRelief, gross: number, tax: YearTax): ReliefResult {
  const eligible = upTo(book, p.taxableIncome, book.peek.amount("TXP-02", "eligible_income_cap"), "TXP-02");
  const cap = book.rate("TXP-02", "credited_pct_of_income") * eligible;
  const floor = book.peek.amount("TXP-02", "credit_floor");
  const rate = book.rate("TXP-01", "credit_pct");
  const all = creditedUpTo(book, p.existingOwn + gross, floor, cap);
  const existing = creditedUpTo(book, p.existingOwn, floor, cap);
  const year = tax.on(p.taxableIncome);
  const { credit, creditCap } = cappedCredit(rate, all, existing, year, year, tax.gap);
  return { formula: "F-31", beneficiary: false, credited: all - existing, credit, creditCap, tier1: 0, tier2: 0, deduction: 0, deductionValue: 0, relief: credit };
}

/**
 * F-32 Beneficiary member and self-employed. A beneficiary member is a person whose deposits for the year,
 * employer money included, reach 16% of the average wage (TXP-03). For one the s.47(b1) deduction applies in
 * two tiers (TXP-06), at the person's marginal tax (TXG-02), and what is left of the deposit goes to the
 * s.45A(e) credit (TXP-04). First tier: `11% × (min(income, 116,400) − insured income)`. Second tier, on the
 * base `deposits − threshold` (the deposits that made the person a beneficiary member are not deducted
 * again): `min(base, 7% × AI) + min(4% × AI, max(0, base − 12% × AI))`, where AI is the additional income.
 * A person who is not a beneficiary member and has no employer deposits gets the TXP-05 deduction on work
 * income, `5%` of the work income that is not insured, and the credit on the rest as in F-31.
 *
 * Business income below the threshold gets TXP-05 limb (1) (7% of eligible non-work income, up to 164,400, plus
 * 4% above 12% of it) and the 5% credit rate; work income gets limb (2).
 *
 * The deduction saves `tax.on(income) − tax.on(income − deduction)`. The year's credit with the new money is worth at most the tax left,
 * `tax.on(income − deduction)`, and without it at most `tax.on(income)` (TXP-01, TXP OQ20); the new money's credit is the difference, so
 * the whole relief never passes the year's tax.
 *
 * Not modelled (G-13): the extra 0.5% credit (TXP-07) and the enlarged deduction from age 50 (TXP-08,
 * 2026 amounts not found).
 * `forceBeneficiary` fixes the side of the beneficiary test, so that F-30 can solve each side on its own.
 * `book` is the caller's relief view (`RuleBook.on`). The figures read before the side is known (TXP-03's threshold, TXP-06's second-tier
 * extras) are looked at (`peek`) and taken on the side that uses them.
 */
export function beneficiaryRelief(
  book: RuleBook,
  p: PensionRelief,
  gross: number,
  tax: YearTax,
  forceBeneficiary?: boolean,
): ReliefResult {
  const threshold = book.peek.amount("TXP-03", "threshold");
  const own = p.existingOwn + gross;
  const beneficiary = forceBeneficiary ?? own + p.employer >= threshold;
  // the caps and the floor are amounts s.120ב moves, looked at and taken where they bind (`upTo`, `atLeast`, `creditedUpTo`)
  const incomeCap = book.peek.amount("TXP-02", "eligible_income_cap");
  const floor = book.peek.amount("TXP-02", "credit_floor");
  const creditRate = book.rate("TXP-01", "credit_pct");
  const incomeCapOf: Moved = "TXP-02";
  const insured = Math.min(p.insuredIncome, p.taxableIncome);
  let tier1 = 0;
  let tier2 = 0;
  let creditCap: number;
  // TXP-05 limb (1) and TXP-06 share the second-tier extras (TXP-31): 4% more above 12% of the income.
  const extraPct = book.peek.rate("TXP-06", "second_tier_extra_pct");
  const above12 = book.peek.rate("TXP-06", "second_tier_extra_above_pct");

  if (beneficiary) {
    book.cite("TXP-03");
    const selfEmployedCap = book.peek.amount("TXP-06", "self_employed_income_cap");
    const selfEmployedCapOf: Moved = "TXP-06";
    tier1 = Math.min(gross, book.rate("TXP-06", "first_tier_pct") * Math.max(0, upTo(book, p.taxableIncome, selfEmployedCap, selfEmployedCapOf) - insured));
    const additionalCap = book.peek.amount("TXP-06", "additional_income_cap");
    const additional = Math.min(
      upTo(book, Math.max(0, p.taxableIncome - insured), selfEmployedCap, selfEmployedCapOf),
      Math.max(0, upTo(book, p.taxableIncome, additionalCap, "TXP-06") - atLeast(book, insured, incomeCap, incomeCapOf)),
    );
    // The deposits that made the person a beneficiary member are not deducted again; a deduction can only
    // be on the person's own new deposit (employer money is not deducted by the person).
    const base = Math.max(0, Math.min(gross, own + p.employer - threshold));
    const t2 = book.rate("TXP-06", "second_tier_pct");
    const extra = book.rate("TXP-06", "second_tier_extra_pct");
    const above = book.rate("TXP-06", "second_tier_extra_above_pct");
    tier2 = Math.min(base, t2 * additional) + Math.min(extra * additional, Math.max(0, base - above * additional));
    // s.45A(e): 7% of eligible income that is insured income, plus 5% of the income that is not insured,
    // up to twice the s.47(a)(1) amount less the lower of that amount and the insured income (TXP-04).
    const insuredEligible = upTo(book, insured, incomeCap, incomeCapOf);
    creditCap =
      book.rate("TXP-04", "insured_pct") * insuredEligible +
      book.rate("TXP-04", "no_insured_pct") *
        upTo(book, Math.max(0, p.taxableIncome - insured), book.peek.amount("TXP-04", "income_cap") - insuredEligible, "TXP-04", ...(insured > incomeCap ? [incomeCapOf] : []));
  } else if (p.businessIncome) {
    // Not a beneficiary member, business income (TXP-05 limb (1), TXP-31's rates): 7% of the eligible income
    // that is not work income (up to 164,400) plus up to 4% of it on the part of the deposit above 12% of it.
    // The credit is on what is left, at the "no work income" 5% of TXP-02 (floor on money paid).
    book.cite("TXP-05");
    book.took("TXP-06");
    const eligible = upTo(book, p.taxableIncome, book.peek.amount("TXP-05", "eligible_income_cap_non_work"), "TXP-05");
    const base = book.rate("TXP-05", "deduction_pct_non_work");
    tier1 = Math.min(gross, base * eligible) + Math.min(extraPct * eligible, Math.max(0, gross - above12 * eligible));
    creditCap = book.rate("TXP-02", "credited_pct_no_work_income") * eligible;
  } else {
    // Not a beneficiary member, work income (TXP-05 limb (2)): 5% of work income that is not insured, up to
    // the taxable work income cap less the insured income.
    const workCap = book.peek.amount("TXP-05", "taxable_work_income_cap");
    const pct = book.rate("TXP-05", "non_insured_work_pct");
    tier1 = Math.min(
      gross,
      Math.min(
        pct * upTo(book, Math.max(0, p.taxableIncome - insured), incomeCap, incomeCapOf),
        pct * Math.max(0, upTo(book, p.taxableIncome, workCap, "TXP-05") - insured),
      ),
    );
    creditCap = book.rate("TXP-02", "credited_pct_of_income") * upTo(book, p.taxableIncome, incomeCap, incomeCapOf);
  }

  const deduction = Math.min(gross, tier1 + tier2);
  const taxLeft = tax.on(p.taxableIncome - deduction);
  const taxWhole = tax.on(p.taxableIncome);
  const saved = taxWhole - taxLeft;
  const rest = gross - deduction;
  const all = creditedUpTo(book, p.existingOwn + rest, floor, creditCap);
  const existing = creditedUpTo(book, p.existingOwn, floor, creditCap);
  const capped = cappedCredit(creditRate, all, existing, taxLeft, taxWhole, tax.gap);
  return { formula: "F-32", beneficiary, credited: all - existing, credit: capped.credit, creditCap: capped.creditCap, tier1, tier2, deduction, deductionValue: saved, relief: saved + capped.credit };
}

/**
 * The gross deposit for one tax year whose net cost is `netYear` (F-30), and the relief it earns. Finds the
 * beneficiary-member side of TXP-03 that the answer falls on: the beneficiary side if its answer reaches
 * the threshold, else the other side. If the two sides leave the outlay between them, the beneficiary side
 * is returned and `gap` is true (the person would have to deposit exactly up to the threshold).
 * Both sides are solved on reads that are only looked at (`peek`); the side returned is then worked once more on `book`, the caller's
 * relief view, so that only its reads are uses that changed the relief.
 */
export function grossForYear(book: RuleBook, p: PensionRelief, netYear: number, tax: YearTax) {
  const trial = lookingOnly(book);
  const threshold = book.peek.amount("TXP-03", "threshold");
  const side = (on: RuleBook, beneficiary: boolean, g: number) => (beneficiary ? beneficiaryRelief(on, p, g, tax, true) : employeeOrSelf(on, p, g, tax));
  const solve = (beneficiary: boolean) => equalNetOutlay(netYear, (g) => side(trial, beneficiary, g).relief);
  const chosen = (beneficiary: boolean, gross: number, gap: boolean) => ({ gross, relief: side(book, beneficiary, gross), gap });
  const high = solve(true);
  if (p.existingOwn + high + p.employer >= threshold) return chosen(true, high, false);
  const low = solve(false);
  if (p.existingOwn + low + p.employer < threshold) return chosen(false, low, false);
  return chosen(true, high, true);
}

/** `book` with every read only looked at (`peek`) and nothing taken: a trial whose reads change no number. */
export function lookingOnly(book: RuleBook): RuleBook {
  return { ...book, ...book.peek, took: () => {} };
}

/** Below the beneficiary threshold: F-31 for a person with insured (employee) income, else the F-32 self-employed side. */
function employeeOrSelf(book: RuleBook, p: PensionRelief, gross: number, tax: YearTax): ReliefResult {
  return p.insuredIncome > 0 && p.employer > 0
    ? employeeCredit(book, p, gross, tax)
    : beneficiaryRelief(book, p, gross, tax, false);
}

/**
 * F-30 over months. The net outlays of each tax year are turned into the year's gross deposit; the year's
 * relief is spread evenly over the months of that year that have a deposit (the relief is assumed received
 * in the same month, `docs/method.md` F-30; the independent check spreads the annual credit evenly, D17).
 * `net[m]` is the outlay in month m (index 0 is the amount now, in the first tax year).
 */
export function spreadReliefByYear(
  net: readonly number[],
  firstMonth: number,
  taxYearOf: (month: number, firstMonth: number) => number,
  yearGross: (year: number, netYear: number, months: readonly number[]) => number,
): readonly number[] {
  const byYear = new Map<number, readonly number[]>();
  net.forEach((v, m) => {
    if (v <= 0) return;
    const y = taxYearOf(m, firstMonth);
    byYear.set(y, [...(byYear.get(y) ?? []), m]);
  });
  const gross = net.map(() => 0);
  for (const [year, months] of byYear) {
    const netYear = months.reduce((s, m) => s + net[m]!, 0);
    const extra = (yearGross(year, netYear, months) - netYear) / months.length;
    for (const m of months) gross[m] = net[m]! + extra;
  }
  return gross;
}
