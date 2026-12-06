// A sentence's figure slots ("{ID:figure}", "{ID:figure.from}", answer-slots.ts) filled from the rule records a page holds: one reading
// for every place that shows such a sentence, drawn as figures in a sheet or a card (`SlottedText`) or written as plain text where a
// sentence is a string (a search text, a row's first sentence, a title, a citation), so the two never say different figures.
import { assertNever, type RuleRecord } from "@finance-tool/schema";
import type { FlagForm } from "@finance-tool/engine";
import { flags as flagCopy, provenance as copy } from "../copy";
import { formatValue, nisShown } from "./format";
import { parseAnswer } from "./answer-slots";
import type { RuleFigures } from "./rule-card-file";
import { figureStale, isParameter, pickTaxYear, ruleFigure, type SiteValue } from "./value";

/**
 * The records a slot may read and the day it is read on: a page's own rules, the records its cards point at, and the figures of the rules
 * it holds only the head of (`ProvenanceData` fits).
 */
export interface SlotSource {
  readonly rules: Readonly<Record<string, RuleRecord>>;
  readonly pointed?: Readonly<Record<string, RuleRecord>> | undefined;
  readonly figures?: Readonly<Record<string, RuleFigures>> | undefined;
  readonly today: string;
}

/** What a slot reads: the rule's figure with the word after a number that has no sign of its own; "from now" for a figure in force with no start date; nothing. */
export type SlotFill = { readonly kind: "figure"; readonly value: SiteValue; readonly unitWord: string | null } | { readonly kind: "from-now" } | { readonly kind: "missing" };

/** Units whose number carries no sign of its own: the unit's word follows it, in a slot as on the rule card. */
export const wordUnits: ReadonlySet<string> = new Set(["months", "years", "days", "business_days"]);

/** What a slot whose rule or figure the records lack prints in its place. */
export const missingSlot = "—";

/** The place in a flag's words for the run's own figure (`Flag.amount`), apart from the rule slots, whose `{ID:figure}` names a record. */
export const RUN_AMOUNT = "{amount}";

/** A flag's words in the wording the run gives it (`Flag.form`), else its own; undefined for a code with no line. */
export function flagLine(code: string, form: FlagForm | undefined): string | undefined {
  const line = flagCopy[code];
  return (form !== undefined ? line?.forms?.[form] : undefined) ?? line?.text;
}

/**
 * A flag's words with the run's own figure written in (`provenance.runAmount`), in shekels as a calculated figure shows them (`nisShown`);
 * where the figure holds none (a difference between two runs, `SiteValue.flagAmounts`), the words go on without it.
 */
export function withRunAmount(text: string, amount: number | undefined): string {
  return text.includes(RUN_AMOUNT) ? text.replace(RUN_AMOUNT, amount === undefined ? "" : copy.runAmount(nisShown(amount, "computed"))) : text;
}

/** The month a rule's figure takes effect, as a figure of its own with the figure's source ("{ID:figure.from}"), or null when it has no date. */
export function ruleFigureFrom(rule: RuleFigures, name: string, today: string): SiteValue | null {
  const v = ruleFigure(rule, name, today);
  return v?.effective_from ? { ...v, value: v.effective_from.slice(0, 7), unit: "text" } : null;
}

/** The rule ids a sentence's slots read, in order, each once. */
export function slotIds(text: string): readonly string[] {
  return [...new Set(parseAnswer(text).flatMap((p) => (p.kind === "slot" ? [p.id] : [])))];
}

/** One slot's figure, from the source's records. */
export function fillSlot(slot: { readonly id: string; readonly figure: string }, source: SlotSource): SlotFill {
  const rule = source.rules[slot.id] ?? source.pointed?.[slot.id] ?? source.figures?.[slot.id];
  if (!rule) return { kind: "missing" };
  const from = slot.figure.endsWith(".from");
  const name = from ? slot.figure.slice(0, -5) : slot.figure;
  const v = from ? ruleFigureFrom(rule, name, source.today) : ruleFigure(rule, name, source.today);
  // a figure in force with no start date holds from now: "מ{…from}" reads "מהיום"
  if (!v) return from && ruleFigure(rule, name, source.today) ? { kind: "from-now" } : { kind: "missing" };
  const word = (copy.unit as Record<string, string>)[v.unit];
  return { kind: "figure", value: v, unitWord: typeof v.value === "number" && word !== undefined && word !== "" && wordUnits.has(v.unit) ? word : null };
}

/** A figure as a sentence written as plain text shows it: what its figure on the page shows, then its unit's word. */
function figureText(fill: SlotFill): string {
  switch (fill.kind) {
    case "figure": {
      const v = fill.value;
      const shown = formatValue(v.value, v.unit, v.state, isParameter(v));
      return fill.unitWord !== null && fill.unitWord !== "" ? `${shown} ${fill.unitWord}` : shown;
    }
    case "from-now":
      return copy.fromNoDate;
    case "missing":
      return missingSlot;
    default:
      return assertNever(fill);
  }
}

/** A sentence with its slots written as the figures the page shows: for the places that read a sentence as a string. */
export function slotsAsText(text: string, source: SlotSource): string {
  return parseAnswer(text)
    .map((p) => (p.kind === "text" ? p.text : figureText(fillSlot(p, source))))
    .join("");
}

/** One row of a rule's figures (`figureRows`): a figure, a year of a figure set by tax year, or a bracket of a table. */
export interface FigureRow {
  /** The figure's key in the record's `figures` (`figure_names_he` names it). */
  readonly key: string;
  /** The row's own id: the key with its year or its bracket. */
  readonly id: string;
  /** The tax year of a figure set by year. */
  readonly year: string | null;
  /** The figure, with the rules it belongs to, what it is in the rule's words and whether it is stale. */
  readonly value: SiteValue;
  /** A bracket's bound: up to its edge, or above the edge before it (the top bracket, which has none of its own). */
  readonly bound?: { readonly kind: "up-to" | "above"; readonly value: SiteValue };
  /** The first row of a bracket table: it says how the edges are updated under the edge, and the rates under the rate. */
  readonly firstBracket?: boolean;
}

/**
 * Every figure of a rule's record as a row, in the record's order: by tax year (with `year`, only that year's, or the latest before it,
 * else the latest) and by bracket. A figure the record keeps for another rule (`rule_ids` without this one: TXH-09 stores TXH-10's three
 * years) is left out. Each figure carries its rules, its name in the rule's words and its staleness, so a card, the search's top match and
 * a slot draw it alike.
 */
export function figureRows(rule: RuleRecord, today: string, year?: number): readonly FigureRow[] {
  const own = (v: { readonly rule_ids?: readonly string[] | undefined }): boolean => !v.rule_ids?.length || v.rule_ids.includes(rule.id);
  const as = (v: SiteValue, key: string, taxYear: string | null): SiteValue => {
    const he = rule.figure_names_he?.[key];
    return { ...v, rule_ids: v.rule_ids ?? [rule.id], stale: figureStale(rule, v.update_rule, today), ...(he !== undefined && he !== "" ? { about: taxYear !== null && taxYear !== "" ? `${he} ${taxYear}` : he } : {}) };
  };
  const out: FigureRow[] = [];
  for (const [key, f] of Object.entries(rule.figures ?? {})) {
    if (Array.isArray(f)) {
      f.forEach((b, i) => {
        if (!own(b.rate)) return;
        const before = f[i - 1]?.up_to;
        const bound = b.up_to.value !== null ? { kind: "up-to" as const, value: as(b.up_to, key, null) } : before && before.value !== null ? { kind: "above" as const, value: as(before, key, null) } : undefined;
        out.push({ key, id: `${key}-${i}`, year: null, value: as(b.rate, key, null), ...(bound ? { bound } : {}), ...(i === 0 ? { firstBracket: true } : {}) });
      });
      continue;
    }
    if (!("by_tax_year" in f)) {
      if (own(f)) out.push({ key, id: key, year: null, value: as(f, key, null) });
      continue;
    }
    const years = Object.keys(f.by_tax_year);
    const picked = year === undefined ? years.sort() : [pickTaxYear(years, year)];
    for (const y of picked) {
      const v = y === undefined ? undefined : f.by_tax_year[y];
      if (y !== undefined && v && own(v)) out.push({ key, id: `${key}-${y}`, year: y, value: as(v, key, y) });
    }
  }
  return out;
}
