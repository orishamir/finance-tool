// The index guide (an idea guide, D122 and D123) as the reader meets it, loaded through its route's loader with the pattern the route table
// matches: its title and the line under it, its chart's question once, between the explanation and the facts, its three facts, a figure
// its words read that the records no longer hold failing the page, and the word מדד opening its investing sense, not the CPI's.
import { createElement, type ComponentProps } from "react";
import { readFileSync } from "node:fs";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { beginnerGuide } from "../../copy";
import { ideaContent } from "../../content/guide/ideas";
import { InputsProvider } from "../../lib/inputs";
import { loader } from "../../routes/guide-idea";
import { ProvenanceProvider } from "../provenance";
import { IdeaGuideBody } from "./idea-guide";

const data = await loader({ pattern: "/guide/market-index" } as Parameters<typeof loader>[0]);
const content = ideaContent[data.id];

/** The glossary's record of a term, read from its file: what its card must say. */
const termRecord = (id: string) => JSON.parse(readFileSync(new URL(`../../../../data/terms/${id}.json`, import.meta.url), "utf8")) as { he: string; meaning: string };

const provenance = { data: { rules: data.rules, terms: data.terms, dimensions: data.dimensions, today: data.today } } as ComponentProps<typeof ProvenanceProvider>;
const page = (rules: typeof data.rules) => renderToString(createElement(MemoryRouter, null, createElement(InputsProvider, null, createElement(ProvenanceProvider, provenance, createElement(IdeaGuideBody, { content, data: { ...data, rules } })))));

describe("the index guide", () => {
  const html = page(data.rules);
  const text = html.replace(/<[^>]+>/g, " ").replace(/&nbsp;|\s+/g, " ").replace(/ ([.,:])/g, "$1");
  const headings = [...html.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/g)].map((m) => (m[1] ?? "").replace(/<[^>]+>/g, "").trim());

  it("is the guide the pattern names, titled מדד, with its line under the title", () => {
    expect(data.id).toBe("market-index");
    expect(headings[0]).toBe("מדד");
    expect(text).toContain("רשימה של מניות או של איגרות חוב, ומספר שמראה בכמה השתנה השווי שלהן");
  });

  it("heads its chart with the chart's own question once, between the explanation and the facts", () => {
    const question = "מה מזיז את המדד?";
    const at = text.indexOf(question);
    expect(at).toBeGreaterThan(text.indexOf("מה זה מדד"));
    expect(at).toBeLessThan(text.indexOf(beginnerGuide.facts));
    expect(text.split(question).length - 1).toBe(1);
  });

  it("states the three facts, each led by its sentence", () => {
    for (const lead of ["מה שחשוב הוא האחוזים, לא הנקודות", "מדד מניות עולה ויורד", "מדד בחו״ל נמדד במטבע שלו"]) expect(text).toContain(lead);
  });

  it("fails rather than print a sentence with a gap where a figure its words read is renamed or missing", () => {
    const mkt = data.rules["MKT-03"];
    const share = mkt?.figures?.loss_share_30y;
    if (!mkt?.figures || !share) throw new Error("MKT-03 holds loss_share_30y, the figure the risk fact reads for thirty years");
    const { loss_share_30y: _gone, ...rest } = mkt.figures;
    expect(() => page({ ...data.rules, "MKT-03": { ...mkt, figures: { ...rest, loss_share_thirty: share } } })).toThrow(/MKT-03:loss_share_30y/);
    const { "ETF-127": _cpi, ...withoutCpi } = data.rules;
    expect(() => page(withoutCpi)).toThrow(/ETF-127/);
  });

  it("opens the word מדד on its investing sense, not the consumer price index", () => {
    const investing = termRecord("mdd-d");
    const card = data.terms[investing.he];
    expect(card?.explanation).toBe(investing.meaning);
    // the word's other senses are the consumer price index (or an exchange rate) by which a gain or a deposit is linked
    for (const cpi of ["mdd-a", "mdd-b", "mdd-e"]) expect(card?.explanation).not.toBe(termRecord(cpi).meaning);
  });
});

describe("the idea guide's route", () => {
  it("throws on a pattern that is no idea guide's, a broken route table rather than a missing page", async () => {
    await expect(loader({ pattern: "/guide/no-such-idea" } as Parameters<typeof loader>[0])).rejects.toThrow(/\/guide\/no-such-idea/);
  });
});
