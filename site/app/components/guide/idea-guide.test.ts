// The index guide (an idea guide, D122 and D123) as the reader meets it, loaded through its route's loader with the pattern the route table
// matches: its title and the line under it, its chart's question once, between the explanation and the facts, its three facts, a figure
// its words read that the records no longer hold failing the page, and the word מדד opening its investing sense, not the CPI's.
import { createElement, type ComponentProps } from "react";
import { readFileSync } from "node:fs";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { beginnerGuide, guideSignature, numbers } from "../../copy";
import { ideaContent } from "../../content/guide/ideas";
import { InputsProvider } from "../../lib/inputs";
import { loader } from "../../routes/guide-idea";
import { ProvenanceProvider } from "../provenance";
import { IdeaGuideBody } from "./idea-guide";
import { FallRise } from "../guide-signature/fall-rise";
import { fallAndRise } from "@finance-tool/engine";
import { spreadView } from "../../lib/track-spread";
import { fmt } from "../../lib/format";
import { latestCmaFile } from "../../lib/data.server";
import { bondModel } from "../../lib/guide-signature";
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

describe("the share guide", async () => {
  const share = await loader({ pattern: "/guide/share" } as Parameters<typeof loader>[0]);
  const shareContent = ideaContent[share.id];
  const shareProvenance = { data: { rules: {}, heads: share.heads, figures: share.figures, terms: share.terms, dimensions: share.dimensions, today: share.today } } as ComponentProps<typeof ProvenanceProvider>;
  const render = (figures: typeof share.figures) => renderToString(createElement(MemoryRouter, null, createElement(InputsProvider, null, createElement(ProvenanceProvider, shareProvenance, createElement(IdeaGuideBody, { content: shareContent, data: { ...share, figures } })))));
  const html = render(share.figures);
  const text = html.replace(/<[^>]+>/g, " ").replace(/&nbsp;|\s+/g, " ").replace(/ ([.,:])/g, "$1").replace(/[\u2066-\u2069]/g, "");
  // the figures are their own elements, so the words are compared without spaces
  const bare = (s: string) => s.replace(/\s+/g, "");
  const headings = [...html.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/g)].map((m) => (m[1] ?? "").replace(/<[^>]+>/g, "").trim());

  it("is titled מניה, with its line and its heading of what it is", () => {
    expect(share.id).toBe("share");
    expect(headings[0]).toBe("מניה");
    expect(text).toContain("חלק בבעלות על חברה, ולמה המחיר שלה זז");
    expect(headings).toContain("מה זו מניה");
  });

  it("opens its chart on a fall of 50% from 100 ₪: a rise of 100% to return, 50 ₪ after the fall and 75 ₪ after a rise of 50% (method F-137's worked example)", () => {
    const question = "אחרי ירידה של 50%, צריך עלייה של 100% כדי לחזור";
    const at = bare(text).indexOf(bare(question));
    expect(at).toBeGreaterThan(bare(text).indexOf(bare("מה זו מניה")));
    expect(at).toBeLessThan(bare(text).indexOf(bare(beginnerGuide.facts)));
    expect(bare(text)).toContain(bare("מניה שקניתם ב־100 ₪ וירדה ב־50% שווה 50 ₪. עלייה של אותם 50% מחזירה אותה רק ל־75 ₪."));
  });

  it("never writes the price after a rise of the same percent as the price paid, at any step of the slider: 99.75 ₪ after 5% (method F-137)", () => {
    const tipAt = (fall: number) => {
      const run = fallAndRise(fall, 100);
      if (!run) throw new Error(`F-137 has an answer for a fall of ${fall}%`);
      const out = renderToString(createElement(MemoryRouter, null, createElement(InputsProvider, null, createElement(ProvenanceProvider, shareProvenance, createElement(FallRise, { fall, run, today: share.today, onFall: () => undefined, onReset: () => undefined })))));
      const words = out.replace(/<[^>]+>/g, " ").replace(/&nbsp;|\s+/g, " ").replace(/[\u2066-\u2069]/g, "");
      const back = /מחזירה אותה רק ל־ ?([\d,.]+ ₪)/.exec(words)?.[1];
      if (!back) throw new Error(`the sentence under the figure says where a rise of ${fall}% returns the price`);
      return back;
    };
    // a whole fall off the slider's steps is written as set, and its prices to the agora: 12% leaves 88 ₪, and 12% back returns 98.56 ₪
    expect(tipAt(12)).toBe("98.56 ₪");
    for (let fall = 5; fall <= 95; fall += 5) expect(tipAt(fall), `${fall}%`).not.toBe("100 ₪");
    expect(tipAt(5)).toBe("99.75 ₪");
    expect(tipAt(50)).toBe("75 ₪");
  });

  it("states the four facts, each led by its sentence", () => {
    for (const lead of ["גם מנהלי קרנות כמעט לא מצליחים", "מס על הרווח ועל הדיבידנד", "יותר ממחצית המניות לא הרוויחו בסוף", "מי שבוחר מניות לבד או סוחר בהן כל יום, בדרך כלל מרוויח פחות"]) expect(bare(text)).toContain(bare(lead));
  });

  it("writes MKT-10's gap in percentage points with its words, never with a percent sign", () => {
    const gap = share.figures["MKT-10"]?.figures?.gap_one_year;
    if (!gap || !("value" in gap) || typeof gap.value !== "number") throw new Error("MKT-10 holds gap_one_year, the gap the trading fact reads");
    expect(bare(text)).toContain(bare(`הרוויחו בממוצע ${fmt.number(gap.value)} נקודות אחוז פחות מהמניות שמכרו`));
    expect(bare(text)).not.toContain(bare(`${fmt.number(gap.value)}%`));
  });

  it("says what companies raised and what was traded a day in 2025 in billions of shekels, from SHR-17's millions", () => {
    const f = share.figures["SHR-17"]?.figures;
    const raised = f?.raised_2025;
    const traded = f?.avg_daily_turnover_2025;
    if (!raised || !traded || !("value" in raised) || !("value" in traded)) throw new Error("SHR-17 holds raised_2025 and avg_daily_turnover_2025");
    expect(bare(text)).toContain(bare(`כ־${fmt.nisMillionsInBillions(Number(raised.value))}, ובבורסה נסחרו מניות בממוצע ב־${fmt.nisMillionsInBillions(Number(traded.value))} בכל יום מסחר`));
  });

  it("shows TASE's own figures of its own market as sourced, with no caution that they are the company's (D31)", () => {
    expect(share.ownFigures).toEqual({ "SHR-17": "tase" });
    expect(html).not.toContain(numbers.weak.institution);
  });

  it("says MKT-13's count of traders in millions, through the figure", () => {
    const traders = share.figures["MKT-13"]?.figures?.traders;
    if (!traders || !("value" in traders)) throw new Error("MKT-13 holds traders, the count the trading fact reads");
    expect(bare(text)).toContain(bare(`מתוך ${fmt.countInMillions(Number(traders.value))} סוחרים פרטיים`));
  });

  it("fails rather than print a gap where a figure of its words is missing", () => {
    const shr = share.figures["SHR-17"];
    if (!shr?.figures?.raised_2025) throw new Error("SHR-17 holds raised_2025, the amount the explanation reads");
    const { raised_2025: _gone, ...rest } = shr.figures;
    expect(() => render({ ...share.figures, "SHR-17": { ...shr, figures: rest } })).toThrow(/SHR-17:raised_2025/);
  });
});

describe("the bond guide", async () => {
  const bond = await loader({ pattern: "/guide/bond" } as Parameters<typeof loader>[0]);
  const bondContent = ideaContent[bond.id];
  const bondProvenance = { data: { rules: {}, heads: bond.heads, figures: bond.figures, terms: bond.terms, dimensions: bond.dimensions, today: bond.today } } as ComponentProps<typeof ProvenanceProvider>;
  const render = (figures: typeof bond.figures) => renderToString(createElement(MemoryRouter, null, createElement(InputsProvider, null, createElement(ProvenanceProvider, bondProvenance, createElement(IdeaGuideBody, { content: bondContent, data: { ...bond, figures } })))));
  const html = render(bond.figures);
  const text = html.replace(/<[^>]+>/g, " ").replace(/&nbsp;|\s+/g, " ").replace(/ ([.,:])/g, "$1").replace(/[\u2066-\u2069]/g, "");
  const bare = (s: string) => s.replace(/\s+/g, "");
  const headings = [...html.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/g)].map((m) => (m[1] ?? "").replace(/<[^>]+>/g, "").trim());
  const rate = (rule: string) => {
    const v = bond.figures[rule]?.figures?.rate;
    if (!v || !("value" in v)) throw new Error(`${rule} holds rate, the figure the tax fact reads`);
    return fmt.pct(Number(v.value));
  };

  it("is titled איגרת חוב, with its line and its heading of what it is", () => {
    expect(bond.id).toBe("bond");
    expect(headings[0]).toBe("איגרת חוב");
    expect(text).toContain("הלוואה למדינה או לחברה שאפשר למכור, ולמה המחיר שלה זז עם הריבית");
    expect(headings).toContain("מה זו איגרת חוב");
  });

  it("shows the government bond's chart, its question once, between the explanation and the facts, saying its example is a government bond", () => {
    const question = guideSignature.pages["government-bond"]?.question;
    if (!question) throw new Error("the government bond's visual has its question in guideSignature.pages");
    const at = text.indexOf(question);
    expect(at).toBeGreaterThan(text.indexOf("מה זו איגרת חוב"));
    expect(at).toBeLessThan(text.indexOf(beginnerGuide.facts));
    expect(text.split(question).length - 1).toBe(1);
    expect(bare(text)).toContain(bare(guideSignature.bond.termsLine.before));
    // the chart runs on the government bond's own run, priced at par when rates do not move (F-25)
    if (bond.chart.id !== "bond") throw new Error("the bond guide's chart data is the bond's");
    expect(bondModel(bond.chart.signature, { amount: 10000, years: 10, shiftPct: 0 })?.price).toBeCloseTo(100, 9);
  });

  it("ships the rules its chart's words state, the duration's among them", () => {
    for (const id of ["BND-04", "GOV-12", "TXI-14"]) expect(bond.heads[id], id).toBeDefined();
  });

  it("states the three facts, each led by its sentence", () => {
    for (const lead of ["המס תלוי בהצמדה, לא במי שלווה", "אחרי עליית ריבית, להחזיק או למכור מגיע לאותו סכום", "לקרן שעוקבת אחרי מדד של איגרות חוב אין פדיון"]) expect(bare(text)).toContain(bare(lead));
  });

  it("writes the tax on a coupon and on a gain from the rules' own rates (TXI-03, TXI-12, TXI-14)", () => {
    expect(bare(text)).toContain(bare(`משלמים ${rate("TXI-03")} על הקופון`));
    expect(bare(text)).toContain(bare(`מס רווחי הון של עד ${rate("TXI-12")} על רווח ממכירה או מפדיון`));
    expect(bare(text)).toContain(bare(`משלמים עד ${rate("TXI-14")}`));
  });

  it("names the rating company whose scale it describes, as its own (D31)", () => {
    expect(bond.ownFigures).toEqual({ "CORP-14": "midroog" });
    expect(text).toContain("מידרוג");
  });

  it("fails rather than print a gap where a figure of its words is missing", () => {
    const txi = bond.figures["TXI-03"];
    if (!txi?.figures?.rate) throw new Error("TXI-03 holds rate, the figure the tax fact reads");
    const { rate: _gone, ...rest } = txi.figures;
    expect(() => render({ ...bond.figures, "TXI-03": { ...txi, figures: rest } })).toThrow(/TXI-03:rate/);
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
