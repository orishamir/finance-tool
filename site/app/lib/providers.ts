// The securities data in the browser and at build: the bundle of every bank and broker snapshot, fund and exposure record
// the index page and the funds page read, and how one fund runs through the engine. The index page ranks the houses. No fee, rate or rule figure
// is written here: tariffs come from the snapshots in the bundle, and every number leaves as a value object with its
// state. Pure: no storage; the bundle is fetched once.
import type { DealsInBundle } from "./deal-account/bundle";
import type { Missing } from "./deal-account/plan";
import { distributionTaxKnown, dividendsOf, fundOf, recordDistribution, tieThreshold, type RunContext } from "@finance-tool/engine";
import { fractionOf, isoCurrency, isShekel, isTaseForeignLine, type ExposureRecord, type FeesSnapshot, type FundListFile, type FundRecord, type ParameterRecord, type Percent, type RuleRecord } from "@finance-tool/schema";
import { nisPerNumber, type FxHistory, type FxSnapshot } from "./fx";
import { withoutLtd } from "./company-name";
import { isCustomFund, type EnteredInBundle } from "./custom-entries";
import { type SiteValue } from "./value";
import type { RefLink } from "./sources";
import type { RuleHead } from "./rule-card-file";


// ---------------------------------------------------------------- the data (providers.server.ts)


const PRICED_ON_PREMISE = ["mutual_fund_units", "etf_units", "tase_foreign_fund_units", "foreign_securities"];

/** A conversion between two foreign currencies is not the conversion a shekel investor pays: the shekel-to-currency line is read. */
const FX_TO_FX = /מט["״]ח ל?מט["״]ח|בין שני מטבעות זרים/;
/**
 * The line is a conversion between two foreign currencies, by the price list's own words: the ranking leaves it out, a house's page names
 * it, and a house's template on the fee page lists it with why (fee-deal/templates.ts). A stand-in while the records hold no field for what
 * a conversion is from: one notion for every page.
 */
export const isFxToFx = (l: Pick<FeesSnapshot["lines"][number], "base" | "names">): boolean => l.base === "fx" && FX_TO_FX.test(l.names.tariff.join(" "));

/** The kinds of provider a securities account is opened at: the snapshots the indices page and the brokerage pages price. */
export const HOUSE_CLASSES: readonly string[] = ["bank", "broker", "foreign_broker"];

/** A house of its own: a bank's, broker's or foreign broker's snapshot that is not part of another house (PEPPER of Leumi, D43), whose prices stand under that house. */
const isHouseSnapshot = (s: Pick<FeesSnapshot, "provider">): boolean => HOUSE_CLASSES.includes(s.provider.class) && !(s.provider.part_of !== undefined && s.provider.part_of !== "");

/**
 * Whether a deal can start from a house's latest price list: a house of its own (`isHouseSnapshot`) whose record is not missing. The fee
 * page's houses are these (`feesData`), so a deal filled from any other comes out empty; the indices page offers a house's terms only here.
 */
export const startsDeal = (s: Pick<FeesSnapshot, "provider" | "missing">): boolean => isHouseSnapshot(s) && !s.missing;

/** The houses among `snapshots` (`isHouseSnapshot`), by name. */
export const houseSnapshots = (snapshots: readonly FeesSnapshot[]): readonly FeesSnapshot[] => snapshots.filter(isHouseSnapshot).toSorted((a, b) => a.provider.name_he.localeCompare(b.provider.name_he, "he"));
/**
 * A bank's or broker's lines for ranking: a kind of holding keeps its price only where the record's
 * `availability` quotes the document saying a person can do it. Pages that show a tariff as printed read the record itself.
 */
export function onlyWhatCanBeDone<S extends FeesSnapshot>(s: S): S {
  return keepLines(s, []);
}

/**
 * The same, for the indices page, which asks each fund of a house's distribution agreements (BRK-38, `fundByFundOf`): the lines of the classes
 * the agreements decide fund by fund stay, so a fund a report names is priced there (invest.ts).
 */
export function onlyWhatCanBeDoneFundByFund<S extends FeesSnapshot>(s: S): S {
  return keepLines(s, s.distribution_agreements?.applies_to ?? []);
}

/**
 * A house's lines for ranking a run of one fund (`fund`, the site's fund number; none for a run that holds no fund): where an agreement in
 * force names the fund (BRK-38, `agreedFunds`), the classes the agreements decide fund by fund keep their lines
 * (`onlyWhatCanBeDoneFundByFund`), else `onlyWhatCanBeDone`. The guides read a house so for P-05's fund, as the indices
 * page asks each fund of the reports (`fundByFundOf`).
 */
export function onlyWhatCanBeDoneFor<S extends FeesSnapshot>(s: S, fund: string | undefined): S {
  return fund !== undefined && agreedFunds(s).has(fund) ? onlyWhatCanBeDoneFundByFund(s) : onlyWhatCanBeDone(s);
}

/**
 * What the indices page reads of a house's distribution agreements (BRK-38, data-schema §3.6), built at build time from the record
 * (`fundByFundOf`), the reports themselves staying on the server: the classes they decide fund by fund, the site's own fund numbers a report
 * of an agreement in force names (`named`), the search that found the reports, and what the page says of a fund none names (`unnamed`).
 */
export interface FundByFund {
  readonly applies_to: readonly string[];
  readonly named: readonly string[];
  readonly search: { readonly url: string; readonly title: string; readonly checked: string };
  readonly unnamed: { readonly reason_he: string; readonly rule_ids: readonly string[]; readonly open_questions: readonly string[] };
}

/** A house's snapshot as the indices bundle ships it: the record with only what the page reads (`shippedSnapshot`). */
export type BundleSnapshot = Omit<FeesSnapshot, "distribution_agreements"> & { readonly fundByFund?: FundByFund };

/** The classes a house sells fund by fund, under the distribution agreements its record holds. */
export const agreedClasses = (s: Pick<BundleSnapshot, "fundByFund">): readonly string[] => s.fundByFund?.applies_to ?? [];

/**
 * `FundByFund` from a record: the fund numbers of `siteFunds` that a report of an agreement that has not ended names, the search titled by
 * `searchTitle`. Null where the record holds no agreements.
 */
export function fundByFundOf(s: Pick<FeesSnapshot, "distribution_agreements">, siteFunds: ReadonlySet<string>, searchTitle: (distributor: string) => string): FundByFund | null {
  const da = s.distribution_agreements;
  if (!da) return null;
  const inForce = agreedFunds(s);
  return {
    applies_to: [...da.applies_to],
    named: [...siteFunds].filter((n) => inForce.has(n)).toSorted(),
    search: { url: da.searched.url, title: searchTitle(da.distributor_he), checked: da.searched.checked },
    unnamed: { reason_he: da.unnamed.reason_he, rule_ids: [...da.unnamed.rule_ids], open_questions: [...da.unnamed.open_questions] },
  };
}

/** The fund numbers a house's distribution agreements in force name (BRK-38): the funds of its reports that have not ended. */
function agreedFunds(s: Pick<FeesSnapshot, "distribution_agreements">): ReadonlySet<string> {
  return new Set((s.distribution_agreements?.reports ?? []).filter((r) => !r.ends).flatMap((r) => r.funds));
}

/** The line fields no calculation or line of the indices page reads (data-schema §3.6a): the record keeps them for the pages that show them. */
const NOT_SHIPPED = ["max_per", "max_per_source", "max_deposit", "offset", "collection"] as const;

type Tier = NonNullable<FeesSnapshot["lines"][number]["size_tiers"]>[number];
type TierValue = NonNullable<Tier["up_to"]>;

/** A step's figure as the run reads it: its number, unit, date and the source's name and strength, without the notes and the quote the company pages show. */
function shippedFigure(v: TierValue): TierValue {
  const { notes: _n, tax_year: _t, source, ...rest } = v;
  const { page: _p, quote: _q, fragment: _f, ...where } = source;
  return { ...rest, source: where };
}

/**
 * A conversion's steps by its size (`size_tiers`, data-schema §3.6a item 3) as the bundle ships them: what the run prices (F-13) and the sources
 * a row names, the step's own quote kept because the record's schema needs it.
 */
function shippedTier(t: Tier): Tier {
  const { up_to, discount_pct, flat, rate, source, ...rest } = t;
  const { page: _p, fragment: _f, ...where } = source;
  return {
    ...rest,
    up_to: up_to ? shippedFigure(up_to) : null,
    ...(discount_pct ? { discount_pct: shippedFigure(discount_pct) } : {}),
    ...(flat ? { flat: shippedFigure(flat) } : {}),
    ...(rate ? { rate: shippedFigure(rate) } : {}),
    source: where,
  };
}

/** A snapshot as the indices bundle ships it: its agreements read for the site's funds (`fundByFundOf`), and its lines without `NOT_SHIPPED`. */
export function shippedSnapshot(s: FeesSnapshot, siteFunds: ReadonlySet<string>, searchTitle: (distributor: string) => string): BundleSnapshot {
  const { distribution_agreements: _da, ...rest } = s;
  const byFund = fundByFundOf(s, siteFunds, searchTitle);
  const lines = s.lines.map((l) => {
    const kept = { ...l };
    for (const k of NOT_SHIPPED) delete kept[k];
    if (l.size_tiers) kept.size_tiers = l.size_tiers.map(shippedTier);
    return kept;
  });
  return { ...rest, lines, ...(byFund ? { fundByFund: byFund } : {}) };
}

function keepLines<S extends FeesSnapshot>(s: S, fundByFund: readonly string[]): S {
  if (!HOUSE_CLASSES.includes(s.provider.class) || s.missing) return s;
  const can = new Set<string>([...(s.availability ?? []).filter((a) => a.available === true).flatMap((a) => a.applies_to), ...fundByFund]);
  const blocked = (c: string): boolean => PRICED_ON_PREMISE.includes(c) && !can.has(c);
  const lines = s.lines.flatMap((l) => {
    if (!l.applies_to.some(blocked)) return [l];
    const applies_to = l.applies_to.filter((c) => !blocked(c));
    return applies_to.length ? [{ ...l, applies_to }] : [];
  });
  return { ...s, lines };
}

export interface IndicesBundle {
  readonly today: string;
  /** The latest snapshot of each bank and broker in `data/fees/`, with only what the page reads (`shippedSnapshot`). */
  readonly snapshots: readonly BundleSnapshot[];
  readonly funds: readonly FundRecord[];
  readonly exposures: readonly ExposureRecord[];
  /** The latest saved file of each fund list in `data/fund-lists/` (none until the lists are collected and cleared for use). */
  readonly fundLists: readonly FundListFile[];
  /** The rule records a run may read, the protection rules and the rules the pages quote. */
  readonly rules: readonly RuleRecord[];
  /** The records those rules' cards point at (derived_from, examples) whose figures fill their slots, which `rules` does not hold: only chips and cards read them. */
  readonly pointed?: readonly RuleRecord[];
  /** The heads of the other rules they point at: a chip names its rule from them, and its card is fetched when tapped (`pointedShipment`). */
  readonly heads?: Readonly<Record<string, RuleHead>>;
  /** P-01 (tie threshold), P-02 (the sensitivity bounds: the yearly return's range the order is checked over, the dollar's) and P-05 (the representative instruments). */
  readonly p01: ParameterRecord;
  readonly p02: ParameterRecord;
  readonly p05: ParameterRecord;
  /** P-12: the gap between a fund's and its index's return in a year above which the fund panel calls the year far (paste-findings.ts). */
  readonly p12: ParameterRecord;
  readonly links: { readonly maya: RefLink | null };
  /** A provider's snapshot id to the regulator's company id (the legal id the company page is addressed by); absent when the data names no such company. */
  readonly providerCompany: Readonly<Record<string, string>>;
  /** Per provident wrapper: how many managing companies the regulator's data holds (the "one of N" line). */
  readonly wrapperCompanies: Readonly<Record<string, number>>;
  /** The ECB's daily euro reference rates (D26): the start exchange rate of every foreign-currency run. The person never types one. */
  readonly fx?: FxSnapshot;
  /** The ECB's month-end rates as shekels per dollar since 2000 (F-93, the index page's dollar section). */
  readonly fxHistory?: FxHistory;
  /** P-02's bounds for the dollar's yearly change against the shekel (A-03), percent a year (F-94); their figures are `p02`'s. */
  readonly dollarRange?: { readonly lo: Percent; readonly hi: Percent };
  /** The funds the person typed (D44, `withCustomEntries`): only the index page's copies of the bundle have them. */
  readonly entered?: EnteredInBundle;
  /** The person's securities-account deals (F-128): only a copy of the bundle with them has them (`withDeals`). */
  deals?: DealsInBundle;
}

export const BROKERAGE = "brokerage-account";

/** The channels a house's own price is read in, in order: its direct channel, then its branch; the first that prices a trade is the house's. */
export const HOUSE_CHANNELS = ["direct", "branch"] as const;

/** The keys an `IndicesBundle` must have. */
type RequiredKey = { [K in keyof IndicesBundle]-?: object extends Pick<IndicesBundle, K> ? never : K }[keyof IndicesBundle];
/** What each key the bundle must have holds; a key added to `IndicesBundle` without an entry here does not compile. */
const BUNDLE_TOP = { today: "string", snapshots: "array", funds: "array", exposures: "array", fundLists: "array", rules: "array", p01: "object", p02: "object", p05: "object", p12: "object", links: "object", providerCompany: "object", wrapperCompanies: "object" } as const satisfies Readonly<Record<RequiredKey, "string" | "array" | "object">>;

/**
 * The fetched bundle, checked at its top level: every key it must have, holding the kind of value it must. A full parse of its 4 MB would
 * cost a phone more than the fetch; the records inside are the build's own (`buildIndicesBundle`), written from schema-checked data. A
 * body of another shape (an error page, a file from a deploy newer than the open tab) is null.
 */
export function checkedIndicesBundle(body: unknown): IndicesBundle | null {
  if (typeof body !== "object" || body === null) return null;
  for (const [key, kind] of Object.entries(BUNDLE_TOP)) {
    const value: unknown = Object.hasOwn(body, key) ? Reflect.get(body, key) : undefined;
    const holds = kind === "array" ? Array.isArray(value) : kind === "string" ? typeof value === "string" : typeof value === "object" && value !== null && !Array.isArray(value);
    if (!holds) return null;
  }
  // the loop above checked every key `IndicesBundle` requires (`BUNDLE_TOP` lists them all, or the file does not compile)
  return body as IndicesBundle;
}

/** The indices bundle's fetch: the bundle, or why it did not come. */
export type BundleLoad = { readonly kind: "ready"; readonly bundle: IndicesBundle } | { readonly kind: "failed"; readonly why: string };

/** One fetch of the bundle, checked: the bundle, or why it did not come. */
const readIndicesBundle = (): Promise<BundleLoad> =>
  fetch(`${import.meta.env.BASE_URL}indices-bundle.json`)
    .then(async (r): Promise<BundleLoad> => {
      if (!r.ok) return { kind: "failed", why: `indices-bundle.json answered ${r.status}` };
      const bundle = checkedIndicesBundle(await r.json());
      return bundle ? { kind: "ready", bundle } : { kind: "failed", why: "indices-bundle.json does not have the bundle's shape" };
    })
    // the connection dropped, or the body was cut short or is not JSON
    .catch((e: unknown): BundleLoad => ({ kind: "failed", why: `indices-bundle.json did not load: ${String(e)}` }));

let bundlePromise: Promise<BundleLoad> | null = null;
/**
 * The provider and fund data (`/indices-bundle.json`), fetched once per visit. A dropped connection, a server's error or a body of another
 * shape is a failure, and is not kept: the next call fetches again.
 */
export function fetchIndicesBundle(): Promise<BundleLoad> {
  bundlePromise ??= readIndicesBundle().then((load) => {
    if (load.kind === "failed") bundlePromise = null;
    return load;
  });
  return bundlePromise;
}

/** The bundle as a promise that rejects where the fetch failed (`fetchIndicesBundle`), for the indices page, which handles the rejection. */
export function loadIndicesBundle(): Promise<IndicesBundle> {
  return fetchIndicesBundle().then((load) => (load.kind === "ready" ? load.bundle : Promise.reject(new Error(load.why))));
}

// ---------------------------------------------------------------- small facts

const SHORT_NAMES: Readonly<Record<string, string>> = {
  ibi: "אי.בי.אי",
  psagot: "פסגות",
  "mizrahi-tefahot": "מזרחי טפחות",
  fibi: "הבינלאומי",
  leumi: "לאומי",
  hapoalim: "הפועלים",
  discount: "דיסקונט",
  mercantile: "מרכנתיל",
  massad: "מסד",
  yahav: "יהב",
  jerusalem: "ירושלים",
  "one-zero": "וואן זירו",
  "altshuler-trade": "אלטשולר טרייד",
  excellence: "אקסלנס",
  "meitav-trade": "מיטב טרייד",
  pepper: "פפר",
};

/** A label for a chart's right strip (display only): the provider's name without the company suffix. */
export function shortName(id: string, name: string): string {
  return SHORT_NAMES[id] ?? withoutLtd(name.replace(/\s*\(.*\)\s*/g, " "));
}

// ---------------------------------------------------------------- the subject fund

interface SubjectFund {
  readonly recordId: string;
  readonly name: string;
  readonly number: string;
  readonly instrumentClass: string;
  readonly currency: string;
  readonly exposureId: string;
  readonly fromP05: boolean;
  readonly record: FundRecord;
}

/**
 * A fee this fund does not have, not one left uncollected. The variable fee and the trustee fee are lines of Israeli fund law (ETF-14, MF-20),
 * which does not apply to a foreign fund (ETF-71), so its record holds null for them. A value object with no value is a fee not collected.
 */
export const feeAbsent = (rec: FundRecord, key: keyof FundRecord["fees"]): boolean => rec.domicile !== "IL" && (key === "variable_management" || key === "trustee") && !rec.fees[key];

/** The tariff class a fund falls under (`applies_to` of a snapshot line). A TASE-listed foreign fund is its own class, read on the exchange-traded lines (`lineClasses`). */
export function instrumentClassOf(rec: FundRecord, exposure: ExposureRecord | undefined): string {
  if (exposure?.cash_like === true) return "money_market_units";
  const israeli = rec.domicile === "IL";
  if (!israeli) return isTaseForeignLine(rec) ? "tase_foreign_fund_units" : "foreign_securities";
  // an open tracking fund's legal form says "not traded on the exchange, ETF-04": the rule id must not read as an ETF
  const lf = rec.legal_form;
  return /קרן סל/.test(lf) || (!/קרן מחקה/.test(lf) && /\bETF\b/i.test(lf)) ? "etf_units" : "mutual_fund_units";
}

export function subjectOf(bundle: IndicesBundle, recordId: string | null): SubjectFund | null {
  const p05 = (bundle.p05.instruments ?? {})[BROKERAGE];
  const id = recordId ?? p05?.fund ?? null;
  if (!(id !== null && id !== "")) return null;
  const rec = bundle.funds.find((f) => f.id === id);
  if (!rec) return null;
  const exposure = bundle.exposures.find((e) => e.id === rec.exposure_id);
  return {
    recordId: rec.id,
    name: rec.names.he[0] ?? rec.names.en[0] ?? rec.id,
    number: rec.identifiers.tase_number ?? rec.identifiers.isin ?? rec.id,
    instrumentClass: instrumentClassOf(rec, exposure),
    currency: isoCurrency(rec.currency),
    exposureId: rec.exposure_id,
    fromP05: recordId === null,
    record: rec,
  };
}

/** What the person can enter for a fund on the fund page (the same store feeds the workbench). */
export interface FundAssumptions {
  /** A-03, % a year. Missing means flat (A-03's default 0). */
  readonly fxChange?: Percent;
  readonly w8ben?: boolean;
  /** A-10 per fund record id: yield in % a year and payments a year. */
  readonly distributions?: Readonly<Record<string, { readonly yield: number; readonly perYear: number }>>;
}


type RunSpecError = { readonly kind: "fund-type" } | { readonly kind: "need-rate"; readonly currency: string } | { readonly kind: "need-yield" } | { readonly kind: "other-currency"; readonly fund: string; readonly exposure: string };

/**
 * The market inputs a fund's run takes (F-04): A-01, how it is quoted, A-03 for the fund's currency, A-03 for its index's currency where it
 * is bought in another (F-65), and A-03 for its principal currency.
 */
type FundMarket = { grossReturn: number; returnIn?: "instrument"; fxChange?: number; indexFxChange?: number; principalFxChange?: number };

/** The run inputs a fund fixes: its kind and drag (the same builder as F-65), the currency and how the return is quoted (F-04). */
export function fundRun(
  s: SubjectFund,
  exposure: (Pick<ExposureRecord, "cash_like" | "currency"> & Partial<Pick<ExposureRecord, "id" | "us_dividends" | "net_deduction_rule" | "kind">>) | undefined,
  grossReturn: number,
  assumptions: FundAssumptions,
  fx?: FxSnapshot,
): { readonly fund: NonNullable<ReturnType<typeof fundOf>>["fund"]; readonly market: FundMarket; readonly currency?: { readonly code: string; readonly startRate: number; readonly dollarRate?: number } } | RunSpecError {
  const rec = s.record;
  if (!exposure || exposure.cash_like) return { kind: "fund-type" };
  const israeli = rec.domicile === "IL";
  if (israeli && rec.tax_status.il_fund_tax_track !== "exempt") return { kind: "fund-type" };
  if (rec.distribution_policy === null) return { kind: "fund-type" };
  const kind = isTaseForeignLine(rec) ? "tase-foreign-fund" : israeli ? "israeli-fund" : "foreign-fund";
  // A-10: the record's yield, read from the fund's own documents; a yield is entered only for a fund whose record has none
  const entered = assumptions.distributions?.[rec.id];
  const dist = recordDistribution(rec) ?? (entered ? { yield: entered.yield / 100, perYear: entered.perYear } : undefined);
  if (rec.distribution_policy === "distributing" && !dist) return { kind: "need-yield" };
  if (rec.distribution_policy === "distributing" && !distributionTaxKnown(rec.domicile)) return { kind: "fund-type" };
  const built = fundOf(rec, kind, {
    distribution: rec.distribution_policy === "distributing" ? dist : undefined,
    w8ben: assumptions.w8ben,
    // F-107, F-133: a collected index's parts and net rule; an index the person added has none, its funds measured by their years against its own
    dividends: exposure.id !== undefined && exposure.id !== "" ? dividendsOf({ id: exposure.id, us_dividends: exposure.us_dividends, net_deduction_rule: exposure.net_deduction_rule }) : undefined,
    foreignCurrency: isShekel(exposure.currency) ? undefined : exposure.currency,
    exposureKind: exposure.kind,
    typed: isCustomFund(rec),
  });
  if (!built.hasManagement) return { kind: "fund-type" };
  const f = assumptions.fxChange === undefined ? 0 : fractionOf(assumptions.fxChange);
  const market: FundMarket = { grossReturn };
  // F-04, TXS-14: the principal-currency reading's tax index is that currency's path: the one the fund's documents name, which the data check
  // holds to the exposure's (data-schema §4 item 21), or the exposure's own as the candidate where the status is not known; A-03 moves it
  // whether or not the fund neutralises that currency in its value
  const principal = built.fund.principalCurrency;
  if (principal !== undefined) {
    if (principal !== exposure.currency) throw new Error(`F-04: fund ${rec.id} principal currency ${principal} is not its exposure's ${exposure.currency}`);
    market.principalFxChange = f;
  }
  const fundCurrency = isoCurrency(rec.currency);
  // F-04, D84: a main currency the fund's annex states is run as the record's own currency's path, which the data check holds it to
  const stated = built.fund.statedIndex;
  if (stated?.index === "fx" && stated.currency !== fundCurrency) throw new Error(`F-04: fund ${rec.id} states main currency ${stated.currency}, not its own ${fundCurrency}`);
  if (fundCurrency === "ILS") {
    // a fund that neutralises the exposure's currency is not moved by A-03 (F-04)
    if (!isShekel(exposure.currency) && rec.hedged !== true) market.grossReturn = (1 + grossReturn) * (1 + f) - 1;
    return { fund: built.fund, market };
  }
  market.returnIn = "instrument";
  // F-65: A-03 moves the currency a fund's value moves with, and the other of a fund bought in another currency than its index's stays at
  // A-03's default (flat): one that does not neutralise its index's currency moves with it, the currency it is bought in pricing its
  // conversion and its unit price; a hedged class moves with its own, the index's currency standing still for the index reading of its tax
  const other = built.fund.indexCurrency;
  if (!other) market.fxChange = f;
  else if (other.moves === "index") {
    market.indexFxChange = f;
    market.fxChange = 0;
  } else {
    market.indexFxChange = 0;
    market.fxChange = f;
  }
  const quote = rec.trading_currency_on_tase;
  if (quote === null || !isShekel(quote)) {
    const rate = fx ? nisPerNumber(fx, fundCurrency) : null;
    if (rate === null) return { kind: "need-rate", currency: fundCurrency };
    // TXF-27: a US-domiciled fund in another currency than the dollar is measured against the estate threshold in dollars, at F-84's rate;
    // with no dollar rate it is priced all the same, and the run leaves the threshold unlooked at (method F-65)
    const dollarRate = fundCurrency !== "USD" && rec.domicile === "US" && fx ? nisPerNumber(fx, "USD") : null;
    return { fund: built.fund, market, currency: { code: fundCurrency, startRate: rate, ...(dollarRate !== null ? { dollarRate } : {}) } };
  }
  return { fund: built.fund, market };
}

// ---------------------------------------------------------------- the inputs the page runs on

export interface WorkbenchInputs {
  readonly amountNow: number;
  readonly monthly: number;
  readonly years: number;
  /** A-01 and A-02 as fractions. */
  readonly grossReturn: number;
  readonly inflation: number;
  readonly age: number | null;
  /** Gross yearly income, when known: a run's tax reads it for the surtax (F-43) and, with an age of 60 or more, for the brackets a gain
   *  falls into (F-42). */
  readonly income: number | null;
  /** The value objects the chips and the sheet show (the goal's, or the scenario's as site parameters); `income` and `age`, where the
   *  page runs on them (`income`, `age` above), the figures listed on what comes after a run's tax: the income sets the surtax with the gain
   *  (F-43) and, from 60, the brackets the gain falls into (F-42), which the age decides. */
  readonly values: { readonly amount: SiteValue; readonly monthly: SiteValue; readonly years: SiteValue; readonly returnV: SiteValue; readonly inflation: SiteValue; readonly income?: SiteValue; readonly age?: SiteValue };
  /**
   * The indices page alone (D64): a bank's row counts its current account's monthly minimum (F-102). Absent on every other page, where no
   * row counts it.
   */
  readonly currentAccounts?: true;
}

// ---------------------------------------------------------------- the view

export type NotComparable =
  | { readonly code: "data-missing"; readonly recorded: string | null }
  | { readonly code: "no-applicable-line"; readonly detail: string }
  | { readonly code: "no-average"; readonly detail: string }
  | { readonly code: "line-without-value"; readonly detail: string; readonly lineName: string | null }
  /** F-12: the line prints its bound in the trade's currency for other currencies only (`trade_currencies`): its name, the trade's currency, its list. */
  | { readonly code: "not-printed-for-currency"; readonly detail: string; readonly lineName: string | null; readonly currency: string; readonly printed: readonly string[] }
  /** E2, E5: a per-share line and no share price; a line in a foreign currency and no rate; a record the engine cannot read. */
  | { readonly code: "needs-share-price" | "needs-fx-rate" | "record-error"; readonly detail: string }
  | { readonly code: "ambiguous"; readonly detail: string; readonly lines: readonly { readonly id: string; readonly name: string; readonly band: string | null }[] }
  /** the house's trade lines abroad name one exchange (`venue`) and the fund trades on the other. */
  | { readonly code: "other-venue"; readonly venue: "us" | "europe"; /** The exchange the fund trades on; null for a fund whose exchange is not known: typed abroad with no exchange given, not registered in the United States (F-65). */ readonly fundVenue: "us" | "europe" | null }
  /** the run would rest on a rule that is open (F-04: a TASE foreign fund that distributes, TXF-04): nothing is computed after tax or
   *  ranked. `question`: the open question that stopped the run, its
   *  readings giving it different results (method §13), whose card the reason opens; `gap`: the method gap that stopped it where no reading of
   *  the case exists (G-38). */
  | { readonly code: "rule-open"; readonly ruleId: string; readonly question?: string; readonly gap?: string }
  /** F-128: an account priced by a deal with no price for this fund; `detail` is why, as the deal's reading names it (lib/deal-account). */
  | { readonly code: "deal-unpriced"; readonly detail: string; readonly missing: Missing | null };

/** Providers of the wrapper: every bank, broker and foreign-broker snapshot (F-83; the foreign class joined so the brokers page, the funds page and "השקעה במדד" list the same providers). */
export function providersOf(bundle: Pick<IndicesBundle, "snapshots">, wrapperId: string): readonly FeesSnapshot[] {
  if (wrapperId !== BROKERAGE) return [];
  return houseSnapshots(bundle.snapshots);
}

export function ruleContext(bundle: IndicesBundle): RunContext {
  // P-01: a doubt a run bounds below it raises no flag (G-20)
  return { rules: bundle.rules, runDate: bundle.today, tieThreshold: tieThreshold([bundle.p01]) };
}
