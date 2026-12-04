// The fund the engine runs for a fund record (`fundOf`): its fees, tracking difference, spread, promotions, distribution, domicile,
// principal currency, a Tel Aviv line's currency and unit price, read from `data/funds/`, with the record's distribution (A-10) and the exposure's F-107 inputs. The provider workbench and
// the site build each fund they run through it. No I/O: the records arrive as data.
import { isoCurrency, isShekel, isUnitPriceUnit, unitPriceUnits, type ExposureRecord, type FundRecord, type ValueObject } from "@finance-tool/schema";
import { comparedYears, shortfallBeyondFees, trackingBeyondFees, variableForward, type GapList } from "../formulas/fund-gap.ts";
import type { Fund } from "../ledgers/securities.ts";
import { RecordInputError } from "../resolver.ts";
import type { ForeignInvestmentFundStatement, TaxIndexStatement } from "../result.ts";
import { distributionCountryOf } from "./fund-country.ts";
import { collectedParts, insideTaxOf, type CollectedDividends, type IndexDividends, type InsideTaxCase } from "./inside-tax.ts";

function fraction(vo: ValueObject | null | undefined, unit: ValueObject["unit"], what: string): number | undefined {
  if (!vo || vo.value === null) return undefined;
  if (vo.unit !== unit) throw new RecordInputError(`${what}: unit is ${vo.unit}, expected ${unit}`);
  if (typeof vo.value !== "number") throw new RecordInputError(`${what}: value ${JSON.stringify(vo.value)} is not a number`);
  return vo.value / 100;
}

/** The drag part each fee a promotion may lower is charged in (F-10, F-121). */
const PROMOTED_PART = { fixed_management: "management", variable_management: "variable", trustee: "trustee" } as const;

/** The fund's listed fixed, variable and trustee fees together, as an annual fraction (0 for a fee not collected). */
export function sumFees(rec: FundRecord): number {
  const v = (x: FundRecord["fees"]["trustee"]) => (x && typeof x.value === "number" ? x.value / 100 : 0);
  return v(rec.fees.fixed_management) + v(rec.fees.variable_management) + v(rec.fees.trustee);
}

/** A-10 as the record holds it: the yield as a fraction and the payments a year; undefined when the record has none. */
export function recordDistribution(rec: Pick<FundRecord, "id" | "distribution">): { yield: number; perYear: number } | undefined {
  if (!rec.distribution) return undefined;
  const y = fraction(rec.distribution.yield, "pct_per_year", `fund ${rec.id} distribution.yield`);
  return y === undefined ? undefined : { yield: y, perYear: rec.distribution.per_year };
}

/**
 * The fund's exposure's US part (`us_dividends`), as fractions: the dividend yield of the index's US shares and their share of the index
 * (1 when the record gives no weight: an index of US companies). Undefined when the exposure has no yield.
 */
export function usDividendsOf(exposure: Pick<ExposureRecord, "id" | "us_dividends"> | undefined): { yield: number; weight: number } | undefined {
  const u = exposure?.us_dividends;
  const y = fraction(u?.yield, "pct_per_year", `exposure ${exposure?.id} us_dividends.yield`);
  if (y === undefined) return undefined;
  const w = u?.weight ? fraction(u.weight, "pct", `exposure ${exposure?.id} us_dividends.weight`) : 1;
  return w === undefined ? undefined : { yield: y, weight: w };
}

/**
 * F-04, D84: the tax index the fund's own Israeli prospectus annex states under its ruling (`tax_ruling.index`), as the fund's statement:
 * the main currency's exchange rate (the data check holds the currency to the record's own and the exposure's) or the CPI. Undefined where the annex states none.
 */
export function taxIndexStatementOf(rec: Pick<FundRecord, "tax_ruling">): TaxIndexStatement | undefined {
  const ruling = rec.tax_ruling;
  const index = ruling?.index;
  if (!ruling || !index) return undefined;
  const at = { term: "tax-index", source: ruling.source, page: index.page, quote: index.quote, checked: index.checked } as const;
  return index.basis === "main-currency" ? { ...at, index: "fx", currency: index.currency } : { ...at, index: "cpi" };
}

/**
 * TXF-11, D120: the ruling a fund's own Tel Aviv annex reports, where its runs are taxed at sale on it rather than on the site's reading
 * (G-18): only a Tel Aviv line's (`tase-foreign-fund`), and only one that pays nothing out. The annex covers the units listed in Tel Aviv;
 * the same units bought at a foreign broker are outside it, so their record may carry the ruling and their runs rest on the reading.
 * The engine's runs and the site's labels both ask this.
 */
export function saleOnlyRulingOf(rec: Pick<FundRecord, "tax_ruling" | "distribution_policy">, kind: Fund["kind"]): FundRecord["tax_ruling"] {
  return kind === "tase-foreign-fund" && rec.distribution_policy === "accumulating" ? rec.tax_ruling : undefined;
}

/**
 * TXS-14, D119: the fund's own document naming it a foreign-investment fund with its principal currency (`tax_status.foreign_investment_fund`
 * holding a currency code), as the fund's statement. Undefined where the record says it is not one, or does not know.
 */
export function foreignInvestmentFundStatementOf(rec: Pick<FundRecord, "tax_status">): ForeignInvestmentFundStatement | undefined {
  const status = rec.tax_status.foreign_investment_fund;
  return typeof status?.value === "string" ? { term: "foreign-investment-fund", currency: status.value, source: status.source, checked: status.checked } : undefined;
}

/** What `fundOf` reads beside the record and its kind; each left out where the caller has none. */
export interface FundOfOptions {
  /** A-10: the distribution the run pays out (yield and payments a year), for a fund that distributes. */
  distribution?: { yield: number; perYear: number };
  /** W-8BEN on file with the US payer (TXF-12, TXF-13): absent, taken as given (D121); `false` where the person said it was not. */
  w8ben?: boolean;
  /** The list the fund is ranked on, for F-92 (d); without it a gross benchmark gives no A-07 from its years. */
  list?: GapList;
  /** What the site holds of the index's dividends (`dividendsOf`, or an added index's place and yield): F-107's and F-133's inputs. */
  dividends?: IndexDividends;
  /**
   * The exposure's currency where it is not the shekel: the candidate principal currency of an Israeli fund whose record says its status as
   * a foreign-investment fund is not known (F-04), and the currency a fund bought abroad in another one moves with (F-65).
   */
  foreignCurrency?: string;
  /** F-20: the kind of the exposure the fund follows, which keeps a bond fund's distribution on the reading whatever its form (TXF OQ14). */
  exposureKind?: Fund["exposureKind"];
  /** The site read none of the fund's own documents: a fund the person typed (D44), whose record holds only what was typed (F-04, `Fund.notKnown`). */
  typed?: boolean;
}

/** The fund the engine runs for a record, and the fee fields the record leaves empty. */
export function fundOf(rec: FundRecord, kind: Fund["kind"], { distribution: dist, w8ben, list, dividends, foreignCurrency, exposureKind, typed }: FundOfOptions = {}) {
  const notCollected: string[] = [];
  const f = rec.fees;
  const get = (key: keyof FundRecord["fees"], unit: ValueObject["unit"]) => {
    const v = fraction(f[key], unit, `fund ${rec.id} fees.${key}`);
    if (v === undefined) notCollected.push(key);
    return v;
  };
  const management = get("fixed_management", "pct_per_year");
  const trustee = get("trustee", "pct_per_year");
  const listedVariable = get("variable_management", "pct_per_year");
  // A-07: the published 12-month figure when the record has one, else F-92 from the yearly returns the fund's report prints
  const published = fraction(f.tracking_difference_12m, "pct_per_year", `fund ${rec.id} fees.tracking_difference_12m`);
  const years = comparedYears(rec.tracking_record, list);
  const fromReports = published === undefined && years ? trackingBeyondFees(years, sumFees(rec)) : null;
  // F-92 (b): where A-07 comes from the reports, measured against the fees charged, the variable fee counted forward is the mean
  // charged in the record's years at today's rate; a record without such years (a foreign one, or a rate new this year) keeps the listed rate
  const charged = fromReports !== null && rec.tracking_record ? variableForward(rec.tracking_record.years, rec.tracking_record.variable_rate_since) : null;
  const variable = charged ?? listedVariable;
  if (charged !== null && listedVariable === undefined) notCollected.splice(notCollected.indexOf("variable_management"), 1);
  const tracking = published ?? fromReports ?? get("tracking_difference_12m", "pct_per_year");
  const spread = get("median_spread", "pct_of_trade");
  const withholding = get("fund_level_withholding_drag", "pct_per_year");
  // A-11 and F-133: the case of the tax on what the fund receives from its index, which sets F-133 (b)'s A-07 in place of F-92 (b)'s
  const inside = insideTaxCaseOf(rec, { dividends, list, typed: typed === true, published: published !== undefined });
  const fromNet = inside.kind === "counted" && inside.tax.years !== undefined;
  const drag: NonNullable<Fund["drag"]> = {};
  if (management !== undefined) drag.management = management;
  if (trustee !== undefined) drag.trustee = trustee;
  if (variable !== undefined) drag.variable = variable;
  if (tracking !== undefined && !fromNet) drag.tracking = tracking;
  // the record's own figure stands as A-11 where its case does not set it against its years (F-107 (a), F-133 (b))
  if (withholding !== undefined && inside.kind !== "counted") drag.foreignWithholding = withholding;
  // F-121: a fee lowered for a stated period, charged at the promotion's rate in the months it covers
  const promotions = (rec.promotions ?? []).flatMap((p) => {
    const rate = fraction(p.rate, "pct_per_year", `fund ${rec.id} promotions.${p.fee}`);
    return rate === undefined || !p.rate.effective_from || !p.rate.effective_to ? [] : [{ part: PROMOTED_PART[p.fee], rate, from: p.rate.effective_from, to: p.rate.effective_to }];
  });
  if (promotions.length) drag.promotions = promotions;
  // A-11 by F-107 and F-133 where the method counts it: the run reads the rates from the rules; the record's own figure, where it holds
  // one, is `foreignWithholding` above
  if (inside.kind === "counted") {
    drag.insideTax = inside.tax;
    const missing = notCollected.indexOf("fund_level_withholding_drag");
    if (missing >= 0) notCollected.splice(missing, 1);
  }
  const fund: Fund = { kind, drag };
  // A-08: half of the published median bid-ask spread.
  if (spread !== undefined) fund.halfSpread = spread / 2;
  if (dist) fund.distribution = dist;
  const domicile = distributionCountryOf(rec.domicile);
  if (domicile) fund.domicile = domicile;
  // F-20, D85: the form the fund's own document names, which settles whether its distribution is a dividend
  if (rec.legal_structure) fund.legalStructure = rec.legal_structure.form;
  if (exposureKind !== undefined) fund.exposureKind = exposureKind;
  if (w8ben !== undefined) fund.w8ben = w8ben;
  // E1, F-109: the price of one unit, in the unit's currency, for per-share commissions and whole units; a price in agorot (a typed TASE
  // unit's, as TASE quotes it, ETF-92) is a hundredth of a shekel.
  const price = rec.share_price;
  if (price && typeof price.value === "number") {
    if (!isUnitPriceUnit(price.unit)) throw new RecordInputError(`fund ${rec.id} share_price: unit is ${price.unit}, expected a currency`);
    const read = unitPriceUnits[price.unit];
    fund.sharePrice = price.value * read.scale;
    fund.sharePriceCurrency = read.code;
  }
  // F-04, D84: the index a Tel Aviv line's own annex states; a record of the same units bought abroad may carry it, and keeps TXF-03
  const stated = kind === "tase-foreign-fund" ? taxIndexStatementOf(rec) : undefined;
  if (stated) fund.statedIndex = stated;
  // F-04, TXF OQ10: the record's own currency, whose exchange rate is one reading of the index of a Tel Aviv line whose annex states none,
  // which a run reads where the site does not know the fund
  if (kind === "tase-foreign-fund") fund.recordCurrency = isoCurrency(rec.currency);
  // F-65: a fund bought abroad in a foreign currency other than its index's moves with the index's currency, unless it neutralises it into
  // its own (a hedged class, ETF-109); either way its tax index is open between the two (TXF OQ34, TXF-63). The currency it is bought in is
  // its record's own (a typed fund's, the one it is bought in)
  const own = isoCurrency(rec.currency);
  if (kind === "foreign-fund" && foreignCurrency !== undefined && !isShekel(own) && own !== foreignCurrency) fund.indexCurrency = { code: foreignCurrency, moves: rec.hedged === true ? "line" : "index" };
  // TXS-14, F-04: the principal currency the fund's own documents name, which the run takes as the site's reading (D119); where its record
  // says the status is not known (`value: null`), the exposure's foreign currency as the candidate, so the run meets both readings rather
  // than reading the gap as either answer
  const status = rec.tax_status.foreign_investment_fund;
  const named = foreignInvestmentFundStatementOf(rec);
  const principal = named ? named.currency : status?.value === null ? foreignCurrency : undefined;
  if (kind === "israeli-fund" && principal !== undefined) fund.principalCurrency = principal;
  if (kind === "israeli-fund" && named) fund.foreignInvestmentFund = named;
  // F-04: what the site does not know of the fund beside an open tax index, which keeps it from the site's reading (D119) and which the
  // doubt on a cautious figure says
  if (typed) fund.notKnown = "documents";
  else if (kind === "israeli-fund" && principal !== undefined && status?.value === null) fund.notKnown = "status";
  // TXF-11: a Tel Aviv line whose own annex reports a ruling that taxes it at sale and on distributions only
  if (saleOnlyRulingOf(rec, kind)) fund.saleOnlyRuling = true;
  return { fund, notCollected, hasManagement: management !== undefined };
}

/** What `insideTaxCaseOf` reads beside the record. */
export interface InsideTaxContext {
  dividends: IndexDividends | undefined;
  list: GapList | undefined;
  typed: boolean;
  /** The record holds a published 12-month gap (`fees.tracking_difference_12m`). */
  published: boolean;
}

/**
 * The case of a fund record's inside tax (method A-11, F-107, F-133, `insideTaxOf`), from the record (its own withholding figure, the kind
 * of tracking asset its document names), its index and its years as F-92 (d) compares them: against a net benchmark, F-92 (b)'s shortfall
 * before its floor; against a gross one, counted in the gap. The run (`fundOf`) and every label read it here.
 */
export function insideTaxCaseOf(rec: FundRecord, { dividends, list, typed, published }: InsideTaxContext): InsideTaxCase {
  const years = published ? null : comparedYears(rec.tracking_record, list);
  const tracksNet = rec.tracking_record?.benchmark.dividends === "net";
  const net = years && tracksNet ? shortfallBeyondFees(years, sumFees(rec)) : null;
  const withholding = fraction(rec.fees.fund_level_withholding_drag, "pct_per_year", `fund ${rec.id} fees.fund_level_withholding_drag`) ?? null;
  return insideTaxOf(
    { domicile: rec.domicile, replication: rec.replication?.method ?? null, distribution: rec.distribution_policy, withholding, publishedGap: published, tracksNet, typed },
    dividends,
    { net: net === null ? null : { shortfall: net }, gross: years !== null && rec.tracking_record?.benchmark.dividends === "gross" },
  );
}

/** What the site holds of a collected index's dividends (F-107, F-133): its US part and the rule of its net version's deduction. */
export function dividendsOf(exposure: Pick<ExposureRecord, "id" | "us_dividends" | "net_deduction_rule"> | undefined): CollectedDividends {
  return { source: "collected", parts: collectedParts(usDividendsOf(exposure)), netRule: exposure?.net_deduction_rule ?? null };
}
