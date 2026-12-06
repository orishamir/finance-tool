// Provident-family wrappers without a deposit-side tax effect: kupat gemel lehashkaa and the own-money
// part of a keren hishtalmut. F-08 with no trade (F-27), F-11, F-15, F-16, the section 8 ceiling and lock,
// and the exits F-44 and F-46.
import { perYear } from "@finance-tool/schema";
import { balanceFee, depositFee, discountEnd, feeForMonth, type Discount } from "../formulas/fees.ts";
import { deductionValue, equalNetOutlay, pointsFloor, spreadReliefByYear, taxLessPoints } from "../formulas/deposit-side.ts";
import { studyFundEarlyWithdrawal } from "../formulas/early-withdrawal.ts";
import { bracketTaxOnTopSlice, hishtalmutExitTax, kglExitTax } from "../formulas/exit-tax.ts";
import { annualToMonthly, contributions, cpiPath, taxYearOf, type Goal } from "../formulas/time.ts";
import { BlockedError, RecordInputError, ruleBook } from "../resolver.ts";
import { acrossReadings } from "../open-readings.ts";
import { RUN_RESULT_FIELDS, type ResultFields, type Outcome, type RunContext, type RunResult } from "../result.ts";
import { exitTax, lookedAt, otherIncomeOf, reachesSixty, reachesTie, SAME_GROSS, sixtyLowered, surtaxOn, Tally, taxedBeside, unlessBlocked, type Profile } from "./common.ts";

export interface ProvidentInput {
  readonly wrapper: "kupat-gemel-lehashkaa" | "keren-hishtalmut";
  readonly goal: Goal;
  readonly market: { readonly grossReturn: number; readonly inflation: number };
  /**
   * Fee rates as fractions: deposit fee (F-11), balance fee (F-15), direct expenses (A-18), and a discount on either (A-19):
   * `discount` holds the balance fee's period and the list rate it reverts to, `depositDiscount` the deposit fee's (F-16).
   */
  readonly fees: { readonly deposit: number; readonly balance: number; readonly direct: number; readonly discount?: Discount; readonly depositDiscount?: Discount };
  /**
   * A-12 for a study fund: employment, salary, and the month the 6-year clock started (KH-11).
   * `earlyWithdrawal` is the person's opt-in to withdraw at the horizon when the fund is still locked (B3,
   * F-47). `money: "employer"` runs the employer's deposits (F-52): their
   * benefited part is `TXH-01`'s share of the determining salary, and the part above it is taxed as salary
   * when paid, so the run returns the value net of that tax.
   */
  readonly hishtalmut?: {
    readonly employment: "employee" | "self-employed";
    readonly monthlySalary?: number;
    readonly clockStartMonth: number;
    readonly earlyWithdrawal?: boolean;
    readonly money?: "own" | "employer";
    /**
     * Of `goal.monthly`, the part the employer pays (an employee's own money and the employer's together, as a
     * payslip shows them, S42). The own part is benefited up to TXH-08's share of the determining salary, the
     * employer's up to TXH-01's; an employer part above that limit is salary when paid (F-52, TXH-03) and runs
     * separately inside the same run (its salary tax is subtracted from the value, its gains are taxed at exit).
     */
    readonly employerMonthly?: number;
    /**
     * The salary rises with prices, as the deposits do (A-04), so each month's benefited limit is the rule's share of that
     * month's salary. The determining salary's ceiling is held at today's amount: it is not linked to the index and moves
     * only with its agreement (TXH-02). The run's deposits are then limited as a payslip's are; without this the limit stands
     * at today's salary and a deposit exactly at the limit crosses it in the first month that prices rise (F-96). The salary the
     * brackets are read at stays as entered; the brackets themselves are each tax year's (F-119).
     * An employee's run of one kind of money with real contributions only: a split (`employerMonthly`) or flat deposits
     * would limit the deposits by a salary that does not match them.
     */
    readonly salaryFollowsPrices?: boolean;
  };
  /**
   * Deposits every `months` months from `firstMonth` instead of every month: `goal.monthly` is then the
   * amount of each deposit (a self-employed person's yearly December deposit, S26).
   */
  readonly depositsEvery?: { readonly months: number; readonly firstMonth: number };
  readonly profile: Profile;
}

interface Pot {
  // oxlint-disable-next-line finance/mutable-field -- the ledger's working balance, grown, charged and added to in place each month
  balance: number;
  /** Deposits with the CPI index of their month, for the real gain. */
  // oxlint-disable-next-line finance/mutable-field, finance/mutable-array -- the ledger's working list, added to as each deposit lands
  deposits: { readonly amount: number; readonly index: number }[];
}

export type ProvidentResult = RunResult & { readonly routed: readonly { readonly month: number; readonly amount: number }[] };

/** The fields of a provident run's result (`ResultFields`): what was routed past the ceiling is an output. */
export const PROVIDENT_RESULT_FIELDS: ResultFields<ProvidentResult> = { ...RUN_RESULT_FIELDS, routed: "output" };

/**
 * F-27 Provident family: no tax while invested (TXK-03, TXH-18). Each month the deposit, less the deposit
 * fee, is added; the balance grows at r_g; the balance fee and the direct expenses are a twelfth of their
 * annual rate on the month-end balance (F-15). A kupat gemel lehashkaa takes deposits up to its yearly
 * ceiling (KGL-02 to KGL-04) and routes the rest (F-05). A study fund keeps benefited and excess deposits
 * apart (TXH-08) and is locked for 6 years from the first payment (TXH-09); when the horizon is earlier,
 * contributions stop at the horizon and the value is shown at the first lawful exit (B3, product D16).
 * F-33 Everything else: the deposit is the net outlay, `D_m = C_m` (TXK-01, TXH-04); no deduction or credit.
 */
export function runProvident(input: ProvidentInput, ctx: RunContext): ProvidentResult {
  return acrossReadings(ctx, (c) => runProvidentUnder(input, c), PROVIDENT_RESULT_FIELDS);
}

/**
 * `runProvident` under the readings `ctx` holds (method §13). `floor` values a self-employed study fund's deduction (TXH-05) against the
 * year's tax less the credit points every resident has (`taxLessPoints`, `pointsFloor`): the run made beside the person's to bound G-23,
 * which raises no flag of its own.
 */
function runProvidentUnder(input: ProvidentInput, ctx: RunContext, floor = false): ProvidentResult {
  const book = ruleBook(ctx, { inflation: input.market.inflation });
  const { goal, fees, profile } = input;
  const kgl = input.wrapper === "kupat-gemel-lehashkaa";
  const tally = new Tally();
  const formulas = ["F-08", "F-27", "F-11", "F-15", "F-16"];

  // Caps on fee rates (F-11, F-15): PF-02 for provident funds and kupat gemel lehashkaa; PF-06 for a
  // study fund, which has no deposit-fee item at all. Each is looked at, and taken on its fee line where it cut a fee.
  const balanceRule = kgl ? "PF-02" : "PF-06";
  const balanceCap = book.on("fees", "balance").peek.rate(balanceRule, "balance_cap");
  const depositCap = kgl ? book.on("fees", "deposit").peek.rate("PF-02", "deposit_cap") : 0;
  let balanceCapCut = false;
  let depositCapCut = false;
  // the direct expenses are charged on their own line (PF-10)
  if (fees.direct > 0) book.on("fees", "direct").cite("PF-10");
  else tally.flag("G-14");
  // PF-13's minimum is looked at on the line of a discount, and taken on the line whose discount it extended
  const minDiscountMonths = 12 * book.on("fees", fees.discount || !fees.depositDiscount ? "balance" : "deposit").peek.amount("PF-13", "min_discount_years");
  let depositDiscountExtended = false;
  let balanceDiscountExtended = false;
  // the exemption while invested zeroes the tax during the run
  book.on("taxDuring").cite(kgl ? "TXK-03" : "TXH-18");

  // Section 8: lawful exit. A study fund is locked until 6 years after its first payment (TXH-09).
  let exitMonth = goal.months;
  let outcome: Outcome = { code: "eligible" };
  let early = false;
  // TXH-08: an employee's benefited deposit is a share of each month's determining salary; a
  // self-employed person's is a yearly amount. The limits are looked at on the deposit, and taken there where they cut a deposit
  // (`limitsCut`).
  const onDeposit = book.on("deposit");
  let benefitedMonthly = Infinity;
  let benefitedYearly = Infinity;
  let employerLimit = Infinity;
  // the share of the determining salary an employee's run is limited by (TXH-08 for own money, TXH-01 for the employer's), and the
  // determining salary's ceiling (TXH-02)
  let shareRule: "TXH-01" | "TXH-08" = "TXH-08";
  let share = 0;
  let determiningCap = Infinity;
  // the month the six years from the first payment end (TXH-09): an exit before it is exempt under the short lock (TXH-10)
  let sixYearsEnd = -Infinity;
  if (!kgl) {
    const h = input.hishtalmut!;
    const term = book.on("term");
    sixYearsEnd = h.clockStartMonth + 12 * term.amount("TXH-09", "lock_years");
    let lockMonth = sixYearsEnd;
    // TXH-10: 3 years from the first payment instead of 6 for a person who has reached retirement age. The
    // exit is lawful once both 3 years have passed and the person is at that age. Which age of the Retirement
    // Age Law applies is an inference (KH-12: the s.3 age); the profile has no sex, so the higher age, 67
    // (PEN-26, also the mandatory age for both), is used and the exit is never earlier than the law allows.
    if (profile.ageAtStart !== undefined) {
      // the age and the short lock are looked at, and taken where the short lock moves the exit
      const reached = 12 * (term.peek.amount("PEN-26", "retirement_age_men") - profile.ageAtStart);
      const short = Math.max(h.clockStartMonth + 12 * term.peek.amount("TXH-10", "lock_years"), reached);
      if (short < lockMonth) {
        // the short lock moves the exit only where the six years end after the horizon: not where both run past it with an early
        // withdrawal opted into, which exits at the horizon either way
        if (lockMonth > goal.months && !(h.earlyWithdrawal && short > goal.months)) {
          book.profile("age");
          term.took("TXH-10");
          term.took("PEN-26");
          term.label("reading", "KH-12");
        } else term.peek.cite("KH-12");
        lockMonth = short;
      }
    }
    if (lockMonth > goal.months) {
      // B3: still locked at the horizon. Unless the person opts into early withdrawal (F-47), the value is
      // shown at the first lawful exit; with it, the run exits at the horizon and F-47 taxes it.
      if (h.earlyWithdrawal) early = true;
      else {
        exitMonth = lockMonth;
        outcome = { code: "listed-not-ranked", reason: "B3", untilMonth: lockMonth };
      }
    }
    if (h.salaryFollowsPrices && (h.employerMonthly !== undefined || goal.contributions === "nominal")) {
      throw new RecordInputError("hishtalmut.salaryFollowsPrices limits deposits that rise with the salary: it does not take employerMonthly or nominal contributions");
    }
    if (h.employment === "employee") {
      determiningCap = onDeposit.peek.amount("TXH-02", "determining_salary_cap");
      const determining = Math.min(h.monthlySalary ?? 0, determiningCap);
      // TXH-08: own deposit benefited up to 2.5% of the determining salary; TXH-01: the employer's up to 7.5%.
      shareRule = h.money === "employer" ? "TXH-01" : "TXH-08";
      share = shareRule === "TXH-01" ? onDeposit.peek.rate("TXH-01", "employer_exempt_pct") : onDeposit.peek.rate("TXH-08", "own_benefited_pct");
      benefitedMonthly = share * determining;
      if (h.employerMonthly !== undefined) {
        if (h.money === "employer") throw new RecordInputError("hishtalmut.employerMonthly splits goal.monthly into own and employer money; money: \"employer\" runs the employer's alone");
        if (h.employerMonthly < 0 || h.employerMonthly > goal.monthly) throw new RangeError(`employerMonthly ${h.employerMonthly} must be between 0 and goal.monthly`);
        employerLimit = onDeposit.peek.rate("TXH-01", "employer_exempt_pct") * determining;
        // F-52: the part of the employer's deposit above this limit is salary when paid (TXH-03) and runs
        // separately below; the part up to the limit stays benefited (TXH-01).
        if (h.employerMonthly > employerLimit) book.on("taxDuring", "salaryTax").cite("TXH-03");
      }
    } else {
      benefitedYearly = onDeposit.peek.amount("TXH-08", "self_employed_benefited");
    }
    formulas.push("F-46");
  } else {
    // the ceiling and when it is checked are looked at, and taken where a deposit was cut
    book.on("deposit").peek.cite("KGL-02");
    book.on("deposit").peek.cite("KGL-04");
    formulas.push("F-05", "F-44");
  }
  // F-120: KGL-03's yearly ceiling is linked to the CPI every 1 January (Provident Funds Law s.22(א)), so each tax year reads its own
  let ceiling = kgl ? book.on("deposit").peek.amount("KGL-03", "ceiling") : Infinity;
  let ceilingCut = false;

  const T = exitMonth;
  const first = goal.firstMonth ?? 1;
  const I = cpiPath(input.market.inflation, T);
  const C = contributions(goal, I);
  const g = annualToMonthly(perYear(input.market.grossReturn));
  const benefited: Pot = { balance: 0, deposits: [] };
  const excess: Pot = { balance: 0, deposits: [] };
  const routed: { month: number; amount: number }[] = [];
  let yearTotal = 0;
  let benefitedLeft = benefitedYearly;
  let discountExtended = false;
  tally.point(0, 1, 0);

  const hish = input.hishtalmut;
  const employerMoney = !kgl && hish?.money === "employer";
  const due = (m: number) => !input.depositsEvery || (m >= input.depositsEvery.firstMonth && (m - input.depositsEvery.firstMonth) % input.depositsEvery.months === 0);

  // F-30 for a self-employed study fund: the deduction (TXH-05, 4.5% of income up to the ceiling) is worth
  // the tax it saves at the person's brackets (TXG-02); the gross deposit is the one whose net cost is the
  // outlay. Without the person's income there is no run: "missing input" (F-83).
  let grossDeposits: readonly number[] = [...C];
  // F-97: a self-employed person's whole tax year of deposits at the entered amounts, before the tax back (the amount now and the deposits
  // due in twelve months of the grid), so the standing is the same whatever month the run starts in; A-30: a yearly cap reached in the first
  // tax year
  const fullYearNet = goal.amountNow + goal.monthly * Array.from({ length: 12 }, (_, i) => i + 1).filter(due).length;
  let fullYearGross = fullYearNet;
  let firstYearCapBinds = false;
  let reliefTotal = 0;
  let reliefToday = 0;
  let deductionCap = 0;
  let floorDiffers = false;
  if (!kgl && hish?.employment === "self-employed" && !employerMoney) {
    if (profile.annualIncome === undefined) {
      throw new RecordInputError("profile.annualIncome is missing: a self-employed study fund's deduction (TXH-05, F-30) needs the person's income");
    } else {
      const income = profile.annualIncome;
      book.profile("income");
      const relief = book.on("relief");
      deductionCap = relief.rate("TXH-05", "deduction_pct") * Math.min(income, relief.amount("TXH-05", "income_ceiling"));
      const outlay = C.map((c, m) => (m === 0 || (m <= goal.months && due(m)) ? c : 0));
      // what a deduction of `x` saves in a tax year (TXH-05, F-30): the year's tax at the brackets on the income less the same on the income
      // less `x`; at the floor (G-23), each of the two less the credit points every resident has, which are looked at in every year with a
      // deduction so a page ships them whatever the plan
      const deductionSaves = (ofYear: typeof relief, atPoints: boolean) => {
        const brackets = ofYear.brackets("TXG-02", "brackets");
        const atFloor = taxLessPoints(brackets, pointsFloor(ofYear));
        return (x: number) => (atPoints ? atFloor.on(income) - atFloor.on(income - x) : deductionValue(brackets, income, x));
      };
      // F-119: each tax year's ceiling and brackets; the ceiling, an amount s.120ב moves, is looked at and taken where it is below the income.
      // `atPoints` at the floor of credit points, whose year reads the same rules as the person's
      const grossOfYear = (y: number, netYear: number, atPoints = floor) => {
        const ofYear = relief.inYear(y);
        const ceiling = ofYear.peek.amount("TXH-05", "income_ceiling");
        if (income > ceiling) ofYear.took("TXH-05");
        const cap = ofYear.rate("TXH-05", "deduction_pct") * Math.min(income, ceiling);
        const saves = deductionSaves(ofYear, atPoints);
        const gross = equalNetOutlay(netYear, (d) => saves(Math.min(d, cap)));
        // A-30: the deduction's yearly cap reached in the run date's tax year, which the run starts with nothing deposited in
        if (atPoints === floor && y === 1 && gross > cap + 1e-6) firstYearCapBinds = true;
        return gross;
      };
      grossDeposits = spreadReliefByYear(outlay, first, taxYearOf, (y, netYear) => grossOfYear(y, netYear));
      // F-97: that whole year grossed up for the tax back at the run date's year's cap and brackets
      const fullYearAt = (atPoints: boolean) => {
        const saves = deductionSaves(relief, atPoints);
        return equalNetOutlay(fullYearNet, (d) => saves(Math.min(d, deductionCap)));
      };
      fullYearGross = fullYearAt(floor);
      // G-23: the deduction (TXH-05) is valued at the brackets, which leave out the person's credit points, so it may be smaller; the run
      // with it at the floor bounds it, below, where at the floor some year's deposits, or F-97's whole year, are other than the person's
      if (!floor && grossDeposits.some((d, m) => d > (C[m] ?? 0) + 1e-9)) {
        const atFloor = spreadReliefByYear(outlay, first, taxYearOf, (y, netYear) => grossOfYear(y, netYear, true));
        floorDiffers = Math.abs(fullYearAt(true) - fullYearGross) > SAME_GROSS || atFloor.some((d, m) => Math.abs(d - (grossDeposits[m] ?? 0)) > SAME_GROSS);
      }
      formulas.push("F-30");
    }
  }

  // F-52: what the employer pays above the benefited limit is the employee's salary when paid (TXH-03):
  // income tax at the brackets (TXG-02) and National Insurance and health (TXG-35: National Insurance's circular 1473 puts the
  // excess in that base as imputed value, "זקיפת שווי", TXH-26), so it is added on top of the salary and charged at the rates
  // of the sum. Only the month is the rule base's inference (TXH-26, from TXH-03's "when paid"); with the same salary every
  // month it changes nothing, and the run does not show it.
  const employerExcessByYear = new Map<number, number>();
  const employerExcessTodayByYear = new Map<number, number>();
  let employerPaidToday = 0;
  let employerSocial = 0;
  // F-97: where the deposits stand against the limit
  let firstExcessMonth: number | null = null;
  const salary = hish?.monthlySalary ?? 0;
  const employerOverActive = !kgl && hish?.employerMonthly !== undefined && hish.employerMonthly > employerLimit;
  // the salary tax on the employer's excess (F-52) is a tax during the run, on its own line (`TaxLine`)
  const salaryTax = book.on("taxDuring", "salaryTax");
  // the employer's exempt limit (TXH-01) sets the salary tax: what is above it is taxed, and up to it the exemption makes the tax none
  if (employerMoney || employerOverActive) salaryTax.rate("TXH-01", "employer_exempt_pct");
  const social = employerMoney || employerOverActive
    ? {
        reducedUpTo: salaryTax.amount("TXG-35", "reduced_threshold"),
        maxIncome: salaryTax.amount("TXG-35", "max_income"),
        reduced: salaryTax.rate("TXG-35", "reduced_rate"),
        full: salaryTax.rate("TXG-35", "full_rate"),
      }
    : undefined;

  // the month's salary: the entered salary, or that salary moved with prices (F-96)
  const salaryOfMonth = (m: number) => (hish?.salaryFollowsPrices ? salary * I[m]! : salary);
  // F-96: the benefited limit of the month's own salary, under the ceiling that does not move (TXH-02)
  const limitOfMonth = (m: number) => {
    if (!hish?.salaryFollowsPrices || hish.employment !== "employee") return benefitedMonthly;
    return share * Math.min(salaryOfMonth(m), determiningCap);
  };
  // the salary a month's limit is a share of is above the determining salary's ceiling (TXH-02)
  const capBinds = (m: number) => salaryOfMonth(m) > determiningCap;
  // the limits that cut a deposit (a part of it above them goes to the excess), each taken on the deposit after the loop, on the exit's tax
  // where the excess is taxed, and on the salary tax where the employer's money above its limit is taxed (F-52)
  const limitsCut = new Set<string>();
  // F-119: the tax years whose self-employed benefited amount (TXH-08), each its own year's, cut a deposit
  const yearlyLimitCutIn = new Set<number>();
  let salaryCapCut = false;

  const deposit = (amount: number, eventMonth: number, outlay = amount) => {
    if (amount <= 0) return;
    let accepted = amount;
    if (kgl) {
      accepted = Math.min(amount, Math.max(0, ceiling - yearTotal));
      yearTotal += accepted;
      if (accepted < amount) {
        ceilingCut = true;
        routed.push({ month: eventMonth, amount: amount - accepted });
        if (taxYearOf(eventMonth, first) === 1) firstYearCapBinds = true;
      }
    }
    const share = accepted / amount;
    tally.paidIn += outlay * share;
    reliefTotal += (amount - outlay) * share;
    reliefToday += ((amount - outlay) * share) / I[eventMonth]!;
    // F-16: a discounted deposit fee reverts to its list rate when the period ends, no earlier than PF-13's minimum
    const dep = feeForMonth(fees.deposit, fees.depositDiscount, minDiscountMonths, eventMonth, endsBy);
    discountExtended ||= dep.extended;
    depositDiscountExtended ||= dep.extended;
    // a study fund's deposit-fee cap is no rule's figure but 0, its fee item absent
    if (kgl && dep.rate > depositCap && accepted > 0) depositCapCut = true;
    const fee = depositFee(dep.rate, depositCap, accepted);
    tally.fee("deposit", fee);
    const net = accepted - fee;
    // S42: the employer part of the monthly deposit up to TXH-01's limit is all benefited; the part above the
    // limit is salary when paid (F-52, TXH-03) and goes with the excess.
    const empWithinFrac = hish?.employerMonthly !== undefined && eventMonth > 0 && goal.monthly > 0 ? Math.min(hish.employerMonthly, employerLimit) / goal.monthly : 0;
    const empOverFrac = hish?.employerMonthly !== undefined && eventMonth > 0 && goal.monthly > 0 ? Math.max(0, hish.employerMonthly - employerLimit) / goal.monthly : 0;
    const employerPart = net * empWithinFrac;
    const employerOver = net * empOverFrac;
    const ownPart = net - employerPart - employerOver;
    const limit = limitOfMonth(eventMonth);
    const left = benefitedLeft;
    const inBenefit = employerPart + Math.min(ownPart, limit, left);
    benefitedLeft -= inBenefit - employerPart;
    // the month's share of the salary (an employee's) or what is left of the yearly amount (a self-employed person's) cut the deposit
    if (ownPart - Math.min(limit, left) > 1e-6) {
      if (limit <= left) {
        limitsCut.add(shareRule);
        if (capBinds(eventMonth)) limitsCut.add("TXH-02");
      } else {
        limitsCut.add("TXH-08");
        yearlyLimitCutIn.add(taxYearOf(eventMonth, first));
      }
    }
    if (employerOver > 1e-6) {
      limitsCut.add("TXH-01");
      if (capBinds(eventMonth)) limitsCut.add("TXH-02");
    }
    if (net - inBenefit > 1e-6) {
      firstExcessMonth ??= eventMonth;
      // A-30: the self-employed benefited amount is yearly (TXH-08); an employee's limit is the month's
      if (Number.isFinite(benefitedYearly) && taxYearOf(eventMonth, first) === 1) firstYearCapBinds = true;
    }
    const over = employerMoney ? net - inBenefit : employerOver;
    if (social && over > 0) {
      if (capBinds(eventMonth)) salaryCapCut = true;
      const y = taxYearOf(eventMonth, first);
      employerExcessByYear.set(y, (employerExcessByYear.get(y) ?? 0) + over);
      employerExcessTodayByYear.set(y, (employerExcessTodayByYear.get(y) ?? 0) + over / I[eventMonth]!);
      const band = (lo: number, hi: number) => Math.max(0, Math.min(salary + over, hi) - Math.max(salary, lo));
      const socialNow = social.reduced * band(0, social.reducedUpTo) + social.full * band(social.reducedUpTo, social.maxIncome);
      employerSocial += socialNow;
      employerPaidToday += socialNow / I[eventMonth]!;
    }
    const pots: [Pot, number][] = [
      [benefited, inBenefit],
      [excess, net - inBenefit],
    ];
    for (const [pot, part] of pots) {
      if (part <= 0) continue;
      pot.balance += part;
      pot.deposits.push({ amount: part, index: I[eventMonth]! });
    }
  };

  // PF OQ18 (D87): whether a manager may end a discount early for a member who deposits once and never again (circular 2017-9-15
  // s.3(ב)(1), six months after payments stop) is open; the run takes the cautious reading (guidelines/research.md step 6): the
  // discount holds for PF-14's months (six) and the fee without it is charged after them. PF-14 is read only where the case can arise.
  let laterDeposit = false;
  for (let m = 1; m <= Math.min(T, goal.months); m++) if (due(m) && (grossDeposits[m] ?? 0) > 0) laterDeposit = true;
  const stopMonths = Boolean(fees.discount || fees.depositDiscount) && !laterDeposit ? book.on("fees", fees.discount ? "balance" : "deposit").peek.amount("PF-14", "months_after_deposits_stop") : undefined;
  const oneDeposit = stopMonths !== undefined && T > stopMonths;
  const endsBy = oneDeposit ? stopMonths : undefined;
  // PF-14's end is taken on the balance fee where it cuts that discount short; the deposit fee is charged on the first deposit alone,
  // inside any discount, so the end never changes it
  if (endsBy !== undefined && fees.discount && discountEnd(fees.discount, minDiscountMonths) > endsBy) book.on("fees", "balance").took("PF-14");

  for (let m = 1; m <= T; m++) {
    if (m > 1 && taxYearOf(m, first) !== taxYearOf(m - 1, first)) {
      yearTotal = 0;
      if (kgl) ceiling = book.on("deposit").inYear(taxYearOf(m, first)).peek.amount("KGL-03", "ceiling");
      // F-119: the self-employed benefited amount of the new tax year
      benefitedLeft = hish?.employment === "self-employed" ? onDeposit.inYear(taxYearOf(m, first)).peek.amount("TXH-08", "self_employed_benefited") : benefitedYearly;
    }
    if (m === 1) deposit(grossDeposits[0]!, 0, C[0]);
    if (m <= goal.months && due(m)) deposit(grossDeposits[m]!, m, C[m]);

    const { rate, extended } = feeForMonth(fees.balance, fees.discount, minDiscountMonths, m, endsBy);
    discountExtended ||= extended;
    balanceDiscountExtended ||= extended;
    for (const pot of [benefited, excess]) {
      pot.balance *= 1 + g;
      if (rate > balanceCap && pot.balance > 0) balanceCapCut = true;
      const bal = balanceFee(rate, balanceCap, pot.balance);
      const direct = (fees.direct / 12) * pot.balance;
      tally.fee("balance", bal);
      tally.fee("direct", direct);
      pot.balance -= bal + direct;
    }
    tally.point(m, I[m]!, benefited.balance + excess.balance);
  }
  if (discountExtended) tally.flag("PF-13");
  if (depositDiscountExtended) book.on("fees", "deposit").took("PF-13");
  if (balanceDiscountExtended) book.on("fees", "balance").took("PF-13");
  if (depositCapCut) book.on("fees", "deposit").took("PF-02");
  if (balanceCapCut) book.on("fees", "balance").took(balanceRule);
  if (ceilingCut) for (const id of ["KGL-02", "KGL-03", "KGL-04"]) book.on("deposit").took(id);
  for (const id of limitsCut) onDeposit.took(id);
  for (const y of yearlyLimitCutIn) onDeposit.inYear(y).took("TXH-08");
  if (salaryCapCut) salaryTax.took("TXH-02");
  if (oneDeposit) tally.flag("PF-OQ18");
  // A-30: the run's first tax year holds only the months from the run date, and a yearly cap reached in it assumes nothing was deposited
  // earlier that year
  if (firstYearCapBinds && first > 1) tally.flag("A-30", 1);

  const gross = benefited.balance + excess.balance;
  // The real gain: each deposit indexed by I_T / I_deposit. When the CPI fell over a deposit's life its linkage is not a
  // gain, so that deposit counts at its amount and the taxable gain never exceeds the gains withdrawn (s.3(ה4)(3) deems the
  // gains withdrawn interest and carves out only gains equal to linkage, TXK-05, TXK-07; read with TXS-02, method F-44).
  const fellFor = (pot: Pot) => pot.deposits.some((d) => I[T]! < d.index);
  const realGain = (pot: Pot) => pot.balance - pot.deposits.reduce((s, d) => s + (I[T]! >= d.index ? (d.amount * I[T]!) / d.index : d.amount), 0);
  const nominalGain = (pot: Pot) => pot.balance - pot.deposits.reduce((s, d) => s + d.amount, 0);
  // oxlint-disable-next-line finance/mutable-field -- the exit's named figures, each set by the branch of the exit that computes it
  const detail: Record<string, number> = { grossBalance: gross };
  let taxAtExit: number;

  const exit = book.on("taxAtExit");
  if (kgl) {
    // F-44: 25% of the real gain (TXK-07, primary); TXK-06 is the up-to-25% rate on the deemed interest.
    exit.cite("TXK-05");
    const realRate = exit.rate("TXK-07", "rate");
    exit.cite("TXK-06");
    const real = realGain(benefited);
    if (fellFor(benefited)) exit.label("reading", "TXK-07");
    const flatTax = kglExitTax(real, realRate);
    // F-42 at this exit: from 60 the reduced brackets apply first to this deemed interest, since s.125C(b) is a
    // maximum rate and s.121(ב)(1) gives the reduced brackets to all taxable income of an individual aged 60 or over; the
    // gains are the top slice above the other income Y, each part at min(bracket, 25%) (TXK-06, TXG-04, TXG-07). The manager
    // withholds 25% of the gains with no age rule, and nothing from the principal with its linkage (TXK-26, the Tax Authority's
    // file 856; reg. 3(א)'s text reads 20%, and which provision sets 25% is open, TXK OQ3). The final tax is
    // settled against it in the annual return: money comes back on a part whose bracket is below 25% (TXK-26). The run flags
    // that settlement (TXK-26), not G-21, whose evidence is a bank's or TASE member's withholding. With the refund not claimed
    // (A-14 off) the run keeps the flat 25% and flags the relief it leaves out (TXK-06); with a 25% withholding that is the tax
    // withheld (until the record read 20% and this figure was called an upper bound; golden S51 is unchanged).
    let incomeTax = flatTax;
    if (reachesSixty(exit, profile, T, first)) {
      exit.peek.cite("TXG-07");
      formulas.push("F-42");
      if (profile.refundClaimed === false) tally.flag("TXK-06");
      else {
        const ofYear = exit.inYear(taxYearOf(T, first));
        incomeTax = bracketTaxOnTopSlice(otherIncomeOf(profile), Math.max(0, real), ofYear.peek.brackets("TXG-04", "brackets"), realRate);
        sixtyLowered(ofYear, profile, incomeTax, flatTax, ["TXG-04", "TXG-07"]);
        // the 25% withheld is settled by the annual return to the tax above: it sets no figure, and the flag says the settlement
        exit.peek.cite("TXK-26");
        tally.flag("TXK-26");
      }
      detail.fullRateTax = flatTax;
    }
    const s = surtaxOn(exit, profile, real, 0, taxYearOf(T, first));
    taxAtExit = incomeTax + s.general + s.onCapital;
    tally.capitalTax(taxYearOf(T, first), incomeTax, taxedBeside(exit, profile, T, first, otherIncomeOf(profile, salary)));
    detail.realGain = real;
    // No National Insurance or health contributions on the gains: they are income taxed under s.125C(b)-(c) (TXK-27, G-11 answered for the lump sum).
    exit.cite("TXK-27");
    // G-02 (the exit base) is answered by law, so no flag: the base is TXK-07's, cited above.
  } else {
    // F-46: benefited money is exempt (TXH-09); gains on the excess are taxed at 25% of their real gain
    // (TXH-11; the real base is the Ministry of Finance Chief Economist paper's, primary).
    const excessReal = realGain(excess);
    if (excess.deposits.length > 0 && !early && fellFor(excess)) exit.label("reading", "TXH-11");
    taxAtExit = 0;
    // after the lock the benefited money's exemption zeroes its tax at exit: TXH-09's, which says what it covers, and before the six years
    // TXH-10's, whose three years for a person at retirement age stand in for them
    if (!early && benefited.deposits.length > 0) {
      exit.took("TXH-09");
      if (T < sixYearsEnd) exit.took("TXH-10");
    }
    if (early) {
      // F-47: early withdrawal at the horizon, opted into (B3). All gains, benefited or not, are taxed at
      // the s.121 rates; the benefited employer deposits are work income when received. G-27: NI and
      // health on the gains are not modelled.
      const y = otherIncomeOf(profile, salary);
      const sixty = reachesSixty(exit, profile, T, first);
      // the brackets the gains and the employer's deposits fall into start above the person's income, where the profile holds one, and
      // which brackets they are is the age's (TXG-04 from 60, else TXG-02)
      if ((profile.otherIncome ?? profile.annualIncome) !== undefined) book.profile("income");
      const gains = nominalGain(benefited) + nominalGain(excess);
      const employerDeposits = employerMoney ? benefited.deposits.reduce((a, d) => a + d.amount, 0) : 0;
      // F-119: the brackets and the threshold of the exit's tax year
      const exitYear = taxYearOf(T, first);
      // the brackets of the employer's deposits are looked at, and taken where there are such deposits and the tax is the one computed
      // rather than the one withheld
      const workRule = sixty ? "TXG-04" : "TXG-02";
      const refundClaimed = profile.refundClaimed !== false;
      const t = studyFundEarlyWithdrawal(exit.inYear(exitYear), {
        gains,
        employerDeposits,
        otherIncome: y,
        sixtyOrOver: sixty,
        refundClaimed,
        workBrackets: exit.inYear(exitYear).peek.brackets(workRule, "brackets"),
      });
      if (employerDeposits > 0 && refundClaimed) exit.inYear(exitYear).took(workRule);
      // the employer's deposits taxed here are the benefited ones, which the limits that cut a deposit capped: those limits set the tax
      // either way, as work income or as the withholding's base. All gains are taxed whatever the limit, so own money takes none.
      if (employerDeposits > 0) for (const id of limitsCut) exit.took(id);
      // from 60 the age brought in TXG-04's brackets only where they set the tax: the refund claimed, on gains or employer deposits (TXG-04
      // is then taken above); with the refund not claimed the tax is the withholding, which no age sets (A-14)
      if (sixty && refundClaimed && (gains > 0 || employerDeposits > 0)) book.profile("age");
      const withIncome = { ...profile, otherIncome: y };
      const surtax = surtaxOn(exit, withIncome, gains + employerDeposits, 0, exitYear, false, "general").general + surtaxOn(exit, withIncome, gains, 0, exitYear, false, "onCapital").onCapital;
      taxAtExit = t.tax + surtax;
      tally.capitalTax(exitYear, t.tax, taxedBeside(exit, profile, T, first, y));
      detail.earlyGains = gains;
      detail.earlyEmployerDeposits = employerDeposits;
      detail.earlyWithheld = t.withheld;
      detail.earlyRefund = t.refund;
      detail.earlyTaxOnGains = t.taxOnGains;
      detail.earlyTaxOnEmployerDeposits = t.taxOnDeposits;
      if (surtax > 0) tally.flag("G-21");
      tally.flag("G-27");
      formulas.push("F-47");
    } else if (excess.deposits.length > 0) {
      const step = unlessBlocked(() => {
        const rate = exit.rate("TXH-11", "rate");
        if (exit.fact("TXH-11", "real_base") !== true) throw new BlockedError("TXH-11");
        return { flat: hishtalmutExitTax(excessReal, rate), full: exitTax(exit, profile, T, excessReal, rate, false, 0, first) };
      });
      if (step.value) {
        // F-46 gives the flat 25%; F-42 and F-43 adjust it when they apply. The limits that put money in the excess set what it taxes.
        for (const id of limitsCut) exit.took(id);
        taxAtExit = step.value.full.tax;
        tally.capitalTax(taxYearOf(T, first), step.value.full.capitalGainsTax, taxedBeside(exit, profile, T, first, otherIncomeOf(profile, salary)));
        detail.flatExcessTax = step.value.flat;
        if (step.value.full.settledByReturn) tally.flag("G-21");
      } else outcome = step.outcome;
    }
    detail.excessRealGain = excessReal;
    // With an employer split (S42) the own part is benefited up to TXH-08's share and the employer's up to TXH-01's limit.
    const split = hish?.employerMonthly;
    const benefitedPerMonth =
      split !== undefined && !employerMoney ? Math.min(benefitedMonthly, goal.monthly - split) + Math.min(split, employerLimit) : Math.min(benefitedMonthly, goal.monthly);
    detail.benefitedMonthly = benefitedPerMonth;
    detail.excessMonthly = Math.max(0, goal.monthly - benefitedPerMonth);
    // F-97
    if (firstExcessMonth !== null) detail.firstExcessMonth = firstExcessMonth;
    if (Number.isFinite(benefitedYearly)) {
      detail.excessYear = Math.max(0, fullYearGross - benefitedYearly);
      detail.roomYear = Math.max(0, benefitedYearly - fullYearGross);
      // the whole year's tax back at the brackets inside both (G-23 on them, `limitStanding`)
      detail.fullYearRelief = fullYearGross - fullYearNet;
    } else if (split === undefined) detail.roomMonthly = Math.max(0, benefitedMonthly - goal.monthly);
  }

  // F-30 (deduction) and F-52 (employer money above the limit): what the person got back, and what the
  // employer's excess cost at deposit, both at face value (the method subtracts them at the amounts paid).
  let employerDepositTax = 0;
  if (employerMoney || employerOverActive) {
    for (const [y, x] of employerExcessByYear) {
      // F-119: the brackets of the year the excess was paid
      const paid = deductionValue(salaryTax.inYear(y).brackets("TXG-02", "brackets"), 12 * salary + x, x);
      employerDepositTax += paid;
      // F-52's tax reads twelve months of the salary at the personal-effort brackets, whatever the age
      tally.capitalTax(y, paid, taxedBeside(salaryTax, profile, 0, first, 12 * salary, false));
      // F-96: each year's tax at the index of the deposits it is on, as F-06 has an amount of month m
      employerPaidToday += (paid * employerExcessTodayByYear.get(y)!) / x;
    }
    salaryTax.cite("TXH-03");
    detail.employerDepositTax = employerDepositTax;
    detail.employerSocial = employerSocial;
    detail.employerPaidToday = employerPaidToday;
    formulas.push("F-52");
  }
  if (grossDeposits.some((d, m) => d !== C[m])) {
    detail.reliefTotal = reliefTotal;
    detail.reliefToday = reliefToday;
    detail.deductionCap = deductionCap;
  }

  const nominal = gross - taxAtExit - employerDepositTax - employerSocial;
  // G-23 on the relief: the same run with the deduction valued at the floor of the credit points every resident has, its gross deposits
  // grown through the ledger as F-30's are; raised where what it leaves falls by at least P-01 of what this run leaves (method G-23, §13),
  // and kept for a figure built from it to test against itself (`creditPointsOnSum`, F-97's room and over)
  if (floorDiffers && !floor) {
    const low = runProvidentUnder(input, ctx, true);
    lookedAt(book.on("relief"), low.rules);
    tally.floorRun(low);
    if (reachesTie(ctx, nominal - low.nominal, nominal)) tally.flag("G-23");
  }
  // G-23 on the tax: the credit points the person's income leaves unused could lower the exit's tax and F-52's salary tax, each beside the
  // income it reads (method G-23)
  if (!floor && reachesTie(ctx, tally.pointsUnused(exit, profile), nominal)) tally.flag("G-23", undefined, undefined, "tax");
  const result = tally.result(book, {
    exitMonth: T,
    nominal,
    index: I,
    taxAtExit,
    outcome,
    detail,
    formulas,
  });
  return { ...result, routed };
}
