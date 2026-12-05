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
export const REGION_COUNTRIES: Readonly<Record<DividendRegion, readonly CompanyCountry[]>> = {
  us: ["us"],
  europe: ["uk", "ch", "fr", "de", "nl"],
  world: ["us", "uk", "ch", "fr", "de", "nl", "jp", "ca"],
};

/** Where the companies of an index the person added are: a region, bounded over the countries read in it, or one country read. */
export type AddedPlace = { readonly region: DividendRegion } | { readonly country: CompanyCountry };

/** F-107: the countries an added index's part spans, a region's or its one country. */
export const placeCountries = (p: AddedPlace): readonly CompanyCountry[] => ("region" in p ? REGION_COUNTRIES[p.region] : [p.country]);

/** A part of an index whose dividends the site holds: its companies' countries (one on a collected index, a region's on an added one), yield and share, fractions. */
export interface DividendPart {
  readonly countries: readonly CompanyCountry[];
  readonly yield: number;
  readonly weight: number;
}

/**
 * Who publishes an index the person added, where they said one whose net version's deduction the method reads (F-133 (e)): MSCI, or S&P
 * Dow Jones Indices. Another publisher, or none said, leaves the deduction not known: a fund's years there are charged the dearer of
 * F-133 (d)'s reading and (b)'s at each of these (F-133 (e), `publisherReading`).
 */
export const INDEX_PUBLISHERS = ["msci", "sp-dji"] as const;
export type IndexPublisher = (typeof INDEX_PUBLISHERS)[number];

/**
 * F-133 (e): what each publisher's net version deducts. `rule`, the publisher's own rule for its net deduction, which a figure resting on it
 * cites and names the publisher by; `rates`, the rule whose figure named by each company country is that country's `τ`: MSCI's own table
 * ("Foreign" column, TXF-59), the rule MSCI World and ACWI read too; for S&P Dow Jones Indices, each company country's own rate (TXF-53),
 * read through its statement (ETF-126) as for the S&P 500.
 */
export const PUBLISHER_NET: Readonly<Record<IndexPublisher, { readonly rule: string; readonly rates: string }>> = {
  msci: { rule: "TXF-59", rates: "TXF-59" },
  "sp-dji": { rule: "ETF-126", rates: "TXF-53" },
};

/**
 * F-133: what a net index deducts, where it is known: a collected index's own rule (`net_deduction_rule`), whose figure named by each
 * company country is that country's `τ`, each part of the index one company country; the publisher an added index's form names
 * (`PUBLISHER_NET`, (e)), its rule and the rule its rates are read from, whose parts may span a region; or, on an added index with a region,
 * what its net version took off in the years of the fund's gap, from the index's gross return beside the net one the gap was worked out
 * from ((f), `measured`, a fraction a year), one figure whatever the publisher, resting on no rule.
 */
export type NetDeduction = RatedNet | MeasuredNet;
type RatedNet = { readonly source: "collected"; readonly rule: string } | { readonly source: "publisher"; readonly publisher: IndexPublisher; readonly rule: string; readonly rates: string };
type MeasuredNet = { readonly source: "measured"; readonly deduction: number };

/** The rule whose figures, one per company country, give a net deduction's rates (`τ`). */
function ratesOf(n: RatedNet): string {
  switch (n.source) {
    case "collected":
      return n.rule;
    case "publisher":
      return n.rates;
  }
}

/**
 * The rule a net deduction read from rates rests on, which a cautious label holds two ends open on or a reading names; a measured one
 * ((f)) is one figure and rests on none, so a case that asks it of one breaks an invariant.
 */
export function netRuleOf(n: NetDeduction): string {
  if (n.source === "measured") throw new Error("F-133 (f): a deduction measured from the index's returns is one figure and rests on no rule");
  return n.rule;
}

/** A publisher's net deduction (F-133 (e)). */
const publisherNet = (publisher: IndexPublisher): NetDeduction => ({ source: "publisher", publisher, ...PUBLISHER_NET[publisher] });

/**
 * What the site holds of an index's dividends: on a collected index its parts from the provider's factsheet and the rule that gives its net
 * version's deduction (`net_deduction_rule`, null where it is not known); on an index the person added, where they said its companies are,
 * the yield they typed, a fraction (D44), whose part spans that place's countries, and who publishes it where they said MSCI or S&P Dow
 * Jones Indices (F-133 (e)).
 */
export type IndexDividends = CollectedDividends | AddedDividends;
export type CollectedDividends = { readonly source: "collected"; readonly parts: readonly DividendPart[]; readonly netRule: string | null };
export type AddedDividends = { readonly source: "added"; readonly place: AddedPlace; readonly yield: number; readonly publisher?: IndexPublisher };

/**
 * F-133: the net deduction an index's years are read against, where it is known: a collected index's own rule, its figures by company
 * country; an added index's publisher's (`PUBLISHER_NET`, (e)); null where neither is known ((d)).
 */
function netDeductionOf(d: IndexDividends | undefined): NetDeduction | null {
  if (!d) return null;
  switch (d.source) {
    case "collected":
      return d.netRule ? { source: "collected", rule: d.netRule } : null;
    case "added":
      return d.publisher ? publisherNet(d.publisher) : null;
  }
}

/**
 * The rule a net deduction rests on as a fund's figure cites it: its own rule, cited apart where its rates are another rule's (an S&P index
 * the person added, F-133 (e)); none for one measured from the index's returns ((f)).
 */
const netCites = (n: NetDeduction): readonly string[] => (n.source !== "measured" && ratesOf(n) !== n.rule ? [n.rule] : []);

/** The parts an index's dividends give: a collected index's own; an added one's whole index over its place's countries. */
export function dividendPartsOf(d: IndexDividends | undefined): readonly DividendPart[] {
  if (!d) return [];
  switch (d.source) {
    case "collected":
      return d.parts;
    case "added":
      return [{ countries: placeCountries(d.place), yield: d.yield, weight: 1 }];
  }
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
  readonly cells: Readonly<Record<CompanyCountry, Cell>>;
}

/**
 * F-107 (b)'s table, each fund country's row with its rule and a cell per company country, every rate a figure of a rule in `data/rules/`.
 * A cell whose low end the rule base leaves at the domestic rate (a treaty not read) is the domestic rate at both ends; where the table
 * stars it, with the question that holds it open.
 */
export const INSIDE_TAX_ROWS: Readonly<Record<FundCountry, InsideTaxRow>> = {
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
 * - `net`: a swap fund with no years, read as paying the net index, bears its deduction (F-133 (a)): the fund's own statement where its
 *   own document names the net index as its tracking asset (`fund`), the person's answer for a fund they typed (`entered`), else the
 *   site's reading; on an index the person added, its publisher's deduction, at two ends on a region (F-133 (e));
 * - `cautious`: a fund with no years against a net index whose holdings do not say what it bears (`CautiousWay`), at two ends, 0 and the
 *   most the rules allow it, ranked at the high end: the swap's side, the net index's deduction where it is known, else the highest of its
 *   countries' own rates (TXF-53); and, where it may hold the shares (`funds`, a mixed fund or one whose way is not recorded), F-107 (b)'s
 *   rate for the rows it may be, its own country's or, where that is not one (b) has a row for, every row its kind allows
 *   (`rowsOfOtherCountry`), where that is more. A fund that holds the shares of a country (b) has no row for (`country-no-row`) has no swap's side: its
 *   ends are the least and the greatest of those rows' accepted rates;
 * - `none`: 0, where its years, or a gap entered, against a net index whose deduction is known carry its whole cost beyond its fees, its
 *   tax among it (F-133 (b));
 * - `no-dividends`: 0, the index's parts paying no dividend (a yield typed as 0), so there is nothing to tax (`paysDividends`);
 * - `publisher-not-said`: years, or a gap entered, against the net version of an index the person added, or not sure of it, whose
 *   publisher they did not say as MSCI or S&P Dow Jones Indices (F-133 (e)): charged the dearer of F-133 (d)'s reading, its `w` (`reading`,
 *   the basis the fund's holdings give) and F-92 (b)'s shortfall floored at 0, and (b)'s cost at each publisher whose deduction the site
 *   reads (`INDEX_PUBLISHERS`), each at its high end;
 * - `us-keeps`: 0, (d)'s reading of a US fund that keeps its income, whose tax F-107 does not count (TXF-50), so that (d) charges it
 *   `max(0, s)` alone; only ever a `publisher-not-said` reading, since without such years the fund is not counted (`NotCounted`).
 */
export type InsideTaxBasis = HeldBasis | { readonly kind: "net"; readonly statement: "fund" | "entered" | "reading" } | CautiousBasis | UsKeepsBasis | { readonly kind: "none" } | { readonly kind: "no-dividends" } | { readonly kind: "publisher-not-said"; readonly reading: HeldBasis | CautiousBasis | UsKeepsBasis };
type HeldBasis = { readonly kind: "held"; readonly fund: FundCountry; readonly ends: "accepted" | "both" };
type CautiousBasis = { readonly kind: "cautious"; readonly why: CautiousWay; readonly funds: readonly FundCountry[] };
type UsKeepsBasis = { readonly kind: "us-keeps" };

/** A case's basis as what the fund holds gives it: its own, or, an added index whose publisher is not said, (d)'s reading (F-133 (e)). */
export const holdingsBasisOf = (t: Pick<InsideTax, "basis">): Exclude<InsideTaxBasis, { readonly kind: "publisher-not-said" }> => (t.basis.kind === "publisher-not-said" ? t.basis.reading : t.basis);

/** A-11 as the run counts it: its basis, the index parts it rests on, the index's net deduction, and F-133 (b)'s years where they apply. */
export interface InsideTax {
  readonly basis: InsideTaxBasis;
  readonly parts: readonly DividendPart[];
  /** What the net index deducts (F-133), where it is known. */
  readonly net?: NetDeduction;
  /**
   * F-133 (b): F-92 (b)'s mean shortfall beyond the fees charged, before its floor, from years against that net index or a gap entered
   * against it (F-92 (a)); with them the basis is `none`, or `publisher-not-said` where the index is one the person added whose publisher
   * they did not say (F-133 (e)).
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
  /** The record's own withholding figure (A-11 (1), F-107 (a)), a fraction a year; null where it holds none. */
  readonly withholding: number | null;
  /** The record holds a published 12-month gap (A-11 (2)). */
  readonly publishedGap: boolean;
  /** The fund's own document names a net index as its tracking asset (`tracking_record.benchmark.dividends`, with years or none), or, for a fund the person typed, they said so (`entered_tracking.benchmark`). */
  readonly tracksNet: boolean;
  /** The site read none of the fund's documents: a fund the person typed (D44), whose net index, where it measures against one, is their answer. */
  readonly typed: boolean;
}

/**
 * What a fund's years, or the gap entered for a typed one, give: its mean shortfall against a net benchmark (F-92 (d) compares it), or
 * whether it is compared on a gross one; and, for a gap entered against the net version from returns, what that net version took off in the
 * same years, from the index's gross return beside them (`measured`, F-133 (f), a fraction a year), which stands in place of the publisher's
 * deduction on an added index with a region.
 */
export interface InsideTaxYears {
  readonly net: { readonly shortfall: number } | null;
  readonly gross: boolean;
  readonly measured?: number;
}

/** One rule for every fund, collected or typed (method F-107): the case it is in, from what it is, its index and its years. */
export function insideTaxOf(fund: InsideTaxFund, dividends: IndexDividends | undefined, years: InsideTaxYears): InsideTaxCase {
  const c = caseOf(fund, dividends, years);
  // F-133 (e): years against the net version of an index the person added, or not sure of it, whose publisher is not said: (d)'s reading of
  // what the fund holds, set against (b)'s at each publisher whose deduction the site reads (`publisherNotSaidEnds`); a US fund that keeps
  // its income, whose tax (d) does not count, is read at (d) as `max(0, s)` alone
  if (!years.net || dividends?.source !== "added") return c;
  if (c.kind === "counted" && (c.tax.basis.kind === "held" || c.tax.basis.kind === "cautious")) {
    return { kind: "counted", tax: { ...c.tax, basis: { kind: "publisher-not-said", reading: c.tax.basis }, years: years.net } };
  }
  const parts = dividendPartsOf(dividends);
  if (c.kind === "not-counted" && c.why === "us-keeps" && paysDividends(parts)) {
    return { kind: "counted", tax: { basis: { kind: "publisher-not-said", reading: { kind: "us-keeps" } }, parts, years: years.net } };
  }
  return c;
}

/** The case F-107 and F-133 (a) to (d) give a fund (`insideTaxOf`), before (e)'s reading of an added index whose publisher is not said. */
function caseOf(fund: InsideTaxFund, dividends: IndexDividends | undefined, years: InsideTaxYears): InsideTaxCase {
  if (fund.publishedGap) return { kind: "own-figure" };
  const country = fundCountryOf(fund.domicile);
  const parts = dividendPartsOf(dividends);
  // F-133: the net index's deduction, where it is known: on an added index with a region, what its net version took off in the years of the
  // fund's gap where the person gave the index's gross return beside them ((f)); else a collected index's own rule, an added index's
  // publisher's ((e))
  const net = measuredNetOf(dividends, years) ?? netDeductionOf(dividends);
  const keeps = country === "us" && fund.distribution !== "distributing";
  const counted = (basis: InsideTaxBasis): InsideTaxCase => ({ kind: "counted", tax: { basis, parts, ...(net ? { net } : {}) } });
  const notCounted = (why: NotCounted): InsideTaxCase => ({ kind: "not-counted", why });
  const heldBasis = (c: FundCountry): InsideTaxBasis => heldBasisOf(c, parts);
  // the rows of F-107 (b) a fund that may hold the shares may bear: its own country's, or every row its kind allows where that is not known
  const rows = country ? [country] : rowsOfOtherCountry(fund.distribution);
  // F-133 (b): years against a net index whose deduction is known, a record's years or a gap a person entered for a fund they typed (F-92
  // (a)), are the fund's whole cost beyond its fees: whatever it bore on its dividends is in them, whatever its country and way of
  // following, so nothing is counted beside them, the record's own figure neither (F-107 (a)). An added index's deduction is its
  // publisher's (F-133 (e))
  if (years.net && net && parts.length > 0) {
    return { kind: "counted", tax: { basis: { kind: "none" }, parts, net, years: years.net } };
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
    // what a swap deducts is the index's, whatever the fund's country (TXS-41, F-133 (a)), an added index's its publisher's (F-133 (e));
    // where the index's net deduction is not known (an added index whose publisher is not said), no rule says it, and it runs at the
    // cautious end, up to the highest own rate of the index's countries
    case "swap": {
      if (parts.length === 0) return notCounted("synthetic");
      if (!net) return cautious("swap-deduction-unknown", []);
      const basis: InsideTaxBasis = { kind: "net", statement: fund.tracksNet ? (fund.typed ? "entered" : "fund") : "reading" };
      return { kind: "counted", tax: { basis, parts, net } };
    }
    // no rule says what dividend tax a futures price holds, whatever the fund's country
    case "futures":
      return parts.length === 0 ? notCounted("synthetic") : cautious("futures", []);
    case "physical":
      if (parts.length === 0) return notCounted("no-parts");
      return country ? counted(heldBasis(country)) : cautious("country-no-row", rows);
    // a way not recorded: it may hold the shares, or follow the index through a swap or futures
    case null:
      return parts.length === 0 ? notCounted("no-parts") : cautious("way-not-recorded", rows);
    default:
      return assertNever(fund.replication);
  }
}

/**
 * F-133 (f): on an index the person added with a region, a gap against its net version with what that version took off in the same years
 * (`InsideTaxYears.measured`) reads that figure as the index's deduction, in place of (e)'s over the region's countries, whatever the
 * publisher; null anywhere else, where the figure, if saved, is not read.
 */
function measuredNetOf(dividends: IndexDividends | undefined, years: InsideTaxYears): MeasuredNet | null {
  if (!years.net || years.measured === undefined || !readsMeasuredDeduction(dividends)) return null;
  return { source: "measured", deduction: years.measured };
}

/**
 * F-133 (f): whether an index reads what its net version took off from its own returns, the gross beside the net, in place of the
 * publisher's deduction: an index the person added with a region, whose dividends the site holds. The form that asks the gross return asks
 * it on these alone (site custom-entries.ts `grossAsked`), so a gross return it no longer shows is neither checked nor saved.
 */
export function readsMeasuredDeduction(dividends: IndexDividends | undefined): boolean {
  return dividends?.source === "added" && "region" in dividends.place;
}

/**
 * F-107, a fund of a country (b) has no row for: the rows of (b) its kind allows, read at the cautious end. Not Israel's: the site reads
 * every Israeli fund as registered in Israel, and a fund of another country as a foreign fund. The United States' only for a fund that pays
 * out its income, since one that keeps it is not counted, for its own reasons.
 */
const rowsOfOtherCountry = (distribution: InsideTaxFund["distribution"]): readonly FundCountry[] => ["ireland", "luxembourg", ...(distribution === "distributing" ? (["us"] as const) : [])];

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

/** Two ends of a figure, fractions a year; the same where it is one figure. */
export interface Ends {
  readonly low: number;
  readonly high: number;
}

/**
 * A-11 at each end, the rules it rests on, the open questions its accepted rate leaves, the net index's deduction where read, and, where the
 * fund's years against that net index carry its whole cost beyond its fees (F-133 (b)), that cost at each end, A-11 then 0.
 */
export interface InsideTaxEnds extends Ends {
  /** F-133 (b)'s `max(0, s + D)` at each end of `D`: the fund's tax and gap together, the run's A-07 with A-11 at 0. */
  readonly gap?: Ends;
  /** The rule a cautious label on the two ends names, why there are two (`InsideTaxWhy`) and what of the index they are on; absent at one end. */
  readonly open?: { readonly rule: string; readonly why: InsideTaxWhy; readonly parts: InsideTaxParts };
  /** Rules the run cites beside the figures it reads: TXS-41 where a swap's terms decide it, or on an Israeli fund; a row's rule where it settles a domestic rate (TXF-55). */
  readonly cites: readonly string[];
  readonly flags: readonly string[];
  readonly formulas: readonly ("F-107" | "F-133")[];
  /** F-133's `D`, where the case reads it: at two ends on an added index's region (F-133 (e)), else one figure. */
  readonly deduction?: Ends;
  /**
   * F-133 (e), an added index whose publisher is not said (`publisher-not-said`): whether the readings compared differ, so that the figure
   * carries the doubt of a publisher not said (`publisherNotSaid`).
   */
  readonly publisherDoubt?: boolean;
}

/**
 * F-92 (d): whether a gap whose index's version was not said, read at the net version, charges more in all than the gross reading, whose
 * `w` is 0 and whose A-07 is `max(0, s)`: with years the case charges through (`gap`, at the end the figure shows: F-133 (b)'s cost
 * `max(0, s + D)`, or under F-133 (e) with the publisher not said `max(0, s)` beside (d)'s `w`), `w` and that cost against `max(0, s)`;
 * without them the net reading's A-07 is the gross reading's, so it is dearer wherever `w` is above 0 (an index the person added whose
 * deduction is not known, the NASDAQ-100). `withheld` is the `w` the figure shows. The run, the sheet and the checklist all ask this.
 */
export function netReadingDearer(t: Pick<InsideTax, "years">, withheld: number, gap: number | undefined): boolean {
  if (t.years && gap !== undefined) return withheld + gap > Math.max(0, t.years.shortfall) + 1e-12;
  return withheld > 1e-12;
}

/**
 * F-107 (b) on each part, every cell at its accepted rate: the least and, at two ends, the greatest over its countries, times its yield and
 * share. Every end is a rate with the fund's claim accepted, so the questions that hold each claim open stand on the figure, and a region's
 * countries not read add its own.
 */
function heldEnds(fund: FundCountry, parts: readonly DividendPart[], both: boolean, rate: RateOf): { readonly low: number; readonly high: number; readonly flags: readonly string[]; readonly cites: readonly string[] } {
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
  if (o.why === "net-region") {
    if (!ends.gap) throw new Error("F-133 (e): a net deduction's two ends are a fund's years', and this case has none");
    return { why: o.why, parts: o.parts, low: ends.gap.low, high: ends.gap.high };
  }
  if (o.why !== "region") return { why: o.why, parts: o.parts, low: ends.low, high: ends.high };
  // an added index whose publisher is not said, charged at (d)'s reading of what the fund holds (F-133 (e)), has that reading's ends
  const b = holdingsBasisOf(t);
  if (b.kind !== "held") throw new Error(`F-107: a region's two ends are a fund's that holds the shares, and this one's basis is ${b.kind}`);
  return { why: "region", parts: o.parts, refused: refusedClaimOf(b.fund, t.parts, peek), low: ends.low, high: ends.high };
}

/**
 * F-133: the net index's deduction over the parts, each country at its provider's rate (`ratesOf`): one figure where every part is one
 * company country; on an added index's region, two ends, every company in the country whose rate is least and every one in the country
 * whose rate is greatest (F-133 (e)); measured from the index's own returns, that one figure ((f)).
 */
function deductionOf(t: InsideTax, rate: RateOf): Ends {
  return deductionAt(t.parts, needNet(t), rate);
}

/**
 * F-133's `D` over the parts at the net deduction's rates (`ratesOf`), a figure per company country, at its two ends over each part's
 * countries. A collected index's part is one company country, as its factsheet gives it: one that names more is a broken record.
 */
function deductionAt(parts: readonly DividendPart[], net: NetDeduction, rate: RateOf): Ends {
  switch (net.source) {
    // F-133 (f): what the net version took off, measured from the index's own returns, one figure
    case "measured":
      return { low: net.deduction, high: net.deduction };
    case "collected":
      for (const p of parts) if (p.countries.length !== 1) throw new Error(`F-133: a collected net index's part is one company country; this one names ${p.countries.length}`);
      return deductionOver(parts, net, rate);
    case "publisher":
      return deductionOver(parts, net, rate);
  }
}

/** `deductionAt` for a deduction read from rates, a figure per company country. */
function deductionOver(parts: readonly DividendPart[], net: RatedNet, rate: RateOf): Ends {
  const rates = ratesOf(net);
  const at = (pick: (xs: readonly number[]) => number) => netDeduction(parts.map((p) => ({ rate: pick(p.countries.map((c) => rate(rates, c))), yield: p.yield, weight: p.weight })));
  return { low: at((xs) => Math.min(...xs)), high: at((xs) => Math.max(...xs)) };
}

/**
 * The highest domestic rate (TXF-53) over each part's countries, times its yield and share: the most a fund bears on an index whose net
 * deduction is not known, the swap's side of a fund at the cautious end there (F-107).
 */
const domesticHigh = (parts: readonly DividendPart[], rate: RateOf): number =>
  heldDividendTax(parts.map((p) => ({ rate: Math.max(...p.countries.map((c) => rate(DOMESTIC, c))), yield: p.yield, weight: p.weight })));

/**
 * A fund at the cautious end (F-107, `cautious`): 0, a price that holds the dividends before tax, and the most the rules allow it, the
 * greater of the swap's side and, where it may hold the shares, F-107 (b)'s rate for the dearest row it may be. The swap's side is F-133's
 * `D` where the index's net deduction is known, a collected index's or the publisher's an added index's form names, at its high end on a
 * region, citing that deduction's rule; else the highest domestic rate of the index's countries, flagged on a region for the countries not
 * read. The rule of its open case: the net index's, or TXF-53's, for a futures or a swap fund; the dearest row's for one that may hold the
 * shares. A fund of another country that holds the shares runs on the rows alone (`otherCountryEnds`).
 */
function cautiousEnds(t: InsideTax, b: Extract<InsideTaxBasis, { readonly kind: "cautious" }>, rate: RateOf): InsideTaxEnds {
  const region = t.parts.some((p) => p.countries.length > 1);
  const rows = b.funds.map((fund) => ({ fund, ...heldEnds(fund, t.parts, region, rate) }));
  if (b.why === "country-no-row") return otherCountryEnds(t, rows);
  const deduction = t.net ? deductionOf(t, rate) : undefined;
  const swap = deduction ? deduction.high : domesticHigh(t.parts, rate);
  const held = dearestOf(rows);
  const high = Math.max(swap, held?.high ?? 0);
  const fromHeld = held !== undefined && held.high > swap;
  const rule = held ? INSIDE_TAX_ROWS[held.fund].rule : t.net ? netRuleOf(t.net) : DOMESTIC;
  return {
    low: 0,
    high,
    ...(high > 0 ? { open: { rule, why: b.why, parts: partsScope(t) } } : {}),
    cites: ["TXS-41", ...(t.net ? netCites(t.net) : []), ...(held?.cites ?? [])],
    flags: fromHeld ? held.flags : region && !deduction ? [REGION_FLAG] : [],
    formulas: deduction === undefined ? ["F-107"] : held ? ["F-107", "F-133"] : ["F-133"],
    ...(deduction ? { deduction } : {}),
  };
}

type RowEnds = ReturnType<typeof heldEnds> & { readonly fund: FundCountry };

/** The row whose high end is greatest, the first of those that tie; none where the fund may hold no shares. */
const dearestOf = (rows: readonly RowEnds[]): RowEnds | undefined => rows.reduce<RowEnds | undefined>((a, r) => (!a || r.high > a.high ? r : a), undefined);

/**
 * A fund of another country, one F-107 (b) has no row for, that holds the shares (`rowsOfOtherCountry`): the least and the greatest of
 * the rows' accepted rates, each row's ends as a fund of that country that holds them would bear (a region's both), ranked at the greatest.
 * Every row's open questions stand on the figure, as a region's countries' do; its cautious label names the dearest row's rule, whose rate
 * it is ranked at. Where every row gives the same, it is one figure and no doubt.
 */
function otherCountryEnds(t: InsideTax, rows: readonly RowEnds[]): InsideTaxEnds {
  const dearest = dearestOf(rows);
  if (!dearest) throw new Error("F-107: a fund of another country is read over the rows its kind allows, and it was given none");
  const low = Math.min(...rows.map((r) => r.low));
  const high = dearest.high;
  return {
    low,
    high,
    ...(low !== high ? { open: { rule: INSIDE_TAX_ROWS[dearest.fund].rule, why: "country-no-row" as const, parts: partsScope(t) } } : {}),
    cites: [...new Set(rows.flatMap((r) => r.cites))],
    flags: [...new Set(rows.flatMap((r) => r.flags))],
    formulas: ["F-107"],
  };
}

const needNet = (t: InsideTax): NetDeduction => {
  if (!t.net) throw new Error(`F-133: ${t.basis.kind} reads the net index's deduction, and the index has none known`);
  return t.net;
};

/** A-11 at its ends for a counted case (method F-107, F-133), every rate read through `rate`. */
export function insideTaxEnds(t: InsideTax, rate: RateOf): InsideTaxEnds {
  const b = t.basis;
  switch (b.kind) {
    case "none":
      return t.years ? yearsEnds(t, t.years.shortfall, rate) : { low: 0, high: 0, cites: [], flags: [], formulas: [] };
    case "no-dividends":
    case "us-keeps":
      return { low: 0, high: 0, cites: [], flags: [], formulas: [] };
    case "held": {
      const e = heldEnds(b.fund, t.parts, b.ends === "both", rate);
      // the rates read are cited by their reading, with the row's rule where it settles a domestic rate; the row's rule otherwise only holds
      // a case at two ends open (its cautious label)
      const rule = INSIDE_TAX_ROWS[b.fund].rule;
      const cites = [...(INSIDE_TAX_ROWS[b.fund].cites ?? []), ...e.cites];
      return { low: e.low, high: e.high, ...(e.low !== e.high ? { open: { rule, why: "region" as const, parts: partsScope(t) } } : {}), cites, flags: e.flags, formulas: ["F-107"] };
    }
    // the net index's deduction, at two ends on an added index's region, its publisher's (F-133 (e)), ranked at the high end
    case "net": {
      const d = deductionOf(t, rate);
      const net = needNet(t);
      return {
        low: d.low,
        high: d.high,
        ...(d.low !== d.high ? { open: { rule: netRuleOf(net), why: "swap-region" as const, parts: partsScope(t) } } : {}),
        cites: ["TXS-41", ...netCites(net)],
        flags: [],
        formulas: ["F-133"],
        deduction: d,
      };
    }
    case "cautious":
      return cautiousEnds(t, b, rate);
    case "publisher-not-said":
      return publisherNotSaidEnds(t, rate);
    default:
      return assertNever(b);
  }
}

/**
 * F-133 (b): years against a net index whose deduction is known are the fund's whole cost beyond its fees, `max(0, s + D)` (`gap`), with
 * nothing inside the fund beside them (A-11 0). Where `D` has two ends (an added index's region, F-133 (e)), so has the cost, ranked at the
 * high end, its cautious label on the publisher's rule (`net-region`). An S&P index the person added reads its rates from TXF-53 through
 * S&P's own rule, which the figure cites.
 */
function yearsEnds(t: InsideTax, shortfall: number, rate: RateOf): InsideTaxEnds {
  const deduction = deductionOf(t, rate);
  const gap = { low: gapFromNet(shortfall, deduction.low), high: gapFromNet(shortfall, deduction.high) };
  const net = needNet(t);
  return {
    low: 0,
    high: 0,
    gap,
    deduction,
    ...(gap.low !== gap.high ? { open: { rule: netRuleOf(net), why: "net-region" as const, parts: partsScope(t) } } : {}),
    cites: netCites(net),
    flags: [],
    formulas: ["F-133"],
  };
}

/**
 * F-133 (e): the case of a fund on an added index whose years are read at a publisher's deduction, as if its form named that publisher:
 * (b)'s, its whole cost beyond its fees.
 */
function atPublisher(t: InsideTax, years: { readonly shortfall: number }, publisher: IndexPublisher): InsideTax {
  return { basis: { kind: "none" }, parts: t.parts, net: publisherNet(publisher), years };
}

/** The reading F-133 (e) charges a fund at (`publisherReading`): which, its case and that case's ends, and whether the readings compared differ. */
export interface PublisherReading {
  readonly at: "reading" | IndexPublisher;
  readonly tax: InsideTax;
  readonly ends: InsideTaxEnds;
  readonly doubt: boolean;
}

/**
 * F-133 (e), an added index whose publisher is not said (`publisher-not-said`): the reading its years are charged at, the dearer, each at
 * its high end, of (d)'s, the `w` of what the fund holds beside F-92 (b)'s `max(0, s)` (`reading`, its case without the years), and (b)'s
 * `max(0, s + D)` at each publisher whose deduction the site reads (`publisher`, its case as if its form named it); so saying less never
 * ranks a fund better than naming either publisher would. Where they tie, (d)'s reading stands, then the first publisher. `doubt`: the
 * readings compared differ, so the figure carries the doubt of a publisher not said (`publisherNotSaid`).
 */
export function publisherReading(t: InsideTax, rate: RateOf): PublisherReading {
  const b = t.basis;
  if (b.kind !== "publisher-not-said") throw new Error(`F-133 (e): a publisher not said is read for an added index's fund, and this case's basis is ${b.kind}`);
  const years = t.years;
  if (!years) throw new Error("F-133 (e): a publisher not said is set against a fund's years, and this case has none");
  const lag = Math.max(0, years.shortfall);
  const reading: InsideTax = { basis: b.reading, parts: t.parts };
  const readingEnds = insideTaxEnds(reading, rate);
  const byPublisher = INDEX_PUBLISHERS.map((at) => {
    const tax = atPublisher(t, years, at);
    const ends = insideTaxEnds(tax, rate);
    if (!ends.gap) throw new Error(`F-133 (b): ${at}'s reading of a fund's years has no cost`);
    return { at, tax, ends, cost: ends.gap.high };
  });
  const costs = [readingEnds.high + lag, ...byPublisher.map((p) => p.cost)];
  const doubt = Math.max(...costs) - Math.min(...costs) > 1e-12;
  const dearest = byPublisher.reduce<(typeof byPublisher)[number] | null>((a, p) => (p.cost > (a ? a.cost : readingEnds.high + lag) + 1e-12 ? p : a), null);
  return dearest ? { at: dearest.at, tax: dearest.tax, ends: dearest.ends, doubt } : { at: "reading", tax: reading, ends: readingEnds, doubt };
}

/**
 * The case whose cost a fund's years carry whole, its tax among it, A-11 0 (F-133 (b)): its own where its index's deduction is known; an
 * added index's fund whose publisher is not said, the case of the publisher whose reading it is charged at (`publisherReading`), with
 * whether it carries that doubt. Null where it has no such years, or is charged at (d)'s reading, its `w` apart from its gap.
 */
export function netYearsCase(t: InsideTax, rate: RateOf): { readonly tax: InsideTax; readonly publisherDoubt: boolean } | null {
  if (!t.years) return null;
  if (t.basis.kind === "none") return { tax: t, publisherDoubt: false };
  if (t.basis.kind !== "publisher-not-said") throw new Error(`F-133: years are carried by a case of kind none or publisher-not-said, and this one is ${t.basis.kind}`);
  const r = publisherReading(t, rate);
  return r.at === "reading" ? null : { tax: r.tax, publisherDoubt: r.doubt };
}

/**
 * F-133 (e), an added index whose publisher is not said: the ends of the reading it is charged at (`publisherReading`), as that reading's
 * own case has them, ranked at the high end. At (d)'s, its `w` at its ends with `max(0, s)` as A-07 at both; at a publisher's, (b)'s cost at
 * both ends of that publisher's deduction, A-11 0, its deduction the dearest publisher's reading and not any one publisher's rule: it cites
 * every publisher's rule it compared, and its two ends on a region are held open by the countries' own rates (TXF-53), over which each
 * publisher's ends are read. With its doubt.
 */
function publisherNotSaidEnds(t: InsideTax, rate: RateOf): InsideTaxEnds {
  const r = publisherReading(t, rate);
  if (r.at !== "reading") {
    const cites = [...new Set([...r.ends.cites, ...INDEX_PUBLISHERS.flatMap((p) => [PUBLISHER_NET[p].rule, ...netCites(publisherNet(p))])])];
    return { ...r.ends, cites, ...(r.ends.open ? { open: { ...r.ends.open, rule: DOMESTIC } } : {}), publisherDoubt: r.doubt };
  }
  const lag = Math.max(0, t.years?.shortfall ?? 0);
  return { ...r.ends, gap: { low: lag, high: lag }, publisherDoubt: r.doubt, formulas: [...new Set([...r.ends.formulas, "F-133" as const])] };
}

/** The parts of a collected index (`us_dividends`, fractions): its US part, the whole index where the record gives no weight. */
export function collectedParts(us: { readonly yield: number; readonly weight: number } | undefined): readonly DividendPart[] {
  return us ? [{ countries: ["us"], yield: us.yield, weight: us.weight }] : [];
}
