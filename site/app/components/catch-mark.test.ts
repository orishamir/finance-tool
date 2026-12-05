// A calculated figure is plain text that opens nothing; only a catch it carries shows, as a mark after it by the catch's kind for the reader
// (a grey "*" for an assumption, an amber "~" for something uncertain, a grey clock for a date), and that mark opens a sheet that says the
// catch and nothing else, each kind under its chip (docs/design-system.md 3.2). A plain difference, sum or multiple of figures in sight carries
// none. A catch two or more figures of a view, a list or a column carry is said once, at its head; a figure's own caveat is a catch; a
// figure whose source's terms require a line beside it keeps a way to its source, which says that line.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { flags, help, invest, numbers, provenance, strength } from "../copy";
import { computed, differenceOf, ratioOf, sumOf, type SiteValue } from "../lib/value";
import { nisPer, type FxSnapshot } from "../lib/fx";
import { interestOn, type DbOffer } from "../lib/deposit-browser";
import { depositBrowser } from "../copy";
import { CatchesSaid, ListCatchMark, NO_VIEW_CATCHES, Num, ProvenanceProvider, catchesOf, repeatedCatches, useViewCatches, withoutParts, type Catch, type CatchPlace, type ViewCatches } from "./provenance";
import { CatchSheet, SheetContent } from "./provenance-sheets";
import { ChartTable } from "./kit";
import { CatchMark, HelpMark, KindChip, ToggleMark } from "./kit/help-mark";
import { KIND_ORDER, type ReaderKind } from "../lib/reader-kind";
import type { ForeignInvestmentFundStatement, TaxIndexStatement } from "@finance-tool/engine";

const today = "2026-11-28";
const data = { rules: {}, terms: {}, dimensions: {}, today };
const place: CatchPlace = { today, figure: false, staleSaid: false, aheadSaid: false, onPage: (v) => v };
const wrap = (el: ReturnType<typeof createElement>) => renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data } as never, el))).split("<dialog")[0] ?? "";
const words = (html: string) => html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const sourced = (value: number, more: Partial<SiteValue> = {}): SiteValue => ({ value, unit: "nis", source: { url: "https://example.org/x", title: "x", publisher: "x", strength: "primary" }, checked: today, effective_from: null, effective_to: null, update_rule: "market", state: "sourced", ...more });
const company = (value: number) => sourced(value, { source: { url: "https://example.org/list.pdf", title: "תעריפון", publisher: "בנק", strength: "institution" } });
const kinds = (v: SiteValue, at: Partial<CatchPlace> = {}) => catchesOf(v, { ...place, ...at }).map((c) => c.kind);
/** The sheet of a figure given a company's document out of its own context as its catch, which no figure carries today (`catchesOf`). */
const institutionSheet = (v: SiteValue) =>
  words(wrap(createElement(CatchSheet, { value: v, catches: [{ kind: "weak", strength: "institution", inputs: Object.entries((v.computed_from?.inputs ?? {}) as Record<string, SiteValue>).filter(([, x]) => x.source.strength === "institution") }], exact: false, data, headId: "h", descId: "d" })));
const sheetOf = (v: SiteValue, at: Partial<CatchPlace> = {}) => words(wrap(createElement(CatchSheet, { value: v, catches: catchesOf(v, { ...place, ...at }), exact: false, data, headId: "h", descId: "d" })));

// rule records with the site's reading in words (`reading_he`), as a page holds them: the catch sheet says each one's reason before its title
const why = "אין משפט רשמי על קרן צוברת. האתר מניח שהמס רק במכירה.";
const whyFif = "אין נוסח רשמי על התקנות. האתר קורא אותן כבתוקף.";
const record = (id: string, title_he: string, reading_he?: string) => ({ id, title: id, title_he, ...(reading_he ? { reading_he } : {}), strength: "primary", dimensions: [], likely_to_change: "no", il_finance_file: "x.md", checked: today, scope: "general" });
const readData = { ...data, rules: { "TXF-11": record("TXF-11", "מחזיק רגיל ממוסה רק במכירה", why), "TXF-08": record("TXF-08", "דיבידנד מחברות זרות"), "TXS-14": record("TXS-14", "איזה מדד מודד את הרווח", whyFif) } };
const wrapWith = (el: ReturnType<typeof createElement>, d: object) => renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data: d } as never, el))).split("<dialog")[0] ?? "";
const readSheet = (v: SiteValue) => words(wrapWith(createElement(CatchSheet, { value: v, catches: catchesOf(v, place), exact: false, data: readData as never, headId: "h", descId: "d" }), readData));

describe("a calculated figure on the page", () => {
  it("with no catch is plain text: no button, nothing to tap", () => {
    const html = wrap(createElement(Num, { value: computed(1500, "nis", "F-08", { a: sourced(1000) }, { today }) }));
    expect(html).not.toContain("<button");
    expect(words(html)).toContain("1,500");
  });
  it("with a catch carries one caution mark after its digits, and no mark before them", () => {
    const html = wrap(createElement(Num, { value: computed(1500, "nis", "F-08", { a: sourced(1000) }, { today, about: "מה נשאר", flags: ["G-14"] }) }));
    expect(html.match(/<button/g)).toHaveLength(1);
    expect(html).toContain(`aria-label="${help.catchLabel.replace("{about}", "מה נשאר")}"`);
    expect(html.indexOf("1,500")).toBeLessThan(html.indexOf("<button"));
    // the only drawing is the mark's own "?" (an icon, kit CatchMark): no warning or clock icon before the digits
    expect(html.match(/<svg/g)).toHaveLength(1);
    expect(html.indexOf("<svg")).toBeGreaterThan(html.indexOf("<button"));
  });
});

describe("a calculated figure's catches", () => {
  it("are its doubt, its flags and its readings, in that order", () => {
    const v = computed(1, "nis", "F-08", { a: sourced(1) }, { today, flags: ["G-14"], labels: [{ code: "cautious", ruleId: "TXF-04", notKnown: "documents" }] });
    expect(kinds(v)).toEqual(["doubt", "flags", "reading"]);
  });
  it("count a company's document out of its own context at no size (design.md, \"Say a catch only where it earns it\"); a secondary source anywhere", () => {
    const v = computed(1, "nis", "F-08", { a: company(1) }, { today });
    expect(kinds(v)).toEqual([]);
    expect(kinds(v, { figure: true })).toEqual([]);
    const second = computed(1, "nis", "F-08", { a: sourced(1, { source: { url: "https://example.org/x", title: "x", publisher: "x", strength: "secondary" } }) }, { today });
    expect(kinds(second)).toEqual(["weak"]);
  });
  it("leave out staleness a notice around it already says", () => {
    const v = computed(1, "nis", "F-08", { a: sourced(1, { stale: { since: "2026-01-01", cadence: "monthly" } }) }, { today });
    expect(kinds(v)).toEqual(["stale"]);
    expect(kinds(v, { staleSaid: true })).toEqual([]);
  });
  it("are none on a plain difference, sum or multiple of figures in sight: their catches are their inputs', said where those stand", () => {
    const flagged = computed(5, "nis", "F-08", { a: sourced(5) }, { today, flags: ["G-14"] });
    const stale = sourced(2, { stale: { since: "2026-01-01", cadence: "monthly" } });
    const doubted = computed(3, "nis", "F-08", {}, { today, labels: [{ code: "cautious", ruleId: "TXF-04", notKnown: "documents" }] });
    expect(kinds(differenceOf(["א", flagged], ["ב", stale], "F-08", { today }), { figure: true })).toEqual([]);
    expect(kinds(sumOf({ א: doubted, ב: company(1) }, "F-08", { today }), { figure: true })).toEqual([]);
    expect(kinds(ratioOf(["א", flagged], ["ב", doubted], "F-08", { today }), { figure: true })).toEqual([]);
    expect(kinds(differenceOf(["א", flagged], ["ב", stale], "F-08", { today, flags: ["G-15"] }))).toEqual([]);
    // the same figure worked out by a formula of its own keeps its catches
    expect(kinds(computed(5 / 3, "count", "F-08", { א: flagged, ב: sourced(3) }, { today }))).toEqual(["flags"]);
  });
});

describe("the catch sheet", () => {
  it("heads with the figure alone, then says only the catch", () => {
    const out = sheetOf(computed(1500, "nis", "F-08", { "ההפקדה": sourced(1000) }, { today, about: "מה נשאר בסוף", flags: ["G-14"] }));
    expect(out).toContain("1,500");
    expect(out).not.toContain("מה נשאר בסוף");
    expect(out).toContain(flags["G-14"]?.text);
    // the flag's code is no reader's word: it stays in a data attribute only
    expect(out).not.toContain("G-14");
    expect(out).not.toContain("ההפקדה");
    expect(out).not.toContain(numbers.legend.sourced);
  });
  it("names each weak input with its figure under its strength's line, and says a secondary strength", () => {
    const out = institutionSheet(computed(1500, "nis", "F-08", { "עמלת קנייה": company(25), "ההפקדה": sourced(1000) }, { today }));
    expect(out).toContain(provenance.computed.weakInputs.institution);
    expect(out).toContain("עמלת קנייה");
    expect(out).toContain("25");
    expect(out).not.toContain("ההפקדה");
    expect(out).not.toContain(strength.institution.line);
    const second = sheetOf(computed(1, "nis", "F-08", { "ריבית": sourced(1, { source: { url: "https://example.org/x", title: "x", publisher: "x", strength: "secondary" } }) }, { today }));
    expect(second).toContain(strength.secondary.line);
    expect(second).toContain(provenance.computed.weakInputs.secondary);
  });
  it("tags the site's reading with the rule it reads", () => {
    const out = sheetOf(computed(1, "nis", "F-08", {}, { today, labels: [{ code: "reading", ruleId: "TXF-08" }] }));
    expect(out).toContain(numbers.reading);
  });
  it("says why each rule is a reading, after the tag and before the rule's title, where its record says why", () => {
    const out = readSheet(computed(1, "nis", "F-08", {}, { today, labels: [{ code: "reading", ruleId: "TXF-11" }, { code: "reading", ruleId: "TXF-08" }] }));
    expect(out.indexOf(numbers.reading)).toBeGreaterThanOrEqual(0);
    expect(out.indexOf(numbers.reading)).toBeLessThan(out.indexOf(why));
    expect(out.indexOf(why)).toBeLessThan(out.indexOf("מחזיק רגיל ממוסה רק במכירה"));
    // a rule whose record says no reason keeps its title alone
    expect(out).toContain("דיבידנד מחברות זרות");
    expect(out.split(why)).toHaveLength(2);
  });
  it("has no way out to the rules where its only subject is an assumption of the method, which no page of rules holds", () => {
    const v = computed(1500, "nis", "F-08", {}, { today, caveat: { id: "A-04", text: "בהנחה שההפקדה עולה עם המחירים.", line: "בהנחה שההפקדה עולה עם המחירים." } });
    const out = wrap(createElement(CatchSheet, { value: v, catches: catchesOf(v, place), exact: false, data: { ...data, rulesOf: { name: "קופת גמל להשקעה", href: "/rules?product=x" } } as never, headId: "h", descId: "d" }));
    expect(out).toContain("בהנחה שההפקדה עולה עם המחירים.");
    expect(out).not.toContain("/rules");
    expect(out).not.toContain("<a ");
  });
  it("says first what a reading does to the money where the site words it, then the rule's reason", () => {
    const out = readSheet(computed(1, "nis", "F-08", {}, { today, labels: [{ code: "reading", ruleId: "TXF-11" }, { code: "reading", ruleId: "TXF-08" }] }));
    const effect = provenance.computed.readingEffect["TXF-11"] ?? "";
    expect(effect).not.toBe("");
    expect(out.indexOf(numbers.reading)).toBeLessThan(out.indexOf(effect));
    expect(out.indexOf(effect)).toBeLessThan(out.indexOf(why));
    expect(out.split(effect)).toHaveLength(2);
  });
  it("leaves out the reason another part of the sheet already says: a fund's statement that says the reading, a doubt that names the rule", () => {
    const fif: ForeignInvestmentFundStatement = { term: "foreign-investment-fund", currency: "USD", source: { url: "https://example.org/report.pdf#page=3", title: "דוח שנתי", publisher: "x", strength: "institution", document: "annual-report" }, checked: "2026-10-01" };
    const stated = readSheet(computed(1, "nis", "F-04", {}, { today, labels: [{ code: "reading", ruleId: "TXS-14" }], statements: [fif] }));
    expect(stated).toContain(provenance.computed.statement["foreign-investment-fund"](fif));
    expect(stated).toContain("איזה מדד מודד");
    expect(stated).not.toContain(whyFif);
    const alone = readSheet(computed(1, "nis", "F-04", {}, { today, labels: [{ code: "reading", ruleId: "TXS-14" }] }));
    expect(alone).toContain(whyFif);
    expect(alone.indexOf(whyFif)).toBeLessThan(alone.indexOf("איזה מדד מודד"));
    const doubted = words(wrapWith(createElement(CatchSheet, { value: computed(1, "nis", "F-04", {}, { today }), catches: [{ kind: "doubt", parts: [{ kind: "reading", words: "ספק במילים.", line: "ספק.", ruleId: "TXS-14" }] }, { kind: "reading", rules: ["TXS-14"] }], exact: false, data: readData as never, headId: "h", descId: "d" }), readData));
    expect(doubted).toContain("ספק במילים.");
    expect(doubted).not.toContain(whyFif);
  });
});

describe("a figure's caveat", () => {
  const caveat = { id: "F-21", text: "החישוב לפי הריבית של היום.", line: "החישוב לפי הריבית של היום." };
  it("is a catch of its own, after its doubt, which its sheet says in words", () => {
    const v = computed(1, "nis", "F-21", { a: sourced(1) }, { today, caveat, flags: ["G-14"] });
    expect(kinds(v)).toEqual(["caveat", "flags"]);
    expect(sheetOf(v)).toContain(caveat.text);
    // a figure with no caveat and no other catch has none
    expect(kinds(computed(1, "nis", "F-21", { a: sourced(1) }, { today }))).toEqual([]);
  });
  it("said once around a figure, is left out of the figure's mark by the assumption it states, whatever its words", () => {
    const said: Catch[] = [{ kind: "caveat", id: "A-04", text: "ההפקדה עולה עם המחירים.", line: "ההפקדה עולה עם המחירים." }];
    expect(withoutParts([{ kind: "caveat", id: "A-04", text: "ההפקדה החודשית עולה כל חודש עם המחירים.", line: "ההפקדה החודשית עולה כל חודש עם המחירים." }], said)).toEqual([]);
    expect(withoutParts([{ kind: "caveat", id: "F-21", text: "ההפקדה עולה עם המחירים.", line: "ההפקדה עולה עם המחירים." }], said)).toHaveLength(1);
  });
  it("is not carried to a figure worked out from the one that has it", () => {
    const v = computed(1, "nis", "F-21", { a: sourced(1) }, { today, caveat });
    expect(kinds(computed(2, "nis", "F-08", { v }, { today }))).toEqual([]);
  });
  it("on a variable-rate deposit's interest says the rate is today's (and none on a fixed one)", () => {
    const offer = (kind: DbOffer["kind"]) => ({ kind, term: "y1", rate_offered: sourced(4, { unit: "pct_per_year" }), paidOut: false, exits: { exists: false }, breakTerm: "not_allowed" }) as unknown as DbOffer;
    const at = (kind: DbOffer["kind"]) => interestOn(offer(kind), 10000, sourced(10000), today);
    expect(at("variable")?.caveat?.text).toBe(depositBrowser.interest.variableNote.text);
    const variable = at("variable");
    if (!variable) throw new Error("the variable offer has no interest");
    expect(kinds(variable)).toEqual(["caveat"]);
    expect(at("fixed")?.caveat).toBeUndefined();
  });
});

describe("a catch two or more figures of a view, a list or a column carry", () => {
  const flagSays = (code: string) => flags[code]?.text ?? code;
  const flagged = (...codes: string[]) => computed(1, "nis", "F-08", { a: sourced(1) }, { today, flags: codes });
  it("is what two or more of them carry, a flag at a time, with the figures that carry it, or none named where all do; nothing for one figure", () => {
    const each = [flagged("G-14", "TXS-18"), flagged("G-14"), flagged("TXS-18", "G-14"), flagged("G-27")].map((v) => catchesOf(v, place));
    expect(repeatedCatches(each)).toEqual({ catches: [{ kind: "flags", codes: ["G-14"] }, { kind: "flags", codes: ["TXS-18"] }], of: [[0, 1, 2], [0, 2]] });
    const both = repeatedCatches(each.slice(0, 3));
    expect(both.catches).toEqual([{ kind: "flags", codes: ["G-14"] }, { kind: "flags", codes: ["TXS-18"] }]);
    expect(both.of).toEqual([null, [0, 2]]);
    expect(repeatedCatches(each.slice(0, 1))).toEqual({ catches: [], of: [] });
    expect(repeatedCatches([catchesOf(flagged("G-14"), place), []])).toEqual({ catches: [], of: [] });
  });
  it("says only what is true of each figure it holds for: an amount the figures share, and a wording for the figures that word it so", () => {
    const g20 = (amount: number, unread: boolean): Catch[] => [{ kind: "flags", codes: ["G-20"], amounts: { "G-20": amount }, ...(unread ? { forms: { "G-20": "unread" as const } } : {}) }];
    expect(repeatedCatches([g20(551, false), g20(551, false)])).toEqual({ catches: [g20(551, false)[0]], of: [null] });
    expect(repeatedCatches([g20(890, true), g20(551, true)])).toEqual({ catches: [{ kind: "flags", codes: ["G-20"], forms: { "G-20": "unread" } }], of: [null] });
    expect(repeatedCatches([g20(890, true), g20(551, false), g20(922, false)])).toEqual({
      catches: [{ kind: "flags", codes: ["G-20"], forms: { "G-20": "unread" } }, { kind: "flags", codes: ["G-20"] }],
      of: [[0], [1, 2]],
    });
  });
  it("leaves each figure's own \"?\": one with no other catch has none, one with another keeps it alone", () => {
    const { catches: said } = repeatedCatches([flagged("G-14"), flagged("G-14", "TXS-18")].map((v) => catchesOf(v, place)));
    const html = wrap(createElement(CatchesSaid, { catches: said }, createElement(Num, { key: "a", value: flagged("G-14") }), createElement(Num, { key: "b", value: flagged("G-14", "TXS-18") })));
    expect(html.match(/<button/g)).toHaveLength(1);
    expect(html).toContain('data-catch="flags"');
    expect(catchesOf(flagged("G-14", "TXS-18"), { ...place, said: new Set(["flag G-14"]) })).toEqual([{ kind: "flags", codes: ["TXS-18"] }]);
  });
  it("in a table's column is said once, in the column's head, and its cells keep only what is theirs", () => {
    const fees = [flagged("G-14"), flagged("G-14"), flagged("G-14", "TXS-18")];
    const html = wrap(createElement(ChartTable, { rowHead: "שנה", columns: [{ id: "f", head: "דמי ניהול", figures: { name: "דמי ניהול", values: fees } }], rows: fees.map((v, i) => ({ key: i, head: i + 1, cells: [createElement(Num, { value: v, size: "cell" })] })) }));
    const [head, body] = html.split("</thead>") as [string, string];
    expect(head.match(/data-catch-list/g)).toHaveLength(1);
    expect(body.match(/data-catch=/g)).toHaveLength(1);
  });
  it("is said once by a caution \"?\" whose sheet names what the figures are, which of them each catch holds for, and the catch", () => {
    const said = { catches: [{ kind: "flags" as const, codes: ["G-14"] }, { kind: "flags" as const, codes: ["TXS-18"] }], of: [null, ["פסגות", "מסד"]] };
    const mark = wrap(createElement(ListCatchMark, { said, name: "דמי ניהול", scope: "column" }));
    expect(mark).toContain("data-catch-list");
    expect(mark).toContain(`aria-label="${help.catchLabel.replace("{about}", "דמי ניהול")}"`);
    expect(wrap(createElement(ListCatchMark, { said: NO_VIEW_CATCHES, name: "דמי ניהול", scope: "column" }))).toBe("");
    const sheet = words(wrap(createElement(SheetContent, { item: { kind: "list-catch", name: "דמי ניהול", scope: "column", ...said }, data, headId: "h", descId: "d" })));
    expect(sheet).toContain("דמי ניהול");
    // each flag under its kind's chip (G-14 not known, TXS-18 an assumption), each with the figures it holds for: all of them, or the two it names
    expect(sheet.indexOf(help.kindChip["not-known"])).toBeLessThan(sheet.indexOf(flagSays("G-14")));
    expect(sheet.indexOf(help.kindChip.assumption)).toBeLessThan(sheet.indexOf(flagSays("TXS-18")));
    expect(sheet.indexOf(flagSays("G-14"))).toBeLessThan(sheet.indexOf(provenance.computed.listCatch.column));
    expect(sheet.indexOf(flagSays("TXS-18"))).toBeLessThan(sheet.indexOf(provenance.computed.listCatchOf("פסגות ומסד")));
    expect(sheet.indexOf(provenance.computed.listCatch.column)).toBeLessThan(sheet.indexOf(flagSays("TXS-18")));
    // where every catch holds for all of them, one line under the title says so
    const whole = words(wrap(createElement(SheetContent, { item: { kind: "list-catch", name: "דמי ניהול", scope: "column", catches: said.catches, of: [null, null] }, data, headId: "h", descId: "d" })));
    expect(whole.split(provenance.computed.listCatch.column)).toHaveLength(2);
    expect(whole.indexOf(provenance.computed.listCatch.column)).toBeLessThan(whole.indexOf(flagSays("G-14")));
  });
  it("says a reading's reason in the list's sheet too, before the rule's title", () => {
    const sheet = words(wrapWith(createElement(SheetContent, { item: { kind: "list-catch", name: "מס רווחי הון", scope: "column", catches: [{ kind: "reading", rules: ["TXF-11"] }], of: [null] }, data: readData as never, headId: "h", descId: "d" }), readData));
    expect(sheet.indexOf(numbers.reading)).toBeLessThan(sheet.indexOf(why));
    expect(sheet.indexOf(why)).toBeLessThan(sheet.indexOf("מחזיק רגיל ממוסה רק במכירה"));
  });
});

describe("a fund's own statement a figure rests on", () => {
  const statement: TaxIndexStatement = { term: "tax-index", index: "cpi", page: 7, quote: "x", source: { url: "https://example.org/annex.pdf", title: "נספח מס", publisher: "x", strength: "institution" }, checked: "2026-10-01" };
  it("is named as the fund's in the figure's catch sheet, with its document at the page and the day it was read", () => {
    const out = sheetOf(computed(1, "nis", "F-65", { a: sourced(1) }, { today, flags: ["G-14"], statements: [statement] }));
    expect(out).toContain(provenance.computed.statements);
    expect(out).toContain(provenance.computed.statement["tax-index"](statement));
    // the document by what it is, at its page, never its full citation
    expect(out).toContain(provenance.computed.statementDoc(provenance.computed.statementDocName.other, 7));
    expect(out).not.toContain("נספח מס");
    expect(out).toContain("1.10.2026");
  });
  it("a report naming the fund a foreign-investment fund is named by what its source says it is, the fund's report, at the page its address opens, never by its citation", () => {
    const title = "דוח שנתי 'קרן לדוגמה', עמ' 1, 'מאפיינים עיקריים של הקרן': 'הקרן היא קרן להשקעות חוץ'";
    const fif = { term: "foreign-investment-fund", currency: "USD", source: { url: "https://example.org/report.pdf#page=1", title, publisher: "x", strength: "institution", document: "annual-report" }, checked: "2026-10-01" } as const;
    const out = sheetOf(computed(1, "nis", "F-65", { a: sourced(1) }, { today, flags: ["G-14"], statements: [fif] }));
    expect(out).toContain(provenance.computed.statementDoc(provenance.computed.statementDocName.report, 1));
    expect(out).not.toContain("מאפיינים עיקריים");
  });
});

describe("a calculated figure whose sources' terms require a line beside them (the ECB's rates)", () => {
  const fx: FxSnapshot = { date: "2026-11-27", checked: "2026-11-28", perEur: { USD: 1.05, ILS: 3.8 }, attribution: "מקור: הבנק המרכזי האירופי (ECB). האתר חישב מהשערים שלו.", staleAfterDays: 5, sourceUrl: "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml" };
  const found = nisPer(fx, "USD", today);
  if (!found) throw new Error("the ECB publishes the dollar");
  const rate = found;
  it("draws as a sourced figure, a button that opens its sheet", () => {
    const html = wrap(createElement(Num, { value: rate }));
    expect(html).toMatch(/<button[^>]*class="[^"]*num-sourced/);
    expect(html).not.toContain("num-plain");
  });
  it("opens a sheet with what it is, the ECB's file with its rates' date, and the line its terms require", () => {
    const sheet = words(wrap(createElement(SheetContent, { item: { kind: "obliged", value: rate, catches: [] }, data, headId: "h", descId: "d" })));
    expect(sheet).toContain(rate.about ?? "no about");
    expect(sheet).toContain(fx.attribution);
    expect(sheet).toContain(provenance.computed.obliged.dated);
    expect(sheet).toContain("27.11.2026");
    expect(wrap(createElement(SheetContent, { item: { kind: "obliged", value: rate, catches: [] }, data, headId: "h", descId: "d" }))).toContain("ecb.europa.eu");
  });
  it("is any calculated figure that carries such a line, and only one", () => {
    const own = { ...computed(2, "nis", "F-08", { a: sourced(1) }, { today }), obligation: "שורה שהמקור מחייב." };
    expect(wrap(createElement(Num, { value: own }))).toMatch(/<button[^>]*class="[^"]*num-sourced/);
    expect(wrap(createElement(Num, { value: computed(2, "nis", "F-08", { a: sourced(1) }, { today }) }))).not.toContain("<button");
  });
});

describe("the mark after a figure, by its catches' kind for the reader", () => {
  const flagged = (...codes: string[]) => computed(1500, "nis", "F-08", { a: sourced(1000) }, { today, about: "מה נשאר", flags: codes });
  const stale = computed(1500, "nis", "F-08", { a: sourced(1000, { stale: { since: "2026-01-01", cadence: "monthly" } }) }, { today, about: "מה נשאר" });
  const markOf = (html: string) => /data-catch-mark="([^"]+)"/.exec(html)?.[1];
  // a calculated figure never comes into force after the page's date itself, so the clock's catch is given to the mark as a sheet's catch
  const marked = (catches: Catch[]) => wrap(createElement(CatchMark, { item: { kind: "catch", value: flagged(), catches }, about: "מה נשאר" }));
  const ahead = marked([{ kind: "ahead", from: "2027-07-01" }]);
  const glyphOf = (html: string) => /<svg[\s\S]*?<\/svg>/.exec(html.slice(html.indexOf("<button")))?.[0];
  it("is the '*' for an assumption, the '~' for something uncertain, the clock for a date, each its own drawing and none the '?'", () => {
    const assumption = wrap(createElement(Num, { value: flagged("TXS-18") }));
    const notKnown = wrap(createElement(Num, { value: flagged("G-14") }));
    const reading = wrap(createElement(Num, { value: computed(1, "nis", "F-08", {}, { today, labels: [{ code: "reading", ruleId: "TXF-08" }] }) }));
    const date = ahead;
    expect([assumption, notKnown, reading, date].map(markOf)).toEqual(["assumption", "uncertain", "uncertain", "date"]);
    const question = glyphOf(renderToStaticMarkup(createElement(ToggleMark, { onToggle: () => undefined })));
    const glyphs = [assumption, notKnown, date].map(glyphOf);
    expect(glyphs.every(Boolean)).toBe(true);
    expect(new Set([...glyphs, question]).size).toBe(4);
    // the reading and the not-known share the "~": the chip in the sheet says which
    expect(glyphOf(reading)).toBe(glyphOf(notKnown));
  });
  it("is one mark for a figure of two kinds: the '~' over the '*', which names both kinds", () => {
    const html = wrap(createElement(Num, { value: flagged("G-14", "TXS-18") }));
    expect(html.match(/<button/g)).toHaveLength(1);
    expect(markOf(html)).toBe("uncertain");
    expect(html).toMatch(/data-kinds="[^"]*not-known/);
    expect(html).toMatch(/data-kinds="[^"]*assumption/);
  });
  it("is the '~' for a figure that rests on what was not updated since a date: the clock is only for a date it changes on", () => {
    const html = wrap(createElement(Num, { value: stale }));
    expect(markOf(html)).toBe("uncertain");
    expect(html).toContain('data-kinds="stale"');
    expect(glyphOf(html)).toBe(glyphOf(wrap(createElement(Num, { value: flagged("G-14") }))));
  });
  it("is the '*' over the clock for a figure of both kinds", () => {
    const html = marked([{ kind: "ahead", from: "2027-07-01" }, { kind: "caveat", id: "F-21", text: "החישוב לפי הריבית של היום.", line: "החישוב לפי הריבית של היום." }]);
    expect(html.match(/<button/g)).toHaveLength(1);
    expect(markOf(html)).toBe("assumption");
  });
  // the drawing's look: a catch's mark is a filled circle in its kind's fill and ink, the word's "?" an outlined one
  const circleOf = (html: string) => /<button[^>]*class="([^"]*)"[^>]*>\s*<span aria-hidden="true" class="([^"]*)"/.exec(html);
  it("is a filled circle: the '~' in the caution ink on the caution fill, the '*' and the clock in the muted ink on a grey fill, and none outlined", () => {
    const [uncertain, assumption, date] = [...[flagged("G-14"), flagged("TXS-18")].map((v) => wrap(createElement(Num, { value: v }))), ahead].map(circleOf);
    expect(uncertain?.[1]).toMatch(/(^|\s)text-caution(\s|$)/);
    expect(uncertain?.[2]).toMatch(/(^|\s)bg-caution-subtle(\s|$)/);
    for (const m of [assumption, date]) {
      expect(m?.[1]).toMatch(/(^|\s)text-muted-foreground(\s|$)/);
      expect(m?.[2]).toMatch(/(^|\s)bg-secondary(\s|$)/);
    }
    for (const m of [uncertain, assumption, date]) expect(m?.[2]).not.toMatch(/(^|\s)border(\s|$)/);
  });
  it("leaves the '?' of a word an outlined circle with no fill", () => {
    for (const html of [renderToStaticMarkup(createElement(ToggleMark, { onToggle: () => undefined })), wrap(createElement(HelpMark, { about: "x", text: "y" }))]) {
      const circle = circleOf(html)?.[2];
      expect(circle).toMatch(/(^|\s)border(\s|$)/);
      expect(circle).not.toMatch(/(^|\s)bg-/);
    }
  });
});

describe("the catch sheet's kind chips", () => {
  it("are filled pills in their mark's fill and ink, the glyph before the words", () => {
    const chip = (kind: "reading" | "assumption") => renderToStaticMarkup(createElement(KindChip, { kind }));
    expect(chip("reading")).toMatch(/^<span class="[^"]*bg-caution-subtle[^"]*text-caution[\s"]/);
    expect(chip("assumption")).toMatch(/^<span class="[^"]*bg-secondary[^"]*text-muted-foreground[\s"]/);
    for (const html of [chip("reading"), chip("assumption")]) {
      expect(html).not.toMatch(/^<span class="[^"]*(^|\s)border(\s|")/);
      expect(html.indexOf("<svg")).toBeLessThan(html.indexOf(words(html).trim()));
    }
  });
  it("name a weak source by its strength's one word, never 'not known', and its callout does not say that word again", () => {
    const own = institutionSheet(computed(1500, "nis", "F-08", { "עמלת קנייה": company(25) }, { today }));
    expect(own).toContain(strength.institution.label);
    expect(own).not.toContain(help.kindChip["not-known"]);
    const second = sheetOf(computed(1, "nis", "F-08", { "ריבית": sourced(1, { source: { url: "https://example.org/x", title: "x", publisher: "x", strength: "secondary" } }) }, { today }));
    // the word once in the chip and once in the line over the inputs it names, never again as the callout's title
    const inLine = provenance.computed.weakInputs.secondary.split(strength.secondary.label).length - 1;
    expect(second.split(strength.secondary.label).length - 1).toBe(1 + inLine);
    expect(second).toContain(strength.secondary.line);
    expect(second).not.toContain(help.kindChip["not-known"]);
    // and the mark is still the amber "~"
    const mark = wrap(createElement(Num, { value: computed(1500, "nis", "F-08", { "ריבית": sourced(1, { source: { url: "https://example.org/x", title: "x", publisher: "x", strength: "secondary" } }) }, { today, about: "מה נשאר" }), size: "figure" }));
    expect(mark).toContain('data-catch-mark="uncertain"');
  });
  it("say an open source is not known", () => {
    const open = words(wrap(createElement(CatchSheet, { value: computed(1, "nis", "F-08", { a: sourced(1) }, { today }), catches: [{ kind: "open" }], exact: false, data, headId: "h", descId: "d" })));
    expect(open).toContain(help.kindChip["not-known"]);
    expect(open).toContain(strength.open.line);
  });
  it("head each part with its kind in words: an assumption, the site's reading, what is not known, a date", () => {
    const assumed = sheetOf(computed(1, "nis", "F-08", { a: sourced(1) }, { today, flags: ["TXS-18"] }));
    expect(assumed.indexOf(help.kindChip.assumption)).toBeGreaterThanOrEqual(0);
    expect(assumed.indexOf(help.kindChip.assumption)).toBeLessThan(assumed.indexOf(flags["TXS-18"]?.text ?? "none"));
    const read = sheetOf(computed(1, "nis", "F-08", {}, { today, labels: [{ code: "reading", ruleId: "TXF-08" }] }));
    expect(read).toContain(help.kindChip.reading);
    const notKnown = sheetOf(computed(1, "nis", "F-08", { a: sourced(1) }, { today, flags: ["G-14"] }));
    expect(notKnown.indexOf(help.kindChip["not-known"])).toBeLessThan(notKnown.indexOf(flags["G-14"]?.text ?? "none"));
    const stale = sheetOf(computed(1, "nis", "F-08", { a: sourced(1, { stale: { since: "2026-01-01", cadence: "monthly" } }) }, { today }));
    // a date's chip is the date
    expect(stale).toContain(`${provenance.stale.before} 01.01.2026`);
    expect(stale).not.toContain(help.kindChip.assumption);
  });
  it("say both kinds of a figure of two, the '~' kind first, each part under its own chip", () => {
    const out = sheetOf(computed(1, "nis", "F-08", { a: sourced(1) }, { today, flags: ["TXS-18", "G-14"] }));
    const [notKnown, assumption] = [out.indexOf(help.kindChip["not-known"]), out.indexOf(help.kindChip.assumption)];
    expect(notKnown).toBeGreaterThanOrEqual(0);
    expect(notKnown).toBeLessThan(out.indexOf(flags["G-14"]?.text ?? "none"));
    expect(out.indexOf(flags["G-14"]?.text ?? "none")).toBeLessThan(assumption);
    expect(assumption).toBeLessThan(out.indexOf(flags["TXS-18"]?.text ?? "none"));
  });
  it("head a doubt by its kind: the site's cautious reading under the reading's chip, what the person did not enter under 'not known'", () => {
    const groupsOf = (v: SiteValue) => [...wrap(createElement(CatchSheet, { value: v, catches: catchesOf(v, place), exact: false, data, headId: "h", descId: "d" })).matchAll(/data-kind="([^"]+)"/g)].map((m) => m[1]);
    const read = { code: "cautious", ruleId: "TXS-14", notKnown: "status" } as const;
    const entered = { code: "unknown-exchange", ruleId: "ETF-95", account: true, chosen: "least" } as const;
    // each doubt's opening words: a sheet sets the digits in its words apart
    const readSays = (numbers.readingDoubt["TXS-14"]?.status?.text ?? "none").slice(0, 30);
    const enteredSays = invest.customEntries.exchangeUnknownDoubt.least.text.slice(0, 30);
    const alone = sheetOf(computed(1, "nis", "F-65", {}, { today, labels: [read] }));
    expect(alone.indexOf(help.kindChip.reading)).toBeGreaterThanOrEqual(0);
    expect(alone.indexOf(help.kindChip.reading)).toBeLessThan(alone.indexOf(readSays));
    expect(groupsOf(computed(1, "nis", "F-65", {}, { today, labels: [read] }))).toEqual(["reading"]);
    // the chip says it is the site's reading, so its words do not say it again
    expect(alone).not.toContain("זו קריאה של האתר, לא מקור");
    const missing = sheetOf(computed(1, "nis", "F-65", {}, { today, labels: [entered] }));
    expect(missing.indexOf(help.kindChip["not-known"])).toBeGreaterThanOrEqual(0);
    expect(missing.indexOf(help.kindChip["not-known"])).toBeLessThan(missing.indexOf(enteredSays));
    expect(groupsOf(computed(1, "nis", "F-65", {}, { today, labels: [entered] }))).toEqual(["not-known"]);
    expect(wrap(createElement(Num, { value: computed(1, "nis", "F-65", {}, { today, labels: [entered] }) }))).toContain('data-kinds="not-known"');
    // both on one figure: each under its own chip, the reading first
    const both = sheetOf(computed(1, "nis", "F-65", {}, { today, labels: [entered, read] }));
    const at = [help.kindChip.reading, readSays, help.kindChip["not-known"], enteredSays].map((x) => both.indexOf(x));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });
  it("say a date the figure changes on after 'from' in the clock's grey, and the date what it rests on was last updated after 'not updated since' in the '~''s amber", () => {
    const html = wrap(createElement(CatchSheet, { value: computed(1, "nis", "F-08", { a: sourced(1) }, { today }), catches: [{ kind: "ahead", from: "2027-07-01" }, { kind: "stale", stale: { since: "2026-01-01" } }], exact: false, data, headId: "h", descId: "d" }));
    const out = words(html);
    expect(out).toMatch(new RegExp(`${help.aheadFrom}\\s*01\\.07\\.2027`));
    expect(out).toContain(`${provenance.stale.before} 01.01.2026`);
    // the '~' kinds come before the clock
    expect(out.indexOf("01.01.2026")).toBeLessThan(out.indexOf("01.07.2027"));
    const chipOf = (kind: string) => new RegExp(`data-kind="${kind}">\\s*<span class="([^"]*)"`).exec(html)?.[1];
    expect(chipOf("stale")).toMatch(/(^|\s)bg-caution-subtle(\s|$)/);
    expect(chipOf("date")).toMatch(/(^|\s)bg-secondary(\s|$)/);
  });
  it("head a fund's statement by the term it states: a stated tax index as an assumption, a document naming a foreign-investment fund as the site's reading", () => {
    const index: TaxIndexStatement = { term: "tax-index", index: "cpi", page: 7, quote: "x", source: { url: "https://example.org/annex.pdf", title: "נספח מס", publisher: "x", strength: "institution" }, checked: "2026-10-01" };
    const fif: ForeignInvestmentFundStatement = { term: "foreign-investment-fund", currency: "USD", source: { url: "https://example.org/report.pdf#page=3", title: "דוח שנתי", publisher: "x", strength: "institution", document: "annual-report" }, checked: "2026-10-01" };
    const out = sheetOf(computed(1, "nis", "F-65", { a: sourced(1) }, { today, statements: [index, fif] }));
    const at = [help.kindChip.reading, provenance.computed.statement["foreign-investment-fund"](fif), help.kindChip.assumption, provenance.computed.statement["tax-index"](index)].map((x) => out.indexOf(x));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });
  it("leave every flag's code out of the words and keep it in a data attribute", () => {
    const html = wrap(createElement(CatchSheet, { value: computed(1, "nis", "F-08", { a: sourced(1) }, { today }), catches: [{ kind: "flags", codes: ["G-14", "TXS-18", "TXF-OQ7"] }], exact: false, data, headId: "h", descId: "d" }));
    for (const code of ["G-14", "TXS-18", "TXF-OQ7"]) {
      expect(words(html)).not.toContain(code);
      expect(html).toContain(`data-flag="${code}"`);
    }
  });
});

describe("a list's sheet", () => {
  it("names what the figures a catch holds for are, never their values", () => {
    let said: ViewCatches = NO_VIEW_CATCHES;
    const Probe = () => {
      said = useViewCatches()([
        computed(66513, "nis", "F-08", { a: sourced(1) }, { today, about: "מס רווחי הון", flags: ["G-14", "TXS-18"] }),
        computed(17825, "nis", "F-08", { a: sourced(1) }, { today, about: "דמי ניהול", flags: ["TXS-18"] }),
        computed(5000, "nis", "F-08", { a: sourced(1) }, { today, about: "עמלות", flags: ["G-14"] }),
      ]);
      return null;
    };
    wrap(createElement(Probe));
    const sheet = words(wrap(createElement(SheetContent, { item: { kind: "list-catch", name: "הקבלה", scope: "list", ...said }, data, headId: "h", descId: "d" })));
    expect(sheet).toContain(provenance.computed.listCatchOf("מס רווחי הון ודמי ניהול"));
    expect(sheet).toContain(provenance.computed.listCatchOf("מס רווחי הון ועמלות"));
    for (const value of ["66,513", "17,825", "5,000"]) expect(sheet).not.toContain(value);
  });
  it("says a catch holds for some of the figures where those it holds for have no name", () => {
    const flagSays = (code: string) => flags[code]?.text ?? code;
    const sheet = words(wrap(createElement(SheetContent, { item: { kind: "list-catch", name: "הקבלה", scope: "list", catches: [{ kind: "flags", codes: ["G-14"] }, { kind: "flags", codes: ["TXS-18"] }], of: [null, []] }, data, headId: "h", descId: "d" })));
    expect(sheet.split(provenance.computed.listCatchSome)).toHaveLength(2);
    expect(sheet.indexOf(flagSays("TXS-18"))).toBeLessThan(sheet.indexOf(provenance.computed.listCatchSome));
    expect(sheet.indexOf(flagSays("G-14"))).toBeLessThan(sheet.indexOf(provenance.computed.listCatch.list));
  });
});

describe("the order of a sheet's kinds", () => {
  it("holds every kind for the reader once", () => {
    const every = [...(Object.keys(help.kindChip) as ReaderKind[]), "date", "stale"];
    expect([...KIND_ORDER].sort()).toEqual([...new Set(every)].sort());
    expect(new Set(KIND_ORDER).size).toBe(KIND_ORDER.length);
  });
  it("leaves no part of any kind out of a sheet, and heads them in its order", () => {
    const catches: Catch[] = [
      { kind: "ahead", from: "2027-07-01" },
      { kind: "caveat", id: "F-21", text: "החישוב לפי הריבית של היום.", line: "החישוב לפי הריבית של היום." },
      { kind: "stale", stale: { since: "2026-01-01" } },
      { kind: "weak", strength: "secondary", inputs: [] },
      { kind: "open" },
      { kind: "weak", strength: "institution", inputs: [] },
      { kind: "reading", rules: ["TXF-08"] },
    ];
    const html = wrap(createElement(CatchSheet, { value: computed(1, "nis", "F-08", { a: sourced(1) }, { today }), catches, exact: false, data, headId: "h", descId: "d" }));
    expect([...html.matchAll(/data-kind="([^"]+)"/g)].map((m) => m[1])).toEqual([...KIND_ORDER]);
  });
});
