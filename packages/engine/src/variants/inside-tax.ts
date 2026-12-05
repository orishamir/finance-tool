// The tax a fund bears on what it receives from its index (A-11, method F-107 and F-133): which case a fund is in, from what it is, and
// the two ends of that tax from the rates the rule files hold. One classification serves the run (`fundOf`) and every label a page shows
// (site/app/lib/labels.ts), so a fund is never counted one way and labelled another.
import { assertNever, type FundRecord } from "@finance-tool/schema";
import { gapFromNet, heldDividendTax, netDeduction, type RatedPart } from "../formulas/inside-tax.ts";
import type { CautiousWay, InsideTaxEndsLabel, InsideTaxParts, InsideTaxWhy, RefusedClaim } from "../result.ts";
import { fundCountryOf, type FundCountry } from "./fund-country.ts";

/** The company countries whose own rates the rule base has read (TXF-53), each a figure name of the rules in F-107's table. */
export const COMPANY_COUNTRIES = ["us", "uk", "ch", "fr", "de", "nl", "jp", "ca"] as const;
export type CompanyCountry = (typeof COMPANY_COUNTRIES)[number];

/** Where the companies of an index the person added are, among the regions F-107 bounds (method F-107, "On an index the person added"). */
export type DividendRegion = "us" | "europe" | "world";

/** F-107: the countries each region is bounded over, those of TXF-53 in it. */
export const REGION_COUNTRIES: Record<DividendRegion, readonly CompanyCountry[]> = {
  us: ["us"],
  europe: ["uk", "ch", "fr", "de", "nl"],
  world: ["us", "uk", "ch", "fr", "de", "nl", "jp", "ca"],
};

/** Where the companies of an index the person added are: a region, bounded over the countries read in it, or one country read. */
export type AddedPlace = { region: DividendRegion } | { country: CompanyCountry };

/** F-107: the countries an added index's part spans, a region's or its one country. */
export const placeCountries = (p: AddedPlace): readonly CompanyCountry[] => ("region" in p ? REGION_COUNTRIES[p.region] : [p.country]);

/** A part of an index whose dividends the site holds: its companies' countries (one on a collected index, a region's on an added one), yield and share, fractions. */
export interface DividendPart {
  countries: readonly CompanyCountry[];
  yield: number;
  weight: number;
}

/**
 * What the site holds of an index's dividends: on a collected index its parts from the provider's factsheet and the rule that gives its net
 * version's deduction (`net_deduction_rule`, null where it is not known); on an index the person added, where they said its companies are
 * and the yield they typed, a fraction (D44), whose part spans that place's countries.
 */
export type IndexDividends = CollectedDividends | AddedDividends;
export type CollectedDividends = { source: "collected"; parts: readonly DividendPart[]; netRule: string | null };
export type AddedDividends = { source: "added"; place: AddedPlace; yield: number };

/** The parts an index's dividends give: a collected index's own; an added one's whole index over its place's countries. */
export function dividendPartsOf(d: IndexDividends | undefined): readonly DividendPart[] {
  if (!d) return [];
  return d.source === "collected" ? d.parts : [{ countries: placeCountries(d.place), yield: d.yield, weight: 1 }];
}

/** A rule figure: the rule and the figure's name. */
type FigureRef = readonly [rule: string, figure: string];

/**
 * One cell of F-107 (b)'s table: the rate where the fund's claim is accepted and the company country's own rate, and the open question the
 * rule base leaves on it: where the two differ, the one that holds the claim open (the run's flag on the accepted rate); where they are the
 * same, a cell the table stars, the one that leaves open whether a treaty lowers the domestic rate for this fund (a flag on its figure).
 */
interface Cell {
  low: FigureRef;
  high: FigureRef;
  question?: string;
  /** The row's rule, where it is what settles that the fund bears the domestic rate (Luxembourg's own statement of which treaties reach its funds, TXF-55). */
  settledBy?: string;
  /**
   * The rule by which the company country's tax falls not on the fund but on its distribution to the holder, credited in Israel up to the
   * Israeli tax on it (a US fund on US companies, TXF-41; method F-20 runs it): what the cell's 0 inside the fund rests on, TXF-56's reading
   * of TXF-41, which no source read states in words; with the rule of the rate withheld from a holder who gave no W-8BEN, the excess not
   * credited against that distribution (TXF-13).
   */
  atDistribution?: readonly string[];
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
  rule: string;
  cites?: readonly string[];
  cells: Record<CompanyCountry, Cell>;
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

/** The flag of a figure bounded over a region's countries: countries the rule base has not read are outside its bounds (G-44). */
const REGION_FLAG = "TXF-OQ29";

/** Every flag an inside-tax figure can carry: the questions of F-107's open cells and the region's. */
export const INSIDE_TAX_FLAGS: readonly string[] = [
  ...new Set([...Object.values(INSIDE_TAX_ROWS).flatMap((row) => Object.values(row.cells).flatMap((c) => (c.question ? [c.question] : []))), REGION_FLAG]),
];

/**
 * What A-11 is for a fund the run counts it for, at one end or two:
 * - `held`: it holds the shares and bears F-107 (b)'s rates where its claim is accepted, one figure (`accepted`, every fund on an index whose
 *   countries are known), or at both ends where a part is a region whose countries' shares are not known (an index the person added,
 *   `heldBasisOf`), the least and the greatest of those countries' accepted rates;
 * - `own`: the record's own figure (F-107 (a)), a fraction a year, set against its years against a net index by F-133 (b);
 * - `net`: a swap fund with no years, read as paying the net index, bears its deduction (F-133 (a)): the fund's own statement where its
 *   own document names the net index as its tracking asset (`fund`), the person's answer for a fund they typed (`entered`), else the
 *   site's reading;
 * - `cautious`: a fund with no years against a net index whose holdings do not say what it bears (`CautiousWay`), at two ends, 0 and the
 *   most the rules allow it, ranked at the high end: the swap's side, the net index's deduction where it is known, else the highest of its
 *   countries' own rates (TXF-53); and, where it may hold the shares (`funds`, a mixed fund or one whose way is not said), F-107 (b)'s
 *   rate for the rows it may be, its own country's or, where that is not one (b) has a row for, every row its kind allows
 *   (`rowsNotSaid`), where that is more. A fund that holds the shares of a country not known (`country-not-said`) has no swap's side: its
 *   ends are the least and the greatest of those rows' accepted rates;
 * - `none`: 0, where its years carry what it bore (F-133 (b));
 * - `no-dividends`: 0, the index's parts paying no dividend (a yield typed as 0), so there is nothing to tax (`paysDividends`).
 */
export type InsideTaxBasis =
  | { kind: "held"; fund: FundCountry; ends: "accepted" | "both" }
  | { kind: "own"; rate: number }
  | { kind: "net"; statement: "fund" | "entered" | "reading" }
  | { kind: "cautious"; why: CautiousWay; funds: readonly FundCountry[] }
  | { kind: "none" }
  | { kind: "no-dividends" };

/** A-11 as the run counts it: its basis, the index parts it rests on, the index's net rule, and F-133 (b)'s years where they apply. */
export interface InsideTax {
  basis: InsideTaxBasis;
  parts: readonly DividendPart[];
  /** The rule of the net index's deduction (F-133), where it is known. */
  netRule?: string;
  /** F-133 (b): F-92 (b)'s mean shortfall beyond the fees charged, before its floor, from years against that net index or a gap entered against it (F-92 (a)). */
  years?: { shortfall: number };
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
export type InsideTaxCase = { kind: "own-figure" } | { kind: "counted"; tax: InsideTax } | { kind: "gap-gross" } | { kind: "not-counted"; why: NotCounted };

/** What the classification reads of a fund. */
export interface InsideTaxFund {
  domicile: string;
  replication: NonNullable<FundRecord["replication"]>["method"] | null;
  distribution: FundRecord["distribution_policy"];
  /** The record's own withholding figure (A-11 (1), F-107 (a)), a fraction a year; null where it holds none. */
  withholding: number | null;
  /** The record holds a published 12-month gap (A-11 (2)). */
  publishedGap: boolean;
  /** The fund's own document names a net index as its tracking asset (`tracking_record.benchmark.dividends`, with years or none), or, for a fund the person typed, they said so (`entered_tracking.benchmark`). */
  tracksNet: boolean;
  /** The site read none of the fund's documents: a fund the person typed (D44), whose net index, where it measures against one, is their answer. */
  typed: boolean;
}

/** What a fund's years, or the gap entered for a typed one, give: its mean shortfall against a net benchmark (F-92 (d) compares it), or whether it is compared on a gross one. */
export interface InsideTaxYears {
  net: { shortfall: number } | null;
  gross: boolean;
}

/** One rule for every fund, collected or typed (method F-107): the case it is in, from what it is, its index and its years. */
export function insideTaxOf(fund: InsideTaxFund, dividends: IndexDividends | undefined, years: InsideTaxYears): InsideTaxCase {
  if (fund.publishedGap) return { kind: "own-figure" };
  const country = fundCountryOf(fund.domicile);
  const parts = dividendPartsOf(dividends);
  const netRule = dividends?.source === "collected" ? dividends.netRule : null;
  const keeps = country === "us" && fund.distribution !== "distributing";
  const counted = (basis: InsideTaxBasis, extra: Pick<InsideTax, "years"> = {}): InsideTaxCase => ({ kind: "counted", tax: { basis, parts, ...(netRule ? { netRule } : {}), ...extra } });
  const notCounted = (why: NotCounted): InsideTaxCase => ({ kind: "not-counted", why });
  const heldBasis = (c: FundCountry): InsideTaxBasis => heldBasisOf(c, parts);
  // the rows of F-107 (b) a fund that may hold the shares may bear: its own country's, or every row its kind allows where that is not known
  const rows = country ? [country] : rowsNotSaid(fund.distribution);
  // F-133 (b): years against a net index whose deduction is known, whatever way the fund follows it, a record's years or a gap a person
  // entered for a fund they typed (F-92 (a)); w is the record's own figure where it holds one (F-107 (a)), else F-107 (b)'s where the fund
  // holds the shares, else 0 (a swap, futures or mixed fund, whose years carry what its swap or futures deduct). What the fund does not say
  // of itself takes the w of the dearest answer it could give, as the cost `max(w, s + D)` only rises with w: a way not said or not recorded
  // is the shares' w (the other ways' is 0); a country not said, or one (b) has no row for, the dearest row's (`yearsBasisOf`)
  if (years.net && netRule && parts.length > 0) {
    if (fund.withholding !== null) return counted({ kind: "own", rate: fund.withholding }, { years: years.net });
    return counted(yearsBasisOf(fund, country, keeps, rows, heldBasis), { years: years.net });
  }
  // F-107 (a): with no such years, the record's own figure stands for the fund
  if (fund.withholding !== null) return { kind: "own-figure" };
  // F-133 (c): years or a gap against a gross index hold whatever tax the fund bore, a US fund that keeps its income's too
  if (years.gross) return { kind: "gap-gross" };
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
    // what a swap deducts is the index's, whatever the fund's country (TXS-41, F-133 (a)); where the index's net deduction is not known (an
    // added index), no rule says it, and it runs at the cautious end, up to the highest own rate of the index's countries
    case "swap":
      if (parts.length === 0) return notCounted("synthetic");
      if (!netRule) return cautious("swap-deduction-unknown", []);
      return counted({ kind: "net", statement: fund.tracksNet ? (fund.typed ? "entered" : "fund") : "reading" });
    // no rule says what dividend tax a futures price holds, whatever the fund's country
    case "futures":
      return parts.length === 0 ? notCounted("synthetic") : cautious("futures", []);
    case "physical":
      if (parts.length === 0) return notCounted("no-parts");
      return country ? counted(heldBasis(country)) : cautious("country-not-said", rows);
    // a way not said by the person, or not recorded: it may hold the shares, or follow the index through a swap or futures
    case null:
      return parts.length === 0 ? notCounted("no-parts") : cautious(fund.typed ? "way-not-said" : "way-not-recorded", rows);
    default:
      return assertNever(fund.replication);
  }
}

/**
 * F-133 (b)'s `w` for a fund with years against a net index whose deduction is known (`insideTaxOf`), as its basis: (b)'s accepted rate for a
 * fund that holds the shares of a country it has a row for; 0 for a swap, futures or mixed fund, and for a US fund that keeps its income;
 * and where the fund does not say what it holds or where it is registered, the dearest answer it could give, at two ends (`cautious` with
 * years, `yearsCautiousEnds`): a way not said or not recorded between 0 (a swap or futures) and the rows' dearest for the shares; the shares
 * of a country not said, or of one (b) has no row for, between the rows' least and dearest (`rowsNotSaid`).
 */
function yearsBasisOf(fund: InsideTaxFund, country: FundCountry | undefined, keeps: boolean, rows: readonly FundCountry[], held: (c: FundCountry) => InsideTaxBasis): InsideTaxBasis {
  switch (fund.replication) {
    case "physical":
      if (keeps) return { kind: "none" };
      return country ? held(country) : { kind: "cautious", why: "country-not-said", funds: rows };
    case null:
      return keeps ? { kind: "none" } : { kind: "cautious", why: fund.typed ? "way-not-said" : "way-not-recorded", funds: rows };
    case "swap":
    case "futures":
    case "mixed":
      return { kind: "none" };
    default:
      return assertNever(fund.replication);
  }
}

/**
 * F-107, a fund of another country or of a country not said: the rows of (b) its kind allows, read at the cautious end. Not Israel's: the
 * site reads every Israeli fund as registered in Israel, and a fund of another country, or bought abroad with its country not said, as a
 * foreign fund. The United States' only for a fund that pays out its income, since one that keeps it is not counted, for its own reasons.
 */
const rowsNotSaid = (distribution: InsideTaxFund["distribution"]): readonly FundCountry[] => ["ireland", "luxembourg", ...(distribution === "distributing" ? (["us"] as const) : [])];

/**
 * F-107 "One reading, or two ends": a fund that holds the shares bears (b)'s accepted rate, one reading for a collected fund and a typed one
 * alike, flagged with its row's open question; on an index whose part is a region (one the person added), whose countries' shares are
 * not known, both ends, the least and the greatest of its countries' accepted rates, since which countries the dividends come from is not
 * known.
 */
export const heldBasisOf = (fund: FundCountry, parts: readonly DividendPart[]): InsideTaxBasis => ({ kind: "held", fund, ends: parts.some((p) => p.countries.length > 1) ? "both" : "accepted" });

/** Whether an index's parts pay a dividend: a part whose yield or share is 0 pays none (an added index whose yield is typed as 0). */
export const paysDividends = (parts: readonly DividendPart[]): boolean => parts.some((p) => p.yield > 0 && p.weight > 0);

/**
 * The case of a fund of this country that holds the shares of these parts and pays out its income, with no years and no figure of its own,
 * as `insideTaxOf` reads it: nothing to tax where they pay no dividend, else (b)'s rates (`heldBasisOf`). The index form shows it for each
 * fund country.
 */
export const heldCaseOf = (fund: FundCountry, parts: readonly DividendPart[]): InsideTax => ({ basis: paysDividends(parts) ? heldBasisOf(fund, parts) : { kind: "no-dividends" }, parts });

/** Whether a case's parts are the whole index: their shares add up to one (an index of US companies, or an added index's region). */
export const coversIndex = (t: Pick<InsideTax, "parts">): boolean => Math.abs(t.parts.reduce((a, p) => a + p.weight, 0) - 1) < 1e-9;

/** What of the index a case's parts are, for the doubt on its two ends: a region's countries, a part of the index, or the whole. */
export const partsScope = (t: Pick<InsideTax, "parts">): InsideTaxParts => (t.parts.some((p) => p.countries.length > 1) ? "region" : coversIndex(t) ? "whole" : "part");

/** A rate a figure of a rule gives, as a fraction: the run reads it through its rule book, a page from the bundle's rules. */
export type RateOf = (rule: string, figure: string) => number;

/**
 * Whether no fund bears a tax on the dividends of an added index's place (method F-107, "On an index the person added"): every country's
 * own rate is 0, the most any foreign fund bears there (TXF-53), so every cell of (b) and the high end of a fund at the cautious end are 0
 * too, whatever the yield.
 */
export const placeBearsNothing = (place: AddedPlace, rate: RateOf): boolean => placeCountries(place).every((c) => rate(DOMESTIC, c) === 0);

/** A-11 at each end, the rules it rests on, the open questions its accepted rate leaves, and the net index's deduction where read. */
export interface InsideTaxEnds {
  low: number;
  high: number;
  /** The rule a cautious label on the two ends names, why there are two (`InsideTaxWhy`) and what of the index they are on; absent at one end. */
  open?: { rule: string; why: InsideTaxWhy; parts: InsideTaxParts };
  /** Rules the run cites beside the figures it reads: TXS-41 where a swap's terms decide it, or on an Israeli fund; a row's rule where it settles a domestic rate (TXF-55). */
  cites: string[];
  flags: string[];
  formulas: ("F-107" | "F-133")[];
  /** F-133's `D`, where the case reads it. */
  deduction?: number;
}

/**
 * F-92 (d): whether a gap whose index's version was not said, read at the net version, charges more in all than the gross reading, whose
 * `w` is 0 and whose A-07 is `max(0, s)`: with F-133 (b)'s years, `w + max(0, s + D − w)` against `max(0, s)`; without them the net
 * reading's A-07 is the gross reading's, so it is dearer wherever `w` is above 0 (an index the person added, the NASDAQ-100). `withheld`
 * is the `w` the figure shows, `deduction` the case's `D` where it reads one. The run, the sheet and the checklist all ask this.
 */
export function netReadingDearer(t: Pick<InsideTax, "years">, withheld: number, deduction: number | undefined): boolean {
  if (t.years && deduction !== undefined) return withheld + gapFromNet(t.years.shortfall, deduction, withheld) > Math.max(0, t.years.shortfall) + 1e-12;
  return withheld > 1e-12;
}

/**
 * F-107 (b) on each part, every cell at its accepted rate: the least and, at two ends, the greatest over its countries, times its yield and
 * share. Every end is a rate with the fund's claim accepted, so the questions that hold each claim open stand on the figure, and a region's
 * countries not read add its own.
 */
function heldEnds(fund: FundCountry, parts: readonly DividendPart[], both: boolean, rate: RateOf): { low: number; high: number; flags: string[]; cites: string[] } {
  const row = INSIDE_TAX_ROWS[fund].cells;
  const flags = new Set<string>();
  const cites = new Set<string>();
  const low: RatedPart[] = [];
  const high: RatedPart[] = [];
  for (const p of parts) {
    const cells = p.countries.map((c) => row[c]);
    const accepted = cells.map((c) => rate(...c.low));
    for (const c of cells) if (c.settledBy) cites.add(c.settledBy);
    low.push({ rate: Math.min(...accepted), yield: p.yield, weight: p.weight });
    if (both) high.push({ rate: Math.max(...accepted), yield: p.yield, weight: p.weight });
    if (p.countries.length > 1) flags.add(REGION_FLAG);
    for (const c of cells) if (c.question) flags.add(c.question);
  }
  const w = heldDividendTax(low);
  return { low: w, high: both ? heldDividendTax(high) : w, flags: [...flags], cites: [...cites] };
}

/**
 * What a refused claim does to the high end of a fund that holds the shares of a region (method F-107, `RefusedClaim`): above it where a
 * cell of a part holds the fund's claim open below a domestic rate (TXF-53) above that part's greatest accepted rate. It moves no number,
 * so `peek` reads the rates without counting them among the figure's (the run's `RuleBook.glance`).
 */
export function refusedClaimOf(fund: FundCountry, parts: readonly DividendPart[], peek: RateOf): RefusedClaim {
  const row = INSIDE_TAX_ROWS[fund].cells;
  for (const p of parts) {
    const cells = p.countries.map((c) => row[c]);
    const most = Math.max(...cells.map((c) => peek(...c.low)));
    if (cells.some((c) => c.question !== undefined && peek(...c.high) > most + 1e-12)) return "above-high";
  }
  return "within-high";
}

/**
 * The cautious label's ends of a case at two ends (`InsideTaxEnds.open`): both ends, why and on what of the index, a region's with what a
 * refused claim does to its high end (`refusedClaimOf`, read through `peek`); null at one end.
 */
export function insideTaxEndsLabel(t: InsideTax, ends: InsideTaxEnds, peek: RateOf): InsideTaxEndsLabel | null {
  const o = ends.open;
  if (!o) return null;
  if (o.why !== "region") return { why: o.why, parts: o.parts, low: ends.low, high: ends.high };
  if (t.basis.kind !== "held") throw new Error(`F-107: a region's two ends are a fund's that holds the shares, and this one's basis is ${t.basis.kind}`);
  return { why: "region", parts: o.parts, refused: refusedClaimOf(t.basis.fund, t.parts, peek), low: ends.low, high: ends.high };
}

/** F-133: the net index's deduction over the parts, each part one company country at its provider's rate. */
function deductionOf(netRule: string, parts: readonly DividendPart[], rate: RateOf): number {
  return netDeduction(
    parts.map((p) => {
      const [c, ...more] = p.countries;
      if (!c || more.length > 0) throw new Error(`F-133: a net index's part is one company country; this one names ${p.countries.length}`);
      return { rate: rate(netRule, c), yield: p.yield, weight: p.weight };
    }),
  );
}

/**
 * The highest domestic rate (TXF-53) over each part's countries, times its yield and share: the most a fund bears on an index whose net
 * deduction is not known, the swap's side of a fund at the cautious end there (F-107).
 */
const domesticHigh = (parts: readonly DividendPart[], rate: RateOf): number =>
  heldDividendTax(parts.map((p) => ({ rate: Math.max(...p.countries.map((c) => rate(DOMESTIC, c))), yield: p.yield, weight: p.weight })));

/**
 * A fund at the cautious end (F-107, `cautious`): 0, a price that holds the dividends before tax, and the most the rules allow it, the
 * greater of the swap's side (F-133's `D` where the index's net deduction is known, else the highest domestic rate) and, where it may hold
 * the shares, F-107 (b)'s rate for the dearest row it may be. The rule of its open case: the net index's, or TXF-53's, for a futures or a
 * swap fund; the dearest row's for one that may hold the shares. A fund that holds the shares of a country not known runs on the rows alone
 * (`notSaidEnds`).
 */
function cautiousEnds(t: InsideTax, b: Extract<InsideTaxBasis, { kind: "cautious" }>, rate: RateOf): InsideTaxEnds {
  const region = t.parts.some((p) => p.countries.length > 1);
  const rows = b.funds.map((fund) => ({ fund, ...heldEnds(fund, t.parts, region, rate) }));
  if (b.why === "country-not-said") return notSaidEnds(t, rows);
  const deduction = t.netRule ? deductionOf(t.netRule, t.parts, rate) : undefined;
  const swap = deduction ?? domesticHigh(t.parts, rate);
  const held = dearestOf(rows);
  const high = Math.max(swap, held?.high ?? 0);
  const fromHeld = held !== undefined && held.high > swap;
  const rule = held ? INSIDE_TAX_ROWS[held.fund].rule : (t.netRule ?? DOMESTIC);
  return {
    low: 0,
    high,
    ...(high > 0 ? { open: { rule, why: b.why, parts: partsScope(t) } } : {}),
    cites: ["TXS-41", ...(held?.cites ?? [])],
    flags: fromHeld ? held.flags : region ? [REGION_FLAG] : [],
    formulas: deduction === undefined ? ["F-107"] : held ? ["F-107", "F-133"] : ["F-133"],
    ...(deduction === undefined ? {} : { deduction }),
  };
}

type RowEnds = ReturnType<typeof heldEnds> & { fund: FundCountry };

/** The row whose high end is greatest, the first of those that tie; none where the fund may hold no shares. */
const dearestOf = (rows: readonly RowEnds[]): RowEnds | undefined => rows.reduce<RowEnds | undefined>((a, r) => (!a || r.high > a.high ? r : a), undefined);

/**
 * A fund that holds the shares whose country is not one F-107 (b) has a row for, or not said (`rowsNotSaid`): the least and the greatest of
 * the rows' accepted rates, each row's ends as a fund of that country that holds them would bear (a region's both), ranked at the greatest.
 * Every row's open questions stand on the figure, as a region's countries' do; its cautious label names the dearest row's rule, whose rate
 * it is ranked at. Where every row gives the same, it is one figure and no doubt.
 */
function notSaidEnds(t: InsideTax, rows: readonly RowEnds[]): InsideTaxEnds {
  const dearest = dearestOf(rows);
  if (!dearest) throw new Error("F-107: a fund of a country not said is read over the rows its kind allows, and it was given none");
  const low = Math.min(...rows.map((r) => r.low));
  const high = dearest.high;
  return {
    low,
    high,
    ...(low !== high ? { open: { rule: INSIDE_TAX_ROWS[dearest.fund].rule, why: "country-not-said" as const, parts: partsScope(t) } } : {}),
    cites: [...new Set(rows.flatMap((r) => r.cites))],
    flags: [...new Set(rows.flatMap((r) => r.flags))],
    formulas: ["F-107"],
  };
}

const needNet = (t: InsideTax): string => {
  if (!t.netRule) throw new Error(`F-133: ${t.basis.kind} reads the net index's deduction, and the index has none known`);
  return t.netRule;
};

/**
 * F-133 (b)'s `w` at its ends: the fund's own counted tax beside its years, as the run reads it (`insideTaxEnds`), with the net index's
 * deduction `deduction` given rather than read, so a figure of `w` lists only the rates `w` rests on.
 */
export function countedTaxEnds(t: InsideTax, rate: RateOf, deduction: number): Omit<InsideTaxEnds, "deduction"> {
  const b = t.basis;
  return t.years && b.kind === "cautious" ? sameCostAtOneEnd(yearsCautiousEnds(t, b, rate), t.years.shortfall, deduction) : insideTaxEnds({ basis: b, parts: t.parts }, rate);
}

/**
 * F-133 (b): years whose `w` is at two ends cost `max(w, s + D)` at each; where `s + D` is at least the high end, both ends cost the same, so
 * there is one figure and no doubt, split at the high end (`w` the dearest answer's, A-07 `s + D − w`), as the two ends are ranked there.
 */
function sameCostAtOneEnd<E extends Omit<InsideTaxEnds, "deduction">>(e: E, shortfall: number, deduction: number): E {
  if (e.low === e.high || shortfall + deduction < e.high - 1e-12) return e;
  const { open: _open, ...one } = e;
  return { ...one, low: e.high } as E;
}

/** A-11 at its ends for a counted case (method F-107, F-133), every rate read through `rate`. */
export function insideTaxEnds(t: InsideTax, rate: RateOf): InsideTaxEnds {
  const b = t.basis;
  const deduction = t.years ? deductionOf(needNet(t), t.parts, rate) : undefined;
  const withYears = (e: Omit<InsideTaxEnds, "deduction">): InsideTaxEnds => (deduction === undefined ? e : { ...e, deduction, formulas: [...new Set([...e.formulas, "F-133" as const])] });
  switch (b.kind) {
    case "none":
      return withYears({ low: 0, high: 0, cites: [], flags: [], formulas: [] });
    case "no-dividends":
      return { low: 0, high: 0, cites: [], flags: [], formulas: [] };
    case "own":
      return withYears({ low: b.rate, high: b.rate, cites: [], flags: [], formulas: ["F-107"] });
    case "held": {
      const e = heldEnds(b.fund, t.parts, b.ends === "both", rate);
      // the rates read are cited by their reading, with the row's rule where it settles a domestic rate; the row's rule otherwise only holds
      // a case at two ends open (its cautious label)
      const rule = INSIDE_TAX_ROWS[b.fund].rule;
      const cites = [...(INSIDE_TAX_ROWS[b.fund].cites ?? []), ...e.cites];
      return withYears({ low: e.low, high: e.high, ...(e.low !== e.high ? { open: { rule, why: "region" as const, parts: partsScope(t) } } : {}), cites, flags: e.flags, formulas: ["F-107"] });
    }
    case "net": {
      const d = deductionOf(needNet(t), t.parts, rate);
      return { low: d, high: d, cites: ["TXS-41"], flags: [], formulas: ["F-133"], deduction: d };
    }
    case "cautious":
      return t.years && deduction !== undefined ? withYears(sameCostAtOneEnd(yearsCautiousEnds(t, b, rate), t.years.shortfall, deduction)) : cautiousEnds(t, b, rate);
    default:
      return assertNever(b);
  }
}

/**
 * F-133 (b)'s `w` for a fund with years against a net index that does not say what it holds or where it is registered (`yearsBasisOf`): each
 * row's accepted rate as a fund of that country that holds the shares bears it; a way not said runs from 0, a swap's or a futures fund's,
 * to the dearest row; the shares of a country not said from the least row to the dearest. Ranked at the dearest, since the cost
 * `max(w, s + D)` only rises with `w`. Where the two ends are the same it is one figure, and where both are 0 nothing is counted beside
 * the years (a US fund that pays out, on US companies, TXF-56).
 */
function yearsCautiousEnds(t: InsideTax, b: Extract<InsideTaxBasis, { kind: "cautious" }>, rate: RateOf): Omit<InsideTaxEnds, "deduction"> {
  const rows = b.funds.map((fund) => ({ fund, ...heldEnds(fund, t.parts, false, rate) }));
  const dearest = dearestOf(rows);
  if (!dearest) return { low: 0, high: 0, cites: [], flags: [], formulas: [] };
  const low = b.why === "country-not-said" ? Math.min(...rows.map((r) => r.low)) : 0;
  const high = dearest.high;
  if (high === 0) return { low: 0, high: 0, cites: [], flags: [], formulas: [] };
  return {
    low,
    high,
    ...(low !== high ? { open: { rule: INSIDE_TAX_ROWS[dearest.fund].rule, why: b.why, parts: partsScope(t) } } : {}),
    cites: [...new Set(rows.flatMap((r) => r.cites))],
    flags: b.why === "country-not-said" ? [...new Set(rows.flatMap((r) => r.flags))] : dearest.flags,
    formulas: ["F-107"],
  };
}

/** The parts of a collected index (`us_dividends`, fractions): its US part, the whole index where the record gives no weight. */
export function collectedParts(us: { yield: number; weight: number } | undefined): DividendPart[] {
  return us ? [{ countries: ["us"], yield: us.yield, weight: us.weight }] : [];
}
