// The shekels of the horizon (F-129): every fee, cost and tax figure the site shows from a plan is in the run's own money at its end, and
// only what is left stays in today's money (F-130 takes the inflation off it on the receipt). An F-91 figure is a value at the horizon
// divided by the run's index there, `I_T`, so the same figure in the shekels of the horizon is it times `I_T`; this is the one place that
// multiplies it back, so every such figure's sheet reads the same way: the figure in today's money and the index, under F-129.
import { invest as copy } from "../copy";
import { computed, withCatchesOf, type SiteValue } from "./value";

/** F-129's first line, `Y^nom = Y × I_T`, with the input each symbol stands for. */
const WORKING = { kind: "formula", entry: "F-129", line: 0, symbols: { [copy.receipt.nominal.today]: "Y", [copy.pair.indexInput]: "I_T" } } as const;

/**
 * `v`, a value at the horizon in today's money (F-91, F-06 at `m = T`), in the shekels of the horizon: `v` times `index`, the run's price
 * index at the horizon (F-03). Its sheet lists `v` and the index; `label` names what it is, and its title says it is before inflation. Its
 * catches are `v`'s, each as `v` says it (`withCatchesOf`): the index is the plan's own, and moves none of them.
 */
export function atHorizon(v: SiteValue, index: SiteValue, label: string, today: string): SiteValue {
  const n = typeof v.value === "number" && typeof index.value === "number" ? v.value * index.value : null;
  return withCatchesOf(computed(n, "nis", "F-129", { [copy.receipt.nominal.today]: v, [copy.pair.indexInput]: index }, { today, about: copy.receipt.nominal.about(label), working: WORKING }), v);
}
