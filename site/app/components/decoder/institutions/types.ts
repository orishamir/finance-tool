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
export const distributionRuleIds = (kind: InstitutionKind): string[] => (kind === "bank" ? ["MF-24", "MF-26"] : ["MF-24"]);

/** One row of the companies list's "בנקים ובתי השקעות" heading. */
export interface InstitutionRow {
  id: string;
  name: string;
  kind: InstitutionKind;
  /** What the price list prints as its date (kit TariffDate); null when no snapshot was obtained. */
  dated: TariffDated | null;
  missing: boolean;
  /** No snapshot at all (a bank known only from its deposit records). */
  noSnapshot: boolean;
}

/** The number or word of one record label, ready to show. `rules` are the chips that go under it. */
export interface ProductRowData {
  id: string;
  /** The name as the 447 page prints it. */
  name: string;
  model: string | null;
  alsoCalled: string[];
  type447: string;
  wrapperId: string;
  currentAccount: boolean;
  term: SiteValue;
  rateType: "fixed" | "variable";
  anchor: string | null;
  spread: SiteValue | null;
  rate: SiteValue;
  asOf: SiteValue;
  /** The page's "נכון ליום" is after the day the record was read. */
  asOfAfterRead: boolean;
  linkage: "none" | "cpi" | "fx";
  linkageValue: SiteValue;
  taxBucket: SiteValue;
  amountMin: SiteValue;
  amountMax: SiteValue | null;
  /** How the amount at each bound stands, where the bank's table says (F-108): "(לא כולל)" after a top, "מעל" before a bottom. */
  amountEdges: { min_edge?: "excluded" | "unknown"; max_edge?: "excluded" | "unknown" };
  /** The bank's own printed words about a break (its quoted passages), never the record's English note. */
  breakTerms: { penalty: "none" | "with_penalty" | "not_allowed"; quotes: string[]; rules: string[] };
  exitPoints: ExitPoints;
  autoRenew: { value: boolean; maxRenewals: number | null };
  /** The deposit's kinds (`variant`): each a label on its row. */
  variant: DepositVariant[];
  /** The conditions the bank prints, in plain Hebrew (`conditions_he`), or null. */
  conditions: string | null;
  /** The bank prints that it offers no interest on the product, in place of a rate (`no_interest`, BANK-09); its rate is then 0. */
  noInterest: boolean;
  /** An open doubt about the record (`doubt_he`), or null. */
  doubt: string | null;
  /** The field the doubt is about (`doubt_on`; the rate where the record names none): a current account's card shows it under that line. Absent with no doubt. */
  doubtOn?: "rate" | "term_months" | "amount_range" | "linkage" | "exits" | "break";
  /** The bank's table the record was read from: a kind's sheet links to it. */
  table: { url: string; title: string };
  stale: boolean;
  snapshot: string;
}

export interface ProductGroup {
  wrapperId: string;
  wrapperName: string;
  products: ProductRowData[];
  /** The oldest and the newest "נכון ליום" of this product's records: each product's rates are as of their own records' dates, not another product's. */
  asOf: DateSpan<SiteValue> | null;
}

export type LineBase = "trade" | "custody" | "fx" | "fixed_period";

export interface TariffLineRow {
  id: string;
  base: LineBase;
  /** Instrument class words (copy 8.0) the line applies to, in the tariff's order. */
  classes: string[];
  channel: "direct" | "branch" | null;
  /** The price list's own name for a plan or sub-class (IBKR Pro Fixed or Tiered): what tells two lines of one fee apart; null on the standard line. */
  band: string | null;
  /** A conversion between two foreign currencies, by the price list's words (the ranking reads the shekel line, lib/providers `isFxToFx`). */
  fxToFx: boolean;
  /** A distribution fee ("עמלת הפצה"), by the price list's words: the fund manager pays it under a distribution agreement (MF-24), and a bank may charge the holder without one (MF-26); grouped and named apart. */
  distribution: boolean;
  rate: SiteValue;
  period: "month" | "quarter" | "year" | null;
  min: SiteValue | null;
  max: SiteValue | null;
  /**
   * What a custody maximum applies to (data-schema §3.6a item 2): each security, the whole deposit, or a list that does not say (`max_per`),
   * with where the words that say it stand when that is another document than the one the maximum quotes (`max_per_source`: the house's
   * own sheet in TASE's fee calculator); null on other lines.
   */
  maxScope: { per: NonNullable<FeeLine["max_per"]>; where: TariffLineRow["where"] } | null;
  /** A second custody maximum, on the whole deposit, beside a maximum on each security (`max_deposit`); null where the list prints none. */
  maxDeposit: SiteValue | null;
  /** Where the rate stands (D57): its document, the page of a PDF, the quoted words of a web page; `tariff` when it is the record's own price list. */
  where: { url: string; title: string; page?: number; fragment?: TextFragment; tariff: boolean } | null;
  /** A flat price for an order or a conversion up to a sum (the record's `flat_up_to`, F-12, F-13), with where it stands; a larger one pays the rate and its bounds. */
  flat: { amount: SiteValue; upTo: SiteValue; where: TariffLineRow["where"] } | null;
  /** A conversion's spread: printed ("עד 0.7%"), or not limited by the documents (D56: never zero); null when the line has none. */
  spread: SiteValue | "not_limited" | null;
  /** The open questions of the rule base the line's price rests on (data-schema §3.6), each a chip beside the line. */
  questions?: string[];
  /** What the house charged on average for the line's kind of fee (F-122), for reference only; absent where its sheet prints none. */
  average?: ColumnAverage;
}

/** Whether a kind of holding can be bought at the house, from its own documents (S3), with the reason when the documents leave it open. */
export interface AvailabilityRow {
  classes: string[];
  state: "yes" | "no" | "unknown";
  reason: string | null;
  source: { url: string; title: string; page?: number };
  /** The rules the record names for this state (its `rule_ids`): the state's word opens them (D105). */
  rules?: readonly string[];
}

export interface TariffCardData {
  missing: boolean;
  /** Why the price list is missing, in the record's Hebrew (`missing_reason_he`); the English `missing_reason` is the working note and stays in the record. */
  reasonHe: string | null;
  title: string;
  url: string;
  format: string;
  /** What the price list prints as its date (kit TariffDate), and that date as a figure where it prints one (the whole's or the part's). */
  dated: TariffDated;
  published: SiteValue | null;
  snapshot: SiteValue;
  stale: boolean;
  /** Every line of the price list, in its order. */
  lines: TariffLineRow[];
  minimum: SiteValue | null;
  regulator: "BoI" | "ISA" | "CMA" | "foreign";
  /** S1: a foreign broker's regulator in Hebrew. */
  foreignRegulator?: string;
  tase: boolean;
  protection: { id: string; title: string }[];
  notice: string[];
  providerName: string;
  /** Who pays the card's prices (a bank's or broker's record says so). */
  priceFor: string | null;
  availability: AvailabilityRow[];
  /** The period and the page of the averages its lines show (F-122); absent where the house has none. */
  averages?: { from: string; to: string; page: { url: string } };
  /** What the house's documents hold and its prices leave out (D106), or null where the record lists nothing. */
  leftOut?: LeftOutView | null;
}

/** A price list as a securities account's card draws it around its fees: all of it but what its fees hold (`AccountFees`). */
export type TariffHead = Omit<TariffCardData, "lines" | "averages" | "leftOut">;

/**
 * A securities account's fees as its card draws them: the house's terms where its latest list fills a deal (`HouseTermsData`), else the
 * price list's table, its lines with the period and page of their averages and what its prices leave out.
 */
export type AccountFees = { kind: "terms"; terms: HouseTermsData } | { kind: "table"; table: Pick<TariffCardData, "lines" | "averages" | "leftOut"> };

/** A price list split into its head and its fees: the house's terms where they fill a deal (`terms`), else its table. */
export function accountOf(tariff: TariffCardData, terms: HouseTermsData | null): { tariff: TariffHead; fees: AccountFees } {
  const { lines, averages, leftOut, ...head } = tariff;
  const table = { lines, ...(averages ? { averages } : {}), ...(leftOut !== undefined ? { leftOut } : {}) };
  return { tariff: head, fees: terms ? { kind: "terms", terms } : { kind: "table", table } };
}

/** Whether a card has fees to draw: a house's terms always have; a table, where the price list prints a line. */
export const hasFees = (fees: AccountFees): boolean => fees.kind === "terms" || fees.table.lines.length > 0;

export interface InstitutionPageData {
  id: string;
  name: string;
  kind: InstitutionKind;
  today: string;
  /** null: no snapshot was obtained. */
  tariff: TariffCardData | null;
  groups: ProductGroup[];
  hasDeposits: boolean;
  /** The bank's own 447 page, from the rule base. */
  rateTable: { href: string } | null;
  /** Names the catalogue records for this institution (data/catalog/), with where and when seen. */
  catalogue: { id: string; names: string[]; where: string; seen: SiteValue }[];
  rules: Record<string, RuleRecord>;
  /** The records those rules' cards point at whose figures fill their slots, which the page ships in full (`pointedShipment`): only chips and cards read them. */
  pointed: Record<string, RuleRecord>;
  /** The heads of the other rules they point at: a chip names its rule from them, and its card is fetched when tapped. */
  heads: Record<string, RuleHead>;
  /** The glossary cards behind the "?" of its tables' heads (a deposit's rate), by their Hebrew names. */
  helpTerms: Record<string, TermRow>;
  /** What the site found in the company's own documents (D30): the records that name it, by topic; `company` is its registry id. */
  terms: { groups: { key: string; title: string; ids: string[] }[]; company: string | null; pageCompanies: string[]; name: string; dimensions: Record<string, string> };
}
