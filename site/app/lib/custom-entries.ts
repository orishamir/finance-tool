// A fund the person types on the index page (D44), and the securities accounts typed there before a deal took their place. Kept in the
// saved state, every figure an entered value object. In memory a fund becomes what the page already prices, a `FundRecord` of its kind
// (F-65), so no second calculation exists; `withCustomEntries` adds the funds to one copy of the bundle, which only the index page uses. A
// typed account is read back only to move it into a deal (the move, method §10.4; lib/deal-account/move.ts).
//
// state.ts reads this file on every page, so it takes invest.ts and providers.ts for their types only; of the engine it runs only the
// fund-country table F-20 reads (`distributionTaxKnown`, `countryTaxesInFee`) and F-92 (a)'s own gap functions, the yearly gap
// (`gapOverPeriod`, `gapToIndex`).
import { assertNever, fundExchange, groupPrice, isShekel, isUnitPriceUnit, unitPriceUnits, valueObject, type ExposureRecord, type FundExchange, type FundRecord, type UnitPriceUnit, type ValueObject } from "@finance-tool/schema";
import { countryTaxesInFee, distributionTaxKnown, gapOverPeriod, gapToIndex, type AddedDividends, type CountryTax, type GapYear, type ProviderInput } from "@finance-tool/engine";
import { invest as copy } from "../copy";
import type { CustomIndex, OptionId } from "./invest";
import { dividendsOfTyped } from "./index-region";
import type { BrokerBase, GroupCopy } from "./own-account";
import type { IndicesBundle } from "./providers";
import { computed, entered, numberOf, type SiteValue } from "./value";
import { newId } from "./ids";

const c = copy.customEntries;

// ---------------------------------------------------------------- what the state holds

/**
 * A securities account typed on the index page, as the saved state and an older export file hold it until it moves into a deal (the move, method §10.4).
 * Null: left empty, a price not known (D56, silence is not zero) in an account typed from scratch; in an account built on a house (`base`,
 * F-101) it means "as the base": the house's price list, with the group's prices over it where the account started from a group.
 */
export interface CustomBroker {
  id: string;
  name: string;
  added: string;
  /** Percent of each trade, buy and sell alike. */
  tradePct: ValueObject | null;
  /** Shekels per trade. */
  tradeMin: ValueObject | null;
  /** Percent of the balance a year. */
  custodyPct: ValueObject | null;
  /** Shekels a month. */
  custodyMin: ValueObject | null;
  /** Percent of each conversion. */
  fxPct: ValueObject | null;
  /** Shekels a month. */
  monthlyFee: ValueObject | null;
  sells: { israeli: boolean; abroad: boolean };
  /**
   * the house this account is built on and, when it started from one, the group or offer whose prices were copied in. Absent in an
   * entry typed from scratch, which is read exactly as before.
   */
  base?: BrokerBase;
  /** With a `base` that has a group: how many years the group's prices hold, then the house's price list follows; null or absent: the whole plan. */
  untilYears?: number | null;
}

/** Null: left empty, a fee not known, so the fund is listed without a price (`customFundGaps`). A foreign fund has one yearly charge, held in `fixed`. */
export interface CustomFund {
  id: string;
  name: string;
  /** As typed: shown, never linked (the site cannot say it exists). */
  number: string | null;
  /** The index it was added on: an exposure id, or a custom index's id. */
  indexId: string;
  kind: FundKind;
  fixed: ValueObject | null;
  variable: ValueObject | null;
  trustee: ValueObject | null;
  hedged: boolean;
  /** On an index the person added: they said the index is in shekels, so the fund moves with no foreign currency (the
   *  question moved from the index to the fund). Never with a hedge. */
  shekelIndex?: true;
  /** What it does with dividends and interest, as the person said; null: not said, and the fund is listed without a price. */
  payout: FundPayout | null;
  /** A distributing fund's yield, percent a year, and the payments a year; null: not typed. */
  yield: ValueObject | null;
  perYear: PerYear | null;
  /** The answer to where it is registered (`CountryAnswer`): Israel for an Israeli kind; "unsure" in Tel Aviv leaves its kind not known. */
  country: CountryAnswer;
  /** How it follows its index (`replication.method` of its record, which F-107 and F-133 read); null: not said. */
  tracking: FundTracking | null;
  /** How the index it measures itself against counts dividends, as the person said (`IndexVersion`); absent: not answered. */
  indexVersion?: IndexVersion;
  /** The gap to its index the person entered (F-92 (a), `EnteredGapAnswer`); absent: not entered. */
  gap?: EnteredGapAnswer;
  /** A fund bought abroad: the exchange it trades on, as the person said; absent: not sure, and the exchange is the United States for a fund registered there and otherwise not known (F-65). */
  exchange?: FundExchange;
  /**
   * The currency the fund is bought in, from where the person said they buy it (`BUY_AT`): the shekel from its manager and in Tel Aviv, the
   * exchange's currency abroad; null: bought abroad on an exchange not said, so its currency is not known either (`fundCurrencyOf`).
   */
  tradesIn: TradingCurrency | null;
  /** A fund bought on an exchange: the price of one unit in its kind's unit (`unitPriceUnit`), dated the day it was typed; absent: not typed (F-109). */
  unitPrice?: ValueObject & { unit: UnitPriceUnit };
  added: string;
}

export type FundPayout = "accumulating" | "distributing";
/**
 * The kind of fund the person's two answers make: one of the page's options, or, in Tel Aviv with the country not sure, a fund whose kind
 * is not known, an Israeli ETF or a foreign fund, which are worked out apart (F-04). The page lists such a fund among the Tel Aviv
 * foreign funds (`optionOfFund`, by its record) without a price, and nothing on its row or in its panel says it is foreign.
 */
export type FundKind = OptionId | "tase-unknown";
/** Where a kind of fund is registered, as far as the answers say: in Israel, outside it, or not known. */
export type Registered = "israel" | "abroad" | "not-known";
const REGISTERED = { "il-tracking": "israel", "il-etf": "israel", "tase-foreign": "abroad", abroad: "abroad", "tase-unknown": "not-known" } as const satisfies Record<FundKind, Registered>;
/** Where a kind of fund is registered (`REGISTERED`); before the first question is answered, not known. */
export const registeredOf = (k: FundKind | null): Registered => (k ? REGISTERED[k] : "not-known");
/**
 * The country question's answers: a country the site has rules for, another country, or not sure. In Tel Aviv "another country" makes a
 * foreign fund and "not sure" leaves its kind not known (an Israeli ETF or a foreign fund, F-04); abroad the two lead to the same fund, and
 * one answer, "unsure", stands for both.
 */
export type CountryAnswer = "IL" | "IE" | "LU" | "US" | "other" | "unsure";
/** Every answer, in the panel's order. */
export const COUNTRIES: readonly CountryAnswer[] = ["IL", "IE", "LU", "US", "other", "unsure"];
/** The currency a fund is bought in. */
type TradingCurrency = "ILS" | "USD" | "EUR";
/** How a fund follows its index, as the panel asks it: holding the securities, swaps, futures, or more than one of these as co-equal parts. */
export type FundTracking = "physical" | "swap" | "futures" | "mixed";
export type PerYear = 1 | 2 | 4 | 12;
/**
 * How the index the fund measures itself against counts dividends, as the person said it: net, gross, or not sure. Its record's
 * `entered_tracking.benchmark`, which F-133 (a) reads for a swap fund and F-92 (d) for a gap entered; "not sure" is `unstated`.
 */
export type IndexVersion = "net" | "gross" | "unsure";
export const INDEX_VERSIONS: readonly IndexVersion[] = ["net", "gross", "unsure"];
/** One calendar year of a fund's own table of yearly returns: the year, the fund's return and its index's, percent. */
interface GapRow {
  year: number;
  fund: ValueObject;
  index: ValueObject;
}
/**
 * A gap to its index the person entered for a fund (F-92 (a)), as its own document prints it: the tracking difference itself (`difference`,
 * percent a year after every cost the fund bore, below zero where the fund did worse than its index); the fund's and its index's cumulative
 * returns over one period, percent, with the period's length in years (`returns`); or the fund's and its index's returns year by year
 * (`years`).
 */
type EnteredGapAnswer = { kind: "difference"; value: ValueObject } | { kind: "returns"; fund: ValueObject; index: ValueObject; years: ValueObject } | { kind: "years"; rows: readonly GapRow[] };
/** The three ways a fund's document prints its gap, in the panel's order. */
export type GapForm = EnteredGapAnswer["kind"];
const GAP_FORMS: readonly GapForm[] = ["difference", "returns", "years"];
/**
 * A hedged fund's gap holds its hedging cost only from its returns set against the plain index, not hedged: its published tracking
 * difference leaves that cost out, an Israeli fund's by the ISA's rules (ETF-75), and a foreign class's, on the site's reading, where it is
 * measured against a hedged version of its index, which holds the hedge. So it is asked over a period or year by year, never as one figure
 * (F-92 (a), (c)).
 */
const HEDGED_GAP_FORMS: readonly GapForm[] = ["returns", "years"];
export const gapFormsFor = (hedged: boolean | null): readonly GapForm[] => (hedged === true ? HEDGED_GAP_FORMS : GAP_FORMS);
/** The form a draft's gap is asked in: its own, unless a hedged fund's forms leave it out, then over a period (`gapFormsFor`). */
export const gapFormOf = (d: Pick<FundDraft, "gapForm" | "hedged">): GapForm => (gapFormsFor(d.hedged).includes(d.gapForm) ? d.gapForm : "returns");
/**
 * The form's bounds, the site's own and no rule's (method F-92 (a)): the largest gap a fund can be entered with or worked out to, either
 * way, percent a year; the largest return over a period or in one year, percent, above what 50 years compound to at 20% a year (910,044%),
 * so it refuses no period the period's bound takes at such a rate; the shortest period, a year, as F-92 (a) takes full years only, and the
 * longest, years; the most yearly rows, and the earliest year one may hold.
 */
export const GAP_MAX = 100;
export const PERIOD_RETURN_MAX = 1_000_000;
export const PERIOD_YEARS_MIN = 1;
export const PERIOD_YEARS_MAX = 50;
export const GAP_ROWS_MAX = 30;
export const GAP_ROW_FIRST_YEAR = 1950;
export const PAYOUTS: readonly FundPayout[] = ["accumulating", "distributing"];
export const TRACKINGS: readonly FundTracking[] = ["physical", "swap", "futures", "mixed"];
export const PER_YEAR: readonly PerYear[] = [1, 2, 4, 12];

/** Where the person buys the fund, the panel's first question: from its manager, on the Tel Aviv exchange, or abroad on an exchange in a currency. */
export type BuyAt = "manager" | "tase" | "us-usd" | "europe-eur" | "europe-usd" | "abroad";
export const BUY_IN_ISRAEL: readonly BuyAt[] = ["manager", "tase"];
export const BUY_ABROAD: readonly BuyAt[] = ["us-usd", "europe-eur", "europe-usd", "abroad"];
const BUY_AT_IDS: readonly BuyAt[] = [...BUY_IN_ISRAEL, ...BUY_ABROAD];

/**
 * What each answer says (F-65): the kinds of fund it can be (in Tel Aviv an Israeli ETF or a foreign fund, by the country it is registered
 * in), the country answers it leaves open, the exchange abroad and the currency it is bought in. "abroad" is "abroad, not sure where": no
 * exchange, no currency. The site works out a fund from its manager as an Israeli tracking fund, and one bought abroad as a foreign fund.
 */
/**
 * The country question as an answer to where the fund is bought leaves it: the answers open; those shown closed, in sight so the reader
 * sees why they are not offered (Israel abroad, where the site works the fund out as foreign); and whether "not sure" stands for "another
 * country" too, where the two make the same fund (abroad).
 */
export interface CountryChoices {
  open: readonly CountryAnswer[];
  closed: readonly CountryAnswer[];
  unsureIsOther: boolean;
}
const ABROAD_COUNTRIES: CountryChoices = { open: ["IE", "LU", "US", "unsure"], closed: ["IL"], unsureIsOther: true };
const BUY_AT: Record<BuyAt, { kinds: { israeli: FundKind | null; foreign: FundKind | null; unsure: FundKind | null }; countries: CountryChoices; exchange: FundExchange | null; tradesIn: TradingCurrency | null }> = {
  manager: { kinds: { israeli: "il-tracking", foreign: null, unsure: null }, countries: { open: ["IL"], closed: [], unsureIsOther: false }, exchange: null, tradesIn: "ILS" },
  tase: { kinds: { israeli: "il-etf", foreign: "tase-foreign", unsure: "tase-unknown" }, countries: { open: COUNTRIES, closed: [], unsureIsOther: false }, exchange: null, tradesIn: "ILS" },
  "us-usd": { kinds: { israeli: null, foreign: "abroad", unsure: null }, countries: ABROAD_COUNTRIES, exchange: "us", tradesIn: "USD" },
  "europe-eur": { kinds: { israeli: null, foreign: "abroad", unsure: null }, countries: ABROAD_COUNTRIES, exchange: "europe", tradesIn: "EUR" },
  "europe-usd": { kinds: { israeli: null, foreign: "abroad", unsure: null }, countries: ABROAD_COUNTRIES, exchange: "europe", tradesIn: "USD" },
  abroad: { kinds: { israeli: null, foreign: "abroad", unsure: null }, countries: ABROAD_COUNTRIES, exchange: null, tradesIn: null },
};

/**
 * The lines abroad the panel's answers name, each an exchange and the currency bought in on it (`BUY_AT`): what a fund bought abroad, not
 * sure where, could be bought on (F-65), which the page prices it on at the cautious end.
 */
export const abroadLines = (): { exchange: FundExchange; currency: string }[] =>
  BUY_AT_IDS.flatMap((a) => { const { exchange, tradesIn } = BUY_AT[a]; const ccy = foreignOf(tradesIn); return exchange && ccy ? [{ exchange, currency: ccy }] : []; });

/** Whether a fund bought where this answer says is bought on an exchange, where each trade pays the bid-ask spread (A-08): all but from its manager. */
export const tradedOnExchange = (at: BuyAt): boolean => at !== "manager";

/** The country answers an answer to where the fund is bought leaves open (`BUY_AT`). */
export const countriesAt = (at: BuyAt): readonly CountryAnswer[] => BUY_AT[at].countries.open;

/** The country question's answers as it shows them after this answer to where the fund is bought (`BUY_AT`); before one, every answer open. */
export const countryChoicesAt = (at: BuyAt | null): CountryChoices => (at ? BUY_AT[at].countries : { open: COUNTRIES, closed: [], unsureIsOther: false });

/**
 * Where a typed fund's record says it is registered: the country named, or one of two values that are not a country, kept apart: another
 * country the site has no rules for, and not said. In Tel Aviv the second leaves the fund's kind not known (`customFundGaps`).
 */
const OTHER_COUNTRY = "other";
const COUNTRY_NOT_SAID = "unknown";
const DOMICILE_OF = { IL: "IL", IE: "IE", LU: "LU", US: "US", other: OTHER_COUNTRY, unsure: COUNTRY_NOT_SAID } as const satisfies Record<CountryAnswer, string>;

/** The taxes the country answered charges the fund itself that the yearly fee the panel asks for already holds (F-20, `countryTaxesInFee`). */
export const taxesInFeeAt = (country: CountryAnswer): readonly CountryTax[] => countryTaxesInFee(DOMICILE_OF[country]);

/**
 * The kind of fund the two answers make; an answer that leaves Israel as the only country is Israeli whatever the second says, and "not
 * sure" makes the answer's kind for it where it has one (in Tel Aviv, a kind not known).
 */
function kindOf(at: BuyAt, country: CountryAnswer): FundKind {
  const { israeli, foreign, unsure } = BUY_AT[at].kinds;
  if (israeli && (country === "IL" || !foreign)) return israeli;
  if (unsure && country === "unsure") return unsure;
  if (foreign) return foreign;
  throw new Error(`BUY_AT.${at} names no kind of fund`);
}

/** The first question's answer a saved fund gave, read back from its kind, exchange and currency (`placeOf`). */
function buyAtOf(f: Pick<CustomFund, "kind" | "exchange" | "tradesIn">): BuyAt {
  const at = placeOf(f.kind, f.exchange ?? null, f.tradesIn);
  if (!at) throw new Error(`fund of kind ${f.kind} names no answer of BUY_AT: validCustomFunds keeps only funds one answer makes`);
  return at;
}

/**
 * How a typed fund's unit price is typed, by its kind (F-109): abroad in the fund's own currency (a unit price unit of scale one in that
 * currency, `unitPriceUnits`); on TASE in agorot, as TASE quotes a unit (ETF-92); none for a tracking fund, bought from its manager by
 * amount.
 */
const UNIT_PRICE_BY_KIND = { abroad: "fund-currency", "il-etf": "agorot", "tase-foreign": "agorot", "tase-unknown": "agorot", "il-tracking": null } as const satisfies Record<FundKind, "fund-currency" | UnitPriceUnit | null>;

/** The unit price unit that is a whole amount of a currency (`unitPriceUnits`, scale one); null where none is. */
function unitOfCurrency(code: string): UnitPriceUnit | null {
  for (const [u, read] of Object.entries(unitPriceUnits)) if (read.code === code && read.scale === 1 && isUnitPriceUnit(u)) return u;
  return null;
}

const BROKER_ID = /^custom-broker-[a-z0-9-]+$/;
const FUND_ID = /^custom-fund-[a-z0-9-]+$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const KINDS: readonly FundKind[] = ["il-tracking", "il-etf", "tase-foreign", "tase-unknown", "abroad"];

export const NAME_MAX = 60;
export const isCustomFund = (rec: Pick<FundRecord, "id">) => rec.id.startsWith("custom-fund-");
/** An Israeli fund has its fixed and variable fees and the trustee's; any other, or one whose kind is not known, one yearly charge. */
const threeFees = (k: FundKind) => REGISTERED[k] === "israel";
/** The one yearly charge's word: a foreign fund's, or, where the kind is not known, a word that names neither kind. */
const feeWord = (k: FundKind) => (REGISTERED[k] === "abroad" ? c.fields.yearly : REGISTERED[k] === "not-known" ? c.fields.fee : c.fields.fixed);

/**
 * Whether a fund's record is of a fund in Tel Aviv whose country the person did not say: an Israeli ETF or a foreign fund, not known which
 * (F-04), so it has no price (`customFundGaps`) and its row says its kind is not known (`kindOfFund`).
 */
export const kindNotKnown = (rec: Pick<FundRecord, "trading_currency_on_tase" | "domicile">): boolean => rec.trading_currency_on_tase !== null && rec.domicile === COUNTRY_NOT_SAID;

export const newFundId = () => newId("custom-fund-");

/**
 * The currency of a typed fund's record (F-65): an Israeli one the shekel; one bought abroad the currency the person said it is bought in
 * (`tradesIn`). Where they said none, which is the case of a foreign fund in Tel Aviv (bought in shekels; its own currency is not asked) and
 * of one bought abroad on an exchange not said, the fund's own currency is not known, and the run stands it in by its index's currency,
 * the dollar where the index is in shekels or is one the person added (as the page's generic fund abroad): a stand-in until the panel asks
 * it.
 */
function fundCurrencyOf(kind: FundKind, tradesIn: TradingCurrency | null, currencyOfIndex: string | null): string {
  const bought = foreignOf(tradesIn);
  if (bought) return bought;
  if (REGISTERED[kind] === "israel") return "NIS";
  return currencyOfIndex && !isShekel(currencyOfIndex) ? currencyOfIndex : "USD";
}

/**
 * Whether a fund's record is of a fund the person typed whose currency they did not say, so its record's stands in (`fundCurrencyOf`): a
 * foreign fund in Tel Aviv, and one bought abroad on an exchange not said. Nothing the page shows names that currency as theirs.
 */
export const currencyNotSaid = (rec: Pick<FundRecord, "id" | "trading_currency_on_tase" | "exchange" | "domicile">): boolean => isCustomFund(rec) && rec.domicile !== "IL" && (rec.trading_currency_on_tase !== null || rec.exchange === "unknown");

/** The foreign currency a fund is bought in, where the answer to where it is bought names one (`BUY_AT`); null for the shekel, or none said. */
const foreignOf = (tradesIn: TradingCurrency | null): TradingCurrency | null => (tradesIn && !isShekel(tradesIn) ? tradesIn : null);

/** The foreign currency an answer to where the fund is bought names; null for the shekel, or none named. */
export const boughtInAt = (at: BuyAt): string | null => foreignOf(BUY_AT[at].tradesIn);

/** Whether an answer to where the fund is bought says the currency it is bought in; "abroad, not sure where" says none, and the index's stands in. */
export const boughtInSaid = (at: BuyAt): boolean => BUY_AT[at].tradesIn !== null;

/** Whether the country question is asked after this answer to where the fund is bought: where it leaves more than one country open. */
export const asksCountry = (at: BuyAt | null): boolean => at === null || countriesAt(at).length > 1;

/**
 * The unit a typed fund's unit price is typed in (`UNIT_PRICE_BY_KIND`): abroad the fund's currency (`fundCurrencyOf`), on TASE agorot;
 * null where it is bought by amount, or is in a currency no unit price unit is an amount of.
 */
function unitPriceUnit(kind: FundKind, fundCurrency: string): UnitPriceUnit | null {
  const how = UNIT_PRICE_BY_KIND[kind];
  return how === "fund-currency" ? unitOfCurrency(fundCurrency) : how;
}

// ---------------------------------------------------------------- reading it back

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

/** `undefined`: the field is not a figure of this shape, so the entry is left out. `min`: the least it may be, 0 unless it may be below zero. */
function figure(raw: unknown, unit: ValueObject["unit"], max: number, min = 0): ValueObject | null | undefined {
  if (raw === null || raw === undefined) return null;
  const r = valueObject.safeParse(raw);
  if (!r.success || r.data.state !== "entered" || r.data.unit !== unit) return undefined;
  const v = r.data.value;
  if (typeof v !== "number" || !Number.isFinite(v) || v < min || v > max) return undefined;
  // the schema knows no `about`: kept, so the sheet of a figure still says what it is after a reload
  const about = isObj(raw) && typeof raw.about === "string" ? raw.about : undefined;
  return about ? ({ ...r.data, about } as ValueObject) : r.data;
}

const ANY_SUM = Number.MAX_SAFE_INTEGER;

const HOUSE_ID = /^[a-z0-9-]+$/;
const GROUP_KINDS = ["young", "soldier", "released", "student", "salary", "other"] as const;

/** `null`: no base (an entry from scratch); `undefined`: a base that is not the shape of one, so the entry is left out. */
function baseFrom(raw: unknown): BrokerBase | null | undefined {
  if (raw === undefined || raw === null) return null;
  if (!isObj(raw) || typeof raw.houseId !== "string" || !HOUSE_ID.test(raw.houseId) || typeof raw.houseName !== "string" || !raw.houseName.trim()) return undefined;
  let group: GroupCopy | null = null;
  if (raw.group !== null && raw.group !== undefined) {
    const g = raw.group;
    if (!isObj(g) || typeof g.name !== "string" || !g.name.trim() || !GROUP_KINDS.includes(g.kind as never) || typeof g.snapshot !== "string" || !DATE.test(g.snapshot) || !Array.isArray(g.prices) || g.prices.length === 0) return undefined;
    const prices = g.prices.map((p) => groupPrice.safeParse(p));
    if (prices.some((p) => !p.success)) return undefined;
    const kept = prices.map((p) => (p as { data: GroupCopy["prices"][number] }).data);
    // the fees whose price the person chose to use (own-account.ts, `GroupCopy.adopted`): only fees of the group's own prices count; an older entry has none
    const wanted = Array.isArray(g.adopted) ? (g.adopted as unknown[]) : [];
    const adopted = kept.map((p) => p.fee).filter((f, i, all) => wanted.includes(f) && all.indexOf(f) === i);
    // the group's own current-account price (F-102): a whole number of months, or none
    const ca = isObj(g.currentAccount) && Number.isInteger(g.currentAccount.exemptMonths) && (g.currentAccount.exemptMonths as number) > 0 ? { exemptMonths: g.currentAccount.exemptMonths as number, ...caSource(g.currentAccount.source) } : null;
    group = { name: g.name, kind: g.kind as GroupCopy["kind"], snapshot: g.snapshot, prices: kept, ...(adopted.length ? { adopted } : {}), ...(ca ? { currentAccount: ca } : {}) };
  }
  return { houseId: raw.houseId, houseName: raw.houseName, group };
}

/** Where the group's current-account price is printed (F-102), kept for the row's sources; a copy without it, or with a malformed one, has none. */
function caSource(raw: unknown): { source?: { url: string; title: string; page?: number } } {
  if (!isObj(raw) || typeof raw.url !== "string" || !raw.url || typeof raw.title !== "string" || !raw.title) return {};
  const page = Number.isInteger(raw.page) && (raw.page as number) > 0 ? { page: raw.page as number } : {};
  return { source: { url: raw.url, title: raw.title, ...page } };
}

/** `null`: the whole plan; `undefined`: not a number of years, so the entry is left out. */
function untilFrom(raw: unknown): number | null | undefined {
  if (raw === undefined || raw === null) return null;
  return typeof raw === "number" && Number.isFinite(raw) && raw > 0 && raw <= 100 ? raw : undefined;
}

/** The custom brokers of a document that pass the check; a bad entry is left out, never a reason to refuse the file. */
export function validCustomBrokers(list: unknown[]): CustomBroker[] {
  const out: CustomBroker[] = [];
  for (const b of list) {
    if (!isObj(b) || typeof b.id !== "string" || !BROKER_ID.test(b.id) || typeof b.name !== "string" || !b.name.trim() || typeof b.added !== "string" || !DATE.test(b.added) || out.some((x) => x.id === b.id)) continue;
    const tradePct = figure(b.tradePct, "pct_of_trade", 100);
    const tradeMin = figure(b.tradeMin, "nis_per_trade", ANY_SUM);
    const custodyPct = figure(b.custodyPct, "pct_per_year", 100);
    const custodyMin = figure(b.custodyMin, "nis_per_month", ANY_SUM);
    const fxPct = figure(b.fxPct, "pct_of_trade", 100);
    const monthlyFee = figure(b.monthlyFee, "nis_per_month", ANY_SUM);
    if (tradePct === undefined || tradeMin === undefined || custodyPct === undefined || custodyMin === undefined || fxPct === undefined || monthlyFee === undefined) continue;
    const s = b.sells;
    if (!isObj(s) || typeof s.israeli !== "boolean" || typeof s.abroad !== "boolean" || (!s.israeli && !s.abroad)) continue;
    const base = baseFrom(b.base);
    const untilYears = untilFrom(b.untilYears);
    if (base === undefined || untilYears === undefined) continue;
    out.push({ id: b.id, name: b.name, added: b.added, tradePct, tradeMin, custodyPct, custodyMin, fxPct, monthlyFee, sells: { israeli: s.israeli, abroad: s.abroad }, ...(base ? { base } : {}), ...(base && untilYears !== null ? { untilYears } : {}) });
  }
  return out;
}

/** The custom funds of a document that pass the check; a bad entry is left out, never a reason to refuse the file. */
export function validCustomFunds(list: unknown[]): CustomFund[] {
  const out: CustomFund[] = [];
  for (const f of list) {
    if (!isObj(f) || typeof f.id !== "string" || !FUND_ID.test(f.id) || typeof f.name !== "string" || !f.name.trim() || typeof f.indexId !== "string" || !f.indexId || typeof f.added !== "string" || !DATE.test(f.added) || out.some((x) => x.id === f.id)) continue;
    if (!KINDS.includes(f.kind as FundKind) || typeof f.hedged !== "boolean" || (f.number !== null && f.number !== undefined && typeof f.number !== "string")) continue;
    const kind = f.kind as FundKind;
    const fixed = figure(f.fixed, "pct_per_year", 100);
    const variable = figure(f.variable, "pct_per_year", 100);
    const trustee = figure(f.trustee, "pct_per_year", 100);
    if (fixed === undefined || variable === undefined || trustee === undefined) continue;
    const three = threeFees(kind);
    // every answer is the shape the panel saves, or the entry is left out: a payout, a country, a way of following the index, null where
    // not said
    const payout = f.payout === null ? null : PAYOUTS.includes(f.payout as FundPayout) ? (f.payout as FundPayout) : undefined;
    const yieldPct = payout === "distributing" ? figure(f.yield, "pct_per_year", 100) : null;
    const perYear = payout === "distributing" && f.perYear !== null ? (PER_YEAR.includes(f.perYear as PerYear) ? (f.perYear as PerYear) : undefined) : null;
    const tracking = f.tracking === null ? null : TRACKINGS.includes(f.tracking as FundTracking) ? (f.tracking as FundTracking) : undefined;
    if (payout === undefined || yieldPct === undefined || perYear === undefined || tracking === undefined) continue;
    // where it is bought and where it is registered: the kind, the exchange and the currency are one of the panel's answers (`BUY_AT`), and
    // the country one it leaves open that makes the same kind
    const exchange = f.exchange === undefined ? null : fundExchange.safeParse(f.exchange).data;
    const at = exchange === undefined ? null : placeOf(kind, exchange, f.tradesIn);
    const country = at ? countriesAt(at).find((x) => x === f.country) : undefined;
    if (!at || !country || kindOf(at, country) !== kind) continue;
    // a unit price in a unit its kind is not typed in, or not a price, is not read, and the fund is kept, with no price until one is entered (F-109)
    const unitPrice = unitPriceFrom(kind, f.unitPrice);
    // a gap, or an index's version, that is not the shape the panel saves is not read, and the fund is kept, as one saved before the question;
    // so is a hedged fund's single figure, which leaves its hedging cost out (`gapFormsFor`)
    const read = gapFrom(f.gap);
    const gap = read && gapFormsFor(f.hedged === true).includes(read.kind) ? read : null;
    const indexVersion = indexVersionFrom(f.indexVersion);
    out.push({ id: f.id, name: f.name, number: typeof f.number === "string" && f.number ? f.number : null, indexId: f.indexId, kind, fixed, variable: three ? variable : null, trustee: three ? trustee : null, hedged: f.hedged, ...(f.shekelIndex === true && !f.hedged ? { shekelIndex: true as const } : {}), payout, yield: yieldPct, perYear, country, tracking, ...(indexVersion ? { indexVersion } : {}), ...(gap ? { gap } : {}), ...(BUY_AT[at].exchange ? { exchange: BUY_AT[at].exchange } : {}), tradesIn: BUY_AT[at].tradesIn, ...(unitPrice ? { unitPrice } : {}), added: f.added });
  }
  return out;
}

/** The answer to where a fund is bought that its kind, exchange and currency make (`BUY_AT`); null where no answer makes them. */
function placeOf(kind: FundKind, exchange: FundExchange | null, tradesIn: unknown): BuyAt | null {
  return BUY_AT_IDS.find((a) => Object.values(BUY_AT[a].kinds).includes(kind) && BUY_AT[a].exchange === exchange && BUY_AT[a].tradesIn === tradesIn) ?? null;
}

/**
 * A saved gap (`EnteredGapAnswer`): a tracking difference within `GAP_MAX` either way, two returns over a period of at least a year, or up
 * to `GAP_ROWS_MAX` years each named once, each over before its returns were typed, with two returns; and a gap worked out from the returns
 * within `GAP_MAX` either way (`periodGap`, `yearsGap`); else null.
 */
function gapFrom(raw: unknown): EnteredGapAnswer | null {
  if (!isObj(raw)) return null;
  if (raw.kind === "difference") {
    const value = figure(raw.value, "pct_per_year", GAP_MAX, -GAP_MAX);
    return value ? { kind: "difference", value } : null;
  }
  if (raw.kind === "returns") {
    const fund = figure(raw.fund, "pct", PERIOD_RETURN_MAX, -100);
    const index = figure(raw.index, "pct", PERIOD_RETURN_MAX, -100);
    const years = figure(raw.years, "years", PERIOD_YEARS_MAX, PERIOD_YEARS_MIN);
    return fund && index && years && periodGap(fund.value as number, index.value as number, years.value as number) !== null ? { kind: "returns", fund, index, years } : null;
  }
  if (raw.kind !== "years" || !Array.isArray(raw.rows) || raw.rows.length === 0 || raw.rows.length > GAP_ROWS_MAX) return null;
  const rows: GapRow[] = [];
  for (const r of raw.rows as unknown[]) {
    if (!isObj(r) || !Number.isInteger(r.year) || (r.year as number) < GAP_ROW_FIRST_YEAR || rows.some((x) => x.year === r.year)) return null;
    const fund = figure(r.fund, "pct", PERIOD_RETURN_MAX, -100);
    const index = figure(r.index, "pct", PERIOD_RETURN_MAX, -100);
    if (!fund || !index || (r.year as number) > lastGapYear(fund.checked) || (r.year as number) > lastGapYear(index.checked)) return null;
    rows.push({ year: r.year as number, fund, index });
  }
  return yearsGap(rows.map((r) => ({ year: r.year, fund_pct: r.fund.value as number, tracking_pct: r.index.value as number }))) === null ? null : { kind: "years", rows };
}

/** The last calendar year a fund's table can print on a day: the one before it (F-92 (a) takes full years only). */
export const lastGapYear = (day: string): number => Number(day.slice(0, 4)) - 1;

/**
 * F-92 (a): the gap worked out from the fund's and its index's returns over a period, compounded to a year (`gapOverPeriod`); null over a
 * period shorter than a year, and where it comes out beyond `GAP_MAX` either way, the site's bound, or not a number.
 */
export function periodGap(fundPct: number, indexPct: number, years: number): number | null {
  return years < PERIOD_YEARS_MIN ? null : withinGap(gapOverPeriod(fundPct, indexPct, years));
}

/** F-92 (a): the mean of the yearly gaps (`gapToIndex`); null with no year, and where it comes out beyond `GAP_MAX` either way. */
const yearsGap = (years: readonly GapYear[]): number | null => withinGap(gapToIndex(years));

const withinGap = (pct: number | null): number | null => (pct !== null && Number.isFinite(pct) && Math.abs(pct) <= GAP_MAX ? pct : null);

/** A saved answer on the index's version (`IndexVersion`); else absent, as one saved before the question. */
const indexVersionFrom = (raw: unknown): IndexVersion | undefined => INDEX_VERSIONS.find((v) => v === raw);

/**
 * The gap a typed fund's record holds (`entered_tracking.gap`, F-92 (a)): the tracking difference as entered; the one worked out from the
 * two returns over their period (the engine's `gapOverPeriod`); or the mean of the yearly gaps (`gapToIndex`): a computed figure that lists
 * what it was worked out from.
 */
function gapValueOf(g: EnteredGapAnswer, today: string): ValueObject {
  const w = c.fields;
  switch (g.kind) {
    case "difference":
      return g.value;
    case "returns": {
      const [u, t, n] = [numberOf(g.fund), numberOf(g.index), numberOf(g.years)];
      const pct = u === null || t === null || n === null ? null : periodGap(u, t, n);
      if (pct === null) throw new Error("F-92 (a): a saved gap's returns and period are numbers, the period at least a year and the gap within GAP_MAX (gapFrom)");
      return computed(pct, "pct_per_year", "F-92", { [w.gapFund]: asSite(g.fund), [w.gapIndex]: asSite(g.index), [w.gapYears]: asSite(g.years) }, { today, about: w.gapFromReturns });
    }
    case "years": {
      const years = g.rows.map((r) => ({ year: r.year, fund_pct: numberOf(r.fund), tracking_pct: numberOf(r.index) }));
      const pct = years.every((y): y is GapYear => y.fund_pct !== null && y.tracking_pct !== null) ? yearsGap(years) : null;
      if (pct === null) throw new Error("F-92 (a): a saved gap's yearly returns are numbers, at least one year, the gap within GAP_MAX (gapFrom)");
      const inputs = Object.fromEntries(g.rows.flatMap((r) => [[w.gapRowFund(r.year), asSite(r.fund)], [w.gapRowIndex(r.year), asSite(r.index)]]));
      return computed(pct, "pct_per_year", "F-92", inputs, { today, about: w.gapFromYears });
    }
    default:
      return assertNever(g);
  }
}

/** A saved unit price, where it is a price above zero in a unit the fund's kind is typed in for some currency (`unitPriceUnit`); else null. */
function unitPriceFrom(kind: FundKind, raw: unknown): CustomFund["unitPrice"] | null {
  const unit = isObj(raw) ? raw.unit : undefined;
  if (!isUnitPriceUnit(unit) || unitPriceUnit(kind, unitPriceUnits[unit].code) !== unit) return null;
  const read = figure(raw, unit, ANY_SUM);
  return read && read.value !== 0 ? { ...read, unit } : null;
}

// ---------------------------------------------------------------- what a person typed

export interface FundDraft {
  name: string;
  number: string;
  /** Null: not answered yet; saving asks for it. */
  buyAt: BuyAt | null;
  /** Where the answer to `buyAt` leaves one country (`countriesAt`), that one; a new draft starts "not sure". */
  country: CountryAnswer;
  fixed: number | null;
  variable: number | null;
  trustee: number | null;
  /** Null: not chosen yet, on a foreign index; saving asks for it. On an Israeli index it is false and never asked. */
  hedged: boolean | null;
  /** On an index the person added: the third answer to the currency question, "המדד בשקלים" (hedged is then false). */
  shekelIndex: boolean;
  payout: FundPayout | null;
  yield: number | null;
  perYear: PerYear | null;
  tracking: FundTracking | null;
  /** How the index it measures itself against counts dividends; null: not answered. */
  indexVersion: IndexVersion | null;
  /** How the fund's document prints its gap, which the panel asks it as; a new draft starts with the tracking difference. */
  gapForm: GapForm;
  /** The tracking difference as typed, percent a year; null: not typed. */
  gap: number | null;
  /** The fund's and its index's cumulative returns over one period, percent, and its length in years, as typed; null: not typed. */
  gapReturns: { fund: number | null; index: number | null; years: number | null };
  /** The yearly rows as typed, the year and the two returns of each, percent; null: not typed. A new draft starts with one empty row. */
  gapRows: readonly DraftGapRow[];
  /** As typed, with the unit it was typed in (`unitPriceUnit` of the kind it was typed for); null: not typed. */
  unitPrice: DraftUnitPrice | null;
  /**
   * The answer the fund's number filled, which the panel says so beside (fund-number.ts `draftWithNumber`): the country from an ISIN's
   * letters. A choice the person makes clears it.
   */
  fromNumber: { country: boolean };
}

export interface DraftGapRow {
  year: number | null;
  fund: number | null;
  index: number | null;
}

export interface DraftUnitPrice {
  value: number;
  unit: UnitPriceUnit;
}

const norm = (s: string) => s.trim().replace(/\s+/g, " ");

/**
 * A saved fund's draft, or a new one: `start` the first question's two answers it opens with (the panel's "save and add another" keeps
 * them); `israeliIndex`: a fund on an Israeli index has no currency to neutralise, so it starts and stays unhedged.
 */
export const fundDraftOf = (f: CustomFund | null, start: { buyAt: BuyAt | null; country: CountryAnswer } = { buyAt: null, country: "unsure" }, israeliIndex = false): FundDraft =>
  f
    ? { name: f.name, number: f.number ?? "", buyAt: buyAtOf(f), country: f.country, fixed: numberOf(f.fixed), variable: numberOf(f.variable), trustee: numberOf(f.trustee), hedged: f.hedged, shekelIndex: f.shekelIndex === true, payout: f.payout, yield: numberOf(f.yield), perYear: f.perYear, tracking: f.tracking, indexVersion: f.indexVersion ?? null, ...draftGapOf(f.gap), unitPrice: draftPriceOf(f.unitPrice), fromNumber: NOT_FROM_NUMBER }
    : { name: "", number: "", ...start, fixed: null, variable: null, trustee: null, hedged: israeliIndex ? false : null, shekelIndex: false, payout: null, yield: null, perYear: null, tracking: null, indexVersion: null, ...draftGapOf(undefined), unitPrice: null, fromNumber: NOT_FROM_NUMBER };

/** A draft no answer of which its number filled. */
const NOT_FROM_NUMBER: FundDraft["fromNumber"] = { country: false };

/** An empty yearly row, as the panel adds one. */
export const EMPTY_GAP_ROW: DraftGapRow = { year: null, fund: null, index: null };

/** A saved gap as the draft's fields; none, the draft's start. */
function draftGapOf(g: EnteredGapAnswer | undefined): Pick<FundDraft, "gapForm" | "gap" | "gapReturns" | "gapRows"> {
  const start = { gapForm: "difference" as const, gap: null, gapReturns: { fund: null, index: null, years: null }, gapRows: [EMPTY_GAP_ROW] };
  if (!g) return start;
  switch (g.kind) {
    case "difference":
      return { ...start, gap: numberOf(g.value) };
    case "returns":
      return { ...start, gapForm: "returns", gapReturns: { fund: numberOf(g.fund), index: numberOf(g.index), years: numberOf(g.years) } };
    case "years":
      return { ...start, gapForm: "years", gapRows: g.rows.map((r) => ({ year: r.year, fund: numberOf(r.fund), index: numberOf(r.index) })) };
    default:
      return assertNever(g);
  }
}

/** Whether a yearly row is wholly typed. */
const rowTyped = (r: DraftGapRow): r is { year: number; fund: number; index: number } => r.year !== null && r.fund !== null && r.index !== null;

/** Whether a draft's yearly rows each name a different year, as one fund's table does. */
export const gapRowsDistinct = (rows: readonly DraftGapRow[]): boolean => new Set(rows.map((r) => r.year).filter((y) => y !== null)).size === rows.filter((r) => r.year !== null).length;

/**
 * The gap a draft saves, in the form it is asked in; none where that form is not wholly typed, or what it gives is no gap (`draftGapBeyond`).
 * Of the yearly rows, the ones wholly typed, where each names a different year from `GAP_ROW_FIRST_YEAR` to the last that is over. The panel
 * saves no draft whose gap has a problem (`gapProblemOf`), so a row or a period typed in part never drops out unseen.
 */
function gapOfDraft(d: FundDraft, today: string): EnteredGapAnswer | null {
  const w = c.fields;
  if (draftGapBeyond(d, today)) return null;
  const form = gapFormOf(d);
  switch (form) {
    case "difference":
      return d.gap === null || Math.abs(d.gap) > GAP_MAX ? null : { kind: "difference", value: entered(d.gap, "pct_per_year", today, w.gap) };
    case "returns": {
      const r = d.gapReturns;
      if (r.fund === null || r.index === null || r.years === null || r.years < PERIOD_YEARS_MIN || r.years > PERIOD_YEARS_MAX) return null;
      return { kind: "returns", fund: entered(r.fund, "pct", today, w.gapFund), index: entered(r.index, "pct", today, w.gapIndex), years: entered(r.years, "years", today, w.gapYears) };
    }
    case "years": {
      const rows = d.gapRows.filter(rowTyped);
      if (rows.length === 0 || !gapRowsDistinct(d.gapRows) || rows.some((r) => r.year < GAP_ROW_FIRST_YEAR || r.year > lastGapYear(today))) return null;
      return { kind: "years", rows: rows.map((r) => ({ year: r.year, fund: entered(r.fund, "pct", today, w.gapRowFund(r.year)), index: entered(r.index, "pct", today, w.gapRowIndex(r.year)) })) };
    }
    default:
      return assertNever(form);
  }
}

/**
 * Whether a draft's returns, wholly typed in the form it is asked in, work out to no gap: over a period of at least a year, or year by year,
 * beyond `GAP_MAX` either way (`periodGap`, `yearsGap`); the panel says so under them, and the draft saves no gap.
 */
export function draftGapBeyond(d: FundDraft, today: string): boolean {
  const form = gapFormOf(d);
  if (form === "returns") {
    const r = d.gapReturns;
    return r.fund !== null && r.index !== null && r.years !== null && r.years >= PERIOD_YEARS_MIN && periodGap(r.fund, r.index, r.years) === null;
  }
  if (form !== "years") return false;
  const rows = d.gapRows.filter(rowTyped).filter((r) => r.year >= GAP_ROW_FIRST_YEAR && r.year <= lastGapYear(today));
  return rows.length > 0 && yearsGap(rows.map((r) => ({ year: r.year, fund_pct: r.fund, tracking_pct: r.index }))) === null;
}

/**
 * What holds a draft's save in its gap, in the form it is asked in: returns typed in part (`partial`: a period's returns or length, or a
 * yearly row's year or returns, some typed and some not); rows that name a year twice (`twice`); or returns that work out to no gap
 * (`beyond`, `draftGapBeyond`). Null where the gap saves as typed, or nothing of it is typed. A tracking difference is checked by its own
 * field.
 */
export type GapProblem = "partial" | "twice" | "beyond";
export function gapProblemOf(d: FundDraft, today: string): GapProblem | null {
  const form = gapFormOf(d);
  const some = (xs: readonly (number | null)[]) => xs.some((x) => x !== null) && xs.some((x) => x === null);
  if (form === "returns" && some([d.gapReturns.fund, d.gapReturns.index, d.gapReturns.years])) return "partial";
  if (form === "years") {
    if (d.gapRows.some((r) => some([r.year, r.fund, r.index]))) return "partial";
    if (!gapRowsDistinct(d.gapRows)) return "twice";
  }
  return draftGapBeyond(d, today) ? "beyond" : null;
}

/** The kind a draft makes, or null before the first question is answered. */
export const draftKind = (d: Pick<FundDraft, "buyAt" | "country">): FundKind | null => (d.buyAt ? kindOf(d.buyAt, d.country) : null);

/** The unit a draft's unit price is typed in (`unitPriceUnit`); null before its kind is known, or where it is bought by amount. */
export function draftPriceUnit(d: Pick<FundDraft, "buyAt" | "country">, currencyOfIndex: string | null): UnitPriceUnit | null {
  const kind = draftKind(d);
  return d.buyAt && kind ? unitPriceUnit(kind, fundCurrencyOf(kind, BUY_AT[d.buyAt].tradesIn, currencyOfIndex)) : null;
}

function draftPriceOf(v: CustomFund["unitPrice"]): DraftUnitPrice | null {
  const value = v ? numberOf(v) : null;
  return v && value !== null ? { value, unit: v.unit } : null;
}

/**
 * The draft with another answer to where it is bought or where it is registered: a country the new answer closes gives way to the one it
 * leaves (Israel from the manager), or to "not sure"; a unit price typed in another unit than the new one's is not a price in it, and is
 * cleared (F-109).
 */
export function draftWithPlace(d: FundDraft, place: { buyAt: BuyAt; country: CountryAnswer }, currencyOfIndex: string | null): FundDraft {
  const open = countriesAt(place.buyAt);
  const [only] = open;
  const country = open.includes(place.country) ? place.country : open.length === 1 && only ? only : "unsure";
  const next = { ...d, buyAt: place.buyAt, country };
  return { ...next, unitPrice: d.unitPrice?.unit === draftPriceUnit(next, currencyOfIndex) ? d.unitPrice : null };
}

/** What holds a save: the four `fundErrors` finds, and a problem in the gap (`gapProblemOf`), which the gap's question says under it. */
export type EntryError = "name-empty" | "name-taken" | "hedged-none" | "place-none" | "gap";

/** A name is required and not taken by another fund of the index; where it is bought and a currency answer are required. A typed number is checked by its own field. */
export function fundErrors(d: FundDraft, others: readonly { id: string; name: string }[], id: string | null): EntryError[] {
  const out: EntryError[] = [];
  const name = norm(d.name);
  if (!name) out.push("name-empty");
  else if (others.some((x) => x.id !== id && norm(x.name) === name)) out.push("name-taken");
  if (d.hedged === null) out.push("hedged-none");
  if (d.buyAt === null) out.push("place-none");
  return out;
}

const vo = (v: number | null, unit: ValueObject["unit"], today: string, about: string): ValueObject | null => (v === null ? null : entered(v, unit, today, about));

/**
 * A draft whose first question is answered (`fundErrors` holds a save until it is), as the fund it saves. `currencyOfIndex`: the currency
 * of the index the fund is on, which stands in for a foreign fund's own currency where the person said none (`fundCurrencyOf`), and so sets
 * the unit its unit price is typed in (`unitPriceUnit`). A unit price typed in another unit is not a price in this one, and is not saved.
 * `before`: the fund as saved, whose unit price keeps its date where its value is the same (F-65: dated the day it was typed).
 */
export function fundFromDraft(d: FundDraft & { buyAt: BuyAt }, id: string, indexId: string, today: string, currencyOfIndex: string | null = null, before: CustomFund | null = null): CustomFund {
  const w = c.fields;
  const kind = kindOf(d.buyAt, d.country);
  const at = BUY_AT[d.buyAt];
  const three = threeFees(kind);
  const priceUnit = draftPriceUnit(d, currencyOfIndex);
  const typed = priceUnit && d.unitPrice && d.unitPrice.unit === priceUnit && d.unitPrice.value !== 0 ? { value: d.unitPrice.value, unit: priceUnit } : null;
  const kept = typed && before?.unitPrice && before.unitPrice.unit === typed.unit && before.unitPrice.value === typed.value ? before.unitPrice : null;
  const gap = gapOfDraft(d, today);
  return {
    id,
    name: norm(d.name).slice(0, NAME_MAX),
    number: norm(d.number) || null,
    indexId,
    kind,
    fixed: vo(d.fixed, "pct_per_year", today, feeWord(kind)),
    variable: three ? vo(d.variable, "pct_per_year", today, w.variable) : null,
    trustee: three ? vo(d.trustee, "pct_per_year", today, w.trustee) : null,
    hedged: d.hedged === true,
    ...(d.shekelIndex && d.hedged !== true ? { shekelIndex: true as const } : {}),
    payout: d.payout,
    yield: d.payout === "distributing" ? vo(d.yield, "pct_per_year", today, w.yield) : null,
    perYear: d.payout === "distributing" ? d.perYear : null,
    country: d.country,
    tracking: d.tracking,
    ...(d.indexVersion ? { indexVersion: d.indexVersion } : {}),
    ...(gap ? { gap } : {}),
    ...(at.exchange ? { exchange: at.exchange } : {}),
    tradesIn: at.tradesIn,
    ...(typed ? { unitPrice: kept ?? { ...entered(typed.value, typed.unit, today, w.unitPrice), unit: typed.unit } } : {}),
    added: today,
  };
}

/** The benchmark of a typed fund's record (`entered_tracking.benchmark`) from the answer on its index's version: "not sure" is unstated. */
const BENCHMARK_OF = { net: "net", gross: "gross", unsure: "unstated" } as const satisfies Record<IndexVersion, NonNullable<FundRecord["entered_tracking"]>["benchmark"]>;

// ---------------------------------------------------------------- what the row says

/** A term of a fund for its row: the figures typed, and the words of what was left empty and so is not known. */
export interface EntryTerm {
  id: string;
  word: string;
  /** The figures of the term that were typed, with the word before each. */
  figures: { before: string | null; value: SiteValue }[];
}

const asSite = (v: ValueObject) => v as SiteValue;

/** A fund's terms: the fees typed, and the words of those left empty, which are not known (D56). */
export function fundTerms(f: CustomFund): { shown: EntryTerm[]; empty: string[] } {
  const w = c.fields;
  const parts: [string, string, ValueObject | null][] = threeFees(f.kind) ? [["fixed", w.fixed, f.fixed], ["variable", w.variable, f.variable], ["trustee", w.trustee, f.trustee]] : [["fixed", feeWord(f.kind), f.fixed]];
  const shown: EntryTerm[] = [];
  const empty: string[] = [];
  for (const [id, word, v] of parts) {
    if (v === null) empty.push(word);
    else shown.push({ id, word, figures: [{ before: null, value: asSite(v) }] });
  }
  // a yield left empty is not zero: the fund then has no price, and its row says why
  if (f.payout === "distributing" && f.yield) shown.push({ id: "yield", word: w.yield, figures: [{ before: null, value: asSite(f.yield) }] });
  // the gap entered, which the run reads in place of the site's reading of the tax inside the fund (F-92 (a), F-133 (b)): as typed, or the
  // yearly gap worked out from a period's returns or the years', whose sheet lists them
  if (f.gap) shown.push({ id: "gap", word: w.gap, figures: [{ before: null, value: asSite(gapValueOf(f.gap, f.added)) }] });
  // a unit price left empty on a fund bought on an exchange leaves it no price (F-109), and its row says why
  if (f.unitPrice) shown.push({ id: "unitPrice", word: w.unitPrice, figures: [{ before: null, value: asSite(f.unitPrice) }] });
  return { shown, empty };
}

// ---------------------------------------------------------------- to what the page prices

/** A typed Israeli fund's status as a foreign-investment fund (data-schema §3.5): not known, since the site read none of its documents. */
const notKnownStatus = (added: string): ValueObject => ({
  value: null,
  unit: "text",
  source: { url: "local", title: "הזנתם", publisher: "אתם", strength: "entered" },
  checked: added,
  effective_from: null,
  effective_to: null,
  update_rule: "provider-set",
  rule_ids: ["TXS-14"],
  state: "entered",
  notes: "a fund the person typed: the site read none of its documents, so whether it is a foreign-investment fund is not known (F-04)",
});

/**
 * A fund as the record of its kind, with what the person said of it and nothing more: a payout not said is null, and the page lists the
 * fund without a price. Its currency is `fundCurrencyOf`'s: the one it is bought in abroad, as the person said it. An empty fee stays empty:
 * a fee not known, so the fund has no price (`customFundGaps`).
 */
export function recordOfFund(f: CustomFund, currencyOfIndex: string | null): FundRecord {
  const israeli = REGISTERED[f.kind] === "israel";
  return {
    id: f.id,
    names: { en: [], he: [f.name], tase: [] },
    identifiers: { isin: null, tase_number: f.number, cusip: null, ticker: {} },
    manager: "",
    // another country, or not said, is no country a rule reads (`DOMICILE_OF`)
    domicile: DOMICILE_OF[f.country],
    // instrumentClassOf reads the two Israeli kinds from these words
    legal_form: israeli ? copy.typeTags[f.kind]! : c.kinds[f.kind]!,
    exposure_id: f.indexId,
    currency: fundCurrencyOf(f.kind, f.tradesIn, currencyOfIndex),
    trading_currency_on_tase: f.kind === "abroad" ? null : "NIS",
    distribution_policy: f.payout,
    // TXS-14, F-04: whether a typed Israeli fund is a foreign-investment fund is not known (no document of it was read), so its status is
    // null and, on an index in a foreign currency, it is run under both readings of TXS OQ26, as a collected fund whose status is not known
    tax_status: { il_fund_tax_track: israeli ? "exempt" : null, ...(israeli ? { foreign_investment_fund: notKnownStatus(f.added) } : {}) },
    fees: { fixed_management: f.fixed, variable_management: israeli ? f.variable : null, trustee: israeli ? f.trustee : null, tracking_difference_12m: null, median_spread: null, fund_level_withholding_drag: null },
    dimensions: {},
    prospectus: { url: "local", date: null },
    ...(f.hedged ? { hedged: true } : {}),
    ...(f.payout === "distributing" && f.yield && f.perYear ? { distribution: { yield: f.yield, per_year: f.perYear } } : {}),
    ...(f.tracking ? { replication: { method: f.tracking, source: { url: "local", checked: f.added } } } : {}),
    // F-92 (a), F-133 (a): the index's version and the gap as the person said them, which F-92 (b) and F-133 read as they read a collected
    // fund's `tracking_record`; a version not said, or "not sure", is unstated, and a gap against it runs at the net reading (F-92 (d))
    ...(f.indexVersion || f.gap ? { entered_tracking: { benchmark: BENCHMARK_OF[f.indexVersion ?? "unsure"], ...(f.gap ? { gap: gapValueOf(f.gap, f.added) } : {}) } } : {}),
    // F-65, F-109, F-128: the exchange abroad as the person said it; not said, it is not known wherever the fund is registered: a US fund
    // lists in the United States (ETF-93), but nothing says only there (ETF OQ42), and another's issuer is not known (ETF-95: Irish law does
    // not fix the market). The unit price as they typed it
    ...(f.kind === "abroad" ? { exchange: f.exchange ?? ("unknown" as const) } : {}),
    ...(f.unitPrice ? { share_price: f.unitPrice } : {}),
    snapshot: f.added,
  };
}

/** F-109: a fund bought in whole units whose record holds no unit price: a collected one is priced by amount, and its row says so; a typed one has no price (`customFundGaps`). */
export const unitPriceMissing = (rec: FundRecord, option: OptionId): boolean => option !== "il-tracking" && typeof rec.share_price?.value !== "number";

/**
 * Why a fund the person typed has no price, every reason, from what they said of it and the option it is listed under, in the order the
 * page names the first (its row says one); none: nothing they left out stops it. The page and the panel's checklist both read it.
 */
export type CustomFundGap = "fee-unknown" | "unit-price-unknown" | "tase-country-unknown" | "payout-unknown" | "need-yield" | "domicile-unknown" | "no-hedge-entered";
export function customFundGaps(rec: FundRecord, option: OptionId): CustomFundGap[] {
  const out: CustomFundGap[] = [];
  // a fee left empty is not known (D56): a foreign fund has its one yearly charge, an Israeli one its three fees
  const fees = rec.domicile === "IL" ? [rec.fees.fixed_management, rec.fees.variable_management, rec.fees.trustee] : [rec.fees.fixed_management];
  if (fees.some((v) => !v)) out.push("fee-unknown");
  // a fund bought on an exchange is bought in whole units (F-109): by amount, with no unit price, it would buy fractions the exchange does
  // not sell, which flatters it, and no bound is cautious for a price, so it has none until the price is entered
  if (unitPriceMissing(rec, option)) out.push("unit-price-unknown");
  // in Tel Aviv the country decides whether the fund is an Israeli ETF or a foreign fund, which are taxed apart (F-04): not said, no price
  if (kindNotKnown(rec)) out.push("tase-country-unknown");
  if (rec.distribution_policy === null) out.push("payout-unknown");
  // a hedged fund's cost is mostly its gap (F-92 (c)): it is priced on the gap entered, which F-92 (d) always compares, against the version
  // said or, not said, at the net reading
  if (rec.hedged === true && !rec.entered_tracking?.gap) out.push("no-hedge-entered");
  if (rec.distribution_policy === "distributing") {
    // the tax on a distribution is known by the fund's country (F-20, the engine's `distributionTaxKnown`): a country not named or not
    // said has no price
    if (!distributionTaxKnown(rec.domicile) && !out.includes("tase-country-unknown")) out.push("domicile-unknown");
    if (!rec.distribution) out.push("need-yield");
  }
  return out;
}

/** The figures a run on an entry rests on, for its provenance sheet: only what was typed. */
function inputsOf(terms: { shown: EntryTerm[] }, owner: string): Record<string, SiteValue> {
  const out: Record<string, SiteValue> = {};
  for (const t of terms.shown) for (const x of t.figures) out[`${owner}: ${x.value.about ?? t.word}`] = x.value;
  return out;
}

export interface EnteredInBundle {
  /**
   * By account id: an account built on a house, priced on that house's list with its own prices over it (F-101), its tariff built per run.
   * No page fills it: the move tests price a typed account through it, their oracle for what it left before its move into a deal
   * (deal-account/move-fixtures.ts). `bases` likewise.
   */
  layered: Record<string, NonNullable<ProviderInput["layered"]>>;
  /** By account id: the house such an account stands on. It is priced where that house is, on that house's own reading of its price list, and nowhere else. */
  bases?: Record<string, string>;
  /** By account or fund id: what its run's provenance sheet lists. */
  inputs: Record<string, Record<string, SiteValue>>;
  /**
   * What a fund on a custom index needs of its index: no exposure record exists for one (F-65). Its currency is not known: a foreign one
   * stands in, which a fund bought in a foreign currency replaces with its own (invest.ts `exposureOf`). F-107's inputs where the person
   * named a region with a rule and typed its yield (`dividendsOfTyped`).
   */
  exposures: Record<string, Pick<ExposureRecord, "id" | "cash_like" | "currency"> & { dividends?: AddedDividends; dividendYield?: ValueObject }>;
  /** The person's funds whose index they said is in shekels: each runs on a shekel index and carries no currency label. */
  shekelFunds: string[];
  /**
   * By fund id: the foreign currency the person said a fund is bought in (`foreignOf` its `tradesIn`). On an index they added, whose currency the site
   * does not know, the fund's run moves with it and its label names it (invest.ts `exposureOf`, `indexSeenBy`).
   */
  boughtIn: Record<string, string>;
}

// an index the person added says nothing of its currency: a foreign one in dollars, as the page's generic fund abroad; a fund whose index
// they said is in shekels runs on a shekel index of its own (shekelFunds, read by fundSpec)
const customExposures = (indices: readonly CustomIndex[]): EnteredInBundle["exposures"] =>
  Object.fromEntries(
    indices.map((i) => {
      const dividends = dividendsOfTyped(i);
      // the yield as typed, an entered value, which the figure of the tax inside a fund on the index lists among its inputs
      return [i.id, { id: i.id, cash_like: false, currency: "USD", ...(dividends && i.dividendYield ? { dividends, dividendYield: i.dividendYield } : {}) }];
    }),
  );

/**
 * The currency a typed fund on an index the person added moves with, since the site does not know the index's own (F-65): none where they
 * said the index is in shekels; else the foreign currency they said the fund is bought in; else the stand-in of `customExposures`. The page's
 * run (invest.ts `exposureOf`), its labels (`indexSeenBy`) and the panel's preview each read it here.
 */
export type AddedIndexCurrency = { kind: "shekel" } | { kind: "bought-in"; currency: string } | { kind: "stand-in" };
export function addedIndexCurrency(fund: { shekelIndex: boolean; boughtIn: string | null }): AddedIndexCurrency {
  if (fund.shekelIndex) return { kind: "shekel" };
  return fund.boughtIn ? { kind: "bought-in", currency: fund.boughtIn } : { kind: "stand-in" };
}

/** The currency of the index a typed fund is on: a collected index's, else a custom one's (`customExposures`); null where neither holds it. */
const indexCurrencyOf = (bundle: Pick<IndicesBundle, "exposures">, exposures: EnteredInBundle["exposures"], f: CustomFund): string | null =>
  bundle.exposures.find((e) => e.id === f.indexId)?.currency ?? exposures[f.indexId]?.currency ?? null;

/**
 * The person's funds as the page reads them: a unit price in another unit than the one the fund is typed in at its currency
 * (`unitPriceUnit`, `fundCurrencyOf`; a price in dollars on a fund that stands in its euro index's currency) is not read, and the fund is
 * bought by amount, as on a reload (`validCustomFunds`). The same array where every price fits.
 */
export function fundsAsRead(bundle: Pick<IndicesBundle, "exposures">, funds: readonly CustomFund[], indices: readonly CustomIndex[] = []): readonly CustomFund[] {
  const exposures = customExposures(indices);
  const fits = (f: CustomFund) => !f.unitPrice || f.unitPrice.unit === unitPriceUnit(f.kind, fundCurrencyOf(f.kind, f.tradesIn, indexCurrencyOf(bundle, exposures, f)));
  if (funds.every(fits)) return funds;
  return funds.map((f) => {
    if (fits(f)) return f;
    const read = { ...f };
    delete read.unitPrice;
    return read;
  });
}

/** The bundle with the person's funds in it, as read (`fundsAsRead`). Nothing entered: the same object, so the page prices nothing again. */
export function withCustomEntries(bundle: IndicesBundle, typedFunds: readonly CustomFund[], indices: readonly CustomIndex[] = []): IndicesBundle {
  if (typedFunds.length === 0) return bundle;
  const funds = fundsAsRead(bundle, typedFunds, indices);
  const exposures = customExposures(indices);
  const currencyOf = (f: CustomFund) => indexCurrencyOf(bundle, exposures, f);
  const held = bundle.entered;
  return {
    ...bundle,
    funds: [...bundle.funds, ...funds.map((f) => recordOfFund(f, currencyOf(f)))],
    entered: {
      layered: held?.layered ?? {},
      ...(held?.bases ? { bases: held.bases } : {}),
      inputs: { ...held?.inputs, ...Object.fromEntries(funds.map((f) => [f.id, inputsOf(fundTerms(f), f.name)] as const)) },
      exposures: { ...held?.exposures, ...exposures },
      shekelFunds: [...(held?.shekelFunds ?? []), ...funds.filter((f) => f.shekelIndex).map((f) => f.id)],
      boughtIn: { ...held?.boughtIn, ...Object.fromEntries(funds.flatMap((f) => { const ccy = foreignOf(f.tradesIn); return ccy ? [[f.id, ccy] as const] : []; })) },
    },
  };
}
