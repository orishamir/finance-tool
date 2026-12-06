// The shapes the bank and broker pages and the companies list share (flows 15.4, design-spec 20). Plain JSON: the
// loader builds them in lib/institutions.server.ts, the components in this folder show them.
import type { DateSpan } from "../../../lib/date-span";
import type { TariffDated } from "../../../lib/tariff-date";
import type { LeftOutView } from "../../../lib/left-out";
import type { FeeLine, RuleRecord } from "@finance-tool/schema";
import type { TextFragment } from "../../../lib/sources";
import type { SiteValue } from "../../../lib/value";
import type { DepositVariant, ExitPoints } from "../../../lib/deposit-kind";
import type { TermRow } from "../../../lib/data.server";
import type { RuleHead } from "../../../lib/rule-card-file";
import type { ColumnAverage } from "../../../lib/house-averages";
import type { HouseTermsData } from "../../../lib/fee-page-data";

export type InstitutionKind = "bank" | "broker";

/**
 * The records behind a price list's distribution fee: the caps and who pays it (MF-24), and, at a bank, what a distributor
 * that is not an investment marketer may charge the holder (MF-26; most stock-exchange members that are not banks are marketers).
 */
export const distributionRuleIds = (kind: InstitutionKind): readonly string[] => (kind === "bank" ? ["MF-24", "MF-26"] : ["MF-24"]);

/** One row of the companies list's "בנקים ובתי השקעות" heading. */
export interface InstitutionRow {
  readonly id: string;
  readonly name: string;
  readonly kind: InstitutionKind;
  /** What the price list prints as its date (kit TariffDate); null when no snapshot was obtained. */
  readonly dated: TariffDated | null;
  readonly missing: boolean;
  /** No snapshot at all (a bank known only from its deposit records). */
  readonly noSnapshot: boolean;
}

/** The number or word of one record label, ready to show. `rules` are the chips that go under it. */
export interface ProductRowData {
  readonly id: string;
  /** The name as the 447 page prints it. */
  readonly name: string;
  readonly model: string | null;
  readonly alsoCalled: readonly string[];
  readonly type447: string;
  readonly wrapperId: string;
  readonly currentAccount: boolean;
  readonly term: SiteValue;
  readonly rateType: "fixed" | "variable";
  readonly anchor: string | null;
  readonly spread: SiteValue | null;
  readonly rate: SiteValue;
  readonly asOf: SiteValue;
  /** The page's "נכון ליום" is after the day the record was read. */
  readonly asOfAfterRead: boolean;
  readonly linkage: "none" | "cpi" | "fx";
  readonly linkageValue: SiteValue;
  readonly taxBucket: SiteValue;
  readonly amountMin: SiteValue;
  readonly amountMax: SiteValue | null;
  /** How the amount at each bound stands, where the bank's table says (F-108): "(לא כולל)" after a top, "מעל" before a bottom. */
  readonly amountEdges: { readonly min_edge?: "excluded" | "unknown"; readonly max_edge?: "excluded" | "unknown" };
  /** The bank's own printed words about a break (its quoted passages), never the record's English note. */
  readonly breakTerms: { readonly penalty: "none" | "with_penalty" | "not_allowed"; readonly quotes: readonly string[]; readonly rules: readonly string[] };
  readonly exitPoints: ExitPoints;
  readonly autoRenew: { readonly value: boolean; readonly maxRenewals: number | null };
  /** The deposit's kinds (`variant`): each a label on its row. */
  readonly variant: readonly DepositVariant[];
  /** The conditions the bank prints, in plain Hebrew (`conditions_he`), or null. */
  readonly conditions: string | null;
  /** The bank prints that it offers no interest on the product, in place of a rate (`no_interest`, BANK-09); its rate is then 0. */
  readonly noInterest: boolean;
  /** An open doubt about the record (`doubt_he`), or null. */
  readonly doubt: string | null;
  /** The field the doubt is about (`doubt_on`; the rate where the record names none): a current account's card shows it under that line. Absent with no doubt. */
  readonly doubtOn?: "rate" | "term_months" | "amount_range" | "linkage" | "exits" | "break";
  /** The bank's table the record was read from: a kind's sheet links to it. */
  readonly table: { readonly url: string; readonly title: string };
  readonly stale: boolean;
  readonly snapshot: string;
}

export interface ProductGroup {
  readonly wrapperId: string;
  readonly wrapperName: string;
  readonly products: readonly ProductRowData[];
  /** The oldest and the newest "נכון ליום" of this product's records: each product's rates are as of their own records' dates, not another product's. */
  readonly asOf: DateSpan<SiteValue> | null;
}

export type LineBase = "trade" | "custody" | "fx" | "fixed_period";

export interface TariffLineRow {
  readonly id: string;
  readonly base: LineBase;
  /** Instrument class words (copy 8.0) the line applies to, in the tariff's order. */
  readonly classes: readonly string[];
  readonly channel: "direct" | "branch" | null;
  /** The price list's own name for a plan or sub-class (IBKR Pro Fixed or Tiered): what tells two lines of one fee apart; null on the standard line. */
  readonly band: string | null;
  /** A conversion between two foreign currencies, by the price list's words (the ranking reads the shekel line, lib/providers `isFxToFx`). */
  readonly fxToFx: boolean;
  /** A distribution fee ("עמלת הפצה"), by the price list's words: the fund manager pays it under a distribution agreement (MF-24), and a bank may charge the holder without one (MF-26); grouped and named apart. */
  readonly distribution: boolean;
  readonly rate: SiteValue;
  readonly period: "month" | "quarter" | "year" | null;
  readonly min: SiteValue | null;
  readonly max: SiteValue | null;
  /**
   * What a custody maximum applies to (data-schema §3.6a item 2): each security, the whole deposit, or a list that does not say (`max_per`),
   * with where the words that say it stand when that is another document than the one the maximum quotes (`max_per_source`: the house's
   * own sheet in TASE's fee calculator); null on other lines.
   */
  readonly maxScope: { readonly per: NonNullable<FeeLine["max_per"]>; readonly where: TariffLineRow["where"] } | null;
  /** A second custody maximum, on the whole deposit, beside a maximum on each security (`max_deposit`); null where the list prints none. */
  readonly maxDeposit: SiteValue | null;
  /** Where the rate stands (D57): its document, the page of a PDF, the quoted words of a web page; `tariff` when it is the record's own price list. */
  readonly where: { readonly url: string; readonly title: string; readonly page?: number; readonly fragment?: TextFragment; readonly tariff: boolean } | null;
  /** A flat price for an order or a conversion up to a sum (the record's `flat_up_to`, F-12, F-13), with where it stands; a larger one pays the rate and its bounds. */
  readonly flat: { readonly amount: SiteValue; readonly upTo: SiteValue; readonly where: TariffLineRow["where"] } | null;
  /** A conversion's spread: printed ("עד 0.7%"), or not limited by the documents (D56: never zero); null when the line has none. */
  readonly spread: SiteValue | "not_limited" | null;
  /** The open questions of the rule base the line's price rests on (data-schema §3.6), each a chip beside the line. */
  readonly questions?: readonly string[];
  /** What the house charged on average for the line's kind of fee (F-122), for reference only; absent where its sheet prints none. */
  readonly average?: ColumnAverage;
}

/** Whether a kind of holding can be bought at the house, from its own documents (S3), with the reason when the documents leave it open. */
export interface AvailabilityRow {
  readonly classes: readonly string[];
  readonly state: "yes" | "no" | "unknown";
  readonly reason: string | null;
  readonly source: { readonly url: string; readonly title: string; readonly page?: number };
  /** The rules the record names for this state (its `rule_ids`): the state's word opens them (D105). */
  readonly rules?: readonly string[];
}

export interface TariffCardData {
  readonly missing: boolean;
  /** Why the price list is missing, in the record's Hebrew (`missing_reason_he`); the English `missing_reason` is the working note and stays in the record. */
  readonly reasonHe: string | null;
  readonly title: string;
  readonly url: string;
  readonly format: string;
  /** What the price list prints as its date (kit TariffDate), and that date as a figure where it prints one (the whole's or the part's). */
  readonly dated: TariffDated;
  readonly published: SiteValue | null;
  readonly snapshot: SiteValue;
  readonly stale: boolean;
  /** Every line of the price list, in its order. */
  readonly lines: readonly TariffLineRow[];
  readonly minimum: SiteValue | null;
  readonly regulator: "BoI" | "ISA" | "CMA" | "foreign";
  /** S1: a foreign broker's regulator in Hebrew. */
  readonly foreignRegulator?: string;
  readonly tase: boolean;
  readonly protection: readonly { readonly id: string; readonly title: string }[];
  readonly notice: readonly string[];
  readonly providerName: string;
  /** Who pays the card's prices (a bank's or broker's record says so). */
  readonly priceFor: string | null;
  readonly availability: readonly AvailabilityRow[];
  /** The period and the page of the averages its lines show (F-122); absent where the house has none. */
  readonly averages?: { readonly from: string; readonly to: string; readonly page: { readonly url: string } };
  /** What the house's documents hold and its prices leave out (D106), or null where the record lists nothing. */
  readonly leftOut?: LeftOutView | null;
}

/** A price list as a securities account's card draws it around its fees: all of it but what its fees hold (`AccountFees`). */
export type TariffHead = Omit<TariffCardData, "lines" | "averages" | "leftOut">;

/**
 * A securities account's fees as its card draws them: the house's terms where its latest list fills a deal (`HouseTermsData`), else the
 * price list's table, its lines with the period and page of their averages and what its prices leave out.
 */
export type AccountFees = { readonly kind: "terms"; readonly terms: HouseTermsData } | { readonly kind: "table"; readonly table: Pick<TariffCardData, "lines" | "averages" | "leftOut"> };

/** A price list split into its head and its fees: the house's terms where they fill a deal (`terms`), else its table. */
export function accountOf(tariff: TariffCardData, terms: HouseTermsData | null): { readonly tariff: TariffHead; readonly fees: AccountFees } {
  const { lines, averages, leftOut, ...head } = tariff;
  const table = { lines, ...(averages ? { averages } : {}), ...(leftOut !== undefined ? { leftOut } : {}) };
  return { tariff: head, fees: terms ? { kind: "terms", terms } : { kind: "table", table } };
}

/** Whether a card has fees to draw: a house's terms always have; a table, where the price list prints a line. */
export const hasFees = (fees: AccountFees): boolean => fees.kind === "terms" || fees.table.lines.length > 0;

export interface InstitutionPageData {
  readonly id: string;
  readonly name: string;
  readonly kind: InstitutionKind;
  readonly today: string;
  /** null: no snapshot was obtained. */
  readonly tariff: TariffCardData | null;
  readonly groups: readonly ProductGroup[];
  readonly hasDeposits: boolean;
  /** The bank's own 447 page, from the rule base. */
  readonly rateTable: { readonly href: string } | null;
  /** Names the catalogue records for this institution (data/catalog/), with where and when seen. */
  readonly catalogue: readonly { readonly id: string; readonly names: readonly string[]; readonly where: string; readonly seen: SiteValue }[];
  readonly rules: Readonly<Record<string, RuleRecord>>;
  /** The records those rules' cards point at whose figures fill their slots, which the page ships in full (`pointedShipment`): only chips and cards read them. */
  readonly pointed: Readonly<Record<string, RuleRecord>>;
  /** The heads of the other rules they point at: a chip names its rule from them, and its card is fetched when tapped. */
  readonly heads: Readonly<Record<string, RuleHead>>;
  /** The glossary cards behind the "?" of its tables' heads (a deposit's rate), by their Hebrew names. */
  readonly helpTerms: Readonly<Record<string, TermRow>>;
  /** What the site found in the company's own documents (D30): the records that name it, by topic; `company` is its registry id. */
  readonly terms: { readonly groups: readonly { readonly key: string; readonly title: string; readonly ids: readonly string[] }[]; readonly company: string | null; readonly pageCompanies: readonly string[]; readonly name: string; readonly dimensions: Readonly<Record<string, string>> };
}
