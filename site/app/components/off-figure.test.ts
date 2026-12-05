// A catch shows only where it could change which option comes out ahead, or moves a figure by at least P-01 (design.md, "Say a catch only
// where it earns it"). A card that never does is said in the step-by-step explanation or kept, its words in place for a page that may need
// them, and no figure carries a mark for it.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { flagCard, flags, r4catalogue } from "../copy";
import { sharedFacts } from "../lib/bank-table";
import type { ProductRowData } from "./decoder/institutions/types";
import { computed, sheetFlags, stepSentences, type SiteValue } from "../lib/value";
import { Num, ProvenanceProvider, catchesOf, type CatchPlace } from "./provenance";
import { rowDetail } from "./company/bank-views";

const today = "2026-12-03";
const data = { rules: {}, terms: {}, dimensions: {}, today };
const place: CatchPlace = { today, figure: true, staleSaid: false, aheadSaid: false, onPage: (v) => v };
const source = (strength: "primary" | "institution"): SiteValue => ({ value: 1, unit: "nis", source: { url: "https://example.org/x", title: "x", publisher: "x", strength }, checked: today, effective_from: null, effective_to: null, update_rule: "market", state: "sourced" });
const flagged = (...codes: readonly string[]) => computed(1, "nis", "F-08", { a: source("primary") }, { today, flags: codes });
/** The figure as drawn, without the provider's closed sheet after it. */
const markOf = (v: SiteValue) => renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data } as never, createElement(Num, { value: v })))).split("<dialog")[0];

/** The flags kept off every figure, and where each is said instead. */
const OFF: Record<string, "steps" | "kept"> = {
  "TXS-OQ26": "kept",
  "TXF-OQ10": "kept",
  "TXF-OQ34": "kept",
  "TXG-OQ17": "kept",
  "KGL-OQ15": "kept",
  "G-21": "steps",
  "G-09": "steps",
};

describe("a card kept off the figures", () => {
  for (const [code, said] of Object.entries(OFF)) {
    it(`${code}: no figure carries a mark for it, and its words stay in copy.ts`, () => {
      expect(sheetFlags(flagged(code))).toEqual([]);
      expect(catchesOf(flagged(code), place)).toEqual([]);
      expect(markOf(flagged(code))).not.toContain("<button");
      // the card that says it (`flagCard`) is kept off the figures that way, and its words are in copy.ts
      expect(flags[flagCard(code)]?.said).toBe(said);
      expect(flags[flagCard(code)]?.text.length).toBeGreaterThan(0);
    });
  }
  it("G-21 says under the receipt's tax line that the tax is the one after the annual return, once however often it is raised", () => {
    expect(stepSentences(flagged("G-21", "G-21"))).toEqual([flags["G-21"]?.step]);
    expect(flags["G-21"]?.step).toBe("זה המס אחרי הדוח השנתי.");
  });
  it("G-09's 15% is said by the makam's own tax line, which names the rate it applies, and adds no sentence", () => {
    expect(stepSentences(flagged("G-09"))).toEqual([]);
  });
  it("a figure that still earns a mark keeps it beside one kept off", () => {
    expect(sheetFlags(flagged("G-21", "G-14"))).toEqual(["G-14"]);
    expect(markOf(flagged("G-21", "G-14"))).toContain("<button");
  });
});

describe("a calculated figure worked out from a company's document", () => {
  it("carries no caution for it, at a line's size or a headline's", () => {
    const v = computed(1, "nis", "F-08", { a: source("institution") }, { today });
    expect(catchesOf(v, place)).toEqual([]);
    expect(catchesOf(v, { ...place, figure: false })).toEqual([]);
  });
});

describe("a deposit row whose rate's date is after the day it was read", () => {
  const record = (asOfAfterRead: boolean, stale: boolean): ProductRowData => {
    const v = (value: number | string, unit: string): SiteValue => ({ value, unit, source: { url: "https://example.org", title: "t", publisher: "p", strength: "institution" }, checked: today, effective_from: null, effective_to: null, update_rule: "market", state: "sourced" }) as unknown as SiteValue;
    return {
      id: "a", name: "פיקדון", model: null, alsoCalled: [], type447: "פיקדון חודשי", wrapperId: "bank-deposit", currentAccount: false, term: v(1, "months"), rateType: "fixed", anchor: null, spread: null,
      rate: v(1, "pct_per_year"), asOf: v(today, "date"), asOfAfterRead, linkage: "none", linkageValue: v("none", "text"), taxBucket: v("unlinked_15", "text"), amountMin: v(1000, "ils"), amountMax: null,
      breakTerms: { penalty: "not_allowed", quotes: [], rules: [] }, exitPoints: { exists: false, everyMonths: null, firstMonths: null }, autoRenew: { value: false, maxRenewals: null }, variant: [], conditions: null,
      doubt: null, table: { url: "https://example.org", title: "t" }, stale, snapshot: today, amountEdges: {}, noInterest: false,
    };
  };
  const detail = (p: ProductRowData) => rowDetail({ key: "a", lines: [p] }, sharedFacts([p]), new Set());
  it("says it by its own date alone: nothing folds under the row for it", () => {
    expect(detail(record(true, false))).toBeNull();
  });
  it("names it in no caution of a row that folds for another reason, whose words stay in copy.ts", () => {
    const row = detail(record(true, true));
    expect(row?.marks.find((m) => m.key === "caution")?.label).not.toContain(r4catalogue.asOfAfterRead);
    expect(renderToStaticMarkup(createElement(MemoryRouter, null, row?.body))).not.toContain(r4catalogue.asOfAfterRead);
    expect(r4catalogue.asOfAfterRead.length).toBeGreaterThan(0);
  });
});
