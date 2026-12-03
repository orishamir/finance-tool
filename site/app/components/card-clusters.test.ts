// Cards that said the same thing about the same figure are one card (design.md, "Each thing is said once on a page"): every place that
// raised any of them shows the one that survives, and a figure that carries two of them says it once.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { flagSaidBy, flags, numbers } from "../copy";
import { computed, differenceOf, houseOrigin, onlyFrom, sheetFlags, type SiteValue } from "../lib/value";
import { fmt } from "../lib/format";
import { ProvenanceProvider, catchesOf, type CatchPlace } from "./provenance";
import { CatchSheet } from "./provenance-sheets";

const today = "2026-12-03";
const data = { rules: {}, terms: {}, dimensions: {}, today };
const place: CatchPlace = { today, figure: false, staleSaid: false, aheadSaid: false, onPage: (v) => v };
const source = (value: number): SiteValue => ({ value, unit: "nis", source: { url: "https://example.org/x", title: "x", publisher: "x", strength: "primary" }, checked: today, effective_from: null, effective_to: null, update_rule: "market", state: "sourced" });
const words = (html: string) => html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
/** What a figure's catch sheet says, in words. */
const sheetOf = (v: SiteValue) =>
  words(renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data } as never, createElement(CatchSheet, { value: v, catches: catchesOf(v, place), exact: false, data, headId: "h", descId: "d" })))));
const flagged = (...codes: string[]) => computed(1, "nis", "F-08", { a: source(1) }, { today, flags: codes });
const times = (text: string, part: string) => text.split(part).length - 1;

/** Each cluster of flags: the card that survives and every flag that raised one of its members. */
const FLAG_CLUSTERS: Record<string, string[]> = {
  "G-03": ["G-03", "PEN-OQ7"],
  "TXG-OQ17": ["TXG-OQ17", "KGL-OQ15"],
  "TXS-OQ26": ["TXS-OQ26", "TXF-OQ10"],
  "TXF-OQ30": ["TXF-OQ30", "TXS-OQ24"],
};

describe("a cluster of flags is one card", () => {
  it("names every flag whose card is another's", () => {
    const named = Object.entries(FLAG_CLUSTERS).flatMap(([survivor, raisers]) => raisers.filter((r) => r !== survivor).map((r) => [r, survivor]));
    expect(Object.fromEntries(named)).toEqual(flagSaidBy);
  });
  for (const [survivor, raisers] of Object.entries(FLAG_CLUSTERS)) {
    const text = flags[survivor]?.text ?? "";
    // a card kept off the figures (`FlagPlace`) shows on none, for any of its raisers
    const shown = flags[survivor]?.said === undefined ? 1 : 0;
    it(`${raisers.join(", ")}: each shows ${survivor}'s card${shown ? ", and both together say it once" : ", which is kept off every figure"}`, () => {
      expect(text).not.toBe("");
      for (const code of raisers) expect(times(sheetOf(flagged(code)), text), code).toBe(shown);
      expect(times(sheetOf(flagged(...raisers)), text)).toBe(shown);
    });
  }
});

describe("the doubt of a fund whose tax index is not known is one card", () => {
  const raisers = [
    { ruleId: "TXS-14", notKnown: "status" },
    { ruleId: "TXS-14", notKnown: "documents" },
    { ruleId: "TXF-04", notKnown: "documents" },
  ] as const;
  const text = numbers.readingDoubt["TXS-14"]?.documents?.text ?? "";
  it("every case and reason shows the same words", () => {
    for (const r of raisers) {
      const v = computed(1, "nis", "F-08", { a: source(1) }, { today, labels: [{ code: "cautious", ...r }] });
      expect(times(sheetOf(v), text), `${r.ruleId} ${r.notKnown}`).toBe(1);
    }
  });
});

describe("the doubt of a typed swap or futures fund's inside tax is one card", () => {
  it("a fund on futures and one on a swap show the same words", () => {
    const d = numbers.insideTaxDoubt;
    expect(d.futures.text("0%", "0.3%", "whole")).toBe(d.synthetic.text("0%", "0.3%", "whole"));
    for (const why of ["futures", "synthetic"] as const) {
      const v = computed(1, "nis", "F-08", { a: source(1) }, { today, labels: [{ code: "cautious", ruleId: "TXF-53", notKnown: "documents", ends: { low: 0, high: 0.003, why, parts: "whole" } }] });
      // the figures stand isolated in the sheet, so its last sentence, which has none, is what is counted
      const last = d.synthetic.text(fmt.pctNonZero(0), fmt.pctNonZero(0.3), "whole").split(". ").at(-1) ?? "";
      expect(times(sheetOf(v), last), why).toBe(1);
    }
  });
});

describe("two flags one card says are one catch where figures are compared (`flagKey` by `flagCard`)", () => {
  const fromFund = (code: string, n: number) => computed(n, "nis", "F-80", { a: source(n) }, { today, flags: [code], origin: { fund: "f", house: "h" } });
  it("a difference of two figures from the same fund, one raising TXS-OQ24 and one TXF-OQ30, carries the card neither sets apart", () => {
    // a difference carries its sides' flags for what is computed from it (`plain`); those both sides carry from one place are dropped
    const d = differenceOf(["א", fromFund("TXS-OQ24", 2)], ["ב", fromFund("TXF-OQ30", 1)], "F-80", { today });
    expect(d.flags ?? []).toEqual([]);
  });
  it("one raising it from another fund keeps it", () => {
    const other = computed(1, "nis", "F-80", { a: source(1) }, { today, flags: ["TXF-OQ30"], origin: { fund: "g", house: "h" } });
    expect(differenceOf(["א", fromFund("TXS-OQ24", 2)], ["ב", other], "F-80", { today }).flags).toEqual(expect.arrayContaining(["TXS-OQ24", "TXF-OQ30"]));
  });
  it("a figure kept to its account's catches drops the card its fund raised under either code", () => {
    const v = computed(1, "nis", "F-80", { a: source(1) }, { today, flags: ["TXS-OQ24", "TXF-OQ30"], origin: { fund: "f", house: "h" } });
    expect(onlyFrom(v, (o) => o === houseOrigin("h")).flags ?? []).toEqual([]);
    expect(sheetFlags(v)).toEqual(["TXF-OQ30"]);
  });
});
