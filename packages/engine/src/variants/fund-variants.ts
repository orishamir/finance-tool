// The fund the engine runs for a fund record (`fundOf`): its fees, tracking difference, spread, promotions, distribution, domicile,
// principal currency, a Tel Aviv line's currency and unit price, read from `data/funds/`, with the record's distribution (A-10) and the exposure's F-107 inputs. The provider workbench and
// the site build each fund they run through it. No I/O: the records arrive as data.
import { isoCurrency, isShekel, isUnitPriceUnit, unitPriceUnits, type ExposureRecord, type FundRecord, type ValueObject } from "@finance-tool/schema";
import { comparedYears, type EnteredTracking, shortfallBeyondFees, shortfallOfGap, variableForward, type GapYear, type TrackingRecordLike } from "../formulas/fund-gap.ts";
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
export function recordDistribution(rec: Pick<FundRecord, "id" | "distribution">): { readonly yield: number; readonly perYear: number } | undefined {
  if (!rec.distribution) return undefined;
  const y = fraction(rec.distribution.yield, "pct_per_year", `fund ${rec.id} distribution.yield`);
  return y === undefined ? undefined : { yield: y, perYear: rec.distribution.per_year };
}

/**
 * The fund's exposure's US part (`us_dividends`), as fractions: the dividend yield of the index's US shares and their share of the index
 * (1 when the record gives no weight: an index of US companies). Undefined when the exposure has no yield.
 */
export function usDividendsOf(exposure: Pick<ExposureRecord, "id" | "us_dividends"> | undefined): { readonly yield: number; readonly weight: number } | undefined {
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
  readonly distribution?: { readonly yield: number; readonly perYear: number };
  /** W-8BEN on file with the US payer (TXF-12, TXF-13): absent, taken as given (D121); `false` where the person said it was not. */
  readonly w8ben?: boolean;
  /** What the site holds of the index's dividends (`dividendsOf`, or an added index's place and yield): F-107's and F-133's inputs. */
  readonly dividends?: IndexDividends;
  /**
   * The exposure's currency where it is not the shekel: the candidate principal currency of an Israeli fund whose record says its status as
   * a foreign-investment fund is not known (F-04), and the currency a fund bought abroad in another one moves with (F-65).
   */
  readonly foreignCurrency?: string;
  /** F-20: the kind of the exposure the fund follows, which keeps a bond fund's distribution on the reading whatever its form (TXF OQ14). */
  readonly exposureKind?: Fund["exposureKind"];
  /** The site read none of the fund's own documents: a fund the person typed (D44), whose record holds only what was typed (F-04, `Fund.notKnown`). */
  readonly typed?: boolean;
}

/** The fund the engine runs for a record, and the fee fields the record leaves empty. */
export function fundOf(rec: FundRecord, kind: Fund["kind"], { distribution: dist, w8ben, dividends, foreignCurrency, exposureKind, typed }: FundOfOptions = {}) {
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
  const gap = published === undefined ? comparedGapOf(rec) : null;
  const fromReports = gap ? Math.max(0, gapShortfall(gap, sumFees(rec))) : null;
  // F-92 (b): where A-07 comes from the reports, measured against the fees charged, the variable fee counted forward is the mean
  // charged in the record's years at today's rate; a record without such years (a foreign one, a rate new this year, an entered gap)
  // keeps the listed rate
  const charged = gap?.kind === "years" && rec.tracking_record ? variableForward(rec.tracking_record.years, rec.tracking_record.variable_rate_since) : null;
  const variable = charged ?? listedVariable;
  if (charged !== null && listedVariable === undefined) notCollected.splice(notCollected.indexOf("variable_management"), 1);
  const tracking = published ?? fromReports ?? get("tracking_difference_12m", "pct_per_year");
  const spread = get("median_spread", "pct_of_trade");
  const withholding = get("fund_level_withholding_drag", "pct_per_year");
  // A-11 and F-133: the case of the tax on what the fund receives from its index, whose years set A-07 in place of F-92 (b)'s (F-133 (b),
  // (e))
  const inside = insideTaxCaseOf(rec, { dividends, typed: typed === true, published: published !== undefined });
  const fromNet = inside.kind === "counted" && inside.tax.years !== undefined;
  // A-11 by F-107 and F-133 where the method counts it: the run reads the rates from the rules; the record's own figure, where it holds
  // one, is `foreignWithholding` below
  const counted = inside.kind === "counted" ? inside.tax : null;
  // F-121: a fee lowered for a stated period, charged at the promotion's rate in the months it covers
  const promotions = (rec.promotions ?? []).flatMap((p) => {
    const rate = fraction(p.rate, "pct_per_year", `fund ${rec.id} promotions.${p.fee}`);
    return rate === undefined || !p.rate.effective_from || !p.rate.effective_to ? [] : [{ part: PROMOTED_PART[p.fee], rate, from: p.rate.effective_from, to: p.rate.effective_to }];
  });
  const drag: NonNullable<Fund["drag"]> = {
    ...(management !== undefined ? { management } : {}),
    ...(trustee !== undefined ? { trustee } : {}),
    ...(variable !== undefined ? { variable } : {}),
    ...(tracking !== undefined && !fromNet ? { tracking } : {}),
    // F-92 (d): a gap whose index's version is not said, by the fund's documents or by the person, runs at the net reading, which the run
    // says where the gross one would charge less
    ...(gap && !gap.said ? { gapVersionNotSaid: gap.kind } : {}),
    // the record's own figure stands as A-11 where no case is counted (F-107 (a)); years against a net index carry the fund's tax instead
    // (F-133 (b))
    ...(withholding !== undefined && counted === null ? { foreignWithholding: withholding } : {}),
    ...(promotions.length ? { promotions } : {}),
    ...(counted !== null ? { insideTax: counted } : {}),
  };
  if (counted !== null) {
    const missing = notCollected.indexOf("fund_level_withholding_drag");
    if (missing >= 0) notCollected.splice(missing, 1);
  }
  const domicile = distributionCountryOf(rec.domicile);
  // E1, F-109: the price of one unit, in the unit's currency, for per-share commissions and whole units
  const price = rec.share_price;
  const priced = price && typeof price.value === "number" ? sharePriceOf(rec.id, price.value, price.unit) : null;
  // F-04, D84: the index a Tel Aviv line's own annex states; a record of the same units bought abroad may carry it, and keeps TXF-03
  const stated = kind === "tase-foreign-fund" ? taxIndexStatementOf(rec) : undefined;
  // F-65: a fund bought abroad in a foreign currency other than its index's moves with the index's currency, unless it neutralises it into
  // its own (a hedged class: ETF-109 for an Irish UCITS, the site's assumption for another); either way its tax index is open between the two (TXF OQ34, TXF-63). The currency it is bought in is
  // its record's own (a typed fund's, the one it is bought in on the line the person named)
  const own = isoCurrency(rec.currency);
  // TXS-14, F-04: the principal currency the fund's own documents name, which the run takes as the site's reading (D119); where its record
  // says the status is not known (`value: null`), the exposure's foreign currency as the candidate, so the run meets both readings rather
  // than reading the gap as either answer
  const status = rec.tax_status.foreign_investment_fund;
  const named = foreignInvestmentFundStatementOf(rec);
  const principal = named ? named.currency : status?.value === null ? foreignCurrency : undefined;
  const fund: Fund = {
    kind,
    drag,
    // A-08: half of the published median bid-ask spread.
    ...(spread !== undefined ? { halfSpread: spread / 2 } : {}),
    ...(dist ? { distribution: dist } : {}),
    ...(domicile ? { domicile } : {}),
    // F-20, D85: the form the fund's own document names, which settles whether its distribution is a dividend
    ...(rec.legal_structure ? { legalStructure: rec.legal_structure.form } : {}),
    ...(exposureKind !== undefined ? { exposureKind } : {}),
    ...(w8ben !== undefined ? { w8ben } : {}),
    ...priced,
    ...(stated ? { statedIndex: stated } : {}),
    // F-04, TXF OQ10: the record's own currency, whose exchange rate is one reading of the index of a Tel Aviv line whose annex states
    // none, which a run reads where the site does not know the fund
    ...(kind === "tase-foreign-fund" ? { recordCurrency: own } : {}),
    ...(kind === "foreign-fund" && foreignCurrency !== undefined && !isShekel(own) && own !== foreignCurrency ? { indexCurrency: { code: foreignCurrency, moves: rec.hedged === true ? "line" : "index" } } : {}),
    ...(kind === "israeli-fund" && principal !== undefined ? { principalCurrency: principal } : {}),
    ...(kind === "israeli-fund" && named ? { foreignInvestmentFund: named } : {}),
    // F-04: what the site does not know of the fund beside an open tax index, which keeps it from the site's reading (D119) and which the
    // doubt on a cautious figure says
    ...(typed ? { notKnown: "documents" } : kind === "israeli-fund" && principal !== undefined && status?.value === null ? { notKnown: "status" } : {}),
    // TXF-11: a Tel Aviv line whose own annex reports a ruling that taxes it at sale and on distributions only
    ...(saleOnlyRulingOf(rec, kind) ? { saleOnlyRuling: true } : {}),
  };
  return { fund, notCollected, hasManagement: management !== undefined };
}

/** E1, F-109: a unit's price in the unit's currency, read from the record's figure; a price in agorot (a Tel Aviv unit's, as TASE quotes it,
 * ETF-92) is a hundredth of a shekel. */
function sharePriceOf(id: string, value: number, unit: string): { readonly sharePrice: number; readonly sharePriceCurrency: string } {
  if (!isUnitPriceUnit(unit)) throw new RecordInputError(`fund ${id} share_price: unit is ${unit}, expected a currency`);
  const read = unitPriceUnits[unit];
  return { sharePrice: value * read.scale, sharePriceCurrency: read.code };
}

/** What `insideTaxCaseOf` reads beside the record. */
export interface InsideTaxContext {
  readonly dividends: IndexDividends | undefined;
  readonly typed: boolean;
  /** The record holds a published 12-month gap (`fees.tracking_difference_12m`). */
  readonly published: boolean;
}

/**
 * The case of a fund record's inside tax (method A-11, F-107, F-133, `insideTaxOf`), from the record (its own withholding figure, the kind
 * of tracking asset its document names), its index and its years as F-92 (d) compares them: against a net benchmark, F-92 (b)'s shortfall
 * before its floor; against a gross one, counted in the gap. The run (`fundOf`) and every label read it here.
 */
export function insideTaxCaseOf(rec: FundRecord, { dividends, typed, published }: InsideTaxContext): InsideTaxCase {
  const gap = published ? null : comparedGapOf(rec);
  // the fund's own document names a net index, or the person said so of a fund they typed
  const tracksNet = (rec.tracking_record ? rec.tracking_record.benchmark.dividends : rec.entered_tracking?.benchmark) === "net";
  const withholding = fraction(rec.fees.fund_level_withholding_drag, "pct_per_year", `fund ${rec.id} fees.fund_level_withholding_drag`) ?? null;
  // F-133 (f): a gap the person entered against the net version, said so, with what that version took off in the same years
  const measured = gap?.kind === "entered" && gap.benchmark === "net" && gap.said ? enteredTrackingOf(rec)?.deduction : null;
  return insideTaxOf(
    { domicile: rec.domicile, replication: rec.replication?.method ?? null, distribution: rec.distribution_policy, withholding, publishedGap: published, tracksNet, typed },
    dividends,
    { net: gap?.benchmark === "net" ? { shortfall: gapShortfall(gap, sumFees(rec)) } : null, gross: gap?.benchmark === "gross", ...(typeof measured === "number" ? { measured: measured / 100 } : {}) },
  );
}

/**
 * What a fund's gap to its index rests on (F-92 (d)): the years its report prints (`years`), or, for a fund the person typed, the gap they
 * entered (`entered`, F-92 (a)); a typed fund has no years and a collected one nothing entered (the data check, data-schema §3.5). Either is
 * always compared, at the version of the index it is measured against (`GapVersion`).
 */
export type ComparedGap = ({ readonly kind: "years"; readonly years: readonly GapYear[] } | { readonly kind: "entered"; readonly gap: number }) & GapVersion;

/** A typed fund's gap as F-92 (d) compares it (`ComparedGap`). */
export type EnteredGap = Extract<ComparedGap, { readonly kind: "entered" }>;

/**
 * F-92 (d): the version of the index a gap is read against. Net or gross as the fund's documents, or the person, say it (`said`); where
 * neither says it, the net reading (`said: false`), which charges at least what the gross one would, as D ≥ 0 and w ≥ 0: the cautious end
 * of the two versions the fund may use (ETF-10), one rule for a collected fund and a typed one.
 */
export type GapVersion = ({ readonly benchmark: "gross"; readonly said: true } | { readonly benchmark: "net"; readonly said: boolean }) & { readonly read?: GapVersionRead };

/** F-92 (e): a version read from the record's printed index returns: the provider's rule it rests on and the documented records it was set beside. */
export interface GapVersionRead {
  readonly rule_ids: readonly string[];
  readonly from: readonly string[];
}

/**
 * F-92 (d): the version a gap is read against (`GapVersion`), from how the benchmark counts dividends, `unstated` where nothing says it; an
 * `unstated` one whose printed returns show its version (F-92 (e), `read`) is read at that version, as settled as a stated one, and says
 * it was read.
 */
export function gapVersionOf(dividends: TrackingRecordLike["benchmark"]["dividends"], read?: TrackingRecordLike["benchmark"]["read"]): GapVersion {
  if (dividends === "unstated" && read) {
    const r = { rule_ids: read.rule_ids, from: read.from };
    return read.dividends === "gross" ? { benchmark: "gross", said: true, read: r } : { benchmark: "net", said: true, read: r };
  }
  return dividends === "gross" ? { benchmark: "gross", said: true } : { benchmark: "net", said: dividends === "net" };
}

/** F-92 (d): the record's gap as compared (`ComparedGap`); null where it has none: no year in its report, and no gap entered. */
export function comparedGapOf(rec: Pick<FundRecord, "id" | "tracking_record" | "entered_tracking">): ComparedGap | null {
  const t = rec.tracking_record;
  const years = comparedYears(t);
  if (years && t) return { kind: "years", years, ...gapVersionOf(t.benchmark.dividends, t.benchmark.read) };
  const e = enteredTrackingOf(rec);
  if (!e || e.gap === null) return null;
  return { kind: "entered", gap: e.gap, ...gapVersionOf(e.benchmark) };
}

/** What a person said of a typed fund's benchmark and gap, as the engine reads it (`EnteredTracking`); undefined where they said nothing. */
export function enteredTrackingOf(rec: Pick<FundRecord, "id" | "entered_tracking">): EnteredTracking | undefined {
  const e = rec.entered_tracking;
  if (!e) return undefined;
  const pctOf = (v: ValueObject | undefined, field: string): number | null => {
    if (!v) return null;
    if (v.unit !== "pct_per_year" || typeof v.value !== "number") throw new RecordInputError(`fund ${rec.id} entered_tracking.${field}: ${JSON.stringify(v.value)} ${v.unit} is not a percent a year`);
    return v.value;
  };
  const gap = pctOf(e.gap, "gap");
  // F-133 (f): what the net version took off in the gap's years, read only beside a gap
  return { benchmark: e.benchmark, gap, deduction: gap === null ? null : pctOf(e.deduction, "deduction") };
}

/** F-92 (b)'s shortfall beyond the fees, before its floor, from a compared gap: over its years, or from the gap entered (`shortfallOfGap`). */
export function gapShortfall(g: ComparedGap, fees: number): number {
  if (g.kind === "entered") return shortfallOfGap(g.gap, fees);
  const s = shortfallBeyondFees(g.years, fees);
  if (s === null) throw new Error("F-92 (b): compared years are never empty (comparedYears)");
  return s;
}

/** What the site holds of a collected index's dividends (F-107, F-133): its US part and the rule of its net version's deduction. */
export function dividendsOf(exposure: Pick<ExposureRecord, "id" | "us_dividends" | "net_deduction_rule"> | undefined): CollectedDividends {
  return { source: "collected", parts: collectedParts(usDividendsOf(exposure)), netRule: exposure?.net_deduction_rule ?? null };
}
