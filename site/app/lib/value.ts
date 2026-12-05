// Value objects on the site: the schema's object plus what a page needs to show it (D7, D3, D10).
import { flagKey as engineFlagKey, flagOfKey, type Flag, type FlagForm, type FundStatement, type Label, type P05Input } from "@finance-tool/engine";
import type { ParameterRecord, RuleRecord, ValueObject, Working } from "@finance-tool/schema";
import type { RuleFigures } from "./rule-card-file";
import { amountShown, fmt, formatValue, numberShown, SHORT_IN_ROW } from "./format";
import { flagCard, flags, invest, numbers } from "../copy";
import type { DoubtKind } from "./reader-kind";

export type Strength = ValueObject["source"]["strength"];

/** A parameter's value object with the parameter marker the provenance sheet reads ("פרמטר של האתר"). */
export function asParameter(p: ParameterRecord, v: ValueObject): SiteValue {
  return { ...v, parameter: { rationale: p.rationale, rationaleHe: p.rationale_he ?? null, methodId: p.method_id } };
}

/** Why a value is stale, when it is: the date it was last known good, and its usual cadence where its record states one. */
export interface Staleness {
  since: string;
  cadence?: "daily" | "monthly" | "quarterly" | "yearly";
}

/** One cautious reading's doubt on a computed figure (`readingDoubtOf`): its words, its kind for the reader, and the rule of its case. */
export interface DoubtPart {
  kind: DoubtKind;
  words: string;
  /** What it does to the reader's money in one short sentence. */
  line: string;
  ruleId: string;
}

/**
 * An assumption a figure rests on (`SiteValue.caveat`): the method's id that states it, which of that id's assumptions it is where the id
 * states more than one (`form`: F-92's `lower` and `either`), and its one Hebrew sentence.
 */
/** Which of an id's assumptions a caveat states, where the id states more than one: F-92 (b)'s way an unprinted payback moves the cost. */
export type CaveatForm = "lower" | "either";

export interface Caveat {
  id: string;
  form?: CaveatForm;
  text: string;
  /** What it does to the reader's money in one short sentence. */
  line: string;
}

/**
 * What a figure's own price leaves out (`SiteValue.leftOut`): what it is (`id`, by which a place says it once), its words, and its `line`, as a
 * caveat's.
 */
export interface LeftOut {
  id: string;
  text: string;
  line: string;
}

export interface SiteValue extends ValueObject {
  /** Set by the loader when the value is older than its cadence (D3): shows the clock. */
  stale?: Staleness | null;
  /** The weakest strength among everything a computed value rests on (D10 labels travel). */
  weakest?: Strength;
  /**
   * D31: the name of the company whose own product this figure describes, set only where the figure is built for the row,
   * card or page that names that product. A company's figure about its own product is official in that context:
   * shown as sourced, with no "לפי החברה" caution.
   */
  own?: string;
  /**
   * A doubt about this very figure, in Hebrew: the record's own (a bank's `doubt_he`), or the site's cautious readings the figure rests on
   * (`readingDoubtOf`). A sourced figure shows on an amber tint with the caution icon, a computed one with its catch's mark, and its sheet says the doubt. It is the
   * value's own, so every place that shows the figure warns.
   */
  doubt?: string;
  /** The rules the doubt rests on, whose cards its sheet opens beside it: the rule of each case a cautious reading reads (TXF-04, ETF-95). */
  doubtRules?: string[];
  /**
   * A computed figure's doubt by its cautious readings (`readingDoubtOf`), each in its words with its kind for the reader and its rule, so
   * its catch's sheet heads each with its kind's chip; `doubt` and `doubtRules` are their words and rules together.
   */
  doubtParts?: readonly DoubtPart[];
  /**
   * The inputs, by their key in `computed_from.inputs`, whose doubt a figure worked out from them carries (`differenceOf`): a doubt so
   * carried is theirs, so the figure shows no catch for it, each input showing its own where it stands; a sheet that says the doubt names
   * them, as it names the weak inputs ("the fund's documents say…" left the reader to guess which fund it was about).
   */
  doubtFrom?: string[];
  /** For a site parameter: its rationale (copy 3.8). */
  /** A site parameter's (data/parameters): why the site chose it, and its method id, by which the parameters page shows it (`isShownParameter`). */
  parameter?: { rationale: string; rationaleHe?: string | null; methodId?: string };
  /** Rules a computed value read, with the strength the run recorded. */
  rulesUsed?: { id: string; strength: Strength }[];
  /**
   * A fund's own statements a computed value rests on (`FundStatement`: the tax index its annex states, D84; the document naming it a
   * foreign-investment fund, D119): they count in its strength, and the sheet its catch's mark opens names each as the fund's, with its
   * document (provenance-sheets `Statements`).
   */
  statements?: readonly FundStatement[];
  /**
   * Engine labels on the run ("secondary-source", "reading": a rule applied as an inference, e.g. TXK-07 when the CPI fell; "cautious": the
   * site's cautious reading of an open case, which makes the figure's doubt), and the site's own cautious reading of where a fund whose
   * exchange is not known is bought (`ExchangeLabel`), which makes the figure's doubt as well.
   */
  labels?: SiteLabel[];
  /**
   * Engine flags (G-IDs, open questions) that qualify the value, each by its key (the engine's `flagKey`): its code, and its wording where
   * that wording is a flag of its own (G-23's `tax`), so a figure carrying both of G-23's wordings carries two catches. The fields below
   * that hold something by flag are keyed the same way.
   */
  flags?: string[];
  /** The run month each flag first applies from, by its key, where the engine found one (`Flag.month`): a flag with none applies throughout. */
  flagMonths?: Record<string, number>;
  /**
   * Where each catch the figure carries comes from, by the catch's key (`catchKeysOf`): an account (`house:<id>`: its price list, its deal,
   * its kind of house) or a fund (`fund:<id>`: its record's figures, the site's reading of its tax, its statements, the run's flags on the
   * fund and the plan), `?` beside them where an input carried it with none said. A catch with none is kept wherever origins decide what
   * stays (`sharedOff`, `onlyFrom`).
   */
  origins?: Readonly<Record<string, readonly string[]>>;
  /**
   * The places (`origins`) whose catches the figure was made to leave out (`onlyFrom`: what is left on a deal, which compares accounts on
   * one fund, leaves the fund's). A difference with it as a side leaves them out of the other side too (`sharedOff`): the side without
   * them does not set the two apart, it says them nowhere.
   */
  droppedFrom?: readonly string[];
  /**
   * The run's flags about the account's cost (BANK-35: from a date the cost can be lower) on a figure of what is left, which that cost
   * lowers: said with their words for what is left (copy `FlagWords`' `left`), the cost's direction turned. Never carried to a figure worked
   * out from it.
   */
  costFlags?: readonly string[];
  /**
   * The run's own figure each flag's words hold (`Flag.amount`, a `{amount}` in copy.ts), by its code, in today's shekels: for one run, the
   * largest it gives; for a sum of several runs' figures, the sum of each run's; none for any other figure of several runs (`flagRuns`).
   */
  flagAmounts?: Record<string, number>;
  /** The figure each flag's words hold by the run that raised it (`Flag.run`, "" for a flag with no run), the largest each run gives, by its code. */
  flagRuns?: Record<string, Record<string, number>>;
  /** The wording each flag's line takes, by its key, where an engine flag names one (`Flag.form`): any input's that names one gives it. */
  flagForms?: Record<string, FlagForm>;
  /**
   * A plain difference, sum or multiple of figures on the page (`differenceOf`, `sumOf`, `ratioOf`): it adds no rule of its own, so its sheet
   * names none, and it carries no catch (provenance `catchesOf`); each of its inputs opens its own rules, statements and warnings from its row.
   */
  plain?: boolean;
  /**
   * A line its sheet must always show beside the source, which the source's terms of use require (the ECB's attribution of its exchange
   * rates): never left out as a note can be. A calculated figure that carries one is no plain text: it draws as a sourced figure and opens
   * a sheet with its sources and this line (provenance `Num`, provenance-sheets `ObligedSheet`).
   */
  obligation?: string;
  /**
   * An assumption the figure's value rests on, in one Hebrew sentence, that the reader should know before trusting it (a variable rate taken
   * as it stands today): a catch of its own, which a calculated figure's caution "?" opens (provenance `catchesOf`). It is the figure's
   * own, never carried to a figure worked out from it. Not `notes`, which also holds working notes in English and a source's attribution.
   * `id` is the method's assumption, formula or rule it states (A-04, F-92, CAT-44), by which, with its `form`, a place that says it already leaves it out, whatever its words.
   */
  caveat?: Caveat;
  /**
   * What the figure leaves out, in one Hebrew sentence that opens with what that means for the reader's money (a fund bought abroad: the
   * charges of third parties and authorities): a catch of its own, what is not known, which its mark opens (provenance `catchesOf`). It is
   * the figure's own, never carried to a figure worked out from it.
   */
  leftOut?: LeftOut;
  /**
   * What the value is, in one line: under the figure in a sourced or entered figure's sheet and an obliged figure's, and the spoken name of a
   * calculated figure's caution "?", whose sheet heads with the figure alone and says only what is arguable about it.
   */
  about?: string;
  /** What the figure means, said first in a sourced figure's sheet, under the header (a definition at the sheet's end sat below the popover's edge); a computed figure's catch sheet says only its catches. */
  lead?: string;
  /** The figure was shown with its sign ("+0.37%"): the sheet's head shows it the same way. */
  signed?: boolean;
  /** The words after the figure in its sheet's head, where the row says them otherwise than the unit's word (a fund's gap over one year: "ב־2025", not "בשנה"). */
  unitText?: string;
  /**
   * The figure as its line writes it, where that is not the unit's own form: an amount abroad written before its currency's word
   * ("20,000", then "ליש״ט"), an age with a half ("59½"). Its sheet heads with it, so the head says what the line says.
   */
  written?: string;
  /** A fact of another country's product (the guides' note on other countries, D114): no Israeli rule stands behind it, so its sheet
   *  links to its own page only, never to the site's rules. */
  foreign?: boolean;
  /** The page's own words the figure rests on, verbatim (a fact read on a government's page abroad): its sheet shows them under the source. */
  quote?: string;
  /** For an entered value:the P-05 value it replaced, and the input key the reset button clears. */
  replaces?: SiteValue;
  resetKey?: string;
  /**
   * A field's value: the default a chart's field starts at, or what the reader typed in it (charts.md). It shows as
   * a plain number wherever it appears (the sentence that repeats it, a catch sheet's list of weak inputs): no site-parameter tag, no "you
   * entered" mark, nothing that opens. The field beside it is where it changes. Its record still traces to data/parameters.
   */
  field?: boolean;
}

/** A value as a field's own (`SiteValue.field`): the default a chart's field starts at, or what the reader typed in it. */
export function asField<T extends SiteValue>(v: T): T {
  return { ...v, field: true };
}

/** The unit of each P-05 input a reader can enter. */
export const p05Units: Record<P05Input, ValueObject["unit"]> = {
  amount_now: "nis",
  monthly_deposit: "nis_per_month",
  horizon_years: "years",
  "A-01": "pct_per_year",
  "A-02": "pct_per_year",
  cash_rate: "pct_per_year",
  annual_income: "nis",
};

/** A value's number, or null when it holds none (empty, text, a flag). */
export const numberOf = (v: { value: unknown } | null | undefined): number | null => (v && typeof v.value === "number" ? v.value : null);

const order: Record<Strength, number> = { primary: 0, research: 1, entered: 2, institution: 3, secondary: 4, open: 5 };

export function weaker(a: Strength | undefined, b: Strength | undefined): Strength | undefined {
  if (!a) return b;
  if (!b) return a;
  return order[a] >= order[b] ? a : b;
}

/**
 * The strength a number is labelled with: its own source, or the weakest thing a computation rests on. A computed value with no `weakest`
 * takes its own source's strength, never a strength it was not given.
 */
export function strengthOf(v: SiteValue): Strength {
  return v.state === "computed" ? (v.weakest ?? v.source.strength) : v.source.strength;
}

/** An empty value whose rule is open (D7 blocked, D10): no rule covers it, so the site shows the open question, never a figure or "unknown". */
export function isOpenValue(v: SiteValue): boolean {
  return v.value === null && v.state === "sourced" && v.source.strength === "open";
}

/** Whether a figure carries the caution flag (D7, D31): a secondary source, or a company's figure out of its own context. */
export function isWeak(v: SiteValue): boolean {
  const s = strengthOf(v);
  return s === "secondary" || (s === "institution" && !v.own);
}

/**
 * D31: marks a company's figure as its own, for the code that builds a value for the row, card or page that names that
 * product or company. Only an institution-strength figure is touched; a figure with any other source is returned as it is.
 */
export function ownBy<T extends SiteValue | ValueObject>(v: T, company: string): T & { own?: string } {
  return v.source.strength === "institution" ? { ...v, own: company } : v;
}

/** `ownBy` over a map of figures, for the keys `pick` accepts (all of them without it). */
export function ownEach(values: Record<string, SiteValue>, company: string, pick: (key: string) => boolean = () => true): Record<string, SiteValue> {
  return Object.fromEntries(Object.entries(values).map(([k, v]) => [k, pick(k) ? ownBy(v, company) : v]));
}

/**
 * A site parameter's value (data/parameters), whose sheet tags it and shows the parameter's rationale: one the loader marked as a
 * parameter's (`asParameter`, `p05Value`), whatever its update rule, so a parameter that quotes a published figure (P-05's cash rate, the
 * Bank of Israel's) shows the assumption too; or one updated by the founder, which only a parameter is.
 */
export function isParameter(v: SiteValue): boolean {
  return v.state === "sourced" && (!!v.parameter || v.update_rule === "founder");
}


/** An entered value, in the shape saved state uses (data-schema §1). */
export function entered(value: number, unit: ValueObject["unit"], today: string, about?: string): SiteValue {
  return {
    value,
    unit,
    source: { url: "local", title: "הזנתם", publisher: "אתם", strength: "entered" },
    checked: today,
    effective_from: today,
    effective_to: null,
    update_rule: "founder",
    state: "entered",
    about,
  };
}

/**
 * F-65, ETF-95: the site's cautious reading of where a fund whose exchange is not known is bought: every account is priced on the exchange
 * that leaves the least, since no rule fixes where such a fund lists (`ruleId`, ETF-95). The site takes it over the engine's runs on the two
 * exchanges, not inside a run, so it is a label of its own beside the engine's (`Label`); it makes the figure's doubt as the engine's
 * `cautious` label does (`readingDoubtOf`), and travels with the run's labels to every figure worked out from the run. Each account is
 * priced on its own such exchange, so the reading is the account's (`account`, as an engine flag's `Flag.account`): it can set one account
 * apart from another. `chosen`: how the line the figure is read on was chosen (`LineChosen`), which its doubt's words follow.
 */
export interface ExchangeLabel {
  code: "unknown-exchange";
  ruleId: string;
  account: true;
  chosen: LineChosen;
}

/**
 * F-65: how the line a figure of a fund whose exchange or currency is not known is read on was chosen: the one that leaves the least of its
 * lines in the figure's own run (`least`), or the one the account prices it on at the plan's own A-03, read at another (`plan`: F-94's
 * bounds, F-95's points), where another of its lines can leave more or less than it does.
 */
export type LineChosen = "least" | "plan";

/** A label a figure on the site carries: the engine's (`Label`) or the site's own cautious reading of a fund's exchange (`ExchangeLabel`). */
export type SiteLabel = Label | ExchangeLabel;

/**
 * The doubt a figure carries for the labels it rests on, each cautious reading's words in order, with each case's rule beside them: the
 * engine's `cautious` label (method §13, `SplitPolicy` "cautious"), the site's cautious reading of an open case for a fund it does not know,
 * in the words for what it does not know of the fund (`notKnown`), for the tax inside a fund at two ends, both ends and why (`ends`), or a
 * typed fund's gap read at the net version of an index whose version was not said (`version`), or TXF OQ34's tax index of a fund bought in
 * another currency than its index's, by why the site holds no reading of its own: the law, the fund's documents, or the currency it is bought in (`denomination`);
 * and the site's cautious reading of a fund's exchange (`ExchangeLabel`); each with the kind for the reader its copy names beside its words
 * (`DoubtPart`). None for any other label, the site's own `reading` of an open tax index among them (D119), which its sheet tags. A cautious case with no
 * words is a broken invariant (a test holds the words to the cases).
 */
function readingDoubtOf(labels: readonly SiteLabel[] | undefined): Pick<SiteValue, "doubt" | "doubtRules" | "doubtParts"> {
  const doubts: DoubtPart[] = [];
  for (const l of labels ?? []) {
    if (l.code === "unknown-exchange") doubts.push({ ...words(invest.customEntries.exchangeUnknownDoubt[l.chosen]), ruleId: l.ruleId });
    if (l.code !== "cautious") continue;
    // a fund's gap whose index's version is not said, by its documents or by the person, read at the net version (method F-92 (d))
    if (l.version) {
      doubts.push({ ...words(numbers.gapVersionDoubt[l.gap]), ruleId: l.ruleId });
      continue;
    }
    // TXF OQ34 (method F-65): the law alone open, or the fund's documents too
    if (l.denomination) {
      doubts.push({ ...words(numbers.denominationDoubt[l.denomination][l.taken]), ruleId: l.ruleId });
      continue;
    }
    // A-11 at two ends (method F-107): both ends as its figure rounds them and why there are two, with the rule of the case beside them; a
    // region's with what a refused claim does to its high end
    if (l.ends) {
      const e = l.ends;
      const [low, high] = [fmt.pctNonZero(insideTaxPct(e.low)), fmt.pctNonZero(insideTaxPct(e.high))];
      const why = numbers.insideTaxDoubt[e.why];
      const text = e.why === "region" ? numbers.insideTaxDoubt.region.text(low, high, e.parts, e.refused) : numbers.insideTaxDoubt[e.why].text(low, high, e.parts);
      doubts.push({ kind: why.kind, words: text, line: why.line(e.parts), ruleId: l.ruleId });
      continue;
    }
    const doubt = numbers.readingDoubt[l.ruleId]?.[l.notKnown];
    if (!doubt) throw new Error(`the cautious reading of ${l.ruleId} has no doubt in words for ${l.notKnown} (copy.ts numbers.readingDoubt)`);
    doubts.push({ ...words(doubt), ruleId: l.ruleId });
  }
  if (doubts.length === 0) return {};
  const parts = doubts.filter((d, i) => doubts.findIndex((e) => e.words === d.words) === i);
  return { doubt: parts.map((d) => d.words).join(" "), doubtRules: [...new Set(doubts.map((d) => d.ruleId))], doubtParts: parts };
}

/** A doubt's copy (`{ kind, line, text }`) as a part's kind, words and line. */
const words = (d: { kind: DoubtKind; line: string; text: string }): Pick<DoubtPart, "kind" | "words" | "line"> => ({ kind: d.kind, words: d.text, line: d.line });

/** A-11 as its figure holds it and every page shows it: a fraction of the fund a year in percent, to the thousandth of a percent. */
export const insideTaxPct = (fraction: number): number => Math.round(fraction * 100 * 1000) / 1000;

/**
 * Whether a figure's sheet carries the tag of the site's own reading (`numbers.reading`): it does where the figure rests on a reading, except
 * on a plain difference or sum (`SiteValue.plain`) whose readings are all an input's: the tag stands in that input's own sheet, which its
 * row of the receipt opens, with the rule that is read. A reading of its own, which no input carries, keeps the tag.
 */
export function sheetReading(v: Pick<SiteValue, "labels" | "plain" | "computed_from">): boolean {
  return sheetReadings(v).length > 0;
}

/**
 * The readings (`reading` and `cautious` labels) a figure's sheet tags, by the rule each reads: as `sheetReading`, a plain difference or sum
 * keeps only those no input carries. A-11's two ends (a cautious label with `ends`) and a fund's index version not said (`version`) are
 * no reading of the site's: what they rest on is not known, which their doubt says, with its own kind and rule (`readingDoubtOf`).
 */
export function sheetReadings(v: Pick<SiteValue, "labels" | "plain" | "computed_from">): SiteLabel[] {
  const readings = (v.labels ?? []).filter((l) => l.code === "reading" || (l.code === "cautious" && !l.ends && !l.version));
  if (!v.plain) return readings;
  const key = (l: SiteLabel) => `${l.code} ${l.ruleId}`;
  const carried = new Set(Object.values((v.computed_from?.inputs ?? {}) as Record<string, SiteValue>).flatMap((x) => (x.labels ?? []).map(key)));
  return readings.filter((l) => !carried.has(key(l)));
}

/**
 * The flags a figure's sheet says, each by the code of the card that says it (`flagCard`), once, less a card said elsewhere or kept
 * (`FlagPlace`): every flag it carries, except on a plain
 * difference or sum (`SiteValue.plain`), whose sheet leaves out a card one of its inputs already says: each row of its receipt is that
 * input's own figure and opens its sheet, where the flag stands in full. A flag of its own, which no input carries, stays.
 */
export function sheetFlags(v: Pick<SiteValue, "flags" | "plain" | "computed_from">): string[] {
  const cards = [...new Set((v.flags ?? []).map(cardKey))].filter((key) => flags[flagOfKey(key).code]?.said === undefined);
  if (!v.plain) return cards;
  const carried = new Set(Object.values((v.computed_from?.inputs ?? {}) as Record<string, SiteValue>).flatMap((x) => (x.flags ?? []).map(cardKey)));
  return cards.filter((key) => !carried.has(key));
}

/** A flag's key (`SiteValue.flags`) with the code of the card that says it (`flagCard`) in place of its own, its wording kept. */
function cardKey(key: string): string {
  const { code, form } = flagOfKey(key);
  return engineFlagKey({ code: flagCard(code), ...(form ? { form } : {}) });
}

/** The sentences a figure's step-by-step explanation says for the flags it carries that are said there (`FlagPlace` "steps"), each once. */
export function stepSentences(v: Pick<SiteValue, "flags">): string[] {
  return [...new Set((v.flags ?? []).map((key) => flagCard(flagOfKey(key).code)).flatMap((code) => (flags[code]?.said === "steps" && flags[code]?.step ? [flags[code].step] : [])))];
}

/**
 * The rules a computed figure rests on, for the step-by-step explanation of a page's main result: those its runs read, with the strength they recorded, then each rule it carries the site's own
 * `reading` of and did not read (no strength): an open rule whose open tax index the site reads for the fund (TXF-04, D119), which gives
 * the run nothing to read, so its card is where it is said why. A plain difference or sum names none (`SiteValue.plain`).
 */
export function sheetRules(v: Pick<SiteValue, "rulesUsed" | "labels" | "plain">): { id: string; strength: Strength | null }[] {
  // a plain difference or sum names none: each of its rows opens its input's own rules
  if (v.plain) return [];
  const read = v.rulesUsed ?? [];
  const readIds = new Set(read.map((r) => r.id));
  const unread = [...new Set((v.labels ?? []).filter((l) => l.code === "reading" && !readIds.has(l.ruleId)).map((l) => l.ruleId))];
  return [...read, ...unread.map((id) => ({ id, strength: null }))];
}

/**
 * What a computed figure carries of the inputs it rests on beside its own options:
 * - each input's `reading` labels, the site's own reading of a rule (an open tax index's among them, D119), with that rule as the input
 *   recorded it, and each input's fund statements, so a figure worked out from a figure on a reading tags the reading and names the fund's
 *   document as that figure does; a cautious label, the engine's or the site's (`SiteLabel`), is not carried, the doubt it makes is;
 * - the stalest input's staleness (the earliest `since`);
 * - every input's flags, each with the earliest month any input gives it.
 * A cost before the exit tax carries none of an open tax index's, since its inputs wear none (invest.ts `beforeExitTax`). Carried rules and
 * statements leave the strength alone: each input's own strength already counts them.
 */
function carriedFromInputs(inputs: Record<string, SiteValue>) {
  const labels: SiteLabel[] = [];
  const rules: { id: string; strength: Strength }[] = [];
  const statements: FundStatement[] = [];
  let stale: Staleness | null = null;
  const flags: Flag[] = [];
  for (const input of Object.values(inputs)) {
    for (const l of input.labels ?? []) {
      if (l.code !== "reading") continue;
      labels.push(l);
      const rule = input.rulesUsed?.find((r) => r.id === l.ruleId);
      if (rule) rules.push(rule);
    }
    statements.push(...(input.statements ?? []));
    if (input.stale && (!stale || input.stale.since < stale.since)) stale = input.stale;
    for (const key of input.flags ?? []) {
      const { code } = flagOfKey(key);
      const month = {
        ...(input.flagMonths?.[key] !== undefined ? { month: input.flagMonths[key] } : {}),
        ...(input.flagForms?.[key] !== undefined ? { form: input.flagForms[key] } : {}),
      };
      // an input whose figure holds no amount for the flag (a difference between two runs) passes none on
      const runs = input.flagAmounts?.[key] === undefined ? [] : Object.entries(input.flagRuns?.[key] ?? {});
      if (runs.length === 0) flags.push({ code, ...month });
      for (const [run, amount] of runs) flags.push({ code, ...month, amount, ...(run === "" ? {} : { run: Number(run) }) });
    }
  }
  return { labels, rules, statements, stale, flags };
}

/** `own` with each of `more` whose key it does not hold yet, in order; undefined where both are empty. */
function withMore<T>(own: readonly T[] | undefined, more: readonly T[], key: (x: T) => string): T[] | undefined {
  if (more.length === 0) return own ? [...own] : undefined;
  const byKey = new Map((own ?? []).map((x) => [key(x), x] as const));
  for (const x of more) if (!byKey.has(key(x))) byKey.set(key(x), x);
  return [...byKey.values()];
}

/** A flag as a figure takes it: an engine flag with the month it first applies from, or a code that applies throughout. */
export type FlagIn = string | Flag;

/**
 * Flags by key (the engine's `flagKey`: a wording that is a flag of its own, G-23's `tax`, apart from its code's own), each once, in order,
 * with the earliest month given for it and the largest figure its words hold from each run that raised it: the value's `flags`,
 * `flagMonths`, `flagRuns` and, where one run raised it, `flagAmounts` (`amountsOf`).
 */
function flagsOf(list: readonly FlagIn[]): Pick<SiteValue, "flags" | "flagMonths" | "flagAmounts" | "flagRuns" | "flagForms"> {
  const months = new Map<string, number | undefined>();
  const runs = new Map<string, Record<string, number>>();
  const forms: Record<string, FlagForm> = {};
  for (const f of list) {
    const { month, amount, run, form } = typeof f === "string" ? { month: undefined, amount: undefined, run: undefined, form: undefined } : f;
    const code = engineFlagKey(typeof f === "string" ? { code: f } : f);
    if (form !== undefined) forms[code] = form;
    if (amount !== undefined) {
      const byRun = runs.get(code) ?? {};
      const key = run === undefined ? "" : String(run);
      byRun[key] = Math.max(amount, byRun[key] ?? amount);
      runs.set(code, byRun);
    }
    const seen = months.get(code);
    // a flag given once with no month applies throughout, so no month is kept
    months.set(code, !months.has(code) ? month : seen === undefined || month === undefined ? undefined : Math.min(seen, month));
  }
  const flagMonths = Object.fromEntries([...months].filter((e): e is [string, number] => e[1] !== undefined));
  const flagRuns = Object.fromEntries(runs);
  return { flags: [...months.keys()], ...(Object.keys(flagMonths).length ? { flagMonths } : {}), ...(runs.size ? { flagRuns, ...amountsOf(flagRuns, "one") } : {}), ...(Object.keys(forms).length ? { flagForms: forms } : {}) };
}

/**
 * The figure each flag's words hold, from what each run gives (`flagRuns`): one run's own; where several runs raised it, their sum for a
 * figure that adds the runs (`sumOf`, "sum"), and none for any other, whose figure is no run's (a difference between two ways).
 */
function amountsOf(flagRuns: Record<string, Record<string, number>>, combine: "one" | "sum"): Pick<SiteValue, "flagAmounts"> {
  const out: Record<string, number> = {};
  for (const [code, byRun] of Object.entries(flagRuns)) {
    const each = Object.values(byRun);
    const [only, ...more] = each;
    if (only !== undefined && more.length === 0) out[code] = only;
    else if (combine === "sum") out[code] = each.reduce((t, n) => t + n, 0);
  }
  return Object.keys(out).length ? { flagAmounts: out } : {};
}

/** The options a computed value takes (`computed`). */
export interface ComputedOptions {
  today: string;
  /** The rules the figure's own calculation read, beside what its inputs already list: a rule an input lists is dropped here (`computed`). */
  rules?: { id: string; strength: Strength }[];
  statements?: readonly FundStatement[];
  flags?: readonly FlagIn[];
  labels?: SiteLabel[];
  /** For a figure with no value because a rule is open (`BlockedError`): that rule, the only one its sheet names. */
  blockedBy?: string;
  about?: string;
  notes?: string;
  /** An assumption the value rests on (`SiteValue.caveat`). */
  caveat?: Caveat;
  /**
   * Where the figure's own catches come from (`SiteValue.origins`): the fund its run holds, and the account it priced at, which a flag the
   * run marks as the account's (`Flag.account`) comes from.
   */
  origin?: CatchOrigin;
  lead?: string;
  signed?: boolean;
  unitText?: string;
  working?: Working;
}

/**
 * A computed value with the formula and the inputs it came from (architecture 3.4), carrying what the inputs it rests on carry
 * (`carriedFromInputs`). The rules it lists are its own options' less each rule a computed input already lists, whose row opens it there
 * (the reading rules it carries stay, with their labels). A value that is null lists no rule but the one that left it empty (`blockedBy`). A
 * label of a cautious reading among its own, the engine's or the site's (`SiteLabel`), makes its doubt (`readingDoubtOf`); an input's doubt
 * stays on that input, where its row opens it (a tally over the banks' rates is not tinted for one bank's doubt), except on a plain
 * difference or sum, which is its inputs and nothing else (`plain`). `working` says how the calculation is written out step by step
 * (`Working`, lib/working.ts), where the value is exactly that.
 */
export function computed(value: number | null, unit: ValueObject["unit"], formula: string, inputs: Record<string, SiteValue>, options: ComputedOptions): SiteValue {
  const held = new Set(Object.values(inputs).flatMap((input) => (input.state === "computed" ? (input.rulesUsed ?? []).map((r) => r.id) : [])));
  const ownRules = options.rules?.filter((r) => !held.has(r.id));
  let weakest: Strength | undefined;
  for (const input of Object.values(inputs)) {
    // D31: a company's figure about its own product does not weaken what is computed from it
    const st = strengthOf(input);
    const own = st === "institution" && !!input.own;
    weakest = weaker(weakest, input.state === "entered" || own ? "primary" : st);
  }
  for (const r of ownRules ?? []) weakest = weaker(weakest, r.strength);
  for (const st of options.statements ?? []) weakest = weaker(weakest, st.source.strength);
  const carried = carriedFromInputs(inputs);
  const merged = {
    rules: value === null ? (options.blockedBy ? [{ id: options.blockedBy, strength: "open" as const }] : []) : withMore(ownRules, carried.rules, (r) => r.id),
    statements: withMore(options.statements, carried.statements, statementKey),
    labels: withMore(options.labels, carried.labels, (l) => `${l.code}|${l.ruleId}`),
  };
  const doubt = readingDoubtOf(options.labels);
  const flags = flagsOf([...(options.flags ?? []), ...carried.flags]);
  const origins = originsOf(options, doubt.doubtParts, inputs);
  return {
    value,
    unit,
    source: { url: `docs/method.md#${formula}`, title: formula, publisher: "מקור", strength: weakest ?? "primary" },
    checked: options.today,
    effective_from: null,
    effective_to: null,
    update_rule: "market",
    state: "computed",
    computed_from: { formula, inputs, ...(options.working ? { working: options.working } : {}) },
    weakest: weakest ?? "primary",
    rulesUsed: merged.rules,
    ...(merged.statements?.length ? { statements: merged.statements } : {}),
    ...(flags.flags?.length ? flags : {}),
    labels: merged.labels,
    ...doubt,
    ...(origins ? { origins } : {}),
    ...(carried.stale ? { stale: carried.stale } : {}),
    about: options.about,
    notes: options.notes,
    ...(options.caveat ? { caveat: options.caveat } : {}),
    ...(options.lead ? { lead: options.lead } : {}),
    ...(options.signed ? { signed: true } : {}),
    ...(options.unitText ? { unitText: options.unitText } : {}),
  };
}

/** The options of a plain difference or sum (`differenceOf`, `sumOf`): no rules and no statements of its own, which it never has. */
export type PlainOptions = Omit<ComputedOptions, "rules" | "statements"> & { unit?: ValueObject["unit"]; round?: (n: number) => number };

/**
 * A plain difference or sum: no rule and no statement of its own, even one an input carries on a reading, since each of its lines is that
 * input's own figure. Its labels, staleness and flags stay, and where its own options give it no
 * doubt, every input's doubt is its doubt (each one's words once, the rules of each, and which inputs carry it, `doubtFrom`), since it rests
 * on them alone; it carries no catch of its own (provenance `catchesOf`).
 */
function plain(v: SiteValue, inputs: Record<string, SiteValue>): SiteValue {
  const { rulesUsed: _rules, statements: _statements, ...rest } = v;
  const doubted = Object.entries(inputs).filter(([, x]) => x.doubt);
  if (v.doubt || doubted.length === 0) return { ...rest, plain: true };
  const rules = [...new Set(doubted.flatMap(([, x]) => x.doubtRules ?? []))];
  return { ...rest, plain: true, doubt: [...new Set(doubted.flatMap(([, x]) => (x.doubt ? [x.doubt] : [])))].join(" "), ...(rules.length ? { doubtRules: rules } : {}), doubtFrom: doubted.map(([name]) => name) };
}

/**
 * Whether the lines of a difference or a sum, each with its sign, come to the figure as the page writes each of them: only then is its
 * working a receipt (`Working`), whose lines a reader adds up. It has none where:
 * - a sum of figures with agorot, written in whole shekels each, misses its total by a shekel;
 * - a line or the total is a shekel figure a phone's row may write short ("0.76 מיליארד ₪", `SHORT_IN_ROW`), which no longer adds up as read;
 * - a line or the total is written in a form that does not read back as a number (`readsBack`: agorot per dollar, an amount in billions).
 */
function addsUp(lines: readonly (readonly [sign: 1 | -1, v: SiteValue])[], result: number, unit: ValueObject["unit"]): boolean {
  const all = [...lines.map(([, v]) => [v.value as number, v.unit, v.state, isParameter(v)] as const), [result, unit, "computed", false] as const];
  if (all.some(([n, u, st, param]) => Math.abs(n) >= SHORT_IN_ROW || !readsBack(n, u, st, param))) return false;
  const sum = lines.reduce((t, [sign, v]) => t + sign * numberShown(v.value as number, v.unit, v.state, isParameter(v)), 0);
  return Math.abs(sum - numberShown(result, unit, "computed")) < 1e-9;
}

/** Whether a figure's text, as the page writes it, reads back as a number written the same way (`numberShown` falls back to the raw value). */
function readsBack(v: number, unit: string, state: SiteValue["state"], parameter: boolean): boolean {
  const text = formatValue(v, unit, state, parameter);
  const digits = Number(text.replace(/[^\d.]/g, ""));
  return formatValue(text.includes("−") ? -digits : digits, unit, state, parameter) === text;
}

/**
 * A figure worked out from two others on the page, `a − b` (a gap between two ways, what a change adds): the value is computed here from
 * the two as the page writes them (`amountShown`: 10,768 ₪ less 8,203 ₪ is 2,565 ₪, whatever agorot each holds), and its inputs are the
 * two, so it cannot rest on what the page does not show. Null when either is not a number. `round`
 * shapes the result (its size alone). It is plain (`plain`): it carries the two's labels, doubt, staleness and flags as every computed
 * figure does (`computed`), and lists no rule. Its working is the difference it is (`Working` "difference"), where the two as written
 * come to it as written (`addsUp`), unless the options name a line of math it is (`working`). Two figures under one name (a list's row against
 * itself) are both kept, the second told apart by its order, and it shows no working, which would name one key for two lines.
 */
export function differenceOf(a: readonly [name: string, value: SiteValue], b: readonly [name: string, value: SiteValue], formula: string, options: PlainOptions): SiteValue {
  const [an, av] = a;
  const [bn, bv] = b;
  const same = an === bn;
  const bk = same ? `${bn} (2)` : bn;
  const n = typeof av.value === "number" && typeof bv.value === "number" ? amountShown(av.value, av.unit, av.state, isParameter(av)) - amountShown(bv.value, bv.unit, bv.state, isParameter(bv)) : null;
  const value = n === null ? null : (options.round ?? ((x: number) => x))(n);
  const unit = options.unit ?? av.unit;
  const shown = same ? undefined : (options.working ?? (value !== null && addsUp([[1, av], [-1, bv]], value, unit) ? ({ kind: "difference", from: an, less: bn } as const) : undefined));
  const inputs = { [an]: av, [bk]: bv };
  return sharedOff(plain(computed(value, unit, formula, inputs, { ...options, working: undefined, ...(shown ? { working: shown } : {}) }), inputs), inputs, av, bv);
}

/**
 * A difference between two options carries no catch both sides carry from the same place (`sharedKeys`): it does not set them apart, and a
 * fact the same for every option, which changes no choice, is for the step-by-step explanation alone (design.md). A catch only one side
 * carries, or both from different places (two funds' readings, two records' doubts in the same words), stays, and so does a doubt of the
 * difference's own. Nor does it carry a catch from a place either side was made to leave out (`droppedFrom`): what is left on a deal, which
 * leaves the fund's catches, less the house's figure on the same fund, keeps none of that fund's from the house's side.
 */
function sharedOff(v: SiteValue, inputs: Record<string, SiteValue>, a: SiteValue, b: SiteValue): SiteValue {
  const shared = sharedKeys(a, b);
  const dropped = new Set([...(a.droppedFrom ?? []), ...(b.droppedFrom ?? [])]);
  if (shared.size === 0 && dropped.size === 0) return v;
  // from a place a side left out: every origin said, and each one left out there
  const leftOutBy = (from: readonly string[] | undefined) => !!from?.length && !from.includes(UNSAID) && from.every((o) => dropped.has(o));
  // what it carries from its sides alone: a catch of its own, from elsewhere, stays
  const gone = new Set(catchKeysOf(v).filter((k) => !k.startsWith("doubt:") && ((shared.has(k) && sameOrigins(v.origins?.[k], a.origins?.[k])) || leftOutBy(v.origins?.[k]))));
  let out = withoutKeys(v, gone);
  // a doubt the difference carries from its sides (`plain`) is theirs less the parts both hold from the same place and those from a place a
  // side left out; its own stays
  if (v.doubtFrom) {
    const units = Object.entries(inputs).flatMap(([name, x]) => doubtUnits(x).filter((u) => !shared.has(u.key) && !leftOutBy(x.origins?.[u.key])).map((u) => ({ ...u, name })));
    const { doubt: _doubt, doubtRules: _rules, doubtFrom: _from, ...rest } = out;
    const rules = [...new Set(units.flatMap((u) => u.rules))];
    out = units.length === 0 ? rest : { ...rest, doubt: [...new Set(units.map((u) => u.words))].join(" "), ...(rules.length ? { doubtRules: rules } : {}), doubtFrom: [...new Set(units.map((u) => u.name))] };
  }
  return out;
}

/** Where a figure's own catches come from (`ComputedOptions.origin`): the fund its run holds, and the account it priced at. */
export interface CatchOrigin {
  fund: string;
  house?: string;
}

/** A catch's origin as `SiteValue.origins` holds it: a fund's, an account's. */
export const fundOrigin = (id: string): string => `fund:${id}`;
export const houseOrigin = (id: string): string => `house:${id}`;
/** What an input carried with no origin said, beside the origins others gave. */
const UNSAID = "?";

/** A doubt of a figure as one unit by its identity: a cautious reading's part by its kind and rule, a record's own doubt as a whole. */
function doubtUnits(v: SiteValue): { key: string; words: string; rules: readonly string[] }[] {
  if (v.doubtParts?.length) return v.doubtParts.map((p) => ({ key: `doubt:${p.kind}|${p.ruleId}`, words: p.words, rules: [p.ruleId] }));
  return v.doubt ? [{ key: `doubt:record|${(v.doubtRules ?? []).join(",")}`, words: v.doubt, rules: v.doubtRules ?? [] }] : [];
}

/** A flag by the card that says it (`flagCard`): two codes one card says are one catch, shared or dropped together. */
const flagKey = (code: string) => `flag:${flagCard(code)}`;
const labelKey = (l: SiteLabel) => `label:${l.code}|${l.ruleId}`;
const statementCatchKey = (st: FundStatement) => `statement:${statementKey(st)}`;

/** The key of each catch a figure carries, by its identity, never its words: flags by their card, labels by code and rule, statements, doubts. */
function catchKeysOf(v: SiteValue): string[] {
  return [...(v.flags ?? []).map(flagKey), ...(v.costFlags ?? []).map(flagKey), ...(v.labels ?? []).map(labelKey), ...(v.statements ?? []).map(statementCatchKey), ...doubtUnits(v).map((u) => u.key)];
}

/** Whether two origin lists name the same places, every one said. */
function sameOrigins(x: readonly string[] | undefined, y: readonly string[] | undefined): boolean {
  if (!x?.length || !y?.length || x.includes(UNSAID) || y.includes(UNSAID)) return false;
  const ys = new Set(y);
  return x.length === ys.size && x.every((o) => ys.has(o));
}

/**
 * The catches two figures both carry from the same places, by key: from the same fund, or from the same account (BANK-35 on two funds at
 * one bank, and the commissions its tax leaves out, G-20, read off the one price list, whose bounds on two funds differ by far less than
 * P-01). One each side carries from another account stays, even in the same words: each account's own moves the gap between them. A reading
 * of the exchange an account buys a fund on comes from the account and the fund together (`originsOf`), so it stays between two funds at one
 * account too.
 */
function sharedKeys(a: SiteValue, b: SiteValue): Set<string> {
  const inB = new Set(catchKeysOf(b));
  return new Set(catchKeysOf(a).filter((k) => inB.has(k) && sameOrigins(a.origins?.[k], b.origins?.[k])));
}

/**
 * The origins of a computed figure's catches: its own flags, labels, statements and doubt from `options.origin` (a flag the run marks as
 * the account's from the account), and what it carries from each input from that input's origins, `?` where the input says none.
 */
function originsOf(options: ComputedOptions, ownDoubt: readonly DoubtPart[] | undefined, inputs: Record<string, SiteValue>): Record<string, string[]> | undefined {
  const out = new Map<string, Set<string>>();
  const add = (key: string, origin: string) => {
    const set = out.get(key) ?? new Set<string>();
    set.add(origin);
    out.set(key, set);
  };
  const o = options.origin;
  if (o) {
    const fund = fundOrigin(o.fund);
    for (const f of options.flags ?? []) add(flagKey(typeof f === "string" ? f : engineFlagKey(f)), typeof f !== "string" && f.account && o.house ? houseOrigin(o.house) : fund);
    const house = o.house ? houseOrigin(o.house) : fund;
    // a label the account's own (`ExchangeLabel.account`: on which exchange this account buys this fund) comes from the account and the fund
    // together, and so does the doubt it makes, read off its rule: two funds at one account each keep theirs, as two accounts on one fund do
    const ofLabel = (l: SiteLabel): string[] => ("account" in l && l.account ? [house, fund] : [fund]);
    for (const l of options.labels ?? []) for (const x of ofLabel(l)) add(labelKey(l), x);
    for (const st of options.statements ?? []) add(statementCatchKey(st), fund);
    for (const p of ownDoubt ?? []) {
      const from = (options.labels ?? []).filter((l) => l.ruleId === p.ruleId).flatMap(ofLabel);
      for (const x of from.length ? from : [fund]) add(`doubt:${p.kind}|${p.ruleId}`, x);
    }
  }
  for (const input of Object.values(inputs)) {
    // what `carriedFromInputs` carries: its flags, its readings, its statements
    const keys = [...(input.flags ?? []).map(flagKey), ...(input.labels ?? []).filter((l) => l.code === "reading").map(labelKey), ...(input.statements ?? []).map(statementCatchKey)];
    for (const k of keys) {
      const from = input.origins?.[k];
      if (from?.length) for (const x of from) add(k, x);
      else add(k, UNSAID);
    }
  }
  // a key no one said an origin of holds nothing to tell apart
  const said = [...out].filter(([, set]) => [...set].some((x) => x !== UNSAID));
  return said.length ? Object.fromEntries(said.map(([k, set]) => [k, [...set]])) : undefined;
}

/** `v` with every catch it carries and no origin said for given `origin` (`SiteValue.origins`): a figure read from one fund's or account's records. */
export function withOrigin(v: SiteValue, origin: string): SiteValue {
  const keys = catchKeysOf(v).filter((k) => !v.origins?.[k]?.length);
  if (keys.length === 0) return v;
  return { ...v, origins: { ...v.origins, ...Object.fromEntries(keys.map((k) => [k, [origin]])) } };
}

/**
 * `v` with only the catches that come from a place `keep` keeps, or from no place said (`SiteValue.origins`): a figure that compares accounts
 * on one fund keeps what comes from its account and leaves what comes from the fund, the same for every account there.
 */
export function onlyFrom(v: SiteValue, keep: (origin: string) => boolean): SiteValue {
  const gone = new Set(catchKeysOf(v).filter((k) => {
    const from = v.origins?.[k];
    return !!from?.length && !from.includes(UNSAID) && !from.some(keep);
  }));
  const dropped = new Set([...(v.droppedFrom ?? []), ...Object.values(v.origins ?? {}).flat().filter((o) => o !== UNSAID && !keep(o))]);
  const out = withoutKeys(v, gone);
  return dropped.size ? { ...out, droppedFrom: [...dropped] } : out;
}

/** `v` without the catches of the keys in `gone`, a doubt of its own kept in the parts left. */
function withoutKeys(v: SiteValue, gone: ReadonlySet<string>): SiteValue {
  if (gone.size === 0) return v;
  const { flags, flagMonths, flagAmounts, flagRuns, flagForms, costFlags, labels, statements, doubt, doubtRules, doubtParts, origins, ...rest } = v;
  const keptFlags = (flags ?? []).filter((c) => !gone.has(flagKey(c)));
  const keptCost = (costFlags ?? []).filter((c) => !gone.has(flagKey(c)));
  // what a flag's words hold and how they read go with the flag
  const ofKept = <T,>(byCode: Record<string, T> | undefined) => Object.entries(byCode ?? {}).filter(([c]) => keptFlags.includes(c));
  const months = ofKept(flagMonths);
  const amounts = ofKept(flagAmounts);
  const runs = ofKept(flagRuns);
  const forms = ofKept(flagForms);
  const keptLabels = labels?.filter((l) => !gone.has(labelKey(l)));
  const keptStatements = (statements ?? []).filter((st) => !gone.has(statementCatchKey(st)));
  const keptOrigins = Object.entries(origins ?? {}).filter(([k]) => !gone.has(k));
  // a doubt of reading parts keeps the parts left; a record's own doubt is one
  const parts = doubtParts?.filter((p) => !gone.has(`doubt:${p.kind}|${p.ruleId}`));
  const ownDoubt = doubtParts?.length
    ? parts?.length
      ? { doubt: parts.map((p) => p.words).join(" "), doubtRules: [...new Set(parts.map((p) => p.ruleId))], doubtParts: parts }
      : {}
    : doubt && !gone.has(`doubt:record|${(doubtRules ?? []).join(",")}`)
      ? { doubt, ...(doubtRules ? { doubtRules } : {}) }
      : {};
  return {
    ...rest,
    ...(keptFlags.length ? { flags: keptFlags } : {}),
    ...(months.length ? { flagMonths: Object.fromEntries(months) } : {}),
    ...(amounts.length ? { flagAmounts: Object.fromEntries(amounts) } : {}),
    ...(runs.length ? { flagRuns: Object.fromEntries(runs) } : {}),
    ...(forms.length ? { flagForms: Object.fromEntries(forms) } : {}),
    ...(keptCost.length ? { costFlags: keptCost } : {}),
    ...(keptLabels ? { labels: keptLabels } : {}),
    ...(keptStatements.length ? { statements: keptStatements } : {}),
    ...ownDoubt,
    ...(keptOrigins.length ? { origins: Object.fromEntries(keptOrigins) } : {}),
  };
}

/** What a figure says of its catches beyond its number (`withCatchesOf`): each field a catch's mark or sheet reads. */
const CATCH_FIELDS = ["weakest", "rulesUsed", "statements", "labels", "doubt", "doubtRules", "doubtParts", "doubtFrom", "stale", "flags", "flagMonths", "costFlags", "origins", "droppedFrom", "caveat", "leftOut"] as const satisfies readonly (keyof SiteValue)[];

/**
 * `v`, its number, formula, inputs and working its own, with what it says of its catches taken from `from` alone (its strength, the rules it
 * read, statements, labels, doubt, staleness, flags, caveat and what it leaves out): for a figure worked out from one figure and others that
 * add up many (an account line with its share of the account's fees, F-91), whose catches are that one figure's, each of the many saying
 * its own where it stands.
 */
export function withCatchesOf(v: SiteValue, from: SiteValue): SiteValue {
  const out: SiteValue = { ...v, source: { ...v.source, strength: from.weakest ?? strengthOf(from) } };
  for (const k of CATCH_FIELDS) delete out[k];
  for (const k of CATCH_FIELDS) if (from[k] !== undefined) Object.assign(out, { [k]: from[k] });
  return out;
}

/**
 * A figure with another number in its place (a line's whole shekels as a receipt writes them, which may differ from the figure's own rounding
 * by a shekel): its working, which comes to the figure's own number, is left off, and its formula and inputs stay.
 */
export function restated(v: SiteValue, value: number): SiteValue {
  return v.computed_from ? { ...v, value, computed_from: { formula: v.computed_from.formula, inputs: v.computed_from.inputs } } : { ...v, value };
}

/**
 * A fund statement's identity on a page: the term it states, its document and the page there (a stated index's own page; the address of a
 * document naming the fund a foreign-investment fund carries its page), so one statement is carried and listed once.
 */
export function statementKey(st: FundStatement): string {
  return `${st.term}|${st.source.url}|${st.term === "tax-index" ? st.page : ""}`;
}

/**
 * A figure that adds up others on the page (a cost of several lines, a total of parts): the same as `differenceOf`, for a sum, whose
 * working is one (`Working` "sum") where its parts as written come to it as written (`addsUp`). Null when any part is not a number.
 */
export function sumOf(parts: Record<string, SiteValue>, formula: string, options: PlainOptions): SiteValue {
  const list = Object.values(parts);
  const n = list.length > 0 && list.every((p) => typeof p.value === "number") ? list.reduce((t, p) => t + (p.value as number), 0) : null;
  const value = n === null ? null : (options.round ?? ((x: number) => x))(n);
  const unit = options.unit ?? list[0]?.unit ?? "nis";
  const shown = options.working ?? (value !== null && addsUp(list.map((p) => [1, p] as const), value, unit) ? ({ kind: "sum", parts: Object.keys(parts) } as const) : undefined);
  const v = plain(computed(value, unit, formula, parts, { ...options, ...(shown ? { working: shown } : {}) }), parts);
  if (!v.flagRuns) return v;
  // a sum of several runs' figures holds what each run's flag says of its own (`amountsOf`)
  const { flagAmounts: _one, ...rest } = v;
  return { ...rest, ...amountsOf(v.flagRuns, "sum") };
}

/**
 * A figure that is one figure on the page divided by another (a multiple, "פי 0.9 ממה שהופקד"): the same as `differenceOf`, for a ratio
 * of the two as they are, in the unit `count` unless the options name another. Null when either is not a number or the second is zero.
 */
export function ratioOf(a: readonly [name: string, value: SiteValue], b: readonly [name: string, value: SiteValue], formula: string, options: PlainOptions): SiteValue {
  const [an, av] = a;
  const [bn, bv] = b;
  const n = typeof av.value === "number" && typeof bv.value === "number" && bv.value !== 0 ? av.value / bv.value : null;
  const value = n === null ? null : (options.round ?? ((x: number) => x))(n);
  return plain(computed(value, options.unit ?? "count", formula, { [an]: av, [bn]: bv }, options), { [an]: av, [bn]: bv });
}

/**
 * The one calendar year an amount is for, so a yearly amount never reads as always true: the year it covers (1 January to 31 December of
 * the same year), else its tax year, else the year an amount indexed each 1 January took effect (`cpi-linked 1 jan` from 1.1.2026 is
 * 2026's); none for an amount not tied to a year.
 */
export function figureYear(v: Pick<ValueObject, "effective_from" | "effective_to" | "tax_year" | "update_rule">): string | null {
  const f = v.effective_from;
  const t = v.effective_to;
  if (f && t && f.slice(0, 4) === t.slice(0, 4) && f.slice(5) === "01-01" && t.slice(5) === "12-31") return f.slice(0, 4);
  if (v.tax_year) return String(v.tax_year);
  if (v.update_rule === "cpi-linked 1 jan" && f && f.slice(5) === "01-01" && !t) return f.slice(0, 4);
  return null;
}

/**
 * The tax year of a figure set by year that `year` reads, whatever order the record lists them in: that year's own, else the latest
 * before it, else the latest of all. The one pick a rule's figure by name (`ruleFigure`) and a row of a rule's card (`figureRows`) share.
 */
export function pickTaxYear(years: readonly string[], year: number): string | undefined {
  const sorted = [...years].sort();
  return sorted.includes(String(year)) ? String(year) : (sorted.filter((y) => Number(y) <= year).pop() ?? sorted.at(-1));
}

/**
 * A figure out of a rule record, carrying the rule's strength and re-check date, and what it is in the rule's own words
 * (`figure_names_he`), with its year for a figure set by tax year. "name@2027" is a figure set by tax year, for that year (null when the
 * record sets none for it): prose that says a rise the law already sets reads each later year's figure.
 */
export function ruleFigure(rule: RuleFigures, name: string, today: string): SiteValue | null {
  const [base, year] = name.split("@") as [string, string | undefined];
  const f = rule.figures?.[base];
  if (!f || Array.isArray(f)) return null;
  if (year !== undefined && !("by_tax_year" in f)) return null;
  let taxYear: string | null = null;
  if ("by_tax_year" in f) {
    taxYear = year ?? pickTaxYear(Object.keys(f.by_tax_year), Number(today.slice(0, 4))) ?? null;
  }
  const v = "by_tax_year" in f ? (taxYear === null ? undefined : f.by_tax_year[taxYear]) : f;
  if (!v) return null;
  const stale = figureStale(rule, v.update_rule, today);
  const he = rule.figure_names_he?.[base];
  return { ...v, stale, rule_ids: v.rule_ids ?? [rule.id], ...(he ? { about: taxYear ? `${he} ${taxYear}` : he } : {}) };
}

/**
 * How often a rule's figure is set again, where its update rule says: a figure updated each 1 January by the CPI, one that follows the
 * average wage (TXP-11's ceiling is set again at the start of each year), or one set anew each year, is yearly. A figure a text fixes, a company sets, the market moves or the site chose states no cadence.
 */
function figureCadence(updateRule: string): Staleness["cadence"] {
  return updateRule === "cpi-linked 1 jan" || updateRule === "average-wage-linked" || updateRule === "set yearly" ? "yearly" : undefined;
}

/** A rule's figure is stale once the rule's re-check date has passed: since the day the rule was read, with the figure's cadence where it states one. */
export function figureStale(rule: Pick<RuleRecord, "checked" | "recheck_date">, updateRule: string, today: string): Staleness | null {
  if (!recheckStale(rule, today)) return null;
  const cadence = figureCadence(updateRule);
  return { since: rule.checked, ...(cadence ? { cadence } : {}) };
}

/** Whether a rule's re-check date has passed by `today` (YYYY-MM-DD); a rule with none never has. */
export function recheckStale(rule: { recheck_date?: string | null }, today: string): boolean {
  return !!rule.recheck_date && rule.recheck_date < today;
}

export function staleCma(reportPeriod: string, today: string): Staleness | null {
  // Flow 9 and product §6: the flag is for a refresh that failed, not for the regulator's publication lag. A month's figures
  // appear about three weeks after it ends (September's were on data.gov.il by 23 October), so the next period is due in the
  // month after next; the stored one counts as stale only once that month has passed without it (counting from
  // the first day of the month after next would flag current data for most of every month).
  const [y, m] = reportPeriod.split("-").map(Number) as [number, number];
  const limit = new Date(Date.UTC(y, m - 1 + 3, 1)).toISOString().slice(0, 10);
  return today >= limit ? { since: reportPeriod, cadence: "monthly" } : null;
}

/**
 * A CMA fee average belongs to a calendar year (CAT-36). The next year's average arrives with the January rows of the
 * year after it, which carry the same publication lag as any month (`staleCma`), so the average is stale once those
 * rows are overdue: from 1 March two years after its own year (not 1 January, before they can exist).
 * `effectiveTo` is the fee's `effective_to` (YYYY-12-31), `today` is YYYY-MM-DD.
 */
export function staleCmaFee(effectiveTo: string | null, today: string): Staleness | null {
  if (!effectiveTo) return null;
  const feeYear = Number(effectiveTo.slice(0, 4));
  return staleCma(`${feeYear + 1}-12`, today) ? { since: effectiveTo, cadence: "yearly" } : null;
}

/** A CMA fee average (data-schema 3.13) as a site value: the file's value object plus the yearly stale rule. */
export function cmaFeeValue(v: ValueObject, today: string): SiteValue {
  return { ...v, stale: staleCmaFee(v.effective_to, today) };
}

/**
 * The day a sourced figure takes effect (its `effective_from`) as a value of its own, with the figure's source, so prose shows
 * the date through `Num` instead of typing it (BANK-35's two dates). `about` says what the date is. Null without a date.
 */
export function effectiveFromValue(v: SiteValue | null, about: string): SiteValue | null {
  if (!v?.effective_from) return null;
  return { ...v, value: v.effective_from, unit: "text", effective_to: null, about };
}

/** The calendar year a CMA fee average belongs to (its `effective_from`), or null. */
export function feeYear(v: Pick<ValueObject, "effective_from">): string | null {
  return v.effective_from ? v.effective_from.slice(0, 4) : null;
}

/**
 * A track list ships one fee pair per track; the source, dates and rule ids are the same for most of them, so
 * the list carries the value object once (`template`) and, per track, the number and its own note only.
 */
export interface CompactFee {
  value: number | null;
  /** Sent only when it differs from the template's note (a missing value, a negative one): "" for a row with no note under a template with one. */
  notes?: string;
  /** Sent only when they differ from the template's (an empty deposit fee that PF-06 explains). */
  rule_ids?: string[];
}

/** A row as the list ships it against its template: its number, and its note and rule ids where they are not the template's. */
export function compactFee(v: ValueObject, template: ValueObject): CompactFee {
  const out: CompactFee = { value: v.value as number | null };
  if ((v.notes ?? "") !== (template.notes ?? "")) out.notes = v.notes ?? "";
  if ((v.rule_ids ?? []).join() !== (template.rule_ids ?? []).join()) out.rule_ids = v.rule_ids ?? [];
  return out;
}

/** A shipped row back as its value: the template with the row's number, its own note ("" is none) and its own rule ids. */
export function expandFee(c: CompactFee, template: SiteValue): SiteValue {
  const { notes: _tplNotes, ...rest } = template;
  const notes = c.notes === undefined ? template.notes : c.notes;
  return { ...rest, value: c.value, ...(notes ? { notes } : {}), rule_ids: c.rule_ids ?? template.rule_ids };
}

/**
 * The row a list's template is taken from: the first with a number and no note where one exists (so few rows ship a note of their own),
 * else the first with a number, else the first.
 */
export function templateRow<T>(rows: readonly T[], value: (row: T) => Pick<ValueObject, "value" | "notes"> | null | undefined): T | undefined {
  const has = (r: T) => typeof value(r)?.value === "number";
  return rows.find((r) => has(r) && !value(r)?.notes) ?? rows.find(has) ?? rows[0];
}

/**
 * An empty deposit-fee average of a product type that may charge a fee from the balance only (PF-06): no fee, by rule, not a
 * gap. The pipeline names the rule on such a value (data-schema 3.13); calculations take 0 for it, and the page says "אין".
 */
export function depositFeeNoneByRule(v: Pick<ValueObject, "value" | "rule_ids">): boolean {
  return v.value === null && (v.rule_ids ?? []).includes("PF-06");
}

/** Fills "{year}" in a label with a fee's year; without a year the clause is left out. */
export function feeLabel(template: string, year: string | null): string {
  return year ? template.replace("{year}", year) : template.replace(/ בשנת \{year\}/, "").replace(/, \{year\}/, "").replace(" {year}", "");
}
