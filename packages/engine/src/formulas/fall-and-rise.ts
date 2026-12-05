// F-137: a price that falls by a percent, the rise that brings it back to where it started, and where a rise of the same percent leaves it
// (docs/method.md F-137). The share guide's drawing runs it on a starting price of round example numbers and the fall the reader sets.
import { asFraction, asPercent, fractionOf, percentOf } from "@finance-tool/schema";

/** F-137's result for one fall from one starting price. */
export interface FallAndRise {
  /** The price after the fall. */
  readonly after: number;
  /** The rise, in percent of the price after the fall, that brings it back to the starting price. */
  readonly neededRisePct: number;
  /** The price after a rise of the same percent as the fall. */
  readonly sameRiseBack: number;
}

/**
 * F-137 A fall of `fallPct` percent from `start`: the price after it, `start × (1 − f)`; the rise that returns it to `start`,
 * `f / (1 − f)` in percent; and the price a rise of the same percent returns it to, `start × (1 − f)(1 + f)`, with `f = fallPct / 100`.
 * Null for a fall below 0% or of 100% or more, where nothing rises back from zero.
 */
export function fallAndRise(fallPct: number, start: number): FallAndRise | null {
  if (!(fallPct >= 0 && fallPct < 100)) return null;
  const f = fractionOf(asPercent(fallPct));
  const after = start * (1 - f);
  return { after, neededRisePct: percentOf(asFraction(f / (1 - f))), sameRiseBack: after * (1 + f) };
}
