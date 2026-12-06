// A column that stands beside a longer one and stays in view as it scrolls (the fee page's toolbox beside its fees): on a page it sticks
// under the site's header, never under it; inside a box that scrolls by itself (the indices page's deal popup) it sticks under what that
// box keeps at its top (`--toolbox-top`). Where it is taller than the room left under that top it scrolls inside itself, so every part of
// it is within reach wherever the page or the box is scrolled to. It draws no scrollbar; while more of it is below, its foot fades out
// (`data-more-below`, app.css), and the fade goes once its last line is in view.
// A chart beside a longer column (a guide's) stays in view too, but never scrolls inside itself: `useStickyChart`.
import { useEffect, useState, type RefObject } from "react";
import { defined } from "@finance-tool/schema";

/** The room kept under the header and over the window's foot, in pixels. */
const ROOM = 16;

/** The room kept under what a scrolling box keeps at its top, and over the box's foot, in pixels. */
const BOX_ROOM = 8;

/** The height of the site's sticky header, which a column on a page sticks under. */
function headerHeight(): number {
  return document.querySelector("[data-site-header]")?.getBoundingClientRect().height ?? 64;
}

/** The nearest box around `el` that scrolls by itself (overflow auto or scroll), or null where only the page scrolls it. */
function scrollingBox(el: HTMLElement): HTMLElement | null {
  for (let x = el.parentElement; x && x !== document.body; x = x.parentElement) {
    const y = getComputedStyle(x).overflowY;
    if (y === "auto" || y === "scroll") return x;
  }
  return null;
}

/**
 * Keeps `column` (a `sticky` element) in view, no taller than the room below its top, scrolling inside where it is taller, while `on`: on a
 * page under the site's header; in a box that scrolls by itself, under the box's `--toolbox-top` (what the box keeps at its top, measured by
 * `useStuckRoom`), or at its top where it keeps nothing there. A sticky offset counts from inside the box's padding.
 */
export function useStickyColumn(column: RefObject<HTMLElement | null>, on: boolean): void {
  useEffect(() => {
    const el = column.current;
    if (!on || !el) return;
    const box = scrollingBox(el);
    const place = (): void => {
      if (box) {
        const s = getComputedStyle(box);
        const inner = box.clientHeight - Number.parseFloat(s.paddingTop) - Number.parseFloat(s.paddingBottom);
        // the custom property itself, so the column follows what stays at the box's top as it grows or shrinks
        const top = `var(--toolbox-top, ${BOX_ROOM}px)`;
        el.style.top = top;
        el.style.maxHeight = `calc(${inner - BOX_ROOM}px - ${top})`;
      } else {
        const top = headerHeight() + ROOM;
        el.style.top = `${top}px`;
        el.style.maxHeight = `${window.innerHeight - top - ROOM}px`;
      }
      el.style.overflowY = "auto";
      el.style.overscrollBehavior = "contain";
    };
    const mark = (): boolean => el.toggleAttribute("data-more-below", el.scrollTop + el.clientHeight < el.scrollHeight - 1);
    const placeAndMark = (): void => {
      place();
      mark();
    };
    placeAndMark();
    window.addEventListener("resize", placeAndMark);
    el.addEventListener("scroll", mark, { passive: true });
    const grows = new ResizeObserver(mark);
    grows.observe(el);
    for (const child of el.children) grows.observe(child);
    const boxGrows = box ? new ResizeObserver(placeAndMark) : null;
    if (box) defined(boxGrows, "boxGrows is set here").observe(box);
    return () => {
      window.removeEventListener("resize", placeAndMark);
      el.removeEventListener("scroll", mark);
      grows.disconnect();
      boxGrows?.disconnect();
      el.removeAttribute("data-more-below");
      for (const k of ["top", "maxHeight", "overflowY", "overscrollBehavior"] as const) el.style[k] = "";
    };
  }, [column, on]);
}

/** Sets a held chart's sticky offset for the window and the header as they are now (`useStickyChart`). */
function holdChart(el: HTMLElement): void {
  const under = headerHeight();
  const tall = el.getBoundingClientRect().height;
  const spare = window.innerHeight - under - tall;
  // whole under the header, with up to ROOM above it; taller than the room, its foot ROOM above the window's foot
  el.style.top = `${spare >= 0 ? under + Math.min(ROOM, spare / 2) : window.innerHeight - tall - ROOM}px`;
}

/** How far `target` must move down (positive) or up (negative) to be whole between the header and the window's foot, with ROOM at each. */
function outOfRoom(target: Element): number {
  const r = target.getBoundingClientRect();
  const top = headerHeight() + ROOM;
  const foot = window.innerHeight - ROOM;
  return r.top < top ? top - r.top : r.bottom > foot ? foot - r.bottom : 0;
}

/**
 * Holds `el` (a held chart) so `target`, the element in it that has the keyboard's focus, shows: as `holdChart` where it shows so, otherwise
 * moved by as much as it is out of view. Its column's ends can stop it short (`useStickyChart` scrolls the page the rest).
 */
function holdChartShowing(el: HTMLElement, target: Element): void {
  holdChart(el);
  const by = outOfRoom(target);
  if (by) el.style.top = `${el.getBoundingClientRect().top + by}px`;
}

/**
 * Keeps `chart` (a `sticky` element on a page, beside a longer column) in view while `on`, without ever scrolling inside it: a chart takes
 * the pointer's drags and the wheel itself, and a chart cut by its own scroll box hides part of what it shows. Where it fits under the
 * site's header it sticks there, whole. Where it is taller than that room it sticks by its foot: it scrolls with the page until its foot is
 * in view, then stays, so every part of it has passed through view by the time it holds, and its top comes back with the column's top.
 * While the keyboard's focus is in it, it is held so the focused element shows, never above the window or under the header: a chart held by
 * its foot has its title's buttons and its controls up there.
 */
export function useStickyChart(chart: RefObject<HTMLElement | null>, on: boolean): void {
  useEffect(() => {
    const el = chart.current;
    if (!on || !el) return;
    const header = document.querySelector("[data-site-header]");
    // the element in the chart that has the keyboard's focus, or null (a press of the mouse focuses what it pressed, already in view)
    let focused: Element | null = null;
    const place = () => (focused ? holdChartShowing(el, focused) : holdChart(el));
    const focusIn = (e: FocusEvent): void => {
      const target = e.target as Element;
      focused = target.matches(":focus-visible") ? target : null;
      place();
      if (!focused) return;
      // where the chart's column stopped it short, the page scrolls the rest, here only: never while the reader scrolls away
      const rest = outOfRoom(focused);
      if (rest) window.scrollBy({ top: -rest, behavior: "instant" });
      // the browser's own scroll to a focused element counts from where a sticky element would be unheld, the column's top, and glides
      // the page up there though the element already shows: the page is put back where it now stands, so the reader keeps the place
      const stay = window.scrollY;
      requestAnimationFrame(() => window.scrollTo({ top: stay, behavior: "instant" }));
    };
    const focusOut = (e: FocusEvent): void => {
      if (e.relatedTarget instanceof Node && el.contains(e.relatedTarget)) return;
      focused = null;
      place();
    };
    place();
    window.addEventListener("resize", place);
    el.addEventListener("focusin", focusIn);
    el.addEventListener("focusout", focusOut);
    const grows = new ResizeObserver(place);
    grows.observe(el);
    if (header) grows.observe(header);
    return () => {
      window.removeEventListener("resize", place);
      el.removeEventListener("focusin", focusIn);
      el.removeEventListener("focusout", focusOut);
      grows.disconnect();
      el.style.top = "";
    };
  }, [chart, on]);
}

/**
 * The room a `sticky` block at the top of a scrolling box takes past the box's own top padding, plus the room kept under it, in pixels,
 * while `on`, and null before it is measured: where a second sticky column inside the same box starts, so it sticks below the block, not
 * behind it (the indices page's deal popup sets it as `--toolbox-top`, which `useStickyColumn` reads). `el` is the block; `key` changes
 * when another element takes its place.
 */
export function useStuckRoom(el: RefObject<HTMLElement | null>, on: boolean, key: unknown): number | null {
  const [room, setRoom] = useState<number | null>(null);
  useEffect(() => {
    const top = el.current;
    const box = top?.parentElement?.closest<HTMLElement>(".sheet-body") ?? null;
    if (!on || !top || !box) {
      setRoom(null);
      return;
    }
    const read = (): void => setRoom(top.offsetHeight - Number.parseFloat(getComputedStyle(box).paddingTop) + BOX_ROOM);
    read();
    const grows = new ResizeObserver(read);
    grows.observe(top);
    return () => grows.disconnect();
  }, [el, on, key]);
  return room;
}
