// A fund's page on justETF, pasted whole into the panel (the text a browser copies of it), read for the answers it prints, each by the
// words justETF prints beside it: the fund's ISIN and its name over it; the index it tracks ("Index" in the Basics table, and again under
// "Similar ETFs via ETF search"); "Total expense ratio" (or "TER"); "Currency hedged"; "Distribution
// policy"; "Distribution frequency"; "Current dividend yield"; "Fund domicile"; "Inception/ Listing Date"; the "Listing" table's exchanges
// and trade currencies; the calendar years of its returns table, and the currency of that table, which is the line of the switch just
// above its heading ("USD" over "Performance"); and the quote at the head of the page ("Quote" over "EUR 107.03"). What is read fills the
// draft as if typed, and stays the person's to change; what is not read is left as it was, never guessed.
//
// justETF works its returns out from the fund's NAV, bridging gaps with closing prices, distributions reinvested on the ex-date ("Avoiding
// ETF performance pitfalls"), in the currency chosen at the top of the page.
import { assertNever } from "@finance-tool/schema";
import { BUY_ABROAD, type BuyAt, type CountryAnswer, type FundDraft, type FundPayout, type PerYear } from "./custom-entries";
import { draftPriceUnit, unitOfCurrency } from "./custom-entries";
import { isFundNumber, readFundNumber, type Isin } from "./fund-id";
import { buyChoices, countryChoices, draftWithNumber } from "./fund-number";
import { calendarYear, FUND_YEARS_CURRENCIES, returnPct, type CalendarYear, type FundYearsCurrency, type IndexYears, type ReturnPct } from "./index-years";

/** What a pasted page says, each null where it is not read. */
export interface PastedFund {
  readonly name: string | null;
  readonly isin: Isin | null;
  /** The index the fund tracks, as the page names it ("MSCI Europe"). */
  readonly index: string | null;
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
  /** The currency the returns table is shown in, by the switch over its heading; null where the copied text has no such line. */
  readonly returnsCurrency: FundYearsCurrency | null;
  /** The price of a unit at the head of the page, in its trade currency (a three-letter code). */
  readonly quote: { readonly currency: string; readonly value: number } | null;
}

/** The line before `at` that holds text (the lines trimmed); null where there is none. */
const lineBefore = (lines: readonly string[], at: number): string | null => lines.slice(0, at).findLast((l) => l !== "") ?? null;

/** The line after `at` that holds text (the lines trimmed); null where there is none. */
const lineAfter = (lines: readonly string[], at: number): string | null => lines.slice(at + 1).find((l) => l !== "") ?? null;

/**
 * The one reading a page gives everywhere it prints it: null where none parses, or where two differ (an advertisement or a similar fund's box
 * that prints the same words with another value), so a change to the page leaves an answer to the person rather than filling a wrong one.
 */
function agreed<T>(xs: readonly (T | null)[]): T | null {
  const found = xs.filter((x): x is T => x !== null);
  const [first] = found;
  return first !== undefined && found.every((x) => JSON.stringify(x) === JSON.stringify(first)) ? first : null;
}

/**
 * The returns table's currency: the switch's line just over its heading, "Performance" over "Returns overview" (the page's menu says
 * "Performance" too, over "Risk", with no switch), where it is one the form takes. Every such heading must carry one and agree (the page
 * pasted twice), and no other "Performance" under a switch may say another currency (an advertisement's); a page that words its heading
 * otherwise leaves the currency to the person.
 */
function returnsCurrencyOf(lines: readonly string[]): FundYearsCurrency | null {
  const heads = lines.flatMap((l, i) => (l === "Performance" ? [i] : []));
  const code = (at: number): FundYearsCurrency | null => FUND_YEARS_CURRENCIES.find((c) => c === lineBefore(lines, at)) ?? null;
  const tables = heads.filter((at) => lineAfter(lines, at) === "Returns overview").map(code);
  const own = tables.includes(null) ? null : agreed(tables);
  return own !== null && heads.every((at) => code(at) === null || code(at) === own) ? own : null;
}

/** A quote as the page prints it under "Quote" ("EUR 107.03", thousands with commas); null where it is not one. */
function quoteOf(text: string): { readonly currency: string; readonly value: number } | null {
  const m = /^([A-Z]{3}) (\d{1,3}(?:,\d{3})*(?:\.\d+)?)$/.exec(text);
  const [, currency, digits] = m ?? [];
  const value = digits === undefined ? null : Number.parseFloat(digits.replaceAll(",", ""));
  return currency !== undefined && value !== null && value > 0 ? { currency, value } : null;
}

/**
 * Every value printed beside a label: on its line after a tab, the page's table; and on the next line that holds text where the label stands
 * alone, as the head of the page prints its figures, or a table row whose value the browser put on the next line. A heading in the label's
 * own words over its own row ("Current dividend yield" over "Current dividend yield", a tab, "1.30%") is the row's, not a value of its own.
 */
const valuesOf = (lines: readonly string[], label: string): readonly string[] =>
  lines.flatMap((l, i) => {
    if (l.startsWith(`${label}\t`)) return [l.slice(label.length + 1).trim()];
    const next = l === label ? (lineAfter(lines, i) ?? "") : null;
    return next === null || next.startsWith(`${label}\t`) ? [] : [next];
  });

/**
 * The reading of the values beside any of `labels`, where every one reads and they agree (`agreed`): a line pushed between a label and its
 * value (an advertisement) leaves the answer unread rather than letting another place that prints the label decide it.
 */
const readAs = <T>(lines: readonly string[], labels: readonly string[], read: (text: string) => T | null): T | null => {
  const readings = labels.flatMap((label) => valuesOf(lines, label)).map(read);
  return readings.includes(null) ? null : agreed(readings);
};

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
  const iso = `${year}-${String(month).padStart(2, "0")}-${day.padStart(2, "0")}`;
  // a day the month does not have ("31 February") is no date
  return new Date(`${iso}T00:00:00Z`).toISOString().slice(0, 10) === iso ? iso : null;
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

/** A line shaped as "ISIN IE00B4K48X80": the word, then twelve characters as an ISIN has them (`isinOf` reads it). */
const ISIN_LINE = /^ISIN [A-Z]{2}[A-Z0-9]{9}\d$/;

/** The ISIN of a line "ISIN IE00B4K48X80"; null where the line holds no ISIN after the word (`readFundNumber`). */
function isinOf(text: string): Isin | null {
  const read = readFundNumber(text.slice("ISIN ".length));
  switch (read.kind) {
    case "isin":
      return text === `ISIN ${read.isin}` ? read.isin : null;
    case "tase":
    case "not-isin":
    case "none":
      return null;
    default:
      return assertNever(read);
  }
}

/** The labels of the Basics table: the line after "Index" where its row has no value, which is no index's name. */
const BASICS_LABELS = new Set(["Data", "Investment approach", "Index", "Investment focus", "Fund size", "Total expense ratio", "Replication", "Legal structure", "Sustainability", "Fund currency", "Currency hedged", "Inception/ Listing Date", "Distribution policy", "Distribution frequency", "Fund domicile", "Fund Provider", "Tax status"]);

/**
 * An index's name as justETF prints it ("MSCI Europe", "S&P 500", "FTSE All-World", "NASDAQ-100®", "Markit iBoxx € Liquid Corporates"): Latin letters, digits, spaces and the
 * marks names carry, with a letter, up to 100 characters; null for anything else, a label of the Basics table among them.
 */
function indexNameOf(text: string): string | null {
  return /^[A-Za-z0-9][A-Za-z0-9 &.,'()+\-/®™€]{0,99}$/.test(text) && /[A-Za-z]/.test(text) && !BASICS_LABELS.has(text) ? text : null;
}

/**
 * The index the fund tracks: the Basics table's "Index" row where the page names the same index again under "Similar ETFs via ETF search"
 * ("Index: MSCI Europe"). A name is free text, so any line pushed between the row's label and its value would read as one: the second place
 * the page prints it is what tells the two apart. Every place must read and agree; a copy without both leaves the index to the person.
 */
function indexOf(lines: readonly string[]): string | null {
  const row = readAs(lines, ["Index"], indexNameOf);
  const again = lines.flatMap((l) => (l.startsWith("Index: ") ? [indexNameOf(l.slice("Index: ".length))] : []));
  return row !== null && again.length > 0 && !again.includes(null) && agreed(again) === row ? row : null;
}

/** What a pasted page says (`PastedFund`). */
export function readPastedPage(text: string): PastedFund {
  // each line trimmed at both ends: a browser copies a cell's padding, a no-break space or a tab at a line's end, which change nothing a person reads
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  // the ISIN where every line that starts with the word holds one and they agree, the page naming one fund (a box comparing another prints
  // its own ISIN); the name is the line over it, printed twice there, its path to the page over its title: a line over the ISIN without its
  // twin over it is no name (an advertisement put there)
  // a line after the word that is not shaped as an ISIN ("ISIN / WKN") is no reading of it, and is left aside
  const isinLines = lines.flatMap((l, i) => (ISIN_LINE.test(l) ? [{ at: i, isin: isinOf(l) }] : []));
  const isin = isinLines.some((x) => x.isin === null) ? null : agreed(isinLines.map((x) => x.isin));
  const isinAt = isin === null ? -1 : (isinLines[0]?.at ?? -1);
  const titleAt = isinAt > 0 ? lines.slice(0, isinAt).findLastIndex((l) => l !== "") : -1;
  const over = titleAt >= 0 ? (lines[titleAt] ?? null) : null;
  const name = over !== null && lineBefore(lines, titleAt) === over ? over : "";
  // the lines abroad of each listings table, up to the next; where the page prints two (pasted twice) they must agree, as another fund's or
  // an advertisement's would not
  const heads = lines.flatMap((l, i) => (l.startsWith("Listing\tTrade Currency") ? [i] : []));
  const tables = heads.map((at, k) => {
    const rows = lines.slice(at + 1, heads[k + 1] ?? lines.length).flatMap((l) => {
      const [exchange, currency] = l.split("\t");
      const line = exchange !== undefined && currency !== undefined ? lineOf(exchange.trim(), currency.trim()) : null;
      return line !== null ? [line] : [];
    });
    return BUY_ABROAD.filter((a) => rows.includes(a));
  });
  const listed = agreed(tables) ?? [];
  const yearRow = (l: string): RegExpExecArray | null => /^(\d{4})\t(.+)$/.exec(l);
  const rows = lines.flatMap((l) => {
    const m = yearRow(l);
    const digits = m?.[1];
    const year = digits === undefined ? null : calendarYear(Number.parseInt(digits, 10));
    const n = percentOf(m?.[2] ?? null);
    const pct = n === null ? null : returnPct(n);
    return year === null || pct === null ? [] : [{ year, pct }];
  });
  // a year's return where every row of that year agrees: a similar fund's table printed beside it leaves those years to the person
  const returns = [...new Set(rows.map((r) => r.year))].flatMap((year) => {
    const pct = agreed(rows.filter((r) => r.year === year).map((r) => r.pct));
    return pct === null ? [] : [{ year, pct }];
  });
  const payout = readAs(lines, ["Distribution policy"], (v) => pick(PAYOUT, v));
  return {
    name: name === "" ? null : name,
    isin,
    index: indexOf(lines),
    ter: readAs(lines, ["Total expense ratio", "TER"], percentOf),
    hedged: readAs(lines, ["Currency hedged"], (v) => pick(YES_NO, v)),
    payout,
    // a fund that does not pay out prints no frequency or yield of its own: one beside it is another fund's
    perYear: payout === "distributing" ? readAs(lines, ["Distribution frequency"], (v) => pick(PER_YEAR_OF, v)) : null,
    yield: payout === "distributing" ? readAs(lines, ["Current dividend yield"], percentOf) : null,
    country: readAs(lines, ["Fund domicile"], (v): CountryAnswer | null => (v === "" ? null : (pick(DOMICILE, v) ?? "other"))),
    inception: readAs(lines, ["Inception/ Listing Date", "Inception Date"], dateOf),
    buyAt: listed,
    returns,
    returnsCurrency: returnsCurrencyOf(lines),
    quote: readAs(lines, ["Quote"], quoteOf),
  };
}

/**
 * The draft with what a page says filled in, and how many of its answers that is: each answer read, as typed; the number from its ISIN where
 * no fund's number is typed, as typing it would (`draftWithNumber`, `asksCountry` its question's), a Tel Aviv security number typed kept;
 * where the fund is bought where its listings leave one line abroad and its country, each where the number and the place leave it possible
 * (`buyChoices`, `countryChoices`: a Tel Aviv number is bought in Israel), else the answer kept; its return in each of the index's years the
 * page prints (`index`: the years of the index the person added, null on a collected one), counted as one answer, and whether it filled
 * them (`yearsRead`). A fund not paying out keeps no yield or frequency. The panel pastes no page of another fund than the number typed
 * (paste-findings.ts `pasteOnto`).
 */
export function draftWithPaste(typed: FundDraft, p: PastedFund, index: IndexYears | null, asksCountry: boolean): { readonly draft: FundDraft; readonly read: number; readonly yearsRead: boolean } {
  const d = p.isin !== null && !isFundNumber(readFundNumber(typed.number)) ? draftWithNumber(typed, p.isin, asksCountry) : typed;
  const numbered = p.isin !== null && d.number === p.isin ? p.isin : null;
  const take = <T>(v: T | null, fallback: T): T => (v === null ? fallback : v);
  const number = readFundNumber(d.number);
  const [only] = p.buyAt;
  const buyAt = p.buyAt.length === 1 && only && buyChoices(number).includes(only) ? only : null;
  const years = d.years.map((y) => ({ year: y.year, fund: p.returns.find((r) => r.year === y.year)?.pct ?? y.fund }));
  const yearsRead = index !== null && d.years.some((y) => p.returns.some((r) => r.year === y.year));
  const payout = take(p.payout, d.payout);
  const launched = p.inception === null ? null : p.inception.slice(0, 4);
  // the answers the page filled, the years as one; a paying-out fund's yield and frequency only where it pays out
  const paysOut = payout === "distributing";
  const nextBuyAt = take(buyAt, d.buyAt);
  const country = p.country !== null && countryChoices(nextBuyAt, number).includes(p.country) ? p.country : null;
  // the quote prices a unit where the fund is bought in its trade currency (F-109: abroad, a unit price in the currency it is bought in)
  const unit = draftPriceUnit({ buyAt: nextBuyAt });
  const quoted = p.quote !== null && unit !== null && unitOfCurrency(p.quote.currency) === unit ? { value: p.quote.value, unit } : null;
  const currency = yearsRead ? p.returnsCurrency : null;
  const filled = [p.name, numbered, p.ter, p.hedged, p.payout, paysOut ? p.yield : null, paysOut ? p.perYear : null, country, buyAt, launched, yearsRead ? years : null, currency, quoted];
  const read = filled.filter((x) => x !== null).length;
  const next: FundDraft = {
    ...d,
    name: take(p.name, d.name),
    fixed: take(p.ter, d.fixed),
    hedged: take(p.hedged, d.hedged),
    payout,
    yield: paysOut ? take(p.yield, d.yield) : d.yield,
    perYear: paysOut ? take(p.perYear, d.perYear) : d.perYear,
    country: take(country, d.country),
    buyAt: nextBuyAt,
    launched: take(launched, d.launched),
    years,
    // years it fills are in the currency its switch shows over them; where the copied text has no such line, that answer is left to the
    // person (method F-92 (a)), never kept from years the paste replaced
    yearsCurrency: yearsRead ? currency : d.yearsCurrency,
    fromNumber: { country: country === null ? d.fromNumber.country : false },
  };
  return { draft: { ...next, unitPrice: quoted ?? (next.buyAt === d.buyAt ? d.unitPrice : null) }, read, yearsRead };
}
