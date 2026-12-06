// What sets a bank's deposit apart, from its record, in the words every page uses for it (the deposits page and the bank page's tables):
// its exit points, its break, its renewal, the tax on its interest and its amount range, each from plain fields since the pages hold
// different records; and its kind (`variant`) as a label chip that opens its meaning. Pure: no React, no I/O.
import type { DepositTerms } from "@finance-tool/schema";
import { feeDeal, r4catalogue as copy } from "../copy";
import { countPhrase, fmt } from "./format";
import type { DepositLabelId, LabelIconKey, RuleLabel } from "./labels";
import { sourceHref } from "./sources";
import { defined } from "@finance-tool/schema";

/**
 * A deposit's exit points as its record holds them: whether there are any, the interval between them (`every_months`, as the bank prints
 * how often they come) and the months to the first one (`first_after_months`; null where the bank prints only how often they come, so the
 * first is not known and never taken to fall one interval after the start).
 */
export interface ExitPoints {
  readonly exists: boolean;
  readonly everyMonths: number | null;
  readonly firstMonths: number | null;
}

/** The record's `exit_points` as `ExitPoints`. */
export const exitPointsOf = (e: DepositTerms["exit_points"]): ExitPoints => ({ exists: e.exists, everyMonths: e.every_months, firstMonths: e.first_after_months ?? null });

/** The months to the first exit point where the words can say them: a whole number of months (a week, 0.25, has no words here yet). */
export const exitFirstOf = (e: ExitPoints): number | null => (e.firstMonths !== null && Number.isInteger(e.firstMonths) && e.firstMonths > 0 ? e.firstMonths : null);

/**
 * When a deposit's exit points come, in words, or null where the record does not say: "כל 3 חודשים" (the interval alone, or a first that
 * falls one interval after the start), "אחרי 6 חודשים, ואז כל 3 חודשים" (a later first, then the interval), "הראשונה אחרי 6 חודשים" (a first
 * with no interval). A bank that prints only how often they come is said in its own words, every so many months. Null too where the first
 * is a figure the words cannot say.
 */
export function exitTiming(e: ExitPoints): string | null {
  const first = exitFirstOf(e);
  // a first the words cannot say (a week, 0.25 of a month) leaves the timing unsaid: the interval alone would read as the whole of it
  if (e.firstMonths !== null && first === null) return null;
  const every = e.everyMonths;
  if (first !== null && every !== null && every !== 0 && !Number.isNaN(every)) return first === every ? `${copy.exits.every} ${fmt.months(every)}` : copy.exits.afterThen(fmt.months(first), fmt.months(every));
  if (first !== null) return copy.exits.firstAfter(fmt.months(first));
  return every !== null && every !== 0 && !Number.isNaN(every) ? `${copy.exits.every} ${fmt.months(every)}` : null;
}

/** A deposit's exit points in words: none, when they come, or some (the table prints exits with no fixed interval: daily after a week). */
export function exitWords(e: ExitPoints): string {
  if (!e.exists) return copy.exits.none;
  return exitTiming(e) ?? copy.exits.some;
}

/**
 * A deposit's exit points as part of its name on a sheet line, where the name repeats at the bank: "תחנת יציאה כל 3 חודשים", "תחנת יציאה
 * אחרי 6 חודשים ואז כל 3 חודשים" (no comma: the name is part of a comma-joined list), "תחנת יציאה ראשונה אחרי 6 חודשים", and "עם תחנות יציאה" where the record gives no timing the words can say.
 */
export function exitNameWords(e: ExitPoints): string {
  const timing = exitTiming(e);
  if (timing === null) return copy.depositKind.exitsSome;
  const first = exitFirstOf(e);
  if (first !== null && (e.everyMonths === null || e.everyMonths === 0 || Number.isNaN(e.everyMonths))) return copy.depositKind.exitFirstAfter(fmt.months(first));
  if (first !== null && e.everyMonths !== null && e.everyMonths !== 0 && !Number.isNaN(e.everyMonths) && first !== e.everyMonths) return copy.depositKind.exitAfterThen(fmt.months(first), fmt.months(e.everyMonths));
  return `${copy.depositKind.exits} ${timing}`;
}

/** A bank page's exit points: as `exitWords`, and where they exist with no timing in the record but the bank prints conditions, a pointer to them. */
export const exitsText = (e: ExitPoints, conditions: string | null): string => (e.exists && exitTiming(e) === null && conditions ? copy.exits.someCard : exitWords(e));

/** How a deposit may be broken before its end, as its record holds it (`break_terms.penalty`). */
export type BreakPenalty = keyof typeof copy.breakWord;

/** A deposit that cannot be broken but has exit points: its money comes out only at them, which every page says apart from a locked one. */
export const onlyAtExits = (penalty: BreakPenalty, hasExits: boolean): boolean => penalty === "not_allowed" && hasExits;

/**
 * A deposit's break in words, on the deposits page and the bank pages alike: a deposit that cannot be broken but has exit points says
 * where the money comes out ("אין אפשרות שבירה" alone read as locked beside its exits).
 */
export const breakText = (penalty: BreakPenalty, hasExits: boolean): string => (onlyAtExits(penalty, hasExits) ? copy.breakAtExits : copy.breakWord[penalty]);

/**
 * Whether a deposit renews by itself, in words: "כן", "לא", or, where the bank sets a number of renewals, "עד פעם אחת", "עד פעמיים", "עד 3
 * פעמים" (a count in words, copy.md 7.3: the copy's count of times, which also counts a deal's changes).
 */
export const renewText = (renews: boolean, maxRenewals: number | null): string =>
  !renews ? copy.autoRenewWord.no : maxRenewals !== null ? `${copy.autoRenewWord.upTo} ${countPhrase(maxRenewals, feeDeal.read.periods.months.count)}` : copy.autoRenewWord.yes;

/**
 * The tax on a deposit's interest, in words, from its record's tax bucket; undefined for an empty bucket, whose figure then says what it
 * is (an open rule, or unknown), never the record's "null".
 */
export const taxWord = (bucket: unknown): string | undefined => (bucket === "unlinked_15" ? copy.tax.unlinked : bucket === "linked_25" ? copy.tax.linked : undefined);

/**
 * Which words an amount range takes: `from` "מ־1,000 ₪" (no top, or `fromOnly`), `between` "1,000 עד 50,000 ₪" (the shekel sign once,
 * at the end; wording.md: a range with "עד"), `upTo` "עד 50,000 ₪" (no bottom), `none` "ללא מינימום". A bottom of zero is no bottom.
 * `fromOnly`: ranges that follow one another with no gap, each said by where it starts.
 */
export type AmountRangeForm = "from" | "between" | "upTo" | "none";
export function amountRangeForm(min: number | null, max: number | null, fromOnly = false): AmountRangeForm {
  const from = min !== null && min > 0;
  if (from) return fromOnly || max === null ? "from" : "between";
  return max !== null ? "upTo" : "none";
}

/** An amount range in plain words, for a control that holds no sourced figure (a chip); each figure as the bank's table prints it. */
export function amountRangeText(min: number | null, max: number | null, fromOnly = false, edges?: { readonly min_edge?: "excluded" | "unknown"; readonly max_edge?: "excluded" | "unknown" }): string {
  const form = amountRangeForm(min, max, fromOnly);
  // a bound the bank's table prints as not included says so, as `AmountRange` does (F-108)
  const above = edges?.min_edge === "excluded" ? `${copy.amount.above} ` : null;
  const out = edges?.max_edge === "excluded" ? ` ${copy.amount.notIncluded}` : "";
  if (form === "from") return above !== null && above !== "" ? `${above}${fmt.nis(defined(min, "min is there"))}` : `${copy.amount.from}${fmt.nis(defined(min, "min is there"))}`;
  if (form === "between") return `${above ?? ""}${fmt.number(defined(min, "min is there"))} ${copy.amount.to} ${fmt.nis(defined(max, "max is there"))}${out}`;
  if (form === "upTo") return `${copy.amount.to} ${fmt.nis(defined(max, "max is there"))}${out}`;
  return copy.amount.noMin;
}

/**
 * A deposit's or plan's period in words, by the unit its record holds: a weekly deposit is 7 days, never "7 חודשים". Null when the record
 * holds no number (a current account).
 */
export function termWords(term: { readonly value: unknown; readonly unit: string }): string | null {
  const v = term.value;
  if (typeof v !== "number") return null;
  if (term.unit === "days") return v === 1 ? copy.term.day : v === 2 ? copy.term.twoDays : `${fmt.number(v)} ${copy.term.days}`;
  if (term.unit === "years") return v === 1 ? copy.term.year : v === 2 ? copy.term.twoYears : `${fmt.number(v)} ${copy.term.years}`;
  return fmt.months(v);
}

/**
 * The rate a page shows for a deposit: the offered rate, or, where the bank's table prints no one offered rate (a rate for each period between
 * exit points), the one figure it prints beside it (`rate_effective`, the bank's own). The engine reads only the offered rate.
 */
export function shownRate(d: Pick<DepositTerms, "rate_offered" | "rate_effective">): DepositTerms["rate_offered"] {
  return typeof d.rate_offered.value !== "number" && d.rate_effective ? d.rate_effective : d.rate_offered;
}

/** The figure a deposit record's doubt is about (data-schema §3.7): the field `doubt_on` names, the rate where it names none. */
export type DoubtField = NonNullable<DepositTerms["doubt_on"]> | "rate";
export const doubtField = (d: Pick<DepositTerms, "doubt_on">): DoubtField => d.doubt_on ?? "rate";

/**
 * The record's doubt as the figure `on` carries it, to spread into that figure: `{ doubt }` when the record has a doubt about it, else
 * nothing. Every page puts a deposit's doubt on its figures by this alone, so one doubt never lands on two figures.
 */
export const doubtFor = (d: Pick<DepositTerms, "doubt_he" | "doubt_on">, on: DoubtField): { readonly doubt?: string } => (d.doubt_he !== undefined && d.doubt_he !== "" && doubtField(d) === on ? { doubt: d.doubt_he } : {});

/** The words of a note, for comparing two notes by what they say: Hebrew and Latin words and numbers, two characters or more, a maqaf a space. */
const noteWords = (text: string): ReadonlySet<string> => new Set(text.replace(/[־-]/g, " ").split(/[^\p{L}\p{N}.%]+/u).map((w) => w.replace(/^\.+|\.+$/g, "")).filter((w) => w.length >= 2));

/**
 * Whether a value's note says again what the record's doubt says, judged by what the two say: at least half the note's words are in the
 * doubt. Then the doubt, which the figure's sheet shows, is the one line the reader needs. A note that carries another limit ("הבנק כותב
 * שהריבית הזו היא ״לתקופה הראשונה״", "פותחים רק בסניף") shares few of the doubt's words and stays.
 */
export function restatesDoubt(note: string | null | undefined, doubt: string | null | undefined): boolean {
  if ((note === null || note === undefined || note === "") || (doubt === null || doubt === undefined || doubt === "")) return false;
  const said = noteWords(note);
  if (said.size === 0) return false;
  const inDoubt = noteWords(doubt);
  return [...said].filter((w) => inDoubt.has(w)).length / said.size >= 0.5;
}

/** A deposit's kind, from the schema: a new kind there fails the typecheck at `kinds` until it has a label. */
export type DepositVariant = NonNullable<DepositTerms["variant"]>[number];

const kinds: Record<DepositVariant, { readonly id: DepositLabelId; readonly icon: LabelIconKey; readonly rules: string[] }> = {
  campaign: { id: "deposit-campaign", icon: "megaphone", rules: [] },
  closed_system: { id: "deposit-closed-system", icon: "building", rules: ["BANK-21"] },
  new_customers: { id: "deposit-new-customers", icon: "userPlus", rules: [] },
  interest_during_term: { id: "deposit-interest-during-term", icon: "coins", rules: [] },
  best_of: { id: "deposit-best-of", icon: "scale", rules: ["BPN-09"] },
};

/** The rules a deposit's kinds cite, so a page that shows the label loads them (Discount's closed-system sheet had no BANK-21). */
export function depositKindRules(variant: readonly DepositVariant[] | undefined): string[] {
  return (variant ?? []).flatMap((v) => kinds[v].rules);
}

/**
 * The labels of a deposit's kinds, in the record's order. A rule the site does not hold is left out (`known`); the bank's own table,
 * where the record read the deposit, stands under the meaning, since the terms of a kind are each bank's own (D31).
 */
export function depositLabels(variant: readonly DepositVariant[] | undefined, known: ReadonlySet<string>, table?: { readonly url: string; readonly title: string }): readonly RuleLabel[] {
  return (variant ?? []).map((v) => {
    const k = kinds[v];
    const words = copy.kindLabels[k.id];
    return { id: k.id, text: words.text, explain: words.explain, icon: k.icon, tone: "neutral", family: "deposit", rests: { rules: k.rules.filter((r) => known.has(r)), ...(table ? { doc: { href: sourceHref(table), title: table.title }, docLead: copy.kindDoc } : {}) } };
  });
}

/**
 * The bank's own words in a record's working text: each quoted Hebrew passage of four words or more, as printed. The rest of the text is the
 * collector's English note and never reaches a page (the bank card's "הבנק כותב:" showed "Current account: money is available at
 * any time…", and a break sheet "(447 table column)"). Short quoted labels ("טבלת ריבית לווים") stay with the note they belong to.
 */
export function printedQuotes(text: string | null | undefined): string[] {
  if ((text === null || text === undefined || text === "")) return [];
  const out: string[] = [];
  for (const m of text.matchAll(/'([^']*[֐-׿][^']*)'/g)) {
    const q = defined(m[1], "m[1] is there").trim();
    if (q.split(/\s+/).length >= 4 && !out.includes(q)) out.push(q);
  }
  return out;
}

/** Those words as one line, each passage in Hebrew quotation marks. */
export const printedLine = (text: string | null | undefined): string => printedQuotes(text).map((q) => `״${q}״`).join(" ");

/**
 * The bank's own name for a deposit. A 447 table that prints the kind first, then "דגם: 5071/5 פדיום פריים 2-90 יום" (Leumi), names it
 * after the model number; elsewhere the first name the table prints is the bank's.
 */
export function ownName(names447: readonly string[], kind: string): string {
  for (const n of names447) {
    const rest = /^דגם:\s*[\d/]+\s*(.*)$/.exec(n)?.[1]?.trim();
    if (rest !== undefined && rest !== "") return rest;
  }
  return names447[0] ?? kind;
}

/**
 * A name as a page shows it: a bank's table read in visual order leaves a parenthesis mirrored ("(איתן-בשקלים בריבית קבועה (לשנה ויותר",
 * Massad's 835); one that opens the name and is never closed is put back at its end. The record keeps the name as read.
 */
export function shownName(name: string): string {
  const opens = (name.match(/\(/g) ?? []).length;
  const closes = (name.match(/\)/g) ?? []).length;
  if (name.startsWith("(") && closes === 0 && opens === 2) return `${name.slice(1)})`;
  return name;
}

/** A deposit's name on every page (the company page, the deposits page, the guide, the documents list): the bank's own, as shown. */
export const depositName = (d: Pick<DepositTerms, "names" | "type_447">): string => shownName(ownName(d.names["447"] ?? [], d.type_447));
