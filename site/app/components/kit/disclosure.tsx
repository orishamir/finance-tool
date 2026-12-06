// Folds (design-system 3.9). Native details/summary, so they work before the scripts; the label and the chevron follow the fold's own
// open state, kept in React. The earlier CSS `group-open:` variant matched any open ancestor, so a fold inside an open fold read as
// open while closed; no fold in the site may use it (a test guards that).
import { useState, type ReactNode, type Ref, type ReactElement } from "react";
import { IconChevronDown } from "../icons";
import { fmt } from "../../lib/format";
import { cx } from "./cx";

const SUMMARY_BASE = "cursor-pointer list-none [&::-webkit-details-marker]:hidden";

export interface DisclosureProps {
  /** What the closed fold says (a text, or a heading when `as` is set). */
  readonly label: ReactNode;
  /** What the open fold says instead; the closed label by default. */
  readonly openLabel?: ReactNode;
  readonly children: ReactNode;
  readonly className?: string;
  /** Starts open. Read once; to re-open when something changes, give the fold a `key`. */
  readonly defaultOpen?: boolean;
  /** Controlled: the parent owns the state (a hash link opens a group). Pair with `onOpenChange`. */
  readonly open?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  /** The anchor of an in-page link; give `className` the `anchor-target` utility for its scroll margin. */
  readonly id?: string;
  /** Chevron at the far end of the row (a list-group header); the default keeps it beside the label. */
  readonly spread?: boolean;
  /** Height of the summary: 44 px (`target`, the default) or 48 px (`field`, a group header). */
  readonly size?: "target" | "field";
  /** Render the label as this element instead of a span, so a group's heading is a heading. */
  readonly as?: "h2" | "h3" | "h4";
  /** Classes of the label element (with `as`). */
  readonly labelClassName?: string;
  readonly summaryClassName?: string;
  /** A footnote fold: the native marker, no chevron, no minimum height. */
  readonly plain?: boolean;
  /**
   * `link`: the label in the link colour, underlined under the pointer, with the chevron close after it at the line's start: a fold that
   * reads as a link to more (the rest of a list, a deposit's printed terms). Its words take the size of the text around it, or
   * `summaryClassName`'s.
   */
  readonly look?: "link";
  readonly detailsRef?: Ref<HTMLDetailsElement>;
}

/** A fold. The default for anything the reader may open: a table, a longer note, a list group. */
export function Disclosure({ label, openLabel, children, className, defaultOpen, open: controlled, onOpenChange, id, spread, size = "target", as, labelClassName, summaryClassName, plain, look, detailsRef }: DisclosureProps): ReactElement {
  const link = look === "link";
  const [inner, setInner] = useState(Boolean(defaultOpen));
  const open = controlled ?? inner;
  const shown = open ? (openLabel ?? label) : label;
  return (
    <details
      ref={detailsRef}
      id={id}
      className={className}
      open={open}
      onToggle={(e) => {
        const next = e.currentTarget.open;
        if (controlled === undefined) setInner(next);
        onOpenChange?.(next);
      }}
    >
      {plain === true ? (
        <summary className={cx("cursor-pointer", summaryClassName)}>{shown}</summary>
      ) : (
        <summary className={cx("flex items-center", spread === true ? "justify-between gap-3" : link ? "justify-start gap-1" : "gap-2", size === "field" ? "min-h-12" : "min-h-target", SUMMARY_BASE, "select-none rounded-md", link && "hover:underline", summaryClassName)}>
          {as ? <LabelAs as={as} className={cx(link && "text-link", labelClassName)}>{shown}</LabelAs> : <span className={cx(link && "text-link", labelClassName)}>{shown}</span>}
          <IconChevronDown className={cx("text-muted-foreground shrink-0 transition-transform duration-(--duration-fold) ease-standard", open && "rotate-180")} />
        </summary>
      )}
      {children}
    </details>
  );
}

function LabelAs({ as: H, className, children }: { readonly as: "h2" | "h3" | "h4"; readonly className?: string; readonly children: ReactNode }): ReactElement {
  return <H className={className}>{children}</H>;
}

export interface FoldGroupProps {
  readonly title: ReactNode;
  /** The number of rows or cards in the group, after the title. */
  readonly count?: number;
  /** The heading's level: 2 for a page's own topics under its title (the documents page's kinds of document), 3 by default. */
  readonly level?: 2 | 3 | 4;
  /** Starts open (uncontrolled). */
  readonly defaultOpen?: boolean;
  /** Controlled: the parent owns the state (an address names a card inside, a filter opens the group). Pair with `onOpenChange`. */
  readonly open?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  /** The anchor of an in-page link; give `className` the `anchor-target` utility for its scroll margin. */
  readonly id?: string;
  /**
   * `list` (the default): a group inside a coverage list, a medium heading with "(3)". `section`: a topic of cards on a page (the
   * rules page's groups, a company's terms), a larger heading with "· 3", the chevron at the far end of a 48 px row.
   */
  readonly variant?: "list" | "section";
  readonly children: ReactNode;
  readonly className?: string;
}

/** A group header with its count and a chevron; the rows (or cards) are the children. */
export function FoldGroup({ title, count, level = 3, defaultOpen, open, onOpenChange, id, variant = "list", children, className }: FoldGroupProps): ReactElement {
  const section = variant === "section";
  const counted =
    count === undefined ? null : section ? (
      <span className="text-sm font-normal text-muted-foreground">
        · <bdi dir="ltr" className="tabular-nums">{fmt.number(count)}</bdi>
      </span>
    ) : (
      <>
        {" "}
        <span className="text-muted-foreground font-normal">
          (<bdi dir="ltr">{count}</bdi>)
        </span>
      </>
    );
  return (
    <Disclosure
      id={id}
      className={cx(section && "flex flex-col", className)}
      defaultOpen={defaultOpen}
      open={open}
      onOpenChange={onOpenChange}
      as={level === 2 ? "h2" : level === 3 ? "h3" : "h4"}
      spread={section}
      size={section ? "field" : "target"}
      labelClassName={section ? "text-lg font-semibold flex flex-wrap items-baseline gap-x-2" : "font-medium"}
      label={
        <>
          {title}
          {counted}
        </>
      }
    >
      {children}
    </Disclosure>
  );
}
