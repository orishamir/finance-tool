// What the fund's panel says after a fund's justETF page is pasted into it (justetf-paste.ts), each finding quoting the page's own words:
// - another fund's page: the page's ISIN is not the one the fund's number field holds (a fund opened for editing, or a number typed), so
//   nothing is filled in, and the panel says whose page it is;
// - on an index the person added, the index the page says the fund tracks, set against the name the person gave the index, leniently
//   (`sameIndexName`): the same, a quiet line; another, a warning the save asks the person to confirm;
// - on such an index, each of its years where the fund's return is further from the index's than the cutoff (P-12), which may be another
//   index or another currency: a warning the save asks the person to confirm;
// - the same ISIN already saved: on this index the save is held, with the way to the fund saved; on another index, a line only.
// The page is the person's word for what it says: nothing here stops a save the person confirms, except a second copy of a fund on the index.
import { assertNever, type ParameterRecord } from "@finance-tool/schema";
import type { FundDraft, SavedFund } from "./custom-entries";
import { readFundNumber, type FundNumber, type Isin } from "./fund-id";
import type { CalendarYear, IndexYears } from "./index-years";
import { draftWithPaste, type PastedFund } from "./justetf-paste";

/** One of the index's years where the fund's return, as the form holds it, is far from the index's: both in percent. */
interface FarYear {
  readonly year: CalendarYear;
  readonly fund: number;
  readonly index: number;
}

/** A saved fund as a finding names it, with its id, which opens its panel. */
interface FundNamed {
  readonly id: string;
  readonly name: string;
}

/** What the panel says after a paste, each its own shape, in the order the panel says them (`pasteFindings`). */
export type PasteFinding =
  /** The page's fund (its name over its ISIN, null where not read) is not the fund whose ISIN the number field holds (`own`). */
  | { readonly kind: "other-fund"; readonly name: string | null; readonly isin: Isin; readonly own: Isin }
  /** A fund with the same ISIN is already saved on this index. */
  | { readonly kind: "added-here"; readonly fund: FundNamed }
  /** The page's index is the index's name, as the page prints it. */
  | { readonly kind: "index-same"; readonly page: string }
  /** The page's index is another than the name the person gave the index. */
  | { readonly kind: "index-differs"; readonly page: string; readonly own: string }
  /** The index's years where the fund's return is further than the cutoff from the index's, in the index's order; never empty. */
  | { readonly kind: "years-far"; readonly years: readonly FarYear[] }
  /** A fund with the same ISIN is saved on another index, named. */
  | { readonly kind: "added-elsewhere"; readonly fund: FundNamed; readonly index: string };

/** A page pasted into the panel: its answers filled in (`read` of them), or another fund's page, of which nothing was filled. */
export type Pasted = { readonly kind: "filled"; readonly reading: PastedFund; readonly read: number } | { readonly kind: "other-fund"; readonly reading: PastedFund };

/** What a paste's findings are read against. */
export interface PasteContext {
  /** The index the person added the fund is on, its name and years; null on a collected index, whose name the person did not give. */
  readonly index: { readonly name: string; readonly years: IndexYears | null } | null;
  /** The id of the index the fund is on. */
  readonly indexId: string;
  /** The saved fund the panel edits; null for a new one. */
  readonly id: string | null;
  /** Every fund the person saved, on any index. */
  readonly funds: readonly Pick<SavedFund, "id" | "name" | "number" | "indexId">[];
  /** The name of each index a saved fund may be on, by its id. */
  readonly indexNames: Readonly<Record<string, string>>;
  /** P-12, percentage points (`yearGapCutoffOf`); null while it is not set, when no year is called far. */
  readonly cutoff: number | null;
}

/** The ISIN a fund's number is; null for a Tel Aviv security number, or none. */
function isinOfNumber(n: FundNumber): Isin | null {
  switch (n.kind) {
    case "isin":
      return n.isin;
    case "tase":
    case "not-isin":
    case "none":
      return null;
    default:
      return assertNever(n);
  }
}

/** Another fund's page: the page's ISIN is read, and the number field holds another ISIN. */
function otherFundOf(d: Pick<FundDraft, "number">, p: PastedFund): PasteFinding | null {
  const own = isinOfNumber(readFundNumber(d.number));
  return p.isin !== null && own !== null && own !== p.isin ? { kind: "other-fund", name: p.name, isin: p.isin, own } : null;
}

/**
 * A page pasted into a draft: another fund's (`otherFundOf`) fills nothing; else its answers fill the draft (`draftWithPaste`, `index` the
 * added index's years, `asksCountry` the country question's).
 */
export function pasteInto(d: FundDraft, reading: PastedFund, index: IndexYears | null, asksCountry: boolean): { readonly pasted: Pasted; readonly draft: FundDraft } {
  if (otherFundOf(d, reading) !== null) return { pasted: { kind: "other-fund", reading }, draft: d };
  const r = draftWithPaste(d, reading, index, asksCountry);
  return { pasted: { kind: "filled", reading, read: r.read }, draft: r.draft };
}

/** Words an index's name may carry that name no other index: the word "index", a version (total return, net, gross), a currency. */
const NOT_THE_INDEX = new Set(["index", "indices", "tr", "ntr", "nr", "gr", "net", "gross", "total", "return", "returns", "usd", "eur", "ils", "מדד"]);

/** An index's name as its words: lower case, split at anything but a letter or a digit and between letters and digits, `NOT_THE_INDEX` dropped. */
const indexWords = (name: string): readonly string[] =>
  name
    .toLowerCase()
    .replace(/(\p{L})(\p{N})/gu, "$1 $2")
    .replace(/(\p{N})(\p{L})/gu, "$1 $2")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w !== "" && !NOT_THE_INDEX.has(w));

/** Whether `inner`'s words stand, in order and side by side, among `outer`'s. */
const within = (inner: readonly string[], outer: readonly string[]): boolean => outer.some((_, at) => inner.every((w, k) => outer[at + k] === w));

/**
 * Whether the page's index and the person's name for it are one: the same words (`indexWords`), one name's words among the other's ("MSCI
 * World" in "MSCI World ex USA"), or the same letters once the spaces go ("S&P 500" and "SP500"). A name left with no words says nothing of
 * an index, so it is not the same.
 */
export function sameIndexName(page: string, own: string): boolean {
  const a = indexWords(page);
  const b = indexWords(own);
  if (a.length === 0 || b.length === 0) return false;
  return within(a, b) || within(b, a) || a.join("") === b.join("");
}

/** The page's index against the added index's name; none where the page names none or the fund is on a collected index. */
function indexFinding(p: PastedFund, ctx: PasteContext): PasteFinding | null {
  if (p.index === null || ctx.index === null) return null;
  return sameIndexName(p.index, ctx.index.name) ? { kind: "index-same", page: p.index } : { kind: "index-differs", page: p.index, own: ctx.index.name };
}

/**
 * The index's years where the fund's return, as the form holds it, is further than the cutoff from the index's. None while the cutoff is
 * not set, and none for years in another currency than the index's table, which `currency-differs` stops (custom-entries.ts `blockOf`).
 */
function farYears(d: Pick<FundDraft, "years" | "yearsCurrency">, years: IndexYears | null, cutoff: number | null): PasteFinding | null {
  if (years === null || cutoff === null || (d.yearsCurrency !== null && d.yearsCurrency !== years.currency)) return null;
  const far = years.rows.flatMap((r) => {
    const fund = d.years.find((y) => y.year === r.year)?.fund ?? null;
    const index = typeof r.gross.value === "number" ? r.gross.value : null;
    return fund !== null && index !== null && Math.abs(fund - index) > cutoff ? [{ year: r.year, fund, index }] : [];
  });
  return far.length > 0 ? { kind: "years-far", years: far } : null;
}

/** The saved funds, the one edited aside, whose number is the ISIN the form holds: on this index, and on another. */
function savedFindings(d: Pick<FundDraft, "number">, ctx: PasteContext): readonly PasteFinding[] {
  const isin = isinOfNumber(readFundNumber(d.number));
  if (isin === null) return [];
  const same = ctx.funds.filter((f) => f.id !== ctx.id && f.number !== null && isinOfNumber(readFundNumber(f.number)) === isin);
  const named = (f: (typeof same)[number]): FundNamed => ({ id: f.id, name: f.name });
  return [
    ...same.filter((f) => f.indexId === ctx.indexId).map((f): PasteFinding => ({ kind: "added-here", fund: named(f) })),
    ...same.filter((f) => f.indexId !== ctx.indexId).map((f): PasteFinding => ({ kind: "added-elsewhere", fund: named(f), index: ctx.indexNames[f.indexId] ?? f.indexId })),
  ];
}

/** What the panel says of a paste, read off the draft as it stands now, in the order it says them. */
export function pasteFindings(d: FundDraft, pasted: Pasted, ctx: PasteContext): readonly PasteFinding[] {
  switch (pasted.kind) {
    case "other-fund": {
      const other = otherFundOf(d, pasted.reading);
      return other === null ? [] : [other];
    }
    case "filled": {
      const saved = savedFindings(d, ctx);
      const here = saved.filter((f) => f.kind === "added-here");
      const elsewhere = saved.filter((f) => f.kind === "added-elsewhere");
      const one = (f: PasteFinding | null): readonly PasteFinding[] => (f === null ? [] : [f]);
      return [...here, ...one(indexFinding(pasted.reading, ctx)), ...one(farYears(d, ctx.index?.years ?? null, ctx.cutoff)), ...elsewhere];
    }
    default:
      return assertNever(pasted);
  }
}

/** What the findings leave the save: it goes; it is held, a fund with the same ISIN being on this index; or it waits for the person to confirm. */
export type SaveGate = { readonly kind: "go" } | { readonly kind: "held"; readonly fund: FundNamed } | { readonly kind: "confirm" };

/** Whether a finding asks the person to confirm the fund before a save. */
const ASKS_CONFIRM = { "other-fund": false, "added-here": false, "index-same": false, "index-differs": true, "years-far": true, "added-elsewhere": false } as const satisfies Readonly<Record<PasteFinding["kind"], boolean>>;

/** The save's gate (`SaveGate`): `confirmed`, the person confirmed the fund since the page or the index last changed. */
export function saveGateOf(findings: readonly PasteFinding[], confirmed: boolean): SaveGate {
  for (const f of findings) {
    switch (f.kind) {
      case "added-here":
        return { kind: "held", fund: f.fund };
      case "other-fund":
      case "index-same":
      case "index-differs":
      case "years-far":
      case "added-elsewhere":
        break;
      default:
        return assertNever(f);
    }
  }
  return !confirmed && findings.some((f) => ASKS_CONFIRM[f.kind]) ? { kind: "confirm" } : { kind: "go" };
}

/** P-12's cutoff, in percentage points; null while its value is not set. */
export function yearGapCutoffOf(p: Pick<ParameterRecord, "value">): number | null {
  // in percentage points, the file's one unit (docs/data-schema.md §3.2)
  const v = p.value?.value;
  return typeof v === "number" ? v : null;
}
