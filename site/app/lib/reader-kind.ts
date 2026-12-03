// What a catch on a calculated figure tells the reader (docs/design-system.md 3.2), which decides the mark after the figure and the chip that
// heads the catch's part of its sheet: an assumption the figure rests on (a grey "*", "בהנחה ש…"); something uncertain (an amber "~"), either
// the site's own reading of the law ("קריאה של האתר") or what is not known: open law, missing data, a part left out, a source that
// contradicts itself ("לא ידוע"); or a date the figure changes on or was last updated (a grey clock, the date as the chip).

/** A catch's kind as the reader meets it. */
type ReaderKind = "assumption" | "reading" | "not-known" | "date";

/** An engine flag's kind (copy.ts `flags`): a date's chip says the date, and no flag carries one, so a date is no flag's kind. */
export type FlagKind = Exclude<ReaderKind, "date">;
