// A list of things the person can choose among, add to, rename, delete or put in order (design-system 11): the goals board's
// chips, moved here whole. The chips have a soft fill and no outline; the chosen one a teal fill, a thin teal ring and a check before
// its words, and a pencil (rename in place) and a bin (delete, after a "are you sure" popover) beside it when the item is editable; a
// chip is dragged sideways to reorder; the last chip adds one (the kit's OtherChip). A chip with `href` is a link (a page per item),
// otherwise a button calling `onSelect`.
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode, type ReactElement } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router";
import { GripVertical, Pencil } from "lucide-react";
import { IconCheck } from "../icons";
import { Button } from "./button";
import { OtherChip } from "./choice";
import { BinIcon, RemoveButton } from "./remove-button";
import { cx } from "./cx";
import { fixedOrigin, layerOf } from "./carry-layer";
import { MixedName } from "./name";
import { defined } from "@finance-tool/schema";

/** Pixels the pointer travels before a press on a chip becomes a drag; a shorter press is a click. */
const DRAG_START = 6;
/** The delete question's width: one line for the question and its two buttons. */
const CONFIRM_WIDTH = 264;

export interface ChipItem {
  readonly id: string;
  readonly label: string;
  /** A link chip (a page per item). Without it the chip is a button calling `onSelect`. */
  readonly href?: string;
  /** The chosen chip shows the pencil and the bin (needs `onRename` / `onDelete`). */
  readonly editable?: boolean;
  /** Counts toward drag to reorder (needs `onMove`). */
  readonly movable?: boolean;
}

export interface ChipListWords {
  /** The delete question, e.g. "למחוק את המטרה מהמכשיר הזה?". */
  readonly confirm: string;
  readonly confirmYes: string;
  readonly confirmNo: string;
  readonly rename: string;
  readonly remove: string;
  /** The rename field's accessible name. */
  readonly renameField: string;
}

export interface ChipListProps {
  readonly heading: string;
  /** Beside the heading, smaller and muted; wraps under it when the line is full. */
  readonly note?: ReactNode;
  readonly items: readonly ChipItem[];
  /** The heading names the list for a screen reader only, when the card around the list already shows its title (the first page's guide door). */
  readonly headingHidden?: boolean;
  /** The chosen chip's id. */
  readonly value: string | null;
  /** Needed only when a chip can be renamed or deleted. */
  readonly words?: ChipListWords;
  readonly onSelect?: (id: string) => void;
  /** A chip link the page follows itself, to answer the tap before the next page is laid out (useSwapGlide, D62); a plain link without it. */
  readonly onFollow?: (href: string) => void;
  /** `name` is trimmed and may be empty; the page decides what an empty name means. */
  readonly onRename?: (id: string, name: string) => void;
  readonly onDelete?: (id: string) => void;
  /** The bin is hidden for an item this returns false for (the single fresh goal). */
  readonly canRemove?: (id: string) => boolean;
  /** Reorder: the id and the place (index) it lands in. */
  readonly onMove?: (id: string, to: number) => void;
  /** The name the rename field starts with (default: the label). */
  readonly renameInitial?: (id: string) => string;
  /** What the rename field shows when empty (default: the label). */
  readonly renamePlaceholder?: (id: string) => string;
  /** The last chip: the kit's OtherChip, a teal plus before its words. */
  readonly add?: { readonly label: string; readonly onClick: () => void; readonly expanded?: boolean };
  /** Under the list, inside the section (a line about the order). */
  readonly footer?: ReactNode;
  readonly headingId?: string;
}

interface Drag {
  readonly id: string;
  /** The order shown while dragging; the dragged chip's own place in it is the drop slot. */
  readonly order: readonly string[];
  readonly startX: number;
  readonly startY: number;
  /** Where the chip was grabbed, so the floating copy stays under the pointer at that spot. */
  readonly grabX: number;
  readonly grabY: number;
  readonly width: number;
  readonly x: number;
  readonly y: number;
  readonly active: boolean;
  /** Where the floating copy is drawn (`layerOf`: the open dialog holding the list, else the body), and the screen point of its 0,0 there. */
  readonly layer: HTMLElement;
  readonly origin: { readonly x: number; readonly y: number };
}

/**
 * Where a dragged chip lands: beside the chip nearest the pointer, on the side of that chip's middle the pointer is on.
 * Distance across rows counts double, so a wrapped row's chips win over the row above or below.
 */
export function dropOrder(order: readonly string[], id: string, x: number, y: number, rects: ReadonlyMap<string, { readonly left: number; readonly right: number; readonly top: number; readonly bottom: number }>, rtl: boolean): readonly string[] {
  const rest = order.filter((o) => o !== id);
  let best = -1;
  let bestD = Infinity;
  rest.forEach((o, i) => {
    const r = rects.get(o);
    if (!r) return;
    const dx = Math.max(r.left - x, 0, x - r.right);
    const dy = Math.max(r.top - y, 0, y - r.bottom) * 2;
    if (dx * dx + dy * dy < bestD) {
      bestD = dx * dx + dy * dy;
      best = i;
    }
  });
  if (best < 0) return order;
  const r = rects.get(rest[best]!)!;
  const mid = (r.left + r.right) / 2;
  rest.splice(best + ((rtl ? x < mid : x > mid) ? 1 : 0), 0, id);
  return rest;
}

const ic = { strokeWidth: 1.75, "aria-hidden": true } as const;

export function ChipList({ heading, headingHidden, headingId, note, items, value, words, onSelect, onFollow, onRename, onDelete, canRemove, onMove, renameInitial, renamePlaceholder, add, footer }: ChipListProps): ReactElement {
  const [drag, setDragState] = useState<Drag | null>(null);
  /** The drag as the pointer handlers last left it (they can run before React renders the previous move). */
  const live = useRef<Drag | null>(null);
  const setDrag = (d: Drag | null): void => {
    live.current = d;
    setDragState(d);
  };
  const [renaming, setRenaming] = useState<string | null>(null);
  /** The chip asking "delete?", and which of its edges the question hangs from so it stays on the screen. */
  const [confirm, setConfirm] = useState<{ readonly id: string; readonly edge: "start" | "end" } | null>(null);
  const pills = useRef(new Map<string, HTMLLIElement>());
  /** A drag just ended on this chip: the click the browser sends after it is not a select. */
  const dragged = useRef(false);

  useEffect(() => {
    if (!(drag?.active === true)) return;
    const esc = (e: KeyboardEvent): void => {
      if (e.key !== "Escape") return;
      live.current = null;
      setDragState(null);
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [drag?.active]);

  useEffect(() => {
    if (!confirm) return;
    const close = (e: MouseEvent) => !((pills.current.get(confirm.id)?.contains(e.target as Node)) === true) && setConfirm(null);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [confirm]);

  const movable = onMove ? items.filter((i) => i.movable).length > 1 : false;
  const byId = new Map(items.map((i) => [i.id, i]));
  // The drop preview reorders the chips with CSS `order` only: moving the dragged chip's node in the page would make the
  // browser drop its pointer capture, and the drop would never arrive.
  const slot = drag?.active === true ? new Map(drag.order.map((id, i) => [id, i])) : null;
  const canEdit = (i: ChipItem): boolean | undefined => i.id === value && i.editable;
  const hasRename = (i: ChipItem): boolean | undefined => canEdit(i) && Boolean(onRename);
  const hasBin = (i: ChipItem): boolean | undefined => canEdit(i) && Boolean(onDelete) && (canRemove ? canRemove(i.id) : true);

  const press = (e: ReactPointerEvent<HTMLButtonElement>, i: ChipItem): void => {
    dragged.current = false;
    const li = pills.current.get(i.id);
    if (!movable || !(i.movable === true) || e.button !== 0 || !li) return;
    const r = li.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    const layer = layerOf(li);
    setDrag({ id: i.id, order: items.map((x) => x.id), startX: e.clientX, startY: e.clientY, grabX: e.clientX - r.left, grabY: e.clientY - r.top, width: r.width, x: e.clientX, y: e.clientY, active: false, layer, origin: fixedOrigin(layer) });
  };
  const follow = (e: ReactPointerEvent<HTMLButtonElement>): void => {
    const d = live.current;
    const { clientX: x, clientY: y } = e;
    if (!d || !(d.active || Math.hypot(x - d.startX, y - d.startY) > DRAG_START)) return;
    const rects = new Map([...pills.current].map(([id, el]) => [id, el.getBoundingClientRect()]));
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    setDrag({ ...d, active: true, x, y, order: dropOrder(d.order, d.id, x, y, rects, rtl) });
  };
  const release = (): void => {
    const d = live.current;
    if (d?.active === true) {
      dragged.current = true;
      onMove?.(d.id, d.order.indexOf(d.id));
    }
    setDrag(null);
  };
  const askDelete = (i: ChipItem): void => {
    if (confirm?.id === i.id) return setConfirm(null);
    const el = pills.current.get(i.id);
    const r = el?.getBoundingClientRect();
    const rtl = el && getComputedStyle(el).direction === "rtl";
    // Hung from the chip's start edge it opens toward the end; when that would cross the screen's edge, from the other one.
    const room = r ? (rtl === true ? r.right : window.innerWidth - r.left) : Infinity;
    setConfirm({ id: i.id, edge: room >= CONFIRM_WIDTH + 16 ? "start" : "end" });
  };
  const finishRename = (i: ChipItem, name: string | null): void => {
    if (name !== null) onRename?.(i.id, name);
    setRenaming(null);
    requestAnimationFrame(() => pills.current.get(i.id)?.querySelector<HTMLElement>("[data-chip-face]")?.focus());
  };

  const faceClass = (i: ChipItem, lifted: boolean): string => cx("sec-chip gap-1.5 min-w-0 max-w-full", ((movable && i.movable) || i.id === value) && "ps-2.5", movable && i.movable && "touch-pan-y", movable && i.movable && (lifted ? "cursor-grabbing" : "cursor-grab"), i.id === value && "sec-chip-on");
  const inside = (i: ChipItem) => (
    <>
      {movable && i.movable === true && <GripVertical size={14} className="opacity-60 shrink-0" {...ic} />}
      {i.id === value && <IconCheck size={16} className="shrink-0" />}
      <bdi className="block truncate">{i.label}</bdi>
    </>
  );

  return (
    <section aria-labelledby={headingId} aria-label={headingId !== undefined && headingId !== "" ? undefined : heading} className="flex flex-col gap-3">
      {headingHidden === true ? (
        <h2 id={headingId} className="sr-only">
          {heading}
        </h2>
      ) : (
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <h2 id={headingId} className="text-lg font-semibold">
            {heading}
          </h2>
          {note && <p className="text-xs text-muted-foreground">{note}</p>}
        </div>
      )}
      <ul className="flex flex-wrap gap-2">
        {items.map((i) => {
          const on = i.id === value;
          const lifted = !!(drag?.active === true) && drag.id === i.id;
          return (
            <li
              key={i.id}
              ref={(el) => {
                if (el) pills.current.set(i.id, el);
                else pills.current.delete(i.id);
              }}
              data-chip-id={i.id}
              style={slot ? { order: slot.get(i.id) } : undefined}
              className={cx("relative inline-flex max-w-full items-center rounded-[10px] bg-secondary select-none", lifted && "opacity-40 chip-dashed")}
            >
              {renaming === i.id ? (
                <RenameInput initial={renameInitial ? renameInitial(i.id) : i.label} placeholder={renamePlaceholder ? renamePlaceholder(i.id) : i.label} label={words?.renameField ?? ""} onDone={(name) => finishRename(i, name)} />
              ) : i.href !== undefined && i.href !== "" ? (
                <Link
                  to={i.href}
                  data-chip-face
                  aria-current={on ? "page" : undefined}
                  className={faceClass(i, false)}
                  onClick={(e) => {
                    // a plain tap on another chip: the page follows it itself; a new tab, or the chip already shown, stays the browser's
                    if (!onFollow || on || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                    e.preventDefault();
                    onFollow(defined(i.href, "i.href is set here"));
                  }}
                >
                  {inside(i)}
                </Link>
              ) : (
                <button
                  type="button"
                  data-chip-face
                  aria-current={on}
                  onPointerDown={(e) => press(e, i)}
                  onPointerMove={follow}
                  onPointerUp={release}
                  onLostPointerCapture={release}
                  onPointerCancel={() => setDrag(null)}
                  onClick={() => {
                    if (dragged.current) dragged.current = false;
                    else onSelect?.(i.id);
                  }}
                  onDoubleClick={() => hasRename(i) && setRenaming(i.id)}
                  className={faceClass(i, lifted)}
                >
                  {inside(i)}
                </button>
              )}
              {renaming !== i.id && (
                <>
                  {hasRename(i) === true && (
                    <Button variant="icon" className="size-9 tap-area rounded-full" aria-label={words?.rename} title={words?.rename} onClick={() => setRenaming(i.id)}>
                      <Pencil size={16} {...ic} />
                    </Button>
                  )}
                  {hasBin(i) === true && <RemoveButton label={words?.remove ?? ""} expanded={confirm?.id === i.id} onRemove={() => askDelete(i)} className="me-0.5" />}
                </>
              )}
              {confirm?.id === i.id && (
                <div style={{ width: CONFIRM_WIDTH }} className={cx("absolute top-full mt-1 z-(--z-popover) rounded-lg border border-border bg-popover p-3 shadow-md flex flex-col gap-2", confirm.edge === "start" ? "inset-s-0" : "inset-e-0")} onKeyDown={(e) => e.key === "Escape" && setConfirm(null)}>
                  <span className="text-sm">{words?.confirm}</span>
                  <span className="flex items-center gap-2">
                    <Button
                      variant="destructive"
                      onClick={() => {
                        onDelete?.(i.id);
                        setConfirm(null);
                      }}
                    >
                      {words?.confirmYes}
                    </Button>
                    <Button variant="quiet" onClick={() => setConfirm(null)}>
                      {words?.confirmNo}
                    </Button>
                  </span>
                </div>
              )}
            </li>
          );
        })}
        {add && (
          <li style={slot ? { order: items.length } : undefined}>
            <OtherChip label={add.label} expanded={add.expanded} onClick={add.onClick} />
          </li>
        )}
      </ul>
      {footer}
      {drag?.active === true &&
        byId.get(drag.id) &&
        createPortal(
          <div aria-hidden="true" className="fixed z-(--z-popover) pointer-events-none inline-flex items-center rounded-[10px] bg-secondary shadow-lg cursor-grabbing" style={{ left: drag.x - drag.grabX - drag.origin.x, top: drag.y - drag.grabY - drag.origin.y, width: drag.width }}>
            <span className={cx("sec-chip gap-1.5 ps-2.5", drag.id === value && "sec-chip-on")}>
              <GripVertical size={14} className="opacity-60 shrink-0" {...ic} />
              {drag.id === value && <IconCheck size={16} className="shrink-0" />}
              <MixedName>{defined(byId.get(drag.id), "byId has an entry for drag.id").label}</MixedName>
            </span>
            {drag.id === value && (
              <span className="inline-flex text-foreground">
                {hasRename(defined(byId.get(drag.id), "byId has an entry for drag.id")) && (
                  <span className="size-9 inline-flex items-center justify-center">
                    <Pencil size={16} {...ic} />
                  </span>
                )}
                {hasBin(defined(byId.get(drag.id), "byId has an entry for drag.id")) && (
                  <span className="size-9 max-md:size-target inline-flex items-center justify-center text-muted-foreground">
                    <BinIcon />
                  </span>
                )}
              </span>
            )}
          </div>,
          drag.layer,
        )}
    </section>
  );
}

/** The chip's name as a field: Enter or leaving the field keeps it, Escape goes back. */
export function RenameInput({ initial, placeholder, label, onDone }: { readonly initial: string; readonly placeholder: string; readonly label: string; readonly onDone: (name: string | null) => void }): ReactElement {
  const [value, setValue] = useState(initial);
  const ref = useRef<HTMLInputElement>(null);
  const cancelled = useRef(false);
  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);
  return (
    <input
      ref={ref}
      type="text"
      dir="rtl"
      value={value}
      maxLength={80}
      aria-label={label}
      placeholder={placeholder}
      size={Math.max(10, [...(value || placeholder)].length + 2)}
      onChange={(e) => setValue(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          ref.current?.blur();
        } else if (e.key === "Escape") {
          // the field's own Escape: what holds it (an open case, a sheet) does not close on it too
          e.preventDefault();
          e.stopPropagation();
          cancelled.current = true;
          ref.current?.blur();
        }
      }}
      onBlur={() => onDone(cancelled.current ? null : value.trim())}
      className="min-h-target rounded-[10px] border border-ring bg-background px-3.5 text-sm text-foreground outline-none text-mixed"
    />
  );
}
