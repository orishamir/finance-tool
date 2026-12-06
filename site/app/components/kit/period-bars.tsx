// A choice of one period drawn as a bar chart (the deposits page's terms): each column is one button that picks its period, with the
// figure as text, a bar, a chip with the period's name and a short note under it (who pays it). All bars share one scale from zero; there
// are no gridlines and no value axis, since every bar carries its figure (charts.md). The chosen column is framed and tinted, its chip
// filled and its bar at full strength; the others stand on a faint band and light up on hover. A column with no figure says so and has no
// bar, and can still be chosen. Bars ease to new heights, except for a reader who asks for less motion.
import type { ReactNode, ReactElement } from "react";
import { cx } from "./cx";

export interface PeriodBar {
  readonly id: string;
  /** The chip's words from md. */
  readonly label: string;
  /** The chip's words where the chart is narrower than 42rem (a phone: eight across its width); `tiny` under 23rem. */
  readonly short?: string;
  readonly tiny?: string;
  /** The bar's height on the shared scale; null: no bar, and `empty` in place of the figure. */
  readonly value: number | null;
  /** The figure written over the bar ("3.25%"); `unit` after it, dropped where the chart is under 23rem and eight figures barely fit. */
  readonly figure?: string;
  readonly unit?: string;
  /** Under the chip where the chart is 42rem or wider (the bank that pays it); a phone leaves it out. */
  readonly note?: ReactNode;
  /** The column's spoken name in full ("שנה: 3.25% בבנק ירושלים"). */
  readonly spoken: string;
}

export function PeriodBars({ bars, value, onChange, empty, label, chosenWord, className }: { readonly bars: readonly PeriodBar[]; readonly value: string; readonly onChange: (id: string) => void; /** Written where a column has no figure ("אין"). */ readonly empty: string; /** The group's spoken name. */ readonly label: string; /** Said after the chosen column's name ("נבחרה"). */ readonly chosenWord: string; readonly className?: string }): ReactElement {
  const top = Math.max(0, ...bars.map((b) => b.value ?? 0));
  return (
    <div role="group" aria-label={label} data-chart className={cx("@container grid grid-flow-col auto-cols-fr gap-0.5 md:gap-2", className)}>
      {bars.map((b, i) => {
        const on = b.id === value;
        const share = b.value !== null && top > 0 ? b.value / top : 0;
        return (
          <button
            key={b.id}
            type="button"
            aria-pressed={on}
            aria-label={on ? `${b.spoken}, ${chosenWord}` : b.spoken}
            onClick={() => onChange(b.id)}
            className={cx(
              "group/bar min-w-0 flex flex-col items-center gap-2 rounded-lg border pt-3 pb-2 md:pb-3 px-0.5 md:px-2 cursor-pointer transition-colors duration-(--duration-base)",
              on ? "border-primary bg-primary-subtle" : "border-transparent bg-muted/40 hover:bg-muted hover:border-border",
            )}
          >
            {/* the plot: a fixed height in every column, so the bars stand on one line; the figure sits on its bar */}
            <span className="relative w-full h-36 md:h-44 flex flex-col items-center justify-end gap-1">
              <span aria-hidden="true" className={cx("text-xs md:text-sm font-semibold tabular-nums leading-tight whitespace-nowrap", b.value === null && "text-muted-foreground font-normal")}>
                {b.value === null ? (
                  empty
                ) : (
                  <>
                    {b.figure}
                    {b.unit && <span className="@max-[23rem]:hidden">{b.unit}</span>}
                  </>
                )}
              </span>
              {b.value !== null && (
                <span
                  aria-hidden="true"
                  data-mark="bar"
                  className={cx("block w-[62%] md:w-[56%] max-w-24 rounded-t-[4px] transition-[height] duration-(--duration-chart) ease-standard motion-reduce:transition-none", on ? "bg-primary" : "bg-chart-value/55 group-hover/bar:bg-chart-value/70")}
                  // the figure's line takes about 1.5rem of the plot; the bar takes up to the rest
                  style={{ height: `calc((100% - 1.5rem) * ${share})`, minHeight: 2 }}
                />
              )}
              {/* the bars' zero line, for the chart check: unseen, as the chart draws none */}
              {i === 0 && <span aria-hidden="true" data-zero className="absolute inset-x-0 bottom-0 h-px opacity-0" />}
            </span>
            <span aria-hidden="true" className={cx("w-full inline-flex items-center justify-center min-h-8 md:min-h-9 rounded-md border text-xs-flow md:text-sm font-semibold whitespace-nowrap px-0.5 md:px-3", on ? "bg-foreground text-background border-foreground" : "border-input text-foreground")}>
              <span className="hidden @2xl:inline">{b.label}</span>
              <span className="@2xl:hidden @max-[23rem]:hidden">{b.short ?? b.label}</span>
              <span className="hidden @max-[23rem]:inline">{b.tiny ?? b.short ?? b.label}</span>
            </span>
            {b.note !== undefined && (
              <span aria-hidden="true" className="hidden @2xl:block text-sm text-muted-foreground leading-tight min-h-5 truncate max-w-full">
                {b.note}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
