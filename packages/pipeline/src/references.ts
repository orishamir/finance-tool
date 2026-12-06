// Reads the IDs the validator cross-checks against: rule and open-question IDs from il-finance,
// formula IDs from docs/method.md, and the PDFs the document library filed. Only headings and numbering are read; rules are not interpreted.
import { defined } from "@finance-tool/schema";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** One `### <ID>` block of a rule base file, plus the file's `[ref]: url` definitions (data-schema §3.1 `sources`). */
export interface RuleBlock {
  readonly file: string;
  readonly body: string;
  /** Reference-style link definitions of the file, lower-cased name to URL. */
  readonly defs: Readonly<Record<string, string>>;
}

export interface RuleBaseIds {
  readonly rules: ReadonlySet<string>;
  /** The markdown block of every rule, for the `sources` checks of the validator; absent in hand-built contexts. */
  readonly blocks?: ReadonlyMap<string, RuleBlock>;
  /** Open questions as `<PREFIX>-OQ<n>`, e.g. `TXK-OQ3` (data-schema §3.3). */
  readonly openQuestions: ReadonlySet<string>;
  /** Every numbered item of the open-question sections, under the file's own prefix, for data/open-questions.json; absent in hand-built contexts. */
  readonly questions?: readonly OpenQuestionItem[];
}

/** One numbered item of a file's "## Open questions" section, as the site names it (`TX2 OQ6`, the prefix from the README's file table). */
export interface OpenQuestionItem {
  readonly id: string;
  readonly file: string;
  /**
   * The item starts struck (`~~…`): an answered question kept in the old way. An answered question is deleted once its answer is in a
   * rule, so the validator fails a struck item and the generator refuses to run.
   */
  readonly struck: boolean;
}

/**
 * The open questions of the rule base, in file order: `N. ` items of each file's "## Open questions" section, the prefix from
 * the README's `| \`file.md\` | PFX |` table (a file the table does not name is skipped). Every item is open or narrowed (the
 * markdown does not say which); an answered one is deleted, and its number is never used again.
 */
export function readOpenQuestionItems(referencesDir: string): readonly OpenQuestionItem[] {
  const prefixOf = readQuestionPrefixes(referencesDir);
  const out: OpenQuestionItem[] = [];
  for (const file of readdirSync(referencesDir).filter((f) => f.endsWith(".md")).toSorted()) {
    const prefix = prefixOf.get(file);
    if (prefix === undefined || prefix === "") continue;
    const text = readFileSync(join(referencesDir, file), "utf8");
    const oqStart = text.search(/^## Open questions/m);
    if (oqStart < 0) continue;
    const section = defined(text.slice(oqStart).split(/^## (?!Open questions)/m)[0], "split gives a first piece");
    for (const m of section.matchAll(/^(\d+)\. (.*)$/gm)) out.push({ id: `${prefix} OQ${String(m[1])}`, file, struck: defined(m[2], "the pattern has a group 2 that takes part in every match").trimStart().startsWith("~~") });
  }
  return out;
}

/** The README's file table: rule-base file name to its open-question prefix (`tax-general.md` to `TXG`). */
export function readQuestionPrefixes(referencesDir: string): ReadonlyMap<string, string> {
  const prefixOf = new Map<string, string>();
  for (const m of readFileSync(join(referencesDir, "README.md"), "utf8").matchAll(/^\| `([a-z0-9-]+\.md)` \| ([A-Z0-9]+) \|/gm)) prefixOf.set(defined(m[1], "the pattern has a group 1 that takes part in every match"), defined(m[2], "the pattern has a group 2 that takes part in every match"));
  return prefixOf;
}

/**
 * The question codes a text names, as `TXI OQ19`: `TXI OQ19` or `TXI-OQ19`, and the numbers that continue a list after it
 * (`GOV OQ2, OQ8`, `TXA OQ12 to OQ14`).
 */
export function questionCodesIn(text: string): readonly string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/\b([A-Z][A-Z0-9]*)[ -]OQ ?(\d+)\b((?:(?:,| and|, and| to) OQ ?\d+\b)*)/g)) {
    out.push(`${String(m[1])} OQ${String(m[2])}`);
    for (const n of defined(m[3], "the pattern has a group 3 that takes part in every match").matchAll(/OQ ?(\d+)/g)) out.push(`${String(m[1])} OQ${String(n[1])}`);
  }
  return out;
}

/**
 * The questions a rule-base file names in words, as `TXI OQ19`: "open question 7" is the file's own; "TXA open question 3",
 * "`tax-general.md` open question 13" and "open question 9 of `mutual-funds-and-money-market-funds.md`" another file's; a list
 * ("open questions 9 and 10", "open questions 1, 7") names each. A "domain question" or "domain-landscape open question" is the
 * landscape report's numbering, not the base's.
 */
export function questionWordsIn(text: string, ownPrefix: string, prefixOf: ReadonlyMap<string, string>): readonly string[] {
  return questionWordsAt(text, ownPrefix, prefixOf).map((q) => q.id);
}

/** `questionWordsIn`, each code with where its words start in the text. */
export function questionWordsAt(text: string, ownPrefix: string, prefixOf: ReadonlyMap<string, string>): readonly { readonly at: number; readonly id: string }[] {
  const prefixes = new Set(prefixOf.values());
  const out: { readonly at: number; readonly id: string }[] = [];
  const re = /(?:`([a-z0-9-]+\.md)`\s+|\b([A-Z][A-Z0-9]{1,4}) )?(?<!domain |domain-landscape |report )\b[Oo]pen questions? (\d{1,3})\b(?!-)((?:(?:, | and |, and | or )\d{1,3}\b(?!-))*)(?: of `([a-z0-9-]+\.md)`)?/g;
  for (const m of text.matchAll(re)) {
    const named = m[5] ?? m[1];
    const prefix = named !== undefined && named !== "" ? prefixOf.get(named) : m[2] !== undefined && m[2] !== "" && prefixes.has(m[2]) ? m[2] : ownPrefix;
    if (prefix === undefined || prefix === "") continue;
    for (const n of `${String(m[3])}${String(m[4])}`.matchAll(/\d+/g)) out.push({ at: m.index, id: `${prefix} OQ${n[0]}` });
  }
  return out;
}

export function readRuleBaseIds(referencesDir: string): RuleBaseIds {
  const rules = new Set<string>();
  const openQuestions = new Set<string>();
  const blocks = new Map<string, RuleBlock>();
  for (const file of readdirSync(referencesDir).filter((f) => f.endsWith(".md"))) {
    const text = readFileSync(join(referencesDir, file), "utf8");
    const defs = readLinkDefinitions(text);
    for (const m of text.matchAll(/^### ([A-Z0-9]+(?:-[A-Z0-9]+)+)\b[^\n]*\n([\s\S]*?)(?=^### |^## |(?![\s\S]))/gm)) {
      blocks.set(defined(m[1], "the pattern has a group 1 that takes part in every match"), { file, body: defined(m[2], "the pattern has a group 2 that takes part in every match"), defs });
    }
    const ids = [...text.matchAll(/^### ([A-Z0-9]+(?:-[A-Z0-9]+)+)\b/gm)].map((m) => defined(m[1], "the pattern has a group 1 that takes part in every match"));
    ids.forEach((id) => rules.add(id));
    const prefixes = new Set(ids.map((id) => defined(id.split("-")[0], "split gives a first piece")));
    const oqStart = text.search(/^## Open questions/m);
    if (oqStart < 0) continue;
    const oqSection = defined(text.slice(oqStart).split(/^## (?!Open questions)/m)[0], "split gives a first piece");
    for (const m of oqSection.matchAll(/^(\d+)\. /gm)) {
      prefixes.forEach((p) => openQuestions.add(`${p}-OQ${String(m[1])}`));
    }
  }
  return { rules, openQuestions, blocks, questions: readOpenQuestionItems(referencesDir) };
}

export function readFormulaIds(methodPath: string): ReadonlySet<string> {
  const text = readFileSync(methodPath, "utf8");
  return new Set([...text.matchAll(/\*\*(F-\d{2,3})\b/g)].map((m) => defined(m[1], "the pattern has a group 1 that takes part in every match")));
}

/** `[ref]: url` lines of a markdown file (the switching file uses them), keyed by lower-cased name. */
export function readLinkDefinitions(text: string): Readonly<Record<string, string>> {
  const defs: Record<string, string> = {};
  for (const m of text.matchAll(/^\[([A-Za-z0-9_-]+)\]:\s*<?(\S+?)>?\s*$/gm)) defs[defined(m[1], "the pattern has a group 1 that takes part in every match").toLowerCase()] = defined(m[2], "the pattern has a group 2 that takes part in every match");
  return defs;
}

/** The text a rule's `sources[].url` must come from: its block and the definitions of the file. */
export function blockUrlText(block: RuleBlock): string {
  return `${block.body}\n${Object.values(block.defs).join("\n")}`;
}

/**
 * Is `url` in the block verbatim, but for the number of its `#page=`? One link of a block may cite passages on several pages; the
 * extraction gives each passage's source the link's address opened at that passage's own page (`…pdf#page=9` from a link written
 * `…pdf#page=8`), since the site opens a PDF at its address's `#page=`. Any other difference is an address the block does not hold.
 */
export function urlInBlock(url: string, block: RuleBlock): boolean {
  const text = blockUrlText(block);
  if (text.includes(url)) return true;
  const m = /#page=\d+/.exec(url);
  if (!m) return false;
  const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`${escape(url.slice(0, m.index))}#page=\\d+${escape(url.slice(m.index + m[0].length))}`).test(text);
}

/** The page count of every filed PDF by its address, from the library's index; a document's newest row wins. */
export function readFilePages(indexPath: string): ReadonlyMap<string, number> {
  const pages = new Map<string, number>();
  if (!existsSync(indexPath)) return pages;
  for (const line of readFileSync(indexPath, "utf8").split("\n")) {
    if (!line.trim()) continue;
    const d = JSON.parse(line) as { readonly url?: string; readonly ext?: string; readonly pages?: number; readonly superseded_by?: string };
    if (d.url === undefined || d.url === "" || d.ext !== ".pdf" || d.pages === undefined || d.pages === 0 || Number.isNaN(d.pages)) continue;
    const key = d.url.replace(/#.*$/, "");
    if (d.superseded_by === undefined || d.superseded_by === "" || !pages.has(key)) pages.set(key, d.pages);
  }
  return pages;
}
