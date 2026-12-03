// What a catch on a calculated figure tells the reader (docs/design-system.md 3.2), which decides the mark after the figure and the chip that
// heads the catch's part of its sheet: an assumption the figure rests on (a grey "*", "בהנחה ש…"); something uncertain (an amber "~"), either
// the site's own reading of the law ("קריאה של האתר"), what is not known: open law, missing data, a part left out, a source that
// contradicts itself ("לא ידוע"), or a weak source, said by its strength's own word ("לפי החברה", "מקור משני"): its figure is known, from
// a weaker source, so it is not "לא ידוע"; or a date the figure changes on or was last updated (a grey clock, the date as the chip).

/** An engine flag's kind (copy.ts `flags`): a date's chip says the date and a strength is a source's, so neither is a flag's kind. */
export type FlagKind = "assumption" | "reading" | "not-known";

/** A weak source's strength: a company's document out of its own context, or a secondary source. */
export type WeakStrength = "institution" | "secondary";

/** A catch's kind as the reader meets it. */
export type ReaderKind = FlagKind | WeakStrength | "date";

/** The mark after a figure: the uncertain kinds share the amber "~", and the chip in the sheet says which. */
export type MarkKind = "uncertain" | "assumption" | "date";

/** Each kind's mark. */
export const markOfKind: Record<ReaderKind, MarkKind> = { assumption: "assumption", reading: "uncertain", "not-known": "uncertain", institution: "uncertain", secondary: "uncertain", date: "date" };

/** One mark per figure: of several kinds, uncertain over an assumption, an assumption over a date; the sheet says the others. */
const MARK_ORDER: readonly MarkKind[] = ["uncertain", "assumption", "date"];

/** The mark a figure whose catches are of these kinds shows; none for no kind. */
export function markOf(kinds: readonly ReaderKind[]): MarkKind | null {
  const marks = new Set(kinds.map((k) => markOfKind[k]));
  return MARK_ORDER.find((m) => marks.has(m)) ?? null;
}

/** The order of a sheet's parts: the kinds of the mark it was opened from first, then the others by the same order. */
export const KIND_ORDER: readonly ReaderKind[] = ["reading", "not-known", "institution", "secondary", "assumption", "date"];
