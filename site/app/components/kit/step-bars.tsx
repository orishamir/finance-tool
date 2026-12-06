// A few bars in an order that tells one story (the share guide: the price paid, after a fall, after a rise of the same percent), each from
// zero, left to right as a chart's time runs, its figure above it and its name under it. Every bar carries its figure, so there is no value
// axis (charts.md); the zero line stays. A bar is in the value hue, or in the neutral grey for one the story sets apart (what would happen,
// beside what did), its name saying which. Drawn in HTML so a long Hebrew name wraps under its bar; the chart check finds it by
// `data-chart` and reads its zero line (`data-zero`) and bars (`data-mark`). When the values change, the bars glide to their new heights
// (the chart glide of chart-glide.tsx), and the figures are the caller's (`Num`, which counts by itself).
import type { ReactNode, ReactElement } from "react";
import { useGlidingNumbers } from "./chart-glide";
import { cx } from "./cx";

export interface StepBar {
  readonly id: string;
  /** Under the bar, in the reader's words. */
  readonly name: string;
  /** The bar's height on the chart's one scale, from zero; not below zero. */
  readonly value: number;
  /** Above the bar: its figure as the page writes it. */
  readonly figure: ReactNode;
  /** `value`: a step the story reaches; `aside`: the neutral grey of one it sets apart. */
  readonly tone: "value" | "aside";
}

const TONE: Readonly<Record<StepBar["tone"], string>> = { value: "bg-chart-value", aside: "bg-chart-baseline" };

/** The plot's height in px: the tallest bar and the figure above it. */
const PLOT = 200;
/** Room above the tallest bar for its figure. */
const FIGURE_ROOM = 28;

export function StepBars({ bars }: { readonly bars: readonly StepBar[] }): ReactElement {
  const shown = useGlidingNumbers(bars.map((b) => Math.max(0, b.value)));
  // the scale's top is the larger of where each bar stands and where it is going, so a tallest bar on its way down never overshoots the plot
  const top = Math.max(0, ...bars.map((b, i) => Math.max(b.value, shown[i] ?? b.value))) || 1;
  const height = (v: number): number => (Math.max(0, v) / top) * (PLOT - FIGURE_ROOM);
  const cols = { gridTemplateColumns: `repeat(${bars.length}, minmax(0, 1fr))` };
  return (
    <div className="flex w-full min-w-0 flex-col gap-2" data-chart="step-bars">
      <div dir="ltr" className="grid items-end gap-3" style={{ ...cols, height: PLOT }}>
        {bars.map((b, i) => (
          <div key={b.id} className="flex min-w-0 flex-col items-center justify-end gap-1">
            <span className="text-sm font-semibold tabular-nums whitespace-nowrap">{b.figure}</span>
            <span className={cx("block w-full max-w-24 rounded-t-md", TONE[b.tone])} style={{ height: Math.max(1, height(shown[i] ?? b.value)) }} data-mark="bar" />
          </div>
        ))}
      </div>
      {/* the zero line the bars stand on, a line of its own so the chart check measures from it */}
      <span className="-mt-2 block h-px bg-chart-axis" data-zero="" />
      <div dir="ltr" className="grid gap-3" style={cols}>
        {bars.map((b) => (
          <span key={b.id} dir="rtl" className="min-w-0 text-center text-xs leading-snug text-muted-foreground">
            {b.name}
          </span>
        ))}
      </div>
    </div>
  );
}
