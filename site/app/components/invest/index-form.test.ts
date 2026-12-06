// The form of an index the person adds (D44): a name and its gross total return in each of the last four calendar years, in the currency of
// the factsheet's table (method F-133 (c)). One parse makes the index or says what it lacks (`parseIndex`); the save is held until it makes
// one, the list beside the form saying what is missing. Under the years' question, where the index's provider prints them.
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { invest as copy } from "../../copy";
import { indexDraftOf, parseIndex, type IndexDraft } from "../../lib/index-draft";
import { yearsAsked } from "../../lib/index-years";
import type { CustomIndex } from "../../lib/invest";
import { IndexPanel } from "./index-form";

const t = "2026-12-05";
const c = copy.indexForm;
const filled = (d: IndexDraft, gross: readonly number[]): IndexDraft => ({ ...d, currency: "EUR", years: d.years.map((y, i) => ({ ...y, gross: gross[i] ?? null })) });
const ctx = { saved: null, customs: [], today: t };

describe("the years asked", () => {
  it("are the last four calendar years completed on the day, the latest first", () => {
    expect(yearsAsked(t)).toEqual([2025, 2024, 2023, 2022]);
    expect(yearsAsked("2027-01-01")).toEqual([2026, 2025, 2024, 2023]);
    expect(indexDraftOf(null, t).years.map((y) => y.year)).toEqual([2025, 2024, 2023, 2022]);
  });
});

describe("the one parse of the form (`parseIndex`)", () => {
  it("a new index lacks its currency and its years until both are given; a year below zero is a year", () => {
    const d = { ...indexDraftOf(null, t), name: "MSCI Europe" };
    expect(parseIndex(d, ctx)).toEqual({ kind: "missing", missing: ["currency-none", "years-none"] });
    expect(parseIndex({ ...filled(d, [20.07, 8.84, 16.15]), currency: "EUR" }, ctx)).toEqual({ kind: "missing", missing: ["years-none"] });
    const r = parseIndex(filled(d, [20.07, 8.84, 16.15, -9.42]), ctx);
    if (r.kind !== "complete") throw new Error("four years and a currency make the index");
    expect(r.index.years?.currency).toBe("EUR");
    expect(r.index.years?.rows.map((x) => [x.year, x.gross.value, x.gross.unit, x.gross.state])).toEqual([[2025, 20.07, "pct", "entered"], [2024, 8.84, "pct", "entered"], [2023, 16.15, "pct", "entered"], [2022, -9.42, "pct", "entered"]]);
  });
  it("a name is required, and not one another added index has; no index loses more than all of it in a year", () => {
    const d = filled(indexDraftOf(null, t), [1, 2, 3, 4]);
    expect(parseIndex({ ...d, name: "  " }, ctx)).toEqual({ kind: "missing", missing: ["name-empty"] });
    const saved = parseIndex({ ...d, name: "MSCI Europe" }, ctx);
    if (saved.kind !== "complete") throw new Error("saved");
    expect(parseIndex({ ...d, name: "MSCI Europe" }, { ...ctx, customs: [saved.index] })).toEqual({ kind: "missing", missing: ["name-taken"] });
    expect(parseIndex({ ...filled(d, [1, 2, 3, -101]), name: "x" }, ctx)).toEqual({ kind: "missing", missing: ["years-none"] });
  });
  it("an edit keeps the index's id and day, and a year left as it was the day it was typed", () => {
    const first = parseIndex({ ...filled(indexDraftOf(null, "2026-03-01"), [1, 2, 3, 4]), name: "MSCI Europe" }, { ...ctx, today: "2026-03-01" });
    if (first.kind !== "complete") throw new Error("first");
    const draft = indexDraftOf(first.index, t);
    expect(draft.years.map((y) => y.gross)).toEqual([1, 2, 3, 4]);
    const edited = parseIndex({ ...draft, name: "MSCI Europe (EUR)", years: draft.years.map((y, i) => (i === 0 ? { ...y, gross: 1.5 } : y)) }, { saved: first.index, customs: [first.index], today: t });
    if (edited.kind !== "complete") throw new Error("edited");
    expect([edited.index.id, edited.index.added]).toEqual([first.index.id, "2026-03-01"]);
    expect(edited.index.years?.rows.map((r) => r.gross.checked)).toEqual([t, "2026-03-01", "2026-03-01", "2026-03-01"]);
  });
  it("an index saved before the form asked its years opens asking the four years of today", () => {
    const old: CustomIndex = { id: "custom-old", name: "Old", added: "2026-01-01", years: null };
    const d = indexDraftOf(old, t);
    expect([d.currency, d.years.map((y) => [y.year, y.gross])]).toEqual([null, [[2025, null], [2024, null], [2023, null], [2022, null]]]);
    expect(parseIndex(d, { saved: old, customs: [old], today: t })).toEqual({ kind: "missing", missing: ["currency-none", "years-none"] });
  });
});

describe("the form as drawn", () => {
  const draw = (index: CustomIndex | null) => renderToString(createElement(IndexPanel, { headId: "h", index, customs: [], data: null, fundsOn: 0, writable: true, onSave: () => undefined, onCancel: () => undefined }));
  it("a new index: its name and its years with the currency of the table, no region, yield or publisher; the years missing beside, and the saves held", () => {
    const html = draw(null);
    for (const w of [c.steps.name, c.steps.years.replace("?", ""), c.currency, c.currencyNames.EUR, c.currencyNames.USD, "2025", "2022", c.reach.years, c.reach.yearsMissing]) expect(html, w).toContain(w);
    for (const w of ["איפה החברות במדד", "תשואת הדיבידנד", "מי מפרסם"]) expect(html, w).not.toContain(w);
    // both saves beside the form, and on a phone the one under it and the bar's
    expect((html.match(/disabled=""/g) ?? []).length).toBe(4);
  });
  it("its factsheet search opens once the name is typed, in a new tab, with the gross version asked", () => {
    const html = draw({ id: "custom-msci-europe", name: "MSCI Europe", added: t, years: null });
    expect(html).toContain('target="_blank"');
    expect(html).toContain(encodeURIComponent('"MSCI Europe" factsheet gross'));
  });
  it("the search's words are one run in the button, so the space before the name stays and they wrap as one sentence", () => {
    const html = draw({ id: "custom-msci-europe", name: "MSCI Europe", added: t, years: null });
    const inner = /<a [^>]*target="_blank"[^>]*>(.*?)<\/a>/.exec(html.replaceAll("<!-- -->", ""))?.[1] ?? "";
    // the button is a flex box: each child is a box of its own, its edge spaces dropped, so the words are one child
    expect(inner).toMatch(/^<span>[^<]*<span[^>]*>.*<\/span>[^<]*<\/span>$/);
    expect(inner).toContain(`${c.search.before} <span`);
  });
  const named = (name: string): string => draw({ id: "custom-x", name, added: t, years: null }).replaceAll("<!-- -->", "");
  // the words as the markup holds them ("S&P" is "S&amp;P" there)
  const marked = (words: string): string => words.replaceAll("&", "&amp;");
  it.each([
    ["MSCI Europe", "msci", "factsheet gross"],
    ["S&P 500 Equal Weight", "sp", "total return factsheet"],
    ["FTSE All-World", "ftse", "factsheet"],
    ["Russell 2000", "ftse", "factsheet"],
    ["Nasdaq-100", "nasdaq", "total return factsheet"],
    ["Solactive US Large Cap", "solactive", "TR factsheet"],
    ["EURO STOXX 50", "generic", "factsheet gross"],
    ["תל אביב 35", "generic", "factsheet gross"],
  ] as const)("%s: under the years' question its provider's way to the yearly table (%s), and the search in its words", (name, provider, words) => {
    const html = named(name);
    expect(html).toContain(marked(c.where[provider]));
    for (const other of Object.values(c.where)) if (other !== c.where[provider]) expect(html).not.toContain(marked(other));
    expect(html).toContain(marked(c.search.after[provider]));
    expect(html).toContain(encodeURIComponent(`"${name}" ${words}`));
  });
  it("a new index, no name yet: the general way, and no search", () => {
    const html = draw(null);
    expect(html).toContain(c.where.generic);
    expect(html).not.toContain('target="_blank"');
  });
  it("the general way promises no yearly table: it says some providers print none", () => {
    expect(c.where.generic).toContain("יש ספקים שלא מדפיסים");
  });
});
