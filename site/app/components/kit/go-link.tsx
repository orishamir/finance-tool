// Links within the site. `GoLink` sends the reader on at the end of a part ("השוואה לפיקדונות בבנקים אחרים ←", "קרן השתלמות בכל
// החברות ←"): its words in the link colour and an arrow after them, held to the last word (the designer's mocks, 2026-11-10). `TextLink`
// is every other link to a page of the site, underlined under the pointer: in the link colour, or in the muted ink or the text's own
// colour where the words around it set the ink (a breadcrumb, a name that opens its page).
import type { ComponentProps, ReactNode, ReactElement } from "react";
import { Link } from "react-router";
import { IconArrowForward } from "../icons";
import { cx } from "./cx";

export function GoLink({ to, children, className }: { readonly to: string; readonly children: ReactNode; readonly className?: string }): ReactElement {
  return (
    <Link to={to} className={cx("inline-flex items-center gap-1.5 min-h-target text-sm font-medium text-link hover:underline", className)}>
      <span>{children}</span>
      <IconArrowForward size={16} aria-hidden="true" className="shrink-0" />
    </Link>
  );
}

/** A page of the site that a card sends the reader to: its name and one line of what it holds. */
export interface LinkCardItem {
  readonly id: string;
  readonly to: string;
  readonly title: ReactNode;
  readonly line: ReactNode;
}

/**
 * Pages of the site that go deeper than the page the cards end (a guide's tracks, companies, fees and rules), each a card whose whole
 * surface is the link: side by side as the box allows, one under the other on a phone. The card lights under a computer's pointer.
 */
export function LinkCards({ items, className }: { readonly items: readonly LinkCardItem[]; readonly className?: string }): ReactElement {
  return (
    <ul className={cx("grid gap-3 grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))]", className)}>
      {items.map((it) => (
        <li key={it.id} className="flex min-w-0">
          <Link to={it.to} prefetch="intent" className="flex flex-1 min-w-0 flex-col gap-1 rounded-lg border border-border bg-card px-4.5 py-3.5 transition-colors duration-(--duration-fast) hover:bg-accent/50 focus-visible:outline-2 focus-visible:outline-ring">
            <span className="font-semibold">{it.title}</span>
            <span className="text-sm text-muted-foreground">{it.line}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/**
 * `inline`: words in running text, at the text's size and on its lines (no tap area of its own: it would cover the lines above and below).
 * `line`: a link on a line of its own, or among controls: a 44 px target as wide as its words, its words and an icon centred in it, on the
 * layer of a control that stands alone (`tap-area`), so the areas of the figures around it never cut into it.
 */
const LOOK = {
  inline: "",
  line: "tap-area inline-flex w-fit items-center gap-1 min-h-target",
} as const;

/**
 * The ink. `link`: the link colour. `muted`: the muted ink of the line it stands in (a breadcrumb, a house's name among muted words).
 * `plain`: the text's own colour and weight, for a name that is itself the link to its page (a track's name in a list, a product's in a
 * table): the row says it is a link by its place and its underline under the pointer.
 */
const TONE = {
  link: "text-link",
  muted: "text-muted-foreground",
  plain: "",
} as const;

/** A link to a page of the site. Its words take the size of the text around it; `className` places it (`shrink-0`, `self-center`) or sets a name's weight, never restyles it. */
export function TextLink({ look = "inline", tone = "link", className, children, ...rest }: Omit<ComponentProps<typeof Link>, "className" | "children"> & { readonly look?: keyof typeof LOOK; readonly tone?: keyof typeof TONE; readonly className?: string; readonly children: ReactNode }): ReactElement {
  return (
    <Link className={cx(LOOK[look], TONE[tone], "hover:underline", className)} {...rest}>
      {children}
    </Link>
  );
}
