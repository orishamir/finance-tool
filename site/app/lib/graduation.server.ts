// How far each tier-2 instrument is from full coverage (release 5, flow 37, design-spec 25). Read at build from the
// "Graduation status" sections of the rule base's tier-2 files (.claude/skills/il-finance/references/) and from method
// G-24's open questions (`tier2Table` below); never typed by hand. The `data/instruments/tier2/` files the
// design spec proposes do not exist, so a closure is a struck-through item with "closed <date>" in a status section, and
// an instrument with none says so. A closure names the rules that answered it, never a question: an answered question is
// deleted from the rule base. Server-only.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { loadNotCovered, loadRules, root, type NotCoveredRow } from "./data.server";
import { parseMdLink } from "./md-link";
import { readTextCached } from "./read-cache.server";
import { defined } from "@finance-tool/schema";

/** The nine tier-2 instruments (product D2) with the glossary row that names each; the open questions are method G-24's (`checkTier2Table`). */
export const tier2Table: readonly { readonly id: string; readonly he: string; readonly questions: string[] }[] = [
  { id: "savings-policies", he: "פוליסת חיסכון", questions: ["TXA OQ1"] },
  { id: "executive-insurance", he: "ביטוח מנהלים", questions: ["TXA OQ6"] },
  { id: "structured-deposits", he: "פיקדון מובנה", questions: ["TX2 OQ5"] },
  { id: "corporate-bonds", he: 'אג"ח קונצרניות', questions: ["TX2 OQ6"] },
  { id: "managed-portfolios", he: "ניהול תיקי השקעות", questions: ["MGD OQ2"] },
  { id: "foreign-currency-deposits", he: "פיקדון במטבע חוץ", questions: ["TX2 OQ2"] },
  { id: "reits", he: "קרן להשקעות במקרקעין", questions: ["TX2 OQ8"] },
  { id: "gold-via-funds", he: "השקעה בזהב דרך קרנות סל", questions: ["TX2 OQ10"] },
  { id: "amendment-190-deposits", he: "תיקון 190", questions: ["TXA OQ14"] },
];

/** Fails the build when an instrument of `tier2Table` has no row in docs/glossary.md section 3, or names a question method G-24 does not. */
function checkTier2Table(): void {
  const rows = new Set(loadNotCovered().map((r) => r.he));
  const g24 = readTextCached(join(root, "docs/method.md")).split("\n").find((l) => l.startsWith("| G-24 |")) ?? "";
  for (const t of tier2Table) {
    if (!rows.has(t.he)) throw new Error(`tier-2 table: docs/glossary.md section 3 has no row "${t.he}" for tier-2 instrument ${t.id}`);
    for (const q of t.questions) if (!g24.includes(q)) throw new Error(`tier-2 table: method G-24 does not name ${q} (tier-2 instrument ${t.id})`);
  }
}

export interface GraduationOpen {
  readonly code: string;
  readonly narrowedOn?: string;
  readonly narrowedBy?: string;
  /** An institution's statement is the only answer: it computes labelled (D23) but never closes a tax question (D2). */
  readonly institutionAnswer?: { readonly ruleId: string };
}

/** A question of the status section that has its answer: the rules that answered it, and the date. The page names it in words from `closureTopics` (copy.ts), by its card and its rules joined with a space. */
export interface GraduationClosed {
  readonly closedOn?: string;
  readonly ruleIds: string[];
}

export interface GraduationStatusView {
  readonly id: string;
  readonly name: string;
  readonly status: "blocked" | "remaining" | "graduated";
  readonly open: GraduationOpen[];
  readonly closed: readonly GraduationClosed[];
  readonly remaining?: readonly ("record" | "formula")[];
  readonly graduatedOn?: string;
  readonly guideHref?: string;
}

const REFS = ".claude/skills/il-finance/references";

/** Per instrument: the il-finance file and the block of its status section (a bold lead-in). */
const sources: Record<string, { readonly file: string; readonly block: RegExp | null }> = {
  "savings-policies": { file: "savings-policies-and-executive-insurance.md", block: /^\*\*Savings policy\*\*/ },
  "executive-insurance": { file: "savings-policies-and-executive-insurance.md", block: /^\*\*Executive insurance\*\*/ },
  "structured-deposits": { file: "fx-and-structured-deposits.md", block: /^- \*\*Structured deposits\*\*/ },
  "foreign-currency-deposits": { file: "fx-and-structured-deposits.md", block: /^- \*\*FX deposits/ },
  "corporate-bonds": { file: "corporate-bonds.md", block: null },
  "managed-portfolios": { file: "managed-and-robo-portfolios.md", block: null },
  reits: { file: "reits-and-gold-funds.md", block: /^- \*\*Israeli REIT shares/ },
  "gold-via-funds": { file: "reits-and-gold-funds.md", block: /^- \*\*Israeli gold funds/ },
  // without it the Amendment 190 closures (ruling 6849/15, TXA-30; circular 2/2013, TXA-19) never reached the page
  "amendment-190-deposits": { file: "tax-insurance-and-amendment-190.md", block: /^- \*\*Amendment 190 deposits/ },
};

/** Where an institution's statement is the only answer to a blocking question (r5-tier2.md, D23; a REIT's TX2-21 answers TX2 OQ7, which G-24 no longer lists as blocking, so it is not a blocker line): checked against the rule record at build.
 * Empty: TXA OQ1's base is now answered by the law (TXA-28, general; tax-bases research), and its remaining rate question has no insurer answer. */
const institutionAnswers: readonly { readonly instrument: string; readonly code: string; readonly ruleId: string }[] = [];

function statusSection(file: string): string[] {
  const path = join(root, REFS, file);
  if (!existsSync(path)) return [];
  const lines = readTextCached(path).split("\n");
  const start = lines.findIndex((l) => /^## Graduation status/.test(l));
  if (start < 0) return [];
  const end = lines.findIndex((l, i) => i > start && /^## /.test(l));
  return lines.slice(start + 1, end < 0 ? undefined : end);
}

/** The lines of one instrument's block: from its lead-in to the next lead-in of the same level (or the section's end). */
function blockLines(section: string[], lead: RegExp | null): string[] {
  if (!lead) return section;
  const start = section.findIndex((l) => lead.test(l));
  if (start < 0) return [];
  const bullet = defined(section[start], "section[start] is there").startsWith("- ");
  const next = section.findIndex((l, i) => i > start && (bullet ? /^- \*\*/.test(l) : /^\*\*[^*]+\*\*\s*$/.test(l)));
  return section.slice(start, next < 0 ? undefined : next);
}

const ruleIdsIn = (text: string): string[] => [...new Set(text.match(/\b[A-Z]{2,4}\d?-\d{2}\b/g) ?? [])];

function closuresOf(lines: string[]): readonly GraduationClosed[] {
  const out: GraduationClosed[] = [];
  for (const line of lines) {
    for (const m of line.matchAll(/~~([^~]+)~~([^\n]*)/g)) {
      const rest = defined(m[2], "m[2] is there");
      const date = /[Cc]losed[^\d]{0,12}(\d{4}-\d{2}-\d{2})/.exec(rest)?.[1];
      if (!/closed/i.test(rest) && (date === undefined || date === "")) continue;
      // the struck text itself is the rule base's English note, never shown ("tax treatment in `tax-tier2-other.md`…"
      // reached the page); the closure is the rules that answered it
      out.push({ ...(date !== undefined && date !== "" ? { closedOn: date } : {}), ruleIds: ruleIdsIn(rest) });
    }
  }
  return out;
}

/** "TXA open question 1 ... narrowed ... (TXA-28)": a blocking question the status text says was narrowed, with the date and the rule. */
function narrowing(code: string, lines: string[]): { readonly on?: string; readonly by?: string } {
  const [pre, oq] = code.split(" OQ");
  const re = new RegExp(`${String(pre)} (?:open question|OQ) ?${String(oq)}\\b`, "i");
  const text = lines.join("\n");
  for (const para of text.split(/\n(?=\s*[-*]|\*\d{4})/)) {
    if (!re.test(para) || !/narrowed/i.test(para)) continue;
    const date = /(\d{4}-\d{2}-\d{2})/.exec(para)?.[1];
    return { ...(date !== undefined && date !== "" ? { on: date } : {}), by: ruleIdsIn(para).find((r) => /^TXA-28|^TX2-20|^[A-Z0-9]+-\d{2}$/.test(r)) };
  }
  return {};
}

let cache: readonly GraduationStatusView[] | null = null;

export function graduationStatuses(): readonly GraduationStatusView[] {
  if (cache) return cache;
  checkTier2Table();
  const rules = loadRules();
  const out = tier2Table.map((t): GraduationStatusView => {
    const src = sources[t.id];
    const lines = src ? blockLines(statusSection(src.file), src.block) : [];
    const closed = src ? closuresOf(lines) : [];
    const open: GraduationOpen[] = t.questions.map((q) => {
      const n = narrowing(q, lines);
      const inst = institutionAnswers.find((a) => a.instrument === t.id && a.code === q);
      const ok = inst && rules[inst.ruleId]?.strength === "institution";
      return { code: q, ...(n.on !== undefined && n.on !== "" ? { narrowedOn: n.on } : {}), ...(n.by !== undefined && n.by !== "" ? { narrowedBy: n.by } : {}), ...(ok === true ? { institutionAnswer: { ruleId: inst.ruleId } } : {}) };
    });
    return { id: t.id, name: t.he, status: open.length > 0 ? "blocked" : "remaining", open, closed, ...(open.length === 0 ? { remaining: ["record" as const] } : {}) };
  });
  return (cache = out);
}

/** Every rule id the status cards cite, so the page can open their rule cards. */
export function graduationRuleIds(list: readonly GraduationStatusView[]): string[] {
  return [...new Set(list.flatMap((s) => [...s.closed.flatMap((c) => c.ruleIds), ...s.open.flatMap((o) => [o.narrowedBy, o.institutionAnswer?.ruleId].filter((x): x is string => Boolean(x)))]))];
}

/**
 * The cards of the "not covered yet" page: one per tier-2 kind of holding (product D2, `tier2Table`), each with its
 * glossary row from docs/glossary.md section 3 joined by name. The list comes from what the site lacks, never from the
 * glossary section: its other rows (fees, roles, labels, events of those holdings) stay terms, and a term the site
 * explains on a covered page never lands here. Throws when a kind has
 * no row, so a renamed row fails the build instead of dropping a card.
 */
export function notCoveredCards(list: readonly GraduationStatusView[] = graduationStatuses()): readonly { readonly status: GraduationStatusView; readonly row: NotCoveredRow }[] {
  const rows = new Map(loadNotCovered().map((r) => [r.he, r]));
  const whole = notCoveredSources();
  return list.map((status) => {
    const row = rows.get(status.name);
    if (!row) throw new Error(`not-covered: docs/glossary.md section 3 has no row "${status.name}" for tier-2 kind ${status.id}`);
    // the glossary parser cuts a url at the first ")": take the whole address from the balanced reader
    const w = whole.get(row.he);
    return { status, row: row.source && w ? { ...row, source: { ...row.source, title: w.title, url: w.url } } : row };
  });
}

/**
 * The source link of each row of docs/glossary.md section 3, by the row's Hebrew name, read with balanced
 * parentheses. `loadNotCovered` (data.server.ts) still cuts a url at its first ")"; the page prefers this.
 */
export function notCoveredSources(): ReadonlyMap<string, { readonly title: string; readonly url: string }> {
  const doc = readTextCached(join(root, "docs/glossary.md"));
  const section = doc.slice(doc.indexOf("## 3. Not covered yet"), doc.indexOf("## 4. Missing from the rule base"));
  const out = new Map<string, { readonly title: string; readonly url: string }>();
  for (const m of section.matchAll(/^\| \*\*(.+?)\*\* \| (.*?) \| (.*?) \| (.*) \|$/gm)) {
    const link = parseMdLink(defined(m[4], "m[4] is there"));
    if (link) out.set(defined(m[1], "m[1] is there"), { title: link.text, url: link.url });
  }
  return out;
}
