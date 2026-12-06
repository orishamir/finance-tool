// A draggable marker on a chart axis, and the two-bar comparison with a bracket (guide visuals, D29).
import { useCallback, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject, type ReactElement } from "react";
import type { SiteValue } from "../../lib/value";
import { Num } from "../provenance";
import { cx } from "./cx";
import { clamp } from "./chart-zoom";
import { Tpl } from "./sentence";
import { useIsoLayoutEffect } from "../../lib/hooks";
import { defined } from "@finance-tool/schema";


/** The measured size of a box (the SVG plots are as wide as their card), `initialWidth` before the script runs. */
export function useBox(minWidth = 240, minHeight = 180, initialWidth = 326): readonly [RefObject<HTMLDivElement | null>, { readonly width: number; readonly height: number }] {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: initialWidth, height: 240 });
  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = (): void => {
      const width = Math.max(minWidth, el.clientWidth);
      const height = Math.max(minHeight, el.clientHeight);
      setSize((p) => (p.width === width && p.height === height ? p : { width, height }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [minWidth, minHeight]);
  return [ref, size];
}

/** The same for a chart that only needs the width. */
export function useWidth(initial = 326): readonly [RefObject<HTMLDivElement | null>, number] {
  const [ref, size] = useBox(240, 180, initial);
  return [ref, size.width];
}


export interface MarkerProps {
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly value: number;
  readonly onChange: (v: number) => void;
  /** Accessible name and the text a screen reader hears for the value. */
  readonly label: string;
  readonly valueText: string;
  /** Plot area in px inside its positioned parent (the parent reads left to right). */
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
  /** Each value owns an equal band of the width, as the columns of a bar chart do, and the ends are no narrower than the rest. */
  readonly bands?: boolean;
}

/**
 * The marker's hit area: an invisible slider laid over the plot. A press anywhere on it (the axis included) moves the marker there, a
 * drag follows the finger or the mouse, and the arrow keys, Home, End, Page Up and Page Down move it (D29 rule 8). The parent draws
 * the marker itself from the same value. Vertical scrolling of the page is left to the browser (`touch-action: pan-y`).
 */
export function Marker({ min, max, step, value, onChange, label, valueText, left, top, width, height, bands }: MarkerProps): ReactElement {
  const ref = useRef<HTMLDivElement>(null);
  const snap = useCallback((v: number) => clamp(Math.round((v - min) / step) * step + min, min, max), [min, max, step]);
  const at = (clientX: number): number => {
    const r = ref.current?.getBoundingClientRect();
    if (!r || r.width === 0) return value;
    if (bands === true) {
      const n = Math.round((max - min) / step) + 1;
      return min + clamp(Math.floor(((clientX - r.left) / r.width) * n), 0, n - 1) * step;
    }
    return snap(min + clamp((clientX - r.left) / r.width, 0, 1) * (max - min));
  };
  const down = (e: PointerEvent<HTMLDivElement>): void => {
    e.currentTarget.setPointerCapture(e.pointerId);
    onChange(at(e.clientX));
  };
  const move = (e: PointerEvent<HTMLDivElement>): void => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) onChange(at(e.clientX));
  };
  const key = (e: KeyboardEvent<HTMLDivElement>): void => {
    const big = Math.max(step, Math.round((max - min) / 10 / step) * step);
    const next = { ArrowRight: value + step, ArrowUp: value + step, ArrowLeft: value - step, ArrowDown: value - step, PageUp: value + big, PageDown: value - big, Home: min, End: max }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    onChange(snap(next));
  };
  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-orientation="horizontal"
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={valueText}
      onPointerDown={down}
      onPointerMove={move}
      onKeyDown={key}
      className="absolute cursor-ew-resize rounded-sm select-none touch-pan-y"
      style={{ left, top, width, height }}
    />
  );
}

/** The marker as drawn in the plot's SVG: a line with a handle the size of a touch target. */
export function MarkerMark({ x, y1, y2 }: { readonly x: number; readonly y1: number; readonly y2: number }): ReactElement {
  return (
    <g>
      <line x1={x} x2={x} y1={y1} y2={y2} className="stroke-chart-crosshair" strokeWidth="1.5" />
      <circle cx={x} cy={(y1 + y2) / 2} r="11" className="fill-card stroke-chart-crosshair" strokeWidth="2" />
      <path d={`M ${x - 3} ${(y1 + y2) / 2 - 3} v 6 M ${x + 3} ${(y1 + y2) / 2 - 3} v 6`} className="stroke-chart-crosshair" strokeWidth="1.5" strokeLinecap="round" />
    </g>
  );
}

/** Room kept clear on each side of the marker's line: the thumb's 11 px radius, its stroke and a pixel. */
const MARKER_CLEAR = 13;

/**
 * The name of a band on a marker's lane ("נעול: משיכה ממוסה", "אפשר למשוך בפטור") inside its band (`from` to `to`, px from the plot's
 * left), at the band's `prefer` end. Over a lane the marker crosses, give `markerX`: when the marker stands on the label it moves to the
 * band's other end or beside the marker, and when it fits nowhere it fades out (the marker ran through the words on a phone).
 * In the row above a lane, where the marker's line does not reach, leave `markerX` out. The parent reads left to right, as the marker's does.
 */
export function LaneLabel({ from, to, top, markerX, prefer = "start", children }: { readonly from: number; readonly to: number; readonly top: number; readonly markerX?: number; readonly prefer?: "start" | "end" | "center"; readonly children: ReactNode }): ReactElement {
  const ref = useRef<HTMLSpanElement>(null);
  const [w, setW] = useState(0);
  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = (): void => setW(el.offsetWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const pad = 4;
  const start = from + pad;
  const end = to - pad - w;
  const order = prefer === "end" ? [end, start] : prefer === "center" ? [(from + to) / 2 - w / 2, start, end] : [start, end];
  const clear = (l: number): boolean => markerX === undefined || l + w <= markerX - MARKER_CLEAR || l >= markerX + MARKER_CLEAR;
  const candidates = markerX === undefined ? order : [...order, markerX + MARKER_CLEAR, markerX - MARKER_CLEAR - w];
  // before the label is measured (the pre-rendered page) it stands at its preferred place
  const left = w === 0 ? order[0] : candidates.find((l) => l >= start - 0.5 && l <= end + 0.5 && clear(l));
  return (
    <span ref={ref} className={cx("absolute text-xs bg-card/85 rounded-sm px-1.5 py-0.5 whitespace-nowrap transition-opacity duration-(--duration-fast)", left === undefined && "opacity-0")} dir="rtl" style={{ left: left ?? order[0], top }}>
      {children}
    </span>
  );
}

export interface GainBar {
  readonly key: string;
  readonly label: ReactNode;
  readonly value: SiteValue;
  readonly tone: "value" | "alt";
}

/**
 * Two (or more) amounts as bars from the same start, the difference between the two ends as a bracket with its own number
 * (D29 rule 6: a difference is drawn as a difference, never as a third bar that reads like a third option). Bars grow from the start edge.
 * `diffLabel` is a sentence with `{gap}` that says which side has more ("קרן ההשתלמות משאירה {gap} יותר"): the number sits in it under
 * the bracket, not in the amounts' column, where a bare "400 ₪" read like a third amount with no sign. `diff` is the gap between the two
 * as the page writes them (`differenceOf`, method §13): where it is 0 there is no bracket, and `diffLabel` is a sentence that says the two
 * are the same, with no `{gap}`.
 */
export function GainBars({ bars, diff, diffLabel }: { readonly bars: readonly GainBar[]; readonly diff: SiteValue | null; readonly diffLabel: string }): ReactElement {
  const nums = bars.map((b) => Math.max(0, Number(b.value.value) || 0));
  const max = Math.max(1e-9, ...nums);
  const hi = Math.max(...nums);
  const lo = Math.min(...nums);
  return (
    <div className="flex flex-col gap-1.5">
      {bars.map((b, i) => (
        <div key={b.key} className="flex flex-col gap-0.5">
          <span className="text-sm text-muted-foreground">{b.label}</span>
          <div className="flex items-center gap-2">
            <div className="flex-1 min-w-0 h-5 relative">
              <div className={cx("h-full rounded-sm transition-[width] duration-(--duration-chart)", b.tone === "alt" ? "bg-chart-alt" : "bg-chart-value")} style={{ width: `${Math.max(0.5, (defined(nums[i], "i is inside nums") / max) * 100)}%` }} />
            </div>
            <span className="shrink-0 font-semibold w-28 text-end">
              <Num value={b.value} />
            </span>
          </div>
        </div>
      ))}
      {diff && bars.length === 2 && Number(diff.value) === 0 && <p className="text-sm text-end">{diffLabel}</p>}
      {diff && bars.length === 2 && Number(diff.value) !== 0 && hi > lo && (
        <div className="flex items-start gap-2">
          <div className="flex-1 min-w-0">
            <div className="relative h-3">
              <div className="absolute top-0 h-3 border-x-2 border-b-2 border-foreground/60 rounded-b-sm transition-[inset-inline-start,width] duration-(--duration-chart)" style={{ insetInlineStart: `${(lo / max) * 100}%`, width: `${((hi - lo) / max) * 100}%` }} />
            </div>
            {/* the label sits under the bracket's end of the row at full width: padding it to the bracket squeezed it into one word a line */}
            <p className="text-sm mt-0.5 text-end">
              <Tpl t={diffLabel.includes("{gap}") ? diffLabel : `${diffLabel} {gap}`} vars={{ gap: <strong className="font-semibold"><Num value={diff} /></strong> }} />
            </p>
          </div>
          <span className="shrink-0 w-28" aria-hidden="true" />
        </div>
      )}
    </div>
  );
}
