// The documents page's data (8dd1f013:research/knowledge/2026-10-24-synthesis.md §3.5): every source of every rule grouped by the
// document it points at, and the data records (tariffs, funds, deposit terms, series) as cards pointing at their pages.
// Server-only. The sources of a rule are read loosely: the `sources` field is W1's, and a record without it contributes
// only its figures' own sources.
import { existsSync } from "node:fs";
import { companyPath, rulesPath } from "./site-paths";
import { join } from "node:path";
import type { RuleRecord } from "@finance-tool/schema";
import { documents as documentsCopy } from "../copy";
import { hebrewDocTitle } from "./source-label";
import { onSharedPortal, publisherName } from "./sources";
import { ruleTitle } from "./rule-title";
import type { Strength } from "./value";
import * as dataServer from "./data.server";
import { companyLinks, ownDocuments } from "./institutions.server";
import { companyTermsHref } from "./scope";
import { readJsonCached } from "./read-cache.server";
import { tariffDated, type TariffDated } from "./tariff-date";
import { heCollator } from "./format";
import { depositName } from "./deposit-kind";
import { defined } from "@finance-tool/schema";

export type SectionId = "laws" | "regulators" | "exchange" | "institutions" | "research";
export const sectionOrder: readonly SectionId[] = ["laws", "regulators", "exchange", "institutions", "research"];

export interface DocumentCard {
  readonly key: string;
  readonly title: string;
  /** True when only an English title was left: the page isolates it as left-to-right text. */
  readonly titleEnglish: boolean;
  readonly publisher: string;
  readonly kind: string;
  readonly url: string;
  readonly strength: Strength;
  readonly checked: string;
  readonly rules: readonly { readonly id: string; readonly title: string; readonly href: string }[];
  readonly section: SectionId;
  /** Shown as a full card (named in documents.json, or three or more rules rest on it); the rest are one-line rows. */
  readonly featured: boolean;
}

interface TableDoc {
  readonly id: string;
  readonly match: string[];
  readonly title_he?: string;
  readonly publisher_he?: string;
  readonly kind?: string;
  readonly official_url?: string | null;
  /** A document filed for the law and terms browser (`doc_kind`), which does not name a card on this page. */
  readonly doc_kind?: string;
}
interface PublisherRow {
  readonly publisher?: string;
  readonly publisher_he?: string;
  readonly kind?: string;
}

/** One source entry, from a rule's `sources[]` or from a figure's own `source`. */
interface Entry {
  readonly ruleId: string;
  readonly url: string;
  readonly title: string;
  readonly title_he?: string;
  readonly publisher?: string;
  readonly publisher_he?: string;
  readonly kind?: string;
  readonly strength?: Strength;
  readonly checked?: string;
}

// a study ranks with the law: it owns a claim of how the world behaves (guidelines/research.md)
const strengthOrder: Record<string, number> = { primary: 0, research: 0, entered: 1, institution: 2, secondary: 3, open: 4 };
const regulatorHosts = ["gov.il", "btl.gov.il", "boi.org.il", "isa.gov.il", "knesset.gov.il", "main.knesset.gov.il", "data.gov.il", "cbs.gov.il", "mof.gov.il", "cma.gov.il", "mimshal.gov.il"];

const hostOf = (url: string): string => {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
};
const hostIs = (host: string, base: string): boolean => host === base || host.endsWith("." + base);

/** A short stable slug for a document the table does not name: "doc-" and eight hex digits of a hash of its url (an anchor id must not be a raw url). */
function slugOf(url: string): string {
  let h = 2166136261;
  for (let i = 0; i < url.length; i++) { h ^= url.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return `doc-${h.toString(16).padStart(8, "0")}`;
}

/**
 * The key of a document the table does not name: the url without its fragment, and without its query when the path names a
 * file (a viewer's `?page=` does not make another document). A script's query is kept, because there it names the document:
 * every booklet on Reshumot's resolver shares one path and differs only in `?path=` (they had merged into one).
 */
export function stripUrl(url: string): string {
  try {
    const u = new URL(url);
    const path = u.pathname.replace(/\/$/, "");
    const isFile = /\.[a-z0-9]{2,5}$/i.test(path) && !/\.(aspx?|php|jsp|cgi|svc)$/i.test(path);
    return u.origin + path + (isFile ? "" : u.search);
  } catch {
    return defined(url.split(/[#?]/)[0], "url.split(/[#?]/)[0] is there");
  }
}

function readJson<T>(rel: string, fallback: T, root: string): T {
  const p = join(root, rel);
  if (!existsSync(p)) return fallback;
  try {
    return readJsonCached(p) as T;
  } catch {
    return fallback;
  }
}

/** The table document an entry belongs to: the longest `match` token found in its url or titles, case-insensitive. */
function tableMatch(e: Entry, table: readonly TableDoc[]): TableDoc | null {
  const hay = [e.url, e.title, e.title_he ?? ""].join("\n").toLowerCase();
  let best: { readonly doc: TableDoc; readonly len: number } | null = null;
  for (const doc of table) {
    for (const tok of doc.match ?? []) {
      const t = tok.toLowerCase();
      if (t && hay.includes(t) && (!best || t.length > best.len)) best = { doc, len: t.length };
    }
  }
  return best?.doc ?? null;
}

type Sourced = { readonly source?: { readonly url: string; readonly title: string; readonly publisher: string; readonly strength: string }; readonly checked?: string };
/** The value objects inside a figure (a figure may be one value, a bracket list or a nested record). */
function valueObjects(x: unknown): readonly Sourced[] {
  if (!x || typeof x !== "object") return [];
  const o = x as Record<string, unknown>;
  if (o.source && typeof o.source === "object" && "url" in o.source) return [o];
  return Object.values(o).flatMap(valueObjects);
}

/** Every `sources[]` entry of every rule, plus every figure `source` whose url no `sources[]` entry of that rule already covers. */
export function entriesOf(rules: Record<string, RuleRecord>): readonly Entry[] {
  const out: Entry[] = [];
  for (const rule of Object.values(rules)) {
    const sources = ((rule as unknown as { readonly sources?: readonly Omit<Entry, "ruleId">[] }).sources ?? []);
    const seen = new Set<string>();
    for (const s of sources) {
      out.push({ ...s, ruleId: rule.id });
      seen.add(stripUrl(s.url));
    }
    for (const f of valueObjects(rule.figures)) {
      const s = f.source;
      if (!s?.url || seen.has(stripUrl(s.url))) continue;
      seen.add(stripUrl(s.url));
      out.push({ ruleId: rule.id, url: s.url, title: s.title, publisher: s.publisher, strength: s.strength as Strength, checked: f.checked });
    }
  }
  return out;
}

const mostCommon = <T,>(xs: readonly T[]): T | undefined => {
  const n = new Map<T, number>();
  for (const x of xs) n.set(x, (n.get(x) ?? 0) + 1);
  return [...n.entries()].toSorted((a, b) => b[1] - a[1])[0]?.[0];
};

function sectionOf(kind: string, strength: Strength, host: string, publisherKind: string | undefined): SectionId {
  if (kind === "law" || kind === "regulation") return "laws";
  if (kind === "study" || strength === "research") return "research";
  if (hostIs(host, "tase.co.il")) return "exchange";
  if (regulatorHosts.some((h) => hostIs(host, h))) return "regulators";
  if (kind === "institution_doc" || strength === "institution" || ["bank", "broker", "manager", "institution", "provider"].includes(publisherKind ?? "")) return "institutions";
  return "regulators";
}

/** The grouping itself, on given inputs (the tests use fixtures). */
/** `hrefOf`: where a rule's link goes; by default the rules page (a company's term goes to where it is listed, D30: loadDocuments passes that). */
export function groupDocuments(rules: Record<string, RuleRecord>, table: readonly TableDoc[], publishers: Record<string, PublisherRow>, hrefOf: (id: string) => string = (id) => rulesPath({ hash: id })): readonly DocumentCard[] {
  const groups = new Map<string, { readonly doc: TableDoc | null; readonly entries: Entry[] }>();
  const all = entriesOf(rules);
  const publishersHe = Object.fromEntries(Object.entries(publishers).flatMap(([host, r]) => (r.publisher_he !== undefined && r.publisher_he !== "" ? [[host, r.publisher_he]] : [])));
  // the same address is the same document whatever a link called it ("[1](url)"): the table match found by any entry of an address serves them all
  const docByUrl = new Map<string, TableDoc>();
  for (const e of all) {
    const d = tableMatch(e, table);
    if (d && !docByUrl.has(stripUrl(e.url))) docByUrl.set(stripUrl(e.url), d);
  }
  for (const e of all) {
    const doc = tableMatch(e, table) ?? docByUrl.get(stripUrl(e.url)) ?? null;
    const key = doc?.id ?? slugOf(stripUrl(e.url));
    const g = groups.get(key) ?? { doc, entries: [] };
    g.entries.push(e);
    groups.set(key, g);
  }
  const cards: DocumentCard[] = [];
  for (const [key, { doc, entries }] of groups) {
    const pub = (e: Entry): PublisherRow | undefined => publishers[hostOf(e.url)];
    // a title written in Hebrew, a web host before it allowed: "data.gov.il, בנק ישראל: רשימת תאגידים בנקאיים" is a Hebrew title, and
    // "Tax Authority, מדריך…" an English working title that quotes one (a count of letters alone showed it)
    const titleHe = doc?.title_he ?? mostCommon(entries.filter((e) => hebrewDocTitle(e.title_he ?? e.title)).map((e) => e.title_he ?? e.title));
    const url0 = doc?.official_url ?? defined(mostCommon(entries.map((e) => e.url)), "mostCommon(entries.map((e) => e.url)) is there");
    const kind0 = doc?.kind ?? mostCommon(entries.map((e) => e.kind).filter((x): x is string => Boolean(x)));
    // never an English working title: the kind's word stands in
    const title = titleHe ?? (kind0 !== undefined && kind0 !== "" ? documentsCopy.kinds[kind0] : undefined) ?? hostOf(url0);
    // the record's own Hebrew name before the host table's, and never a shared portal's name or host (`publisherName`): there the
    // title names who published the document
    const publisher = doc?.publisher_he ?? mostCommon(entries.map((e) => publisherName({ url: e.url, publisher: e.publisher ?? "", ...(e.publisher_he !== undefined && e.publisher_he !== "" ? { publisher_he: e.publisher_he } : {}) }, publishersHe)).filter((x) => Boolean(x))) ?? entries.filter((e) => !onSharedPortal(e.url)).map((e) => hostOf(e.url))[0] ?? "";
    const kind = doc?.kind ?? mostCommon(entries.map((e) => e.kind).filter((x): x is string => Boolean(x))) ?? pub(defined(entries[0], "entries[0] is there"))?.kind ?? "other";
    // an official url is the card's link; without one the most common url
    const url = doc?.official_url ?? defined(mostCommon(entries.map((e) => e.url)), "mostCommon(entries.map((e) => e.url)) is there");
    const strength = entries.map((e) => e.strength ?? "secondary").toSorted((a, b) => (strengthOrder[a] ?? 9) - (strengthOrder[b] ?? 9))[0]!;
    const checked = entries.map((e) => e.checked ?? "").toSorted().at(-1) ?? "";
    const ids = [...new Set(entries.map((e) => e.ruleId))].toSorted();
    const cardRules = ids.map((id) => ({ id, title: ruleTitle(rules[id]!, { rules, today: dataServer.today() }).text, href: hrefOf(id) }));
    // a card for a document the table names or that several rules rest on; the long tail of single-rule pages and articles is a row
    const featured = Boolean(doc) || ids.length >= 3;
    const section = sectionOf(kind, strength, hostOf(url), doc ? undefined : pub(defined(entries[0], "entries[0] is there"))?.kind);
    cards.push({ key, title, titleEnglish: (titleHe === undefined || titleHe === "") && !(kind0 !== undefined && kind0 !== "" && documentsCopy.kinds[kind0] !== undefined && documentsCopy.kinds[kind0] !== ""), publisher, kind, url, strength, checked, rules: cardRules, section, featured });
  }
  return cards.sort((a, b) => b.rules.length - a.rules.length || a.title.localeCompare(b.title, "he"));
}

export function loadDocuments(): readonly DocumentCard[] {
  const { root, loadRules } = dataServer;
  const table = readJson<TableDoc[]>("data/sources/documents.json", [], root);
  const publishers = readJson<Record<string, PublisherRow>>("data/sources/publishers.json", {}, root);
  const rules = loadRules();
  // the rules page lists general rules only (D30): a company's term links to where it is listed
  const links = companyLinks();
  const ownDocs = ownDocuments(rules);
  const hrefOf = (id: string): string => (rules[id] && rules[id].scope !== "general" ? companyTermsHref(rules[id], links, ownDocs) : rulesPath({ hash: id }));
  return groupDocuments(rules, (Array.isArray(table) ? table : []).filter((d) => (d.doc_kind === undefined || d.doc_kind === "")), publishers, hrefOf);
}

/** A kind of document on the documents page, as its first HTML carries it: the count on its head, and the anchors of its documents, so a link
 *  to one opens its group (and the fold of the short rows) before the cards come from `/documents-data.json`. */
export interface DocumentSection {
  readonly id: SectionId;
  readonly count: number;
  /** The documents shown as cards. */
  readonly cards: string[];
  /** The documents shown as one-line rows under the group's second fold. */
  readonly rows: string[];
}

export function documentSections(docs: readonly DocumentCard[]): readonly DocumentSection[] {
  return sectionOrder
    .map((id) => {
      const list = docs.filter((x) => x.section === id);
      return { id, count: list.length, cards: list.filter((x) => x.featured).map((x) => x.key), rows: list.filter((x) => !x.featured).map((x) => x.key) };
    })
    .filter((s) => s.count > 0);
}


// ---------------------------------------------------------------- the data part

export interface DataCard {
  readonly key: string;
  readonly title: string;
  /** A line under the title (date, manager, ...). */
  readonly line?: string;
  readonly missing?: boolean;
  readonly href: string | null;
  /** The unit and value of a series' newest observation, for a `Num` (a single-key series only). */
  readonly value?: import("./value").SiteValue;
  readonly valueDate?: string;
  readonly attribution?: string;
  readonly lines?: number;
}
export interface DocumentData {
  readonly tariffs: readonly (DataCard & { readonly dated: TariffDated })[];
  readonly funds: readonly DataCard[];
  readonly deposits: readonly DataCard[];
  readonly series: readonly DataCard[];
  readonly datasetsHref: string;
}

export async function loadDocumentData(): Promise<DocumentData> {
  const { root } = dataServer;
  const { institutionIds } = await import("./institutions.server");
  const { loadDepositTerms, loadExposures, loadFunds, exposureHref } = await import("./instruments.server");
  const { indexPath } = await import("./site-paths");
  // an index fund on its index's page, any other on its holding's page (the funds page is gone)
  const indexIds = new Set(loadExposures().filter((e) => e.kind === "equity_index").map((e) => e.id));
  const fundHref = (exposureId: string): string => (indexIds.has(exposureId) ? indexPath(exposureId) : exposureHref(exposureId));
  const { latestSnapshots, companyLinks } = await import("./providers.server");
  const snaps = latestSnapshots();
  const institutions = new Set(institutionIds());
  const { providerCompany } = companyLinks(snaps);
  const tariffs = snaps
    .map((s) => ({
      key: s.id,
      title: s.provider.name_he,
      dated: tariffDated(s.tariff, s.snapshot),
      missing: s.missing,
      lines: s.lines.length,
      // banks and brokers have their own page; a manager has its company page when the regulator's data names it; else no link
      href: institutions.has(s.id) ? companyPath(s.id) : providerCompany[s.id] !== undefined && providerCompany[s.id] !== "" ? companyPath(defined(providerCompany[s.id], "providerCompany[s.id] is there")) : null,
    }))
    .toSorted((a, b) => heCollator.compare(a.title, b.title));
  const funds = loadFunds()
    .map((f) => ({ key: f.id, title: f.names.he[0] ?? f.names.en[0] ?? f.id, line: f.manager, href: fundHref(f.exposure_id) }))
    .toSorted((a, b) => heCollator.compare(a.title, b.title));
  const deposits = loadDepositTerms().map((d) => ({ key: d.id, title: depositName(d), line: d.bank, href: companyPath(d.bank), bank: d.bank }));
  const { institutionRows } = await import("./institutions.server");
  const bankName = new Map(institutionRows().map((r) => [r.id, r.name]));
  const depositCards: readonly DataCard[] = deposits.map(({ bank, ...d }) => ({ ...d, line: bankName.get(bank) ?? d.line }));
  const series: DataCard[] = [];
  for (const id of ["cbs-cpi", "mof-child-savings-rates", "mof-gov-bond-auction-coupons", "ecb-fx", "ecb-fx-month-end"]) {
    const p = join(root, "data/series", id + ".json");
    if (!existsSync(p)) continue;
    const rec = readJsonCached(p) as { readonly observations?: readonly (import("./value").SiteValue & { readonly date: string; readonly key?: string })[]; readonly names?: { readonly he?: string[] }; readonly terms_of_use?: { readonly attribution?: string } };
    const newest = [...(rec.observations ?? [])].toSorted((a: { readonly date: string }, b: { readonly date: string }) => a.date.localeCompare(b.date)).at(-1);
    const single = newest && (newest.key === undefined || newest.key === "");
    series.push({
      key: id,
      title: rec.names?.he?.[0] ?? id,
      href: null,
      value: single === true ? newest : undefined,
      valueDate: newest?.date,
      attribution: rec.terms_of_use?.attribution,
    });
  }
  return { tariffs, funds, deposits: depositCards, series, datasetsHref: "/companies" };
}

/** The rows of data/sources/documents.json read for where each topic sits: the rules page leads a claim to their pages. */
export function loadCompanyDocRows(): readonly { readonly id: string; readonly publisher_he: string; readonly title_he: string; readonly version?: string; readonly official_url: string; readonly doc_kind?: string; readonly topics: readonly { readonly topic: string; readonly page: number }[] }[] {
  const rows = readJsonCached(join(dataServer.root, "data/sources/documents.json")) as readonly { readonly id: string; readonly publisher_he: string; readonly title_he: string; readonly version?: string; readonly official_url: string; readonly doc_kind?: string; readonly topics?: readonly { readonly topic: string; readonly page: number }[] }[];
  return rows.filter((d): d is typeof d & { readonly topics: readonly { readonly topic: string; readonly page: number }[] } => (d.topics?.length ?? 0) > 0);
}
