// A small state or label chip (design-system 3.9).
import type { ReactNode, ReactElement } from "react";
import { cx } from "./cx";

type TagTone = "neutral" | "entered" | "caution" | "blocked" | "positive" | "parameter" | "outline" | "primary" | "info";

/**
 * A short label with a tone: a state, a kind, a flag. One to three words; the tone never carries the meaning alone, so give it an icon or a word.
 * `wrap` lets a label that holds a name (a company's) break onto a second line instead of running past the edge of a phone.
 * `shape`: `tag`, a small box with 4 px corners, or `roomy`, 6 px corners with more room at the sides and above (the default for
 * `primary`, `outline` and `info`). `icon` stands before the words (the check on "נבחר").
 * `size`: `xs`, 12 px words of medium weight, or `sm`, 14 px words of normal weight, for labels that stand among a row's own words (what a
 * deposit lets you do before its end).
 */
export function Tag({ tone = "neutral", shape, size = "xs", icon, children, className, wrap }: { readonly tone?: TagTone; readonly shape?: "tag" | "roomy"; readonly size?: "xs" | "sm"; readonly icon?: ReactNode; readonly children: ReactNode; readonly className?: string; readonly wrap?: boolean }): ReactElement {
  const styles = {
    neutral: "bg-muted text-foreground",
    parameter: "bg-secondary text-foreground",
    entered: "bg-entered-subtle text-entered",
    caution: "bg-caution-subtle text-caution-foreground",
    blocked: "bg-blocked-subtle text-blocked-foreground",
    positive: "bg-positive-subtle text-positive-foreground",
    /** A teal wash: what a row offers, such as a deposit's exit points, or the reader's own bank (the deposits page). */
    primary: "bg-primary-subtle text-primary",
    /** A thin frame and no fill: a kind beside figures that should not draw the eye (a rate's type in a table, the designer's mocks). */
    outline: "border border-input text-foreground",
    /** A thin frame and words in the info colour, no fill: what kind of note a box in the info frame is ("במדינות אחרות"). */
    info: "border border-info-border text-info-foreground",
  }[tone];
  const roomy = (shape ?? (tone === "primary" || tone === "outline" || tone === "info" ? "roomy" : "tag")) === "roomy";
  // a framed tag's words (outline, info) are of normal weight at every size: its frame already sets it apart; the teal wash's are
  // semibold, as the chosen chips' are
  const words = size === "sm" ? "text-sm font-normal" : tone === "outline" || tone === "info" ? "text-xs font-normal" : tone === "primary" ? "text-xs font-semibold" : "text-xs font-medium";
  return (
    <span className={cx("inline-flex w-fit items-center gap-1 align-middle", words, roomy ? "rounded-[6px] px-2 py-[3px]" : "rounded-sm px-1.5 py-px", wrap === true ? "max-w-full" : "whitespace-nowrap", styles, className)}>
      {icon}
      {children}
    </span>
  );
}

/**
 * A tag on an ordered scale: how soon the money is back, from step 1 (at any moment) to step 4 (at the end of the term). A
 * grey tag with the word; only the icon takes the step's colour, teal to red, so the tag stays calm beside the
 * figures and is not read as a flag. Never without the icon and the word.
 */
export function StepTag({ step, icon, children }: { readonly step: 1 | 2 | 3 | 4; readonly icon: ReactNode; readonly children: ReactNode }): ReactElement {
  const tone = { 1: "text-access-1", 2: "text-access-2", 3: "text-access-3", 4: "text-access-4" }[step];
  return (
    <span className="inline-flex w-fit items-center gap-1.5 rounded-[6px] bg-muted text-foreground px-2.5 py-1 text-sm font-semibold whitespace-nowrap">
      <span className={cx("inline-flex [&_svg]:size-4 [&_svg]:shrink-0", tone)}>{icon}</span>
      {children}
    </span>
  );
}
