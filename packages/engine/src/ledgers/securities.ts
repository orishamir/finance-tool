// Funds and ETFs held as securities: the F-08 month step and the F-09 exit, with F-10 drag, F-12 to F-14
// and F-17 costs, F-20 distributions, F-23 money-market funds and F-40 to F-43 exit tax. Also the
// brokerage account inside an IRA hishtalmut (F-51).
import { assertNever, isShekel, type ExposureRecord, type LegalStructure } from "@finance-tool/schema";
import { buyWithCash, commissionBound, convertedAtMost, convertFor, corporateEventFee, currentAccountFee, custodyFee, fixedFee, navBought, orderByAmount, orderInUnits, saleCommission, saleConversion, sumRate, tradeCommission, type Commission, type ConversionPrice, type Custody, type Sum } from "../formulas/fees.ts";
import { gapFromNet } from "../formulas/inside-tax.ts";
import { insideTaxEnds, insideTaxEndsLabel, netReadingDearer, type InsideTax } from "../variants/inside-tax.ts";
import { DISTRIBUTION_WITHHOLDING, taxesInFeeOf, type ForeignFundCountry } from "../variants/fund-country.ts";
import { distributionTax } from "../formulas/holding-tax.ts";
import { annualToMonthly, closesTaxYear, contributions, cpiAt, cpiPath, fxPath, monthOfDate, taxYearOf, type Goal } from "../formulas/time.ts";
import { promotedDrag } from "../formulas/fund-promotion.ts";
import { BlockedError, RecordInputError, ruleBook, type RuleBook } from "../resolver.ts";
import { acrossReadings, denominationIndex, foreignInvestmentFundIndex, insideTaxReading, OpenReadingError, taseForeignFundIndex } from "../open-readings.ts";
import { memoRun } from "../run-memo.ts";
import { gapVersionNotSaid, RUN_RESULT_FIELDS, stampRun, readsStatedIndex, type AccountFlag, type DenominationWhy, type NotKnown, type Outcome, type RunContext, type RunResult, type ForeignInvestmentFundStatement, type TaxIndexStatement } from "../result.ts";
import { boundsRaised, exitTax, flagLeftOut, gainCounted, gainTaxOf, lookedAt, SalesDuringRun, takeCounted, taxedBeside, Tally, unlessBlocked, yearlySurtax, type GainTax, type Profile } from "./common.ts";
import { firstFifo, indexedCost, LotQueue, lotsAsCounted, saleGain, type Lot } from "./lots.ts";
import { dealCharges, scaled, type Charged, type DealAccount, type MonthActivity } from "./deal-account.ts";

export interface Fund {
  /**
   * Israeli exempt fund (tracking fund, ETF), the two money-market fund types (F-23), a taxable shekel
   * money-market fund (F-20, TXS-12(b)), a foreign fund registered on TASE, or a foreign-domiciled fund.
   */
  kind:
    | "israeli-fund"
    | "money-market-daily"
    | "money-market-renewable"
    | "money-market-taxable"
    | "tase-foreign-fund"
    | "foreign-fund";
  /** F-10 drag, annual fractions: A-06 fixed fee, A-09 variable fee, trustee, A-07 tracking, A-11 withholding. */
  drag?: {
    management?: number;
    variable?: number;
    trustee?: number;
    tracking?: number;
    foreignWithholding?: number;
    /**
     * A-11 by F-107 and F-133 (`fundOf`, `insideTaxOf`): the case, the index parts it rests on, and F-133 (b)'s years. The run reads the
     * rates from the rules; where the case has years, A-07 is F-133 (b)'s and `tracking` is not read. `foreignWithholding`, the record's
     * own figure, stands where there is no case (F-107 (a)); with years against a net index the case carries it instead (`own`).
     */
    insideTax?: InsideTax;
    /**
     * F-92 (d): the fund's gap, its report's years or the gap a person entered for a fund they typed, is against an index whose version
     * neither its documents nor the person say, and runs at the net reading, the cautious end of the two; the run carries
     * `gapVersionNotSaid` where the gross reading would charge less. Its value says whose gap it is.
     */
    gapVersionNotSaid?: "years" | "entered";
    /**
     * F-121: a fee lowered for a stated period (the fund record's `promotions`): the drag part it lowers, the rate charged during it as a
     * fraction a year, and its first and last days. The part's own value is the rate outside it; a promotion of a part the drag does not
     * hold changes nothing.
     */
    promotions?: { part: "management" | "variable" | "trustee"; rate: number; from: string; to: string }[];
  };
  /** A-08 half-spread on exchange trades. */
  halfSpread?: number;
  /** A-10 distribution yield and payments a year; none for an accumulating fund. */
  distribution?: { yield: number; perYear: number };
  /**
   * F-20, product D85: the legal form a foreign fund's own document names (the record's `legal_structure`); absent where the documents the
   * site read do not say, and for a fund the person typed. Only a company's distribution is settled as a dividend (`foreignDistributionRate`).
   */
  legalStructure?: LegalStructure;
  /**
   * F-20, TXF open question 14: the kind of the exposure the fund follows (the exposure record's `kind`), where the caller knows it. A bond
   * fund's distribution is not settled as a dividend by its form: whether it is interest or a dividend is open (`foreignDistributionRate`).
   */
  exposureKind?: ExposureRecord["kind"];
  /** Domicile of a foreign-domiciled fund: decides the foreign withholding on distributions (F-20, `DISTRIBUTION_WITHHOLDING`). */
  domicile?: ForeignFundCountry;
  /**
   * W-8BEN on file with the US payer (TXF-12, TXF-13, A-31): absent, the run takes it as given, the treaty's 25% (product D121); `false`,
   * an entry that it was not, gives TXF-13's 30%, of which 25% is credited and 5% lost (F-20).
   */
  w8ben?: boolean;
  /** Share price at the start, for per-share fees and the share count: in the instrument's currency, or in `sharePriceCurrency` where given. */
  sharePrice?: number;
  /** F-109: the currency `sharePrice` is printed in (ISO code), where it is not the instrument's: a Tel Aviv line of a foreign fund takes its issuer's NAV in dollars. */
  sharePriceCurrency?: string;
  /** The instrument's currency per one unit of `sharePriceCurrency` at the start (the run's rate), where the two differ: the price is taken
   *  to the instrument's currency with it. Absent where it is needed, the run has no share price (a per-share fee then cannot be priced). */
  sharePriceRate?: number;
  /**
   * TASE foreign fund (F-04, TXF OQ10): its record's own currency (ISO code, the shekel as "ILS"), whose exchange-rate path is the `fx`
   * reading of the tax index of one whose annex states none and whose documents the site did not read. The data check holds a foreign one
   * to the exposure's currency, so it is the run's one exchange-rate path; on the shekel both readings are the CPI. Absent for the kind with
   * no fund record, whose runs stop on TXF-04 (G-35).
   */
  recordCurrency?: string;
  /**
   * TASE foreign fund (F-04, D84): the tax index its own Israeli prospectus annex states under the tax ruling given to it, the fund's
   * statement for its own units. Only a `tase-foreign-fund` reads it (`statedTaxIndexOf`): units of the same ISIN bought abroad keep TXF-03.
   */
  statedIndex?: TaxIndexStatement;
  /**
   * Israeli fund that may be measured by a principal currency (TXS-14, F-04): the currency (ISO code) its own documents name where they name
   * it a foreign-investment fund, or, where its record says the status is not known, its exposure's currency as the candidate. A fund the
   * documents name one is run on that currency's exchange rate (`market.principalFxChange`), the site's reading of TXS OQ26 (D119); one
   * whose status is not known is run with it and with the CPI as its tax index (`acrossReadings`).
   */
  principalCurrency?: string;
  /**
   * F-65: a fund bought abroad on a line in a foreign currency other than its index's: the index's currency (`code`, ISO), and which of the
   * two its shekel value moves with (`moves`). `index`: a line that does not neutralise the index's currency is priced at the unit's value in
   * it converted at the line's rate, so in shekels the line's currency cancels (F-65's proof) and the value moves with the index's
   * (`market.indexFxChange`). `line`: a hedged class neutralises the index's currency into its own (for an Irish UCITS, ETF-109 reg. 75(3); for another, the site's
   * assumption), so its value moves
   * with the line's (`market.fxChange`). The line's currency, the run's instrument currency, prices what is paid in it (the conversion, the
   * unit price) either way. Its tax index is the exchange rate of the line's currency or of the index's (TXF OQ34, TXF-63,
   * `denominationIndex`), the run taking the one that leaves the holder less. `line`: whether the line's currency is known (`known`), or was
   * not said (`not-said`, a fund the person typed as bought abroad, not sure where), the index's currency then standing in for it as the
   * run's instrument currency. A line not said may be in the index's currency or in another, so the fund is run under the same two readings:
   * on the line's, one that moves with the index's is measured by a currency held at A-03's default (`held`), which stands for a class in
   * another currency than the stand-in's (ETF-130, TXF OQ34), and a hedged class's own currency, not known, is held there too; saying less never leaves the holder more
   * than saying its line would. `candidate`: such a fund
   * read on one line it could be on in another currency than its index's (the site prices it on each, F-65): run as a known line in that
   * currency, its cautious figure saying the line was not said.
   */
  indexCurrency?: { code: string; moves: "index" | "line"; line: IndexCurrencyLine };
  /**
   * Israeli fund (TXS-14, D119): its own document naming it a foreign-investment fund, the statement behind `principalCurrency` where the
   * documents name one (its `currency` is that one). A run on the site's reading carries it, so a page names the fund's document beside
   * the figures the principal currency moves.
   */
  foreignInvestmentFund?: ForeignInvestmentFundStatement;
  /**
   * F-04: what the site does not know of a fund whose tax index is an open reading (TXS OQ26, TXF OQ10), beside the open law: whether an
   * Israeli fund is a foreign-investment fund (`status`), or anything its own documents say (`documents`, a fund the person typed). Such a
   * fund is run under both readings, and its cautious reading's label carries it, so the doubt on the figure says it. Absent where the
   * fund's own documents were read and settle it: the run takes the site's own reading (D119, `RuleBook.taxIndex`).
   */
  notKnown?: NotKnown;
  /** Renewable money-market fund: months between fixed dates (MF-35). */
  fixedDatesEveryMonths?: number;
  /**
   * An accumulating Tel Aviv line whose own Israeli prospectus annex reports a Tax Authority ruling naming a sale and a distribution as the
   * only taxed events (TXF-11): taxed at sale on that ruling, which the run cites, rather than on the site's reading by implication (G-18).
   * Set by `saleOnlyRulingOf`, which keeps it off the same units bought abroad (D120).
   */
  saleOnlyRuling?: boolean;
}

/** The lines of a securities account's price list that the run charges (F-12 to F-14, F-17). */
export type SecuritiesTariff = {
  buy?: Commission;
  /** F-12: the price of a monthly purchase by standing order, where the tariff prints one; `buy` otherwise. */
  buyStanding?: Commission;
  sell?: Commission;
  /** F-24: the tariff's own line for a redemption, where it names one. Only the makam run reads it. */
  redeem?: Commission;
  custody?: Custody;
  /** F-17 monthly account fee in NIS. */
  monthlyFee?: number;
  /** F-102 (D64): the monthly minimum of the current account at a bank, NIS a month. Each month reads its own stretch's (F-101: a group exempt for a time). */
  currentAccount?: number;
  /**
   * F-103 (D67): a charge for each dividend of a fund bought abroad (`currency` must be set): a sum in the instrument's currency, read at the
   * month's rate, or in shekels, held as it is (a dollar charge on a fund in another currency, at the run's dollar rate). Read from the run's
   * first tariff, whatever its periods.
   */
  perDividend?: Sum;
  /**
   * F-13 FX conversion on each order and at exit: a bare number is the percentage with no bounds (kept for
   * callers that pass one); the `Commission` shape adds the tariff's minimum and maximum, in the instrument's
   * currency (`in: "instrument"`), converted at the rate of the trade; a `SizedConversion` prices it by its size.
   */
  fx?: ConversionPrice;
  /** F-13: the conversion of a monthly purchase on a recurring plan, where the tariff prints a price for one; `fx` otherwise, and always on a lump sum and at exit. */
  fxStanding?: ConversionPrice;
  /**
   * F-13 (D65): the conversion spread the price list limits, at its ceiling, a fraction of each conversion's amount. Its own field, so
   * that no conversion price replaces it unseen: it is charged on every conversion beside whichever conversion fee applies (a lump sum, a monthly
   * purchase on a standing order or a recurring plan, the sale), and a conversion price the person or a group sets leaves it in place. A bare
   * fraction, or a `SizedConversion` whose steps set the spread by the conversion's size.
   */
  fxSpread?: ConversionPrice;
  /**
   * F-13: the sale's conversion, set only where the line that converts a sale is not the one that converts a purchase (a line that converts
   * only on a purchase, `conversion_side`: Interactive Brokers' automatic conversion, whose sale converts by a spot order): that line's price
   * and spread. Unset, a sale converts at `fx` and `fxSpread`. Read through `saleConversionOf`.
   */
  fxSale?: SaleConversionPrice;
  /**
   * The instrument's currency, for tariff lines set in it: code and NIS per unit at the start; `dollarRate`, F-84's NIS per dollar at the
   * start where the currency is another, which a sum fixed in dollars is measured at (TXF-27's threshold for a US-domiciled fund).
   */
  currency?: { code: string; startRate: number; dollarRate?: number };
  /**
   * F-12 (own account): the group or the person set the regular trade price over the house's standing-order price. A monthly purchase
   * may then be placed the regular way, and the order pays the cheaper whole order (see `buy` in the securities ledger). Unset, `buyStanding`
   * replaces `buy` for a monthly purchase as always.
   */
  cheaperOfStandingTrade?: boolean;
  /** F-13 (own account): the same for the conversion; set only where the group or the person set the regular conversion price. */
  cheaperOfStandingFx?: boolean;
};

/** F-13: a sale's conversion price and the spread beside it (`SecuritiesTariff.fxSale`). */
export type SaleConversionPrice = { fx: ConversionPrice; fxSpread?: ConversionPrice };

/** F-13: the price a sale's proceeds convert at: the tariff's own for a sale where it has one (`fxSale`), else the purchase's with its spread. */
export const saleConversionOf = (t: Pick<SecuritiesTariff, "fx" | "fxSpread" | "fxSale">): { fx: ConversionPrice | undefined; fxSpread: ConversionPrice | undefined } =>
  t.fxSale ? { fx: t.fxSale.fx, fxSpread: t.fxSale.fxSpread } : { fx: t.fx, fxSpread: t.fxSpread };

/**
 * F-101 A sequence of tariffs. The tariff applies to the run's months 1 to `until.months`, `until.then` to the months after
 * them, and `then` may carry a period of its own (its `months` counted from the start of the run, not from the end of the one before).
 */
export type TariffSequence = SecuritiesTariff & { until?: { months: number; then: TariffSequence } };

/**
 * F-101: a period must end where a custody charge falls. A custody line charged every `n` months charges the quarter (or year) that ends in
 * the month, at that month's tariff, so a period ending between two charges would put the whole straddling period on the second tariff; the
 * engine refuses it rather than prorate (docs/method.md section 12). `gridOffset` shifts the charging phase only.
 */
export function checkTariffPeriods(tariff: TariffSequence, gridOffset = 0): void {
  let t = tariff;
  while (t.until) {
    const u = t.until.months;
    if (!Number.isInteger(u) || u < 0) throw new RecordInputError(`F-101: a period of ${u} months must be a whole number of months, 0 or more`);
    const next = t.until.then;
    for (const side of [t, next]) {
      const every = side.custody?.everyMonths;
      if (every && every > 1 && (u + gridOffset) % every !== 0) throw new RecordInputError(`F-101: a period of ${u} months ends between two custody charges (charged every ${every} months); a period must end where a charge falls`);
    }
    t = next;
  }
}

export interface SecuritiesInput {
  goal: Goal;
  market: {
    /** A-01 gross return of the exposure, effective annual; A-20 for a daily money-market fund, A-24 for a renewable one. */
    grossReturn: number;
    /**
     * Whether A-01 is in shekels (default) or in a foreign currency, whose A-03 is then added: the instrument's (`fxChange`), or, for a fund
     * bought in another currency than its index's that moves with the index's, the index's (`Fund.indexCurrency`, `indexFxChange`, F-65).
     */
    returnIn?: "nis" | "instrument";
    inflation: number;
    /** A-03 exchange-rate change of the instrument currency against the shekel. */
    fxChange?: number;
    /**
     * A-03 for the fund's index's currency (`Fund.indexCurrency`, F-65): the `index` reading of its tax index (TXF OQ34), and the path its
     * value moves with where it moves with the index's. Required with `indexCurrency`.
     */
    indexFxChange?: number;
    /**
     * A-03 for the fund's principal currency (`Fund.principalCurrency`), whose path is the tax index of a foreign-investment fund (F-04,
     * TXS-14). A shekel fund's value takes A-03 in `grossReturn`, so this path serves its tax index alone. Required with `principalCurrency`.
     */
    principalFxChange?: number;
  };
  fund: Fund;
  /** F-101: the tariff, or a sequence of tariffs, each with the months it holds (see `TariffSequence`). `currency` is read from this first one only. */
  tariff: TariffSequence;
  /**
   * F-128: an account priced by a deal, in place of a price list's lines. Its run reads every charge from the deal, and `tariff` carries the
   * fund's currency alone.
   */
  deal?: DealAccount;
  /** Where the account is: an Israeli bank or member withholds; a foreign broker does not (TXF-21, TXF-22). */
  broker?: "israeli" | "foreign";
  /**
   * F-09, G-20: who computes the tax on the sale, and so what its gain counts beside the price: the house's own record says it (data-schema
   * 3.6, `gain_tax`). Absent, the person's own at a foreign broker (`broker`), else a withholder that confirms none (`gainTaxOf`).
   */
  gainTax?: GainTax;
  /**
   * F-14: whether an Israeli account is at a bank or at a TASE member that is not a bank. A bank may not charge
   * custody on money-market fund units (BRK-17, BANK-18); no rule limits a non-bank member's custody fee on them, so there the
   * tariff's line applies (BRK-52: the distribution-fee regulations leave out an investment marketer, MF-26). Default
   * `bank`, the case every money-market guide and comparison assumes.
   */
  memberKind?: "bank" | "non-bank";
  /** F-51: the account is held inside an IRA hishtalmut, with the manager's balance fee. */
  wrapper?: { kind: "ira-hishtalmut"; managerFee: number; clockStartMonth: number };
  /**
   * A-28 behaviour: orders a month. Each month's contribution is split into this many equal orders, each charged
   * its own commission, so a minimum bites per order (F-12, F-63). Default 1, as A-28 sets. The amount now is one order.
   */
  ordersPerMonth?: number;
  /**
   * Months of the calendar grid that passed before this run's month 0 (F-66: the second leg of a switch starts
   * at month s of the first). Only the periodic fee phase (F-14) and the tax-year calendar read it; the CPI and
   * exchange-rate paths still start at 1, so the caller converts the real value (F-06) with the absolute index.
   */
  gridOffset?: number;
  /**
   * F-66: a real capital loss realised earlier in the same account (the sale at the switch), in nominal NIS. At exit
   * it offsets this run's real gain before tax, never more than the gain: in the same tax year under TXS-17 (the
   * institution nets inside itself, TXS-19), in a later year as a carried loss under TXS-18, which needs a return
   * filed for the year of the loss (flagged). The unused part is reported in `detail.lossUnused`.
   */
  carriedLoss?: { amount: number; ruleIds: readonly string[]; carriedForward: boolean };
  /**
   * F-109 (D94): the fund is bought in whole units. `price` is one unit's price in shekels at the run's start (the fund record's
   * `share_price` at the run's exchange rate), moved with the fund's value as `sharePrice` is. Each order buys the most whole units its cash
   * pays for, fees included, at the ask; what is left waits in the account, earning nothing, and joins the next order. An order whose cash
   * buys no unit is not placed and pays nothing. `monthlyByAmount`: the monthly purchases are bought by amount (a house's recurring plan that
   * buys fractions), every other order in whole units. Absent: every order is bought by amount, as F-08 says.
   */
  wholeUnits?: { price: number; monthlyByAmount?: boolean };
  profile: Profile;
}

/** The run cannot be done for this input; the comparison shows "not evaluated" with the gap. */
export class NotEvaluatedError extends Error {
  readonly gap: string;
  constructor(gap: string) {
    super(`not evaluated (${gap})`);
    this.gap = gap;
  }
}

/**
 * F-14: a provider class as `memberKind`. Only a bank is a bank: a broker (a TASE member that is not a bank)
 * and a foreign broker are not bound by the banks' custody ban on money-market units (BRK-17, BANK-18; BRK-52), so their
 * tariff's custody line applies. Every caller that prices a run on a provider's snapshot passes this.
 */
export const memberKindOf = (providerClass: string): NonNullable<SecuritiesInput["memberKind"]> => (providerClass === "bank" ? "bank" : "non-bank");

/**
 * F-20, a taxable fund's own tax on one month, per unit (TXS-44): the fund is a taxpayer of its own, its own losses are set against its own
 * later gains, and the holder gets no credit or refund for its tax (circular 7/2003, "לא ינתן לבעל היחידה זיכוי או החזר"). `gain` is the
 * month's gain per unit, `carried` the fund's loss per unit not yet set against a gain. A loss adds to what is carried and pays no tax; a gain
 * pays `rate` on what is left of it after the carried loss. The tax is never below 0.
 */
export function fundLevelTaxOn(gain: number, carried: number, rate: number): { tax: number; carried: number } {
  if (gain <= 0) return { tax: 0, carried: carried - gain };
  const offset = Math.min(carried, gain);
  return { tax: rate * (gain - offset), carried: carried - offset };
}

/** F-04, D84: the statement a fund's own annex makes of its tax index, where its runs are made on it (`readsStatedIndex`); else null. */
export function statedTaxIndexOf(fund: Pick<Fund, "kind" | "statedIndex">): TaxIndexStatement | null {
  return readsStatedIndex(fund.kind) ? (fund.statedIndex ?? null) : null;
}

/**
 * F-04: the path a fund's real gain is measured by: the instrument's currency's exchange rate (`fx`), a foreign-investment fund's principal
 * currency's (`principal`), the index's currency's for a fund bought in another (`index`, F-65), or the CPI.
 */
export type TaxIndex = "fx" | "principal" | "index" | "held" | "cpi";

/** F-65: whether the line of a fund bought in another currency than its index's is known, not said, or one it could be on (`Fund.indexCurrency`). */
export type IndexCurrencyLine = "known" | "not-said" | "candidate";

/**
 * F-65: why the site holds no reading of its own of TXF OQ34 for a fund on a line in another currency than its index's: a line not said, on
 * the stand-in or a candidate, gives that as its reason; a known line the fund's documents where the site did not read them, else the law.
 */
function denominationWhyOf(line: IndexCurrencyLine, notKnown: Fund["notKnown"]): DenominationWhy {
  switch (line) {
    case "known":
      return notKnown === "documents" ? "documents" : "law";
    case "not-said":
    case "candidate":
      return "line-not-said";
    default:
      return assertNever(line);
  }
}

/** F-04: the rule `taxIndexOf` cites for a fund's tax index: TXF-03 for a foreign-currency fund held directly, TXS-14 for an Israeli fund; else none. */
export function taxIndexRule(fund: Pick<Fund, "kind">): "TXF-03" | "TXS-14" | null {
  return fund.kind === "foreign-fund" ? "TXF-03" : fund.kind === "israeli-fund" ? "TXS-14" : null;
}

/**
 * F-04 The tax index of a fund held in a securities account: the exchange rate for a foreign-currency fund held directly (TXF-03), the CPI
 * for an Israeli fund's shekel units (TXS-14's first bullet). An Israeli fund that may be measured by a principal currency
 * (`principalCurrency`) takes the tax index TXS OQ26 leaves open (`foreignInvestmentFundIndex`): the principal currency's exchange rate,
 * the site's reading, for a fund whose documents name it a foreign-investment fund; the readings in turn for one the site does not know
 * (`RuleBook.taxIndex`, D119). A TASE foreign fund whose own annex states its index under its ruling takes that index
 * (`statedTaxIndexOf`, D84): the main currency's exchange rate, which is the record's own currency and the exposure's, and so the run's one
 * exchange-rate path, or the CPI; the run carries the statement, and no rule is cited for it. Any other TASE foreign fund takes the tax
 * index TXF OQ10 leaves open (`taseForeignFundIndex`): the CPI, the site's reading, for a fund whose documents it read; for one it does not
 * know, its record's currency's exchange rate (the CPI for a record in shekels) or the CPI in turn, whether or not it
 * pays out: its distributions are taxed on a reading of their own (`foreignDistributionRate`). The kind with no fund record stops on
 * TXF-04: the run does not know its currency, so it has no exchange-rate reading (G-35). A foreign fund bought on a line in another currency
 * than its index's (`indexCurrency`, F-65) takes the exchange rate of the line's currency (`fx`) or of the index's (`index`), TXF OQ34 holding
 * open which one TXF-03 names (`denominationIndex`): every such fund meets the case. The rule that names the index is cited through
 * `reads`, the book's own reads unless the caller only looks at it (`peek`) until it knows the index went into a number (`taxIndexRule`).
 */
export function taxIndexOf(fund: Pick<Fund, "kind" | "recordCurrency" | "principalCurrency" | "statedIndex" | "notKnown" | "indexCurrency">, book: RuleBook, reads: Pick<RuleBook, "cite"> = book): TaxIndex {
  const rule = taxIndexRule(fund);
  if (rule) reads.cite(rule);
  const other = fund.indexCurrency;
  if (fund.kind === "foreign-fund" && other) {
    if (book.denomination(denominationIndex, denominationWhyOf(other.line, fund.notKnown)) === "index") return "index";
    switch (other.line) {
      case "known":
      case "candidate":
        return "fx";
      // the stand-in moves with the index's currency, so a line in another currency is measured by one held at A-03's default
      case "not-said":
        return other.moves === "index" ? "held" : "fx";
      default:
        return assertNever(other.line);
    }
  }
  if (fund.kind === "foreign-fund") return "fx";
  if (fund.kind === "israeli-fund" && fund.principalCurrency !== undefined) return book.taxIndex(foreignInvestmentFundIndex, fund.notKnown);
  if (fund.kind === "israeli-fund") return "cpi";
  if (fund.kind !== "tase-foreign-fund") return "cpi";
  const stated = statedTaxIndexOf(fund);
  if (stated) return stated.index;
  if (fund.recordCurrency === undefined) throw new BlockedError("TXF-04");
  const reading = book.taxIndex(taseForeignFundIndex, fund.notKnown);
  // a record in shekels has no exchange rate of its own against the shekel: both readings are the CPI
  return reading === "fx" && isShekel(fund.recordCurrency) ? "cpi" : reading;
}

/**
 * F-20, product D85: the Israeli rate on a foreign fund's distribution, TXF-08's rate on a dividend. A fund whose own document names it a
 * company pays a dividend, which TXF-08 taxes ("דיבידנד מחברות זרות"), so the run cites the rule and labels nothing. For any other form, or
 * a form the site does not know (none recorded, or a fund the person typed), whether Israel classes the distribution as a dividend is open
 * (TXF open question 19): the run taxes it on the site's reading that it is one, a `reading` label on TXF-08, the rule whose rate it
 * applies, and never meets the question nor raises a flag of it. A company that follows a bond index is not settled by its form: whether a
 * foreign bond fund's distribution is interest or a dividend is TXF open question 14, so it keeps the reading's label.
 */
function foreignDistributionRate(book: RuleBook, fund: Pick<Fund, "legalStructure" | "exposureKind">): number {
  if (fund.legalStructure !== "company" || fund.exposureKind === "bond_index") book.label("reading", "TXF-08");
  return book.rate("TXF-08", "rate");
}

/**
 * The open rule every securities run of this fund stops on (F-04), with the open question that stops it where one does, or null: what a
 * page reads to list the fund with its reason before running it, so nothing is ranked on a guessed index. A fund whose tax index is an open
 * reading (TXS OQ26, TXF OQ10) is not stopped by it before a run: it takes the site's reading, or, where the site does not know the fund,
 * whether its readings split, and what a split does, is the run's to say (`securitiesStopOf`).
 */
export function securitiesBlockedBy(fund: Pick<Fund, "kind" | "recordCurrency" | "principalCurrency" | "statedIndex" | "notKnown" | "indexCurrency">, ctx: RunContext): SecuritiesStop | null {
  try {
    taxIndexOf(fund, ruleBook(ctx));
    return null;
  } catch (e) {
    if (e instanceof BlockedError) return { ruleId: e.ruleId, ...(e.question ? { question: e.question } : {}) };
    if (e instanceof OpenReadingError) return null;
    throw e;
  }
}

/** The rule a fund's runs stop on before the exit tax, with the open question whose readings split them where that is why. */
export interface SecuritiesStop {
  ruleId: string;
  question?: string;
}

/**
 * The fund's own run of an input (F-91's `∅`): the same plan, market, fund and profile, with no account's prices and bought by amount, on
 * which `securitiesStopOf` reads whether a question that stops splits the fund's runs.
 */
const ownRunOf = (input: SecuritiesInput): SecuritiesInput => ({
  goal: input.goal,
  market: input.market,
  fund: input.fund,
  tariff: input.tariff.currency ? { currency: input.tariff.currency } : {},
  profile: input.profile,
  ...(input.broker ? { broker: input.broker } : {}),
  ...(input.gridOffset !== undefined ? { gridOffset: input.gridOffset } : {}),
});

/**
 * Method §13, F-04: what the after-tax runs of an input's fund stop on, or null where they compute. The kind of TASE foreign fund with no
 * fund record stops on TXF-04 before any run (`securitiesBlockedBy`). A fund whose tax index is an open reading and
 * whose documents the site did not read is run on its own (`ownRunOf`) under each reading. Both such cases (TXS OQ26, TXF OQ10) take the
 * reading that leaves the holder less where their readings split, so such a run stops only where a question that stops splits it before its
 * exit. A fund whose documents the site read takes its reading (D119) and is a plain fund here.
 */
export function securitiesStopOf(input: SecuritiesInput, ctx: RunContext): SecuritiesStop | null {
  try {
    taxIndexOf(input.fund, ruleBook(ctx));
    return null;
  } catch (e) {
    // a book whose readings already hold the question stops on it with the question (`RunContext.readings`)
    if (e instanceof BlockedError) return { ruleId: e.ruleId, ...(e.question ? { question: e.question } : {}) };
    if (!(e instanceof OpenReadingError)) throw e;
  }
  try {
    runSecurities(ownRunOf(input), ctx);
    return null;
  } catch (e) {
    if (e instanceof BlockedError && e.question) return { ruleId: e.ruleId, question: e.question };
    throw e;
  }
}

/**
 * F-08 Month step for fund units. Each contribution is one order: FX fee, then trade value plus commission;
 * bought at the ask, so the lot's cost is the price paid and its commission (TXS-06). Distributions are taxed and the net reinvested as
 * a new lot; custody and account fees are paid by removing units oldest first.
 * F-09 Exit at T. Sold at the bid; the real gain over the lots is taxed, less the exit year's custody and
 * account fees (TXS-06); the sale's commission comes off the consideration (TXS-06), and no FX fee is in the cost or off it (G-20).
 * F-10 Gross growth less drag: units grow at `g − δ/12`, δ the fund's own annual costs.
 * F-23 Money-market fund: daily (g = A-20, labelled proxy, MF-34) or renewable (g = A-24 net of fees,
 * exit on the last fixed date, MF-35, MF-37).
 * F-51 IRA: an IRA hishtalmut holding securities pays the manager's balance fee and follows F-46 at exit.
 */
/**
 * A-11 and A-07 as the run charges them (method F-107, F-133): the fund's case at its ends, read from the rules (the record's own figure
 * is the case `own` where its years against a net index are set against it); with no case, the record's own withholding, if any. A fund
 * whose case has two ends, collected or typed, meets the open reading of A-11 (`insideTaxReading`): the run is made at each end and the one
 * that leaves the holder less stands (`acrossReadings`). A-07 is F-133 (b)'s where the case has
 * years against a net index, else the drag's own.
 */
function insideTaxDrag(d: NonNullable<Fund["drag"]>, fund: Fund, book: RuleBook, ctx: RunContext): { withheld: number; tracking: number; formulas: string[]; flags: string[] } {
  const t = d.insideTax;
  if (!t) return { withheld: d.foreignWithholding ?? 0, tracking: d.tracking ?? 0, formulas: [], flags: [] };
  const ends = insideTaxEnds(t, (rule, figure) => book.rate(rule, figure));
  for (const r of ends.cites) book.cite(r);
  if (t.basis.kind === "net" && t.basis.statement === "reading" && t.netRule) book.label("reading", t.netRule);
  let withheld = ends.low;
  if (ends.low !== ends.high) {
    if (!ends.open) throw new Error("A-11 has two ends and no rule that holds them open");
    // what a refused claim does to the high end moves no number: glanced at, so no input of the run names the rates it looks at
    const label = insideTaxEndsLabel(t, ends, (rule, figure) => book.glance(rule, figure));
    if (!label) throw new Error("A-11 has two ends and no rule that holds them open");
    const open = insideTaxReading(ends.open.rule, label);
    const choice = ctx.readings?.[open.question];
    if (choice === undefined) throw new OpenReadingError(open);
    if (choice === null) throw new Error(`${open.question} has no reading that stops the run`);
    withheld = choice === "high" ? ends.high : ends.low;
  }
  const tracking = t.years && ends.deduction !== undefined ? gapFromNet(t.years.shortfall, ends.deduction, withheld) : (d.tracking ?? 0);
  // F-92 (d): a gap whose index's version was not said, read at the net version; the gross reading counts the fund's tax in its gap, A-07
  // = max(0, s), which a net reading's A-07 without F-133 (b) already is. Where the two charge alike there is one figure and no doubt
  if (d.gapVersionNotSaid && netReadingDearer(t, withheld, ends.deduction)) book.cautious(gapVersionNotSaid(d.gapVersionNotSaid));
  return { withheld, tracking, formulas: ends.formulas, flags: ends.flags };
}

export function runSecurities(input: SecuritiesInput, ctx: RunContext): RunResult {
  return memoRun("securities", ctx, input, () => stampRun(acrossReadings(ctx, (c) => securitiesLedger(input, c), RUN_RESULT_FIELDS)));
}

/**
 * The ledger behind `runSecurities`.
 *
 * F-128: a deal account with a fee charged within a month's orders or trading is run until each charge's months fall in the steps the run
 * priced it at. The first run reads each month's orders as those the plan places in it and its trading as the cash the plan puts in it;
 * each run after reads what the one before placed: the orders that bought something, the month's trades and the sale. What is placed only
 * falls from one run to the next where it moves at all (a dearer step buys less), so it settles within a few runs; where it has not after
 * `ACTIVITY_RUNS`, the last run stands.
 */
function securitiesLedger(input: SecuritiesInput, ctx: RunContext): RunResult {
  if (!input.deal?.planWithin?.some((ws) => ws?.some((w) => w.on === "trading" || w.on === "count"))) return securitiesLedgerAt(input, ctx, null);
  let trace: ActivityTrace = { read: null, placed: [], settled: false };
  let result!: RunResult;
  for (let k = 0; k < ACTIVITY_RUNS; k++) {
    result = securitiesLedgerAt(input, ctx, trace);
    if (trace.settled) break;
    trace = { read: trace.placed, placed: [], settled: false };
  }
  return result;
}

/** F-128: the most runs a deal account charged within a month's orders or trading takes to settle them. */
/** BANK-35's flag rests on the account's current account (F-102): a page says it on that charge and on what is left. */
const CURRENT_ACCOUNT: AccountFlag = { charge: "current_account" };

const ACTIVITY_RUNS = 6;

/**
 * F-128: a run of a deal account charged within a month's orders or trading: what it reads of each month (null: the orders the plan places
 * and the cash it puts in), what it placed, and whether every charge prices what it placed in the steps of what it read.
 */
interface ActivityTrace {
  read: MonthActivity[] | null;
  placed: MonthActivity[];
  settled: boolean;
}

const NO_ACTIVITY: MonthActivity = { count: 0, trading: 0 };

/**
 * F-12, F-109: the instrument's currency per unit of the currency a fund's unit price is printed in (1 where it is printed in the
 * instrument's own, the fund's `sharePriceRate` where it is printed in another); undefined where the record gives no rate for it, so the
 * run has no unit price.
 */
export const unitPriceRate = (fund: Pick<Fund, "sharePriceCurrency" | "sharePriceRate">, currency: string | null): number | undefined =>
  fund.sharePriceCurrency && fund.sharePriceCurrency !== (currency ?? "ILS") ? fund.sharePriceRate : 1;

/** Whether a run of the fund in `currency` has a unit price (F-12's `P`): a price on the record, and its rate where it is printed in another currency. */
export const hasUnitPrice = (fund: Pick<Fund, "sharePrice" | "sharePriceCurrency" | "sharePriceRate">, currency: string | null): boolean => !!fund.sharePrice && !!unitPriceRate(fund, currency);

function securitiesLedgerAt(input: SecuritiesInput, ctx: RunContext, trace: ActivityTrace | null): RunResult {
  // F-119: a later leg's grid starts that many tax years after the run date's
  const years = { inflation: input.market.inflation, startsAfter: Math.floor(((input.goal.firstMonth ?? 1) - 1 + (input.gridOffset ?? 0)) / 12) };
  const book = ruleBook(ctx, years);
  const { goal, market, fund, tariff, profile } = input;
  // F-04 first: a fund whose tax index rests on an open rule computes nothing after tax. The rule naming the index is looked at, and taken
  // with TXS-02 where the exit taxes the real gain
  const exitTaxes = book.on("taxAtExit");
  const during = book.on("taxDuring");
  // the surtax on the year's distributions is on its own line of the tax during the run (`TaxLine`)
  const surtaxDuring = book.on("taxDuring", "surtax");
  const taxIndex = taxIndexOf(fund, exitTaxes, exitTaxes.peek);
  // F-04: an Israeli fund the person typed is run on the exempt track, the site's reading of what nearly every Israeli fund's own documents
  // set (TXS-24): its tax at exit, the exempt fund's, carries the reading
  if (fund.kind === "israeli-fund" && fund.notKnown === "documents") exitTaxes.label("reading", "TXS-24");
  const tally = new Tally();
  // D84: an index a fund's own annex states is the fund's statement, carried with the run's figures as a rule it reads is
  const stated = statedTaxIndexOf(fund);
  if (stated) tally.state(stated);
  // TXS-14, D119: so is the document naming the fund a foreign-investment fund, behind the principal currency the site's reading runs it on
  if (taxIndex === "principal" && fund.foreignInvestmentFund) tally.state(fund.foreignInvestmentFund);
  const formulas = ["F-08", "F-09", "F-10", "F-12", "F-13", "F-14", "F-40"];
  if (tariff.until) {
    formulas.push("F-101");
    checkTariffPeriods(tariff, input.gridOffset ?? 0);
  }
  if (input.deal) {
    // F-128: the deal prices the account; a price list's line beside it would charge twice
    if (Object.keys(tariff).some((k) => k !== "currency")) throw new RecordInputError("F-128: an account priced by a deal carries no tariff lines, only the fund's currency");
    formulas.push("F-128");
  }

  const isMmf = fund.kind.startsWith("money-market");
  const isForeign = fund.kind === "foreign-fund" || fund.kind === "tase-foreign-fund";
  const atForeignBroker = input.broker === "foreign";

  // F-23: a renewable fund can be left only on its fixed dates; the exit is the last one at or before T.
  // F-51: inside an IRA hishtalmut a horizon before the lock moves the exit to the lock (B3, D16).
  let exitMonth = goal.months;
  let lockMonth: number | undefined;
  if (input.wrapper) {
    lockMonth = input.wrapper.clockStartMonth + 12 * book.on("term").amount("TXH-09", "lock_years");
    exitMonth = Math.max(exitMonth, lockMonth);
  }
  if (fund.kind === "money-market-renewable") {
    if (goal.monthly > 0) throw new NotEvaluatedError("G-30");
    const every = fund.fixedDatesEveryMonths ?? 1;
    exitMonth = Math.floor(goal.months / every) * every;
    book.on("term").cite("MF-35");
    book.on("term").cite("MF-37");
  }
  if (fund.kind === "money-market-daily") book.label("proxy", "MF-34");
  // what a member may charge on money-market units is looked at on every such fund; BRK-17 is taken below where it frees a bank's custody
  const custodyBook = book.on("fees", "custody");
  if (isMmf) {
    formulas.push("F-23");
    custodyBook.peek.cite("MF-26");
    custodyBook.peek.cite("BRK-17");
  }

  const T = exitMonth;
  const offset = input.gridOffset ?? 0;
  const first = ((goal.firstMonth ?? 1) - 1 + offset) % 12 + 1;
  const orders = input.ordersPerMonth ?? 1;
  if (!Number.isInteger(orders) || orders < 1) throw new RangeError(`ordersPerMonth ${orders} must be a whole number of 1 or more (A-28)`);
  if (!Number.isInteger(offset) || offset < 0) throw new RangeError(`gridOffset ${offset} must be a whole number of months, 0 or more`);
  const I = cpiPath(market.inflation, T);
  const X = fxPath(market.fxChange ?? 0, T);
  const C = contributions(goal, I);
  // F-04, TXF OQ10: under the exchange-rate reading, a TASE foreign fund whose annex states no index, of a fund the site does not know, takes
  // its record's currency's path, the run's one (`taxIndexOf` reads a record in shekels on the CPI under both readings)
  const unstated = fund.kind === "tase-foreign-fund" && !stated;
  const fxIndexed = taxIndex !== "cpi";
  if (taxIndex === "fx" && unstated && market.fxChange === undefined) throw new Error(`F-04: TASE foreign fund in ${fund.recordCurrency} run without market.fxChange, the exchange-rate path its tax index reads`);
  if (taxIndex === "principal" && market.principalFxChange === undefined) throw new Error(`F-04: fund with principal currency ${fund.principalCurrency} run without market.principalFxChange`);
  // F-65: a fund bought in another currency than its index's moves with the index's currency, whose A-03 the run must have
  const other = fund.indexCurrency;
  if (other) {
    if (fund.kind !== "foreign-fund") throw new Error(`F-65: a ${fund.kind} has no line in another currency than its index's (${other.code}); only a fund bought abroad has`);
    if (market.returnIn !== "instrument" || market.indexFxChange === undefined) throw new Error(`F-65: fund bought in another currency than its index's ${other.code} run without A-01 in a foreign currency and market.indexFxChange`);
    // the line's currency is the run's instrument currency, the other reading of TXF OQ34 and what the conversion is priced in
    if (!tariff.currency) throw new Error(`F-65: fund bought in another currency than its index's ${other.code} run with no tariff.currency, the line's currency`);
    switch (other.line) {
      case "known":
      case "candidate":
        if (tariff.currency.code === other.code) throw new Error(`F-65: fund's index currency ${other.code} is its line's own; a fund on a line in its index's currency is no fund bought in another`);
        break;
      // a line not said is run in its index's currency as the stand-in, whose path is then the index's
      case "not-said":
        if (tariff.currency.code !== other.code) throw new Error(`F-65: a fund whose line's currency was not said is run in its index's ${other.code} as the stand-in, not ${tariff.currency.code}`);
        if (other.moves === "index" && market.fxChange !== market.indexFxChange) throw new Error(`F-65: the stand-in for a line not said is the index's ${other.code}, whose path market.fxChange must be market.indexFxChange`);
        break;
      default:
        assertNever(other.line);
    }
  }
  const indexPath = other ? fxPath(market.indexFxChange ?? 0, T) : null;
  // F-04: the tax index's path. TXS-14: on the principal-currency reading of TXS OQ26, a foreign-investment fund's index is that currency's;
  // TXF OQ34: on its `index` reading, a fund bought in another currency than its index's is measured by the index's currency's
  const J = ((): number[] => {
    switch (taxIndex) {
      case "fx":
        return X;
      case "principal":
        return fxPath(market.principalFxChange ?? 0, T);
      case "index":
        if (!indexPath) throw new Error("F-04: the index-currency reading of TXF OQ34 met for a fund with no index currency of its own");
        return indexPath;
      case "held":
        return fxPath(0, T);
      case "cpi":
        return I;
      default:
        return assertNever(taxIndex);
    }
  })();

  // F-04, F-65: A-01 in a foreign currency moves with that currency's A-03: the index's for a fund bought in another that moves with it,
  // else the instrument's (a hedged class moves with its own)
  const valueFx = other?.moves === "index" ? market.indexFxChange : market.fxChange;
  const annual = market.returnIn === "instrument" ? (1 + market.grossReturn) * (1 + (valueFx ?? 0)) - 1 : market.grossReturn;
  const g = annualToMonthly(annual);
  const d = fund.drag ?? {};
  // A-11: the record's figure, else F-107 and F-133 by the fund's case; A-07 by F-133 (b) where the case has years against a net index
  const inside = insideTaxDrag(d, fund, book.on("fees", "fund"), ctx);
  formulas.push(...inside.formulas);
  for (const f of inside.flags) tally.flag(f);
  // F-20: a tax the fund's country charges the fund itself that its yearly fee already holds (Luxembourg's subscription tax, TXF-65) is
  // read on the fund's fee line, changing nothing: the run counts it in the fee, not again
  for (const t of fund.domicile ? taxesInFeeOf(fund.domicile) : []) book.on("fees", "fund").peek.cite(t.rule);
  const withheld = inside.withheld;
  const tracking = inside.tracking;
  const delta = (d.management ?? 0) + (d.variable ?? 0) + (d.trustee ?? 0) + tracking + withheld;
  // F-121: in the months a promotion covers whole, its part is charged at the promotion's rate; a part already at or below that rate (a variable
  // fee priced at what the fund charged, F-92 (b)) stays as it is, so a promotion never raises the drag
  const promoted = promotedDrag(delta, (d.promotions ?? []).filter((p) => d[p.part] !== undefined).map((p) => ({ cut: Math.max(0, d[p.part]! - p.rate), from: p.from, to: p.to })), ctx.runDate);
  if (promoted.applies) formulas.push("F-121");
  const deltaAt = promoted.at;
  const spread = fund.halfSpread ?? 0;
  if (spread > 0) book.on("fees", "spread").cite("ETF-06");

  // F-20, taxable fund: the fund pays 15% of its nominal interest (TXS-12(b), derived), after its own losses (TXS-44); the holder pays nothing.
  let fundLevelRate = 0;
  if (fund.kind === "money-market-taxable") {
    const fundTax = book.on("fundTax");
    fundLevelRate = fundTax.rate("TXS-12", "taxable_fund_rate");
    fundTax.label("derived", "TXS-12");
    // the holder of a taxable fund pays nothing at sale: its exemption zeroes the tax at exit
    exitTaxes.cite("TXS-11");
    fundTax.cite("TXS-44");
    formulas.push("F-20");
  }

  const fxRate = (m: number) => (tariff.currency ? tariff.currency.startRate * X[m]! : 1);
  if (tariff.perDividend && !tariff.currency) throw new RecordInputError("F-103: a charge per dividend is in the instrument's currency, and the tariff names none");
  // F-101: the tariff in force in month m. Without `until`, the one tariff, as always.
  const tariffAt = (m: number): SecuritiesTariff => {
    let at: TariffSequence = tariff;
    while (at.until && m > at.until.months) at = at.until.then;
    return at;
  };
  let nav = 1;
  // F-128: the fund's value per unit at the start of each month, before its orders: the month's unit price a month's trading in units reads
  const navAt: number[] = [];
  // the share price in the instrument's currency: a price printed in another currency (a Tel Aviv line at its issuer's dollar NAV) at the run's rate
  const priceRate = unitPriceRate(fund, tariff.currency?.code ?? null);
  const priceAtNav = (m: number, n: number) => (fund.sharePrice && priceRate ? (fund.sharePrice * priceRate * n) / X[m]! : undefined);
  const sharePrice = (m: number) => priceAtNav(m, nav);
  // F-128: the deal's charges, priced at the month each falls in
  const dc = input.deal
    ? dealCharges(input.deal, {
        currency: tariff.currency?.code ?? null,
        fxRate,
        unitPrice: (m, rateMonth = m) => {
          const p = sharePrice(m);
          return p === undefined ? undefined : p * fxRate(rateMonth);
        },
        unitPriceOfMonth: (m) => {
          const p = priceAtNav(m, navAt[m] ?? nav);
          return p === undefined ? undefined : p * fxRate(m);
        },
        gridOffset: input.gridOffset ?? 0,
        distributes: !!fund.distribution,
        activity: (m) => ({ count: countIn(m), trading: tradingIn(m) }),
      })
    : null;
  /** F-128: each deal fee's part of a charge, beside its line's total (`Tally.fee`). */
  const byFee = (c: Charged) => {
    for (const p of c.parts) tally.feeBy(p.fee, p.amount);
  };
  // F-128: what a charge of a deal account reads of a month: the orders the run reads for it (`ActivityTrace`), else those the plan places
  // in it (the amount now and the month's deposits, a distribution reinvested, and the sale), and its trading, the trading the run reads for
  // it, else the cash the plan puts in it. An order is counted where it buys something; one that buys no unit is not placed (F-109)
  const ordersIn = (m: number) =>
    (m === 1 && C[0]! > 0 ? 1 : 0) + (m <= goal.months && C[m]! > 0 ? orders : 0) + (fund.distribution && m % (12 / fund.distribution.perYear) === 0 ? 1 : 0) + (m === T ? 1 : 0);
  const countIn = (m: number) => trace?.read?.[m]?.count ?? (trace?.read ? 0 : ordersIn(m));
  const tradingIn = (m: number) => trace?.read?.[m]?.trading ?? (trace?.read ? 0 : (m === 1 ? C[0]! : 0) + (m <= goal.months ? C[m]! : 0));
  const placedIn = (m: number, amount: number) => {
    if (!trace || !(amount > 0)) return;
    const at = trace.placed[m] ?? { count: 0, trading: 0 };
    trace.placed[m] = { count: at.count + 1, trading: at.trading + amount };
  };
  // room for every lot the run can buy (the amount now, each month's orders and a distribution's), so the lists never grow
  const lots = new LotQueue(2 + T * ((input.ordersPerMonth ?? 1) + 1));
  // F-09: the commissions the sale's gain counts, by who computes its tax (G-20)
  const counted = gainCounted(gainTaxOf(input.gainTax, input.broker));
  // F-109: whole units. The unit's price in shekels moves with the fund's value per unit (`nav`, 1 at the start). Cash an order leaves waits in
  // two pockets: shekels not yet converted (`waitingNis`), and the fund's currency a distribution left (`waitingHeld`, in that currency), which
  // the next order spends without converting it again.
  const unitBuy = input.wholeUnits;
  if (unitBuy && !(unitBuy.price > 0)) throw new RangeError(`F-109: a unit's price of ${unitBuy.price} must be above 0`);
  if (unitBuy) formulas.push("F-109");
  let waitingNis = 0;
  let waitingHeld = 0;
  // F-12: of the bound counts, those whose order was priced on the house's standing-order line (`buyStanding`), the rest on its regular one
  const wait = { monthly: 0, placed: 0, skipped: 0, atMinimum: 0, capped: 0, fixed: 0, standingAtMinimum: 0, standingCapped: 0, standingFixed: 0 };

  // a flat price for a small trade (F-12), in shekels, or Infinity where the line has none
  const flatOf = (l: Commission | undefined, fxRateNow: number) => (l?.flatUpTo ? l.flatUpTo.amount * sumRate(l, "flatUpTo", fxRateNow) : Infinity);
  /**
   * One way to place an order (`buy` tries one or two): the conversion of the shekels `fresh`, then the trade the cash pays for with its
   * commission. Made once for the run, not for each order: `buy` passes what the order is placed with.
   */
  const order = (at: SecuritiesTariff, terms: { fxRate: number }, tradeTerms: { fxRate: number; sharePrice: number | undefined }, fresh: number, held: number, whole: boolean, line: Commission | undefined, conversion: SecuritiesTariff["fx"]) => {
    if (!whole) {
      // F-08, F-12: by amount the order spends its cash. Its shekels are converted as far as converting them buys the most (F-13: a step by
      // size whose top a smaller conversion stays under can buy more than the whole cash; the rest waits unconverted), and only where that is
      // more than nothing, as F-109 counts them; otherwise they wait unconverted, and the fund's currency the order holds buys alone. A cash
      // that cannot pay the commission on some trade is not placed, and waits for the next order as F-109's does
      const conv = tariff.currency ? convertedAtMost(fresh, conversion, terms, at.fxSpread) : { converted: fresh, cost: 0, left: fresh };
      const placed = orderByAmount(fresh, held, conv, (cash) => buyWithCash(cash, line, tradeTerms));
      if (!placed) return { fx: 0, trade: 0, commission: 0, cost: 0, leftNis: fresh, leftHeld: held, bound: null };
      const { trade, commission } = placed.bought;
      return { fx: placed.fx, trade, commission, cost: placed.fx + commission, leftNis: placed.leftNis, leftHeld: placed.leftHeld, bound: commissionBound(line, trade, tradeTerms) };
    }
    // F-109: the most whole units the cash pays for at the ask, with their commission and the conversion of the shekels they need; the
    // conversion is charged on the shekels converted, the cash that pays for it (as F-08 charges it on a contribution)
    const ask = unitBuy!.price * nav * (1 + spread);
    // the count starts from the most the cash could buy with the charges the order makes at the least. The shekels count only where
    // converting them leaves more than nothing: an order the held cash covers converts none, so a conversion's minimum takes nothing from it.
    // A step of a conversion priced by its size (nothing, a flat price, a share off, F-13) or a flat price for a small trade (F-12) can make a
    // smaller order cheaper than the whole cash's, so the start takes the most any conversion of the shekels leaves and the lower of the two
    // trade prices, and the loop below checks each count exactly
    const room = held + (tariff.currency ? convertedAtMost(fresh, conversion, terms, at.fxSpread).left : fresh);
    const sized = buyWithCash(room, line, tradeTerms);
    const most = Math.max(sized.trade, room - Math.min(sized.commission, flatOf(line, terms.fxRate)));
    // each count's shekels whose conversion leaves what it owes: c = owed + fx(c), solved step by step where the conversion is priced by its
    // size (F-13, `convertFor`); a conversion that leaves more than it owes keeps the rest in the fund's currency
    const placed = orderInUnits(fresh, held, ask, most, (trade) => ({ commission: tradeCommission(line, trade, tradeTerms) }), (owed) =>
      tariff.currency ? convertFor(owed, conversion, terms, at.fxSpread) : { converted: owed, cost: 0, extra: 0 },
    );
    if (placed) {
      const { trade, bought, conv } = placed;
      return { fx: conv.cost, trade, commission: bought.commission, cost: conv.cost + bought.commission, leftNis: placed.leftNis, leftHeld: placed.leftHeld, bound: commissionBound(line, trade, tradeTerms) };
    }
    return { fx: 0, trade: 0, commission: 0, cost: 0, leftNis: fresh, leftHeld: held, bound: null };
  };

  /**
   * One order: FX fee on a contribution, then trade value and commission, bought at the ask. A monthly purchase (`standing`) is placed the
   * standing-order way: the standing commission with the standing conversion, where the tariff prints them. Where the group or the person set the
   * regular price of a side (`cheaperOfStandingTrade`, `cheaperOfStandingFx`), the person can place the order the regular way instead: the regular
   * commission (a side with no flag keeps its standing commission, F-12) with the regular conversion. The order pays the cheaper whole order
   * (F-101); a commission of one way never combines with the conversion of the other.
   */
  const buy = (cash: number, month: number, eventMonth: number, convert: boolean, standing = false) => {
    const at = tariffAt(month);
    const terms = { fxRate: fxRate(eventMonth) };
    const tradeTerms = { fxRate: terms.fxRate, sharePrice: sharePrice(month) };
    // F-109: the cash of this order and what earlier orders left. Shekels are converted (a fund in a foreign currency); a distribution's cash
    // and what one left are in the fund's currency already. Without a currency nothing is converted and the two pockets are alike.
    const fresh = (convert ? cash : 0) + waitingNis;
    const held = (convert ? 0 : cash) + waitingHeld * fxRate(eventMonth);
    const whole = unitBuy !== undefined && !(standing && unitBuy.monthlyByAmount);
    if (dc) {
      // F-128: the deal has no standing-order price; every order is priced alike
      // the amount now is priced at month 0's rate and unit price, as the house's row prices it
      const placed = dc.order(month, fresh, held, whole ? unitBuy!.price * nav * (1 + spread) : null, lots.totalUnits() * nav, eventMonth);
      placedIn(month, placed.trade);
      waitingNis = placed.leftNis;
      waitingHeld = placed.leftHeld / fxRate(eventMonth);
      if (standing) {
        wait.monthly++;
        if (placed.trade > 0) wait.placed++;
        else wait.skipped++;
      }
      if (placed.trade <= 0) return;
      tally.fee("fx", placed.fx);
      tally.fee("trade", placed.commission);
      byFee({ total: placed.cost, parts: placed.parts });
      const value = navBought(placed.trade, spread);
      tally.fee("spread", placed.trade - value);
      // the order's commission is kept beside the lot's cost, which counts it where the gain's computation does (TXS-06); its conversion fee
      // is in neither (G-20)
      lots.push(value / nav, placed.trade, placed.commission, J ? J[eventMonth]! : Number.NaN);
      return;
    }
    const standingLine = standing ? (at.buyStanding ?? at.buy) : at.buy;
    let chosen = order(at, terms, tradeTerms, fresh, held, whole, standingLine, standing ? (at.fxStanding ?? at.fx) : at.fx);
    // the trade line the order is priced on is the standing order's where the house prints one, unless the regular way below wins on it
    let onStanding = standingLine !== at.buy;
    if (standing && (at.cheaperOfStandingTrade || at.cheaperOfStandingFx)) {
      // the way that buys the most, and of two that buy the same, the cheaper (by amount the two buy alike only when they cost the same)
      const regularLine = at.cheaperOfStandingTrade && at.buy ? at.buy : standingLine;
      const regular = order(at, terms, tradeTerms, fresh, held, whole, regularLine, at.fx);
      if (regular.trade > chosen.trade + 1e-9 || (Math.abs(regular.trade - chosen.trade) <= 1e-9 && regular.cost < chosen.cost)) {
        chosen = regular;
        onStanding = regularLine !== at.buy;
      }
    }
    waitingNis = chosen.leftNis;
    waitingHeld = chosen.leftHeld / fxRate(eventMonth);
    if (standing) {
      wait.monthly++;
      if (chosen.trade > 0) wait.placed++;
      else wait.skipped++;
      // F-12: the bound that set the monthly order's commission, for the page's line on what the monthly buys paid
      if (chosen.bound === "min") wait.atMinimum++;
      if (chosen.bound === "cap") wait.capped++;
      if (chosen.bound === "fixed") wait.fixed++;
      if (onStanding && chosen.bound === "min") wait.standingAtMinimum++;
      if (onStanding && chosen.bound === "cap") wait.standingCapped++;
      if (onStanding && chosen.bound === "fixed") wait.standingFixed++;
    }
    if (chosen.trade <= 0) return;
    tally.fee("fx", chosen.fx);
    tally.fee("trade", chosen.commission);
    const value = navBought(chosen.trade, spread);
    tally.fee("spread", chosen.trade - value);
    // the order's commission is kept beside the lot's cost, which counts it where the gain's computation does (TXS-06); its conversion fee is
    // in neither (G-20)
    lots.push(value / nav, chosen.trade, chosen.commission, J ? J[eventMonth]! : Number.NaN);
  };
  /** F-109: the cash waiting in the account in month m, in shekels at the month's rate. */
  const waiting = (m: number) => waitingNis + waitingHeld * fxRate(m);

  // F-20 distributions: Israeli rate, and the foreign withholding credited against it (TXF-17, TXF-18).
  let israeliDistRate = 0;
  // F-27, F-51: the IRA hishtalmut, a provident wrapper, owes no tax during the run (TXH-18)
  const providentWrapper = input.wrapper?.kind === "ira-hishtalmut";
  let foreignWithholding = 0;
  if (fund.distribution) {
    formulas.push("F-20");
    if (fund.kind === "money-market-taxable") {
      // The holder of a taxable fund pays nothing on its distributions; the fund has paid (TXS-11).
      during.cite("TXS-11");
    } else if (isForeign) {
      israeliDistRate = providentWrapper ? 0 : foreignDistributionRate(during, fund);
      // the foreign tax credit and its cap are looked at here and taken after the run where they changed the tax
      during.peek.cite("TXF-17");
      during.peek.cite("TXF-18");
      // F-20 knows the foreign withholding of a fund of a country with a row in `DISTRIBUTION_WITHHOLDING`; the callers stop a distributing
      // fund of any other domicile before the run (the indices page's `fundRun` and `customFundGaps`, the guides' `buildFund`), so reaching
      // here without one is a caller's error
      const withheld = fund.domicile ? DISTRIBUTION_WITHHOLDING[fund.domicile] : null;
      if (!withheld) throw new Error("F-20: a distributing foreign fund needs a domicile whose withholding F-20 reads (DISTRIBUTION_WITHHOLDING)");
      switch (withheld.kind) {
        case "treaty-dividend-by-form":
          // the tax withheld on the distribution is a dividend's under the treaty, credited as one (a US fund's: TXF-41)
          during.cite(withheld.treaty);
          // D121: the form is taken as given unless the person said it was not; what happens without it, and that it lapses, is the
          // without-form rule's (TXF-13)
          // inside a provident wrapper, whether the fund is a treaty resident at all is open (TXK OQ7, TXK-18): the run takes the rate with
          // no treaty, the cautious side, and says less tax may be withheld: TXF-13's 30%, which is the country's own rate on a foreign
          // holder, the most it withholds (TXF-53)
          if (fund.w8ben === false || providentWrapper) {
            foreignWithholding = during.rate(withheld.withoutForm.rule, withheld.withoutForm.figure);
            if (providentWrapper) {
              during.cite(withheld.noTreaty);
              during.peek.cite(withheld.withForm.rule);
              tally.flag("TXK-OQ7");
            }
          } else {
            foreignWithholding = during.rate(withheld.withForm.rule, withheld.withForm.figure);
            during.peek.cite(withheld.withoutForm.rule);
          }
          break;
        case "none":
          // the country deducts nothing from the distribution (an Irish ETF's: units in a recognised clearing system, or a non-resident
          // declaration, TXF-28, G-05 closed; a Luxembourg fund's to a non-resident, TXF-62), so the foreign withholding stays 0
          during.cite(withheld.rule);
          break;
        default:
          assertNever(withheld);
      }
      // A distribution at a foreign broker is not withheld in Israel: its advance is due by 30 April of the next year (TXF-21).
      if (atForeignBroker && !providentWrapper) tally.accountFlag("TXF-21", undefined, {});
    } else {
      israeliDistRate = providentWrapper ? 0 : during.rate("TXS-10", "rate");
      // F-04: a typed Israeli fund's distributions are taxed as an exempt fund's (TXS-10), the same reading as its exit (TXS-24)
      if (!providentWrapper && fund.kind === "israeli-fund" && fund.notKnown === "documents") during.label("reading", "TXS-24");
    }
    // F-27: a provident fund's dividends and interest are exempt fund income (s.9(2)(א), TXK-18), so a provident wrapper's distributions
    // bear no Israeli tax during the run and add nothing to a year's surtax; what a fund's own country withholds stays F-20's
    if (providentWrapper) during.cite("TXK-18");
  } else if (isForeign) {
    // An accumulating foreign fund is taxed only at sale under TXF-11, which the law supports by implication (no deemed-distribution
    // rule reaches a non-controlling holder; no sentence says it): computed and ranked on the site's reading, which its label says (F-65,
    // G-18, product D120); a fund whose own annex reports a ruling that says so cites the rule instead. No secondary source is cited.
    if (fund.saleOnlyRuling) during.cite("TXF-11");
    else during.label("reading", "TXF-11");
  }
  // The dollar value is known only when the tariff gives the currency's rate. It is looked at for a flag and changes no number. TXF-27's
  // threshold is in dollars, so the holding is measured in dollars: on the instrument's path where it is in dollars, on the index's where
  // the fund moves with a dollar index on a line in another currency (F-65), else at F-84's dollar rate held for the run, as F-12 holds a
  // sum in a currency the run has no path for. A run given no dollar rate beside another currency (a caller with no F-84 rate for it) cannot
  // set the holding against the threshold, and leaves it unlooked at rather than measure it in that currency
  const dollarRate = ((): ((m: number) => number) | null => {
    const cur = tariff.currency;
    if (fund.domicile !== "us" || !cur) return null;
    if (cur.code === "USD") return fxRate;
    if (cur.dollarRate === undefined) return null;
    const start = cur.dollarRate;
    if (indexPath && fund.indexCurrency?.code === "USD") {
      return (m: number) => {
        const x = indexPath[m];
        if (x === undefined) throw new Error(`F-65: the index's currency's path has no month ${m}`);
        return start * x;
      };
    }
    return () => start;
  })();
  // the threshold is looked at only where the holding can be set against it
  const estateThreshold = dollarRate ? book.peek.amount("TXF-27", "estate_threshold", "USD") : undefined;

  // the IRA manager's fee cap is looked at, and taken where it cut the fee
  const managerCap = input.wrapper ? book.on("fees", "manager").peek.rate("PF-06", "balance_cap") : 0;
  const wrapperFee = input.wrapper ? Math.min(input.wrapper.managerFee, managerCap) : 0;
  if (input.wrapper && input.wrapper.managerFee > managerCap) book.on("fees", "manager").took("PF-06");
  if (input.wrapper) formulas.push("F-51", "F-15", "F-46");
  // No custody fee on money-market fund units at a bank (BRK-17, BANK-18); at a non-bank member the tariff's custody line
  // applies as published (F-14; BRK-17 binds banks only, and MF-26 does not bind an investment marketer).
  const mmfFree = isMmf && input.memberKind !== "non-bank";
  if (mmfFree) {
    custodyBook.cite("BRK-17");
    custodyBook.peek.cite("BANK-18");
  }
  // F-102 with BANK-35: from the order's start the Governor caps managing a payment account (a current account included) by the month's
  // actions, lower for 0 to 2 actions than the minimum a bank's row counts. How the amended rules count an action is not in the rule base,
  // so the run keeps the price list's minimum for the whole plan and flags the first month, from the cap's start on, whose stretch charges a
  // minimum above the lower cap (an exempt stretch charges nothing): the account's cost may be too high from then on (method F-102).
  // The cap is looked at without citing it, and cited only where it flags: a row it changes nothing on does not list it among its rules.
  // A record without the figure is cited at once, so the run fails as any missing rule does.
  // A deal's current account is read in the month's loop, once the month's orders are placed: a card split by a month's trading or
  // the value held charges one step's price, which only then is known; its step of a month's actions is the deal's pick. The cap
  // compared is always the one for 0 to 2 actions, the lowest of every band: the run never reads its orders as the cap's actions (F-102).
  let accountCap: { value: number; from: number } | null = null;
  if (tariff.currentAccount !== undefined || (dc && input.deal!.currentAccount?.length)) {
    const cap = ctx.rules.find((r) => r.id === "BANK-35")?.figures?.account_fee_up_to_2_actions as { value?: unknown; effective_from?: string | null } | undefined;
    if (typeof cap?.value !== "number") book.amount("BANK-35", "account_fee_up_to_2_actions");
    else {
      const capMonth = Math.max(1, cap.effective_from ? monthOfDate(ctx.runDate, cap.effective_from) : 1);
      if (dc) accountCap = { value: cap.value, from: capMonth };
      else {
        for (let m = capMonth; m <= T; m++) {
          if ((tariffAt(m).currentAccount ?? 0) > cap.value) {
            book.on("fees", "account").peek.amount("BANK-35", "account_fee_up_to_2_actions");
            tally.accountFlag("BANK-35", m, CURRENT_ACCOUNT);
            break;
          }
        }
      }
    }
  }
  const custodyLineAt = (m: number) => (mmfFree ? undefined : tariffAt(m).custody);

  // TXS-06: the exit tax year's custody and the account's periodic fee, which the gain counts where its computation does (G-20)
  let exitYearCustody = 0;
  let exitYearAccount = 0;
  let accountCharged = false;
  let eventCharged = false;
  // G-32: the custodian's corporate-event charges of the exit tax year, and the month of the first
  let exitYearEvents = 0;
  let eventMonth: number | undefined;
  let foreignTax = 0;
  let israeliDistTax = 0;
  let fundLevelTax = 0;
  // the taxable fund's own loss not yet set against its gains, per unit (TXS-44)
  let fundLossPerUnit = 0;
  let distThisYear = 0;
  let exitYearDist = 0;
  // F-43: the exit year's surtax on its distributions, paid off the sale's cash
  let surtaxAtExit = 0;
  // F-08 step 5: units removed to pay a fee, a fund event's charge or a year's surtax are sold, each a sale for tax at the rate of the exit's
  // gain, where the holder is taxed at a sale (not a provident wrapper's, nor a taxable fund's holder, TXS-11); with that rate blocked by an
  // open rule the exit stops the run, and the units are removed with no tax
  const exitRule = isForeign ? "TXF-02" : isMmf ? "TXS-12" : "TXS-09";
  const saleRate = input.wrapper || fund.kind === "money-market-taxable" ? undefined : unlessBlocked(() => during.peek.rate(exitRule, "rate")).value;
  const sales = new SalesDuringRun(() => saleRate ?? 0);
  // G-20: the same sales' years with every item counted, and what each year's tax would have grown to at the exit, first order (method G-20):
  // grown by the fund's total return, its growth with each distribution kept in (`totalReturn`), from the lowest it stood at in the year
  let salesAll = { gains: 0, fees: 0 };
  const lowerByYear: { year: number; lower: number; returnLow: number }[] = [];
  let totalReturn = 1;
  let yearReturnLow = Number.POSITIVE_INFINITY;
  let blockedDuring: Outcome | undefined;
  /**
   * Sells units worth what `pay` asks in month m at the bid (NAV less the half-spread, as the exit sells, F-09; no commission counted), with
   * the tax the sale's own gain adds; returns what `more` took.
   */
  const sell = (pay: number, m: number, more?: (g: number) => number): number => {
    if (!(pay > 0)) return 0;
    const units = lots.totalUnits();
    const bid = nav * (1 - spread);
    if (saleRate === undefined) {
      const sold = Math.min(pay, units * bid);
      lots.removeFifo(sold / bid);
      tally.fee("spread", (sold * spread) / (1 - spread));
      return 0;
    }
    const indexNow = J[m] ?? Number.NaN;
    const gainOf = (v: number, purchase: boolean) => saleGain(lotsAsCounted(firstFifo(lots.iter(), v / bid), purchase), indexNow, bid);
    const sold = sales.solve(pay, units * bid, (v) => gainOf(v, counted.purchase), more);
    salesAll.gains += gainOf(sold.value, true);
    lots.removeFifo(sold.value / bid);
    tally.fee("spread", (sold.value * spread) / (1 - spread));
    sales.record(sold.gain, sold.tax);
    yearReturnLow = Math.min(yearReturnLow, totalReturn);
    tally.taxDuring += sold.tax;
    // the rule is on the book where the sale paid a tax: a sale the year's tax asks nothing of can leave a fraction of an agora from
    // the order of its sums, which is no tax
    if (Math.abs(sold.tax) >= 1e-9) {
      during.took(exitRule);
    }
    return sold.extra;
  };
  tally.point(0, 1, 0);

  for (let m = 1; m <= T; m++) {
    navAt[m] = nav;
    // 1-2. Contributions at the start of the month, each its own order (A-28).
    if (m === 1 && C[0]! > 0) buy(C[0]!, m, 0, true);
    if (m <= goal.months && C[m]! > 0) for (let k = 0; k < orders; k++) buy(C[m]! / orders, m, m, true, true);
    tally.paidIn += (m === 1 ? C[0]! : 0) + (m <= goal.months ? C[m]! : 0);

    // F-109, F-91: the cash waiting for a unit this month, which the month's growth and its share of the holdings do not reach (`waitingCarried`)
    const waitingNow = unitBuy ? waiting(m) : 0;
    if (unitBuy) tally.waitFrom(waitingNow);
    // 3. Growth less drag (F-10). The sum over the lots is kept while the lots stand: at 40 years it is 480 lots, several times a month, in every run.
    let units = lots.totalUnits();
    const before = units * nav;
    const dm = deltaAt(m);
    tally.fee("fund", (before * dm) / 12);
    // F-20, taxable fund: the fund's tax on its month, per unit, after its own losses carried (TXS-44); never below 0
    const fundTax = fundLevelTaxOn(nav * g, fundLossPerUnit, fundLevelRate);
    fundLossPerUnit = fundTax.carried;
    fundLevelTax += units * fundTax.tax;
    const growth = 1 + g - dm / 12 - fundTax.tax / nav;
    nav *= growth;
    totalReturn *= growth;
    tally.grow(growth);

    // 4. Distributions (F-20): paid out of the fund's value; the net is reinvested as a new lot.
    if (fund.distribution && m % (12 / fund.distribution.perYear) === 0) {
      const share = fund.distribution.yield / fund.distribution.perYear;
      const dist = units * nav * share;
      nav *= 1 - share;
      const t = distributionTax(dist, israeliDistRate, foreignWithholding);
      // F-91: a shekel held pays the distribution's tax and keeps the rest, as the money fees and the waiting cash are carried with would have
      const perShekel = distributionTax(1, israeliDistRate, foreignWithholding);
      tally.distributionTaxed(share * (perShekel.foreign + perShekel.israeli));
      foreignTax += t.foreign;
      israeliDistTax += t.israeli;
      tally.taxDuring += t.foreign + t.israeli;
      // G-23: the Israeli tax on the distribution, which unused credit points could lower; not the tax withheld abroad
      tally.capitalTax(taxYearOf(m, first), t.israeli, taxedBeside(during, profile, m, first));
      // the year's taxable distributions, for the surtax (TXG-09); a taxable fund's are exempt to the holder (TXS-11), so they are none
      if (fund.kind !== "money-market-taxable" && !providentWrapper) distThisYear += dist;
      buy(t.net, m, m, false);
      units = lots.totalUnits();
      // F-103: the custodian's charge for the dividend, paid by removing units oldest first; it is not a fee the sale gain is reduced by
      const asked = dc ? scaled(dc.event(m, units * nav), units * nav) : null;
      const event = asked ? asked.total : corporateEventFee(tariff.perDividend, fxRate(m), units * nav);
      if (asked) byFee(asked);
      if (event > 0) {
        sell(event, m);
        units = lots.totalUnits();
        tally.fee("custody", event);
        eventCharged = true;
        // G-32: in the exit tax year it may be a custody fee the sale gain is reduced by (TXS-06), which the rule base does not settle
        if (taxYearOf(m, first) === taxYearOf(T, first)) {
          exitYearEvents += event;
          eventMonth ??= m;
        }
      }
    }

    // 5. Holding costs, paid by removing units oldest first (F-14, F-17, F-15 for the IRA manager). A share of the holdings (custody, the
    // IRA manager's fee) is charged on the units alone. A fee a month for the account (F-17's fixed fee, F-102's current account) is owed
    // whether or not a unit is held: where the units cannot pay it, the cash waiting for the next order (F-12 by amount, F-109 in whole
    // units) pays the rest, shekels first; what neither can pay is not charged (method F-17).
    const manager = (wrapperFee / 12) * units * nav;
    // F-128: a deal's shares of what is held and its sums, each fee's part kept beside its line; a money-market unit at a bank pays no custody
    // (F-14), whether the deal prices it as a share of what is held or as a sum
    const dealHeld = dc ? (mmfFree ? { total: 0, parts: [], atRate: 0 } : dc.held(m, units * nav - manager)) : null;
    const sumsAsked = dc ? dc.sums(m, units * nav - manager) : null;
    // F-102 with BANK-35 on a deal: the first month from the cap's start whose current account is charged above the cap for 0 to 2 actions
    if (dc && accountCap && m >= accountCap.from && dc.accountMonthly(m, units * nav - manager) > accountCap.value) {
      book.on("fees", "account").peek.amount("BANK-35", "account_fee_up_to_2_actions");
      tally.accountFlag("BANK-35", m, CURRENT_ACCOUNT);
      accountCap = null;
    }
    const dealSums = sumsAsked && mmfFree ? { ...sumsAsked, custody: { total: 0, parts: [] } } : sumsAsked;
    const custody = dealHeld ? dealHeld.total : custodyFee(custodyLineAt(m), m + offset, units * nav - manager);
    const heldLeft = units * nav - manager - custody;
    const cashLeft = waiting(m);
    // F-128: a deal's custody priced as a sum is charged as the account's own sums are (F-17), and reported on custody's line
    const sums = fixedFee(dealSums ? dealSums.custody.total + dealSums.fixed.total : tariffAt(m).monthlyFee, heldLeft + cashLeft);
    const custodySum = dealSums && dealSums.custody.total > 0 ? (sums * dealSums.custody.total) / (dealSums.custody.total + dealSums.fixed.total) : 0;
    const fixed = sums - custodySum;
    // F-102: the current account at a bank, after the account's own fees, at the price of the month's stretch (F-101: a group exempt for a
    // time); it stays out of the exit year's fees (TXS-06)
    const account = currentAccountFee(dealSums ? dealSums.account.total : tariffAt(m).currentAccount, heldLeft + cashLeft - sums);
    // the units pay first, as they always did; the waiting cash pays only what they cannot
    const fromCash = Math.min(cashLeft, Math.max(0, sums + account - Math.max(0, heldLeft)));
    if (fromCash > 0) {
      const nis = Math.min(waitingNis, fromCash);
      waitingNis -= nis;
      // the fund's currency a distribution left, at the month's rate; that conversion is not priced, though a line's minimum could make it cost as
      // much as the fee it pays (F-17 says when it arises and why it is left out)
      waitingHeld = Math.max(0, waitingHeld - (fromCash - nis) / fxRate(m));
    }
    // F-91: a shekel the fees did not take would have paid the share of the holdings this month charges at the margin (custody where its
    // minimum and maximum do not bind, the IRA manager's fee), so the fees are carried to the exit net of it; a fixed sum takes no share
    const custodyLine = custodyLineAt(m);
    const held = units * nav;
    const custodyAtRate = custodyLine !== undefined && custody > 0 && Math.abs(custody - custodyLine.rate * (held - manager)) <= 1e-9 * Math.max(1, custody);
    const marginal = dealHeld ? dealHeld.atRate : custodyAtRate ? custodyLine.rate : 0;
    tally.grow(1 - marginal * (1 - wrapperFee / 12) - wrapperFee / 12);
    if (unitBuy) tally.waitTo(waitingNow);
    const fromUnits = custody + custodySum + manager + fixed + account - fromCash;
    // TXS-06: the year's custody and account fees the computation counts come off the year's gains (G-20)
    sales.fees += (counted.custody ? custody + custodySum : 0) + (counted.account ? fixed : 0);
    salesAll.fees += custody + custodySum + fixed;
    if (fromUnits > 0) {
      sell(fromUnits, m);
      units = lots.totalUnits();
    }
    tally.fee("custody", custody + custodySum);
    tally.fee("fixed", fixed);
    tally.fee("account", account);
    // F-128: each deal fee's part, carried as its line is, after the month's growth and its share of the holdings
    if (dealHeld && dealSums) {
      byFee(dealHeld);
      byFee(scaled(dealSums.custody, custodySum));
      byFee(scaled(dealSums.fixed, fixed));
      byFee(scaled(dealSums.account, account));
    }
    if (account > 0) accountCharged = true;
    tally.fee("manager", manager);
    if (taxYearOf(m, first) === taxYearOf(T, first)) {
      exitYearCustody += custody + custodySum;
      exitYearAccount += fixed;
    }

    if (closesTaxYear(m, T, first)) {
      const year = taxYearOf(m, first);
      // F-43: the year's surtax, on its distributions and, before the exit's year, its sales' gains above its fees, with `g` more of them
      const surtaxOn = (g: number) => (distThisYear > 0 || sales.gains + g > sales.fees ? yearlySurtax(surtaxDuring, profile, distThisYear + (m === T ? 0 : Math.max(0, sales.gains + g - sales.fees)), year) : 0);
      // it leaves the account at the year's close as the fees do, by a sale of units oldest first, which pays the surtax its own gain adds
      // too; at the horizon, off the sale's cash, as a bond's does
      // a year whose surtax figures an open rule or a method gap blocks charges none, and the run is listed on it, as an exit it blocks is
      // (its figures are read for the year whatever the amount, so a sale's `more` below reads what this one did)
      const charged = unlessBlocked(() => surtaxOn(0));
      if (charged.outcome) blockedDuring ??= charged.outcome;
      let surtax = charged.value ?? 0;
      if (surtax > 0) {
        // the surtax is settled through the return, never withheld (TXG-11, G-21)
        tally.flag("G-21", m);
        if (m === T) surtaxAtExit = surtax;
        else if (units > 0) {
          const s0 = surtax;
          surtax += sell(surtax, m, (g) => surtaxOn(g) - s0);
          units = lots.totalUnits();
        }
        tally.taxDuring += surtax;
      }
      if (m < T && saleRate !== undefined && !charged.outcome) {
        // G-20: what counting every item would have lowered this year's tax by, its surtax with it (on a book of its own, so its reads leave
        // the run's rules as they are), grown to the exit as the units it took would have
        const allBase = Math.max(0, salesAll.gains - salesAll.fees);
        let surtaxAll = 0;
        if (surtax > 0 && (distThisYear > 0 || allBase > 0)) {
          const dryBook = ruleBook(ctx, years);
          surtaxAll = yearlySurtax(dryBook.on("taxDuring"), profile, distThisYear + allBase, year);
          lookedAt(during, dryBook.used());
        }
        const lower = saleRate * (sales.taxed() - allBase) + Math.max(0, surtax - surtaxAll);
        if (lower > 0) lowerByYear.push({ year, lower, returnLow: yearReturnLow < Number.POSITIVE_INFINITY ? yearReturnLow : totalReturn });
      }
      if (m === T) exitYearDist = distThisYear;
      distThisYear = 0;
      if (m < T) {
        if (sales.loss() > 0) tally.flag("G-07", m);
        // G-23: the year's tax at its sales is a tax on capital income the credit points could lower
        tally.capitalTax(year, sales.withheld, taxedBeside(during, profile, m, first));
        sales.closeYear();
        salesAll = { gains: 0, fees: 0 };
        yearReturnLow = Number.POSITIVE_INFINITY;
      }
    }
    if (estateThreshold !== undefined && dollarRate && (units * nav) / dollarRate(m) > estateThreshold) tally.flag("TXF-27", m);
    tally.point(m, I[m]!, units * nav + waiting(m));
  }

  // TXF-17's credit changed the tax where foreign tax was withheld on a distribution Israel taxes, and TXF-18's cap where it held the credit
  // below the foreign tax
  if (foreignTax > 0 && israeliDistRate > 0) {
    during.took("TXF-17");
    if (foreignWithholding > israeliDistRate) during.took("TXF-18");
  }
  if (accountCharged) formulas.push("F-102");
  if (eventCharged) formulas.push("F-103");

  // F-09 exit: sold at the bid; commission and FX fee paid out of them, each at most what it is charged on; the consideration is the sale
  // value less its commission (TXS-06), not less the conversion's fee (G-20); the exit year's custody and account fees are deducted from
  // the gain once (TXS-06).
  const value = lots.totalUnits() * nav;
  const gross = value * (1 - spread);
  tally.fee("spread", value - gross);
  const atExit = tariffAt(T);
  const dealSale = dc ? dc.sale(T, gross, value) : null;
  placedIn(T, gross);
  const commission = dealSale ? dealSale.total : saleCommission(atExit.sell, gross, { fxRate: fxRate(T), sharePrice: sharePrice(T) });
  tally.fee("trade", commission);
  if (dealSale) byFee(dealSale);
  // F-109: the cash still waiting is part of what is left, and no gain: the fund's currency is converted with the sale's proceeds
  const heldAtExit = waitingHeld * fxRate(T);
  const converted = gross - commission + heldAtExit;
  const dealOut = dc && tariff.currency && converted > 0 ? dc.convertOut(T, converted, value) : null;
  // F-128: the run settled where every charge prices what the run placed in the steps of what it read
  if (trace && dc) {
    const read = trace.read;
    trace.settled = read !== null && dc.activityKey((m) => read[m] ?? NO_ACTIVITY, T) === dc.activityKey((m) => trace.placed[m] ?? NO_ACTIVITY, T);
  }
  const saleFx = saleConversionOf(atExit);
  const fx = dealOut ? dealOut.total : tariff.currency ? saleConversion(saleFx.fx, converted, { fxRate: fxRate(T) }, saleFx.fxSpread) : 0;
  tally.fee("fx", fx);
  if (dealOut) byFee(dealOut);
  const proceeds = converted - fx + waitingNis;
  // F-09: the exit sale as a price per unit reads it, where the fund has a unit price in a foreign currency: its value at the bid, the
  // month's exchange rate, one unit's price in shekels, so a page or test can count the units sold (`exitGross / exitUnitPrice`), and the
  // shekels the sale's conversion converts
  const exitUnitPrice = tariff.currency ? sharePrice(T) : undefined;
  const exitDetail: Record<string, number> =
    exitUnitPrice !== undefined ? { exitGross: gross, exitFxRate: fxRate(T), exitUnitPrice: exitUnitPrice * fxRate(T), exitConverted: converted } : {};
  // F-109: what whole units did to the monthly purchases, for the page's line on the row
  const unitDetail: Record<string, number> = unitBuy ? { wholeUnits: 1, unitPrice: unitBuy.price, cashLeft: waitingNis + heldAtExit } : {};
  // A-28, F-12, F-109: the monthly purchases, those placed and those whose cash waited, and of those placed, the ones whose commission was the
  // line's minimum or its cap, by a house's price list (a deal's orders are its own, F-128)
  const orderDetail: Record<string, number> = { monthlyBuys: wait.monthly, monthlyOrders: wait.placed, monthlySkipped: wait.skipped, ...(dc ? {} : { monthlyAtMinimum: wait.atMinimum, monthlyCapped: wait.capped, monthlyFixed: wait.fixed, monthlyAtMinimumStanding: wait.standingAtMinimum, monthlyCappedStanding: wait.standingCapped, monthlyFixedStanding: wait.standingFixed }) };
  // F-128: the months each of a deal's fees was charged within its steps, out of the run as data for the page's marks
  const reached = (r: RunResult): RunResult => (dc ? { ...r, dealReach: dc.reach() } : r);

  const lotsHeld = lots.lots();
  // F-09: the lots' cost holds each purchase commission where the computation counts it, the consideration is the sale's value less its
  // commission where it counts that, and the exit year's custody and account fees come off where it counts them (TXS-06); G-20 says how much
  // more the run could leave had it counted every one
  const exitYearFees = (counted.custody ? exitYearCustody : 0) + (counted.account ? exitYearAccount : 0);
  const lotsLeft = lotsAsCounted(lotsHeld, counted.purchase);
  const cost = lotsLeft.reduce((s, l) => s + l.basis, 0);
  // Each lot indexed by J_T / J_lot; when the index (CPI or exchange rate) fell, its inflationary amount is zero and
  // the part of a nominal loss equal to the fall is not allowable (TXS-02; method F-09). With the exchange
  // rate as the index, what makes it the index is named beside it: TXF-03 for a foreign-currency security held directly, TXS-14 for an
  // Israeli foreign-investment fund's principal currency, and for a TASE foreign fund the statement its annex makes, which the run already
  // carries, or, where its annex states none, the site's reading of TXF-04, which its `reading` or `cautious` label says; no rule for either
  // (D84). The exit year's fees are deducted after the fall's cap (TXS-06); whether they sit inside the nominal loss the cap limits is an
  // open reading (G-07).
  // the consideration is the sale's value less its commission where counted (TXS-06), each unit's share of it alike
  // `joined` is what the sale adds to its year's base with the year's sales during the run (F-08 step 5): its real gain where that is 0 or
  // more, and below 0 a loss measured in nominal terms only (TXS-02), the smaller of the real and the nominal loss before the fees, which
  // come off after it as they do off the real gain
  const realGainOf = (held: readonly Lot[], saleCommission: number, fees: number) => {
    const consideration = gross - saleCommission;
    const a = indexedCost(held, J[T]!, gross > 0 ? (nav * (1 - spread) * consideration) / gross : 0);
    const before = consideration - a.indexed + a.fallDisallowed;
    const nominalBefore = consideration - held.reduce((t, l) => t + l.basis, 0);
    const joined = (before >= 0 ? before : Math.min(0, Math.max(before, nominalBefore))) - fees;
    return { consideration, adjusted: a, realGain: before - fees, joined };
  };
  const { consideration, adjusted, realGain, joined } = realGainOf(lotsLeft, counted.sale ? commission : 0, exitYearFees);
  const nominalGain = consideration - cost;
  const purchaseCommissions = lotsHeld.some((l) => l.commission > 0);
  const leftOut = (!counted.purchase && purchaseCommissions) || (!counted.sale && commission > 0) || (!counted.custody && exitYearCustody > 0) || (!counted.account && exitYearAccount > 0);
  // the exit year's fees off the gain are looked at, and taken where a taxed exit had any; the real gain's rule and the index's are looked at,
  // and taken only on an exit that taxes the real gain, not on one exempt for another reason (a wrapper's, a taxable fund's holder)
  exitTaxes.peek.cite("TXS-02");
  exitTaxes.peek.cite("TXS-06");
  if (adjusted.fell && fxIndexed && fund.kind !== "tase-foreign-fund") exitTaxes.peek.cite(fund.kind === "foreign-fund" ? "TXF-03" : "TXS-14");

  let outcome: Outcome = { code: "eligible" };
  let lossOffset = 0;
  let lossUnused = 0;
  let exit = { tax: 0, withheld: 0, refund: 0, capitalGainsTax: 0, surtax: 0, capitalSurtax: 0 };
  // the exit's tax after what the year's sales during the run withheld, and what a loss gave back of it (F-08 step 5)
  let settledTax = 0;
  let givenBack = 0;
  // G-20: the exit's tax with every item counted, where the computation left one out
  let taxAllCounted: number | null = null;
  // G-32: the exit's tax with the exit year's corporate-event charges off the gain as custody fees, where the year had any
  let taxEventsOff: number | null = null;
  if (input.wrapper) {
    // F-51: an IRA hishtalmut follows the study fund's exit (TXK-17); after the lock everything from
    // benefited deposits is exempt (TXH-09). The account is taken as all benefited money; an excess above
    // TXH-08 would be taxed under TXH-11 and is not split out here.
    exitTaxes.cite("TXK-17");
    exitTaxes.took("TXH-09");
    if (lockMonth! > goal.months) outcome = { code: "listed-not-ranked", reason: "B3", untilMonth: lockMonth! };
  } else if (fund.kind === "money-market-taxable") {
    // The holder pays nothing at sale (TXS-11, cited above); the fund's tax is inside the price.
  } else {
    // F-66: a loss carried from an earlier leg offsets the real gain first (TXS-17, TXS-18); a loss is not a negative tax.
    const carried = input.carriedLoss;
    const offset = carried ? Math.min(Math.max(0, carried.amount), Math.max(0, realGain)) : 0;
    if (carried && carried.amount > 0) {
      carried.ruleIds.forEach((id) => exitTaxes.cite(id));
      if (carried.carriedForward) tally.flag("TXS-18");
    }
    lossOffset = offset;
    lossUnused = carried ? Math.max(0, carried.amount) - offset : 0;
    // this exit taxes the real gain: the gain's indexing (TXS-02) and the rule naming its index went into the tax
    exitTaxes.took("TXS-02");
    const indexRule = taxIndexRule(fund);
    if (indexRule) exitTaxes.took(indexRule);
    // the exit's capital-gains rate is looked at and taken where the exit's tax is above 0; the exit year's sales during the run are one base
    // with the exit sale's, and what they withheld comes off its tax (F-08 step 5)
    const step = unlessBlocked(() => {
      const rate = exitTaxes.peek.rate(exitRule, "rate");
      return exitTax(exitTaxes, profile, T, joined - offset + sales.gains, rate, false, exitYearDist, first);
    });
    if (step.value) {
      exit = step.value;
      // a year whose exit sale's loss takes back what its sales withheld gets it back with the year's settling (TXS-19, reg. 9(א)(1)-(2));
      // what the sales left unwithheld in an earlier year, where they drained the account, is paid here
      const settled = exit.tax - sales.withheld;
      settledTax = Math.max(0, settled) + sales.total.unpaid;
      givenBack = Math.max(0, -settled);
      tally.taxDuring -= givenBack;
      if (step.value.capitalGainsTax > 0) exitTaxes.took(exitRule);
      const entered = { purchase: purchaseCommissions, sale: commission > 0, custody: exitYearCustody > 0, account: exitYearAccount > 0 };
      if ((counted.sale && entered.sale) || (counted.purchase && entered.purchase) || exitYearFees > 0) exitTaxes.took("TXS-06");
      // F-09, method §13: a house's own words for what its withholding counts are the rule its figure rests on (TXS-47)
      takeCounted(exitTaxes, counted, entered);
      // G-20: the same exit with every item counted, its whole tax (the age-60 brackets and the surtax with it), on a book of its own so its
      // reads leave the run's rules as they are
      if (leftOut) {
        const all = realGainOf(lotsAsCounted(lotsHeld, true), commission, exitYearCustody + exitYearAccount).joined;
        const allOffset = carried ? Math.min(Math.max(0, carried.amount), Math.max(0, all)) : 0;
        const dryBook = ruleBook(ctx, years);
        const dry = dryBook.on("taxAtExit");
        taxAllCounted = exitTax(dry, profile, T, all - allOffset + salesAll.gains, dry.peek.rate(exitRule, "rate"), false, exitYearDist, first).tax;
        lookedAt(exitTaxes, dryBook.used());
      }
      // G-32: the same exit with the exit year's corporate-event charges taken off the gain beside its counted fees (TXS-06), on a book of
      // its own, the run's counting otherwise as it is
      if (exitYearEvents > 0) {
        const less = realGainOf(lotsLeft, counted.sale ? commission : 0, exitYearFees + exitYearEvents).joined;
        const lessOffset = carried ? Math.min(Math.max(0, carried.amount), Math.max(0, less)) : 0;
        const dryBook = ruleBook(ctx, years);
        const dry = dryBook.on("taxAtExit");
        taxEventsOff = exitTax(dry, profile, T, less - lessOffset + sales.gains, dry.peek.rate(exitRule, "rate"), false, exitYearDist, first).tax;
        lookedAt(exitTaxes, dryBook.used());
      }
      if (step.value.settledByReturn) tally.flag("G-21");
    } else outcome = step.outcome;
    // G-07 is raised on the real loss, as F-40 states it, even where the loss for tax, measured in nominal terms, is 0
    if (realGain + sales.gains < 0) tally.flag("G-07");
    // A sale at a foreign broker is not withheld in Israel: the gain is reported, and its advance paid, by 31 July and 31 January (TXF-22).
    if (atForeignBroker) tally.accountFlag("TXF-22", undefined, {});
  }
  if (blockedDuring && outcome.code === "eligible") outcome = blockedDuring;

  const nominal = proceeds - settledTax + givenBack - surtaxAtExit;
  // G-20, G-23 and G-32 each bound how much lower a tax could be, so how much more is left (method §13). G-32 is the account's (its price list's charge) and moves the exit tax, not the charge's own cost
  const left = nominal;
  // G-20 holds the exit's tax with every item counted and each earlier year's tax on its sales during the run, grown to the exit as the
  // units it took would have grown (first order: what those units' own sales would have changed is left out)
  const salesLower = lowerByYear.reduce((t, y) => t + (y.lower * totalReturn) / y.returnLow, 0);
  const exitLower = taxAllCounted !== null ? Math.max(0, exit.tax - taxAllCounted) : 0;
  const g20 = exitLower + salesLower;
  const g32 = taxEventsOff !== null ? exit.tax - taxEventsOff : 0;
  // G-23: the credit points every resident has that the tax on the person's income leaves unused could lower the tax on the gain and the
  // distributions. A year's tax is lowered once: what G-20 takes off a year's tax comes off what the points can take off it (method §13).
  // G-20, G-23 and G-32 are tested together, never past the run's Israeli tax, which the three bound; the tax during the run holds what its
  // sales withheld, less what an exit loss gave back, and the exit's after them
  tally.capitalTax(taxYearOf(T, first), exit.capitalGainsTax, taxedBeside(exitTaxes, profile, T, first));
  const g20ByYear = new Map<number, number>([[taxYearOf(T, first), exitLower]]);
  for (const y of lowerByYear) g20ByYear.set(y.year, (g20ByYear.get(y.year) ?? 0) + y.lower);
  const raised = boundsRaised(ctx, { g20: Math.max(0, g20), g23: tally.pointsUnused(exitTaxes, profile, g20ByYear), g32: Math.max(0, g32) }, left, tally.taxDuring - foreignTax + settledTax);
  if (raised.g23) tally.flag("G-23", undefined, undefined, "tax");
  if (raised.g32) tally.accountFlag("G-32", eventMonth, {});
  if (g20 > 0 && raised.g20) flagLeftOut(tally, { lower: g20, indexAtExit: cpiAt(I, T), exitMonth: T, read: counted.read });
  return reached(tally.result(book, {
    exitMonth: T,
    nominal,
    index: I,
    taxAtExit: settledTax,
    outcome,
    detail: {
      realGain,
      nominalGain,
      // A-11 and A-07 as the run charged them (F-107, F-133): a page shows them on the receipt's line for the fund's own costs
      insideTax: withheld,
      trackingGap: tracking,
      fallDisallowed: adjusted.fallDisallowed,
      lossOffset,
      lossUnused,
      // F-08 step 5: the sales during the run, their gains, the tax they withheld, what an exit loss gave back, the losses no year used
      salesGain: sales.total.gain,
      withheldAtSales: sales.total.withheld,
      salesGainExitYear: sales.gains,
      withheldExitYear: sales.withheld,
      givenBack,
      salesLossUnused: sales.total.lossUnused,
      exitYearFees,
      exitYearCustody,
      exitYearAccount,
      withheld: exit.withheld,
      refund: exit.refund,
      capitalGainsTax: exit.capitalGainsTax,
      surtax: exit.surtax,
      capitalSurtax: exit.capitalSurtax,
      foreignTax,
      israeliTaxOnDistributions: israeliDistTax,
      fundLevelTax,
      ...orderDetail,
      ...unitDetail,
      ...exitDetail,
    },
    formulas,
  }));
}
