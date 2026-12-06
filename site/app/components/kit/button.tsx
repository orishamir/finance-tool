// Buttons (design-system 3.9). Role tokens only.
import type { ButtonHTMLAttributes, ReactElement, ReactNode } from "react";
import { Link } from "react-router";
import { cx } from "./cx";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  readonly variant?: "primary" | "secondary" | "outline" | "framed" | "ghost" | "quiet" | "add" | "destructive" | "danger" | "icon" | "labelled" | "inline";
  /** `quiet` and `destructive` only: no side padding, so the words line up with the text above and below them (a text action at a line's start). */
  readonly flush?: boolean;
  /**
   * `sm`: on `quiet` and `destructive`, 13 px words with no height of their own and a 44 px tap area, for a text action inside a line of
   * small text; on `icon`, a 36 px round button in the muted ink, its tap area still 44 px both ways, for one that floats over content (a
   * sheet's back and close). `compact`: on `quiet`, a text action among chips (the rules page's examples): 44 px high on a phone, where the chips
   * may stand in a strip that scrolls sideways and would cut a tap area off, and from `lg` 28 px high with a 44 px tap area. `mark`: on
   * `icon`, a 20 px face in the muted ink whose tap area is 44 px both ways, for an icon action beside a name in a list's row, where a
   * row's quiet mark stands (the indices page's pencil beside the person's deal), so the row keeps its height.
   */
  readonly size?: "sm" | "compact" | "mark";
  /** The room between an icon and the words: `sm` 6 px (a back arrow before its word, a copy mark); 8 px otherwise. */
  readonly gap?: "sm";
  /**
   * `quiet` and `destructive` only: a short word with room on both sides ("ביטול"), whose tap area reaches 44 px wide as well as tall
   * (`tap-wide`). Never beside a field or another control, where the two areas would overlap.
   */
  readonly wide?: boolean;
  /** `inline` only: the sentence's one action, bold in the link colour and underlined only under the pointer ("להוסיף לעסקה" after what is missing). */
  readonly bold?: boolean;
  readonly children: ReactNode;
};

/**
 * An action. `primary` once per screen, `secondary` for the rest, `quiet` for a text-style action, `destructive` for a quiet one that
 * deletes, `icon` for a 44 px icon-only button, `labelled` for the same face with a word beside the icon, where the icon alone would not
 * say what the button does (the site header's "תפריט"). `outline`: a bordered button on the card's own surface, the face `MenuPicker` has, for an
 * action that stands beside such a picker in a bar (the fee page's "קישור לעסקה"); `framed`: the same bordered face with its edge and words
 * in the action colour, for the one action a card offers where a filled button would outweigh the card's figures; `danger`: a filled button in the danger colour, for the "מחיקה" of a question that takes something away for good
 * (`ConfirmAsk`), beside an `outline` "ביטול"; `ghost`: the face of the kit's bin (`RemoveButton`, the
 * one control that takes something away), an icon alone in a 36 px round face with a 44 px tap area, 44 px square on a phone, in the muted ink with no edge, the
 * danger colour only under the pointer or the focus. `inline`: an action inside a sentence, around words that may wrap with it (a name that
 * picks a pair, the way back from a choice that changed something else): underlined in the link colour, on the sentence's lines, its
 * target a layer reaching 12 px above and below the words and never under 44 px tall (on a line of small text it reaches a little
 * further), so it takes no more height than they do (a layer, not a margin pulled
 * in: a way back wrapped onto two lines in a narrow cell was drawn over the note, 390 px). `add`: the quiet face under a list or a choice,
 * for the action that adds to it or starts a new one ("+ להזין תנאים שקיבלתם" under the account list): a plus before the words, standing
 * at the start of its column (`self-start`) with its words lined up with the text above it, its side padding pulled out past the edge. A
 * disabled text action reads in the muted ink; every other face is dimmed to half and keeps its colour, with no hover, so an action held off
 * never looks like one that acts (`OFF`; 2026-12-05: a filled save held off looked the same as one that saves).
 */
/** A face held off (`disabled`): half its strength and the arrow cursor of something that does not act. A text face takes the muted ink instead. */
const OFF = "disabled:opacity-50 disabled:cursor-not-allowed";

export function Button({ variant = "secondary", flush, size, gap, wide, bold, className, children, type = "button", ...rest }: ButtonProps): ReactElement {
  if (variant === "inline")
    return (
      <button type={type} className={cx("relative rounded-md text-start text-link underline-offset-[3px] transition-colors duration-(--duration-fast) before:absolute before:inset-x-0 before:top-1/2 before:h-[max(calc(100%+1.5rem),var(--target))] before:-translate-y-1/2 disabled:text-muted-foreground disabled:no-underline", bold === true ? "font-semibold enabled:hover:underline" : "underline enabled:hover:no-underline", className)} {...rest}>
        {children}
      </button>
    );
  const side = flush === true ? "px-0" : "px-2";
  // a text action's height: the 44 px target, in a line of small text the line's own height with the target as its tap area, or among chips the target on a phone and a low button with a tap area from lg
  const textHeight = wide === true
    ? { sm: "text-xs tap-wide", compact: "min-h-target lg:min-h-7 tap-wide", none: "min-h-target tap-wide" }[size === "sm" || size === "compact" ? size : "none"]
    : { sm: "text-xs tap-area", compact: "min-h-target lg:min-h-7 lg:tap-area", none: "min-h-target" }[size === "sm" || size === "compact" ? size : "none"];
  // a disabled text action is muted and not underlined under the pointer
  const textAction = "enabled:hover:underline disabled:text-muted-foreground";
  const styles = {
    primary: cx("bg-primary text-primary-foreground font-medium h-field px-5 rounded-md enabled:hover:brightness-110", OFF),
    secondary: cx("bg-secondary text-secondary-foreground font-medium h-field lg:h-10 lg:tap-area px-5 rounded-md enabled:hover:bg-accent", OFF),
    outline: cx("min-h-target px-4 rounded-md border border-input bg-card text-foreground enabled:hover:bg-accent", OFF),
    framed: cx("min-h-target px-4 rounded-md border border-primary bg-card text-link font-medium enabled:hover:bg-accent", OFF),
    danger: cx("min-h-target px-4 rounded-md bg-destructive text-destructive-foreground font-medium enabled:hover:brightness-110", OFF),
    ghost: cx("size-9 max-md:size-target tap-area rounded-full text-muted-foreground enabled:hover:bg-accent enabled:hover:text-destructive focus-visible:text-destructive", OFF),
    quiet: cx("text-link rounded-md", textAction, textHeight, side),
    add: cx("self-start -ms-2 px-2 text-link rounded-md", textAction, textHeight),
    // A quiet button that deletes. Its own variant: `text-destructive` added to `quiet` lost to `text-link` in the stylesheet.
    destructive: cx("text-destructive rounded-md", textAction, textHeight, side),
    icon: {
      sm: cx("size-9 tap-wide inline-flex items-center justify-center rounded-full text-muted-foreground enabled:hover:text-foreground enabled:hover:bg-accent", OFF),
      mark: cx("size-5 shrink-0 tap-wide inline-flex items-center justify-center rounded-sm text-muted-foreground enabled:hover:text-foreground", OFF),
      none: cx("size-target inline-flex items-center justify-center rounded-md text-foreground enabled:hover:bg-accent", OFF),
    }[size === "sm" || size === "mark" ? size : "none"],
    labelled: cx("min-h-target px-2.5 inline-flex items-center rounded-md text-foreground enabled:hover:bg-accent", OFF),
  }[variant];
  return (
    <button type={type} className={cx("inline-flex items-center justify-center transition-colors duration-(--duration-fast)", gap === "sm" ? "gap-1.5" : "gap-2", styles, className)} {...rest}>
      {variant === "add" ? <span>+ {children}</span> : children}
    </button>
  );
}

/**
 * A link that looks like a button. Use for navigation; use `Button` for an action. Its words often carry a name (a house, a product),
 * so they may wrap on a phone: the height is a minimum, one line keeps the field's height and two lines grow the button rather than
 * spill out of it, balanced so no word stands alone on the second (a house's page at 390 px).
 */
export function LinkButton({ to, children, className, variant = "secondary", onClick }: { readonly to: string; readonly children: ReactNode; readonly className?: string; /** `framed`: a bordered face in the action colour, as `Button`'s `framed`. */ readonly variant?: "primary" | "secondary" | "framed"; readonly onClick?: () => void }): ReactElement {
  const styles = { primary: "bg-primary text-primary-foreground", secondary: "bg-secondary text-secondary-foreground hover:bg-accent", framed: "border border-primary bg-card text-link hover:bg-accent" }[variant];
  return (
    <Link to={to} onClick={onClick} className={cx("inline-flex items-center justify-center gap-2 font-medium min-h-field lg:min-h-10 lg:tap-area py-1.5 px-5 rounded-md text-center text-balance", styles, className)}>
      {children}
    </Link>
  );
}

/**
 * A button that opens a page of another site in a new tab (a fund's page on justETF, an index's factsheet): `Button`'s outline face, its
 * words ending in "↗", which the caller's words carry. Use `LinkButton` for a page of the site. It sits at the start of its column at its
 * own width, and its words wrap rather than spill where a name in them is long.
 */
export function OutLinkButton({ href, children, className }: { readonly href: string; readonly children: ReactNode; readonly className?: string }): ReactElement {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cx("inline-flex self-start items-center justify-center min-h-target px-4 py-1.5 rounded-md border border-input bg-card text-foreground text-balance hover:bg-accent", className)}>
      {children}
    </a>
  );
}
