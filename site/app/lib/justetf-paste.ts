// A fund's page on justETF, pasted whole into the panel (the text a browser copies of it), read for the answers it prints, each by the
// words justETF prints beside it: the fund's name over its ISIN; "Total expense ratio" (or "TER"); "Currency hedged"; "Distribution
// policy"; "Distribution frequency"; "Current dividend yield"; "Fund domicile"; "Inception/ Listing Date"; the "Listing" table's exchanges
// and trade currencies; and the calendar years of its returns table. What is read fills the draft as if typed, and stays the person's to
// change; what is not read is left as it was, never guessed. The quote at the top of the page, which a script fills, is not read: its
// lines were not seen in a page's text (justetf-paste-fixtures.ts).
//
// justETF works its returns out from the fund's NAV, bridging gaps with closing prices, distributions reinvested on the ex-date ("Avoiding
// ETF performance pitfalls"), in the currency chosen at the top of the page.
import { BUY_ABROAD, type BuyAt, type CountryAnswer, type FundDraft, type FundPayout, type PerYear } from "./custom-entries";
import { calendarYear, returnPct, type CalendarYear, type IndexYears, type ReturnPct } from "./index-years";

/** What a pasted page says, each null where it is not read. */
export interface PastedFund {
  readonly name: string | null;
  /** Percent a year. */
  readonly ter: number | null;
  readonly hedged: boolean | null;
  readonly payout: FundPayout | null;
  readonly perYear: PerYear | null;
  /** Percent a year. */
  readonly yield: number | null;
  readonly country: CountryAnswer | null;
  /** An ISO date. */
  readonly inception: string | null;
  /** Where the fund is bought abroad, by its listings (`BUY_AT`'s lines abroad), in the panel's order. */
  readonly buyAt: readonly BuyAt[];
  readonly returns: readonly { readonly year: CalendarYear; readonly pct: ReturnPct }[];
}

/**
 * The value printed beside a label: on its line after a tab, the page's table; else on the next line where the label stands alone, as the
 * head of the page prints its figures. A heading that is the label's own words ("Current dividend yield" over its table) is no value.
 */
function valueOf(lines: readonly string[], label: string): string | null {
  const row = lines.find((l) => l.startsWith(`${label}\t`));
  if (row !== undefined) return row.slice(label.length + 1).trim();
  const at = lines.findIndex((l) => l === label);
  const next = at < 0 ? "" : (lines[at + 1]?.trim() ?? "");
  return next === "" ? null : next;
}

/** A percent as justETF prints it ("0.12% p.a.", "+20.05%", "-9.59%"); null where it is not one. */
function percentOf(text: string | null): number | null {
  const m = text === null ? null : /^([+\-−]?)(\d+(?:\.\d+)?)%(?: p\.a\.)?$/.exec(text);
  const digits = m?.[2];
  if (digits === undefined) return null;
  const n = Number.parseFloat(digits);
  return m?.[1] === "-" || m?.[1] === "−" ? -n : n;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** A date as justETF prints it ("10 January 2007"), as an ISO date; null where it is not one. */
function dateOf(text: string | null): string | null {
  const m = text === null ? null : /^(\d{1,2}) ([A-Z][a-z]+) (\d{4})$/.exec(text);
  const [, day, name, year] = m ?? [];
  const month = name === undefined ? 0 : MONTHS.indexOf(name) + 1;
  if (day === undefined || year === undefined || month === 0) return null;
  return `${year}-${String(month).padStart(2, "0")}-${day.padStart(2, "0")}`;
}

/** The country answers of the domiciles justETF names; any other domicile is another country. */
const DOMICILE: Readonly<Record<string, CountryAnswer>> = { Ireland: "IE", Luxembourg: "LU", "United States": "US", Israel: "IL" };
const PAYOUT: Readonly<Record<string, FundPayout>> = { Accumulating: "accumulating", Distributing: "distributing" };
const PER_YEAR_OF: Readonly<Record<string, PerYear>> = { Annually: 1, "Semi annually": 2, Quarterly: 4, Monthly: 12 };
const YES_NO: Readonly<Record<string, boolean>> = { Yes: true, No: false };

/** The exchanges of justETF's listings table each line abroad stands for: European exchanges, and those in the United States. */
const EUROPE = new Set(["gettex", "XETRA", "Stuttgart Stock Exchange", "Frankfurt Stock Exchange", "Borsa Italiana", "Euronext Amsterdam", "Euronext Paris", "Euronext Brussels", "London Stock Exchange", "SIX Swiss Exchange", "Stockholm Stock Exchange", "Vienna Stock Exchange"]);
const US = new Set(["NYSE Arca", "NYSE", "NASDAQ", "Cboe BZX"]);
/** The line abroad of an exchange and its trade currency (`BUY_AT`); null for one the panel has no line for. */
function lineOf(exchange: string, currency: string): BuyAt | null {
  if (EUROPE.has(exchange)) return currency === "EUR" ? "europe-eur" : currency === "USD" ? "europe-usd" : null;
  return US.has(exchange) && currency === "USD" ? "us-usd" : null;
}

const pick = <T>(table: Readonly<Record<string, T>>, key: string | null): T | null => (key !== null && Object.hasOwn(table, key) ? (table[key] ?? null) : null);

/** What a pasted page says (`PastedFund`). */
export function readPastedPage(text: string): PastedFund {
  const lines = text.split(/\r?\n/).map((l) => l.replace(/\s+$/, ""));
  const isinAt = lines.findIndex((l) => /^ISIN [A-Z]{2}[A-Z0-9]{9}\d$/.test(l.trim()));
  const name = isinAt > 0 ? (lines[isinAt - 1]?.trim() ?? "") : "";
  const domicile = valueOf(lines, "Fund domicile");
  const listingsAt = lines.findIndex((l) => l.startsWith("Listing\tTrade Currency"));
  const listed = listingsAt < 0 ? [] : lines.slice(listingsAt + 1).flatMap((l) => {
    const [exchange, currency] = l.split("\t");
    const at = exchange !== undefined && currency !== undefined ? lineOf(exchange.trim(), currency.trim()) : null;
    return at !== null ? [at] : [];
  });
  const returns = lines.flatMap((l) => {
    const m = /^(\d{4})\t(.+)$/.exec(l);
    const digits = m?.[1];
    const year = digits === undefined ? null : calendarYear(Number.parseInt(digits, 10));
    const n = percentOf(m?.[2] ?? null);
    const pct = n === null ? null : returnPct(n);
    return year === null || pct === null ? [] : [{ year, pct }];
  });
  return {
    name: name === "" ? null : name,
    ter: percentOf(valueOf(lines, "Total expense ratio") ?? valueOf(lines, "TER")),
    hedged: pick(YES_NO, valueOf(lines, "Currency hedged")),
    payout: pick(PAYOUT, valueOf(lines, "Distribution policy")),
    perYear: pick(PER_YEAR_OF, valueOf(lines, "Distribution frequency")),
    yield: percentOf(valueOf(lines, "Current dividend yield")),
    country: domicile === null ? null : (pick(DOMICILE, domicile) ?? "other"),
    inception: dateOf(valueOf(lines, "Inception/ Listing Date")),
    buyAt: BUY_ABROAD.filter((a) => listed.includes(a)),
    returns: returns.filter((r, i) => returns.findIndex((x) => x.year === r.year) === i),
  };
}

/**
 * The draft with what a page says filled in, and how many of its answers that is: each answer read, as typed; where the fund is bought
 * where its listings leave one line abroad; its return in each of the index's years the page prints (`index`: the years of the index the
 * person added, null on a collected one), counted as one answer. A fund not paying out keeps no yield or frequency.
 */
export function draftWithPaste(d: FundDraft, p: PastedFund, index: IndexYears | null): { readonly draft: FundDraft; readonly read: number } {
  const take = <T>(v: T | null, fallback: T): T => (v === null ? fallback : v);
  const [only] = p.buyAt;
  const buyAt = p.buyAt.length === 1 && only ? only : null;
  const years = d.years.map((y) => ({ year: y.year, fund: p.returns.find((r) => r.year === y.year)?.pct ?? y.fund }));
  const yearsRead = index !== null && d.years.some((y) => p.returns.some((r) => r.year === y.year));
  const payout = take(p.payout, d.payout);
  const launched = p.inception === null ? null : p.inception.slice(0, 4);
  // the answers the page filled, the years as one; a paying-out fund's yield and frequency only where it pays out
  const paysOut = payout === "distributing";
  const filled = [p.name, p.ter, p.hedged, p.payout, paysOut ? p.yield : null, paysOut ? p.perYear : null, p.country, buyAt, launched, yearsRead ? years : null];
  const read = filled.filter((x) => x !== null).length;
  const next: FundDraft = {
    ...d,
    name: take(p.name, d.name),
    fixed: take(p.ter, d.fixed),
    hedged: take(p.hedged, d.hedged),
    payout,
    yield: paysOut ? take(p.yield, d.yield) : d.yield,
    perYear: paysOut ? take(p.perYear, d.perYear) : d.perYear,
    country: take(p.country, d.country),
    buyAt: take(buyAt, d.buyAt),
    launched: take(launched, d.launched),
    years,
    // the page does not say in text which currency its returns are shown in (its switch above them is not in the copied text), so years it
    // fills leave that answer to the person (method F-92 (a))
    yearsCurrency: yearsRead ? null : d.yearsCurrency,
    fromNumber: { country: p.country === null ? d.fromNumber.country : false },
  };
  return { draft: { ...next, unitPrice: next.buyAt === d.buyAt ? d.unitPrice : null }, read };
}
