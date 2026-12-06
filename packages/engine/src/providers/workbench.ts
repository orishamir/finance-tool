// F-63 Provider workbench: one fund held, the same goal and behaviour, each provider's tariff at the chosen fee
// level (D4). Built on F-08 (`runSecurities`), F-61's building blocks (`withoutFeeLine`, `feeLines`) and F-80's
// tie test. No I/O: the fee
// snapshots (`data/fees/`) arrive as data.
import { unreachable, feesSnapshot, invariant, fractionOf, parsePercent, type FeesSnapshot, type ValueObject } from "@finance-tool/schema";
import { coverageLine } from "../compare/coverage.ts";
import { isTie, relativeGap } from "../compare/ranking.ts";
import type { CoverageLine, Reason } from "../compare/types.ts";
import { computedValue, weakestStrength } from "../fees/computed.ts";
import { feeLines, withoutFeeLine, type FeeLine } from "../fees/materiality.ts";
import type { Commission, ConversionPrice, Custody, SizeStep } from "../formulas/fees.ts";
import { perUnitOf } from "../formulas/deal.ts";
import type { Goal } from "../formulas/time.ts";
import { WITHHELD_NOTHING_CONFIRMED, type GainItem, type GainTax, type Profile } from "../ledgers/common.ts";
import { checkTariffPeriods, hasUnitPrice, memberKindOf, runSecurities, type Fund, type SaleConversionPrice, type SecuritiesInput } from "../ledgers/securities.ts";
import type { DealAccount } from "../ledgers/deal-account.ts";
import { stoppedOnRule } from "../open-readings.ts";
import { RecordInputError } from "../resolver.ts";
import type { RunContext, RunResult } from "../result.ts";

/** D4: the three fee levels. The two averages are the two sources the snapshots hold (regulator, TASE's per-member). */
export type FeeLevel = "list" | "regulator_average" | "tase_average" | "entered";

/** The tariff lines of a securities run the person may type in (state "entered"); a line left out stays at the list price. */
export interface EnteredTariff {
  readonly buy?: Commission;
  /** F-12: the price of a monthly purchase by standing order. Set only where the tariff has one; a line left out is the provider's own list line, if any (an entered `buy` or `sell` leaves the list's standing line out). */
  readonly buyStanding?: Commission;
  readonly sell?: Commission;
  /** F-24: a redemption. Read by the makam run only. */
  readonly redeem?: Commission;
  readonly custody?: Custody;
  /** A bare number is the percentage with no bounds; the `Commission` shape adds min and max in the instrument's currency (`in: "instrument"`); a `SizedConversion` prices it by its size. */
  readonly fx?: ConversionPrice;
  /** F-13: the conversion of a monthly purchase on a recurring plan. */
  readonly fxStanding?: ConversionPrice;
  /** F-13 (D65): the spread the provider's list limits, at its ceiling, kept beside a conversion price the person or a group sets. Absent with `fx`: the list's spread, if any. */
  readonly fxSpread?: ConversionPrice;
  /** F-13: the list's own price for a sale's conversion (`SecuritiesTariff.fxSale`); dropped where the person sets the conversion price, which then governs the sale too. */
  readonly fxSale?: SaleConversionPrice;
  readonly monthlyFee?: number;
  /** F-102 with F-101: the current account's monthly price in this stretch where a group's annex prints its own (0 for an exempt group);
   *  read only where the caller counts the bank's current account. Absent: the bank's ordinary minimum. */
  readonly currentAccount?: number;
  /** F-102: where the group's own current-account price is printed (`groups.entries[].current_account.source`), for the row's `lineSources`. */
  readonly currentAccountSource?: { readonly url: string; readonly title: string; readonly page?: number };
  /** F-12, F-13: a monthly purchase may be placed the regular way, one flag for each side (see `SecuritiesTariff.cheaperOfStandingTrade`). */
  readonly cheaperOfStandingTrade?: boolean;
  readonly cheaperOfStandingFx?: boolean;
  /**
   * F-101: a price for a time, as a sequence. These lines apply to the run's months 1 to `months`; `then` is the tariff after
   * them (the provider's own list lines under whatever `then` names), and may carry a period of its own, counted from the start of the run.
   */
  readonly until?: { readonly months: number; readonly then: EnteredTariff };
}

/** What the run holds that a layered account may need (F-101): the shekels per unit of a currency, the fund's class and currency, its share price. */
export interface LayeredRun {
  readonly fx: Readonly<Record<string, number>> | undefined;
  readonly instrumentClass: string;
  readonly currency: { readonly code: string; readonly startRate: number } | undefined;
  readonly sharePrice: number | undefined;
}
/** A layer that needs what the run lacks: the provider's row is "not comparable" with this reason, as a list line that needs it would be. */
export interface LayeredUnusable {
  readonly unusable: "needs-fx-rate" | "needs-share-price";
  readonly detail: string;
}

export interface ProviderInput {
  /** The provider's fee snapshot as `data/fees/<id>@<date>.json` holds it (checked here against the schema). */
  readonly snapshot: unknown;
  readonly level: FeeLevel;
  /** Required for `entered`: the person's own tariff. */
  readonly entered?: EnteredTariff;
  /** When a line has averages for several bands, the band to use (the snapshot's own text). */
  readonly averageBand?: string;
  /**
   * F-63: the plan the person is on, as the snapshot's `band` text names it (for example "מסלול ONE"); a plan line is read only when asked for here.
   * several texts may be given, one per base the snapshot splits by band (a trade band and an FX band); a line is asked for when its band contains any of them.
   */
  readonly band?: string | readonly string[];
  /**
   * F-101: an account the person builds on this provider. With level `entered`, the provider's own list tariff for this fund
   * and channel is built first (the same `buildTariff` at level `list`, so no second reading of a price list exists) and handed to this
   * function, whose result is the entered tariff. A list tariff that cannot be built makes this provider's row "not comparable" as its own
   * list row would be.
   */
  readonly layered?: (list: SecuritiesInput["tariff"], run: LayeredRun) => EnteredTariff | LayeredUnusable;
  /**
   * F-102 (D64): count the current account the snapshot records (a bank's monthly minimum). The caller decides where it applies
   * (`countsCurrentAccount`); left out, no current account is counted, as on every page but the indices page.
   */
  readonly currentAccount?: boolean;
}

/** What a run holds that the account priced by a deal is read for (F-128): the fund's class, where it is bought, its currency and its payout. */
export interface DealRun {
  readonly instrumentClass: string;
  readonly listing: WorkbenchInput["listing"];
  /** The fund's currency (ISO), null for shekels. */
  readonly currency: string | null;
  readonly distributes: boolean;
  readonly fx: Readonly<Record<string, number>> | undefined;
}

/** A deal account with no price for this run, and why, in the caller's words for it (a fee not priced yet, no case for what the plan buys). */
export interface DealUnpriced {
  readonly unpriced: string;
}

/**
 * F-128: an account priced by a deal the person keeps, at level "entered" (F-63, D7), ranked with the houses as an entered account (D117).
 * The deal is read for each run, since what the plan buys (the fund's class, where it is bought, its currency) picks its cases (F-114).
 */
export interface DealProvider {
  readonly id: string;
  readonly name: string;
  readonly providerClass: FeesSnapshot["provider"]["class"];
  /** The day the deal was saved, YYYY-MM-DD: the row's date, as a snapshot's is. */
  readonly saved: string;
  /** The account for this run, or why it has no price here. */
  readonly account: (run: DealRun) => DealAccount | DealUnpriced;
  /** F-109: a house's record of the listings it sells by amount, where the deal is that house's account; with none every order is whole units. */
  readonly byAmount?: FeesSnapshot["by_amount"];
  /** F-09, G-20: who computes the tax on a sale at the deal's house, from its record (`gainTaxOfRecord`); with none, as its class says. */
  readonly gainTax?: GainTax;
}

/** A record's gain item (data-schema 3.6, `gain_tax.counts`) as a run counts it (`GainItem`). */
const GAIN_ITEM_OF: Readonly<Record<NonNullable<FeesSnapshot["gain_tax"]>["counts"][number]["item"], GainItem>> = {
  purchase_commission: "purchase",
  sale_commission: "sale",
  custody_fee: "custody",
  account_fee: "account",
};

/**
 * F-09, G-20: who computes the tax on a sale at a house, and what its gain counts beside the price, as its record says (`gain_tax`, data-schema
 * 3.6). A record with none (an account the person typed) is read by its class: the person's own return at a foreign broker (TXF-22), else
 * a withholder that confirms no item, the cautious reading of TXS open question 12.
 */
export function gainTaxOfRecord(snapshot: { readonly provider: Pick<FeesSnapshot["provider"], "class">; readonly gain_tax?: FeesSnapshot["gain_tax"] }): GainTax {
  const g = snapshot.gain_tax;
  if (!g) return snapshot.provider.class === "foreign_broker" ? { by: "self" } : WITHHELD_NOTHING_CONFIRMED;
  if (g.computed_by === "self") return { by: "self" };
  // oxlint-disable-next-line finance/mutable-field -- filled item by item from the record's counts
  const counts: Partial<Record<GainItem, readonly string[]>> = {};
  for (const c of g.counts) counts[GAIN_ITEM_OF[c.item]] = c.rule_ids;
  return { by: "withholder", counts, ...(g.searched_in?.length ? { read: true } : {}) };
}

/** The id a current account's source takes among a tariff's `lineSources` (F-102): it is the snapshot's, not one of its lines. */
export const CURRENT_ACCOUNT_LINE = "current-account";

/** F-102 (D64): whether a provider's row counts its current account: a bank whose record names one. A house that needs no current account with it has none to count. */
export function countsCurrentAccount(snapshot: Pick<FeesSnapshot, "current_account">): boolean {
  return snapshot.current_account !== undefined;
}

export interface WorkbenchInput {
  readonly goal: Goal;
  /** A-01 and A-02; A-03 when the fund is quoted in a foreign currency. */
  readonly market: SecuritiesInput["market"];
  /** The fund held (its record and drag, A-06 to A-11). */
  readonly fund: Fund;
  readonly profile: Profile;
  readonly broker?: SecuritiesInput["broker"];
  /** A-28: trades a month, as the person says they trade. FX is a percentage of each conversion, so the number of conversions does not change its cost; custody follows the tariff's own period. */
  readonly behaviour?: { readonly ordersPerMonth?: number };
  /** The snapshot's instrument class the fund is (`applies_to` of a line), for example `etf_units`. */
  readonly instrumentClass: string;
  /** The wrapper whose lines apply, default `brokerage-account`. */
  readonly wrapper?: string;
  /** The channel the person trades through (a line's `channel`); lines with no channel apply to every channel. */
  readonly channel?: string;
  /** Set when the fund is quoted in a foreign currency: the FX line then applies (F-13). */
  readonly currency?: { readonly code: string; readonly startRate: number; readonly dollarRate?: number };
  /**
   * F-63 (index page): shekels per one unit of a currency, by ISO code ("USD", "EUR", "GBP"), for the tariff lines set in
   * dollars, euros or pounds (per share, minimum, maximum). The site fills it from the ECB series with `crossRate` (F-84). A provider
   * whose line needs a currency this does not hold is "not comparable" (`needs-fx-rate`).
   */
  readonly fx?: Readonly<Record<string, number>>;
  /** P-01 as a fraction (`tieThreshold`). */
  readonly theta: number;
  /**
   * F-109 (D94): where the fund is bought, on TASE or abroad on a US or a European exchange. Where the fund has a unit price (`fund.sharePrice`),
   * each house buys it in whole units unless its record says it sells that listing by amount (`by_amount`); a tracking fund
   * (`mutual_fund_units`) is bought from its manager by amount. Left out, every order is bought by amount.
   */
  readonly listing?: "tase" | "us" | "europe";
  /** The provider list for the wrapper (F-83); the workbench accounts for each exactly once. */
  readonly providers: readonly ProviderInput[];
  /** F-128: the accounts priced by a deal, each a row after the providers'. */
  readonly deals?: readonly DealProvider[];
}

/** A snapshot line the tariff does not model, listed so the page can say so (never dropped silently). */
export interface NotModelled {
  readonly lineId: string;
  readonly base: string;
  readonly reason: string;
}

/** `TariffBuild` as `buildTariff` fills it, line by line, handed out as the `TariffBuild` it is. */
// oxlint-disable-next-line finance/mutable-field, finance/mutable-array -- `buildTariff` adds to each list and raises the count as it reads each line
type TariffDraft = { -readonly [K in keyof TariffBuild]: K extends "tariff" ? TariffFieldsDraft : TariffBuild[K] extends readonly (infer T)[] ? T[] : TariffBuild[K] };
/** The tariff `buildTariff` fills. */
// oxlint-disable-next-line finance/mutable-field -- `buildTariff` sets each of the tariff's fields as it reads the line that prices it
type TariffFieldsDraft = { -readonly [K in keyof TariffBuild["tariff"]]: TariffBuild["tariff"][K] };

export interface TariffBuild {
  readonly tariff: SecuritiesInput["tariff"];
  /** The snapshot lines (or averages) the tariff reads. */
  readonly linesUsed: readonly string[];
  /** For each line read: the level and source of the rate used (an average row's source at an average level, F-63). */
  readonly lineSources: readonly { readonly lineId: string; readonly level: FeeLevel | "list"; readonly url: string; readonly publisher: string; readonly strength: ValueObject["source"]["strength"] }[];
  /** Fee bases the snapshot has no applicable line for (trade, custody): the run charges nothing there, and the page says so. */
  readonly noLine: readonly ("trade" | "custody")[];
  readonly notModelled: readonly NotModelled[];
  /** Average rows applied (at an average level). */
  readonly averagesApplied: number;
  /** Strengths of every line read, for the weakest-source label. */
  readonly strengths: readonly ValueObject["source"]["strength"][];
  readonly flags: readonly string[];
  /**
   * F-12, F-13 (D41, D56): standing-order and recurring-plan lines that apply to this purchase but that the ranked price leaves out
   * (`not_ranked`): the monthly purchases ran on the regular line, and the page shows these beside the row with their reason.
   */
  readonly standingAside: readonly string[];
}

export type NotComparableReason =
  | { readonly code: "data-missing"; readonly detail: string | null }
  | { readonly code: "no-applicable-line"; readonly detail: string }
  | { readonly code: "no-average"; readonly detail: string }
  | { readonly code: "line-without-value"; readonly detail: string }
  /** a bound printed in the trade's currency for other currencies only (`NotPrintedForCurrency`): the line's id, the trade's currency, the line's list. */
  | { readonly code: "not-printed-for-currency"; readonly detail: string; readonly line: string; readonly currency: string; readonly printed: readonly string[] }
  /** a per-share line and the fund record has no `share_price`. */
  | { readonly code: "needs-share-price"; readonly detail: string }
  /** a line in a foreign currency and `fx` holds no rate for it. */
  | { readonly code: "needs-fx-rate"; readonly detail: string }
  /** the snapshot is ambiguous or a unit is not one the tariff reads; `detail` is the engine's message. */
  | { readonly code: "record-error"; readonly detail: string }
  /** F-128: an account priced by a deal that has no price for this run; `detail` is the caller's reason (`DealUnpriced`). */
  | { readonly code: "deal-unpriced"; readonly detail: string }
  /**
   * a run of the row stopped on its rule: on an open question whose readings gave it different results (`question`, `acrossReadings`), or on
   * a method gap where no reading of the case exists (`gap`, G-38). Nothing is ranked on one: its value after tax is not known.
   */
  | { readonly code: "rule-open"; readonly ruleId: string; readonly question?: string; readonly gap?: string };

export interface ProviderBase {
  readonly id: string;
  readonly name: string;
  readonly providerClass: FeesSnapshot["provider"]["class"];
  readonly level: FeeLevel;
  readonly snapshot: string;
  readonly tariffSource: FeesSnapshot["tariff"];
  /** Passed through from the snapshot (data-schema 3.6). */
  readonly protectionRuleIds: readonly string[];
  readonly minimums: FeesSnapshot["minimums"];
}

export interface ComparedProvider extends ProviderBase {
  readonly kind: "compared";
  /** D7: list and average are sourced; entered is the person's. */
  readonly feeState: "sourced" | "entered";
  readonly tariff: SecuritiesInput["tariff"];
  readonly linesUsed: readonly string[];
  /** Level and source of the rate each line used (additive). */
  readonly lineSources: TariffBuild["lineSources"];
  readonly noLine: readonly ("trade" | "custody")[];
  readonly notModelled: readonly NotModelled[];
  readonly flags: readonly string[];
  /** Standing-order lines the ranked price left out (`TariffBuild.standingAside`). */
  readonly standingAside: readonly string[];
  /** `V_T^real(∅) − V_T^real(F_p)`: real NIS over the horizon. */
  readonly horizonCost: ValueObject;
  /** `V_12(∅) − V_12(F_p)`: nominal NIS, liquidation value at month 12. */
  readonly yearOneCost: ValueObject;
  /** Nominal fees paid in a 12-month run, exit commission included (trade, custody, fx, fixed). */
  readonly yearOneFeesPaid: number;
  /** F-128: the deal the row is priced by, read for this run. */
  readonly account?: DealAccount;
  /** F-128, F-91: each fee of the deal by what was paid on it, carried to the horizon before tax, real NIS, by the fee's index in the deal. */
  readonly byFee?: readonly { readonly fee: number; readonly costBeforeTax: number }[];
  /** F-61 by fee type: `V(F \ {f}) − V(F)`, real NIS, for each provider line the tariff charges, largest first; `costBeforeTax` is the same difference before tax (F-91).
   *  In whole units (F-109) a line is what was paid on it, carried to the horizon before tax: `costBeforeTax` only, and `cost` is null, since no after-tax figure is worked for it. */
  readonly byType: readonly { readonly line: FeeLine; readonly cost: number | null; readonly costBeforeTax: number }[];
  /** `total − Σ cost_f`; null in whole units, where the lines have no after-tax cost (the before-tax remainder is `horizonCostBeforeTax − Σ costBeforeTax_f`). */
  readonly interaction: number | null;
  /** Real value at the horizon with this provider's fees. */
  readonly real: number;
  /** `B(∅) − B(F_p)`, the horizon cost before the tax it saves, real NIS (F-91's account part; additive). */
  readonly horizonCostBeforeTax: number;
  /** The tax of this run (during and at exit) divided by `I_T` (F-91 helper). */
  readonly taxReal: number;
  readonly run: RunResult;
  /** 1 for the highest real value: set once every row is built and sorted, since a row's split is read through getters only when asked. */
  // oxlint-disable-next-line finance/mutable-field -- set in place once the rows are sorted: a copy would read the getters it holds back
  rank: number;
}

export interface NotComparableProvider extends ProviderBase {
  readonly kind: "not-comparable";
  readonly reason: NotComparableReason;
}

export type ProviderRow = ComparedProvider | NotComparableProvider;

export interface DecidingFeeType {
  /** The fee type with the largest absolute gap between the top two; null when every gap is zero. */
  readonly line: FeeLine | null;
  /** Second minus top, per type: positive means the type costs the runner-up more. */
  readonly gaps: Partial<Readonly<Record<FeeLine, number>>>;
}

export interface ProviderRanking {
  readonly theta: number;
  /** Provider ids, cheapest first. */
  readonly order: readonly string[];
  /** The cheapest and every provider within θ of it (F-80, pairwise with the top). */
  readonly tieSet: readonly string[];
  readonly entries: readonly { readonly id: string; readonly rank: number; readonly real: number; readonly gapToNext?: number }[];
  readonly topTwo?: { readonly top: string; readonly second: string; readonly gap: number; readonly tie: boolean; readonly deciding: DecidingFeeType };
}

export interface ProviderWorkbench {
  readonly formula: "F-63";
  /** Real value with no provider fees (fund costs and spread stay), the base of every cost. */
  readonly realWithoutProviderFees: number;
  /** The same run before tax (F-91), the base of every cost before tax. */
  readonly beforeTaxWithoutProviderFees: number;
  readonly rows: readonly ProviderRow[];
  readonly ranking: ProviderRanking;
  /** F-83: every provider once, "ranked" or "not-evaluated". */
  readonly coverage: CoverageLine<"ranked" | "not-evaluated">;
}

/** A value the snapshot holds as null: the provider's data is incomplete, so its row is "not comparable". */
export class Unusable extends Error {
  readonly code: "line-without-value" | "needs-share-price" | "needs-fx-rate" | "not-printed-for-currency";
  constructor(code: Unusable["code"], message: string) {
    super(message);
    this.code = code;
  }
}

/**
 * F-12: a bound printed in the trade's currency for some currencies only (the line's `trade_currencies`), and the trade is in another: the list
 * prints no bound for this trade, so the run does not price it. `line` is the line's id, `currency` the trade's, `printed` the line's list.
 */
export class NotPrintedForCurrency extends Unusable {
  readonly line: string;
  readonly currency: string;
  readonly printed: readonly string[];
  constructor(line: string, currency: string, printed: readonly string[]) {
    super("not-printed-for-currency", `${line}: a bound is printed in the trade's currency for ${printed.join(", ")}, and the trade is in ${currency}`);
    this.line = line;
    this.currency = currency;
    this.printed = printed;
  }
}

/** The row of a provider a run could not use, from what stopped it (`Unusable`, with what a bound not printed for the trade's currency names). */
function unusableRow(e: Unusable): NotComparableReason {
  if (e instanceof NotPrintedForCurrency) return { code: "not-printed-for-currency", detail: e.message, line: e.line, currency: e.currency, printed: [...e.printed] };
  const code = e.code;
  // only `NotPrintedForCurrency` carries this code, with what it names
  if (code === "not-printed-for-currency") return { code: "record-error", detail: e.message };
  return { code, detail: e.message };
}

const NIS_UNITS = new Set(["nis", "nis_per_trade", "nis_per_month"]);
const periodMonths = { month: 1, quarter: 3, year: 12 } as const;

function pct(vo: ValueObject, unit: ValueObject["unit"], what: string): number {
  if (vo.unit !== unit) throw new RecordInputError(`${what}: unit is ${vo.unit}, expected ${unit}`);
  const p = typeof vo.value === "number" ? parsePercent(vo.value) : null;
  if (p?.ok !== true) throw new Unusable("line-without-value", `${what} has no value`);
  return fractionOf(p.value);
}

function nis(vo: ValueObject, what: string): number {
  if (!NIS_UNITS.has(vo.unit)) throw new RecordInputError(`${what}: unit is ${vo.unit}, expected shekels`);
  if (typeof vo.value !== "number") throw new Unusable("line-without-value", `${what} has no value`);
  return vo.value;
}

const USD_UNITS = new Set(["usd", "usd_per_trade"]);
/** The currency a fixed amount of a tariff line is printed in, by its unit (F-12): one table, so a bound in any of them is converted the same way (F-84). */
const CURRENCY_OF_UNIT: Partial<Readonly<Record<ValueObject["unit"], string>>> = { usd: "USD", usd_per_trade: "USD", eur: "EUR", gbp_per_trade: "GBP" };

/**
 * The run's instrument currency, with the dollar's rate beside another currency's where the run holds one (`fx`): TXF-27's threshold, in
 * dollars, is measured at it for a US-domiciled fund (F-65).
 */
function runCurrency(input: Pick<WorkbenchInput, "currency" | "fx">): WorkbenchInput["currency"] {
  const cur = input.currency;
  const usd = cur && cur.code !== "USD" && cur.dollarRate === undefined ? input.fx?.USD : undefined;
  return cur && usd !== undefined && usd > 0 ? { ...cur, dollarRate: usd } : cur;
}

/** Shekels per unit of a currency from the run's `fx` input; a provider that needs a rate the run lacks is "not comparable". */
function rateOf(fx: WorkbenchInput["fx"], code: string, what: string): number {
  const r = fx?.[code];
  if (typeof r !== "number" || !(r > 0)) throw new Unusable("needs-fx-rate", `${what}: no ${code} exchange rate in the run`);
  return r;
}

/** A minimum or maximum the line prints. A value object with a null value is a bound the tariff does not have (its notes say so), not missing data. */
const hasBound = (vo: ValueObject | null | undefined): vo is ValueObject => vo != null && vo.value !== null;

type SnapLine = FeesSnapshot["lines"][number];

/**
 * The securities tariff a snapshot gives at a fee level, for one fund and channel. A line applies when its
 * `applies_to` names the instrument class, the wrapper or `all`, and its `excludes` does not name the class.
 * `list` reads the list lines. An average level replaces a list line by an average line of the same base, or
 * its rate by an `averages` row (a percentage with no minimum or maximum, Q16); lines with no average stay at the list price.
 * `entered` takes the person's lines over the list lines. Quarterly or yearly fixed fees are spread evenly over their months.
 */
/** The band of a trade line that prices a purchase by standing order (F-12). Never the line of a sale, a lump sum or a reinvested distribution. */
export const STANDING_ORDER_BAND = "הוראת קבע";
/** The band of a conversion line that prices the conversion of a monthly purchase on a recurring plan (F-13). Never a lump sum's or a sale's: Interactive Israel's tariff, p.6, charges those by the table. */
export const STANDING_CONVERSION_BAND = "השקעה קבועה אוטומטית";
/** The band of a trade line that prices a redemption of makam (F-24): the tariff's line that names redemption, never the reduced price of an order placed online. */
export const REDEMPTION_BAND = "פדיון";

const standingLines = (snapshot: FeesSnapshot, base: "trade" | "fx") => snapshot.lines.filter((l) => l.base === base && l.level === "list" && l.band === (base === "trade" ? STANDING_ORDER_BAND : STANDING_CONVERSION_BAND));
/** D41, D56: a line the price list prints but the house's documents do not show the ordinary customer can use: never the ranked price. */
const ranked = (l: SnapLine) => l.not_ranked === undefined;

/**
 * The classes a tariff line may name for a security of this class. A bond (`tase_bonds`) is also a `tase_shares_bonds` security, and a line
 * that names the class itself is the more specific and wins. A foreign fund listed on TASE trades on the exchange-traded lines, and a line
 * can leave it out (`excludes`), as the standing-order lines do: they name a tracking fund as the law defines it (MF-58).
 */
export const lineClasses = (cls: string): readonly string[] => (cls === "tase_bonds" ? ["tase_bonds", "tase_shares_bonds"] : cls === "tase_foreign_fund_units" ? ["tase_foreign_fund_units", "etf_units"] : [cls]);

/** What chooses a snapshot's line for a holding: its class, the wrapper, the channel and, for a conversion, the holding's currency. */
export type LineChoice = Pick<WorkbenchInput, "instrumentClass" | "wrapper" | "channel"> & { readonly currency?: Pick<NonNullable<WorkbenchInput["currency"]>, "code"> };

/** Whether a snapshot line applies to a holding of this class in this wrapper: it names the class, the wrapper or `all`, and does not exclude the class. */
function appliesTo(l: SnapLine, input: Pick<LineChoice, "instrumentClass" | "wrapper">): boolean {
  const classes = lineClasses(input.instrumentClass);
  const wrapper = input.wrapper ?? "brokerage-account";
  return l.applies_to.some((a) => a === "all" || classes.includes(a) || a === wrapper) && !(l.excludes ?? []).some((x) => classes.includes(x));
}

/**
 * The line of a base at a level a run reads for a holding (F-63): none, one, or an error where two apply (the snapshot is ambiguous) or
 * the lines name channels and the choice names none. A line applies by `appliesTo`; a line set aside (`not_ranked`, D41) and a
 * standing-order, recurring-plan or redemption line are never the regular line. A conversion line printed for the holding's currency
 * wins over one with none (F-13), and a line that names the class itself wins over one that names a wider class. A plan line (`band`)
 * is read only when asked for; otherwise the standard line (`band: null`) wins, and a fixed fee that only a plan has is not the
 * standard tariff's.
 */
export function tariffLine(snapshot: FeesSnapshot, input: LineChoice, base: SnapLine["base"], at: SnapLine["level"], band?: ProviderInput["band"]): SnapLine | undefined {
  const all = snapshot.lines.filter((l) => l.base === base && l.level === at && appliesTo(l, input) && ranked(l) && l.band !== STANDING_ORDER_BAND && l.band !== STANDING_CONVERSION_BAND && l.band !== REDEMPTION_BAND);
  const channels = new Set(all.map((l) => l.channel).filter((c): c is string => c !== null));
  if (input.channel === undefined && channels.size > 0)
    throw new RecordInputError(`provider ${snapshot.id}: ${base} lines exist for channels ${[...channels].join(", ")}; the input must name the channel`);
  let found = all.filter((l) => l.channel === null || l.channel === input.channel);
  // F-13: a conversion line printed for one currency prices a fund in it, and the line with no currency prices the others.
  if (base === "fx" && input.currency) {
    const own = found.filter((l) => l.conversion_currency === input.currency!.code);
    found = own.length > 0 ? own : found.filter((l) => !l.conversion_currency);
  }
  const exact = found.filter((l) => l.applies_to.includes(input.instrumentClass));
  if (exact.length > 0 && exact.length < found.length && lineClasses(input.instrumentClass).length > 1) found = exact;
  const ambiguous = (ls: readonly SnapLine[]) =>
    new RecordInputError(`provider ${snapshot.id}: ${ls.length} ${base} lines apply (${ls.map((l) => l.id).join(", ")}); the snapshot is ambiguous`);
  // F-63: a plan line (a `band` the person names in `p.band`) wins when asked for; otherwise the standard line (`band: null`)
  // wins over every banded line. A fixed fee that only a plan has is the plan's price, not the standard tariff's.
  if (band !== undefined) {
    const wanted = typeof band === "string" ? [band] : band;
    const asked = found.filter((l) => l.band !== null && wanted.some((w) => l.band === w || l.band!.includes(w)));
    if (asked.length > 1) throw ambiguous(asked);
    if (asked.length === 1) return asked[0];
  }
  const standard = found.filter((l) => l.band === null);
  if (standard.length > 1) throw ambiguous(standard);
  if (standard.length === 1) return standard[0];
  if (found.length > 1) throw ambiguous(found);
  if (found[0] && base === "fixed_period") return undefined;
  return found[0];
}

/** A tariff can be read without a fund (the goal comparison's list of brokers): only a fee per share and a distribution line need one. */
export function buildTariff(input: Omit<WorkbenchInput, "fund"> & { readonly fund?: WorkbenchInput["fund"] }, p: ProviderInput, snapshot: FeesSnapshot): TariffBuild {
  const applicable = (l: SnapLine) => appliesTo(l, input);
  const out: TariffDraft = { tariff: {}, linesUsed: [], lineSources: [], noLine: [], notModelled: [], averagesApplied: 0, strengths: [], flags: [], standingAside: [] };
  /** A line the tariff reads: its id, and the strength and source of the rate actually used (an average row's, not the list line's). */
  const used = (l: SnapLine, rate: ValueObject, ...vos: readonly (ValueObject | null | undefined)[]) => {
    out.linesUsed.push(l.id);
    out.lineSources.push({ lineId: l.id, level: rate === l.rate ? l.level : (averageLevel ?? l.level), url: rate.source.url, publisher: rate.source.publisher, strength: rate.source.strength });
    for (const vo of [rate, ...vos]) if (vo) out.strengths.push(vo.source.strength);
    // the open questions the line's price rests on (data-schema §3.6), flagged on the run that reads it
    for (const q of l.open_questions ?? []) if (!out.flags.includes(q)) out.flags.push(q);
  };

  /**
   * F-12, F-13: how a line's sums printed in a currency are kept. Each sum keeps its currency and is charged at that currency's rate at each
   * trade: where the line's sums are in the fund's own currency they stay in it (`in: "instrument"`) and are read at that currency's rate of the
   * month (F-04's path, A-03); a sum in shekels stays in shekels; one in any other currency, for which the run holds no path of its own, is
   * converted at the run's rate for it (F-84) and so fixed for the run. A sum in the fund's currency beside one in another is refused, since a
   * line with bounds holds one currency.
   */
  const lineSums = (line: SnapLine, figures: readonly (ValueObject | null | undefined)[]): { readonly in: "nis" | "instrument"; readonly value: (vo: ValueObject, what: string) => number } => {
    const fund = input.currency?.code ?? "ILS";
    const codeOf = (vo: ValueObject): string => {
      if (NIS_UNITS.has(vo.unit)) return "ILS";
      // F-12: a sum printed in the trade's currency is in the currency the run trades the fund in; where the line names the currencies it is
      // printed for and that one is not among them, the list gives no price for the trade
      if (vo.unit === "trade_ccy_per_trade") {
        if (line.trade_currencies && !line.trade_currencies.includes(fund)) throw new NotPrintedForCurrency(line.id, fund, line.trade_currencies);
        return fund;
      }
      const code = vo.unit === "usd_per_share" ? "USD" : CURRENCY_OF_UNIT[vo.unit];
      if (!code) throw new RecordInputError(`${line.id}: unit is ${vo.unit}, expected shekels, dollars, euros or pounds`);
      return code;
    };
    const codes = new Set(figures.filter(hasBound).map(codeOf));
    const own = fund !== "ILS" && codes.has(fund);
    if (own && codes.size > 1) throw new RecordInputError(`${line.id}: the line's sums are in different units (${[...codes].join(", ")}), one of them the fund's currency`);
    return {
      in: own ? "instrument" : "nis",
      value: (vo, what) => {
        if (typeof vo.value !== "number") throw new Unusable("line-without-value", `${what} has no value`);
        const code = codeOf(vo);
        return own || code === "ILS" ? vo.value : vo.value * rateOf(input.fx, code, what);
      },
    };
  };

  const level = p.level;
  const averageLevel = level === "regulator_average" || level === "tase_average" ? level : undefined;
  if (level === "entered" && !p.entered) throw new RecordInputError(`provider ${snapshot.id}: level "entered" needs the person's entered tariff`);

  /** The line of a base at a level for the channel (`tariffLine`), among the lines `keep` leaves (all where none is given). */
  const pick = (base: SnapLine["base"], at: SnapLine["level"], keep?: (l: SnapLine) => boolean): SnapLine | undefined =>
    tariffLine(keep ? { ...snapshot, lines: snapshot.lines.filter(keep) } : snapshot, input, base, at, p.band);

  const averageFor = (l: SnapLine): ValueObject | undefined => {
    if (!averageLevel) return undefined;
    let rows = snapshot.averages.filter((a) => a.line_id === l.id && a.level === averageLevel);
    if (rows.length > 1 && p.averageBand !== undefined) rows = rows.filter((a) => a.band === p.averageBand);
    if (rows.length > 1) throw new RecordInputError(`provider ${snapshot.id}: line ${l.id} has ${rows.length} averages at ${averageLevel}; name the band`);
    return rows[0]?.rate;
  };

  /** The line a base uses at the chosen level among the lines `keep` leaves, with whether an average replaced it; counts nothing. */
  const lineAt = (base: SnapLine["base"], keep?: (l: SnapLine) => boolean) => {
    const own = averageLevel ? pick(base, averageLevel, keep) : undefined;
    // F-63: an average is a percentage with no bounds, also when the snapshot gives it as a line of its own level.
    if (own) return { line: own, rate: own.rate, min: null, max: null, cap: null, average: true };
    const list = pick(base, "list", keep);
    if (!list) return undefined;
    const avg = averageFor(list);
    if (avg) return { line: list, rate: avg, min: null, max: null, cap: null, average: true };
    return { line: list, rate: list.rate, min: list.min, max: list.max, cap: list.cap, average: false };
  };
  /** The line a base uses at the chosen level (`lineAt`), counting an average that replaced it. */
  const resolve = (base: SnapLine["base"]) => {
    const r = lineAt(base);
    if (r?.average) out.averagesApplied++;
    return r;
  };

  const entered = level === "entered" ? p.entered! : undefined;

  // Trade: one line serves buy and sell (the snapshot's lines are "buy, sell").
  if (entered?.buy || entered?.sell) {
    if (entered.buy) out.tariff.buy = entered.buy;
    if (entered.sell) out.tariff.sell = entered.sell;
    if (entered.buyStanding) out.tariff.buyStanding = entered.buyStanding;
    if (entered.redeem) out.tariff.redeem = entered.redeem;
    if (entered.cheaperOfStandingTrade) out.tariff.cheaperOfStandingTrade = true;
  } else {
    const r = resolve("trade");
    if (r) {
      // E1: a dollar rate per share is charged on the share count, which needs the fund's price.
      const commission = (l: { readonly line: SnapLine; readonly rate: ValueObject; readonly min: ValueObject | null | undefined; readonly max: ValueObject | null | undefined; readonly cap: ValueObject | null | undefined }): Commission => {
        const flat = l.line.flat_up_to;
        const perShare = l.rate.unit === "usd_per_share";
        // E2: each sum in its currency, read at the trade's rate where it is the fund's (`lineSums`)
        const sums = lineSums(l.line, [perShare ? l.rate : null, l.min, l.max, flat?.amount, flat?.up_to]);
        const perShareRate = (): number => {
          if (typeof l.rate.value !== "number") throw new Unusable("line-without-value", `${l.line.id} rate has no value`);
          if (!input.fund?.sharePrice) throw new Unusable("needs-share-price", `${l.line.id} is a fee per share and the fund record has no share_price`);
          const priced = input.fund.sharePriceCurrency;
          if (priced && priced !== "ILS" && priced !== (input.currency?.code ?? "ILS")) rateOf(input.fx, priced, `${l.line.id}: the fund's unit price`);
          return sums.value(l.rate, `${l.line.id} rate`);
        };
        return {
          rate: perShare ? 0 : pct(l.rate, "pct_of_trade", `${l.line.id} rate`),
          ...(sums.in === "instrument" ? { in: "instrument" } : {}),
          ...(perShare ? { perShare: perShareRate() } : {}),
          ...(hasBound(l.min) ? { min: sums.value(l.min, `${l.line.id} min`) } : {}),
          ...(hasBound(l.max) ? { max: sums.value(l.max, `${l.line.id} max`) } : {}),
          // E3: the cap is a share of the trade value and wins over the minimum.
          ...(hasBound(l.cap) ? { cap: pct(l.cap, "pct_of_trade", `${l.line.id} cap`) } : {}),
          // F-12: a flat price for an order up to a sum (BRK-54).
          ...(flat ? { flatUpTo: { amount: sums.value(flat.amount, `${l.line.id} flat amount`), upTo: sums.value(flat.up_to, `${l.line.id} flat up to`) } } : {}),
        };
      };
      const c = commission(r);
      out.tariff.buy = c;
      out.tariff.sell = { ...c };
      used(r.line, r.rate, r.min, r.max, r.cap);
      // F-12: a monthly purchase by standing order, where the tariff prints a price for one; a list price only, never over an average.
      // A line the house's documents do not show the customer can use (D41, D56) is set aside: the regular line prices the purchase.
      if (r.rate === r.line.rate && r.line.level === "list") {
        const all = standingLines(snapshot, "trade").filter((l) => applicable(l) && (l.channel === null || l.channel === input.channel));
        out.standingAside.push(...all.filter((l) => !ranked(l)).map((l) => l.id));
        const standing = all.filter(ranked);
        if (standing.length > 1) throw new RecordInputError(`provider ${snapshot.id}: ${standing.length} standing-order lines apply (${standing.map((l) => l.id).join(", ")}); the snapshot is ambiguous`);
        const l = standing[0];
        if (l) {
          out.tariff.buyStanding = commission({ line: l, rate: l.rate, min: l.min, max: l.max, cap: l.cap });
          used(l, l.rate, l.min, l.max, l.cap);
        }
        // F-24: a redemption, where the tariff names it; it follows no channel, because no order is placed
        const redemption = snapshot.lines.filter((l) => l.base === "trade" && l.level === "list" && l.band === REDEMPTION_BAND && applicable(l));
        if (redemption.length > 1) throw new RecordInputError(`provider ${snapshot.id}: ${redemption.length} redemption lines apply (${redemption.map((l) => l.id).join(", ")}); the snapshot is ambiguous`);
        const paid = redemption[0];
        if (paid) {
          out.tariff.redeem = commission({ line: paid, rate: paid.rate, min: paid.min, max: paid.max, cap: paid.cap });
          used(paid, paid.rate, paid.min, paid.max, paid.cap);
        }
      }
    } else out.noLine.push("trade");
  }

  // Custody: a rate of the balance per period, with min and max.
  let custodyAverage = false;
  if (entered?.custody) out.tariff.custody = entered.custody;
  else {
    const r = resolve("custody");
    if (r) {
      custodyAverage = r.rate !== r.line.rate;
      // A zero rate prints no period (One Zero's "0 אחוז"): it charges nothing whatever the period is.
      const period = r.line.period ?? (r.rate.value === 0 ? "month" : null);
      if (period === null) throw new Unusable("line-without-value", `${r.line.id} has no period`);
      const rate = pct(r.rate, "pct_of_balance_per_period", `${r.line.id} rate`);
      const everyMonths = periodMonths[period];
      // F-14: a bound printed per month is per charging period here, so a yearly line with a monthly minimum charges twelve of them.
      const boundOf = (b: ValueObject, what: string) => nis(b, what) * (b.unit === "nis_per_month" ? everyMonths : 1);
      out.tariff.custody = {
        rate,
        everyMonths,
        ...(hasBound(r.min) ? { min: boundOf(r.min, `${r.line.id} min`) } : {}),
        ...(hasBound(r.max) ? { max: boundOf(r.max, `${r.line.id} max`) } : {}),
      };
      used(r.line, r.rate, r.min, r.max);
    } else out.noLine.push("custody");
  }

  // Fixed fee: shekels a period, charged monthly.
  if (entered?.monthlyFee !== undefined) out.tariff.monthlyFee = entered.monthlyFee;
  else {
    const r = resolve("fixed_period");
    if (r) {
      if (typeof r.rate.value !== "number") throw new Unusable("line-without-value", `${r.line.id} has no value`);
      const months = r.line.period ? periodMonths[r.line.period] : 1;
      if (r.rate.unit !== "nis_per_month" && r.rate.unit !== "nis") throw new RecordInputError(`${r.line.id}: unit is ${r.rate.unit}, expected shekels a period`);
      out.tariff.monthlyFee = r.rate.value / months;
      used(r.line, r.rate);
      if (months > 1) out.flags.push(`fixed-fee-spread:${r.line.id}`);
    }
  }

  /**
   * F-13: the steps by size a conversion line prints for its fee (`on: "fee"`) or its spread (`on: "spread"`), from the smallest, each sum as
   * printed, or through `value` (`lineSums`): its `size_tiers` (sums in dollars), and for the fee, where it has none, its flat price for a small
   * conversion (`flat_up_to`) as one step. `sums` are the figures in a currency, for the line's one-currency reading; `read` every figure read,
   * for the line's sources.
   */
  const stepsOf = (line: SnapLine, on: "fee" | "spread", value: (vo: ValueObject, what: string) => number = (vo) => vo.value as number): { readonly steps: readonly SizeStep[]; readonly sums: readonly ValueObject[]; readonly read: readonly ValueObject[] } => {
    const sums: ValueObject[] = [];
    const read: ValueObject[] = [];
    const sum = (vo: ValueObject, what: string): number => {
      if (typeof vo.value !== "number") throw new Unusable("line-without-value", `${what} has no value`);
      if (!USD_UNITS.has(vo.unit) && !NIS_UNITS.has(vo.unit)) throw new RecordInputError(`${what}: unit is ${vo.unit}, expected shekels or dollars`);
      sums.push(vo);
      read.push(vo);
      return value(vo, what);
    };
    const tiers = (line.size_tiers ?? []).filter((t) => t.on === on);
    if (!tiers.length && on === "fee" && line.flat_up_to) {
      const f = line.flat_up_to;
      return { steps: [{ upTo: sum(f.up_to, `${line.id} flat up to`), price: { kind: "flat", amount: sum(f.amount, `${line.id} flat amount`) } }], sums, read };
    }
    const steps = tiers.map((t, i): SizeStep => {
      const what = `${line.id} size step ${i + 1}`;
      const upTo = t.up_to === null ? Infinity : sum(t.up_to, `${what} top`);
      if (t.exempt) return { upTo, price: { kind: "exempt" } };
      if (t.discount_pct) {
        read.push(t.discount_pct);
        return { upTo, price: { kind: "discount", off: pct(t.discount_pct, "pct", `${what} discount`), onMin: t.minimum_included === true } };
      }
      if (t.flat) return { upTo, price: { kind: "flat", amount: sum(t.flat, `${what} flat`) } };
      if (t.rate) {
        read.push(t.rate);
        return { upTo, price: { kind: "rate", rate: pct(t.rate, "pct_of_trade", `${what} rate`) } };
      }
      throw new RecordInputError(`${what}: no price`);
    });
    return { steps, sums, read };
  };

  /**
   * F-13: a conversion line as the run charges it. A bare percentage stays a number; a price per dollar, a minimum or a maximum makes a
   * `Commission`; steps by size (`sized`: the line's `size_tiers` for its fee, or its flat price for a small conversion) make a `SizedConversion`
   * over it. Each sum keeps its currency (`lineSums`): dollars on a dollar fund stay in dollars (`in: "instrument"`), read at the rate of each
   * conversion; all of a line's sums, its bounds and its steps', are in one currency.
   */
  const conversionOf = (l: { readonly line: SnapLine; readonly rate: ValueObject; readonly min?: ValueObject | null; readonly max?: ValueObject | null; readonly sized: boolean }): { readonly price: ConversionPrice; readonly read: readonly ValueObject[] } => {
    const perDollar = (): number => {
      if (input.currency!.code !== "USD") throw new RecordInputError(`${l.line.id}: the price is per dollar but the instrument currency is ${input.currency!.code}`);
      if (typeof l.rate.value !== "number") throw new Unusable("line-without-value", `${l.line.id} rate has no value`);
      // F-13 with F-116: a price per dollar takes no share off, as no deal can hold a discount on one
      if (l.sized && (l.line.size_tiers ?? []).some((t) => t.on === "fee" && t.discount_pct)) throw new RecordInputError(`${l.line.id}: a share off a conversion priced per dollar is not modelled`);
      return l.rate.value;
    };
    // F-13: a conversion priced in shekels a dollar, not as a share of the amount.
    const base: Commission = l.rate.unit === "nis_per_usd" ? { rate: 0, perCurrencyUnit: perDollar() } : { rate: pct(l.rate, "pct_of_trade", `${l.line.id} rate`) };
    const figures = [l.min, l.max, ...(l.sized ? stepsOf(l.line, "fee").sums : [])].filter(hasBound);
    const lineOf = (c: Commission): number | Commission => (hasBound(l.min) || hasBound(l.max) || c.perCurrencyUnit !== undefined ? c : c.rate);
    if (!figures.length) return { price: lineOf(base), read: [] };
    for (const vo of figures) if (!USD_UNITS.has(vo.unit) && !NIS_UNITS.has(vo.unit)) throw new RecordInputError(`${l.line.id}: unit is ${vo.unit}, expected shekels or dollars`);
    // one currency for all of the line's sums: refused where they are in two, even when neither is the fund's
    const units = new Set(figures.map((b) => (USD_UNITS.has(b.unit) ? "usd" : "nis")));
    if (units.size > 1) throw new RecordInputError(`${l.line.id}: the conversion's sums are in different units (${[...new Set(figures.map((b) => b.unit))].join(", ")})`);
    const sums = lineSums(l.line, figures);
    const c: Commission = {
      ...base,
      ...(sums.in === "instrument" ? { in: "instrument" } : {}),
      ...(hasBound(l.min) ? { min: sums.value(l.min, `${l.line.id} min`) } : {}),
      ...(hasBound(l.max) ? { max: sums.value(l.max, `${l.line.id} max`) } : {}),
    };
    if (!l.sized) return { price: lineOf(c), read: [] };
    const sized = stepsOf(l.line, "fee", sums.value);
    if (!sized.steps.length) return { price: lineOf(c), read: [] };
    return { price: { line: lineOf(c), steps: sized.steps, in: sums.in }, read: sized.read };
  };

  /**
   * F-13: a resolved conversion line as the run charges it: its fee (`conversionOf`) and, beside it, the spread the price list limits, with every
   * figure read for the line's sources. The steps by size, a flat price for a small conversion among them, and the spread are read at the list
   * price only: on the list's own line at its own rate. An average is a percentage with no bounds (F-63).
   */
  const conversionAt = (r: NonNullable<ReturnType<typeof lineAt>>): { readonly price: ConversionPrice; readonly spread?: ConversionPrice; readonly read: readonly ValueObject[] } => {
    const atList = r.rate === r.line.rate && r.line.level === "list";
    const c = conversionOf({ ...r, sized: atList });
    // F-13 (D56, D65): a spread the price list limits ("עד 0.7%") is priced at its ceiling, beside the conversion fee and in a field of its
    // own (`fxSpread`), charged on every conversion, by its steps where the list prints the spread by the conversion's size; a spread with no
    // ceiling (value null) is not priced. Only the list line carries it: an average row is what customers paid, spread and all.
    const spread = atList ? r.line.spread : null;
    if (!spread || typeof spread.value !== "number") return { price: c.price, read: c.read };
    if (typeof c.price !== "number") throw new RecordInputError(`${r.line.id}: a priced spread beside a fee with bounds, steps by size or a price per dollar is not modelled`);
    const s = pct(spread, "pct_of_trade", `${r.line.id} spread`);
    // the spread's tops, each in its currency as the fee's are (`lineSums`)
    const sums = lineSums(r.line, stepsOf(r.line, "spread").sums);
    const steps = stepsOf(r.line, "spread", sums.value);
    const read = [spread, ...steps.read, ...c.read];
    if (steps.steps.length) return { price: c.price, spread: { line: s, steps: steps.steps, in: sums.in }, read };
    return s > 0 ? { price: c.price, spread: s, read } : { price: c.price, read };
  };

  // FX: only a fund quoted in a foreign currency is converted (F-13).
  const currency = runCurrency(input);
  if (currency) {
    out.tariff.currency = currency;
    if (entered?.fx !== undefined) {
      out.tariff.fx = entered.fx;
      if (entered.fxStanding !== undefined) out.tariff.fxStanding = entered.fxStanding;
      if (entered.cheaperOfStandingFx) out.tariff.cheaperOfStandingFx = true;
      // F-13 (D65): a conversion price set over a house's list (F-101) keeps the list's spread, carried in the layers
      if (entered.fxSpread) out.tariff.fxSpread = entered.fxSpread;
      // F-13: the list's own price for a sale, carried in the layers where no conversion price of the person's replaced the list's
      if (entered.fxSale) out.tariff.fxSale = entered.fxSale;
    } else {
      const r = resolve("fx");
      if (r) {
        const atList = r.rate === r.line.rate && r.line.level === "list";
        const c = conversionAt(r);
        out.tariff.fx = c.price;
        if (c.spread !== undefined) out.tariff.fxSpread = c.spread;
        used(r.line, r.rate, r.min, r.max, ...c.read);
        // F-13 (D56): a line that converts only on a purchase (`conversion_side`) leaves the sale's proceeds to the line that converts a sale,
        // chosen as the purchase's line is among the lines that convert a sale, and charged as it is charged (`conversionAt`)
        if (r.line.conversion_side) {
          const s = lineAt("fx", (l) => !l.conversion_side);
          if (!s) throw new RecordInputError(`provider ${snapshot.id}: ${r.line.id} converts only on a purchase, and no conversion line converts the sale`);
          if (s.average) out.averagesApplied++;
          const sale = conversionAt(s);
          out.tariff.fxSale = { fx: sale.price, ...(sale.spread !== undefined ? { fxSpread: sale.spread } : {}) };
          used(s.line, s.rate, s.min, s.max, ...sale.read);
        }
        // F-13: the conversion of a monthly purchase on a recurring plan, where the tariff prints a price for one; a list price only, never over an average.
        if (atList) {
          const every = standingLines(snapshot, "fx").filter((l) => applicable(l) && (l.channel === null || l.channel === input.channel));
          out.standingAside.push(...every.filter((l) => !ranked(l)).map((l) => l.id));
          const plan = every.filter(ranked);
          if (plan.length > 1) throw new RecordInputError(`provider ${snapshot.id}: ${plan.length} recurring-plan conversion lines apply (${plan.map((l) => l.id).join(", ")}); the snapshot is ambiguous`);
          const l = plan[0];
          if (l) {
            const standing = conversionOf({ line: l, rate: l.rate, min: l.min, max: l.max, sized: true });
            out.tariff.fxStanding = standing.price;
            used(l, l.rate, l.min, l.max, ...standing.read);
          }
        }
      }
    }
  }

  // F-103 (D67): a charge for each corporate event of a security held abroad, read as one on each dividend of a fund bought abroad that pays
  // dividends; an accumulating fund has no dividend, and a fund in Tel Aviv is never in the line's class. It is part of the custody line (F-61)
  // and follows it: at the list price where custody is at the list or the person's, left out where an average replaces custody, since an
  // average is what customers paid, a custodian's charge passed on included (as the spread follows the conversion line, F-13).
  if (input.currency && input.fund?.distribution && !custodyAverage) {
    const l = pick("corporate_event", "list");
    if (l) {
      if (l.rate.unit !== "usd_per_event") throw new RecordInputError(`${l.id}: unit is ${l.rate.unit}, expected usd_per_event`);
      if (typeof l.rate.value !== "number") throw new Unusable("line-without-value", `${l.id} has no value`);
      // F-12's rule for a sum: in dollars on a fund in dollars, read at the month's rate; on a fund in another currency, for which the run holds no
      // dollar path, in shekels at the run's dollar rate, held for the run
      const usd = input.fx?.USD;
      if (input.currency.code !== "USD" && !usd) throw new Unusable("needs-fx-rate", `${l.id}: the charge is in USD and the run holds no USD rate`);
      out.tariff.perDividend = input.currency.code === "USD" ? { amount: l.rate.value, in: "instrument" } : { amount: l.rate.value * usd!, in: "nis" };
      used(l, l.rate);
    }
  }

  // F-102 (D64): the current account at a bank, where the caller counts it (the indices page: every bank)
  if (p.currentAccount && snapshot.current_account) {
    const m = snapshot.current_account.monthly_minimum;
    if (m.unit !== "nis_per_month" || typeof m.value !== "number") throw new RecordInputError(`provider ${snapshot.id}: current_account.monthly_minimum must be a number in nis_per_month`);
    // a stretch of an account built on a bank (F-101) whose group's annex prints its own price keeps it; every other stretch, the ordinary minimum
    const own = level === "entered" ? entered?.currentAccount : undefined;
    out.tariff.currentAccount = own ?? m.value;
    // a stretch that charges the price list's minimum rests on the price list, whether the minimum came from the record or was copied into
    // the stretch (the site's account built on a bank copies it into every stretch, own-account `enteredOf`)
    if (own === undefined || own === m.value) {
      out.lineSources.push({ lineId: CURRENT_ACCOUNT_LINE, level: "list", url: m.source.url, publisher: m.source.publisher, strength: m.source.strength });
      out.strengths.push(m.source.strength);
    } else if (entered?.currentAccountSource) {
      // the group's own price is the bank's annex, as the ordinary minimum is the bank's price list
      out.lineSources.push({ lineId: CURRENT_ACCOUNT_LINE, level: "entered", url: entered.currentAccountSource.url, publisher: m.source.publisher, strength: m.source.strength });
    }
  }

  // F-101: a price for a time. The tariff after it is built the same way from its own lines, over the provider's list lines.
  if (entered?.until) {
    const after = buildTariff(input, { ...p, level: "entered", entered: entered.until.then, layered: undefined }, snapshot);
    const { currency: _, ...then } = after.tariff;
    out.tariff.until = { months: entered.until.months, then };
    // every stretch's sources are the row's: the ordinary current account after a group's exemption among them (F-102)
    for (const x of after.lineSources) if (!out.lineSources.some((y) => y.lineId === x.lineId && y.url === x.url && y.level === x.level)) out.lineSources.push(x);
    for (const x of after.strengths) if (!out.strengths.includes(x)) out.strengths.push(x);
    // a period that ends between two custody charges is refused here, so that the provider's row says so (the run refuses it too)
    checkTariffPeriods(out.tariff);
  }

  // Lines that apply to the fund but that no formula here charges (F-18 is pending; the rest are not part of a holding's running cost).
  const modelled = new Set<SnapLine["base"]>(["trade", "custody", "fixed_period", "fx", "corporate_event"]);
  for (const l of snapshot.lines.filter(applicable)) {
    if (l.base === "distribution_handling") {
      if (input.fund?.distribution) {
        out.notModelled.push({ lineId: l.id, base: l.base, reason: "F-18 is not computed yet" });
        if (!out.flags.includes("F-18")) out.flags.push("F-18");
      }
    } else if (!modelled.has(l.base) && l.base !== "balance" && l.base !== "deposit") {
      out.notModelled.push({ lineId: l.id, base: l.base, reason: "no formula charges this line in a holding's running cost" });
    }
  }
  return out;
}

const providerLines: readonly FeeLine[] = ["trade", "custody", "fx", "fixed", "account"];

/**
 * F-109 (D94): how a house buys the fund. In whole units at the fund's unit price, in shekels at the run's start (the record's `share_price`
 * at the run's rate of its currency), unless the house's own record says it sells the fund's listing by amount: an entry for every order buys
 * every order by amount; an entry for its recurring plan buys by amount the monthly purchases the plan's conversion line prices (F-13), and
 * the rest in whole units. An entry limited to a list of securities the house does not publish (`list_only`) names none of the site's funds
 * (D42) and changes nothing. Undefined (by amount): no listing, a tracking fund (bought from its manager by amount), or no unit price.
 */
export function wholeUnitsAt(input: Pick<WorkbenchInput, "listing" | "instrumentClass" | "fund" | "currency" | "fx">, snapshot: Pick<FeesSnapshot, "by_amount">, tariff: SecuritiesInput["tariff"]): SecuritiesInput["wholeUnits"] {
  const price = unitPriceAt(input);
  if (price === undefined) return undefined;
  const entry = (snapshot.by_amount ?? []).find((e) => e.venue === input.listing && !e.list_only && !e.shares_only);
  if (entry?.orders === "all") return undefined;
  const plan = entry?.orders === "recurring_plan" && tariff.fxStanding !== undefined;
  return { price, ...(plan ? { monthlyByAmount: true } : {}) };
}

/** F-109: a fund a house may buy in whole units where it is listed: one with a unit price, not a tracking fund (bought from its manager by amount). */
const unitPriced = (input: Pick<WorkbenchInput, "instrumentClass" | "fund">): boolean => input.instrumentClass !== "mutual_fund_units" && !!input.fund.sharePrice;

/** The two kinds of account a run prices: a house's price list (`ProviderInput`) and a deal the person keeps (`DealProvider`, F-128). */
export type AccountKind = "price-list" | "deal";

/**
 * F-109, F-128: whether where the fund is bought (`WorkbenchInput.listing`) changes an account's run. A deal's account is read for it, its
 * cases for what the plan buys (F-114); a house's price list reads it only for whole units (`wholeUnitsAt`), which need a unit price. The
 * trade line a house's list prices the fund on names its exchange in its band, which the caller picks (F-63), not the listing.
 */
export function listingChangesRun(input: Pick<WorkbenchInput, "instrumentClass" | "fund">, account: AccountKind): boolean {
  const changes: Readonly<Record<AccountKind, () => boolean>> = { deal: () => true, "price-list": () => unitPriced(input) };
  return changes[account]();
}

/** F-109: the unit's price in shekels at the run's start, where the fund is bought on an exchange and has one; undefined otherwise. */
function unitPriceAt(input: Pick<WorkbenchInput, "listing" | "instrumentClass" | "fund" | "currency" | "fx">): number | undefined {
  const price = input.fund.sharePrice;
  if (!input.listing || !unitPriced(input) || !price) return undefined;
  const code = input.fund.sharePriceCurrency ?? input.currency?.code ?? "ILS";
  const rate = code === "ILS" ? 1 : code === input.currency?.code ? input.currency.startRate : rateOf(input.fx, code, "the fund's unit price");
  return price * rate;
}

/**
 * F-109 (D94): the ways a house can buy the fund, the first its own (`wholeUnitsAt`). A house that sells the listing by amount, for every
 * order or on its recurring plan, can also buy whole units: both are run and the house is priced on the one that leaves more, as a monthly
 * purchase takes the standing line or the regular one. A house that sells only whole units, and a fund with no unit price, have one way.
 */
export function unitWaysAt(input: Pick<WorkbenchInput, "listing" | "instrumentClass" | "fund" | "currency" | "fx">, snapshot: Pick<FeesSnapshot, "by_amount">, tariff: SecuritiesInput["tariff"]): readonly SecuritiesInput["wholeUnits"][] {
  const own = wholeUnitsAt(input, snapshot, tariff);
  const price = unitPriceAt(input);
  if (price === undefined || (own && !own.monthlyByAmount)) return [own];
  return [own, { price }];
}

/** The fund as the run takes it: a share price printed in another currency than the instrument's carries the run's rate between them. */
function fundForRun(input: Pick<WorkbenchInput, "fund" | "currency" | "fx">): Fund {
  const f = input.fund;
  const code = f.sharePriceCurrency;
  const unit = input.currency?.code ?? "ILS";
  if (!f.sharePrice || !code || code === unit) return f;
  const r = code === "ILS" ? 1 : input.fx?.[code];
  const u = unit === "ILS" ? 1 : input.currency!.startRate;
  return typeof r === "number" && r > 0 ? { ...f, sharePriceRate: r / u } : f;
}

/** The function's result, computed at the first call. */
function once<T>(work: () => T): () => T {
  let done: { value: T } | null = null;
  return () => (done ??= { value: work() }).value;
}

/** A snapshot is read the same way every time it is run: checked once per object, since a page runs each one hundreds of times. */
const checked = new WeakMap<object, FeesSnapshot>();
function checkedSnapshot(snapshot: unknown): FeesSnapshot {
  const known = typeof snapshot === "object" && snapshot !== null ? checked.get(snapshot) : undefined;
  if (known) return known;
  const parsed = feesSnapshot.safeParse(snapshot);
  if (!parsed.success) {
    throw new RecordInputError(`fee snapshot: ${parsed.error.issues.map((i) => `${i.path.join(".") || "(top)"}: ${i.message}`).join("; ")}`);
  }
  if (typeof snapshot === "object" && snapshot !== null) checked.set(snapshot, parsed.data);
  return parsed.data;
}

/** The CPI index at the run's exit, `I_T` (F-03): from the run's own series, else from `V_T / V_T^real`. */
function indexAtExit(r: RunResult): number {
  const p = r.series.find((x) => x.month === r.exitMonth) ?? r.series[r.series.length - 1];
  if (p && p.index > 0) return p.index;
  return r.real !== 0 ? r.nominal / r.real : 1;
}

/** F-91 helper: a run's tax (during and at exit) divided by `I_T`, the value `B` adds back. */
export function taxReal(r: RunResult): number {
  return (r.taxDuring + r.taxAtExit) / indexAtExit(r);
}

/** F-91 helper: the real value before tax, `B = V_T^real + tax_real`; a difference of two is a cost before the tax it saves. */
export function beforeTax(r: RunResult): number {
  return r.real + taxReal(r);
}

/**
 * F-91, F-109 helper: what the cash waiting for a whole unit did against the fund, at the horizon in today's shekels (`waitingCarried / I_T`):
 * above zero where it missed a rise, below zero where it missed a fall; null for a run that is not in whole units.
 */
export function waitingReal(r: Pick<RunResult, "waitingCarried" | "series" | "exitMonth" | "nominal" | "real">): number | null {
  return r.waitingCarried === undefined ? null : r.waitingCarried / indexAtExit(r as RunResult);
}

/** F-91's inputs, every one a real value at the horizon in today's shekels. */
export interface CostByWhoInput {
  /** `X`: B of the same deposits in the same fund with no fund cost, no distribution and no account: the plan's return alone. */
  readonly base: number;
  /** `V_T^real` of the way. */
  readonly left: number;
  /** `B(u, no account fees) − B(u, p)`: the account's cost before tax (`horizonCostBeforeTax`). */
  readonly account: number;
  /** `B(u with no fund cost, no account) − B(u, no account)`. */
  readonly fund: number;
  /** F-109: the part of `account` that is the cash waiting for a whole unit (`waitingReal`); none for a run by amount. */
  readonly waiting?: number;
}

/**
 * F-91 A way's cost by who takes it. The account and the fund before the tax they save, the fund measured with no account;
 * the state is what remains, `X − left − account − fund`: the tax paid, with the growth a tax paid during the holding would
 * have earned. The three add up to `X − left` by construction, so the gap in what is left between two ways on the same plan
 * is the gap in their costs. In whole units (F-109) the account's part splits in two: the cash waiting for a unit (`waiting`,
 * a gain where the fund fell) and what the account's fees took, `fees = account − waiting`; by amount `fees` is the whole part.
 */
export function costByWho(a: CostByWhoInput): { readonly account: number; readonly fees: number; readonly waiting: number; readonly fund: number; readonly state: number } {
  const waiting = a.waiting ?? 0;
  return { account: a.account, fees: a.account - waiting, waiting, fund: a.fund, state: a.base - a.left - a.account - a.fund };
}

/** One provider read for a run (F-63): its row's base, its tariff at its level, its member kind and the ways it buys the fund (F-109). */
interface ReadyProvider {
  readonly kind: "ready";
  readonly base: ProviderBase;
  readonly level: FeeLevel;
  /** F-128: the deal the account is priced by. */
  readonly deal?: DealAccount;
  readonly built: TariffBuild;
  readonly memberKind: NonNullable<SecuritiesInput["memberKind"]>;
  readonly ways: readonly SecuritiesInput["wholeUnits"][];
  readonly gainTax: GainTax;
}

/**
 * A provider's tariff for the run, or its row "not comparable" with the reason (F-63): a snapshot marked missing, a line with no value, an
 * unreadable record (E5), no line that applies, no average at an average level.
 */
function prepareProvider(input: WorkbenchInput, given: ProviderInput): ReadyProvider | NotComparableProvider {
  let p = given;
  const s = checkedSnapshot(p.snapshot);
  const base: ProviderBase = {
    id: s.id,
    name: s.provider.name_he,
    providerClass: s.provider.class,
    level: p.level,
    snapshot: s.snapshot,
    tariffSource: s.tariff,
    protectionRuleIds: s.provider.protection_rule_ids,
    minimums: s.minimums,
  };
  const notComparable = (reason: NotComparableReason): NotComparableProvider => ({ ...base, kind: "not-comparable", reason });

  // A snapshot marked missing has no tariff to read. An entered tariff is the person's own and needs none.
  if (s.missing && p.level !== "entered") return notComparable({ code: "data-missing", detail: s.missing_reason });
  let built: TariffBuild;
  try {
    const forBuild = s.missing ? { ...s, lines: [], averages: [] } : s;
    if (p.level === "entered" && p.layered) {
      // F-101: the provider's own list tariff first, then the layers on it
      const list = buildTariff(input, { ...p, level: "list", entered: undefined, layered: undefined }, forBuild);
      const layers = p.layered(list.tariff, { fx: input.fx, instrumentClass: input.instrumentClass, currency: input.currency, sharePrice: input.fund?.sharePrice });
      if ("unusable" in layers) throw new Unusable(layers.unusable, layers.detail);
      p = { ...p, entered: layers, layered: undefined };
    }
    built = buildTariff(input, p, forBuild);
  } catch (e) {
    if (e instanceof Unusable) return notComparable(unusableRow(e));
    // E5: one provider's unreadable record is that provider's row, not a failure of the whole run.
    if (e instanceof RecordInputError) return notComparable({ code: "record-error", detail: e.message });
    throw e;
  }
  const charged = built.linesUsed.length > 0 || p.level === "entered";
  if (!charged) return notComparable({ code: "no-applicable-line", detail: `no line of the ${s.snapshot} snapshot applies to ${input.instrumentClass}${input.channel ? ` through ${input.channel}` : ""}` });
  if ((p.level === "regulator_average" || p.level === "tase_average") && built.averagesApplied === 0) {
    return notComparable({ code: "no-average", detail: `the snapshot holds no ${p.level} for any line that applies to ${input.instrumentClass}` });
  }

  // F-14: a money-market unit pays custody at a non-bank member's or a foreign broker's tariff, never at a bank's (BRK-17, BANK-18).
  const memberKind = memberKindOf(s.provider.class);
  // F-109: whole units; a house that sells the fund's listing by amount is priced on the way that leaves more
  try {
    return { kind: "ready", base, level: p.level, built, memberKind, ways: unitWaysAt(input, s, built.tariff), gainTax: gainTaxOfRecord(s) };
  } catch (e) {
    if (e instanceof Unusable) return notComparable(unusableRow(e));
    throw e;
  }
}

/**
 * F-128: a deal account read for the run (`DealProvider.account`), or its row "not comparable": no price here (the caller's reason), a sum in
 * a currency the run has no rate for, a sum per unit with no unit price.
 */
function prepareDeal(input: WorkbenchInput, runFund: Fund, d: DealProvider): ReadyProvider | NotComparableProvider {
  const base: ProviderBase = {
    id: d.id,
    name: d.name,
    providerClass: d.providerClass,
    level: "entered",
    snapshot: d.saved,
    tariffSource: { url: "local", title: d.name, published: null, format: "html" },
    protectionRuleIds: [],
    minimums: { account_opening: null },
  };
  const notComparable = (reason: NotComparableReason): NotComparableProvider => ({ ...base, kind: "not-comparable", reason });
  const account = d.account({ instrumentClass: input.instrumentClass, listing: input.listing, currency: input.currency?.code ?? null, distributes: !!runFund.distribution, fx: input.fx });
  if ("unpriced" in account) return notComparable({ code: "deal-unpriced", detail: account.unpriced });
  const own = input.currency?.code;
  const missing = dealCurrencies(account).find((c) => c !== "ILS" && c !== own && !(input.fx?.[c] !== undefined && input.fx[c] > 0));
  if (missing) return notComparable({ code: "needs-fx-rate", detail: `the deal ${d.id} has a sum in ${missing}, and the run has no rate for it` });
  if (dealPerUnit(account) && !hasUnitPrice(runFund, own ?? null)) return notComparable({ code: "needs-share-price", detail: `the deal ${d.id} prices a trade per unit or counts a month's trading in units, and the fund's price per unit is missing` });
  const currency = runCurrency(input);
  const tariff: SecuritiesInput["tariff"] = currency ? { currency } : {};
  // F-12: the open questions the deal's prices rest on are flagged on its run, as a house's lines' are
  const built: TariffBuild = { tariff, linesUsed: [], lineSources: [], noLine: [], notModelled: [], averagesApplied: 0, strengths: [], flags: [...new Set(account.flags ?? [])], standingAside: [] };
  const rates = Object.fromEntries(Object.entries(input.fx ?? {}).filter(([c]) => c !== own));
  return { kind: "ready", base, level: "entered", deal: { ...account, rates: { ...rates, ...account.rates } }, built, memberKind: memberKindOf(d.providerClass), ways: unitWaysAt(input, { by_amount: d.byAmount ?? [] }, tariff), gainTax: d.gainTax ?? gainTaxOfRecord({ provider: { class: d.providerClass } }) };
}

/** The currencies a deal's sums are in (F-112): its bounds, flat prices, sums per action or per unit, third parties' sums and steps, the dollar of a sum per dollar converted, and the steps of what the plan sets (F-128). */
function dealCurrencies(a: DealAccount): readonly string[] {
  const out = new Set<string>();
  for (const ws of a.planWithin ?? []) for (const w of ws ?? []) if (w.on !== "count" && w.unit !== "units") out.add(w.unit);
  for (const f of a.deal.fees) {
    if (f.within) out.add(f.within.currency);
    for (const st of [...f.stages, ...(f.sale ?? [])]) {
      const p = st.price;
      switch (p.kind) {
        case "action":
        case "perUnit":
        case "perAction":
          if (p.currency) out.add(p.currency);
          if (p.third?.currency) out.add(p.third.currency);
          break;
        case "perDollar":
          out.add("USD");
          break;
        case "free":
        case "held":
        case "sum":
          break;
        default:
          return unreachable(p, "dealCurrencies: p.kind is of no kind a case handles");
      }
    }
  }
  return [...out];
}

/** Whether a deal prices a trade per unit (F-12's price per share), or counts a month's trading in units (F-128), which needs the fund's unit price. */
const dealPerUnit = (a: DealAccount): boolean =>
  (a.planWithin ?? []).some((ws) => ws?.some((w) => w.unit === "units")) ||
  a.deal.fees.some((f) => [...f.stages, ...(f.sale ?? [])].some((st) => perUnitOf(st.price) !== null));

/** Every provider of the run, then every deal account (F-128), each read for the run. */
function preparedAll(input: WorkbenchInput, runFund: Fund): readonly (ReadyProvider | NotComparableProvider)[] {
  return [...input.providers.map((p) => prepareProvider(input, p)), ...(input.deals ?? []).map((d) => prepareDeal(input, runFund, d))];
}

/** F-63's input for one run of the fund: the goal over `months`, at a tariff, a member kind and a way of buying (F-109); a deal account's deal (F-128). */
function planOf(input: WorkbenchInput, runFund: Fund) {
  return (tariff: SecuritiesInput["tariff"], months: number, memberKind?: SecuritiesInput["memberKind"], wholeUnits?: SecuritiesInput["wholeUnits"], deal?: DealAccount, gainTax?: GainTax): SecuritiesInput => {
    return {
      goal: { ...input.goal, months },
      market: input.market,
      fund: runFund,
      tariff,
      profile: input.profile,
      ...(deal ? { deal } : {}),
      ...(gainTax ? { gainTax } : {}),
      ...(input.broker ? { broker: input.broker } : {}),
      ...(memberKind ? { memberKind } : {}),
      ...(input.behaviour?.ordersPerMonth !== undefined ? { ordersPerMonth: input.behaviour.ordersPerMonth } : {}),
      ...(wholeUnits ? { wholeUnits } : {}),
    };
  };
}

/**
 * F-63: the open rule that keeps a provider's runs out of the comparison, or null where both may be compared. A run its ledger listed on
 * an open rule at its exit (a rule of strength open, a question whose readings split it, TXG OQ17 at a falling CPI, or a method gap, G-38)
 * has no value after tax to compare, with or without the fees: its exit tax was never charged (F-118, not built). A compared row is
 * ranked, so a run listed, not ranked, for any other reason (a wrapper locked at the horizon, B3) has no place in it yet: comparing it would
 * rank it in silence, so it throws.
 */
export function stoppedBeforeComparing(runs: readonly Pick<RunResult, "outcome">[]): { readonly ruleId: string; readonly question?: string; readonly gap?: string } | null {
  for (const r of runs) {
    const stopped = stoppedOnRule(r);
    if (stopped) return stopped;
  }
  for (const r of runs) if (r.outcome.code !== "eligible") throw new Error(`F-63: a run listed, not ranked, on ${r.outcome.reason} would be compared`);
  return null;
}

/**
 * F-63 Provider workbench. For each provider `p` with tariff `F_p` at its chosen level (list, regulator or TASE
 * average, entered; D4): `cost_p(horizon) = V_T^real(∅) − V_T^real(F_p)` and `cost_p(year 1) = V_12(∅) − V_12(F_p)`
 * nominal, where `∅` is the same run with no provider fees (the fund's own costs and the spread stay, Q16). The
 * cost is broken into fee types by F-61 (each line removed in turn, and the interaction remainder). A-28 drives
 * the trades a month; the custody count follows the tariff's period. Providers are ranked by cost, ties by F-80
 * on the real values (θ, P-01), and the fee type that decides between the top two is named. A provider whose
 * snapshot is `missing`, or has no line that applies, or has a null value, or has no average at an average level,
 * is "not comparable, data missing" with the snapshot's reason. Minimums and protection pass through.
 */
export function providerWorkbench(input: WorkbenchInput, ctx: RunContext): ProviderWorkbench {
  const runFund = fundForRun(input);
  const plan = planOf(input, runFund);
  const currency = runCurrency(input);
  const bare: SecuritiesInput["tariff"] = currency ? { currency } : {};
  const horizon = input.goal.months;
  const noneT = runSecurities(plan(bare, horizon), ctx);
  const none12 = runSecurities(plan(bare, 12), ctx);

  const rows: ProviderRow[] = [];
  for (const ready of preparedAll(input, runFund)) {
    if (ready.kind === "not-comparable") {
      rows.push(ready);
      continue;
    }
    const { base, level, built, memberKind, ways, deal, gainTax } = ready;
    let units = ways[0];
    let run = runSecurities(plan(built.tariff, horizon, memberKind, units, deal, gainTax), ctx);
    for (const w of ways.slice(1)) {
      const other = runSecurities(plan(built.tariff, horizon, memberKind, w, deal, gainTax), ctx);
      if (other.real > run.real) [units, run] = [w, other];
    }
    const stopped = stoppedBeforeComparing([noneT, run]);
    if (stopped) {
      rows.push({ ...base, kind: "not-comparable", reason: { code: "rule-open", ...stopped } });
      continue;
    }
    const planF = { run: "runSecurities", input: plan(built.tariff, horizon, memberKind, units, deal, gainTax) } as const;
    const run12 = runSecurities(plan(built.tariff, 12, memberKind, units, deal, gainTax), ctx);
    const total = noneT.real - run.real;
    // F-61's split takes a whole run per fee line, and a page that ranks every fund at every house reads it for few: run when first read.
    const split = once(() => {
      const lines = feeLines(planF).filter((l) => providerLines.includes(l));
      // F-63, F-91 in whole units (F-109): a run without one line places its orders in other months (the cash a fee no longer takes buys a unit
      // sooner, and each order pays its own minimum), so removing a line can leave less and the line would read below zero. A line is instead
      // what was paid on it, each payment carried to the horizon at the fund's total return from the month it was paid, in today's shekels;
      // the same figure before and after tax, the tax and what whole units do left to the remainder, so the whole is unchanged.
      // F-128: a deal account's lines are what each was paid, carried the same way: a run without a deal's line has no meaning apart from its
      // fees. Its lines are the ones its fees were charged on (`byFee` splits the same carry by the deal's own fees)
      const carried = units || deal ? run.feesCarried : undefined;
      if (carried) {
        if (deal) lines.push(...providerLines.filter((l) => carried[l] !== 0 && !lines.includes(l)));
        const index = run.series.find((pt) => pt.month === run.exitMonth)?.index ?? 1;
        // before tax only: an after-tax line taken from a pre-tax carry would mix the two
        const byType = lines.map((line) => ({ line, cost: null, costBeforeTax: carried[line] / index })).sort((a, b) => b.costBeforeTax - a.costBeforeTax);
        return { byType, interaction: null };
      }
      const byType = lines
        .map((line) => {
          const w = withoutFeeLine(planF, line);
          invariant(w.run === "runSecurities", "a securities plan stays a securities plan");
          const without = runSecurities(w.input, ctx);
          return { line, cost: without.real - run.real, costBeforeTax: beforeTax(without) - beforeTax(run) };
        })
        .sort((a, b) => b.cost - a.cost);
      return { byType, interaction: total - byType.reduce((acc, t) => acc + t.cost, 0) };
    });

    const strength = weakestStrength([...run.rules.map((r) => r.strength), ...(level === "entered" ? (["entered"] as const) : built.strengths)]);
    const ruleIds = run.rules.map((r) => r.id);
    const common = { checked: ctx.runDate, strength, ruleIds, notes: `provider ${base.id}, fee level ${level}, snapshot ${base.snapshot}` };
    const exitIndex = run.series.find((pt) => pt.month === run.exitMonth)?.index ?? 1;
    const yearOneNominal = none12.nominal - run12.nominal;
    rows.push({
      ...base,
      kind: "compared",
      feeState: level === "entered" ? "entered" : "sourced",
      ...(deal ? { account: deal, byFee: (run.feesCarriedBy ?? []).map((c, fee) => ({ fee, costBeforeTax: c / exitIndex })).filter((x) => x.costBeforeTax !== 0) } : {}),
      tariff: built.tariff,
      linesUsed: built.linesUsed,
      lineSources: built.lineSources,
      noLine: built.noLine,
      notModelled: built.notModelled,
      flags: built.flags,
      standingAside: built.standingAside,
      horizonCost: computedValue(
        total,
        "nis",
        "F-63",
        { real_value_without_provider_fees: noneT.real, real_value_with_provider_fees: run.real, horizon_months: horizon, level, lines: built.linesUsed },
        common,
      ),
      yearOneCost: computedValue(
        yearOneNominal,
        "nis",
        "F-63",
        { nominal_value_without_provider_fees: none12.nominal, nominal_value_with_provider_fees: run12.nominal, month: 12, level, lines: built.linesUsed },
        common,
      ),
      yearOneFeesPaid: run12.fees.trade + run12.fees.custody + run12.fees.fixed + run12.fees.fx + run12.fees.account,
      get byType() {
        return split().byType;
      },
      get interaction() {
        return split().interaction;
      },
      real: run.real,
      horizonCostBeforeTax: beforeTax(noneT) - beforeTax(run),
      taxReal: taxReal(run),
      run,
      rank: 0,
    });
  }

  // F-80 on the real values: cheapest cost = highest real value (the base is the same run for every provider).
  const compared = rows.filter((r): r is ComparedProvider => r.kind === "compared");
  const sorted = compared.map((r, i) => ({ r, i })).sort((a, b) => b.r.real - a.r.real || a.i - b.i).map((x) => x.r);
  sorted.forEach((r, k) => (r.rank = k + 1));
  const entries = sorted.map((r, k) => {
    const next = sorted[k + 1];
    const e: ProviderRanking["entries"][number] = { id: r.id, rank: k + 1, real: r.real, ...(next ? { gapToNext: relativeGap(r.real, next.real) } : {}) };
    return e;
  });
  const top = sorted[0];
  const ranking: ProviderRanking = { theta: input.theta, order: sorted.map((r) => r.id), tieSet: top ? sorted.filter((r) => r === top || isTie(top.real, r.real, input.theta)).map((r) => r.id) : [], entries };
  const second = sorted[1];
  // read from the rows' split, so it runs only when first read too
  const decide = once(() => {
    invariant(top !== undefined && second !== undefined, "read only with two ranked providers");
    // oxlint-disable-next-line finance/mutable-field -- each line's gap, set as the loop over the lines reads it
    const gaps: Partial<Record<FeeLine, number>> = {};
    let line: FeeLine | null = null;
    let best = 0;
    const gap = relativeGap(top.real, second.real);
    // a whole-units row (F-109) has no after-tax cost per line, so no line decides between it and another
    if (top.byType.some((t) => t.cost === null) || second.byType.some((t) => t.cost === null)) return { top: top.id, second: second.id, gap, tie: gap < input.theta, deciding: { line, gaps } };
    for (const l of providerLines) {
      const a = top.byType.find((t) => t.line === l)?.cost ?? 0;
      const b = second.byType.find((t) => t.line === l)?.cost ?? 0;
      if (a === 0 && b === 0 && !top.byType.some((t) => t.line === l) && !second.byType.some((t) => t.line === l)) continue;
      gaps[l] = b - a;
      if (Math.abs(b - a) > best) {
        best = Math.abs(b - a);
        line = l;
      }
    }
    return { top: top.id, second: second.id, gap, tie: gap < input.theta, deciding: { line, gaps } };
  });
  if (top && second) Object.defineProperty(ranking, "topTwo", { enumerable: true, get: decide });

  const reasonOf = (r: NotComparableProvider): Reason =>
    r.reason.code === "rule-open"
      ? { code: "rule-open", ruleIds: [r.reason.ruleId], gapIds: r.reason.gap ? [r.reason.gap] : [], ...(r.reason.question ? { detail: r.reason.question } : {}) }
      : {
          code: r.reason.code === "data-missing" || r.reason.code === "record-error" ? "missing-record" : "missing-input",
          ruleIds: [],
          gapIds: [],
          detail: r.reason.detail ?? r.reason.code,
        };
  const coverage = coverageLine(
    rows.map((r) => ({ id: r.id, name: r.name, kind: r.kind === "compared" ? ("ranked" as const) : ("not-evaluated" as const), reasons: r.kind === "compared" ? [] : [reasonOf(r)] })),
    ["ranked", "not-evaluated"] as const,
    ["ranked"],
  );
  return { formula: "F-63", realWithoutProviderFees: noneT.real, beforeTaxWithoutProviderFees: beforeTax(noneT), rows, ranking, coverage };
}

/** One month of the cumulative-fees series (F-63, chart note). */
export interface CumulativeFeePoint {
  readonly month: number;
  /** Provider fees paid up to the end of the month: trade commissions, custody, FX and the fixed fee, nominal NIS. */
  readonly nominal: number;
  /** `nominal / I_m` (F-06): shekels of today. */
  readonly real: number;
}

/**
 * The cumulative provider fees per month for the chart (method F-63): `fees paid up to month t`, the
 * provider's own four lines only (not the fund's drag or the spread), in nominal and real shekels. The run's series
 * ends before the sale, so the last point adds the exit commission and FX fee and equals the run's four fee totals.
 * Read from the run the row already holds; nothing is recomputed.
 */
export function cumulativeProviderFees(row: ComparedProvider): readonly CumulativeFeePoint[] {
  const run = row.run;
  const total = run.fees.trade + run.fees.custody + run.fees.fx + run.fees.fixed + run.fees.account;
  return run.series.map((p) => {
    const nominal = p.month === run.exitMonth ? total : (p.providerFees ?? 0);
    return { month: p.month, nominal, real: nominal / p.index };
  });
}
