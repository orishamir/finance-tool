/**
 * The domain's units as types of their own, as Rust's newtypes are (guidelines/code.md, "The unit is part of the type"): a percent and a
 * fraction, a rate a year and a rate a month, a calendar date, a currency. Each is a number or a string with a brand only this module can set, since
 * the brand's symbol is not exported. A value from outside gets one from its parser, which returns a `Result` (`parsePercent`,
 * `parseIsoDate`), or from a schema field branded here (`percentField`); a number the code already holds in a unit gets it back after
 * arithmetic by the helper that names the unit (`asPercent`, `perYear`); and a unit changes into another only through the function that
 * names the change (`fractionOf`, `yearlyOver`). .oxlintrc.json fails a cast to one of these types anywhere else (finance/brand-assertion)
 * and a bare `/ 100` or `* 100` outside this module (finance/percent-scale). A plain amount stays a `number`, and a rule's id a string the
 * validator checks.
 */
import type { z } from "zod";
import { isoCurrency } from "./currency.ts";
import { invariant } from "./panic.ts";
import { err, ok, type Result } from "./result.ts";

declare const percentBrand: unique symbol;
declare const fractionBrand: unique symbol;
declare const yearlyBrand: unique symbol;
declare const monthlyBrand: unique symbol;
declare const isoDateBrand: unique symbol;
declare const currencyBrand: unique symbol;

/** A percent: 25 means 25% (a value whose unit is one of data-schema §2's `pct` units). */
export type Percent = number & z.core.$brand<typeof percentBrand>;
/** A fraction: 0.25 means 25%, as the engine counts. */
export type Fraction = number & z.core.$brand<typeof fractionBrand>;
/** A fraction a year: a return, a yield, inflation or a fee, as A-01 to A-03 give it. */
export type YearlyRate = Fraction & z.core.$brand<typeof yearlyBrand>;
/** A fraction a month, as the engine's monthly step reads it (F-02, F-07). */
export type MonthlyRate = Fraction & z.core.$brand<typeof monthlyBrand>;
/** A calendar date, `YYYY-MM-DD`, one that is on the calendar. */
export type IsoDate = string & z.core.$brand<typeof isoDateBrand>;
/** A currency's ISO 4217 code: three capital letters, the shekel always `ILS`. */
export type Currency = string & z.core.$brand<typeof currencyBrand>;

/** A number written by a person or a file, read as a percent: any finite number (a return can be below 0 or above 100). */
export const parsePercent = (n: number): Result<Percent, string> => (Number.isFinite(n) ? ok(n as Percent) : err(`${n} is not a percent`));

/** A number from outside read as a fraction: any finite number. */
export const parseFraction = (n: number): Result<Fraction, string> => (Number.isFinite(n) ? ok(n as Fraction) : err(`${n} is not a fraction`));

/** A schema's number field whose value is a percent: the field parses into a `Percent`, as `parsePercent` makes one. */
export const percentField = (field: z.ZodNumber): z.core.$ZodBranded<z.ZodNumber, typeof percentBrand> => field.brand<typeof percentBrand>();

/**
 * A number the code already holds as a percent (a record's figure its schema checked, a sum or a difference of percents), named so: the
 * brand set again after arithmetic, checked at birth as Rust's `Percent::new(x).unwrap()` is, so a NaN or an infinity panics here rather
 * than reaching a page. A number from outside goes through `parsePercent` and its error is handled; a fraction becomes a percent by
 * `percentOf`.
 */
export function asPercent(n: number): Percent {
  invariant(Number.isFinite(n), `a percent the code worked out is a finite number, not ${n}`);
  return n as Percent;
}

/** A number the code already holds as a fraction (the engine's share, rate or change), named so: the brand set again after arithmetic. */
export function asFraction(n: number): Fraction {
  invariant(Number.isFinite(n), `a fraction the code worked out is a finite number, not ${n}`);
  return n as Fraction;
}

/** A number the code holds as a fraction a year (A-01's return, A-02's inflation, a yield), named so where it meets a monthly step. */
export function perYear(n: number): YearlyRate {
  invariant(Number.isFinite(n), `a rate a year is a finite number, not ${n}`);
  return n as YearlyRate;
}

/** A number the code holds as a fraction a month, named so: what a monthly step (F-02, F-07) gives. */
export function perMonth(n: number): MonthlyRate {
  invariant(Number.isFinite(n), `a rate a month is a finite number, not ${n}`);
  return n as MonthlyRate;
}

/** A percent as a fraction: 25 → 0.25. */
export const fractionOf = (p: Percent): Fraction => (p / 100) as Fraction;

/** A fraction as a percent: 0.25 → 25. */
export const percentOf = (f: Fraction): Percent => (f * 100) as Percent;

/** F-14: a rate a year over `months` months, `rate × months / 12`: a share of what is held is charged in proportion to its period's months. */
export const yearlyOver = (rate: YearlyRate, months: number): Fraction => ((rate * months) / 12) as Fraction;

/** F-14: a rate charged once each `perMonths` months, over `months` months, `rate × months / perMonths`, in the unit it came in. */
export function chargedOver(rate: Percent, perMonths: number, months: number): Percent;
export function chargedOver(rate: Fraction, perMonths: number, months: number): Fraction;
export function chargedOver(rate: number, perMonths: number, months: number): number {
  return (rate * months) / perMonths;
}

/** A sum in cents in its currency's whole units: 0.5 cents → 0.005 dollars. An amount, not a unit's brand. */
export const unitsOfCents = (cents: number): number => cents / 100;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Text read as a calendar date: `YYYY-MM-DD` and a day that is on the calendar (no 2026-02-30), or why not. */
export function parseIsoDate(text: string): Result<IsoDate, string> {
  const m = ISO_DATE.exec(text);
  if (!m) return err(`${text} is not written YYYY-MM-DD`);
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  // `setUTCFullYear` reads a year below 100 as it is written, where `Date.UTC` would read 0099 as 1999
  const day = new Date(0);
  day.setUTCFullYear(y, mo - 1, d);
  return day.getUTCFullYear() === y && day.getUTCMonth() === mo - 1 && day.getUTCDate() === d ? ok(text as IsoDate) : err(`${text} is not on the calendar`);
}

/** A currency's code as a record or the ECB writes it, read as ISO 4217: upper-cased, the shekel's "NIS" read as "ILS" (`isoCurrency`), or
 * why it is not three letters. */
export function parseCurrency(code: string): Result<Currency, string> {
  const c = isoCurrency(code).toUpperCase();
  return /^[A-Z]{3}$/.test(c) ? ok(c as Currency) : err(`${code} is not a currency's code`);
}

/** The calendar date a clock shows, on its own calendar (`getFullYear`, not the UTC date), so a date stamped after midnight is today's. */
export function isoDateOn(now: Date): IsoDate {
  invariant(!Number.isNaN(now.getTime()), "a clock's date is a date, not an Invalid Date");
  return `${String(now.getFullYear()).padStart(4, "0")}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}` as IsoDate;
}
