// A bank's products show as the page shows them at every bank: a savings plan or a deposit in the table however many the bank has, a
// current account as its card; a table of plans says each plan's term, on a phone too, or the term they all share, and a table of one row
// speaks of the one plan or deposit. What the table shows of each deposit or plan, on a phone and on a computer, in its row, its fold or
// the box of what every row shares, says what each value is: a figure, a word, "unknown", or an open question with its lock, never the
// record's own "null" (Hapoalim's WIN WIN printed "null" as its tax, a best-of deposit no tax rule covers yet).
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { buildInstitution } from "../../lib/institutions.server";
import { loadDepositTerms } from "../../lib/instruments.server";
import { loadRules } from "../../lib/data.server";
import { type Shared, type TableRow } from "../../lib/bank-table";
import { depositKindRules, depositLabels, exitTiming, exitWords, onlyAtExits, printedQuotes, termWords } from "../../lib/deposit-kind";
import { companyPage as w, numbers, r4catalogue, strength } from "../../copy";
import { ProvenanceProvider, openQuestionOf } from "../provenance";
import { ValueSheet } from "../provenance-sheets";
import { BankProduct, bankView } from "../decoder/institutions/page";
import type { ProductGroup, ProductRowData } from "../decoder/institutions/types";
import { BankTable, rowDetail, tableModel } from "./bank-views";

const data = { rules: {}, terms: {}, dimensions: {}, today: "2026-11-30" };
const allRules = loadRules();
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
/** The words as they run on, a figure's element joined to the full stop after it ("התקופה: 12 חודשים."). */
const joined = (html: string) => html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ");
const markup = (node: ReactNode) => renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data } as never, node)));
const pages = [...new Set(loadDepositTerms().map((d) => d.bank))].flatMap((id) => buildInstitution(id) ?? []);

/** Every table of deposits or savings plans, with the rules its own page loads, as the page renders it (an empty set hid a missing BANK-21). */
const tables = pages.flatMap((page) => page.groups.filter((g) => bankView(g) === "table").map((g) => ({ bank: page.id, g, known: new Set(Object.keys(page.rules)) })));
const kindOf = (g: ProductGroup) => (g.wrapperId === "bank-deposit" ? "deposits" : "savings");

/** A row's part of one view of the table (the phone's rows or the computer's), from its first record's anchor to the next row's, after what
 *  stands in that view before the first row (over the phone's rows, the box of what every row shares; in the table, its heads). */
function rowsIn(part: string, rows: readonly TableRow[], where: string): (row: TableRow) => string {
  const anchor = (row: TableRow) => part.indexOf(`id="product-${row.lines[0]?.id ?? ""}"`);
  const at = rows.map(anchor).sort((a, b) => a - b);
  expect(at[0], where).toBeGreaterThan(0);
  const head = part.slice(0, at[0]);
  return (row) => {
    const from = anchor(row);
    return head + part.slice(from, at.find((x) => x > from) ?? part.length);
  };
}

/**
 * What the table shows of each of its rows, on a phone (`html`) and on a computer (`table`): what stands over the rows (the box of what
 * every row shares), the row (the name and its labels, the facts no box says, the rates; a computer's heads say what each cell is), and its
 * fold, opened. The phone's rows come before the table in the page; the fold is built only once opened, so it is rendered apart, from the
 * facts the table itself builds (`tableModel`).
 */
function seen(kind: "deposits" | "savings", products: readonly ProductRowData[], known: ReadonlySet<string>, where: string, asOf: ProductGroup["asOf"] = null): readonly { readonly row: TableRow; readonly shared: Shared; readonly html: string; readonly table: string }[] {
  const html = markup(createElement(BankTable, { kind, products, known, asOf }));
  const { rows, shared } = tableModel(products);
  const cut = html.indexOf("<table");
  const phone = rowsIn(html.slice(0, cut), rows, where);
  const table = rowsIn(html.slice(cut), rows, where);
  // the computer's view holds what stands over the phone's rows too: the box of what every row shares
  const box = html.slice(0, html.indexOf('id="product-'));
  return rows.map((row) => {
    const fold = rowDetail(row, shared, known);
    const folded = fold ? markup(fold.body) : "";
    return { row, shared, html: phone(row) + folded, table: box + table(row) + folded };
  });
}
const all = tables.flatMap((t) => seen(kindOf(t.g), t.g.products, t.known, t.bank, t.g.asOf).map((s) => ({ ...s, t })));
/** Both views of a row: a phone's and a computer's. */
const views = (s: { readonly html: string; readonly table: string }) => [{ on: "phone", html: s.html }, { on: "computer", html: s.table }];
const find = (id: string) => {
  const s = all.find((x) => x.row.lines.some((p) => p.id === id));
  if (!s) throw new Error(`no row holds ${id}`);
  const p = s.row.lines.find((x) => x.id === id);
  if (!p) throw new Error(`no record ${id}`);
  return { ...s, p };
};

const groupsOf = (wrapperId: string) => pages.flatMap((page) => page.groups.filter((g) => g.wrapperId === wrapperId));
const firstOf = (wrapperId: string): { readonly g: ProductGroup; readonly p: ProductRowData } => {
  const g = groupsOf(wrapperId).find((x) => x.products.length > 0);
  const p = g?.products[0];
  if (!g || !p) throw new Error(`no bank has a ${wrapperId}`);
  return { g, p };
};
/** A fixed unlinked savings plan and deposit: a live record, its linkage set, so the box has a linkage to say. */
const plan: ProductRowData = { ...firstOf("savings-plan").p, linkage: "none" };
const deposit: ProductRowData = { ...firstOf("bank-deposit").p, linkage: "none" };
const said = (kind: "deposits" | "savings", products: readonly ProductRowData[]) => joined(markup(createElement(BankTable, { kind, products, known: new Set<string>(), asOf: null })));
const termSaid = (p: ProductRowData) => termWords(p.term) ?? r4catalogue.term.none;

describe("a bank's products", () => {
  it("show a savings plan or a deposit in the table however many the bank has, and a current account as its card", () => {
    const known = new Set<string>();
    // a group of one plan, as One Zero's
    const one = { ...firstOf("savings-plan").g, products: [plan] };
    const html = markup(createElement(BankProduct, { g: one, known }));
    expect(html).not.toContain("<article");
    expect(html.slice(html.indexOf("<table"))).toContain(`id="product-${plan.id}"`);
    const current = firstOf("current-account");
    const card = markup(createElement(BankProduct, { g: { ...current.g, products: [current.p] }, known }));
    expect(card).toMatch(new RegExp(`<article[^>]*id="product-${current.p.id}"`));
    expect(card).not.toContain("<table");
    // a group with no record is no card
    expect(bankView({ ...current.g, products: [] })).not.toBe("card");
    expect(markup(createElement(BankProduct, { g: { ...current.g, products: [] }, known }))).not.toContain("<article");
  });

  it("speak of the one plan or deposit in a table of one row, however many amounts it has", () => {
    const one = said("savings", [plan]);
    expect(one).toContain(w.deposits.sharedPlan);
    expect(one).toContain(w.deposits.say.unlinked.plan);
    expect(one).not.toContain(w.deposits.sharedPlans);
    expect(one).not.toContain(w.deposits.say.unlinked.plans);
    // one plan at two amounts is one row: the box speaks of one plan, as the count over it does
    const amounts = [
      { ...plan, id: `${plan.id}-a`, amountMin: { ...plan.amountMin, value: 1000 } },
      { ...plan, id: `${plan.id}-b`, amountMin: { ...plan.amountMin, value: 50000 } },
    ];
    expect(tableModel(amounts).rows).toHaveLength(1);
    const two = said("savings", amounts);
    expect(two).toContain(w.units.plans(1));
    expect(two).toContain(w.deposits.sharedPlan);
    expect(two).toContain(w.deposits.say.unlinked.plan);
    expect(two).not.toContain(w.deposits.sharedPlans);
    const dep = said("deposits", [deposit]);
    expect(dep).toContain(w.deposits.sharedDeposit);
    expect(dep).toContain(w.deposits.say.unlinked.deposit);
    expect(dep).not.toContain(w.deposits.sharedDeposits);
    expect(dep).not.toContain(w.deposits.say.unlinked.deposits);
  });

  it("say the term every plan in a table shares, or that it has none", () => {
    expect(said("savings", [plan])).toContain(`${w.deposits.say.term} ${termSaid(plan)}.`);
    const none = { ...plan, term: { ...plan.term, value: null } };
    expect(said("savings", [none])).toContain(`${w.deposits.say.term} ${r4catalogue.term.none}.`);
  });

  // Jerusalem's two plans, of 216 and 60 months, showed their terms on a computer only
  it("say each plan's term on its row, on a phone and on a computer, where the plans differ in it", () => {
    const plans = [
      { ...plan, id: `${plan.id}-short`, term: { ...plan.term, value: 60, unit: "months" } },
      { ...plan, id: `${plan.id}-long`, term: { ...plan.term, value: 216, unit: "months" } },
    ] as ProductRowData[];
    const rows = seen("savings", plans, new Set<string>(), "two terms");
    expect(rows).toHaveLength(2);
    for (const s of rows) for (const p of s.row.lines) for (const v of views(s)) expect(text(v.html), `${p.id} ${v.on}`).toContain(termSaid(p));
  });
});
describe("a bank's table of deposits or savings plans", () => {
  it("never prints a record's null or undefined", () => {
    expect(all.flatMap((s) => s.row.lines).length).toBeGreaterThan(20);
    const bad = all.flatMap((s) => views(s).filter((v) => /\b(null|undefined|NaN)\b/.test(text(v.html))).map((v) => `${s.row.key} ${v.on}`));
    expect(bad).toEqual([]);
  });

  it("says each plan's term, in its row or over the table", () => {
    for (const s of all.filter((x) => kindOf(x.t.g) === "savings"))
      for (const p of s.row.lines)
        for (const v of views(s)) expect(joined(v.html), `${p.id} ${v.on}`).toContain(s.shared.term ? `${w.deposits.say.term} ${termSaid(p)}.` : termSaid(p));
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
    const exits = (s: { readonly html: string }) => /תחנות יציאה:\s*([^<.·]*)/.exec(s.html)?.[1]?.trim();
    expect(exits(daily)).toBe(r4catalogue.exits.someCard);
    const said = (p: ProductRowData) => (p.exitPoints.exists && exitTiming(p.exitPoints) === null && p.conditions ? r4catalogue.exits.someCard : exitWords(p.exitPoints));
    for (const s of all)
      for (const p of s.row.lines) {
        expect(text(s.html), p.id).toContain(`${r4catalogue.labels.exits}: ${said(p)}`);
        // on a computer the exits are a column, its head over the cell, unless the box over the table says them
        expect(text(s.table), p.id).toContain(s.shared.exits ? `${r4catalogue.labels.exits}: ${said(p)}` : r4catalogue.labels.exits);
        if (!s.shared.exits) expect(text(s.table.slice(s.table.indexOf(`id="product-${p.id}"`))), p.id).toContain(said(p));
      }
    expect(exitWords({ exists: true, everyMonths: 1, firstMonths: null })).toBe("כל חודש");
    expect(exitWords({ exists: true, everyMonths: 3, firstMonths: null })).toBe("כל 3 חודשים");
  });

  // A deposit that cannot be broken but has exits says the money comes out only at them: over the table when every deposit there does,
  // else on its own row, beside the box's "אין אפשרות שבירה" ("אין אפשרות שבירה" alone read as locked money).
  it("says a deposit that cannot be broken comes out only at its exits", () => {
    const daily = find("mizrahi-tefahot-rimonim-yomi-prime-shana-287");
    for (const v of views(daily)) {
      expect(text(v.html), v.on).toContain(r4catalogue.breakWord.not_allowed);
      // the cell's two sentences, each with its full stop
      expect(text(v.html), v.on).toContain(`${r4catalogue.exits.someCard}. ${r4catalogue.onlyAtExits}.`);
    }
    for (const s of all)
      for (const p of s.row.lines)
        for (const v of views(s)) {
          if (onlyAtExits(p.breakTerms.penalty, p.exitPoints.exists)) expect(text(v.html), `${p.id} ${v.on}`).toContain(r4catalogue.onlyAtExits);
          if (!p.exitPoints.exists) expect(text(v.html), `${p.id} ${v.on}`).not.toContain(r4catalogue.onlyAtExits);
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
