// The tax a fund bears on what it receives from its index (A-11, method F-107 and F-133): which case a fund is in, from what it is, and
// the two ends of that tax from the rates the rule files hold. One classification serves the run (`fundOf`) and every label a page shows
// (site/app/lib/labels.ts), so a fund is never counted one way and labelled another.
import { assertNever, type FundRecord } from "@finance-tool/schema";
import { gapFromNet, heldDividendTax, netDeduction, type RatedPart } from "../formulas/inside-tax.ts";
import type { CautiousWay, InsideTaxEndsLabel, InsideTaxParts } from "../result.ts";
import { fundCountryOf, type FundCountry } from "./fund-country.ts";

/** The company countries whose own rates the rule base has read (TXF-53), each a figure name of the rules in F-107's table. */
export const COMPANY_COUNTRIES = ["us", "uk", "ch", "fr", "de", "nl", "jp", "ca"] as const;
export type CompanyCountry = (typeof COMPANY_COUNTRIES)[number];

/** A part of an index whose dividends the site holds: its companies' country, yield and share, fractions. */
export interface DividendPart {
  readonly country: CompanyCountry;
  readonly yield: number;
  readonly weight: number;
}

/**
 * What the site holds of a collected index's dividends: its parts from the provider's factsheet and the rule that gives its net version's
 * deduction (`net_deduction_rule`, null where it is not known). An index the person added holds none: a fund on it is measured by its years
 * against the index's gross years (F-133 (c)).
 */
export interface IndexDividends {
  readonly parts: readonly DividendPart[];
  readonly netRule: string | null;
}

/** A rule figure: the rule and the figure's name. */
type FigureRef = readonly [rule: string, figure: string];

/**
 * One cell of F-107 (b)'s table: the rate where the fund's claim is accepted and the company country's own rate, and the open question the
 * rule base leaves on it: where the two differ, the one that holds the claim open (the run's flag on the accepted rate); where they are the
 * same, a cell the table stars, the one that leaves open whether a treaty lowers the domestic rate for this fund (a flag on its figure).
 */
interface Cell {
  readonly low: FigureRef;
  readonly high: FigureRef;
  readonly question?: string;
  /** The row's rule, where it is what settles that the fund bears the domestic rate (Luxembourg's own statement of which treaties reach its funds, TXF-55). */
  readonly settledBy?: string;
  /**
   * The rule by which the company country's tax falls not on the fund but on its distribution to the holder, credited in Israel up to the
   * Israeli tax on it (a US fund on US companies, TXF-41; method F-20 runs it): what the cell's 0 inside the fund rests on, TXF-56's reading
   * of TXF-41, which no source read states in words; with the rule of the rate withheld from a holder who gave no W-8BEN, the excess not
   * credited against that distribution (TXF-13).
   */
  readonly atDistribution?: readonly string[];
}

const DOMESTIC = "TXF-53";
const own = (c: CompanyCountry): FigureRef => [DOMESTIC, c];
const settled = (ref: FigureRef): Cell => ({ low: ref, high: ref });
const domestic = (c: CompanyCountry): Cell => settled(own(c));
const claim = (low: FigureRef, c: CompanyCountry, question: string): Cell => ({ low, high: own(c), question });
const domesticBy = (c: CompanyCountry, rule: string): Cell => ({ ...domestic(c), settledBy: rule });
const starred = (c: CompanyCountry, question: string): Cell => ({ ...domestic(c), question });

/**
 * A row of F-107 (b)'s table: its rule, the rules the run cites beside the rates it reads for every fund of the row (an Israeli fund's tax,
 * which TXS-41 decides), and a cell per company country.
 */
interface InsideTaxRow {
  readonly rule: string;
  readonly cites?: readonly string[];
  readonly cells: Record<CompanyCountry, Cell>;
}

/**
 * F-107 (b)'s table, each fund country's row with its rule and a cell per company country, every rate a figure of a rule in `data/rules/`.
 * A cell whose low end the rule base leaves at the domestic rate (a treaty not read) is the domestic rate at both ends; where the table
 * stars it, with the question that holds it open.
 */
export const INSIDE_TAX_ROWS: Record<FundCountry, InsideTaxRow> = {
  ireland: {
    rule: "TXF-54",
    cells: {
      us: claim(["TXF-16", "irish_fund_us_dividend_treaty_rate"], "us", "TXF-OQ7"),
      uk: domestic("uk"),
      ch: claim(["TXF-54", "ch_accepted"], "ch", "TXF-OQ29"),
      fr: claim(["TXF-54", "fr_accepted"], "fr", "TXF-OQ29"),
      de: claim(["TXF-54", "de_accepted"], "de", "TXF-OQ29"),
      nl: starred("nl", "TXF-OQ29"),
      jp: starred("jp", "TXF-OQ29"),
      ca: starred("ca", "TXF-OQ29"),
    },
  },
  luxembourg: {
    rule: "TXF-55",
    cells: {
      us: domesticBy("us", "TXF-55"),
      uk: domestic("uk"),
      ch: domesticBy("ch", "TXF-55"),
      fr: claim(["TXF-55", "fr_accepted"], "fr", "TXF-OQ29"),
      de: claim(["TXF-55", "de_accepted"], "de", "TXF-OQ29"),
      nl: domesticBy("nl", "TXF-55"),
      jp: domesticBy("jp", "TXF-55"),
      ca: domesticBy("ca", "TXF-55"),
    },
  },
  us: {
    rule: "TXF-56",
    cells: {
      us: { ...settled(["TXF-56", "us"]), atDistribution: ["TXF-41", "TXF-13"] },
      uk: domestic("uk"),
      ch: settled(["TXF-56", "ch"]),
      fr: claim(["TXF-56", "fr_treaty"], "fr", "TXF-OQ29"),
      de: claim(["TXF-56", "de_accepted"], "de", "TXF-OQ29"),
      nl: starred("nl", "TXF-OQ29"),
      jp: claim(["TXF-56", "jp_treaty"], "jp", "TXF-OQ29"),
      ca: claim(["TXF-56", "ca_treaty"], "ca", "TXF-OQ29"),
    },
  },
  israel: {
    rule: "TXF-57",
    cites: ["TXS-41"],
    cells: {
      us: claim(["TXF-57", "us_accepted"], "us", "TXS-OQ24"),
      uk: domestic("uk"),
      ch: claim(["TXF-57", "ch_accepted"], "ch", "TXF-OQ30"),
      fr: claim(["TXF-57", "fr_accepted"], "fr", "TXF-OQ30"),
      de: claim(["TXF-57", "de_accepted"], "de", "TXF-OQ30"),
      nl: starred("nl", "TXF-OQ30"),
      jp: starred("jp", "TXF-OQ30"),
      ca: starred("ca", "TXF-OQ30"),
    },
  },
};

/** F-107 (b)'s cell for a fund of this country on a company country's dividends: its rate where the fund's claim is accepted, a fraction of the dividend. */
export const acceptedRate = (fund: FundCountry, country: CompanyCountry, rate: RateOf): number => rate(...INSIDE_TAX_ROWS[fund].cells[country].low);

/** Every flag an inside-tax figure can carry: the questions of F-107's open cells. */
export const INSIDE_TAX_FLAGS: readonly string[] = [...new Set(Object.values(INSIDE_TAX_ROWS).flatMap((row) => Object.values(row.cells).flatMap((c) => (c.question ? [c.question] : []))))];

/**
 * What A-11 is for a fund the run counts it for, at one end or two:
 * - `held`: it holds the shares and bears F-107 (b)'s rates where its claim is accepted, one figure;
 * - `net`: a swap fund with no years, read as paying the net index, bears its deduction (F-133 (a)): the fund's own statement where its
 *   own document names the net index as its tracking asset (`fund`), the person's answer for a fund they typed (`entered`), else the
 *   site's reading;
 * - `cautious`: a fund with no years against a net index whose holdings do not say what it bears (`CautiousWay`), at two ends, 0 and the
 *   most the rules allow it, ranked at the high end: the swap's side, the net index's deduction where it is known, else the highest of its
 *   countries' own rates (TXF-53); and, where it may hold the shares (`funds`, a mixed fund or one whose way is not recorded), F-107 (b)'s
 *   rate for the rows it may be, its own country's or, where that is not one (b) has a row for, every row its kind allows
 *   (`rowsOfOtherCountry`), where that is more. A fund that holds the shares of a country (b) has no row for (`country-no-row`) has no swap's side: its
 *   ends are the least and the greatest of those rows' accepted rates;
 * - `none`: 0, where its years, or a gap entered, against a net index whose deduction is known carry its whole cost beyond its fees, its
 *   tax among it (F-133 (b));
 * - `no-dividends`: 0, the index's parts paying no dividend, so there is nothing to tax (`paysDividends`).
 */
export type InsideTaxBasis = { readonly kind: "held"; readonly fund: FundCountry } | { readonly kind: "net"; readonly statement: "fund" | "entered" | "reading" } | { readonly kind: "cautious"; readonly why: CautiousWay; readonly funds: readonly FundCountry[] } | { readonly kind: "none" } | { readonly kind: "no-dividends" };

/** A-11 as the run counts it: its basis, the index parts it rests on, the rule of the index's net deduction, and F-133 (b)'s years where they apply. */
export interface InsideTax {
  readonly basis: InsideTaxBasis;
  readonly parts: readonly DividendPart[];
  /** The rule that gives what the net index deducts (F-133, `net_deduction_rule`), its figure by company country that country's `τ`, where it is known. */
  readonly netRule?: string;
  /**
   * F-133 (b): F-92 (b)'s mean shortfall beyond the fees charged, before its floor, from years against that net index or a gap entered
   * against it (F-92 (a)); with them the basis is `none`.
   */
  readonly years?: { readonly shortfall: number };
}

/**
 * Why a fund's inside tax is not counted, each said by its own label: a US fund that keeps its income (TXF-50); a swap, futures or mixed
 * fund on an index with no part whose yield the site holds; a fund that holds the shares, or may, on an index with no part whose yield the
 * site holds.
 */
export type NotCounted = "us-keeps" | "synthetic" | "no-parts";

/**
 * The case a fund is in (method A-11, F-107, F-133): its record's own figure or published gap stands; A-11 is counted (`InsideTax`);
 * its tax is counted in its gap against a gross index (F-133 (c)); or it is not counted, and why.
 */
export type InsideTaxCase = { readonly kind: "own-figure" } | { readonly kind: "counted"; readonly tax: InsideTax } | { readonly kind: "gap-gross" } | { readonly kind: "not-counted"; readonly why: NotCounted };

/** What the classification reads of a fund. */
export interface InsideTaxFund {
  readonly domicile: string;
  readonly replication: NonNullable<FundRecord["replication"]>["method"] | null;
  readonly distribution: FundRecord["distribution_policy"];
  /** The record holds a published 12-month gap (A-11 (2)). */
  readonly publishedGap: boolean;
  /** The fund's own document names a net index as its tracking asset (`tracking_record.benchmark.dividends`, with years or none), or, for a fund the person typed, they said so (`entered_tracking.benchmark`). */
  readonly tracksNet: boolean;
  /** The site read none of the fund's documents: a fund the person typed (D44), whose net index, where it measures against one, is their answer. */
  readonly typed: boolean;
}

/**
 * What a fund's years, or the gap entered for a typed one, give, with the record's own withholding figure (A-11 (1), F-107 (a), a fraction
 * a year, null where it holds none) where it can stand: against a gross benchmark (`gross`) the years carry the fund's tax and no figure
 * stands beside them (F-133 (c)), so that shape has none; against a net one (`net`, F-92 (b)'s mean shortfall before its floor) the figure
 * stands only where the index's deduction is not known; with no years (`none`) it stands.
 */
export type InsideTaxYears = { readonly kind: "gross" } | { readonly kind: "net"; readonly shortfall: number; readonly withholding: number | null } | { readonly kind: "none"; readonly withholding: number | null };

/** One rule for every fund, collected or typed (method F-107): the case it is in, from what it is, its index and its years. */
export function insideTaxOf(fund: InsideTaxFund, dividends: IndexDividends | undefined, years: InsideTaxYears): InsideTaxCase {
  if (fund.publishedGap) return { kind: "own-figure" };
  const country = fundCountryOf(fund.domicile);
  const parts = dividends?.parts ?? [];
  // F-133: the rule of the net index's deduction, where it is known
  const netRule = dividends?.netRule ?? null;
  const keeps = country === "us" && fund.distribution !== "distributing";
  const counted = (basis: InsideTaxBasis): InsideTaxCase => ({ kind: "counted", tax: { basis, parts, ...(netRule !== null ? { netRule } : {}) } });
  const notCounted = (why: NotCounted): InsideTaxCase => ({ kind: "not-counted", why });
  // the rows of F-107 (b) a fund that may hold the shares may bear: its own country's, or every row its kind allows where that is not known
  const rows = country ? [country] : rowsOfOtherCountry(fund.distribution);
  // F-133 (b): years against a net index whose deduction is known, a record's years or a gap a person entered for a fund they typed (F-92
  // (a)), are the fund's whole cost beyond its fees: whatever it bore on its dividends is in them, whatever its country and way of
  // following, so nothing is counted beside them, the record's own figure neither (F-107 (a))
  if (years.kind === "net" && netRule !== null && parts.length > 0) {
    return { kind: "counted", tax: { basis: { kind: "none" }, parts, netRule, years: { shortfall: years.shortfall } } };
  }
  // F-133 (c): years or a gap against a gross index hold whatever tax the fund bore, a US fund that keeps its income's too
  if (years.kind === "gross") return { kind: "gap-gross" };
  // F-107 (a): with no such years, the record's own figure stands for the fund
  if (years.withholding !== null) return { kind: "own-figure" };
  if (keeps) return notCounted("us-keeps");
  // an index whose parts pay no dividend leaves nothing to tax, however the fund follows it: no rate, nor any question open on one, moves a
  // tax on nothing
  if (parts.length > 0 && !paysDividends(parts)) return counted({ kind: "no-dividends" });
  // what the fund holds does not say what it bears, or its country is not one the rules read: the cautious end of what the rules allow it,
  // so a fund that says less of itself is never ranked better than one that holds the shares or says its country (research.md step 6)
  const cautious = (why: CautiousWay, funds: readonly FundCountry[]): InsideTaxCase => counted({ kind: "cautious", why, funds });
  switch (fund.replication) {
    // co-equal parts such as swaps and futures, or the shares and synthetic options: what its swap or futures deduct, or what it bears on
    // the shares it may hold
    case "mixed":
      return parts.length === 0 ? notCounted("synthetic") : cautious("mixed", rows);
    // what a swap deducts is the index's, whatever the fund's country (TXS-41, F-133 (a)); where the index's net deduction is not known, no
    // rule says it, and it runs at the cautious end, up to the highest own rate of the index's countries
    case "swap": {
      if (parts.length === 0) return notCounted("synthetic");
      if (netRule === null) return cautious("swap-deduction-unknown", []);
      const basis: InsideTaxBasis = { kind: "net", statement: fund.tracksNet ? (fund.typed ? "entered" : "fund") : "reading" };
      return counted(basis);
    }
    // no rule says what dividend tax a futures price holds, whatever the fund's country
    case "futures":
      return parts.length === 0 ? notCounted("synthetic") : cautious("futures", []);
    case "physical":
      if (parts.length === 0) return notCounted("no-parts");
      return country ? counted({ kind: "held", fund: country }) : cautious("country-no-row", rows);
    // a way not recorded: it may hold the shares, or follow the index through a swap or futures
    case null:
      return parts.length === 0 ? notCounted("no-parts") : cautious("way-not-recorded", rows);
    default:
      return assertNever(fund.replication);
  }
}

/**
 * F-107, a fund of a country (b) has no row for: the rows of (b) its kind allows, read at the cautious end. Not Israel's: the site reads
 * every Israeli fund as registered in Israel, and a fund of another country as a foreign fund. The United States' only for a fund that pays
 * out its income, since one that keeps it is not counted, for its own reasons.
 */
const rowsOfOtherCountry = (distribution: InsideTaxFund["distribution"]): readonly FundCountry[] => ["ireland", "luxembourg", ...(distribution === "distributing" ? (["us"] as const) : [])];

/** Whether an index's parts pay a dividend: a part whose yield or share is 0 pays none. */
export const paysDividends = (parts: readonly DividendPart[]): boolean => parts.some((p) => p.yield > 0 && p.weight > 0);

/** Whether a case's parts are the whole index: their shares add up to one (an index of US companies). */
export const coversIndex = (t: Pick<InsideTax, "parts">): boolean => Math.abs(t.parts.reduce((a, p) => a + p.weight, 0) - 1) < 1e-9;

/** What of the index a case's parts are, for the doubt on its two ends: a part of the index, or the whole. */
export const partsScope = (t: Pick<InsideTax, "parts">): InsideTaxParts => (coversIndex(t) ? "whole" : "part");

/** A rate a figure of a rule gives, as a fraction: the run reads it through its rule book, a page from the bundle's rules. */
export type RateOf = (rule: string, figure: string) => number;

/** Two ends of a figure, fractions a year; the same where it is one figure. */
export interface Ends {
  readonly low: number;
  readonly high: number;
}

/**
 * A-11 at each end, the rules it rests on, the open questions its accepted rate leaves, the net index's deduction where read, and, where the
 * fund's years against that net index carry its whole cost beyond its fees (F-133 (b)), that cost, A-11 then 0.
 */
export interface InsideTaxEnds extends Ends {
  /** F-133 (b)'s `max(0, s + D)`: the fund's tax and gap together, the run's A-07 with A-11 at 0. */
  readonly gap?: number;
  /** The rule a cautious label on the two ends names, why there are two (`CautiousWay`) and what of the index they are on; absent at one end. */
  readonly open?: { readonly rule: string; readonly why: CautiousWay; readonly parts: InsideTaxParts };
  /** Rules the run cites beside the figures it reads: TXS-41 where a swap's terms decide it, or on an Israeli fund; a row's rule where it settles a domestic rate (TXF-55). */
  readonly cites: readonly string[];
  readonly flags: readonly string[];
  readonly formulas: readonly ("F-107" | "F-133")[];
  /** F-133's `D`, where the case reads it. */
  readonly deduction?: number;
}

/**
 * F-92 (d): whether a gap whose index's version was not said, read at the net version, charges more in all than the gross reading, whose
 * `w` is 0 and whose A-07 is `max(0, s)`: with years the case charges through (`gap`: F-133 (b)'s cost `max(0, s + D)`), `w` and that cost
 * against `max(0, s)`; without them the net reading's A-07 is the gross reading's, so it is dearer wherever `w` is above 0 (the
 * NASDAQ-100). `withheld` is the `w` the figure shows. The run, the sheet and the checklist all ask this.
 */
export function netReadingDearer(t: Pick<InsideTax, "years">, withheld: number, gap: number | undefined): boolean {
  if (t.years && gap !== undefined) return withheld + gap > Math.max(0, t.years.shortfall) + 1e-12;
  return withheld > 1e-12;
}

/** F-107 (b) on each part, every cell at its accepted rate, times its yield and share; the questions that hold each claim open stand on the figure. */
function heldTax(fund: FundCountry, parts: readonly DividendPart[], rate: RateOf): { readonly tax: number; readonly flags: readonly string[]; readonly cites: readonly string[] } {
  const row = INSIDE_TAX_ROWS[fund].cells;
  const flags = new Set<string>();
  const cites = new Set<string>();
  const rated: RatedPart[] = [];
  for (const p of parts) {
    const cell = row[p.country];
    rated.push({ rate: rate(...cell.low), yield: p.yield, weight: p.weight });
    if (cell.settledBy) cites.add(cell.settledBy);
    if (cell.question) flags.add(cell.question);
  }
  return { tax: heldDividendTax(rated), flags: [...flags], cites: [...cites] };
}

/** The cautious label's ends of a case at two ends (`InsideTaxEnds.open`): both ends, why and on what of the index; null at one end. */
export function insideTaxEndsLabel(ends: InsideTaxEnds): InsideTaxEndsLabel | null {
  const o = ends.open;
  return o ? { why: o.why, parts: o.parts, low: ends.low, high: ends.high } : null;
}

/** F-133: the net index's deduction over the parts, each company country at its provider's rate, the figure its net rule names by that country. */
function deductionOf(t: InsideTax, rate: RateOf): number {
  const rule = needNet(t);
  return netDeduction(t.parts.map((p) => ({ rate: rate(rule, p.country), yield: p.yield, weight: p.weight })));
}

/**
 * The highest domestic rate (TXF-53) over each part's country, times its yield and share: the most a fund bears on an index whose net
 * deduction is not known, the swap's side of a fund at the cautious end there (F-107).
 */
const domesticHigh = (parts: readonly DividendPart[], rate: RateOf): number => heldDividendTax(parts.map((p) => ({ rate: rate(DOMESTIC, p.country), yield: p.yield, weight: p.weight })));

/**
 * A fund at the cautious end (F-107, `cautious`): 0, a price that holds the dividends before tax, and the most the rules allow it, the
 * greater of the swap's side and, where it may hold the shares, F-107 (b)'s rate for the dearest row it may be. The swap's side is F-133's
 * `D` where the index's net deduction is known, citing that deduction's rule; else the highest domestic rate of the index's countries. The
 * rule of its open case: the net index's, or TXF-53's, for a futures or a swap fund; the dearest row's for one that may hold the shares. A
 * fund of another country that holds the shares runs on the rows alone (`otherCountryEnds`).
 */
function cautiousEnds(t: InsideTax, b: Extract<InsideTaxBasis, { readonly kind: "cautious" }>, rate: RateOf): InsideTaxEnds {
  const rows = b.funds.map((fund) => ({ fund, ...heldTax(fund, t.parts, rate) }));
  if (b.why === "country-no-row") return otherCountryEnds(t, rows);
  const deduction = t.netRule !== undefined ? deductionOf(t, rate) : undefined;
  const swap = deduction ?? domesticHigh(t.parts, rate);
  const held = dearestOf(rows);
  const high = Math.max(swap, held?.tax ?? 0);
  const fromHeld = held !== undefined && held.tax > swap;
  const rule = held ? INSIDE_TAX_ROWS[held.fund].rule : (t.netRule ?? DOMESTIC);
  return {
    low: 0,
    high,
    ...(high > 0 ? { open: { rule, why: b.why, parts: partsScope(t) } } : {}),
    cites: ["TXS-41", ...(held?.cites ?? [])],
    flags: fromHeld ? held.flags : [],
    formulas: deduction === undefined ? ["F-107"] : held ? ["F-107", "F-133"] : ["F-133"],
    ...(deduction !== undefined ? { deduction } : {}),
  };
}

type RowTax = ReturnType<typeof heldTax> & { readonly fund: FundCountry };

/** The row whose tax is greatest, the first of those that tie; none where the fund may hold no shares. */
const dearestOf = (rows: readonly RowTax[]): RowTax | undefined => rows.reduce<RowTax | undefined>((a, r) => (!a || r.tax > a.tax ? r : a), undefined);

/**
 * A fund of another country, one F-107 (b) has no row for, that holds the shares (`rowsOfOtherCountry`): the least and the greatest of
 * the rows' accepted rates, ranked at the greatest. Every row's open questions stand on the figure; its cautious label names the dearest
 * row's rule, whose rate it is ranked at. Where every row gives the same, it is one figure and no doubt.
 */
function otherCountryEnds(t: InsideTax, rows: readonly RowTax[]): InsideTaxEnds {
  const dearest = dearestOf(rows);
  if (!dearest) throw new Error("F-107: a fund of another country is read over the rows its kind allows, and it was given none");
  const low = Math.min(...rows.map((r) => r.tax));
  const high = dearest.tax;
  return {
    low,
    high,
    ...(low !== high ? { open: { rule: INSIDE_TAX_ROWS[dearest.fund].rule, why: "country-no-row" as const, parts: partsScope(t) } } : {}),
    cites: [...new Set(rows.flatMap((r) => r.cites))],
    flags: [...new Set(rows.flatMap((r) => r.flags))],
    formulas: ["F-107"],
  };
}

const needNet = (t: InsideTax): string => {
  if (t.netRule === undefined) throw new Error(`F-133: ${t.basis.kind} reads the net index's deduction, and the index has none known`);
  return t.netRule;
};

/** A-11 at its ends for a counted case (method F-107, F-133), every rate read through `rate`. */
export function insideTaxEnds(t: InsideTax, rate: RateOf): InsideTaxEnds {
  const b = t.basis;
  switch (b.kind) {
    case "none":
      return t.years ? yearsEnds(t, t.years.shortfall, rate) : { low: 0, high: 0, cites: [], flags: [], formulas: [] };
    case "no-dividends":
      return { low: 0, high: 0, cites: [], flags: [], formulas: [] };
    case "held": {
      const e = heldTax(b.fund, t.parts, rate);
      // the rates read are cited by their reading, with the row's rule where it settles a domestic rate
      return { low: e.tax, high: e.tax, cites: [...(INSIDE_TAX_ROWS[b.fund].cites ?? []), ...e.cites], flags: e.flags, formulas: ["F-107"] };
    }
    // the net index's deduction (F-133 (a))
    case "net": {
      const d = deductionOf(t, rate);
      return { low: d, high: d, cites: ["TXS-41"], flags: [], formulas: ["F-133"], deduction: d };
    }
    case "cautious":
      return cautiousEnds(t, b, rate);
    default:
      return assertNever(b);
  }
}

/** F-133 (b): years against a net index whose deduction is known are the fund's whole cost beyond its fees, `max(0, s + D)` (`gap`), with nothing inside the fund beside them (A-11 0). */
function yearsEnds(t: InsideTax, shortfall: number, rate: RateOf): InsideTaxEnds {
  const deduction = deductionOf(t, rate);
  return { low: 0, high: 0, gap: gapFromNet(shortfall, deduction), deduction, cites: [], flags: [], formulas: ["F-133"] };
}

/** The parts of a collected index (`us_dividends`, fractions): its US part, the whole index where the record gives no weight. */
export function collectedParts(us: { readonly yield: number; readonly weight: number } | undefined): readonly DividendPart[] {
  return us ? [{ country: "us", yield: us.yield, weight: us.weight }] : [];
}
