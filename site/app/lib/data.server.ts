// Reads data/, docs/ and research/ at build time for the route loaders (architecture 3.5: every page is
// generated from data/ at build). Server-only: the `.server` suffix keeps node:fs out of the browser bundle.
import { existsSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { defined,
  abroadRecord,
  type AbroadRecord,
  cmaPeriodFile,
  takesNewMembers,
  inTracksCircular,
  joiningQuestion,
  israelToday,
  dimensionId,
  dimensionRecord,
  feesSnapshot,
  openQuestionsFile,
  parameterRecord,
  ruleRecord,
  termRecord,
  securityRecord,
  wrapperRecord,
  type CmaPeriodFile,
  type FeesSnapshot,
  type ParameterRecord,
  type RuleRecord,
  type ValueObject,
  type WrapperId,
  type WrapperRecord,
  type SecurityRecord,
  type ProductRecord,
} from "@finance-tool/schema";
import type { z } from "zod";
import { parseMdLink } from "./md-link";
import { newestChecked } from "./data-as-of";
import { staleCma, type SiteValue } from "./value";
import { pointedIds } from "./scope";
import { slotIds } from "./figure-slots";
import type { RuleFigures, RuleHead } from "./rule-card-file";
import { ruleHeadOf } from "./rule-head";
import { valueRuleIds } from "./page-rules.server";
import { readJsonCached, readParsedCached, readTextCached } from "./read-cache.server";
import { sourceHref, type RefLink } from "./sources";
import { heCollator } from "./format";
import { isShownParameter } from "./parameter-pages";
import { parseAnswer } from "./answer-slots";
import { flags as flagCopy } from "../copy";
import { selfDirectedProduct, type SelfDirectedProduct } from "./self-directed";
import { siteTrackName } from "./track-names";

function findRoot(): string {
  let dir = process.cwd();
  for (let i = 0; i < 6; i++) {
    if (existsSync(join(dir, "data")) && existsSync(join(dir, "docs")) && existsSync(join(dir, "packages"))) return dir;
    dir = resolve(dir, "..");
  }
  throw new Error("repository root (with data/, docs/, packages/) not found above " + process.cwd());
}

export const root = findRoot();

/** The run date (D3, architecture 3.4: the engine never reads a clock; the site passes the date in), on Israel's calendar. */
export function today(): string {
  return israelToday();
}

/** The newest `checked` date on any record under data/: what "data as of" in the footer says. */
export function dataAsOf(): string {
  return newestChecked(join(root, "data"));
}

/** Every JSON record in a folder under the repository root, parsed by `schema`, in file-name order, with its file name. */
export function readDirFiles<T extends z.ZodType>(sub: string, schema: T): { readonly file: string; readonly record: z.infer<T> }[] {
  const dir = join(root, sub);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .toSorted()
    .map((f) => ({ file: f, record: readParsedCached(join(dir, f), schema) }));
}

const readDir = <T extends z.ZodType>(sub: string, schema: T): z.infer<T>[] => readDirFiles(sub, schema).map((x) => x.record);

export function loadRules(): Record<string, RuleRecord> {
  return Object.fromEntries(readDir("data/rules", ruleRecord).map((r) => [r.id, r]));
}

/**
 * The records the flags' words read (`{ID:figure}` slots in copy.ts `flags`) and the dates they change on (a dated flag's `on`): a page
 * whose runs can raise a flag ships their figures (`namedShipment`), so the flag's figure is the record's and never "—".
 */
export function flagSlotRecords(all: Record<string, RuleRecord> = loadRules()): Record<string, RuleRecord> {
  // a flag's slots, and the rule whose figure's start a dated flag's chip says
  const ids = new Set(Object.values(flagCopy).flatMap((w) => [...parseAnswer(w.text).flatMap((p) => (p.kind === "slot" ? [p.id] : [])), ...(w.kind === "date" ? [w.on.rule] : [])]));
  return Object.fromEntries([...ids].filter((id) => all[id]).map((id) => [id, defined(all[id], "all[id] is there")]));
}

/** What a page ships of the rules its cards point at beyond its own (`pointedShipment`): `ProvenanceData.pointed` and `.heads`. */
export interface PointedShipment {
  readonly pointed: Record<string, RuleRecord>;
  readonly heads: Record<string, RuleHead>;
}

/**
 * What a page ships of the rules its cards point at (`pointedIds`) beyond `have`, its own. In full: the records whose figures fill the
 * slots of a shipped card's text, and theirs in turn, since a slot draws its figure on the card. Of every other rule a shipped card points
 * at, only its head (`RuleHead`): its chip says its title, and its card is fetched from its own file when the chip is tapped
 * (`ruleCardData`). A rule reached only from inside another card so never travels with the page.
 */
export function pointedShipment(have: Record<string, RuleRecord> | readonly RuleRecord[], all: Record<string, RuleRecord> = loadRules()): PointedShipment {
  // `Array.isArray` does not narrow a readonly array, hence the casts after it
  const own: Record<string, RuleRecord> = Array.isArray(have) ? Object.fromEntries((have as readonly RuleRecord[]).map((r) => [r.id, r])) : (have as Record<string, RuleRecord>);
  const pointed: Record<string, RuleRecord> = {};
  const queue = Object.values(own);
  for (let r = queue.pop(); r; r = queue.pop()) {
    for (const id of slotIds(r.text_he ?? "")) {
      const target = all[id];
      if (own[id] || pointed[id] || !target) continue;
      pointed[id] = target;
      queue.push(target);
    }
  }
  const shipped = { ...own, ...pointed };
  // a head's title fills its slots from every record, as the page that holds the record in full would
  const slots = { rules: all, today: today() };
  const heads: Record<string, RuleHead> = {};
  for (const r of Object.values(shipped))
    for (const id of pointedIds(r)) {
      const target = all[id];
      if (shipped[id] || heads[id] || !target) continue;
      heads[id] = ruleHeadOf(target, slots);
    }
  return { pointed, heads };
}

/** What a page ships of the rules its first view names (`namedShipment`): `ProvenanceData.heads` and `.figures`. */
export interface NamedShipment {
  readonly heads: Record<string, RuleHead>;
  readonly figures: Record<string, RuleFigures>;
}

/**
 * What a page ships of the rules its first view names (`named`; an id with no record is left out): the head of each (a chip says its title
 * and company, a list its strength and scope); and of those whose figures its first view reads (`figured`: a sentence's figure, a flag's
 * words), the figures, with the heads of the rules they rest on (their sheets' chips). Never a record's text or sources: only its card
 * shows them, and the card comes from the rule's own file when it opens (`ruleCardData`), with the records and heads its own text and
 * chips need.
 */
export function namedShipment({ named, figured }: { readonly named: Iterable<string>; readonly figured: Iterable<string> }, all: Record<string, RuleRecord> = loadRules()): NamedShipment {
  const slots = { rules: all, today: today() };
  const heads: Record<string, RuleHead> = {};
  const figures: Record<string, RuleFigures> = {};
  const head = (id: string): void => {
    const r = all[id];
    if (r && !heads[id]) heads[id] = ruleHeadOf(r, slots);
  };
  for (const id of named) head(id);
  for (const id of figured) {
    const r = all[id];
    if (!r || figures[id]) continue;
    head(id);
    if (!r.figures || Object.keys(r.figures).length === 0) continue;
    figures[id] = { id: r.id, checked: r.checked, figures: r.figures, ...(r.recheck_date !== null && r.recheck_date !== undefined && r.recheck_date !== "" ? { recheck_date: r.recheck_date } : {}), ...(r.figure_names_he ? { figure_names_he: r.figure_names_he } : {}) };
    // a figure's sheet names the rules it rests on (its `rule_ids`), each a chip
    for (const other of valueRuleIds(r.figures)) head(other);
  }
  return { heads, figures };
}

export function loadParameters(): ParameterRecord[] {
  return readDir("data/parameters", parameterRecord);
}

/** The wrappers only (D6): the containers whose rules apply to whatever they hold. */
export function loadWrappers(): WrapperRecord[] {
  return readDir("data/instruments/wrappers", wrapperRecord);
}

/** The securities (D6): makam, government bonds and the money-market funds, each held in a securities account. */
export function loadSecurities(): SecurityRecord[] {
  return readDir("data/instruments/securities", securityRecord);
}

/** Every product a person chooses between, a wrapper or a security held in one: what the guide, the comparison and the rules page list. */
export function loadProducts(): ProductRecord[] {
  return [...loadWrappers(), ...loadSecurities()];
}

export function loadFees(): FeesSnapshot[] {
  return readDir("data/fees", feesSnapshot);
}

// ---------------------------------------------------------------- CMA

export interface Company {
  readonly id: string;
  readonly name: string;
  readonly classifications: string[];
  trackCount: number;
}

export interface Track {
  readonly fundId: number;
  readonly dataset: CmaPeriodFile["dataset"];
  readonly name: string;
  readonly companyId: string;
  readonly companyName: string;
  readonly classification: string;
  readonly specialization: string;
  readonly subSpecialization: string;
  readonly inception: string | null;
  readonly reportPeriod: string;
  /** The open question that holds whether new members may join the track (`joining_open`), or null where the readings settle it. */
  readonly joiningOpen: string | null;
  /** The investment-tracks circular covers the track as far as the readings say: false where its fund is, or may be, of a kind it leaves out (`outside_circular`). */
  readonly inTracksCircular: boolean;
  readonly wrapperId: WrapperId | null;
  /** A self-directed (IRA) fund: the site's product for it, which has its own guide, cap and checks (lib/self-directed.ts); else null. */
  readonly selfDirected: SelfDirectedProduct | null;
}

/**
 * The regulator's product type (CAT-10 values) → the site's wrapper (data-schema §2). The two
 * datasets' classifications are read as written; this map is the site's reading of them (REG-17: a
 * kupat gemel lehashkaa, a study fund and the pension funds are all provident funds).
 */
export const classificationToWrapper: Record<string, WrapperId | null> = {
  "קופת גמל להשקעה": "kupat-gemel-lehashkaa",
  "קרנות השתלמות": "keren-hishtalmut",
  "תגמולים ואישית לפיצויים": "provident-for-annuity",
  "קופת גמל להשקעה - חסכון לילד": "child-savings-provident",
  "מרכזית לפיצויים": null,
  "מטרה אחרת": null,
  "קרנות חדשות": "pension-comprehensive",
  "קרנות כלליות": "pension-general",
};

export interface CmaData {
  readonly files: { readonly dataset: CmaPeriodFile["dataset"]; readonly period: string; readonly source: CmaPeriodFile["source"]; readonly checked: string }[];
  readonly companies: Company[];
  readonly tracks: Track[];
  /** The latest report period across datasets, as a value object for the page line. */
  readonly periodValue: SiteValue;
}


/**
 * The latest file of each dataset, as the site reads it: a track its company's own terms close to new members (`closed_to_joiners`) is
 * left out, as D51 leaves out tracks closed to joiners; the data keeps it.
 */
function latestCmaFiles(): Map<string, CmaPeriodFile> {
  const files = readDir("data/cma", cmaPeriodFile);
  const latest = new Map<string, CmaPeriodFile>();
  for (const f of files) {
    const prev = latest.get(f.dataset);
    if (!prev || prev.report_period < f.report_period) latest.set(f.dataset, f);
  }
  for (const [dataset, f] of latest) latest.set(dataset, openTracksOf(f));
  return latest;
}

/** A CMA file with only the tracks that take new members as far as the readings say (`takesNewMembers`, D51). */
export const openTracksOf = (f: CmaPeriodFile): CmaPeriodFile => ({ ...f, funds: f.funds.filter(takesNewMembers) });

/** The regulator's two fee averages of every track in the latest period, as the file holds them (value objects). */
export function loadCmaFees(): Map<number, { readonly balance: ValueObject; readonly deposit: ValueObject }> {
  const out = new Map<number, { readonly balance: ValueObject; readonly deposit: ValueObject }>();
  for (const f of latestCmaFiles().values()) for (const fund of f.funds) out.set(fund.fund_id, { balance: fund.fees.avg_annual_management_fee, deposit: fund.fees.avg_deposit_fee });
  return out;
}

/** Each track's two amounts for F-87 (data-schema 3.13 `holdings`), by fund id; a track of a file without them is absent. */
export function loadCmaHoldings(): Map<number, NonNullable<CmaPeriodFile["funds"][number]["holdings"]>> {
  const out = new Map<number, NonNullable<CmaPeriodFile["funds"][number]["holdings"]>>();
  for (const f of latestCmaFiles().values()) for (const fund of f.funds) if (fund.holdings) out.set(fund.fund_id, fund.holdings);
  return out;
}

/** Each track's two average annual yields (data-schema 3.13 `yields`), by fund id; a track of a file without them is absent. */
export function loadCmaYields(): Map<number, NonNullable<CmaPeriodFile["funds"][number]["yields"]>> {
  const out = new Map<number, NonNullable<CmaPeriodFile["funds"][number]["yields"]>>();
  for (const f of latestCmaFiles().values()) for (const fund of f.funds) if (fund.yields) out.set(fund.fund_id, fund.yields);
  return out;
}

/** The latest file of one dataset, as the site reads it (`latestCmaFiles`); undefined where the dataset has none. */
export const latestCmaFile = (dataset: CmaPeriodFile["dataset"]): CmaPeriodFile | undefined => latestCmaFiles().get(dataset);

/** The tracks of one CMA file, as the site reads them. */
export function cmaTracksOf(f: CmaPeriodFile): Track[] {
  return f.funds.map((fund) => {
    // the names as the site writes them: "S&P" where the file writes "S1;P" or "s&p" (lib/track-names.ts)
    const name = siteTrackName(defined(fund.names.cma[0], "fund.names.cma[0] is there").trim());
    const wrapperId = classificationToWrapper[fund.fund_classification.trim()] ?? null;
    return {
      fundId: fund.fund_id,
      dataset: f.dataset,
      name,
      companyId: fund.managing_corporation.legal_id,
      companyName: fund.managing_corporation.name.trim(),
      classification: fund.fund_classification.trim(),
      specialization: siteTrackName(fund.specialization.trim()),
      subSpecialization: siteTrackName(fund.sub_specialization.trim()),
      inception: fund.inception_date,
      reportPeriod: f.report_period,
      joiningOpen: joiningQuestion(fund),
      inTracksCircular: inTracksCircular(fund),
      wrapperId,
      selfDirected: selfDirectedProduct(wrapperId, name),
    };
  });
}

export function loadCma(): CmaData {
  const latest = latestCmaFiles();
  const tracks: Track[] = [...latest.values()].flatMap(cmaTracksOf);
  const byCompany = new Map<string, Company>();
  for (const t of tracks) {
    const c = byCompany.get(t.companyId) ?? { id: t.companyId, name: t.companyName, classifications: [], trackCount: 0 };
    if (!c.classifications.includes(t.classification)) c.classifications.push(t.classification);
    c.trackCount += 1;
    byCompany.set(t.companyId, c);
  }
  const companies = [...byCompany.values()].toSorted((a, b) => heCollator.compare(a.name, b.name));
  const newest = [...latest.values()].toSorted((a, b) => (a.report_period < b.report_period ? 1 : -1))[0]!;
  const t = today();
  const periodValue: SiteValue = {
    value: newest.report_period,
    unit: "text",
    source: newest.source,
    checked: newest.checked,
    effective_from: newest.report_period + "-01",
    effective_to: null,
    update_rule: "market",
    state: "sourced",
    stale: staleCma(newest.report_period, t),
    notes: "",
  };
  return {
    files: [...latest.values()].map((f) => ({ dataset: f.dataset, period: f.report_period, source: f.source, checked: f.checked })),
    companies,
    tracks,
    periodValue,
  };
}

// ---------------------------------------------------------------- glossary and terms

export interface ChecklistRow {
  readonly id: string;
  readonly name: string;
  readonly explanation: string;
}

/** data/dimensions/: the 26 checklist rows, in the order of the schema's `dimensionId` enum (docs/glossary.md section 2). */
export function loadChecklistRows(): ChecklistRow[] {
  const order: string[] = [...dimensionId.options];
  return readDir("data/dimensions", dimensionRecord)
    .sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
    .map((d) => ({ id: d.id, name: d.he, explanation: d.one_line }));
}

export interface TermSource {
  readonly title: string;
  readonly url: string;
  readonly checked: string;
  readonly strength: ValueObject["source"]["strength"];
}

export interface TermRow {
  readonly he: string;
  readonly explanation: string;
  readonly variants: string[];
  readonly ruleIds: string[];
  readonly source: TermSource | null;
  /** The places a reader meets the term (data-schema 3.11 `where`). */
  readonly where: string[];
  /** The guide pages (wrapper ids) the term belongs to. */
  readonly wrapperIds: string[];
  /** The exposure records the term belongs to. */
  readonly exposureIds: string[];
  /** The guides with no product record behind them (idea guides) the term belongs to. */
  readonly guideIds: string[];
}

/**
 * The glossary rows (docs/glossary.md section 1), read from data/terms/ (generated from research/glossary
 * by packages/pipeline/scripts/gen-terms.ts, which keeps the strongest source per spelling). Sorted with the
 * Hebrew heCollator.
 */
export function loadTerms(): TermRow[] {
  return readDir("data/terms", termRecord)
    .map((t) => ({
      he: t.he,
      explanation: t.meaning,
      variants: t.variants,
      ruleIds: t.rule_ids,
      source: { title: t.source.title, url: t.source.url, checked: t.source.checked, strength: t.source.strength },
      where: t.where,
      wrapperIds: t.wrapper_ids,
      exposureIds: t.exposure_ids ?? [],
      guideIds: t.guide_ids ?? [],
    }))
    .toSorted((a, b) => heCollator.compare(a.he, b.he));
}

/**
 * The glossary cards for some words, by word. A word with senses in several products (תחנת יציאה: a deposit's exit point, a child
 * savings track's switch date) takes its sense in `product`, else the first in glossary order. On a guide with no product record behind
 * it (an idea guide), the sense that names that `guide` comes first (מדד: an index, where a product's page means the CPI).
 */
export function termsFor(words: Iterable<string>, product: string, guide?: string): Record<string, TermRow> {
  const wanted = new Set(words);
  const own = (t: TermRow): number => (guide !== undefined && t.guideIds.includes(guide) ? 2 : 0) + Number(t.wrapperIds.includes(product));
  const out: Record<string, TermRow> = {};
  for (const t of loadTerms().filter((x) => wanted.has(x.he)).toSorted((a, b) => own(b) - own(a))) if (!out[t.he]) out[t.he] = t;
  return out;
}

export interface NotCoveredRow {
  readonly he: string;
  readonly explanation: string;
  readonly variants: string[];
  readonly ruleIds: string[];
  readonly source: TermSource | null;
}

/** docs/glossary.md section 3: the products the "not covered yet" page lists. */
export function loadNotCovered(): NotCoveredRow[] {
  const doc = readTextCached(join(root, "docs/glossary.md"));
  const section = doc.slice(doc.indexOf("## 3. Not covered yet"), doc.indexOf("## 4. Missing from the rule base"));
  return [...section.matchAll(/^\| \*\*(.+?)\*\* \| (.*?) \| (.*?) \| (.*) \|$/gm)].map((m) => {
    const cell = defined(m[4], "m[4] is there");
    const link = parseMdLink(cell);
    const ids = defined(cell.split(" · ")[0], "cell.split(\" · \")[0] is there").match(/^[A-Z0-9-]+(?:, [A-Z0-9-]+)*$/) ? defined(cell.split(" · ")[0], "cell.split(\" · \")[0] is there").split(", ") : [];
    const checked = cell.match(/\d{4}-\d{2}-\d{2}/)?.[0] ?? "";
    const strengthHe = cell.split(" · ").at(-1) ?? "";
    const strength = strengthHe.includes("ראשי") ? "primary" : strengthHe.includes("מוסדי") ? "institution" : "secondary";
    return {
      he: defined(m[1], "m[1] is there"),
      explanation: defined(m[2], "m[2] is there").trim(),
      variants: defined(m[3], "m[3] is there").trim() ? defined(m[3], "m[3] is there").split(" · ").map((v) => v.trim()) : [],
      ruleIds: ids,
      source: link ? { title: link.text, url: link.url, checked, strength } : null,
    };
  });
}

/**
 * docs/method.md: per formula, the math a calculation's working is drawn from (lib/working.ts), in order: each line of math its entry's
 * own paragraph writes ($`…`$, GitHub's inline math), then each line of math anywhere in the document marked as one of its working lines
 * (`<!-- working: F-91 -->` right before it, which GitHub shows as nothing), such as a line F-91 draws in the list under it.
 */
export function loadFormulaTex(): Record<string, string[]> {
  const doc = readTextCached(join(root, "docs/method.md"));
  const out: Record<string, string[]> = {};
  for (const m of doc.matchAll(/^\*\*(F-\d{2,3}) .*$/gm)) {
    const tex = [...m[0].matchAll(/\$`([^`]+)`\$/g)].map((x) => defined(x[1], "x[1] is there"));
    if (tex.length) out[defined(m[1], "m[1] is there")] = tex;
  }
  for (const [, id, math] of doc.matchAll(WORKING_MARK)) if (id !== undefined && id !== "" && math !== undefined && math !== "") (out[id] ??= []).push(math);
  return out;
}

/** A line of math in docs/method.md marked as a formula's working line, wherever it stands: the formula's id and the math. */
export const WORKING_MARK = /<!-- working: (F-\d{2,3}) -->\s*\$`([^`]+)`\$/g;

/** The Hebrew name of each source host (`data/sources/publishers.json`): a data file names its company in English ("Bank Leumi le-Israel B.M."), and the sheet's source line shows the Hebrew one. */
export function loadPublishersHe(): Record<string, string> {
  const rows = readJsonCached(join(root, "data/sources/publishers.json")) as Record<string, { readonly publisher_he?: string }>;
  return Object.fromEntries(Object.entries(rows).flatMap(([host, r]) => (r.publisher_he !== undefined && r.publisher_he !== "" ? [[host, r.publisher_he]] : [])));
}

/** What a question sheet knows about an open question, by its code (`TX2 OQ6`): its status and its Hebrew lines. */
export type OpenQuestionView = { readonly status: "open" | "narrowed"; readonly title_he?: string; readonly blocks_he?: string; readonly meanwhile_he?: string };

/**
 * data/open-questions.json (data-schema 3.15) for every page's sheets, through the root loader: every question, each with its status
 * (a question answered in part says so, Hebrew lines or not) and the Hebrew lines it has. An answered question is deleted from the rule
 * base, so none is closed.
 */
export function loadOpenQuestions(): Record<string, OpenQuestionView> {
  const out: Record<string, OpenQuestionView> = {};
  for (const q of readParsedCached(join(root, "data/open-questions.json"), openQuestionsFile)) {
    out[q.id] = { status: q.status, ...(q.title_he !== undefined && q.title_he !== "" ? { title_he: q.title_he } : {}), ...(q.blocks_he !== undefined && q.blocks_he !== "" ? { blocks_he: q.blocks_he } : {}), ...(q.meanwhile_he !== undefined && q.meanwhile_he !== "" ? { meanwhile_he: q.meanwhile_he } : {}) };
  }
  return out;
}

/** Which card on /parameters each id answers to: `P-01` to itself, and an `A-01` that a card holds as an input key to that card. Only
 * the cards the page shows (a parameter a live page reads, lib/parameter-pages.ts): any other id stays plain text, never a link to
 * a card that is not there. */
export function loadParameterAnchors(): Record<string, string> {
  const out: Record<string, string> = {};
  const scan = (node: unknown, card: string): void => {
    if (Array.isArray(node)) node.forEach((n) => scan(n, card));
    else if (node && typeof node === "object")
      for (const [k, v] of Object.entries(node)) {
        if (/^A-\d+$/.test(k)) out[k] ??= card;
        scan(v, card);
      }
  };
  const cards = loadParameters()
    .filter((p) => isShownParameter(p.method_id))
    .toSorted((a, b) => a.method_id.localeCompare(b.method_id));
  for (const p of cards) out[p.method_id] = p.method_id;
  for (const p of cards) scan(p, p.method_id);
  return out;
}

// ---------------------------------------------------------------- P-09 pinned rules

export interface PinnedRules {
  readonly rows: { readonly ids: string[]; readonly question_he: string; readonly answer_he?: string }[];
  /** The "הידעת?" block of the rules page: a sentence per rule, its figures in {ID:figure} slots, most interesting first. */
  readonly facts: { readonly id: string; readonly text_he: string }[];
  /** Wrapper id → two or three rule ids for its guide page's "worth knowing" block. */
  readonly guide_blocks: Record<string, string[]>;
  readonly rationale_he?: string;
}

/** data/parameters/home-guide-door.json (P-10): the guide pages the first page's guide door names, as id and name, in order. */
export function loadHomeGuideDoor(): { readonly id: string; readonly name: string }[] {
  const ids = (readJsonCached(join(root, "data/parameters/home-guide-door.json")) as { readonly wrappers: string[] }).wrappers;
  const names = new Map<string, string>(loadProducts().map((w) => [w.id, defined(w.names.he[0], "w.names.he[0] is there")]));
  return ids.filter((id) => names.has(id)).map((id) => ({ id, name: defined(names.get(id), "names.get(id) is there") }));
}

/** data/abroad/<id>.json (D114): how a product like the guide's works in other countries, or null where the guide has no such note. */
export function loadAbroad(id: string): AbroadRecord | null {
  const file = join(root, "data/abroad", `${id}.json`);
  return existsSync(file) ? readParsedCached(file, abroadRecord) : null;
}

/** data/parameters/pinned-rules.json (P-09): the questions at the top of the rules page and the facts per guide page. A site judgement, not a rule. */
export function loadPinnedRules(): PinnedRules {
  return readJsonCached(join(root, "data/parameters/pinned-rules.json")) as PinnedRules;
}

/** The site and data ids the export file carries (the transfer page's loader): the run date, and the regulator's period and newest check. */
export function exportSiteInfo(): { readonly version: string; readonly data: string } {
  const t = today();
  const cma = loadCma();
  const checked = cma.files.map((f) => f.checked).toSorted().at(-1) ?? t;
  return { version: `r3-${t}`, data: `cma-${String(cma.periodValue.value)}@${checked}` };
}

/** A link written in an il-finance reference under a rule's heading, found by its link text or address. */
export function refLink(file: string, heading: string, match: RegExp): RefLink | null {
  const path = join(root, ".claude/skills/il-finance/references", file);
  if (!existsSync(path)) return null;
  const doc = readTextCached(path);
  const start = doc.indexOf(`### ${heading}`);
  if (start < 0) return null;
  const end = doc.indexOf("\n### ", start + 5);
  const section = doc.slice(start, end < 0 ? undefined : end);
  for (const m of section.matchAll(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g)) if (match.test(defined(m[1], "m[1] is there")) || match.test(defined(m[2], "m[2] is there"))) return { href: sourceHref({ url: defined(m[2], "m[2] is there") }), title: defined(m[1], "m[1] is there"), ruleId: defined(heading.split(" ")[0], "heading.split(\" \")[0] is there") };
  return null;
}

/** Every rule id a record cites under any of `keys`, at any depth. */
export function collectRuleIds(node: unknown, keys: readonly string[] = ["rule_ids"], out = new Set<string>()): Set<string> {
  if (Array.isArray(node)) node.forEach((n) => collectRuleIds(n, keys, out));
  else if (node && typeof node === "object") {
    for (const [k, v] of Object.entries(node)) {
      if (keys.includes(k) && Array.isArray(v)) v.forEach((id) => typeof id === "string" && out.add(id));
      else collectRuleIds(v, keys, out);
    }
  }
  return out;
}
