// What every run returns (docs/architecture.md 3.4): numbers with the formulas, rules, labels and flags
// behind them. The engine returns codes, never Hebrew text; the site maps codes to copy.
import type { RuleRecord, ValueObject } from "@finance-tool/schema";
import type { DenominationReadingId, ReadingChoice } from "./open-readings.ts";
import type { ProfileInput, UsedRule } from "./resolver.ts";
import type { Fund } from "./ledgers/securities.ts";

/** What a run needs besides its inputs: the resolved rule bundle and the run date (tax year, D3). */
export interface RunContext {
  readonly rules: readonly RuleRecord[];
  /** `YYYY-MM-DD`. The engine never reads a clock (architecture 3.4, determinism). */
  readonly runDate: string;
  /** The reading of each open question a run is made under (`acrossReadings` sets it; method §13). Absent for a run not yet evaluated. */
  readonly readings?: ReadingChoice;
  /**
   * P-01 as a fraction (`tieThreshold`): a doubt a run can bound, smaller than this share of what is left with the run's other bounds that
   * push the same way, changes no choice and raises no flag (method G-20, §13, `reachesTie`). Absent, such a flag is raised wherever its
   * bound is at least half an agora, the noise floor.
   */
  readonly tieThreshold?: number;
}

/** Fee types as reported (F-61 breaks totals down by these). Nominal NIS, summed over the run. */
export type FeeType =
  | "deposit"
  | "balance"
  | "direct"
  | "trade"
  | "spread"
  | "custody"
  | "fixed"
  /** F-102: the current account at a bank (D64). */
  | "account"
  | "fund"
  | "fx"
  | "manager";

/**
 * The part of a run's result a rule read went into (architecture 3.4, `RuleBook.on`):
 * - `deposit`: what goes in, its ceilings and cuts;
 * - `relief`: a tax benefit at deposit (TXP-*, TXG-02 used for relief or grossing up);
 * - `fees`: a fee, always with its `FeeType` line, as the Tally books it (the fund's drag on "fund", the spread on "spread");
 * - `fundTax`: the tax a fund pays inside its price (TXS-12, TXS-44);
 * - `taxDuring` and `taxAtExit`: the `RunResult` fields of those names; an exemption that zeroes one is a use on it. `taxDuring` also holds
 *   the F-52 salary tax on an employer's deposit above its exempt limit, which a run deducts from `nominal` as a detail
 *   (`employerDepositTax`, `depositTax`) and does not add to the field: its uses are on the `salaryTax` line (`TaxLine`);
 * - `term`: when the money can come out (a lock, a fund's fixed dates).
 */
export type RunPart = "deposit" | "relief" | "fees" | "fundTax" | "taxDuring" | "taxAtExit" | "term";

/**
 * The line of a `taxDuring` use that a figure may need apart from the rest of the part (`RuleBook.on("taxDuring", line)`):
 * - `surtax`: the F-43 surtax on the year's distributions, settled on the year's whole income against its threshold, so a shekel of
 *   distribution moves it only above the threshold;
 * - `salaryTax`: the F-52 salary tax on an employer's deposit above its exempt limit, which the run's `taxDuring` field does not hold.
 * A `taxDuring` use with no line is the rest of the tax during the run.
 */
export type TaxLine = "surtax" | "salaryTax";

/**
 * How a run used a rule in one part of its result: `part` null for a read on the run's root book, which reaches only figures of the whole
 * result; `line` the fee line of a `fees` use, or the `TaxLine` of a `taxDuring` use that has one; `changed` whether the rule changed the number (false for a read only looked at, `peek`);
 * `figures` the figure names read through this use. A rule's uses are one per (part, line).
 */
export type RuleUse = { readonly changed: boolean; readonly figures: readonly string[] } & (
  | { readonly part: "fees"; readonly line?: FeeType }
  | { readonly part: "taxDuring"; readonly line?: TaxLine }
  | { readonly part: Exclude<RunPart, "fees" | "taxDuring"> | null; readonly line?: undefined }
);

/** A G-ID, rule ID, assumption ID (A-nn) or open-question code the page must show, with the month it first applies. */
export interface Flag {
  readonly code: string;
  readonly month?: number;
  /** The run's own figure the flag's words hold (the `{amount}` slot in copy.ts), in today's shekels at the run's exit (F-06). */
  readonly amount?: number;
  /**
   * Which run raised a flag with an amount (`stampRun`): a figure built from several figures keeps one amount for one run's flag, and adds
   * the amounts of different runs' where it adds the runs (method G-20).
   */
  readonly run?: number;
  /**
   * Which of its line's wordings the flag takes, where its line has more than one: G-20's `unread`, where the house's documents were not read
   * for what its computation counts (an account typed by hand, or a house whose record names no search, `gain_tax.searched_in`); G-23's
   * `tax`, where credit points could lower a tax the run charges, against its own wording, where they could lower the relief on a deposit;
   * an open reading's `floor` (`ReliefReading.atFloor`), where only the relief at the floor of credit points rests on it, so only G-23's
   * possible fall does. A run raises a flag once in each wording that is a flag of its own (`flagKey`).
   */
  readonly form?: FlagForm;
  /**
   * Set where the flag rests on the account (its house's price list, its deal, or its kind of house) rather than on the fund, the plan or
   * the law alone, so it can set one account apart from another: a page keeps it where it compares accounts on one fund (G-20, G-32, G-39,
   * a price list's open questions). `charge` is the account's own charge whose cost it moves, by the deal's fee kind, so a page says it on
   * that charge's figure rather than on what is left: the current account (F-102, BANK-35). A flag whose bound is a difference in the tax
   * (G-32 on the custodian's charge per corporate event) names no charge, and is said on what is left.
   */
  readonly account?: AccountFlag;
}

/**
 * Method G-23: a tax a run charged in one tax year of its grid that credit points could lower, nominal, and `unused`, the points the tax on
 * the income beside it (`TaxedBeside`) leaves unused that year (`pointsUnused`).
 */
export interface PointsTax {
  readonly year: number;
  readonly tax: number;
  readonly unused: number;
}

/**
 * Method G-23's bounds of a run, which a figure built from several runs tests against itself (`creditPointsOnSum`, §13): `taxes`, the
 * run's taxes the points could lower; `floor`, where the run's relief rests on a tax at the brackets, the same run with the relief valued at
 * the floor of credit points (`taxLessPoints`): what it leaves, nominal at the exit, its named figures (`RunResult.detail`), and the open
 * readings its relief rests on that the run's own does not, each in its floor wording (TXP-OQ20's `floor` where only the floor's cap binds,
 * `floorOnlyReadings`), which a G-23 its fall raises carries.
 */
export interface CreditPoints {
  readonly taxes: readonly PointsTax[];
  readonly floor?: { readonly nominal: number; readonly detail: Readonly<Record<string, number>>; readonly readings: readonly Flag[] };
}

/** The wordings a flag's line may take beside its own (`Flag.form`). */
export type FlagForm = "unread" | "tax" | "floor";

/**
 * Whether a wording is a flag of its own beside its code's own wording, because it says something else (`flagKey`): G-23's `tax`, a tax that
 * may be lower, beside its own, a relief that may be lower; a reading's `floor`, that only G-23's fall rests on it, beside its own, that the
 * figure leaves a part out. G-20's `unread` says the same as its own in other words: one flag.
 */
const OWN_FLAG: Readonly<Record<FlagForm, boolean>> = { unread: false, tax: true, floor: true };

const isFlagForm = (s: string | undefined): s is FlagForm => s === "unread" || s === "tax" || s === "floor";

/** Which flag a raise is, for keeping each once: its code, and its wording where that wording is a flag of its own (`OWN_FLAG`). */
export function flagKey(f: Pick<Flag, "code" | "form">): string {
  return f.form !== undefined && OWN_FLAG[f.form] ? `${f.code} ${f.form}` : f.code;
}

/** The flag a key names (`flagKey`): its code, and the wording the key holds where it holds one. */
export function flagOfKey(key: string): Pick<Flag, "code" | "form"> {
  const [code = key, form] = key.split(" ");
  return isFlagForm(form) && OWN_FLAG[form] ? { code, form } : { code };
}

/**
 * Gives the flags with an amount of one run's result the run's own number (`Flag.run`), read off what the run left, its tax at the exit and
 * its exit month, so two runs that give the same figures carry the same number and compare equal; a result with none is returned as it is.
 */
export function stampRun<R extends { readonly flags: readonly Flag[]; readonly exitMonth: number; readonly nominal: number; readonly taxAtExit: number }>(r: R): R {
  if (!r.flags.some((f) => f.amount !== undefined)) return r;
  // FNV-1a over the three figures as written
  let run = 0x811c9dc5;
  for (const ch of `${r.exitMonth}|${r.nominal}|${r.taxAtExit}`) run = Math.imul(run ^ ch.charCodeAt(0), 0x01000193) >>> 0;
  return { ...r, flags: r.flags.map((f) => (f.amount === undefined ? f : { ...f, run })) };
}

/** What makes a flag the account's (`Flag.account`). */
export interface AccountFlag {
  readonly charge?: "current_account";
}

/** How a number that rests on a rule must be labelled (D10): what a rule's use says of it (`RuleLabel`), or the site's cautious reading of an open case (`CautiousLabel`). */
export type Label = RuleLabel | CautiousLabel;

/**
 * A label a rule's use gives a number: `secondary-source` and `institution-source` from the rule's strength; `reading` where the rule base
 * gives its own reading (TXI-04), or where the run takes the site's own reading of an open tax index (D119, `RuleBook.taxIndex`), whose rule
 * may be open; `derived` where a figure is derived rather than stated (TXS-12(b)); `proxy` where an input stands in for
 * another (MF-34).
 */
export interface RuleLabel {
  readonly code: "secondary-source" | "institution-source" | "reading" | "derived" | "proxy";
  readonly ruleId: string;
}

/**
 * The site's cautious reading of an open case (method §13, `SplitPolicy` "cautious"): its readings split, and the run took the one that
 * leaves the holder less, so the figure is the site's conclusion and a page marks it on the figure itself. `ruleId` is the case's rule, which
 * may be open. A tax-index case is met only for a fund the site does not know, and says what it does not know of it (`notKnown`); a fund
 * whose own documents the site read takes its own reading and meets no such case (D119). A-11's two ends (method F-107) are met by any fund
 * whose case has them, and say both ends and why.
 */
export type CautiousLabel = TaxIndexCautiousLabel | InsideTaxCautiousLabel | GapVersionCautiousLabel | DenominationCautiousLabel | PublisherCautiousLabel;

/**
 * TXF OQ34's cautious reading (method F-65): which currency a unit bought on a line in another currency than its index's is denominated in
 * for TXF-03. The rule base holds the figure to the cautious one until the law is settled, so every such fund meets the case, a fund whose
 * documents the site read too. `denomination`: why the site holds no reading of its own (`DenominationWhy`); `taken`, the reading the run
 * took, the line's currency or the index's, which a page says the figure rests on.
 */
export interface DenominationCautiousLabel {
  readonly code: "cautious";
  readonly ruleId: string;
  readonly denomination: DenominationWhy;
  readonly taken: DenominationReadingId;
  readonly notKnown?: never;
  readonly ends?: never;
  readonly version?: never;
  readonly publisher?: never;
}

/**
 * Why TXF OQ34 holds a fund's figure to its cautious reading: the law alone (`law`, a collected fund); or the law and the fund's own documents,
 * of which the site read none (`documents`, a fund the person typed, whose class's currency is not known).
 */
export type DenominationWhy = "law" | "documents";

/** A tax-index case's cautious reading, met for a fund the site does not know (`notKnown`). */
export interface TaxIndexCautiousLabel {
  readonly code: "cautious";
  readonly ruleId: string;
  readonly notKnown: NotKnown;
  readonly ends?: never;
  readonly version?: never;
  readonly denomination?: never;
  readonly publisher?: never;
}

/** A-11 at two ends (method F-107), met for any fund whose case has them: its two ends and why, which the figure's doubt says. */
export interface InsideTaxCautiousLabel {
  readonly code: "cautious";
  readonly ruleId: string;
  readonly ends: InsideTaxEndsLabel;
  readonly notKnown?: never;
  readonly version?: never;
  readonly denomination?: never;
  readonly publisher?: never;
}

/**
 * A fund's gap, its report's years or the gap a person entered for a fund they typed, against an index whose version neither its documents
 * nor the person say (method F-92 (d)): read at the net version,
 * the cautious end of the two versions the fund may measure against, where the gross one would charge less. `ruleId`: the rule that makes
 * the version the fund's own statement (ETF-10).
 */
export interface GapVersionCautiousLabel {
  readonly code: "cautious";
  readonly ruleId: string;
  readonly version: "not-said";
  /** Whose gap it is: a record's years, whose documents do not state the version, or the gap a person entered, who did not say it. */
  readonly gap: "years" | "entered";
  readonly notKnown?: never;
  readonly ends?: never;
  readonly denomination?: never;
  readonly publisher?: never;
}

/** The label a run carries where the version of the index a fund's gap is measured against is not said (`GapVersionCautiousLabel`). */
export const gapVersionNotSaid = (gap: GapVersionCautiousLabel["gap"]): GapVersionCautiousLabel => ({ code: "cautious", ruleId: "ETF-10", version: "not-said", gap });

/**
 * A fund's years, or a gap entered, against the net version of an index the person added, or not sure of the version, whose publisher they
 * did not say as MSCI or S&P Dow Jones Indices (method F-133 (e)): charged the dearer of F-133 (d)'s reading and (b)'s at each publisher
 * whose deduction the site reads, at their high ends, where those differ. `ruleId`: the rule that makes a net version's deduction its
 * provider's own (ETF-53).
 */
export interface PublisherCautiousLabel {
  readonly code: "cautious";
  readonly ruleId: string;
  readonly publisher: "not-said";
  readonly notKnown?: never;
  readonly ends?: never;
  readonly version?: never;
  readonly denomination?: never;
}

/** The label a run carries where an added index's publisher is not said and the readings F-133 (e) compares differ (`PublisherCautiousLabel`). */
export const publisherNotSaid: PublisherCautiousLabel = { code: "cautious", ruleId: "ETF-53", publisher: "not-said" };

/**
 * What of the index A-11's parts are (method F-107): the whole index; the part of it the site holds a yield for, its US shares, where they
 * are not the whole (`part`); or an index the person added whose companies' countries are known only by its region (`region`).
 */
export type InsideTaxParts = "whole" | "part" | "region";

/**
 * Why A-11 has two ends (method F-107, "One reading, or two ends"): `region`, the companies of an index the person added are known only by
 * its region, so which of its countries' accepted rates their dividends bear is not known; or what the fund holds does not say what it
 * bears, with no years against a net index to show it: `futures`, a futures fund, since no rule says what dividend tax a futures price
 * holds; `mixed`, a fund of co-equal parts; `way-not-recorded`, a collected fund whose record does not say it; `swap-deduction-unknown`, a swap fund on an index whose net deduction
 * no rule names (an index the person added); or `country-no-row`, a fund that holds the shares whose country is not one F-107 (b) has a
 * row for (a fund the person typed as registered in another country), so which row's accepted rates it bears is not known. And
 * `net-region`: a fund's years against the net version of an index the person added with a region (F-133 (b), (e)), its cost `max(0, s +
 * D)` at the two ends of the publisher's deduction over that region's countries, whose shares are not known; and `swap-region`: a swap
 * fund with no years on an index the person added with a region whose publisher they said (F-133 (a), (e)), bearing that publisher's
 * deduction at its two ends over the region's countries.
 */
export type InsideTaxWhy = "region" | "net-region" | "swap-region" | CautiousWay;

/** Why a fund's A-11 is taken at the cautious end of what the rules allow it, from what it holds (`InsideTaxWhy`). */
export type CautiousWay = "futures" | "mixed" | "way-not-recorded" | "swap-deduction-unknown" | "country-no-row";

/**
 * Where a country refuses a claim that a region's two ends take accepted (method F-107): whether the fund may then bear more than the high
 * end (`above-high`), some cell of the region holding the claim open below a domestic rate (TXF-53) that is above the high end's rate, or
 * whatever the countries refuse, no more than it (`within-high`).
 */
export type RefusedClaim = "above-high" | "within-high";

/**
 * A-11 at its two ends, fractions of the fund a year, why there are two, and what of the index they are on: a region's (`region`) with what
 * a refused claim does to its high end; a fund whose holdings or country do not say what it bears (`CautiousWay`); or, for `net-region`,
 * the fund's tax and gap together by its years (F-133 (b)) at the two ends of the net deduction of an added index's region; or, for
 * `swap-region`, a swap fund's A-11 at the two ends of that deduction (F-133 (a)).
 */
export type InsideTaxEndsLabel = { readonly low: number; readonly high: number; readonly parts: InsideTaxParts } & ({ readonly why: "region"; readonly refused: RefusedClaim } | { readonly why: "net-region" } | { readonly why: "swap-region" } | { readonly why: CautiousWay });

/**
 * What the site does not know of a fund whose tax index is an open reading (F-04), so that it has no reading of its own to apply (D119) and
 * the doubt on its figures says why beside the open law: whether it is a foreign-investment fund, where the documents read do not settle it
 * (`status`); or anything its own documents say, since the site read none (`documents`: a fund the person typed, D44).
 */
export type NotKnown = "status" | "documents";

/** How much a label says, so a rule keeps its strongest one: the site's cautious reading, then a reading, derivation or proxy, over a source's strength. */
export const labelWeight: Readonly<Record<Label["code"], number>> = {
  "secondary-source": 3,
  "institution-source": 2,
  reading: 4,
  derived: 4,
  proxy: 4,
  cautious: 5,
};

/**
 * Every flag code a ledger run can raise (`RunResult.flags`): the method gaps, assumptions, rules and open questions a page must say beside
 * a figure, each of which has a line on the site. A test holds this list to the engine: every code a ledger flags, the blocked exits' gaps
 * and open questions, the reliefs' (`reliefReadings`) and the open readings' (`readingFlag`).
 */
export const RUN_FLAG_CODES: readonly string[] = [
  "A-30", "BANK-35", "G-03", "G-07", "G-09", "G-10", "G-12", "G-13", "G-14", "G-16", "G-20", "G-21", "G-23", "G-27", "G-32",
  "G-34", "G-39", "KGL-OQ15", "PEN-08", "PEN-OQ7", "PF-13", "PF-OQ18", "TXF-21", "TXF-22", "TXF-27", "TXF-OQ10", "TXF-OQ29", "TXF-OQ30", "TXF-OQ34", "TXF-OQ7", "TXG-OQ17", "TXK-06", "TXK-26", "TXK-OQ7",
  "TXP-03", "TXP-11", "TXP-OQ20", "TXS-18", "TXS-OQ24", "TXS-OQ26",
];

/**
 * Every rule a ledger run labels by name as the site's own reading (`RuleBook.label("reading", …)`), so the data check can ask each for the
 * sentence that says why (data-schema §3.1, `reading_he`). A run also labels as a reading the rule of a tax-index case it runs on the
 * site's reading (`RuleBook.taxIndex`, the `openReadings` of kind "tax-index") and an index's net-deduction rule read for a swap fund
 * (`InsideTax.net`, an exposure's `net_deduction_rule`); those come from their own lists. A test holds this list to the ledgers.
 */
export const READING_LABEL_RULES: readonly string[] = ["KH-12", "TXF-08", "TXF-11", "TXH-11", "TXK-07", "TXS-24"];

/**
 * A fund's own document stating a tax term for its own units: its Israeli prospectus annex stating its tax index under the tax ruling given
 * to it (product D84), or its annual report or its manager's prospectus naming it a foreign-investment fund (TXS-14, D119). It is the fund's
 * statement, never a rule: it holds for that fund alone, and no official text of the Tax Authority stands behind it. A run that reads one
 * carries it (`RunResult.statements`), so a page names it as the fund's beside the figures it moves, as a rule the run reads reaches the
 * page by `rules`. One member per term it states, keyed by `term`.
 */
export type FundStatement = TaxIndexStatement | ForeignInvestmentFundStatement;

/**
 * F-04, D84: whether a fund's runs read the tax index its own annex states: only a TASE foreign fund's, whose annex speaks for its units
 * listed in Tel Aviv; the same units bought abroad keep TXF-03. The site's labels say a statement by this same test.
 */
export function readsStatedIndex(kind: Fund["kind"]): boolean {
  return kind === "tase-foreign-fund";
}


/** What every fund statement carries: the document as the fund record holds it, and the date its words were read (ISO). */
interface StatementSource {
  readonly source: ValueObject["source"];
  readonly checked: string;
}

/**
 * The index of the inflationary amount on a sale by an individual (F-04) a fund's annex states: `page` is the PDF page of `source` the
 * words are on, `quote` its words there.
 */
export type TaxIndexStatement = StatementSource & { readonly term: "tax-index"; readonly page: number; readonly quote: string } & (
  /** The main currency's exchange rate (its ISO code), the record's own currency and the exposure's, and so the run's one exchange-rate path (`fx`). */
  | { readonly index: "fx"; readonly currency: string }
  /** The CPI. */
  | { readonly index: "cpi" }
);

/**
 * TXS-14, D119: the fund's own document naming it a foreign-investment fund under the 2003 regulations, with its principal currency (its
 * ISO code), on which the site's reading of TXS OQ26 runs the fund. `source` is the document as the record holds it
 * (`tax_status.foreign_investment_fund`, data-schema §3.5): its address opens at the page (`#page=`), and its title carries the words there.
 */
export interface ForeignInvestmentFundStatement extends StatementSource {
  readonly term: "foreign-investment-fund";
  readonly currency: string;
}

/** Section 8 and B3: whether the run may enter a ranking. */
export type Outcome =
  | { readonly code: "eligible" }
  /**
   * `question`: the open question that stopped the run on `reason`, the readings it allows giving different results (`acrossReadings`);
   * `gap`: the method gap that stopped it, where no reading of the case exists (G-38).
   */
  | { readonly code: "listed-not-ranked"; readonly reason: string; readonly untilMonth?: number; readonly question?: string; readonly gap?: string };

/** State at the end of month m (m = 0 is the start). Balance is the market value before exit costs. */
export interface MonthPoint {
  readonly month: number;
  /** CPI index I_m (F-03). */
  readonly index: number;
  readonly paidIn: number;
  readonly balance: number;
  readonly fees: number;
  /** Cumulative nominal trade, custody, FX and fixed-fee charges up to the month (the provider's own lines, F-63); absent from runs that do not report it. */
  readonly providerFees?: number;
  readonly taxDuring: number;
}

export interface RunResult {
  /** Month of the liquidation (F-09): the horizon, or a later lawful exit (B3), or an earlier fixed date (F-23). */
  readonly exitMonth: number;
  /** V_T, nominal, after exit costs and exit tax. */
  readonly nominal: number;
  /** V_T / I_T (F-06). */
  readonly real: number;
  readonly paidIn: number;
  readonly fees: Readonly<Record<FeeType, number>>;
  readonly taxDuring: number;
  readonly taxAtExit: number;
  readonly series: readonly MonthPoint[];
  /** Named intermediate figures a page or test needs (real gain, withheld, refund, the tax at the full rate). */
  readonly detail: Readonly<Record<string, number>>;
  readonly flags: readonly Flag[];
  readonly labels: readonly Label[];
  readonly outcome: Outcome;
  /** Formulas this run applied, by method ID. */
  readonly formulas: readonly string[];
  /**
   * Every rule the run read, with its strength and dimensions: the dimension checklist derives from it. A rule only looked at (`peek`) is
   * here too, its uses saying it changed nothing.
   */
  readonly rules: readonly UsedRule[];
  /** Every fund statement the run read in place of a rule (D84): absent where it read none. */
  readonly statements?: readonly FundStatement[];
  /** Method G-23's bounds, for a figure built from several runs to test the credit points against itself (§13): absent where it has none. */
  readonly creditPoints?: CreditPoints;
  /**
   * The person's age and income where they changed the result (A-12): the age where it brought in the age-60 brackets (F-42) or a lawful
   * exit at an age (TXH-10); the income where it set those brackets' slice, a surtax (F-43), a deduction (TXI-20, TXH-05). A figure's sheet
   * lists them only then.
   */
  readonly profileUsed: readonly ProfileInput[];
  /**
   * F-91 (securities runs): each fee line's payments carried to the exit at the fund's total return from the month each was paid, nominal at
   * the exit; what the money a line took would have been worth in the fund. The split of a whole-units run by fee line reads it (F-63).
   */
  readonly feesCarried?: Readonly<Record<FeeType, number>>;
  /** F-128, F-91 (a run of an account priced by a deal): each fee of the deal's payments carried the same way, by the fee's index in the deal. */
  readonly feesCarriedBy?: readonly number[];
  /**
   * F-128 (a run of an account priced by a deal): for each fee of the deal with a step, the run months in which a charge of the run fell in
   * all its steps (`DealCharges.reach`), by the fee's index in the deal; what the page marks as the steps the plan reaches.
   */
  readonly dealReach?: readonly (readonly number[])[];
  /**
   * F-109, F-91 (a securities run in whole units): what the cash waiting for a whole unit did against the fund, carried to the exit the same
   * way, nominal at the exit. Each month, the waiting cash times the month's total return of a shekel in the account (`R_m / R_{m−1} − 1`),
   * carried from the month's end to the exit (`R_T / R_m`): above zero where the waiting cash missed a rise, below zero where it missed a fall.
   */
  readonly waitingCarried?: number;
}

/**
 * What a field of a result is to the comparison of readings (method §13, `sameResult`): an `output`, compared number for number; the
 * `value`, the one output that says what the result leaves the holder, which a cautious reading reads to take the reading that leaves less
 * (`SplitPolicy`), compared as an output; its `trail`, what the run read and raised (flags, labels, rules, formulas); or its `working`, a
 * figure the run computes on the way to an output and shows nowhere, which can differ by reading while every output agrees.
 */
export type FieldRole = "output" | "value" | "trail" | "working";

/**
 * Every field of a result type `R` with its role: the type names each key of `R`, so a field added to a result does not compile until it is
 * declared; the comparison compares a field unless it is declared trail or working.
 */
export type ResultFields<R> = { readonly [K in keyof Required<R>]: FieldRole };

/** The fields of every run's result (`RunResult`). */
export const RUN_RESULT_FIELDS: ResultFields<RunResult> = {
  exitMonth: "output",
  nominal: "output",
  // V_T / I_T: what is left after the exit tax, in today's shekels (F-06)
  real: "value",
  paidIn: "output",
  fees: "output",
  taxDuring: "output",
  taxAtExit: "output",
  series: "output",
  detail: "output",
  outcome: "output",
  feesCarried: "output",
  feesCarriedBy: "output",
  dealReach: "output",
  waitingCarried: "output",
  flags: "trail",
  labels: "trail",
  formulas: "trail",
  rules: "trail",
  statements: "trail",
  creditPoints: "trail",
  profileUsed: "trail",
};

export function emptyFees(): Readonly<Record<FeeType, number>> {
  return { deposit: 0, balance: 0, direct: 0, trade: 0, spread: 0, custody: 0, fixed: 0, account: 0, fund: 0, fx: 0, manager: 0 };
}
