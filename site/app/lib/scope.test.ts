// D30 on the site (8dd1f013:research/specs/2026-10-25-rules-scope/spec.md §4): a guide or exposure page cites general rules only. The
// validator checks the records under data/ (wrappers, exposures, P-09); this checks the prose modules, where a rule id is written by
// hand. A company's term may appear only inside `<VariesByCompany ids={[…]}>` (the "תלוי בחברה" links), and an index page may cite
// the records of its index provider that `ownContextExposures` names (D31). A record the rule base keeps that is not a rule, and is not
// general, is quoted only in the site files its `notRules` entry names, every file under site/app (reviews; the validator
// does the same for data/). Then the company sections: only records from the company's own documents, never a not-rule.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { defined, isOwnDocument, notRuleAllowedIn, notRules, ownContextExposures, ownContextGuides, type RuleRecord } from "@finance-tool/schema";
import { chipName, companyTermsHref, generalOnly, isOwnSourceOf, joinNames, listedCompanies, ownDocCompanies, shownCompanies, tagCompanies } from "./scope";
import { companyLinks, companyTermGroups, loadInstitutionRegistry, noPageCompanyTerms, ownDocuments, registryIdsOfPage } from "./institutions.server";
import { brandOfMember } from "./brands.server";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const rules = new Map<string, { readonly id: string; readonly scope: string; readonly scope_institutions?: readonly { readonly id: string; readonly name_he: string }[]; readonly sources?: readonly { readonly url: string; readonly title: string; readonly title_he?: string }[] }>();
for (const f of readdirSync(join(root, "data/rules")).filter((x) => x.endsWith(".json"))) {
  const r = JSON.parse(readFileSync(join(root, "data/rules", f), "utf8"));
  rules.set(r.id, r);
}

/** A whole `<VariesByCompany … />`, its props' braces nested up to three deep: a `lead` may hold a term's mark (`lead={<>… <Term …>…</Term></>}`). */
const VARIES = /<VariesByCompany\b(?:[^>{]|\{(?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*\})*\/>/g;

function citedOutsideVaries(src: string): readonly string[] {
  const without = src.replace(VARIES, "");
  return [...new Set([...without.matchAll(/["'`]([A-Z][A-Z0-9]*-[A-Z0-9]+)["'`]/g)].map((m) => defined(m[1], "m[1] is there")))].filter((id) => rules.has(id));
}

describe("guide and exposure prose cites general rules only", () => {
  const cites = new Map<string, readonly string[]>();
  for (const kind of ["guide", "exposure"] as const) {
    const dir = join(root, "site/app/content", kind);
    for (const f of readdirSync(dir).filter((x) => x.endsWith(".tsx") && x !== "index.tsx" && x !== "types.tsx")) {
      const file = `site/app/content/${kind}/${f}`;
      cites.set(file, citedOutsideVaries(readFileSync(join(dir, f), "utf8")));
      it(`${kind}/${f}`, () => {
        const own = new Set((kind === "exposure" ? ownContextExposures : ownContextGuides)[f.replace(/\.tsx$/, "")] ?? []);
        const bad = defined(cites.get(file), "cites.get(file) is there").filter((id) => defined(rules.get(id), "rules.get(id) is there").scope !== "general" && !own.has(id) && !notRuleAllowedIn(id, file));
        expect(bad.map((id) => `${id} (${defined(rules.get(id), "rules.get(id) is there").scope}: ${(defined(rules.get(id), "rules.get(id) is there").scope_institutions ?? []).map((n) => n.id).join(", ")})`)).toEqual([]);
      });
    }
  }
  // every site source file, not only the prose: code quotes not-rules too (the fee page's data, MF-55; the rule shelves, SW-34 and SW-53)
  const walk = (d: string): readonly string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
  const code = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const tracked = (id: string) => Object.hasOwn(notRules, id) && !!rules.get(id) && defined(rules.get(id), "rules.get(id) is there").scope !== "general";
  const quotes = new Map<string, ReadonlySet<string>>();
  for (const f of walk(join(root, "site/app")).filter((x) => /\.tsx?$/.test(x) && !/\.test\.tsx?$/.test(x))) {
    const ids = [...code(readFileSync(f, "utf8")).matchAll(/["'`]([A-Z][A-Z0-9]*-[A-Z0-9]+)["'`]/g)].map((m) => defined(m[1], "m[1] is there")).filter(tracked);
    if (ids.length > 0) quotes.set(f.slice(root.length).split("\\").join("/"), new Set(ids));
  }
  it("a not-rule is quoted only in the site files its entry names", () => {
    const bad = [...quotes].flatMap(([file, ids]) => [...ids].filter((id) => !notRuleAllowedIn(id, file)).map((id) => `${id} in ${file}`));
    expect(bad).toEqual([]);
  });
  it("every site file a not-rule's entry names exists and still quotes it (the lists only shrink)", () => {
    const stale = Object.entries(notRules).flatMap(([id, e]) => (tracked(id) ? e.files.filter((f) => f.startsWith("site/") && (!existsSync(join(root, f)) || !quotes.get(f)?.has(id))).map((f) => `${id} in ${f}`) : []));
    expect(stale).toEqual([]);
  });
  it("a not-rule is allowed in its own files only", () => {
    expect(notRuleAllowedIn("IRA-28", "site/app/content/guide/ira-provident.tsx")).toBe(true);
    expect(notRuleAllowedIn("IRA-28", "site/app/content/guide/brokerage-account.tsx")).toBe(false);
    expect(notRuleAllowedIn("MKT-01", "site/app/content/guide/brokerage-account.tsx")).toBe(false);
  });
  it("a company's term inside VariesByCompany is not counted", () => {
    expect(citedOutsideVaries(`<VariesByCompany ids={["CS-30"]} lead="x" /> <Ruled id="CS-18">x</Ruled>`)).toEqual(["CS-18"]);
    expect(citedOutsideVaries(`<VariesByCompany ids={[{ rule: "CS-30", companies: ["harel"] }]} lead="x" />`)).toEqual([]);
    expect(citedOutsideVaries(`<VariesByCompany ids={[{ rule: "CS-30", companies: ["harel"] }]} lead={<>x <Term id="y">y</Term></>} /> <Ruled id="CS-18">x</Ruled>`)).toEqual(["CS-18"]);
  });
  // the validator's rule for a wrapper's company_terms, in the prose: a record that names several companies rarely
  // states the property for all of them, so its entry names those it does ({ rule, companies })
  it("a VariesByCompany record that names several companies says which", () => {
    const bare: string[] = [];
    for (const [file] of cites) {
      const src = readFileSync(join(root, file), "utf8");
      for (const m of src.matchAll(VARIES)) {
        for (const id of [...m[0].matchAll(/(?<!rule:\s*)["'`]([A-Z][A-Z0-9]*-[A-Z0-9]+)["'`]/g)].map((x) => defined(x[1], "x[1] is there"))) if ((rules.get(id)?.scope_institutions ?? []).length > 1) bare.push(`${id} in ${file}`);
      }
    }
    expect(bare).toEqual([]);
  });
});

describe("scope helpers", () => {
  const harel = { id: "harel", name_he: "הראל" };
  const as = { id: "altshuler-shaham", name_he: "אלטשולר שחם" };
  const more = (n: number) => `ועוד ${n}`;
  it("names the chip by the page's company, else the first and the count of the others", () => {
    const own = { "X-1": ["harel", "altshuler-shaham"], "X-2": ["harel"] };
    expect(chipName({ id: "X-1", scope_institutions: [harel, as] }, own, "altshuler-shaham", more)).toBe("אלטשולר שחם");
    expect(chipName({ id: "X-1", scope_institutions: [harel, as] }, own, undefined, more)).toBe("הראל ועוד 1");
    expect(chipName({ id: "X-2", scope_institutions: [harel] }, own, undefined, more)).toBe("הראל");
    expect(chipName({ id: "X-3" }, own, undefined, more)).toBeNull();
  });
  it("on a brand's page names the member the record names, though it is not the brand's first", () => {
    const own = { "X-1": ["harel", "altshuler-shaham"] };
    expect(chipName({ id: "X-1", scope_institutions: [harel, as] }, own, ["altshuler-shaham-funds", "altshuler-shaham"], more)).toBe("אלטשולר שחם");
    expect(tagCompanies({ id: "X-1", scope_institutions: [harel, as] }, own, { company: ["altshuler-shaham-funds", "altshuler-shaham"] })).toEqual([as]);
    expect(chipName({ id: "X-1", scope_institutions: [harel, as] }, own, ["mor"], more)).toBe("הראל ועוד 1");
  });
  it("the chip counts the companies the card names: those whose documents it cites, else all it is about (review, 2026-10-26)", () => {
    // PEN-37 names Meitav among five, but cites no document of Meitav: the chip says "ועוד 3", not "ועוד 4", as its card names four
    const pen37 = defined(rules.get("PEN-37"), "rules.get(\"PEN-37\") is there") as unknown as RuleRecord;
    const own = ownDocuments(Object.fromEntries([...rules].map(([id, r]) => [id, r as unknown as RuleRecord])));
    const shown = shownCompanies(pen37, own).map((c) => c.id);
    expect(shown).not.toContain("meitav");
    expect(chipName(pen37, own, undefined, more)).toBe(`${pen37.scope_institutions![0]!.name_he} ועוד ${shown.length - 1}`);
    // a regulator's announcement about a company cites none of its documents: it is about it
    expect(shownCompanies(rules.get("IRA-28")! as unknown as RuleRecord, own).map((c) => c.id)).toEqual(["slice"]);
  });
  it("drops 'לפי החברה' only on a source on the named company's own sites (D31; review, 2026-10-26)", () => {
    const all = Object.fromEntries([...rules].map(([id, r]) => [id, r as unknown as RuleRecord]));
    const own = ownDocuments(all);
    const links = companyLinks();
    const brk43 = defined(all["BRK-43"], "all[\"BRK-43\"] is there");
    // Interactive Brokers' term cites IB Ireland's page: Ireland's, not Interactive Brokers' own
    const ie = brk43.sources!.find((x) => x.url.includes("interactivebrokers.ie"))!;
    const com = brk43.sources!.find((x) => x.url.includes("interactivebrokers.com"))!;
    expect(isOwnSourceOf(brk43, ie, own, links)).toBe(false);
    expect(isOwnSourceOf(brk43, com, own, links)).toBe(true);
    // BlackRock's term cites ishares.com, BlackRock's own fund brand site
    const etf27 = all["ETF-27"]!;
    for (const x of defined(etf27.sources, "etf27.sources is there")) expect(isOwnSourceOf(etf27, x, own, links), x.url).toBe(true);
  });
  it("joins Hebrew names with ו before the last, and a maqaf before a Latin one", () => {
    expect(joinNames(["הראל"])).toBe("הראל");
    expect(joinNames(["הראל", "אלטשולר שחם"])).toBe("הראל ואלטשולר שחם");
    expect(joinNames(["לאומי", "יהב", "מסד"])).toBe("לאומי, יהב ומסד");
    expect(joinNames(["אי.בי.אי", "iShares"])).toBe("אי.בי.אי ו־iShares");
  });
  it("keeps general ids and ids with no record, drops a company's term", () => {
    expect(generalOnly(["A-1", "B-2", "C-3"], { "A-1": { scope: "general" }, "B-2": { scope: "institution" } })).toEqual(["A-1", "C-3"]);
  });
  it("sends a company's term to its card on the first listing company's page, else its group, else the not-rules' group", () => {
    const companies = { harel: { name: "הראל", href: "/companies/512267592", hasPage: true }, msci: { name: "MSCI", href: "/documents#terms-msci", hasPage: false } };
    const own = { "CS-30": ["harel"], "ETF-48": ["msci"], "IRA-28": [] };
    expect(companyTermsHref({ id: "CS-30", scope: "institution", scope_institutions: [harel] }, companies, own)).toBe("/companies/512267592#CS-30");
    expect(companyTermsHref({ id: "ETF-48", scope: "institution", scope_institutions: [{ id: "msci", name_he: "MSCI" }] }, companies, own)).toBe("/documents#terms-msci");
    expect(companyTermsHref({ id: "SW-34", scope: "unsettled" }, companies, own)).toBe("/documents#terms-none");
    // a press report about a company is not its own document, and a not-rule is never listed: both go to the not-rules' group
    expect(companyTermsHref({ id: "IRA-28", scope: "institution", scope_institutions: [harel] }, companies, own)).toBe("/documents#terms-none");
    expect(companyTermsHref({ id: "MKT-01", scope: "institution", scope_institutions: [harel] }, companies, { "MKT-01": ["harel"] })).toBe("/documents#terms-none");
  });
  it("names only the companies whose own documents a record cites", () => {
    const own = { "PEN-37": ["harel"] };
    expect(ownDocCompanies({ id: "PEN-37", scope_institutions: [harel, as] }, own)).toEqual([harel]);
    expect(listedCompanies({ id: "PEN-37", scope: "unsettled", scope_institutions: [harel, as] }, own)).toEqual([harel]);
    expect(listedCompanies({ id: "TXS-09", scope: "general" }, own)).toEqual([]);
  });
});

// IRA-28 (then a regulator's announcement and press articles) sat on Slice's and Globalnet's pages, and a forum
// post on Migdal's and Clal's, each under "מה כתוב במסמכים של …" with "נמצא במסמכים של …"
describe("a company's section holds only records from its own documents", () => {
  const all = Object.fromEntries([...rules].map(([id, r]) => [id, r as unknown as RuleRecord]));
  const registry = new Map(loadInstitutionRegistry().map((r) => [r.id, r]));
  const own = ownDocuments(all);
  const topic = (f: string) => f;
  const sectionIds = (registryIds: readonly string[]) => companyTermGroups(registryIds, all, topic, own).flatMap((g) => g.ids);
  it("a source is a company's own document by its site or its filing, never a newspaper, a forum or a regulator's page about it", () => {
    const harelRow = defined(registry.get("harel"), "registry.get(\"harel\") is there");
    expect(isOwnDocument({ url: "https://www.harel-group.co.il/x.pdf", title: "x" }, harelRow)).toBe(true);
    expect(isOwnDocument({ url: "https://media.harel-group.co.il/x.pdf", title: "x" }, harelRow)).toBe(true);
    expect(isOwnDocument({ url: "https://www.bizportal.co.il/a", title: "הראל" }, harelRow)).toBe(false);
    const funds = defined(registry.get("harel-funds"), "registry.get(\"harel-funds\") is there");
    expect(isOwnDocument({ url: "https://mayafiles.tase.co.il/rpdf/1/P1-00.pdf", title: "הראל, דוח שנתי" }, funds)).toBe(true);
    expect(isOwnDocument({ url: "https://mayafiles.tase.co.il/rpdf/1/P1-00.pdf", title: "קסם, דוח שנתי" }, funds)).toBe(false);
    // a filing on Maya is its filer's, not the exchange's
    expect(isOwnDocument({ url: "https://mayafiles.tase.co.il/rpdf/1/P1-00.pdf", title: "הראל, דוח שנתי" }, defined(registry.get("tase"), "registry.get(\"tase\") is there"))).toBe(false);
  });
  it("IRA-28 is not on Slice's page", () => {
    expect(sectionIds(registryIdsOfPage(registry.get("slice")!.cma_legal_id!))).not.toContain("IRA-28");
  });
  it("no section lists a not-rule, and every record a section lists cites that company's own document", () => {
    const bad: string[] = [];
    for (const row of registry.values()) {
      for (const id of sectionIds([row.id])) {
        const r = defined(rules.get(id), "rules.get(id) is there") as unknown as RuleRecord;
        if (Object.hasOwn(notRules, id)) bad.push(`${row.id}: ${id} is a not-rule`);
        if (!(r.sources ?? []).some((s) => isOwnDocument(s, row))) bad.push(`${row.id}: ${id} cites no document of ${row.id}`);
      }
    }
    expect(bad).toEqual([]);
  });
  it("a record that is not general but is listed nowhere sits in the not-rules' group on /documents, and only a not-rule does", () => {
    const { companies, none } = noPageCompanyTerms(all, own);
    expect(none).toContain("IRA-28");
    expect(none.filter((id) => !Object.hasOwn(notRules, id))).toEqual([]);
    expect(companies.flatMap((c) => c.ids).filter((id) => Object.hasOwn(notRules, id))).toEqual([]);
  });
});

// A company's page shows a record that names several companies narrowed to its own (pageView): its tag, its sources and its figures.
// Its text stays whole, so it may still name the other companies; until the data gives such records a text per company, the records
// that do are listed here, and the list only shrinks.
describe("a record's text on a company's page names no other company (a ratchet)", () => {
  const all = Object.fromEntries([...rules].map(([id, r]) => [id, r as unknown as RuleRecord]));
  const own = ownDocuments(all);
  const known = new Set<string>([
    "BANK-34",
    "BANK-38",
    "BANK-48",
    "BPN-09",
    "BRK-44",
    "BRK-50",
    "BRK-66",
    "BRK-67",
    "BRK-68",
    "BRK-86",
    "CAT-54",
    "CAT-55",
    "CS-30",
    "FXD-11",
    "KGL-29",
    "KGL-30",
    "KH-31",
    "KH-32",
    "KH-33",
    "MF-65",
    "PEN-37",
    "PEN-40",
    "PEN-44",
    "SW-52",
    "SW-55",
    "TX2-02",
    "TXF-48",
  ]);
  const offenders = new Set<string>();
  for (const r of Object.values(all)) {
    const text = r.text_he;
    if (r.scope === "general" || !text) continue;
    for (const c of listedCompanies(r, own)) {
      const page = brandOfMember(c.id)?.members.map((m) => m.id) ?? [c.id];
      if ((r.scope_institutions ?? []).some((o) => !page.includes(o.id) && text.includes(o.name_he))) offenders.add(r.id);
    }
  }
  it("no record outside the list names another company in its text", () => {
    expect([...offenders].filter((id) => !known.has(id)).sort()).toEqual([]);
  });
  it("every listed record still does (strike it once it no longer does)", () => {
    expect([...known].filter((id) => !offenders.has(id))).toEqual([]);
  });
});
