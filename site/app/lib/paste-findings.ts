// A fund's justETF page pasted into the fund's panel (justetf-paste.ts), and what the panel says of it, each finding quoting the page's own
// words. The findings follow what the form holds, not the last paste: a page that filled the form stays the page the findings read until
// another page of a fund fills it, and a page refused, or a part of a page that names no fund or no index, never takes its place.
// - Another fund's page: the page's ISIN is not the one the number field holds where the person typed it or opened a saved fund, or the page's
//   fund is registered abroad and the number is a Tel Aviv one of a fund the person said is Israeli: nothing is filled, and the panel says
//   whose page it is, with the way to switch to the page's fund. Where the number is still the one an earlier page filled, the new page
//   replaces that page, from the form as it was before it.
// - On an index the person added, the index the page says the fund tracks, set against the name the person gave the index (`sameIndexName`):
//   the same, a quiet line; another, a warning the save asks the person to confirm; not read, a quiet line saying so.
// - On such an index, each of its years where the fund's return is further than the cutoff (P-12) from the index's, which may be another index
//   or another currency: a warning the save asks the person to confirm.
// - The same ISIN already saved, whether the number was pasted or typed: on this index and bought in the same place the save is held, with
//   the way to the fund saved; on this index bought in another place, or on another index, a line only, since two ways of buying one fund
//   may be compared.
import { assertNever, type ParameterRecord } from "@finance-tool/schema";
import { savedBuyAt, type FundDraft, type SavedFund } from "./custom-entries";
import { readFundNumber, type FundNumber, type Isin, type TaseNumber } from "./fund-id";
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

/** What the panel says, each its own shape, in the order the panel says them (`pasteFindings`). */
export type PasteFinding =
  /** The page's fund (its name over its ISIN, null where not read) is not the fund whose ISIN the number field holds (`own`, named `ownName`). */
  | { readonly kind: "other-fund"; readonly name: string | null; readonly isin: Isin; readonly own: Isin; readonly ownName: string | null }
  /** The page's fund is registered in `country`, abroad, and the number is a Tel Aviv one of a fund said to be Israeli. */
  | { readonly kind: "israeli-number"; readonly name: string | null; readonly isin: Isin; readonly own: TaseNumber; readonly country: Exclude<PastedFund["country"], null | "IL"> }
  /** A fund with the same ISIN, bought in the same place, is already saved on this index. */
  | { readonly kind: "added-here"; readonly fund: FundNamed }
  /** A fund with the same ISIN is saved on this index, bought in another place or currency. */
  | { readonly kind: "added-here-elsewhere"; readonly fund: FundNamed }
  /** The page's index is the index's name, as the page prints it. */
  | { readonly kind: "index-same"; readonly page: string }
  /** The page's index is another than the name the person gave the index. */
  | { readonly kind: "index-differs"; readonly page: string; readonly own: string }
  /** The page named its fund, but its index was not read: the person checks it against the index's name. */
  | { readonly kind: "index-unread"; readonly own: string }
  /** The index's years where the fund's return is further than the cutoff from the index's, in the index's order; never empty. */
  | { readonly kind: "years-far"; readonly years: readonly FarYear[] }
  /** A fund with the same ISIN is saved on another index, named. */
  | { readonly kind: "added-elsewhere"; readonly fund: FundNamed; readonly index: string };

/** The page that filled the form, as the findings read it. */
interface Filled {
  /** What the page says, its fund's ISIN, name and index kept from an earlier page of the same fund where this one names none. */
  readonly reading: PastedFund;
  /** The form before the first page of this fund filled it: another fund's page replaces this one from here. */
  readonly before: FundDraft;
  /** The number field holds the ISIN a page filled, not one the person typed. */
  readonly numbered: boolean;
  /** A page of this fund filled its years. */
  readonly yearsRead: boolean;
}

/** The pages pasted into the panel: the one that filled the form, the last one refused, and what the last paste did. */
export interface PasteState {
  readonly filled: Filled | null;
  readonly refused: PastedFund | null;
  /** The last paste filled the form, `read` of its answers, or was refused; null before any. */
  readonly last: { readonly kind: "filled"; readonly read: number } | { readonly kind: "refused" } | null;
}

/** No page pasted yet. */
export const NO_PASTE: PasteState = { filled: null, refused: null, last: null };

/** What a paste's findings are read against. */
export interface PasteContext {
  /** The index the person added the fund is on, its name and years; null on a collected index, whose name the person did not give. */
  readonly index: { readonly name: string; readonly years: IndexYears | null } | null;
  /** The id of the index the fund is on. */
  readonly indexId: string;
  /** The saved fund the panel edits; null for a new one. */
  readonly id: string | null;
  /** Every fund the person saved, on any index. */
  readonly funds: readonly SavedFund[];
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

/**
 * Why a page is not filled into the form: the number field holds another ISIN than the page's; or a Tel Aviv number of a fund said to be
 * Israeli, the page's fund registered abroad (justETF lists funds registered abroad). Null where the page may be the number's fund.
 */
function refusalOf(d: Pick<FundDraft, "number" | "name" | "country">, p: PastedFund): PasteFinding | null {
  const n = readFundNumber(d.number);
  if (p.isin === null) return null;
  const ownName = d.name.trim() === "" ? null : d.name.trim();
  switch (n.kind) {
    case "isin":
      return n.isin === p.isin ? null : { kind: "other-fund", name: p.name, isin: p.isin, own: n.isin, ownName };
    case "tase":
      return d.country === "IL" && p.country !== null && p.country !== "IL" ? { kind: "israeli-number", name: p.name, isin: p.isin, own: n.number, country: p.country } : null;
    case "not-isin":
    case "none":
      return null;
    default:
      return assertNever(n);
  }
}

/**
 * The page's answers filled into `base` (`draftWithPaste`), the page the findings read with them: a page of the same fund as the one that
 * filled the form (or one that names no fund) keeps that one's ISIN, name and index where it names none, its form before, and its years read.
 */
function fill(base: FundDraft, filled: Filled | null, reading: PastedFund, index: IndexYears | null, asksCountry: boolean): { readonly state: PasteState; readonly draft: FundDraft } {
  const r = draftWithPaste(base, reading, index, asksCountry);
  const same = filled !== null && (reading.isin === null || reading.isin === filled.reading.isin) ? filled : null;
  const kept = same === null ? reading : { ...reading, isin: reading.isin ?? same.reading.isin, name: reading.name ?? same.reading.name, index: reading.index ?? same.reading.index };
  const numbered = kept.isin !== null && r.draft.number === kept.isin && (base.number !== r.draft.number || (same?.numbered ?? false));
  return {
    state: { filled: { reading: kept, before: same?.before ?? base, numbered, yearsRead: r.yearsRead || (same?.yearsRead ?? false) }, refused: null, last: { kind: "filled", read: r.read } },
    draft: r.draft,
  };
}

/**
 * A page pasted into a draft (`index` the added index's years, `asksCountry` the country question's): where the number is still the ISIN an
 * earlier page filled and this page is another fund's, it replaces that page, from the form before it; a page `refusalOf` refuses fills
 * nothing and leaves the page that filled the form; any other fills the draft.
 */
export function pasteOnto(d: FundDraft, s: PasteState, reading: PastedFund, index: IndexYears | null, asksCountry: boolean): { readonly state: PasteState; readonly draft: FundDraft } {
  const f = s.filled;
  if (f !== null && f.numbered && d.number === f.reading.isin && reading.isin !== null && reading.isin !== f.reading.isin) return fill(f.before, null, reading, index, asksCountry);
  if (refusalOf(d, reading) !== null) return { state: { ...s, refused: reading, last: { kind: "refused" } }, draft: d };
  return fill(d, f, reading, index, asksCountry);
}

/** The person switches to the refused page's fund: its number and answers fill the form as it was before any page of the earlier fund. */
export function replaceWithRefused(d: FundDraft, s: PasteState, index: IndexYears | null, asksCountry: boolean): { readonly state: PasteState; readonly draft: FundDraft } {
  if (s.refused === null) return { state: s, draft: d };
  const base = s.filled?.before ?? d;
  return fill({ ...base, number: "" }, null, s.refused, index, asksCountry);
}

/** Words an index's name may carry that name no other index: the word "index", a version (total return, net, gross), a currency. */
const NOT_THE_INDEX = new Set(["index", "indices", "tr", "ntr", "nr", "gr", "net", "gross", "total", "return", "returns", "usd", "eur", "gbp", "chf", "jpy", "ils", "nis", "מדד", "דולר", "יורו", "שקל", "שקלים"]);

/** An index's name as its words: lower case, split at anything but a letter or a digit and between letters and digits, `NOT_THE_INDEX` dropped. */
const indexWords = (name: string): readonly string[] =>
  name
    .toLowerCase()
    .replace(/(\p{L})(\p{N})/gu, "$1 $2")
    .replace(/(\p{N})(\p{L})/gu, "$1 $2")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w !== "" && !NOT_THE_INDEX.has(w));

/**
 * Whether the page's index and the person's name for it are one: the same words (`indexWords`), or the same letters once the spaces go ("S&P
 * 500" and "SP500"). A name inside another ("MSCI World" in "MSCI World Momentum") is another index; an abbreviation asks the person once. A
 * name left with no words says nothing of an index, so it is not the same.
 */
export function sameIndexName(page: string, own: string): boolean {
  const a = indexWords(page);
  const b = indexWords(own);
  if (a.length === 0 || b.length === 0) return false;
  return a.join(" ") === b.join(" ") || a.join("") === b.join("");
}

/** The page's index against the added index's name; none on a collected index, and none where the page named no fund. */
function indexFinding(p: PastedFund, ctx: PasteContext): PasteFinding | null {
  if (ctx.index === null) return null;
  if (p.index === null) return p.isin === null ? null : { kind: "index-unread", own: ctx.index.name };
  return sameIndexName(p.index, ctx.index.name) ? { kind: "index-same", page: p.index } : { kind: "index-differs", page: p.index, own: ctx.index.name };
}

/** Half a hundredth of a point: both returns are entered and printed to hundredths, so a gap within it of the cutoff is the cutoff. */
const HALF_HUNDREDTH = 0.005;

/**
 * The index's years where the fund's return, as the form holds it, is further than the cutoff from the index's. None while the cutoff is
 * not set, and none for years in another currency than the index's table, which `currency-differs` stops (custom-entries.ts `blockOf`).
 */
function farYears(d: Pick<FundDraft, "years" | "yearsCurrency">, years: IndexYears | null, cutoff: number | null): PasteFinding | null {
  if (years === null || cutoff === null || (d.yearsCurrency !== null && d.yearsCurrency !== years.currency)) return null;
  const far = years.rows.flatMap((r) => {
    const fund = d.years.find((y) => y.year === r.year)?.fund ?? null;
    const index = typeof r.gross.value === "number" ? r.gross.value : null;
    return fund !== null && index !== null && Math.abs(fund - index) - cutoff > HALF_HUNDREDTH ? [{ year: r.year, fund, index }] : [];
  });
  return far.length > 0 ? { kind: "years-far", years: far } : null;
}

/**
 * The saved funds, the one edited aside, whose number is the ISIN the form holds: on this index bought in the same place (a second copy),
 * on this index bought in another place or not yet said, and on another index.
 */
function savedFindings(d: Pick<FundDraft, "number" | "buyAt">, ctx: PasteContext): readonly PasteFinding[] {
  const isin = isinOfNumber(readFundNumber(d.number));
  if (isin === null) return [];
  const same = ctx.funds.filter((f) => f.id !== ctx.id && f.number !== null && isinOfNumber(readFundNumber(f.number)) === isin);
  const named = (f: SavedFund): FundNamed => ({ id: f.id, name: f.name });
  const here = same.filter((f) => f.indexId === ctx.indexId);
  const samePlace = (f: SavedFund): boolean => d.buyAt !== null && savedBuyAt(f) === d.buyAt;
  return [
    ...here.filter(samePlace).map((f): PasteFinding => ({ kind: "added-here", fund: named(f) })),
    ...here.filter((f) => !samePlace(f)).map((f): PasteFinding => ({ kind: "added-here-elsewhere", fund: named(f) })),
    ...same.filter((f) => f.indexId !== ctx.indexId).map((f): PasteFinding => ({ kind: "added-elsewhere", fund: named(f), index: ctx.indexNames[f.indexId] ?? f.indexId })),
  ];
}

/** Whether the number field still names the page's fund: not another ISIN than the page's. */
function stillThisFund(d: Pick<FundDraft, "number">, p: PastedFund): boolean {
  const own = isinOfNumber(readFundNumber(d.number));
  return own === null || p.isin === null || own === p.isin;
}

/** What the panel says, read off the draft as it stands now and the pages pasted, in the order it says them. */
export function pasteFindings(d: FundDraft, s: PasteState, ctx: PasteContext): readonly PasteFinding[] {
  const one = (f: PasteFinding | null): readonly PasteFinding[] => (f === null ? [] : [f]);
  const saved = savedFindings(d, ctx);
  const of = (kind: PasteFinding["kind"]): readonly PasteFinding[] => saved.filter((f) => f.kind === kind);
  const page = s.filled !== null && stillThisFund(d, s.filled.reading) ? [...one(indexFinding(s.filled.reading, ctx)), ...one(farYears(d, ctx.index?.years ?? null, ctx.cutoff))] : [];
  return [...one(s.refused === null ? null : refusalOf(d, s.refused)), ...of("added-here"), ...of("added-here-elsewhere"), ...page, ...of("added-elsewhere")];
}

/**
 * The years in the form are the ones a page filled: the page that filled the form read them, and they are in the currency it showed them in.
 * A fix to their currency is then made on justETF and the page pasted again.
 */
export function yearsFromPage(d: Pick<FundDraft, "yearsCurrency">, s: PasteState): boolean {
  const f = s.filled;
  return f !== null && f.yearsRead && f.reading.returnsCurrency !== null && d.yearsCurrency === f.reading.returnsCurrency;
}

/**
 * What a confirmation of the fund was given on: the page that filled the form, the index's name and years, and the fund's years as the form
 * holds them. Another of any of them asks again.
 */
export function confirmKeyOf(d: Pick<FundDraft, "years" | "yearsCurrency">, s: PasteState, index: { readonly name: string; readonly years: IndexYears | null }): string {
  const p = s.filled?.reading ?? null;
  return JSON.stringify([p === null ? null : [p.isin, p.name, p.index, p.returns, p.returnsCurrency], index.name, index.years, d.years, d.yearsCurrency]);
}

/** What the findings leave the save: it goes; it is held, the fund being on this index in the same place; or it waits for the person to confirm. */
export type SaveGate = { readonly kind: "go" } | { readonly kind: "held"; readonly fund: FundNamed } | { readonly kind: "confirm" };

/** Whether a finding asks the person to confirm the fund before a save. */
const ASKS_CONFIRM = {
  "other-fund": false,
  "israeli-number": false,
  "added-here": false,
  "added-here-elsewhere": false,
  "index-same": false,
  "index-differs": true,
  "index-unread": false,
  "years-far": true,
  "added-elsewhere": false,
} as const satisfies Readonly<Record<PasteFinding["kind"], boolean>>;

/** The save's gate (`SaveGate`): `confirmed`, the person confirmed the fund on what the form holds now (`confirmKeyOf`). */
export function saveGateOf(findings: readonly PasteFinding[], confirmed: boolean): SaveGate {
  for (const f of findings) {
    switch (f.kind) {
      case "added-here":
        return { kind: "held", fund: f.fund };
      case "other-fund":
      case "israeli-number":
      case "added-here-elsewhere":
      case "index-same":
      case "index-differs":
      case "index-unread":
      case "years-far":
      case "added-elsewhere":
        break;
      default:
        return assertNever(f);
    }
  }
  return !confirmed && findings.some((f) => ASKS_CONFIRM[f.kind]) ? { kind: "confirm" } : { kind: "go" };
}

/** P-12's cutoff, in percentage points, the file's one unit (docs/data-schema.md §3.2); null while its value is not set. */
export function yearGapCutoffOf(p: Pick<ParameterRecord, "value">): number | null {
  const v = p.value?.value;
  return typeof v === "number" ? v : null;
}
