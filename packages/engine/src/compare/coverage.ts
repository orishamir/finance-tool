// The providers workbench's coverage line (F-63, with F-83's line and invariant): every row appears exactly once and the counts sum
// to N. Generic over the outcome vocabulary.
import type { CoverageEntry, CoverageLine, Reason } from "./types.ts";

export interface Accounted<K extends string> {
  readonly id: string;
  readonly name?: string;
  readonly kind: K;
  readonly reasons: readonly Reason[];
}

/**
 * Counts each outcome, lists every candidate whose outcome is not one of `positive` (those that take part in
 * the comparison), and checks the invariant. `kinds` names every outcome so each has a count, zero included.
 */
export function coverageLine<K extends string>(entries: readonly Accounted<K>[], kinds: readonly K[], positive: readonly K[]): CoverageLine<K> {
  // oxlint-disable-next-line finance/mutable-field -- a count per kind, added to as each entry is read
  const counts = Object.fromEntries(kinds.map((k) => [k, 0])) as Record<K, number>;
  const seen = new Set<string>();
  const duplicates: string[] = [];
  const notRanked: CoverageEntry<K>[] = [];
  for (const e of entries) {
    if (seen.has(e.id)) duplicates.push(e.id);
    seen.add(e.id);
    counts[e.kind] += 1;
    if (!positive.includes(e.kind)) notRanked.push({ id: e.id, ...(e.name ? { name: e.name } : {}), kind: e.kind, reasons: e.reasons });
  }
  const sum = kinds.reduce((s, k) => s + counts[k], 0);
  return {
    considered: entries.length,
    counts,
    notRanked,
    invariant: { ok: duplicates.length === 0 && sum === entries.length, sum, duplicates },
  };
}
