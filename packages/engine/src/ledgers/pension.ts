// Pension fund (comprehensive and general) and provident fund for annuity: the deposit-side relief (F-30 to
// F-32), the provident-family ledger (F-27, F-11, F-15, F-16), the insurance cost (F-53) and the exit, which
// is blocked (F-49, G-03; F-48 is not built yet). The employer's deposits run through the same ledger as a separate
// line (F-52, B2).
import { unreachable, perYear } from "@finance-tool/schema";
import { creditPointsMayLower, deductionValue, floorOnlyReadings, grossForYear, lookingOnly, pointsFloor, reliefReadings, spreadReliefByYear, taxAtBrackets, taxLessPoints, type PensionRelief, type ReliefReading, type ReliefResult } from "../formulas/deposit-side.ts";
import { blockedWrapperExit, type BlockedExit } from "../formulas/blocked-exit.ts";
import { balanceFee, depositFee, discountEnd, feeForMonth, type Discount } from "../formulas/fees.ts";
import { insuranceCost } from "../formulas/insurance.ts";
import { annualToMonthly, contributions, cpiPath, taxYearOf, type Goal } from "../formulas/time.ts";
import { MissingRuleError, ruleBook, type RuleBook } from "../resolver.ts";
import { acrossReadings } from "../open-readings.ts";
import { RUN_RESULT_FIELDS, type ResultFields, type Outcome, type RunContext, type RunResult } from "../result.ts";
import { lookedAt, reachesTie, SAME_GROSS, Tally, taxedBeside, type Profile } from "./common.ts";

export type PensionWrapper = "pension-comprehensive" | "pension-general" | "provident-for-annuity";

/** A-12 for a pension: who the person is, their income, and what is already deposited through work (annual figures are 12 × monthly). */
export type PensionProfile = PensionEmployee | PensionSelfEmployed;

/** An employee, by the gross monthly salary. */
export interface PensionEmployee {
  readonly employment: "employee";
  /** Gross monthly salary. */
  readonly monthlySalary: number;
  /** Deposits already made through work, a share of salary. They use the credit cap first (TXP-02). */
  readonly existingEmployeeRate?: number;
  /**
   * The employer's rates on the payslip, shares of salary: pension (tagmulim) and severance (A-12). `salary` is the salary the employer
   * deposits on when it is not the whole gross salary (PEN-04 caps the mandatory minimum at the average wage): the rates apply to it, and
   * it is TXP-10's "salary", the salary on which the employer paid the fund. Without it the employer deposits on `monthlySalary`.
   */
  readonly employer?: { readonly pensionRate: number; readonly severanceRate: number; readonly salary?: number };
}

/** A self-employed person, by the year's taxable business income; no employer deposits. */
export interface PensionSelfEmployed {
  readonly employment: "self-employed";
  /** Taxable business income for the year. */
  readonly annualIncome: number;
}

export interface PensionInput {
  readonly wrapper: PensionWrapper;
  /** `goal.monthly` and `goal.amountNow` are the person's net outlay (B1, F-30). */
  readonly goal: Goal;
  readonly market: { readonly grossReturn: number; readonly inflation: number };
  /** Fee rates as fractions: deposit fee (F-11), balance fee (F-15), direct expenses (A-18), the balance fee's discount and the deposit fee's (A-19, F-16). */
  readonly fees: { readonly deposit: number; readonly balance: number; readonly direct: number; readonly discount?: Discount; readonly depositDiscount?: Discount };
  /** A-17: the insurance cost as a share of each deposit, entered by the person (G-12). Zero for a provident fund for annuity (PEN-35). */
  readonly insurance: { readonly rate: number };
  readonly pension: PensionProfile;
  readonly profile: Profile;
}

/** The relief of one tax year, as F-30 to F-32 gave it. */
export interface YearRelief {
  readonly year: number;
  readonly net: number;
  readonly gross: number;
  readonly formula: "F-31" | "F-32";
  readonly beneficiary: boolean;
  readonly credited: number;
  readonly credit: number;
  readonly tier1: number;
  readonly tier2: number;
  readonly deduction: number;
  readonly deductionValue: number;
  readonly relief: number;
}

/**
 * `deposits` are the gross deposits by month (index 0 is the amount now): the net outlay plus the year's relief (F-30). `working` is the
 * run's working, not an output: each tax year's tax the credit is capped at, and whether it bound (TXP-01, TXP OQ20), beside `years`; the
 * credit and the relief are the outputs it shapes.
 */
export type PensionResult = RunResult & { readonly exit: BlockedExit; readonly years: readonly YearRelief[]; readonly deposits: readonly number[]; readonly working: { readonly years: readonly { readonly year: number; readonly creditCap: ReliefResult["creditCap"] }[] } };

/** The fields of a pension run's result (`ResultFields`). */
export const PENSION_RESULT_FIELDS: ResultFields<PensionResult> = { ...RUN_RESULT_FIELDS, exit: "output", years: "output", deposits: "output", working: "working" };

/** The employer line (F-52): shown beside the ranking, never inside it (B2). */
export type PensionEmployerLine = RunResult & { readonly line: "only-available-here"; readonly ranked: false; readonly exit: BlockedExit };

/** The fields of the employer line's result (`ResultFields`). */
export const EMPLOYER_LINE_FIELDS: ResultFields<PensionEmployerLine> = { ...RUN_RESULT_FIELDS, line: "output", ranked: "output", exit: "output" };

const feeCaps: Readonly<Record<PensionWrapper, { readonly rule: string }>> = {
  "pension-comprehensive": { rule: "PF-04" },
  "pension-general": { rule: "PF-05" },
  "provident-for-annuity": { rule: "PEN-22" },
};

/** Cites a rule that describes a blocked exit if its record exists; the IDs are returned in `exit` either way. */
function citeIfPresent(book: Pick<RuleBook, "cite">, ids: readonly string[]) {
  for (const id of ids) {
    try {
      book.cite(id);
    } catch (e) {
      if (!(e instanceof MissingRuleError)) throw e;
    }
  }
}

/** The salary the employer deposits on (TXP-10's "salary"): the one the payslip's rates apply to. */
const depositSalary = (p: PensionEmployee): number => p.employer?.salary ?? p.monthlySalary;

/** The employer's monthly deposit: its rates on the salary it deposits on; none for a self-employed person. */
function employerMonthly(p: PensionProfile): number {
  switch (p.employment) {
    case "employee":
      return p.employer ? (p.employer.pensionRate + p.employer.severanceRate) * depositSalary(p) : 0;
    case "self-employed":
      return 0;
    default:
      return unreachable(p, "employerMonthly: p.employment is of no kind a case handles");
  }
}

/** The year's income the relief reads: twelve months of an employee's salary, or a self-employed person's business income. */
function yearIncome(p: PensionProfile): number {
  switch (p.employment) {
    case "employee":
      return 12 * p.monthlySalary;
    case "self-employed":
      return p.annualIncome;
    default:
      return unreachable(p, "yearIncome: p.employment is of no kind a case handles");
  }
}

/** Whether a self-employed profile was given an employer's rates: read as data, since its type has no place for them. */
function strayEmployer(p: PensionProfile): boolean {
  switch (p.employment) {
    case "employee":
      return false;
    case "self-employed":
      return Object.entries(p).some(([field, value]) => field === "employer" && value !== undefined && value !== null);
    default:
      return unreachable(p, "strayEmployer: p.employment is of no kind a case handles");
  }
}

/**
 * Checks the person's A-12 inputs once, with the field named. An employee's salary and a self-employed person's income are read for every
 * run (the year's income, the employer's deposit), so one that is not a number refuses the run; with new money it must be above 0, since
 * the relief rests on it.
 */
function check(i: PensionInput) {
  const p = i.pension;
  if (strayEmployer(p)) throw new RangeError("a self-employed person has no employer deposits (pension.employer)");
  if (i.wrapper === "provident-for-annuity" && i.insurance.rate > 0) throw new RangeError("a provident fund for annuity has no pooled insurance (PEN-35): insurance.rate must be 0");
  // Without new money there is nothing to relieve, so the income may be 0 (a holding's existing balance only).
  const newMoney = i.goal.amountNow !== 0 || i.goal.monthly !== 0;
  switch (p.employment) {
    case "employee":
      if (!Number.isFinite(p.monthlySalary) || (newMoney && !(p.monthlySalary > 0)))
        throw new RangeError(Number.isFinite(p.monthlySalary) ? "pension.monthlySalary is required for an employee (A-12)" : "pension.monthlySalary is missing for an employee (A-12): the run reads the year's income and the employer's deposit from it");
      return;
    case "self-employed":
      if (!Number.isFinite(p.annualIncome) || (newMoney && !(p.annualIncome > 0)))
        throw new RangeError(Number.isFinite(p.annualIncome) ? "pension.annualIncome is required for a self-employed person (A-12)" : "pension.annualIncome is missing for a self-employed person (A-12): the run reads the year's income from it");
      return;
    default:
      return unreachable(p, "check: p.employment is of no kind a case handles");
  }
}

interface LedgerOut {
  readonly balance: number;
  readonly insurance: number;
  readonly series: readonly number[];
}

/**
 * The month loop of the provident family for these wrappers (F-08 without a trade, F-27): the gross deposit,
 * less the deposit fee (F-11) and the insurance cost (F-53), is added; the balance grows at r_g; the balance
 * fee and the direct expenses are a twelfth of their annual rate on the month-end balance (F-15, F-16).
 * `gross[m]` is the deposit of month m and `outlay[m]` what the person paid for it (index 0 is the amount
 * now, which goes in with month 1).
 */
function ledger(book: RuleBook, tally: Tally, input: PensionInput, gross: readonly number[], outlay: readonly number[], months: number, I: readonly number[]): LedgerOut {
  const { fees } = input;
  // the wrapper's fee caps are looked at, each taken on its fee line where it cut a fee; PF-13's minimum is looked at on the line of a
  // discount, and taken on the line whose discount it extended
  const caps = feeCaps[input.wrapper].rule;
  const balanceCap = book.on("fees", "balance").peek.rate(caps, "balance_cap");
  const depositCap = book.on("fees", "deposit").peek.rate(caps, "deposit_cap");
  const minDiscountMonths = 12 * book.on("fees", fees.discount || !fees.depositDiscount ? "balance" : "deposit").peek.amount("PF-13", "min_discount_years");
  let balanceCapCut = false;
  let depositCapCut = false;
  let depositDiscountExtended = false;
  let balanceDiscountExtended = false;
  const g = annualToMonthly(perYear(input.market.grossReturn));
  let balance = 0;
  let insurance = 0;
  const series: number[] = [];
  let discountExtended = false;
  // PF OQ18 (D87): a discount on a fund that receives no deposit after month 0 ends PF-14's months (six) after it (PF-14 case 1, the
  // cautious reading); PF-14 is read only where the case can arise
  let laterDeposit = false;
  for (let m = 1; m <= Math.min(months, input.goal.months); m++) if ((gross[m] ?? 0) > 0) laterDeposit = true;
  const stopMonths = Boolean(fees.discount || fees.depositDiscount) && !laterDeposit ? book.on("fees", fees.discount ? "balance" : "deposit").peek.amount("PF-14", "months_after_deposits_stop") : undefined;
  const oneDeposit = stopMonths !== undefined && months > stopMonths;
  const endsBy = oneDeposit ? stopMonths : undefined;
  // PF-14's end is taken on the balance fee where it cuts that discount short; the deposit fee is charged on the first deposit alone,
  // inside any discount, so the end never changes it
  if (endsBy !== undefined && fees.discount && discountEnd(fees.discount, minDiscountMonths) > endsBy) book.on("fees", "balance").took("PF-14");
  tally.point(0, 1, balance);
  const deposit = (amount: number, paid: number, month: number) => {
    if (amount <= 0) return;
    tally.paidIn += paid;
    // F-16: a discounted deposit fee reverts to its rate after the period, no earlier than PF-13's minimum, as on a provident fund
    const dep = feeForMonth(fees.deposit, fees.depositDiscount, minDiscountMonths, month, endsBy);
    discountExtended ||= dep.extended;
    depositDiscountExtended ||= dep.extended;
    if (dep.rate > depositCap) depositCapCut = true;
    const fee = depositFee(dep.rate, depositCap, amount);
    const ins = insuranceCost(input.insurance.rate, amount);
    tally.fee("deposit", fee);
    insurance += ins;
    balance += amount - fee - ins;
  };
  for (let m = 1; m <= months; m++) {
    if (m === 1) deposit(gross[0]!, outlay[0] ?? 0, 0);
    if (m <= input.goal.months) deposit(gross[m] ?? 0, outlay[m] ?? 0, m);
    const { rate, extended } = feeForMonth(fees.balance, fees.discount, minDiscountMonths, m, endsBy);
    discountExtended ||= extended;
    balanceDiscountExtended ||= extended;
    balance *= 1 + g;
    if (rate > balanceCap && balance > 0) balanceCapCut = true;
    const bal = balanceFee(rate, balanceCap, balance);
    const direct = (fees.direct / 12) * balance;
    tally.fee("balance", bal);
    tally.fee("direct", direct);
    balance -= bal + direct;
    series[m] = balance;
    tally.point(m, I[m]!, balance);
  }
  if (discountExtended) tally.flag("PF-13");
  if (depositDiscountExtended) book.on("fees", "deposit").took("PF-13");
  if (balanceDiscountExtended) book.on("fees", "balance").took("PF-13");
  if (depositCapCut) book.on("fees", "deposit").took(caps);
  if (balanceCapCut) book.on("fees", "balance").took(caps);
  // PF OQ18 (D87): whether case 1 reaches one deposit and no more is open; the run ends the discount after PF-14's six months and names the question
  if (oneDeposit) tally.flag("PF-OQ18");
  return { balance, insurance, series };
}

/** Flags every run of these wrappers carries. */
function commonFlags(book: RuleBook, tally: Tally, input: PensionInput) {
  // the direct expenses are charged on their own line (PF-10)
  if (input.fees.direct > 0) book.on("fees", "direct").cite("PF-10");
  else tally.flag("G-14");
  // the insurance cost comes off each deposit (F-53): a provident fund for annuity has none (PEN-35), a pension fund's is entered (PEN-15)
  if (input.wrapper === "provident-for-annuity") citeIfPresent(book.on("deposit"), ["PEN-35"]);
  else {
    // A-17 is entered by the person; the tables are not collected (G-12).
    citeIfPresent(book.on("deposit"), ["PEN-15"]);
    tally.flag("G-12");
  }
  // the fund's income is exempt while invested, which zeroes the tax during the run
  book.on("taxDuring").cite("TXP-13");
}

/**
 * The pension and provident-for-annuity run, own money. F-30 turns the person's net outlay into the gross
 * deposit year by year, with the relief of F-31 (employee credit) or F-32 (beneficiary member, self-employed);
 * the credit is worth at most the year's tax (TXP-01, TXP OQ20), a tax without credit points, so a year whose credit that tax caps
 * (`creditCap.binds`) flags TXP-OQ20 (`reliefReadings`), and the run flags G-23 where the same run with the relief at the floor of the credit
 * points every resident has leaves at least P-01 less (method G-23); the ledger of F-27 with F-11, F-15, F-16 and F-53 gives the balance. The exit is an annuity whose value
 * needs conversion factors, so it is blocked (F-49, G-03): the run returns the gross balance at the horizon, the flag and the rule IDs,
 * and the wrapper is listed, not ranked (B3). `paidIn` is the person's net outlay; the gross deposits and the
 * relief are in `detail`. The monthly deposit ceiling of a comprehensive fund (PEN-08) is flagged when
 * crossed; routing the excess to the general fund (PEN-10) is not modelled.
 */
export function runPension(input: PensionInput, ctx: RunContext): PensionResult {
  return acrossReadings(ctx, (c) => runPensionUnder(input, c), PENSION_RESULT_FIELDS);
}

/**
 * `runPension` under the readings `ctx` holds (method §13). `floor` values each year's relief against the year's tax less the credit points
 * every resident has (`taxLessPoints`, `pointsFloor`): the run made beside the person's to bound G-23, which raises no flag of its own.
 */
function runPensionUnder(input: PensionInput, ctx: RunContext, floor = false): PensionResult {
  check(input);
  const book = ruleBook(ctx, { inflation: input.market.inflation });
  const { goal, pension: p } = input;
  const tally = new Tally();
  const first = goal.firstMonth ?? 1;
  const T = goal.months;
  const I = cpiPath(input.market.inflation, T);
  const C = contributions(goal, I);
  const formulas = ["F-08", "F-27", "F-11", "F-15", "F-16", "F-30", "F-53"];

  const employee = p.employment === "employee";
  // The person's work in every tax year is a whole year's: the income, the own deposits already made through work and the employer's
  // deposits, so TXP-03's 16% test counts own and employer money on one basis; only the run's new money starts at the run date (A-30).
  const income = yearIncome(p);
  const employerMonth = employerMonthly(p);
  const insured = employee && employerMonth > 0 ? income : 0;
  const existingOwn = p.employment === "employee" ? (p.existingEmployeeRate ?? 0) * income : 0;

  const years: YearRelief[] = [];
  const workingYears: PensionResult["working"]["years"][number][] = [];
  // G-23: whether some year's relief at the floor of credit points buys a different deposit, so the run at the floor can leave less; and
  // the open readings the person's relief and the floor's rest on, each over every year
  let pointsMayLower = false;
  const ownReadings: ReliefReading[] = [];
  const floorReadings: ReliefReading[] = [];
  const gross = spreadReliefByYear(C, first, taxYearOf, (year, netYear) => {
    const facts: PensionRelief = { taxableIncome: income, insuredIncome: insured, existingOwn, employer: 12 * employerMonth, businessIncome: !employee };
    // F-119: each tax year's caps, floor and brackets; the credit is capped at the year's tax, which leaves out credit points (G-23).
    // The brackets change an F-31 credit only where that cap bound; they value every F-32 deduction and cap.
    const ofYear = book.on("relief").inYear(year);
    // G-23: the credit points every resident has, looked at in every year with a relief so a page ships them whatever the plan
    const points = pointsFloor(ofYear);
    const brackets = ofYear.peek.brackets("TXG-02", "brackets");
    const r = grossForYear(ofYear, facts, netYear, floor ? taxLessPoints(brackets, points) : taxAtBrackets(brackets));
    if (!floor && creditPointsMayLower(r.relief)) {
      // the same year at the floor, its reads only looked at: where it buys the same deposit, the run at the floor is this run, and is not made
      const low = grossForYear(lookingOnly(ofYear), facts, netYear, taxLessPoints(brackets, points));
      if (Math.abs(low.gross - r.gross) > SAME_GROSS) pointsMayLower = true;
      floorReadings.push(...reliefReadings(low.relief));
    }
    if (r.relief.formula === "F-32" || r.relief.creditCap.binds) ofYear.took("TXG-02");
    if (r.gap) tally.flag("TXP-03");
    for (const reading of reliefReadings(r.relief)) {
      ownReadings.push(reading);
      tally.flag(reading.code);
    }
    // A-30: a yearly cap reached in the run date's tax year, which the run starts with none of its new money deposited: part of the year's
    // new money gets neither the deduction nor the credit, or the credit is cut to the year's tax
    if (year === 1 && first > 1 && (r.relief.creditCap.binds || r.relief.credited + r.relief.deduction < r.gross - 1e-6)) tally.flag("A-30", 1);
    years.push({ year, net: netYear, gross: r.gross, formula: r.relief.formula, beneficiary: r.relief.beneficiary, credited: r.relief.credited, credit: r.relief.credit, tier1: r.relief.tier1, tier2: r.relief.tier2, deduction: r.relief.deduction, deductionValue: r.relief.deductionValue, relief: r.relief.relief });
    workingYears.push({ year, creditCap: r.relief.creditCap });
    return r.gross;
  });
  if (years.some((y) => y.formula === "F-32")) formulas.push("F-32");
  if (years.some((y) => y.formula === "F-31")) formulas.push("F-31");
  // G-13: the extra 0.5% credit (TXP-07) and the enlarged deduction from age 50 (TXP-08) are not modelled.
  if (!employee || (input.profile.ageAtStart ?? 0) >= 50) tally.flag("G-13");

  commonFlags(book, tally, input);
  const out = ledger(book, tally, input, gross, C, T, I);

  if (input.wrapper === "pension-comprehensive") {
    // the ceiling decides only the flag: the excess's move to the general fund (PEN-10) is not modelled, so it sets no number
    const ceiling = book.on("deposit").peek.amount("PEN-08", "monthly_deposit_ceiling");
    for (let m = 1; m <= T; m++) if ((gross[m] ?? 0) + employerMonth > ceiling) { tally.flag("PEN-08", m); break; }
  }

  // G-23: the same run with each year's relief valued against the tax less the credit points every resident has, the deposits it buys grown
  // through the ledger as F-30's are; raised where what it leaves falls by at least P-01 of what this run leaves (method G-23, §13)
  if (pointsMayLower && !floor) {
    const low = runPensionUnder(input, ctx, true);
    lookedAt(book.on("relief"), low.rules);
    // the floor's credit, capped at the tax less the points, falls only on the cautious reading that the part above the year's tax is lost
    // (TXP-01, TXP OQ20), so a fall it bounds rests on that reading too, where the person's own run's cap did not bind
    tally.floorRun(low, floorOnlyReadings(floorReadings, ownReadings));
    if (reachesTie(ctx, out.balance - low.nominal, out.balance)) {
      tally.flag("G-23");
      for (const f of tally.floorReadings()) tally.flag(f.code, undefined, undefined, f.form);
    }
  }

  const exit = blockedWrapperExit("F-49", out.balance);
  formulas.push(exit.formula);
  if (exit.gap) tally.flag(exit.gap);
  for (const q of exit.openQuestions) tally.flag(q);
  // the rules of the blocked exit govern the withdrawal's tax, which the run does not compute (G-03): they are looked at and set no number
  citeIfPresent(book.on("taxAtExit").peek, exit.ruleIds);

  // PEN-26: the lawful exit is an old-age annuity from 60. The wrapper is blocked either way; when 60 is after the horizon it is also locked.
  let outcome: Outcome = { code: "listed-not-ranked", reason: exit.reason };
  if (input.profile.ageAtStart !== undefined) {
    // the age is looked at, and taken where it locks the money past the horizon
    const lawful = 12 * (book.on("term").peek.amount("PEN-26", "early_retirement_age") - input.profile.ageAtStart);
    if (lawful > T) {
      outcome = { code: "listed-not-ranked", reason: exit.reason, untilMonth: lawful };
      book.on("term").took("PEN-26");
    }
  }

  const sum = (f: (y: YearRelief) => number) => years.reduce((a, y) => a + f(y), 0);
  const result = tally.result(book, {
    exitMonth: T,
    nominal: out.balance,
    index: I,
    taxAtExit: 0,
    outcome,
    formulas,
    detail: {
      grossBalance: out.balance,
      grossDeposits: gross.reduce((a, b) => a + b, 0),
      netOutlay: tally.paidIn,
      reliefTotal: sum((y) => y.relief),
      creditTotal: sum((y) => y.credit),
      deductionTotal: sum((y) => y.deduction),
      deductionValueTotal: sum((y) => y.deductionValue),
      insurance: out.insurance,
    },
  });
  return { ...result, exit, years, deposits: gross, working: { years: workingYears } };
}

/**
 * F-52 Employer line for a pension: the employer's pension and severance deposits, `(pension rate + severance
 * rate) × salary` a month as on the payslip (A-12), run through the same ledger with the wrapper's fees and
 * insurance (F-27, F-53; the independent check charges the insurance on this money too, Q18), reported as the
 * "value at the horizon of money only available here" and never ranked (B2). `salary` is the salary the employer
 * deposits on (`employer.salary`, else the gross salary), which is TXP-10's "salary". The employer component above
 * `min(7.5%, rate) × min(salary, 34,423)` is the employee's work income when paid (TXP-10) and is taxed at the
 * person's brackets (TXG-02) on the gross salary; that tax is withheld from the salary, so the fund's balance
 * (`detail.grossBalance`) holds the whole deposit and the line's value is that balance less the tax at face value.
 * National Insurance on it is not modelled. The exit is blocked as for the own money (F-49, G-03).
 *
 * As F-52 reads: the payslip rates apply to the whole salary as entered, since PEN-04 caps only the mandatory
 * minimum at the average wage and the payslip is what the employer deposits (S28's 1,875 a month is 12.5% of a
 * 15,000 salary, above the average wage), unless `employer.salary` names a lower salary the employer deposits on,
 * as F-67's pension visual does with `min(salary, average wage)`.
 */
export function employerLinePension(input: PensionInput, ctx: RunContext): PensionEmployerLine {
  return acrossReadings(ctx, (c) => employerLinePensionUnder(input, c), EMPLOYER_LINE_FIELDS);
}

/** `employerLinePension` under the readings `ctx` holds (method §13). */
function employerLinePensionUnder(input: PensionInput, ctx: RunContext): PensionEmployerLine {
  check(input);
  const p = input.pension;
  if (p.employment !== "employee" || !p.employer) throw new RangeError("pension.employer is required for the employer line (A-12)");
  const book = ruleBook(ctx, { inflation: input.market.inflation });
  const { goal } = input;
  const first = goal.firstMonth ?? 1;
  const T = goal.months;
  const I = cpiPath(input.market.inflation, T);
  const tally = new Tally();
  const salary = p.monthlySalary;
  const deposited = depositSalary(p);
  const month = employerMonthly(p);
  const gross = Array.from({ length: T + 1 }, (_, m) => (m === 0 ? 0 : month));
  commonFlags(book, tally, input);
  const out = ledger(book, tally, input, gross, gross.map(() => 0), T, I);

  // TXP-10: employer component above the exempt limit. TXP-11: the severance ceiling, applied monthly as 1/12 of the yearly
  // amount (Income Tax circular 4/2019 s.2.1.1); a severance deposit above it is work income at
  // deposit, which this run does not tax yet, so it is flagged under the rule.
  // the tax on the employer's excess, paid from the salary when deposited, is a tax during the run (F-52), on its own line (`TaxLine`)
  const salaryTax = book.on("taxDuring", "salaryTax");
  const ceiling = salaryTax.amount("TXP-10", "employer_ceiling");
  const exemptPct = salaryTax.rate("TXP-10", "employer_exempt_pct");
  const pensionPart = p.employer.pensionRate * deposited;
  const excessMonthly = Math.max(0, pensionPart - Math.min(exemptPct, p.employer.pensionRate) * Math.min(deposited, ceiling));
  // the severance ceiling decides only the flag, so it is looked at: the run taxes no severance above it
  if (p.employer.severanceRate * deposited > salaryTax.peek.amount("TXP-11", "severance_ceiling") / 12) tally.flag("TXP-11");
  const perYear = new Map<number, number>();
  for (let m = 1; m <= T; m++) perYear.set(taxYearOf(m, first), (perYear.get(taxYearOf(m, first)) ?? 0) + excessMonthly);
  let depositTax = 0;
  // F-119: the brackets of each year the excess is paid in, taken only where there is an excess to tax
  for (const [y, x] of perYear) {
    const paid = deductionValue(salaryTax.inYear(y).peek.brackets("TXG-02", "brackets"), 12 * salary + x, x);
    depositTax += paid;
    // F-52's tax reads twelve months of the salary at the personal-effort brackets, whatever the age
    tally.capitalTax(y, paid, taxedBeside(salaryTax, input.profile, 0, first, 12 * salary, false));
  }
  if (excessMonthly > 0) for (const y of perYear.keys()) salaryTax.inYear(y).took("TXG-02");
  // G-23: the credit points every resident has that the tax on the salary leaves unused could lower this tax, leaving the line more
  if (reachesTie(ctx, tally.pointsUnused(salaryTax, input.profile), out.balance - depositTax)) tally.flag("G-23", undefined, undefined, "tax");

  const exit = blockedWrapperExit("F-49", out.balance);
  if (exit.gap) tally.flag(exit.gap);
  for (const q of exit.openQuestions) tally.flag(q);
  // the rules of the blocked exit govern the withdrawal's tax, which the run does not compute (G-03): they are looked at and set no number
  citeIfPresent(book.on("taxAtExit").peek, exit.ruleIds);
  const result = tally.result(book, {
    exitMonth: T,
    nominal: out.balance - depositTax,
    index: I,
    taxAtExit: 0,
    outcome: { code: "listed-not-ranked", reason: "B2" },
    formulas: ["F-08", "F-27", "F-11", "F-15", "F-16", "F-52", "F-53", "F-49"],
    detail: { grossBalance: out.balance, employerDeposits: month * T, depositTax, insurance: out.insurance },
  });
  return { ...result, line: "only-available-here", ranked: false, exit };
}
