// The study fund's beginner guide (D122) as the reader meets it: its parts in the drawing's order, the facts, the cards that go deeper and
// "הידעת?" last; none of the product guide's sections the beginner shape leaves to the deeper pages.
import { createElement, type ComponentProps } from "react";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { abroad as abroadCopy, beginnerGuide, guide as guideCopy, guideSignature, guideWorth } from "../../copy";
import { beginnerContent } from "../../content/guide";
import { InputsProvider } from "../../lib/inputs";
import { dealPagePath, rulesPath, trackBrowserPath } from "../../lib/site-paths";
import { loader } from "../../routes/guide";
import { ProvenanceProvider } from "../provenance";
import { BeginnerGuideBody } from "./beginner-guide";

const id = "keren-hishtalmut";

const data = await loader({ params: { id } } as Parameters<typeof loader>[0]);
if (data.kind !== "beginner") throw new Error("the study fund's guide is a beginner guide");

describe("the study fund's beginner guide", () => {
  const content = beginnerContent(id);
  if (!content) throw new Error("the study fund's content is of the beginner shape");
  const provenance = { data: { rules: data.rules, terms: data.termsById, dimensions: data.dimensionNames, today: data.today } } as ComponentProps<typeof ProvenanceProvider>;
  const page = (rules: typeof data.rules) => renderToString(createElement(MemoryRouter, null, createElement(InputsProvider, null, createElement(ProvenanceProvider, provenance, createElement(BeginnerGuideBody, { content, data, rules })))));
  const html = page(data.rules);
  const text = html.replace(/<[^>]+>/g, " ").replace(/&nbsp;|\s+/g, " ").replace(/ ([.,:])/g, "$1");
  const headings = [...html.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/g)].map((m) => (m[1] ?? "").replace(/<[^>]+>/g, "").trim());

  it("shows its parts in the drawing's order, the other countries last under ״הידעת?״", () => {
    const order = [content.titles.explain, beginnerGuide.facts, beginnerGuide.deeper, beginnerGuide.related, beginnerGuide.didYouKnow];
    expect(headings.filter((h) => order.includes(h))).toEqual(order);
    expect(text).toContain(abroadCopy.tag);
  });

  it("heads its chart with the chart's own question alone, between the explanation and the facts", () => {
    const question = guideSignature.pages[id]?.question;
    if (!question) throw new Error("the study fund's chart has a question");
    const at = text.indexOf(question);
    expect(at).toBeGreaterThan(text.indexOf(content.titles.explain));
    expect(at).toBeLessThan(text.indexOf(beginnerGuide.facts));
    expect(text.split(question).length - 1).toBe(1);
  });

  it("fails rather than print a sentence with a gap where a figure its words read is renamed or missing", () => {
    const tx = data.rules["TXH-09"];
    const lock = tx?.figures?.lock_years;
    if (!tx?.figures || !lock) throw new Error("TXH-09 holds lock_years, the figure the explanation reads for the six years");
    const { lock_years: _gone, ...rest } = tx.figures;
    expect(() => page({ ...data.rules, "TXH-09": { ...tx, figures: { ...rest, lock_period: lock } } })).toThrow(/TXH-09:lock_years/);
    const { "KH-04": _kh04, ...withoutKh04 } = data.rules;
    expect(() => page(withoutKh04)).toThrow(/KH-04/);
  });

  it("leaves the product guide's reference sections to the deeper pages", () => {
    for (const s of guideCopy.sections) expect(headings, s.title).not.toContain(s.title);
    expect(headings).not.toContain(guideWorth.title);
  });

  it("states the four facts, each led by its sentence", () => {
    for (const lead of ["הפטור ממס מוגבל בסכום.", "החברה גובה דמי ניהול.", "ההפסד בהשקעות הוא שלכם.", "אפשר לעבור לחברה אחרת."]) expect(text).toContain(lead);
  });

  it("opens the study fund's tracks, the companies, the fee page and its rules", () => {
    for (const href of [trackBrowserPath(id), "/companies", dealPagePath({ wrapper: id }), rulesPath({ product: id })]) expect(html, href).toContain(`href="${href.replace(/&/g, "&amp;")}"`);
  });

  it("ships the records of the rules its words state", () => {
    for (const r of ["TXH-09", "KH-04", "TXF-02", "KH-22", "PF-29", "KH-17", "PF-19", "TXH-19", "KH-19", "TXH-17", "KH-38", "KH-39", "KH-40", "MKT-02", "MKT-03", "TXH-10", "TXH-11"]) expect(data.rules[r], r).toBeDefined();
  });
});
