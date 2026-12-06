// The line a change that lost something leaves where it happened (a fee taken away, a fee filled from a price list, a stage taken away):
// what happened, and "ביטול", which puts the deal back as it was (lib/fee-deal/undo.ts). It takes the focus when it appears for the change
// just made (`take`), brought into view, not when it is drawn again for one made before (a panel opened again on its fee). Its time to
// go stops while the focus is in it or the pointer is over it (`onHold`); when it goes while it holds the focus, the focus moves to what
// took its place (`refocus`), never to the page's body. The line of something taken away by a press can stand where that thing stood on
// the screen (`standAt`), whatever grew above it, so a second press of a double-click lands on the line. The line is one strip; where it
// stands in for a card taken away (`height`), the card's room stays a moment, for that second press, then closes up to the strip, gliding
// unless the device asks for less motion.
import { useEffect, useRef, useState, type FocusEvent, type ReactNode, type ReactElement } from "react";
import { feeDeal as copy } from "../../copy";
import { useIsoLayoutEffect } from "../../lib/hooks";
import { Button, Card, cx } from "../kit";
import { bringIntoView } from "./in-view";

/** How long a card's room stays under its line before it closes: longer than the gap between a double-click's two presses. */
const HOLD_MS = 500;

export function UndoLine({ children, onUndo, onHold, take, refocus, refocusOnUndo, height, standAt, as = "li", className }: {
  /** What happened, in words. */
  readonly children: ReactNode;
  readonly onUndo: () => void;
  /** Whether the focus is in the line or the pointer over it. */
  readonly onHold: (held: boolean) => void;
  /** Asked once when the line appears: whether its change was just made, so the line takes the focus. */
  readonly take: () => boolean;
  /** Where the focus goes when the line goes while it holds it. */
  readonly refocus: () => HTMLElement | null | undefined;
  /** The focus goes to `refocus` after "ביטול" too (the page gives it nowhere else). */
  readonly refocusOnUndo?: boolean;
  /** The height of what the line stands in for (a card taken away): its room stays for a moment (`HOLD_MS`), then closes up to the line. */
  readonly height?: number;
  /**
   * Where the top of what the line stands in for was in the window as it was pressed away: as the line appears, the page scrolls at once by
   * what moved it from there (a fee above it that opened in its stead), so the line stands under the pointer that pressed.
   */
  readonly standAt?: number;
  readonly as?: "li" | "div";
  readonly className?: string;
}): ReactElement {
  const line = useRef<HTMLElement>(null);
  const strip = useRef<HTMLElement>(null);
  // the room of the card taken away, until it closes
  const [room, setRoom] = useState(height);
  useEffect(() => {
    if (!(room !== undefined && room !== 0 && !Number.isNaN(room))) return;
    const t = window.setTimeout(() => setRoom(undefined), HOLD_MS);
    return () => window.clearTimeout(t);
  }, []);
  const focus = useRef(false);
  const pointer = useRef(false);
  const undone = useRef(false);
  const latest = useRef({ onHold, refocus, refocusOnUndo });
  latest.current = { onHold, refocus, refocusOnUndo };
  const report = (): void => latest.current.onHold(focus.current || pointer.current);
  // a layout effect: its cleanup runs before the line leaves the page, while the focus is still in it
  useIsoLayoutEffect(() => {
    const el = line.current;
    if (el && standAt !== undefined) {
      const moved = el.getBoundingClientRect().top - standAt;
      if (Math.abs(moved) >= 1) window.scrollBy({ top: moved, behavior: "instant" });
    }
    // the line just made takes the focus where the reader can see it, above a phone's pinned sheet too
    if (take()) {
      el?.querySelector("button")?.focus({ preventScroll: true });
      bringIntoView(strip.current);
    }
    return () => {
      const l = latest.current;
      const held = !!el && el.contains(document.activeElement);
      l.onHold(false);
      if (held && (!undone.current || l.refocusOnUndo === true)) requestAnimationFrame(() => l.refocus()?.focus({ preventScroll: true }));
    };
  }, []);
  const As = as;
  return (
    <As
      ref={line as never}
      data-undo-line=""
      className={cx("block transition-[min-height] duration-(--duration-fold) ease-standard", className)}
      style={{ minHeight: room ?? 0 }}
      onFocus={() => {
        focus.current = true;
        report();
      }}
      onBlur={(e: FocusEvent) => {
        if (line.current?.contains(e.relatedTarget) === true) return;
        focus.current = false;
        report();
      }}
      onPointerEnter={() => {
        pointer.current = true;
        report();
      }}
      onPointerLeave={() => {
        pointer.current = false;
        report();
      }}
    >
      <Card ref={strip} pad="tight" className="flex flex-wrap items-center gap-x-3 gap-y-1 border-dashed">
        <span className="text-sm text-muted-foreground">{children}</span>
        <Button
          variant="quiet"
          size="sm"
          wide
          onClick={() => {
            undone.current = true;
            onUndo();
          }}
        >
          {copy.builder.undo}
        </Button>
      </Card>
    </As>
  );
}
