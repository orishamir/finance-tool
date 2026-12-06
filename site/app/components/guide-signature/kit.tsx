// The parts that belong to the "what makes it different" visuals alone (D29): the guide inputs they start from (rule 9 of the spec) and
// the fields that set them, the run date and what a visual receives, and the lines that look their copy up (a gap, a common rate). The
// parts any page can use (marker, bars, stat, field, legend) live in the shared kit, components/kit.
import type { ReactNode, ReactElement } from "react";
import type { Label, P05Input } from "@finance-tool/engine";
import { computedInputs as ci, guideBlocks, guideSignature as copy } from "../../copy";
import { p05AmountMax, p05Number, p05Range, p05Value, type Bundle } from "../../lib/engine";
import type { SignatureData } from "../../lib/guide-signature";
import { useInputs } from "../../lib/inputs";
import { p05Units, asField, computed, entered as enteredValue, feeLabel, feeYear, type FlagIn, type SiteValue, type Strength } from "../../lib/value";
import { GapNote, HeldMark, NumberField, RangeField, amountCheck, rangeScale, yearsCheck } from "../kit";
import { CatchesSaid, IdText, ListCatchMark, Num, useViewCatches, type ViewCatches, type ViewFigure } from "../provenance";
import { defined } from "@finance-tool/schema";

// ---------------------------------------------------------------- the guide inputs a visual starts from

export type InputSource = "guide" | "p05";

export interface SigInputs {
  readonly amount: number;
  readonly monthly: number;
  readonly years: number;
  readonly source: { readonly amount: InputSource; readonly monthly: InputSource; readonly years: InputSource };
  /** True once the saved values have been read after hydration; before it the numbers are P-05's. */
  readonly ready: boolean;
  readonly setAmount: (n: number | null) => void;
  readonly setMonthly: (n: number | null) => void;
  readonly setYears: (n: number | null) => void;
  /** P-05's starting values, and the largest amount a field takes (`ranges.amount`). */
  readonly p05: { readonly amount: number; readonly monthly: number; readonly years: number; readonly amountMax: number };
}

/**
 * The amount, the monthly deposit and the years a visual starts from (D29 rule 9): what the person typed in the guide's own
 * fields, else P-05's; never the saved goal (only the goal page speaks of a goal). Editing a control writes the guide's field, the same one the timeline reads.
 */
export function useSigInputs(bundle: Bundle): SigInputs {
  const { state, ready, setEntered } = useInputs();
  const p05 = { amount: p05Number(bundle.p05, "amount_now"), monthly: p05Number(bundle.p05, "monthly_deposit"), years: p05Number(bundle.p05, "horizon_years"), amountMax: p05AmountMax(bundle.p05) };
  const pick = (entered: number | undefined, base: number): readonly [number, InputSource] => (ready && entered !== undefined ? [entered, "guide"] : [base, "p05"]);
  const [amount, sa] = pick(state.entered.amount_now, p05.amount);
  const [monthly, sm] = pick(state.entered.monthly_deposit, p05.monthly);
  const [years, sy] = pick(state.entered.horizon_years, p05.years);
  const set = (key: "amount_now" | "monthly_deposit" | "horizon_years", base: number) => (n: number | null) => setEntered(key, n === null || n === base ? null : n);
  return { amount, monthly, years, source: { amount: sa, monthly: sm, years: sy }, ready, setAmount: set("amount_now", p05.amount), setMonthly: set("monthly_deposit", p05.monthly), setYears: set("horizon_years", p05.years), p05 };
}

/** The slider range of the years field, from P-05. */
export const yearsRange = (bundle: Bundle) => p05Range(bundle.p05, "sliders", "horizon_years") ?? { min: 1, max: 40, step: 1, values: {} };

/**
 * The guide's amount today (`amount`) or monthly deposit (`monthly`) as a visual's field: it shows and writes the guide's own field, the
 * one the timeline reads, starts at P-05's and takes no amount below zero or above the largest (P-05 `ranges.amount`).
 */
export function SigAmountField({ inputs, field, label }: { readonly inputs: SigInputs; readonly field: "amount" | "monthly"; readonly label: ReactNode }): ReactElement {
  const set = field === "amount" ? inputs.setAmount : inputs.setMonthly;
  return <NumberField label={label} unit="nis" value={inputs[field]} start={inputs.p05[field]} isEntered={inputs.source[field] === "guide"} validate={amountCheck(inputs.p05.amountMax)} onCommit={set} onReset={() => set(null)} disabled={!inputs.ready} />;
}

/** The guide's years as a visual's field with its slider, on P-05's range: `value` is the years the visual runs on, the guide's own held to its range. */
export function SigYearsField({ inputs, bundle, value }: { readonly inputs: SigInputs; readonly bundle: Bundle; readonly value: number }): ReactElement {
  const yr = yearsRange(bundle);
  return <RangeField label={copy.common.years} unit="years" unitInLabel value={value} start={inputs.p05.years} isEntered={inputs.source.years === "guide"} validate={yearsCheck(yr)} onCommit={inputs.setYears} onReset={() => inputs.setYears(null)} scale={rangeScale(yr)} inputMode="numeric" disabled={!inputs.ready} />;
}

/** The tables of reasons a part is not computed yet: the first-wave visuals' and the second wave's (the study fund, the pensions). */
const GAPS = { common: copy.common.gaps, g2: copy.g2.gaps };

/** "עוד לא חושב" with its reason, for a part the data cannot compute yet: the part's id (before any ":") in the table `from` names. */
export function Gap({ id, from = "common", className }: { readonly id: string; readonly from?: keyof typeof GAPS; readonly className?: string }): ReactElement {
  const reason = GAPS[from][defined(id.split(":")[0], "id.split(:) has a first item")] ?? copy.common.gapFallback;
  return <GapNote reason={<IdText text={reason} />} className={className} />;
}

/** A computed value of a visual: the engine run or formula that gave it, the inputs it read, the rules, and the flags it rests on. */
export function figure(value: number, unit: SiteValue["unit"], formula: string, inputs: Readonly<Record<string, SiteValue>>, today: string, about: string, rules: { readonly id: string; readonly strength: Strength }[] = [], flags: readonly FlagIn[] = [], labels: readonly Label[] = []): SiteValue {
  return computed(value, unit, formula, inputs, { today, about, rules, ...(flags.length ? { flags } : {}), ...(labels.length ? { labels: [...labels] } : {}) });
}

/** A computed value of a visual that an open rule left without a number (a run listed on it before its exit tax, `endValue`). */
export function blockedFigure(unit: SiteValue["unit"], formula: string, inputs: Readonly<Record<string, SiteValue>>, today: string, about: string, ruleId: string): SiteValue {
  return computed(null, unit, formula, inputs, { today, about, blockedBy: ruleId });
}

/**
 * What a bundle's run reads from its terms: each fee line, the term and every other number the guide's terms block names, under that
 * block's name (a regulator's average with its year), as the timeline lists them, and the direct expenses. A figure from the run lists
 * these beside the plan it ran on, so its sheet holds the lines of that run and of no other: a page that runs another bundle (the
 * brokerage account at the best tariff) names that bundle's lines, not its own fund's. A provident fee shown under its list or regulator
 * label is not listed again as the plain fee.
 */
export function termInputs(bundle: Bundle): Readonly<Record<string, SiteValue>> {
  const fv = bundle.feeValues;
  const out: Record<string, SiteValue> = {};
  if (fv.balance && !fv.listBalance && !fv.discountBalance && !fv.regBalance) out[ci.balanceFee] = fv.balance;
  if (fv.deposit && !fv.listDeposit && !fv.discountDeposit && !fv.regDeposit) out[ci.depositFee] = fv.deposit;
  for (const [key, label] of Object.entries(guideBlocks.terms.labels)) {
    const v = fv[key];
    if (v && typeof v.value === "number") out[feeLabel(label, feeYear(v))] = v;
  }
  if (fv.direct && typeof fv.direct.value === "number") out[ci.directExpenses] = fv.direct;
  return out;
}

/** The bundle's term (a deposit's, a makam series'), under the name termInputs gives it, for a figure that reads the term alone (a price on the curve). */
export function termOf(bundle: Bundle | undefined): Readonly<Record<string, SiteValue>> {
  const v = bundle?.feeValues.term;
  return v && typeof v.value === "number" ? { [feeLabel(defined(guideBlocks.terms.labels.term, "guideBlocks.terms.labels.term is set here"), null)]: v } : {};
}

/**
 * A guide input as a value object: P-05's own when untouched, else an entered one. Either way it is a field's value:
 * a plain number in the sentence, with no site-parameter tag and no "you entered" mark.
 */
export function inputSite(bundle: Bundle, key: P05Input, n: number, source: InputSource, today: string, about: string): SiteValue {
  return asField(source === "p05" ? { ...p05Value(bundle.p05, key), about } : enteredValue(n, p05Units[key], today, about));
}

/** A value the reader set in a visual's own control (a field, a point picked on the chart), as a field's value: plain wherever it shows. */
export function typed(n: number, unit: SiteValue["unit"], today: string, about?: string): SiteValue {
  return asField(enteredValue(n, unit, today, about));
}

/** What a visual receives: the data the loader built for the page, the run date, and its question, the card's title, which it draws (`SigView`). */
export interface VisualProps {
  readonly data: SignatureData;
  readonly today: string;
  readonly question: string;
}

/**
 * A visual as one view (design.md, Number states): its question, the card's title, then what it draws. A catch two or more of its figures
 * carry is said once, by one mark after the question, and left out of each figure's own mark; a catch one figure carries stays on it.
 * `figures`: every calculated figure the visual shows (a headline one at figure size), each once; or `said`, what they share, where the
 * visual works it out itself (to count the room a "?" takes inside it).
 */
export function SigView({ question, figures = [], said: given, children }: { readonly question: string; readonly figures?: readonly ViewFigure[]; readonly said?: ViewCatches; readonly children: ReactNode }): ReactElement {
  const shared = useViewCatches();
  const said = given ?? shared(figures);
  return (
    <>
      <SigQuestion question={question} mark={said.catches.length > 0 && <ListCatchMark said={said} name={copy.viewFigures} scope="list" />} />
      <CatchesSaid catches={said.catches}>{children}</CatchesSaid>
    </>
  );
}

/** A visual's question, the card's title, with the catch's mark its figures share held to its last word. */
export function SigQuestion({ question, mark }: { readonly question: string; readonly mark?: ReactNode }): ReactElement {
  return <p className="text-lg font-semibold max-w-measure">{mark ? <HeldMark words={question} mark={mark} /> : question}</p>;
}

/** More than half: "רוב הבנקים" is said only then (4 of 8 is half, not most). */
export const isMajority = (count: SiteValue, of: SiteValue): boolean => Number(count.value) * 2 > Number(of.value);

/** The rate most of the collected banks pay on a current account (F-85), in one sentence: the current-account page and the notes under the
 *  daily money-market fund's table say it in the same words. */
export function CommonRateLine({ rate, count, of }: { readonly rate: SiteValue; readonly count: SiteValue; readonly of: SiteValue }): ReactElement {
  return (
    <>
      {isMajority(count, of) ? copy.common.commonRate.before : copy.common.commonRate.beforeMode} <Num value={rate} />: <Num value={count} /> {copy.common.commonRate.of} <Num value={of} /> {copy.common.commonRate.after}
    </>
  );
}
