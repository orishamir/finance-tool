// A fund the person types on the index page (D44), and the securities accounts typed there before a deal took their place. Kept in the
// saved state, every figure an entered value object. In memory a fund becomes what the page already prices, a `FundRecord` of its kind
// (F-65), so no second calculation exists; `withCustomEntries` adds the funds to one copy of the bundle, which only the index page uses. A
// typed account is read back only to move it into a deal (the move, method §10.4; lib/deal-account/move.ts).
//
// state.ts reads this file on every page, so it takes invest.ts and providers.ts for their types only; of the engine it runs only the
// fund-country table F-20 reads (`distributionTaxKnown`, `countryTaxesInFee`), F-92 (a)'s own gap functions, the yearly gap
// (`gapOverPeriod`, `gapToIndex`), and F-133 (f)'s, what the net version took off (`deductionOverPeriod`, `deductionOverYears`).
import { assertNever, fundExchange, groupPrice, isShekel, isUnitPriceUnit, unitPriceUnits, valueObject, type ExposureRecord, type FundExchange, type FundRecord, type UnitPriceUnit, type ValueObject } from "@finance-tool/schema";
import { countryTaxesInFee, deductionOverPeriod, deductionOverYears, distributionTaxKnown, gapOverPeriod, gapToIndex, readsMeasuredDeduction, type AddedDividends, type CountryTax, type GapYear, type GrossNetYear, type ProviderInput } from "@finance-tool/engine";
import { invest as copy } from "../copy";
import type { CustomIndex, OptionId } from "./invest";
import { dividendsOfTyped, type IndexFacts } from "./index-region";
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

/**
 * A fund the person typed, its five answers given (`AnsweredDraft`). Null in `variable` and `trustee`: a foreign fund, which has one yearly
 * charge, held in `fixed`.
 */
export interface CustomFund {
  id: string;
  name: string;
  /** As typed: shown, never linked (the site cannot say it exists). */
  number: string | null;
  /** The index it was added on: an exposure id, or a custom index's id. */
  indexId: string;
  kind: OptionId;
  fixed: ValueObject;
  variable: ValueObject | null;
  trustee: ValueObject | null;
  hedged: boolean;
  /** On an index the person added: they said the index is in shekels, so the fund moves with no foreign currency (the
   *  question moved from the index to the fund). Never with a hedge. */
  shekelIndex?: true;
  /** What it does with dividends and interest, as the person said. */
  payout: FundPayout;
  /** A distributing fund's yield, percent a year, and the payments a year; null: not typed. */
  yield: ValueObject | null;
  perYear: PerYear | null;
  /** Where it is registered (`CountryAnswer`): Israel for an Israeli kind. */
  country: CountryAnswer;
  /** How it follows its index (`replication.method` of its record, which F-107 and F-133 read). */
  tracking: FundTracking;
  /** How the index it measures itself against counts dividends, as the person said (`IndexVersion`); absent: not answered. */
  indexVersion?: IndexVersion;
  /** The gap to its index the person entered (F-92 (a), `EnteredGapAnswer`); absent: not entered. */
  gap?: EnteredGapAnswer;
  /** A fund bought abroad: the exchange of the line it is bought on (`BUY_AT`). */
  exchange?: FundExchange;
  /** The currency it is bought in, from where the person said they buy it (`BUY_AT`): the shekel from its manager and in Tel Aviv, the line's abroad. */
  tradesIn: TradingCurrency;
  /** A fund bought on an exchange: the price of one unit in the unit its place takes (`unitPriceUnit`), dated the day it was typed; absent: not typed (F-109). */
  unitPrice?: ValueObject & { unit: UnitPriceUnit };
  added: string;
}

/**
 * A fund saved before a save asked for every one of the five answers, which lacks at least one: kept on the device as it was saved, never
 * given a guessed answer, never priced, and opened as a draft that asks for what it lacks (`fundDraftOf`). Null in an answer: not given.
 */
export interface IncompleteFund {
  incomplete: true;
  id: string;
  name: string;
  number: string | null;
  indexId: string;
  buyAt: BuyAt | null;
  country: CountryAnswer | null;
  fixed: ValueObject | null;
  variable: ValueObject | null;
  trustee: ValueObject | null;
  hedged: boolean;
  shekelIndex?: true;
  payout: FundPayout | null;
  yield: ValueObject | null;
  perYear: PerYear | null;
  tracking: FundTracking | null;
  indexVersion?: IndexVersion;
  gap?: EnteredGapAnswer;
  unitPrice?: ValueObject & { unit: UnitPriceUnit };
  added: string;
}

/** A fund the state holds: one with its five answers, which the page prices, or one that lacks some (`IncompleteFund`). */
export type SavedFund = CustomFund | IncompleteFund;
export const isIncomplete = (f: SavedFund): f is IncompleteFund => "incomplete" in f;
/** The saved funds with their five answers, the ones the page prices. */
export const answeredFunds = (funds: readonly SavedFund[]): CustomFund[] => funds.filter((f): f is CustomFund => !isIncomplete(f));

export type FundPayout = "accumulating" | "distributing";
/** Where a kind of fund is registered, as far as the answers say: in Israel, outside it, or, in a draft before they say it, not known. */
export type Registered = "israel" | "abroad" | "not-known";
const REGISTERED = { "il-tracking": "israel", "il-etf": "israel", "tase-foreign": "abroad", abroad: "abroad" } as const satisfies Record<OptionId, Registered>;
/** Where a kind of fund is registered (`REGISTERED`); before the answers make a kind, not known. */
export const registeredOf = (k: OptionId | null): Registered => (k ? REGISTERED[k] : "not-known");
/** The country question's answers: a country the site has rules for, or another country. */
export type CountryAnswer = "IL" | "IE" | "LU" | "US" | "other";
/** Every answer, in the panel's order. */
export const COUNTRIES: readonly CountryAnswer[] = ["IL", "IE", "LU", "US", "other"];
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
/**
 * One calendar year of a fund's own table of yearly returns: the year, the fund's return and its index's, percent; and, against the net
 * version of an index the person added with a region, the index's gross return that year where they gave it (`gross`, F-133 (f)), on every
 * row or none.
 */
interface GapRow {
  year: number;
  fund: ValueObject;
  index: ValueObject;
  gross?: ValueObject;
}
/**
 * A gap to its index the person entered for a fund (F-92 (a)), as its own document prints it: the tracking difference itself (`difference`,
 * percent a year after every cost the fund bore, below zero where the fund did worse than its index); the fund's and its index's cumulative
 * returns over one period, percent, with the period's length in years (`returns`); or the fund's and its index's returns year by year
 * (`years`). Beside returns against the net version, the index's gross return over the same period or in each year may stand (`gross`, F-133
 * (f)), never below the net one; a tracking difference has no net return beside it, so it carries none.
 */
type EnteredGapAnswer = { kind: "difference"; value: ValueObject } | { kind: "returns"; fund: ValueObject; index: ValueObject; years: ValueObject; gross?: ValueObject } | { kind: "years"; rows: readonly GapRow[] };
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

/**
 * Where the person buys the fund, the panel's first question: from its manager, on the Tel Aviv exchange in shekels, or abroad on a line,
 * an exchange and the currency bought in on it (F-65).
 */
export type BuyAt = "manager" | "tase" | "us-usd" | "europe-eur" | "europe-usd";
export const BUY_IN_ISRAEL: readonly BuyAt[] = ["manager", "tase"];
export const BUY_ABROAD: readonly BuyAt[] = ["us-usd", "europe-eur", "europe-usd"];
const BUY_AT_IDS: readonly BuyAt[] = [...BUY_IN_ISRAEL, ...BUY_ABROAD];

/**
 * The country question as an answer to where the fund is bought leaves it: the answers open, and those shown closed, in sight so the reader
 * sees why they are not offered (Israel abroad, where the site works the fund out as foreign).
 */
export interface CountryChoices {
  open: readonly CountryAnswer[];
  closed: readonly CountryAnswer[];
}
const ABROAD_COUNTRIES: CountryChoices = { open: ["IE", "LU", "US", "other"], closed: ["IL"] };

/**
 * What each answer says (F-65): the kinds of fund it can be (in Tel Aviv an Israeli ETF or a foreign fund, by the country it is registered
 * in), the country answers it leaves open, the exchange abroad and the currency it is bought in. The site works out a fund from its manager
 * as an Israeli tracking fund, and one bought abroad as a foreign fund.
 */
const BUY_AT: Record<BuyAt, { kinds: { israeli: OptionId | null; foreign: OptionId | null }; countries: CountryChoices; exchange: FundExchange | null; tradesIn: TradingCurrency }> = {
  manager: { kinds: { israeli: "il-tracking", foreign: null }, countries: { open: ["IL"], closed: [] }, exchange: null, tradesIn: "ILS" },
  tase: { kinds: { israeli: "il-etf", foreign: "tase-foreign" }, countries: { open: COUNTRIES, closed: [] }, exchange: null, tradesIn: "ILS" },
  "us-usd": { kinds: { israeli: null, foreign: "abroad" }, countries: ABROAD_COUNTRIES, exchange: "us", tradesIn: "USD" },
  "europe-eur": { kinds: { israeli: null, foreign: "abroad" }, countries: ABROAD_COUNTRIES, exchange: "europe", tradesIn: "EUR" },
  "europe-usd": { kinds: { israeli: null, foreign: "abroad" }, countries: ABROAD_COUNTRIES, exchange: "europe", tradesIn: "USD" },
};

/** Whether a fund bought where this answer says is bought on an exchange, where each trade pays the bid-ask spread (A-08): all but from its manager. */
export const tradedOnExchange = (at: BuyAt): boolean => at !== "manager";

/** The country answers an answer to where the fund is bought leaves open (`BUY_AT`). */
export const countriesAt = (at: BuyAt): readonly CountryAnswer[] => BUY_AT[at].countries.open;

/** The country question's answers as it shows them after this answer to where the fund is bought (`BUY_AT`); before one, every answer open. */
export const countryChoicesAt = (at: BuyAt | null): CountryChoices => (at ? BUY_AT[at].countries : { open: COUNTRIES, closed: [] });

/** Where a typed fund's record says it is registered: the country named, or another country the site has no rules for. */
const DOMICILE_OF = { IL: "IL", IE: "IE", LU: "LU", US: "US", other: "other" } as const satisfies Record<CountryAnswer, string>;

/** The taxes the country answered charges the fund itself that the yearly fee the panel asks for already holds (F-20, `countryTaxesInFee`). */
export const taxesInFeeAt = (country: CountryAnswer): readonly CountryTax[] => countryTaxesInFee(DOMICILE_OF[country]);

/** The kind of fund the two answers make; an answer that leaves Israel as the only country is Israeli whatever the second says. */
function kindOf(at: BuyAt, country: CountryAnswer): OptionId {
  const { israeli, foreign } = BUY_AT[at].kinds;
  if (israeli && (country === "IL" || !foreign)) return israeli;
  if (foreign) return foreign;
  throw new Error(`BUY_AT.${at} names no kind of fund`);
}

/** The first question's answer a fund gave, read back from its kind, exchange and currency (`placeOf`). */
function buyAtOf(f: Pick<CustomFund, "kind" | "exchange" | "tradesIn">): BuyAt {
  const at = placeOf(f.kind, f.exchange ?? null, f.tradesIn);
  if (!at) throw new Error(`fund of kind ${f.kind} names no answer of BUY_AT: validCustomFunds keeps only funds one answer makes`);
  return at;
}

/** The unit price unit that is a whole amount of a currency (`unitPriceUnits`, scale one); null where none is. */
function unitOfCurrency(code: string): UnitPriceUnit | null {
  for (const [u, read] of Object.entries(unitPriceUnits)) if (read.code === code && read.scale === 1 && isUnitPriceUnit(u)) return u;
  return null;
}

/**
 * How a typed fund's unit price is typed, by where it is bought (F-109): abroad in the currency of its line (a unit price unit of scale one
 * in that currency, `unitPriceUnits`); on TASE in agorot, as TASE quotes a unit (ETF-92); none from its manager, which sells by amount.
 */
function unitPriceUnit(at: BuyAt): UnitPriceUnit | null {
  if (at === "manager") return null;
  if (at === "tase") return "agorot";
  return unitOfCurrency(BUY_AT[at].tradesIn);
}

const BROKER_ID = /^custom-broker-[a-z0-9-]+$/;
const FUND_ID = /^custom-fund-[a-z0-9-]+$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export const NAME_MAX = 60;
export const isCustomFund = (rec: Pick<FundRecord, "id">) => rec.id.startsWith("custom-fund-");
/** An Israeli fund has its fixed and variable fees and the trustee's; a foreign one its one yearly charge. */
const threeFees = (k: OptionId) => REGISTERED[k] === "israel";
/** The one yearly charge's word: a foreign fund's, else an Israeli fund's fixed fee. */
const feeWord = (k: OptionId) => (REGISTERED[k] === "abroad" ? c.fields.yearly : c.fields.fixed);

export const newFundId = () => newId("custom-fund-");

/**
 * The currency of a typed fund's record (F-65): an Israeli one the shekel; one bought abroad the currency of the line the person named
 * (`tradesIn`). A foreign fund in Tel Aviv is bought in shekels and its own currency is not asked, so the run stands it in by its index's
 * currency, the dollar where the index is in shekels or is one the person added (as the page's generic fund abroad): a stand-in until the
 * panel asks it.
 */
function fundCurrencyOf(kind: OptionId, tradesIn: TradingCurrency, currencyOfIndex: string | null): string {
  const bought = foreignOf(tradesIn);
  if (bought) return bought;
  if (REGISTERED[kind] === "israel") return "NIS";
  return currencyOfIndex && !isShekel(currencyOfIndex) ? currencyOfIndex : "USD";
}

/**
 * Whether a fund's record is of a fund the person typed whose currency they did not say, so its record's stands in (`fundCurrencyOf`): a
 * foreign fund in Tel Aviv. Nothing the page shows names that currency as theirs.
 */
export const currencyNotSaid = (rec: Pick<FundRecord, "id" | "trading_currency_on_tase" | "domicile">): boolean => isCustomFund(rec) && rec.domicile !== "IL" && rec.trading_currency_on_tase !== null;

/** The foreign currency a fund is bought in (`BUY_AT`); null for the shekel. */
const foreignOf = (tradesIn: TradingCurrency): TradingCurrency | null => (isShekel(tradesIn) ? null : tradesIn);

/** The foreign currency an answer to where the fund is bought names; null for the shekel. */
export const boughtInAt = (at: BuyAt): string | null => foreignOf(BUY_AT[at].tradesIn);

/** Whether the country question is asked after this answer to where the fund is bought: where it leaves more than one country open. */
export const asksCountry = (at: BuyAt | null): boolean => at === null || countriesAt(at).length > 1;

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

/**
 * The custom funds of a document that pass the check; a bad entry is left out, never a reason to refuse the file. A fund with its five
 * answers reads as one (`CustomFund`); one that lacks any, as a fund saved before a save asked for them all, or an `IncompleteFund` the
 * state wrote back, reads as incomplete with what it has and nothing guessed (`placeAnswerOf`, `countryAnswerOf`).
 */
export function validCustomFunds(list: unknown[]): SavedFund[] {
  const out: SavedFund[] = [];
  for (const f of list) {
    if (!isObj(f) || typeof f.id !== "string" || !FUND_ID.test(f.id) || typeof f.name !== "string" || !f.name.trim() || typeof f.indexId !== "string" || !f.indexId || typeof f.added !== "string" || !DATE.test(f.added) || out.some((x) => x.id === f.id)) continue;
    if (typeof f.hedged !== "boolean" || (f.number !== null && f.number !== undefined && typeof f.number !== "string")) continue;
    const fixed = figure(f.fixed, "pct_per_year", 100);
    const variable = figure(f.variable, "pct_per_year", 100);
    const trustee = figure(f.trustee, "pct_per_year", 100);
    if (fixed === undefined || variable === undefined || trustee === undefined) continue;
    // every answer is the shape the panel saves, or the entry is left out: a payout and a way of following the index, null where not given
    const payout = f.payout === null || f.payout === undefined ? null : PAYOUTS.includes(f.payout as FundPayout) ? (f.payout as FundPayout) : undefined;
    const yieldPct = payout === "distributing" ? figure(f.yield, "pct_per_year", 100) : null;
    const perYear = payout === "distributing" && f.perYear !== null && f.perYear !== undefined ? (PER_YEAR.includes(f.perYear as PerYear) ? (f.perYear as PerYear) : undefined) : null;
    const tracking = f.tracking === null || f.tracking === undefined ? null : TRACKINGS.includes(f.tracking as FundTracking) ? (f.tracking as FundTracking) : undefined;
    if (payout === undefined || yieldPct === undefined || perYear === undefined || tracking === undefined) continue;
    // where it is bought and where it is registered: one of the panel's answers (`BUY_AT`), and a country it leaves open that makes the kind
    // the entry names; or not given
    const place = placeAnswerOf(f);
    if (place === undefined) continue;
    const country = countryAnswerOf(f.country, place);
    if (country === undefined) continue;
    const kind = place.at && country ? kindOf(place.at, country) : null;
    if (place.kind && kind && kind !== place.kind) continue;
    // a unit price in a unit its place is not typed in, or not a price, is not read, and the fund is kept, with no price until one is entered (F-109)
    const unitPrice = unitPriceFrom(place.at, f.unitPrice);
    // a gap, or an index's version, that is not the shape the panel saves is not read, and the fund is kept, as one saved before the question;
    // so is a hedged fund's single figure, which leaves its hedging cost out (`gapFormsFor`)
    const read = gapFrom(f.gap);
    const gap = read && gapFormsFor(f.hedged === true).includes(read.kind) ? read : null;
    const indexVersion = indexVersionFrom(f.indexVersion);
    // an Israeli kind has three fees, any other one; a kind not known yet keeps the one fee the panel asked for it
    const three = kind ? threeFees(kind) : false;
    const common = { id: f.id, name: f.name, number: typeof f.number === "string" && f.number ? f.number : null, indexId: f.indexId, variable: three ? variable : null, trustee: three ? trustee : null, hedged: f.hedged, ...(f.shekelIndex === true && !f.hedged ? { shekelIndex: true as const } : {}), yield: yieldPct, perYear, ...(indexVersion ? { indexVersion } : {}), ...(gap ? { gap } : {}), ...(unitPrice ? { unitPrice } : {}), added: f.added };
    const fees = fixed !== null && (!three || (variable !== null && trustee !== null));
    if (place.at && country && kind && fixed && fees && payout && tracking) {
      const at = BUY_AT[place.at];
      out.push({ ...common, kind, fixed, payout, country, tracking, ...(at.exchange ? { exchange: at.exchange } : {}), tradesIn: at.tradesIn });
    } else out.push({ ...common, incomplete: true, buyAt: place.at, country, fixed, payout, tracking });
  }
  return out;
}

/**
 * Where a saved entry says the fund is bought: an incomplete fund's answer as the state wrote it back (`buyAt`); else the kind, exchange and
 * currency a fund saves (`placeOf`), with the kind they name. A fund saved before every answer was asked may hold two that no answer makes
 * now, read as not given: bought abroad, not sure where (kind `abroad` with no exchange and no currency), and a fund in Tel Aviv whose
 * country was not said (kind `tase-unknown`), whose place stands and whose kind waits on its country. Undefined: no answer's shape, so the
 * entry is left out.
 */
function placeAnswerOf(f: Record<string, unknown>): { at: BuyAt | null; kind: OptionId | null } | undefined {
  if (f.incomplete === true) return f.buyAt === null ? { at: null, kind: null } : BUY_AT_IDS.includes(f.buyAt as BuyAt) ? { at: f.buyAt as BuyAt, kind: null } : undefined;
  if (f.kind === "abroad" && f.exchange === undefined && f.tradesIn === null) return { at: null, kind: "abroad" };
  if (f.kind === "tase-unknown") return f.exchange === undefined && f.tradesIn === "ILS" ? { at: "tase", kind: null } : undefined;
  if (!OPTION_KINDS.includes(f.kind as OptionId)) return undefined;
  const exchange = f.exchange === undefined ? null : fundExchange.safeParse(f.exchange).data;
  const at = exchange === undefined ? null : placeOf(f.kind as OptionId, exchange, f.tradesIn);
  return at ? { at, kind: f.kind as OptionId } : undefined;
}
const OPTION_KINDS: readonly OptionId[] = ["il-tracking", "il-etf", "tase-foreign", "abroad"];

/**
 * A saved entry's country: one the place leaves open (any, where the place is not given), or null where not given: an incomplete fund's
 * null, and "unsure", the answer a fund saved before every answer was asked may hold, which abroad stood for another country too and is
 * read as not given either way. Undefined: no answer, so the entry is left out.
 */
function countryAnswerOf(raw: unknown, place: { at: BuyAt | null; kind: OptionId | null }): CountryAnswer | null | undefined {
  if (raw === null || raw === "unsure") return place.at && countriesAt(place.at).length === 1 ? countriesAt(place.at)[0] : null;
  const open = place.at ? countriesAt(place.at) : place.kind === "abroad" ? ABROAD_COUNTRIES.open : COUNTRIES;
  return open.find((x) => x === raw);
}

/** The answer to where a fund is bought that its kind, exchange and currency make (`BUY_AT`); null where no answer makes them. */
function placeOf(kind: OptionId, exchange: FundExchange | null, tradesIn: unknown): BuyAt | null {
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
    if (!fund || !index || !years || periodGap(fund.value as number, index.value as number, years.value as number) === null) return null;
    // F-133 (f): a gross return that is not the shape the panel saves, below the net one, or giving a deduction beyond `GAP_MAX`, is not
    // read, and the gap is kept without it
    const gross = figure(raw.gross, "pct", PERIOD_RETURN_MAX, -100);
    const read = gross && grossAtLeastNet(gross.value as number, index.value as number) && periodDeduction(gross.value as number, index.value as number, years.value as number) !== null;
    return { kind: "returns", fund, index, years, ...(gross && read ? { gross } : {}) };
  }
  if (raw.kind !== "years" || !Array.isArray(raw.rows) || raw.rows.length === 0 || raw.rows.length > GAP_ROWS_MAX) return null;
  const rows: (Omit<GapRow, "gross"> & { gross: ValueObject | null })[] = [];
  for (const r of raw.rows as unknown[]) {
    if (!isObj(r) || !Number.isInteger(r.year) || (r.year as number) < GAP_ROW_FIRST_YEAR || rows.some((x) => x.year === r.year)) return null;
    const fund = figure(r.fund, "pct", PERIOD_RETURN_MAX, -100);
    const index = figure(r.index, "pct", PERIOD_RETURN_MAX, -100);
    if (!fund || !index || (r.year as number) > lastGapYear(fund.checked) || (r.year as number) > lastGapYear(index.checked)) return null;
    const gross = figure(r.gross, "pct", PERIOD_RETURN_MAX, -100);
    rows.push({ year: r.year as number, fund, index, gross: gross && grossAtLeastNet(gross.value as number, index.value as number) ? gross : null });
  }
  if (yearsGap(rows.map((r) => ({ year: r.year, fund_pct: r.fund.value as number, tracking_pct: r.index.value as number }))) === null) return null;
  // F-133 (f): the index's gross return in every year of the gap, or in none, so what the net version took off is of the same years as the
  // gap; none where it gives a deduction beyond `GAP_MAX`
  const grossYears = rows.flatMap((r) => (r.gross ? [{ year: r.year, gross_pct: r.gross.value as number, net_pct: r.index.value as number }] : []));
  const read = grossYears.length === rows.length && yearsDeduction(grossYears) !== null;
  return { kind: "years", rows: rows.map(({ gross, ...r }) => (read && gross ? { ...r, gross } : r)) };
}

/** F-133 (f): a gross return is a net index's only where it is not below the net one over the same years; the form takes none below it. */
const grossAtLeastNet = (grossPct: number, netPct: number): boolean => grossPct >= netPct;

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

/**
 * F-133 (f): what the net version took off, from the index's gross and net returns over a period (`deductionOverPeriod`) or year by year
 * (`deductionOverYears`); null where it comes out beyond `GAP_MAX` a year either way, as a gap beyond it is no gap, or not a number.
 */
const periodDeduction = (grossPct: number, netPct: number, years: number): number | null => withinGap(deductionOverPeriod(grossPct, netPct, years));
const yearsDeduction = (years: readonly GrossNetYear[]): number | null => withinGap(deductionOverYears(years));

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

/**
 * F-133 (f): what the net version of the index took off in the years of the gap, where the person gave the index's gross return beside the
 * net returns the gap was worked out from: over the period, the gross return's yearly rate less the net one's (the engine's
 * `deductionOverPeriod`); year by year, the mean of gross less net (`deductionOverYears`). A computed figure that lists what it was worked
 * out from, every one of them entered; null where no gross return stands, or it works out to no deduction (`periodDeduction`,
 * `yearsDeduction`).
 */
function deductionValueOf(g: EnteredGapAnswer, today: string): ValueObject | null {
  const w = c.fields;
  switch (g.kind) {
    case "difference":
      return null;
    case "returns": {
      const [r, t, n] = [g.gross ? numberOf(g.gross) : null, numberOf(g.index), numberOf(g.years)];
      const pct = r === null || t === null || n === null ? null : periodDeduction(r, t, n);
      if (!g.gross || pct === null) return null;
      return computed(pct, "pct_per_year", "F-133", { [w.gapGross]: asSite(g.gross), [w.gapIndex]: asSite(g.index), [w.gapYears]: asSite(g.years) }, { today, about: w.deductionFromReturns });
    }
    case "years": {
      const years = g.rows.map((r) => ({ year: r.year, gross_pct: r.gross ? numberOf(r.gross) : null, net_pct: numberOf(r.index) }));
      if (!years.every((y): y is GrossNetYear => y.gross_pct !== null && y.net_pct !== null)) return null;
      const pct = yearsDeduction(years);
      if (pct === null) return null;
      const inputs = Object.fromEntries(g.rows.flatMap((r) => (r.gross ? [[w.gapRowGross(r.year), asSite(r.gross)], [w.gapRowIndex(r.year), asSite(r.index)]] : [])));
      return computed(pct, "pct_per_year", "F-133", inputs, { today, about: w.deductionFromYears });
    }
    default:
      return assertNever(g);
  }
}

/** A saved unit price, where it is a price above zero in the unit its place is typed in (`unitPriceUnit`); else null. */
function unitPriceFrom(at: BuyAt | null, raw: unknown): CustomFund["unitPrice"] | null {
  const unit = isObj(raw) ? raw.unit : undefined;
  // with no place given, a price in a whole currency, as a fund bought abroad not sure where was typed; the place chosen keeps it where it is
  // typed in that unit (`draftWithPlace`)
  if (!isUnitPriceUnit(unit) || (at ? unitPriceUnit(at) : unitOfCurrency(unitPriceUnits[unit].code)) !== unit) return null;
  const read = figure(raw, unit, ANY_SUM);
  return read && read.value !== 0 ? { ...read, unit } : null;
}

// ---------------------------------------------------------------- what a person typed

export interface FundDraft {
  name: string;
  number: string;
  /** Null: not answered yet; saving asks for it. */
  buyAt: BuyAt | null;
  /** Where the answer to `buyAt` leaves one country (`countriesAt`), that one; null: not answered yet, and saving asks for it. */
  country: CountryAnswer | null;
  /** The fees as typed; null: not typed yet, and saving asks for each the kind has (`answered`). */
  fixed: number | null;
  variable: number | null;
  trustee: number | null;
  /** Null: not chosen yet, on a foreign index; saving asks for it. On an Israeli index it is false and never asked. */
  hedged: boolean | null;
  /** On an index the person added: the third answer to the currency question, "המדד בשקלים" (hedged is then false). */
  shekelIndex: boolean;
  /** Null: not answered yet; saving asks for it. */
  payout: FundPayout | null;
  yield: number | null;
  perYear: PerYear | null;
  /** Null: not answered yet; saving asks for it. */
  tracking: FundTracking | null;
  /** How the index it measures itself against counts dividends; null: not answered. */
  indexVersion: IndexVersion | null;
  /** How the fund's document prints its gap, which the panel asks it as; a new draft starts with the tracking difference. */
  gapForm: GapForm;
  /** The tracking difference as typed, percent a year; null: not typed. */
  gap: number | null;
  /**
   * The fund's and its index's cumulative returns over one period, percent, and its length in years, as typed; and the index's gross return
   * over the same period, asked beside the net one (`grossAsked`, F-133 (f)); null or absent: not typed.
   */
  gapReturns: { fund: number | null; index: number | null; years: number | null; gross?: number | null };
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
  /** The index's gross return that year, asked beside the net one (`grossAsked`, F-133 (f)); null or absent: not typed. */
  gross?: number | null;
}

export interface DraftUnitPrice {
  value: number;
  unit: UnitPriceUnit;
}

const norm = (s: string) => s.trim().replace(/\s+/g, " ");

/**
 * A saved fund's draft, or a new one: `start` the first question's two answers it opens with (the panel's "save and add another" keeps
 * them); `israeliIndex`: a fund on an Israeli index has no currency to neutralise, so it starts and stays unhedged. An incomplete fund opens
 * with what it has, its missing answers unanswered (`incompletePlaceOf`).
 */
export const fundDraftOf = (f: SavedFund | null, start: { buyAt: BuyAt | null; country: CountryAnswer | null } = { buyAt: null, country: null }, israeliIndex = false): FundDraft =>
  f
    ? { name: f.name, number: f.number ?? "", ...(isIncomplete(f) ? incompletePlaceOf(f, israeliIndex) : { buyAt: buyAtOf(f), country: f.country }), fixed: numberOf(f.fixed), variable: numberOf(f.variable), trustee: numberOf(f.trustee), hedged: f.hedged, shekelIndex: f.shekelIndex === true, payout: f.payout, yield: numberOf(f.yield), perYear: f.perYear, tracking: f.tracking, indexVersion: f.indexVersion ?? null, ...draftGapOf(f.gap), unitPrice: draftPriceOf(f.unitPrice), fromNumber: NOT_FROM_NUMBER }
    : { name: "", number: "", ...start, fixed: null, variable: null, trustee: null, hedged: israeliIndex ? false : null, shekelIndex: false, payout: null, yield: null, perYear: null, tracking: null, indexVersion: null, ...draftGapOf(undefined), unitPrice: null, fromNumber: NOT_FROM_NUMBER };

/**
 * An incomplete fund's two place answers as its draft opens with them. On an Israeli index the panel offers Israel as the only country, as
 * a new fund there starts with it: so its draft does too, and keeps where it is bought only where that answer leaves Israel open.
 */
function incompletePlaceOf(f: IncompleteFund, israeliIndex: boolean): { buyAt: BuyAt | null; country: CountryAnswer | null } {
  if (!israeliIndex) return { buyAt: f.buyAt, country: f.country };
  return { buyAt: f.buyAt && countriesAt(f.buyAt).includes("IL") ? f.buyAt : null, country: "IL" };
}

/** A draft no answer of which its number filled. */
const NOT_FROM_NUMBER: FundDraft["fromNumber"] = { country: false };

/** An empty yearly row, as the panel adds one. */
export const EMPTY_GAP_ROW: DraftGapRow = { year: null, fund: null, index: null, gross: null };

/** A saved gap as the draft's fields; none, the draft's start. */
function draftGapOf(g: EnteredGapAnswer | undefined): Pick<FundDraft, "gapForm" | "gap" | "gapReturns" | "gapRows"> {
  const start = { gapForm: "difference" as const, gap: null, gapReturns: { fund: null, index: null, years: null, gross: null }, gapRows: [EMPTY_GAP_ROW] };
  if (!g) return start;
  switch (g.kind) {
    case "difference":
      return { ...start, gap: numberOf(g.value) };
    case "returns":
      return { ...start, gapForm: "returns", gapReturns: { fund: numberOf(g.fund), index: numberOf(g.index), years: numberOf(g.years), gross: g.gross ? numberOf(g.gross) : null } };
    case "years":
      return { ...start, gapForm: "years", gapRows: g.rows.map((r) => ({ year: r.year, fund: numberOf(r.fund), index: numberOf(r.index), gross: r.gross ? numberOf(r.gross) : null })) };
    default:
      return assertNever(g);
  }
}

/** Whether a yearly row is wholly typed. */
const rowTyped = (r: DraftGapRow): r is DraftGapRow & { year: number; fund: number; index: number } => r.year !== null && r.fund !== null && r.index !== null;

/**
 * F-133 (f): whether an index reads its gross return beside a gap's net returns: one the engine reads what its net version took off from its
 * returns on (`readsMeasuredDeduction`), an index the person added with a region whose yield is typed.
 */
export const indexReadsGross = (index: IndexFacts): boolean => readsMeasuredDeduction(dividendsOfTyped(index));

/**
 * F-133 (f): whether a draft's gap asks the index's gross return beside its returns: against the net version, as the person said it, on an
 * index that reads it (`indexReadsGross`). The one predicate the panel shows the field by, `gapProblemOf` checks it by and the save keeps
 * it by, so a gross return the form no longer shows is neither checked nor saved. `index`: the answers about the index the person added;
 * null on a collected index, which never asks it.
 */
export const grossAsked = (d: Pick<FundDraft, "indexVersion">, index: IndexFacts | null): boolean => d.indexVersion === "net" && index !== null && indexReadsGross(index);

/** A draft's gross return beside one period or one row, where it is asked (`grossAsked`) and typed, not below the net one; else null. */
function grossOfDraft(asked: boolean, at: { index: number | null; gross?: number | null }): number | null {
  const g = at.gross ?? null;
  return asked && g !== null && at.index !== null && grossAtLeastNet(g, at.index) ? g : null;
}

/** Whether a draft's yearly rows each name a different year, as one fund's table does. */
export const gapRowsDistinct = (rows: readonly DraftGapRow[]): boolean => new Set(rows.map((r) => r.year).filter((y) => y !== null)).size === rows.filter((r) => r.year !== null).length;

/**
 * The gap a draft saves, in the form it is asked in; none where that form is not wholly typed, or what it gives is no gap (`draftGapBeyond`).
 * Of the yearly rows, the ones wholly typed, where each names a different year from `GAP_ROW_FIRST_YEAR` to the last that is over. The panel
 * saves no draft whose gap has a problem (`gapProblemOf`), so a row or a period typed in part never drops out unseen. The index's gross
 * return only where it is asked (`grossAsked`) and gives a deduction within `GAP_MAX` (`periodDeduction`, `yearsDeduction`).
 */
function gapOfDraft(d: FundDraft, today: string, index: IndexFacts | null): EnteredGapAnswer | null {
  const w = c.fields;
  if (draftGapBeyond(d, today)) return null;
  const form = gapFormOf(d);
  switch (form) {
    case "difference":
      return d.gap === null || Math.abs(d.gap) > GAP_MAX ? null : { kind: "difference", value: entered(d.gap, "pct_per_year", today, w.gap) };
    case "returns": {
      const r = d.gapReturns;
      if (r.fund === null || r.index === null || r.years === null || r.years < PERIOD_YEARS_MIN || r.years > PERIOD_YEARS_MAX) return null;
      const typed = grossOfDraft(grossAsked(d, index), r);
      const gross = typed !== null && periodDeduction(typed, r.index, r.years) !== null ? typed : null;
      return { kind: "returns", fund: entered(r.fund, "pct", today, w.gapFund), index: entered(r.index, "pct", today, w.gapIndex), years: entered(r.years, "years", today, w.gapYears), ...(gross !== null ? { gross: entered(gross, "pct", today, w.gapGross) } : {}) };
    }
    case "years": {
      const rows = d.gapRows.filter(rowTyped);
      if (rows.length === 0 || !gapRowsDistinct(d.gapRows) || rows.some((r) => r.year < GAP_ROW_FIRST_YEAR || r.year > lastGapYear(today))) return null;
      // F-133 (f): the gross return of every row, or of none (`gapProblemOf` holds a save with some)
      const asked = grossAsked(d, index);
      const withGross = rows.flatMap((r) => { const gross = grossOfDraft(asked, r); return gross === null ? [] : [{ year: r.year, gross_pct: gross, net_pct: r.index }]; });
      const kept = withGross.length === rows.length && yearsDeduction(withGross) !== null ? withGross : [];
      return { kind: "years", rows: rows.map((r, i) => { const g = kept[i]; return { year: r.year, fund: entered(r.fund, "pct", today, w.gapRowFund(r.year)), index: entered(r.index, "pct", today, w.gapRowIndex(r.year)), ...(g ? { gross: entered(g.gross_pct, "pct", today, w.gapRowGross(r.year)) } : {}) }; }) };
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
 * yearly row's year or returns, some typed and some not, or the index's gross return typed beside returns not wholly typed); rows that name
 * a year twice (`twice`); the index's gross return in some years and not others (`gross-partial`, F-133 (f): what the net version took off
 * is of the same years as the gap); a gross return below the net one over the same years, which no net index has (`gross-below`); gross
 * and net returns that work out to a deduction beyond `GAP_MAX` a year (`gross-beyond`, `periodDeduction`, `yearsDeduction`); or returns
 * that work out to no gap (`beyond`, `draftGapBeyond`). The gross return only where it is asked (`grossAsked`, `index` the answers about the
 * index the person added, null on a collected one). Null where the gap saves as typed, or nothing of it is typed. A tracking difference is
 * checked by its own field.
 */
export type GapProblem = "partial" | "twice" | "gross-partial" | "gross-below" | "gross-beyond" | "beyond";
export function gapProblemOf(d: FundDraft, today: string, index: IndexFacts | null): GapProblem | null {
  const form = gapFormOf(d);
  const some = (xs: readonly (number | null)[]) => xs.some((x) => x !== null) && xs.some((x) => x === null);
  const gross = grossAsked(d, index);
  const grossBeside = (xs: readonly (number | null)[], g: number | null | undefined) => gross && g !== null && g !== undefined && xs.some((x) => x === null);
  const below = (at: { index: number | null; gross?: number | null }) => gross && at.index !== null && at.gross !== null && at.gross !== undefined && !grossAtLeastNet(at.gross, at.index);
  if (form === "returns") {
    const r = d.gapReturns;
    if (some([r.fund, r.index, r.years]) || grossBeside([r.fund, r.index, r.years], r.gross)) return "partial";
    if (below(r)) return "gross-below";
    if (gross && r.gross !== null && r.gross !== undefined && r.index !== null && r.years !== null && r.years >= PERIOD_YEARS_MIN && periodDeduction(r.gross, r.index, r.years) === null) return "gross-beyond";
  }
  if (form === "years") {
    if (d.gapRows.some((r) => some([r.year, r.fund, r.index]) || grossBeside([r.year, r.fund, r.index], r.gross))) return "partial";
    if (!gapRowsDistinct(d.gapRows)) return "twice";
    const typed = d.gapRows.filter(rowTyped);
    if (gross && some(typed.map((r) => r.gross ?? null))) return "gross-partial";
    if (d.gapRows.some(below)) return "gross-below";
    const years = typed.flatMap((r) => (r.gross !== null && r.gross !== undefined ? [{ year: r.year, gross_pct: r.gross, net_pct: r.index }] : []));
    if (gross && years.length > 0 && years.length === typed.length && yearsDeduction(years) === null) return "gross-beyond";
  }
  return draftGapBeyond(d, today) ? "beyond" : null;
}

/** The kind a draft makes, or null before the first two questions are answered. */
export const draftKind = (d: Pick<FundDraft, "buyAt" | "country">): OptionId | null => (d.buyAt && d.country ? kindOf(d.buyAt, d.country) : null);

/** The unit a draft's unit price is typed in (`unitPriceUnit`); null before where it is bought is answered, or where it is bought by amount. */
export const draftPriceUnit = (d: Pick<FundDraft, "buyAt">): UnitPriceUnit | null => (d.buyAt ? unitPriceUnit(d.buyAt) : null);

function draftPriceOf(v: CustomFund["unitPrice"]): DraftUnitPrice | null {
  const value = v ? numberOf(v) : null;
  return v && value !== null ? { value, unit: v.unit } : null;
}

/**
 * The draft with another answer to where it is bought or where it is registered: a country the new answer closes gives way to the one it
 * leaves (Israel from the manager), or to none; a unit price typed in another unit than the new one's is not a price in it, and is cleared
 * (F-109).
 */
export function draftWithPlace(d: FundDraft, place: { buyAt: BuyAt; country: CountryAnswer | null }): FundDraft {
  const open = countriesAt(place.buyAt);
  const [only] = open;
  const country = place.country && open.includes(place.country) ? place.country : open.length === 1 && only ? only : null;
  const next = { ...d, buyAt: place.buyAt, country };
  return { ...next, unitPrice: d.unitPrice?.unit === draftPriceUnit(next) ? d.unitPrice : null };
}

/**
 * A draft with the five answers a fund is saved with: where it is bought, where it is registered, its yearly cost (an Israeli fund's three
 * fees, a foreign fund's one), what it does with dividends and how it follows its index.
 */
export type AnsweredDraft = FundDraft & { buyAt: BuyAt; country: CountryAnswer; fixed: number; payout: FundPayout; tracking: FundTracking };

/** Whether a draft's yearly cost is typed: every fee its kind has (`threeFees`); before its kind is known, the one fee the panel asks. */
export const feesTyped = (d: Pick<FundDraft, "buyAt" | "country" | "fixed" | "variable" | "trustee">): boolean => {
  const kind = draftKind(d);
  return d.fixed !== null && (!kind || !threeFees(kind) || (d.variable !== null && d.trustee !== null));
};

/** Whether a draft gives the five answers (`AnsweredDraft`). */
export const answered = (d: FundDraft): d is AnsweredDraft => !!d.buyAt && !!d.country && feesTyped(d) && !!d.payout && !!d.tracking;

/**
 * What holds a save: the `fundErrors` it finds, and a problem in the gap (`gapProblemOf`), which the gap's question says under it. Each of
 * the five answers missing is its own (`answered`).
 */
export type EntryError = "name-empty" | "name-taken" | "hedged-none" | "place-none" | "country-none" | "fee-none" | "payout-none" | "tracking-none" | "gap";

/**
 * A name is required and not taken by another fund of the index; so are the five answers (`answered`), and on any index but an Israeli one
 * the currency answer. A typed number is checked by its own field.
 */
export function fundErrors(d: FundDraft, others: readonly { id: string; name: string }[], id: string | null): EntryError[] {
  const out: EntryError[] = [];
  const name = norm(d.name);
  if (!name) out.push("name-empty");
  else if (others.some((x) => x.id !== id && norm(x.name) === name)) out.push("name-taken");
  if (d.hedged === null) out.push("hedged-none");
  if (d.buyAt === null) out.push("place-none");
  if (d.country === null) out.push("country-none");
  if (!feesTyped(d)) out.push("fee-none");
  if (d.payout === null) out.push("payout-none");
  if (d.tracking === null) out.push("tracking-none");
  return out;
}

const vo = (v: number | null, unit: ValueObject["unit"], today: string, about: string): ValueObject | null => (v === null ? null : entered(v, unit, today, about));

/**
 * A draft with its five answers (`fundErrors` holds a save until it has them), as the fund it saves. A unit price typed in another unit
 * than its place's is not a price in it, and is not saved. `before`: the fund as saved, whose unit price keeps its date where its value is
 * the same (F-65: dated the day it was typed). `index`: the answers about the index the person added, which say whether the gap keeps the
 * index's gross return (`grossAsked`); null on a collected index.
 */
export function fundFromDraft(d: AnsweredDraft, id: string, indexId: string, today: string, before: SavedFund | null = null, index: IndexFacts | null = null): CustomFund {
  const w = c.fields;
  const kind = kindOf(d.buyAt, d.country);
  const at = BUY_AT[d.buyAt];
  const three = threeFees(kind);
  const priceUnit = draftPriceUnit(d);
  const typed = priceUnit && d.unitPrice && d.unitPrice.unit === priceUnit && d.unitPrice.value !== 0 ? { value: d.unitPrice.value, unit: priceUnit } : null;
  const kept = typed && before?.unitPrice && before.unitPrice.unit === typed.unit && before.unitPrice.value === typed.value ? before.unitPrice : null;
  const gap = gapOfDraft(d, today, index);
  return {
    id,
    name: norm(d.name).slice(0, NAME_MAX),
    number: norm(d.number) || null,
    indexId,
    kind,
    fixed: entered(d.fixed, "pct_per_year", today, feeWord(kind)),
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

/** A term of a fund: the figures typed of it. */
export interface EntryTerm {
  id: string;
  word: string;
  /** The figures of the term that were typed, with the word before each. */
  figures: { before: string | null; value: SiteValue }[];
}

const asSite = (v: ValueObject) => v as SiteValue;

/** A fund's terms as typed: its fees, and what else the person entered that the run reads. */
export function fundTerms(f: CustomFund): EntryTerm[] {
  const w = c.fields;
  const fees: [string, string, ValueObject | null][] = threeFees(f.kind) ? [["fixed", w.fixed, f.fixed], ["variable", w.variable, f.variable], ["trustee", w.trustee, f.trustee]] : [["fixed", feeWord(f.kind), f.fixed]];
  const shown: EntryTerm[] = fees.flatMap(([id, word, v]) => (v ? [{ id, word, figures: [{ before: null, value: asSite(v) }] }] : []));
  // a yield left empty is not zero: the fund then has no price, and its row says why
  if (f.payout === "distributing" && f.yield) shown.push({ id: "yield", word: w.yield, figures: [{ before: null, value: asSite(f.yield) }] });
  // the gap entered, which the run reads in place of the site's reading of the tax inside the fund (F-92 (a), F-133 (b)): as typed, or the
  // yearly gap worked out from a period's returns or the years', whose sheet lists them
  if (f.gap) shown.push({ id: "gap", word: w.gap, figures: [{ before: null, value: asSite(gapValueOf(f.gap, f.added)) }] });
  // a unit price left empty on a fund bought on an exchange leaves it no price (F-109), and its row says why
  if (f.unitPrice) shown.push({ id: "unitPrice", word: w.unitPrice, figures: [{ before: null, value: asSite(f.unitPrice) }] });
  return shown;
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
 * A fund as the record of its kind, with what the person said of it and nothing more. Its currency is `fundCurrencyOf`'s: the one it is
 * bought in abroad, on the line the person named.
 */
export function recordOfFund(f: CustomFund, currencyOfIndex: string | null): FundRecord {
  const israeli = REGISTERED[f.kind] === "israel";
  return {
    id: f.id,
    names: { en: [], he: [f.name], tase: [] },
    identifiers: { isin: null, tase_number: f.number, cusip: null, ticker: {} },
    manager: "",
    // another country is no country a rule reads (`DOMICILE_OF`)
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
    replication: { method: f.tracking, source: { url: "local", checked: f.added } },
    // F-92 (a), F-133 (a): the index's version and the gap as the person said them, which F-92 (b) and F-133 read as they read a collected
    // fund's `tracking_record`; a version not said, or "not sure", is unstated, and a gap against it runs at the net reading (F-92 (d)). Beside
    // a gap against the net version, what that version took off in its years, from the index's gross return (F-133 (f))
    ...(f.indexVersion || f.gap ? { entered_tracking: { benchmark: BENCHMARK_OF[f.indexVersion ?? "unsure"], ...(f.gap ? enteredGapOf(f.gap, f.indexVersion, f.added) : {}) } } : {}),
    // F-65, F-109, F-128: the exchange of the line abroad the person named, and the unit price as they typed it
    ...(f.exchange ? { exchange: f.exchange } : {}),
    ...(f.unitPrice ? { share_price: f.unitPrice } : {}),
    snapshot: f.added,
  };
}

/** A typed fund's gap as its record holds it (`entered_tracking`): its value, and, against the net version, what that version took off (F-133 (f)). */
function enteredGapOf(g: EnteredGapAnswer, version: IndexVersion | undefined, today: string): { gap: ValueObject; deduction?: ValueObject } {
  const deduction = version === "net" ? deductionValueOf(g, today) : null;
  return { gap: gapValueOf(g, today), ...(deduction ? { deduction } : {}) };
}

/** F-109: a fund bought in whole units whose record holds no unit price: a collected one is priced by amount, and its row says so; a typed one has no price (`customFundGaps`). */
export const unitPriceMissing = (rec: FundRecord, option: OptionId): boolean => option !== "il-tracking" && typeof rec.share_price?.value !== "number";

/**
 * Why a fund the person typed has no price, every reason, from what they said of it and the option it is listed under, in the order the
 * page names the first (its row says one); none: nothing they left out stops it. The page and the panel's checklist both read it.
 */
export type CustomFundGap = "unit-price-unknown" | "need-yield" | "domicile-unknown" | "no-hedge-entered";
export function customFundGaps(rec: FundRecord, option: OptionId): CustomFundGap[] {
  const out: CustomFundGap[] = [];
  // a fund bought on an exchange is bought in whole units (F-109): by amount, with no unit price, it would buy fractions the exchange does
  // not sell, which flatters it, and no bound is cautious for a price, so it has none until the price is entered
  if (unitPriceMissing(rec, option)) out.push("unit-price-unknown");
  // a hedged fund's cost is mostly its gap (F-92 (c)): it is priced on the gap entered, which F-92 (d) always compares, against the version
  // said or, not said, at the net reading
  if (rec.hedged === true && !rec.entered_tracking?.gap) out.push("no-hedge-entered");
  if (rec.distribution_policy === "distributing") {
    // the tax on a distribution is known by the fund's country (F-20, the engine's `distributionTaxKnown`): a country it has no row for has
    // no price
    if (!distributionTaxKnown(rec.domicile)) out.push("domicile-unknown");
    if (!rec.distribution) out.push("need-yield");
  }
  return out;
}

/** The figures a run on an entry rests on, for its provenance sheet: only what was typed. */
function inputsOf(terms: readonly EntryTerm[], owner: string): Record<string, SiteValue> {
  const out: Record<string, SiteValue> = {};
  for (const t of terms) for (const x of t.figures) out[`${owner}: ${x.value.about ?? t.word}`] = x.value;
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

/** The bundle with the person's funds in it, those with their five answers (`answeredFunds`). None: the same object, so the page prices nothing again. */
export function withCustomEntries(bundle: IndicesBundle, saved: readonly SavedFund[], indices: readonly CustomIndex[] = []): IndicesBundle {
  const funds = answeredFunds(saved);
  if (funds.length === 0) return bundle;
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
