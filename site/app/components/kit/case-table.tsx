// A fee's cases laid out by the fee's shape (design-system 11, "Cases and parts"; the layout is lib/fee-deal/layout.ts): inside the cases'
// band, under its head, which says what the price changes by (`ConditionBand`), a table for a fee that changes by one thing (each case a column tile, its head over
// its whole price, a range's steps ascending as a ladder), a grid for two (the first thing down the side, the second across the top, a third as a switch above it, and under a row's
// cells a cell for each part its cells hold alike), and beside the heads a plus that adds a case, a step, a row or a column: a bare one
// after a table's tiles, at the end of a grid's column heads and under its row heads, and a small knob on the line between two heads while
// the pointer rests there, adding exactly there. Each head, row and cell may carry a grip (⋮⋮, lift.tsx), which also lifts it from a mouse press on its own surface
// moved a few pixels (`data-lift-body`), and stand in a drop zone, each cell a knob on its edges that
// stretches it over its neighbours and, where it can be taken away, a small bin in its top end corner; a cell covering its whole row says
// so under its parts. A
// part every case of the fee holds alike stands apart from the table, over it (`EveryCaseParts`); one some neighbouring cases hold alike is
// one cell over their columns. Under a grid's row a plus drawn while the pointer is there opens the toolbox on every case of it. A column
// or a row carried stands as its gap with its cells, and each cell keeps its id, so a move
// slides it. Narrower than a computer's block, the page reads the same cases as rows (`ConditionBand`, `CaseRow`, `CaseGroup`); a table
// wider than its block scrolls inside itself, never widening the page. A table's and a grid's cases are tiles raised on the band. The
// case open stands under the table or the grid, its tile outlined in the action colour. A cell with a
// `copyKey` is one the page copies and pastes on.
import { useId, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode, type RefObject, type ReactElement } from "react";
import { ChartNoAxesColumnIncreasing, Plus } from "lucide-react";
import { LIFT_INNER, onSurface } from "./choice";
import { useCarried } from "./drag-drop";
import { useIsoLayoutEffect } from "../../lib/hooks";
import { cx } from "./cx";
import { KnobButton } from "./knob-button";
import { RemoveButton } from "./remove-button";
import { useReadOnly } from "./read-only";
import { Tag } from "./tag";
import { defined } from "@finance-tool/schema";

const icon = { size: 16, strokeWidth: 1.75, "aria-hidden": true, className: "shrink-0" } as const;
/** The open case's tile or cell: the action colour's outline, as the open case's own. */
const OPEN = "outline-2 -outline-offset-2 outline-primary";
/** A case a host marks (`CaseMark`, the indices page's "בתוכנית"): a hairline in the action colour around it, where it is not open. */
export const MARKED = "outline-1 -outline-offset-1 outline-primary";
// a grid's case is a tile raised on the cases' band (`popover`, 8 px corners, no edge), 12 px in on every side, 6 px between two lines; its
// lines stand together from its top, however tall its row makes it, so its first line stands level with its row's head and the tiles
// beside it (`ROW_HEAD`)
const CELL = "flex min-h-target min-w-0 flex-wrap content-start items-center gap-x-1.5 gap-y-1.5 rounded-md bg-popover p-3 text-sm leading-5";
/** A grid row's head: its words from the top, on the line a tile's first line stands on (the tile's 12 px padding over a 20 px line). */
const ROW_HEAD = "pt-3 leading-5";

/** A click on a cell opens its case, its padding too, unless it fell on something with a tap of its own (a figure, a field, a grip, a knob). */
const opener = (onOpen?: () => void) => (onOpen ? (e: MouseEvent) => onSurface(e) && onOpen() : undefined);

/**
 * The keys of a table's or a grid's cells, as a spreadsheet's: the arrows move between cells (right to left: the left arrow goes on to
 * the next column in reading order), Home and End to the row's ends, Tab and Shift+Tab to the next and the previous cell (past the last,
 * the focus leaves the table); Enter edits the cell's one figure, or opens its case where it holds more; Delete takes it away where it
 * can be; Shift with an arrow stretches it over its neighbour or back; Esc, in a figure's field, goes back to the cell. One cell is in the
 * Tab order at a time (the last one focused), so the table is one stop. Each cell is named by its row's head and its column's.
 */
function useCellKeys() {
  const id = useId();
  const [active, setActive] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const cells = () => [...(root.current?.querySelectorAll<HTMLElement>("[role=gridcell]") ?? [])];
  const pos = (el: HTMLElement) => ({ row: Number(el.dataset.row), rows: Number(el.dataset.rows ?? 1), from: Number(el.dataset.from), span: Number(el.dataset.span) });
  const go = (el: HTMLElement | undefined): boolean => {
    if (!el) return false;
    el.focus();
    return true;
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    const target = e.target as HTMLElement;
    const cell = target.closest<HTMLElement>("[role=gridcell]");
    if (!cell || !(root.current?.contains(cell) === true)) return;
    // in a figure's field: Esc goes back to the cell once the field has put its figure back
    if (target !== cell) {
      if (e.key === "Escape") requestAnimationFrame(() => cell.isConnected && cell.focus());
      return;
    }
    const all = cells();
    const here = pos(cell);
    // a cell down over several rows stands in each of them
    const inRow = (row: number) => all.filter((c) => pos(c).row <= row && row < pos(c).row + pos(c).rows).toSorted((a, b) => pos(a).from - pos(b).from);
    const at = (row: number, col: number) => inRow(row).find((c) => pos(c).from <= col && col < pos(c).from + pos(c).span);
    const step = e.key === "ArrowLeft" ? 1 : e.key === "ArrowRight" ? -1 : 0;
    const vstep = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    let moved = false;
    if ((step || vstep) && e.shiftKey) {
      cell.dispatchEvent(new CustomEvent("cell-stretch", { detail: step ? { axis: "x", by: step } : { axis: "y", by: vstep } }));
      moved = true;
    } else if (step) moved = go(at(here.row, step > 0 ? here.from + here.span : here.from - 1));
    else if (vstep) moved = go(at(vstep > 0 ? here.row + here.rows : here.row - 1, here.from));
    else if (e.key === "Home") moved = go(inRow(here.row)[0]);
    else if (e.key === "End") moved = go(inRow(here.row).at(-1));
    else if (e.key === "Tab") {
      const order = [...all].toSorted((a, b) => pos(a).row - pos(b).row || pos(a).from - pos(b).from);
      moved = go(order[order.indexOf(cell) + (e.shiftKey ? -1 : 1)]);
    } else if (e.key === "Enter" || e.key === "F2") {
      const figures = cell.querySelectorAll<HTMLElement>("[data-edit-in-place='']");
      if (figures.length === 1) defined(figures[0], "figures has a first item").click();
      else cell.dispatchEvent(new CustomEvent("cell-open"));
      moved = true;
    } else if (e.key === "Delete") {
      cell.dispatchEvent(new CustomEvent("cell-remove"));
      moved = true;
    }
    if (moved) e.preventDefault();
  };
  /**
   * What a cell spreads: its role and place (`row`, the line it stands on, and the lines it spans), its names (its row's head, `head` where
   * the row has more lines than one, its column's, its own words), and the Tab order's one stop.
   */
  const cellProps = (row: number, from: number, span: number, first: boolean, rows = 1, head = row) => {
    const key = `${row}:${from}`;
    return {
      role: "gridcell",
      "data-row": row,
      "data-rows": rows,
      "data-from": from,
      "data-span": span,
      tabIndex: (active === null ? first : active === key) ? 0 : -1,
      "aria-labelledby": `${id}-r${head} ${id}-c${from} ${id}-x${key}`,
      onFocus: (e: { readonly target: EventTarget; readonly currentTarget: EventTarget }) => e.target === e.currentTarget && setActive(key),
    };
  };
  return { root, onKeyDown, cellProps, headId: (k: number) => `${id}-c${k}`, rowId: (j: number) => `${id}-r${j}`, wordsId: (row: number, from: number) => `${id}-x${row}:${from}` };
}

/** The focus ring of a cell, and the events its keys send it (`useCellKeys`): open, take away, stretch. */
const CELL_FOCUS = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring";
function cellEvents(el: HTMLElement | null, hands: { readonly onOpen?: () => void; readonly onRemove?: () => void; readonly onStretch?: (by: 1 | -1) => void; readonly onStretchDown?: (by: 1 | -1) => void }) {
  if (!el) return;
  const open = (): void | undefined => hands.onOpen?.();
  const remove = (): void | undefined => hands.onRemove?.();
  const stretch = (e: Event): void => {
    const d = (e as CustomEvent<{ readonly axis: "x" | "y"; readonly by: 1 | -1 }>).detail;
    (d.axis === "x" ? hands.onStretch : hands.onStretchDown)?.(d.by);
  };
  el.addEventListener("cell-open", open);
  el.addEventListener("cell-remove", remove);
  el.addEventListener("cell-stretch", stretch);
  return () => {
    el.removeEventListener("cell-open", open);
    el.removeEventListener("cell-remove", remove);
    el.removeEventListener("cell-stretch", stretch);
  };
}

/** Read as rows, the parts one cell holds for every case, said once: its lead (the thing's any-words, "בכל מסלול:") and the parts, in a quiet line above the rows. */
export function SharedLine({ lead, children }: { readonly lead: ReactNode; readonly children: ReactNode }): ReactElement {
  return (
    <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-sm">
      <span className="text-muted-foreground">{lead}</span>
      {children}
    </div>
  );
}

/** What an add slot says and does: its words after the plus, and its tap (at the slot, for a question that hangs from it); `expanded` while its question is open. */
export interface AddSpec {
  readonly label: string;
  /** Its spoken name, where its words alone do not say where it adds ("להוסיף מקרה כאן: מק״מ · בסניף"). */
  readonly spoken?: string;
  readonly onAdd: (at: HTMLElement) => void;
  readonly expanded?: boolean;
}

/**
 * What adds a new case, row or column where it stands in the table's own room: where the cases read as rows, a dashed frame as wide as
 * what it is under, a plus and its words in the action colour; in a table's or a grid's place no case holds (`bare`), the whole place is
 * the button, drawn as nothing but the bare muted plus the heads have, in its middle (founder, 2026-11-23), its words spoken and in its
 * title. Beside the heads the add is a bare plus (`TileAdd`), or, on the line between two heads, a plus knob (`BetweenAdd`).
 */
export function AddSlot({ add, className, bare }: { readonly add: AddSpec; readonly className?: string; readonly bare?: boolean }): ReactElement | null {
  if (useReadOnly()) return null;
  if (bare === true)
    return (
      <button
        type="button"
        data-add-slot="place"
        aria-expanded={add.expanded}
        aria-label={add.spoken ?? add.label}
        title={add.spoken ?? add.label}
        onClick={(e) => add.onAdd(e.currentTarget)}
        className={cx("flex min-h-target w-full items-center justify-center rounded-md text-muted-foreground resting:hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring", add.expanded && "text-foreground", className)}
      >
        <Plus size={14} strokeWidth={2} />
      </button>
    );
  return (
    <button
      type="button"
      data-add-slot="row"
      aria-expanded={add.expanded}
      aria-label={add.spoken}
      onClick={(e) => add.onAdd(e.currentTarget)}
      className={cx(
        "inline-flex min-h-target w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-primary px-3 text-sm text-primary transition-colors duration-(--duration-fast) resting:hover:bg-accent",
        add.expanded && "bg-accent",
        className,
      )}
    >
      <Plus {...icon} />
      {add.label}
    </button>
  );
}

/**
 * A bare muted plus, no frame, that adds a case, a step, a row or a column (`add`, its words spoken and in its title): after a table's
 * tiles level with their heads (founder, 2026-11-19), at the end of a grid's column heads level with their words, and under a grid's row
 * heads at their start (founder, 2026-11-20). Its press is 44 px both ways, in a place at least that wide, so it pokes past nothing;
 * `className` places the plus in that place (default: in its middle).
 */
function TileAdd({ add, style, className = "items-center justify-center" }: { readonly add: AddSpec; readonly style: CSSProperties; readonly className?: string }): ReactElement | null {
  if (useReadOnly()) return null;
  return (
    <div style={style} className={cx("flex min-w-target", className)}>
      <button
        type="button"
        aria-label={add.spoken ?? add.label}
        title={add.spoken ?? add.label}
        aria-expanded={add.expanded}
        data-head-add=""
        onClick={(e) => add.onAdd(e.currentTarget)}
        className={cx("tap-wide flex size-5 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring", add.expanded && "text-foreground")}
      >
        <Plus size={14} strokeWidth={2} aria-hidden />
      </button>
    </div>
  );
}

/**
 * The plus on the line between two heads that adds a new column (`axis` x, the line at the inline end of the head it stands with) or a
 * new row (`axis` y, the line under it) exactly there (`add`). It takes no room: a zero-wide place at that edge holds a strip 16 px across
 * straddling the gap between the heads (a grid's row's: centred on the line in the room between two rows), and the knob is drawn only while a fine pointer rests on that strip (app.css,
 * `data-between-add`); the keyboard and touch reach the same through the head's menu ("הוספה לפני", "הוספה אחרי"). Under a figure's own
 * box: a figure in a head beside it keeps its press.
 */
function BetweenAdd({ add, axis, style }: { readonly add: AddSpec; readonly axis: "x" | "y"; readonly style: CSSProperties }): ReactElement {
  return (
    <div style={style} className={cx("pointer-events-none relative", axis === "x" ? "w-0 justify-self-end" : "h-0 self-center")}>
      <div data-between-add={axis} className={cx("absolute flex items-center justify-center", axis === "x" ? "inset-y-0 -inset-e-3 w-4" : "inset-x-0 -top-2 h-4")}>
        <KnobButton icon={Plus} label={add.spoken ?? add.label} tabIndex={-1} expanded={add.expanded} onClick={(e) => add.onAdd(e.currentTarget)} />
      </div>
    </div>
  );
}

/**
 * A head's room for its grip: the grip stands over the head's start edge, centred down it (app.css, `data-grip-box`, 2 px in and 20 px
 * wide), and the head's words start 28 px in, so at any length the grip covers none of them.
 */
const GRIP_ROOM = "ps-7";

/**
 * A tile's head: 40 px at least, 9 px over and under its words and 12 px beside them (the grip's room at its start, `GRIP_ROOM`), over a
 * 1 px line across the tile; its words at its foot, so the heads of a row stand on one line, a head that wraps growing the row for all.
 */
const TILE_HEAD = "relative flex h-full min-h-10 min-w-0 items-end gap-1.5 rounded-t-md border-b border-border pe-3 py-[9px] text-sm font-medium leading-5";

/**
 * A column's head that opens its case: one button over the whole head (`label`, its spoken name), its press reaching 2 px past the head
 * above and below, so a head 40 px tall takes a 44 px press; the words drawn on it; a control inside (a step's top typed in place, marked
 * `data-lift`) keeps its own tap.
 */
function OpenHead({ label, onOpen, onRename, range, grip, children }: { readonly label: string; readonly onOpen: () => void; readonly onRename?: (() => void) | undefined; readonly range?: boolean; readonly grip?: ReactNode; readonly children: ReactNode }): ReactElement {
  return (
    <div data-case-head="" data-liftable="" data-lift-body="" className={cx("group cursor-pointer", TILE_HEAD, grip ? GRIP_ROOM : "ps-3", LIFT_INNER)}>
      <button type="button" data-pick-card aria-label={label} onClick={onOpen} onDoubleClick={onRename} className="absolute inset-0 w-full rounded-t-md resting:group-hover:bg-accent after:absolute after:inset-x-0 after:-inset-y-0.5 after:z-[1] after:content-[''] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring" />
      {grip}
      {range === true && <ChartNoAxesColumnIncreasing {...icon} className="relative mb-0.5 shrink-0 text-when-ink pointer-events-none" />}
      <div data-head-words="" className="[&_input]:w-full [&_input]:min-w-0 relative flex min-w-0 flex-wrap items-center gap-x-1 gap-y-1 pointer-events-none [&_[data-lift]]:pointer-events-auto [&_input]:pointer-events-auto">{children}</div>
    </div>
  );
}

/** A column's head that opens nothing (a value no case names): its words at its foot, as an `OpenHead`'s, and its grip. */
function StillHead({ grip, onRename, children }: { readonly grip?: ReactNode; readonly onRename?: (() => void) | undefined; readonly children: ReactNode }): ReactElement {
  return (
    <div onDoubleClick={onRename} data-case-head="" data-liftable="" data-lift-body="" className={cx(TILE_HEAD, grip ? GRIP_ROOM : "ps-3")}>
      {grip}
      <div data-head-words="" className="[&_input]:w-full [&_input]:min-w-0 relative flex min-w-0 flex-wrap items-center gap-x-1 gap-y-1">{children}</div>
    </div>
  );
}

/**
 * What a cell may carry beside its content: a grip that lifts it (`grip`), knobs on its edges that stretch it (`knobs`), the words that it
 * covers its whole row (`whole`), and whether a knob's stretch reaches it now (`lit`), with what it would then show (`fill`).
 */
export interface CellExtras {
  readonly grip?: ReactNode;
  readonly knobs?: ReactNode;
  readonly whole?: ReactNode;
  readonly lit?: boolean;
  /** While a knob's stretch reaches the cell: the price it would take, shown in it as it would stand. */
  readonly fill?: ReactNode;
  /** Delete on the cell: what its grip's bin does. */
  readonly onRemove?: () => void;
  /** With `onRemove`, the spoken name of the small bin in the cell's top end corner (`CellBin`, "למחוק: מקסימום · מק״מ"). */
  readonly removeLabel?: string;
  /** Shift with an arrow on the cell: its knob's stretch by one column (1: on in reading order, -1: back). */
  readonly onStretch?: (by: 1 | -1) => void;
  /** Shift with the down or up arrow on a grid's cell: its stretch by one row (1: down, -1: back up). */
  readonly onStretchDown?: (by: 1 | -1) => void;
  /** Wraps the cell (a `DropZone` for its case). */
  readonly zone?: (cell: ReactNode) => ReactNode;
  /** Its key for the page's copy and paste (`data-copy-key`): Ctrl+C copies it where it has the focus, Ctrl+V pastes on it. */
  readonly copyKey?: string;
  /** Its price misses a figure (an empty box in it): what is missing, said on a line under its content ("חסר הסכום ליחידה."), the cell's edge dashed. */
  readonly missing?: ReactNode;
}

/**
 * A cell's own bin (`removeLabel`, `onRemove`; `RemoveButton knob`): inside the cell's top end corner, 6 px from both edges, clear of the knob's
 * strip along the end edge; the cell's lines keep that corner free (`BIN_ROOM`), so it covers none of them. Its tap area reaches 44 px tall in the controls'
 * layer, under every figure's own box, so a figure it reaches keeps its press. Drawn only on a fine pointer, while the cell is under it or
 * has the keyboard's focus, and never while something is carried (app.css); touch takes a cell away by its grip's menu or a long press.
 */
function CellBin({ label, onRemove }: { readonly label: string; readonly onRemove: () => void }): ReactElement {
  return (
    <span data-cell-bin-box="" className="absolute top-1.5 inset-e-1.5 h-5 w-5">
      <RemoveButton knob cell label={label} onRemove={onRemove} />
    </span>
  );
}

/** The bin a cell carries, where it can be taken away. */
const binOf = (cell: CellExtras) => (cell.onRemove && cell.removeLabel !== undefined && cell.removeLabel !== "" ? <CellBin label={cell.removeLabel} onRemove={cell.onRemove} /> : null);
/** A cell with a bin keeps its top end corner free for it: its lines end 30 px from its end edge, clear of the bin (6 px in, 20 px wide). */
const BIN_ROOM = "pe-[1.875rem]";
const binRoom = (cell: CellExtras) => (cell.onRemove && cell.removeLabel !== undefined && cell.removeLabel !== "" ? BIN_ROOM : undefined);

/**
 * A cell read-only (`ReadOnly`): what it shows, with nothing that changes it or opens its case (its tap, its keys' hands, its grip,
 * knobs and bin, its copy and paste).
 */
const stillCell = <C extends CellExtras & { readonly onOpen?: () => void }>(c: C): C => ({ ...c, onOpen: undefined, onRemove: undefined, onStretch: undefined, onStretchDown: undefined, grip: undefined, knobs: undefined, copyKey: undefined });
/** A head read-only: its words, with no grip and no rename. */
const stillHead = <H extends { readonly grip?: ReactNode; readonly onRename?: () => void }>(h: H): H => ({ ...h, grip: undefined, onRename: undefined });

/** What a cell the page copies and pastes on spreads: its key. */
const copyAttr = (key: string | undefined) => (key !== undefined ? { "data-copy-key": key } : {});

/** A knob's stretch reaching a cell: the action colour's outline, the cell taking the price it would cover. */
const LIT = "outline-2 -outline-offset-2 outline-primary bg-accent";

/** A cell whose price misses a figure (`CellExtras.missing`): a dashed edge in the foreground ink, where it is neither open nor lit. */
export const MISSING = "outline-[1.5px] -outline-offset-[1.5px] outline-dashed outline-foreground";
const missingEdge = (cell: CellExtras & { readonly open?: boolean }) => (cell.missing != null && !(cell.open === true) && !(cell.lit === true) ? MISSING : undefined);
/** The line under a cell's content that says what its price misses. */
const missingLine = (cell: CellExtras) => (cell.missing != null ? <span className="basis-full text-foreground">{cell.missing}</span> : null);

/**
 * A host's mark on a case (the indices page's "בתוכנית": the case its plan reads, with the years it spends there): a teal chip, on a table
 * across its tile's top edge at its start (`edge`), over nothing of the head, on a grid's cell and a case read as a row among its words;
 * the case it marks is outlined in a hairline of the same colour (`MARKED`) while it is not open. The host gives its words; /deal marks
 * no case.
 */
export function CaseMark({ edge, children }: { readonly edge?: boolean; readonly children: ReactNode }): ReactElement {
  const tag = <Tag tone="primary">{children}</Tag>;
  return edge === true ? <span className="absolute top-0 inset-s-2 z-[2] -translate-y-1/2">{tag}</span> : tag;
}

/** What a cell shows: its own content, or, while a knob's stretch reaches it, the price it would take, faint until it is let go. */
function CellBody({ content, fill, lit }: { readonly content: ReactNode; readonly fill?: ReactNode; readonly lit?: boolean }): ReactElement {
  return lit === true && fill !== undefined ? <span className="contents [&>*]:opacity-80" data-reach-fill="">{fill}</span> : <>{content}</>;
}

/**
 * A table's column: its case's id, its head's words, the head's spoken name and tap, whether its case is open, and its grip. A column of a
 * value no case names (`empty`) has a head that opens nothing and, under it, over every row, the dashed slot that adds its case.
 */
export interface CaseColumn {
  readonly id: string;
  readonly head: ReactNode;
  readonly label: string;
  readonly onOpen: () => void;
  readonly empty?: AddSpec;
  readonly open?: boolean;
  readonly grip?: ReactNode;
  /** The item its grip lifts: while it is carried, the column's own cells stand as its gap too. */
  readonly liftItem?: string;
  /** Wraps the head (a `DropZone` for its case). */
  readonly zone?: (head: ReactNode) => ReactNode;
  /** A double-click on the head: its value renamed in place (the page puts the field in `head`). */
  readonly onRename?: () => void;
  /** A host's mark on the case (`CaseMark`): across the top edge of its tile, at its start. */
  readonly mark?: ReactNode;
}

/**
 * A row of a table's cells, under the tiles' heads: each cell spanning `span` columns from `from`, the case its tap opens; a cell whose
 * `content` is null (a case with no price yet) is an empty place, which still takes a drop (`zone`). A cell's `id` keeps it the same cell
 * when its column moves, so it slides there.
 */
export interface CaseTableRow {
  readonly id: string;
  readonly cells: readonly ({ readonly id?: string; readonly from: number; readonly span: number; readonly onOpen?: () => void; readonly content: ReactNode } & CellExtras)[];
}

/** A cell's place in a grid: its columns, after the row heads' column, on its track. */
const placeOf = (from: number, span: number, track: number) => ({ gridColumn: `${from + 2} / span ${span}`, gridRow: track });

/** The column whose grip lifted the thing carried now, by its place; -1 where none. */
const carriedAt = (heads: readonly { readonly liftItem?: string }[], carried: string | null) => (carried === null ? -1 : heads.findIndex((h) => h.liftItem === carried));

/** The places between `n` heads that take an insert: each `k` from 1 to `n - 1` (between head `k - 1` and head `k`) whose add is given. */
const betweenOf = (n: number, insert: (k: number) => AddSpec | null) => Array.from({ length: Math.max(0, n - 1) }, (_, i) => ({ k: i + 1, add: insert(i + 1) })).filter((x): x is { readonly k: number; readonly add: AddSpec } => x.add !== null);

/**
 * The plus under a grid's row that opens the toolbox on every case of it (`add`): a small knob like a cell's stretch knob, in the
 * middle of the row's foot, its words only spoken and in its title; drawn only while the pointer is over the row or the focus is in it
 * (`data-row-add`, app.css), straddling the room under it, so it takes none and moves nothing. The keyboard and touch reach the same
 * through the row head's menu.
 */
function RowAdd({ add, style }: { readonly add: AddSpec; readonly style: CSSProperties }): ReactElement {
  // in the controls' layer (app.css, "The tap area"): over the cells and the figures' areas, under every figure's own box, so where it
  // reaches the next row's first line, a press on a figure there is still the figure's
  return (
    <div style={style} className="relative h-0 self-end">
      <KnobButton icon={Plus} label={add.spoken ?? add.label} tabIndex={-1} expanded={add.expanded} data-row-add="" onClick={(e) => add.onAdd(e.currentTarget)} className="absolute top-0 left-1/2 z-[1] -translate-x-1/2 -translate-y-1/2" />
    </div>
  );
}

/** A table's cell on its tile: no fill or edge of its own, 12 px beside its lines and 10 px over and under them, 6 px between two lines. */
const TILE_CELL = "flex min-h-target min-w-0 flex-wrap content-start items-center gap-x-1.5 gap-y-1.5 rounded-b-md px-3 py-2.5 text-sm leading-5";

/**
 * A fee that changes by one thing, as a table (founder, 2026-11-19): each case a column tile, raised on the cases' band (`popover`, 8 px
 * corners, no edge), 8 px apart and all as tall as the tallest, flush with the card's padding (the 2 px over them, where their heads'
 * presses reach, stands in the room above); a tile's head (`columns`, a head that opens its case) over a 1 px line
 * across it, then its cells (`rows`); the open case's whole tile outlined in the action colour. After the tiles, level with their heads,
 * a bare plus that adds a case or a step (`add`); `insert`, the plus on the line between column `k - 1` and column `k` that adds one there
 * (none where it gives nothing). `ladder`: the thing is a range, its steps ascending, each head with the range's icon. `foot`: what stands under the table (the bin while something is lifted,
 * laid over what follows: the table is the element it is placed by). Wider than its block, it scrolls inside itself, sideways only: what
 * reaches past its foot for a moment (a cell sliding into place) never gives it a scrollbar down.
 */
export function CaseTable(props: { readonly columns: readonly CaseColumn[]; readonly rows: readonly CaseTableRow[]; readonly add?: AddSpec; readonly insert?: (k: number) => AddSpec | null; readonly ladder?: boolean; readonly foot?: ReactNode; /** The table's spoken name: its fee's. */ readonly label?: string }): ReactElement {
  // read-only (`ReadOnly`): no add, no grip, no head or cell that opens or changes its case
  const still = useReadOnly();
  const { columns, rows, add, insert, ladder, foot, label } = still ? { ...props, columns: props.columns.map(stillHead), rows: props.rows.map((r) => ({ ...r, cells: r.cells.map(stillCell) })), add: undefined, insert: undefined } : props;
  const n = columns.length;
  const keys = useCellKeys();
  const gapCol = carriedAt(columns, useCarried());
  // a ladder's head holds a step's two bounds and its top's box, on one line where they fit, else wrapped inside the column
  const template = `repeat(${n}, minmax(${ladder === true ? "11rem" : "7.5rem"}, 1fr))${add ? " max-content" : ""}`;
  /** A tile's place: its column, from the heads' line down over every row. */
  const tile = (k: number) => ({ gridColumn: k + 1, gridRow: `1 / span ${rows.length + 1}` });
  const at = (from: number, span: number, row: number) => ({ gridColumn: `${from + 1} / span ${span}`, gridRow: row });
  // a mark across a tile's top edge takes the room over the tiles, inside the table, which clips what passes its edge
  const marked = columns.some((c) => c.mark != null && !c.empty);
  return (
    <div className="relative flex flex-col gap-2">
      <div ref={keys.root} role="grid" aria-label={label} onKeyDown={keys.onKeyDown} data-case-table="" data-span-table="" className={cx("group/table grid items-stretch gap-x-2 overflow-x-auto overflow-y-hidden pb-2", marked ? "pt-3" : "-mt-0.5 pt-0.5")} style={{ gridTemplateColumns: template }}>
        {/* first, so every head and cell stands on its tile */}
        {columns.map((c, k) => (
          <span key={`tile:${c.id}`} aria-hidden data-flip="" data-case-tile="" className="rounded-md bg-popover" style={tile(k)} />
        ))}
        <div role="row" className="contents">
          {columns.map((c, k) => {
            const head = c.empty || still ? (
              <StillHead key={c.id} grip={c.grip} onRename={c.onRename}>
                {c.head}
              </StillHead>
            ) : (
              <OpenHead key={c.id} label={c.label} onOpen={c.onOpen} onRename={c.onRename} range={ladder} grip={c.grip}>
                {c.head}
              </OpenHead>
            );
            return (
              // every head fills the row's height: the heads of all the tiles are as tall as the tallest
              <div key={c.id} role="columnheader" id={keys.headId(k)} data-col={k} className="flex min-w-0 *:w-full" style={{ gridColumn: k + 1, gridRow: 1 }}>
                {c.zone ? c.zone(head) : head}
              </div>
            );
          })}
          {add && <TileAdd add={add} style={{ gridColumn: n + 1, gridRow: 1 }} />}
          {insert && betweenOf(n, insert).map(({ k, add: a }) => <BetweenAdd key={`between:${k}`} add={a} axis="x" style={{ gridColumn: k, gridRow: 1 }} />)}
        </div>
        {rows.map((r, j) => (
          <div key={r.id} role="row" className="contents">
            {r.cells.map((cell, i) => {
              const place = at(cell.from, cell.span, j + 2);
              const cp = keys.cellProps(j, cell.from, cell.span, j === 0 && i === 0);
              const hands = { onOpen: cell.onOpen, onRemove: cell.onRemove, onStretch: cell.onStretch };
              const gap = gapCol >= 0 && cell.from === gapCol && cell.span === 1;
              if (cell.content === null) {
                // a case with no price yet: an empty place, no cell drawn; it still takes a part dropped on it, and shows the price a
                // knob's stretch would give it
                const empty = (
                  <span {...cp} {...copyAttr(cell.copyKey)} ref={(el) => cellEvents(el, hands)} data-flip="" className={cx("flex h-full min-h-target rounded-b-md", CELL_FOCUS, cell.lit && cx(TILE_CELL, LIT))}>
                    <span id={keys.wordsId(j, cell.from)} className="contents">
                      {cell.lit === true && cell.fill !== undefined && <CellBody content={null} fill={cell.fill} lit />}
                    </span>
                  </span>
                );
                return (
                  <div key={cell.id ?? `@${cell.from}`} style={place} className="*:h-full">
                    {cell.zone ? cell.zone(empty) : empty}
                  </div>
                );
              }
              const el = (
                <div {...cp} {...copyAttr(cell.copyKey)} ref={(el) => cellEvents(el, hands)} data-liftable="" data-lift-body="" data-lifted={gap ? "" : undefined} onClick={opener(cell.onOpen)} className={cx(TILE_CELL, CELL_FOCUS, "group/cell relative h-full", binRoom(cell), cell.onOpen && "cursor-pointer resting:hover:bg-accent", cell.lit && LIT, missingEdge(cell))}>
                  {cell.grip}
                  <span id={keys.wordsId(j, cell.from)} className="contents">
                    <CellBody content={cell.content} fill={cell.fill} lit={cell.lit} />
                    {cell.whole && <span className="basis-full text-muted-foreground">{cell.whole}</span>}
                    {!(cell.lit === true) && missingLine(cell)}
                  </span>
                  {cell.knobs}
                  {binOf(cell)}
                </div>
              );
              return (
                <div key={cell.id ?? `@${cell.from}`} style={place} className="min-w-0 *:h-full">
                  {cell.zone ? cell.zone(el) : el}
                </div>
              );
            })}
          </div>
        ))}
        {columns.map((c, k) =>
          c.empty ? (
            // a value no case names: under its head, over every row of its tile, the slot that adds its case
            <div key={`empty:${c.id}`} style={{ gridColumn: k + 1, gridRow: `2 / span ${Math.max(rows.length, 1)}` }} data-flip="" className="px-3 py-2.5 *:h-full">
              <AddSlot bare add={c.empty} />
            </div>
          ) : null,
        )}
        {/* last, so the open tile's outline is drawn over its head and cells, which take no press of it */}
        {columns.map((c, k) => ((c.open === true || c.mark != null) && !c.empty ? <span key={`open:${c.id}`} aria-hidden data-flip="" className={cx("pointer-events-none relative rounded-md", c.open === true ? OPEN : MARKED)} style={tile(k)} /> : null))}
        {columns.map((c, k) =>
          c.mark != null && !c.empty ? (
            <span key={`mark:${c.id}`} data-flip="" className="pointer-events-none relative self-start" style={{ gridColumn: k + 1, gridRow: 1 }}>
              <CaseMark edge>{c.mark}</CaseMark>
            </span>
          ) : null,
        )}
      </div>
      {foot}
    </div>
  );
}

/** A part said once for every case of a fee (`EveryCaseParts`): its id, its words, and what a table's cell carries beside them. */
export interface EveryCaseCell extends Pick<CellExtras, "grip" | "onRemove" | "removeLabel" | "copyKey" | "missing"> {
  readonly id: string;
  readonly content: ReactNode;
}

/**
 * The parts every case of a fee holds alike, standing apart from its table or grid, inside the fee's card under its name's line (founder,
 * 2026-11-20): one cell each, with a table's cell's look (`popover`, 8 px corners, its kind's dot and words as a cell says them, figures
 * edited in place), as wide as its words, in a row that wraps; each focusable, its grip before it, its small bin in its corner (`CellBin`),
 * Delete taking it away and Enter editing its one figure, as a table's cell. No any-words under them: standing outside the table says they
 * hold for every case. `asking`: a part being added to them all that asks its amount first (a `PartEdit`), after the cells. After them,
 * `add`, a quiet button, its plus and words in the muted ink ("+ חלק לכל המקרים"), lit under the pointer, 44 px tall. `zone` wraps the
 * whole row (a drop zone: what lands there goes into every case). `label` is the row's spoken name. Nothing is drawn with no cell, no ask
 * and no add.
 */
export function EveryCaseParts({ label, cells, asking, add, zone }: { readonly label: string; readonly cells: readonly EveryCaseCell[]; readonly asking?: ReactNode; readonly add?: AddSpec; readonly zone?: (row: ReactNode) => ReactNode }) {
  // read-only (`ReadOnly`): the parts as plain words in a row, no cell's frame to look like a field, nothing that changes them
  if (useReadOnly())
    return cells.length === 0 ? null : (
      <div role="group" aria-label={label} className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        {cells.map((cell) => (
          <span key={cell.id} className="inline-flex max-w-full flex-wrap items-center">
            {cell.content}
            {missingLine(cell)}
          </span>
        ))}
      </div>
    );
  if (cells.length === 0 && !asking && !add) return null;
  const onKeyDown = (cell: EveryCaseCell) => (e: KeyboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    const at = e.currentTarget;
    // in a figure's field: Esc goes back to the cell once the field has put its figure back
    if (target !== at) {
      if (e.key === "Escape") requestAnimationFrame(() => at.isConnected && at.focus());
      return;
    }
    if (e.key === "Enter" || e.key === "F2") {
      const figures = target.querySelectorAll<HTMLElement>("[data-edit-in-place='']");
      if (figures.length === 1) defined(figures[0], "figures has a first item").click();
      e.preventDefault();
    } else if (e.key === "Delete" && cell.onRemove) {
      cell.onRemove();
      e.preventDefault();
    }
  };
  const row = (
    <div role="group" aria-label={label} data-every-case="" className="flex flex-wrap items-center gap-2">
      {cells.map((cell) => (
        <div key={cell.id} tabIndex={0} {...copyAttr(cell.copyKey)} data-liftable="" data-lift-body="" data-every-cell={cell.id} onKeyDown={onKeyDown(cell)} className={cx(CELL, CELL_FOCUS, "group/cell relative max-w-full", binRoom(cell), missingEdge(cell))}>
          {cell.grip}
          {cell.content}
          {missingLine(cell)}
          {binOf(cell)}
        </div>
      ))}
      {asking}
      {add && (
        <button
          type="button"
          aria-label={add.spoken}
          aria-expanded={add.expanded}
          onClick={(e) => add.onAdd(e.currentTarget)}
          className={cx("inline-flex min-h-target items-center gap-1.5 rounded-md px-3 text-sm text-muted-foreground transition-colors duration-(--duration-fast) hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring", add.expanded && "bg-accent")}
        >
          <Plus {...icon} />
          {add.label}
        </button>
      )}
    </div>
  );
  return zone ? zone(row) : row;
}

/** A grid's row or column head: its value's words, its grip and its drop zone; `liftItem`, the item its grip lifts (its cells then stand as its gap too). */
export interface GridHead {
  readonly id: string;
  readonly head: ReactNode;
  readonly grip?: ReactNode;
  readonly liftItem?: string;
  readonly zone?: (head: ReactNode) => ReactNode;
  /** A double-click on the head: its value renamed in place (the page puts the field in `head`). */
  readonly onRename?: () => void;
}

/** A cell of one part row under a grid's row: the columns it spans, the parts its cases hold alike there, and its tap. */
export interface PartCellView extends CellExtras {
  readonly from: number;
  readonly span: number;
  readonly content: ReactNode;
  readonly onOpen?: () => void;
  readonly open?: boolean;
}

/**
 * A grid's cell: the columns it spans; its case's parts (`content`), its tap, whether it is open, and the words of a case
 * on any value across ("בכל ערוץ") after its parts; or, for a place no case holds, `empty`, the dashed slot that adds a case there. Its `id`
 * keeps it the same cell when its row or column moves, so it slides there.
 */
export interface GridCellView extends CellExtras {
  readonly id?: string;
  readonly from: number;
  readonly span: number;
  /** The rows it spans down, where more than its own; the cells it covers in the rows under it are not given. */
  readonly down?: number;
  readonly content?: ReactNode;
  readonly onOpen?: () => void;
  readonly open?: boolean;
  readonly across?: ReactNode;
  readonly empty?: AddSpec;
  /** A host's mark on the case (`CaseMark`): on its own line at the top of its cell. */
  readonly mark?: ReactNode;
}

/**
 * A case grid's row tracks held while something is carried (kit/lift.tsx: what a place shows never moves the page): each at the size it
 * had when the thing was lifted, found by what stands on it (`keys`, one per track in order), so a line a preview adds or takes away under
 * a row moves no other row's size onto its neighbour. A track the preview adds takes its own height; one it takes away is gone. A cell a
 * preview draws taller than its held row reads over the rows under it (app.css, `data-carry-tracks`).
 */
function useHeldTracks(root: RefObject<HTMLDivElement | null>, carrying: boolean, keys: readonly string[]): void {
  const held = useRef<ReadonlyMap<string, string> | null>(null);
  useIsoLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    if (!carrying) {
      held.current = null;
      el.style.gridTemplateRows = "";
      return;
    }
    if (!held.current) {
      // read once, as the grid stood when the thing was lifted, to the fraction of a pixel (a rounded size would move the page by it)
      const sizes = getComputedStyle(el).gridTemplateRows.split(/\s+/).filter(Boolean);
      held.current = sizes.length === keys.length ? new Map(keys.map((k, i) => [k, defined(sizes[i], "i is inside sizes")])) : new Map();
    }
    const sizes = held.current;
    el.style.gridTemplateRows = sizes.size ? keys.map((k) => sizes.get(k) ?? "auto").join(" ") : "";
  });
}

/**
 * A grid's head, its grip and its words, filling its place so the whole head is what is lifted and dropped on, its words at its start: a
 * row's as tall as its row and its lines, its words from the top on its tiles' first line; a column's as wide as its column, its words at
 * the foot of its row over a 1 px line in the border's colour, so the heads stand on one line (founder, 2026-11-20). Its grip stands at its
 * start edge, centred down it, and its words start beside the grip's room (`GRIP_ROOM`), so the grip covers none of them.
 */
function HeadWords({ head, end, grip, onRename }: { readonly head: ReactNode; readonly end?: boolean; readonly grip?: ReactNode; readonly onRename?: (() => void) | undefined }): ReactElement {
  return (
    <div onDoubleClick={onRename} data-case-head="" data-liftable="" data-lift-body="" className={cx("flex h-full min-w-0 flex-col items-start gap-0.5 text-start text-sm", end === true ? cx("justify-end rounded-t-md border-b border-border pt-1 pb-2 pe-3 leading-5", grip ? GRIP_ROOM : "ps-3") : cx("justify-start rounded-md pe-1", ROW_HEAD, grip ? GRIP_ROOM : "ps-1"))}>
      {grip}
      <div data-head-words="" className="[&_input]:w-full [&_input]:min-w-0 min-w-0 max-w-full font-medium">
        {head}
      </div>
    </div>
  );
}

/**
 * A grid's corner, over the row heads and beside the column heads: what the two things are, split by a 1 px diagonal in the border's
 * colour from its top start corner to its bottom end corner (founder, 2026-11-23). The columns' thing above the line at its end, toward the
 * columns; the rows' thing under it at its start, over the row heads; both small, in the muted colour, each wrapping within most of the
 * width so a long name stays on its side of the line. It stands on the column heads' 1 px line, and is at least 52 px tall, so the
 * diagonal has room.
 */
function GridCorner({ across, down }: { readonly across: string; readonly down: string }): ReactElement {
  return (
    <div data-grid-corner="" style={{ gridColumn: 1, gridRow: 1 }} className="relative flex min-h-13 flex-col justify-between gap-1 rounded-t-md border-b border-border px-1 pt-1 pb-2 text-xs leading-4 text-muted-foreground">
      <svg className="pointer-events-none absolute inset-0 size-full text-border rtl:-scale-x-100" viewBox="0 0 100 100" preserveAspectRatio="none">
        <line x1="0" y1="0" x2="100" y2="100" stroke="currentColor" strokeWidth={1} vectorEffect="non-scaling-stroke" />
      </svg>
      <span className="relative max-w-[70%] self-end text-end">{across}</span>
      <span className="relative max-w-[70%] self-start">{down}</span>
    </div>
  );
}

/**
 * A fee that changes by two things, as a grid (founder, 2026-11-20): the first thing's values down the side (`rows`), the second's across
 * the top (`columns`); one tile per case (equal neighbours one tile), raised on the cases' band as a table's, 8 px apart, a press anywhere on
 * it opening it, a case on any value across spanning its row and one down over several rows spanning them; the open case's tile outlined
 * in the action colour. Under a row's tiles, its `lines`, one per part row, each a tile of the parts two or more of its tiles hold alike
 * over them. The column heads are plain words over a 1 px line; the row heads stand at the start, from their row's top; between two rows,
 * in the row heads' column only, a 1 px line in the border's colour in the middle of the room between them, never across the tiles. A
 * bare plus at the end of the column heads adds a value across (`addColumn`), and one under the row heads a value down (`addRow`);
 * between two heads, the plus that adds one exactly there (`insertColumn`, `insertRow`).
 * A row's head is as tall as its tiles and its lines; a row's `addPart`, the plus under it that opens the toolbox on every case of the row.
 * `above`: the switch of a third thing. `steps`: the values across are a ladder's steps, whose heads hold a box each while their fee is
 * open, and take the room for it. `foot`: what stands under the grid (the bin while something is lifted, laid over what follows). Wider
 * than its block, it scrolls inside itself, sideways only, as a table does. `corner`: what the two things are, in the place over the row
 * heads and beside the column heads (`GridCorner`).
 */
export function CaseGrid(props: { /** The things' names: `across` the second's (the columns'), `down` the first's (the rows'). */ readonly corner?: { readonly across: string; readonly down: string }; readonly columns: readonly GridHead[]; readonly rows: readonly (GridHead & { readonly cells: readonly GridCellView[]; readonly lines?: readonly { readonly id: string; readonly cells: readonly PartCellView[] }[]; readonly addPart?: AddSpec })[]; readonly addRow?: AddSpec; readonly addColumn?: AddSpec; /** The plus between row `k - 1` and row `k`. */ readonly insertRow?: (k: number) => AddSpec | null; /** The plus between column `k - 1` and column `k`. */ readonly insertColumn?: (k: number) => AddSpec | null; readonly above?: ReactNode; readonly steps?: boolean; readonly foot?: ReactNode; /** The grid's spoken name: its fee's. */ readonly label?: string }): ReactElement {
  // read-only (`ReadOnly`): no add, no grip, no cell that opens or changes its case; a place no case holds stays empty
  const still = useReadOnly();
  const { columns, rows, addRow, addColumn, insertRow, insertColumn, above, steps, foot, label, corner } = still
    ? { ...props, columns: props.columns.map(stillHead), rows: props.rows.map((r) => ({ ...stillHead(r), addPart: undefined, cells: r.cells.map(stillCell), lines: r.lines?.map((l) => ({ ...l, cells: l.cells.map(stillCell) })) })), addRow: undefined, addColumn: undefined, insertRow: undefined, insertColumn: undefined }
    : props;
  const n = columns.length;
  const keys = useCellKeys();
  const carried = useCarried();
  const gapCol = carriedAt(columns, carried);
  const gapRow = carriedAt(rows, carried);
  // a row's head wraps past 7.5 rem, so the values across keep their room
  const template = `minmax(6rem, 7.5rem) repeat(${n}, minmax(${steps === true ? "11rem" : "8rem"}, 1fr))${addColumn ? " max-content" : ""}`;
  // each row stands on its tiles' line and its part lines under them: the line it starts on
  const height = rows.map((r) => 1 + (r.lines?.length ?? 0));
  const start = height.reduce<readonly number[]>((acc, _, j) => [...acc, j === 0 ? 0 : defined(acc[j - 1], "j - 1 is inside acc") + defined(height[j - 1], "j - 1 is inside height")], []);
  const lines = defined(start.at(-1), "start has a last item") + defined(height.at(-1), "height has a last item");
  /** The track line `line` of row `j` stands on: after the heads' track, and after the track of the line between each two rows above it. */
  const track = (line: number, j: number): number => line + 2 + j;
  /** The track of the line under row `j`, between it and the next. */
  const between = (j: number): number => track(defined(start[j], "j is inside start") + defined(height[j], "j is inside height"), j);
  const gapOf = (j: number, from: number, span: number): boolean => j === gapRow || (gapCol >= 0 && from === gapCol && span === 1);
  // each row track by what stands on it, in order: the heads, a row's tiles and each of its lines, the hairline after a row, the add
  const trackKeys = ["head", ...rows.flatMap((r, j) => [`row:${r.id}`, ...(r.lines ?? []).map((l) => `line:${r.id}:${l.id}`), ...(j < rows.length - 1 ? [`hair:${r.id}`] : [])]), ...(addRow ? ["add"] : [])];
  useHeldTracks(keys.root, carried !== null, trackKeys);
  return (
    <div className="relative flex flex-col gap-2">
      {above}
      <div ref={keys.root} role="grid" aria-label={label} onKeyDown={keys.onKeyDown} data-case-grid="" data-span-table="" data-carry-tracks="" className="grid items-stretch gap-2 overflow-x-auto overflow-y-hidden px-0.5 pt-2.5 pb-2" style={{ gridTemplateColumns: template }}>
        {/* the line between two rows, in the row heads' column: its own 1 px track, the 8 px gaps of the grid over and under it */}
        {rows.slice(0, -1).map((r, j) => (
          <div key={`hairline:${r.id}`} aria-hidden data-hairline="row" style={{ gridColumn: 1, gridRow: between(j) }} className="pointer-events-none h-px self-center bg-border" />
        ))}
        {corner && <GridCorner {...corner} />}
        <div role="row" className="contents">
          {columns.map((c, k) => {
            const head = <HeadWords head={c.head} end grip={c.grip} onRename={c.onRename} />;
            return (
              <div key={c.id} role="columnheader" id={keys.headId(k)} data-col={k} style={{ gridColumn: k + 2, gridRow: 1 }} className="flex *:w-full">
                {c.zone ? c.zone(head) : head}
              </div>
            );
          })}
          {/* level with the heads' words: the plus's 20 px over the 8 px under them */}
          {addColumn && <TileAdd add={addColumn} style={{ gridColumn: n + 2, gridRow: 1 }} className="items-end justify-center pb-2" />}
          {insertColumn && betweenOf(n, insertColumn).map(({ k, add: a }) => <BetweenAdd key={`between:${k}`} add={a} axis="x" style={{ gridColumn: k + 1, gridRow: 1 }} />)}
        </div>
        {rows.map((r, j) => {
          const head = <HeadWords head={r.head} grip={r.grip} onRename={r.onRename} />;
          const line = defined(start[j], "j is inside start");
          const filled = r.cells.filter((c) => !c.empty);
          return (
            <div key={r.id} role="row" data-grid-row="" className="contents">
              <div role="rowheader" id={keys.rowId(j)} data-rowpos={j} style={{ gridColumn: 1, gridRow: `${track(line, j)} / span ${String(height[j])}` }} className="flex *:w-full">
                {r.zone ? r.zone(head) : head}
              </div>
              {r.cells.map((cell, i) => {
                // a cell down over several rows spans their lines too, and the lines between them
                const last = j + (cell.down ?? 1) - 1;
                const spanned = defined(start[last], "last is inside start") + defined(height[last], "last is inside height") - line;
                const place = { ...placeOf(cell.from, cell.span, track(line, j)), ...(cell.down !== undefined && cell.down !== 0 && !Number.isNaN(cell.down) ? { gridRow: `${track(line, j)} / span ${spanned + last - j}` } : {}) };
                const cp = keys.cellProps(line, cell.from, cell.span, j === 0 && i === 0, cell.down !== undefined && cell.down !== 0 && !Number.isNaN(cell.down) ? spanned : 1, j);
                if (cell.empty) {
                  const add = cell.empty;
                  const el = (
                    <div {...cp} ref={(x) => cellEvents(x, { onOpen: () => x?.querySelector<HTMLElement>("[data-add-slot]")?.click() })} data-flip="" className={cx("h-full rounded-md", CELL_FOCUS)}>
                      <span id={keys.wordsId(line, cell.from)} className="contents">
                        {cell.lit === true && cell.fill !== undefined ? (
                          <div className={cx(CELL, LIT, "h-full")}>
                            <CellBody content={null} fill={cell.fill} lit />
                          </div>
                        ) : (
                          <AddSlot bare add={add} className={cx("h-full", cell.lit && LIT)} />
                        )}
                      </span>
                    </div>
                  );
                  return (
                    <div key={`@${cell.from}`} style={place} className="*:h-full">
                      {cell.zone ? cell.zone(el) : el}
                    </div>
                  );
                }
                const el = (
                  <div {...cp} {...copyAttr(cell.copyKey)} ref={(x) => cellEvents(x, { onOpen: cell.onOpen, onRemove: cell.onRemove, onStretch: cell.onStretch, onStretchDown: cell.onStretchDown })} data-liftable="" data-lift-body="" data-lifted={gapOf(j, cell.from, cell.span) ? "" : undefined} onClick={opener(cell.onOpen)} className={cx("group group/cell relative h-full rounded-md", CELL_FOCUS, cell.onOpen && "cursor-pointer")}>
                    <div data-cell-face="" className={cx(CELL, "h-full resting:group-hover:bg-accent", binRoom(cell), cell.open ? OPEN : cell.mark != null && !cell.lit && cell.missing == null && MARKED, cell.lit && LIT, missingEdge(cell))}>
                      {cell.mark != null && (
                        <span className="basis-full">
                          <CaseMark>{cell.mark}</CaseMark>
                        </span>
                      )}
                      {cell.grip}
                      <span id={keys.wordsId(line, cell.from)} className="contents">
                        <CellBody content={cell.content} fill={cell.fill} lit={cell.lit} />
                        {cell.across && <span className="text-muted-foreground">{cell.across}</span>}
                        {cell.whole && <span className="basis-full text-muted-foreground">{cell.whole}</span>}
                        {!(cell.lit === true) && missingLine(cell)}
                      </span>
                    </div>
                    {cell.knobs}
                    {binOf(cell)}
                  </div>
                );
                return (
                  <div key={cell.id ?? `@${cell.from}`} style={place} className="min-w-0 *:h-full">
                    {cell.zone ? cell.zone(el) : el}
                  </div>
                );
              })}
              {r.lines?.map((pl, L) =>
                pl.cells.map((cell) => {
                  const at = line + 1 + L;
                  const cp = keys.cellProps(at, cell.from, cell.span, false, 1, j);
                  const el = (
                    <div {...cp} {...copyAttr(cell.copyKey)} ref={(x) => cellEvents(x, { onOpen: cell.onOpen, onRemove: cell.onRemove, onStretch: cell.onStretch })} data-liftable="" data-lift-body="" data-lifted={j === gapRow ? "" : undefined} data-part-cell={pl.id} onClick={opener(cell.onOpen)} className={cx(CELL, CELL_FOCUS, "group/cell relative h-full", binRoom(cell), cell.onOpen && "cursor-pointer resting:hover:bg-accent", cell.open && OPEN, cell.lit && LIT, missingEdge(cell))}>
                      {cell.grip}
                      <span id={keys.wordsId(at, cell.from)} className="contents">
                        <CellBody content={cell.content} fill={cell.fill} lit={cell.lit} />
                        {cell.whole && <span className="basis-full text-muted-foreground">{cell.whole}</span>}
                        {!(cell.lit === true) && missingLine(cell)}
                      </span>
                      {cell.knobs}
                      {binOf(cell)}
                    </div>
                  );
                  return (
                    <div key={`${pl.id}:${cell.from}`} style={placeOf(cell.from, cell.span, track(at, j))} className="min-w-0 *:h-full">
                      {cell.zone ? cell.zone(el) : el}
                    </div>
                  );
                }),
              )}
              {r.addPart && filled.length > 0 && (
                <RowAdd add={r.addPart} style={{ gridColumn: `${Math.min(...filled.map((c) => c.from)) + 2} / ${Math.max(...filled.map((c) => c.from + c.span)) + 2}`, gridRow: track(line + defined(height[j], "j is inside height") - 1, j) }} />
              )}
            </div>
          );
        })}
        {/* under the row heads, at their start: its press 44 px across 12 px in, and as tall as the room under the last row and the grid's foot */}
        {addRow && <TileAdd add={addRow} style={{ gridColumn: 1, gridRow: track(lines, rows.length - 1) }} className="h-7 items-center justify-start ps-3" />}
        {insertRow && betweenOf(rows.length, insertRow).map(({ k, add: a }) => <BetweenAdd key={`between:${k}`} add={a} axis="y" style={{ gridColumn: 1, gridRow: between(k - 1) }} />)}
      </div>
      {foot}
    </div>
  );
}
