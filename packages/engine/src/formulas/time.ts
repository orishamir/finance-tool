// docs/method.md §3: time, money and the deflator.
// No I/O, no DOM, no clock: the engine runs unchanged in tests, at build time and in a Web Worker.
import { perMonth, perYear, type Currency, type MonthlyRate, type YearlyRate } from "@finance-tool/schema";

/** The goal's outlay and horizon (method §2: A-04, A-05). */
export interface Goal {
  /** Amount invested now, at the start of month 1 (month 0 on the grid). */
  readonly amountNow: number;
  /** Monthly contribution C, at the start of months 1..T. */
  readonly monthly: number;
  /** Horizon T in months. */
  readonly months: number;
  /** A-04: "real" (default) raises each month's contribution with inflation; "nominal" keeps it flat. */
  readonly contributions?: "real" | "nominal";
  /**
   * Calendar month (1 to 12) of month 1 on the grid. A run on the site starts on its run date (`monthOfDate`), so it sets the run date's
   * month (`calendarMonthOf`) and its tax years follow the calendar. Default 1, January, as in the golden scenarios (Q2).
   */
  readonly firstMonth?: number;
}

/**
 * F-01 Time grid. Months `m = 0 … T`, `T = 12 × horizon in years`. The tax year is the calendar year
 * (TXG-01): with month 1 in calendar month `firstMonth`, month m falls in tax year
 * `floor((m − 1 + firstMonth − 1) / 12) + 1`, counted from the first; the amount now (m = 0) is in the first.
 */
export function taxYearOf(month: number, firstMonth = 1): number {
  return month <= 0 ? 1 : Math.floor((month - 1 + firstMonth - 1) / 12) + 1;
}

/** Whether month m is the last month of its tax year on the grid, or the horizon. */
export function closesTaxYear(month: number, horizon: number, firstMonth = 1): boolean {
  return month === horizon || taxYearOf(month + 1, firstMonth) !== taxYearOf(month, firstMonth);
}

/** The last grid month of the tax year that contains month m. */
export function lastMonthOfTaxYear(month: number, firstMonth = 1): number {
  let m = Math.max(1, month);
  while (taxYearOf(m + 1, firstMonth) === taxYearOf(m, firstMonth)) m++;
  return m;
}

/** The calendar month (1 to 12) of a `YYYY-MM-DD` date: a run dated then has its grid's month 1 in that month (F-01). */
export function calendarMonthOf(date: string): number {
  return Number(date.slice(5, 7));
}

/** The calendar day after a date (`YYYY-MM-DD`), in UTC so no clock or zone moves it. */
export function dayAfter(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** The calendar day before a date (`YYYY-MM-DD`), in UTC so no clock or zone moves it. */
export function dayBefore(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** The run's month in which a calendar date falls, month 1 starting on the run date (`YYYY-MM-DD` both); 0 or less for a date before it. */
export function monthOfDate(runDate: string, date: string): number {
  const ym = (d: string) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7)) - 1;
  const whole = ym(date) - ym(runDate) - (Number(date.slice(8, 10)) < Number(runDate.slice(8, 10)) ? 1 : 0);
  return whole + 1;
}

/**
 * F-02 Monthly inflation. `π_m = (1 + π)^(1/12) − 1`, with `π` the annual rate A-02 as a fraction.
 */
export function monthlyInflation(annualInflation: YearlyRate): MonthlyRate {
  return perMonth(Math.pow(1 + annualInflation, 1 / 12) - 1);
}

/**
 * F-03 CPI index path. `I_0 = 1`; `I_m = I_{m−1} × (1 + π_m)`, for `m = 0 … T`. An event in month m uses
 * `I_m`; the amount now uses `I_0`.
 */
export function cpiPath(annualInflation: number, months: number): readonly number[] {
  const step = 1 + monthlyInflation(perYear(annualInflation));
  const path = [1];
  for (let m = 1; m <= months; m++) path.push(path[m - 1]! * step);
  return path;
}

/** `I_m` read from a path `cpiPath` gave, which holds every month from 0 to the run's last. */
export function cpiAt(path: readonly number[], month: number): number {
  const index = path[month];
  if (index === undefined) throw new Error(`F-03: the CPI path holds months 0 to ${path.length - 1}, not ${month}`);
  return index;
}

/**
 * F-04 Exchange-rate path. `X_0 = 1`; `X_m = X_{m−1} × (1 + f)^(1/12)` (A-03). For a foreign-currency
 * security held directly it replaces `I` as the tax index (TXF-03), and so it does for a TASE foreign fund whose own annex states its main
 * currency's exchange rate as its index (D84); for a TASE foreign fund whose annex states none it is one of the two readings of TXF OQ10. As a market
 * path it moves a fund's value and every price set in a foreign currency.
 */
export function fxPath(annualChange: number, months: number): readonly number[] {
  const step = Math.pow(1 + annualChange, 1 / 12);
  const path = [1];
  for (let m = 1; m <= months; m++) path.push(path[m - 1]! * step);
  return path;
}

/**
 * F-84 Exchange rate (cross rate). Shekels per one unit of `code`: `S_c = E_ILS / E_c`, where `perEur` holds the
 * ECB's units of each currency per one euro on one reference day; `S_EUR = E_ILS`, `S_ILS = 1` (`parseCurrency` reads "NIS"
 * as "ILS"). Null when the day holds no shekel rate or no rate for `code` (D26).
 */
export function crossRate(perEur: Readonly<Record<string, number>>, code: Currency): number | null {
  const c: string = code;
  const ils = perEur.ILS;
  if (!ils) return null;
  if (c === "ILS") return 1;
  if (c === "EUR") return ils;
  const per = perEur[c];
  return per ? ils / per : null;
}

/**
 * F-05 Contributions. `C_0` = amount now; for `m ≥ 1`, `C_m = C × I_m` when A-04 is "constant real", else
 * `C_m = C`. Ceilings are applied by the wrapper that has one (section 8).
 */
export function contributions(goal: Goal, index: readonly number[]): readonly number[] {
  const out = [goal.amountNow];
  for (let m = 1; m <= goal.months; m++) {
    out.push(goal.contributions === "nominal" ? goal.monthly : goal.monthly * index[m]!);
  }
  return out;
}

/**
 * F-106 What was paid in, in today's money, with deposits constant in today's money: `P = C_0 + 12 × n × C`, since each deposit
 * `C × I_m` (F-05) at its own month's index (F-06) is `C`. Only where the run takes every deposit as entered.
 */
export function paidInAsEntered(amountNow: number, monthly: number, years: number): number {
  return amountNow + 12 * years * monthly;
}

/**
 * F-07 Annual to monthly rates. `g = (1 + r)^(1/12) − 1` for returns and yields quoted as
 * effective annual rates, `r` as a fraction.
 */
export function annualToMonthly(effectiveAnnualRate: YearlyRate): MonthlyRate {
  return perMonth(Math.pow(1 + effectiveAnnualRate, 1 / 12) - 1);
}
