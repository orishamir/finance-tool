// The investment provident fund's chart over time where the amounts entered pass the yearly deposit ceiling (KGL-03, method F-05): the run
// counts only what the ceiling takes, and the page says so where its result is read. The headline names what was entered as what the
// counted part came from, never as what leaves the result, and the line under it says how much a year goes in and that the rest is not
// counted. Amounts are read from the records and the run, never pinned, so a new year's ceiling does not break the test.
import { createElement, type ComponentProps } from "react";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { guide as guideCopy } from "../../copy";
import { beginnerContent } from "../../content/guide";
import { runTimeline, withP05Inputs, type Bundle } from "../../lib/engine";
import { fmt } from "../../lib/format";
import { InputsProvider } from "../../lib/inputs";
import { entered, p05Units, ruleFigure } from "../../lib/value";
import { loader } from "../../routes/guide";
import { ProvenanceProvider } from "../provenance";
import { BeginnerGuideBody } from "./beginner-guide";

const id = "kupat-gemel-lehashkaa";
const data = await loader({ params: { id } } as Parameters<typeof loader>[0]);
if (data.kind !== "beginner" || !data.timeline) throw new Error("the investment provident fund's guide is a beginner guide with a chart over time");
const content = beginnerContent(id);
if (!content) throw new Error("the investment provident fund's content is of the beginner shape");
const timeline = data.timeline;
const kgl03 = timeline.bundle.rules.find((r) => r.id === "KGL-03");
const ceiling = kgl03 ? ruleFigure(kgl03, "ceiling", timeline.bundle.runDate) : null;
if (!ceiling || typeof ceiling.value !== "number") throw new Error("the run reads KGL-03's ceiling");
const ceilingNis = ceiling.value;

/** The guide's bundle with P-05's example amounts replaced, as a reader's entries would replace them. */
const withAmounts = (amountNow: number, monthly: number): Bundle => ({
  ...timeline.bundle,
  p05: withP05Inputs(timeline.bundle.p05, { amount_now: entered(amountNow, p05Units.amount_now, timeline.bundle.runDate), monthly_deposit: entered(monthly, p05Units.monthly_deposit, timeline.bundle.runDate) }),
});
const horizonOf = (bundle: Bundle) => {
  const t = runTimeline(bundle, { entered: {}, age: null });
  if (t.kind !== "ok") throw new Error(`the run did not run: ${t.kind} ${t.kind === "failed" ? t.message : ""}`);
  const last = t.years.at(-1);
  if (!last) throw new Error("the run has no year");
  return last;
};
const provenance = { data: { rules: {}, heads: data.heads, figures: data.figures, terms: data.termsById, dimensions: data.dimensionNames, today: data.today } } as ComponentProps<typeof ProvenanceProvider>;
const textOf = (bundle: Bundle) => {
  const initial = runTimeline(bundle, { entered: {}, age: null });
  const html = renderToString(createElement(MemoryRouter, null, createElement(InputsProvider, null, createElement(ProvenanceProvider, provenance, createElement(BeginnerGuideBody, { content, data: { ...data, timeline: { ...timeline, bundle, initial } }, figures: data.figures })))));
  const note = /data-ceiling-note="">([\s\S]*?)<\/span>\s*<div/.exec(html)?.[1];
  const words = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/&nbsp;|\s+/g, " ").replace(/ ([.,:])/g, "$1").trim();
  return { text: words(html), note: note === undefined ? null : words(note) };
};

describe("a deposit above the investment provident fund's yearly ceiling", () => {
  it("is not counted: 100,000 ₪ and 500,000 ₪ put in now count the same and leave the same, and what was kept out is the difference", () => {
    const at100 = horizonOf(withAmounts(100_000, 0));
    const at500 = horizonOf(withAmounts(500_000, 0));
    expect(at100.notCounted).toBeGreaterThan(0);
    expect(at500.paidIn).toBeCloseTo(at100.paidIn, 6);
    expect(at500.real).toBeCloseTo(at100.real, 6);
    expect(at500.notCounted - at100.notCounted).toBeCloseTo(400_000, 6);
    // what was counted plus what was kept out is what was put in
    expect(at500.paidIn + at500.notCounted).toBeCloseTo(500_000, 6);
  });

  it("leaves what the counted amount alone would leave: the same run on what the ceiling took keeps nothing out and ends the same", () => {
    const over = horizonOf(withAmounts(500_000, 0));
    const counted = horizonOf(withAmounts(over.paidIn, 0));
    expect(counted.notCounted).toBe(0);
    expect(counted.real).toBeCloseTo(over.real, 6);
    // the run's first tax year takes up to its ceiling (A-30), so a sum put in now counts up to KGL-03's figure
    expect(over.paidIn).toBeCloseTo(ceilingNis, 6);
  });

  it("starts the chart at what the ceiling took of the amount put in now, never at the amount entered", () => {
    const t = runTimeline(withAmounts(500_000, 0), { entered: {}, age: null });
    if (t.kind !== "ok") throw new Error("the run runs");
    expect(500_000 - t.notCountedNow).toBeCloseTo(ceilingNis, 6);
    const under = runTimeline(withAmounts(Math.floor(ceilingNis / 2), 0), { entered: {}, age: null });
    expect(under.kind === "ok" && under.notCountedNow).toBe(0);
  });

  it("is said where the result is read: the headline names what was entered as what went in from, and the line under it the ceiling a year", () => {
    const { text, note } = textOf(withAmounts(500_000, 20_000));
    expect(text).toContain(`${guideCopy.headlineExample.lead} ${guideCopy.headlineExample.counted} ${fmt.nisWhole(500_000)}`);
    expect(text).toContain(guideCopy.headlineExample.perYearCounted);
    expect(text).not.toContain(guideCopy.headlineExample.perYear);
    expect(note).toBe(`הקופה מקבלת עד ${fmt.nisWhole(ceilingNis)} בשנה, ומה שהזנתם מעבר לזה לא נספר כאן.`);
  });

  it("says nothing of a ceiling where the amounts entered stay under it", () => {
    const { text, note } = textOf(withAmounts(Math.floor(ceilingNis / 2), 0));
    expect(note).toBeNull();
    expect(text).not.toContain(guideCopy.headlineExample.counted);
    expect(text).toContain(guideCopy.headlineExample.perYear);
  });
});
