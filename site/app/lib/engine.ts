// Runs the illustrative timeline (method F-67) in the browser and at build, from the bundle the guide
// loader ships: the wrapper record, P-05, the provider's list fees and the rule records the run may read.
// Every value the person entered replaces its P-05 counterpart (F-67); each year's point is a full run
// with the horizon set to that year, so "what is left" at year n is what a withdrawal at year n would give.
import {
  BlockedError,
  calendarMonthOf,
  stoppedOnGap,
  stoppedOnQuestion,
  FigureNotUpdatedError,
  MissingRuleError,
  NotEvaluatedError,
  RecordInputError,
  runInputs,
  runPlanned,
  mergedLabels,
  mergedRules,
  type InstrumentTerms,
  type Label,
  type Flag,
  type P05Input,
  type ProvidentResult,
  type RunContext,
  type RunPlan,
  type RunResult,
  type UsedRule,
} from "@finance-tool/engine";
import type { ParameterRecord, RuleRecord, ValueObject, ProductRecord } from "@finance-tool/schema";
import { blockedHe, failureHe, figureNotUpdatedHe } from "./failure-he";
import { entered as enteredValue, p05Units, type SiteValue } from "./value";
import type { Bound, ClosedBound, PlanBounds } from "./plan-bounds";

export interface Bundle {
  record: ProductRecord;
  p05: ParameterRecord;
  terms: InstrumentTerms;
  /** The list-fee lines the terms came from, so the page can show where each rate is from. */
  feeValues: Record<string, SiteValue>;
  /** A line's own label, by its key in `feeValues`, where the terms table's word for the key does not say which figure it is (`InstrumentResult`). */
  feeLabels?: Record<string, string>;
  rules: RuleRecord[];
  runDate: string;
  /**
   * P-01 as a fraction: a doubt a run bounds below it raises no flag (G-20, G-23, G-32, G-39, `RunContext.tieThreshold`). Every bundle
   * holds it, since every run may bound one.
   */
  tieThreshold: number;
  /**
   * The run rests on a choice over the collected records, which the terms block says with how many were compared: an account on the tariff
   * that leaves the plan the most (F-80), a deposit on the middle of those that cannot be broken (F-86).
   * `tied` (F-80, P-01): the houses within the tie threshold of the top, the run's own first; the page says they tie and crowns none.
   */
  pick?: { kind: "account" | "deposit" | "manager"; id: string; count: SiteValue; tied?: { names: string[]; theta?: SiteValue } };
}

export interface YearPoint {
  year: number;
  nominal: number;
  real: number;
  /** What was paid in, nominal: only what the wrapper's deposit ceiling took (F-05), never what it kept out (`notCounted`). */
  paidIn: number;
  /**
   * What the wrapper's yearly deposit ceiling kept out of that year's run, nominal (F-05: KGL-03 on an investment provident fund, the
   * provident ledger's `routed`); 0 where nothing was kept out. The run counts none of it, so the page says so where its result is read.
   */
  notCounted: number;
  /** What was paid in, in today's money: each deposit at the price level of the month it was made (F-06), not the sum at the end's. */
  paidInReal: number;
  fees: number;
  /** The fees and the tax, in today's money, each month's at its own price level (`totalToday`). */
  feesReal: number;
  taxReal: number;
  taxDuring: number;
  taxAtExit: number;
  index: number;
  /** Named intermediate figures of that year's run (the real gain, the tax at the full rate). */
  detail: Record<string, number>;
  /** The age and income that year's run rested on (`RunResult.profileUsed`): its sheets list each only there. */
  profileUsed: RunResult["profileUsed"];
  /** The year's own flags whose words hold its run's figure (`Flag.amount`): said on that year's figures with it, never carried to another year. */
  amountFlags: Flag[];
  /** The rules that year's run read, with how it used each (`UsedRule.uses`): each figure of the year lists those of its own parts. */
  rules: UsedRule[];
}

interface TimelineResult {
  kind: "ok";
  horizon: number;
  years: YearPoint[];
  /** The rules of every year's run, their uses merged (`mergedRules`): a use changed in any year is changed. */
  rules: UsedRule[];
  /** The flags of every year's run, except those whose words hold a year's own figure (`YearPoint.amountFlags`) or are worded for a tax (`taxWorded`). */
  flags: string[];
  /**
   * The flags of every year's run in their tax wording (G-23's `tax`: a tax the run charges may be lower): the timeline's tax and what is
   * left carry them, which a flag about the relief on deposits under the same code is not.
   */
  taxWorded: Flag[];
  /** The labels of every year's run, one per rule, the strongest any gives it: the site's cautious reading among them makes the doubt of a figure that rests on the exit tax. */
  labels: Label[];
  enteredReturn: boolean;
  /** What the deposit ceiling kept out of the amount put in now (F-05, month 0 of every year's run): the chart's start is the rest. */
  notCountedNow: number;
}

export type TimelineError =
  /**
   * `question`: the open question that stopped it (its readings gave the run different results, method §13), which the band opens. `gap`:
   * the method gap that stopped it where no reading of the case exists (G-38), whose line the band shows.
   */
  | { kind: "blocked"; ruleId: string; question?: string; gap?: string; messageHe: string }
  | { kind: "figure-not-updated"; ruleId: string; figure: string; messageHe: string }
  | { kind: "failed"; message: string; messageHe: string };

export type Timeline = TimelineResult | TimelineError;

export interface TimelineInputs {
  entered: Partial<Record<P05Input, number>>;
  age: number | null;
}

/**
 * F-06 applied to the money paid in: what was paid in, in today's money, is each deposit divided by the index of the
 * month it was paid, `C_0 / I_0 + Σ C_m / I_m` (F-03: an event in month m uses `I_m`, the amount now `I_0 = 1`). The ledgers add the
 * amount now inside month 1, so it is taken back out of that month and counted at `I_0`. Dividing the whole sum by the last month's
 * index would shrink every deposit by all the inflation of the horizon and draw idle cash as a gain (finding 6 of
 * 8dd1f013:research/discovery/2026-10-25-guide-pages-sweep.md).
 */
/**
 * A run's running total (its fees, or the tax it paid along the way) in today's money: each month's part at that month's price level
 * (F-06), and what the run adds at the exit at the horizon's; never the total divided by the end's index, the shortcut F-06 forbids for
 * what was paid in.
 */
export function totalToday<P extends { index: number }>(series: readonly P[], at: (point: P) => number, total: number): number {
  let sum = 0;
  let prev = 0;
  let index = 1;
  for (const point of series) {
    sum += (at(point) - prev) / point.index;
    prev = at(point);
    index = point.index;
  }
  return sum + (total - prev) / index;
}

export function paidInToday(run: { paidIn: number; series: readonly { month: number; paidIn: number; index: number }[] }, amountNow: number): number {
  if (run.series.length === 0) return run.paidIn;
  let total = 0;
  let prevPaid = 0;
  for (const point of run.series) {
    let deposit = point.paidIn - prevPaid;
    if (point.month === 1) {
      const now = Math.min(amountNow, deposit);
      total += now;
      deposit -= now;
    }
    total += deposit / point.index;
    prevPaid = point.paidIn;
  }
  return total;
}

/**
 * What a run's deposit ceiling kept out of it, deposit by deposit, nominal (F-05): the provident ledger reports each deposit the ceiling
 * cut (`ProvidentResult.routed`); no other ledger drops part of a deposit.
 */
function keptOutOf(plan: RunPlan, run: RunResult): ProvidentResult["routed"] {
  if (plan.run !== "runProvident") return [];
  // `runPlanned` ran this plan through `runProvident` (the check above), whose result is a ProvidentResult
  return (run as ProvidentResult).routed;
}
const sumOf = (parts: ProvidentResult["routed"]): number => parts.reduce((sum, r) => sum + r.amount, 0);

/** The context a bundle's runs are made in: its rules and day, and P-01 where it carries it. */
export const bundleContext = (bundle: Pick<Bundle, "rules" | "runDate" | "tieThreshold">): RunContext => ({ rules: bundle.rules, runDate: bundle.runDate, tieThreshold: bundle.tieThreshold });

export function runTimeline(bundle: Bundle, inputs: TimelineInputs): Timeline {
  try {
    const entered: Partial<Record<P05Input, ValueObject>> = {};
    for (const [key, value] of Object.entries(inputs.entered) as [P05Input, number][]) {
      if (value !== undefined && Number.isFinite(value)) entered[key] = enteredValue(value, p05Units[key], bundle.runDate);
    }
    const profile = inputs.age === null ? {} : { ageAtStart: inputs.age };
    const plan = runInputs(bundle.record, [bundle.p05], bundle.terms, { entered, profile, scenarioIncome: true, firstMonth: calendarMonthOf(bundle.runDate) });
    const ctx = bundleContext(bundle);
    const horizon = plan.input.goal.months / 12;
    const years: YearPoint[] = [];
    const flags = new Set<string>();
    const taxWorded = new Map<string, Flag>();
    const runs: RunResult[] = [];
    for (let n = 1; n <= horizon; n++) {
      const yearPlan = { ...plan, input: { ...plan.input, goal: { ...plan.input.goal, months: 12 * n } } } as typeof plan;
      const run = runPlanned(yearPlan, ctx);
      // a year whose open question's readings give different results (TXG OQ17 at a falling CPI, method §13) stops the drawing: no year is
      // drawn, as for any open rule, rather than some years at their value before the exit tax
      const stopped = stoppedOnQuestion(run);
      if (stopped) return { kind: "blocked", ruleId: stopped.ruleId, question: stopped.question, messageHe: blockedHe };
      // so does a year its ledger stopped where no reading of the case exists (G-38), the band showing the gap's line
      const gap = stoppedOnGap(run);
      if (gap) return { kind: "blocked", ruleId: gap.ruleId, gap: gap.gap, messageHe: blockedHe };
      const last = run.series[run.series.length - 1]!;
      years.push({
        year: n,
        nominal: run.nominal,
        real: run.real,
        paidIn: run.paidIn,
        notCounted: sumOf(keptOutOf(yearPlan, run)),
        paidInReal: paidInToday(run, plan.input.goal.amountNow),
        fees: Object.values(run.fees).reduce((a, b) => a + b, 0),
        feesReal: totalToday(run.series, (x) => x.fees, Object.values(run.fees).reduce((a, b) => a + b, 0)),
        taxReal: totalToday(run.series, (x) => x.taxDuring, run.taxDuring + run.taxAtExit),
        taxDuring: run.taxDuring,
        taxAtExit: run.taxAtExit,
        index: last.index,
        detail: run.detail,
        profileUsed: run.profileUsed,
        amountFlags: run.flags.filter((f) => f.amount !== undefined),
        rules: run.rules,
      });
      run.flags.forEach((f) => {
        if (f.amount !== undefined) return;
        if (f.form === "tax") taxWorded.set(f.code, { code: f.code, form: f.form });
        else flags.add(f.code);
      });
      runs.push(run);
    }
    // the amount put in now is month 0 of every year's run, so the first year's says what the ceiling kept out of it
    const first = runs[0];
    const notCountedNow = first ? sumOf(keptOutOf(plan, first).filter((r) => r.month === 0)) : 0;
    return { kind: "ok", horizon, years, rules: mergedRules(runs), flags: [...flags], taxWorded: [...taxWorded.values()], labels: mergedLabels(runs), enteredReturn: "A-01" in entered, notCountedNow };
  } catch (e) {
    if (e instanceof BlockedError) return { kind: "blocked", ruleId: e.ruleId, ...(e.question ? { question: e.question } : {}), ...(e.gap ? { gap: e.gap } : {}), messageHe: blockedHe };
    if (e instanceof FigureNotUpdatedError) return { kind: "figure-not-updated", ruleId: e.ruleId, figure: e.figure, messageHe: figureNotUpdatedHe };
    if (e instanceof NotEvaluatedError || e instanceof RecordInputError || e instanceof MissingRuleError) return { kind: "failed", message: (e as Error).message, messageHe: failureHe((e as Error).message) };
    { const message = e instanceof Error ? e.message : String(e); return { kind: "failed", message, messageHe: failureHe(message) }; }
  }
}

/**
 * P-05 with a record's own value in place of some of its inputs (a bank's published rate for `cash_rate`): `replaced` names them, so
 * `p05Value` gives each as that record's number, not as a site parameter.
 */
export function withP05Inputs(p05: ParameterRecord, values: Partial<Record<P05Input, ValueObject>>): ParameterRecord {
  const own = p05 as unknown as { inputs: Record<string, unknown>; replaced?: readonly string[] };
  return { ...p05, inputs: { ...own.inputs, ...values }, replaced: [...new Set([...(own.replaced ?? []), ...Object.keys(values)])] } as unknown as ParameterRecord;
}

/** P-05's own value of an input, as the parameter file holds it (with its rationale for the sheet). */
export function p05Value(p05: ParameterRecord, key: P05Input): SiteValue {
  const { inputs, replaced } = p05 as unknown as { inputs: Record<P05Input, ValueObject>; replaced?: readonly string[] };
  // an input a guide page replaced with a record's own value (a bank's published rate) is that record's number, not a site parameter
  if (replaced?.includes(key)) return { ...inputs[key] };
  return {
    ...inputs[key],
    parameter: { rationale: p05.rationale, rationaleHe: p05.rationale_he ?? null, methodId: p05.method_id },
  };
}

export function p05Number(p05: ParameterRecord, key: P05Input): number {
  return (p05 as unknown as { inputs: Record<P05Input, ValueObject> }).inputs[key].value as number;
}

/** The largest amount of money a whole-shekel field takes (P-05 `ranges.amount`, its `max`): a bound against typing mistakes, not a rule. */
export function p05AmountMax(p05: ParameterRecord): number {
  const r = p05Range(p05, "ranges", "amount");
  if (!r) throw new Error("data/parameters: P-05 holds no ranges.amount, the largest amount a field takes");
  return r.max;
}

/** The bounds of the plan numbers a person enters (lib/plan-bounds.ts), as P-05 writes them: the horizon slider's ends, each amount from its
 *  slider's start up to P-05's `amount` range's top, P-05's `pct` range for each percentage and its `age` range. */
export function p05Bounds(p05: ParameterRecord): PlanBounds {
  const range = (group: "sliders" | "ranges", key: string) => {
    const r = p05Range(p05, group, key);
    if (!r) throw new Error(`P-05 has no ${group} ${key}`);
    return r;
  };
  const years = range("sliders", "horizon_years");
  const pct = range("ranges", "pct");
  const age = range("ranges", "age");
  const amount = range("ranges", "amount");
  const from = (key: string): Bound => ({ min: range("sliders", key).min, max: amount.max, whole: false });
  const rate: ClosedBound = { min: pct.min, max: pct.max, whole: false };
  return { amount_now: from("amount_now"), monthly_deposit: from("monthly_deposit"), horizon_years: { min: years.min, max: years.max, whole: true }, "A-01": rate, "A-02": rate, age: { min: age.min, max: age.max, whole: true } };
}

/**
 * P-05's page controls: slider ranges (design-system Q6) and the input ranges. A money slider has `segments` instead of a `step` (its last
 * runs to `max`; here every segment carries its `to`), for the kit's `rangeScale`. `values` holds the range's own value objects (its ends,
 * its step, its start), each with the parameter's rationale.
 */
export function p05Range(p05: ParameterRecord, group: "sliders" | "ranges", key: string): { min: number; max: number; step?: number; segments?: { to: number; step: number }[]; values: Record<string, SiteValue> } | null {
  const g = (p05 as unknown as Record<string, Record<string, Record<string, unknown>>>)[group]?.[key];
  if (!g) return null;
  // the schema parsed the record (a slider's is `sliderRange`, data-schema §3.2): every field but a slider's `segments` is a value object
  const ends = g as Record<string, ValueObject>;
  const values: Record<string, SiteValue> = {};
  for (const [k, v] of Object.entries(ends)) if (k !== "segments") values[k] = { ...v, parameter: { rationale: p05.rationale, rationaleHe: p05.rationale_he ?? null, methodId: p05.method_id } };
  const min = ends.min!.value as number;
  const max = ends.max!.value as number;
  const segs = (g.segments as { to?: ValueObject; step: ValueObject }[] | undefined)?.map((s) => ({ to: s.to ? (s.to.value as number) : max, step: s.step.value as number }));
  return { min, max, ...(ends.step ? { step: ends.step.value as number } : {}), ...(segs ? { segments: segs } : {}), values };
}
