// A "?" beside a column head or a label ("add some (?) tooltips ... only add tooltips when they actually add
// anything"). A tap opens the glossary card of one term, with its source, in the sheet every number opens: nothing hangs on hover,
// and the hit area is the 44 px target around a small mark (`tap-wide`), drawn around the mark rather than taking room on the line, so
// the mark stands as close to its words as a space. Use it only where the card says what the label leaves out.
// Without a term it opens a short text of its own, titled with what it explains (guidelines/design.md "Tables":
// a column's longer explanation goes in its "?", not in a sentence around the table); `rules` ends that text with the chip of the rules
// behind it, so a sentence moved from beside a table keeps its rules within reach.
// With `words` it is a quiet text action of those words before the mark ("מה זה ?"), for a name that heads a panel of its own, where a bare
// mark beside a heading would read as part of it. Its words carry it, so it is not a bare mark the layout check keeps beside its words
// (`.help-mark`).
// `tone="caution"` draws the mark in the caution role: what it opens holds a catch about the figures under it (what a child-savings fee
// figure is not), where the label stays as it is; the colour is said again by the sheet's own words, and its spoken name is a catch's, as
// `CatchMark`'s is.
// `note` draws "!" instead of "?": what it opens is not what the label means but a fact added to the figure (what a total rests on).
// `CatchMark` is the mark after a calculated figure that carries a catch (provenance `catchesOf`), by the catch's kind for the reader
// (lib/reader-kind.ts): a grey "*" for an assumption, an amber "~" for something uncertain, a grey clock for a date; it opens the catch's
// sheet, whose parts each start with their kind's chip (`KindChip`). A "?" is an outlined circle: it explains a word. A catch's mark is a
// filled one, in its kind's fill and ink, the same as its chip's, so a mark that says a figure has a catch never reads as a word's "?".
// Every mark has the same size and 44 px target (`.help-mark`), so the layout check keeps each beside its words.
import type { ReactNode, ReactElement } from "react";
import { help as copy } from "../../copy";
import { markOf, markOfKind, type ChipDate, type DatedKind, type MarkKind, type ReaderKind } from "../../lib/reader-kind";
import { kindParts, useOpen, type Item } from "../provenance";
import { cx } from "./cx";
import { When } from "./when";

/** The mark's own circle, the same size in every mark: outlined for a "?" and a "!", filled for a catch's mark (`fill`, its kind's). */
const MarkDot = ({ fill, children }: { readonly fill?: string; readonly children: ReactNode }) => (
  <span aria-hidden="true" className={cx("inline-flex items-center justify-center size-3.5 rounded-full text-[0.625rem] font-medium leading-none", fill ?? "border border-current/40")}>
    {children}
  </span>
);

/** The "?" drawn as a line, not a letter: a calculated figure's mark stands inside charts, where every letter is text a reader must read at
 *  13 px (charts.md); a mark is read by its shape, as the caution and clock icons are, and keeps the look of the letter's "?". */
const QuestionGlyph = () => (
  <svg viewBox="0 0 24 24" width="8" height="8" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M8 8.5a4 4 0 1 1 5.6 3.7c-1 .5-1.6 1.4-1.6 2.5v.6" />
    <path d="M12 20.2h.01" />
  </svg>
);

/** The "~" of something uncertain, drawn as a line for the same reason as the "?". */
const UncertainGlyph = () => (
  <svg viewBox="0 0 24 24" width="8" height="8" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3.5 14.5c1.8-3.4 4.6-4 7.4-2.2s5.6 2.4 9.6-2.3" />
  </svg>
);

/** The "*" of an assumption: three strokes through one point, drawn for the same reason as the "?". */
const AssumptionGlyph = () => (
  <svg viewBox="0 0 24 24" width="8" height="8" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" aria-hidden="true">
    <path d="M12 4.5v15M5.5 8.25l13 7.5M5.5 15.75l13-7.5" />
  </svg>
);

/** A clock, its face and two hands: on the mark's filled circle and on the chip's fill alike, the face is what makes it read as a clock. */
const ClockGlyph = () => (
  <svg viewBox="0 0 24 24" width="9" height="9" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9.5" />
    <path d="M12 7v5l3.5 2.2" />
  </svg>
);

/**
 * Each catch mark's glyph, ink and fill, which its mark and its kind's chip share: the uncertain one in the caution role, its words and
 * glyph in `caution` on `caution-subtle`; an assumption and a date in the muted ink on the `secondary` grey, which stands off a card and a
 * sheet alike.
 */
const catchMarks: Readonly<Record<MarkKind, { readonly glyph: () => ReactNode; readonly tone: "caution" | undefined; readonly fill: string }>> = {
  uncertain: { glyph: UncertainGlyph, tone: "caution", fill: "bg-caution-subtle" },
  assumption: { glyph: AssumptionGlyph, tone: undefined, fill: "bg-secondary" },
  date: { glyph: ClockGlyph, tone: undefined, fill: "bg-secondary" },
};

/** A bare mark's look: the 44 px target around a small circle, in the muted or the caution role. */
const markLook = (tone: "caution" | undefined): string => cx("help-mark tap-wide inline-flex items-center justify-center align-middle shrink-0 rounded-full", tone === "caution" ? "text-caution hover:text-caution-foreground" : "text-muted-foreground hover:text-foreground");

/**
 * The drawn "?" that shows and hides a line of its own beside it (a chart's line under it), not a sheet: the mark's circle and target, in
 * the muted role. A press reaches only it: a press on it is never also one on what holds it.
 */
export function ToggleMark({ onToggle }: { readonly onToggle: () => void }): ReactElement {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      className={markLook(undefined)}
    >
      <MarkDot>
        <QuestionGlyph />
      </MarkDot>
    </button>
  );
}

export function HelpMark({ term, about, lead, text, rules, words, tone, note, className }: { /** The glossary term's Hebrew name, as the page's provenance data keys it; several terms open one sheet of them all, titled `about` (a column of three fees). Leave it out for a text of its own (`text`). */ readonly term?: string | readonly string[]; /** With no term: the explanation the sheet shows under `about`. */ readonly text?: string; /** The rules behind the text (or the line under the terms): one chip at its end. */ readonly rules?: readonly string[]; /** What the mark explains, in the reader's words ("כסף מנוהל"): the button's spoken name. */ readonly about: string; /** With several terms, the line under the sheet's title. */ readonly lead?: string; /** Words shown before the mark, in the link colour; the spoken name starts with them. */ readonly words?: string; /** `caution`: the mark in the caution role, for a "?" that holds a catch about the figures it explains. */ readonly tone?: "caution"; /** "!" in place of "?": the sheet adds a fact about the figure rather than explaining the label. */ readonly note?: boolean; readonly className?: string }): ReactElement {
  const open = useOpen();
  const mark = <MarkDot>{note === true ? "!" : "?"}</MarkDot>;
  return (
    <button
      type="button"
      aria-label={(note === true ? copy.noteLabel : tone === "caution" ? copy.catchLabel : copy.markLabel).replace("{about}", about)}
      onClick={(e) => open(typeof term === "string" ? { kind: "term", id: term } : { kind: "terms", ids: term ?? [], name: about, lead: term ? lead : text, ...(rules?.length ? { rules } : {}) }, e.currentTarget)}
      className={cx(
        words !== undefined && words !== "" ? "tap-area inline-flex items-center gap-1.5 shrink-0 rounded-md text-sm text-link hover:underline" : markLook(tone),
        className,
      )}
    >
      {words}
      {mark}
    </button>
  );
}

/**
 * The mark after a calculated figure that carries a catch: it opens the catch's sheet (`item`, a provenance "catch" item), which says only
 * what the catch is. One mark per figure: of catches of several kinds, the uncertain "~", else the assumption "*", else the clock
 * (`markOf`), and the sheet says each under its own kind's chip. The figure holds it on its line, so it never stands alone (provenance
 * `Num`). The same mark says once the catches two or more figures of a view, a list or a column carry, at its head (a "list-catch" item,
 * provenance `ListCatchMark`). `data-catch` names the kinds of catch it opens, `data-kinds` their kinds for the reader, `data-catch-mark`
 * the mark drawn, and `data-catch-list` marks a list's, for the scripts that count them over the built pages.
 */
export function CatchMark({ item, about, className }: { readonly item: Item; /** What the figure is (its `about`, else its text), or what the list's figures are: the button's spoken name. */ readonly about: string; readonly className?: string }): ReactElement {
  const open = useOpen();
  const catches = item.kind === "catch" || item.kind === "list-catch" ? item.catches : [];
  const kinds = [...new Set(catches.flatMap(kindParts).map((p) => p.kind))];
  const mark = catchMarks[markOf(kinds) ?? "uncertain"];
  const Glyph = mark.glyph;
  return (
    <button
      type="button"
      aria-label={copy.catchLabel.replace("{about}", about)}
      data-catch={catches.length ? [...new Set(catches.map((c) => c.kind))].join(" ") : undefined}
      data-kinds={kinds.length ? kinds.join(" ") : undefined}
      data-catch-mark={markOf(kinds) ?? undefined}
      data-catch-list={item.kind === "list-catch" ? "" : undefined}
      onClick={(e) => open(item, e.currentTarget)}
      className={cx(markLook(mark.tone), className)}
    >
      <MarkDot fill={mark.fill}>
        <Glyph />
      </MarkDot>
    </button>
  );
}

/**
 * The chip that heads each part of a catch's sheet: a pill in its mark's fill, with the kind's glyph and the kind in words in its mark's
 * ink ("בהנחה ש…", "קריאה של האתר", "לא ידוע", a weak source's strength: "לפי החברה", "מקור משני"), or for a dated kind its date with the
 * words before it ("מ־", "לא עודכן מאז "), so the kind is said by a glyph and a word, never by colour alone.
 */
export function KindChip(props: { readonly kind: Exclude<ReaderKind, DatedKind> } | { readonly kind: DatedKind; /** The date the chip says in place of a kind. */ readonly date: ChipDate }): ReactElement {
  const mark = catchMarks[markOfKind(props.kind)];
  const Glyph = mark.glyph;
  return (
    <span className={cx("inline-flex w-fit max-w-full items-center gap-1 rounded-[6px] px-2 py-px text-xs font-medium tabular-nums", mark.fill, mark.tone === "caution" ? "text-caution" : "text-muted-foreground")}>
      <span aria-hidden="true" className="inline-flex shrink-0 [&_svg]:size-2.5">
        <Glyph />
      </span>
      {"date" in props ? <When iso={props.date.iso} lead={props.date.lead} /> : copy.kindChip[props.kind]}
    </span>
  );
}

/** The longest bracketed term `HeldMark` holds whole with its mark, its brackets and the space before them: one that fits a phone's line. */
const BRACKET_HELD = 32;

/** Words that end with a "?" (`mark`, a `HelpMark`): the last word and the mark on one line, so the mark never stands on a line of its own
 *  when the words wrap (a title, a label in a narrow column). Words that end with a short term in brackets ("(Currency hedged)") hold the
 *  whole term with the mark, so it never breaks across lines (390 px). `quietTerm`: that term in quiet ink, so a form's question reads
 *  first and the term its page prints reads as an aside. */
export function HeldMark({ words, mark, quietTerm = false }: { readonly words: string; readonly mark: ReactNode; readonly quietTerm?: boolean }): ReactElement {
  const bracket = words.endsWith(")") ? words.lastIndexOf(" (") : -1;
  const termHeld = bracket >= 0 && words.length - bracket <= BRACKET_HELD;
  const cut = termHeld ? bracket + 1 : words.lastIndexOf(" ") + 1;
  const tail = words.slice(cut);
  return (
    <>
      {words.slice(0, cut)}
      <span className="whitespace-nowrap">
        {quietTerm && termHeld ? <span className="font-normal text-muted-foreground">{tail}</span> : tail} {mark}
      </span>
    </>
  );
}
