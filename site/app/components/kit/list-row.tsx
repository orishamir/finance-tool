// A compact row in a list where each item opens its whole record beside the list or on its own screen (the rules page's rules): the
// title and a short identifier at its end; under it small chips, a muted line cut to the row's width (a phone drops it) and a muted
// note of where it comes from, on one line from 768 px. The whole row is one button, at least 44 px, and the chosen row is marked by a filled background and a bar at its start edge.
// Rows of a group sit in one bordered box with hairlines between them (`RowList`), not as cards with gaps, under a `GroupHead`; rows under
// a name of their own inside the box (`RowGroup`) are set in under it.
import type { ReactNode, ReactElement } from "react";
import { Link } from "react-router";
import { cx } from "./cx";
import { RowArrow } from "./product-table";

/** A group's heading in a list: its name, a muted count, and a hairline from there to the end of the line, so groups read apart. */
export function GroupHead({ children, count, as: Tag = "h3", id, className, plain, nowrap }: { readonly children: ReactNode; readonly count?: ReactNode; readonly as?: "h2" | "h3" | "h4"; readonly id?: string; readonly className?: string; /** A small muted label alone, with no count and no hairline: over rows that stand between rules (`RowList plain`). */ readonly plain?: boolean; /** A short name in a narrow column (the companies page's groups): the name never breaks; the hairline gives way first, then the count moves under it. */ readonly nowrap?: boolean }): ReactElement {
  if (plain === true)
    return (
      <Tag id={id} className={cx("text-sm font-normal text-muted-foreground", className)}>
        {children}
      </Tag>
    );
  return (
    <Tag id={id} className={cx("flex items-center gap-2 text-sm font-medium", nowrap && "flex-wrap", className)}>
      <span className={nowrap === true ? "shrink-0 whitespace-nowrap" : "min-w-0"}>{children}</span>
      {count != null && (
        <bdi dir="ltr" className="shrink-0 text-xs-flow font-normal tabular-nums text-muted-foreground">
          {count}
        </bdi>
      )}
      <span aria-hidden="true" className={cx("flex-1 h-px bg-border", nowrap === true ? "min-w-0" : "min-w-4")} />
    </Tag>
  );
}

/** The chosen row's look, shared by every list of rows that marks one (`ListRow`, `ChooseRow`, `SideNav`): a filled background; the others light on hover. */
export const rowLook = (selected: boolean | undefined): string => cx("transition-colors duration-(--duration-fast) focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2", selected === true ? "bg-accent" : "hover:bg-accent/50");

/** The bar at the chosen row's start edge. */
export function RowMark(): ReactElement {
  return <span aria-hidden="true" className="absolute inset-y-0 inset-s-0 w-[3px] bg-primary" />;
}

export function RowList({ children, className, label, plain }: { readonly children: ReactNode; readonly className?: string; readonly label?: string; /** No box: the rows stand between hairlines, one over the first and one under the last (a company page's lists). */ readonly plain?: boolean }): ReactElement {
  return (
    <ul aria-label={label} className={cx(plain === true ? "border-y border-border divide-y divide-border" : "rounded-lg border border-border bg-card divide-y divide-border overflow-hidden", className)}>
      {children}
    </ul>
  );
}

export function ListRow({ title, lead, line, chips, meta, end, selected, dim, sub, onSelect, rowId, controls }: { readonly title: ReactNode; /** One muted line, cut to the row's width; left out on a phone. */ readonly lead?: ReactNode; /** One muted line that wraps and stays on a phone (a plan's price). */ readonly line?: ReactNode; readonly chips?: ReactNode; readonly meta?: ReactNode; /** The identifier, small and muted at the end of the title's line. */ readonly end?: ReactNode; readonly selected?: boolean; /** Dimmed in place: it does not match what is chosen, and stays where it is. */ readonly dim?: boolean; /** A row under its group's name (`RowGroup`): set in from the start edge, its title at the body's weight. */ readonly sub?: boolean; readonly onSelect: () => void; /** The row's element id (a link lands on it, and focus comes back to it). */ readonly rowId?: string; /** The id of what the row opens. */ readonly controls?: string }): ReactElement {
  return (
    <li className={cx("transition-opacity duration-(--duration-base)", dim && "opacity-45")}>
      <button
        type="button"
        id={rowId}
        onClick={onSelect}
        aria-current={selected === true ? "true" : undefined}
        aria-controls={controls}
        className={cx("relative w-full min-h-target text-start py-2 flex flex-col gap-1 md:gap-0.5", sub === true ? "ps-8 pe-3 lg:ps-10 lg:pe-4" : "px-3 lg:px-4", rowLook(selected))}
      >
        {selected === true && <RowMark />}
        <span className="flex items-baseline gap-3 min-w-0">
          <span className={cx("flex-1 min-w-0 leading-snug md:leading-tight [overflow-wrap:anywhere]", sub === true ? "font-medium" : "font-semibold")}>{title}</span>
          {end && <span className="shrink-0 text-xs text-muted-foreground">{end}</span>}
        </span>
        {(chips || lead || meta) && (
          <span className="flex flex-wrap md:flex-nowrap items-center gap-x-2 gap-y-1 min-w-0 leading-tight">
            {chips && <span className="shrink-0 flex flex-wrap items-center gap-1.5">{chips}</span>}
            {lead && <span className="max-md:hidden min-w-0 flex-1 truncate text-xs-flow text-muted-foreground">{lead}</span>}
            {meta && <span className={cx("text-xs text-muted-foreground md:shrink-0 md:whitespace-nowrap", !lead && "md:ms-auto")}>{meta}</span>}
          </span>
        )}
        {line && <span className="text-xs leading-snug text-muted-foreground">{line}</span>}
      </button>
    </li>
  );
}

/**
 * A group of rows inside a `RowList` under a name of its own that is not chosen itself (a house in the template picker, over its plans):
 * the name, then its rows (`ListRow sub`), set in under it. `label` is the rows' spoken name.
 */
export function RowGroup({ title, label, children }: { readonly title: ReactNode; readonly label?: string; readonly children: ReactNode }): ReactElement {
  return (
    <li className="flex flex-col">
      <span className="px-3 pt-3 pb-1 lg:px-4 font-semibold leading-snug [overflow-wrap:anywhere]">{title}</span>
      <ul aria-label={label} className="flex flex-col">
        {children}
      </ul>
    </li>
  );
}

// Links and figures inside a ChooseRow lie above the row's own button, so they keep working.
const LIFT = "[&_:is(a,button,[role=button]):not([data-choose-row])]:relative [&_:is(a,button,[role=button]):not([data-choose-row])]:z-10";

/**
 * A row that chooses something on its page (a filter: the companies page's products of the company in focus) and ends in an arrow that
 * goes somewhere else (the product on the company's own page). The whole row is one toggle button stretched under it, and the figures in its
 * quiet line and the arrow lie above it, so each keeps its own tap; nothing interactive sits inside a button. The chosen row is filled with
 * the bar at its start, as `ListRow`; a dimmed row stays where it is. In a `RowList`.
 */
export function ChooseRow({ title, end, line, chosen, dim, onChoose, label, link }: { readonly title: ReactNode; /** Short and muted at the end of the title's line (a count). */ readonly end?: ReactNode; /** A quieter second line; it may hold figures that open their source. */ readonly line?: ReactNode; readonly chosen: boolean; readonly dim?: boolean; readonly onChoose: () => void; /** The button's spoken name. */ readonly label: string; /** The arrow at the end: where it goes and its spoken name. */ readonly link?: { readonly to: string; readonly label: string } }): ReactElement {
  return (
    <li className={cx("relative flex items-stretch transition-[background-color,opacity] duration-(--duration-base)", LIFT, chosen ? "bg-accent" : "hover:bg-accent/50", dim && "opacity-45")}>
      {chosen && <RowMark />}
      <span className="flex-1 min-w-0 ps-3 pe-2 py-2 lg:ps-4 flex flex-col gap-0.5">
        <span className="flex items-baseline gap-3 min-w-0">
          <span className="flex-1 min-w-0 font-medium leading-snug">{title}</span>
          {end && <span className="shrink-0 text-sm text-muted-foreground">{end}</span>}
        </span>
        {line && <span className="text-xs leading-snug text-muted-foreground">{line}</span>}
      </span>
      {link && (
        <Link to={link.to} aria-label={link.label} className="shrink-0 w-11 flex items-center justify-center hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2">
          <RowArrow />
        </Link>
      )}
      <button type="button" data-choose-row aria-pressed={chosen} aria-label={label} onClick={onChoose} className="absolute inset-0 w-full cursor-pointer focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2" />
    </li>
  );
}

/**
 * A row that opens another page, in a narrow column (the home page's ways in): its name, one quieter line that says what the page answers,
 * and the arrow, one under the other at every width. A figure in the line opens its source: it lies above the row's link and keeps its own
 * tap. The whole row is one link stretched under it. In a `RowList`.
 */
export function GoRow({ title, line, to, label }: { readonly title: ReactNode; /** What the page answers; it may hold a figure that opens its source. */ readonly line?: ReactNode; readonly to: string; /** The link's spoken name. */ readonly label: string }): ReactElement {
  return (
    <li className={cx("relative flex items-stretch", LIFT, rowLook(false))}>
      <span className="flex-1 min-w-0 ps-3 pe-2 py-3 lg:ps-4 flex flex-col gap-0.5">
        <span className="font-semibold leading-snug">{title}</span>
        {line && <span className="text-sm leading-snug text-muted-foreground">{line}</span>}
      </span>
      <span aria-hidden="true" className="shrink-0 w-11 flex items-center justify-center">
        <RowArrow />
      </span>
      <Link to={to} aria-label={label} data-choose-row className="absolute inset-0 focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2" />
    </li>
  );
}

/**
 * A row that opens a part of the page or another page (a bank's overview of its products, the designer's mocks): its name, a muted count,
 * one headline fact under a small label ("ריבית בשנה, מיום עד שנה" over "0.02% עד 2.05%"), a muted date and an arrow, in columns from
 * 768 px and one under the other on a phone. Figures that open their source lie above the row's link and keep their own tap. The whole
 * row is one link stretched under it. In a `RowList` (`plain`, between hairlines).
 */
export function OpenRow({ title, end, fact, date, to, label }: { readonly title: ReactNode; /** Beside the name (a count). */ readonly end?: ReactNode; /** The headline fact: a small muted label over its value (or over words, the parts of a product). */ readonly fact?: { readonly label: ReactNode; readonly value: ReactNode; /** Words rather than a figure: said at the body's size, not large. */ readonly words?: boolean }; /** Muted (an as-of date). */ readonly date?: ReactNode; readonly to: string; /** The link's spoken name. */ readonly label: string }): ReactElement {
  return (
    <li className={cx("relative flex items-stretch", LIFT, rowLook(false))}>
      <span className="flex-1 min-w-0 ps-1 pe-2 py-4 flex flex-col gap-1.5 md:grid md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.8fr)_minmax(0,2.2fr)_minmax(9rem,1fr)] md:items-center md:gap-x-6">
        <span className="flex flex-wrap items-baseline gap-x-3 md:contents">
          <span className="text-lg font-semibold leading-snug">{title}</span>
          <span className="text-muted-foreground md:text-foreground">{end}</span>
        </span>
        <span className="flex flex-col gap-0.5 min-w-0">
          {fact && (
            <>
              <span className="text-xs text-muted-foreground">{fact.label}</span>
              <span className={cx("leading-snug", fact.words === true ? "text-base" : "text-lg font-semibold")}>{fact.value}</span>
            </>
          )}
        </span>
        <span className="text-sm text-muted-foreground">{date}</span>
      </span>
      <span aria-hidden="true" className="shrink-0 w-11 flex items-center justify-center">
        <RowArrow />
      </span>
      <Link to={to} preventScrollReset aria-label={label} data-choose-row className="absolute inset-0 focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2" />
    </li>
  );
}
