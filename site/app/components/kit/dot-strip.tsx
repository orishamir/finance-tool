// The values of many items on one scale: a dot per item along an axis that reads left to right, the dots that would touch stacked in lanes
// above one another, the lowest and the highest item named on the chart (each name running outward from its dot, the higher one moving up a
// row where the two would meet, a thin line down to its dot), and a rule over the scale: dashed lines where the rule sets a limit, with its
// words beside them, or only its words across the top where it sets none. The rule's words may end on a "?" that opens one line under the
// chart. A tap or a mouse anywhere on the plot picks the dot nearest the pointer within the site's touch size, so two close dots never take
// each other's taps; each dot is also a button the keys reach. The item picked is marked, and its reading stands under the chart.
// Dots, marks, lines and names stand in percent of the width, so the server's render is in place at any width before the box is measured;
// only what decides by size (which lane a dot takes, which row a name takes, which marks fit, how many lines the words need) reads the
// measured width, with every word's size from the chart font's own advances (`chartTextWidth`). Nothing slides until the box is measured.
import { useState, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode, type ReactElement } from "react";
import { useHydrated } from "../../lib/hooks";
import { chartTextWidth } from "./chart-text";
import { cx } from "./cx";
import { ToggleMark } from "./help-mark";
import { useWidth } from "./marker";

export interface StripDot {
  readonly id: string;
  /** Its place on the scale. */
  readonly value: number;
  /** The words beside it where it is the lowest or the highest: its name, in bold, and its value as the chart writes it (plain text, so the
   *  chart can measure them). */
  readonly name: string;
  readonly shown: string;
}

/**
 * The rule over the scale. `band`: dashed lines at `from` (left out at the scale's start) and at `to` (left out at its end), the words beside
 * them, ending at the line of `to` where `from` is above the start, else starting at the scale's start. `note`: the words alone, across the
 * top. `text` is the words as plain text, which the chart measures; `help`, a "?" after the words that opens its line under the chart.
 */
export type StripRule = { readonly kind: "band"; readonly from: number; readonly to: number; readonly words: ReactNode; readonly text: string; readonly help?: ReactNode } | { readonly kind: "note"; readonly words: ReactNode; readonly text: string };

/** A dot's drawn size, the room two dots keep apart in one lane, and a lane's height, in px. */
const DOT = 14;
const GAP = 18;
const LANE = 18;
/** A row of names and a line of the rule's words, in px. */
const ROW = 20;
const RULE_LINE = 17;
/** How near the pointer a dot must be for a tap to pick it: half the site's touch size. */
const REACH = 22;
/** The width before the box is measured. */
const FIRST_WIDTH = 520;
/** The room kept between two marks' words on the scale, in px: the chart font's advances run a little wider than the words drawn at 13 px
 *  ("100%" is 38.3 px by them and draws at 37), so the room drawn is wider than this. */
const TICK_ROOM = 4;
/** The "?" after the rule's words: a space and the mark's circle (`ToggleMark`). */
const HELP_PX = chartTextWidth(" ") + 14;
/** The room between the rule's words and its line, and between the two names. */
const WORDS_ROOM = 4;
const NAMES_ROOM = 8;

/** What `stripLayout` places: the dots and the scale, the rule and the width of the box. */
interface StripInput {
  readonly dots: readonly StripDot[];
  /** The scale's end; it starts at 0. */
  readonly max: number;
  readonly ticks: readonly number[];
  readonly tick: (v: number) => string;
  readonly rule: StripRule;
  readonly width: number;
}

/** A named end: its dot, its words and their measured width, the side it runs to from its dot, and its row (0 the lower). */
interface StripEnd {
  readonly dot: StripDot;
  readonly side: "low" | "high";
  readonly width: number;
  row: number;
  /** Its left edge in px in the box measured. */
  readonly left: number;
}

interface StripLayout {
  /** A value's place, in percent of the width. */
  readonly at: (v: number) => number;
  /** Each dot, lowest first, with its lane (0 the lowest). */
  readonly dots: { readonly dot: StripDot; readonly lane: number }[];
  readonly lanes: number;
  readonly ends: readonly StripEnd[];
  readonly rows: number;
  /** The rule's words: their lines, their width with the "?", and the height of their row. */
  readonly ruleLines: number;
  readonly ruleWidth: number;
  readonly wordsHeight: number;
  /** The marks shown, each with how it stands at its place. */
  readonly ticks: { readonly t: number; readonly anchor: "start" | "middle" | "end" }[];
  /** The values of the dashed lines. */
  readonly lines: readonly number[];
  /** Where the dots' lanes start from the top, and the plot's height, in px. */
  readonly dotsTop: number;
  readonly height: number;
}

/** The lines `text` takes in a box `width` px wide, broken between words as the browser breaks them, each word at its own width. */
function wrappedLines(text: string, width: number): number {
  const space = chartTextWidth(" ", undefined, "regular");
  let lines = 1;
  let line = 0;
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const w = chartTextWidth(word, undefined, "regular");
    if (line > 0 && line + space + w > width) {
      lines++;
      line = w;
    } else line += line > 0 ? space + w : w;
  }
  return lines;
}

/**
 * Everything the strip places, from its dots, its scale, its rule and the box's width: pure, so its decisions are checked without a page.
 * The lowest and the highest dot are the first of the lowest and of the highest in the order given.
 */
export function stripLayout({ dots, max, ticks, tick, rule, width: w }: StripInput): StripLayout {
  const clamp = (v: number): number => Math.max(0, Math.min(max, v));
  const at = (v: number): number => (clamp(v) / max) * 100;
  const x = (v: number): number => (clamp(v) / max) * w;

  // each dot's lane, lowest first: a dot that would come within `GAP` of the last one of a lane moves up to the next lane
  const lastIn: number[] = [];
  const placed = [...dots]
    .toSorted((a, b) => a.value - b.value)
    .map((dot) => {
      const px = x(dot.value);
      let lane = 0;
      for (let end = lastIn[lane]; end !== undefined && px - end < GAP; end = lastIn[lane]) lane++;
      lastIn[lane] = px;
      return { dot, lane };
    });
  const lanes = Math.max(1, ...placed.map((p) => p.lane + 1));

  // the rule's words: one line beside a band, as many lines as the width needs for a note
  const help = rule.kind === "band" && rule.help !== undefined;
  const ruleWidth = chartTextWidth(rule.text, undefined, "regular") + (help ? HELP_PX : 0);
  const ruleLines = rule.kind === "band" ? 1 : wrappedLines(rule.text, w);
  const wordsHeight = 2 + ruleLines * RULE_LINE + 7;

  // the two names: the lowest ends at its dot, the highest starts there; the highest moves up a row where they would meet
  let lo: StripDot | undefined;
  let hi: StripDot | undefined;
  for (const d of dots) {
    if (!lo || d.value < lo.value) lo = d;
    if (!hi || d.value > hi.value) hi = d;
  }
  const end = (dot: StripDot, side: "low" | "high"): StripEnd => {
    const width = chartTextWidth(dot.name, undefined, "semibold") + chartTextWidth(` ${dot.shown}`, undefined, "regular");
    const left = Math.max(0, Math.min(w - width, side === "low" ? x(dot.value) - width + DOT / 2 : x(dot.value) - DOT / 2));
    return { dot, side, width, row: 0, left };
  };
  const ends = lo && hi ? (lo === hi ? [end(lo, "low")] : [end(lo, "low"), end(hi, "high")]) : [];
  const [first, second] = ends;
  if (first && second && first.left + first.width + NAMES_ROOM > second.left) second.row = 1;
  const rows = Math.max(1, ...ends.map((e) => e.row + 1));
  const dotsTop = wordsHeight + rows * ROW + 10;

  // the scale's marks: the first starts at its place and the last ends there, so neither leaves the chart; a mark between them whose words
  // would meet a neighbour's is left out, the two ends always kept
  const boxes = ticks.map((t, i) => {
    const width = chartTextWidth(tick(t));
    const anchor = i === 0 ? ("start" as const) : i === ticks.length - 1 ? ("end" as const) : ("middle" as const);
    const left = anchor === "start" ? x(t) : anchor === "end" ? x(t) - width : x(t) - width / 2;
    return { t, anchor, left, right: left + width };
  });
  const last = boxes[boxes.length - 1];
  const shown: typeof boxes = [];
  for (const b of boxes) {
    const prev = shown[shown.length - 1];
    if (b !== last && ((prev && b.left < prev.right + TICK_ROOM) || (last && b.right + TICK_ROOM > last.left))) continue;
    shown.push(b);
  }

  return {
    at,
    dots: placed,
    lanes,
    ends,
    rows,
    ruleLines,
    ruleWidth,
    wordsHeight,
    ticks: shown.map(({ t, anchor }) => ({ t, anchor })),
    lines: rule.kind === "band" ? [rule.from > 0 ? rule.from : null, rule.to < max ? rule.to : null].filter((v): v is number => v !== null) : [],
    dotsTop,
    height: dotsTop + lanes * LANE + 8,
  };
}

/** A box's left edge in percent of the width plus px, kept inside the width by its own width (CSS, so it holds before the box is measured). */
const insideAt = (pct: number, plus: number, width: number): string => `clamp(0px, calc(${pct}% + ${plus}px), calc(100% - ${width}px))`;

/**
 * `max`: the scale's end (it starts at 0); `ticks` and `tick`, its marks and how each is written; `axis`, what the scale measures. `picked`:
 * the dot picked, `onPick` when another is; `reading`: the line under the chart.
 */
export function DotStrip({ dots, max, ticks, tick, axis, rule, picked, onPick, reading }: { readonly dots: readonly StripDot[]; readonly max: number; readonly ticks: readonly number[]; readonly tick: (v: number) => string; readonly axis: string; readonly rule: StripRule; readonly picked: string | null; readonly onPick: (id: string) => void; readonly reading: ReactNode }): ReactElement {
  const [box, w] = useWidth(FIRST_WIDTH);
  // the box is measured before the browser's first paint after hydration, so nothing moves by a transition from the server's width
  const measured = useHydrated();
  const [helpOpen, setHelpOpen] = useState(false);
  const L = stripLayout({ dots, max, ticks, tick, rule, width: w });
  const help = rule.kind === "band" ? rule.help : undefined;
  const dotBottom = (lane: number): number => 10 + lane * LANE;
  // a name's line runs from under its name down to just over its dot
  const leadTop = (row: number): number => L.wordsHeight + (L.rows - row) * ROW - 4;

  // a tap or the mouse picks the nearest dot within reach; a key on a dot (a click with no pointer) picks that dot
  const nearest = (clientX: number, clientY: number, plot: HTMLElement): string | null => {
    let best: string | null = null;
    let reach = REACH;
    for (const el of plot.querySelectorAll<HTMLElement>("[data-dot]")) {
      const r = el.getBoundingClientRect();
      const d = Math.hypot(r.x + r.width / 2 - clientX, r.y + r.height / 2 - clientY);
      if (d < reach) {
        reach = d;
        best = el.dataset.dot ?? null;
      }
    }
    return best;
  };
  const click = (e: MouseEvent<HTMLDivElement>): void => {
    // a click with no pointer is a key on a dot's button; the target is then that button
    const own = e.detail === 0 && e.target instanceof HTMLElement ? e.target.closest<HTMLElement>("[data-dot]")?.dataset.dot : undefined;
    const id = own ?? nearest(e.clientX, e.clientY, e.currentTarget);
    if (id !== null && id !== "") onPick(id);
  };
  const hover = (e: PointerEvent<HTMLDivElement>): void => {
    if (e.pointerType !== "mouse") return;
    const id = nearest(e.clientX, e.clientY, e.currentTarget);
    if (id !== null && id !== "" && id !== picked) onPick(id);
  };
  const slide = measured ? "transition-[left,bottom] duration-(--duration-chart) motion-reduce:transition-none" : "";

  // the band's words end at the line of its upper limit where its lower one is above the start (their right edge set there, so their room
  // from the line does not rest on their measured width), else start at the scale's start; either way they stay inside the box
  const ruleAt: CSSProperties | undefined =
    rule.kind === "band"
      ? rule.from > 0
        ? { right: `min(calc(${100 - L.at(rule.to)}% + ${WORDS_ROOM}px), calc(100% - ${L.ruleWidth}px))` }
        : { left: insideAt(L.at(rule.from), WORDS_ROOM, L.ruleWidth) }
      : undefined;

  return (
    <div className="flex flex-col gap-3">
      <div ref={box} dir="ltr" className="relative" data-chart="dot-strip">
        {L.lines.map((v) => (
          <span key={v} className="absolute border-s border-dashed border-chart-value" style={{ left: `${L.at(v)}%`, top: L.wordsHeight, bottom: 24 }} />
        ))}
        {/* the plot: a press anywhere on it picks the nearest dot, so it needs no tap flash of its own */}
        <div className="relative cursor-pointer [-webkit-tap-highlight-color:transparent]" style={{ height: L.height }} onClick={click} onPointerMove={hover}>
          {/* a press on the rule's words (a figure in them opens its own sheet) picks no dot */}
          <span dir="rtl" onClick={(e) => e.stopPropagation()} className={cx("absolute top-0.5 text-xs leading-[17px] text-start", rule.kind === "band" ? "whitespace-nowrap text-link" : "inset-x-0 text-muted-foreground")} style={ruleAt}>
            {rule.words}
            {help && (
              <>
                {" "}
                <ToggleMark onToggle={() => setHelpOpen((o) => !o)} />
              </>
            )}
          </span>
          {L.ends.map((n) => {
            const pct = L.at(n.dot.value);
            return (
              <span key={n.side}>
                <span dir="rtl" className={cx("absolute whitespace-nowrap text-xs leading-tight text-foreground", slide)} style={{ left: insideAt(pct, n.side === "low" ? DOT / 2 - n.width : -DOT / 2, n.width), top: L.wordsHeight + (L.rows - 1 - n.row) * ROW }}>
                  <span className="font-semibold">{n.dot.name}</span> <bdi dir="ltr">{n.dot.shown}</bdi>
                </span>
                <span className={cx("absolute w-0 border-s border-muted-foreground/60", slide)} style={{ left: `${pct}%`, top: leadTop(n.row), height: Math.max(0, L.height - dotBottom(L.dots.find((p) => p.dot === n.dot)?.lane ?? 0) - DOT / 2 - 3 - leadTop(n.row)) }} />
              </span>
            );
          })}
          {L.dots.map((p) => (
            <button
              key={p.dot.id}
              type="button"
              data-dot={p.dot.id}
              data-mark=""
              aria-pressed={picked === p.dot.id}
              className={cx(
                "absolute rounded-full border-2 -translate-x-1/2 translate-y-1/2 pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                slide,
                picked === p.dot.id ? "bg-foreground border-foreground shadow-[0_0_0_3px_var(--card),0_0_0_4px_var(--foreground)]" : "bg-chart-value border-link",
              )}
              style={{ left: `${L.at(p.dot.value)}%`, bottom: dotBottom(p.lane), width: DOT, height: DOT }}
            />
          ))}
        </div>
        <div className="relative h-6 border-t border-chart-axis">
          {L.ticks.map(({ t, anchor }) => (
            <span key={t} className={cx("absolute top-1 whitespace-nowrap text-xs text-chart-text", anchor === "start" ? "" : anchor === "end" ? "-translate-x-full" : "-translate-x-1/2")} style={{ left: `${L.at(t)}%` }}>
              {tick(t)}
            </span>
          ))}
        </div>
      </div>
      <p className="-mt-2 text-center text-xs text-muted-foreground">{axis}</p>
      {help && helpOpen && <p className="rounded-md bg-popover px-3 py-2 text-xs text-muted-foreground">{help}</p>}
      <p className="min-h-[3em] text-sm text-muted-foreground">{reading}</p>
    </div>
  );
}
