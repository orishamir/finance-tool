// A figure's "~" sheet with more than one doubt: each doubt is a paragraph whose figures stay in its run of words, the sentence two doubts
// open with is said once, and a rule a doubt names is not listed again under the site's reading.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { numbers } from "../copy";
import { computed } from "../lib/value";
import { ProvenanceProvider, type Catch } from "./provenance";
import { CatchSheet } from "./provenance-sheets";

const data = { rules: {}, terms: {}, dimensions: {}, today: "2026-12-05" };
const sheet = (catches: readonly Catch[]) =>
  renderToStaticMarkup(
    createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data } as never, createElement(CatchSheet, { value: computed(0.658, "pct_per_year", "F-133", {}, { today: data.today }), catches, exact: false, data: data as never, headId: "h", descId: "d" }))),
  ).split("<dialog")[0] ?? "";
const count = (html: string, text: string) => html.split(text).length - 1;

// two doubts that open with the same sentence: the tax inside a fund at two ends, on its futures and on its country with no row
const region = numbers.insideTaxDoubt["country-no-row"];
const publisher = numbers.insideTaxDoubt.futures;
const doubt: Catch = {
  kind: "doubt",
  parts: [
    { kind: publisher.kind, words: publisher.text("0.1%", "0.2%", "whole"), line: publisher.line("whole"), ruleId: "ETF-53" },
    { kind: region.kind, words: region.text("0%", "0.658%", "whole"), line: region.line("whole"), ruleId: "TXF-59" },
  ],
};

describe("a sheet with two doubts", () => {
  it("says the sentence both open with once, each doubt in a paragraph of its own", () => {
    const html = sheet([doubt]);
    expect(publisher.line("whole")).toBe(region.line("whole"));
    expect(count(html, publisher.line("whole"))).toBe(1);
    expect(count(html, "<p><span>")).toBe(2);
  });

  it("keeps each figure in the run of words around it, not on a line of its own", () => {
    const html = sheet([doubt]);
    // the range and the figure the run takes sit in one paragraph with the words between them
    const para = /<p><span>([^]*?)<\/span><\/p>/g;
    const withRange = [...html.matchAll(para)].map((m) => m[1] ?? "").find((t) => t.includes("0.658%"));
    expect(withRange).toBeDefined();
    expect(withRange).toMatch(/0%[^]*עד[^]*0\.658%[^]*בשנה/);
  });

  it("lists a rule a doubt names once, not again under the site's reading", () => {
    const html = sheet([doubt, { kind: "reading", rules: ["TXF-59"] }]);
    const alone = sheet([doubt]);
    expect(count(html, "TXF-59")).toBe(count(alone, "TXF-59"));
  });
});
