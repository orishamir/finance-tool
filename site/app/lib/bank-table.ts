// A bank's deposits or savings plans as one table on its company page: the records the bank prints under one name and terms, differing only by
// the amount deposited, stand as one row with a rate for each amount; rows stand under their kind (פיקדון יומי, שבועי…); what is true of every
// row is said once over the table. Pure: no React, no I/O.
import type { ProductRowData } from "../components/decoder/institutions/types";
import { numberOf, type SiteValue } from "./value";
import { dateSpan, type DateSpan } from "./date-span";
import { r4catalogue as copy } from "../copy";
import { onlyAtExits, termWords } from "./deposit-kind";
import { defined } from "@finance-tool/schema";

export interface TableRow {
  readonly key: string;
  /** The row's records, by amount from the smallest: one, or one per amount range. */
  readonly lines: readonly ProductRowData[];
}

export interface KindGroup {
  /** The kind as the bank's 447 table names it ("פיקדון שבועי"). */
  readonly kind: string;
  readonly rows: readonly TableRow[];
}


/** An amount range as one key: "1000-99999", "250000-"; a bound the table leaves out or leaves unknown (F-108) adds its mark: "1000-100000:/excluded". */
export const rangeKey = (p: ProductRowData): string => {
  const { min_edge, max_edge } = p.amountEdges;
  return `${numberOf(p.amountMin) ?? 0}-${numberOf(p.amountMax) ?? ""}${min_edge || max_edge ? `:${min_edge ?? ""}/${max_edge ?? ""}` : ""}`;
};

/** Everything about a record but its amount, its rate, its date and its doubt: two records that share it are one deposit at two amounts. */
const sameDeposit = (p: ProductRowData): string =>
  JSON.stringify([p.name, p.model, p.type447, p.term.value, p.term.unit, p.rateType, p.anchor, p.linkage, p.variant, p.breakTerms.penalty, p.breakTerms.quotes, p.exitPoints, p.autoRenew, p.conditions, p.currentAccount, p.alsoCalled]);

/** How many days a period is, roughly, to order kinds and rows from the shortest. */
const termDays = (p: ProductRowData): number => {
  const v = numberOf(p.term);
  if (v === null) return Infinity;
  return p.term.unit === "days" ? v : p.term.unit === "years" ? v * 365 : v * 30.4;
};

/**
 * The records as rows: those that differ only by amount are one row. Should two such records name the same amount (the bank prints a deposit
 * twice), they stay rows of their own, so no cell ever holds two rates.
 */
export function tableRows(products: readonly ProductRowData[]): readonly TableRow[] {
  const by = new Map<string, readonly ProductRowData[]>();
  for (const p of products) by.set(sameDeposit(p), [...(by.get(sameDeposit(p)) ?? []), p]);
  const out: TableRow[] = [];
  for (const list of by.values()) {
    const sorted = [...list].toSorted((a, b) => (numberOf(a.amountMin) ?? 0) - (numberOf(b.amountMin) ?? 0) || (a.id < b.id ? -1 : 1));
    if (new Set(sorted.map(rangeKey)).size < sorted.length) out.push(...sorted.map((p) => ({ key: p.id, lines: [p] })));
    else out.push({ key: defined(sorted[0], "sorted[0] is there").id, lines: sorted });
  }
  return out;
}

/** The rows under their kinds, kinds and rows from the shortest period, then by name. */
export function kindGroups(rows: readonly TableRow[]): readonly KindGroup[] {
  const by = new Map<string, readonly TableRow[]>();
  for (const r of rows) by.set(defined(r.lines[0], "r.lines[0] is there").type447, [...(by.get(defined(r.lines[0], "r.lines[0] is there").type447) ?? []), r]);
  const minDays = (list: readonly TableRow[]): number => Math.min(...list.map((r) => termDays(defined(r.lines[0], "r.lines[0] is there"))));
  return [...by]
    .map(([kind, list]) => ({ kind, rows: [...list].toSorted((a, b) => termDays(defined(a.lines[0], "a.lines[0] is there")) - termDays(defined(b.lines[0], "b.lines[0] is there")) || defined(a.lines[0], "a.lines[0] is there").name.localeCompare(defined(b.lines[0], "b.lines[0] is there").name, "he")) }))
    .toSorted((a, b) => minDays(a.rows) - minDays(b.rows) || a.kind.localeCompare(b.kind, "he"));
}

export interface AmountBand {
  readonly key: string;
  readonly min: SiteValue;
  readonly max: SiteValue | null;
  /** The bounds' marks, as every row's record at this range holds them (they are in the key). */
  readonly edges: ProductRowData["amountEdges"];
}

/**
 * The amount ranges every row shares, from the smallest: then each is a rate column of its own. Null when the rows' ranges differ (each row
 * then lists its own amounts, as the deposits page does).
 */
export function sharedBands(rows: readonly TableRow[]): readonly AmountBand[] | null {
  if (rows.length === 0) return null;
  const sets = new Set(rows.map((r) => r.lines.map(rangeKey).join(",")));
  if (sets.size !== 1) return null;
  return defined(rows[0], "rows[0] is there").lines.map((p) => ({ key: rangeKey(p), min: p.amountMin, max: p.amountMax, edges: p.amountEdges }));
}

/**
 * Whether one band's range runs straight into the next's, every whole shekel in exactly one of them: the next starts one shekel above
 * this one's top with both bounds in, or at this one's top where one of the two leaves that amount out (F-108), the top "(לא כולל)" or
 * the next minimum "מעל".
 */
function meets(band: AmountBand, next: AmountBand): boolean {
  const top = numberOf(band.max);
  const start = numberOf(next.min);
  if (top === null || start === null) return false;
  const topOut = band.edges.max_edge === "excluded";
  const startOut = next.edges.min_edge === "excluded";
  if (start === top + 1) return !topOut && !startOut;
  return start === top && topOut !== startOut;
}

/** Whether the bands follow one another with no gap and the last runs on with no top: then each is said by where it starts ("מ־X", "מעל X"). */
export const saidByStart = (bands: readonly AmountBand[]): boolean =>
  bands.every((b, i) => (i === bands.length - 1 ? numberOf(b.max) === null : meets(b, defined(bands[i + 1], "bands[i + 1] is there"))));

/** The record of a row at an amount range, if the row has it. */
export const lineAt = (row: TableRow, band: string): ProductRowData | null => row.lines.find((p) => rangeKey(p) === band) ?? null;

/** Which facts every record of the table shares, so they are said once over it; each `false` stays in the rows. */
export interface Shared {
  readonly rateType: boolean;
  readonly exits: boolean;
  /** Whether a deposit can be broken, and by the same rules, on every record: then the box says it once, opening those rules (`breakRules`). */
  readonly breakTerms: boolean;
  /** The rules the shared break's words open; null exactly when `breakTerms` is false. */
  readonly breakRules: readonly string[] | null;
  readonly autoRenew: boolean;
  readonly linkage: boolean;
  readonly tax: boolean;
  readonly term: boolean;
  /** The bank's printed conditions, the same on every record (Leumi's line about a digital benefit). */
  readonly conditions: boolean;
  /** Every record cannot be broken and has exits: the money comes out only at them (`onlyAtExits`), said once over the table. */
  readonly breakAtExits: boolean;
  /** The bank's own words about a break, the same on every record ("אין אפשרות שבירה"). */
  readonly breakQuotes: boolean;
  /** The tax differs, but each linkage has one (every unlinked deposit one rate, every linked one another): said once per linkage. */
  readonly taxByLinkage: boolean;
}

export function sharedFacts(products: readonly ProductRowData[]): Shared {
  const one = (f: (p: ProductRowData) => unknown): boolean => products.length > 0 && new Set(products.map((p) => JSON.stringify(f(p)))).size === 1;
  // whether a deposit can be broken, and the rules its words open; where some have exit points, the exits column says so on their rows
  const breakShared = one((p) => [p.breakTerms.penalty, p.breakTerms.rules]);
  return {
    rateType: one((p) => p.rateType),
    exits: one((p) => p.exitPoints),
    breakTerms: breakShared,
    breakRules: breakShared ? (products[0]?.breakTerms.rules ?? []) : null,
    breakAtExits: products.length > 0 && products.every((p) => onlyAtExits(p.breakTerms.penalty, p.exitPoints.exists)),
    autoRenew: one((p) => p.autoRenew),
    linkage: one((p) => p.linkage),
    tax: one((p) => p.taxBucket.value),
    term: one((p) => [p.term.value, p.term.unit]),
    conditions: one((p) => p.conditions) && Boolean(products[0]?.conditions),
    breakQuotes: one((p) => p.breakTerms.quotes),
    taxByLinkage: !one((p) => p.taxBucket.value) && products.length > 0 && taxPerLinkage(products) !== null,
  };
}

/** One record for each linkage, when every record of a linkage has the same tax; null when some linkage holds two. */
export function taxPerLinkage(products: readonly ProductRowData[]): readonly ProductRowData[] | null {
  const by = new Map<string, ProductRowData>();
  for (const p of products) {
    const seen = by.get(p.linkage);
    if (seen && seen.taxBucket.value !== p.taxBucket.value) return null;
    if (!seen) by.set(p.linkage, p);
  }
  const order = ["none", "cpi", "fx"];
  return [...by.values()].toSorted((a, b) => order.indexOf(a.linkage) - order.indexOf(b.linkage));
}

/** How many deposits or plans the records are: those that differ only by amount count once. */
export const depositCount = (products: readonly ProductRowData[]): number => tableRows(products).length;

/**
 * The records the overview's one range is over: those of one linkage, the unlinked where there are any, else the CPI-linked, else the
 * FX-linked. Whether a 447 page's rate of a CPI-linked type is real or nominal is an open question (BANK OQ17), so a linked rate and an
 * unlinked one are not set in one range. `mixed`: the product has records of another linkage too, so the label names this one.
 */
export function rangeLinkage(products: readonly ProductRowData[]): { readonly linkage: ProductRowData["linkage"]; readonly products: readonly ProductRowData[]; readonly mixed: boolean } | null {
  for (const linkage of ["none", "cpi", "fx"] as const) {
    const of = products.filter((p) => p.linkage === linkage);
    if (of.length > 0) return { linkage, products: of, mixed: of.length < products.length };
  }
  return null;
}

/**
 * The lowest and highest rate among the records (the overview's line), with the dates of the records it spans, the ones that print a
 * number (`asOf`); null when none prints a number.
 */
export function rateRange(products: readonly ProductRowData[]): { readonly low: SiteValue; readonly high: SiteValue; readonly asOf: DateSpan<SiteValue> } | null {
  const rated = products.filter((p) => numberOf(p.rate) !== null);
  const asOf = asOfSpan(rated);
  if (!asOf) return null;
  const sorted = [...rated].toSorted((a, b) => defined(numberOf(a.rate), "numberOf(a.rate) is there") - defined(numberOf(b.rate), "numberOf(b.rate) is there"));
  return { low: defined(sorted[0], "sorted[0] is there").rate, high: defined(sorted.at(-1), "sorted.at(-1) is there").rate, asOf };
}

/**
 * The product pays no interest: each of its records holds its bank's statement that it offers none (`noInterest`, BANK-09), and none
 * doubts its rate. A printed 0 without that statement, or one its record doubts, stays a figure.
 */
export const paysNoInterest = (products: readonly ProductRowData[]): boolean => products.length > 0 && products.every((p) => p.noInterest && p.doubtOn !== "rate");

/** The ISO day of a record's "נכון ליום". */
export const asOfDay = (v: SiteValue): string => String(v.value);

/** The oldest and the newest "נכון ליום" of the records (each its rates' own date, else the day they were collected); null for none. */
export function asOfSpan(products: readonly ProductRowData[]): DateSpan<SiteValue> | null {
  return dateSpan(
    products.map((p) => p.asOf),
    asOfDay,
  );
}

/**
 * The shortest and longest period among the records, in words, for the overview's label: "מיום עד שנה", and with one unit said once,
 * "מ־3 עד 15 שנים"; one period alone is said as itself. Null when no record holds a period (a current account).
 */
export function termRange(products: readonly ProductRowData[]): string | null {
  const timed = products.filter((p) => termDays(p) !== Infinity).toSorted((a, b) => termDays(a) - termDays(b));
  if (timed.length === 0) return null;
  // whole years of months are said in years: "15 שנים", not "180 חודשים"
  const words = (t: ProductRowData["term"]): string => defined(termWords(t.unit === "months" && typeof t.value === "number" && t.value >= 12 && t.value % 12 === 0 ? { value: t.value / 12, unit: "years" } : t), "termWords(t.unit === \"months\" && typeof t.value === \"number\" is there");
  const low = words(defined(timed[0], "timed[0] is there").term);
  const high = words(defined(timed.at(-1), "timed.at(-1) is there").term);
  if (low === high) return high;
  const from = (w: string): string => (w === copy.term.day ? copy.amount.fromDay : /^\d/.test(w) ? `${copy.amount.from}${w}` : `${copy.amount.fromWord}${w}`);
  const a = /^([\d,.]+) (.+)$/.exec(low);
  const b = /^([\d,.]+) (.+)$/.exec(high);
  if (a && b && a[2] === b[2]) return `${copy.amount.from}${a[1]} ${copy.amount.to} ${b[1]} ${b[2]}`;
  return `${from(low)} ${copy.amount.to} ${high}`;
}
