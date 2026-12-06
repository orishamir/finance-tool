// A fund the person types on the index page (D44), and the securities accounts typed there before a deal took their place. Kept in the
// saved state, every figure an entered value object. In memory a fund becomes what the page already prices, a `FundRecord` of its kind
// (F-65), so no second calculation exists; `withCustomEntries` adds the funds to one copy of the bundle, which only the index page uses. A
// typed account is read back only to move it into a deal (the move, method §10.4; lib/deal-account/move.ts).
//
// A fund on a collected index is measured by the answers its own documents give (how it follows its index, the index's version, its gap);
// a fund on an index the person added by its own returns in the index's four years, against the index's gross returns in them (`FundMeasure`,
// method F-133 (c)).
//
// state.ts reads this file on every page, so it takes invest.ts and providers.ts for their types only; of the engine it runs only the
// fund-country table F-20 reads (`distributionTaxKnown`, `countryTaxesInFee`), F-92 (a)'s own gap functions and the yearly gap
// (`gapOverPeriod`, `gapToIndex`).
import { assertNever, fundExchange, groupPrice, isShekel, isUnitPriceUnit, unitPriceUnits, valueObject, type ExposureRecord, type FundExchange, type FundRecord, type UnitPriceUnit, type ValueObject, defined } from "@finance-tool/schema";
import { countryTaxesInFee, distributionTaxKnown, gapOverPeriod, gapToIndex, type CountryTax, type GapYear, type ProviderInput } from "@finance-tool/engine";
import { invest as copy } from "../copy";
import type { CustomIndex, OptionId } from "./invest";
import { calendarYear, enteredReturn, FUND_YEARS_CURRENCIES, isAddedIndexId, parseIndexYears, PERIOD_RETURN_MAX, RETURN_MIN, returnPct, sameIndexYears, savedYear, YEARS_COUNT, type CalendarYear, type FundYearsCurrency, type IndexYears } from "./index-years";
import type { BrokerBase, GroupCopy } from "./own-account";
import type { IndicesBundle } from "./providers";
import { computed, entered, numberOf, type SiteValue } from "./value";
import { isFundNumber, readFundNumber, type Where } from "./fund-id";
import { newId } from "./ids";

const c = copy.customEntries;

// ---------------------------------------------------------------- what the state holds

/**
 * A securities account typed on the index page, as the saved state and an older export file hold it until it moves into a deal (the move, method §10.4).
 * Null: left empty, a price not known (D56, silence is not zero) in an account typed from scratch; in an account built on a house (`base`,
 * F-101) it means "as the base": the house's price list, with the group's prices over it where the account started from a group.
 */
export interface CustomBroker {
  readonly id: string;
  readonly name: string;
  readonly added: string;
  /** Percent of each trade, buy and sell alike. */
  readonly tradePct: ValueObject | null;
  /** Shekels per trade. */
  readonly tradeMin: ValueObject | null;
  /** Percent of the balance a year. */
  readonly custodyPct: ValueObject | null;
  /** Shekels a month. */
  readonly custodyMin: ValueObject | null;
  /** Percent of each conversion. */
  readonly fxPct: ValueObject | null;
  /** Shekels a month. */
  readonly monthlyFee: ValueObject | null;
  readonly sells: { readonly israeli: boolean; readonly abroad: boolean };
  /**
   * the house this account is built on and, when it started from one, the group or offer whose prices were copied in. Absent in an
   * entry typed from scratch, which is read exactly as before.
   */
  readonly base?: BrokerBase;
  /** With a `base` that has a group: how many years the group's prices hold, then the house's price list follows; null or absent: the whole plan. */
  readonly untilYears?: number | null;
}

/**
 * A fund the person typed, its answers given (`AnsweredDraft`). Null in `variable` and `trustee`: a foreign fund, which has one yearly
 * charge, held in `fixed`.
 */
export interface CustomFund {
  readonly id: string;
  readonly name: string;
  /** As typed: shown, never linked (the site cannot say it exists). */
  readonly number: string | null;
  /** The index it was added on: an exposure id, or a custom index's id. */
  readonly indexId: string;
  readonly kind: OptionId;
  readonly fixed: ValueObject;
  readonly variable: ValueObject | null;
  readonly trustee: ValueObject | null;
  readonly hedged: boolean;
  /** What it does with dividends and interest, as the person said. */
  readonly payout: FundPayout;
  /** A distributing fund's yield, percent a year, and the payments a year; null: not typed. */
  readonly yield: ValueObject | null;
  readonly perYear: PerYear | null;
  /** Where it is registered (`CountryAnswer`): Israel for an Israeli kind. */
  readonly country: CountryAnswer;
  /** What its cost beyond its fees is measured by (`FundMeasure`). */
  readonly measure: FundMeasure;
  /** A fund bought abroad: the exchange of the line it is bought on (`BUY_AT`). */
  readonly exchange?: FundExchange;
  /** The currency it is bought in, from where the person said they buy it (`BUY_AT`): the shekel from its manager and in Tel Aviv, the line's abroad. */
  readonly tradesIn: TradingCurrency;
  /** A fund bought on an exchange: the price of one unit in the unit its place takes (`unitPriceUnit`), dated the day it was typed; absent: not typed (F-109). */
  readonly unitPrice?: ValueObject & { readonly unit: UnitPriceUnit };
  readonly added: string;
}

/**
 * A fund saved before a save asked for every answer it asks now, which lacks at least one: kept on the device as it was saved, never given a
 * guessed answer, never priced, and opened as a draft that asks for what it lacks (`fundDraftOf`). Null in an answer: not given. On an
 * index the person added, the answers a fund on a collected index gives (how it follows its index, its version, its gap) are not read, and
 * it lacks its years until they are given.
 */
export interface IncompleteFund {
  readonly incomplete: true;
  readonly id: string;
  readonly name: string;
  readonly number: string | null;
  readonly indexId: string;
  readonly buyAt: BuyAt | null;
  readonly country: CountryAnswer | null;
  readonly fixed: ValueObject | null;
  readonly variable: ValueObject | null;
  readonly trustee: ValueObject | null;
  readonly hedged: boolean;
  readonly payout: FundPayout | null;
  readonly yield: ValueObject | null;
  readonly perYear: PerYear | null;
  readonly tracking: FundTracking | null;
  readonly indexVersion?: IndexVersion;
  readonly gap?: EnteredGapAnswer;
  /**
   * On an index the person added: the years given and the currency they were typed in, which measure no gap against the index's years as
   * they stand (fewer than four, not its years, another currency, a gap beyond `GAP_MAX`, or index years changed since); none on a
   * collected index.
   */
  readonly years?: readonly FundYear[];
  readonly yearsCurrency?: FundYearsCurrency;
  readonly launched?: CalendarYear;
  readonly unitPrice?: ValueObject & { readonly unit: UnitPriceUnit };
  readonly added: string;
}

/** A fund the state holds: one with its answers, which the page prices, or one that lacks some (`IncompleteFund`). */
export type SavedFund = CustomFund | IncompleteFund;
export const isIncomplete = (f: SavedFund): f is IncompleteFund => "incomplete" in f;

/**
 * The saved funds the page prices: those with their answers (not `IncompleteFund`), measured as their index asks: on a collected index by
 * the answers, on an index the person added by its years against the index years it was measured against, while those are still the
 * index's (`sameIndexYears`), so a fund is never priced against years its index no longer holds (`waitingFunds`). A hedged fund on an index the person added, which its panel no longer saves (`blockOf`), is kept: it is listed with its
 * reason and no price (`customFundGaps`).
 */
export function answeredFunds(funds: readonly SavedFund[], indices: readonly CustomIndex[]): readonly CustomFund[] {
  return funds.filter((f): f is CustomFund => {
    if (isIncomplete(f)) return false;
    const m = f.measure;
    switch (m.kind) {
      case "answers":
        return !isAddedIndexId(f.indexId);
      case "years":
        return isAddedIndexId(f.indexId) && measuredOnIndex(m, indices.find((i) => i.id === f.indexId)?.years ?? null);
      default:
        return assertNever(m);
    }
  });
}

/**
 * What a typed fund's cost beyond its fees is measured by. On a collected index, the answers its own documents give, as a collected fund's
 * record holds them (`answers`): how it follows its index (`replication.method` of its record, which F-107 and F-133 read), how the index it
 * measures itself against counts dividends (`IndexVersion`, absent: not answered) and the gap to it the person entered (F-92 (a),
 * `EnteredGapAnswer`, absent: not entered). On an index the person added, its own return in each of the index's four years (`years`), set
 * against the index's gross return in each (F-92 (a)'s mean of the yearly gaps, F-133 (c)): its tax and every cost beyond its fees are in
 * those returns, so how it follows the index is not asked.
 */
export type FundMeasure = { readonly kind: "answers"; readonly tracking: FundTracking; readonly indexVersion?: IndexVersion; readonly gap?: EnteredGapAnswer } | YearsMeasure;

/**
 * A fund measured by its years (F-92 (a), F-133 (c)): the index's years it was measured against (`against`), whose table's currency its own
 * years are in, one currency for both; its return in each of those years; the year it was launched, before the first of them; and the gap
 * they give, made only by `measureYears`.
 */
interface YearsMeasure {
  readonly kind: "years";
  readonly against: IndexYears;
  readonly years: readonly FundYear[];
  readonly launched: CalendarYear;
  readonly gap: ValueObject;
}

/** One calendar year of a fund on an index the person added: the year and the fund's return that year, percent, in its index's table's currency. */
interface FundYear {
  readonly year: CalendarYear;
  readonly fund: ValueObject;
}

/** Whether a fund measured by its years is measured against its index's years as they stand: else it waits (`waitingFunds`). */
const measuredOnIndex = (m: YearsMeasure, index: IndexYears | null): boolean => index !== null && sameIndexYears(m.against, index);

/**
 * F-92 (a), F-133 (c): a fund's years measured against an index's (`against`), the fund's in the same currency: the mean of its yearly gaps
 * against the index's gross return each year (`gapToIndex`), a computed figure that lists both returns of each year. Not measured where the
 * fund's are not the index's years, one each (`not-its-years`), it was launched in or after the first of them, so it has no four full years
 * (`young`), or the gap is beyond `GAP_MAX` either way (`beyond`).
 */
type YearsMeasured = { readonly kind: "measured"; readonly measure: YearsMeasure } | { readonly kind: "not-its-years" } | { readonly kind: "young" } | { readonly kind: "beyond" };
function measureYears(against: IndexYears, years: readonly FundYear[], launched: CalendarYear, today: string): YearsMeasured {
  const first = against.rows.at(-1)?.year;
  if (first === undefined || launched >= first) return { kind: "young" };
  const rows = against.rows.map((r) => {
    const f = years.length === against.rows.length ? years.find((y) => y.year === r.year) : undefined;
    const [fund, index] = [f ? numberOf(f.fund) : null, numberOf(r.gross)];
    return f && fund !== null && index !== null ? { year: r.year, fund: f.fund, index: r.gross, fundPct: fund, indexPct: index } : null;
  });
  if (!rows.every((x) => x !== null)) return { kind: "not-its-years" };
  const pct = yearsGap(rows.map((r) => ({ year: r.year, fund_pct: r.fundPct, tracking_pct: r.indexPct })));
  if (pct === null) return { kind: "beyond" };
  const w = c.fields;
  const inputs = Object.fromEntries(rows.flatMap((r) => [[w.yearFund(r.year), asSite(r.fund)], [w.yearIndex(r.year), asSite(r.index)]]));
  const gap = computed(pct, "pct_per_year", "F-92", inputs, { today, about: w.gapFromIndexYears });
  return { kind: "measured", measure: { kind: "years", against, years: rows.map((r) => ({ year: r.year, fund: r.fund })), launched, gap } };
}

/**
 * Why a saved fund on the page's index is not priced and waits for the person to open it: it lacks an answer a save asks for
 * (`incomplete`), or its index's years changed since it was measured against them, so its years must be checked again (`index-changed`).
 */
export type FundWait = { readonly kind: "incomplete" } | { readonly kind: "index-changed" };

/** The saved funds on an index that are not priced (`answeredFunds`), each with why it waits, in the order they were saved. */
export function waitingFunds(funds: readonly SavedFund[], indices: readonly CustomIndex[], indexId: string): readonly { readonly fund: SavedFund; readonly why: FundWait }[] {
  const years = indices.find((i) => i.id === indexId)?.years ?? null;
  return funds.flatMap((fund): readonly { readonly fund: SavedFund; readonly why: FundWait }[] => {
    if (fund.indexId !== indexId) return [];
    if (isIncomplete(fund)) return [{ fund, why: { kind: "incomplete" } }];
    return fund.measure.kind === "years" && !measuredOnIndex(fund.measure, years) ? [{ fund, why: { kind: "index-changed" } }] : [];
  });
}

export type FundPayout = "accumulating" | "distributing";
/** Where a kind of fund is registered, as far as the answers say: in Israel, outside it, or, in a draft before they say it, not known. */
export type Registered = "israel" | "abroad" | "not-known";
const REGISTERED = { "il-tracking": "israel", "il-etf": "israel", "tase-foreign": "abroad", abroad: "abroad" } as const satisfies Readonly<Record<OptionId, Registered>>;
/** Where a kind of fund is registered (`REGISTERED`); before the answers make a kind, not known. */
export const registeredOf = (k: OptionId | null): Registered => (k ? REGISTERED[k] : "not-known");
/** The country question's answers: a country the site has rules for, or another country. */
export type CountryAnswer = "IL" | "IE" | "LU" | "US" | "other";
/** Every answer, in the panel's order. */
const COUNTRIES: readonly CountryAnswer[] = ["IL", "IE", "LU", "US", "other"];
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
  readonly year: number;
  readonly fund: ValueObject;
  readonly index: ValueObject;
}
/**
 * A gap to its index the person entered for a fund (F-92 (a)), as its own document prints it: the tracking difference itself (`difference`,
 * percent a year after every cost the fund bore, below zero where the fund did worse than its index); the fund's and its index's cumulative
 * returns over one period, percent, with the period's length in years (`returns`); or the fund's and its index's returns year by year
 * (`years`).
 */
type EnteredGapAnswer = { readonly kind: "difference"; readonly value: ValueObject } | { readonly kind: "returns"; readonly fund: ValueObject; readonly index: ValueObject; readonly years: ValueObject } | { readonly kind: "years"; readonly rows: readonly GapRow[] };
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
 * way, percent a year; the shortest period, a year, as F-92 (a) takes full years only, and the longest, years; the most yearly rows, and the
 * earliest year one may hold. A return's are `RETURN_MIN` and `PERIOD_RETURN_MAX` (index-years.ts), above what 50 years compound to at 20%
 * a year (910,044%), so it refuses no period the period's bound takes at such a rate.
 */
export const GAP_MAX = 100;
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

/** The country answers a fund bought abroad may give: not Israel, since the site works out a fund bought abroad as foreign. */
const ABROAD_COUNTRIES: readonly CountryAnswer[] = ["IE", "LU", "US", "other"];

/**
 * What each answer says (F-65): the kinds of fund it can be (in Tel Aviv an Israeli ETF or a foreign fund, by the country it is registered
 * in), the country answers it leaves open, the exchange abroad and the currency it is bought in. The site works out a fund from its manager
 * as an Israeli tracking fund, and one bought abroad as a foreign fund.
 */
const BUY_AT: Readonly<Record<BuyAt, { readonly kinds: { readonly israeli: OptionId | null; readonly foreign: OptionId | null }; readonly countries: readonly CountryAnswer[]; readonly exchange: FundExchange | null; readonly tradesIn: TradingCurrency }>> = {
  manager: { kinds: { israeli: "il-tracking", foreign: null }, countries: ["IL"], exchange: null, tradesIn: "ILS" },
  tase: { kinds: { israeli: "il-etf", foreign: "tase-foreign" }, countries: COUNTRIES, exchange: null, tradesIn: "ILS" },
  "us-usd": { kinds: { israeli: null, foreign: "abroad" }, countries: ABROAD_COUNTRIES, exchange: "us", tradesIn: "USD" },
  "europe-eur": { kinds: { israeli: null, foreign: "abroad" }, countries: ABROAD_COUNTRIES, exchange: "europe", tradesIn: "EUR" },
  "europe-usd": { kinds: { israeli: null, foreign: "abroad" }, countries: ABROAD_COUNTRIES, exchange: "europe", tradesIn: "USD" },
};

/** Whether a fund bought where this answer says is bought on an exchange, where each trade pays the bid-ask spread (A-08): all but from its manager. */
export const tradedOnExchange = (at: BuyAt): boolean => at !== "manager";

/** The country answers an answer to where the fund is bought leaves open (`BUY_AT`); before one, every answer. */
export const countriesAt = (at: BuyAt | null): readonly CountryAnswer[] => (at ? BUY_AT[at].countries : COUNTRIES);

/** Where a typed fund's record says it is registered: the country named, or another country the site has no rules for. */
const DOMICILE_OF = { IL: "IL", IE: "IE", LU: "LU", US: "US", other: "other" } as const satisfies Readonly<Record<CountryAnswer, string>>;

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

/** Where a saved fund is bought: a complete one's answer read back (`buyAtOf`), an incomplete one's as given; null where not given. */
export const savedBuyAt = (f: SavedFund): BuyAt | null => (isIncomplete(f) ? f.buyAt : buyAtOf(f));

/** The unit price unit that is a whole amount of a currency (`unitPriceUnits`, scale one); null where none is. */
export function unitOfCurrency(code: string): UnitPriceUnit | null {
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
export const isCustomFund = (rec: Pick<FundRecord, "id">): boolean => rec.id.startsWith("custom-fund-");
/** An Israeli fund has its fixed and variable fees and the trustee's; a foreign one its one yearly charge. */
const threeFees = (k: OptionId): boolean => REGISTERED[k] === "israel";
/** The one yearly charge's word: a foreign fund's, else an Israeli fund's fixed fee. */
const feeWord = (k: OptionId) => (REGISTERED[k] === "abroad" ? c.fields.yearly : c.fields.fixed);

export const newFundId = (): string => newId("custom-fund-");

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
  return currencyOfIndex !== null && currencyOfIndex !== "" && !isShekel(currencyOfIndex) ? currencyOfIndex : "USD";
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

const isObj = (x: unknown): x is Readonly<Record<string, unknown>> => typeof x === "object" && x !== null && !Array.isArray(x);

/** `undefined`: the field is not a figure of this shape, so the entry is left out. `min`: the least it may be, 0 unless it may be below zero. */
function figure(raw: unknown, unit: ValueObject["unit"], max: number, min = 0): ValueObject | null | undefined {
  if (raw === null || raw === undefined) return null;
  const r = valueObject.safeParse(raw);
  if (!r.success || r.data.state !== "entered" || r.data.unit !== unit) return undefined;
  const v = r.data.value;
  if (typeof v !== "number" || !Number.isFinite(v) || v < min || v > max) return undefined;
  // the schema knows no `about`: kept, so the sheet of a figure still says what it is after a reload
  const about = isObj(raw) && typeof raw.about === "string" ? raw.about : undefined;
  return about !== undefined && about !== "" ? ({ ...r.data, about } as ValueObject) : r.data;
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
    const kept = prices.map((p) => (p as { readonly data: GroupCopy["prices"][number] }).data);
    // the fees whose price the person chose to use (own-account.ts, `GroupCopy.adopted`): only fees of the group's own prices count; an older entry has none
    const wanted = Array.isArray(g.adopted) ? (g.adopted as readonly unknown[]) : [];
    const adopted = kept.map((p) => p.fee).filter((f, i, all) => wanted.includes(f) && all.indexOf(f) === i);
    // the group's own current-account price (F-102): a whole number of months, or none
    const ca = isObj(g.currentAccount) && Number.isInteger(g.currentAccount.exemptMonths) && (g.currentAccount.exemptMonths as number) > 0 ? { exemptMonths: g.currentAccount.exemptMonths as number, ...caSource(g.currentAccount.source) } : null;
    group = { name: g.name, kind: g.kind as GroupCopy["kind"], snapshot: g.snapshot, prices: kept, ...(adopted.length ? { adopted } : {}), ...(ca ? { currentAccount: ca } : {}) };
  }
  return { houseId: raw.houseId, houseName: raw.houseName, group };
}

/** Where the group's current-account price is printed (F-102), kept for the row's sources; a copy without it, or with a malformed one, has none. */
function caSource(raw: unknown): { readonly source?: { readonly url: string; readonly title: string; readonly page?: number } } {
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
 * The custom funds of a document that pass the check; a bad entry is left out, never a reason to refuse the file. A fund with its answers
 * reads as one (`CustomFund`); one that lacks any, as a fund saved before a save asked for them all, or an `IncompleteFund` the state wrote
 * back, reads as incomplete with what it has and nothing guessed (`placeAnswerOf`, `countryAnswerOf`). On an index the person added its
 * measure is its years (`measureFrom`), and a fund saved there with the answers a collected index asks instead lacks them.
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
    const measured = measureFrom(f, f.indexId, f.added);
    if (payout === undefined || yieldPct === undefined || perYear === undefined || measured === undefined) continue;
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
    // an Israeli kind has three fees, any other one; a kind not known yet keeps the one fee the panel asked for it
    const three = kind ? threeFees(kind) : false;
    const common = { id: f.id, name: f.name, number: typeof f.number === "string" && f.number ? f.number : null, indexId: f.indexId, variable: three ? variable : null, trustee: three ? trustee : null, hedged: f.hedged, yield: yieldPct, perYear, ...(unitPrice ? { unitPrice } : {}), added: f.added };
    const fees = fixed !== null && (!three || (variable !== null && trustee !== null));
    if (place.at && country && kind && fixed && fees && payout && measured.measure) {
      const at = BUY_AT[place.at];
      out.push({ ...common, kind, fixed, payout, country, measure: measured.measure, ...(at.exchange ? { exchange: at.exchange } : {}), tradesIn: at.tradesIn });
    } else out.push({ ...common, incomplete: true, buyAt: place.at, country, fixed, payout, ...measured.incomplete });
  }
  return out;
}

/**
 * A saved fund's measure (`FundMeasure`), read by the index it is on: on a collected index the answers, from a saved `measure` or the
 * fields a fund saved before it held them flat (`tracking`, `indexVersion`, `gap`); on an index the person added its years, one a calendar
 * year each, an entered return each, the index's four or fewer, measured again against the index years it holds as the panel measures
 * them (`measureYears`), so a document read in never brings a fund priced on years that measure no gap. `measure` null where it lacks any, with what it has for an incomplete fund
 * (`incomplete`). A way of following that is not an answer leaves the entry out (undefined); a gap, or an index's version, that is not the
 * shape the panel saves is not read, and the fund is kept, as one saved before the question; so is a hedged fund's single figure, which
 * leaves its hedging cost out (`gapFormsFor`).
 */
function measureFrom(f: Readonly<Record<string, unknown>>, indexId: string, added: string): { readonly measure: FundMeasure | null; readonly incomplete: Pick<IncompleteFund, "tracking" | "indexVersion" | "gap" | "years" | "yearsCurrency" | "launched"> } | undefined {
  const m = isObj(f.measure) ? f.measure : null;
  if (isAddedIndexId(indexId)) {
    const years = m?.kind === "years" ? fundYearsFrom(m.years) : [];
    if (years === undefined) return undefined;
    const against = m?.kind === "years" ? parseIndexYears(m.against) : null;
    const launched = savedYear(m?.kind === "years" ? m.launched : f.launched);
    const measured = against && launched !== null ? measureYears(against, years, launched, added) : null;
    if (measured?.kind === "measured") return { measure: measured.measure, incomplete: { tracking: null, years } };
    const typedIn = against?.currency ?? FUND_YEARS_CURRENCIES.find((x) => x === f.yearsCurrency);
    return { measure: null, incomplete: { tracking: null, years, ...(typedIn ? { yearsCurrency: typedIn } : {}), ...(launched !== null ? { launched } : {}) } };
  }
  const src = m?.kind === "answers" ? m : f;
  const tracking = src.tracking === null || src.tracking === undefined ? null : TRACKINGS.find((t) => t === src.tracking);
  if (tracking === undefined) return undefined;
  const read = gapFrom(src.gap);
  const gap = read && gapFormsFor(f.hedged === true).includes(read.kind) ? read : null;
  const indexVersion = indexVersionFrom(src.indexVersion);
  const answers = { ...(indexVersion ? { indexVersion } : {}), ...(gap ? { gap } : {}) };
  return { measure: tracking ? { kind: "answers", tracking, ...answers } : null, incomplete: { tracking, ...answers } };
}

/** A saved fund's years: each a calendar year once with an entered return (`enteredReturn`), up to the index's four; undefined where they are not that shape. */
function fundYearsFrom(raw: unknown): readonly FundYear[] | undefined {
  if (!Array.isArray(raw) || raw.length > YEARS_COUNT) return undefined;
  const out: FundYear[] = [];
  for (const r of raw) {
    const year = isObj(r) ? savedYear(r.year) : null;
    const fund = isObj(r) ? enteredReturn(r.fund) : null;
    if (year === null || fund === null || out.some((x) => x.year === year)) return undefined;
    out.push({ year, fund });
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
function placeAnswerOf(f: Readonly<Record<string, unknown>>): { readonly at: BuyAt | null; readonly kind: OptionId | null } | undefined {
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
function countryAnswerOf(raw: unknown, place: { readonly at: BuyAt | null; readonly kind: OptionId | null }): CountryAnswer | null | undefined {
  if (raw === null || raw === "unsure") return place.at && countriesAt(place.at).length === 1 ? countriesAt(place.at)[0] : null;
  const open = place.at ? countriesAt(place.at) : place.kind === "abroad" ? ABROAD_COUNTRIES : COUNTRIES;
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
    const fund = figure(raw.fund, "pct", PERIOD_RETURN_MAX, RETURN_MIN);
    const index = figure(raw.index, "pct", PERIOD_RETURN_MAX, RETURN_MIN);
    const years = figure(raw.years, "years", PERIOD_YEARS_MAX, PERIOD_YEARS_MIN);
    if (!fund || !index || !years || periodGap(fund.value as number, index.value as number, years.value as number) === null) return null;
    return { kind: "returns", fund, index, years };
  }
  if (raw.kind !== "years" || !Array.isArray(raw.rows) || raw.rows.length === 0 || raw.rows.length > GAP_ROWS_MAX) return null;
  const rows: GapRow[] = [];
  for (const r of raw.rows as readonly unknown[]) {
    if (!isObj(r) || !Number.isInteger(r.year) || (r.year as number) < GAP_ROW_FIRST_YEAR || rows.some((x) => x.year === r.year)) return null;
    const fund = figure(r.fund, "pct", PERIOD_RETURN_MAX, RETURN_MIN);
    const index = figure(r.index, "pct", PERIOD_RETURN_MAX, RETURN_MIN);
    if (!fund || !index || (r.year as number) > lastGapYear(fund.checked) || (r.year as number) > lastGapYear(index.checked)) return null;
    rows.push({ year: r.year as number, fund, index });
  }
  if (yearsGap(rows.map((r) => ({ year: r.year, fund_pct: r.fund.value as number, tracking_pct: r.index.value as number }))) === null) return null;
  return { kind: "years", rows };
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
  readonly name: string;
  readonly number: string;
  /** Null: not answered yet; saving asks for it. */
  readonly buyAt: BuyAt | null;
  /** Where the answer to `buyAt` leaves one country (`countriesAt`), that one; null: not answered yet, and saving asks for it. */
  readonly country: CountryAnswer | null;
  /** The fees as typed; null: not typed yet, and saving asks for each the kind has (`answered`). */
  readonly fixed: number | null;
  readonly variable: number | null;
  readonly trustee: number | null;
  /** Null: not chosen yet, on a foreign index; saving asks for it. On an Israeli index it is false and never asked. */
  readonly hedged: boolean | null;
  /** Null: not answered yet; saving asks for it. */
  readonly payout: FundPayout | null;
  readonly yield: number | null;
  readonly perYear: PerYear | null;
  /** Null: not answered yet; saving asks for it. */
  readonly tracking: FundTracking | null;
  /** How the index it measures itself against counts dividends; null: not answered. */
  readonly indexVersion: IndexVersion | null;
  /** How the fund's document prints its gap, which the panel asks it as; a new draft starts with the tracking difference. */
  readonly gapForm: GapForm;
  /** The tracking difference as typed, percent a year; null: not typed. */
  readonly gap: number | null;
  /** The fund's and its index's cumulative returns over one period, percent, and its length in years, as typed; null: not typed. */
  readonly gapReturns: { readonly fund: number | null; readonly index: number | null; readonly years: number | null };
  /** The yearly rows as typed, the year and the two returns of each, percent; null: not typed. A new draft starts with one empty row. */
  readonly gapRows: readonly DraftGapRow[];
  /** On an index the person added: the fund's return in each of the index's years, as typed; null: not typed. One row a year the index holds. */
  readonly years: readonly DraftYear[];
  /** The currency the fund's years are typed in, an answer a save asks for on an index the person added; null: not answered. */
  readonly yearsCurrency: FundYearsCurrency | null;
  /**
   * The year it was launched, an answer a save asks for on an index the person added: typed, or read from its justETF page's Inception/
   * Listing Date in a paste (justetf-paste.ts); as typed, a year only once `launchedYear` reads one.
   */
  readonly launched: string;
  /** As typed, with the unit it was typed in (`unitPriceUnit` of the kind it was typed for); null: not typed. */
  readonly unitPrice: DraftUnitPrice | null;
  /**
   * The answer the fund's number filled, which the panel says so beside (fund-number.ts `draftWithNumber`): the country from an ISIN's
   * letters. A choice the person makes clears it.
   */
  readonly fromNumber: { readonly country: boolean };
}

export interface DraftGapRow {
  readonly year: number | null;
  readonly fund: number | null;
  readonly index: number | null;
}

/** One of the index's years in a fund's draft: the year, and the fund's return that year as typed, percent; null: not typed. */
interface DraftYear {
  readonly year: CalendarYear;
  readonly fund: number | null;
}

interface DraftUnitPrice {
  readonly value: number;
  readonly unit: UnitPriceUnit;
}

const norm = (s: string): string => s.trim().replace(/\s+/g, " ");

/**
 * A saved fund's draft, or a new one: `start` the first question's two answers it opens with (the panel's "save and add another" keeps
 * them, both null for a fresh one); `israeliIndex`: a fund on an Israeli index has no currency to neutralise, so it starts and stays
 * unhedged; `years`: the years of the index the person added it is on, a row each, its saved return in a year kept (null on a collected
 * index, or one whose years are not given). An incomplete fund opens with what it has, its missing answers unanswered (`incompletePlaceOf`).
 */
export function fundDraftOf(f: SavedFund | null, on: { readonly start: { readonly buyAt: BuyAt | null; readonly country: CountryAnswer | null }; readonly israeliIndex: boolean; readonly years: IndexYears | null }): FundDraft {
  const saved = f ? savedYearsOf(f) : [];
  const years = (on.years?.rows ?? []).map((r) => ({ year: r.year, fund: numberOf(saved.find((y) => y.year === r.year)?.fund ?? null) }));
  if (!f) return { name: "", number: "", ...on.start, fixed: null, variable: null, trustee: null, hedged: on.israeliIndex ? false : null, payout: null, yield: null, perYear: null, tracking: null, indexVersion: null, ...draftGapOf(undefined), years, yearsCurrency: null, launched: "", unitPrice: null, fromNumber: NOT_FROM_NUMBER };
  const answers = isIncomplete(f) ? { tracking: f.tracking, indexVersion: f.indexVersion ?? null, gap: f.gap } : f.measure.kind === "answers" ? { tracking: f.measure.tracking, indexVersion: f.measure.indexVersion ?? null, gap: f.measure.gap } : { tracking: null, indexVersion: null, gap: undefined };
  const place = isIncomplete(f) ? incompletePlaceOf(f, on.israeliIndex) : { buyAt: buyAtOf(f), country: f.country };
  return { name: f.name, number: f.number ?? "", ...place, fixed: numberOf(f.fixed), variable: numberOf(f.variable), trustee: numberOf(f.trustee), hedged: f.hedged, payout: f.payout, yield: numberOf(f.yield), perYear: f.perYear, tracking: answers.tracking, indexVersion: answers.indexVersion, ...draftGapOf(answers.gap), years, yearsCurrency: savedYearsCurrencyOf(f), launched: String(savedLaunchedOf(f) ?? ""), unitPrice: draftPriceOf(f.unitPrice), fromNumber: NOT_FROM_NUMBER };
}

/** The currency a saved fund's years were typed in: a complete one's, its index years' table's; an incomplete one's as given; else none. */
const savedYearsCurrencyOf = (f: SavedFund): FundYearsCurrency | null => (isIncomplete(f) ? (f.yearsCurrency ?? null) : f.measure.kind === "years" ? f.measure.against.currency : null);

/**
 * The year a draft's launch answer reads as: four digits that are a calendar year (`calendarYear`) reached by `today`, the day of the
 * panel; null for anything else, a year still to come among them, so a save asks for it again rather than blocking a fund launched then.
 */
const launchedYear = (typed: string, today: string): CalendarYear | null => {
  const year = /^\d{4}$/.test(typed.trim()) ? calendarYear(Number.parseInt(typed.trim(), 10)) : null;
  return year !== null && year <= Number.parseInt(today.slice(0, 4), 10) ? year : null;
};

/** The year a saved fund was launched: a complete one's measured by years, an incomplete one's as given; else none. */
const savedLaunchedOf = (f: SavedFund): CalendarYear | null => (isIncomplete(f) ? (f.launched ?? null) : f.measure.kind === "years" ? f.measure.launched : null);

/** The years a saved fund gives: a complete one's measured by years, an incomplete one's given so far; none for one measured by answers. */
const savedYearsOf = (f: SavedFund): readonly FundYear[] => (isIncomplete(f) ? (f.years ?? []) : f.measure.kind === "years" ? f.measure.years : []);

/**
 * An incomplete fund's two place answers as its draft opens with them. On an Israeli index the panel offers Israel as the only country, as
 * a new fund there starts with it: so its draft does too, and keeps where it is bought only where that answer leaves Israel open.
 */
function incompletePlaceOf(f: IncompleteFund, israeliIndex: boolean): { readonly buyAt: BuyAt | null; readonly country: CountryAnswer | null } {
  if (!israeliIndex) return { buyAt: f.buyAt, country: f.country };
  return { buyAt: f.buyAt && countriesAt(f.buyAt).includes("IL") ? f.buyAt : null, country: "IL" };
}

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
const rowTyped = (r: DraftGapRow): r is DraftGapRow & { readonly year: number; readonly fund: number; readonly index: number } => r.year !== null && r.fund !== null && r.index !== null;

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
  const some = (xs: readonly (number | null)[]): boolean => xs.some((x) => x !== null) && xs.some((x) => x === null);
  if (form === "returns" && some([d.gapReturns.fund, d.gapReturns.index, d.gapReturns.years])) return "partial";
  if (form === "years") {
    if (d.gapRows.some((r) => some([r.year, r.fund, r.index]))) return "partial";
    if (!gapRowsDistinct(d.gapRows)) return "twice";
  }
  return draftGapBeyond(d, today) ? "beyond" : null;
}

/** The kind a draft makes, or null before the first two questions are answered. */
export const draftKind = (d: Pick<FundDraft, "buyAt" | "country">): OptionId | null => (d.buyAt && d.country ? kindOf(d.buyAt, d.country) : null);

/** The unit a draft's unit price is typed in (`unitPriceUnit`); null before where it is bought is answered, or where it is bought by amount. */
export const draftPriceUnit = (d: Pick<FundDraft, "buyAt">): UnitPriceUnit | null => (d.buyAt ? unitPriceUnit(d.buyAt) : null);

/** Where a unit price is printed, by the unit it is typed in: a price in agorot is Tel Aviv's (ETF-92), any other a price abroad. */
export const unitPriceWhere = (unit: UnitPriceUnit): Where => (unit === "agorot" ? c.where.unitPriceTase : c.where.unitPrice);

function draftPriceOf(v: CustomFund["unitPrice"]): DraftUnitPrice | null {
  const value = v ? numberOf(v) : null;
  return v && value !== null ? { value, unit: v.unit } : null;
}

/**
 * The draft with another answer to where it is bought or where it is registered: a country the new answer closes gives way to the one it
 * leaves (Israel from the manager), or to none; a unit price typed in another unit than the new one's is not a price in it, and is cleared
 * (F-109).
 */
export function draftWithPlace(d: FundDraft, place: { readonly buyAt: BuyAt; readonly country: CountryAnswer | null }): FundDraft {
  const open = countriesAt(place.buyAt);
  const [only] = open;
  const country = place.country && open.includes(place.country) ? place.country : open.length === 1 && only ? only : null;
  const next = { ...d, buyAt: place.buyAt, country };
  return { ...next, unitPrice: d.unitPrice?.unit === draftPriceUnit(next) ? d.unitPrice : null };
}

/** Whether a draft's yearly cost is typed: every fee its kind has (`threeFees`); before its kind is known, the one fee the panel asks. */
export const feesTyped = (d: Pick<FundDraft, "buyAt" | "country" | "fixed" | "variable" | "trustee">): boolean => {
  const kind = draftKind(d);
  return d.fixed !== null && (!kind || !threeFees(kind) || (d.variable !== null && d.trustee !== null));
};

/**
 * What a save still needs, each its own: a name, not taken by another fund of the index; the fund's number (an ISIN or a Tel Aviv security
 * number, `readFundNumber`); where it is bought and where it is registered; its yearly cost (an Israeli fund's three fees, a foreign fund's
 * one); what it does with dividends, and for one that pays them out its yield and how often; on any index but an Israeli one, the currency
 * answer. Then its measure (`MeasureOn`): on a collected index how it follows its index, and a gap typed with no problem (`gapProblemOf`);
 * on an index the person added its return in each of the index's years, which the index must hold first (`index-years-none`).
 */
export type EntryError = "name-empty" | "name-taken" | "number-none" | "hedged-none" | "place-none" | "country-none" | "fee-none" | "payout-none" | "yield-none" | "per-year-none" | "tracking-none" | "gap" | "years-none" | "years-currency-none" | "launched-none" | "index-years-none";

/**
 * What the fund is measured by, from the index it is added on: the answers a collected index asks (`answers`), or the years of an index the
 * person added (`years`), null where that index's years are not given yet.
 */
export type MeasureOn = { readonly kind: "answers" } | { readonly kind: "years"; readonly index: IndexYears | null };

/**
 * Why a fund can't be added at all, whatever else is typed: each its own shape, with what the reason names and no figure.
 * - `hedged`: a hedged fund on an index the person added: its years move with the exchange rate as well as its costs, and its index's years
 *   are not hedged (method F-133 (c)).
 * - `young`: launched in or after its index's first year (`launched`, the year), so it has no four full years.
 * - `other-payout`: registered in a country the site has no rules for, and paying dividends out: what that country withholds from each
 *   distribution is not known (F-20, `distributionTaxKnown`).
 * - `currency-differs`: its years are typed in another currency than its index's table: a move in the exchange rate between them would
 *   enter its gap as a cost or a lead (method F-92 (a)), and the method holds no conversion of a year's return from one to the other.
 * - `years-beyond`: its years against the index's work out to a yearly gap beyond `GAP_MAX` either way, no gap a fund has.
 */
export type FundBlock = { readonly kind: "hedged" } | { readonly kind: "young"; readonly launched: CalendarYear } | { readonly kind: "currency-differs"; readonly fund: FundYearsCurrency; readonly index: IndexYears["currency"] } | { readonly kind: "other-payout" } | { readonly kind: "years-beyond" };

/** What the panel offers to save: the fund, complete; what is still missing; or why it can't be added (`FundBlock`), with what is missing beside. */
export type FundParse = { readonly kind: "complete"; readonly fund: CustomFund } | { readonly kind: "missing"; readonly missing: readonly EntryError[] } | { readonly kind: "blocked"; readonly why: FundBlock; readonly missing: readonly EntryError[] };

/** What a draft is parsed against: the index's other funds, whose names it may not take, its measure, and the fund as saved. */
export interface FundContext {
  readonly others: readonly { readonly id: string; readonly name: string }[];
  /** The id the fund saves with: the saved one's, or a new one. */
  readonly id: string;
  readonly indexId: string;
  readonly on: MeasureOn;
  /** Whether the currency answer is asked: on any index but an Israeli one. */
  readonly asksHedge: boolean;
  readonly today: string;
  /** The fund as saved, whose unit price keeps its date where its value is the same (F-65: dated the day it was typed); null for a new one. */
  readonly before: SavedFund | null;
}

/** A draft's years each typed and a return (`returnPct`), against the index's: null where one is not, or the index holds none. */
function draftYearsOf(d: Pick<FundDraft, "years">, index: IndexYears | null): readonly { readonly year: CalendarYear; readonly fund: number; readonly index: number }[] | null {
  if (!index) return null;
  const out = index.rows.map((r) => {
    const typed = d.years.find((y) => y.year === r.year)?.fund ?? null;
    const fund = typed === null ? null : returnPct(typed);
    const gross = typeof r.gross.value === "number" ? r.gross.value : null;
    return fund === null || gross === null ? null : { year: r.year, fund, index: gross };
  });
  return out.every((x) => x !== null) ? out : null;
}

/**
 * What a draft's years lack, whatever else it lacks, in the form's order: a return in each of the index's years (`draftYearsOf`), their
 * currency, the year the fund was launched. Empty: given. The checklist's years item reads it, so it says only what the years lack.
 */
export type YearsLack = "returns" | "currency" | "launched";
export const yearsLack = (d: Pick<FundDraft, "years" | "yearsCurrency" | "launched">, index: IndexYears | null, today: string): readonly YearsLack[] => [
  ...(draftYearsOf(d, index) === null ? (["returns"] as const) : []),
  ...(d.yearsCurrency === null ? (["currency"] as const) : []),
  ...(launchedYear(d.launched, today) === null ? (["launched"] as const) : []),
];

/** Why a draft can't be added (`FundBlock`); null where nothing stops it. The first that holds, in the order the panel says them. */
export function blockOf(d: FundDraft, on: MeasureOn, today: string): FundBlock | null {
  if (on.kind === "years") {
    if (d.hedged === true) return { kind: "hedged" };
    const first = on.index?.rows.at(-1)?.year ?? null;
    const launched = launchedYear(d.launched, today);
    if (first !== null && launched !== null && launched >= first) return { kind: "young", launched };
    if (on.index && d.yearsCurrency !== null && d.yearsCurrency !== on.index.currency) return { kind: "currency-differs", fund: d.yearsCurrency, index: on.index.currency };
  }
  if (d.country === "other" && d.payout === "distributing") return { kind: "other-payout" };
  if (on.kind === "years") {
    const years = draftYearsOf(d, on.index);
    if (years && yearsGap(years.map((y) => ({ year: y.year, fund_pct: y.fund, tracking_pct: y.index }))) === null) return { kind: "years-beyond" };
  }
  return null;
}

/** What a draft still lacks for a save (`EntryError`), in the panel's order. */
export function missingOf(d: FundDraft, ctx: Pick<FundContext, "others" | "id" | "on" | "asksHedge" | "today">): readonly EntryError[] {
  const out: EntryError[] = [];
  const name = norm(d.name);
  if (name === "") out.push("name-empty");
  else if (ctx.others.some((x) => x.id !== ctx.id && norm(x.name) === name)) out.push("name-taken");
  if (!isFundNumber(readFundNumber(d.number))) out.push("number-none");
  if (ctx.asksHedge && d.hedged === null) out.push("hedged-none");
  if (d.buyAt === null) out.push("place-none");
  if (d.country === null) out.push("country-none");
  if (!feesTyped(d)) out.push("fee-none");
  if (d.payout === null) out.push("payout-none");
  if (d.payout === "distributing" && d.yield === null) out.push("yield-none");
  if (d.payout === "distributing" && d.perYear === null) out.push("per-year-none");
  switch (ctx.on.kind) {
    case "answers":
      if (d.tracking === null) out.push("tracking-none");
      if (gapProblemOf(d, ctx.today) !== null) out.push("gap");
      break;
    case "years":
      if (!ctx.on.index) out.push("index-years-none");
      else if (draftYearsOf(d, ctx.on.index) === null) out.push("years-none");
      if (ctx.on.index && d.yearsCurrency === null) out.push("years-currency-none");
      if (ctx.on.index && launchedYear(d.launched, ctx.today) === null) out.push("launched-none");
      break;
    default:
      assertNever(ctx.on);
  }
  return out;
}

/**
 * The one way a draft becomes a fund: blocked where something stops it (`blockOf`), missing where a save still needs an answer
 * (`missingOf`), else the fund it saves (`fundOfAnswers`).
 */
export function parseFund(d: FundDraft, ctx: FundContext): FundParse {
  const missing = missingOf(d, ctx);
  const why = blockOf(d, ctx.on, ctx.today);
  if (why) return { kind: "blocked", why, missing };
  // a draft missing nothing makes a fund (`missingOf` asks every answer `fundOfAnswers` reads); were one not to, the save stays held
  const fund = missing.length > 0 ? null : fundOfAnswers(d, ctx);
  return fund ? { kind: "complete", fund } : { kind: "missing", missing };
}

/**
 * The fund a draft's answers make, the record's answers alone: where it is bought and registered, its fee, what it does with dividends and
 * its measure; null where one is not given. Its name and number as typed, unchecked: `parseFund` checks them for a save, and the panel's
 * preview reads the fund before they are typed. A unit price typed in another unit than its place's is not a price in it, and is not saved.
 */
export function fundOfAnswers(d: FundDraft, ctx: Pick<FundContext, "id" | "indexId" | "on" | "today" | "before">): CustomFund | null {
  const { buyAt, country, fixed, payout } = d;
  const measure = measureOfDraft(d, ctx);
  if (buyAt === null || country === null || fixed === null || payout === null || measure === null || !feesTyped(d)) return null;
  const w = c.fields;
  const today = ctx.today;
  const kind = kindOf(buyAt, country);
  const at = BUY_AT[buyAt];
  const three = threeFees(kind);
  const priceUnit = draftPriceUnit(d);
  const typed = priceUnit && d.unitPrice && d.unitPrice.unit === priceUnit && d.unitPrice.value !== 0 ? { value: d.unitPrice.value, unit: priceUnit } : null;
  const kept = typed && ctx.before?.unitPrice && ctx.before.unitPrice.unit === typed.unit && ctx.before.unitPrice.value === typed.value ? ctx.before.unitPrice : null;
  const number = norm(d.number).toUpperCase();
  return {
    id: ctx.id,
    name: norm(d.name).slice(0, NAME_MAX),
    number: number === "" ? null : number,
    indexId: ctx.indexId,
    kind,
    fixed: entered(fixed, "pct_per_year", today, feeWord(kind)),
    variable: three ? vo(d.variable, "pct_per_year", today, w.variable) : null,
    trustee: three ? vo(d.trustee, "pct_per_year", today, w.trustee) : null,
    hedged: d.hedged === true,
    payout,
    yield: payout === "distributing" ? vo(d.yield, "pct_per_year", today, w.yield) : null,
    perYear: payout === "distributing" ? d.perYear : null,
    country,
    measure,
    ...(at.exchange ? { exchange: at.exchange } : {}),
    tradesIn: at.tradesIn,
    ...(typed ? { unitPrice: kept ?? { ...entered(typed.value, typed.unit, today, w.unitPrice), unit: typed.unit } } : {}),
    added: today,
  };
}

/** The measure a draft saves (`FundMeasure`): its answers on a collected index, its years on an index the person added; null where not given. */
function measureOfDraft(d: FundDraft, ctx: Pick<FundContext, "on" | "today">): FundMeasure | null {
  switch (ctx.on.kind) {
    case "answers": {
      if (d.tracking === null) return null;
      const gap = gapOfDraft(d, ctx.today);
      return { kind: "answers", tracking: d.tracking, ...(d.indexVersion ? { indexVersion: d.indexVersion } : {}), ...(gap ? { gap } : {}) };
    }
    case "years": {
      // only years typed in the index's table's currency are measured against it (`currency-differs`)
      const index = ctx.on.index;
      const years = draftYearsOf(d, index);
      const launched = launchedYear(d.launched, ctx.today);
      if (!index || !years || launched === null || d.yearsCurrency !== index.currency) return null;
      const measured = measureYears(index, years.map((y) => ({ year: y.year, fund: entered(y.fund, "pct", ctx.today, c.fields.yearFund(y.year)) })), launched, ctx.today);
      return measured.kind === "measured" ? measured.measure : null;
    }
    default:
      return assertNever(ctx.on);
  }
}

const vo = (v: number | null, unit: ValueObject["unit"], today: string, about: string): ValueObject | null => (v === null ? null : entered(v, unit, today, about));

/** The benchmark of a typed fund's record (`entered_tracking.benchmark`) from the answer on its index's version: "not sure" is unstated. */
const BENCHMARK_OF = { net: "net", gross: "gross", unsure: "unstated" } as const satisfies Readonly<Record<IndexVersion, NonNullable<FundRecord["entered_tracking"]>["benchmark"]>>;

// ---------------------------------------------------------------- what the row says

/** A term of a fund: the figures typed of it. */
export interface EntryTerm {
  readonly id: string;
  readonly word: string;
  /** The figures of the term that were typed, with the word before each. */
  readonly figures: readonly { readonly before: string | null; readonly value: SiteValue }[];
}

const asSite = (v: ValueObject) => v as SiteValue;

/** A fund's terms as typed: its fees, and what else the person entered that the run reads. `index`: the years of the index the person added it is on. */
export function fundTerms(f: CustomFund): readonly EntryTerm[] {
  const w = c.fields;
  const fees: readonly (readonly [string, string, ValueObject | null])[] = threeFees(f.kind) ? [["fixed", w.fixed, f.fixed], ["variable", w.variable, f.variable], ["trustee", w.trustee, f.trustee]] : [["fixed", feeWord(f.kind), f.fixed]];
  const shown: EntryTerm[] = fees.flatMap(([id, word, v]) => (v ? [{ id, word, figures: [{ before: null, value: asSite(v) }] }] : []));
  // a yield left empty is not zero: the fund then has no price, and its row says why
  if (f.payout === "distributing" && f.yield) shown.push({ id: "yield", word: w.yield, figures: [{ before: null, value: asSite(f.yield) }] });
  // the gap entered, which the run reads in place of the site's reading of the tax inside the fund (F-92 (a), F-133 (b)): as typed, or the
  // yearly gap worked out from a period's returns or the years', whose sheet lists them
  const gap = measuredGapOf(f);
  if (gap) shown.push({ id: "gap", word: w.gap, figures: [{ before: null, value: asSite(gap) }] });
  // a unit price left empty on a fund bought on an exchange leaves it no price (F-109), and its row says why
  if (f.unitPrice) shown.push({ id: "unitPrice", word: w.unitPrice, figures: [{ before: null, value: asSite(f.unitPrice) }] });
  return shown;
}

/** The gap a fund's record holds (F-92 (a)): the one entered on a collected index, or its years' against the index's; null where none. */
function measuredGapOf(f: CustomFund): ValueObject | null {
  const m = f.measure;
  switch (m.kind) {
    case "answers":
      return m.gap ? gapValueOf(m.gap, f.added) : null;
    case "years":
      return m.gap;
    default:
      return assertNever(m);
  }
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
    legal_form: israeli ? defined(copy.typeTags[f.kind], "copy.typeTags[f.kind] is there") : defined(c.kinds[f.kind], "c.kinds[f.kind] is there"),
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
    ...measureRecordOf(f),
    // F-65, F-109, F-128: the exchange of the line abroad the person named, and the unit price as they typed it
    ...(f.exchange ? { exchange: f.exchange } : {}),
    ...(f.unitPrice ? { share_price: f.unitPrice } : {}),
    snapshot: f.added,
  };
}

/**
 * What a typed fund's record says of how it is measured. On a collected index, how it follows its index (`replication.method`, which F-107
 * and F-133 read), and the index's version and the gap as the person said them, which F-92 (b) and F-133 read as they read a collected
 * fund's `tracking_record`; a version not said, or "not sure", is unstated, and a gap against it runs at the net reading (F-92 (d)). On an
 * index the person added, no way of following: its years against the index's gross years, a gap against the gross version, which holds its
 * tax and every cost beyond its fees (F-92 (a), F-133 (c)): its measure always holds its gap (`YearsMeasure`), so its record always does.
 */
function measureRecordOf(f: CustomFund): Pick<FundRecord, "replication" | "entered_tracking"> {
  const m = f.measure;
  switch (m.kind) {
    case "answers": {
      const gap = m.gap ? gapValueOf(m.gap, f.added) : null;
      return { replication: { method: m.tracking, source: { url: "local", checked: f.added } }, ...(m.indexVersion || gap ? { entered_tracking: { benchmark: BENCHMARK_OF[m.indexVersion ?? "unsure"], ...(gap ? { gap } : {}) } } : {}) };
    }
    case "years":
      return { entered_tracking: { benchmark: "gross", gap: m.gap } };
    default:
      return assertNever(m);
  }
}

/** F-109: a fund bought in whole units whose record holds no unit price: a collected one is priced by amount, and its row says so; a typed one has no price (`customFundGaps`). */
export const unitPriceMissing = (rec: FundRecord, option: OptionId): boolean => option !== "il-tracking" && typeof rec.share_price?.value !== "number";

/**
 * Why a fund the person typed has no price, every reason, from what they said of it and the option it is listed under, in the order the
 * page names the first (its row says one); none: nothing they left out stops it. The page and the panel's checklist both read it.
 */
export type CustomFundGap = "hedged-on-added" | "unit-price-unknown" | "need-yield" | "domicile-unknown" | "no-hedge-entered";
export function customFundGaps(rec: FundRecord, option: OptionId): readonly CustomFundGap[] {
  const out: CustomFundGap[] = [];
  // a hedged fund on an index the person added: its years move with the exchange rate as well as its costs, against index years that are
  // not hedged, so they measure no gap (F-92 (a)); its panel no longer saves one, and one saved before is listed with this reason
  const hedgedOnAdded = rec.hedged === true && isAddedIndexId(rec.exposure_id);
  if (hedgedOnAdded) out.push("hedged-on-added");
  // a fund bought on an exchange is bought in whole units (F-109): by amount, with no unit price, it would buy fractions the exchange does
  // not sell, which flatters it, and no bound is cautious for a price, so it has none until the price is entered
  if (unitPriceMissing(rec, option)) out.push("unit-price-unknown");
  // a hedged fund's cost is mostly its gap (F-92 (c)): it is priced on the gap entered, which F-92 (d) always compares, against the version
  // said or, not said, at the net reading
  if (rec.hedged === true && !hedgedOnAdded && !rec.entered_tracking?.gap) out.push("no-hedge-entered");
  if (rec.distribution_policy === "distributing") {
    // the tax on a distribution is known by the fund's country (F-20, the engine's `distributionTaxKnown`): a country it has no row for has
    // no price
    if (!distributionTaxKnown(rec.domicile)) out.push("domicile-unknown");
    if (!rec.distribution) out.push("need-yield");
  }
  return out;
}

/** The figures a run on an entry rests on, for its provenance sheet: only what was typed. */
function inputsOf(terms: readonly EntryTerm[], owner: string): Readonly<Record<string, SiteValue>> {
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
  readonly layered: Readonly<Record<string, NonNullable<ProviderInput["layered"]>>>;
  /** By account id: the house such an account stands on. It is priced where that house is, on that house's own reading of its price list, and nowhere else. */
  readonly bases?: Readonly<Record<string, string>>;
  /** By account or fund id: what its run's provenance sheet lists. */
  readonly inputs: Readonly<Record<string, Readonly<Record<string, SiteValue>>>>;
  /**
   * What a fund on a custom index needs of its index: no exposure record exists for one (F-65). Its currency is not known: a foreign one
   * stands in, which a fund bought in a foreign currency replaces with its own (invest.ts `exposureOf`).
   */
  readonly exposures: Readonly<Record<string, Pick<ExposureRecord, "id" | "cash_like" | "currency">>>;
  /**
   * By fund id: the foreign currency the person said a fund is bought in (`foreignOf` its `tradesIn`). On an index they added, whose currency the site
   * does not know, the fund's run moves with it and its label names it (invest.ts `exposureOf`, `indexSeenBy`).
   */
  readonly boughtIn: Readonly<Record<string, string>>;
}

// an index the person added gives its run no currency: a foreign one in dollars, as the page's generic fund abroad; its years' table is
// in euros or dollars, only the currency those years are in (method F-92 (a))
const customExposures = (indices: readonly CustomIndex[]): EnteredInBundle["exposures"] => Object.fromEntries(indices.map((i) => [i.id, { id: i.id, cash_like: false, currency: "USD" }]));

/**
 * The currency a typed fund on an index the person added moves with, since the site does not know the index's own (F-65): none where they
 * the foreign currency they said the fund is bought in; else the stand-in of `customExposures`. The page's
 * run (invest.ts `exposureOf`), its labels (`indexSeenBy`) and the panel's preview each read it here.
 */
export type AddedIndexCurrency = { readonly kind: "bought-in"; readonly currency: string } | { readonly kind: "stand-in" };
export function addedIndexCurrency(fund: { readonly boughtIn: string | null }): AddedIndexCurrency {
  return fund.boughtIn !== null && fund.boughtIn !== "" ? { kind: "bought-in", currency: fund.boughtIn } : { kind: "stand-in" };
}

/** The currency of the index a typed fund is on: a collected index's, else a custom one's (`customExposures`); null where neither holds it. */
const indexCurrencyOf = (bundle: Pick<IndicesBundle, "exposures">, exposures: EnteredInBundle["exposures"], f: CustomFund): string | null =>
  bundle.exposures.find((e) => e.id === f.indexId)?.currency ?? exposures[f.indexId]?.currency ?? null;

/** The bundle with the person's funds in it, those with their five answers (`answeredFunds`). None: the same object, so the page prices nothing again. */
export function withCustomEntries(bundle: IndicesBundle, saved: readonly SavedFund[], indices: readonly CustomIndex[]): IndicesBundle {
  const funds = answeredFunds(saved, indices);
  if (funds.length === 0) return bundle;
  const exposures = customExposures(indices);
  const currencyOf = (f: CustomFund): string | null => indexCurrencyOf(bundle, exposures, f);
  const held = bundle.entered;
  return {
    ...bundle,
    funds: [...bundle.funds, ...funds.map((f) => recordOfFund(f, currencyOf(f)))],
    entered: {
      layered: held?.layered ?? {},
      ...(held?.bases ? { bases: held.bases } : {}),
      inputs: { ...held?.inputs, ...Object.fromEntries(funds.map((f) => [f.id, inputsOf(fundTerms(f), f.name)] as const)) },
      exposures: { ...held?.exposures, ...exposures },
      boughtIn: { ...held?.boughtIn, ...Object.fromEntries(funds.flatMap((f) => { const ccy = foreignOf(f.tradesIn); return ccy ? [[f.id, ccy] as const] : []; })) },
    },
  };
}
