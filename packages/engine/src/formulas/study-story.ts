// F-96 A study fund's money, step by step: what was put in, what the return added, what fees and tax took and what is left, in today's money.
import type { RunContext, RunResult } from "../result.ts";
import { reachesTie } from "../ledgers/common.ts";

export interface MoneyStory {
  readonly own: number;
  /** What another hand added: the employer's deposits, or a self-employed person's tax back (F-30). */
  readonly extra: number;
  /** The return above prices, after fees; below zero when fees and rising prices take more than the return gives. */
  readonly gain: number;
  /** What the fees took: each month's charges at that month's index, as the deposits (F-06). The return before fees is `gain + fees`. */
  readonly fees: number;
  /** The tax at the withdrawal, and the income tax, National Insurance and health on what the employer paid above the limit (F-52). */
  readonly tax: number;
  /** The part of `tax` paid out of the salary month by month, on what the employer paid above the limit; the rest is paid at the withdrawal. */
  readonly taxFromSalary: number;
  readonly net: number;
}

/** A run's fees in today's money: each month's charges (the series is cumulative) over that month's index (F-03, F-06). */
function feesToday(r: RunResult): number {
  let total = 0;
  let prev = 0;
  for (const p of r.series) {
    total += (p.fees - prev) / p.index;
    prev = p.fees;
  }
  return total;
}

/**
 * F-96 A study fund's money at one withdrawal. `own` and `extra` are in today's money, each deposit at its own month's index (F-06); `runs` are the
 * runs that hold them, stopped at the withdrawal.
 */
export function moneyStory(own: number, extra: number, runs: readonly RunResult[]): MoneyStory {
  // what the employer's excess cost was paid over the years: the run subtracts it at face over the last index (F-52), here it counts at its own months' (F-06)
  const paid = (r: RunResult) => r.detail.employerPaidToday ?? 0;
  const index = (r: RunResult) => r.series[r.series.length - 1]!.index;
  const face = (r: RunResult) => ((r.detail.employerDepositTax ?? 0) + (r.detail.employerSocial ?? 0)) / index(r);
  const tax = runs.reduce((a, r) => a + (r.taxAtExit + r.taxDuring) / index(r) + paid(r), 0);
  const net = runs.reduce((a, r) => a + r.real + face(r) - paid(r), 0);
  return { own, extra, gain: net + tax - own - extra, fees: runs.reduce((a, r) => a + feesToday(r), 0), tax, taxFromSalary: runs.reduce((a, r) => a + paid(r), 0), net };
}

export interface LimitStanding {
  /** What each run deposits above the limit: a month's at today's amounts for an employee, a whole tax year's at the entered amounts for a self-employed person. */
  readonly over: readonly number[];
  /** What each run's deposit could still grow by inside its limit, for the same period; one run's room is not the other's. */
  readonly room: readonly number[];
  readonly per: "month" | "year";
  /** The first year a deposit goes above the limit; null when none does in these runs. */
  readonly firstOverYear: number | null;
  /**
   * The flags `over` and `room` each carry: G-23 where the figure holds a self-employed person's whole tax year grossed up for the tax back
   * at the brackets (`detail.excessYear`, `detail.roomYear`), which leave out the credit points, and the same year grossed up at the floor of
   * the credit points every resident has (the run at the floor, `CreditPoints.floor`) moves it by at least P-01 of itself (method G-23, §13).
   */
  readonly flags: { readonly over: readonly string[]; readonly room: readonly string[] };
}

/**
 * F-97 Where a study fund's deposits stand against the limit (TXH-08, TXH-01), from the runs that hold them; `ctx` holds P-01, against which
 * G-23 is tested on each figure (`LimitStanding.flags`).
 */
export function limitStanding(runs: readonly RunResult[], ctx: Pick<RunContext, "tieThreshold">): LimitStanding {
  const yearly = runs.some((r) => r.detail.excessYear !== undefined);
  const months = runs.flatMap((r) => (r.detail.firstExcessMonth === undefined ? [] : [r.detail.firstExcessMonth]));
  // G-23 on a whole year's figure: how far the year at the floor moves it, against the figure, over the runs that hold one
  const floorMoves = (key: "excessYear" | "roomYear"): readonly string[] => {
    const shown = runs.reduce((a, r) => a + (r.detail[key] ?? 0), 0);
    const moved = runs.reduce((a, r) => a + Math.abs((r.detail[key] ?? 0) - (r.creditPoints?.floor?.detail[key] ?? r.detail[key] ?? 0)), 0);
    return yearly && reachesTie(ctx, moved, shown) ? ["G-23"] : [];
  };
  return {
    over: runs.map((r) => (yearly ? r.detail.excessYear : r.detail.excessMonthly) ?? 0),
    room: runs.map((r) => (yearly ? r.detail.roomYear : r.detail.roomMonthly) ?? 0),
    per: yearly ? "year" : "month",
    firstOverYear: months.length ? Math.ceil(Math.min(...months) / 12) : null,
    flags: { over: floorMoves("excessYear"), room: floorMoves("roomYear") },
  };
}

export interface EarlySettlement {
  /** What the fund withholds at the withdrawal (TXH-15). */
  readonly withheld: number;
  /** What the annual return gives back: the withheld less the tax the withdrawal owes (A-14). */
  readonly back: number;
  /** What the annual return still asks for, when the tax is above the withheld (surtax). */
  readonly owed: number;
  /** What reaches the account at the withdrawal, before any return. */
  readonly first: number;
}

/** F-98 An early withdrawal's withholding and what a return gives back, in today's money. Null when no run withdraws before the lock ends. */
export function earlySettlement(runs: readonly RunResult[]): EarlySettlement | null {
  const today = (r: RunResult, v: number) => v / r.series[r.series.length - 1]!.index;
  if (!runs.some((r) => r.detail.earlyWithheld !== undefined)) return null;
  const withheld = runs.reduce((a, r) => a + today(r, r.detail.earlyWithheld ?? 0), 0);
  const due = runs.reduce((a, r) => a + today(r, r.taxAtExit), 0);
  return { withheld, back: Math.max(0, withheld - due), owed: Math.max(0, due - withheld), first: moneyStory(0, 0, runs).net + due - withheld };
}
