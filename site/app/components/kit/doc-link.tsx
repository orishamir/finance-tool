// A link out of the site: to a document where a word or a figure stands (a price list's page, a promotion's terms, the page an advert
// was seen on), or to another site's page. It opens in a new tab, ends in the outward arrow, and keeps a 44 px target; long Hebrew titles
// wrap anywhere. Give it the cited place as `source` and it builds the address with `sourceHref` (lib/sources.ts), which opens a PDF at its
// page and a web page at the quoted words; `href` is for an address that is not a cited place, or one built already. `look="inline"` is
// for a link inside a line of text (a price list's title in the line under a product's heading): no height of its own, so the line keeps
// its height, and a 44 px tap area round it. `look="compact"` is for links side by side in a table cell (a document's pages in the rules page's search): 44 px each on a
// phone, where they stand one under the other, and from `lg`, where they share a line, 28 px with a 44 px tap area, so a row with several
// links stays low.
import type { ReactNode, ReactElement } from "react";
import { sourceHref, type CitedPlace } from "../../lib/sources";
import { IconExternal } from "../icons";
import { cx } from "./cx";
import { MixedName } from "./name";

type Target = { readonly source: CitedPlace; readonly href?: never } | { readonly href: string; readonly source?: never };

const HEIGHT = { line: "min-h-target", inline: "tap-area", compact: "min-h-target lg:min-h-7 lg:tap-area" } as const;

export function DocLink({ children, className, look = "line", ...to }: Target & { readonly children: ReactNode; readonly className?: string; readonly look?: keyof typeof HEIGHT }): ReactElement {
  const href = to.source ? sourceHref(to.source) : to.href;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cx("text-link hover:underline inline-flex items-center gap-1 [overflow-wrap:anywhere]", HEIGHT[look], className)}>
      {/* a document's title from the data spells בע"מ with a straight quote: drawn with the gershayim (copy.md 10.4); a title with Hebrew in it
          is laid out right to left whatever letter it starts with ("ONE ZERO, 'פיקדונות'" read left to right in a plain <bdi>) */}
      {typeof children === "string" ? <MixedName>{children}</MixedName> : <bdi>{children}</bdi>}
      <IconExternal size={14} className="shrink-0" />
    </a>
  );
}
