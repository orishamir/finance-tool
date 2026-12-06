// What a catch on a calculated figure tells the reader (docs/design-system.md 3.2), which decides the mark after the figure and the chip that
// heads the catch's part of its sheet: an assumption the figure rests on (a grey "*", "בהנחה ש…"); something uncertain (an amber "~"), either
// the site's own reading of the law ("קריאה של האתר"), what is not known: open law, missing data, a part left out, a source that
// contradicts itself ("לא ידוע"), a weak source, said by its strength's own word ("לפי החברה", "מקור משני"): its figure is known, from
// a weaker source, so it is not "לא ידוע", or what the figure rests on not updated since a date ("לא עודכן מאז" and the date): a figure that
// may have changed since is uncertain, not a date it changes on; or a date the figure changes on (a grey clock, the date as the chip).

/**
 * An engine flag's kind in words (copy.ts `flags`). A strength is a source's, so it is no flag's kind; a flag that says a date its figure
 * changes on names that date's rule figure instead (copy.ts `FlagWords`), and its chip says the date.
 */
export type FlagKind = "assumption" | "reading" | "not-known";

/**
 * A calculated figure's doubt's kind (copy.ts `numbers.readingDoubt`, `numbers.insideTaxDoubt`, `numbers.gapVersionDoubt`): the site's
 * cautious reading of an open case, or a cautious pick where what the person entered leaves something not known.
 */
export type DoubtKind = Extract<FlagKind, "reading" | "not-known">;

/** A weak source's strength: a company's document out of its own context, or a secondary source. */
export type WeakStrength = "institution" | "secondary";

/** The kinds whose chip is a date with its lead: the day a figure comes into force ("date"), the day what it rests on was last updated ("stale"). */
export type DatedKind = "date" | "stale";

/** A catch's kind as the reader meets it. */
export type ReaderKind = FlagKind | WeakStrength | DatedKind;

/** A dated chip's words: the day, and the words bound before it ("מ־", "לא עודכן מאז "). */
export interface ChipDate {
  readonly iso: string;
  readonly lead: string;
}

/** The mark after a figure: the uncertain kinds share the amber "~", and the chip in the sheet says which. */
export type MarkKind = "uncertain" | "assumption" | "date";

/** One mark per figure: of several kinds, uncertain over an assumption, an assumption over a date; the sheet says the others. */
const MARK_RANK: Record<MarkKind, number> = { uncertain: 0, assumption: 1, date: 2 };

/** Each kind's mark, and its place among the kinds of that mark in a sheet. */
const KINDS: Record<ReaderKind, { readonly mark: MarkKind; readonly rank: number }> = {
  reading: { mark: "uncertain", rank: 0 },
  "not-known": { mark: "uncertain", rank: 1 },
  institution: { mark: "uncertain", rank: 2 },
  secondary: { mark: "uncertain", rank: 3 },
  stale: { mark: "uncertain", rank: 4 },
  assumption: { mark: "assumption", rank: 0 },
  date: { mark: "date", rank: 0 },
};

/** A kind's mark. */
export const markOfKind = (kind: ReaderKind): MarkKind => KINDS[kind].mark;

// the keys of a Record over a union are that union's members: `Object.keys` types them only as strings
const MARK_ORDER = (Object.keys(MARK_RANK) as MarkKind[]).toSorted((a, b) => MARK_RANK[a] - MARK_RANK[b]);

/** The mark a figure whose catches are of these kinds shows; none for no kind. */
export function markOf(kinds: readonly ReaderKind[]): MarkKind | null {
  const marks = new Set(kinds.map(markOfKind));
  return MARK_ORDER.find((m) => marks.has(m)) ?? null;
}

/** The order of a sheet's parts: the kinds of the mark it was opened from first, then the others by the same order; every kind once. */
export const KIND_ORDER: readonly ReaderKind[] = (Object.keys(KINDS) as ReaderKind[]).toSorted((a, b) => MARK_RANK[KINDS[a].mark] - MARK_RANK[KINDS[b].mark] || KINDS[a].rank - KINDS[b].rank);
