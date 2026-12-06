// The graph card of a guide page (design-spec 2, "מה זה"): headline, legend, chart, assumption chips (phone), readout, table (each figure
// opens the rules its run used); the values sheet (phone) or panel (PC) beside it. Every amount is in today's money, with the inflation the
// reader sets: a reader who wants none sets it to 0.
import { useId, useMemo, useRef, useState, type ReactNode, type ReactElement } from "react";
import { paidInAsEntered, type P05Input } from "@finance-tool/engine";
import type { ParameterRecord } from "@finance-tool/schema";
import { buttons, computedInputs as ci, flagCard, flags, guide as copy, guideBlocks, invest as investCopy, provenance as provCopy, system, values as valuesCopy } from "../../copy";
import { p05Number, p05Range, p05Value, runTimeline, type Bundle, type Timeline as TimelineData, type YearPoint } from "../../lib/engine";
import { fmt, nisShown } from "../../lib/format";
import { useInputs, type Employment } from "../../lib/inputs";
import { useOwnRates } from "../../lib/own-rate";
import { p05Units, asField, computed, entered as enteredValue, feeLabel, feeYear, ruleFigure, type SiteValue } from "../../lib/value";
import { onTaxFigure, rulesOfRun, withoutSalaryTax } from "../../lib/run-rules";
import { paidInWorking } from "../../lib/working";
import { lumpSumEntered, type CashRateRange } from "../../lib/guide-signature";
import { TimelineChart, type ChartPoint, type Marker } from "../chart/TimelineChart";
import { IconReset } from "../icons";
import { CatchesSaid, IdRef, ListCatchMark, Num, RuleRef, useViewCatches } from "../provenance";
import { Sheet } from "../Sheet";
import { Button, Callout, Card, ChartLegend, FoldGroup, HeldMark, MixedName, ChartReadout, ChartTable, useChartPick, InputSlot, LongestCase, NumberField, RangeField, SegmentedControl, Swatch, cx, nonNegativeCheck, ageCheck, percentCheck, rangeScale, yearsCheck } from "../kit";
import { ToolBoundary } from "../tool-boundary";
import { defined } from "@finance-tool/schema";

export interface TimelineProps {
  readonly bundle: Bundle;
  /** The run computed at build on P-05, so the graph is drawn before any script runs. */
  readonly initial: TimelineData;
  readonly wrapperName: string;
  /** The rule and figure that set the age a marker is drawn at (TXG-04 "age" for the 60+ rules). */
  readonly ageMarker?: { readonly ruleId: string; readonly figure: string } | null;
  /** When the money becomes free (flows 6.5): the lock-up's years, or the age of an `at_age` exit (drawn once an age is entered). */
  readonly lock?: { readonly years: SiteValue | null; readonly age: SiteValue | null } | null;
  /** The page has a part that changes with employment (the study fund's deposit tax); elsewhere the switch changed nothing. */
  readonly employment?: boolean;
  /**
   * A cash-like page (guide-page sweep): the run rests on a rate, not on A-01, so the field reads "ריבית בשנה" and edits the rate the run
   * uses, kept on this device per page (the own-rates store, goal id "guide"). A rate the person enters applies to the whole balance (F-26, no ceiling).
   */
  readonly cash?: { readonly id: string; /** The P-05 range the cash rate's field takes (`cashRateRange`). */ readonly rateRange: CashRateRange; /** The run starts from the rate most of the collected banks publish (F-85): how many print it, out of how many (the current account). */ readonly common?: { readonly count: SiteValue; readonly of: SiteValue } | null } | null;
  /**
   * The run is one amount put in today, with no monthly deposit (`lumpSumIds`): the monthly field, its chip and its words are left out,
   * a monthly deposit entered on another page does not reach this run, and `note` says where money paid in every month goes instead.
   */
  readonly lumpSum?: { readonly note: ReactNode } | null;
  /**
   * The wrapper has a yearly deposit ceiling that keeps the excess out of the run (F-05, KGL-03): `note`, the guide's line saying how much
   * a year goes in and that the rest is not counted. Shown under the example, which then names what was entered as what part went in
   * from, only where the run kept something out. A run that keeps money out with no note fails, rather than show a result on less than
   * the example names in silence.
   */
  readonly ceiling?: { readonly note: ReactNode } | null;
  /**
   * `wide`: from `lg` the assumptions are a panel beside the chart, below it a row of chips that opens them in a sheet. `narrow`: the chips
   * and the sheet at every width, for a column too narrow for the panel beside the chart (a beginner guide's chart beside its explanation).
   */
  readonly variant?: "wide" | "narrow";
}

/** What only a phone's width shows in the `wide` card (the chips, the sheet, the hint under the headline); the `narrow` card shows it always. */
const PHONE_ONLY: Readonly<Record<NonNullable<TimelineProps["variant"]>, string>> = { wide: "lg:hidden", narrow: "" };

/**
 * The timeline, inside its own error boundary: a run that throws on what was typed leaves the rest of the guide page standing. What was
 * typed is kept on the device, so other fields try the run again, and the notice offers to put them back to the site's example, which a
 * reload alone would not.
 */
export function Timeline(props: TimelineProps): ReactElement {
  const { state, resetAll } = useInputs();
  const [ownRates, setOwnRate] = useOwnRates("guide");
  const cashId = props.cash?.id;
  const reset = (): void => {
    resetAll();
    if (cashId !== undefined && cashId !== "") setOwnRate(cashId, undefined);
  };
  return (
    <ToolBoundary resetKey={JSON.stringify([state, cashId !== undefined && cashId !== "" ? (ownRates[cashId] ?? null) : null])} onReset={reset}>
      <TimelineTool {...props} />
    </ToolBoundary>
  );
}

function TimelineTool({ bundle: pageBundle, initial, wrapperName, ageMarker, lock, employment = false, cash = null, lumpSum = null, ceiling = null, variant = "wide" }: TimelineProps): ReactElement {
  const { state, ready, resetAll: resetInputs } = useInputs();
  const [ownRates, setOwnRate] = useOwnRates("guide");
  const ownRate = cash ? ownRates[cash.id] : undefined;
  // the published balance ceiling belongs to the published rate: a rate the person enters applies to the whole balance (F-26)
  const bundle = useMemo<Bundle>(() => {
    if (ownRate === undefined || pageBundle.terms.deposit?.balanceCeiling === undefined) return pageBundle;
    const { balanceCeiling: _ceiling, ...deposit } = pageBundle.terms.deposit;
    const { balanceCeiling: _value, ...feeValues } = pageBundle.feeValues;
    return { ...pageBundle, terms: { ...pageBundle.terms, deposit }, feeValues };
  }, [pageBundle, ownRate]);
  const runEntered = useMemo(() => {
    const entered = lumpSum ? { ...state.entered, ...lumpSumEntered } : state.entered;
    if (!cash) return entered;
    const { "A-01": _return, cash_rate: _rate, ...rest } = entered;
    return ownRate === undefined ? rest : { ...rest, cash_rate: ownRate };
  }, [cash, lumpSum, state.entered, ownRate]);
  const resetAll = (): void => {
    resetInputs();
    if (cash) setOwnRate(cash.id, undefined);
  };
  const enteredOf = (key: P05Input) => (key === "cash_rate" ? ownRate : state.entered[key]);
  const returnKey: P05Input = cash ? "cash_rate" : "A-01";
  const returnLabel = cash ? ci.cashRate : ci.grossReturn;
  const [hover, setHover] = useState<number | null>(null);
  const legendPick = useChartPick();
  const viewOf = useViewCatches();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [focusField, setFocusField] = useState<P05Input | "all">("all");
  const headlineRef = useRef<HTMLSpanElement>(null);
  const titleId = useId();
  const today = bundle.runDate;

  const timeline = useMemo<TimelineData>(() => (ready ? runTimeline(bundle, { entered: runEntered, age: state.age }) : initial), [bundle, initial, ready, runEntered, state.age]);

  // ---- value objects for every figure on the card
  const inputValue = (key: P05Input): SiteValue => {
    // a field's value, its default or what the reader typed: a plain number wherever it shows; its reset is the field's
    const own = enteredOf(key);
    if (own === undefined) return asField({ ...p05Value(bundle.p05, key), about: labelOf(key) });
    return asField(enteredValue(own, p05Units[key], today, labelOf(key)));
  };
  const horizonYears = state.entered.horizon_years ?? p05Number(bundle.p05, "horizon_years");
  const returnEntered = cash ? ownRate !== undefined : timeline.kind === "ok" && timeline.enteredReturn;
  const feeRule = (id: string, figure: string) => {
    const r = bundle.rules.find((x) => x.id === id);
    return r ? ruleFigure(r, figure, today) : null;
  };

  const values = useMemo(() => {
    if (timeline.kind !== "ok") return null;
    const inputs: Readonly<Record<string, SiteValue>> = {
      [ci.amountNow]: inputValue("amount_now"),
      ...(lumpSum ? {} : { [ci.monthly]: inputValue("monthly_deposit") }),
      [ci.years]: inputValue("horizon_years"),
      [returnLabel]: inputValue(returnKey),
      [ci.inflation]: inputValue("A-02"),
    };
    const feeInputs: Record<string, SiteValue> = {};
    const ceilingInput: Record<string, SiteValue> = {};
    // a provident list names its fees by their own labels below (in the discount period and after it), so they are not listed twice
    if (bundle.feeValues.balance && !bundle.feeValues.listBalance && !bundle.feeValues.discountBalance) feeInputs[ci.balanceFee] = bundle.feeValues.balance;
    if (bundle.feeValues.deposit && !bundle.feeValues.listDeposit && !bundle.feeValues.discountDeposit) feeInputs[ci.depositFee] = bundle.feeValues.deposit;
    for (const [key, label] of Object.entries(guideBlocks.terms.labels)) {
      const v = bundle.feeValues[key];
      if (!v || typeof v.value !== "number") continue;
      const per = custodyPeriodWord(bundle, key, v);
      const name = feeLabel(per !== null && per !== "" ? `${termLabel(bundle, key, label)} ${per}` : termLabel(bundle, key, label), feeYear(v));
      feeInputs[name] = v;
      // a current account's interest, and so its tax, stops at the balance ceiling (F-26, BANK-09)
      if (key === "balanceCeiling") ceilingInput[name] = v;
    }
    const taxRate = feeRule("TXK-07", "rate");
    // a makam's discount is taxed at TXI-11's rate at each redemption: where the run charged it (G-09), the tax names that rate, which is
    // how the figure says what G-09 would, with no mark of its own
    const discountRate = timeline.flags.includes("G-09") ? feeRule("TXI-11", "rate") : null;
    const yearValues = (p: YearPoint) => {
      const yearText = p.year === 0 ? copy.readout.today : `${copy.readout.year} ${p.year}`;
      // what was paid in, in today's money: each deposit deflated at its own month (F-06), which gives back the deposit as entered, so that
      // figure reads no inflation: F-106's sum in each year the run took every deposit as entered, else (a ceiling took part of one, and the
      // ceiling is in shekels of its year) the run's own sum, F-06, which rests on the inflation too
      const paid: Readonly<Record<string, SiteValue>> = { [ci.amountNow]: defined(inputs[ci.amountNow], "ci.amountNow is inside inputs"), ...(lumpSum ? {} : { [ci.monthly]: defined(inputs[ci.monthly], "ci.monthly is inside inputs") }), [ci.years]: enteredValue(p.year, "years", today) };
      const asEntered = paidInAsEntered(Number(defined(paid[ci.amountNow], "ci.amountNow is inside paid").value), lumpSum ? 0 : Number(defined(paid[ci.monthly], "ci.monthly is inside paid").value), p.year);
      const whole = Math.abs(p.paidInReal - asEntered) < 0.5;
      // F-106's line, worked out with these values, where there is a monthly deposit to put in it
      const working = whole && !lumpSum ? { working: paidInWorking(ci.amountNow, ci.monthly, ci.years) } : {};
      const contributions = computed(p.paidInReal, "nis", whole ? "F-106" : "F-06", whole ? paid : { ...paid, [ci.inflation]: defined(inputs[ci.inflation], "ci.inflation is inside inputs") }, { today, about: `${ci.about.contributions} ${p.year}`, ...working });
      // the fees by type over the years are a series of the run (F-67): a balance fee is a share of a balance the whole plan grows
      // each year is its own run of that many years (`runTimeline`), so its figures list that year, not the horizon
      const yearIn = p.year === horizonYears ? inputValue("horizon_years") : enteredValue(p.year, "years", today);
      const yearInputs: Readonly<Record<string, SiteValue>> = { ...inputs, [ci.years]: yearIn };
      // the age and the income the year's tax rested on (the age-60 brackets, F-42; the surtax, F-43): listed only where they changed it
      const profile: Readonly<Record<string, SiteValue>> = {
        ...(p.profileUsed.includes("age") && state.age !== null ? { [investCopy.pair.ageInput]: enteredValue(state.age, "years", today, ci.age) } : {}),
        ...(p.profileUsed.includes("income") ? { [investCopy.pair.incomeInput]: inputValue("annual_income") } : {}),
      };
      // each figure lists the rules of the parts of the year's run it is made of (method §13): the fees every fee line, the fund's drag and
      // spread among them; the tax what the run takes during it and at the exit, an exemption that zeroes it included; what is left the
      // whole run, less what its fees and tax already list
      const fees = computed(p.feesReal, "nis", "F-67", { ...yearInputs, ...feeInputs }, { today, rules: rulesOfRun(p.rules, ["fees"]), flags: timeline.flags.filter((f) => f === "G-14" || f === "PF-13"), about: `${bundle.terms.tariff ? ci.about.feesTariff : ci.about.fees} ${p.year}` });
      // the real gain is the run's own, deposit by deposit (F-44: after each deposit's fee, at a falling CPI at its amount; F-09: lot by lot,
      // after the spread and the fees the units sold paid): no two figures shown subtract to it, so its sheet lists what the run reads
      const realGainInputs: Readonly<Record<string, SiteValue>> = { ...yearInputs, ...feeInputs };
      // the real gain by the record's own exit formula (F-44 the provident fund for investing, F-46 the study fund, F-50 child savings);
      // a security's is F-09's per-lot rule, which F-40 taxes
      const realGainFormula = bundle.record.tax_at_exit.formula === "F-40" ? "F-09" : bundle.record.tax_at_exit.formula;
      const realGain = p.detail.realGain !== undefined ? computed(p.detail.realGain / p.index, "nis", realGainFormula, realGainInputs, { today, labels: timeline.labels, about: `${ci.about.realGain} ${p.year}` }) : null;
      const taxInputs: Record<string, SiteValue> = {};
      if (realGain) taxInputs[ci.realGain] = realGain;
      if (taxRate) taxInputs[ci.taxRate] = taxRate;
      // a cash-like page taxes the interest as it is paid (F-21, F-24, F-26): the tax rests on the amount, the deposits, the years and the
      // rate, and on the inflation only for a CPI-linked deposit, whose real interest is taxed
      if (cash && Object.keys(taxInputs).length === 0) {
        Object.assign(taxInputs, { [ci.amountNow]: defined(inputs[ci.amountNow], "ci.amountNow is inside inputs"), ...(lumpSum ? {} : { [ci.monthly]: defined(inputs[ci.monthly], "ci.monthly is inside inputs") }), [ci.years]: yearIn, [returnLabel]: defined(inputs[returnLabel], "returnLabel is inside inputs") });
        Object.assign(taxInputs, ceilingInput);
        // in today's money each month's tax is deflated at its own month's index, so the figure reads the inflation too
        taxInputs[ci.inflation] = defined(inputs[ci.inflation], "ci.inflation is inside inputs");
      }
      if (discountRate) taxInputs[ci.discountTaxRate] = discountRate;
      Object.assign(taxInputs, profile);
      // the tax is F-67's two series together, what the run takes during it and at its exit, so it is named as that total, not by the exit's
      // formula; the salary's tax on an employer's deposit above its limit is not in those series (`withoutSalaryTax`), what is left holds it
      const tax = computed(p.taxReal, "nis", "F-67", taxInputs, { today, rules: rulesOfRun(withoutSalaryTax(p.rules), ["taxDuring", "taxAtExit"]), flags: [...timeline.flags.filter(onTaxFigure), ...timeline.taxWorded, ...p.amountFlags], labels: timeline.labels, about: `${ci.about.taxTotal} ${p.year}` });
      const net = computed(p.real, "nis", "F-67", { ...yearInputs, ...profile, [bundle.terms.tariff ? ci.feesTariff : ci.fees]: fees, [ci.taxTotal]: tax }, { today, rules: rulesOfRun(p.rules, "all"), flags: [...timeline.flags, ...timeline.taxWorded], labels: timeline.labels, about: p.year === horizonYears ? (bundle.terms.tariff ? ci.about.headlineTariff : ci.about.headline) : `${ci.about.net} ${p.year}` });
      return { yearText, contributions, fees, tax, net };
    };
    return { inputs, yearValues };
  }, [timeline, state.entered, state.age, ownRate, bundle, today, horizonYears, lumpSum]);

  const points = useMemo<readonly ChartPoint[]>(() => {
    if (timeline.kind !== "ok") return [];
    // what the deposit ceiling took of the amount put in now (F-05), never the part it kept out, which no figure counts
    const amountNow = (state.entered.amount_now ?? p05Number(bundle.p05, "amount_now")) - timeline.notCountedNow;
    return [{ year: 0, net: amountNow, tax: 0, fees: 0, contributions: amountNow }, ...timeline.years.map((p) => ({ year: p.year, net: p.real, tax: p.taxReal, fees: p.feesReal, contributions: p.paidInReal }))];
  }, [timeline, state.entered.amount_now, bundle.p05]);

  // a part the run does not have (no fee on a current account, no tax when nothing is earned) is not drawn, listed
  // or named in the sentence; it comes back when an input makes it real (a rate entered on the current account brings the tax)
  const hasFees = points.some((p) => p.fees > 0.005);
  const hasTax = points.some((p) => p.tax > 0.005);
  // the table keeps a column it has shown, so a slider at zero does not take the column away and move the others (design-system 2.5a)
  const tableFees = useRef(false);
  const tableTax = useRef(false);
  tableFees.current ||= hasFees;
  tableTax.current ||= hasTax;
  // a run on a tariff charges commissions and custody too, so its fees are not "דמי ניהול" alone
  const onTariff = Boolean(bundle.terms.tariff);
  const feesLegend = onTariff ? copy.legend.feesTariff : copy.legend.fees;
  const afterWhat = hasFees && hasTax ? (onTariff ? copy.headline.afterBothTariff : copy.headline.afterBoth) : hasTax ? copy.headline.afterTax : hasFees ? (onTariff ? copy.headline.afterFeesTariff : copy.headline.afterFees) : null;
  const tail = afterWhat ? `${afterWhat}, ${copy.headline.real}` : copy.headline.real;

  const readoutYear = hover ?? horizonYears;
  const readoutPoint = timeline.kind === "ok" ? (readoutYear === 0 ? null : timeline.years.find((p) => p.year === readoutYear) ?? defined(timeline.years[timeline.years.length - 1], "timeline.years has a last item")) : null;
  const readout = values && readoutPoint ? values.yearValues(readoutPoint) : null;
  const atHorizon = values && timeline.kind === "ok" ? values.yearValues(defined(timeline.years[timeline.years.length - 1], "timeline.years has a last item")) : null;
  const headline = atHorizon?.net ?? null;
  // the horizon's run holds every year's deposits, so it kept money out if any year did; under half a shekel no figure shows
  const keptOut = timeline.kind === "ok" && (timeline.years[timeline.years.length - 1]?.notCounted ?? 0) >= 0.5;
  if (keptOut && !ceiling) throw new Error(`Timeline ${wrapperName}: the run's deposit ceiling kept money out of it, and the page passed no words for it (\`ceiling\`)`);
  // the graph's card is one view: a catch two or more of its figures carry (the headline and the readout, as it reads at the horizon, so the
  // mark stays while the pointer moves) is said once, after its title, and the readout, the table and the headline leave it out
  const viewSaid = viewOf([headline && { value: headline, figure: true }, atHorizon?.tax, atHorizon?.fees, atHorizon?.contributions]);

  // an unlinked deposit's interest is taxed at its 15% at any age: TXG-04's brackets from 60 reach only a maximum rate (TXG-04, TXI-03),
  // and a CPI-linked deposit's 25% is one (the ledger's F-42 path); so the age changes no figure there, and neither its field nor its marker shows
  const ageReachesRun = !(bundle.terms.deposit && bundle.terms.deposit.linkage !== "cpi") || Boolean(lock?.age);
  const markers: Marker[] = [];
  if (ageMarker && ageReachesRun && state.age !== null && timeline.kind === "ok") {
    const fig = feeRule(ageMarker.ruleId, ageMarker.figure);
    if (fig && typeof fig.value === "number") {
      const year = fig.value - state.age;
      if (year > 0 && year <= timeline.horizon) markers.push({ year, label: <>{copy.markers.age} <Num value={fig} /></> });
    }
  }

  if (lock && timeline.kind === "ok") {
    let year: number | null = null;
    if (lock.years && typeof lock.years.value === "number") year = lock.years.value;
    else if (lock.age && typeof lock.age.value === "number" && state.age !== null) year = lock.age.value - state.age;
    if (year !== null && year > 0 && year <= timeline.horizon && !markers.some((m) => m.year === year && m.label === copy.markers.free)) markers.push({ year, label: copy.markers.free });
  }

  const openSheet = (field: P05Input | "all"): void => {
    setFocusField(field);
    headlineRef.current?.scrollIntoView({ block: "start", behavior: "auto" });
    setSheetOpen(true);
  };
  // a number the reader sets, in the example sentence: plain, at its own width; the fields beside the graph (on a phone, the chips under
  // it) are where it changes
  const slot = (_field: P05Input, value: ReactNode): ReactElement => <InputSlot>{value}</InputSlot>;
  // a monthly deposit entered on another page is not part of a lump-sum run, so it alone does not bring the reset button
  const anyEntered = Object.keys(state.entered).some((k) => !(lumpSum && k === "monthly_deposit")) || ownRate !== undefined;
  const horizonValue = inputValue("horizon_years");
  // the age changes a run only through a rule that turns on it (the tax at 60, TXG-04; a lock-up to an age): with no tax and no such
  // lock it changes nothing, so the field is left out unless an age is already entered
  const ageMatters = ageReachesRun && (hasTax || Boolean(lock?.age) || state.age !== null);
  // the run holds the monthly deposit constant in real terms (A-04), said only where there is a monthly deposit to raise
  const depositsRise = !lumpSum && (state.entered.monthly_deposit ?? p05Number(bundle.p05, "monthly_deposit")) > 0;
  const panel = <ValuesPanel bundle={bundle} focusField={focusField} employment={employment} showAge={ageMatters} cash={cash} lumpSum={Boolean(lumpSum)} depositsHint={variant === "wide"} ownRate={ownRate} setOwnRate={(n) => cash && setOwnRate(cash.id, n ?? undefined)} />;

  // each year's figures, once: the table's cells, and its columns' figures, whose shared catches each column's head says once
  const tableYears = timeline.kind === "ok" && values ? timeline.years.map((p) => ({ p, v: values.yearValues(p) })) : [];
  const tableCard =
    timeline.kind === "ok" && values ? (
      <Card pad="none" className="px-4 py-2 md:px-6">
        <ChartTable
          compact
          regionLabel={copy.graphTitle}
          rowHead={copy.table.year}
          columns={[
            { id: "contributions", head: copy.table.contributions, figures: { name: copy.table.contributions, values: tableYears.map(({ v }) => v.contributions) } },
            ...(tableFees.current ? [{ id: "fees", head: onTariff ? copy.table.feesTariff : copy.table.fees, figures: { name: onTariff ? copy.table.feesTariff : copy.table.fees, values: tableYears.map(({ v }) => v.fees) } }] : []),
            ...(tableTax.current ? [{ id: "tax", head: copy.table.tax, figures: { name: copy.table.tax, values: tableYears.map(({ v }) => v.tax) } }] : []),
            { id: "net", head: copy.table.net, figures: { name: copy.table.net, values: tableYears.map(({ v }) => v.net) } },
          ]}
          rows={tableYears.map(({ p, v }) => {
            return {
              key: p.year,
              head: p.year,
              cells: [<Num key="c" value={v.contributions} size="cell" />, ...(tableFees.current ? [<Num key="f" value={v.fees} size="cell" />] : []), ...(tableTax.current ? [<Num key="t" value={v.tax} size="cell" />] : []), <Num key="n" value={v.net} size="cell" />],
            };
          })}
        />
      </Card>
    ) : null;

  return (
    <CatchesSaid catches={viewSaid.catches}>
    <div className="flex flex-col gap-6">
    <div className={cx("flex flex-col gap-6", variant === "wide" && "lg:flex-row-reverse lg:items-start")}>
      <Card className="flex-1 min-w-0 flex flex-col gap-4" aria-labelledby={titleId}>
        <div className="flex flex-col gap-2.5 min-w-0">
          <h3 id={titleId} className="text-lg font-semibold">
            {viewSaid.catches.length > 0 ? <HeldMark words={copy.graphTitle} mark={<ListCatchMark said={viewSaid} name={copy.graphTitle} scope="list" />} /> : copy.graphTitle}
          </h3>
          <span className="text-sm text-muted-foreground max-w-measure">
            {/* it says it is an example and names the inputs, so it does not read as a promise */}
            {values ? (
              <>
                {/* each number the reader sets is a fixed-width blank, so the line does not jump as it changes */}
                {copy.headlineExample.lead} {keptOut ? `${copy.headlineExample.counted} ` : null}{slot("amount_now", <Num value={defined(values.inputs[ci.amountNow], "ci.amountNow is inside values.inputs")} />)}
                {lumpSum ? (
                  <>, {cash ? copy.headlineExample.lumpCash : copy.headlineExample.lump}</>
                ) : (
                  <>
                    {" "}
                    {copy.headlineExample.plus} {slot("monthly_deposit", <Num value={defined(values.inputs[ci.monthly], "ci.monthly is inside values.inputs")} />)} {cash ? copy.headlineExample.perMonthCash : copy.headlineExample.perMonth}
                  </>
                )}{" "}
                {slot(returnKey, <Num value={defined(values.inputs[returnLabel], "returnLabel is inside values.inputs")} />)} {keptOut ? copy.headlineExample.perYearCounted : copy.headlineExample.perYear} {slot("horizon_years", <Num value={horizonValue} display={fmt.years(horizonYears)} />)}, {tail}
              </>
            ) : (
              <>
                {copy.headline.before} {slot("horizon_years", <Num value={horizonValue} display={fmt.years(horizonYears)} />)}, {tail}
              </>
            )}
          </span>
          {lumpSum?.note ? <span className="text-sm text-muted-foreground max-w-measure">{lumpSum.note}</span> : null}
          {keptOut && ceiling ? <span className="text-sm text-muted-foreground max-w-measure" data-ceiling-note="">{ceiling.note}</span> : null}
          <div className="flex items-center gap-3 flex-wrap">
            {headline ? (
              <span className="figure" ref={headlineRef} style={{ scrollMarginTop: "124px" }}>
                <Num value={headline} size="figure" animate />
              </span>
            ) : timeline.kind === "ok" ? (
              <span className="figure text-muted-foreground">{system.loading}</span>
            ) : null}
          </div>
        </div>
        {/* why the deposits grow past what was typed: in sight under the headline wherever the assumptions are a sheet behind a tap (below
            lg, and at every width in the narrow form); where the panel stands beside the chart, the panel says it */}
        {depositsRise && <p className={cx(PHONE_ONLY[variant], "text-xs text-muted-foreground max-w-measure")}>{valuesCopy.hints.deposits}</p>}

        {timeline.kind === "ok" ? (
          <>
            <div className={cx(PHONE_ONLY[variant], "-mx-4 px-4 overflow-x-auto flex gap-2 pb-1 scrollbar-none")}>
              {(["amount_now", ...(lumpSum ? [] : ["monthly_deposit"]), "horizon_years", returnKey, "A-02"] as readonly P05Input[]).map((key) => {
                const own = enteredOf(key);
                const n = own ?? p05Number(bundle.p05, key);
                const text = key === "horizon_years" ? fmt.years(n) : key.startsWith("A-") || key === "cash_rate" ? fmt.pct(n) : nisShown(n, own !== undefined ? "entered" : undefined, own === undefined);
                return (
                  // what the reader typed looks the same as the default
                  <button key={key} type="button" onClick={() => openSheet(key)} className="a-chip">
                    <span className="text-muted-foreground">{(copy.chips as Readonly<Record<string, string>>)[key]}</span>
                    <bdi dir="ltr" className="font-medium">{text}</bdi>
                  </button>
                );
              })}
              <button type="button" onClick={() => openSheet("all")} className="a-chip">
                {copy.chips.all}
              </button>
            </div>

            <ChartLegend
              pick={legendPick}
              items={[
                { id: "net", swatch: <Swatch shape="box" className="bg-chart-value" />, label: copy.legend.net },
                // no swatch for an area that is not drawn (no tax in this run)
                ...(hasTax ? [{ id: "tax", swatch: <Swatch shape="box" className="bg-chart-tax" />, label: copy.legend.tax }] : []),
                ...(hasFees ? [{ id: "fees", swatch: <Swatch shape="box" className="bg-chart-fee" />, label: feesLegend }] : []),
                { id: "contributions", swatch: <Swatch className="bg-chart-contributions" />, label: copy.legend.contributions },
              ]}
            />

            <TimelineChart points={points} hover={hover} onHover={setHover} highlight={legendPick.active} markers={markers} enteredReturn={returnEntered} ariaLabel={`${copy.graphAria.before} ${fmt.years(horizonYears)}. ${copy.graphAria.after}`} />
            {returnEntered && <p className="text-xs text-entered">{cash ? copy.enteredRateCaption : copy.enteredReturnCaption}</p>}

            {readout && (
              <ChartReadout
                title={readout.yearText}
                rows={[
                  { id: "net", label: copy.legend.net, value: <Num value={readout.net} animate /> },
                  ...(hasTax ? [{ id: "tax", label: copy.legend.tax, value: <Num value={readout.tax} animate /> }] : []),
                  ...(hasFees ? [{ id: "fees", label: feesLegend, value: <Num value={readout.fees} animate /> }] : []),
                  { id: "contributions", label: copy.legend.contributions, value: <Num value={readout.contributions} animate /> },
                ]}
              />
            )}
          </>
        ) : timeline.kind === "blocked" ? (
          <Callout tone="blocked">
            {timeline.gap !== undefined && timeline.gap !== "" ? (
              <>
                {copy.blockedGapBand} <RuleRef id={timeline.ruleId} /> {flags[flagCard(timeline.gap)]?.text ?? ""}
              </>
            ) : (
              <>
                {copy.blockedBand} <RuleRef id={timeline.ruleId} />
                {timeline.question && <> <IdRef id={timeline.question} /></>}
              </>
            )}
          </Callout>
        ) : timeline.kind === "figure-not-updated" ? (
          <Callout tone="caution">
            {copy.figureNotUpdated.before} <RuleRef id={timeline.ruleId} /> ({timeline.figure}). {copy.figureNotUpdated.after}
          </Callout>
        ) : (
          <div className="flex flex-col gap-1">
            <Callout tone="caution">{(timeline as { readonly messageHe?: string }).messageHe || system.calcFailed}</Callout>
            <Button variant="quiet" className="self-start -ms-2 text-sm" onClick={resetAll}>
              <IconReset size={16} /> {buttons.resetEntered}
            </Button>
          </div>
        )}
      </Card>

      {variant === "wide" && (
      <Card as="aside" pad="aside" className="hidden lg:block w-[300px] shrink-0" aria-label={valuesCopy.title}>
        <h3 className="text-lg font-semibold mb-4">{valuesCopy.title}</h3>
        {panel}
        <TermsList bundle={bundle} />
        {/* its room stays until something is entered: the panel is taller than the graph beside it, so a new button moved the page below */}
        <LongestCase cases={[<ResetAll key="reset" onReset={resetAll} />]}>{anyEntered && <ResetAll onReset={resetAll} />}</LongestCase>
      </Card>
      )}

      <Sheet open={sheetOpen} onClose={() => setSheetOpen(false)} pc="center" height={78} labelledBy={`${titleId}-v`} className={PHONE_ONLY[variant] || undefined}>
        <h2 id={`${titleId}-v`} className="text-lg font-semibold mb-3">
          {valuesCopy.title}
        </h2>
        {sheetOpen && panel}
        {sheetOpen && <TermsList bundle={bundle} />}
        {anyEntered && <ResetAll onReset={resetAll} />}
      </Sheet>
    </div>
    {tableCard}
    </div>
    </CatchesSaid>
  );
}

function ResetAll({ onReset }: { readonly onReset: () => void }): ReactElement {
  return (
    <Button variant="quiet" className="mt-3 -ms-2 text-sm" onClick={onReset}>
      <IconReset size={16} /> {buttons.resetAll}
    </Button>
  );
}

/** A product-term row's label: a deposit's term is "תקופת הפיקדון", since "תקופה" on the same card is the years the chart runs. */
/**
 * The custody line's period word for its rate, and for a bound printed per period (a bound per month keeps its own "בחודש"), from the
 * months the run charges it over (`terms.tariff.custody.everyMonths`); null for any other figure.
 */
export function custodyPeriodWord(bundle: Pick<Bundle, "terms">, key: string, v: Pick<SiteValue, "unit" | "value">): string | null {
  const every = bundle.terms.tariff?.custody?.everyMonths;
  if (!(every !== undefined && every !== 0 && !Number.isNaN(every))) return null;
  // a zero rate charges nothing whatever its period, and prints none (instruments.server)
  const perPeriod = (key === "custodyRate" && v.unit === "pct_of_balance_per_period" && v.value !== 0) || ((key === "custodyMin" || key === "custodyMax") && v.unit === "nis");
  return perPeriod ? (guideBlocks.terms.perPeriod[every] ?? null) : null;
}

function termLabel(bundle: Bundle, key: string, label: string): string {
  return bundle.feeLabels?.[key] ?? (key === "term" && bundle.terms.deposit ? guideBlocks.terms.depositTerm : label);
}

function labelOf(key: P05Input): string {
  return (valuesCopy.fields as Readonly<Record<string, string>>)[key] ?? key;
}

/** The product terms the run read (flows 6.5): each a provenance number, in the order of the label table; not editable. */
function TermsList({ bundle }: { readonly bundle: Bundle }): ReactElement | null {
  const tiedCopy = guideBlocks.terms.pick.tied;
  const managerTied = guideBlocks.terms.pick.managerTied;
  const rows = Object.entries(guideBlocks.terms.labels).filter(([key]) => bundle.feeValues[key]);
  const employment = bundle.feeValues.employment;
  if (rows.length === 0 && !employment) return null;
  const show = (key: string, v: SiteValue): string | undefined => {
    if (key === "linkage") return guideBlocks.terms.linkage[String(v.value)] ?? undefined;
    if (v.unit === "months" && typeof v.value === "number") return fmt.months(v.value);
    // "שנתיים", never "2 שנים" (copy.md 1): the figure carries its own word, so no unit word follows it
    if (v.unit === "years" && typeof v.value === "number") return fmt.years(v.value);
    return undefined;
  };
  // D31: the company whose terms the example runs on is named here, so its figures are its own
  // a money-market fund with no tariff of its own runs on the bank route (method 2.4): its zero trade and custody lines are the rules',
  // not a company's, so only the fund's own figures name whose they are
  const bankRoute = Boolean(bundle.terms.fund) && Boolean(bundle.terms.tariff) && !bundle.p05.instruments?.[bundle.record.id]?.tariff;
  const owners = [...new Set(Object.entries(bundle.feeValues).filter(([key]) => !bankRoute || key.startsWith("fund")).map(([, v]) => v.own).filter((n): n is string => Boolean(n)))];
  // years and months print their own word through fmt ("12 חודשים"), so no unit word follows them; a custody rate, and a bound
  // charged per period, take their period's word (F-14: the ledger charges per period, "0.03% ברבעון")
  const unitWord = (key: string, v: SiteValue): string =>
    v.unit === "years" || v.unit === "months" ? "" : (custodyPeriodWord(bundle, key, v) ?? (provCopy.unit as Readonly<Record<string, string>>)[v.unit] ?? "");
  // folded: open, the provident fund's terms made the PC aside about 1,770 px beside a 970 px chart card,
  // and the page about 1,000 px longer; a block that replaces nothing starts folded (former ground rule 1)
  return (
    <FoldGroup title={guideBlocks.terms.title} level={4} className="border-t border-border pt-2 mt-1">
      <div className="flex flex-col gap-2 pb-1">
        <p className="text-xs text-muted-foreground">{guideBlocks.terms.line}</p>
        {owners.length > 0 && (
          <p className="text-sm">
            {bankRoute ? guideBlocks.terms.whoseFund : bundle.pick?.kind === "manager" ? guideBlocks.terms.whoseManager : bundle.terms.deposit && !bundle.terms.tariff ? guideBlocks.terms.whoseDeposit : guideBlocks.terms.whose} <bdi className="font-medium">{owners.join(" · ")}</bdi>.
          </p>
        )}
        {bankRoute && <p className="text-sm">{guideBlocks.terms.bankRoute}</p>}
        {bundle.pick && (
          <p className="text-sm">
            {bundle.pick.tied && bundle.pick.kind === "manager" ? (
              <>
                {managerTied.before} <Num value={bundle.pick.count} /> {managerTied.middle}{" "}
                {bundle.pick.tied.names.map((name, i) => (
                  <span key={name}>
                    {i > 0 && <> {managerTied.and}</>}
                    <MixedName>{name}</MixedName>{" "}
                  </span>
                ))}
                {managerTied.after} <MixedName>{defined(bundle.pick.tied.names[0], "bundle.pick.tied.names has a first item")}</MixedName>. {managerTied.end}
              </>
            ) : bundle.pick.tied ? (
              <>
                {tiedCopy.before} <Num value={bundle.pick.count} /> {tiedCopy.middle}{" "}
                {bundle.pick.tied.names.map((name, i) => (
                  <span key={name}>
                    {i > 0 && <> {tiedCopy.and}</>}
                    <MixedName>{name}</MixedName>{" "}
                  </span>
                ))}
                {/* a manager tie has no threshold figure: the comma goes with the figure, so no ", ," is left */}
                {tiedCopy.tie}
                {bundle.pick.tied.theta && (
                  <>
                    , <Num value={bundle.pick.tied.theta} />
                  </>
                )}
                , {tiedCopy.after} <MixedName>{defined(bundle.pick.tied.names[0], "bundle.pick.tied.names has a first item")}</MixedName>. {tiedCopy.end}
              </>
            ) : (
              <>
                {guideBlocks.terms.pick[bundle.pick.kind].before} <Num value={bundle.pick.count} /> {guideBlocks.terms.pick[bundle.pick.kind].after}
              </>
            )}
          </p>
        )}
        {/* D83: the discount's period is the regulator's minimum or the company's own longer one, and it can end earlier (PF-14) */}
        {(bundle.feeValues.discountYears || bundle.feeValues.discountMonths) && (
          <p className="text-sm">{bundle.feeValues.discountMonths ? guideBlocks.terms.pick.discountOwn : guideBlocks.terms.pick.discount}</p>
        )}
        <dl className="readout">
          {rows.map(([key, label]) => {
            const v = defined(bundle.feeValues[key], "key is inside bundle.feeValues");
            return (
              <div key={key} className="readout-row">
                <dt>{feeLabel(termLabel(bundle, key, label), feeYear(v))}</dt>
                <dd>
                  {v.value === null ? <Num value={v} display={guideBlocks.terms.notCollected} /> : <><Num value={v} display={show(key, v)} /> {unitWord(key, v)}</>}
                </dd>
              </div>
            );
          })}
          {employment && (
            <div className="readout-row">
              <dt>{valuesCopy.fields.employment}</dt>
              <dd>
                <Num value={employment} display={(valuesCopy.employment as Readonly<Record<string, string>>)[String(employment.value)]} />
              </dd>
            </div>
          )}
        </dl>
      </div>
    </FoldGroup>
  );
}

/**
 * The check of the cash rate's field: P-05's range of the wrapper's kind (`cashRateRange`), `ranges.interest` from 0 where the run taxes the
 * rate as interest (method G-41), `ranges.pct` for a money-market fund, whose return may fall below zero. The one place the range applies:
 * the device keeps any rate typed (`own-rate.ts`), and a negative interest rate kept from elsewhere stops the run on G-41 with its line.
 */
export function cashRateCheck(p05: ParameterRecord, kind: CashRateRange): (n: number) => string | null {
  return percentCheck(p05Range(p05, "ranges", kind) ?? undefined);
}

/** The fields, in the order of design-spec 4; used both in the phone sheet and the PC panel. */
function ValuesPanel({ bundle, focusField, employment, showAge, cash, lumpSum, depositsHint, ownRate, setOwnRate }: { readonly bundle: Bundle; readonly focusField: P05Input | "all"; readonly employment: boolean; readonly showAge: boolean; readonly cash: TimelineProps["cash"]; readonly lumpSum: boolean; /** The panel says why the deposits grow from `lg`, where it stands beside the chart; the narrow card says it under its headline. */ readonly depositsHint: boolean; readonly ownRate: number | undefined; readonly setOwnRate: (n: number | null) => void }): ReactElement {
  const { state, ready, setEntered, setAge, setEmployment } = useInputs();
  const p05 = bundle.p05;
  const monthly = p05Range(p05, "sliders", "monthly_deposit");
  const years = p05Range(p05, "sliders", "horizon_years");
  // the sliders' scales from P-05's ranges (a money slider's in its segments); a bundle without them gets a plain linear range
  const monthlyScale = rangeScale(monthly ?? { min: 0, max: 10000, step: 100 });
  const yearsScale = rangeScale(years ?? { min: 1, max: 40, step: 1 });
  const ageRange = p05Range(p05, "ranges", "age");
  const pctRange = p05Range(p05, "ranges", "pct");
  const current = (key: P05Input): number => (key === "cash_rate" ? ownRate : state.entered[key]) ?? p05Number(p05, key);
  const isEntered = (key: P05Input) => (key === "cash_rate" ? ownRate !== undefined : state.entered[key] !== undefined);
  const cashBase = p05Value(p05, "cash_rate");
  const commit = (key: P05Input) => (n: number) => setEntered(key, n === p05Number(p05, key) ? null : n);
  // the age's range is a site parameter (P-05 ranges.age); without it, only a whole number is asked
  const checkAge = ageRange ? ageCheck(ageRange) : (n: number) => (Number.isInteger(n) ? null : valuesCopy.errors.nan);
  const pctCheck = percentCheck(pctRange ?? undefined);
  const cashCheck = cash ? cashRateCheck(p05, cash.rateRange) : pctCheck;
  const publishedFrom = cashBase.update_rule === "founder" ? null : cashBase.effective_from;
  const common = cash?.common;
  // a deposit or a savings plan renews at the end of its term at the rate the bank publishes that day (BANK-05): past the first term the
  // chart's rate is an assumption, said where the run is longer than the term
  const term = bundle.terms.deposit;
  const renewKind = bundle.record.id === "bank-deposit" ? "deposit" : bundle.record.id === "savings-plan" ? "savings-plan" : null;
  const renews = renewKind && term && current("horizon_years") * 12 > term.termMonths ? <span>{valuesCopy.hints.cashRenews[renewKind]}</span> : null;
  // from lg only: below it the same line stands in sight under the chart's headline, and this panel is a sheet
  const deposits = depositsHint && !lumpSum && current("monthly_deposit") > 0 ? <span className="max-lg:hidden">{valuesCopy.hints.deposits}</span> : null;
  const hints = cash ? (
    <div className="flex flex-col gap-0.5 text-xs text-muted-foreground -mt-2">
      {common ? (
        <span>
          {valuesCopy.hints.cashCommon.before} <Num value={cashBase} />, <Num value={common.count} prefix={valuesCopy.hints.cashCommon.prefix} /> {valuesCopy.hints.cashCommon.of} <Num value={common.of} /> {valuesCopy.hints.cashCommon.after}
        </span>
      ) : (
        <span>{publishedFrom !== null && publishedFrom !== "" ? `${valuesCopy.hints.cashPublished} ${valuesCopy.hints.asOf}${fmt.date(publishedFrom)}.` : valuesCopy.hints.cashAssumption}</span>
      )}
      {renews}
      <span>{valuesCopy.returnNoteCash}</span>
      <span>{valuesCopy.hints.inflation}</span>
      {deposits}
    </div>
  ) : (
    <div className="flex flex-col gap-0.5 text-xs text-muted-foreground -mt-2">
      <span>{valuesCopy.hints.return}</span>
      <span>{valuesCopy.returnNote}</span>
      <span>{valuesCopy.hints.inflation}</span>
      {deposits}
    </div>
  );
  return (
    <div className="flex flex-col gap-4 lg:gap-[18px]">
      <div data-field="amount_now" className="contents">
        <NumberField label={valuesCopy.fields.amount_now} unit="nis" value={current("amount_now")} start={p05Number(p05, "amount_now")} isEntered={isEntered("amount_now")} validate={nonNegativeCheck} onCommit={commit("amount_now")} onReset={() => setEntered("amount_now", null)} disabled={!ready} autoFocus={focusField === "amount_now"} />
      </div>
      {!lumpSum && (
      <div data-field="monthly_deposit" className="contents">
        <RangeField label={valuesCopy.fields.monthly_deposit} unit="nis_per_month" value={current("monthly_deposit")} start={p05Number(p05, "monthly_deposit")} isEntered={isEntered("monthly_deposit")} validate={nonNegativeCheck} onCommit={commit("monthly_deposit")} onReset={() => setEntered("monthly_deposit", null)} scale={monthlyScale} disabled={!ready} autoFocus={focusField === "monthly_deposit"} />
      </div>
      )}
      <div data-field="horizon_years" className="contents">
        <RangeField label={valuesCopy.fields.horizon_years} unit="years" unitInLabel value={current("horizon_years")} start={p05Number(p05, "horizon_years")} isEntered={isEntered("horizon_years")} validate={yearsCheck(years ?? { min: 1, max: 40 })} onCommit={commit("horizon_years")} onReset={() => setEntered("horizon_years", null)} scale={yearsScale} inputMode="numeric" disabled={!ready} autoFocus={focusField === "horizon_years"} />
      </div>
      <div className="field-row grid grid-cols-2 gap-3">
        {cash ? (
          <div data-field="cash_rate" className="contents"><NumberField label={valuesCopy.fields.cash_rate} unit="pct_per_year" value={current("cash_rate")} start={p05Number(p05, "cash_rate")} isEntered={isEntered("cash_rate")} validate={cashCheck} onCommit={(n) => setOwnRate(n === p05Number(p05, "cash_rate") ? null : n)} onReset={() => setOwnRate(null)} disabled={!ready} autoFocus={focusField === "cash_rate"} /></div>
        ) : (
          <div data-field="A-01" className="contents"><NumberField label={valuesCopy.fields["A-01"]} unit="pct_per_year" value={current("A-01")} start={p05Number(p05, "A-01")} isEntered={isEntered("A-01")} validate={pctCheck} onCommit={commit("A-01")} onReset={() => setEntered("A-01", null)} disabled={!ready} autoFocus={focusField === "A-01"} /></div>
        )}
        <NumberField label={valuesCopy.fields["A-02"]} unit="pct_per_year" value={current("A-02")} start={p05Number(p05, "A-02")} isEntered={isEntered("A-02")} validate={pctCheck} onCommit={commit("A-02")} onReset={() => setEntered("A-02", null)} disabled={!ready} autoFocus={focusField === "A-02"} />
      </div>
      {hints}
      {employment && (
      <div className="field">
        <span className="field-label" id="emp-label">
          {valuesCopy.fields.employment} <span className="text-muted-foreground font-normal">{valuesCopy.optional}</span>
        </span>
        <SegmentedControl<Employment> labelledBy="emp-label" options={[{ value: "employee", label: valuesCopy.employment.employee }, { value: "self-employed", label: valuesCopy.employment["self-employed"] }]} value={state.employment} onChange={(v) => setEmployment(state.employment === v ? null : v)} />
        <span className="text-xs text-muted-foreground">{valuesCopy.hints.employment}</span>
      </div>
      )}
      {showAge && <NumberField label={<>{valuesCopy.fields.age} <span className="text-muted-foreground font-normal">{valuesCopy.optional}</span></>} unit="years" value={state.age} isEntered={state.age !== null} validate={checkAge} onCommit={(n) => setAge(n)} onReset={() => setAge(null)} hint={valuesCopy.hints.age} placeholder={valuesCopy.agePlaceholder} inputMode="numeric" optional disabled={!ready} />}
    </div>
  );
}
