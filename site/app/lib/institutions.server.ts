// Banks and brokers in the catalogue (flows 32, 33; design-spec 20): the institutions the fee snapshots and the
// deposit records name, one page each. Server-only. Every number keeps its value object and its source; nothing is
// computed here but the stale flag (D3: a snapshot older than three months, until the schema holds its own rule).
import { datedDay, tariffDated } from "./tariff-date";
import { companyPath, documentsPath } from "./site-paths";
import { valueRuleIds } from "./page-rules.server";
import { depositKindRules, doubtField, doubtFor, exitPointsOf, ownName, printedQuotes, restatesDoubt, shownName, shownRate, type DoubtField } from "./deposit-kind";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { defined, companyTermRule, institutionsTable, ownDocumentCompanies, takesNewMembers, type DepositTerms, type FeeLine, type FeesSnapshot, type InstitutionRegistryRow, type RuleRecord, type ValueObject } from "@finance-tool/schema";
import type {
  AvailabilityRow,
  InstitutionKind,
  InstitutionPageData,
  InstitutionRow,
  LineBase,
  ProductGroup,
  ProductRowData,
  TariffCardData,
  TariffLineRow,
} from "../components/decoder/institutions/types";
import { distributionRuleIds } from "../components/decoder/institutions/types";
import { loadChecklistRows, loadRules, loadProducts, loadTerms, loadWrappers, pointedShipment, root, today } from "./data.server";
import { HELP_TERMS as DEPOSIT_TERMS } from "./deposit-browser";
import { asOfSpan } from "./bank-table";
import { r4catalogue, topicName } from "../copy";
import { loadCatalog, loadDepositTerms, seenValue, seenWhere } from "./instruments.server";
import { isFxToFx, shortName } from "./providers";
import { ownBy, type SiteValue } from "./value";
import { fileRank } from "./rule-shelves";
import { isNotRule, listedCompanies, noPageAnchor, type CompanyLink, type OwnDocs } from "./scope";
import { brandOfMember, brandOfPage, loadBrands } from "./brands.server";
import { readParsedCached, readJsonCached, readTextCached } from "./read-cache.server";
import { sourceHref, type TextFragment } from "./sources";
import { heCollator } from "./format";
import { daysBetween } from "./dates";
import { leftOutOf } from "./left-out";
import { latestSnapshots } from "./providers.server";
import { averageOf, columnOf, houseAverages, type AverageColumn } from "./house-averages";
import { loadHouseAverages } from "./house-averages.server";

/** The cadence until `docs/data-schema.md` §3.6 writes `staleTariff` (flow 33 data note): 90 days. */
const staleDays = 90;

const isStale = (snapshot: string, t: string): boolean => daysBetween(snapshot, t) > staleDays;

// the company pages read the newest snapshots through here
export { latestSnapshots };

/** Banks and brokers only: a provident manager's snapshot stays with the manager's page (design-spec 20). */
function institutionSnapshots(): readonly (FeesSnapshot & { readonly kind: InstitutionKind })[] {
  return latestSnapshots()
    .filter((s) => s.provider.class === "bank" || s.provider.class === "broker")
    .map((s) => ({ ...s, kind: s.provider.class as InstitutionKind }));
}

/** Every institution page: the snapshots' providers, plus a bank that only has deposit records. */
export function institutionIds(): string[] {
  const ids = new Set(institutionSnapshots().map((s) => s.id));
  for (const d of loadDepositTerms()) ids.add(d.bank);
  return [...ids];
}

/** The companies list's banks and brokers: those that are not a brand's member (a brand has its own row, D33). */
export function institutionRows(): readonly InstitutionRow[] {
  const inBrand = new Set(loadBrands().flatMap((b) => b.pageIds));
  return allInstitutionRows().filter((r) => !inBrand.has(r.id));
}

function allInstitutionRows(): readonly InstitutionRow[] {
  const snaps = institutionSnapshots();
  const rows: InstitutionRow[] = snaps.map((s) => ({ id: s.id, name: s.provider.name_he, kind: s.kind, dated: tariffDated(s.tariff, s.snapshot), missing: s.missing, noSnapshot: false }));
  for (const d of loadDepositTerms()) {
    if (!rows.some((r) => r.id === d.bank)) rows.push({ id: d.bank, name: d.bank, kind: "bank", dated: null, missing: true, noSnapshot: true });
  }
  return rows.sort((a, b) => heCollator.compare(a.name, b.name));
}

// ---------------------------------------------------------------- the bank's 447 page, from the rule base

const rateTableLabel: Record<string, string> = {
  leumi: "Leumi",
  hapoalim: "Hapoalim",
  discount: "Discount",
  mercantile: "Mercantile",
  "mizrahi-tefahot": "Mizrahi-Tefahot",
  fibi: "First International",
  massad: "Massad",
  yahav: "Yahav",
  jerusalem: "Bank of Jerusalem",
  "one-zero": "One Zero",
};

/** The URL column of `bank-product-names.md`'s per-bank table (BPN-02): the page a bank publishes its 447 table on. */
function rateTableUrl(bank: string): string | null {
  const label = rateTableLabel[bank];
  const path = join(root, ".claude/skills/il-finance/references/bank-product-names.md");
  if ((label === undefined || label === "") || !existsSync(path)) return null;
  const doc = readTextCached(path);
  const start = doc.indexOf("## Directive-447 publication: machine-readability per bank");
  if (start < 0) return null;
  const section = doc.slice(start);
  for (const line of section.split("\n")) {
    if (!line.startsWith(`| ${label} |`)) continue;
    const cells = line.split("|").map((c) => c.trim());
    return /https?:\/\/[^\s;]+/.exec(cells[3] ?? "")?.[0] ?? null;
  }
  return null;
}

// ---------------------------------------------------------------- value objects

// D31: everything on a company's page is that company's own figure about its own product; the deposits page shows each bank's the same way.
// The note its sheet shows is the value's Hebrew note (`notes_he`) where it has one; the sheet shows `notes` only where they are Hebrew.
export function site(v: ValueObject, t: string, snapshot: string, owner: string): SiteValue {
  return ownBy({ ...v, ...(v.notes_he !== undefined && v.notes_he !== "" ? { notes: v.notes_he } : {}), stale: isStale(snapshot, t) ? { since: snapshot, cadence: "quarterly" } : null }, owner);
}

function dateValue(date: string, from: Pick<ValueObject, "source">, checked: string, t: string, snapshot: string, owner: string): SiteValue {
  return ownBy({
    value: date,
    unit: "text",
    source: from.source,
    checked,
    effective_from: date,
    effective_to: null,
    update_rule: "provider-set",
    state: "sourced",
    stale: isStale(snapshot, t) ? { since: snapshot, cadence: "quarterly" } : null,
    notes: "",
  }, owner);
}

function textValue(value: string, from: { readonly source: ValueObject["source"]; readonly checked: string }, notes: string, owner: string): SiteValue {
  return ownBy({ value, unit: "text", source: from.source, checked: from.checked, effective_from: null, effective_to: null, update_rule: "provider-set", state: "sourced", notes }, owner);
}

// ---------------------------------------------------------------- deposits

const wrapperOrder = ["bank-deposit", "savings-plan", "current-account"];


function productRow(d: DepositTerms, t: string): ProductRowData {
  const names447 = d.names["447"];
  const model = names447.map((n) => /דגם:\s*([\d/]+)/.exec(n)?.[1]).find(Boolean) ?? null;
  const own = ownName(names447, d.type_447);
  const name = shownName(own);
  const also: string[] = [];
  // the kind is the table's group heading, and a short form inside the name ("פק״מ" in "פק״מ קבוע 7-13 ימים") says nothing more
  for (const n of [...names447, ...d.names.app, ...d.names.ad, ...d.names.abbrev]) {
    if (/^דגם:/.test(n) || n === own || n === d.type_447 || own.includes(n) || also.includes(n)) continue;
    also.push(n);
  }
  const current = d.wrapper_id === "current-account";
  const stale = isStale(d.snapshot, t);
  const owner = shortName(d.bank, d.bank);
  const l = r4catalogue.labels;
  const on = doubtField(d);
  // each figure says in its sheet's head which line of the card it is (its row's label); a doubt travels with the number it is about,
  // and a Hebrew note that says again what the doubt says gives way to it (Mizrahi-Tefahot 189 prints a rate per exit period)
  const mark = (v: ValueObject, about: string, doubtOn?: DoubtField): SiteValue => {
    const shown = site(v, t, d.snapshot, owner);
    return { ...shown, ...(restatesDoubt(shown.notes, d.doubt_he) ? { notes: "" } : {}), about, ...(doubtOn ? doubtFor(d, doubtOn) : {}) };
  };
  // the day the bank's table says its rates hold from; where it prints none, the day the record was read, which claims no date of the bank's
  const asOfDate = d.rate_offered.effective_from;
  const asOf = dateValue(asOfDate ?? d.rate_offered.checked, d.rate_offered, d.rate_offered.checked, t, d.snapshot, owner);
  const amountMax = d.amount_range.max ? mark(d.amount_range.max, l.amount, "amount_range") : null;
  return {
    id: d.id,
    name,
    model,
    alsoCalled: also,
    type447: d.type_447,
    wrapperId: d.wrapper_id,
    currentAccount: current,
    term: mark(d.term_months, l.term, "term_months"),
    rateType: d.rate_type,
    anchor: d.anchor ?? null,
    spread: d.spread ? mark(d.spread, l.rateType) : null,
    rate: mark(shownRate(d), l.rate, "rate"),
    asOf: { ...(asOfDate !== null && asOfDate !== "" ? asOf : { ...asOf, effective_from: null }), about: l.asOf },
    asOfAfterRead: !!asOfDate && asOfDate > d.rate_offered.checked,
    linkage: d.linkage,
    linkageValue: { ...textValue(d.linkage, { source: d.source, checked: d.snapshot }, `linkage "${d.linkage}" as the record holds it`, owner), about: l.linkage, ...doubtFor(d, "linkage") },
    taxBucket: mark(d.tax_bucket, l.tax),
    amountMin: amountMax ? mark(d.amount_range.min, l.amount) : mark(d.amount_range.min, l.amount, "amount_range"),
    amountMax,
    amountEdges: { ...(d.amount_range.min_edge ? { min_edge: d.amount_range.min_edge } : {}), ...(d.amount_range.max_edge ? { max_edge: d.amount_range.max_edge } : {}) },
    breakTerms: { penalty: d.break.penalty, quotes: printedQuotes(d.break.mechanism_text), rules: d.break.rule_ids },
    exitPoints: exitPointsOf(d.exit_points),
    autoRenew: { value: d.auto_renew.value, maxRenewals: d.auto_renew.max_renewals },
    // what sets the deposit apart: its kind as labels, the conditions the bank prints in plain Hebrew, and an open doubt with the field it
    // is about; the record's English working notes stay in the data (the current account's card showed them as the bank's words)
    variant: d.variant ?? [],
    conditions: d.conditions_he ?? null,
    noInterest: Boolean(d.no_interest),
    doubt: d.doubt_he ?? null,
    ...(d.doubt_he !== undefined && d.doubt_he !== "" ? { doubtOn: on } : {}),
    table: { url: d.rate_offered.source.url, title: d.rate_offered.source.title },
    stale,
    snapshot: d.snapshot,
  };
}

// ---------------------------------------------------------------- the tariff

/**
 * A distribution fee, by the price list's own words ("עמלת הפצה"): the fund manager pays it to the distributor under a distribution
 * agreement (MF-24); a bank's line is what it may charge the unit's holder where it has no agreement for the fund (MF-26).
 */
const isDistributionFee = (l: FeeLine): boolean => l.base === "distribution_handling" && /עמלת הפצ/.test(l.names.tariff.join(" "));
/** The records the account's card cites beside the snapshot's own: those over its distribution fees. */
const cardRuleIds = (s: FeesSnapshot) => [
  ...(s.lines.some((l) => l.level === "list" && isDistributionFee(l)) ? distributionRuleIds(s.provider.class === "bank" ? "bank" : "broker") : []),
  // the rules a can-buy row's state opens (D105)
  ...(s.availability ?? []).flatMap((a) => a.rule_ids ?? []),
];


function lineRow(l: FeeLine, t: string, snapshot: string, owner: string, tariffUrl: string): TariffLineRow {
  const docOf = (u: string): string => u.replace(/#.*$/, "");
  /** Where a figure of the line stands: its document, the page of a PDF, the words of a web page; `tariff` when it is the record's own price list. */
  const placeOf = (src: { readonly url?: string; readonly title?: string; readonly page?: number; readonly fragment?: TextFragment }): TariffLineRow["where"] =>
    src.url !== undefined && src.url !== "" && src.title !== undefined && src.title !== "" ? { url: src.url, title: src.title, ...(src.page !== undefined && src.page !== 0 && !Number.isNaN(src.page) ? { page: src.page } : {}), ...(src.fragment ? { fragment: src.fragment } : {}), tariff: docOf(src.url) === docOf(tariffUrl) } : null;
  const whereOf = (v: ValueObject): TariffLineRow["where"] => placeOf(v.source);
  // a spread the documents do not limit is said so, never shown as zero (D56)
  const spread = l.base !== "fx" || l.spread === undefined ? null : l.spread === null || l.spread.value === null ? ("not_limited" as const) : site(l.spread, t, snapshot, owner);
  return {
    id: l.id,
    base: l.base as LineBase,
    classes: l.applies_to,
    channel: l.channel === "direct" || l.channel === "branch" ? l.channel : null,
    band: l.band ?? null,
    fxToFx: isFxToFx(l),
    distribution: isDistributionFee(l),
    rate: site(l.rate, t, snapshot, owner),
    period: l.period,
    min: l.min ? site(l.min, t, snapshot, owner) : null,
    max: l.max ? site(l.max, t, snapshot, owner) : null,
    // the scope's words stand in another document where the record names one: they link to it
    maxScope: l.max && l.max_per ? { per: l.max_per, where: l.max_per_source ? placeOf(l.max_per_source) : null } : null,
    maxDeposit: l.max_deposit ? site(l.max_deposit, t, snapshot, owner) : null,
    ...(l.open_questions ? { questions: [...l.open_questions] } : {}),
    where: whereOf(l.rate),
    // a flat price for a small order or conversion (F-12, F-13) stands on its own place in the documents
    flat: l.flat_up_to ? { amount: site(l.flat_up_to.amount, t, snapshot, owner), upTo: site(l.flat_up_to.up_to, t, snapshot, owner), where: whereOf(l.flat_up_to.amount) } : null,
    spread,
  };
}

/** What can be bought at the house, entry by entry, as its documents say. */
function availabilityRows(s: FeesSnapshot): AvailabilityRow[] {
  return (s.availability ?? []).map((a) => ({
    classes: a.applies_to,
    state: a.available === true ? "yes" : a.available === false ? "no" : "unknown",
    reason: a.reason_he ?? null,
    source: { url: a.source.url, title: a.source.title, ...(a.source.page ? { page: a.source.page } : {}) },
    ...(a.rule_ids?.length ? { rules: a.rule_ids } : {}),
  }));
}

function tariffCard(s: FeesSnapshot, rules: Record<string, RuleRecord>, t: string): TariffCardData {
  const from = { source: { url: s.tariff.url, title: s.tariff.title, publisher: s.provider.name_he, strength: "institution" as const } };
  const stale = isStale(s.snapshot, t);
  const dated = tariffDated(s.tariff, s.snapshot);
  const day = datedDay(dated);
  // every line of the price list, in its own order; the card groups them by kind
  const listed = s.lines.filter((l) => l.level === "list");
  // F-122: what the house charged on average for each line's kind, for reference only, and only the columns its lines show
  const rec = loadHouseAverages().get(s.id);
  const averages = rec ? houseAverages(rec, listed.map(columnOf).filter((c): c is AverageColumn => c !== null)) : null;
  const lines: TariffLineRow[] = listed.map((l) => {
    const row = lineRow(l, t, s.snapshot, s.provider.name_he, s.tariff.url);
    const average = averageOf(averages, columnOf(l));
    return average ? { ...row, average } : row;
  });
  const min = s.minimums.account_opening;
  return {
    missing: s.missing,
    reasonHe: s.missing_reason_he ?? null,
    title: s.tariff.title,
    url: s.tariff.url,
    format: s.tariff.format,
    dated,
    published: day !== null && day !== "" ? dateValue(day, from, s.snapshot, t, s.snapshot, s.provider.name_he) : null,
    snapshot: dateValue(s.snapshot, from, s.snapshot, t, s.snapshot, s.provider.name_he),
    stale,
    lines,
    minimum: min ? site(min, t, s.snapshot, s.provider.name_he) : null,
    regulator: s.provider.regulator,
    ...(s.provider.regulator_foreign ? { foreignRegulator: s.provider.regulator_foreign.name_he } : {}),
    tase: s.provider.tase_member,
    protection: s.provider.protection_rule_ids.filter((id) => rules[id]).map((id) => ({ id, title: defined(rules[id], "rules[id] is there").title_he ?? defined(rules[id], "rules[id] is there").title })),
    notice: s.notice_rule_ids.filter((id) => rules[id]),
    providerName: s.provider.name_he,
    priceFor: s.price_for_he ?? null,
    availability: availabilityRows(s),
    leftOut: leftOutOf(s),
    ...(averages && lines.some((l) => l.average) ? { averages: { from: averages.from, to: averages.to, page: averages.page } } : {}),
  };
}

// ---------------------------------------------------------------- a brand's brokerage account (D33)

/** The tariff card of a broker or a foreign broker, with the records its card cites; null when no snapshot has that id. */
export function brokeragePart(id: string): { readonly kind: InstitutionKind; readonly tariff: TariffCardData; readonly rules: Record<string, RuleRecord> } | null {
  const snap = latestSnapshots().find((s) => s.id === id && (s.provider.class === "broker" || s.provider.class === "foreign_broker"));
  if (!snap) return null;
  const allRules = loadRules();
  const cited = new Set<string>(["BRK-20", "BRK-21", "BRK-16"]);
  for (const r of [...snap.provider.protection_rule_ids, ...snap.notice_rule_ids, ...cardRuleIds(snap)]) cited.add(r);
  const tariff = tariffCard(snap, allRules, today());
  for (const r of valueRuleIds(tariff)) cited.add(r);
  const rules = Object.fromEntries([...cited].filter((r) => allRules[r]).map((r) => [r, defined(allRules[r], "allRules[r] is there")]));
  return { kind: "broker", tariff, rules };
}

// ---------------------------------------------------------------- the page

export function buildInstitution(id: string): InstitutionPageData | null {
  const t = today();
  const snap = institutionSnapshots().find((s) => s.id === id);
  const deposits = loadDepositTerms().filter((d) => d.bank === id);
  if (!snap && deposits.length === 0) return null;
  const allRules = loadRules();
  const wrappers = loadProducts();
  const rows = deposits.map((d) => productRow(d, t));
  const groups: ProductGroup[] = wrapperOrder
    .map((w) => {
      const products = rows.filter((r) => r.wrapperId === w).toSorted((a, b) => heCollator.compare(a.name, b.name));
      return { wrapperId: w, wrapperName: wrappers.find((x) => x.id === w)?.names.he[0] ?? w, products, asOf: asOfSpan(products) };
    })
    .filter((g) => g.products.length > 0);
  const tariff = snap ? tariffCard(snap, allRules, t) : null;
  const catalogue = loadCatalog()
    .filter((c) => c.institution === id)
    .map((c) => ({ id: c.id, names: c.names.he, where: seenWhere(c), seen: seenValue(c) }));

  // the rules the page can open: the records that exist (a rule with no record is never cited)
  const cited = new Set<string>(["BANK-13", "BANK-06", "TXI-03", "TXI-04", "BRK-20", "BRK-21", "BRK-16", "BANK-27"]);
  for (const d of deposits) {
    for (const v of [d.term_months, d.rate_offered, d.tax_bucket, d.amount_range.min, d.amount_range.max]) for (const r of v?.rule_ids ?? []) cited.add(r);
    for (const r of d.break.rule_ids) cited.add(r);
    for (const r of depositKindRules(d.variant)) cited.add(r);
  }
  if (snap) for (const r of [...snap.provider.protection_rule_ids, ...snap.notice_rule_ids, ...cardRuleIds(snap)]) cited.add(r);
  for (const r of valueRuleIds([tariff, rows])) cited.add(r);
  // the glossary card behind the "?" of a deposit table's rate head (the deposits page's), with the rules it cites
  const helpTerms = deposits.length ? Object.fromEntries(loadTerms().filter((x) => x.he === DEPOSIT_TERMS.rate).map((x) => [x.he, x])) : {};
  for (const term of Object.values(helpTerms)) for (const r of term.ruleIds) cited.add(r);
  const rules = Object.fromEntries([...cited].filter((r) => allRules[r]).map((r) => [r, defined(allRules[r], "allRules[r] is there")]));
  // what the site found in the company's own documents (D30): the records that name it, by topic; their cards open from the same data
  const registryIds = registryIdsOfPage(id);
  const termGroups = companyTermGroups(registryIds, allRules, topicName);
  for (const rid of termGroups.flatMap((g) => g.ids)) rules[rid] = defined(allRules[rid], "allRules[rid] is there");
  // what those cards point at (derived_from, examples): the records their slots read, and the heads of the rest, so every chip on them opens
  const { pointed, heads } = pointedShipment(rules, allRules);

  return {
    id,
    name: snap?.provider.name_he ?? id,
    kind: snap?.kind ?? "bank",
    today: t,
    tariff,
    groups,
    hasDeposits: deposits.length > 0,
    rateTable: (() => {
      const url = rateTableUrl(id);
      return url !== null && url !== "" ? { href: sourceHref({ url }) } : null;
    })(),
    catalogue,
    rules,
    pointed,
    heads,
    helpTerms,
    terms: { groups: termGroups, company: registryIds[0] ?? null, pageCompanies: registryIds, name: loadInstitutionRegistry().find((r) => r.id === registryIds[0])?.name_he ?? snap?.provider.name_he ?? id, dimensions: termGroups.length ? Object.fromEntries(loadChecklistRows().map((r) => [r.id, r.name])) : {} },
  };
}

// ---------------------------------------------------------------- the search index

export interface InstitutionSearchEntry {
  readonly name: string;
  readonly line: string;
  readonly href: string;
  readonly extra?: string;
}

/** Bank and broker names, and the names every deposit record carries (447, app, ad, abbreviation). */
export function institutionSearchEntries(words: { readonly bank: string; readonly broker: string }): readonly InstitutionSearchEntry[] {
  const out: InstitutionSearchEntry[] = [];
  const names = new Map<string, string>(institutionRows().map((r) => [r.id, r.name]));
  for (const r of institutionRows()) out.push({ name: r.name, line: r.kind === "bank" ? words.bank : words.broker, href: companyPath(r.id), extra: r.id });
  // a brand member's legal name finds the brand's page (D33)
  for (const r of allInstitutionRows()) {
    const brand = brandOfPage(r.id);
    if (brand) out.push({ name: r.name, line: brand.name, href: companyPath(brand.page), extra: r.id });
  }
  const wrappers = loadProducts();
  for (const d of loadDepositTerms()) {
    const wrapper = wrappers.find((w) => w.id === d.wrapper_id)?.names.he[0] ?? "";
    const line = [names.get(d.bank) ?? d.bank, wrapper].filter(Boolean).join(" · ");
    const seen = new Set<string>();
    for (const raw of [...d.names["447"], ...d.names.app, ...d.names.ad, ...d.names.abbrev]) {
      // a table name that opens with the bank's code ("256 - רימונים- …") keeps the code after the name, so a bare number ("25") finds
      // a fund's track number first and the deposit's code still finds the deposit (Mizrahi-Tefahot's 256 collected)
      const coded = /^(\d+)\s*-\s*(.+)$/.exec(raw);
      const n = coded ? `${coded[2]} (${coded[1]})` : raw;
      if (seen.has(n)) continue;
      seen.add(n);
      out.push({ name: n, line, href: companyPath(d.bank, { hash: `product-${d.id}` }) });
    }
  }
  return out;
}

// ---------------------------------------------------------------- who a rule applies to (D30, spec 2026-10-25-rules-scope §4)

/** data/sources/institutions.json: every company a rule's scope can name (spec §3). */
export function loadInstitutionRegistry(): readonly InstitutionRegistryRow[] {
  return readParsedCached(join(root, "data/sources/institutions.json"), institutionsTable);
}

/**
 * Every company's link, for every page's sheets (the root loader): a managing company's page by its CMA id, a bank's or broker's by
 * its snapshot or deposit id, else its group on /documents (a company with no page of its own here).
 */
export function companyLinks(): Record<string, CompanyLink> {
  const cmaIds = new Set(loadCmaCompanyIds());
  const pages = new Set(institutionIds());
  const out: Record<string, CompanyLink> = {};
  for (const r of loadInstitutionRegistry()) {
    const brand = brandOfMember(r.id);
    const page = brand ? brand.page : r.cma_legal_id !== null && r.cma_legal_id !== "" && cmaIds.has(r.cma_legal_id) ? r.cma_legal_id : r.fees_id !== null && r.fees_id !== "" && pages.has(r.fees_id) ? r.fees_id : r.deposit_bank_id !== null && r.deposit_bank_id !== "" && pages.has(r.deposit_bank_id) ? r.deposit_bank_id : null;
    // where its own documents live travels too: a rule card drops "לפי החברה" only on a source there (D31)
    const docs = { own_hosts: r.own_hosts, ...(r.filing_names ? { filing_names: r.filing_names } : {}) };
    const manages = r.kind === "fund-manager" || r.kind === "provident-manager" ? { managesFunds: true } : {};
    out[r.id] = page !== null && page !== "" ? { name: r.name_he, href: companyPath(page), hasPage: true, docs, ...manages } : { name: r.name_he, href: documentsPath({ hash: noPageAnchor(r.id) }), hasPage: false, docs, ...manages };
  }
  return out;
}

function loadCmaCompanyIds(): string[] {
  const ids = new Set<string>();
  for (const f of readdirSync(join(root, "data/cma")).filter((x) => x.endsWith(".json"))) {
    const d = readJsonCached(join(root, "data/cma", f)) as { readonly funds: readonly { readonly managing_corporation: { readonly legal_id: string }; readonly closed_to_joiners?: unknown }[] };
    // a company is the site's by a track the site shows (D51: not one its own terms close)
    for (const fund of d.funds) if (takesNewMembers(fund)) ids.add(fund.managing_corporation.legal_id);
  }
  return [...ids];
}

/** The registry ids a company page stands for: the rows whose CMA id, snapshot id or deposit id is the page's id. */
export function registryIdsOfPage(pageId: string): string[] {
  const brand = brandOfPage(pageId);
  if (brand) return brand.members.map((m) => m.id);
  return loadInstitutionRegistry()
    .filter((r) => r.cma_legal_id === pageId || r.fees_id === pageId || r.deposit_bank_id === pageId)
    .map((r) => r.id);
}

export interface CompanyTermGroup {
  /** The topic's key (the rule-base file) and its Hebrew name. */
  readonly key: string;
  readonly title: string;
  readonly ids: string[];
  /** The products a product record names an entry under (its `company_terms`), by entry; an entry no record names is about the whole topic. */
  readonly about: Record<string, string[]>;
}

/** A product record's id → the company page's id for that product, where they differ. */
const PAGE_PRODUCT: Record<string, string> = { "brokerage-account": "brokerage" };

/** Each entry a product record lists among its company terms → the page products whose records list it. */
function termProducts(): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const w of loadWrappers()) {
    const page = PAGE_PRODUCT[w.id] ?? w.id;
    for (const refs of Object.values(w.company_terms ?? {}))
      for (const ref of refs) {
        const id = companyTermRule(ref);
        if (!(out[id] ??= []).includes(page)) out[id].push(page);
      }
  }
  return out;
}

let ownDocsCache: { readonly rules: Record<string, RuleRecord>; readonly out: OwnDocs } | null = null;

/**
 * Per record that is not general, the companies it names whose own document it cites (the registry's `own_hosts` and
 * `filing_names`). The root loader gives it to every page, so a rule card names only those and links only to
 * where the record is listed. A record that cites none is left out of the map.
 */
export function ownDocuments(rules: Record<string, RuleRecord> = loadRules()): OwnDocs {
  if (ownDocsCache?.rules === rules) return ownDocsCache.out;
  const registry = new Map(loadInstitutionRegistry().map((r) => [r.id, r]));
  const out: Record<string, string[]> = {};
  for (const r of Object.values(rules)) {
    if (r.scope === "general") continue;
    const own = ownDocumentCompanies(r, registry);
    if (own.length > 0) out[r.id] = [...own];
  }
  ownDocsCache = { rules, out };
  return out;
}

/**
 * The records a company's section lists (spec §4: "מה כתוב במסמכים של {company}", grouped by product), by topic in the rules pages'
 * order: those that are not general and cite one of these companies' own documents; never a not-rule, and never a record about the
 * company that cites none of its documents.
 */
export function companyTermGroups(registryIds: readonly string[], rules: Record<string, RuleRecord>, topic: (file: string) => string, ownDocs: OwnDocs = ownDocuments(rules)): CompanyTermGroup[] {
  const want = new Set(registryIds);
  const mine = Object.values(rules).filter((r) => listedCompanies(r, ownDocs).some((c) => want.has(c.id)));
  return groupByTopic(mine, topic);
}

function groupByTopic(list: readonly RuleRecord[], topic: (file: string) => string): CompanyTermGroup[] {
  const files = [...new Set(list.map((r) => r.il_finance_file))].toSorted((a, b) => fileRank(a) - fileRank(b));
  const named = termProducts();
  return files.map((f) => {
    const ids = list
      .filter((r) => r.il_finance_file === f)
      .map((r) => r.id)
      .toSorted((a, b) => a.localeCompare(b, "en", { numeric: true }));
    return { key: f, title: topic(f), ids, about: Object.fromEntries(ids.filter((id) => named[id]).map((id) => [id, defined(named[id], "named[id] is there")])) };
  });
}

/**
 * /companies: the companies that have no page of their own and whose terms the site holds, each with the records its section lists;
 * then what is not a rule ("לא נכלל ככלל", the tag every not-rule's card carries): every not-rule the rule base keeps, general or not,
 * among them every record no company's section lists.
 */
export function noPageCompanyTerms(rules: Record<string, RuleRecord>, ownDocs: OwnDocs = ownDocuments(rules)): { readonly companies: readonly { readonly id: string; readonly name: string; readonly ids: string[] }[]; readonly none: string[] } {
  const links = companyLinks();
  const byId = (a: string, b: string): number => a.localeCompare(b, "en", { numeric: true });
  const listed = Object.values(rules)
    .filter((r) => r.scope !== "general")
    .map((r) => ({ id: r.id, at: listedCompanies(r, ownDocs).map((c) => c.id) }));
  const companies = loadInstitutionRegistry()
    .filter((r) => links[r.id]?.hasPage !== true)
    .map((r) => ({ id: r.id, name: r.name_he, ids: listed.filter((x) => x.at.includes(r.id)).map((x) => x.id).toSorted(byId) }))
    .filter((c) => c.ids.length > 0)
    .toSorted((a, b) => heCollator.compare(a.name, b.name));
  const nowhere = listed.filter((x) => x.at.length === 0).map((x) => x.id);
  const none = [...new Set([...nowhere, ...Object.keys(rules).filter(isNotRule)])].toSorted(byId);
  return { companies, none };
}
