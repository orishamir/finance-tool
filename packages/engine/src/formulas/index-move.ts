// F-134: what each part of a weighted index adds to its change over a period, the change in points and the value after it. Exact only
// within a period with no parameter update, no constituent change and no corporate action (docs/method.md F-134); the index guide's
// drawing runs it on the round example numbers the reader may change.
import { asFraction, asPercent, fractionOf, percentOf } from "@finance-tool/schema";

/**
 * F-134 What a part of weight `weightPct` (a percent of the index's value at the start of the period) that changes by `changePct` (a
 * percent) adds to the index's change, in percent.
 */
export function indexContribution(weightPct: number, changePct: number): number {
  return fractionOf(asPercent(weightPct)) * changePct;
}

/** F-134 A change of `points` from a starting value `start`, in percent; null where the start is not above zero. */
export function pointsAsChange(points: number, start: number): number | null {
  return start > 0 ? percentOf(asFraction(points / start)) : null;
}

/** One part of an index: its weight at the start of the period and its own change, both in percent. */
export interface IndexPart {
  readonly weightPct: number;
  readonly changePct: number;
}

/** F-134's result over a list of parts and a starting value. */
export interface IndexMove {
  /** What each part adds to the index's change, in percent, in the parts' order. */
  readonly contributions: readonly number[];
  /** The index's change, in percent: the sum of the contributions. */
  readonly changePct: number;
  /** The change in points from the starting value. */
  readonly points: number;
  /** The index's value after the period. */
  readonly after: number;
  /** The sum of the weights as given; the parts are taken as shares of it where it is not 100. */
  readonly weightSum: number;
}

/**
 * F-134 The index's move: each part's weight is taken as its share of the weights' sum (the same weight where they come to 100), times its
 * change. With no parts, or weights that come to zero, every part adds 0.
 */
export function indexMove(parts: readonly IndexPart[], start: number): IndexMove {
  const weightSum = parts.reduce((t, p) => t + p.weightPct, 0);
  const contributions = parts.map((p) => (weightSum === 0 ? 0 : indexContribution((p.weightPct * 100) / weightSum, p.changePct)));
  const changePct = contributions.reduce((t, a) => t + a, 0);
  const points = fractionOf(asPercent(changePct)) * start;
  return { contributions, changePct, points, after: start + points, weightSum };
}
