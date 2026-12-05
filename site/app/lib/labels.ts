// The label system of "השקעה במדד" (spec §3, facts 10.1): each label has an id, an icon, a tone and two or three words, and
// is computed from records, never typed per row. The words and explanations are in copy.ts (`invest.labels`). A label states
// a sourced fact or an open rule; it never praises. A label shows on every row it is true of, even when every row has it
// ; its colour is its family's (the kit's LabelChip).
import type { FundRecord, RuleRecord } from "@finance-tool/schema";
import { INSIDE_TAX_ROWS, VERSION_MIN_YEARS, comparedGapOf, coversIndex, dividendsOf, netReadingDearer, partsScope, fundCountryOf, insideTaxCaseOf, insideTaxEnds, placeBearsNothing, readsStatedIndex, saleOnlyRulingOf, taxIndexStatementOf, usDividendsOf, type CompanyCountry, type ComparedGap, type FundCountry, type InsideTax, type InsideTaxCase, type InsideTaxEnds, type InsideTaxWhy, type NotCounted, type RateOf, type TaxIndexStatement } from "@finance-tool/engine";
import { currencyWord, invest as c } from "../copy";
import { sourceHref } from "./sources";
import type { IndexRef, OptionId, ProviderInfo } from "./invest";
import { assertNever, isShekel } from "@finance-tool/schema";
import { dividendsOfTyped, typedDividendTax, type BearsNothing, type TypedDividendTax } from "./index-region";
import { isCustomFund } from "./custom-entries";
import type { LeftOut } from "./value";

/** The engine's fund kind for an option's funds (F-04). */
const OPTION_KIND = { "il-tracking": "israeli-fund", "il-etf": "israeli-fund", "tase-foreign": "tase-foreign-fund", abroad: "foreign-fund" } as const satisfies Record<OptionId, string>;

export type LabelTone = "neutral" | "caution" | "open";
/** What each icon draws: each says what its label is about, and labels about different things never share one.
 *  "sign" is the currency's own sign, chosen by the label's currency (`signOf`). */
export type LabelIconKey =
  | "home" | "landmark" | "globe"
  | "pulse" | "calendarClock"
  | "box" | "swap" | "fileClock" | "fileCheck" | "blend"
  | "dollar" | "euro" | "pound" | "yen" | "franc" | "currency" | "shield"
  | "trendUpDown" | "badgePercent" | "percent" | "lock" | "gavel"
  | "piggy" | "handCoins"
  | "filePen" | "receipt" | "scroll" | "eyeOff" | "fileSignature"
  | "megaphone" | "building" | "coins" | "scale" | "userPlus" | "unlink" | "chartLine";
type IconDef = LabelIconKey | "sign";

/**
 * The parts of a fund's kind, where it is held and how it trades (F-04): never a chip of their own. Together they make the one type tag of
 * an option (parts.tsx `OptionTag`), whose sheet says both, and their words tell apart two funds a list would show under one name.
 */
type OptionPartId = "held-il" | "held-tase-foreign" | "held-abroad" | "trade-etf" | "trade-tracking";

type LabelId =
  | OptionPartId
  | "follow-physical"
  | "follow-swap"
  | "follow-futures"
  | "follow-mixed"
  | "index-version-read"
  | "currency"
  | "hedged"
  | "hedged-many"
  | "hedged-into"
  | "currency-many"
  | "currency-foreign"
  | "currency-bought"
  | "currency-follows-index"
  | "currency-own"
  | "tax-currency"
  | "tax-currency-unknown"
  | "tax-fund-dividend"
  | "tax-fund-dividend-claim-open"
  | "tax-fund-dividend-left-out"
  | "tax-fund-dividend-part"
  | "tax-fund-dividend-swap"
  | "tax-fund-dividend-us-keeps"
  | "tax-fund-dividend-need-yield"
  | "tax-fund-dividend-need-place"
  | "tax-fund-dividend-need-index"
  | "tax-fund-dividend-israel"
  | "tax-fund-dividend-place"
  | "tax-fund-dividend-years"
  | "tax-fund-dividend-swap-years"
  | "tax-fund-dividend-synthetic-years"
  | "tax-fund-dividend-entered"
  | "tax-fund-dividend-swap-entered"
  | "tax-fund-dividend-synthetic-entered"
  | "tax-fund-dividend-net-entered"
  | "tax-fund-dividend-gap"
  | "tax-fund-dividend-gap-read"
  | "tax-fund-dividend-gap-entered"
  | "tax-fund-dividend-net"
  | "tax-fund-dividend-net-reading"
  | "tax-fund-dividend-net-reading-gross"
  | "tax-fund-dividend-net-reading-unsure"
  | "tax-fund-dividend-range"
  | "tax-fund-dividend-us-fund"
  | "tax-fund-dividend-il-fund"
  | "tax-distribution"
  | "tax-on-sale-ruling"
  | "tax-index-currency"
  | "tax-index-cpi"
  | "pays-accumulating"
  | "pays-distributing"
  | "ask-self-report"
  | "ask-tax-service"
  | "ask-estate"
  | "risk-unsupervised"
  | "ask-w8";

/** A label made only from a fund's own statement about its units (product D84, `statementLabel`), never from an id. */
type StatementLabelId = "tax-index-currency" | "tax-index-cpi";
/** A label made from its id (`label`), resting on rules. */
export type RuleLabelId = Exclude<LabelId, StatementLabelId>;
/**
 * A label on what the line a fund is bought on prices (F-65, `listingLabel`), never made by `label`: its words name the currency it is
 * bought in and its index's, and say that the line's price stays near the unit's value, the site's assumption for every fund; for one
 * registered where UCITS ETFs are, also what ETF-129 does say, a market maker on at least one regulated market or multilateral trading
 * facility, for one class at least.
 */
const LISTING_LABELS = ["currency-follows-index", "currency-own"] as const satisfies readonly RuleLabelId[];
type ListingLabelId = (typeof LISTING_LABELS)[number];
const isListing = (id: RuleLabelId): id is ListingLabelId => (LISTING_LABELS as readonly RuleLabelId[]).includes(id);

/** The labels that say a fund neutralises its index's currency, each of a different case (F-04, F-65): the hedge's chip wherever it is shown. */
const HEDGE_LABELS = ["hedged", "hedged-many", "hedged-into"] as const satisfies readonly RuleLabelId[];
export const isHedgeLabel = (id: string): boolean => (HEDGE_LABELS as readonly string[]).includes(id);

/**
 * Whether a fund is registered where UCITS ETFs are, Ireland or Luxembourg, so it may be one, and ETF-129's rule (Irish and EU rules: one
 * class at least traded on a regulated market or a multilateral trading facility, with a market maker that acts so its price there does
 * not stray far from the NAV) may be its own. It promises nothing of the line the fund is
 * bought on, and a fund the person typed may be no UCITS, so a label says it as what the rule says of a UCITS, never of this fund.
 */
export const ucitsDomicile = (domicile: string): boolean => domicile === "IE" || domicile === "LU";

/**
 * What of its index a counted case's parts are, for a label that speaks of the net index (the engine's `partsScope`, a region's countries
 * being all of an added index): all of it, or a part, outside which what the net index deducts is not counted.
 */
type LabelScope = "whole" | "part";

/**
 * `ofNetIndex`: the label speaks of the fund's net index, so it is chosen only for a case that reads that index's own rule for what its
 * net version deducts (F-133, the exposure's `net_deduction_rule`), and rests on that rule beside its `rules`. Its words, and its tone where
 * it gives one per scope, are by what of the index the case's parts are (`LabelScope`).
 * `ofRows`: the label speaks of the rows of F-107 (b) the fund's case reads, so it rests on those rows' rules over the index's countries
 * (`heldRowRules`) before its own `rules` (`rowsLabel`).
 */
type LabelDef = { icon: IconDef; rules: string[] } & (
  | { tone: LabelTone; ofNetIndex?: never; ofRows?: true; say?: LabelSay }
  | { tone: LabelTone | Record<LabelScope, LabelTone>; ofNetIndex: true; ofRows?: never; say?: LabelSay | Record<LabelScope, LabelSay> }
);

/**
 * Where the index page's receipt says a label of its fund (design.md, "Say a catch only where it earns it"): as a chip (the default); on
 * the fund's charges, as what that figure leaves out (`Label.cost`, its words), where the label is a catch on the fund's cost; or not on the
 * receipt, where it is how the site counts the fund's own tax the same way whichever account holds it, and changes no choice.
 */
type LabelSay = "chip" | "fund-cost" | "none";

/** A label that is a chip of its own: every label resting on rules but the parts of a fund's kind (`OptionPartId`). */
export type ChipLabelId = Exclude<RuleLabelId, OptionPartId>;

/** The parts of a fund's kind (`OptionPartId`), each with its family, which picks the type tag's colour. Structure only: the words are in copy.ts. */
const optionPartDefs: Record<OptionPartId, { icon: LabelIconKey; rules: string[]; family: "held" | "trade" }> = {
  "held-il": { icon: "home", rules: ["ETF-31", "ETF-11"], family: "held" },
  "held-tase-foreign": { icon: "landmark", rules: ["ETF-31", "ETF-24"], family: "held" },
  "held-abroad": { icon: "globe", rules: ["ETF-24"], family: "held" },
  "trade-etf": { icon: "pulse", rules: ["ETF-04"], family: "trade" },
  "trade-tracking": { icon: "calendarClock", rules: ["ETF-04", "MF-09"], family: "trade" },
};

/** Structure only: the words are in copy.ts. */
export const labelDefs: Record<ChipLabelId, LabelDef> = {
  "follow-physical": { icon: "box", tone: "neutral", rules: ["ETF-11"] },
  "follow-swap": { icon: "swap", tone: "neutral", rules: ["ETF-51", "ETF-11", "ETF-53"] },
  "follow-futures": { icon: "fileClock", tone: "neutral", rules: ["ETF-11"] },
  "follow-mixed": { icon: "blend", tone: "neutral", rules: ["ETF-11", "ETF-53"] },
  // F-92 (e): its rule is the index provider's on its versions, which a gross reading rests on, and its document the fund it was set beside;
  // made with the reading (`versionReadLabel`)
  "index-version-read": { icon: "chartLine", tone: "caution", rules: [] },
  currency: { icon: "sign", tone: "neutral", rules: ["ETF-12"] },
  hedged: { icon: "shield", tone: "neutral", rules: ["ETF-12", "ETF-10", "ETF-75"] },
  "hedged-many": { icon: "shield", tone: "neutral", rules: ["ETF-12", "ETF-10", "ETF-75"] },
  // F-65: a class that neutralises its index's currency into its own (ETF-109 for an Irish UCITS, which `hedgedIntoLabel` adds where its
  // words say it, else the site's assumption); its tax index is open between the two (TXF-63, TXF-03)
  "hedged-into": { icon: "shield", tone: "caution", rules: ["TXF-63", "TXF-03"] },
  "currency-many": { icon: "sign", tone: "neutral", rules: ["ETF-12"] },
  "currency-foreign": { icon: "currency", tone: "neutral", rules: ["ETF-12"] },
  "currency-bought": { icon: "sign", tone: "neutral", rules: ["TXF-03"] },
  // F-65: a class of one fund in another currency than its index's (ETF-28), its line priced near the unit's value (the site's assumption;
  // ETF-129, which `listingLabel` adds where the fund may be a UCITS, says what that rule does), so it moves with its index's; its tax index
  // is open between the two (TXF-03)
  "currency-follows-index": { icon: "coins", tone: "caution", rules: ["ETF-28", "TXF-03"] },
  // F-65: on an index in shekels the unit's shekel value follows the index (the site's assumption, ETF-129 as above), which the run, moving
  // it with the fund's own currency, holds only while that currency stands still
  "currency-own": { icon: "unlink", tone: "caution", rules: ["ETF-28"] },
  "tax-currency": { icon: "trendUpDown", tone: "neutral", rules: ["TXS-09", "TXS-14"] },
  "tax-currency-unknown": { icon: "scale", tone: "open", rules: ["TXS-14"] },
  "tax-fund-dividend": { icon: "badgePercent", tone: "neutral", rules: ["TXF-16", "TXF-53"] },
  // a 0 the run counts on the reading that the fund's claim is accepted (France's for an Irish, a Luxembourg or an Israeli fund): the rows'
  // rules hold the claim open, the company country's own rate is what the fund bears where it is refused (TXF-53), and a tax the fund bears
  // is no foreign tax credited in Israel (TXF-16)
  "tax-fund-dividend-claim-open": { icon: "badgePercent", tone: "neutral", rules: ["TXF-16", "TXF-53"], ofRows: true },
  "tax-fund-dividend-left-out": { icon: "badgePercent", tone: "open", rules: ["TXF-16"] },
  "tax-fund-dividend-part": { icon: "badgePercent", tone: "open", rules: ["TXF-16", "TXF-54", "TXF-53"] },
  // on part of the index, what the net index deducts outside it is not counted against the years (F-133 (b)); on the whole, nothing is left out.
  // The years and gap labels name no company, so they rest on general rules alone (D30): a gap is the fund's return less its index's
  // (ETF-08), and a tax the fund bears is its own cost (TXF-16), so in that return; what the net version deducts is the index's own rule,
  // which `ofNetIndex` adds
  "tax-fund-dividend-years": { icon: "badgePercent", tone: { part: "open", whole: "neutral" }, rules: ["ETF-08", "TXF-16"], ofNetIndex: true, say: { part: "fund-cost", whole: "none" } },
  "tax-fund-dividend-swap-years": { icon: "badgePercent", tone: { part: "open", whole: "neutral" }, rules: ["ETF-53", "TXS-41"], ofNetIndex: true, say: { part: "fund-cost", whole: "none" } },
  // a futures or mixed fund's years against the net index: no rule says what dividend tax a futures price holds, and its years carry it
  "tax-fund-dividend-synthetic-years": { icon: "badgePercent", tone: { part: "open", whole: "neutral" }, rules: ["ETF-08", "ETF-11"], ofNetIndex: true, say: { part: "fund-cost", whole: "none" } },
  // F-92 (a): a typed fund's gap the person entered against the net index stands where a record's years would
  "tax-fund-dividend-entered": { icon: "badgePercent", tone: { part: "open", whole: "neutral" }, rules: ["ETF-08", "TXF-16"], ofNetIndex: true, say: { part: "fund-cost", whole: "none" } },
  "tax-fund-dividend-swap-entered": { icon: "badgePercent", tone: { part: "open", whole: "neutral" }, rules: ["ETF-53", "TXS-41"], ofNetIndex: true, say: { part: "fund-cost", whole: "none" } },
  // a typed futures or mixed fund's gap against the net index: no rule says what dividend tax a futures price holds, and its gap carries it
  "tax-fund-dividend-synthetic-entered": { icon: "badgePercent", tone: { part: "open", whole: "neutral" }, rules: ["ETF-08", "ETF-11"], ofNetIndex: true, say: { part: "fund-cost", whole: "none" } },
  // a typed swap fund with no gap whose net index is the person's answer (F-133 (a)), where a collected fund's own document would stand
  "tax-fund-dividend-net-entered": { icon: "badgePercent", tone: "neutral", rules: ["ETF-65", "TXF-58", "TXS-41"], ofNetIndex: true },
  "tax-fund-dividend-gap": { icon: "badgePercent", tone: "neutral", rules: ["ETF-44", "TXF-57"], say: "none" },
  // a collected fund's years read as against the gross version from its printed returns (F-92 (e)): its tax is in its gap (F-133 (c))
  "tax-fund-dividend-gap-read": { icon: "badgePercent", tone: "neutral", rules: ["ETF-08", "TXF-16"], say: "none" },
  // a typed fund's gap the person said is against the gross version, on any index: the fund's tax is in it (F-92 (d), F-133 (c))
  "tax-fund-dividend-gap-entered": { icon: "badgePercent", tone: "neutral", rules: ["ETF-08", "TXF-16"], say: "none" },
  "tax-fund-dividend-net": { icon: "badgePercent", tone: "neutral", rules: ["ETF-65", "TXF-58", "TXS-41"], ofNetIndex: true },
  "tax-fund-dividend-net-reading": { icon: "badgePercent", tone: "caution", rules: ["ETF-65", "TXF-58", "TXS-41"], ofNetIndex: true },
  // a typed swap fund with no gap, read as paying the net index although the person said it measures itself against the gross one, or did
  // not say (F-133 (a)): what its swap pays is set by its terms (TXS-41)
  "tax-fund-dividend-net-reading-gross": { icon: "badgePercent", tone: "caution", rules: ["TXS-41", "ETF-65", "TXF-58"], ofNetIndex: true },
  "tax-fund-dividend-net-reading-unsure": { icon: "badgePercent", tone: "caution", rules: ["ETF-65", "TXF-58", "TXS-41"], ofNetIndex: true },
  "tax-fund-dividend-range": { icon: "badgePercent", tone: "caution", rules: ["TXF-53", "TXF-54", "TXF-57"] },
  "tax-fund-dividend-swap": { icon: "badgePercent", tone: "open", rules: ["TXS-41", "TXF-58"] },
  "tax-fund-dividend-us-keeps": { icon: "badgePercent", tone: "open", rules: ["TXF-50", "TXF-56"] },
  // what an added index lacks, the person can give in its form: caution, not open
  "tax-fund-dividend-need-yield": { icon: "badgePercent", tone: "caution", rules: ["TXF-16"] },
  "tax-fund-dividend-need-place": { icon: "badgePercent", tone: "caution", rules: ["TXF-16", "TXF-53"] },
  "tax-fund-dividend-need-index": { icon: "badgePercent", tone: "caution", rules: ["TXF-16", "TXF-53"] },
  "tax-fund-dividend-israel": { icon: "badgePercent", tone: "open", rules: ["TXF-53", "TXF-57"] },
  "tax-fund-dividend-place": { icon: "badgePercent", tone: "open", rules: ["TXF-53"] },
  "tax-fund-dividend-us-fund": { icon: "badgePercent", tone: "open", rules: ["TXF-56", "TXF-53", "TXF-16"] },
  "tax-fund-dividend-il-fund": { icon: "badgePercent", tone: "open", rules: ["TXF-57", "TXF-53", "TXF-16"] },
  // the receipt's tax line names the tax on each distribution
  "tax-distribution": { icon: "percent", tone: "neutral", rules: ["TXF-08", "TXS-10"], say: "none" },
  "tax-on-sale-ruling": { icon: "gavel", tone: "neutral", rules: ["TXF-11"] },
  "pays-accumulating": { icon: "piggy", tone: "neutral", rules: ["MF-49"] },
  "pays-distributing": { icon: "handCoins", tone: "neutral", rules: ["MF-49"] },
  "ask-self-report": { icon: "filePen", tone: "caution", rules: ["TXF-22", "TXF-29"] },
  "ask-tax-service": { icon: "receipt", tone: "caution", rules: ["BRK-36", "TXF-22"] },
  "ask-estate": { icon: "scroll", tone: "caution", rules: ["TXF-27"] },
  "risk-unsupervised": { icon: "eyeOff", tone: "caution", rules: ["BRK-06", "ETF-24"] },
  "ask-w8": { icon: "fileSignature", tone: "neutral", rules: ["TXF-12", "TXF-13", "TXF-18", "TXF-19"] },
};

/** A currency's own sign for its label; a currency without one in the set, or none known, takes the general currency sign. */
const signOf = (code: string | undefined): LabelIconKey =>
  ({ USD: "dollar", EUR: "euro", GBP: "pound", JPY: "yen", CHF: "franc" } as Record<string, LabelIconKey>)[code ?? ""] ?? "currency";

/** A bank deposit's kind (`variant` in its record), labelled on the bank page (lib/deposit-kind.ts); not one of the index page's labels. */
export type DepositLabelId = "deposit-campaign" | "deposit-closed-system" | "deposit-new-customers" | "deposit-interest-during-term" | "deposit-best-of";

/** What a label rests on: rules, with a document beside them where one is, or a fund's own statement, which is never a rule. */
type LabelRests = RuleRests | { statement: TaxIndexStatement };

/** The rules whose cards a label's sheet opens. */
interface RuleRests {
  rules: string[];
  /** A document the label rests on, shown under its rules: the ruling a fund's annex reports (TXF-11), a bank's table of rates for a deposit's kind. */
  doc?: { href: string; title: string };
  /** The words before that document, where it is not the fund's ("מסמך הקרן"): a bank's own table of rates for a deposit's kind. */
  docLead?: string;
}

export interface Label {
  id: LabelId | DepositLabelId;
  text: string;
  explain: string;
  icon: LabelIconKey;
  tone: LabelTone;
  /** The label's family, which picks its chip's colour. */
  family: keyof typeof c.labelFamilies | "deposit";
  rests: LabelRests;
  /** Where the index page's receipt says it (`LabelSay`); a chip where absent. */
  say?: LabelSay;
  /** Where it is said on the fund's charges: what that figure leaves out, its money first (`SiteValue.leftOut`). */
  cost?: LeftOut;
}

/** A label that rests on rules: every label but one made from a fund's statement. */
export type RuleLabel = Label & { rests: RuleRests };

const familyOf: Record<ChipLabelId, Label["family"]> = {
  "follow-physical": "follow",
  "follow-swap": "follow",
  "follow-futures": "follow",
  "follow-mixed": "follow",
  "index-version-read": "follow",
  currency: "currency",
  hedged: "currency",
  "hedged-many": "currency",
  "hedged-into": "currency",
  "currency-many": "currency",
  "currency-foreign": "currency",
  "currency-bought": "currency",
  "currency-follows-index": "currency",
  "currency-own": "currency",
  "tax-currency": "tax",
  "tax-currency-unknown": "tax",
  "tax-fund-dividend": "tax",
  "tax-fund-dividend-claim-open": "tax",
  "tax-fund-dividend-left-out": "tax",
  "tax-fund-dividend-part": "tax",
  "tax-fund-dividend-swap": "tax",
  "tax-fund-dividend-us-keeps": "tax",
  "tax-fund-dividend-need-yield": "tax",
  "tax-fund-dividend-need-place": "tax",
  "tax-fund-dividend-need-index": "tax",
  "tax-fund-dividend-israel": "tax",
  "tax-fund-dividend-place": "tax",
  "tax-fund-dividend-years": "tax",
  "tax-fund-dividend-swap-years": "tax",
  "tax-fund-dividend-synthetic-years": "tax",
  "tax-fund-dividend-entered": "tax",
  "tax-fund-dividend-swap-entered": "tax",
  "tax-fund-dividend-synthetic-entered": "tax",
  "tax-fund-dividend-net-entered": "tax",
  "tax-fund-dividend-gap": "tax",
  "tax-fund-dividend-gap-read": "tax",
  "tax-fund-dividend-gap-entered": "tax",
  "tax-fund-dividend-net": "tax",
  "tax-fund-dividend-net-reading": "tax",
  "tax-fund-dividend-net-reading-gross": "tax",
  "tax-fund-dividend-net-reading-unsure": "tax",
  "tax-fund-dividend-range": "tax",
  "tax-fund-dividend-us-fund": "tax",
  "tax-fund-dividend-il-fund": "tax",
  "tax-distribution": "tax",
  "tax-on-sale-ruling": "tax",
  "pays-accumulating": "payout",
  "pays-distributing": "payout",
  "ask-self-report": "asks",
  "ask-tax-service": "asks",
  "ask-estate": "asks",
  "risk-unsupervised": "asks",
  "ask-w8": "tax",
};

/**
 * A label resting on rules, from its id; `arg` is the currency a currency label names ("חשיפה לדולר"). A label of the net index:
 * `netIndexLabel`; one on what a fund's line prices: `listingLabel`.
 */
export function label(id: Exclude<ChipLabelId, ListingLabelId | "hedged-into">, arg?: string): RuleLabel {
  const def = labelDefs[id];
  if (def.ofNetIndex) throw new Error(`label ${id} speaks of the net index: it is made with its scope and the index's net rule (netIndexLabel)`);
  if (def.ofRows) throw new Error(`label ${id} speaks of the rows of F-107 (b) its case reads: it is made with them (rowsLabel)`);
  if (id === "index-version-read") throw new Error("label index-version-read says a version read from a fund's printed returns: it is made with the reading (versionReadLabel)");
  const words = c.labels[id] as { text: string | ((ccy: string) => string); explain: string | ((ccy: string) => string) };
  const say = (w: string | ((ccy: string) => string)) => (typeof w === "function" ? w(currencyWord(arg ?? "USD")) : w);
  return { id, text: say(words.text), explain: say(words.explain), icon: def.icon === "sign" ? signOf(arg ?? "USD") : def.icon, tone: def.tone, family: familyOf[id], rests: { rules: def.rules }, ...(def.say ? { say: def.say } : {}) };
}

/**
 * F-65: what a hedged class moving with its fund's assets as far as the hedge succeeds rests on: ETF-109, for an Irish UCITS, on a collected
 * Irish fund (`irish`); on an Irish fund the person typed, which may be no UCITS, ETF-109 said of a UCITS and the site's assumption otherwise
 * (`irish-if-ucits`, as `ucitsDomicile`'s label says ETF-129); on any other fund the site's assumption (`assumed`).
 */
export type HedgeClassRule = keyof (typeof c.labels)["hedged-into"]["moves"];
const hedgeClassRuleOf = (rec: Pick<FundRecord, "id" | "domicile">): HedgeClassRule => (rec.domicile !== "IE" ? "assumed" : isCustomFund(rec) ? "irish-if-ucits" : "irish");

/**
 * F-65: a hedged class in another currency than its index's (`hedged-into`): `own` the currency it is bought in. That the class is bought in its own currency is the site's assumption for
 * every fund; that it is expected to move with its assets as far as the hedge succeeds rests on `rule` (`HedgeClassRule`), the label citing
 * ETF-109 where its words say what that rule says.
 */
export function hedgedIntoLabel(own: string, rule: HedgeClassRule): RuleLabel {
  const id = "hedged-into";
  const def = labelDefs[id];
  if (def.ofNetIndex) throw new Error(`label ${id} names a class's currency, not the net index`);
  const w = c.labels[id];
  const moves = w.moves[rule];
  const explain = w.explain(currencyWord(own), moves);
  const cites = ({ irish: true, "irish-if-ucits": true, assumed: false } satisfies Record<HedgeClassRule, boolean>)[rule];
  return { id, text: w.text, explain, icon: def.icon === "sign" ? signOf(own) : def.icon, tone: def.tone, family: familyOf[id], rests: { rules: cites ? ["ETF-109", ...def.rules] : def.rules }, ...(def.say ? { say: def.say } : {}) };
}

/**
 * A label on what the line a fund is bought on prices (F-65): a fund bought in another currency than its index's (`currency-follows-index`,
 * `own` the currency it is bought in, `index` its index's, ISO codes), or one in a foreign currency on an index in shekels (`currency-own`,
 * `own` null where the person did not say it, the run standing another in, so the words name none). The line's price staying near the
 * unit's value is the site's assumption for every fund; `ucits` (`ucitsDomicile`): the words add what ETF-129 says of a UCITS, which the
 * label then cites.
 */
export function listingLabel(id: ListingLabelId, own: string | null, index: string, ucits: boolean): RuleLabel {
  const def = labelDefs[id];
  if (def.ofNetIndex) throw new Error(`label ${id} names a line's currency, not the net index`);
  const withRule = ucits && own !== null;
  const rules = withRule ? [...def.rules, "ETF-129"] : def.rules;
  const words = ((): { text: string; explain: string } => {
    switch (id) {
      case "currency-follows-index": {
        if (own === null) throw new Error("label currency-follows-index names the currency a fund is bought in, which a fund that follows its index's names");
        const w = c.labels[id];
        return { text: w.text(currencyWord(own)), explain: w.explain(currencyWord(own), currencyWord(index), withRule) };
      }
      case "currency-own": {
        const w = c.labels[id];
        return own === null ? { text: w.notSaid.text, explain: w.notSaid.explain } : { text: w.text, explain: w.explain(currencyWord(own), withRule) };
      }
      default:
        return assertNever(id);
    }
  })();
  return { id, ...words, icon: def.icon === "sign" ? signOf(own ?? undefined) : def.icon, tone: def.tone, family: familyOf[id], rests: { rules }, ...(def.say ? { say: def.say } : {}) };
}

/**
 * A label that speaks of the fund's net index (`ofNetIndex`): its words and tone for what of the index the case's parts are, resting on
 * the index's own rule for its net deduction (F-133) before its own rules. `netRule` null only for the kit's gallery, which shows the label
 * with no index.
 */
function netIndexLabel(id: ChipLabelId, scope: LabelScope, netRule: string | null): RuleLabel {
  const def = labelDefs[id];
  if (!def.ofNetIndex) throw new Error(`label ${id} does not speak of the net index`);
  const words = c.labels[id] as { text: string; explain: Record<LabelScope, string>; cost?: Partial<Record<LabelScope, Omit<LeftOut, "id">>> };
  const tone = typeof def.tone === "string" ? def.tone : def.tone[scope];
  const said = def.say === undefined || typeof def.say === "string" ? def.say : def.say[scope];
  const cost = said === "fund-cost" ? words.cost?.[scope] : undefined;
  if (said === "fund-cost" && !cost) throw new Error(`label ${id} is said on the fund's charges for ${scope}, and copy.ts gives it no words there (labels.${id}.cost)`);
  return { id, text: words.text, explain: words.explain[scope], icon: def.icon === "sign" ? signOf(undefined) : def.icon, tone, family: familyOf[id], rests: { rules: netRule ? [netRule, ...def.rules] : def.rules }, ...(said ? { say: said } : {}), ...(cost ? { cost: { id: `label:${id}`, ...cost } } : {}) };
}

/**
 * A label that speaks of the rows of F-107 (b) a fund's case reads (`ofRows`): resting on each row's rules over the index's countries
 * (`heldRowRules`), then its own. With no rows (the kit's gallery, which shows the label with no fund), on its own rules alone.
 */
function rowsLabel(id: ChipLabelId, rows: readonly FundCountry[], countries: readonly CompanyCountry[]): RuleLabel {
  const def = labelDefs[id];
  if (!def.ofRows) throw new Error(`label ${id} does not speak of the rows of F-107 (b)`);
  const words = c.labels[id] as { text: string; explain: string };
  const rules = [...new Set([...rows.flatMap((r) => heldRowRules(r, countries)), ...def.rules])];
  return { id, text: words.text, explain: words.explain, icon: def.icon as LabelIconKey, tone: def.tone, family: familyOf[id], rests: { rules }, ...(def.say ? { say: def.say } : {}) };
}

/**
 * F-92 (e): the label of an index version read from the fund's printed index returns (`benchmark.read`), not the fund's statement: its
 * words say which version and how many years, a gross reading naming the index provider whose rule on its versions it rests on (D30);
 * it opens that rule and the document of the fund its returns were set beside. Null for a record whose version was not read.
 */
export function versionReadLabel(rec: FundRecord, rules: readonly Pick<RuleRecord, "id" | "scope_institutions">[]): RuleLabel | null {
  const read = rec.tracking_record?.benchmark.read;
  if (!read) return null;
  const cited = read.rule_ids;
  const provider = cited.length > 0 ? cited.flatMap((id) => rules.find((r) => r.id === id)?.scope_institutions?.map((x) => x.name_he) ?? []).join(", ") || null : null;
  if (cited.length > 0 && !provider) throw new Error(`F-92 (e): ${rec.id}'s gross reading rests on ${cited.join(", ")}, whose record names no index provider (D30)`);
  return withDoc(versionReadWords(read.dividends, read.years, provider, cited), { href: sourceHref({ url: read.source.url, ...(read.page ? { page: read.page } : {}) }), title: read.source.title });
}

/** The words of a version read (F-92 (e)), resting on the rules given: `versionReadLabel`'s, and the kit gallery's example. */
function versionReadWords(version: "net" | "gross", years: number, provider: string | null, rules: readonly string[]): RuleLabel {
  const def = labelDefs["index-version-read"];
  const words = c.labels["index-version-read"];
  return { id: "index-version-read", text: words.text, explain: words.explain(version, years, provider), icon: def.icon as LabelIconKey, tone: def.tone as LabelTone, family: familyOf["index-version-read"], rests: { rules: [...rules] } };
}

/**
 * The only way to a label resting on a fund's own statement (D84): its words from the statement, and the statement itself. Only a stated
 * tax index makes one: a document naming the fund a foreign-investment fund is said in its figures' sheets, and no chip says it (D119).
 */
function statementLabel(st: TaxIndexStatement): Label {
  return { id: st.index === "fx" ? "tax-index-currency" : "tax-index-cpi", ...c.statementLabels["tax-index"](st), icon: "fileCheck", tone: "neutral", family: "tax", rests: { statement: st } };
}



/** A part of a fund's kind (`OptionPartId`), from its id. */
function optionPart(id: OptionPartId): RuleLabel {
  const def = optionPartDefs[id];
  const words = c.labels[id];
  return { id, text: words.text, explain: words.explain, icon: def.icon, tone: "neutral", family: def.family, rests: { rules: def.rules } };
}

/** What holds for every fund of a kind (said once, by its type tag): where it is held and how it trades. */
export function optionLabels(option: OptionId): RuleLabel[] {
  switch (option) {
    case "il-tracking":
      return [optionPart("held-il"), optionPart("trade-tracking")];
    case "il-etf":
      return [optionPart("held-il"), optionPart("trade-etf")];
    case "tase-foreign":
      return [optionPart("held-tase-foreign"), optionPart("trade-etf")];
    case "abroad":
      return [optionPart("held-abroad")];
    default:
      return assertNever(option);
  }
}

/**
 * What differs between the funds of an option, from the record; `rate` reads the rule files' rates, which say whether the tax inside the fund is borne at all and at one end or two (F-107).
 * `rules`, where given, name the index provider of a version read from the fund's printed returns (`versionReadLabel`); without them that
 * label is left out, for a caller that keeps only other labels.
 */
export function fundLabels(rec: FundRecord, index: IndexRef, option: OptionId, rate: RateOf, rules?: readonly Pick<RuleRecord, "id" | "scope_institutions">[]): Label[] {
  const out: Label[] = [];
  const method = rec.replication?.method;
  if (method) out.push(label(method === "physical" ? "follow-physical" : method === "swap" ? "follow-swap" : method === "futures" ? "follow-futures" : "follow-mixed"));
  // the version of its index read from its printed returns (F-92 (e)), where the caller gives the rules that name the index provider
  const versionRead = rules ? versionReadLabel(rec, rules) : null;
  if (versionRead) out.push(versionRead);
  // what it does with dividends and interest: the label says it; the tax that follows is a label of its own
  if (rec.distribution_policy === "accumulating") out.push(label("pays-accumulating"));
  else if (rec.distribution_policy === "distributing") out.push(label("pays-distributing"));
  const indexCurrency = index.exposure?.currency;
  // an index priced in several currencies (ETF-48): a hedge removes only its own currency, and the unhedged fund carries them all
  const many = index.exposure?.other_currencies === true;
  // a class in a foreign currency other than its index's that neutralises the index's currency into its own moves with its own (F-65)
  if (rec.hedged === true && indexCurrency && !isShekel(indexCurrency) && !isShekel(rec.currency) && rec.currency !== indexCurrency) out.push(hedgedIntoLabel(rec.currency, hedgeClassRuleOf(rec)));
  else if (rec.hedged === true) out.push(label(many ? "hedged-many" : "hedged", indexCurrency && !isShekel(indexCurrency) ? indexCurrency : index.custom ? c.indexCurrency : undefined));
  else if (indexCurrency && !isShekel(indexCurrency)) out.push(label(many ? "currency-many" : "currency", indexCurrency));
  // an index the person added: the site does not know its currency. The run moves the fund with the foreign currency the person said it
  // is bought in (invest.ts `exposureOf`), on the site's reading, and the label says that is the currency it is bought in, not the index's;
  // where they said none, the label names none
  else if (index.custom && !index.israeli) out.push(index.boughtIn ? label("currency-bought", index.boughtIn) : label("currency-foreign"));
  else if (!index.exposure && !index.israeli) out.push(label("currency", rec.currency));
  // tax: an Israeli fund on a foreign index that is not a foreign-investment fund is taxed on the currency move too (TXS-09, TXS-14); one
  // whose documents name a principal currency is run on it, the site's reading of TXS OQ26, which its figures' sheets say and no chip does
  // (D119); one whose status is not known (a fund the person typed among them, whose documents the site did not read) is run on both
  // readings, and its chip says the status is not known (F-04). The tax inside the fund on its index's dividends: `dividendTaxLabel`.
  const status = rec.tax_status.foreign_investment_fund;
  if (rec.domicile === "IL" && !index.israeli && typeof status?.value !== "string") {
    if (status?.value === null) out.push(label("tax-currency-unknown"));
    else if (rec.hedged !== true) out.push(label("tax-currency"));
  }
  // two ends only the added index's region opens are the same for every fund of the country on it, said once on the index's form: no chip
  // (the figure's "~" still says both ends); a range the fund's own answers open keeps its chip
  const dividendTax = dividendTaxChip(rec, index, rate);
  if (dividendTax && !rangeOfIndex(rec, index, rate)) out.push(dividendTax);
  if (rec.distribution_policy === "distributing") out.push(label("tax-distribution"));
  // a Tel Aviv line taxed only at sale on the ruling its own annex reports (TXF-11), by the engine's own test (`saleOnlyRulingOf`); any
  // other accumulating foreign fund, the same units bought abroad among them, is run on the site's reading of the rule, which its figures'
  // sheets say and no chip does (D120)
  const ruling = saleOnlyRulingOf(rec, OPTION_KIND[option]);
  if (ruling) out.push(withDoc(label("tax-on-sale-ruling"), { href: sourceHref({ url: ruling.source.url, page: ruling.pages.ruling }), title: ruling.source.title }));
  // a fund whose own annex states its tax index under its ruling, where its runs are made on it: the fund's statement, its page linked (F-04,
  // D84), by the engine's own test (`readsStatedIndex`). A fund whose policy is not known is not run at all (`fundRun`), so says none.
  const stated = rec.distribution_policy !== null && readsStatedIndex(OPTION_KIND[option]) ? taxIndexStatementOf(rec) : undefined;
  if (stated) out.push(statementLabel(stated));
  if (rec.domicile === "US") out.push(label("ask-estate"));
  // the form bears only on what a US fund pays out (F-20, A-31): a fund that pays nothing out has no figure that assumes it
  if (rec.domicile === "US" && rec.distribution_policy === "distributing") out.push(label("ask-w8"));
  return out;
}

/** The labels of the tax inside a fund on its shares' dividends: counted, or each reason it is not. */
export type DividendTaxLabelId = Extract<RuleLabelId, `tax-fund-dividend${string}`>;

/**
 * How much of the tax inside the fund each label says the run counts (method F-107, F-133): all the method reaches (`counted`), all of it
 * on the site's reading of what the fund measures itself against (`reading`), at the cautious end of two (`range`), only part of it
 * (`part`), none until the person gives what its index lacks (`fill`), or none (`not-counted`). The panel's checklist reads it.
 */
export const DIVIDEND_TAX_COUNTS = {
  "tax-fund-dividend": "counted",
  "tax-fund-dividend-claim-open": "counted",
  "tax-fund-dividend-years": "counted",
  "tax-fund-dividend-swap-years": "counted",
  "tax-fund-dividend-synthetic-years": "counted",
  "tax-fund-dividend-entered": "counted",
  "tax-fund-dividend-swap-entered": "counted",
  "tax-fund-dividend-synthetic-entered": "counted",
  "tax-fund-dividend-net-entered": "counted",
  "tax-fund-dividend-gap": "counted",
  "tax-fund-dividend-gap-read": "counted",
  "tax-fund-dividend-gap-entered": "counted",
  "tax-fund-dividend-net": "counted",
  "tax-fund-dividend-net-reading": "reading",
  "tax-fund-dividend-net-reading-gross": "reading",
  "tax-fund-dividend-net-reading-unsure": "reading",
  "tax-fund-dividend-range": "range",
  "tax-fund-dividend-part": "part",
  "tax-fund-dividend-left-out": "not-counted",
  "tax-fund-dividend-swap": "not-counted",
  "tax-fund-dividend-us-keeps": "not-counted",
  "tax-fund-dividend-need-yield": "fill",
  "tax-fund-dividend-need-place": "fill",
  "tax-fund-dividend-need-index": "fill",
  "tax-fund-dividend-israel": "not-counted",
  "tax-fund-dividend-place": "not-counted",
  "tax-fund-dividend-us-fund": "not-counted",
  "tax-fund-dividend-il-fund": "not-counted",
} as const satisfies Record<DividendTaxLabelId, "counted" | "reading" | "range" | "part" | "fill" | "not-counted">;

/**
 * The chips of the tax inside a fund that every fund in a list carries alike, decided from the list as built (one label list per fund):
 * such a chip changes no choice between them (design.md, "Say a catch only where it earns it"), so the list says it once, in a line under
 * it, and no fund's row or receipt carries it. A list of one fund has nothing to compare, and keeps its chip.
 */
export function chipsEveryFundCarries(lists: readonly (readonly Label[])[]): Label[] {
  const [first, ...rest] = lists;
  if (!first || rest.length === 0) return [];
  const same = (a: Label, b: Label) => a.id === b.id && a.text === b.text && a.explain === b.explain;
  return first.filter((l) => Object.hasOwn(DIVIDEND_TAX_COUNTS, l.id) && (l.say ?? "chip") === "chip" && rest.every((ls) => ls.some((x) => same(x, l))));
}

/**
 * On an index the person added whose dividends give no part, by what they said of it (`typedDividendTax`): what it lacks, or that no rule
 * reaches its place. One with its place and yield always gives a part (`counted` cannot meet a case with none), and a place that bears
 * nothing has no label (`notCountedLabel`).
 */
const TYPED_NO_PART = {
  counted: "tax-fund-dividend-need-yield",
  untaxed: null,
  "need-yield": "tax-fund-dividend-need-yield",
  "need-place": "tax-fund-dividend-need-place",
  "need-both": "tax-fund-dividend-need-index",
  israel: "tax-fund-dividend-israel",
  "other-place": "tax-fund-dividend-place",
} as const satisfies Record<TypedDividendTax, DividendTaxLabelId | null>;

/** What an added index lacks that the person can give in its form, as the label of the tax inside a fund on it says it; null where it lacks nothing. */
function typedNeed(index: IndexRef, bearsNothing: BearsNothing): DividendTaxLabelId | null {
  if (!index.custom) return null;
  const t = typedDividendTax(index.custom, bearsNothing);
  return t === "need-yield" || t === "need-place" || t === "need-both" ? TYPED_NO_PART[t] : null;
}

/**
 * The case of the tax inside a fund on its index (method A-11, F-107, F-133), as the run reads it (`insideTaxCaseOf`): the index's
 * dividends from its record or from what the person said of it, and the fund's gap as F-92 (d) compares it (`comparedGapOf`).
 */
function dividendTaxCaseOf(rec: FundRecord, index: IndexRef): CaseWithGap {
  const dividends = index.custom ? dividendsOfTyped(index.custom) : index.exposure ? dividendsOf(index.exposure) : undefined;
  const published = typeof rec.fees.tracking_difference_12m?.value === "number";
  const c = insideTaxCaseOf(rec, { dividends, typed: isCustomFund(rec), published });
  // what the case's years are: a record's, or the gap a person entered for a fund they typed (F-92 (a)), which its label names, and whether
  // their version was read from the printed returns (F-92 (e))
  const compared = published ? null : comparedGapOf(rec);
  return compared ? { ...c, gap: compared.kind, ...(compared.read ? { read: true as const } : {}) } : c;
}

/**
 * The label of the tax inside a fund on its index's dividends (method F-107, F-133, A-11): counted, how, or what is not counted, never zero
 * (D56); null where nothing is left out. One rule for every fund, collected or typed, the run's own case (`dividendTaxCaseOf`). The panel's
 * checklist says the same from the same label.
 */
export function dividendTaxLabel(rec: FundRecord, index: IndexRef, rate: RateOf): DividendTaxLabelId | null {
  return labelOfCase(dividendTaxCaseOf(rec, index), rec, index, rate)?.id ?? null;
}

/** A fund's inside-tax case with what its years are: a record's, or the gap a person entered for a fund they typed (F-92 (a)), which its label names. */
type CaseWithGap = InsideTaxCase & { gap?: ComparedGap["kind"]; read?: true };

/**
 * Why the tax inside a fund on its index runs at two ends (the engine's `InsideTaxWhy`, method F-107, F-133 (b)), as the run reads it; null
 * at one figure, or where it is not counted. The panel's checklist reads it, to say which answer stands in.
 */
export function dividendTaxWhy(rec: FundRecord, index: IndexRef, rate: RateOf): InsideTaxWhy | null {
  const c = dividendTaxCaseOf(rec, index);
  if (c.kind !== "counted") return null;
  return insideTaxEnds(c.tax, rate).open?.why ?? null;
}

/**
 * The rules F-107 (b)'s row of a fund country reads over some company countries, as the run cites them: the row's own rule, the rules the
 * run cites for every fund of the row (TXS-41 for an Israeli fund), then the rule of each cell's rate and the row's rule where it settles a
 * cell's domestic rate (TXF-55), each once.
 */
export function heldRowRules(fund: FundCountry, countries: readonly CompanyCountry[]): string[] {
  const row = INSIDE_TAX_ROWS[fund];
  return [...new Set([row.rule, ...(row.cites ?? []), ...countries.flatMap((x) => [row.cells[x].low[0], ...(row.cells[x].settledBy ? [row.cells[x].settledBy] : [])])])];
}

/**
 * Where a fund's two ends come only from the added index's region (`dividendTaxWhy` is `region`: its companies' countries and shares are
 * not known, F-107): the fund's country, whose row of (b) sets those ends over the region's countries, and the rules that row reads there.
 * Every fund of that country that holds the shares has the same ends on that index, which the index's form says once; null for any other
 * fund, whose own answers open its range or which has one figure.
 */
export function rangeOfIndex(rec: FundRecord, index: IndexRef, rate: RateOf): { fund: FundCountry; rules: string[] } | null {
  if (dividendTaxWhy(rec, index, rate) !== "region") return null;
  const c = dividendTaxCaseOf(rec, index);
  if (c.kind !== "counted" || c.tax.basis.kind !== "held") throw new Error(`F-107: ${rec.id}'s two ends come from the region, and it does not hold the shares`);
  return { fund: c.tax.basis.fund, rules: heldRowRules(c.tax.basis.fund, [...new Set(c.tax.parts.flatMap((p) => p.countries))]) };
}

/**
 * F-92 (d): whether a gap whose index's version nothing says, read at the net version, charges more in all than the gross reading would,
 * the run's own test for its doubt (`netReadingDearer`), at A-11's high end: with F-133 (b)'s years, A-11 and their A-07 against the
 * shortfall beyond the fees floored at 0; without them (an index the person added, the NASDAQ-100), wherever A-11 is above 0. False where
 * the version is said, or where A-11 is not counted.
 */
export function versionReadDearer(rec: FundRecord, index: IndexRef, rate: RateOf): boolean {
  const gap = comparedGapOf(rec);
  if (!gap || gap.said) return false;
  const c = dividendTaxCaseOf(rec, index);
  if (c.kind !== "counted") return false;
  const ends = insideTaxEnds(c.tax, rate);
  return netReadingDearer(c.tax, ends.high, ends.deduction);
}

/**
 * `dividendTaxLabel` as the row shows it: a label that speaks of the fund's net index (`ofNetIndex`) says it for what of the index the
 * case's parts are, and rests on that index's own rule for what its net version deducts, the one its case reads (F-133).
 */
export function dividendTaxChip(rec: FundRecord, index: IndexRef, rate: RateOf): RuleLabel | null {
  const l = labelOfCase(dividendTaxCaseOf(rec, index), rec, index, rate);
  if (!l) return null;
  if (l.net) return netIndexLabel(l.id, l.net.scope, l.net.rule);
  return l.rows ? rowsLabel(l.id, l.rows.funds, l.rows.countries) : label(l.id);
}

/**
 * A case's label, and for one that speaks of the net index, the rule its case reads for that index's deduction and what of the index its
 * parts are; for one that speaks of the rows of F-107 (b), those its case reads and the index's countries. A label of the net index on a
 * case that reads no net rule, or of the rows on one that reads none, is a broken invariant: its words would speak of what the site has no
 * rule for.
 */
function labelOfCase(c: CaseWithGap, rec: FundRecord, index: IndexRef, rate: RateOf): { id: DividendTaxLabelId; net?: { rule: string; scope: LabelScope }; rows?: { funds: readonly FundCountry[]; countries: CompanyCountry[] } } | null {
  const id = labelIdOfCase(c, rec, index, rate);
  if (id && labelDefs[id].ofRows) {
    const b = c.kind === "counted" ? c.tax.basis : null;
    const funds = b?.kind === "held" ? [b.fund] : b?.kind === "cautious" ? b.funds : [];
    if (c.kind !== "counted" || funds.length === 0) throw new Error(`label ${id} speaks of the rows of F-107 (b), and the fund ${rec.id}'s case reads none`);
    return { id, rows: { funds, countries: [...new Set(c.tax.parts.flatMap((p) => p.countries))] } };
  }
  if (!id || !labelDefs[id].ofNetIndex) return id ? { id } : null;
  if (c.kind !== "counted" || !c.tax.netRule) throw new Error(`label ${id} speaks of the net index, and the fund ${rec.id}'s case reads no net deduction rule for ${index.id}`);
  return { id, net: { rule: c.tax.netRule, scope: partsScope(c.tax) === "part" ? "part" : "whole" } };
}

function labelIdOfCase(c: CaseWithGap, rec: FundRecord, index: IndexRef, rate: RateOf): DividendTaxLabelId | null {
  switch (c.kind) {
    // only an Irish fund's figure of its own speaks of a tax the run counts; any other fund counted so has nothing left out to say
    case "own-figure":
      return rec.domicile === "IE" ? "tax-fund-dividend" : null;
    // a record's years against a gross index, its version stated or read from its printed returns (F-92 (e)), or a gap the person entered
    // against one (F-92 (d)), which its words name
    case "gap-gross":
      return c.gap === "entered" ? "tax-fund-dividend-gap-entered" : c.read ? "tax-fund-dividend-gap-read" : "tax-fund-dividend-gap";
    case "counted":
      return countedLabel(c.tax, rate, rec, c.gap);
    case "not-counted":
      return notCountedLabel(c.why, rec, index, (p) => placeBearsNothing(p, rate));
    default:
      return assertNever(c);
  }
}

/**
 * A counted case's label, the first that applies: through its years against a net index (F-133 (b)), whose deduction outside the parts
 * F-107 holds is not counted against them, which its words say where those parts leave some of the index out (`LabelScope`); a held fund
 * whose parts leave some of its index out, which says what is not counted while the figure's "?" says its two ends; at two ends; a swap
 * fund at its net index's deduction, its own statement or the site's reading (F-133 (a)), whose words likewise say what the net index
 * deducts outside those parts where they leave some of it out; a held fund on its whole index. A case on the whole index that bears nothing
 * at either end with nothing open leaves nothing out: a US fund on US companies (TXF-56), a place whose every rate is 0 (TXF-53); and so
 * does an index that pays no dividend, which has nothing to tax (`no-dividends`, a yield typed as 0). One whose 0 is a claim the rule base
 * holds open (an Irish fund on France's companies, TXF-OQ29) is counted at that 0 on the reading that the claim is accepted, which its
 * figure flags (A-11 (3)) and its own label says (`tax-fund-dividend-claim-open`).
 */
function countedLabel(t: InsideTax, rate: RateOf, rec: FundRecord, gap: ComparedGap["kind"] | undefined): DividendTaxLabelId | null {
  // what the index the fund follows pays, not a tax the fund pays: a swap or futures fund's, said apart from a fund that holds the shares
  const method = rec.replication?.method;
  const synthetic = method === "swap" || method === "futures" || method === "mixed";
  // a swap's terms set what it pays (TXS-41); no rule says what a futures price holds, nor what a mix holds of each way: the same three
  // labels for a record's years and a gap entered, each in its own words
  const b = t.basis;
  if (b.kind === "no-dividends") return null;
  // years of a fund that holds the shares, or may, and bears nothing on them at either end on the whole index (a US fund that pays out,
  // on US companies, TXF-56) say no tax inside it: what they add is the net reading of its gap (F-92 (d)), whose "~" says it. On an index
  // only part of which the rules read, the rest is not counted, and its years' label says so
  if (t.years && (b.kind === "held" || b.kind === "cautious") && coversIndex(t) && bearsNothingSettled(insideTaxEnds(t, rate))) return null;
  if (t.years && gap === "entered") return method === "swap" ? "tax-fund-dividend-swap-entered" : synthetic ? "tax-fund-dividend-synthetic-entered" : "tax-fund-dividend-entered";
  if (t.years) return method === "swap" ? "tax-fund-dividend-swap-years" : synthetic ? "tax-fund-dividend-synthetic-years" : "tax-fund-dividend-years";
  if (b.kind === "held" && !coversIndex(t)) return b.fund === "us" ? "tax-fund-dividend-us-fund" : "tax-fund-dividend-part";
  const ends = insideTaxEnds(t, rate);
  if (bearsNothingSettled(ends)) return null;
  if (ends.low !== ends.high) return "tax-fund-dividend-range";
  // one figure of 0 with a question open on it: a claim to 0 the rule base holds open, counted as accepted (A-11 (3))
  const held = ends.high === 0 ? "tax-fund-dividend-claim-open" : "tax-fund-dividend";
  switch (b.kind) {
    case "net":
      return netLabel(b.statement, rec);
    case "held":
      return held;
    // at the cautious end its two ends differ where its high end is above 0, but for a fund of another country that holds the shares,
    // whose rows may all bear the same: one figure, as a fund that holds them
    case "cautious":
      return b.why === "country-no-row" ? held : "tax-fund-dividend-range";
    case "none":
    case "own":
      throw new Error(`an inside tax of kind ${b.kind} is counted through its years`);
    default:
      return assertNever(b);
  }
}

/** A-11 is 0 at both ends with no question open on it: nothing to say of it, the run counting nothing and leaving nothing out. */
const bearsNothingSettled = (e: Pick<InsideTaxEnds, "high" | "flags">): boolean => e.high === 0 && e.flags.length === 0;

/**
 * A swap fund at its net index's deduction (F-133 (a)): its own document's statement, the person's answer, or the site's reading, which says
 * what it reads beside: for a collected fund, that no document the site holds names the version; for a typed one, the person's answer, a
 * gross version, or none.
 */
function netLabel(statement: Extract<InsideTax["basis"], { kind: "net" }>["statement"], rec: FundRecord): DividendTaxLabelId {
  switch (statement) {
    case "fund":
      return "tax-fund-dividend-net";
    case "entered":
      return "tax-fund-dividend-net-entered";
    case "reading":
      if (!isCustomFund(rec)) return "tax-fund-dividend-net-reading";
      return rec.entered_tracking?.benchmark === "gross" ? "tax-fund-dividend-net-reading-gross" : "tax-fund-dividend-net-reading-unsure";
    default:
      return assertNever(statement);
  }
}

/**
 * Why a case is not counted, in the label for the fund's country and its index (method F-107). On an index the person added whose place
 * bears nothing (`placeBearsNothing`, TXF-53), no fund of any country bears a tax on its dividends however it follows it, so nothing is
 * left out, whatever else the index lacks; a US fund that keeps its income is not counted for its own reasons (TXF-50).
 */
function notCountedLabel(why: NotCounted, rec: FundRecord, index: IndexRef, bearsNothing: BearsNothing): DividendTaxLabelId | null {
  const country = fundCountryOf(rec.domicile);
  if (why !== "us-keeps" && index.custom && typedDividendTax(index.custom, bearsNothing) === "untaxed") return null;
  switch (why) {
    case "us-keeps":
      return "tax-fund-dividend-us-keeps";
    // on an index the person added that lacks its yield or its place, what is missing is that, as for a fund that holds the shares
    case "synthetic":
      return typedNeed(index, bearsNothing) ?? "tax-fund-dividend-swap";
    case "no-parts":
      // a US fund that holds the shares of an index of US companies alone bears nothing on them (TXF-56), whatever else the index lacks
      if (country === "us" && rec.replication?.method === "physical" && onlyUsCompanies(index)) return null;
      if (typedNeed(index, bearsNothing)) return typedNeed(index, bearsNothing);
      if (country === "israel") return "tax-fund-dividend-il-fund";
      if (country === "us") return "tax-fund-dividend-us-fund";
      return index.custom ? TYPED_NO_PART[typedDividendTax(index.custom, bearsNothing)] : "tax-fund-dividend-left-out";
    default:
      return assertNever(why);
  }
}

/**
 * Whether the site knows an index's companies are all in the United States: on an index the person added, where they said so; on a
 * collected one, where its US part is the whole index. Any other index may hold companies elsewhere, or the site does not know where they
 * are (the NASDAQ-100, whose record holds no part).
 */
function onlyUsCompanies(index: IndexRef): boolean {
  if (index.custom) return index.custom.region === "us";
  return (index.exposure ? usDividendsOf(index.exposure)?.weight : undefined) === 1;
}

/**
 * What a broker adds for an option: a foreign broker outside the Securities Authority's supervision, and who deals with the tax. Reporting is the route's, never the fund's: a bank or a member of the exchange withholds on any fund (TXF-29).
 */
export function brokerLabels(p: ProviderInfo): RuleLabel[] {
  return p.foreign ? [label("risk-unsupervised"), label(p.taxService ? "ask-tax-service" : "ask-self-report")] : [];
}

/** A label resting on rules with a document of the fund's own under them. */
const withDoc = (l: RuleLabel, doc: { href: string; title: string }): RuleLabel => ({ ...l, rests: { ...l.rests, doc } });

/**
 * Every label the page can show, for the kit's gallery: each one made from its id, then one for each statement given, which a fund's own
 * document makes (`statementExamples`).
 */
export function allLabels(statements: readonly TaxIndexStatement[]): Label[] {
  // the kit's gallery shows a line's label on a UCITS's euro line of a dollar index
  const made = (id: ChipLabelId): Label => (labelDefs[id].ofNetIndex ? netIndexLabel(id, "part", null) : labelDefs[id].ofRows ? rowsLabel(id, [], []) : id === "index-version-read" ? versionReadWords("gross", VERSION_MIN_YEARS, null, []) : isListing(id) ? listingLabel(id, "EUR", "USD", true) : id === "hedged-into" ? hedgedIntoLabel("EUR", "irish") : label(id));
  return [...(Object.keys(optionPartDefs) as OptionPartId[]).map(optionPart), ...(Object.keys(labelDefs) as ChipLabelId[]).map(made), ...statements.map(statementLabel)];
}

/** One statement for each label the records' statements make, the first record's: real ones, with their documents, to show the labels by. */
export function statementExamples(recs: readonly Pick<FundRecord, "tax_ruling">[]): TaxIndexStatement[] {
  const by = new Map<Label["id"], TaxIndexStatement>();
  for (const st of recs.flatMap((r) => taxIndexStatementOf(r) ?? [])) {
    const id = statementLabel(st).id;
    if (!by.has(id)) by.set(id, st);
  }
  return [...by.values()];
}
