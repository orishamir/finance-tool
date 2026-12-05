// The years of an index the person added (D44): its gross total return in each of the last four calendar years completed on the day it was
// first saved with them, as its provider's factsheet prints them, in the currency of that table, the euro or the dollar. They are kept on
// the index, and every fund on it is measured against those same years by its own returns in them (method F-92 (a), F-133 (c)): its cost
// beyond its fees is the mean of its yearly shortfalls against the index's gross years, its tax counted in that gap.
//
// No runtime import of invest.ts or the engine: state.ts reads this file on every page.
import { valueObject, type ValueObject } from "@finance-tool/schema";

/** The start of the id of an index the person added (`customIdOf`); a collected index's id is its exposure record's. */
export const ADDED_INDEX_PREFIX = "custom-";
/** Whether an index id is one the person added: a fund on it is measured by its years against the index's (`FundMeasure`). */
export const isAddedIndexId = (id: string): boolean => id.startsWith(ADDED_INDEX_PREFIX);

/** The currency of the table the years are read from. */
export type YearsCurrency = "EUR" | "USD";
export const YEARS_CURRENCIES: readonly YearsCurrency[] = ["EUR", "USD"];

/**
 * The currency a fund's years are typed in: one of an index's tables, or the shekel, in which an Israeli fund's annual report prints its
 * returns. A fund is measured only where its years are in its index's table's currency (method F-92 (a)).
 */
export type FundYearsCurrency = YearsCurrency | "ILS";
export const FUND_YEARS_CURRENCIES: readonly FundYearsCurrency[] = ["EUR", "USD", "ILS"];

/** How many calendar years an index and every fund on it are measured over. */
export const YEARS_COUNT = 4;

/**
 * The bounds of a return in one year, the site's own and no rule's (method F-92 (a)): no fund or index loses more than all of it, and none
 * gains more than 1,000,000% (`PERIOD_RETURN_MAX`, a return over a period the form takes too).
 */
export const RETURN_MIN = -100;
export const PERIOD_RETURN_MAX = 1_000_000;

declare const yearBrand: unique symbol;
/** A calendar year, made only by `calendarYear`. */
export type CalendarYear = number & { readonly [yearBrand]: true };
/** The earliest and latest calendar years a return is entered for, the site's own bounds. */
const FIRST_YEAR = 1950;
const LAST_YEAR = 2999;
/** A calendar year from a number; null where it is not a whole year in the site's bounds. */
export function calendarYear(n: number): CalendarYear | null {
  return isCalendarYear(n) ? n : null;
}
/** The one check that makes a calendar year, and so its brand. */
const isCalendarYear = (n: number): n is CalendarYear => Number.isInteger(n) && n >= FIRST_YEAR && n <= LAST_YEAR;

declare const returnBrand: unique symbol;
/** A return in one year, percent (25 is 25%), within `RETURN_MIN` and `PERIOD_RETURN_MAX`, made only by `returnPct`. */
export type ReturnPct = number & { readonly [returnBrand]: true };
/** A return from a number; null where it is not a finite percent within the bounds. */
export function returnPct(n: number): ReturnPct | null {
  return isReturnPct(n) ? n : null;
}
/** The one check that makes a return in one year, and so its brand. */
const isReturnPct = (n: number): n is ReturnPct => Number.isFinite(n) && n >= RETURN_MIN && n <= PERIOD_RETURN_MAX;

/** The calendar years an index saved on `day` (an ISO date) is asked for: the last four completed before it, the latest first. */
export function yearsAsked(day: string): readonly CalendarYear[] {
  const last = Number.parseInt(day.slice(0, 4), 10) - 1;
  return Array.from({ length: YEARS_COUNT }, (_, i) => calendarYear(last - i)).filter((y): y is CalendarYear => y !== null);
}

/** One year of the index: the year and its gross total return that year, percent, as the person entered it. */
interface IndexYear {
  readonly year: CalendarYear;
  readonly gross: ValueObject;
}

/** An index's years: the currency of the table they were read from, and four consecutive calendar years, the latest first. */
export interface IndexYears {
  readonly currency: YearsCurrency;
  readonly rows: readonly IndexYear[];
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

/** An entered return in one year (`RETURN_MIN` to `PERIOD_RETURN_MAX`, percent); null where the value is not one. */
export function enteredReturn(raw: unknown): ValueObject | null {
  const r = valueObject.safeParse(raw);
  if (!r.success || r.data.state !== "entered" || r.data.unit !== "pct") return null;
  const v = r.data.value;
  return typeof v === "number" && returnPct(v) !== null ? r.data : null;
}

/** A saved calendar year; null where it is not one (`calendarYear`). */
export const savedYear = (raw: unknown): CalendarYear | null => (typeof raw === "number" ? calendarYear(raw) : null);

/** The currency of a saved table; null where it is not one of `YEARS_CURRENCIES`. */
const yearsCurrencyOf = (raw: unknown): YearsCurrency | null => YEARS_CURRENCIES.find((c) => c === raw) ?? null;

/**
 * An index's years as the device keeps them; null where they are not the shape the form saves: a currency of the table, and four
 * consecutive calendar years, the latest first, each with an entered return. An index saved before the form asked them has none.
 */
export function parseIndexYears(raw: unknown): IndexYears | null {
  if (!isObj(raw)) return null;
  const currency = yearsCurrencyOf(raw.currency);
  const list: unknown = raw.rows;
  if (currency === null || !Array.isArray(list) || list.length !== YEARS_COUNT) return null;
  const rows: IndexYear[] = [];
  for (const [i, r] of list.entries()) {
    const year = isObj(r) ? savedYear(r.year) : null;
    const first = rows[0]?.year;
    if (!isObj(r) || year === null || (first !== undefined && year !== first - i)) return null;
    const gross = enteredReturn(r.gross);
    if (!gross) return null;
    rows.push({ year, gross });
  }
  return { currency, rows };
}

/** Whether two indices' years are the same: the same table's currency, and the same return in each of the same years. */
export const sameIndexYears = (a: IndexYears, b: IndexYears): boolean =>
  a.currency === b.currency &&
  a.rows.length === b.rows.length &&
  a.rows.every((r, i) => {
    const other = b.rows.at(i);
    return other !== undefined && r.year === other.year && r.gross.value === other.gross.value;
  });
