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
import { spreadView } from "../../lib/track-spread";
import { fmt } from "../../lib/format";
import { latestCmaFile } from "../../lib/data.server";
import { rootData } from "../../lib/root.server";
import { stockExposureShare } from "@finance-tool/engine";

const data = await loader({ pattern: "/guide/market-index" } as Parameters<typeof loader>[0]);
const content = ideaContent[data.id];

/** The glossary's record of a term, read from its file: what its card must say. */
const termRecord = (id: string) => JSON.parse(readFileSync(new URL(`../../../../data/terms/${id}.json`, import.meta.url), "utf8")) as { he: string; meaning: string };

const provenance = { data: { rules: {}, heads: data.heads, figures: data.figures, terms: data.terms, dimensions: data.dimensions, today: data.today } } as ComponentProps<typeof ProvenanceProvider>;
const page = (figures: typeof data.figures) => renderToString(createElement(MemoryRouter, null, createElement(InputsProvider, null, createElement(ProvenanceProvider, provenance, createElement(IdeaGuideBody, { content, data: { ...data, figures } })))));

describe("the index guide", () => {
  const html = page(data.figures);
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
    const mkt = data.figures["MKT-03"];
    const share = mkt?.figures?.loss_share_30y;
    if (!mkt?.figures || !share) throw new Error("MKT-03 holds loss_share_30y, the figure the risk fact reads for thirty years");
    const { loss_share_30y: _gone, ...rest } = mkt.figures;
    expect(() => page({ ...data.figures, "MKT-03": { ...mkt, figures: { ...rest, loss_share_thirty: share } } })).toThrow(/MKT-03:loss_share_30y/);
    const { "ETF-127": _cpi, ...withoutCpi } = data.figures;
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

const latestGemel = latestCmaFile("gemelnet") ?? { funds: [] };

describe("the track guide", async () => {
  const track = await loader({ pattern: "/guide/investment-track" } as Parameters<typeof loader>[0]);
  const trackContent = ideaContent[track.id];
  // the root's company links and own documents, as every page has them: the savings-policy line names the companies whose terms set it
  const { companies, ownDocs } = rootData();
  const trackProvenance = { data: { rules: {}, heads: track.heads, figures: track.figures, terms: track.terms, dimensions: track.dimensions, today: track.today, companies, ownDocs } } as ComponentProps<typeof ProvenanceProvider>;
  const render = (figures: typeof track.figures) => renderToString(createElement(MemoryRouter, null, createElement(InputsProvider, null, createElement(ProvenanceProvider, trackProvenance, createElement(IdeaGuideBody, { content: trackContent, data: { ...track, figures } })))));
  const html = render(track.figures);
  const text = html.replace(/<[^>]+>/g, " ").replace(/&nbsp;|\s+/g, " ").replace(/ ([.,:])/g, "$1").replace(/[⁦-⁩]/g, "");
  const headings = [...html.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/g)].map((m) => (m[1] ?? "").replace(/<[^>]+>/g, "").trim());

  it("is titled מסלול השקעה, with its line and its heading of what it is", () => {
    expect(track.id).toBe("investment-track");
    expect(headings[0]).toBe("מסלול השקעה");
    expect(text).toContain("הכללים שקובעים במה מושקע הכסף שלכם בקרן פנסיה, בקופת גמל, בקרן השתלמות או בפוליסת חיסכון");
    expect(headings).toContain("מה זה מסלול השקעה");
  });

  it("states the four facts, each led by its sentence", () => {
    for (const lead of ["בגמל נט ובפנסיה נט, התשואה היא לפני דמי ניהול", "המדינה לא ערבה לשווי הכסף", "מסלול שמשקיע בחו״ל יכול לזוז גם עם שער המטבע", "בפנסיה נט, דמי הניהול הם של הקרן"]) expect(text.replace(/\s+/g, "")).toContain(lead.replace(/\s+/g, ""));
  });

  it("opens its chart on the combined tradable tracks of the kupat gemel lehashkaa, from the lowest share to the highest, counted under the title", () => {
    const product = track.chart.id === "investment-track" ? track.chart.spread.products.find((p) => p.id === "kupat-gemel-lehashkaa") : undefined;
    const view = product ? spreadView(product, "משולב סחיר", track.today) : null;
    if (!view) throw new Error("the stored data has the kupat gemel lehashkaa's combined tradable tracks, the chart's first view");
    const one = (v: number) => fmt.unsignedPct(v, 1, { isolate: false });
    // the figures are their own elements, so the words are compared without spaces
    const bare = (s: string) => s.replace(/\s+/g, "");
    expect(bare(text)).toContain(bare(`״משולב סחיר״ בקופות גמל להשקעה: מ־${one(Number(view.lowShare.value))} עד ${one(Number(view.highShare.value))} במניות`));
    // each dot's share is F-87 over its fund's own amounts in the stored file
    for (const t of view.tracks) {
      const h = latestGemel.funds.find((f) => String(f.fund_id) === t.id)?.holdings;
      const stock = h?.stock_market_exposure.value;
      const total = h?.total_assets.value;
      if (typeof stock !== "number" || typeof total !== "number") throw new Error(`track ${t.id} has both amounts in the stored file`);
      expect(t.value, t.id).toBeCloseTo(stockExposureShare(stock, total) ?? Number.NaN, 9);
    }
    expect(bare(text)).toContain(bare(view.oneEach ? `כל נקודה היא מסלול בשם הזה של חברה אחרת, ${view.tracks.length} חברות.` : `${view.tracks.length} מסלולים של`));
  });

  it("leaves self-directed funds out of its chart, and splits the credit tracks with stocks from those without", () => {
    if (track.chart.id !== "investment-track") throw new Error("the track guide's chart reads the stored tracks");
    for (const p of track.chart.spread.products) {
      for (const [name, rows] of Object.entries(p.names)) {
        for (const r of rows ?? []) {
          expect(r.n).not.toMatch(/בניהול אישי|(?<![A-Za-z])IRA(?![A-Za-z])/);
          if (name === 'אשראי ואג"ח עם מניות') expect(r.n).toContain("מניות");
          if (name === 'אשראי ואג"ח') expect(r.n).not.toContain("מניות");
        }
      }
    }
  });

  it("says the savings policy's switching is set by each policy's terms, naming the companies whose terms set it", () => {
    // the term and the company links are their own elements, so the words are compared without spaces
    const bare = text.replace(/\s+/g, "");
    expect(bare).toContain("בפוליסתחיסכון,המעברביןמסלוליםנקבעבתנאיםשלכלפוליסה:כלל");
    expect(bare).toContain("הפניקס");
  });

  it("fails rather than print a gap where a figure of its words is missing", () => {
    const cat = track.figures["CAT-57"];
    if (!cat?.figures?.stock_max) throw new Error("CAT-57 holds stock_max, the cap the list item reads");
    const { stock_max: _gone, ...rest } = cat.figures;
    expect(() => render({ ...track.figures, "CAT-57": { ...cat, figures: rest } })).toThrow(/CAT-57:stock_max/);
  });
});
