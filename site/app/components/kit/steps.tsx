// A step of a page that builds something in order (the fee page's deal: its kind, what it holds, its fees): a number in a circle, or a
// check once the step is done, its heading, what was chosen, and the way to change it at the end of the line. The steps once made, where
// they are seldom changed again, stand on one line over what they built (`StepStrip`).
import type { ReactNode, ReactElement } from "react";
import { kit as copy } from "../../copy";
import { IconCheck } from "../icons";
import { cx } from "./cx";

/**
 * One step. `n` is its number; `done` swaps the number for a check in the action colour, with the word for a screen reader, so a step's
 * state is never its colour alone. `value` is what the step holds, muted after the heading ("חשבון ניירות ערך"); `action` the way to change
 * it, at the line's end (a quiet `Button`). The body under the line is the step's own controls. Steps stand one under the other, a
 * hairline between them.
 */
export function Step({ n, done, title, value, action, children, className }: { readonly n: number; readonly done?: boolean; readonly title: ReactNode; readonly value?: ReactNode; readonly action?: ReactNode; readonly children?: ReactNode; readonly className?: string }): ReactElement {
  return (
    <section className={cx("flex flex-col gap-3 pt-4 border-t border-border first:pt-0 first:border-t-0", className)}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-h-target">
        {/* the mark and the title on one line: a long title wraps beside its mark, never leaving it alone on a line above (390 px) */}
        <span className="flex min-w-0 items-center gap-x-3">
          <span className={cx("inline-flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums", done === true ? "bg-primary-subtle text-primary" : "border border-input text-foreground")}>
            {done === true ? <IconCheck size={14} /> : <bdi dir="ltr">{n}</bdi>}
            {done === true && <span className="sr-only">{copy.stepDone}</span>}
          </span>
          <h3 className="min-w-0 font-semibold">{title}</h3>
        </span>
        {value && <span className="text-sm text-muted-foreground min-w-0">{value}</span>}
        {action && <span className="ms-auto">{action}</span>}
      </div>
      {children}
    </section>
  );
}

/** One done step on a `StepStrip`: its name, what was chosen, and the way to change it. */
export interface StripStep {
  readonly id: string;
  readonly title: ReactNode;
  readonly value?: ReactNode;
  /** The way to change it, after the value and a dot (a quiet `Button`, `size="sm"`). */
  readonly action?: ReactNode;
}

/**
 * The steps of such a page once they are made, on one line over what they built, where they are seldom changed again: each step's name and
 * what was chosen ("סוג המוצר: חשבון ניירות ערך"), a dot, and the way to change it; and under the
 * line what a step opens to be changed (its chips) or says about what was chosen (`children`), 6 px apart, the line as tall as its words
 * (founder, 2026-11-20). The line wraps where the width runs out, its lines 6 px apart too; each action's tap area still reaches 44 px
 * tall (`Button` `sm`), the later one taking the gap where two meet; on a touch
 * screen each step stays 44 px tall, so the tap areas on wrapped lines never meet. `heading` names the strip for a screen reader,
 * as the steps' section would: the line shows each step's own name.
 */
export function StepStrip({ heading, steps, children }: { readonly heading: string; readonly steps: readonly StripStep[]; readonly children?: ReactNode }): ReactElement {
  return (
    <section className="flex flex-col gap-1.5">
      <h2 className="sr-only">{heading}</h2>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5 pointer-coarse:gap-y-0 text-sm">
        {steps.map((s) => (
          <span key={s.id} className="inline-flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1.5 pointer-coarse:min-h-target">
            <span className="text-muted-foreground">{s.title}:</span>
            {s.value && <span className="font-medium">{s.value}</span>}
            {s.action && (
              <>
                <span aria-hidden="true" className="text-muted-foreground">
                  ·
                </span>
                {s.action}
              </>
            )}
          </span>
        ))}
      </div>
      {children}
    </section>
  );
}
