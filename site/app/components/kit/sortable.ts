import { defined } from "@finance-tool/schema";
// Where a carried thing lands among the things of a sortable list, and how far each of them slides aside to open its gap (design-system
// 11, `Grip`). A list is its members' boxes as they stood when the thing was lifted, in reading order, along one axis: across (right to
// left, the page's reading order) or down. The thing carried is one of them (`source`), or comes from outside (null). The pointer's place
// along the axis picks the landing: every place between two members and both ends is one, so no member has to be hit. The place a carried
// thing is over outside any list (`placeAt`) is read from the boxes the places had when it was lifted too. Pure: it reads boxes and a point,
// and touches no page.

/** A box on the page, in the page's coordinates (scrolling moves none of them). */
export interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** Along which a list runs: across (`x`, right to left) or down (`y`). */
export type Axis = "x" | "y";

/** A box's start and end along the axis in reading order: right to left across, so its start is its right edge, read as a falling number. */
const span = (b: Box, axis: Axis): { readonly start: number; readonly end: number } => (axis === "y" ? { start: b.top, end: b.bottom } : { start: -b.right, end: -b.left });

/** A point's place along the axis, in the same reading order as `span`. */
const at = (p: { readonly x: number; readonly y: number }, axis: Axis): number => (axis === "y" ? p.y : -p.x);

/** The members of a list in reading order: the indexes of `boxes` sorted by where each starts along the axis. */
export function readingOrder(boxes: readonly Box[], axis: Axis): readonly number[] {
  return boxes.map((_, i) => i).toSorted((a, b) => span(defined(boxes[a], "a is inside boxes"), axis).start - span(defined(boxes[b], "b is inside boxes"), axis).start);
}

/**
 * Where the carried thing lands: its place among the members once it is put there (0 the first, `boxes.length - 1` the last when it is one
 * of them, `boxes.length` after the last when it comes from outside). It passes every other member whose middle the pointer has passed,
 * along the axis in reading order. `boxes` stand in reading order (`readingOrder`).
 */
export function landing(boxes: readonly Box[], source: number | null, p: { readonly x: number; readonly y: number }, axis: Axis): number {
  const here = at(p, axis);
  let k = 0;
  boxes.forEach((b, j) => {
    if (j === source) return;
    const s = span(b, axis);
    if ((s.start + s.end) / 2 < here) k++;
  });
  return k;
}

/** Whether a point stands in a box grown by `margin` on every side. */
export const inside = (b: Box, p: { readonly x: number; readonly y: number }, margin = 0): boolean => p.x >= b.left - margin && p.x <= b.right + margin && p.y >= b.top - margin && p.y <= b.bottom + margin;

/** The box around every one of `boxes`. */
export function around(boxes: readonly Box[]): Box {
  return {
    left: Math.min(...boxes.map((b) => b.left)),
    top: Math.min(...boxes.map((b) => b.top)),
    right: Math.max(...boxes.map((b) => b.right)),
    bottom: Math.max(...boxes.map((b) => b.bottom)),
  };
}

/**
 * How far each member slides, on the screen, once the thing carried (member `source`) lands at `to`: the members between its place and
 * `to` slide one place toward where it was, by its size and the room between members, and the thing's own gap moves to `to`, past them.
 * Each member keeps its size, and the room between the first two stands between every two (a list of one member has none). `boxes` stand
 * in reading order. Across, a positive number is to the right.
 */
export function shifts(boxes: readonly Box[], source: number, to: number, axis: Axis): readonly number[] {
  const spans = boxes.map((b) => span(b, axis));
  const gap = spans.length > 1 ? Math.max(0, defined(spans[1], "1 is inside spans").start - defined(spans[0], "spans has a first item").end) : 0;
  const order = boxes.map((_, i) => i);
  order.splice(source, 1);
  order.splice(Math.max(0, Math.min(to, order.length)), 0, source);
  const moved = new Array<number>(boxes.length).fill(0);
  let next = spans[0]?.start ?? 0;
  for (const i of order) {
    moved[i] = next - defined(spans[i], "i is inside spans").start;
    next += defined(spans[i], "i is inside spans").end - defined(spans[i], "i is inside spans").start + gap;
  }
  // reading order across is right to left: a step on in reading order is a step to the left on the screen
  return axis === "y" ? moved : moved.map((d) => (d === 0 ? 0 : -d));
}

/**
 * A place as the page stood when the thing was lifted: its box, how many places stand around it (`depth`), whether it stands on the
 * screen rather than the page (`fixed`: a phone's bin, fixed at the screen's foot), its box then in the screen's coordinates, and whether
 * it is laid over the page where it stands (`over`: a computer's bin, drawn over what follows its block).
 */
export interface Place {
  readonly key: string;
  readonly box: Box;
  readonly depth: number;
  readonly fixed: boolean;
  readonly over?: boolean;
}

/** How far a place stands over the page: fixed on the screen, laid over the page, or in it. */
const layer = (p: Place) => (p.fixed ? 2 : p.over === true ? 1 : 0);

/**
 * The place the pointer is over, by the boxes the places had when the thing was lifted, never by the page as a preview has drawn it since:
 * a preview moves things under a still pointer, and a target read from the page then would change with it, and the preview back, without
 * end. A place fixed on the screen stands over the page and comes first, then a place laid over the page; of places one inside the other,
 * the innermost. `page` is the
 * pointer in the page's coordinates, `screen` in the screen's. Null where none holds it.
 */
export function placeAt(places: readonly Place[], page: { readonly x: number; readonly y: number }, screen: { readonly x: number; readonly y: number }): string | null {
  let best: Place | null = null;
  for (const p of places) {
    if (!inside(p.box, p.fixed ? screen : page)) continue;
    if (!best || layer(p) > layer(best) || (layer(p) === layer(best) && p.depth > best.depth)) best = p;
  }
  return best?.key ?? null;
}
