// Open readings (method §13, F-04, F-119, F-120): a case the rule base leaves open between a few readings it names. The resolver does not
// pick one. A run that meets the case is run once under each reading (`acrossReadings`); where the readings agree, the result stands and
// carries the question as a flag; where they split, the case's own policy decides (`SplitPolicy`): the run stops on the question as on any
// open rule (D10), or the reading that leaves the holder less stands, labelled the site's cautious reading of the rule. A tax-index case
// also names the site's own reading of the law (`TaxIndexOpenReading.siteReading`, D119), which a fund whose documents the site read is run
// under alone, so its run never meets the case.
import type { ProfileInput, UsedRule, UsedRuleDraft } from "./resolver.ts";
import { flagKey, labelWeight, READING_LABEL_RULES, type CautiousLabel, type DenominationWhy, type FieldRole, type Flag, type InsideTaxEndsLabel, type Label, type NotKnown, type Outcome, type ResultFields, type RunContext } from "./result.ts";
import type { YearlyMove } from "./formulas/indexation.ts";
import { PUBLISHER_NET } from "./variants/inside-tax.ts";
import { assertNever } from "@finance-tool/schema";

/** One way the rule base allows an amount to stand after a year in which the CPI fell. */
export type FallReadingId = "lower" | "hold" | "carry";
/**
 * The index a fund's real gain is measured by at the exit (F-04): a foreign-investment fund's principal currency's exchange rate
 * (`principal`), a TASE foreign fund's own currency's exchange rate (`fx`), or the CPI.
 */
export type TaxIndexReadingId = "principal" | "fx" | "cpi";
/** The two ends of A-11 (method F-107, "One reading, or two ends"). */
export type InsideTaxReadingId = "low" | "high";
/**
 * The currency whose exchange rate measures the real gain of a unit bought on a line in another currency than its index's (F-04, F-65): the
 * line's (`line`, the run's instrument currency) or the index's (`index`, `Fund.indexCurrency`).
 */
export type DenominationReadingId = "line" | "index";
export type ReadingId = FallReadingId | TaxIndexReadingId | InsideTaxReadingId | DenominationReadingId;

export interface FallReading {
  readonly id: FallReadingId;
  /** The amount `value` after one yearly move per entry of `rises` (each a year's CPI rise, a fraction, below zero for a fall), in order. */
  readonly amount: (value: number, rises: readonly number[]) => number;
}

/**
 * The three readings of a law that moves an amount "by the rise in the CPI" and does not say what a fall does to it (TXG OQ17, KGL OQ15):
 * - `lower`: a fall lowers the amount as a rise raises it, `value × Π(1 + r)`;
 * - `hold`: a fall leaves the amount as it was, and a later rise raises it from there, `value × Π max(1, 1 + r)`;
 * - `carry`: a fall leaves the amount as it was and is carried against the next rises, so the amount moves only once the index passes its
 *   highest level since the amount was read, `value × max(1, the highest of the running products Π(1 + r))`.
 */
export const fallReadings: readonly FallReading[] = [
  { id: "lower", amount: (value, rises) => rises.reduce((a, r) => a * (1 + r), value) },
  { id: "hold", amount: (value, rises) => rises.reduce((a, r) => a * Math.max(1, 1 + r), value) },
  {
    id: "carry",
    amount: (value, rises) => {
      let level = 1;
      let peak = 1;
      for (const r of rises) peak = Math.max(peak, (level *= 1 + r));
      return value * peak;
    },
  },
];

/**
 * What a run does where the readings of an open case split (method §13):
 * - `stop`: the readings agree where every output is the same (`sameResult`); where they split, the run stops on the rule with the
 *   question, as on any open rule (D10);
 * - `cautious`: the readings agree where their results have one outcome and the same value, the one output the result type declares the
 *   value (`FieldRole` "value"). Where they have one outcome and different values, the reading whose result leaves the holder less stands,
 *   whole (guidelines/research.md step 6). The figure is the site's conclusion and says so with a `cautious` label on it (`CautiousLabel`),
 *   whose rule may be open and so gives the run nothing to read (`rules` does not list it then). Where their outcomes differ, the values are
 *   not comparable (one reading's run stopped before its exit tax, on a question nested in it or an open rule, so its value is before
 *   that tax), and the run stands as the reading that stopped, with no label (`cautiousAcross`).
 */
export type SplitPolicy = "stop" | "cautious";

/**
 * A case the rule base holds open between named readings: the rule it rests on, the question that holds it open, what a split between
 * the readings does (`onSplit`), and the readings. Each kind of case says where a run meets it.
 */
interface OpenReadingBase {
  readonly ruleId: string;
  readonly question: string;
  readonly onSplit: SplitPolicy;
}

/** An amount moved by the CPI in a later tax year, at a falling CPI: the figures it covers and the ways the amount may stand. */
export interface FallOpenReading extends OpenReadingBase {
  readonly kind: "fall";
  /** The figures it covers: those that move by `move` in a later tax year, and, where named, only those of these rules. */
  readonly covers: { readonly move: YearlyMove["kind"]; readonly rules?: readonly string[] };
  readonly readings: readonly FallReading[];
}

/**
 * The index a fund's real gain is measured by at the exit (F-04): met by the tax index of a fund the case covers (`taxIndexOf`) whose
 * documents the site did not read (`NotKnown`). A fund whose documents it read is run under `siteReading` alone (`RuleBook.taxIndex`).
 */
export interface TaxIndexOpenReading extends OpenReadingBase {
  readonly kind: "tax-index";
  readonly readings: readonly { readonly id: TaxIndexReadingId }[];
  /** D119: the site's own reading of the open law, one of `readings`, for a fund whose own documents the site read. */
  readonly siteReading: TaxIndexReadingId;
}

/**
 * A-11 at two ends (method F-107, F-133): met by any fund, collected or typed, whose inside tax the rules bound but do not settle. Its
 * readings are the two ends; a split takes the cautious one, and its label carries both ends and why there are two (`ends`), so the figure's
 * doubt can say them.
 */
export interface InsideTaxOpenReading extends OpenReadingBase {
  readonly kind: "inside-tax";
  readonly readings: readonly { readonly id: InsideTaxReadingId }[];
  readonly ends: InsideTaxEndsLabel;
}

/**
 * The currency a unit is denominated in for TXF-03, where the line it is bought on and its index are in different currencies (F-65): met by
 * the tax index of every such fund (`taxIndexOf`), whatever the site read of it. The rule base records a reading (the class's currency) but
 * holds the figure to the cautious one until the question is settled, so the case names no site reading.
 */
export interface DenominationOpenReading extends OpenReadingBase {
  readonly kind: "denomination";
  readonly readings: readonly { readonly id: DenominationReadingId }[];
}

export type OpenReading = FallOpenReading | TaxIndexOpenReading | InsideTaxOpenReading | DenominationOpenReading;

/** The question key of A-11's two ends in a run's readings (`RunContext.readings`): one per run, since a fund has one inside tax. */
const INSIDE_TAX_QUESTION = "A-11";

/** The open reading of A-11 at two ends, on the rule of the row or case that leaves them open (method F-107). */
export function insideTaxReading(ruleId: string, ends: InsideTaxEndsLabel): InsideTaxOpenReading {
  return { kind: "inside-tax", ruleId, question: INSIDE_TAX_QUESTION, onSplit: "cautious", readings: [{ id: "low" }, { id: "high" }], ends };
}

/**
 * The flag a result carries where every reading of a case gave it the same: the question's own (`readingFlag`). A-11's two ends agree only
 * where the tax moves nothing, and a figure with one end has no doubt to say: none.
 */
function agreementFlag(open: OpenReading): string | null {
  switch (open.kind) {
    case "fall":
    case "tax-index":
    case "denomination":
      return readingFlag(open.question);
    case "inside-tax":
      return null;
    default:
      return assertNever(open);
  }
}

/**
 * TXS OQ26: whether the 2003 regulations that measure a foreign-investment fund's inflationary amount by its principal currency still operate
 * (TXS-14). Until it is settled, the principal-currency index is a reading of their texts; if they no longer operate, the fund's shekel units
 * are measured by the CPI, TXS-14's first bullet. The site reads them as operating (D119): a fund whose own documents name it one is run on
 * its principal currency. A fund whose record does not say whether it is one, on an index in a foreign currency, or one the person typed,
 * meets both readings, and a split resolves to the one that leaves the holder less after the exit tax (method F-04).
 */
export const foreignInvestmentFundIndex: TaxIndexOpenReading = { kind: "tax-index", ruleId: "TXS-14", question: "TXS OQ26", onSplit: "cautious", readings: [{ id: "principal" }, { id: "cpi" }], siteReading: "principal" };

/**
 * TXF OQ10: which index measures the inflationary amount on a sale of a TASE foreign fund whose own annex states none (TXF-04, open: the
 * Tax Authority's 2019 guidance was never published). The exchange rate of the fund's own currency, or the CPI. The site reads the 2019
 * wording (D119): the exchange rate only where the prospectus commits to the 90% condition, and no annex the site read that states no index
 * makes that commitment, so a fund whose documents it read is run on the CPI. A fund the person typed meets both readings, and a split
 * resolves to the one that leaves the holder less after the exit tax (method F-04).
 */
export const taseForeignFundIndex: TaxIndexOpenReading = { kind: "tax-index", ruleId: "TXF-04", question: "TXF OQ10", onSplit: "cautious", readings: [{ id: "fx" }, { id: "cpi" }], siteReading: "cpi" };

/**
 * TXF OQ34: which currency a unit bought abroad is "הנקוב במטבע חוץ" in, for TXF-03's exchange-rate index, where its class, the line it is
 * bought on and its holdings are in different currencies, a hedged class among them (TXF-63). Nothing read settles it. Its candidates here
 * are the line's currency and the index's: a fund the person typed names only the currency it is bought in, and a collected record its own
 * `currency`. The class's currency, the rule base's reading, is the third candidate. That a hedged
 * class is bought in its own currency is the site's assumption (ETF-109 does not say it, and on Xetra one ISIN can trade in other
 * currencies, ETF-130), so its class's currency is taken to be the line's; for any other fund it is the line's, the index's or one the run
 * does not move, held at A-03's default as the line's is, so its path is one of the two and two readings cover the three. The rule base
 * holds the figure to the gain worked out on each and the one that leaves the holder less, as F-04 does between the exchange rate and the
 * CPI.
 */
export const denominationIndex: DenominationOpenReading = { kind: "denomination", ruleId: "TXF-03", question: "TXF OQ34", onSplit: "cautious", readings: [{ id: "line" }, { id: "index" }] };

/**
 * The open readings the resolver knows:
 * - TXG OQ17: every amount s.120ב moves after its freeze (F-119), since s.120ב(א) adjusts them "לפי שיעור עליית המדד בשנת המס הקודמת"
 *   (TXG-09) and says nothing of a fall; met when such an amount is read for a later tax year at a falling CPI (A-02 below zero).
 * - KGL OQ15: KGL-03's yearly ceiling (F-120), which the Provident Funds Law s.22(א) updates every 1 January "by the rise in the CPI"
 *   (KGL-02) and says nothing of a fall; met the same way.
 * - TXS OQ26: the tax index of a foreign-investment fund (`foreignInvestmentFundIndex`, F-04).
 * - TXF OQ10: the tax index of a TASE foreign fund whose annex states none (`taseForeignFundIndex`, F-04).
 * - TXF OQ34: the currency of the tax index of a fund bought on a line in another currency than its index's (`denominationIndex`, F-65).
 * The two tax-index cases are met only for a fund whose documents the site did not read, the denomination case for every fund it covers;
 * the three take the cautious reading where their readings split. The two falling-CPI cases stop.
 * A figure linked to the CPI every 1 January of a rule not named here has no reading at a fall: the resolver stops on its rule, naming G-38.
 */
export const openReadings: readonly OpenReading[] = [
  { kind: "fall", ruleId: "TXG-09", question: "TXG OQ17", onSplit: "stop", covers: { move: "frozen" }, readings: fallReadings },
  { kind: "fall", ruleId: "KGL-03", question: "KGL OQ15", onSplit: "stop", covers: { move: "cpi-linked", rules: ["KGL-03"] }, readings: fallReadings },
  foreignInvestmentFundIndex,
  taseForeignFundIndex,
  denominationIndex,
];

/**
 * Every rule a run can label as the site's own reading (a `reading` label): those the ledgers label by name (`READING_LABEL_RULES`), the
 * rule of each tax-index case, which a fund whose documents the site read is run on under the site's reading (`RuleBook.taxIndex`), and
 * the net-deduction rules a swap fund that does not say what it measures itself against is counted on (`InsideTax.net`): the indices'
 * the data holds (`netDeductionRules`, an exposure's `net_deduction_rule`) and each publisher's an added index's form can name
 * (`PUBLISHER_NET`, F-133 (e)). Each one's record says why it is a reading (`reading_he`).
 */
export function readingLabelRules(netDeductionRules: readonly string[]): readonly string[] {
  const taxIndex = openReadings.filter((o): o is TaxIndexOpenReading => o.kind === "tax-index").map((o) => o.ruleId);
  const publishers = Object.values(PUBLISHER_NET).map((n) => n.rule);
  return [...new Set([...READING_LABEL_RULES, ...taxIndex, ...netDeductionRules, ...publishers])].sort();
}

/** The open reading that covers a figure of rule `ruleId` moving by `move` at a falling CPI, or null. */
export function openReadingOf(move: YearlyMove, ruleId: string): FallOpenReading | null {
  return openReadings.find((o): o is FallOpenReading => o.kind === "fall" && o.covers.move === move.kind && (!o.covers.rules || o.covers.rules.includes(ruleId))) ?? null;
}

/**
 * The label a cautious case's split puts on the run (`CautiousLabel`): A-11's two ends with why; a tax-index case's rule with what the site
 * does not know of the fund, which it is met only for; the denomination case's rule with why the site holds no reading and the reading
 * the split took (`taken`).
 */
function cautiousLabelOf(e: OpenReadingError, taken: ReadingId | undefined): CautiousLabel {
  const o = e.open;
  switch (o.kind) {
    case "inside-tax":
      return { code: "cautious", ruleId: o.ruleId, ends: o.ends };
    case "denomination":
      if (!e.denomination) throw new Error(`${o.question} met with no word of why the site holds no reading of its own (RuleBook.denomination)`);
      if (taken !== "line" && taken !== "index") throw new Error(`${o.question} took no reading of its own ("${taken}")`);
      return { code: "cautious", ruleId: o.ruleId, denomination: e.denomination, taken };
    case "tax-index":
    case "fall":
      if (!e.notKnown) throw new Error(`${o.question} takes the cautious reading only for a fund the site does not know; it was met for one it knows (RuleBook.taxIndex)`);
      return { code: "cautious", ruleId: o.ruleId, notKnown: e.notKnown };
    default:
      return assertNever(o);
  }
}

/** The reading a run is under for each question it met (`RunContext.readings`); null stops the run on the question. */
export type ReadingChoice = Readonly<Record<string, ReadingId | null>>;

/** The resolver met an open reading the run has not chosen: `acrossReadings` runs it again under each. */
export class OpenReadingError extends Error {
  readonly open: OpenReading;
  /** What the site does not know of the fund the case is met for, which the label of a cautious reading carries (`CautiousLabel`). */
  readonly notKnown: NotKnown | undefined;
  /** For TXF OQ34, why the site holds no reading of its own (`DenominationCautiousLabel`). */
  readonly denomination: DenominationWhy | undefined;
  constructor(open: OpenReading, notKnown?: NotKnown, denomination?: DenominationWhy) {
    super(`${open.question} (${open.ruleId}) holds this case open between readings; the run is evaluated under each (acrossReadings)`);
    this.open = open;
    this.notKnown = notKnown;
    this.denomination = denomination;
  }
}

/** The flag a result carries for a question every reading of which gave it: the question's code with a hyphen ("TXG OQ17" → "TXG-OQ17"). */
export const readingFlag = (question: string) => question.replace(" OQ", "-OQ");

/** Whether two values agree number for number (to a billionth of the larger), every field and item of them. */
function sameValue(a: unknown, b: unknown): boolean {
  if (typeof a === "number" && typeof b === "number") return a === b || Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => sameValue(x, b[i]));
  if (a && b && typeof a === "object" && typeof b === "object") {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...keys].every((k) => sameValue((a as Readonly<Record<string, unknown>>)[k], (b as Readonly<Record<string, unknown>>)[k]));
  }
  return a === b;
}

/**
 * Whether two results of the same run under two readings give the same outputs: every field the result type declares an output
 * (`ResultFields`), whole, number for number; its trail (flags, labels, rules read, formulas applied) and its working are left out. A field
 * the declaration does not name is compared, so a field a result gains counts as an output until it is declared otherwise.
 */
export function sameResult<R extends object>(a: R, b: R, fields: ResultFields<R>): boolean {
  const role = fields as Readonly<Record<string, FieldRole | undefined>>;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].every((k) => !compared(role[k]) || sameValue((a as Readonly<Record<string, unknown>>)[k], (b as Readonly<Record<string, unknown>>)[k]));
}

/** Whether a field of this role is compared across readings: an output, the declared value among them, or a field not declared. */
const compared = (role: FieldRole | undefined): boolean => role === undefined || role === "output" || role === "value";

/** The value of a result, the one field `fields` declares it; a result type that declares none, or more than one, is a broken invariant. */
function valueReader<R extends object>(fields: ResultFields<R>): (r: R) => number {
  const values = Object.entries(fields as Readonly<Record<string, FieldRole>>).filter(([, role]) => role === "value");
  const [declared, ...more] = values;
  if (!declared || more.length > 0) throw new Error(`a cautious reading reads the one value its result type declares; this one declares ${values.length}`);
  const key = declared[0];
  return (r) => {
    const v = (r as Readonly<Record<string, unknown>>)[key];
    if (typeof v !== "number") throw new Error(`a cautious reading reads ${key}, which a result gave as ${typeof v}`);
    return v;
  };
}

/**
 * The run's result where a cautious case's readings gave `results` (`SplitPolicy` "cautious"), or null where they agree:
 * - outcomes that differ are not comparable: a reading whose run stopped before its exit tax gives a value before that tax. The run stands
 *   as the reading that stopped, as it would outside the case: the first stopped on a question or a method gap (`stoppedOnQuestion`,
 *   `stoppedOnGap`), else the first not eligible; no label, since no reading was taken;
 * - one outcome and the same value (to a billionth of the larger): the readings agree, whatever else differs (null);
 * - one outcome and different values: the lowest value stands, the first such reading where two give it alike, labelled with that
 *   reading's label in `labels` (one per reading, in the readings' order).
 */
function cautiousAcross<R extends { readonly labels?: readonly Label[]; readonly outcome: Outcome }>(results: readonly R[], fields: ResultFields<R>, labels: readonly CautiousLabel[]): R | null {
  const [first, ...rest] = results;
  if (!first) throw new Error("an open case has at least one reading");
  if (!rest.every((r) => sameValue(r.outcome, first.outcome))) {
    return results.find((r) => stoppedOnQuestion(r) ?? stoppedOnGap(r)) ?? results.find((r) => r.outcome.code !== "eligible") ?? first;
  }
  const valueOf = valueReader(fields);
  if (rest.every((r) => sameValue(valueOf(r), valueOf(first)))) return null;
  const low = results.reduce((a, r) => (valueOf(r) < valueOf(a) ? r : a));
  const label = labels[results.indexOf(low)];
  if (!label) throw new Error(`a cautious case has a label for each of its ${results.length} readings; it has ${labels.length}`);
  return { ...low, labels: mergedLabels([low, { labels: [label] }]) };
}

/**
 * The flags of every reading's result, one per code (`flagKey`) in the order they first appear, each from the earliest month any reading raises it, a
 * flag with no month (the whole run) counting as the earliest, as `Tally.flag` keeps a code's first occurrence: a caveat raised under one
 * reading only still stands beside a figure all readings give. The readings are one run's, so a flag's amount is the largest any reading
 * gives it (method G-20).
 */
export function mergedFlags(results: readonly { readonly flags: readonly Flag[] }[]): readonly Flag[] {
  const byCode = new Map<string, Flag>();
  for (const r of results) {
    for (const f of r.flags) {
      const key = flagKey(f);
      const seen = byCode.get(key);
      if (!seen) {
        byCode.set(key, f);
        continue;
      }
      const month = seen.month === undefined || f.month === undefined ? undefined : Math.min(seen.month, f.month);
      const amount = seen.amount === undefined ? f.amount : f.amount === undefined ? seen.amount : Math.max(seen.amount, f.amount);
      // a reading whose words say less (`unread`) gives the merged flag its words
      const form = seen.form ?? f.form;
      // what else the first raise holds (the account a flag rests on) stays
      const { month: _month, amount: _amount, form: _form, ...rest } = seen;
      byCode.set(key, { ...rest, ...(month === undefined ? {} : { month }), ...(amount === undefined ? {} : { amount }), ...(form === undefined ? {} : { form }) });
    }
  }
  return [...byCode.values()];
}

/** The labels of every reading's result, one per rule in the order they first appear, each the strongest any reading gives it. */
export function mergedLabels(results: readonly { readonly labels?: readonly Label[] }[]): readonly Label[] {
  const byRule = new Map<string, Label>();
  for (const r of results) {
    for (const l of r.labels ?? []) {
      const seen = byRule.get(l.ruleId);
      if (!seen || labelWeight[l.code] > labelWeight[seen.code]) byRule.set(l.ruleId, l);
    }
  }
  return [...byRule.values()];
}

/**
 * The rules every reading's result read, one per id in the order they first appear, each with the figures any reading read of it and its
 * uses merged by part and fee line (a use changed if it changed in any reading, with the figures of each): a label
 * taken from another reading never names a rule missing from `rules`, which the dimension checklist reads. The labels that may name a rule
 * no reading read are those of a tax-index case, whose rule may be open: the `cautious` label a split adds (`SplitPolicy`) and the `reading`
 * label of the site's own reading (`RuleBook.taxIndex`).
 */
export function mergedRules(results: readonly { readonly rules?: readonly UsedRule[] }[]): readonly UsedRule[] {
  const byId = new Map<string, UsedRuleDraft>();
  for (const r of results) {
    for (const u of r.rules ?? []) {
      const seen = byId.get(u.id);
      if (!seen) {
        byId.set(u.id, { ...u, figures: [...u.figures], uses: u.uses.map((x) => ({ ...x, figures: [...x.figures] })) });
        continue;
      }
      for (const f of u.figures) if (!seen.figures.some((g) => g.name === f.name)) seen.figures.push(f);
      for (const x of u.uses) {
        const same = seen.uses.find((y) => y.part === x.part && y.line === x.line);
        if (!same) seen.uses.push({ ...x, figures: [...x.figures] });
        else {
          same.changed ||= x.changed;
          for (const name of x.figures) if (!same.figures.includes(name)) same.figures.push(name);
        }
      }
    }
  }
  return [...byId.values()];
}

/**
 * A run evaluated under every reading of each open question it meets. The run is first made with the readings `ctx` already holds; when
 * the resolver meets a question it holds no reading for, the run is made again under each of that question's readings (and so on for a
 * question met inside those). The question's `onSplit` says whether the readings agree and what a split does (`SplitPolicy`): `stop`
 * compares every output (`sameResult` by `fields`, the result type's declaration) and, where they split, makes the run with the question
 * stopping it (`BlockedError` with the rule and the question), which its ledger lists or stops as for any open rule; `cautious` compares
 * the outcome and the value, and where they split lets the result that leaves the holder less stand, whole, with a `cautious` label on the
 * case's rule, or the reading that stopped where the outcomes differ (`cautiousAcross`). Where they agree, the first reading's result stands
 * with the flags, labels and rules of every reading merged (`mergedFlags`, `mergedLabels`, `mergedRules`), flagged with the question.
 */
export function acrossReadings<R extends { readonly flags: readonly Flag[]; readonly labels?: readonly Label[]; readonly rules?: readonly UsedRule[]; readonly profileUsed?: readonly ProfileInput[]; readonly outcome: Outcome }>(ctx: RunContext, run: (ctx: RunContext) => R, fields: ResultFields<R>): R {
  /**
   * What a split between the readings of the case `e` met does, decided before they are explored: under `stop`, a split makes the run with
   * the question stopping it; under `cautious`, the reading that leaves the holder less stands (`cautiousAcross`). Each gives null where the
   * readings agree. A cautious tax-index case met for a fund the site knows is a broken invariant: such a fund takes the site's reading
   * (`RuleBook.taxIndex`), and its label would have no `notKnown` to say; A-11's two ends are met by any fund, and their label says the ends;
   * the denomination case is met by every fund it covers, and its label says whether the law alone is open or the fund's documents too.
   */
  const splitOf = (e: OpenReadingError, chosen: ReadingChoice): ((results: readonly R[], first: R) => R | null) => {
    const q = e.open.question;
    switch (e.open.onSplit) {
      case "stop":
        return (results, first) => (results.every((r) => sameResult(r, first, fields)) ? null : explore({ ...chosen, [q]: null }));
      case "cautious": {
        const labels = e.open.readings.map((r) => cautiousLabelOf(e, r.id));
        return (results) => cautiousAcross(results, fields, labels);
      }
      default:
        return assertNever(e.open.onSplit);
    }
  };
  const explore = (chosen: ReadingChoice): R => {
    try {
      return run({ ...ctx, readings: chosen });
    } catch (e) {
      if (!(e instanceof OpenReadingError) || e.open.question in chosen) throw e;
      const q = e.open.question;
      const split = splitOf(e, chosen);
      const results = e.open.readings.map((r) => explore({ ...chosen, [q]: r.id }));
      const [first] = results;
      if (!first) throw new Error(`${q} names no reading`);
      const stood = split(results, first);
      if (stood) return stood;
      // the readings agree; the caveats of every reading stand beside the result, with the question's own flag
      const code = agreementFlag(e.open);
      const flags = mergedFlags([...results, { flags: code ? [{ code }] : [] }]);
      // what any reading rested on of the person's age and income stands too
      const profileUsed = first.profileUsed ? { profileUsed: (["age", "income"] as const).filter((x) => results.some((r) => r.profileUsed?.includes(x))) } : {};
      return { ...first, flags, ...(first.labels ? { labels: mergedLabels(results) } : {}), ...(first.rules ? { rules: mergedRules(results) } : {}), ...profileUsed };
    }
  };
  return explore(ctx.readings ?? {});
}

/**
 * The rule and method gap a run stopped on where no reading of its case exists (a figure linked every 1 January at a falling CPI, G-38),
 * caught by its ledger as for any open rule, or null.
 */
export function stoppedOnGap(r: { readonly outcome: Outcome }): { readonly ruleId: string; readonly gap: string } | null {
  const o = r.outcome;
  return o.code === "listed-not-ranked" && o.gap ? { ruleId: o.reason, gap: o.gap } : null;
}

/**
 * The rule a run's ledger listed it on before its exit tax, with the open question whose readings split it or the method gap where one
 * stopped it, or null: a run with no value after that tax to compare (F-118, not built). A wrapper locked at the horizon (B3, `untilMonth`)
 * is not stopped on a rule.
 */
export function stoppedOnRule(r: { readonly outcome: Outcome }): { readonly ruleId: string; readonly question?: string; readonly gap?: string } | null {
  const o = r.outcome;
  return o.code === "listed-not-ranked" && o.untilMonth === undefined ? { ruleId: o.reason, ...(o.question ? { question: o.question } : {}), ...(o.gap ? { gap: o.gap } : {}) } : null;
}

/** A run's end value after its exit tax, or the rule its ledger listed it on before that tax (`stoppedOnRule`). */
export type EndValue = { readonly kind: "settled"; readonly nominal: number; readonly real: number } | { readonly kind: "blocked"; readonly ruleId: string; readonly question?: string; readonly gap?: string };

/**
 * A run's end value, V_T and V_T / I_T (F-09, F-06), only where its exit tax is counted. A run listed before that tax on a rule keeps its
 * value before the tax in `nominal` and `real` and a zero `taxAtExit` (`unlessBlocked`); this gives the rule instead, so no page shows that
 * value as the end value.
 */
export function endValue(r: { readonly nominal: number; readonly real: number; readonly outcome: Outcome }): EndValue {
  const stopped = stoppedOnRule(r);
  return stopped ? { kind: "blocked", ...stopped } : { kind: "settled", nominal: r.nominal, real: r.real };
}

/** The rule and open question a run stopped on because the question's readings gave it different results, or null. */
export function stoppedOnQuestion(r: { readonly outcome: Outcome }): { readonly ruleId: string; readonly question: string } | null {
  const o = r.outcome;
  return o.code === "listed-not-ranked" && o.question ? { ruleId: o.reason, question: o.question } : null;
}
