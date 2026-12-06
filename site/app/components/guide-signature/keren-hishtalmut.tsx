// Study fund (D29, D50): the money's story. A strip of twelve years, and under it the year picked, step by step: what the
// person deposited, what the employer added (a self-employed person: the tax back), what the return added after fees, what tax took, what is left.
// An employee's fund stands alone, since no other place receives the employer's money (B2); a self-employed person's stands beside the same outlay
// in a securities account, which is a choice they really have. Every figure is an engine run on the person's own values (F-96).
import { useMemo, useState, type ReactElement } from "react";
import { trackPath } from "../../lib/site-paths";
import { guideSignature as copy } from "../../copy";
import { fmt } from "../../lib/format";
import { fact } from "../../lib/guide-signature";
import { earlySettlement, mergedRules, type EarlySettlement, type RunResult } from "@finance-tool/engine";
import { studyFigureFlags, studyRange, studyStanding, studyYears, taxedAfterLock, waitFigures, type Employment, type StudyFigure, type StudyStanding, type StudyStoryCase } from "../../lib/guide-signature-g2";
import { p05Number, p05Range, p05Value, type Bundle } from "../../lib/engine";
import { useInputs } from "../../lib/inputs";
import { asField, computed, differenceOf, ratioOf, type SiteValue } from "../../lib/value";
import { amountCheck, DotLine, InputSlot, LongestCase, MixedName, NumberField, PercentField, PileBar, PileYears, SegmentedControl, Sentence, StatRow, StatTile, TextLink, clamp, cx, percentCheck, pileBarParts, type PileBarPart } from "../kit";
import { CatchesSaid, Num, ReadingTag, Ruled, Term, catchesOf, saidAround, useCatchPlace, useViewCatches, type ViewFigure } from "../provenance";
import { text } from "./g2-parts";
import { figure, Gap, inputSite, SigAmountField, SigView, termInputs, useSigInputs, typed, type VisualProps } from "./kit";
import { rulesOfRun, salaryTaxOnly, withoutSalaryTax, type RunParts } from "../../lib/run-rules";
import { defined } from "@finance-tool/schema";

const YEARS = 12;
const story = copy.hishtalmut.story;

export function KerenHishtalmutVisual(props: VisualProps): ReactElement {
  const base = props.data.bundles["keren-hishtalmut"];
  if (!base)
    return (
      <SigView question={props.question}>
        <Gap id="bundle" from="g2" />
      </SigView>
    );
  return <Inner {...props} base={base} />;
}

/**
 * A part's amount with the sign its part carries, whatever the sign of the number: what is added "+54,000 ₪", what is taken "−13,970 ₪",
 * the person's own deposits none (`sign` 1, -1 or 0). On a phone-wide chart the shekel sign has no room.
 */
const partText = (sign: 1 | -1 | 0, compact: boolean) => (v: number) => {
  const n = Math.abs(v);
  if (sign === 0) return compact ? fmt.decimals(n, 0, { isolate: false }) : fmt.nisWhole(n);
  return compact ? fmt.signedNumber(sign * n, 0) : fmt.signedNisWhole(sign * n);
};

/**
 * The limits an employee's shares are measured against, as inputs: the employer's deposit up to TXH-01's share, the employee's benefited
 * deposit up to TXH-08's. A share left at its default is that limit's own figure, which opens its rule; a share the reader typed is theirs,
 * so the limit is listed beside it, and a figure measured against it still opens its rule.
 */
export function typedShareLimits(a: { readonly employee: boolean; readonly employerTyped: boolean; readonly ownTyped: boolean; readonly employerPct: SiteValue | undefined; readonly ownPct: SiteValue | undefined }): { readonly employer: Readonly<Record<string, SiteValue>>; readonly own: Readonly<Record<string, SiteValue>> } {
  const names = copy.hishtalmut.inputNames;
  return {
    employer: a.employee && a.employerTyped && a.employerPct ? { [names.employerLimit]: a.employerPct } : {},
    own: a.employee && a.ownTyped && a.ownPct ? { [names.ownLimit]: a.ownPct } : {},
  };
}

function Inner({ data, today, question, base }: VisualProps & { readonly base: Bundle }): ReactElement {
  const inputs = useSigInputs(base);
  const { state, setEmployment } = useInputs();
  const catchPlace = useCatchPlace();
  // the page's own values and the site's example, never the saved goal
  const employment: Employment = state.employment ?? "employee";
  const isEmployee = employment === "employee";

  const lockYears = fact(data, "lockYears");
  const lock = Number(lockYears?.value ?? 6);
  const employerPct = fact(data, "employerPct");
  const ownPct = fact(data, "ownPct");
  const cap = fact(data, "determiningCap");
  const selfBenefited = fact(data, "selfBenefited");
  const inflationPct = fact(data, "inflationPct");
  const trackFee = fact(data, "trackFee");
  const withheld = fact(data, "earlyWithholding");

  const [incomePick, setIncomePick] = useState<number | null>(null);
  const [ownPick, setOwnPick] = useState<number | null>(null);
  const [employerPick, setEmployerPick] = useState<number | null>(null);
  const [returnPick, setReturnPick] = useState<number | null>(null);
  const [feePick, setFeePick] = useState<number | null>(null);
  const [yearPick, setYearPick] = useState<number | null>(null);

  const income = incomePick ?? p05Number(base.p05, "annual_income") / 12;
  const ownShare = ownPick ?? Number(ownPct?.value ?? 0);
  const employerShare = employerPick ?? Number(employerPct?.value ?? 0);
  const returnPct = returnPick ?? p05Number(base.p05, "A-01");
  const feeShown = feePick ?? Number(trackFee?.value ?? 0);
  const feeCap = fact(data, "feeCap");
  const year = clamp(yearPick ?? lock - 1, 1, YEARS);
  const shownYear = fmt.years(year);

  const ownMonthly = isEmployee ? (income * ownShare) / 100 : inputs.monthly;
  const employerMonthly = isEmployee ? (income * employerShare) / 100 : 0;
  const plan = useMemo<StudyStoryCase>(() => ({ employment, income, ownMonthly, employerMonthly, returnPct, feePct: feePick }), [employment, income, ownMonthly, employerMonthly, returnPct, feePick]);
  const years = useMemo(() => studyYears(data, plan, YEARS), [data, plan]);
  const range = useMemo(() => studyRange(data, plan, year), [data, plan, year]);
  const slices = useMemo(() => years.map((y) => y.slice), [years]);
  const standing = useMemo(() => studyStanding(data, plan, years), [data, plan, years]);
  const picked = defined(years[year - 1], "year - 1 is inside years");
  const early = useMemo(() => (isEmployee ? earlySettlement(picked.runs) : null), [isEmployee, picked]);
  const slice = picked.slice;
  const overLimit = taxedAfterLock(years, lock);

  // ---- value objects
  // a field's default, like what the reader types in it, is a plain number
  const returnIn: SiteValue = returnPick !== null ? typed(returnPick, "pct_per_year", today, story.fields.ret) : asField(p05Value(base.p05, "A-01"));
  const incomeIn: SiteValue = incomePick !== null ? typed(income, "nis", today, copy.hishtalmut.incomeAbout) : asField(figure(income, "nis", "F-67", { [copy.hishtalmut.incomeAnnual]: p05Value(base.p05, "annual_income") }, today, copy.hishtalmut.incomeAbout));
  const pctIn = (pick: number | null, shared: SiteValue | undefined, value: number, about: string): SiteValue => (pick === null && shared ? shared : typed(value, "pct", today, about));
  const monthlyIn = inputSite(base, "monthly_deposit", inputs.monthly, inputs.source.monthly, today, copy.common.inputNames.monthly);
  const incomeEntry = { [defined(copy.hishtalmut.income[employment], "employment is inside copy.hishtalmut.income")]: incomeIn };
  const ownShareEntry = { [story.fields.own]: pctIn(ownPick, ownPct, ownShare, story.fields.own) };
  const employerShareEntry = { [story.fields.employer]: pctIn(employerPick, employerPct, employerShare, story.fields.employer) };
  const monthlyEntry = { [copy.common.inputNames.monthly]: monthlyIn };
  const inflationEntry: Readonly<Record<string, SiteValue>> = inflationPct ? { [copy.common.inputNames.inflation]: inflationPct } : {};
  const deposits: Readonly<Record<string, SiteValue>> = { ...incomeEntry, ...(isEmployee ? { ...ownShareEntry, ...employerShareEntry } : monthlyEntry) };
  const { employer: employerLimitEntry, own: ownLimitEntry } = typedShareLimits({ employee: isEmployee, employerTyped: employerPick !== null, ownTyped: ownPick !== null, employerPct, ownPct });
  const yearEntry = { [story.yearName]: typed(year, "years", today, story.yearName) };
  // an employee's deposits count only up to the determining salary (TXH-02), which stays while the salary rises with prices: the runs rest on
  // it where the salary is above it today or passes it within the strip (`studyStanding`'s `grows`)
  const capEntry: Readonly<Record<string, SiteValue>> = cap ? { [copy.hishtalmut.inputNames.cap]: cap } : {};
  const capBinds = isEmployee && !!cap && (income > Number(cap.value) || !!(standing?.grows === true));
  // the run's inputs before the year it stops at: the deposits, the return, inflation and the balance fee
  const runIn: Readonly<Record<string, SiteValue>> = {
    ...deposits,
    ...(capBinds ? capEntry : {}),
    [copy.common.inputNames.ret]: returnIn,
    ...inflationEntry,
    ...(feePick !== null ? { [story.fields.fee]: typed(feePick, "pct_per_year", today, story.fields.fee) } : trackFee ? { [copy.hishtalmut.inputNames.trackFee]: trackFee } : {}),
  };
  const common: Readonly<Record<string, SiteValue>> = { ...runIn, ...yearEntry };
  // the same runs stopped at the end of the lock (TXH-09), or a year before it: the year is the rule's, not the one picked
  const lockIn: Readonly<Record<string, SiteValue>> = { ...runIn, ...(lockYears ? { [copy.hishtalmut.inputNames.lockYears]: lockYears } : {}) };
  // what was paid in, each deposit in today's money (F-106, A-04): the monthly deposit, twelve times a year, with no return and no fee in
  // it; a self-employed person's tax back is the deduction on that deposit, at the income (reliefToday, F-96)
  const ownIn: Readonly<Record<string, SiteValue>> = { ...(isEmployee ? { ...incomeEntry, ...ownShareEntry } : monthlyEntry), ...yearEntry };
  const extraIn: Readonly<Record<string, SiteValue>> = { ...incomeEntry, ...(isEmployee ? employerShareEntry : monthlyEntry), ...yearEntry };
  // the tax paid from the salary on the employer's money above the limit: the limit stays while the salary follows prices (F-96)
  const salaryTaxIn: Readonly<Record<string, SiteValue>> = { ...incomeEntry, ...(isEmployee ? { ...employerShareEntry, ...employerLimitEntry, ...capEntry } : {}), ...inflationEntry, ...yearEntry };
  // each figure carries the rules that changed its part of the runs it comes from (method §13): the year picked, the lock's end, the year
  // before it, the strip's last year. The tax the salary pays on the employer's money is a use of the tax during the run that the run's
  // tax fields do not hold (`salaryTaxOnly`); the withdrawal's tax is the tax at the exit; what is left the whole run
  const runsAt = (y: number) => (y >= 1 && y <= YEARS ? (years[y - 1]?.runs ?? []) : []);
  const ofRuns = (runs: readonly RunResult[], parts: RunParts) => rulesOfRun(mergedRules(runs), parts);
  const salaryOf = (runs: readonly RunResult[]) => rulesOfRun(salaryTaxOnly(mergedRules(runs)), ["taxDuring"]);
  const exitOf = (runs: readonly RunResult[]) => rulesOfRun(withoutSalaryTax(mergedRules(runs)), ["taxAtExit"]);
  const PART_RULES: Readonly<Record<PileBarPart, (runs: readonly RunResult[]) => ReturnType<typeof rulesOfRun>>> = {
    own: () => [],
    extra: (runs) => ofRuns(runs, ["relief"]),
    gain: () => [],
    loss: () => [],
    fees: (runs) => ofRuns(runs, ["fees"]),
    salary: salaryOf,
    tax: exitOf,
  };
  const nis = (value: number, about: string, inputs: Readonly<Record<string, SiteValue>> = common, ran: ReturnType<typeof rulesOfRun> = []) => figure(value, "nis", "F-96", inputs, today, about, ran);
  // what was paid in is the deposits in today's money (F-106, A-04): no rule decides it
  const paidValue = (value: number, about: string, inputs: Readonly<Record<string, SiteValue>>) => figure(value, "nis", "F-106", inputs, today, about);
  // what a run qualifies travels with what comes out of it: the deposits are plain, and each figure keeps the flags that move it
  // (`studyFigureFlags`). G-23 is tested against the runs' sum, not each run's own (`StudyMarks`)
  const marks = picked.slice ? picked.marks : null;
  const ranValue = (value: number, about: string, kind: StudyFigure, rules: ReturnType<typeof rulesOfRun>, formula = "F-96", inputs = common) =>
    computed(value, "nis", formula, inputs, { today, about, rules, flags: studyFigureFlags(picked.runs, marks, kind), labels: picked.runs.flatMap((r) => r.labels) });
  // the year picked as one bar: what went in, the return before fees, and what a loss, the fees and the tax took (F-96)
  const partValue = (part: PileBarPart): SiteValue | null => {
    if (!slice) return null;
    // whole shekels that add up: the return before fees takes up the rounding, so what is shown in the bar sums to what is left (method.md F-96)
    const r = Math.round;
    const fees = r(slice.fees);
    const salary = r(slice.taxFromSalary);
    const taxAtExit = r(slice.tax) - salary;
    const before = r(slice.net) + fees + salary + taxAtExit - r(slice.own) - r(slice.extra);
    const value = { own: r(slice.own), extra: r(slice.extra), gain: before, loss: -before, fees, salary, tax: taxAtExit }[part];
    const about = { own: story.about.own, extra: isEmployee ? story.about.extra : story.about.extraSelf, gain: story.about.gain, loss: story.about.gain, fees: story.about.fee, salary: story.about.taxSalary, tax: slice.taxFromSalary > 1 ? story.about.taxWithdrawal : story.about.tax }[part];
    if (part === "own" || (part === "extra" && isEmployee)) return paidValue(value, about, part === "own" ? ownIn : extraIn);
    // a self-employed person's tax back carries G-23 where the points every resident has move it by P-01 of itself (`StudyMarks`)
    if (part === "extra") return figure(value, "nis", "F-96", extraIn, today, about, PART_RULES.extra(picked.runs), marks?.relief ?? []);
    if (part === "salary") return ranValue(value, about, "tax", PART_RULES.salary(picked.runs), "F-96", salaryTaxIn);
    return ranValue(value, about, part === "tax" ? "tax" : "part", PART_RULES[part](picked.runs));
  };
  const SIGN: Readonly<Record<PileBarPart, 1 | -1 | 0>> = { own: 0, extra: 1, gain: 1, loss: -1, fees: -1, salary: -1, tax: -1 };
  const partNumber = (part: PileBarPart, compact: boolean): ReactElement | null => {
    const v = partValue(part);
    return v && <Num value={v} display={partText(SIGN[part], compact)} />;
  };
  const partMarked = (part: PileBarPart): boolean => {
    const v = partValue(part);
    return !!v && catchesOf(v, saidAround(catchPlace(false), viewSaid.catches)).length > 0;
  };
  const leftValue = slice ? ranValue(slice.net, story.about.left, "left", ofRuns(picked.runs, "all")) : null;
  const ownValue = slice ? paidValue(slice.own, story.about.own, ownIn) : null;
  // what the multiple is of: the person's deposits, and an employee's employer's too, so the employer's money is not counted as growth
  const paidShown = slice && ownValue ? (isEmployee ? { n: slice.own + slice.extra, name: story.inputs.paid, value: paidValue(slice.own + slice.extra, story.about.paid, { ...ownIn, ...extraIn }) } : { n: slice.own, name: story.bar.own, value: ownValue }) : null;

  // the choice the drawing is for: the year picked against the lock year (or, from the lock on, against the year before it)
  const yearAt = (y: number) => (y >= 1 && y <= YEARS ? (years[y - 1]?.slice ?? null) : null);
  const compareYear = year < lock ? lock : lock - 1 >= 1 ? lock - 1 : null;
  const lockSlice = yearAt(lock);
  const beforeLock = yearAt(lock - 1);
  // what waiting for the lock's end adds and saves, each its own figure (F-96): what is left above what was paid in at the lock year less the
  // same at the year picked, and the income tax at the withdrawal that waiting saves. The deposits of the years between are paid either way
  // (after an early withdrawal they go on into the fund), and so is the tax the salary pays on the employer's money above the limit (TXH-03),
  // so neither counts for or against waiting.
  const lockNet = lockSlice ? nis(lockSlice.net, story.about.lockNet, lockIn, ofRuns(runsAt(lock), "all")) : null;
  const paidIn = (s: NonNullable<typeof slice>): number => s.own + s.extra;
  const atWithdrawal = (s: NonNullable<typeof slice>): number => s.tax - s.taxFromSalary;
  const wait = slice && lockSlice ? waitFigures(slice, lockSlice) : null;
  const waitWords =
    slice && lockSlice && wait && lockNet && leftValue && year < lock
      ? {
          // what waiting adds is worked out from its six figures alone, each opening its own rules, so it lists none of its own
          more: nis(wait.more, story.about.waitMore, {
            [story.inputs.lockNet]: lockNet,
            [story.inputs.lockPaid]: paidValue(paidIn(lockSlice), story.about.lockPaid, { ...deposits, ...(lockYears ? { [copy.hishtalmut.inputNames.lockYears]: lockYears } : {}) }),
            [story.inputs.lockSalaryTax]: nis(lockSlice.taxFromSalary, story.about.lockSalaryTax, { ...lockIn, ...employerLimitEntry }, salaryOf(runsAt(lock))),
            [story.inputs.left]: leftValue,
            [story.inputs.paid]: paidValue(paidIn(slice), story.about.paid, { ...deposits, ...yearEntry }),
            [story.inputs.salaryTax]: nis(slice.taxFromSalary, story.about.taxSalary, { ...common, ...employerLimitEntry }, salaryOf(picked.runs)),
          }),
          // the tax waiting saves: the withdrawal's tax now less the same at the lock's end, a plain difference of the two
          saved: differenceOf([story.inputs.tax, nis(atWithdrawal(slice), story.about.taxAtWithdrawal, common, exitOf(picked.runs))], [story.inputs.lockTax, nis(atWithdrawal(lockSlice), story.about.lockTax, lockIn, exitOf(runsAt(lock)))], "F-96", { today, about: story.about.taxSaved }),
          at: lockNet,
        }
      : null;
  // what waiting adds can be below zero, when the return over the years waited is below rising prices and the fees: then it is "less"
  const waitGains = !!waitWords && Number(waitWords.more.value) >= 0;
  const head = story.head;
  const lockYearsWords = <bdi>{fmt.years(lock)}</bdi>;
  // from the lock's year on, the second card is the tax at the year picked, and the year before the lock's end's where it had one
  const taxValue = slice && year >= lock ? ranValue(slice.tax, story.about.tax, "tax", ofRuns(picked.runs, ["taxDuring", "taxAtExit"])) : null;
  const taxBeforeValue = slice && year >= lock && slice.tax < 1 && beforeLock && beforeLock.tax >= 1 ? nis(beforeLock.tax, story.about.taxBefore, lockIn, ofRuns(runsAt(lock - 1), ["taxDuring", "taxAtExit"])) : null;
  const secondCard = !slice
    ? null
    : year < lock
      ? waitWords && (
          <StatTile label={<>{head.wait} {lockYearsWords}</>} size="figure" note={<span className={waitGains ? "text-gain" : undefined}>{waitGains ? head.more.before : head.more.less} <Num value={waitWords.more} display={(v) => fmt.nisWhole(Math.abs(Number(v)))} />{head.more.middle} <Num value={waitWords.saved} display={fmt.nisWhole} />{head.more.after}</span>}>
            <Num value={waitWords.at} display={fmt.nisWhole} />
          </StatTile>
        )
      : slice.tax < 1
        ? (
            <StatTile label={<>{head.taxAt} <bdi>{shownYear}</bdi></>} size="figure" note={taxBeforeValue && <span>{head.wasBefore.before} <bdi>{fmt.years(lock - 1)}</bdi> {head.wasBefore.after} <Num value={taxBeforeValue} display={fmt.nisWhole} />.</span>}>
              {taxValue && <Num value={taxValue} display={fmt.nisWhole} />}
            </StatTile>
          )
        : (
            <StatTile label={<>{head.taxAt} <bdi>{shownYear}</bdi></>} size="figure" note={<span>{head.taxStays.before} {lockYearsWords}{head.taxStays.after}</span>}>
              {taxValue && <Num value={taxValue} display={fmt.nisWhole} />}
            </StatTile>
          );
  // the chart's note repeats the wait tile's two figures, which stand right above it with their own "?": inside the chart they say no catch again
  const tileSays = waitWords ? [...catchesOf(waitWords.more, catchPlace(false)), ...catchesOf(waitWords.saved, catchPlace(false))] : [];
  const stripNote = waitWords && (
    <CatchesSaid catches={tileSays}>
      <div>
        {story.note.wait} <bdi>{fmt.years(lock - year)}</bdi>: <span className={cx("font-semibold", waitGains && "text-gain")}><Num value={waitWords.more} display={(v) => fmt.nisWhole(Math.abs(Number(v)))} /></span> {waitGains ? story.note.more : story.note.less}
      </div>
      <div>
        <Num value={waitWords.saved} display={fmt.nisWhole} /> {story.note.saved}
      </div>
    </CatchesSaid>
  );

  const brokerCount = fact(data, "brokerCount");
  const trackName = text(data, "trackName");
  const trackNumber = text(data, "trackNumber");
  const trackCompany = text(data, "trackCompany");
  const fundName = text(data, "fundName");
  const fundNumber = text(data, "fundNumber");
  const brokerName = text(data, "brokerName");

  const feeHint = trackName && (
    <>
      {story.hints.fee.before} <Term id="דמי ניהול">{story.hints.fee.fee}</Term> {story.hints.fee.middle} ״{trackCompany ? <TextLink to={trackPath(trackCompany, trackNumber)}><MixedName>{trackName}</MixedName></TextLink> : <MixedName>{trackName}</MixedName>}״ ({story.hints.fee.number} <bdi dir="ltr">{trackNumber}</bdi>){story.hints.fee.after}
    </>
  );
  // ---- the reader's own values, not the rule: that is in the guide's text above
  const lockWords = lockYears && <Num value={lockYears} display={fmt.years(lock)} />;
  // F-97 stands the deposits against the limit: an employee's share of the salary up to the ceiling (TXH-02, which counts only above it),
  // a self-employed person's yearly benefited amount (TXH-08); the year a deposit crosses it also rests on inflation, since the deposits
  // rise with prices and the ceiling does not
  // the strip's last year is above the ceiling by a salary risen with prices, so it rests on the inflation too
  const limitEntry: Readonly<Record<string, SiteValue>> = isEmployee ? (capBinds ? { ...capEntry, ...inflationEntry } : {}) : selfBenefited ? { [copy.hishtalmut.inputNames.selfBenefited]: selfBenefited } : {};
  const standingIn: Readonly<Record<string, SiteValue>> = { ...deposits, ...employerLimitEntry, ...ownLimitEntry, ...limitEntry };
  const crossIn: Readonly<Record<string, SiteValue>> = { ...deposits, ...employerLimitEntry, ...ownLimitEntry, ...(isEmployee ? capEntry : limitEntry), ...inflationEntry };
  // F-97 reads the strip's last year, whose runs hold every deposit (studyStanding)
  const standingRules = ofRuns(runsAt(YEARS), ["deposit", "relief"]);
  const standingNum = (value: number, about: string, unit: SiteValue["unit"] = "nis", inputs = standingIn, flags: readonly string[] = []) => figure(value, unit, "F-97", inputs, today, about, standingRules, flags);
  const capWords = cap && <Num value={cap} display={fmt.nisWhole} />;
  const inflationWords = inflationPct && <Num value={inflationPct} />;
  // the figures a standing line shows (F-97): what is above the limit, and of it each one's part where both have one; else the year a
  // deposit first crosses it; else the room left under it. The room and what is above the limit each carry what they rest on: a
  // self-employed person's year grossed up for the tax back at the brackets (G-23, tested on each, `limitStanding`)
  const standingValues = (st: StudyStanding, employee: boolean) => {
    const whole = (value: number, about: string, flags: readonly string[]) => standingNum(value, about, "nis", standingIn, [...flags]);
    const [own = 0, employer = 0] = st.over.map(Math.round);
    const over = own + employer;
    if (over >= 1) {
      const both = employee && own >= 1 && employer >= 1;
      return { kind: "over" as const, own, employer, over: whole(over, employee ? story.about.over : story.about.overSelf, st.flags.over), ownPart: both ? whole(own, story.about.overOwn, st.flags.over) : null, employerPart: both ? whole(employer, story.about.overEmployer, st.flags.over) : null };
    }
    if (st.firstOverYear !== null) return { kind: "cross" as const, year: standingNum(st.firstOverYear, story.about.crossYear, "years", crossIn), first: st.firstOverYear };
    const [ownRoom = 0, employerRoom = 0] = st.room.map(Math.round);
    if (ownRoom < 1 && employerRoom < 1) return null; // all of it is exempt at the limit: the strip says so already
    const about = employee ? story.about.room : story.about.roomSelf;
    return { kind: "room" as const, own: ownRoom >= 1 ? whole(ownRoom, about, st.flags.room) : null, employer: employerRoom >= 1 ? whole(employerRoom, about, st.flags.room) : null };
  };
  const standingLine = (st: StudyStanding, taxed: boolean, employee: boolean): ReactElement | null => {
    const words = copy.hishtalmut.story.standing;
    const sv = standingValues(st, employee);
    if (!sv) return null;
    const whole = (v: SiteValue): ReactElement => <Num value={v} display={fmt.nisWhole(Number(v.value))} />;
    const per = st.per === "year" ? "year" : "month";
    if (sv.kind === "over")
      return (
        <Sentence size="sm">
          {whole(sv.over)} {words.over[per]}{" "}
          {sv.ownPart && sv.employerPart ? (
            <>
              {words.over.lead}: {whole(sv.ownPart)} {words.over.own}
              {whole(sv.employerPart)} {words.over.employer}
            </>
          ) : employee ? (
            sv.own >= 1 ? words.over.leadOwn : words.over.leadEmployer
          ) : (
            `${words.over.lead}.`
          )}{" "}
          {taxed ? (
            <>
              {words.over.why} {lockWords}.
            </>
          ) : (
            <>
              <Term prefix={words.over.noTax.prefix} id="תשואה">{words.over.noTax.term}</Term> {words.over.noTax.after} {lockWords}
              {words.over.noTaxWhy}
            </>
          )}
          {st.grows && (
            <>
              {" "}
              {words.over.grows} {capWords} {words.over.growsAfter}
            </>
          )}
        </Sentence>
      );
    if (sv.kind === "cross") {
      const yearWords = <Num value={sv.year} display={String(sv.first)} />;
      return (
        <Sentence size="sm">
          {words.crossing.today}{" "}
          {employee ? (
            <>
              {words.crossing.employee} {capWords} {words.crossing.employeeRise} {inflationWords} {words.crossing.employeeThen}
              {yearWords}
            </>
          ) : (
            <>
              {words.crossing.self}
              {selfBenefited && <Num value={selfBenefited} display={fmt.nisWhole} />} {words.crossing.selfRise} {inflationWords} {words.crossing.selfThen}
              {yearWords}
            </>
          )}{" "}
          {words.crossing.part}
          {taxed ? words.crossing.taxed : "."}
          {employee && ` ${words.crossing.ifNot}`}
        </Sentence>
      );
    }
    return (
      <Sentence size="sm">
        {sv.own ? (
          <>
            {words.room.you} {whole(sv.own)} {words.room[per]}
            {sv.employer && (
              <>
                {" "}
                {words.room.andEmployer} {whole(sv.employer)}
              </>
            )}
          </>
        ) : (
          sv.employer && (
            <>
              {words.room.employer} {whole(sv.employer)} {words.room[per]}
            </>
          )
        )}
        , {words.room.exempt}
      </Sentence>
    );
  };
  const settlementInputs = { ...common, ...(withheld ? { [story.early.rate]: withheld } : {}) };
  // the figures an early withdrawal's line shows (F-98): what comes in first, what the fund withholds, and what comes back or is still owed
  const earlyValue = (value: number, about: string) => ranValue(value, about, "tax", exitOf(picked.runs), "F-98", settlementInputs);
  const earlyValues = (e: EarlySettlement) => ({ first: earlyValue(e.first, story.about.first), withheld: earlyValue(e.withheld, story.about.withheld), back: e.back >= 1 ? earlyValue(e.back, story.about.back) : null, owed: e.back < 1 && e.owed >= 1 ? earlyValue(e.owed, story.about.owed) : null });
  const earlyLine = (e: EarlySettlement): ReactElement => {
    const ev = earlyValues(e);
    const money = (v: SiteValue, prefix?: string): ReactElement => <Num value={v} display={fmt.nisWhole} {...(prefix !== undefined && prefix !== "" ? { prefix } : {})} />;
    // the usual case, conclusion first: the columns count the refund, so say what is left without it (guidelines/wording.md, sentences 1 and 3)
    if (ev.back)
      return (
        <Sentence size="sm">
          {story.early.noClaim} {money(ev.first)}
          {story.early.because} {money(ev.withheld)} {story.early.toTax} {money(ev.back, story.early.and)} {story.early.onlyIf}
        </Sentence>
      );
    return (
      <Sentence size="sm">
        {story.early.before} <bdi>{shownYear}</bdi>
        {story.early.first} {money(ev.first)}
        {story.early.withheld} {money(ev.withheld)}{" "}
        {ev.owed ? (
          <>
            {story.early.owedBefore} {money(ev.owed)}
            {story.early.owed}
          </>
        ) : (
          story.early.stop
        )}
      </Sentence>
    );
  };
  const notes = (n: { readonly employee: boolean; readonly st: StudyStanding | null; readonly e: EarlySettlement | null; readonly taxed: boolean }) => (
    <div className="flex flex-col gap-5">
      {((n.st && standingLine(n.st, n.taxed, n.employee)) || n.e) && (
        <div className="flex flex-col gap-1.5 text-sm max-w-measure">
          {n.st && standingLine(n.st, n.taxed, n.employee)}
          {n.e && earlyLine(n.e)}
          {/* F-47 taxes the whole nominal gain, its linkage part too: for an employee that part is the site's reading (TXH-13) */}
          {n.e && (
            <Sentence size="sm">
              {story.early.linkage.before} <Ruled id="TXH-13">{story.early.linkage.stated}</Ruled> {story.early.linkage.after} <ReadingTag />
            </Sentence>
          )}
        </div>
      )}
      <div className="flex flex-col gap-1.5 text-sm text-muted-foreground max-w-measure">
        <DotLine
          items={[
            story.assume.site,
            <>
              {n.employee ? story.assume.employee : story.assume.self}
              {inflationPct && <Num value={inflationPct} />}
              {story.assume.like}
              <Term id="אינפלציה">{story.assume.term}</Term>
            </>,
            story.assume.today,
          ]}
        />
        {!n.employee && fundName && brokerCount && (
          <p>
            {story.held.account} ״<MixedName>{fundName}</MixedName>״ (<bdi dir="ltr">{fundNumber}</bdi>) {story.held.tariff} <MixedName>{brokerName}</MixedName>, {story.held.pick} <Num value={brokerCount} /> {story.held.collected}
          </p>
        )}
      </div>
    </div>
  );
  // the notes follow one another and only the card keeps its size: its room is the longest notes of either kind of work, so what is under the card stays where it is
  const longest = (employee: boolean, over: StudyStanding["over"], firstOverYear: number | null): StudyStanding => ({ over, room: over.map(() => 0), per: employee ? "month" : "year", firstOverYear, grows: employee, flags: { over: [], room: [] } });
  // the height the notes hold while the year is dragged: only the employment shown, so an employee's card keeps no room for a self-employed line
  const notesCases = [isEmployee].flatMap((employee) =>
    [longest(employee, employee ? [99_999, 99_999] : [99_999], 1), longest(employee, employee ? [0, 0] : [0], 12)].map((st) =>
      notes({ employee, st, e: employee ? { withheld: 9_999_999, back: 9_999_999, owed: 0, first: 9_999_999 } : null, taxed: true }),
    ),
  );

  const lockText = lockWords;
  const account = range.account;
  // a self-employed person's same outlay in a securities account: that run's own plan and the tariff and fund it ran on (brokerage-account, the best tariff)
  const accountBundle = data.bundles["brokerage-account"];
  const accountIn: Readonly<Record<string, SiteValue>> = { ...incomeEntry, ...monthlyEntry, [copy.common.inputNames.ret]: returnIn, ...inflationEntry, ...yearEntry, ...(accountBundle ? termInputs(accountBundle) : {}) };
  const accountValue = !isEmployee && account ? nis(account.net, story.about.account, accountIn, rulesOfRun(account.rules, "all")) : null;
  // whole shekels, so what enters plus what returns is exactly the column
  const earlyShown = early && early.withheld >= 1 ? { ...early, first: slice ? Math.round(slice.net) - Math.round(early.back) + Math.round(early.owed) : early.first } : null;
  const barSlice = slice && { ...slice, fees: Math.round(slice.fees), tax: Math.round(slice.tax), taxFromSalary: Math.round(slice.taxFromSalary) };
  // every calculated figure the view shows, each once (the bar's own what-is-left and the chart's note repeat the cards'), for the catches
  // two or more of them carry to be said once, after the question (`SigView`)
  const sv = standing && standingValues(standing, isEmployee);
  const ev = earlyShown && earlyValues(earlyShown);
  const viewFigures: readonly ViewFigure[] = [
    leftValue && { value: leftValue, figure: true },
    paidShown?.value,
    waitWords && { value: waitWords.at, figure: true },
    waitWords?.more,
    waitWords?.saved,
    taxValue && { value: taxValue, figure: true },
    taxBeforeValue,
    ...(barSlice ? pileBarParts(barSlice).map(partValue) : []),
    accountValue,
    ...(sv ? (sv.kind === "cross" ? [sv.year] : sv.kind === "over" ? [sv.over, sv.ownPart, sv.employerPart] : [sv.own, sv.employer]) : []),
    ...(ev ? [ev.first, ev.withheld, ev.back, ev.owed] : []),
  ];
  const viewSaid = useViewCatches()(viewFigures);
  const gapWords = picked.gap === "self-employed-early" ? (
    <p>
      {story.selfGap.before} {lockText}
      {story.selfGap.after}
    </p>
  ) : picked.gap === "blocked" ? (
    copy.hishtalmut.gaps.blocked
  ) : (
    copy.common.gapFallback
  );

  return (
    <SigView question={question} said={viewSaid}>
    <div className="flex flex-col gap-5">
      <SegmentedControl<Employment>
        label={copy.hishtalmut.employmentLabel}
        options={[
          { value: "employee", label: story.employment.employee },
          { value: "self-employed", label: story.employment.self },
        ]}
        value={employment}
        onChange={(e) => setEmployment(e)}
      />
      {/* the first field takes a phone's whole row, so five fields and four take the same rows */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-3">
        <div className="col-span-2 lg:col-span-1">
          <NumberField label={copy.hishtalmut.income[employment]} unit="nis" value={income} start={p05Number(base.p05, "annual_income") / 12} isEntered={incomePick !== null} validate={amountCheck(inputs.p05.amountMax, { aboveZero: true })} onCommit={setIncomePick} onReset={() => setIncomePick(null)} disabled={!inputs.ready} />
        </div>
        {isEmployee ? (
          <>
            <PercentField unit="pct" label={story.fields.own} value={ownShare} start={Number(ownPct?.value ?? 0)} isEntered={ownPick !== null} onCommit={setOwnPick} onReset={() => setOwnPick(null)} disabled={!inputs.ready} />
            <PercentField unit="pct" label={story.fields.employer} value={employerShare} start={Number(employerPct?.value ?? 0)} isEntered={employerPick !== null} onCommit={setEmployerPick} onReset={() => setEmployerPick(null)} disabled={!inputs.ready} />
          </>
        ) : (
          <SigAmountField inputs={inputs} field="monthly" label={copy.g2.plan.monthly} />
        )}
        <PercentField label={story.fields.ret} value={returnPct} start={p05Number(base.p05, "A-01")} isEntered={returnPick !== null} validate={percentCheck(p05Range(base.p05, "sliders", "A-01") ?? { min: 0, max: 20 })} onCommit={setReturnPick} onReset={() => setReturnPick(null)} disabled={!inputs.ready} />
        <PercentField label={story.fields.fee} {...(feePick === null && feeHint ? { hint: feeHint } : {})} value={feeShown} start={Number(trackFee?.value ?? 0)} isEntered={feePick !== null} validate={percentCheck({ min: 0, max: Number(feeCap?.value ?? 100) })} onCommit={setFeePick} onReset={() => setFeePick(null)} disabled={!inputs.ready} />
      </div>

      <div className="flex flex-col gap-3">
        {slice && leftValue && ownValue && paidShown && (
          <StatRow cols={2}>
            <StatTile label={<>{head.at} <InputSlot><bdi>{shownYear}</bdi></InputSlot></>} size="figure" note={<span>{head.times.before} <Num value={ratioOf([story.bar.left, leftValue], [paidShown.name, paidShown.value], "F-96", { today, about: story.about.times })} display={(v) => fmt.decimals(Number(v), { upTo: 1 }, { isolate: false })} /> {isEmployee ? head.times.afterBoth : head.times.after} (<Num value={paidShown.value} display={fmt.nisWhole} />)</span>}>
              <Num value={leftValue} display={fmt.nisWhole} />
            </StatTile>
            {secondCard}
          </StatRow>
        )}
        <PileYears
          years={slices}
          year={year}
          onYear={setYearPick}
          lockYear={lock}
          compare={compareYear}
          axis={story.yearName}
          valueAxis={story.chartLine}
          {...(stripNote ? { note: stripNote } : {})}
          amount={(net, isPicked) => fmt.decimals(net / 1000, isPicked ? { upTo: 1 } : 0, { isolate: false })}
          before={
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <span aria-hidden="true" className="size-2.5 shrink-0 rounded-[1px] bg-chart-pile-tax" />
              <span>
                {story.strip.before} {lockText}
                {story.strip.taxed}
              </span>
            </span>
          }
          after={<span className="text-muted-foreground">{story.strip.from}{lockText}{overLimit ? story.strip.exemptUnderLimit : story.strip.exempt}</span>}
          label={story.strip.aria}
          valueText={shownYear}
        />
        <p className="text-xs text-muted-foreground">{copy.common.drag}</p>
        <PileBar
          slice={barSlice}
          names={{ own: story.bar.own, extra: isEmployee ? story.bar.employer : story.bar.refund, gain: story.bar.gain, loss: story.bar.loss, fees: story.bar.fees, salary: story.bar.salary, tax: slice && slice.taxFromSalary > 1 ? story.bar.taxWithdrawal : story.bar.tax }}
          number={partNumber}
          marked={partMarked}
          left={{ words: story.bar.left, number: leftValue && <Num value={leftValue} display={fmt.nisWhole} /> }}
          {...(!isEmployee ? { other: { net: account?.net ?? null, words: <>{story.bar.account.before} <Term prefix={story.bar.account.prefix} id="חשבון ניירות ערך">{story.bar.account.term}</Term>{story.bar.account.after}</>, number: accountValue && <Num value={accountValue} display={fmt.nisWhole} /> } } : {})}
          gap={gapWords}
          label={story.aria}
        />
      </div>

      <LongestCase cases={notesCases}>
        {notes({
          employee: isEmployee,
          st: standing,
          e: earlyShown,
          taxed: overLimit,
        })}
      </LongestCase>
    </div>
    </SigView>
  );
}
