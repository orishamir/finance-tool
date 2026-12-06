// A lead and the names it is about, each a link to its page or a button that opens it: "תלוי בחברה: הראל, אלטשולר שחם" where a property is
// each company's own (D30), "לכל מה שמצאנו אצל: …" under a company's term, the saved funds that lack an answer, each opening its panel.
// Inline, so it can close a sentence or stand as its own line.
import type { ReactNode, ReactElement } from "react";
import { Link } from "react-router";
import { Button } from "./button";
import { cx } from "./cx";
import { MixedName } from "./name";

/** A name and where a tap on it goes: its page (`href`), or an action that opens it on this page (`onOpen`, with an `id` to key it by). */
export type NameListItem = { readonly name: string; readonly href: string } | { readonly name: string; readonly id: string; readonly onOpen: () => void };

/**
 * The lead, a colon, then the names separated by commas, each a link or an inline button. `size` picks the text size of the surrounding
 * line (`sm` under a paragraph, `xs` in a checklist row or a card's foot). `end` closes a line that is a sentence ("."). Nothing renders
 * without names.
 */
export function NameList({ lead, items, size = "sm", end, className }: { readonly lead: ReactNode; readonly items: readonly NameListItem[]; readonly size?: "sm" | "xs"; readonly end?: string; readonly className?: string }): ReactElement | null {
  if (items.length === 0) return null;
  return (
    <span className={cx(size === "xs" ? "text-xs" : "text-sm", "text-muted-foreground", className)}>
      {lead}:{" "}
      {items.map((item, i) => (
        <span key={"onOpen" in item ? item.id : item.href + item.name}>
          {i > 0 && ", "}
          {"onOpen" in item ? (
            // a typed name may be long ("iShares Core MSCI World UCITS ETF"), so it wraps with the line
            <Button variant="inline" onClick={item.onOpen}>
              <MixedName>{item.name}</MixedName>
            </Button>
          ) : (
            // a two-word company name ("מיטב טרייד") never breaks between its words; the line breaks between names
            <Link to={item.href} className="text-link hover:underline whitespace-nowrap">
              <MixedName>{item.name}</MixedName>
            </Link>
          )}
        </span>
      ))}
      {end}
    </span>
  );
}
