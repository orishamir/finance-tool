// Who a rule applies to (D30, 8dd1f013:research/specs/2026-10-25-rules-scope/spec.md §1 and §3), shared by the validator and the site so
// both read the same lists: the scope words, the source kinds a general rule may be cited from first, the records the rule base
// keeps that are not rules (left where they are for now), and the index pages that are an index provider's own context (D31).
import { z } from "zod";
import { parseUrl } from "./edge.ts";

/** `general`: a law, regulation, regulator or exchange rule says it; `institution`: one named company's own term; `unsettled`: reads like a general rule, but only company documents (or the press) support it. */
export const ruleScope = z.enum(["general", "institution", "unsettled"]);
export type RuleScope = z.infer<typeof ruleScope>;

/** A company's name as the site shows it: no note in brackets beside it; a note goes in the text. */
export const companyName = z.string().min(1).regex(/^[^()]*$/, "a company's name carries no note in brackets");

/** A company a scope names: its id in `data/sources/institutions.json` and the Hebrew name the site shows. */
export const scopeInstitution = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name_he: companyName,
});
export type ScopeInstitution = z.infer<typeof scopeInstitution>;

/**
 * The first source of a `general` rule is one of these kinds (spec §3: law, regulation, circular, regulator page, exchange rule,
 * dataset; an official PDF is a regulator's or ministry's own file). Never `institution_doc`, and never a source whose strength is
 * `institution`.
 */
export const generalSourceKinds: ReadonlySet<string> = new Set(["law", "regulation", "circular", "regulator_page", "official_pdf", "exchange_rules", "dataset"]);

/**
 * Records the rule base keeps that are not rules (8dd1f013:research/knowledge/2026-10-25-scope/requests.md §4, a judgement call: listed,
 * not moved). Each entry that is not general names every file
 * that cites it today: a data file whose `rule_ids` hold it (the validator checks every file under data/ but
 * data/rules and data/sources) and a site source file that quotes it (the site test `site/app/lib/scope.test.ts` checks every file
 * under site/app). A use in a file the entry does not name fails, and so does a named file that is gone or no longer cites it: the
 * lists only shrink. A general one may stand anywhere (D30), so its `files` stay empty. Each still carries its scope, and its card
 * says it. Never listed in a company's section ("מה כתוב במסמכים של …"): a not-rule is not shown as a company's term; it is listed
 * on /companies under "לא נכלל ככלל". The list only shrinks as each one moves to `data/` or the open questions.
 */
export const notRules: Readonly<Record<string, { readonly why: string; readonly files: readonly string[] }>> = {
  "IRA-28": { why: "a regulator's announcement of an event at one company (Slice)", files: ["data/dimensions/protection.json", "data/dimensions/regulator.json", "data/instruments/wrappers/ira-hishtalmut.json", "data/instruments/wrappers/ira-provident.json", "site/app/content/guide/ira-hishtalmut.tsx", "site/app/content/guide/ira-provident.tsx"] },
  "MF-61": { why: "the exchange's press release about its own indices", files: ["site/app/content/guide/limited-bond-fund.tsx"] },
  "MKT-01": { why: "a series (J.P. Morgan's past-return slide; S&P's data, not shown on the site since 2026-11-07, D82)", files: [] },
  "PEN-46": { why: "a per-fund series", files: [] },
  "PF-41": { why: "a per-fund series", files: [] },
  "MF-18": { why: "a series (the Securities Authority's yearly averages)", files: [] },
  "CS-20": { why: "a share (tracks chosen by parents)", files: [] },
  "CS-22": { why: "market shares", files: [] },
  "CS-08": { why: "figures (the rule part is general)", files: [] },
  "SW-53": { why: "two brokers' tariffs (belong in data/fees)", files: ["data/dimensions/fee-custody.json", "data/dimensions/fee-exit.json", "site/app/lib/rule-shelves.ts"] },
  "TXS-26": { why: "a tax-track field of named funds", files: [] },
  "TXS-27": { why: "a tax-track field of named funds", files: [] },
  "IRA-03": { why: "a count", files: [] },
  "IRA-17": { why: "a range of fee averages", files: [] },
  "ETF-32": { why: "a list", files: [] },
  "ETF-50": { why: "a count", files: [] },
  "BRK-32": { why: "TASE's member register", files: [] },
  "TXS-24": { why: "a count over Maya's export", files: [] },
  "CAT-42": { why: "Maya's counts and download steps", files: [] },
  "MF-52": { why: "a count", files: [] },
  "REG-03": { why: "a list (the Bank of Israel's banking corporations)", files: [] },
  "REG-14": { why: "a list (TASE's members)", files: ["data/dimensions/regulator.json", "site/app/content/guide/brokerage-account.tsx"] },
  "MGD-23": { why: "a count", files: [] },
  "ETF-17": { why: "the Securities Authority's own count", files: [] },
  "ETF-18": { why: "the Securities Authority's own count", files: [] },
  "ETF-26": { why: "the Securities Authority's own count", files: [] },
  "MF-55": { why: "website terms (the Securities Authority's)", files: ["data/dimensions/regulator.json"] },
  "CAT-43": { why: "website terms (TASE's)", files: ["data/dimensions/regulator.json"] },
  "GOV-19": { why: "where official yields are published", files: [] },
  "PF-39": { why: "website terms paragraph", files: [] },
  "TXS-22": { why: "a summary", files: [] },
  "TXK-12": { why: "a summary", files: [] },
  "BANK-23": { why: "\"no rule exists\" record", files: [] },
  "BANK-27": { why: "\"no rule exists\" record", files: [] },
  "IRA-10": { why: "\"no rule exists\" record", files: [] },
  "SW-19": { why: "\"no rule exists\" record", files: [] },
  "SW-34": { why: "\"no rule exists\" record", files: ["data/dimensions/fee-custody.json", "data/dimensions/fee-exit.json", "data/instruments/wrappers/brokerage-account.json", "site/app/lib/rule-shelves.ts"] },
  "SW-37": { why: "\"no rule exists\" record", files: ["data/dimensions/foreign-withholding-domicile.json", "data/dimensions/protection.json", "data/dimensions/transfer-switch-process.json"] },
};

/** Whether a not-rule may stand in this product-context file (a repo path, "data/instruments/wrappers/x.json"). */
export const notRuleAllowedIn = (id: string, file: string): boolean => Object.hasOwn(notRules, id) && notRules[id]?.files.includes(file) === true;

/**
 * An index page is the index provider's own context (D31; requests.md §5: "ETF-37 to ETF-40 may stay on index-sp500"): the
 * provider's rulebook about its own index may be cited there. Exposure id → the records it may cite, by name (not every record of the provider),
 * each the provider's own (the validator checks the record names only that provider).
 */
export const ownContextExposures: Readonly<Record<string, readonly string[]>> = {
  "index-sp500": ["ETF-37", "ETF-38", "ETF-39", "ETF-40"],
  // the facts the opening line states (the companies counted, the countries), each from its provider's methodology or factsheet
  "index-nasdaq100": ["ETF-46"],
  "index-msci-world": ["ETF-48"],
  "index-msci-acwi": ["ETF-48"],
};

/**
 * The records that are not general which a guide may cite, by name, each under its company's name: a company's own documents where no
 * law or regulator lists the funds or their fees the guide is about, and an index provider's own rules about its own index (D31), where
 * the guide says what that index is, and an exchange's own statistics about its own market (what was raised and traded on it), where the
 * guide says how that market works, and a rating company's own definition of its rating scale, where the guide says what a rating on that
 * scale compares. On an idea guide these records' figures read as their company's own, with no "לפי החברה"
 * (site/app/lib/idea-guide.server.ts). The list only grows with a new company's document, index, market statistics or rating scale the guide names.
 */
export const ownContextGuides: Readonly<Record<string, readonly string[]>> = {
  "limited-bond-fund": ["MF-62", "MF-63", "MF-64", "MF-65", "MF-66", "MF-75", "MF-76", "MF-77", "MF-78", "ETF-80", "ETF-81"],
  // the words "סל" and "מחקה" as two companies' fund names use them, stated under those companies' names (D55)
  "mutual-funds": ["ETF-61"],
  // an index provider's own rules about its own index (D31), as the index guide says what each index is: S&P's on the S&P 500 and
  // MSCI's on its world indices
  "market-index": ["ETF-37", "ETF-38", "ETF-39", "ETF-40", "ETF-48"],
  // the exchange's own statistics about its own market: what was raised and traded on it in a year, as the share guide says how little of
  // the trading is new money
  share: ["SHR-17"],
  // a rating company's own definition of its scale, as the bond guide says whose scale it is: Midroog's local scale
  bond: ["CORP-14"],
};

// ---------------------------------------------------------------- a company's own document

/** Hosts whose files others file: a Maya filing is its filer's own document, never the exchange's. */
export const filingHosts: ReadonlySet<string> = new Set(["mayafiles.tase.co.il"]);

/** Where a company's own documents live (`data/sources/institutions.json`): its sites, and the names its filings open with. */
export interface OwnDocumentKeys {
  readonly own_hosts: readonly string[];
  readonly filing_names?: readonly string[];
}

const hostOfUrl = (url: string): string => {
  const u = parseUrl(url);
  return u.ok ? u.value.hostname.toLowerCase().replace(/^www\./, "") : "";
};

/**
 * Whether a source is the company's own document: on one of its own sites (a subdomain counts), or, on a filing host, a filing whose
 * title opens with one of its filing names ("הראל, דוח שנתי …", "IBI ETF annual report …"). A regulator's announcement about the
 * company, a newspaper or a forum is not.
 */
export function isOwnDocument(source: { readonly url: string; readonly title: string; readonly title_he?: string }, company: OwnDocumentKeys): boolean {
  const host = hostOfUrl(source.url);
  if (!host) return false;
  if (filingHosts.has(host)) return (company.filing_names ?? []).some((n) => source.title.startsWith(n) || (source.title_he ?? "").startsWith(n));
  return (company.own_hosts ?? []).some((h) => host === h || host.endsWith(`.${h}`));
}

/** Of the companies a record names, in its order, those whose own document is among its sources. */
export function ownDocumentCompanies(rule: { readonly scope_institutions?: readonly { readonly id: string }[]; readonly sources?: readonly { readonly url: string; readonly title: string; readonly title_he?: string }[] }, registry: ReadonlyMap<string, OwnDocumentKeys>): readonly string[] {
  return (rule.scope_institutions ?? [])
    .map((c) => c.id)
    .filter((id) => {
      const row = registry.get(id);
      return row !== undefined && (rule.sources ?? []).some((s) => isOwnDocument(s, row));
    });
}

/**
 * The companies whose section lists a record (spec §4): each company it names
 * whose own document it cites (`own`, from `ownDocumentCompanies`); none for a general rule or a not-rule. A record about a company
 * that cites none of its documents is never listed as that company's.
 */
export function listedAt(rule: { readonly id: string; readonly scope: string }, own: readonly string[]): readonly string[] {
  return rule.scope === "general" || Object.hasOwn(notRules, rule.id) ? [] : [...own];
}
