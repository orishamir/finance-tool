// The numbers behind the second wave of "what makes it different" visuals (D29): the study fund, the provident fund for investing and the
// pensions. Pure functions over the data the page loader ships (`SignatureData`): each figure is an engine run on a bundle, or an engine
// formula (F-31, F-32, F-53) over a sourced figure, never a number typed here. The components wrap the results in `computed(...)` value objects.
import {
  beneficiaryRelief,
  calendarMonthOf,
  reliefReadings,
  floorOnlyReadings,
  creditPointsMayLower,
  pointsFloor,
  reachesTie,
  creditPointsOnRelief,
  creditPointsOnSum,
  withoutCreditPoints,
  taxLessPoints,
  employeeCredit,
  employerLinePension,
  withFee,
  insuranceCost,
  limitStanding,
  mergedRules,
  moneyStory,
  ruleBook,
  runInputs,
  runPlanned,
  taxAtBrackets,
  type Flag,
  type InstrumentTerms,
  type Label,
  type LimitStanding,
  type MoneyStory,
  type P05Input,
  type Profile,
  type RunResult,
  type UsedRule,
} from "@finance-tool/engine";
import type { RuleRecord, ValueObject } from "@finance-tool/schema";
import { bundleContext, paidInToday, type Bundle } from "./engine";
import type { SignatureData } from "./guide-signature";
import { factNumber } from "./guide-signature";
import { entered as enteredValue, p05Units, type FlagIn } from "./value";
import { onTaxFigure } from "./run-rules";
import { defined } from "@finance-tool/schema";

export type Employment = "employee" | "self-employed";

// ---------------------------------------------------------------- one engine run, with the terms and the profile changed

export interface RunOver {
  readonly terms?: InstrumentTerms;
  readonly profile?: Profile;
}

export type RunOutcome = { readonly run: RunResult } | { readonly error: string };

/** One engine run of `bundle`'s ledger stopped after `months` months, with `over` replacing the bundle's terms or profile. The reason when it cannot run. */
export function runWithResult(bundle: Bundle, entered: Partial<Record<P05Input, number>>, months: number, over: RunOver = {}): RunOutcome {
  try {
    const e: Partial<Record<P05Input, ValueObject>> = {};
    for (const [key, value] of Object.entries(entered) as readonly [P05Input, number][]) if (Number.isFinite(value)) e[key] = enteredValue(value, p05Units[key], bundle.runDate);
    const plan = runInputs(bundle.record, [bundle.p05], over.terms ?? bundle.terms, { entered: e, profile: over.profile ?? {}, scenarioIncome: true, firstMonth: calendarMonthOf(bundle.runDate) });
    const stepped = { ...plan, input: { ...plan.input, goal: { ...plan.input.goal, months } } } as typeof plan;
    return { run: runPlanned(stepped, bundleContext(bundle)) };
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
}

export const runWith = (bundle: Bundle, entered: Partial<Record<P05Input, number>>, months: number, over: RunOver = {}): RunResult | null => {
  const r = runWithResult(bundle, entered, months, over);
  return "run" in r ? r.run : null;
};

/**
 * A run's end, in today's money (F-06): what is left, what was paid in, the tax and the costs. What was paid in is each deposit at its own
 * month's index (`paidInToday`, the amount now at I_0); dividing the whole sum by the last month's index would shrink every deposit by the
 * inflation of the whole horizon and show idle money as a gain. The tax is at the exit, so it is divided by the exit month's index, and the
 * costs by the same index (the site's convention, as the timeline's table).
 */
export interface Side {
  readonly run: RunResult;
  readonly net: number;
  readonly paidIn: number;
  /** What is left less what was paid in. */
  readonly gain: number;
  readonly tax: number;
  readonly fees: number;
}

export function sideOf(run: RunResult, amountNow: number): Side {
  const index = defined(run.series[run.series.length - 1], "run.series[run.series.length - 1] is there").index;
  const paidIn = paidInToday(run, amountNow);
  return { run, net: run.real, paidIn, gain: run.real - paidIn, tax: (run.taxAtExit + run.taxDuring) / index, fees: Object.values(run.fees).reduce((a, b) => a + b, 0) / index };
}

/** Whether the run is a real end value: not held back by an open rule (B3), so its tax is counted. */
export const settled = (r: RunResult): boolean => r.outcome.code === "eligible";

// ---------------------------------------------------------------- study fund

export type HishtalmutGap = "self-employed-early" | "blocked" | "no-run";

export interface DiffRange {
  readonly low: number;
  readonly high: number;
  /** Where the range is over bundles: the bundle each end ran on, so its figure can name that bundle's terms. */
  readonly lowOf?: string;
  readonly highOf?: string;
}

/** The study fund's terms for the person: employment and the start of the six-year clock (A-12); `early` opts into withdrawing before the lock ends (B3, F-47). */
export function hishtalmutTerms(bundle: Bundle, c: { readonly employment: Employment; readonly income: number; readonly early: boolean }): InstrumentTerms {
  const h: NonNullable<InstrumentTerms["hishtalmut"]> = c.employment === "employee" ? { employment: "employee", monthlySalary: c.income, clockStartMonth: 0 } : { employment: "self-employed", clockStartMonth: 0 };
  return { ...bundle.terms, hishtalmut: c.early ? { ...h, earlyWithdrawal: true } : h };
}

/** The bundle's terms with the balance fee of another track (percent a year) for the whole run, its discount gone (A-19); the rest as it was. */
function withBalanceFee(terms: InstrumentTerms, feePct: number): InstrumentTerms {
  return terms.fees ? { ...terms, fees: withFee(terms.fees, "balance", feePct / 100) } : terms;
}

/** The plan the study fund's drawing runs. An employee's two deposits are a share of the salary; a self-employed person has one deposit, the net outlay. */
export interface StudyStoryCase {
  readonly employment: Employment;
  /** An employee's monthly salary, or a self-employed person's monthly income (A-12). */
  readonly income: number;
  /** The person's own monthly deposit: for a self-employed person, what it costs after the deduction. */
  readonly ownMonthly: number;
  /** The employer's monthly deposit; 0 for a self-employed person. */
  readonly employerMonthly: number;
  /** A-01, percent a year. */
  readonly returnPct: number;
  /** The fund's balance fee, percent a year, when the person typed one; otherwise the track's. */
  readonly feePct?: number | null;
}

export type StudySlice = MoneyStory;

/**
 * G-23 on the year's figures, each tested against the figure it sits on (method §13): `left` on what is left and the tax, the runs' sum, the
 * points each year shared by the two runs (`creditPointsOnSum`); `relief` on a self-employed person's tax back (`creditPointsOnRelief`).
 */
interface StudyMarks {
  readonly left: readonly Flag[];
  readonly relief: readonly Flag[];
}

export type StudyYear = { readonly slice: StudySlice; readonly gap: null; readonly runs: readonly RunResult[]; readonly marks: StudyMarks } | { readonly slice: null; readonly gap: HishtalmutGap; readonly runs: readonly [] };

const marksOf = (study: Bundle, runs: readonly RunResult[]): StudyMarks => ({ left: [...creditPointsOnSum(runs, study)], relief: [...creditPointsOnRelief(runs, study)] });

/** A figure of a year's story built from its runs: a tax, what is left, or a part of what is left that is neither (the fees, the gain or loss). */
export type StudyFigure = "tax" | "left" | "part";

/** What each figure keeps of the flags: a tax only what moves a tax (`onTaxFigure`), a part no tax wording, which says a tax may be lower. */
const KEPT_ON: Record<StudyFigure, (f: Flag) => boolean> = { tax: onTaxFigure, left: () => true, part: (f) => f.form !== "tax" };

/**
 * The flags a figure of a year's story carries: the runs' own without G-23 (`withoutCreditPoints`), and G-23 as tested against the runs' sum
 * (`StudyMarks.left`, method §13), each kept where it moves that figure (`KEPT_ON`).
 */
export function studyFigureFlags(runs: readonly RunResult[], marks: StudyMarks | null, figure: StudyFigure): readonly Flag[] {
  return [...withoutCreditPoints(runs.flatMap((r) => r.flags)), ...(marks?.left ?? [])].filter(KEPT_ON[figure]);
}

/**
 * One withdrawal's story (F-96). An employee's own and employer's money are two runs of F-27, each with its own limit (TXH-08, TXH-01): the
 * employer's run alone taxes its deposits at an early withdrawal (F-47). The gains of the own run are stacked on the salary plus the employer's benefited
 * deposits and gains withdrawn (a modelling choice, as in F-47; the part above the limit was income when paid, TXH-03). A self-employed person's early withdrawal is business income including the deducted deposits (TXH-07), which
 * the engine does not compute: no figure.
 */
export function studyYear(study: Bundle, lockYears: number, c: StudyStoryCase, year: number, feePct?: number): StudyYear {
  const early = year < lockYears;
  const months = year * 12;
  const annualIncome = 12 * c.income;
  const entered = (monthly: number) => ({ amount_now: 0, monthly_deposit: monthly, "A-01": c.returnPct });
  const terms = (money?: "employer") => {
    const t = hishtalmutTerms(study, { employment: c.employment, income: c.income, early });
    const withMoney = c.employment === "employee" ? { ...t, hishtalmut: { ...defined(t.hishtalmut, "t.hishtalmut is there"), salaryFollowsPrices: true, ...(money ? { money } : {}) } } : t;
    const fee = feePct ?? c.feePct;
    return fee === undefined || fee === null ? withMoney : withBalanceFee(withMoney, fee);
  };
  const fail = (run: RunOutcome): StudyYear | null => ("error" in run ? { slice: null, gap: "no-run", runs: [] } : settled(run.run) ? null : { slice: null, gap: "blocked", runs: [] });
  if (c.employment === "self-employed") {
    if (early) return { slice: null, gap: "self-employed-early", runs: [] };
    const run = runWithResult(study, entered(c.ownMonthly), months, { terms: terms(), profile: { annualIncome } });
    if ("error" in run || !settled(run.run)) return defined(fail(run), "fail(run) is there");
    return { slice: moneyStory(paidInToday(run.run, 0), run.run.detail.reliefToday ?? 0, [run.run]), gap: null, runs: [run.run], marks: marksOf(study, [run.run]) };
  }
  const employer = runWithResult(study, entered(c.employerMonthly), months, { terms: terms("employer"), profile: { annualIncome } });
  if ("error" in employer || !settled(employer.run)) return defined(fail(employer), "fail(employer) is there");
  const stacked = early ? { otherIncome: annualIncome + (employer.run.detail.earlyEmployerDeposits ?? 0) + (employer.run.detail.earlyGains ?? 0) } : {};
  const mine = runWithResult(study, entered(c.ownMonthly), months, { terms: terms(), profile: { annualIncome, ...stacked } });
  if ("error" in mine || !settled(mine.run)) return defined(fail(mine), "fail(mine) is there");
  return { slice: moneyStory(paidInToday(mine.run, 0), paidInToday(employer.run, 0), [mine.run, employer.run]), gap: null, runs: [mine.run, employer.run], marks: marksOf(study, [mine.run, employer.run]) };
}

/** Every year of the drawing's strip, from the first to `years`. */
/**
 * F-96, waiting for the lock's end: from a withdrawal at the year picked (`at`) to one at the lock year (`lock`), what is left above what was
 * paid in grows by `more`, and the income tax paid at the withdrawal falls by `saved`. The deposits of the years between and the tax the salary
 * pays on the employer's money above the limit (TXH-03, `taxFromSalary`) are paid either way, so neither counts.
 */
export function waitFigures(at: MoneyStory, lock: MoneyStory): { readonly more: number; readonly saved: number } {
  const above = (s: MoneyStory): number => s.net + s.taxFromSalary - s.own - s.extra;
  const atWithdrawal = (s: MoneyStory): number => s.tax - s.taxFromSalary;
  return { more: above(lock) - above(at), saved: atWithdrawal(at) - atWithdrawal(lock) };
}

export function studyYears(d: SignatureData, c: StudyStoryCase, years: number): readonly StudyYear[] {
  const study = d.bundles["keren-hishtalmut"];
  const lockYears = factNumber(d, "lockYears");
  const none: StudyYear = { slice: null, gap: "no-run", runs: [] };
  return Array.from({ length: years }, (_, i) => (study && lockYears !== null ? studyYear(study, lockYears, c, i + 1) : none));
}

export type StudyStanding = LimitStanding & {
  /** The salary passes the ceiling within the strip, so what is above the limit keeps growing in today's money (TXH-02). */
  readonly grows: boolean;
};

/** F-97 over the runs of the strip's last year, which hold every deposit. */
export function studyStanding(d: SignatureData, c: StudyStoryCase, years: readonly StudyYear[]): StudyStanding | null {
  const runs = years[years.length - 1]?.runs ?? [];
  const study = d.bundles["keren-hishtalmut"];
  if (runs.length === 0 || !study) return null;
  const cap = factNumber(d, "determiningCap");
  const index = runs[0]!.series[runs[0]!.series.length - 1]!.index;
  return { ...limitStanding(runs, bundleContext(study)), grows: c.employment === "employee" && cap !== null && c.income * index > cap };
}

/** Whether any year from the lock's end has tax: what is above the limit is taxed only where it earned more than prices rose or was the employer's (F-46, F-52). */
export const taxedAfterLock = (years: readonly StudyYear[], lockYears: number): boolean => years.some((y, i) => i + 1 >= lockYears && (y.slice?.tax ?? 0) > 1);

export interface StudyRange {
  /** What is left at the dearest and the cheapest fee reported on the index (rule 3), everything else the same. */
  readonly fund: DiffRange | null;
  /**
   * A self-employed person only: the same outlay in a securities account on the same index, and how far it moves with the bank or broker;
   * `rules`, what the account's run read and how it used each.
   */
  readonly account: { readonly net: number; readonly range: DiffRange | null; readonly rules: readonly UsedRule[] } | null;
}

/** What depends on who is chosen, at the year picked. */
export function studyRange(d: SignatureData, c: StudyStoryCase, year: number): StudyRange {
  const study = d.bundles["keren-hishtalmut"];
  const lockYears = factNumber(d, "lockYears");
  const low = d.facts.rangeMin?.value;
  const high = d.facts.rangeMax?.value;
  const netAt = (fee: unknown): number | null => (study && lockYears !== null && typeof fee === "number" ? (studyYear(study, lockYears, c, year, fee).slice?.net ?? null) : null);
  const [dear, cheap] = [netAt(high), netAt(low)];
  const fund = dear !== null && cheap !== null ? { low: Math.min(dear, cheap), high: Math.max(dear, cheap) } : null;
  if (c.employment !== "self-employed") return { fund, account: null };
  const accountRun = (key: string): RunResult | null => {
    const b = d.bundles[key];
    const run = b ? runWith(b, { amount_now: 0, monthly_deposit: c.ownMonthly, "A-01": c.returnPct }, year * 12, { profile: { annualIncome: 12 * c.income } }) : null;
    return run && settled(run) ? run : null;
  };
  const own = accountRun("brokerage-account");
  const [best, worst] = [accountRun("brokerage-best")?.real ?? null, accountRun("brokerage-worst")?.real ?? null];
  return { fund, account: own === null ? null : { net: own.real, range: best !== null && worst !== null ? { low: Math.min(best, worst), high: Math.max(best, worst) } : null, rules: [...own.rules] } };
}

// ---------------------------------------------------------------- provident fund for investing

// ---------------------------------------------------------------- pension

export interface PensionCase {
  /** Monthly gross salary (A-12). */
  readonly salary: number;
  readonly years: number;
  /** A-17, entered by the person: the insurance cost as a percent of each deposit; null when not entered. */
  readonly insurancePct: number | null;
}

export interface PensionModel {
  /** The salary the minimum rates apply to: the lower of the salary and the average wage (PEN-04). */
  readonly wage: number;
  readonly rates: { readonly employee: number; readonly employer: number; readonly severance: number };
  /** Gross monthly deposits at the minimum rates, in NIS. */
  readonly you: number;
  readonly employer: number;
  readonly severance: number;
  readonly total: number;
  /**
   * The yearly relief on the person's own deposit (F-31 credit, or F-32 with a deduction for a beneficiary member), and per month. The
   * credit is capped at the year's tax (TXP-01, TXP OQ20); `flags` are the open readings it rests on (`reliefReadings`: TXP-OQ20), and G-23
   * where valuing it against the tax less the credit points every resident has would lower it by at least P-01 of itself (method G-23),
   * with the readings only that lower value rests on, in their floor wording (`floorOnlyReadings`),
   * and `labels` how the rules it read must be labelled, as a run's (D10).
   */
  readonly relief: { readonly formula: "F-31" | "F-32"; readonly beneficiary: boolean; readonly yearly: number; readonly monthly: number; readonly credit: number; readonly deductionValue: number; readonly flags: FlagIn[]; readonly labels: Label[] };
  /** What the person's own deposit costs after the relief, per month. */
  readonly netYou: number;
  /** F-53: the insurance cost inside the fund per month at A-17, or null when A-17 is not entered (or the product has none). */
  readonly insuranceMonthly: number | null;
  /**
   * The engine's end balance of the deposits, both lines, in today's money, before the fund turns it into a pension (F-49 blocked), with
   * the rules both runs read and how each used them.
   */
  readonly balance: { readonly real: number; readonly years: number; readonly flags: Flag[]; readonly labels: Label[]; readonly rules: UsedRule[] } | null;
  /** Why there is no balance: no fees for the wrapper, or a run that failed. */
  readonly balanceGap: "no-fees" | "no-run" | null;
  /**
   * The rules the model's own reads used, each with the part it went into (`RuleUse`): the minimum rates (PEN-03) on the deposit, and the
   * comprehensive fund's ceiling (PEN-08) looked at there; the average wage (PEN-04) on it only where the salary is above it; the relief's
   * rules on the relief. Each figure lists those of its part (`rulesOfRun`).
   */
  readonly used: readonly UsedRule[];
  /** Rule ids the model read: the forward relief and the engine runs, which the page ships so a run in the browser finds every one. */
  readonly rules: string[];
}

/**
 * The deposits of a salaried person at the legal minimum rates (PEN-03) on the insured wage (PEN-04), the relief on the person's own part
 * (F-31 credit, or F-32 when employee and employer together reach the beneficiary-member threshold, TXP-03: the same dispatch F-30 solves
 * for), the insurance (F-53) and, from the engine's pension ledger, what the deposits grow to. The pension itself needs conversion factors
 * the site does not hold (PEN OQ7, G-03): no figure.
 */
export function pensionModel(d: SignatureData, id: string, c: PensionCase): PensionModel | null {
  const bundle = d.bundles[id];
  if (!bundle) return null;
  const book = ruleBook({ rules: bundle.rules, runDate: bundle.runDate });
  const deposit = book.on("deposit");
  const reliefBook = book.on("relief");
  try {
    const rates = { employee: deposit.rate("PEN-03", "employee_pct"), employer: deposit.rate("PEN-03", "employer_pct"), severance: deposit.rate("PEN-03", "severance_pct") };
    // the average wage caps the insured wage only where the salary is above it (PEN-04); below it, it is only looked at
    const averageWage = deposit.peek.amount("PEN-04", "average_wage");
    if (c.salary > averageWage) deposit.took("PEN-04");
    const wage = Math.min(c.salary, averageWage);
    const you = rates.employee * wage;
    const employer = rates.employer * wage;
    const severance = rates.severance * wage;
    const income = 12 * c.salary;
    const facts = { taxableIncome: income, insuredIncome: income, existingOwn: 0, employer: 12 * (employer + severance) };
    // the year's tax before the credit, which caps it, leaves out credit points (method G-23); the brackets change an F-31 credit only where that
    // cap binds, and value every F-32 deduction and cap, as the pension ledger takes them (F-30)
    const tax = taxAtBrackets(reliefBook.peek.brackets("TXG-02", "brackets"));
    const beneficiary = 12 * you + facts.employer >= reliefBook.peek.amount("TXP-03", "threshold");
    const r = beneficiary ? beneficiaryRelief(reliefBook, facts, 12 * you, tax, true) : employeeCredit(reliefBook, facts, 12 * you, tax);
    if (r.formula === "F-32" || r.creditCap.binds) reliefBook.took("TXG-02");
    // G-23: the same relief against the tax less the credit points every resident has (TXG-36, TXG-05), looked at; the figure says so where
    // that moves it by at least P-01 of itself
    const floorTax = taxLessPoints(reliefBook.peek.brackets("TXG-02", "brackets"), pointsFloor(reliefBook));
    // the same reads as the relief's, on the same deposit, so they change no rule's use
    const atFloor = beneficiary ? beneficiaryRelief(reliefBook, facts, 12 * you, floorTax, true) : employeeCredit(reliefBook, facts, 12 * you, floorTax);
    const pointsCut = creditPointsMayLower(r) && reachesTie(bundle, r.relief - atFloor.relief, r.relief);
    // a fall the floor's capped credit makes rests on the cautious reading that the part above the year's tax is lost (TXP OQ20), where the
    // person's own cap did not bind
    const floorReadings = pointsCut ? floorOnlyReadings(reliefReadings(atFloor), reliefReadings(r)) : [];
    const relief = { formula: r.formula, beneficiary, yearly: r.relief, monthly: r.relief / 12, credit: r.credit / 12, deductionValue: r.deductionValue / 12, flags: [...(pointsCut ? ["G-23"] : []), ...reliefReadings(r).map((x) => x.code), ...floorReadings], labels: [...book.labels()] };
    const total = you + employer + severance;
    const hasInsurance = id !== "provident-for-annuity";
    const relieved = { wage, rates, you, employer, severance, total, relief, netYou: you - relief.monthly };
    const insuranceMonthly = hasInsurance && c.insurancePct !== null ? insuranceCost(c.insurancePct / 100, total) : null;

    // the end balance: the person's own money through the pension ledger (F-30 turns the net outlay into the gross deposit), the employer's through F-52
    let balance: PensionModel["balance"] = null;
    let balanceGap: PensionModel["balanceGap"] = null;
    const used = new Set(book.used().map((u) => u.id));
    if (!bundle.terms.fees) balanceGap = "no-fees";
    else {
      const terms: InstrumentTerms = {
        ...bundle.terms,
        // the employer deposits PEN-03's rates on the insured wage, which is TXP-10's "salary"; the person's income stays the whole salary
        pension: { employment: "employee", monthlySalary: c.salary, existingEmployeeRate: 0, employer: { pensionRate: rates.employer, severanceRate: rates.severance, salary: wage } },
        ...(hasInsurance ? { insurance: { rate: (c.insurancePct ?? 0) / 100 } } : {}),
      };
      try {
        const plan = runInputs(bundle.record, [bundle.p05], terms, {
          entered: { amount_now: enteredValue(0, "nis", bundle.runDate), monthly_deposit: enteredValue(you - relief.monthly, "nis_per_month", bundle.runDate), horizon_years: enteredValue(c.years, "years", bundle.runDate) },
          profile: { annualIncome: income },
          scenarioIncome: true,
          firstMonth: calendarMonthOf(bundle.runDate),
        });
        if (plan.run !== "runPension") balanceGap = "no-run";
        else {
          // a salary-based deposit stays the same in nominal terms, as the employer's line does (F-52)
          const nominalPlan = { ...plan, input: { ...plan.input, goal: { ...plan.input.goal, contributions: "nominal" as const } } };
          const ctx = bundleContext(bundle);
          const own = runPlanned(nominalPlan, ctx);
          const line = employerLinePension(nominalPlan.input, ctx);
          const index = defined(own.series[own.series.length - 1], "own.series[own.series.length - 1] is there").index;
          // what is in the fund: the employer line's balance before the salary tax on any TXP-10 excess, which the salary pays (F-52)
          // the balance rests on what both runs rest on: their flags (the credit's TXP-OQ20 and the rest) and labels
          // each flag with the month its run found it from; a figure keeps the earliest (`computed`)
          // the line's balance is before the salary tax, so a flag that tax may be lower (G-23's `tax`) is not on it. The balance adds the
          // two, so G-23 on the own run's relief is tested against the balance (method §13, `creditPointsOnSum`)
          const nominal = own.nominal + (line.detail.grossBalance ?? line.nominal);
          const flags = [...withoutCreditPoints(own.flags), ...creditPointsOnSum([own], ctx, nominal), ...line.flags.filter((f) => f.form !== "tax")];
          const labels = [...new Map([...own.labels, ...line.labels].map((l) => [`${l.code} ${l.ruleId}`, l])).values()];
          balance = { real: nominal / index, years: c.years, flags, labels, rules: [...mergedRules([own, line])] };
          for (const u of [...own.rules, ...line.rules]) used.add(u.id);
        }
      } catch {
        balanceGap = "no-run";
      }
    }
    return { ...relieved, insuranceMonthly, balance, balanceGap, used: [...book.used()], rules: [...used] };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- the rules a bundle's variants read (build time)

/** Rule records the visual's runs may read, found by running the variants (the client runs them again for any entered value). */
export function rulesRead(bundle: Bundle, all: Record<string, RuleRecord>, variants: ((b: Bundle) => RunResult | null)[]): RuleRecord[] {
  const open: Bundle = { ...bundle, rules: Object.values(all) };
  const ids = new Set<string>();
  for (const run of variants) for (const u of run(open)?.rules ?? []) ids.add(u.id);
  return Object.values(all).filter((r) => ids.has(r.id));
}
