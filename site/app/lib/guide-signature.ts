// The numbers behind the "what makes it different" visuals of the guide pages (D29, 8dd1f013:research/specs/2026-10-25-guide-signatures).
// Everything here is a pure function over the data the page loader ships (`SignatureData`): each figure is an engine run on a
// bundle (`runTimeline`, `runAtMonths`) or an engine formula over a sourced figure, never a number typed here. The components
// wrap the results in `computed(...)` value objects so every figure goes through `Num` with its state.
import { paysAtPlanEnd } from "./plan-end";
import { bondPrice, brokenBalanceCondition, calendarMonthOf, cashRateIn, currentAccountYearlyInterest, endValue, makamPrice, mergedRules, rateBasisOf, runInputs, runPlanned, type AnnualRateForm, type Flag, type Label, type P05Input, type RunResult, type UsedRule } from "@finance-tool/engine";
import { defined, asPercent, type Percent, type ValueObject } from "@finance-tool/schema";
import { bundleContext, p05Value, runTimeline, withP05Inputs, type Bundle } from "./engine";
import { p05Units, entered as enteredValue, type SiteValue } from "./value";
import { heCollator } from "./format";

/** What the loader ships for a page with a visual. Plain data: bundles to run, sourced figures by name, and what is missing. */
export interface SignatureData {
  readonly id: string;
  /** Engine bundles by wrapper id: the page's own and the ones it is set against. */
  readonly bundles: Record<string, Bundle>;
  /** Sourced figures by name (a record's rate, a rule's figure, P-05's assumption). */
  readonly facts: Record<string, SiteValue>;
  /** The banks whose current-account record the site holds, one each (the current-account page and the ladder read them). */
  banks?: readonly AccountBank[];
  /** The banks whose one-year fixed-rate deposit the site holds, one each (F-86: the range on the ladder and the makam page). */
  depositBanks?: readonly AccountBank[];
  /** Things the visual needs that the data does not hold yet: each shows "עוד לא חושב" with its reason (copy `guideSignature.gaps`). */
  readonly gaps: string[];
  /** Rule ids the visual cites beyond those its bundles read. */
  readonly ruleIds: string[];
}

/**
 * Which P-05 range bounds the cash rate's field: `interest` for a run that taxes the rate as interest (a deposit, a savings plan, the
 * current account, makam's discount, a bond's coupon), which takes no rate below 0, as the rule base holds no rule for the tax on interest
 * below zero (method G-41); `pct` for a money-market fund, whose return below zero is a fund's loss, as any fund's return may
 * be. The field applies it (`cashRateCheck`); the device keeps any rate typed (`own-rate.ts`).
 */
export type CashRateRange = "interest" | "pct";

/** The wrappers whose illustrative run rests on a cash rate, not on A-01 (the timeline edits "ריבית בשנה" for them), with the range of that field. */
export const cashRateRange = {
  "current-account": "interest",
  "bank-deposit": "interest",
  "savings-plan": "interest",
  "money-market-fund-daily": "pct",
  "money-market-fund-renewable": "pct",
  makam: "interest",
  "government-bond": "interest",
} as const satisfies Record<string, CashRateRange>;

/** The range of a wrapper's cash-rate field, or null where its run rests on A-01 and not on a cash rate. */
export const cashRateRangeOf = (id: string): CashRateRange | null =>
  // `Object.hasOwn` has just checked that `id` is one of the table's own keys, which the compiler does not follow
  Object.hasOwn(cashRateRange, id) ? cashRateRange[id as keyof typeof cashRateRange] : null;

/** The wrappers whose timeline runs one amount put in today, with no monthly deposit: a deposit is opened with one sum, and money paid in every month goes to a savings plan (BANK-28). */
export const lumpSumIds = ["bank-deposit"];

/** The values a lump-sum timeline runs on whatever the reader entered on other pages: no monthly deposit. */
export const lumpSumEntered = { monthly_deposit: 0 } as const;

export const fact = (d: SignatureData, key: string): SiteValue | undefined => d.facts[key];

/** The rules a visual cites: its own, and the ones the runs it shows read (their number sheets list them). */
export const signatureRuleIds = (d: SignatureData): string[] => [...d.ruleIds, ...Object.values(d.bundles).flatMap((b) => b.rules.map((r) => r.id))];
export const factNumber = (d: SignatureData, key: string): number | null => {
  const v = d.facts[key]?.value;
  return typeof v === "number" ? v : null;
};

/** One engine run of `bundle` with the entered values, stopped after `months` months (a sale or a withdrawal that month). Null when the run cannot happen. */
export function runAtMonths(bundle: Bundle, entered: Partial<Record<P05Input, number>>, months: number): RunResult | null {
  try {
    const e: Partial<Record<P05Input, ValueObject>> = {};
    for (const [key, value] of Object.entries(entered) as readonly [P05Input, number][]) if (Number.isFinite(value)) e[key] = enteredValue(value, p05Units[key], bundle.runDate);
    const plan = runInputs(bundle.record, [bundle.p05], bundle.terms, { entered: e, profile: {}, scenarioIncome: true, firstMonth: calendarMonthOf(bundle.runDate) });
    const stepped = { ...plan, input: { ...plan.input, goal: { ...plan.input.goal, months } } } as typeof plan;
    return runPlanned(stepped, bundleContext(bundle));
  } catch {
    return null;
  }
}

const totalFees = (r: RunResult): number => Object.values(r.fees).reduce((a, b) => a + b, 0);

// ---------------------------------------------------------------- current account

/** One bank's current-account record as the page reads it: what it prints, as sourced figures, and the plain-Hebrew text the record carries. */
export interface AccountBank {
  /** The deposit-terms record id. */
  readonly id: string;
  readonly bank: string;
  /** The bank's short Hebrew name. */
  readonly name: string;
  /** The printed rate (0 for a bank that prints that it offers no interest, BANK-09). */
  readonly rate: SiteValue;
  /** The balance that earns the rate (`amount_range.max`), when the record prints one. */
  readonly ceiling: SiteValue | null;
  /** `conditions_he` of the record. */
  readonly conditions: string | null;
  /** How often the bank credits the interest, where its record prints it (`interest_calc.periods_per_year`, F-26). */
  readonly periodsPerYear?: number;
  /** The record's printed conditions on the balance itself (`balance_conditions`, F-26), each figure the bank's own. */
  readonly balanceConditions: readonly AccountCondition[];
  /** The last day of the offer, when the record prints one. */
  readonly until: string | null;
  /** The bank printed the sentence that says it offers no interest (BANK-09), not a rate. */
  readonly noOffer: boolean;
  /** A one-year deposit's break terms (value `not_allowed`, `none` or the penalty kind): the bank's own, on the line that names it. */
  readonly exit?: SiteValue;
}

/** One printed condition on a balance: what it measures, its bound, whether the figure itself is in, and the figure. */
export interface AccountCondition {
  readonly measure: "daily_balance" | "average_balance" | "total_assets";
  readonly bound: "min" | "max";
  readonly inclusive: boolean;
  readonly value: SiteValue;
}

const rateOf = (b: AccountBank): number => Number(b.rate.value);

/** The bank's printed condition on the balance that `balance` itself breaks, the balance flat over the year (F-26), or null. */
export const brokenCondition = (bank: AccountBank, balance: number): AccountCondition | null => brokenBalanceCondition(balance, bank.balanceConditions);

/** The banks that print a rate above 0, the highest first. */
export const payingBanks = (d: SignatureData): readonly AccountBank[] => (d.banks ?? []).filter((b) => rateOf(b) > 0).toSorted((a, b) => rateOf(b) - rateOf(a) || heCollator.compare(a.name, b.name));
/** The banks that print no interest (rate 0), by name. */
export const silentBanks = (d: SignatureData): readonly AccountBank[] => (d.banks ?? []).filter((b) => !(rateOf(b) > 0)).toSorted((a, b) => heCollator.compare(a.name, b.name));
/** The bank with the highest printed rate (the first of equals, in the order of `payingBanks`), or null when none pays. */
export const topPayer = (d: SignatureData): AccountBank | null => payingBanks(d)[0] ?? null;
/** The largest ceiling among the paying banks: that bank's own sourced figure, or null when none prints one. */
export function largestCeiling(d: SignatureData): SiteValue | null {
  let best: SiteValue | null = null;
  for (const b of payingBanks(d)) if (b.ceiling && typeof b.ceiling.value === "number" && (best === null || b.ceiling.value > (best.value as number))) best = b.ceiling;
  return best;
}

export interface AccountFact {
  /** Banks that print a rate above 0 / banks collected (F-85). */
  readonly paying: SiteValue;
  readonly of: SiteValue;
  /** The largest ceiling, when every paying bank prints one. */
  readonly ceiling: SiteValue | null;
  readonly top: AccountBank;
  /** Every paying bank states conditions (the record carries them). */
  readonly allConditional: boolean;
}

/** The "worth knowing" fact of the page, computed from the published records: how many banks pay, on what terms, and the most. Null when none pays or the counts are missing. */
export function accountFact(d: SignatureData): AccountFact | null {
  const paying = fact(d, "payingCount");
  const of = fact(d, "bankCount");
  const top = topPayer(d);
  if (!paying || !of || !top) return null;
  const payers = payingBanks(d);
  const ceiling = payers.every((b) => b.ceiling && typeof b.ceiling.value === "number") ? largestCeiling(d) : null;
  return { paying, of, ceiling, top, allConditional: payers.every((b) => Boolean(b.conditions)) };
}

/** The account bundle run at a bank's printed rate and ceiling (its conditions assumed met); the bundle itself runs at the rate most banks pay (F-85). */
export function bundleAtBank(bundle: Bundle, bank: AccountBank): Bundle {
  const p05 = withP05Inputs(bundle.p05, { cash_rate: bank.rate });
  const ceiling = rateOf(bank) > 0 && bank.ceiling && typeof bank.ceiling.value === "number" ? bank.ceiling : null;
  const { balanceCeiling: _was, ...feeValues } = bundle.feeValues;
  const deposit = bundle.terms.deposit;
  if (!deposit) return { ...bundle, p05, feeValues };
  const { balanceCeiling: _old, interestCalc: _calc, ...kept } = deposit;
  // F-26: the bank's own crediting, where its record prints it
  const rest = bank.periodsPerYear !== undefined ? { ...kept, interestCalc: { periodsPerYear: bank.periodsPerYear } } : kept;
  return { ...bundle, p05, feeValues: ceiling ? { ...feeValues, balanceCeiling: ceiling } : feeValues, terms: { ...bundle.terms, deposit: ceiling ? { ...rest, balanceCeiling: ceiling.value as number } : rest } };
}

export interface AccountModel {
  /** In today's money, year 0 to `years`. */
  readonly points: readonly { readonly year: number; readonly account: number; readonly fund: number }[];
  readonly start: number;
  /** The two lines' values at the end, in today's money; the page works out the cost and the account's change from them as it writes them (method §13). */
  readonly end: {
    readonly account: number;
    readonly fund: number;
  };
  /** The rate the account line runs on: the chosen bank's printed rate, else the rate most banks pay (F-85). */
  readonly rate: SiteValue;
  /** The ceiling of the balance that earns it, for a paying bank. */
  readonly ceiling: SiteValue | null;
  readonly bank: AccountBank | null;
  /** The rules each side's run at the end read, with how it used each: each side's figure lists those that changed it (`rulesOfRun`). */
  readonly rules: { readonly account: readonly UsedRule[]; readonly fund: readonly UsedRule[] };
}

/**
 * What money costs while it sits in the current account, against a daily money-market fund (F-26 with its ceiling, F-23): both runs
 * in today's money with no monthly deposit. The account runs on the rate most banks pay (F-85, 0% on the published data) or, when
 * `bankId` names a bank, on that bank's printed rate and ceiling, assuming the person meets its conditions.
 */
export function currentAccountModel(d: SignatureData, c: { readonly balance: number; readonly years: number; readonly bankId?: string | null }): AccountModel | null {
  const account = d.bundles["current-account"];
  const fund = d.bundles["money-market-fund-daily"];
  if (!account || !fund) return null;
  const bank = c.bankId !== null && c.bankId !== undefined && c.bankId !== "" ? ((d.banks ?? []).find((b) => b.id === c.bankId) ?? null) : null;
  const bundle = bank ? bundleAtBank(account, bank) : account;
  const entered = { amount_now: c.balance, monthly_deposit: 0, horizon_years: c.years };
  const a = runTimeline(bundle, { entered, age: null });
  const f = runTimeline(fund, { entered, age: null });
  if (a.kind !== "ok" || f.kind !== "ok") return null;
  const points = [{ year: 0, account: c.balance, fund: c.balance }, ...a.years.map((p, i) => ({ year: p.year, account: p.real, fund: defined(f.years[i], "f.years[i] is there").real }))];
  const last = defined(points[points.length - 1], "points[points.length - 1] is there");
  const base = (bundle.p05 as unknown as { readonly inputs: { readonly cash_rate: SiteValue } }).inputs.cash_rate;
  return {
    points,
    start: c.balance,
    end: { account: last.account, fund: last.fund },
    rate: bank ? bank.rate : base,
    ceiling: bank ? (rateOf(bank) > 0 ? bank.ceiling : null) : (bundle.feeValues.balanceCeiling ?? null),
    bank,
    rules: { account: a.years.at(-1)?.rules ?? [], fund: f.years.at(-1)?.rules ?? [] },
  };
}

/**
 * The most one bank's rate pays in a year on `balance`, after the tax the bank withholds (F-26 over one year); 0 for a bank that pays
 * nothing, and 0 where the balance itself breaks one of the bank's printed conditions on it (`brokenCondition`).
 */
export function bankYearlyMax(bank: AccountBank, balance: number, tax: Percent): number {
  if (brokenCondition(bank, balance)) return 0;
  const ceiling = bank.ceiling && typeof bank.ceiling.value === "number" ? bank.ceiling.value : null;
  return currentAccountYearlyInterest(balance, asPercent(rateOf(bank)), ceiling, tax);
}

/** The y-axis of the account chart: the data with some room, not forced down to 0, so a gap of a few percent is visible. */
export function accountAxis(values: readonly number[]): { readonly lo: number; readonly hi: number } {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pad = Math.max((max - min) * 0.12, max * 0.01, 1);
  return { lo: Math.max(0, min - pad), hi: max + pad };
}

// ---------------------------------------------------------------- savings plan

export interface PlanRow {
  /** Month the deposit goes in, counted from the plan's start (0 is the first). */
  readonly from: number;
  /** The month it is paid out: the plan's end, the same for every deposit (F-22). */
  readonly unlock: number;
}

/** How many deposits are free, locked and not yet made at a month, and the locked ones' face. */
interface PlanAt {
  readonly free: number;
  readonly locked: number;
  readonly lockedPrincipal: number;
  readonly notYet: number;
}

interface PlanBase {
  readonly term: number;
  /** One deposit a month, from the plan's start up to the month before its end. */
  readonly rows: readonly PlanRow[];
  /** The rules each deposit's run read, merged (`mergedRules`): the plan's value at its end lists those that changed it. */
  readonly rules: readonly UsedRule[];
}

/**
 * The plan paid out at its end (`paid`), or a plan a deposit's run was listed on a rule before its exit tax (`blocked`, `endValue`): that
 * plan has no value at its end, only the rule, and what is locked before the end stays its deposits' face.
 */
export type PlanModel =
  | (PlanBase & {
      readonly kind: "paid";
      /** Each deposit's net value at the plan's end, by its row: an engine run of the plan's record for one deposit, from its month to the end. */
      readonly values: readonly number[];
      /** The whole plan's net value at its end: the deposits' values summed. */
      readonly endValue: number;
      readonly at: (month: number) => PlanAt & { readonly freeValue: number };
    })
  | (PlanBase & { readonly kind: "blocked"; readonly blocked: string; readonly at: (month: number) => PlanAt });

/** Throws where a savings plan's record is not one whose terms are read as paying every deposit out at the plan's end (F-22, G-42). */
export function planEndCheck(recordId: string): void {
  if (!paysAtPlanEnd(recordId)) throw new Error(`F-22: the savings plan guide pays every deposit out at the plan's end, as its records' terms read (planEndPlans); ${recordId}'s are not read so (method G-42)`);
}

/**
 * F-22 on the guide: a deposit of `monthly` at the start of each month from the plan's start (month 0) to the month before its end, each
 * worth at the end what the plan's record earns on it from its own month to the end, after tax; nothing is paid out before the end.
 */
export function planModel(d: SignatureData, monthly: number): PlanModel | null {
  const plan = d.bundles["savings-plan"];
  const term = factNumber(d, "term");
  if (!plan || term === null || !Number.isInteger(term) || term < 1) return null;
  const runs: RunResult[] = [];
  for (let from = 0; from < term; from++) {
    const run = runAtMonths(plan, { amount_now: monthly, monthly_deposit: 0 }, term - from);
    if (!run) return null;
    runs.push(run);
  }
  return planOfRuns(monthly, runs);
}

/** F-22 from each deposit's run, by its month from the plan's start: the plan's term is their count. */
export function planOfRuns(monthly: number, runs: readonly RunResult[]): PlanModel {
  const term = runs.length;
  const rows: readonly PlanRow[] = runs.map((_, from) => ({ from, unlock: term }));
  const values: number[] = [];
  let blocked: string | null = null;
  for (const run of runs) {
    const end = endValue(run);
    if (end.kind === "blocked") blocked ??= end.ruleId;
    else values.push(end.nominal);
  }
  const at = (month: number): PlanAt => {
    if (month >= term) return { free: term, locked: 0, lockedPrincipal: 0, notYet: 0 };
    const locked = Math.min(term, Math.max(0, month + 1));
    return { free: 0, locked, lockedPrincipal: locked * monthly, notYet: term - locked };
  };
  const base = { term, rows, rules: [...mergedRules(runs)] };
  if (blocked !== null) return { ...base, kind: "blocked", blocked, at };
  const total = values.reduce((a, b) => a + b, 0);
  return { ...base, kind: "paid", values, endValue: total, at: (month) => ({ ...at(month), freeValue: month >= term ? total : 0 }) };
}

// ---------------------------------------------------------------- the ladder (daily money-market fund)

export type Speed = "any-time" | "trading-day" | "fixed-dates" | "at-maturity";
export const speedOrder: readonly Speed[] = ["any-time", "trading-day", "fixed-dates", "at-maturity"];

export interface LadderRow {
  readonly id: string;
  readonly speed: Speed;
  readonly rate: SiteValue;
  /** `assumption`: the site's P-05 `cash_rate` (D20); `common`: the rate most of the collected banks publish (F-85); `range`: the
   *  lowest to the highest rate of the collected deposits (F-86), `rate` being the highest. */
  readonly kind: "assumption" | "common" | "range";
  /** The current account: how many collected banks print the row's rate, out of how many (F-85). */
  readonly banks?: { readonly count: SiteValue; readonly of: SiteValue };
  /** The one-year deposit: the lowest rate and how many banks were collected (F-86). */
  readonly range?: { readonly lo: SiteValue; readonly count: SiteValue };
}

/** The four products on the ladder, from the fastest to the slowest, each with its rate and where the rate comes from. */
export function ladderRows(d: SignatureData): readonly LadderRow[] {
  const rows: LadderRow[] = [];
  const cur = fact(d, "currentRate");
  if (cur) {
    const count = fact(d, "currentCount");
    const of = fact(d, "currentBankCount");
    rows.push({
      id: "current-account",
      speed: "any-time",
      rate: cur,
      kind: "common",
      ...(count && of ? { banks: { count, of } } : {}),
    });
  }
  const assumed = fact(d, "cashRate");
  if (assumed) {
    rows.push({ id: "money-market-fund-daily", speed: "trading-day", rate: assumed, kind: "assumption" });
    rows.push({ id: "money-market-fund-renewable", speed: "fixed-dates", rate: assumed, kind: "assumption" });
  }
  const hi = fact(d, "depositHi");
  const lo = fact(d, "depositLo");
  const count = fact(d, "depositCount");
  if (hi && lo && count) rows.push({ id: "bank-deposit", speed: "at-maturity", rate: hi, kind: "range", range: { lo, count } });
  return rows.sort((a, b) => speedOrder.indexOf(a.speed) - speedOrder.indexOf(b.speed));
}

/**
 * Whether waiting pays on the ladder: true when `id`'s rate is at least the highest rate of every slower row (a range at its top). The
 * sentence over the table says so only when it holds; with other data it says nothing rather than something untrue.
 */
export function slowerPayNoMore(rows: readonly LadderRow[], id: string): boolean {
  const at = rows.findIndex((r) => r.id === id);
  if (at < 0) return false;
  const own = Number(defined(rows[at], "rows[at] is there").rate.value);
  const slower = rows.filter((r) => speedOrder.indexOf(r.speed) > speedOrder.indexOf(defined(rows[at], "rows[at] is there").speed));
  return slower.length > 0 && slower.every((r) => Number(r.rate.value) <= own);
}

// ---------------------------------------------------------------- makam

interface MakamBase {
  /** Months to redemption at purchase (the ledger's series term). */
  readonly term: number;
  readonly yieldPct: number;
  /** Price per 100 face value at each month 0 to `term` (F-24, GOV-06). */
  readonly prices: readonly number[];
  /** Price at the sale month. */
  readonly price: number;
  /** What was paid: the run's one amount. */
  readonly paid: number;
  /**
   * The face value `paid` buys at the purchase price, `paid × 100 / prices[0]`, before the purchase commission: what the holding is worth
   * at redemption, the top of its value line (`paid × prices[m] / prices[0]` at month m, the prices in the reader's shekels).
   */
  readonly face: number;
  /** What the holding is worth at the sale month before fees and tax: `paid + gain`, so the two figures differ by the gain as printed. */
  readonly value: number;
  /** The gain before fees and tax, from the engine run (sale gain, or the discount at redemption). */
  readonly gain: number;
  /**
   * What the tax is the rate of, from the run (so a reader can redo it): on a sale, the capital gain (the sale's and the slices sold to pay
   * custody) less the year's custody and account fees (TXS-06); at redemption, the discount (TXI-11). The capital gains count the
   * commissions of the paper sold, the sale's own and the purchase's (`taxedCommissions`, TXS-06); the discount counts none (G-39).
   * `taxedFees` is what those fees took off the capital gains, where the gain's computation counts them (G-20). At redemption the slices'
   * own gain, which no sale takes into its base, is taxed at the slices' sales where the fees do not cover it (`taxedSlices`, TXI-12). All
   * are the run's own figures, so `taxedBase + taxedSlices + taxedCommissions + taxedFees` is `gain` wherever no year's capital gains are a
   * loss; where the commissions are more than the gain, nothing is taxed or deducted, and `commissionsAboveGain` says so.
   */
  readonly taxedBase: number;
  readonly taxedSlices: number;
  readonly taxedCommissions: number;
  readonly taxedFees: number;
  readonly commissionsAboveGain: boolean;
  readonly fees: number;
  /** Of `fees`: the custody fee (F-14), paid where the tariff's house may charge it on makam (a non-bank member, BRK-52). */
  readonly custody: number;
  /** True when the sale month is the redemption (the discount is taxed as interest, TXI-11) rather than a capital gain (TXI-12). */
  readonly atRedemption: boolean;
  /** The rules the run read, with how it used each: each figure lists those that changed its part (`rulesOfRun`). */
  readonly rules: readonly UsedRule[];
  /** The run's own flags, each with the month and figure it carries, and its labels, for the figures of its tax (G-20, G-39; TXS-47). */
  readonly flags: readonly Flag[];
  readonly labels: readonly Label[];
}

/**
 * The holding at the sale month with its tax and what is left (`taxed`), or a sale whose run was listed on a rule before its exit tax
 * (`blocked`, `endValue`): its tax and what is left are not computed, so it has neither, only the rule.
 */
export type MakamModel = (MakamBase & { readonly kind: "taxed"; readonly tax: number; readonly net: number }) | (MakamBase & { readonly kind: "blocked"; readonly blocked: string });

/** A bundle's cash rate (P-05 `cash_rate`) as a fraction in the form a formula reads it, by its unit (F-60, `cashRateIn`). */
function cashRateOf(b: Bundle, form: AnnualRateForm): number {
  const v = p05Value(b.p05, "cash_rate");
  return cashRateIn((v.value as number) / 100, rateBasisOf(v.unit), form);
}

export function makamModel(d: SignatureData, c: { readonly amount: number; readonly month: number }): MakamModel | null {
  const b = d.bundles["makam"];
  if (!b) return null;
  const month = Math.min(Math.max(c.month, 1), b.terms.makam?.termMonths ?? 12);
  const run = runAtMonths(b, { amount_now: c.amount, monthly_deposit: 0 }, month);
  return run ? makamOfRun(b, month, run) : null;
}

/** The makam sold at `month` (1 to its term), from the run of that sale. */
export function makamOfRun(b: Bundle, month: number, run: RunResult): MakamModel {
  const term = b.terms.makam?.termMonths ?? 12;
  // the yield to redemption is an effective annual rate (F-24)
  const y = cashRateOf(b, { kind: "effective" });
  // the price at month m; the purchase price, at month 0, is the line's start and sets the face value the amount buys
  const priceAt = (m: number): number => makamPrice(y, (365 * (term - m)) / 12);
  const prices = Array.from({ length: term + 1 }, (_, m) => priceAt(m));
  const fees = totalFees(run);
  const tax = run.taxDuring + run.taxAtExit;
  const atRedemption = month >= term;
  // a year's fees above the gain leave nothing to tax (the tax is on max(0, gain), ledgers/common.ts)
  const taxedBase = Math.max(0, (atRedemption ? run.detail.taxedDiscount : run.detail.taxedGain) ?? 0);
  // before fees and tax, so it holds whether the exit tax was counted or blocked: a blocked run's `nominal` is before that tax, its
  // `taxAtExit` 0 (`endValue`)
  const gain = run.nominal + tax + fees - run.paidIn;
  // a sale whose capital gains, before the year's fees, are a loss: the commissions they count took more than the gain (G-07)
  const commissionsAboveGain = !atRedemption && (run.detail.taxedGain ?? 0) + (run.detail.exitYearFees ?? 0) < 0;
  // the run's own figures, not the gain less the rest, which would take in a loss of another year (`lossUnused`). As printed, to the agora,
  // the base, the slices' gain taxed at their sales, the commissions and the fees add up to the gain wherever the run's figures do: the
  // commissions take the rounding where the gain counts any, else the fees, where some were deducted, and only the rounding (at most one
  // and a half agorot)
  const agorot = (v: number): number => Math.round(v * 100);
  const commissions = run.detail.commissionsInGains ?? 0;
  const deducted = run.detail.deductedFees ?? 0;
  // the slices' gain taxed at their sales takes the rounding where nothing else of the gain is printed beside the base
  const slicesRun = atRedemption ? (run.detail.taxedAtSlices ?? 0) : 0;
  const slicesRest = (agorot(gain) - agorot(taxedBase)) / 100;
  const taxedSlices = slicesRun > 0 && commissions === 0 && deducted === 0 && Math.abs(slicesRest - slicesRun) <= 0.015 + 1e-9 ? slicesRest : agorot(slicesRun) / 100;
  // what the gain leaves for one figure once the base, the slices and the other are printed, where that is the figure up to the rounding
  const printed = (v: number, other: number): number => {
    const rest = (agorot(gain) - agorot(taxedBase) - agorot(taxedSlices) - agorot(other)) / 100;
    return !commissionsAboveGain && v > 0 && Math.abs(rest - v) <= 0.015 + 1e-9 ? rest : agorot(v) / 100;
  };
  const taxedFees = commissions > 0 ? agorot(deducted) / 100 : printed(deducted, 0);
  const taxedCommissions = commissions > 0 ? printed(commissions, taxedFees) : 0;
  const base: MakamBase = { term, yieldPct: y * 100, prices, price: defined(prices[month], "prices[month] is there"), paid: run.paidIn, face: (run.paidIn * 100) / priceAt(0), value: run.paidIn + gain, gain, taxedBase, taxedSlices, taxedCommissions, taxedFees, commissionsAboveGain, fees, custody: run.fees.custody ?? 0, atRedemption, rules: [...run.rules], flags: run.flags, labels: run.labels };
  const end = endValue(run);
  return end.kind === "blocked" ? { ...base, kind: "blocked", blocked: end.ruleId } : { ...base, kind: "taxed", tax, net: end.nominal };
}

// ---------------------------------------------------------------- government bond

export interface BondModel {
  readonly couponPct: number;
  readonly perYear: number;
  readonly years: number;
  readonly shiftPct: number;
  /** Price per 100 face after the move (F-25, bondPrice); a sale today at this price. */
  readonly price: number;
  /** The change of the price from par, percent. */
  readonly changePct: number;
  /** The same shift on a makam of the ledger's term, percent (F-24): the short instrument the bond is set against. */
  readonly makamChangePct: number;
  /** Of `amount`: what a sale today brings against the amount paid (before fees and tax). */
  readonly saleValue: number;
  /** Held to redemption: the face value comes back (GOV-11) and the coupons were paid on the way. */
  readonly redemption: number;
  readonly coupons: number;
}

export function bondModel(d: SignatureData, c: { readonly amount: number; readonly years: number; readonly shiftPct: number }): BondModel | null {
  const b = d.bundles["government-bond"];
  const every = factNumber(d, "couponEvery");
  if (!b || every === null) return null;
  const perYear = 12 / every;
  // the coupon paid `perYear` times a year (F-25), and the yield it is priced at before the shift, an effective annual rate
  const coupon = cashRateOf(b, { kind: "coupon", perYear });
  const yieldNow = cashRateOf(b, { kind: "effective" });
  const y = Math.max(0.0001, yieldNow + c.shiftPct / 100);
  const price = bondPrice(coupon, y, c.years, perYear);
  const makamTerm = d.bundles["makam"]?.terms.makam?.termMonths ?? 12;
  const makamDays = (365 * makamTerm) / 12;
  const makamChange = (makamPrice(y, makamDays) / makamPrice(yieldNow, makamDays) - 1) * 100;
  return {
    couponPct: coupon * 100,
    perYear,
    years: c.years,
    shiftPct: c.shiftPct,
    price,
    changePct: price - 100,
    makamChangePct: makamChange,
    saleValue: (c.amount * price) / 100,
    redemption: c.amount,
    coupons: c.amount * coupon * c.years,
  };
}

/** F-104's counts over the banks as computed values, and each bank whose deposits can be broken, named (its penalty is its own term). */
export interface BreakTerms {
  readonly deposits: SiteValue;
  readonly banks: SiteValue;
  readonly lockedBanks: SiteValue;
  readonly lockedBanksWithExits: SiteValue;
  /** `rules`: the break rules of the bank's counted records, so a bank whose break terms the prose does not word links its own. */
  readonly breakable: readonly { readonly id: string; readonly name: string; readonly deposits: SiteValue; readonly withPenalty: SiteValue; readonly free: SiteValue; readonly rules: string[] }[];
}
