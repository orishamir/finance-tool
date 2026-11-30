// A bank's products show as the page shows them at every bank: a savings plan or a deposit in the table however many the bank has, a
// current account as its card; and a table of plans that all share a term says it. What the table shows of each deposit or plan, in its
// row, its fold or the box of what every row shares, says what each value is: a figure, a word, "unknown", or an open question with its
// lock, never the record's own "null" (Hapoalim's WIN WIN printed "null" as its tax, a best-of deposit no tax rule covers yet).
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { buildInstitution } from "../../lib/institutions.server";
import { loadDepositTerms } from "../../lib/instruments.server";
import { loadRules } from "../../lib/data.server";
import { sharedFacts, tableRows, type TableRow } from "../../lib/bank-table";
import { depositKindRules, depositLabels, exitTiming, exitWords, onlyAtExits, printedQuotes } from "../../lib/deposit-kind";
import { companyPage as w, numbers, r4catalogue, strength } from "../../copy";
import { ProvenanceProvider, openQuestionOf } from "../provenance";
import { ValueSheet } from "../provenance-sheets";
import { bankView } from "../decoder/institutions/page";
import type { ProductGroup, ProductRowData } from "../decoder/institutions/types";
import { BankTable, rowDetail } from "./bank-views";

const data = { rules: {}, terms: {}, dimensions: {}, today: "2026-11-30" };
const allRules = loadRules();
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const markup = (node: ReactNode) => renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data } as never, node)));
const pages = [...new Set(loadDepositTerms().map((d) => d.bank))].flatMap((id) => buildInstitution(id) ?? []);

/** Every table of deposits or savings plans, with the rules its own page loads, as the page renders it (an empty set hid a missing BANK-21). */
const tables = pages.flatMap((page) => page.groups.filter((g) => bankView(g) === "table").map((g) => ({ bank: page.id, g, known: new Set(Object.keys(page.rules)) })));
type Table = (typeof tables)[number];
const kindOf = (g: ProductGroup) => (g.wrapperId === "bank-deposit" ? "deposits" : "savings");

/**
 * What the table shows of each of its rows: what stands over the rows (the box of what every row shares), the row as a phone shows it (the
 * name and its labels, the facts no box says, the rates), and its fold, opened. The phone's rows come before the table's in the page, each
 * from its first record's anchor to the next row's; the fold is built only once opened, so it is rendered apart.
 */
function seen(t: Table): { row: TableRow; html: string }[] {
  const html = markup(createElement(BankTable, { kind: kindOf(t.g), products: t.g.products, known: t.known, asOf: t.g.asOf }));
  const rows = tableRows(t.g.products);
  const shared = sharedFacts(t.g.products);
  const phone = html.slice(0, html.indexOf("<table"));
  const anchor = (row: TableRow) => phone.indexOf(`id="product-${row.lines[0]?.id ?? ""}"`);
  const at = rows.map(anchor).sort((a, b) => a - b);
  expect(at[0], t.bank).toBeGreaterThan(0);
  const head = phone.slice(0, at[0]);
  return rows.map((row) => {
    const from = anchor(row);
    const to = at.find((x) => x > from) ?? phone.length;
    const fold = rowDetail(row, shared, t.known);
    return { row, html: head + phone.slice(from, to) + (fold ? markup(fold.body) : "") };
  });
}
const all = tables.flatMap((t) => seen(t).map((s) => ({ ...s, t })));
const find = (id: string) => {
  const s = all.find((x) => x.row.lines.some((p) => p.id === id));
  if (!s) throw new Error(`no row holds ${id}`);
  const p = s.row.lines.find((x) => x.id === id);
  if (!p) throw new Error(`no record ${id}`);
  return { ...s, p };
};

describe("a bank's products", () => {
  it("show a current account as a card and every deposit or savings plan in the table, however many", () => {
    const groups = pages.flatMap((p) => p.groups.map((g) => ({ id: p.id, g })));
    expect(groups.some(({ g }) => g.products.length === 1 && !g.products[0]?.currentAccount)).toBe(true);
    for (const { id, g } of groups) expect(bankView(g), `${id} ${g.wrapperId}`).toBe(g.products.every((x) => x.currentAccount) ? "card" : "table");
  });

  it("say a term every plan in the table shares, in the words of a table of one where it has one row", () => {
    const one = pages.find((p) => p.id === "one-zero")?.groups.find((g) => g.wrapperId === "savings-plan");
    if (!one) throw new Error("One Zero has no savings plans");
    expect(one.products).toHaveLength(1);
    const html = markup(createElement(BankTable, { kind: "savings", products: one.products, known: new Set<string>(), asOf: one.asOf }));
    expect(text(html)).toContain(`${w.deposits.say.term} 12 חודשים`);
    expect(text(html)).toContain(w.deposits.sharedPlan);
    expect(text(html)).not.toContain(w.deposits.sharedPlans);
    expect(text(html)).not.toContain(w.deposits.say.unlinked.plans);
  });
});

describe("a bank's table of deposits or savings plans", () => {
  it("never prints a record's null or undefined", () => {
    expect(all.flatMap((s) => s.row.lines).length).toBeGreaterThan(20);
    const bad = all.filter((s) => /\b(null|undefined|NaN)\b/.test(text(s.html))).map((s) => s.row.key);
    expect(bad).toEqual([]);
  });

  it("shows a tax no rule covers as an open question", () => {
    const winWin = find("hapoalim-win-win-leshana");
    expect(text(winWin.html)).toContain(strength.open.label);
    // the value names its question, and neither its sheet nor its label calls it sourced
    expect(openQuestionOf(winWin.p.taxBucket)).toBe("TXI OQ19");
    expect(winWin.html).not.toMatch(new RegExp(`aria-label="${strength.open.label}, ${numbers.legend.sourced}`));
    const sheet = markup(createElement(ValueSheet, { value: winWin.p.taxBucket, exact: false, data, headId: "h", descId: "d" }));
    expect(text(sheet)).not.toContain(numbers.legend.sourced);
    expect(text(sheet)).toContain(strength.open.line);
  });

  // Mizrahi-Tefahot 287 can be left any day after its first week, and its card said "אין"
  it("says a deposit's exit points as its record has them", () => {
    const daily = find("mizrahi-tefahot-rimonim-yomi-prime-shana-287");
    expect(daily.p.exitPoints).toMatchObject({ exists: true, everyMonths: null });
    const exits = (s: { html: string }) => /תחנות יציאה:\s*([^<.·]*)/.exec(s.html)?.[1]?.trim();
    expect(exits(daily)).toBe(r4catalogue.exits.someCard);
    const said = (p: ProductRowData) => (p.exitPoints.exists && exitTiming(p.exitPoints) === null && p.conditions ? r4catalogue.exits.someCard : exitWords(p.exitPoints));
    for (const s of all) for (const p of s.row.lines) expect(text(s.html), p.id).toContain(`${r4catalogue.labels.exits}: ${said(p)}`);
    expect(exitWords({ exists: true, everyMonths: 1, firstMonths: null })).toBe("כל חודש");
    expect(exitWords({ exists: true, everyMonths: 3, firstMonths: null })).toBe("כל 3 חודשים");
  });

  // A deposit that cannot be broken but has exits says the money comes out only at them: over the table when every deposit there does,
  // else on its own row, beside the box's "אין אפשרות שבירה" ("אין אפשרות שבירה" alone read as locked money).
  it("says a deposit that cannot be broken comes out only at its exits", () => {
    const said = (id: string) => text(find(id).html);
    const daily = "mizrahi-tefahot-rimonim-yomi-prime-shana-287";
    expect(said(daily)).toContain(r4catalogue.breakWord.not_allowed);
    expect(said(daily)).toContain(r4catalogue.onlyAtExits);
    for (const s of all)
      for (const p of s.row.lines) {
        const at = onlyAtExits(p.breakTerms.penalty, p.exitPoints.exists);
        if (at) expect(text(s.html), p.id).toMatch(new RegExp(`${r4catalogue.onlyAtExits}|${r4catalogue.breakAtExits}`));
        if (!p.exitPoints.exists) expect(text(s.html), p.id).not.toContain(r4catalogue.onlyAtExits);
      }
  });

  // the cards did not say what sets a deposit apart
  it("labels a deposit's kind and prints the bank's conditions and doubt, never its English notes", () => {
    for (const s of all) {
      for (const p of s.row.lines) {
        for (const v of p.variant) expect(s.html, `${p.id} ${v}`).toContain(`data-label="deposit-${v.replace(/_/g, "-")}"`);
        if (p.conditions) expect(text(s.html), p.id).toContain(r4catalogue.conditionsLead);
        if (p.doubt) expect(text(s.html), p.id).toContain(p.doubt.slice(0, 12));
        for (const q of [...p.breakTerms.quotes, p.conditions ?? "", p.doubt ?? ""]) expect(q, p.id).not.toMatch(/[A-Za-z]{3,}\s+[A-Za-z]{3,}/);
      }
      // the records' working notes are English: no Latin sentence reaches a row, its fold or the box over the rows
      expect(text(s.html), s.row.key).not.toMatch(/\b(Printed|Read|Conditions|DOUBT|Nominal)\b/);
    }
    const closed = find("discount-shana-kvua-kol-habankim-0513");
    expect(text(closed.html)).toContain("רק למי שאין לו חשבון עו״ש בדיסקונט");
    // the label's sheet gives its rule: the page loads the rules its labels cite (BANK-21 was missing)
    expect(depositLabels(closed.p.variant, closed.t.known, closed.p.table).find((l) => l.id === "deposit-closed-system")?.rests.rules).toEqual(["BANK-21"]);
    for (const s of all) for (const p of s.row.lines) for (const id of depositKindRules(p.variant).filter((id) => allRules[id])) expect(s.t.known.has(id), `${p.id} ${id}`).toBe(true);
    expect(find("discount-kvua-leshana-mivtza-0183").p.variant).toContain("campaign");
    const litchi = find("mizrahi-tefahot-litchi-kvua-shana-189");
    // the doubt travels as the rate's own, and the Hebrew note that only said it again is left out
    expect(litchi.p.rate.doubt).toBe(litchi.p.doubt);
    expect(litchi.p.rate.notes).toBe("");
  });

  it("quotes only the bank's own words about a break", () => {
    expect(printedQuotes("Current account: money is available at any time; no break mechanism is printed.")).toEqual([]);
    const d = find("discount-shana-kvua-kol-habankim-0513");
    expect(d.p.breakTerms.quotes[0]).toBe("אפשרות לשבירת פיקדון: קיימת עם קנס שבירה");
    expect(d.p.breakTerms.quotes.some((q) => q.includes("תיתכן פגיעה בקרן הפיקדון"))).toBe(true);
    for (const q of d.p.breakTerms.quotes) expect(text(d.html)).toContain(q);
  });
});
