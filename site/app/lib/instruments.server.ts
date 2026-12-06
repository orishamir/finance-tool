// Instrument terms for the guide pages' illustrative run (method §2.4 "Instrument terms"): the loaders of the
// instrument collections and the step from the records P-05's `instruments` map names to the engine's
// `InstrumentTerms`. Server-only. Nothing here holds a rate or a term: every number comes from a record under
// `data/` and keeps its value object, so the values sheet can show its source.
import { paysAtPlanEnd } from "./plan-end";
import { computedInputs, invest as investCopy } from "../copy";
import { exposurePath, guidePath } from "./site-paths";
import { dividendsOf, fundOf, gainTaxOfRecord, interestCalcOf, variableForwardYears, memberKindOf, recordDistribution, saleOnlyRulingOf, REDEMPTION_BAND, STANDING_ORDER_BAND, withIndexVersionsRead, type InstrumentTerms } from "@finance-tool/engine";
import { feeAbsent, instrumentClassOf } from "./providers";
import { defined,
  catalogEntry,
  depositTerms,
  exposureRecord,
  fundRecord,
  isShekel,
  type CatalogEntry,
  type DepositTerms,
  type ExposureRecord,
  type FeeLine,
  type FeesSnapshot,
  type FundRecord,
  type ParameterRecord,
  type RuleRecord,
  type ValueObject,
} from "@finance-tool/schema";
import { loadSecurities, readDirFiles } from "./data.server";
import { latestOf } from "./providers.server";
import { exposureFoldedInto } from "./guide-nav";
import { insideTaxFigure, reportGapFigure } from "./invest";
import { fundPromotions } from "./fund-promotions";
import { cmaFeeValue, computed, depositFeeNoneByRule, ownBy, ruleFigure, type SiteValue } from "./value";

/** A value as this file's builders fill it, field by field from the records, before it is handed out as the read-only type it is. */
// oxlint-disable-next-line finance/mutable-field -- the builders below set each field as they read the record that gives it
type Draft<T> = { -readonly [K in keyof T]: T[K] };

/** The figure each fee a promotion lowers is listed under among a guide run's figures (F-121). */
const PROMOTION_LABEL = { fixed_management: "fundManagement", variable_management: "fundVariable", trustee: "fundTrustee" } as const;

/** Of several dated files of one record id (`<id>@<date>.json`), the one with the latest date in its name. */
function latestPerId<T extends { readonly id: string }>(rows: { readonly file: string; readonly record: T }[]): T[] {
  const best = new Map<string, { readonly date: string; readonly record: T }>();
  for (const { file, record } of rows) {
    const date = /@(\d{4}-\d{2}(?:-\d{2})?)\.json$/.exec(file)?.[1] ?? "";
    const prev = best.get(record.id);
    if (!prev || date > prev.date) best.set(record.id, { date, record });
  }
  return [...best.values()].map((b) => b.record);
}

export function loadDepositTerms(): DepositTerms[] {
  return latestPerId(readDirFiles("data/terms/deposits", depositTerms));
}

/**
 * Every fund record, its latest snapshot, with the version of the index each record whose documents do not name it shows in its printed
 * returns (method F-92 (e), `withIndexVersionsRead`): derived here on every load, never written into `data/`.
 */
export function loadFunds(): FundRecord[] {
  return [...withIndexVersionsRead(latestPerId(readDirFiles("data/funds", fundRecord)))];
}

export function loadExposures(): ExposureRecord[] {
  return readDirFiles("data/instruments/exposures", exposureRecord).map((r) => r.record);
}

/** The security whose page an exposure's page is (D6), by exposure id; absent when it keeps its own page. */
export function exposureFolds(): Record<string, string> {
  const securities = loadSecurities();
  const out: Record<string, string> = {};
  for (const e of loadExposures()) {
    const into = exposureFoldedInto(e.wrapper_ids ?? [], securities);
    if (into !== null && into !== "") out[e.id] = into;
  }
  return out;
}

/** Where a link to an exposure goes: its own page, or the page of the security it is. */
export function exposureHref(id: string): string {
  const into = exposureFolds()[id];
  return into !== undefined && into !== "" ? guidePath(into) : exposurePath(id);
}

/** data/catalog/: the institution-facing names (data-schema 3.10). */
export function loadCatalog(): CatalogEntry[] {
  return readDirFiles("data/catalog", catalogEntry).map((r) => r.record);
}

/** The company (legal id) each catalogue institution is: the one the tracks its entries name belong to. */
export function institutionCompanies(catalog: CatalogEntry[], tracks: { readonly fundId: number; readonly companyId: string }[]): Map<string, string> {
  const votes = new Map<string, Map<string, number>>();
  for (const c of catalog) {
    for (const id of c.maps_to.track_ids) {
      const t = tracks.find((x) => x.fundId === id);
      if (!t) continue;
      const m = votes.get(c.institution) ?? new Map<string, number>();
      m.set(t.companyId, (m.get(t.companyId) ?? 0) + 1);
      votes.set(c.institution, m);
    }
  }
  return new Map([...votes].map(([inst, m]) => [inst, [...m].toSorted((a, b) => b[1] - a[1])[0]![0]]));
}

/** A catalogue entry's source as a value object: the date it was seen, with where (institution strength; the entry's own URL when it has one). */
export function seenValue(c: CatalogEntry): SiteValue {
  const url = /https?:\/\/\S+/.exec(c.where_seen)?.[0]?.replace(/[;,)]+$/, "") ?? `data/catalog/${c.id}.json`;
  return {
    value: c.seen_on,
    unit: "text",
    source: { url, title: seenWhere(c), publisher: c.institution, strength: "institution" },
    checked: c.seen_on,
    effective_from: c.seen_on,
    effective_to: null,
    update_rule: "provider-set",
    state: "sourced",
    notes: c.seen_by,
  };
}

/** Where a name was seen, without the URL (the URL is behind the number). */
export function seenWhere(c: CatalogEntry): string {
  return c.where_seen
    .split(/;\s*/)
    .map((part) => part.replace(/,?\s*https?:\/\/\S+/g, "").trim())
    .filter(Boolean)
    .join("; ");
}

// ---------------------------------------------------------------- the step to InstrumentTerms

type InstrumentSpec = NonNullable<ParameterRecord["instruments"]>[string];
type Family = "deposit" | "securities" | "makam" | "bond";

export interface InstrumentSources {
  readonly fees: FeesSnapshot[];
  readonly funds: FundRecord[];
  readonly deposits: DepositTerms[];
  readonly rules: Record<string, RuleRecord>;
  readonly today: string;
}

/** `feeLabels`: a figure's own label, by its key in `feeValues`, where the terms table's word for the key does not say which figure it is. */
export type InstrumentResult = { readonly terms: InstrumentTerms; readonly feeValues: Record<string, SiteValue>; readonly feeLabels: Record<string, string> } | { readonly missing: string[] };

const pct = (v: ValueObject): number => (v.value as number) / 100;
const isNum = (v: ValueObject | null | undefined): v is ValueObject => !!v && typeof v.value === "number" && Number.isFinite(v.value);
const monthsOf = { month: 1, quarter: 3, year: 12 } as const;

/** A text value (a linkage, a fund kind) carried with the record's own source, so the sheet can show it. */
function textValue(value: string, unit: ValueObject["unit"], from: Pick<ValueObject, "source" | "checked">, notes: string): SiteValue {
  return { value, unit, source: from.source, checked: from.checked, effective_from: null, effective_to: null, update_rule: "provider-set", state: "sourced", notes };
}

/**
 * Builds the terms of one wrapper's run from the records `spec` names. Returns the missing inputs, one line each,
 * when a record is absent or does not hold what the run needs; it never guesses and never throws for missing data.
 */
export function buildInstrumentTerms(wrapperId: string, family: Family, spec: InstrumentSpec | undefined, src: InstrumentSources): InstrumentResult {
  if (!spec) return { missing: [`P-05 instruments has no entry for ${wrapperId}`] };
  const missing: string[] = [];
  const feeValues: Record<string, SiteValue> = {};
  const feeLabels: Record<string, string> = {};
  const terms: Draft<InstrumentTerms> = {};

  if (family === "deposit") {
    const rec = spec.deposit_terms !== undefined && spec.deposit_terms !== "" ? src.deposits.find((d) => d.id === spec.deposit_terms) : undefined;
    if ((spec.deposit_terms === undefined || spec.deposit_terms === "")) missing.push(`${wrapperId}: P-05 instruments names no deposit_terms`);
    else if (!rec) missing.push(`${wrapperId}: data/terms/deposits/ has no record "${spec.deposit_terms}"`);
    else {
      if (rec.wrapper_id !== wrapperId) missing.push(`${wrapperId}: deposit terms "${rec.id}" are for ${rec.wrapper_id}`);
      // A current account has no term (its record's term_months is null); the ledger runs it as a month-to-month balance (F-26, termMonths 1).
      const noTerm = wrapperId === "current-account";
      if (!noTerm && (!isNum(rec.term_months) || rec.term_months.unit !== "months")) missing.push(`${wrapperId}: "${rec.id}" term_months is not a number of months`);
      // The ledger knows unlinked, cpi and prime (taxed as unlinked, TXI-04); a foreign-currency deposit has no ledger.
      let linkage: "unlinked" | "cpi" | "prime" | null = null;
      if (rec.linkage === "cpi") linkage = "cpi";
      else if (rec.linkage === "none") linkage = rec.anchor === "prime" ? "prime" : "unlinked";
      else missing.push(`${wrapperId}: "${rec.id}" is linked to ${rec.linkage}; the deposit run has no such linkage`);
      if (missing.length === 0 && linkage) {
        const deposit: Draft<NonNullable<InstrumentTerms["deposit"]>> = { termMonths: noTerm ? 1 : (rec.term_months.value as number), linkage };
        terms.deposit = deposit;
        // F-21, F-26 (BANK-50): the days the table prints for the term, how the product calculates interest, and interest paid out
        // during the term, each as the record prints it
        if (!noTerm && rec.term_days && typeof rec.term_days.value === "number") deposit.termDays = rec.term_days.value;
        // the printed effective rate is read with the nominal rate printed beside it and the decimals it is printed to, from which the run
        // takes Schedule A's m
        const num = (v: { readonly value: unknown } | undefined): number | null => (typeof v?.value === "number" ? v.value : null);
        const eff = num(rec.interest_calc?.effective_annual);
        const decimals = num(rec.interest_calc?.effective_decimals);
        const calc = interestCalcOf(num(rec.rate_offered), eff !== null && decimals !== null ? { pct: eff, decimals } : null, num(rec.interest_calc?.periods_per_year));
        if (calc) deposit.interestCalc = calc;
        if ((rec.variant ?? []).includes("interest_during_term")) deposit.interestPaidOut = true;
        // F-41: a deposit's exit points reach the run as the months to the first one (`first_after_months`) and the interval after
        // it (`every_months`), each only as a positive whole number of months. Without a first the run knows no exit point: an
        // interval alone does not say when the first falls (a plan with yearly exit points may open its first after ten years).
        const whole = (x: number | null | undefined): x is number => typeof x === "number" && Number.isInteger(x) && x > 0;
        const { exists, first_after_months: firstAfter, every_months: every } = rec.exit_points;
        // A savings plan that renews keeps the money in a new plan after its term, and the run's count for a plan's piece takes
        // a plan that has ended as paid out (`pieceAtExitPoint`): such a plan reaches the run with no exit points.
        const renews = wrapperId === "savings-plan" && rec.auto_renew.value !== false;
        if (!noTerm && !renews && exists && whole(firstAfter)) deposit.exitFirstMonth = firstAfter;
        if (!noTerm && !renews && exists && whole(every)) deposit.exitEveryMonths = every;
        // F-22: a plan whose terms pay every instalment out at its end matures each piece there (`planEnd`); any other, per instalment (G-42)
        if (wrapperId === "savings-plan" && paysAtPlanEnd(rec.id)) deposit.planEnd = true;
        if (!noTerm) feeValues.term = { ...rec.term_months };
        feeValues.linkage = textValue(linkage, "text", { source: rec.source, checked: rec.snapshot }, `from the record's linkage "${rec.linkage}"${rec.anchor !== null && rec.anchor !== undefined && rec.anchor !== "" ? ` and anchor "${rec.anchor}"` : ""}`);
      }
    }
  } else if (family === "securities") {
    const fund = buildFund(wrapperId, spec, src, missing, feeValues, feeLabels);
    if (fund) terms.fund = fund;
    // F-04: the path of a principal currency is A-03's, at its default of 0 (method §2), since the guides take no A-03 of the person
    if (fund?.principalCurrency !== undefined) terms.currency = { principalFxChange: 0 };
    const isMmf = wrapperId === "money-market-fund-daily" || wrapperId === "money-market-fund-renewable";
    const tariff = isMmf ? buildMoneyMarketTariff(wrapperId, src, missing, feeValues) : buildTariff(wrapperId, "securities", spec, src, missing, feeValues);
    if (tariff) terms.tariff = tariff;
    // F-14: the member's kind decides custody on money-market units; the money-market funds are modelled at a bank (MF-26, BRK-17)
    const member = isMmf ? undefined : memberOf(src, spec.tariff);
    if (tariff && member) terms.memberKind = member;
    const gainTax = isMmf ? undefined : gainTaxAt(src, spec.tariff);
    if (tariff && gainTax) terms.gainTax = gainTax;
    if (wrapperId === "ira-hishtalmut") {
      const managerFee = buildIraFee(wrapperId, spec, src, missing, feeValues);
      if (managerFee !== null) terms.ira = { managerFee, clockStartMonth: 0 };
    }
  } else if (family === "makam") {
    const tariff = buildTariff(wrapperId, "makam", spec, src, missing, feeValues);
    if (tariff) terms.tariff = tariff;
    // F-14: a bank may not charge custody on makam (BRK-17); P-05's tariff names its provider, whose class says which it is
    const member = memberOf(src, spec.tariff);
    if (tariff && member) terms.memberKind = member;
    const gainTax = gainTaxAt(src, spec.tariff);
    if (tariff && gainTax) terms.gainTax = gainTax;
    // The series term is optional (GOV-23): read from the rule P-05 names, else the ledger's default.
    if (spec.series_rule !== undefined && spec.series_rule !== "") {
      const term = figure(src, spec.series_rule, "term_months");
      if (isNum(term) && term.unit === "months") {
        terms.makam = { termMonths: term.value as number };
        feeValues.term = term;
      } else console.log(`[guide] ${wrapperId}: rule ${spec.series_rule} has no figure "term_months" in months (the ledger's default term is used)`);
    }
  } else {
    const tariff = buildTariff(wrapperId, "bond", spec, src, missing, feeValues);
    if (tariff) terms.tariff = tariff;
    const gainTax = gainTaxAt(src, spec.tariff);
    if (tariff && gainTax) terms.gainTax = gainTax;
    if ((spec.series_rule === undefined || spec.series_rule === "")) missing.push(`${wrapperId}: P-05 instruments names no series_rule (GOV rule for linkage and coupon dates)`);
    else if (!src.rules[spec.series_rule]) missing.push(`${wrapperId}: data/rules/ has no record "${spec.series_rule}"`);
    else {
      const linkage = figure(src, spec.series_rule, "linkage");
      const every = figure(src, spec.series_rule, "coupon_every_months");
      if (!linkage || (linkage.value !== "cpi" && linkage.value !== "unlinked")) missing.push(`${wrapperId}: rule ${spec.series_rule} has no figure "linkage" ("cpi" or "unlinked")`);
      if (!isNum(every) || every.unit !== "months") missing.push(`${wrapperId}: rule ${spec.series_rule} has no figure "coupon_every_months" in months`);
      if (linkage && isNum(every) && (linkage.value === "cpi" || linkage.value === "unlinked")) {
        // A-27: sold at par, so the price change at exit is 0 (a convention of the method, not a source figure).
        terms.bond = { linkage: linkage.value, couponEveryMonths: every.value as number };
        feeValues.linkage = linkage;
        feeValues.couponEvery = every;
      }
    }
  }

  return missing.length > 0 ? { missing } : { terms, feeValues, feeLabels };
}

/**
 * A study fund's terms for the provident run (A-12): employment, salary and the 6-year clock from month 0.
 * The illustrative run uses what P-05's `instruments` entry says; an employee's salary would be the person's entered
 * profile, so an `employee` entry has no salary here and is reported missing rather than guessed.
 */
export function buildHishtalmutTerms(wrapperId: string, spec: InstrumentSpec | undefined, p05: ParameterRecord): { readonly hishtalmut: NonNullable<InstrumentTerms["hishtalmut"]>; readonly feeValues: Record<string, SiteValue> } | { readonly missing: string[] } {
  if (!spec?.employment) return { missing: [`${wrapperId}: P-05 instruments names no employment for the study-fund run`] };
  if (spec.employment === "employee") return { missing: [`${wrapperId}: an employee's run needs a salary, which comes from the person's entered profile, not from P-05`] };
  // the employment is P-05's choice: its value carries the source and date of P-05's own inputs
  const from = (p05 as unknown as { readonly inputs?: Record<string, ValueObject> }).inputs?.amount_now;
  if (!from) return { missing: [`${wrapperId}: P-05 has no amount_now input to date the study-fund run's employment by`] };
  return {
    hishtalmut: { employment: spec.employment, clockStartMonth: 0 },
    feeValues: {
      employment: {
        value: spec.employment,
        unit: "text",
        source: from.source,
        checked: from.checked,
        effective_from: null,
        effective_to: null,
        update_rule: "founder",
        state: "sourced",
        notes: "the employment type the illustrative study-fund run uses (P-05 instruments)",
      },
    },
  };
}

/** F-14: the member kind of the provider whose latest snapshot P-05's tariff entry names (`memberKindOf` its class). */
function memberOf(src: InstrumentSources, provider: string | undefined): InstrumentTerms["memberKind"] | undefined {
  const snap = provider !== undefined && provider !== "" ? latestOf(provider, src.fees) : undefined;
  return snap ? memberKindOf(snap.provider.class) : undefined;
}

/** F-09, G-20: who computes the tax on a sale at the tariff's house, as its record says. */
function gainTaxAt(src: InstrumentSources, provider: string | undefined): InstrumentTerms["gainTax"] | undefined {
  const snap = provider !== undefined && provider !== "" ? latestOf(provider, src.fees) : undefined;
  return snap ? gainTaxOfRecord(snap) : undefined;
}

function figure(src: InstrumentSources, ruleId: string, name: string): SiteValue | null {
  const r = src.rules[ruleId];
  return r ? ruleFigure(r, name, src.today) : null;
}

function snapshotOf(src: InstrumentSources, provider: string | undefined, what: string, wrapperId: string, missing: string[]): FeesSnapshot | null {
  if ((provider === undefined || provider === "")) {
    missing.push(`${wrapperId}: P-05 instruments names no ${what}`);
    return null;
  }
  const snap = latestOf(provider, src.fees);
  if (!snap) missing.push(`${wrapperId}: data/fees/ has no snapshot of "${provider}"`);
  else if (snap.missing) missing.push(`${wrapperId}: the ${provider} snapshot is marked missing (${snap.missing_reason ?? "no reason given"})`);
  return snap && !snap.missing ? snap : null;
}

/** The security types (data-schema 2, `fee.applies_to`) a tariff line may name for the instruments a wrapper holds. */
const securityTypesOf: Record<string, string[]> = {
  makam: ["makam"],
  "government-bond": ["tase_bonds", "tase_shares_bonds"],
  "brokerage-account": ["tase_shares_bonds", "etf_units", "mutual_fund_units", "tase_foreign_fund_units", "foreign_securities"],
  "ira-hishtalmut": ["tase_shares_bonds", "etf_units", "mutual_fund_units", "tase_foreign_fund_units", "foreign_securities"],
  "money-market-fund-daily": ["money_market_units", "mutual_fund_units"],
  "money-market-fund-renewable": ["money_market_units", "mutual_fund_units"],
};

/**
 * The list lines of a base that apply to a wrapper. Lines of the direct (online) channel, and lines with no channel, come before
 * branch lines, so the site's default tariff (the first line) is the direct one, as the providers workbench and the provider picker rank it (`channelId` defaults to "direct").
 */
function listLines(snap: FeesSnapshot, wrapperId: string, base: FeeLine["base"]): FeeLine[] {
  const types = securityTypesOf[wrapperId] ?? [];
  const rank = (l: FeeLine): 0 | 1 => (l.channel === null || l.channel === "direct" ? 0 : 1);
  // a line that excludes the product's own security type (a bank's custody line leaves out makam, BRK-17) does not apply to it
  const excluded = (l: FeeLine): boolean => (l.excludes ?? []).some((x) => types.includes(x));
  const lines = snap.lines.filter((l) => l.level === "list" && l.base === base && l.band !== STANDING_ORDER_BAND && l.band !== REDEMPTION_BAND && (l.applies_to.includes(wrapperId) || l.applies_to.includes("all") || l.applies_to.some((a) => types.includes(a))) && !excluded(l)).toSorted((a, b) => rank(a) - rank(b));
  // a bond's own line wins over a line for shares and bonds, as in the engine's tariff step (F-63, `lineClasses`): Psagot prints one
  const own = wrapperId === "government-bond" ? lines.filter((l) => l.applies_to.includes("tase_bonds")) : [];
  return own.length > 0 ? own : lines;
}

function buildFund(wrapperId: string, spec: InstrumentSpec, src: InstrumentSources, missing: string[], feeValues: Record<string, SiteValue>, feeLabels: Record<string, string>) {
  if ((spec.fund === undefined || spec.fund === "")) {
    missing.push(`${wrapperId}: P-05 instruments names no fund`);
    return null;
  }
  const rec = src.funds.find((f) => f.id === spec.fund);
  if (!rec) {
    missing.push(`${wrapperId}: data/funds/ has no record "${spec.fund}"`);
    return null;
  }
  const before = missing.length;
  type Fund = NonNullable<InstrumentTerms["fund"]>;
  const track = rec.tax_status.il_fund_tax_track;
  let kind: Fund["kind"] | null = null;
  const israeli = /^(il|israel)$/i.test(rec.domicile);
  if (wrapperId === "money-market-fund-renewable") kind = "money-market-renewable";
  else if (wrapperId === "money-market-fund-daily") kind = track === "taxable" ? "money-market-taxable" : "money-market-daily";
  else if (israeli) {
    if (track === "exempt") kind = "israeli-fund";
    else missing.push(`${wrapperId}: fund "${rec.id}" is an Israeli fund with tax track ${track}; only exempt funds are modelled outside money-market funds`);
  } else if (rec.trading_currency_on_tase !== null && rec.trading_currency_on_tase !== "") {
    kind = "tase-foreign-fund";
  } else kind = "foreign-fund";
  if (!kind) return null;

  const fund: Draft<Fund> = { kind };
  const isMmf = kind.startsWith("money-market");
  if (rec.distribution_policy === "distributing") {
    const held = recordDistribution(rec);
    if (held) {
      fund.distribution = held;
      feeValues.distributionYield = { ...defined(rec.distribution, "rec.distribution is there").yield };
    } else missing.push(`${wrapperId}: fund "${rec.id}" distributes, and its distribution yield (A-10) is not on the record`);
  }
  if (!isShekel(rec.currency)) missing.push(`${wrapperId}: fund "${rec.id}" is in ${rec.currency}; the exchange-rate change (A-03) and the start rate are not in P-05`);
  if (kind === "tase-foreign-fund" || kind === "foreign-fund") {
    // read as the indices page reads them (`fundOf`): F-04, D84, the index a Tel Aviv line's own annex states under its ruling, and the
    // record's currency, whose exchange rate is one reading of the index of a line whose annex states none (TXF OQ10) for a fund the site
    // does not know; F-20, the domicile the foreign tax on a distribution is read by, and the legal form that settles its tax (D85) unless the
    // fund follows a bond index (TXF OQ14). Its index's currency too, as the indices page passes it: the guides run no fund bought in another
    // currency than its index's (F-65), whose run needs A-03 for both, and say so rather than run it as one in its own currency alone
    const exposure = loadExposures().find((e) => e.id === rec.exposure_id);
    const built = fundOf(rec, kind, { exposureKind: exposure?.kind, foreignCurrency: exposure && !isShekel(exposure.currency) ? exposure.currency : undefined }).fund;
    if (built.indexCurrency) missing.push(`${wrapperId}: fund "${rec.id}" is bought in ${rec.currency} on an index in ${built.indexCurrency.code} (F-65); the guides run no fund in another currency than its index's`);
    if (built.statedIndex) fund.statedIndex = built.statedIndex;
    if (built.recordCurrency !== undefined && built.recordCurrency !== "") fund.recordCurrency = built.recordCurrency;
    if (built.domicile) fund.domicile = built.domicile;
    else if (kind === "foreign-fund" || fund.distribution) missing.push(`${wrapperId}: fund "${rec.id}" is domiciled in ${rec.domicile}, whose withholding on a distribution F-20 does not read`);
    if (built.legalStructure) fund.legalStructure = built.legalStructure;
    if (built.exposureKind) fund.exposureKind = built.exposureKind;
  }
  // TXS-14, F-04: the fund's status as a foreign-investment fund, read as the indices page reads it (`fundOf`): the principal currency its
  // documents name, run on as the site's reading of TXS OQ26 (D119), or, where its record says the status is not known, its index's foreign
  // currency as the candidate, run under both readings (method §13); A-03 for that currency at its default, 0 (`principalFxChange`, below)
  if (kind === "israeli-fund") {
    const exposure = loadExposures().find((e) => e.id === rec.exposure_id);
    const built = fundOf(rec, kind, { foreignCurrency: exposure && !isShekel(exposure.currency) ? exposure.currency : undefined }).fund;
    const principal = built.principalCurrency;
    if (principal !== undefined) {
      if (principal !== exposure?.currency) missing.push(`${wrapperId}: fund "${rec.id}" names principal currency ${principal}, not its exposure's ${exposure?.currency ?? "(no exposure)"} (F-04)`);
      fund.principalCurrency = principal;
    }
    // the fund's own document naming it a foreign-investment fund, which a run on the site's reading carries as the fund's statement
    if (built.foreignInvestmentFund) fund.foreignInvestmentFund = built.foreignInvestmentFund;
    // what the site does not know of the fund (its status), which keeps it from the site's reading and which the doubt on a cautious figure says
    if (built.notKnown) fund.notKnown = built.notKnown;
  }
  // TXF-11: a Tel Aviv line whose own annex reports the ruling is taxed at sale on it, rather than on the site's reading (D120)
  if (saleOnlyRulingOf(rec, kind)) fund.saleOnlyRuling = true;

  // F-10 drag, percent to fraction. A renewable money-market fund's expected yield is already net of its fees (MF-37), so no drag.
  if (kind !== "money-market-renewable") {
    const drag: Draft<NonNullable<Fund["drag"]>> = {};
    const notCollected: string[] = [];
    const take = (field: keyof FundRecord["fees"], key: Exclude<keyof typeof drag, "insideTax" | "promotions" | "gapVersionNotSaid">, label: string): undefined => {
      const v = rec.fees[field];
      if (!v || v.value === null) {
        // a fee the record could not collect runs as 0; the terms block shows the manager's and the trustee's, which every fund charges,
        // as not collected, with the record's reason in its sheet (a variable fee, a tracking gap or a foreign withholding may not apply)
        if (!feeAbsent(rec, field)) {
          notCollected.push(field);
          if (v && (field === "fixed_management" || field === "trustee")) feeValues[label] = { ...v };
        }
        return;
      }
      if (!isNum(v) || (v.unit !== "pct_per_year" && v.unit !== "pct")) return void missing.push(`${wrapperId}: fund "${rec.id}" fees.${field} is not a percent a year`);
      drag[key] = pct(v);
      feeValues[label] = { ...v };
    };
    take("fixed_management", "management", "fundManagement");
    take("variable_management", "variable", "fundVariable");
    take("trustee", "trustee", "fundTrustee");
    take("tracking_difference_12m", "tracking", "fundTracking");
    take("fund_level_withholding_drag", "foreignWithholding", "fundWithholding");
    // A-11 by F-107 and F-133, the case read where the exposure is, as the indices page reads it (`fundOf`): the run charges it from the
    // rules, with F-133 (b)'s A-07 from the fund's years against a net index in place of the record's; the terms block shows the inside
    // tax and that A-07 as the indices page's sheets do (`insideTaxFigure`, `reportGapFigure`)
    const exposureRec = loadExposures().find((e) => e.id === rec.exposure_id);
    const caseDrag = fundOf(rec, kind, { dividends: dividendsOf(exposureRec) }).fund.drag;
    const inside = caseDrag?.insideTax;
    if (inside) {
      drag.insideTax = inside;
      // F-92 (d): a gap whose index's version is not said runs at the net reading, with the doubt the indices page's run gives it
      if (caseDrag?.gapVersionNotSaid) drag.gapVersionNotSaid = caseDrag.gapVersionNotSaid;
      // the record's own figure, where it holds one, is not charged beside a case: years against a net index carry the fund's tax (F-133
      // (b)), and without them a counted case stands for it (F-107 (a))
      delete drag.foreignWithholding;
      const read = { rules: Object.values(src.rules), exposures: loadExposures(), today: src.today };
      const tax = insideTaxFigure(read, exposureRec, inside, drag.gapVersionNotSaid);
      if (tax) feeValues.fundInsideTax = tax;
      // the A-07 from the fund's reports under its own label, which names the years it rests on, as the indices page's sheets list it
      const gap = inside.years ? reportGapFigure(read, rec) : null;
      if (gap) {
        feeValues.fundReportGap = gap.value;
        feeLabels.fundReportGap = gap.label;
      }
      // what the case computes is not a fee the record left uncollected
      const computedHere = gap ? ["fund_level_withholding_drag", "tracking_difference_12m"] : ["fund_level_withholding_drag"];
      notCollected.splice(0, notCollected.length, ...notCollected.filter((f) => !computedHere.includes(f)));
    }
    // F-92 (b): the variable fee counted forward as the invest page's engine counts it (fundOf), the mean charged in the years at
    // today's rate where the reports give A-07, so the comparison prices a fund's way at the value the invest page gives it
    const exposure = (rec as { readonly exposure_id?: string }).exposure_id;
    if (kind === "israeli-fund" && exposure !== undefined && exposure !== "" && rec.tracking_record) {
      const forward = fundOf(rec, kind).fund.drag?.variable;
      const listed = rec.fees.variable_management;
      if (forward !== undefined && forward !== drag.variable && listed) {
        drag.variable = forward;
        const t = rec.tracking_record;
        const inputs: Record<string, SiteValue> = {};
        // only the years the mean is taken over (F-92 (b); the sheet listed every year of the record), each written as the index
        // page writes it (pricedVariable): a percent of that year from the report's table at its page, the fund manager's own figure
        const years = (variableForwardYears(t.years, t.variable_rate_since) ?? []).filter((y) => y.fees_charged);
        const source = { ...t.source, ...(t.fees_page !== undefined && t.fees_page !== 0 && !Number.isNaN(t.fees_page) ? { page: t.fees_page, locator_he: investCopy.kinds.gapPage(t.fees_page) } : {}) };
        for (const y of years) inputs[investCopy.pair.fundInputs.chargedVariable(y.year)] = ownBy({ ...(listed as SiteValue), value: defined(y.fees_charged, "y.fees_charged is there").variable, unit: "pct", source, checked: t.checked, notes: undefined, state: "sourced" }, rec.manager);
        feeValues.fundVariable = computed(forward * 100, "pct_per_year", "F-92", inputs, { today: src.today, about: investCopy.kinds.variablePricedAbout(years.map((y) => y.year)) });
      }
    }
    // F-121: a fee the record lowers for a stated period, read as the indices page reads it (fundOf)
    const promotions = fundOf(rec, kind).fund.drag?.promotions;
    if (promotions) drag.promotions = promotions;
    // each in force on the page's day shown among the run's figures beside the fee it lowers, with its last day
    for (const p of fundPromotions(rec, src.today)) feeValues[`${PROMOTION_LABEL[p.fee]}Promotion`] = p.value;
    if (Object.keys(drag).length > 0) fund.drag = drag;
    if (notCollected.length > 0) console.log(`[guide] ${wrapperId}: fund "${rec.id}" fees not collected (run uses 0): ${notCollected.join(", ")}`);
  }

  // A-08: the ledger takes the half-spread; the record holds the median spread (a whole bid-ask spread), so half of it.
  const spread = rec.fees.median_spread;
  if (!isMmf && spread && isNum(spread)) {
    if (spread.unit !== "pct_of_trade") missing.push(`${wrapperId}: fund "${rec.id}" fees.median_spread is not a percent of trade`);
    else {
      fund.halfSpread = pct(spread) / 2;
      // the half is the assumption's own (its name says it), so the one input is the spread the fund publishes
      feeValues.fundHalfSpread = computed((spread.value as number) / 2, spread.unit, "A-08", { [computedInputs.fee.medianSpread]: { ...spread } }, { today: src.today });
    }
  }
  return missing.length === before ? fund : null;
}

/**
 * A money-market fund bought through a bank (method 2.4): a distributor with a distribution agreement may not charge
 * the holder for buying, holding or redeeming units (MF-26), and a bank may not charge securities custody on one
 * (BRK-17 owns that ban). So the trade and custody lines are each a zero figure, which carries its own source: the 2016 amendment in
 * the official gazette (Kovetz HaTakanot 7653, page 1098, regulations 2(b) to 2(d)) for MF-26, the First Schedule's custody item for
 * the ban, BRK-17's figure. The assumption that the bank has a distribution agreement for the fund (the common case) is written on
 * the value. The tariff's own `mutual_fund_units` lines are not read: they price tracking funds.
 */
function buildMoneyMarketTariff(wrapperId: string, src: InstrumentSources, missing: string[], feeValues: Record<string, SiteValue>): NonNullable<InstrumentTerms["tariff"]> | null {
  const trade = figure(src, "MF-26", "mmf_unit_fee_under_distribution_agreement");
  const custody = figure(src, "BRK-17", "custody_on_money_market_fund");
  if (!trade || trade.value !== 0) missing.push(`${wrapperId}: MF-26 has no zero figure "mmf_unit_fee_under_distribution_agreement" (tariff trade lines)`);
  if (!custody || custody.value !== 0) missing.push(`${wrapperId}: BRK-17 has no zero figure "custody_on_money_market_fund" (tariff custody lines)`);
  if (!trade || trade.value !== 0 || !custody || custody.value !== 0) return null;
  feeValues.tradeRate = { ...trade, notes: investCopy.bankMoneyMarketZero.trade };
  feeValues.custodyRate = { ...custody, notes: investCopy.bankMoneyMarketZero.custody };
  return { buy: { rate: 0 }, sell: { rate: 0 }, custody: { rate: 0, everyMonths: 12 } };
}

/** The figures of a tariff's redemption line, for the terms block (F-24). */
function redemptionValues(l: FeeLine): Record<string, SiteValue> {
  const out: Record<string, SiteValue> = { redeemRate: { ...l.rate } };
  if (l.min && isNum(l.min)) out.redeemMin = { ...l.min };
  if (l.max && isNum(l.max)) out.redeemMax = { ...l.max };
  if (l.flat_up_to) {
    out.redeemFlat = { ...l.flat_up_to.amount };
    out.redeemFlatUpTo = { ...l.flat_up_to.up_to };
  }
  return out;
}

function buildTariff(
  wrapperId: string,
  family: "securities" | "makam" | "bond",
  spec: InstrumentSpec,
  src: InstrumentSources,
  missing: string[],
  feeValues: Record<string, SiteValue>,
): NonNullable<InstrumentTerms["tariff"]> | null {
  const snap = snapshotOf(src, spec.tariff, "tariff provider", wrapperId, missing);
  if (!snap) return null;
  type Tariff = NonNullable<InstrumentTerms["tariff"]>;
  const tariff: Draft<Tariff> = {};
  // makam and a government bond are securities held in the securities account (D6): the account's custody line for their class
  // and its monthly fee apply to them too (F-14, F-17); a bank's custody on makam is barred in the run itself (BRK-17)
  const wants = family === "makam" || family === "bond" ? ["trade", "custody", "fixed_period"] : ["trade", "custody", "fx", "fixed_period"];
  const nis = (v: ValueObject | null): number | undefined => (isNum(v) && (v.unit === "nis_per_trade" || v.unit === "nis" || v.unit === "nis_per_month") ? (v.value as number) : undefined);

  const trade = wants.includes("trade") ? listLines(snap, wrapperId, "trade") : [];
  if (trade.length > 0) {
    const line = defined(trade[0], "trade[0] is there");
    if (trade.length > 1) console.log(`[guide] ${wrapperId}: ${snap.id} has ${trade.length} list trade lines; the first (${line.id}) is used`);
    if (isNum(line.rate) && line.rate.unit === "pct_of_trade") {
      const commission = (l: FeeLine) => {
        const c: Draft<NonNullable<Tariff["buy"]>> = { rate: pct(l.rate) };
        const min = nis(l.min);
        const max = nis(l.max);
        if (min !== undefined) c.min = min;
        if (max !== undefined) c.max = max;
        if (l.cap && isNum(l.cap)) c.cap = pct(l.cap);
        // F-12: the same reading as the engine's tariff step (F-63's `buildTariff`): a flat price up to an amount, where the tariff prints one
        if (l.flat_up_to) {
          const amount = nis(l.flat_up_to.amount);
          const upTo = nis(l.flat_up_to.up_to);
          if (amount !== undefined && upTo !== undefined) c.flatUpTo = { amount, upTo };
        }
        return c;
      };
      const c = commission(line);
      // A tariff line has no buy/sell split (data-schema §3.6): one commission line applies to both orders.
      tariff.buy = c;
      tariff.sell = { ...c };
      // F-12: monthly purchases of the account's own fund, where the tariff prints a standing-order price for its class, and its house shows the customer can use it (D41)
      const fundRec = src.funds.find((f) => f.id === spec.fund);
      const exposure = fundRec ? loadExposures().find((e) => e.id === fundRec.exposure_id) : undefined;
      const cls = fundRec ? instrumentClassOf(fundRec, exposure) : null;
      const standing = cls !== null && cls !== "" ? snap.lines.find((l) => l.level === "list" && l.base === "trade" && l.band === STANDING_ORDER_BAND && l.not_ranked === undefined && l.applies_to.includes(cls) && (l.channel === null || l.channel === line.channel)) : undefined;
      if (standing && isNum(standing.rate) && standing.rate.unit === "pct_of_trade") {
        tariff.buyStanding = commission(standing);
        feeValues.standingRate = { ...standing.rate };
        if (standing.min && isNum(standing.min)) feeValues.standingMin = { ...standing.min };
        if (standing.max && isNum(standing.max)) feeValues.standingMax = { ...standing.max };
      }
      feeValues.tradeRate = { ...line.rate };
      if (line.min && isNum(line.min)) feeValues.tradeMin = { ...line.min };
      if (line.max && isNum(line.max)) feeValues.tradeMax = { ...line.max };
      if (line.flat_up_to) {
        feeValues.tradeFlat = { ...line.flat_up_to.amount };
        feeValues.tradeFlatUpTo = { ...line.flat_up_to.up_to };
      }
      // F-24: a redemption of makam, where the tariff names it (the comparison reads the same line through the engine's tariff step)
      const redemption = family === "makam" ? snap.lines.find((l) => l.level === "list" && l.base === "trade" && l.band === REDEMPTION_BAND && l.applies_to.includes("makam")) : undefined;
      if (redemption && isNum(redemption.rate) && redemption.rate.unit === "pct_of_trade") {
        tariff.redeem = commission(redemption);
        Object.assign(feeValues, redemptionValues(redemption));
      }
    } else missing.push(`${wrapperId}: ${snap.id} line ${line.id} is not a percent of trade`);
  }

  const custody = wants.includes("custody") ? listLines(snap, wrapperId, "custody") : [];
  if (custody.length > 0) {
    const line = defined(custody[0], "custody[0] is there");
    // The ledger takes a rate per charging period and the months in a period: a quarterly line stays quarterly, no annual conversion.
    // a zero rate prints no period (One Zero's "0 אחוז"): it charges nothing whatever the period is, as the engine's own path reads it
    const every = line.period ? monthsOf[line.period] : line.rate.unit === "pct_per_year" ? 12 : line.rate.value === 0 ? 12 : undefined;
    const unitOk = line.rate.unit === "pct_of_balance_per_period" || line.rate.unit === "pct_per_year";
    if (isNum(line.rate) && unitOk && every) {
      const c: Draft<NonNullable<Tariff["custody"]>> = { rate: pct(line.rate), everyMonths: every };
      // F-14: a bound printed per month is per charging period here, so a yearly line with a monthly minimum charges twelve of them.
      const perPeriod = (b: typeof line.min): 1 | 3 | 12 => (b?.unit === "nis_per_month" ? every : 1);
      const min = nis(line.min);
      const max = nis(line.max);
      if (min !== undefined) c.min = min * perPeriod(line.min);
      if (max !== undefined) c.max = max * perPeriod(line.max);
      tariff.custody = c;
      feeValues.custodyRate = { ...line.rate };
      if (line.min && isNum(line.min)) feeValues.custodyMin = { ...line.min };
      if (line.max && isNum(line.max)) feeValues.custodyMax = { ...line.max };
    } else missing.push(`${wrapperId}: ${snap.id} line ${line.id} has no usable custody rate and period`);
  }

  const fx = wants.includes("fx") ? listLines(snap, wrapperId, "fx") : [];
  if (fx.length > 0) {
    const line = defined(fx[0], "fx[0] is there");
    if (isNum(line.rate) && line.rate.unit === "pct_of_trade") {
      tariff.fx = pct(line.rate);
      feeValues.fxRate = { ...line.rate };
    }
    // F-13: only a fund in a foreign currency is converted, and this path takes shekel funds only (see the fund's check), so a
    // conversion printed another way (Psagot's agorot a dollar) charges nothing here and is no reason to drop the house
  }

  const fixed = wants.includes("fixed_period") ? listLines(snap, wrapperId, "fixed_period") : [];
  if (fixed.length > 0) {
    const line = defined(fixed[0], "fixed[0] is there");
    const every = line.period ? monthsOf[line.period] : undefined;
    if (isNum(line.rate) && line.rate.unit === "nis_per_month") {
      tariff.monthlyFee = line.rate.value as number;
      feeValues.monthlyFee = { ...line.rate };
    } else if (isNum(line.rate) && line.rate.unit === "nis" && every) {
      tariff.monthlyFee = (line.rate.value as number) / every;
      // the months come from the period the price list prints for the line, so both inputs carry the line's source
      feeValues.monthlyFee = computed(tariff.monthlyFee, "nis_per_month", "F-17", { [computedInputs.fee.perPeriod]: { ...line.rate }, [computedInputs.fee.monthsPerPeriod]: { ...line.rate, value: every, unit: "months" } }, { today: src.today });
    } else missing.push(`${wrapperId}: ${snap.id} line ${line.id} is not a fee in NIS per month or per period`);
  }

  if (Object.keys(tariff).length === 0 && !missing.some((m) => m.startsWith(`${wrapperId}: ${snap.id}`))) {
    missing.push(`${wrapperId}: ${snap.id} has no list trade, custody, fx or account-fee line for it`);
    return null;
  }
  return missing.some((m) => m.startsWith(`${wrapperId}: ${snap.id}`)) ? null : tariff;
}

/** F-51: the IRA manager's balance fee, a yearly fraction. A per-period line is annualised (computed, F-51). */
function buildIraFee(wrapperId: string, spec: InstrumentSpec, src: InstrumentSources, missing: string[], feeValues: Record<string, SiteValue>): number | null {
  const snap = snapshotOf(src, spec.ira_fees, "ira_fees provider", wrapperId, missing);
  if (!snap) return null;
  const lines = listLines(snap, wrapperId, "balance");
  const line = lines[0];
  if (!line) {
    missing.push(`${wrapperId}: ${snap.id} has no list balance line for the IRA manager`);
    return null;
  }
  if (isNum(line.rate) && line.rate.unit === "pct_per_year") {
    feeValues.iraManagerFee = { ...line.rate };
    return pct(line.rate);
  }
  if (isNum(line.rate) && line.rate.unit === "pct_of_balance_per_period" && line.period) {
    const k = 12 / monthsOf[line.period];
    // the periods a year come from the period the price list prints for the line, so both inputs carry the line's source
    feeValues.iraManagerFee = computed((line.rate.value as number) * k, "pct_per_year", "F-51", { [computedInputs.fee.perPeriod]: { ...line.rate }, [computedInputs.fee.periodsPerYear]: { ...line.rate, value: k, unit: "count" } }, { today: src.today });
    return pct(line.rate) * k;
  }
  missing.push(`${wrapperId}: ${snap.id} line ${line.id} has no usable balance rate and period`);
  return null;
}

// ---------------------------------------------------------------- the regulator's average fees (method 2.4)

export type RegulatorFees = { readonly fees: { readonly balance: number; readonly deposit: number; readonly direct: number }; readonly feeValues: Record<string, SiteValue> } | { readonly missing: string[] };

/**
 * A provident-family wrapper's fees when no managing company publishes a list fee for it (or only one of the two): the regulator's average
 * actually charged on the track P-05's entry names (`track`, a CMA fund_id), not a list price. Balance and deposit
 * come from the track's `avg_annual_management_fee` and `avg_deposit_fee`; direct expenses are 0 (the engine raises
 * G-14 for it). An empty deposit average that the data marks with PF-06 (study, IRA, central and other-purpose funds have
 * no deposit-fee item) takes 0 from the rule. A kupat gemel lehashkaa has one, so an empty value there is missing.
 */
export function regulatorAverageFees(
  wrapperId: string,
  spec: InstrumentSpec | undefined,
  cmaFees: Map<number, { readonly balance: ValueObject; readonly deposit: ValueObject }>,
  rules: Record<string, RuleRecord>,
  today: string,
  /** Fees a list line already gives: the track then supplies only the other one. */
  have: { readonly balance?: boolean; readonly deposit?: boolean } = {},
): RegulatorFees | null {
  if (spec?.track === undefined) return null;
  const rec = cmaFees.get(spec.track);
  if (!rec) return { missing: [`${wrapperId}: P-05 instruments names track ${spec.track}, which is not in the latest data/cma/ period`] };
  const missing: string[] = [];
  const balance = cmaFeeValue(rec.balance, today);
  const deposit = cmaFeeValue(rec.deposit, today);
  if (have.balance !== true && (!isNum(balance) || (balance.value as number) < 0)) missing.push(`${wrapperId}: track ${spec.track} reports no usable average management fee (tariff fees)`);
  const feeValues: Record<string, SiteValue> = have.balance === true ? {} : { balance, regBalance: balance };
  let depositFraction = 0;
  if (have.deposit === true) {
    // a list line gives the deposit fee
  } else if (isNum(deposit) && (deposit.value as number) >= 0) {
    depositFraction = pct(deposit);
    feeValues.deposit = deposit;
    feeValues.regDeposit = deposit;
  } else if (depositFeeNoneByRule(deposit)) {
    const pf06 = rules["PF-06"];
    const reg = pf06?.sources?.find((x) => x.kind === "regulation");
    if (!pf06 || !reg) missing.push(`${wrapperId}: data/rules/ has no record "PF-06" with its regulation source (tariff fees)`);
    else
      feeValues.deposit = {
        value: 0,
        unit: "pct_of_deposit",
        source: { url: reg.url, title: `${reg.title}, ${reg.locator}`, publisher: reg.publisher_he ?? reg.publisher, strength: reg.strength },
        checked: reg.checked ?? pf06.checked,
        effective_from: null,
        effective_to: null,
        update_rule: "fixed in regulation",
        state: "sourced",
        rule_ids: [pf06.id],
        notes: investCopy.depositFeeNoneByRule(spec.track),
      };
  } else missing.push(`${wrapperId}: track ${spec.track} reports no average deposit fee (tariff fees)`);
  if (missing.length > 0) return { missing };
  return { fees: { balance: have.balance === true ? 0 : pct(balance), deposit: depositFraction, direct: 0 }, feeValues };
}
