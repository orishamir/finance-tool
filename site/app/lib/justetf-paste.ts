// A fund's page on justETF, pasted whole into the panel (the text a browser copies of it), read for the answers it prints, each by the
// words justETF prints beside it: the fund's name over its ISIN; "Total expense ratio" (or "TER"); "Currency hedged"; "Distribution
// policy"; "Distribution frequency"; "Current dividend yield"; "Fund domicile"; "Inception/ Listing Date"; the "Listing" table's exchanges
// and trade currencies; the calendar years of its returns table, and the currency of that table, which is the line of the switch just
// above its heading ("USD" over "Performance"); and the quote at the head of the page ("Quote" over "EUR 107.03"). What is read fills the
// draft as if typed, and stays the person's to change; what is not read is left as it was, never guessed.
//
// justETF works its returns out from the fund's NAV, bridging gaps with closing prices, distributions reinvested on the ex-date ("Avoiding
// ETF performance pitfalls"), in the currency chosen at the top of the page.
import { BUY_ABROAD, type BuyAt, type CountryAnswer, type FundDraft, type FundPayout, type PerYear } from "./custom-entries";
import { draftPriceUnit, unitOfCurrency } from "./custom-entries";
import { calendarYear, FUND_YEARS_CURRENCIES, returnPct, type CalendarYear, type FundYearsCurrency, type IndexYears, type ReturnPct } from "./index-years";

/** What a pasted page says, each null where it is not read. */
export interface PastedFund {
  name: string | null;
  /** Percent a year. */
  ter: number | null;
  hedged: boolean | null;
  payout: FundPayout | null;
  perYear: PerYear | null;
  /** Percent a year. */
  yield: number | null;
  country: CountryAnswer | null;
  /** An ISO date. */
  inception: string | null;
  /** Where the fund is bought abroad, by its listings (`BUY_AT`'s lines abroad), in the panel's order. */
  buyAt: readonly BuyAt[];
  returns: readonly { year: CalendarYear; pct: ReturnPct }[];
  /** The currency the returns table is shown in, by the switch over its heading; null where the copied text has no such line. */
  returnsCurrency: FundYearsCurrency | null;
  /** The price of a unit at the head of the page, in its trade currency (a three-letter code). */
  quote: { currency: string; value: number } | null;
}

/** The line before `at` that holds text (the lines trimmed); null where there is none. */
const lineBefore = (lines: readonly string[], at: number): string | null => lines.slice(0, at).findLast((l) => l !== "") ?? null;

/** The line after `at` that holds text (the lines trimmed); null where there is none. */
const lineAfter = (lines: readonly string[], at: number): string | null => lines.slice(at + 1).find((l) => l !== "") ?? null;

/**
 * The returns table's currency: the switch's line just over its "Performance" heading, where it is one the form takes. The page's menu says
 * "Performance" too, higher up, so the heading is the last "Performance" over the table's first year (`firstYearAt`); none: null.
 */
function returnsCurrencyOf(lines: readonly string[], firstYearAt: number): FundYearsCurrency | null {
  const at = firstYearAt < 0 ? -1 : lines.slice(0, firstYearAt).findLastIndex((l) => l === "Performance");
  const code = at < 0 ? null : lineBefore(lines, at);
  return FUND_YEARS_CURRENCIES.find((c) => c === code) ?? null;
}

/** The quote under its "Quote" label ("EUR 107.03", thousands with commas); null where it is not one. */
function quoteOf(lines: readonly string[]): { currency: string; value: number } | null {
  const at = lines.findIndex((l) => l === "Quote");
  const m = at < 0 ? null : /^([A-Z]{3}) (\d{1,3}(?:,\d{3})*(?:\.\d+)?)$/.exec(lineAfter(lines, at) ?? "");
  const [, currency, digits] = m ?? [];
  const value = digits === undefined ? null : Number.parseFloat(digits.replaceAll(",", ""));
  return currency !== undefined && value !== null && value > 0 ? { currency, value } : null;
}

/**
 * The value printed beside a label: on its line after a tab, the page's table; else on the next line that holds text where the label stands
 * alone, as the head of the page prints its figures. A heading that is the label's own words ("Current dividend yield" over its table) is no value.
 */
function valueOf(lines: readonly string[], label: string): string | null {
  const row = lines.find((l) => l.startsWith(`${label}\t`));
  if (row !== undefined) return row.slice(label.length + 1).trim();
  // a label alone (a table row whose value the browser put on the next line, or the head of the page): the next line that holds text
  const at = lines.findIndex((l) => l === label);
  return at < 0 ? null : lineAfter(lines, at);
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
  // each line trimmed at both ends: a browser copies a cell's padding, a no-break space or a tab at a line's end, which change nothing a person reads
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  const isinAt = lines.findIndex((l) => /^ISIN [A-Z]{2}[A-Z0-9]{9}\d$/.test(l));
  const name = isinAt > 0 ? (lineBefore(lines, isinAt) ?? "") : "";
  const domicile = valueOf(lines, "Fund domicile");
  const listingsAt = lines.findIndex((l) => l.startsWith("Listing\tTrade Currency"));
  const listed = listingsAt < 0 ? [] : lines.slice(listingsAt + 1).flatMap((l) => {
    const [exchange, currency] = l.split("\t");
    const at = exchange !== undefined && currency !== undefined ? lineOf(exchange.trim(), currency.trim()) : null;
    return at !== null ? [at] : [];
  });
  const yearRow = (l: string): RegExpExecArray | null => /^(\d{4})\t(.+)$/.exec(l);
  const returns = lines.flatMap((l) => {
    const m = yearRow(l);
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
    returnsCurrency: returnsCurrencyOf(lines, lines.findIndex((l) => yearRow(l) !== null && percentOf(yearRow(l)?.[2] ?? null) !== null)),
    quote: quoteOf(lines),
  };
}

/**
 * The draft with what a page says filled in, and how many of its answers that is: each answer read, as typed; where the fund is bought
 * where its listings leave one line abroad; its return in each of the index's years the page prints (`index`: the years of the index the
 * person added, null on a collected one), counted as one answer. A fund not paying out keeps no yield or frequency.
 */
export function draftWithPaste(d: FundDraft, p: PastedFund, index: IndexYears | null): { draft: FundDraft; read: number } {
  const take = <T>(v: T | null, fallback: T): T => (v === null ? fallback : v);
  const [only] = p.buyAt;
  const buyAt = p.buyAt.length === 1 && only ? only : null;
  const years = d.years.map((y) => ({ year: y.year, fund: p.returns.find((r) => r.year === y.year)?.pct ?? y.fund }));
  const yearsRead = index !== null && d.years.some((y) => p.returns.some((r) => r.year === y.year));
  const payout = take(p.payout, d.payout);
  const launched = p.inception === null ? null : p.inception.slice(0, 4);
  // the answers the page filled, the years as one; a paying-out fund's yield and frequency only where it pays out
  const paysOut = payout === "distributing";
  const nextBuyAt = take(buyAt, d.buyAt);
  // the quote prices a unit where the fund is bought in its trade currency (F-109: abroad, a unit price in the currency it is bought in)
  const unit = draftPriceUnit({ buyAt: nextBuyAt });
  const quoted = p.quote !== null && unit !== null && unitOfCurrency(p.quote.currency) === unit ? { value: p.quote.value, unit } : null;
  const currency = yearsRead ? p.returnsCurrency : null;
  const filled = [p.name, p.ter, p.hedged, p.payout, paysOut ? p.yield : null, paysOut ? p.perYear : null, p.country, buyAt, launched, yearsRead ? years : null, currency, quoted];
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
    buyAt: nextBuyAt,
    launched: take(launched, d.launched),
    years,
    // years it fills are in the currency its switch shows over them; where the copied text has no such line, that answer is left to the
    // person (method F-92 (a)), never kept from years the paste replaced
    yearsCurrency: yearsRead ? currency : d.yearsCurrency,
    fromNumber: { country: p.country === null ? d.fromNumber.country : false },
  };
  return { draft: { ...next, unitPrice: quoted ?? (next.buyAt === d.buyAt ? d.unitPrice : null) }, read };
}
