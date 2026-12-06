// The search ranking and number matching: numbers find tracks, pages come before catalogue
// rows, one row per page, exact beats partial.
import { describe, expect, it } from "vitest";
import { groupHits, normalize, scoreEntry, searchEntries, shownEntry, isRuleKind, claimConcepts } from "./search";
import type { SearchEntry } from "./search-files";

const e = (kind: SearchEntry["kind"], name: string, href: string, ids?: string[]): SearchEntry => ({ kind, name, line: "", href, norm: normalize(name), ...(ids ? { ids } : {}) });

const index: SearchEntry[] = [
  e("track", "איילון קרן השתלמות כללית", "/companies/1/880", ["880"]),
  e("track", "מנורה קרן השתלמות מניות", "/companies/2/7978", ["7978"]),
  e("track", "אי.בי.אי. סל (4D) S&P 500", "/indices/sp500", ["1148162", "il0011481622"]),
  e("guide", "קרן השתלמות", "/guide/keren-hishtalmut"),
  e("guide", "קרן השתלמות לעצמאים", "/guide/keren-hishtalmut"),
  e("guide", "קרן השתלמות", "/guide/keren-hishtalmut"),
  e("term", "תעודת סל", "/guide/x#term=x"),
  e("term", "תעודת סל", "/guide/x#term=x"),
  e("term", "קרן נאמנות", "/guide/x#term=x"),
  e("company", "איילון", "/companies/512065202", ["512065202"]),
  e("notcovered", "ביטוח מנהלים", "/not-covered#executive-insurance"),
  e("product", "קרן השתלמות איילון", "/companies/1/880", ["880"]),
];

const search = (text: string) => searchEntries(index, normalize(text));

describe("scoreEntry", () => {
  it("ranks exact, prefix, word prefix, contained, all words", () => {
    const entry = e("guide", "קרן השתלמות לעצמאים", "/x");
    expect(scoreEntry(entry, normalize("קרן השתלמות לעצמאים"))).toBe(0);
    expect(scoreEntry(entry, normalize("קרן השת"))).toBe(1);
    expect(scoreEntry(entry, normalize("השתלמות"))).toBe(2);
    expect(scoreEntry(entry, normalize("תלמות"))).toBe(3);
    expect(scoreEntry(entry, normalize("עצמאים קרן"))).toBe(4);
    expect(scoreEntry(entry, normalize("אגח"))).toBeNull();
  });
  it("matches final letters and quotes the way the index does", () => {
    expect(scoreEntry(e("guide", "תעודת סל", "/x"), normalize("תעודת סל"))).toBe(0);
    expect(scoreEntry(e("term", "אג״ח", "/x"), normalize('אג"ח'))).toBe(0);
  });
});

describe("number matching", () => {
  it("finds a track by its number, from two digits", () => {
    expect(defined(search("880")[0], "search(\"880\")[0] is there").entry.href).toBe("/companies/1/880");
    expect(defined(search("7978")[0], "search(\"7978\")[0] is there").entry.href).toBe("/companies/2/7978");
    expect(defined(search("1148162")[0], "search(\"1148162\")[0] is there").entry.href).toBe("/indices/sp500");
    expect(defined(search("11481")[0], "search(\"11481\")[0] is there").entry.href).toBe("/indices/sp500");
    expect(defined(search("88")[0], "search(\"88\")[0] is there").entry.href).toBe("/companies/1/880");
  });
  it("finds a company by its legal number and an ISIN by its text", () => {
    expect(defined(search("512065202")[0], "search(\"512065202\")[0] is there").entry.href).toBe("/companies/512065202");
    expect(defined(search("IL0011481622")[0], "search(\"IL0011481622\")[0] is there").entry.href).toBe("/indices/sp500");
  });
  it("does not match a number in the middle of an id", () => {
    expect(search("481")).toHaveLength(0);
  });
});

describe("ranking and dedupe", () => {
  it("puts the guide page first for a product name and keeps catalogue rows after it", () => {
    const hits = search("קרן השתלמות");
    expect(defined(hits[0], "hits[0] is there").entry.kind).toBe("guide");
    expect(defined(hits[0], "hits[0] is there").entry.href).toBe("/guide/keren-hishtalmut");
    const kinds = hits.map((h) => h.entry.kind);
    expect(kinds.indexOf("guide")).toBeLessThan(kinds.indexOf("track"));
  });
  it("shows one row per page, the other names as also called", () => {
    const hits = search("קרן השתלמות");
    expect(hits.filter((h) => h.entry.href === "/guide/keren-hishtalmut")).toHaveLength(1);
    expect(defined(hits[0], "hits[0] is there").also).toEqual(["קרן השתלמות לעצמאים"]);
  });
  it("does not repeat identical glossary rows and keeps different terms on one page apart", () => {
    expect(search("תעודת סל").filter((h) => h.entry.kind === "term")).toHaveLength(1);
    expect(search("קרן").filter((h) => h.entry.kind === "term")).toHaveLength(1);
    expect(searchEntries(index, "סל").filter((h) => h.entry.kind === "term")).toHaveLength(1);
  });
  it("lets an exact name beat a kind that usually ranks higher", () => {
    expect(defined(search("איילון")[0], "search(\"איילון\")[0] is there").entry.kind).toBe("company");
  });
  it("finds what is not covered yet and points at its entry", () => {
    expect(defined(search("ביטוח מנהלים")[0], "search(\"ביטוח מנהלים\")[0] is there").entry.href).toBe("/not-covered#executive-insurance");
  });
  it("returns nothing for a loan or a partner, which are not products", () => {
    expect(search("הלוואה")).toHaveLength(0);
    expect(search("בן זוג")).toHaveLength(0);
  });
  it("groups by kind in the order of the best hit, so the first row of the first group is the first hit", () => {
    const hits = search("קרן השתלמות");
    const groups = groupHits(hits);
    expect(defined(groups[0], "groups[0] is there").items[0]).toBe(hits[0]);
    expect(new Set(groups.map((g) => g.kind)).size).toBe(groups.length);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// The knowledge layer (8dd1f013:research/knowledge/2026-10-24-search.md §6, synthesis 3.6): rules, parameters, aliases, numbers.
// The fixture is the real index and the real texts file, built through the two route loaders.
// ---------------------------------------------------------------------------------------------------------------
import { beforeAll } from "vitest";
import { analyze, highlightRanges, nearHits, relaxedHits, ruleFigs, snippetOf, stem, strips, type SearchHit } from "./search";
import type { SearchTexts } from "./search-files";
import { aliasRows } from "./search-aliases";
import { siteQuestions } from "./search-claims";
import { namedGuides } from "./search";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { guideContent } from "../content/guide";
import { ideaContent } from "../content/guide/ideas";
import { isIdeaGuideId } from "./idea-guides";
import { exposureContent } from "../content/exposure";
import { defined } from "@finance-tool/schema";

const root = fileURLToPath(new URL("../../../", import.meta.url));

let real: SearchEntry[] = [];
let texts: SearchTexts = {};
beforeAll(async () => {
  const { loader: indexLoader } = await import("../routes/search-index");
  const { loader: textsLoader } = await import("../routes/search-texts");
  real = (await (await indexLoader()).json()) as SearchEntry[];
  texts = (await (await textsLoader()).json()) as SearchTexts;
}, 60_000);

const top = (text: string, withTexts = true): SearchHit[] => searchEntries(real, normalize(text), withTexts ? texts : null);
const hrefs = (text: string, withTexts = true) => top(text, withTexts).map((h) => h.entry.href);

describe("normalisation", () => {
  it("deletes a quote inside a word, keeps one at the edge, maps maqaf to a hyphen", () => {
    expect(normalize("פק״מ")).toBe("פקמ");
    expect(normalize('פק"מ')).toBe("פקמ");
    expect(normalize("מס׳")).toBe("מס");
    expect(normalize("ת״א־125")).toBe("תא-125");
    expect(normalize("TXG-02")).toBe("txg-02");
  });
  it("highlights through deleted characters", () => {
    const name = 'קרן פק"מ כללית';
    const [r] = highlightRanges(name, "פקמ");
    expect(name.slice(defined(r, "r is there")[0], defined(r, "r is there")[1])).toBe('פק"מ');
    expect(highlightRanges("קרן השתלמות", "השתלמות")).toEqual([[4, 11]]);
    expect(highlightRanges("קרן", "xyz")).toEqual([]);
  });
  it("stems lightly and strips prefixes on the query side only", () => {
    expect(stem(normalize("קרנות"))).toBe(normalize("קרן").slice(0, 3));
    expect(stem(normalize("מסלולים"))).toBe(normalize("מסלול"));
    expect(strips(normalize("מפיקדון"))).toContain(normalize("פיקדון"));
    expect(strips("הון")).toEqual([]);
  });
  it("keeps the 51 alias rows and marks the colloquial ones", () => {
    const latin = (r: (typeof aliasRows)[number]) => r.from.every((f) => /^[a-z][a-z -]*$/.test(f));
    expect(aliasRows.filter((r) => !latin(r))).toHaveLength(51);
    expect(aliasRows.filter((r) => r.confirm).length).toBeGreaterThanOrEqual(2);
  });
  it("reads a Latin name only as a translation into a Hebrew name, never as a guess", () => {
    const latin = aliasRows.filter((r) => r.from.every((f) => /^[a-z][a-z -]*$/.test(f)));
    expect(latin.length).toBeGreaterThan(10);
    for (const r of latin) {
      expect(r.to.every((t) => /[א-ת]/.test(t))).toBe(true);
      expect(r.confirm).toBeUndefined();
    }
  });
});

describe("figures of a rule", () => {
  it("takes values with units from tables and tax-year maps, never text or dates", () => {
    const figs = ruleFigs(
      {
        brackets: [{ up_to: { value: 84120, unit: "nis" }, rate: { value: 10, unit: "pct" } }],
        share: { by_tax_year: { "2026": { value: 57.5, unit: "pct" } } },
        from: { value: "2025-04-01", unit: "text" },
        again: { value: 10, unit: "pct_per_year" },
      },
      { brackets: "מדרגות" },
    );
    expect(figs.map((f) => [f.n, f.u])).toEqual([[84120, "nis"], [10, "pct"], [57.5, "pct"]]);
    expect(defined(figs[0], "figs[0] is there").f).toBe("מדרגות");
  });
  it("keeps a value's dates in force, so a figure that starts later is not read as the one now", () => {
    const figs = ruleFigs({ term: { value: 364, unit: "days", effective_from: "2026-12-01", effective_to: "2028-02-01" }, cap: { value: 5, unit: "pct", effective_from: null, effective_to: null } }, {});
    expect(figs).toEqual([
      { n: 364, u: "days", k: "term", from: "2026-12-01", to: "2028-02-01" },
      { n: 5, u: "pct", k: "cap" },
    ]);
  });
  it("keeps two versions of a figure apart when only their dates differ", () => {
    const figs = ruleFigs({ rate: { by_tax_year: { "2026": { value: 3, unit: "pct", effective_from: "2026-01-01" }, "2027": { value: 3, unit: "pct", effective_from: "2027-01-01" } } } }, {});
    expect(figs.map((f) => f.from)).toEqual(["2026-01-01", "2027-01-01"]);
  });
});

describe("the nineteen queries (top href)", () => {
  const cases: [string, string][] = [
    ["TXG-02", "/rules#TXG-02"],
    ["txg 2", "/rules#TXG-02"],
    ["P-02", "/parameters#P-02"],
    ["סף תיקו", "/parameters#P-01"],
    ["מעבר מסלול", "/rules#TXH-17"],
    ["כמה מס על פיקדון", "/guide/bank-deposit#tax"],
    ["תקרת הפקדה קופת גמל להשקעה", "/guide/kupat-gemel-lehashkaa"],
    ["מס רווחי הון", `/guide/brokerage-account#term=${encodeURIComponent("מס רווחי הון")}`],
    ["קרן כספית", "/guide/money-market-fund-daily"],
    ["פק״מ", "/guide/bank-deposit"],
    ["פקמ", "/guide/bank-deposit"],
    ["גמל להשקעה", "/guide/kupat-gemel-lehashkaa"],
    ["25%", "/rules#TXF-02"],
    ["83,641", "/rules#KGL-03"],
    ["83641", "/rules#KGL-03"],
    ["15%", "/rules#TXI-03"],
  ];
  it.each(cases.map((c, i) => [i + 1, ...c] as const))("%i: %s", (_i, query, href) => {
    expect(top(query)[0]?.entry.href).toBe(href);
  });
  // a product named in a question leads with its guide; the rule that answers it is still the first of the rules
  it.each([
    ["כמה מס על פיקדון", "TXI-03"],
    ["תקרת הפקדה קופת גמל להשקעה", "KGL-02"],
  ])("%s: the first rule is %s", (query, rule) => {
    expect(top(query).find((h) => isRuleKind(h.entry.kind))?.entry.key).toBe(rule);
  });
  // two rules answer it, for every provident product and for a study fund; both lead, either first (claims)
  it("האם אפשר להחליף מסלול בלי מס", () => {
    const first = top("האם אפשר להחליף מסלול בלי מס").slice(0, 2).map((h) => h.entry.href);
    expect(first).toContain("/rules#TXH-17");
    expect(first).toContain("/rules#TXK-04");
  });
});

describe("rules in groups and the negatives", () => {
  it("18: ניוד finds the glossary term of the guides that carry it, and the SW rules in the rules group", () => {
    // two rows hold "ניוד" as an exact term, each on the guide's first of its products (keren-hishtalmut, pension-comprehensive), so the
    // design's single top href is a tie
    const hits = top("ניוד");
    expect(hits.slice(0, 2).map((h) => h.entry.href).sort()).toEqual(["keren-hishtalmut", "pension-comprehensive"].map((g) => `/guide/${g}#term=${encodeURIComponent("העברת כספים בין קופות גמל")}`)); // "ניוד" is a variant of that row
    expect(hits.some((h) => h.entry.key?.startsWith("SW-"))).toBe(true);
  });
  it("lists the other rules a name query finds in the rules group", () => {
    const h = hrefs("מעבר מסלול");
    expect(h.indexOf("/rules#TXH-17")).toBeLessThan(h.indexOf("/rules#TXK-04") === -1 ? 999 : h.indexOf("/rules#TXK-04"));
    expect(h.some((x) => x.includes("#PF-23"))).toBe(true);
  });
  // D30 (spec 2026-10-25-rules-scope §4): general rules in "חוקים וכללים", a company's own terms in a second group, each naming the company
  it("splits the rules in two groups, and a company's term names its company and leads to it", () => {
    const groups = groupHits(top("דמי ניהול"));
    const general = groups.find((g) => g.kind === "rule");
    const company = groups.find((g) => g.kind === "companyRule");
    expect(general?.items.length).toBeGreaterThan(0);
    expect(company?.items.length).toBeGreaterThan(0);
    expect(defined(general, "general is there").items.every((h) => h.entry.href.startsWith("/rules#"))).toBe(true);
    // a company with a page of its own: its page; one without: the documents page, where its terms are listed
    expect(defined(company, "company is there").items.every((h) => h.entry.href.startsWith("/companies/") || h.entry.href.startsWith("/documents#terms-"))).toBe(true);
    const cs30 = defined(real.find((e) => e.key === "CS-30"), "real.find((e) => e.key === \"CS-30\") is there");
    expect(cs30.kind).toBe("companyRule");
    expect(cs30.line).toMatch(/^הראל ואלטשולר שחם · /);
    expect(cs30.href).toBe("/companies/512267592#CS-30");
  });
  it("puts the guide first and the rule after it for a product name", () => {
    const hits = top("קרן כספית");
    expect(defined(hits[0], "hits[0] is there").entry.kind).toBe("guide");
    expect(hits.find((h) => h.entry.kind === "rule")).toBeDefined();
  });
  it("does not read a year or a date as a figure", () => {
    expect(top("2026").filter((h) => h.entry.kind === "rule")).toHaveLength(0);
  });
  it("still returns nothing for a loan or a partner", () => {
    expect(search("הלוואה")).toHaveLength(0);
    expect(search("בן זוג")).toHaveLength(0);
    // the real rule base has rules about a spouse, and the survivors' pension term names "בן או בת הזוג"
    // (its explanation now follows the CMA's standard bylaw), and rules about loans against a fund: what answers is the knowledge
    // layer (rules, terms and the documents the rules rest on), nothing in the catalogue. A gazette order on a housing loan stands in
    // the index, as one does once three rules cite it and it becomes a featured document, and a document's title may name a loan
    const booklet = e("document", "צו הבנקאות (שירות ללקוח) (פיקוח על שירות שינויים במועד הפירעון החודשי של הלוואה לדיור), התשפ״ו-2026", "/documents#booklet");
    const withBooklet = [...real, booklet];
    const knowledge = (h: SearchHit) => isRuleKind(h.entry.kind) || h.entry.kind === "term" || h.entry.kind === "document";
    expect(searchEntries(withBooklet, normalize("בן זוג"), texts).every(knowledge)).toBe(true);
    const loan = searchEntries(withBooklet, normalize("הלוואה"), null);
    expect(loan.every(knowledge)).toBe(true);
    expect(loan.some((h) => h.entry.href === booklet.href)).toBe(true);
    expect(loan.some((h) => isRuleKind(h.entry.kind))).toBe(true);
  });
  it("shows track numbers first for a bare 25, then the 25% rules before the tracks that merely contain it", () => {
    const withTrack: SearchEntry[] = [...real, e("track", "מסלול לדוגמה", "/companies/1/2500", ["2500"])];
    const hits = searchEntries(withTrack, "25", texts);
    const kinds = hits.map((h) => h.entry.kind);
    expect(kinds[0]).toBe("track");
    const firstRule = kinds.indexOf("rule");
    expect(firstRule).toBeGreaterThan(0);
    const rules = hits.filter((h) => h.entry.kind === "rule");
    expect(rules.every((h) => h.fig?.n === 25 && h.fig.u.startsWith("pct"))).toBe(true);
    expect(rules.length).toBeGreaterThan(10);
  });
  it("lists the rules of one id prefix in id order", () => {
    const ids = top("txg").filter((h) => h.entry.kind === "rule").map((h) => defined(h.entry.key, "h.entry.key is there"));
    expect(ids.length).toBeGreaterThan(3);
    expect(ids.every((id) => id.startsWith("TXG-"))).toBe(true);
    expect(ids).toEqual([...ids].sort((a, b) => a.localeCompare(b, "en", { numeric: true })));
  });
  it("lists the family with a trailing hyphen, and by the start of the number", () => {
    const fam = (q: string) => top(q).filter((h) => h.entry.kind === "rule").map((h) => defined(h.entry.key, "h.entry.key is there"));
    const bank = fam("BANK-");
    expect(bank.length).toBeGreaterThan(3);
    expect(bank.every((id) => id.startsWith("BANK-"))).toBe(true);
    expect(fam("bank-")).toEqual(fam("bank").filter((id) => id.startsWith("BANK-")));
    const ones = fam("bank-1");
    expect(ones.length).toBeGreaterThan(1);
    expect(ones.every((id) => /^BANK-0?1/.test(id))).toBe(true);
  });
  it("shows the figure that matched on the row of a number query", () => {
    const h = defined(top("25%")[0], "top(\"25%\")[0] is there");
    expect(h.fig).toMatchObject({ n: 25 });
    expect(defined(h.fig, "h.fig is there").u.startsWith("pct")).toBe(true);
    expect(defined(top("83641 ₪")[0], "top(\"83641 ₪\")[0] is there").entry.href).toBe("/rules#KGL-03");
  });
  it("never reads a question as a name that is not on the site yet", () => {
    for (const q of ["האם אפשר להחליף מסלול בלי מס", "כמה זה עולה לנייד קופה?", "מה קורה עם הכסף שלי"]) {
      expect(analyze(q).type).toBe("question");
    }
    expect(analyze("קרן השתלמות מנורה מניות").type).toBe("name");
    expect(analyze("25%").type).toBe("number");
  });
});

describe("empty states", () => {
  it("offers up to three rules for a question nothing answers whole", () => {
    const a = analyze("האם צריך לדווח על מסלול זהב");
    const maybe = relaxedHits(real, texts, a);
    expect(maybe.length).toBeGreaterThan(0);
    expect(maybe.length).toBeLessThanOrEqual(3);
    expect(maybe.every((h) => isRuleKind(h.entry.kind))).toBe(true);
  });
  it("offers figures within two percent for a number nothing has", () => {
    const near = nearHits(real, analyze("83,000 ₪"));
    expect(near.map((h) => h.entry.key)).toContain("KGL-03");
    expect(top("83000 ₪").filter((h) => h.entry.kind === "rule")).toHaveLength(0);
  });
  it("cuts a snippet of the record's own text around the match", () => {
    const hit = defined(top("אינו אירוע מס").find((h) => h.entry.key === "TXH-17"), "top(\"אינו אירוע מס\").find((h) => h.entry.key === \"TXH-17\") is there");
    expect(hit).toBeDefined();
    const s = snippetOf(defined(texts["TXH-17"], "texts[\"TXH-17\"] is there"), analyze("אינו אירוע מס"));
    expect(s).toBeTruthy();
    expect(defined(s, "s is there").length).toBeLessThanOrEqual(110);
  });
});

describe("what a claim is read as", () => {
  const said = (q: string) => claimConcepts(q).concepts.map((c) => defined(c[0], "c[0] is there").join(" "));
  it("skips a compared name whole", () => {
    expect(said("קופת גמל פטורה ממס בדיוק כמו קרן השתלמות").some((w) => w.includes("השתלמות"))).toBe(false);
  });
  it("keeps a word that only looks like a filler", () => {
    expect(said("בעל מניות מהותי")[0]).toBe(normalize("בעל"));
    expect(said("פיקדון בשקלים פטור ממס").some((w) => w.includes(normalize("שקלים")))).toBe(true);
  });
});

describe("a question about a product leads with its guide (search-claims siteQuestions)", () => {
  it.each(siteQuestions.map((c) => [c.q, c.lead] as const))("%s", (q, lead) => {
    expect(top(q).slice(0, lead.length).map((h) => h.entry.href)).toEqual(lead);
  });
  it("puts a guide's section and the comparison page in the guide's group, under its own heading", () => {
    const groups = groupHits(top("כמה מס משלמים על פיקדון"));
    expect(defined(groups[0], "groups[0] is there").kind).toBe("guide");
    expect(defined(groups[0], "groups[0] is there").items.map((h) => h.entry.kind).slice(0, 3)).toEqual(["section", "guide", "compare"]);
    expect(groups.filter((g) => g.kind === "guide")).toHaveLength(1);
    // the rules still follow, the one that answers the question first
    expect(groups.find((g) => g.kind === "rule")!.items[0]!.entry.key).toBe("TXI-03");
  });
  it("leads to no section of a beginner guide (D122), which has none per topic, and still to its sections elsewhere", () => {
    const sections = real.filter((e) => e.kind === "section");
    for (const id of ["keren-hishtalmut", "kupat-gemel-lehashkaa", "pension-comprehensive"]) expect(sections.filter((e) => e.href.startsWith(`/guide/${id}#`)), id).toEqual([]);
    expect(sections.some((e) => e.href === "/guide/bank-deposit#tax")).toBe(true);
  });
  it("keeps the order of a name with more in it than a product: a track's name is not a question", () => {
    expect(top("קרן השתלמות מנורה מניות")[0]?.entry.kind).not.toBe("section");
    expect(top("קרן השתלמות מנורה מניות").some((h) => h.entry.kind === "compare")).toBe(false);
  });
  it("reads the longest name, and a short word never as a longer name", () => {
    const toks = (q: string) => normalize(q).split(" ");
    expect(namedGuides(real, toks("מס על קרן השתלמות בניהול אישי")).flatMap((s) => s.guides)).toEqual(["/guide/ira-hishtalmut"]);
    expect(namedGuides(real, toks("איך מושכים כסף מקופת גמל להשקעה")).flatMap((s) => s.guides)).toEqual(["/guide/kupat-gemel-lehashkaa"]);
    expect(namedGuides(real, toks("חיסכון לילד או חיסכון רגיל")).flatMap((s) => s.guides).sort()).toEqual(["/guide/child-savings-bank", "/guide/child-savings-provident"]);
  });
  it("finds no section or comparison page by its own words: only through a product the query names", () => {
    expect(top("מיסוי").some((h) => h.entry.kind === "section")).toBe(false);
    expect(top("כל המסלולים").some((h) => h.entry.kind === "compare")).toBe(false);
  });
  it("shows two rows with the same name and the same line once", () => {
    const rows = top("קרן השתלמות").map((h) => `${h.entry.name}|${h.entry.line}`);
    expect(rows.length).toBe(new Set(rows).size);
    // two pages whose rows would read alike say which page each is
    const ira = top("IRA").filter((h) => h.entry.kind === "guide");
    expect(new Set(ira.map((h) => h.entry.line)).size).toBe(ira.length);
  });
  it("finds the Hebrew pages by their plain English names", () => {
    for (const [q, href] of [["pension", "/guide/pension-comprehensive"], ["deposit", "/guide/bank-deposit"], ["mutual funds", "/guide/mutual-funds"], ["study fund", "/guide/keren-hishtalmut"], ["treasury bill", "/guide/makam"]] as const) {
      expect(top(q)[0]?.entry.href, q).toBe(href);
    }
  });
});

describe("a result's line prints no code (D101)", () => {
  it("no rule, company term or parameter row prints its id in its line, and a typed id still finds the row", () => {
    const coded = real.filter((e) => (e.kind === "rule" || e.kind === "companyRule" || e.kind === "parameter") && e.key && e.line.includes(e.key));
    expect(coded.map((e) => e.key)).toEqual([]);
    expect(hrefs("TXI-03")[0]).toBe("/rules#TXI-03");
  });
  it("two rules alike in title and line stay two rows", () => {
    const rules = real.filter((e) => e.kind === "rule");
    const twins = rules.find((a) => rules.some((b) => b !== a && b.name === a.name && b.line === a.line));
    if (!twins) return;
    expect(top(twins.name, false).filter((h) => h.entry.name === twins.name && h.entry.line === twins.line).length).toBeGreaterThan(1);
  });
});

describe("an entry as the search shows it", () => {
  it("writes an abbreviation's straight quote as the gershayim in its name, line and figures' names, and keeps its key and matching words", () => {
    const raw: SearchEntry = { kind: "rule", name: 'מק"מ לשנה', line: 'בנק לאומי בע"מ · אג"ח', href: "/rules#X", norm: normalize('מק"מ לשנה'), key: 'term:מק"מ', figs: [{ n: 1, u: "pct", f: 'ת"א-125' }] };
    const out = shownEntry(raw);
    expect(out.name).toBe("מק״מ לשנה");
    expect(out.line).toBe("בנק לאומי בע״מ · אג״ח");
    expect(out.figs?.[0]?.f).toBe("ת״א-125");
    expect(out.key).toBe(raw.key);
    expect(out.norm).toBe(raw.norm);
    // the row is still found by the abbreviation typed either way
    expect(normalize(out.name)).toBe(normalize(raw.name));
  });
});

describe("a glossary term's rows", () => {
  const termRows = () => real.filter((e) => e.kind === "term");
  it("are keyed by the term's record, so two records of one name keep their own rows and texts", () => {
    const records = new Set(readdirSync(join(root, "data/terms")).filter((f) => f.endsWith(".json")).map((f) => `term:${f.replace(/\.json$/, "")}`));
    const keys = new Set(termRows().map((e) => e.key));
    expect([...keys].filter((k) => !records.has(k ?? ""))).toEqual([]);
    expect(Object.keys(texts).filter((k) => k.startsWith("term:") && !records.has(k))).toEqual([]);
    // נכס בסיס and ניכוי מס במקור are names of several records
    const byName = new Map<string, Set<string>>();
    for (const e of termRows()) byName.set(e.name, (byName.get(e.name) ?? new Set()).add(e.key ?? ""));
    expect([...byName.values()].some((ks) => ks.size > 1)).toBe(true);
  });
  it("are found by a search string, which the card does not list as another name", () => {
    const rec = JSON.parse(readFileSync(join(root, "data/terms/mvdl-hshkavt-tlvy-gyl.json"), "utf8")) as { he: string; also_called?: string[]; search?: string[] };
    expect(rec.search).toContain("לבני 50 ומטה");
    expect(rec.also_called ?? []).not.toContain("לבני 50 ומטה");
    expect(termRows().some((e) => e.key === "term:mvdl-hshkavt-tlvy-gyl" && e.name === "לבני 50 ומטה")).toBe(true);
  });
});

// A term's row opens its card on a page whose content ships the term. Where none of the term's pages ships it, the row opens
// the first of them, where the word is not marked; those terms are listed here, and the list only shrinks.
describe("a term's row opens a page that ships it (a ratchet)", () => {
  const opensAlone = new Set<string>([
    "term:alvt-shntyt-tzpvyh", "term:amyt-atzmay-224a", "term:amyt-la-mbvtch", "term:amyt-shkyr-ee56", "term:arbvt-hmdynh",
    "term:arkt-bytvch", "term:avshh-shvk", "term:aychvd-chshbvnvt", "term:aygrvt-chvb-mmshltyvt", "term:aygrvt-chvb-myvadvt", "term:aykvl",
    "term:bal-mnyvt-mhvty", "term:bytvch-chyym-kbvtzty", "term:chlvkt-rvvchym",
    "term:chshbvn-nyyrvt-ark", "term:chshbvn-rdvm", "term:chvskym-hmadypym-sykvn-bynvny", "term:chvskym-hmadypym-sykvn-mvat",
    "term:chyskvn-lkl-yld-bbnk", "term:chytvm-rpvay", "term:dmy-bytvch-lavmy", "term:dmy-nyhvl-mchyskvn", "term:dmy-nykyvn-e",
    "term:dvch-shnty-mpvrt", "term:dyn-vchshbvn-rbavny-lamyt", "term:dyn-vchshbvn-shnty-lamyt", "term:gml-lhshkah", "term:gvp-mvsdy",
    "term:gyl-hpryshh-hmvkdmt", "term:gyl-pryshh", "term:gyl-pryshh-mvkdmt", "term:habrt-kspym-byn-kvpvt-gml-c",
    "term:habrt-kspym-byn-kvpvt-gml-d", "term:habrt-kspym-byn-mslvly-hshkah-d", "term:habrt-nyhvl", "term:hbytvch-hlavmy",
    "term:hknsh-chyybt", "term:hknsh-chyybt-mmkvr-hvny", "term:hknsh-kvbat", "term:hknsh-mbvtcht", "term:hknsh-mrybyt",
    "term:hknsh-mygyah-ayshyt", "term:hknsh-shaynh-mabvdh", "term:hknsh-shaynh-mygyah-ayshyt", "term:hlvvavt-lamytym",
    "term:hnchh-bdmy-nyhvl", "term:hpkdh-shaynh-mvtbt", "term:hprshvt-havbd", "term:hprshvt-hmasyk-lkvpt-gml", "term:hprshy-htzmdh-c",
    "term:hprshy-htzmdh-e", "term:hrkb-dmy-nyhvl-mytyb", "term:hsdr-bytvch", "term:hsdr-dmy-nyhvl-mytyb",
    "term:hvrat-mynvy-mvtbym", "term:hvsph", "term:hvtzavt-yshyrvt-bshl-bytzva-askavt", "term:hyvvn", "term:hyvvn-ktzbh",
    "term:kblt-myda-al-chskvnvt-pnsyvnyym", "term:kns-pygvr", "term:krn-aktybyt", "term:krn-chdshh-kllyt", "term:krn-hshtlmvt",
    "term:krn-hshtlmvt-bnyhvl-ayshy", "term:krn-hshtlmvt-latzmaym", "term:krn-kspyt-lla-kvntzrny", "term:krn-nzylh", "term:krn-ptvchh",
    "term:krn-vtykh", "term:kshlb-hgbvh-byvtr-bsvlm-hknstv-hchyybt", "term:ktzbh-mvkrt-c", "term:ktzbh-mvkrt-d", "term:kvpt-bryrt-mchdl",
    "term:kvpt-gml-lhshkah", "term:kvpt-gml-lhshkah-chskvn-lyld", "term:kvpt-gml-lyldym", "term:kybva-zkvyvt",
    "term:la-mvtzat-rybyt-al-ytrt-zkvt-bchshbvn", "term:lla-ayrva-ms", "term:mamd-ms", "term:mank-hvn-akb-pryshh",
    "term:markt-slykh-pnsyvnyt-mrkzyt", "term:mchyr-knyyh", "term:mdd-b", "term:mdrgvt-ms", "term:mdynt-hmvtza", "term:mgna",
    "term:mkdmt-ms-b", "term:mkdmt-ms-e", "term:mmvtza-dmy-nyhvl-bkvph", "term:mnpyk", "term:mnyvt", "term:mrkyb-htgmvlym",
    "term:mrvvch-tzytvt-shl-pkvdvt-knyyh-vmkyrh", "term:ms-al-hknsh-mrybyt", "term:msci-acwi", "term:msci-world",
    "term:mshykh-ltzvrk-hshtlmvt", "term:mshykt-kspym-kdyn", "term:mshykt-kspym-shla-kdyn", "term:mslvl-hdyvvch-hmkvtzr",
    "term:mslvl-hshkah-avkb-mddym", "term:mslvl-hshkah-bryrt-mchdl", "term:mslvl-klly-d", "term:mslvl-mvrchb-plvs",
    "term:msy-chvtz", "term:mtnh-blty-chvzrt", "term:mvdl-hshkavt-tlvy-gyl", "term:myzvg-kvpvt-gml", "term:namn-a",
    "term:namnvt-vhprdt-nksym", "term:nasdaq-100", "term:nksy-chvtz", "term:nkvdt-zykvy", "term:nspch-d-tvps-1324",
    "term:ntzybvt-tlvnvt-htzybvr", "term:nvscht-hkyzvz", "term:nykvy-lkvpt-gml", "term:nykvy-ms-bmkvr-c", "term:pdyvn-mvkdm", "term:pkm",
    "term:pnsyyt-chvbh-latzmaym", "term:pnyvt-htzybvr", "term:pry", "term:pryym-pchvt", "term:ptvr-mhgsht-dvch",
    "term:ptvr-mms-al-hktzbh-hmzkh", "term:pykdvn", "term:pykdvn-lzmn-ktzvb", "term:pykdvn-yvmy", "term:rshvt-hmsym", "term:rtzp-ktzbh",
    "term:rtzp-pytzvyym", "term:rvvch-hvn-b", "term:rvvch-nvmynly", "term:ryaly", "term:rybyt-mtvamt-shntyt", "term:shar-chlypyn",
    "term:shayrym", "term:shkbvt-hms-bkrn-hshtlmvt", "term:shkr-kvba", "term:shkr-mbvtch", "term:shkr-mmvtza-bmshk",
    "term:shvvy-hvgn-ayndyktyby", "term:shvvy-ms", "term:shyavr-hms-hshvly", "term:shyavr-ms-kbva", "term:shyavr-ms-mrby",
    "term:skvm-aynpltzyvny-b", "term:skvm-aynpltzyvny-e", "term:skvm-ktzbh-mzary", "term:smkvt-larvb",
    "term:sykvn-aynpltzyh", "term:sykvn-nzylvt", "term:sykvn-rybyt", "term:symn-kryah", "term:ta-35", "term:ta-90", "term:tagyd-bnkay",
    "term:tarypvn-mla", "term:tavdvt-sl", "term:tavt-akybh", "term:tgmvly-avbd", "term:tgmvlym-vayshyt-lpytzvyym", "term:ticker",
    "term:tknvn", "term:tkrt-hpkdh", "term:tkrt-hpkdh-chvdshyt", "term:tkvpt-akshrh", "term:tkvpt-hmtnh", "term:tkvpt-tshlvmym-mvbtchym",
    "term:tlvsh-shkr", "term:tshlvmym-ptvrym-c", "term:tshvah-kvllt-brvtv", "term:tvps-0135", "term:tvps-1325",
    "term:tvps-161", "term:tvps-867-a", "term:tvps-867-e", "term:tvshb-yshral", "term:typvl-brybyt-vbdybydnd", "term:tzd-ngdy-mrkzy",
    "term:tzv-hrchbh", "term:tzv-hrchbh-nvsch-mshvlb-lpnsyh-chvbh", "term:ychyd-shmlav-lv-60-shnym", "term:ytrh-tzbvrh-c",
    "term:ytrh-tzbvrh-d", "term:zykvy-mmsy-chvtz",
  ]);
  const shipped = (href: string, he: string): boolean => {
    const guide = /^\/guide\/([^#]+)#/.exec(href)?.[1];
    if (guide) return !!(isIdeaGuideId(guide) ? ideaContent[guide] : guideContent[guide])?.termIds.includes(he);
    const exposure = /^\/exposure\/([^#]+)#/.exec(href)?.[1];
    return !!exposure && !!exposureContent[exposure]?.termIds.includes(he);
  };
  const offenders = () => {
    const out = new Set<string>();
    for (const e of real.filter((x) => x.kind === "term")) {
      const he = decodeURIComponent(/#term=(.+)$/.exec(e.href)?.[1] ?? "");
      if (!shipped(e.href, he)) out.add(e.key ?? "");
    }
    return out;
  };
  it("no term outside the list opens a page that does not ship it", () => {
    expect([...offenders()].filter((k) => !opensAlone.has(k)).sort()).toEqual([]);
  });
  it("every listed term still does (strike it once a page ships it)", () => {
    const now = offenders();
    expect([...opensAlone].filter((k) => !now.has(k))).toEqual([]);
  });
});
