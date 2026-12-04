// The beginner guides (D122) as the reader meets them: their parts in the drawings' order, the facts, the cards that go deeper and
// "הידעת?" last; none of the product guide's sections the beginner shape leaves to the deeper pages. The study fund's and the pension
// fund's charts are their signature cards; the investment provident fund's is the chart over time, in its narrow form beside the explanation.
import { createElement, type ComponentProps } from "react";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { abroad as abroadCopy, beginnerGuide, guide as guideCopy, guideIndex, guideSignature, guideWorth, values as valuesCopy } from "../../copy";
import { beginnerContent } from "../../content/guide";
import { InputsProvider } from "../../lib/inputs";
import { companiesPath, dealPagePath, guidePath, rulesPath, trackBrowserPath } from "../../lib/site-paths";
import { loader } from "../../routes/guide";
import { ProvenanceProvider } from "../provenance";
import { BeginnerGuideBody } from "./beginner-guide";

const id = "keren-hishtalmut";

const data = await loader({ params: { id } } as Parameters<typeof loader>[0]);
if (data.kind !== "beginner") throw new Error("the study fund's guide is a beginner guide");

describe("the study fund's beginner guide", () => {
  const content = beginnerContent(id);
  if (!content) throw new Error("the study fund's content is of the beginner shape");
  const provenance = { data: { rules: {}, heads: data.heads, figures: data.figures, terms: data.termsById, dimensions: data.dimensionNames, today: data.today } } as ComponentProps<typeof ProvenanceProvider>;
  const page = (figures: typeof data.figures) => renderToString(createElement(MemoryRouter, null, createElement(InputsProvider, null, createElement(ProvenanceProvider, provenance, createElement(BeginnerGuideBody, { content, data, figures })))));
  const html = page(data.figures);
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
    const tx = data.figures["TXH-09"];
    const lock = tx?.figures?.lock_years;
    if (!tx?.figures || !lock) throw new Error("TXH-09 holds lock_years, the figure the explanation reads for the six years");
    const { lock_years: _gone, ...rest } = tx.figures;
    expect(() => page({ ...data.figures, "TXH-09": { ...tx, figures: { ...rest, lock_period: lock } } })).toThrow(/TXH-09:lock_years/);
    const { "KH-04": _kh04, ...withoutKh04 } = data.figures;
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
    for (const href of [trackBrowserPath(id), companiesPath({ product: id }), dealPagePath({ wrapper: id }), rulesPath({ product: id })]) expect(html, href).toContain(`href="${href.replace(/&/g, "&amp;")}"`);
  });

  it("ships the head of every rule its words state", () => {
    for (const r of ["TXH-09", "KH-04", "TXF-02", "KH-22", "PF-29", "KH-17", "PF-19", "TXH-19", "KH-19", "TXH-17", "KH-38", "KH-39", "KH-40", "MKT-02", "MKT-03", "TXH-10", "TXH-11"]) expect(data.heads[r], r).toBeDefined();
  });
});

describe("the investment provident fund's beginner guide", async () => {
  const id = "kupat-gemel-lehashkaa";
  const data = await loader({ params: { id } } as Parameters<typeof loader>[0]);
  if (data.kind !== "beginner") throw new Error("the investment provident fund's guide is a beginner guide");
  const content = beginnerContent(id);
  if (!content) throw new Error("the investment provident fund's content is of the beginner shape");
  const provenance = { data: { rules: {}, heads: data.heads, figures: data.figures, terms: data.termsById, dimensions: data.dimensionNames, today: data.today } } as ComponentProps<typeof ProvenanceProvider>;
  const page = (figures: typeof data.figures) => renderToString(createElement(MemoryRouter, null, createElement(InputsProvider, null, createElement(ProvenanceProvider, provenance, createElement(BeginnerGuideBody, { content, data, figures })))));
  const html = page(data.figures);
  const text = html.replace(/<[^>]+>/g, " ").replace(/&nbsp;|\s+/g, " ").replace(/ ([.,:])/g, "$1");
  const headings = [...html.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/g)].map((m) => (m[1] ?? "").replace(/<[^>]+>/g, "").trim());

  it("shows its parts in the drawing's order, the explanation's three parts under it and the other countries last under ״הידעת?״", () => {
    const order = [content.titles.explain, "כמה מפקידים, ומתי מושכים", "במה הכסף מושקע", "מס הכנסה", beginnerGuide.facts, beginnerGuide.deeper, beginnerGuide.related, beginnerGuide.didYouKnow];
    expect(headings.filter((h) => order.includes(h))).toEqual(order);
    expect(text).toContain(abroadCopy.tag);
  });

  it("heads its chart over time with the chart's own question alone, after the explanation and before the facts", () => {
    const at = text.indexOf(guideCopy.graphTitle);
    expect(at).toBeGreaterThan(text.indexOf(content.titles.explain));
    expect(at).toBeLessThan(text.indexOf(beginnerGuide.facts));
    expect(text.split(guideCopy.graphTitle).length - 1).toBe(1);
  });

  it("shows the chart's assumptions as chips, not as a panel beside it, and no switch away from amounts with inflation", () => {
    expect(text).toContain(guideCopy.chips.all);
    expect(html).not.toContain(`aria-label="${valuesCopy.title}"`);
    expect(text).toContain(guideCopy.headline.real);
    expect(text).not.toContain("בלי להתחשב");
  });

  it("names its two ways money moves and its four moments of tax, in order", () => {
    const moments = ["כשמפקידים", "כל עוד הכסף בקופה", "כשמושכים", "אם עוברים"].map((m) => text.indexOf(m));
    expect(moments.every((m) => m > text.indexOf("מס ההכנסה תלוי ברגע:"))).toBe(true);
    expect([...moments].sort((a, b) => a - b)).toEqual(moments);
    expect(text.indexOf("מפקידים כשרוצים")).toBeLessThan(text.indexOf("מושכים בכל זמן"));
  });

  it("leaves the product guide's reference sections and what the chart assumes to the deeper pages", () => {
    for (const s of guideCopy.sections) expect(headings, s.title).not.toContain(s.title);
    expect(headings).not.toContain(guideWorth.title);
    expect(headings).not.toContain("מה הגרף מניח");
  });

  it("states the three facts, each led by its sentence", () => {
    for (const lead of ["החברה גובה דמי ניהול.", "ההפסד בהשקעות הוא שלכם.", "אפשר לעבור לחברה אחרת."]) expect(text).toContain(lead);
  });

  it("opens its tracks, the companies, the fee page and its rules, and the study fund among the guides beside it", () => {
    for (const href of [trackBrowserPath(id), companiesPath({ product: id }), dealPagePath({ wrapper: id }), rulesPath({ product: id }), "/guide/keren-hishtalmut", "/guide/provident-for-annuity", "/guide/ira-provident"]) expect(html, href).toContain(`href="${href.replace(/&/g, "&amp;")}"`);
  });

  it("links the general track's page from the words that name it, so the page stays linked from the guides it belongs to (D123)", () => {
    expect(data.exposures.map((e) => e.href)).toEqual(["/exposure/general-track"]);
    expect(html).toMatch(/<a [^>]*href="\/exposure\/general-track"[^>]*>מסלול כללי<\/a>/);
    expect(() => renderToString(createElement(MemoryRouter, null, createElement(InputsProvider, null, createElement(ProvenanceProvider, provenance, createElement(BeginnerGuideBody, { content, data: { ...data, exposures: [] }, figures: data.figures })))))).toThrow(/general-track/);
  });

  it("fails rather than print a sentence with a gap where the deposit ceiling its words read is missing", () => {
    const { "KGL-03": _kgl03, ...withoutCeiling } = data.figures;
    expect(() => page(withoutCeiling)).toThrow(/KGL-03/);
  });

  it("ships the head of every rule its words state", () => {
    for (const r of ["KGL-01", "KGL-02", "KGL-03", "KGL-06", "KGL-08", "KGL-09", "KGL-10", "KGL-11", "KGL-12", "KGL-13", "KH-16", "PF-01", "PF-02", "PF-03", "PF-14", "PF-19", "PF-29", "REG-19", "CAT-23", "MKT-02", "MKT-03", "TXK-01", "TXK-03", "TXK-04", "TXK-05", "TXK-07", "TXK-08", "TXK-09", "TXK-12", "TXK-13", "TXK-26", "PEN-26", "PEN-63", "PEN-71"]) expect(data.heads[r], r).toBeDefined();
  });
});

describe("the pension fund's beginner guide (D123: the comprehensive and the general fund in one)", async () => {
  const id = "pension-comprehensive";
  const data = await loader({ params: { id } } as Parameters<typeof loader>[0]);
  if (data.kind !== "beginner") throw new Error("the pension fund's guide is a beginner guide");
  const content = beginnerContent(id);
  if (!content) throw new Error("the pension fund's content is of the beginner shape");
  const provenance = { data: { rules: {}, heads: data.heads, figures: data.figures, terms: data.termsById, dimensions: data.dimensionNames, today: data.today } } as ComponentProps<typeof ProvenanceProvider>;
  const page = (figures: typeof data.figures) => renderToString(createElement(MemoryRouter, null, createElement(InputsProvider, null, createElement(ProvenanceProvider, provenance, createElement(BeginnerGuideBody, { content, data, figures })))));
  const html = page(data.figures);
  const text = html.replace(/<[^>]+>/g, " ").replace(/&nbsp;|\s+/g, " ").replace(/ ([.,:])/g, "$1");
  const headings = [...html.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/g)].map((m) => (m[1] ?? "").replace(/<[^>]+>/g, "").trim());

  it("is named and introduced as the guide list names it", () => {
    expect(data.name).toBe(guideIndex.entries.pension.name);
    expect(data.lede).toBe(guideIndex.entries.pension.line);
    expect(headings[0]).toBe(guideIndex.entries.pension.name);
  });

  it("shows its parts in the drawing's order, with no ״הידעת?״", () => {
    const order = [content.titles.explain, "מה הקרן עושה בשבילכם", "מאיפה בא הכסף", "במה הכסף מושקע", "ולמה יש גם קרן כללית", "מתי אפשר לגעת בכסף", "מס הכנסה", beginnerGuide.facts, beginnerGuide.deeper, beginnerGuide.related];
    expect(headings.filter((h) => order.includes(h))).toEqual(order);
    expect(headings).not.toContain(beginnerGuide.didYouKnow);
  });

  it("heads its chart, the comprehensive fund's card, with the chart's own question alone, after the explanation and before the facts", () => {
    const question = guideSignature.pages[id]?.question;
    if (!question) throw new Error("the pension fund's chart has a question");
    const at = text.indexOf(question);
    expect(at).toBeGreaterThan(text.indexOf(content.titles.explain));
    expect(at).toBeLessThan(text.indexOf(beginnerGuide.facts));
    expect(text.split(question).length - 1).toBe(1);
  });

  it("names its four moments of tax in order, and the three facts with their leads", () => {
    const moments = ["כשמפקידים", "כל עוד הכסף בקרן", "כשמקבלים קצבה", "כשמושכים בבת אחת"].map((m) => text.indexOf(m));
    expect(moments.every((m) => m > text.indexOf("מס הכנסה"))).toBe(true);
    expect([...moments].sort((a, b) => a - b)).toEqual(moments);
    for (const lead of ["החברה גובה דמי ניהול", "כשמפסיקים להפקיד, הביטוח נשמר לזמן מוגבל", "אפשר לעבור לקרן של חברה אחרת"]) expect(text).toContain(lead);
  });

  it("says the annuity's exempt amount for the year its figure is for, and the share the law reaches, from the records", () => {
    // the 2026 deductions booklet, p.12 (TXP-14 in the rule base): 57.5% of 9,430 ₪, 5,422 ₪ a month; 67% from 2028
    // (a tag between a prefix and its figure leaves a space in this text)
    expect(text).toMatch(/ב־ ?2026 זה עד 5,422 ₪ בחודש: 57.5% מתקרה של 9,430 ₪/);
    expect(text).toMatch(/עד 67% ב־ ?2028/);
    // PEN-12 and PEN-13 in the rule base: at least 25% for more than 90 days; an orphan is a child under 21
    expect(text).toMatch(/לפחות 25% מכושר העבודה ליותר מ־ ?90 יום/);
    expect(text).toMatch(/לילדים עד גיל 21/);
  });

  it("says the state's guaranteed return as the law sets it: both shares of assets, the target, and the gain above it going to the state", () => {
    // PEN-18 in the rule base (s.34ב, s.34ג(ב)): 70% of the assets standing against those entitled before 2004, 30% of the fund's other
    // assets, a target of 5.15% a year over the CPI, and a return above the target goes to the state's designated fund
    expect(text).toMatch(/70% מהנכסים שעומדים מול ההתחייבויות למי שכבר היה זכאי לקצבה מקרן כזו לפני 2004, ו־ ?30% משאר הנכסים/);
    expect(text).toMatch(/היעד הוא 5.15% בשנה מעל עליית המדד, ותשואה מעל היעד על החלק הזה עוברת לקרן של המדינה/);
    expect(text).not.toMatch(/30% מנכסי הקרן/);
  });

  it("fails rather than print a sentence with a gap where a figure its words read is missing", () => {
    const tx = data.figures["TXP-14"];
    if (!tx?.figures) throw new Error("TXP-14 holds figures");
    const { exempt_amount: _gone, ...rest } = tx.figures;
    expect(() => page({ ...data.figures, "TXP-14": { ...tx, figures: rest } })).toThrow(/TXP-14:exempt_amount/);
    const { "PEN-12": _pen12, ...withoutPen12 } = data.figures;
    expect(() => page(withoutPen12)).toThrow(/PEN-12/);
  });

  it("leaves the product guide's reference sections to the deeper pages", () => {
    for (const s of guideCopy.sections) expect(headings, s.title).not.toContain(s.title);
    expect(headings).not.toContain(guideWorth.title);
  });

  it("opens the pension tracks, the companies, the fee page and its rules, and the three guides beside it", () => {
    for (const href of [trackBrowserPath(id), companiesPath({ product: id }), dealPagePath({ wrapper: id }), rulesPath({ product: id }), "/guide/provident-for-annuity", "/guide/keren-hishtalmut", "/guide/kupat-gemel-lehashkaa"]) expect(html, href).toContain(`href="${href.replace(/&/g, "&amp;")}"`);
  });

  it("ships the head of every rule its words state", () => {
    for (const r of ["PEN-01", "PEN-03", "PEN-06", "PEN-07", "PEN-08", "PEN-10", "PEN-12", "PEN-13", "PEN-15", "PEN-16", "PEN-17", "PEN-18", "PEN-23", "PEN-26", "PEN-27", "PEN-30", "PEN-31", "PEN-68", "PEN-69", "PEN-70", "CAT-15", "CAT-47", "PF-04", "PF-13", "PF-14", "PF-19", "PF-23", "PF-29", "SW-12", "TXP-01", "TXP-02", "TXP-04", "TXP-10", "TXP-11", "TXP-13", "TXP-14", "TXP-15", "TXP-18", "TXP-19", "TXP-21", "TXP-24", "TXP-32"]) expect(data.heads[r], r).toBeDefined();
  });

  it("is where the general fund's guide leads: that fund has no guide page of its own, and its other pages stay", async () => {
    expect(guidePath("pension-general")).toBe(guidePath(id));
    const moved = await loader({ params: { id: "pension-general" } } as Parameters<typeof loader>[0]).catch((r: unknown) => r);
    expect(moved instanceof Response && moved.headers.get("Location")).toBe(guidePath(id));
    expect(trackBrowserPath("pension-general")).toBe("/tracks/pension-general");
  });
});

describe("the makam's beginner guide", async () => {
  const id = "makam";
  const data = await loader({ params: { id } } as Parameters<typeof loader>[0]);
  if (data.kind !== "beginner") throw new Error("the makam's guide is a beginner guide");
  const content = beginnerContent(id);
  if (!content) throw new Error("the makam's content is of the beginner shape");
  const provenance = { data: { rules: {}, heads: data.heads, figures: data.figures, terms: data.termsById, dimensions: data.dimensionNames, today: data.today } } as ComponentProps<typeof ProvenanceProvider>;
  const page = (figures: typeof data.figures) => renderToString(createElement(MemoryRouter, null, createElement(InputsProvider, null, createElement(ProvenanceProvider, provenance, createElement(BeginnerGuideBody, { content, data, figures })))));
  const html = page(data.figures);
  const text = html.replace(/<[^>]+>/g, " ").replace(/&nbsp;|\s+/g, " ").replace(/ ([.,:])/g, "$1");
  const headings = [...html.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/g)].map((m) => (m[1] ?? "").replace(/<[^>]+>/g, "").trim());

  it("is named as the guide list names it", () => {
    expect(data.name).toBe(guideIndex.entries.makam.name);
  });

  it("shows its parts in the drawing's order, with no ״הידעת?״", () => {
    const order = [content.titles.explain, "מי משלם", "כמה מרוויחים", "למה המחיר כמעט לא זז עם הריבית", "לא צמוד למדד", "איך קונים", beginnerGuide.facts, beginnerGuide.deeper, beginnerGuide.related];
    expect(headings.filter((h) => order.includes(h))).toEqual(order);
    expect(headings).not.toContain(beginnerGuide.didYouKnow);
  });

  it("heads its chart with the chart's own question alone, after the explanation and before the facts", () => {
    const question = guideSignature.pages[id]?.question;
    if (!question) throw new Error("the makam's chart has a question");
    const at = text.indexOf(question);
    expect(at).toBeGreaterThan(text.indexOf(content.titles.explain));
    expect(at).toBeLessThan(text.indexOf(beginnerGuide.facts));
    expect(text.split(question).length - 1).toBe(1);
  });

  it("shows the chart in the reader's shekels: what was paid, the face value at redemption and the worth on the sale day, no price per 100", () => {
    expect(text).toContain(guideSignature.makam.chart.paid);
    expect(text).toContain(guideSignature.makam.chart.face);
    expect(text).toContain(guideSignature.makam.figures.value);
    expect(text).not.toContain("ל־100");
  });

  it("states two facts: the tax, at TXI-11's rate from its record, and the banks' ban on custody", () => {
    // TXI-11 in the rule base: the discount is taxed at 15%
    expect(text).toContain("מנכים מראש 15% מהרווח");
    expect(text).toContain("בבנק אין דמי ניהול פיקדון על מק״מ");
    expect(text).not.toContain("לא נועל ריבית");
    expect(html.match(/<li[^>]*border-t/g)?.length).toBe(2);
  });

  it("fails rather than print a sentence with a gap where the tax rate its facts read is missing", () => {
    const { "TXI-11": _txi11, ...withoutRate } = data.figures;
    expect(() => page(withoutRate)).toThrow(/TXI-11/);
  });

  it("leaves the product guide's sections to the deeper pages", () => {
    for (const s of guideCopy.sections) expect(headings, s.title).not.toContain(s.title);
    expect(headings).not.toContain(guideWorth.title);
  });

  it("opens its fee page and its rules, the bond and the securities account from its words, and the four guides beside it with their names", () => {
    for (const href of [dealPagePath({ wrapper: id }), rulesPath({ product: id }), guidePath("bond"), guidePath("brokerage-account"), guidePath("money-market-fund-daily"), guidePath("bank-deposit")]) expect(html, href).toContain(`href="${href.replace(/&/g, "&amp;")}"`);
    expect(data.related.map((r) => r.label)).toEqual(["איגרת חוב", "קרן כספית", "פיקדון", "חשבון ניירות ערך"]);
  });

  it("ships the head of every rule its words state", () => {
    for (const r of ["GOV-01", "GOV-02", "GOV-03", "GOV-04", "GOV-06", "GOV-22", "GOV-23", "GOV-26", "BRK-32", "BND-01", "BND-02", "BND-04", "BND-09", "BND-16", "TXI-11", "TXI-12", "TXS-05", "BRK-17", "BANK-18"]) expect(data.heads[r], r).toBeDefined();
  });
});

describe("the money-market fund's beginner guide (D123: the daily and the renewable fund in one)", async () => {
  const id = "money-market-fund-daily";
  const data = await loader({ params: { id } } as Parameters<typeof loader>[0]);
  if (data.kind !== "beginner") throw new Error("the money-market fund's guide is a beginner guide");
  const content = beginnerContent(id);
  if (!content) throw new Error("the money-market fund's content is of the beginner shape");
  const provenance = { data: { rules: {}, heads: data.heads, figures: data.figures, terms: data.termsById, dimensions: data.dimensionNames, today: data.today } } as ComponentProps<typeof ProvenanceProvider>;
  const page = (figures: typeof data.figures) => renderToString(createElement(MemoryRouter, null, createElement(InputsProvider, null, createElement(ProvenanceProvider, provenance, createElement(BeginnerGuideBody, { content, data, figures })))));
  const html = page(data.figures);
  const text = html.replace(/<[^>]+>/g, " ").replace(/&nbsp;|\s+/g, " ").replace(/ ([.,:])/g, "$1");
  const headings = [...html.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/g)].map((m) => (m[1] ?? "").replace(/<[^>]+>/g, "").trim());

  it("is named and introduced as the guide list names it", () => {
    expect(data.name).toBe(guideIndex.entries["money-market-fund"].name);
    expect(data.lede).toBe(guideIndex.entries["money-market-fund"].line);
    expect(headings[0]).toBe(guideIndex.entries["money-market-fund"].name);
  });

  it("shows its parts in the drawing's order, with no ״הידעת?״", () => {
    const order = [content.titles.explain, "כמה מרוויחים", "למה הסיכון נמוך", "מתי הכסף חוזר", "קרן כספית מתחדשת", "איך קונים", beginnerGuide.facts, beginnerGuide.deeper, beginnerGuide.related];
    expect(headings.filter((h) => order.includes(h))).toEqual(order);
    expect(headings).not.toContain(beginnerGuide.didYouKnow);
  });

  it("heads its chart, the ladder, with the chart's own question alone, after the explanation and before the facts", () => {
    const question = guideSignature.pages[id]?.question;
    if (!question) throw new Error("the money-market fund's chart has a question");
    const at = text.indexOf(question);
    expect(at).toBeGreaterThan(text.indexOf(content.titles.explain));
    expect(at).toBeLessThan(text.indexOf(beginnerGuide.facts));
    expect(text.split(question).length - 1).toBe(1);
  });

  it("states two facts: the tax withheld at TXS-05's rate on the real gain, from its record, and a bank's fees", () => {
    // TXS-05 in the rule base: a bank or TASE member withholds 25% of the real capital gain on a sale
    // the lead's term keeps its prefix outside its mark, so the text read here has a space after "ה"
    expect(text).toContain("מנכים 25% מהרווח מעל ה אינפלציה, רק כשמוכרים");
    // MF-71 in the rule base: without a distribution agreement, at most 0.1% a year
    expect(text).toContain("עד 0.1% בשנה");
    expect(text).toContain("בבנק אין עמלת קנייה ומכירה");
    expect(html.match(/<li[^>]*border-t/g)?.length).toBe(2);
  });

  it("fails rather than print a sentence with a gap where a figure its facts read is missing", () => {
    const { "TXS-05": _txs05, ...withoutRate } = data.figures;
    expect(() => page(withoutRate)).toThrow(/TXS-05/);
    const { "MF-71": _mf71, ...withoutFee } = data.figures;
    expect(() => page(withoutFee)).toThrow(/MF-71/);
  });

  it("leaves the product guide's sections to the deeper pages", () => {
    for (const s of guideCopy.sections) expect(headings, s.title).not.toContain(s.title);
    expect(headings).not.toContain(guideWorth.title);
  });

  it("opens its rules, then its fee page, the securities account from its words, and the three guides beside it with their names", () => {
    const rules = html.indexOf(`href="${rulesPath({ product: id }).replace(/&/g, "&amp;")}"`);
    const fees = html.indexOf(`href="${dealPagePath({ wrapper: id }).replace(/&/g, "&amp;")}"`);
    expect(rules).toBeGreaterThan(-1);
    expect(fees).toBeGreaterThan(rules);
    for (const href of [guidePath("brokerage-account"), guidePath("makam"), guidePath("bank-deposit")]) expect(html, href).toContain(`href="${href}"`);
    // the records spell מק"מ with ASCII quotes; the chip shows it with gershayim
    expect(data.related.map((r) => r.label)).toEqual(['מק"מ', "פיקדון", "חשבון ניירות ערך"]);
  });

  it("holds the renewable fund's own section, where that fund's guide leads: it has no guide page of its own, and its other pages stay", async () => {
    const at = guidePath("money-market-fund-renewable");
    expect(at.startsWith(`${guidePath(id)}#`)).toBe(true);
    const anchor = at.slice(at.indexOf("#") + 1);
    const section = html.match(new RegExp(`<div[^>]* id="${anchor}"[^>]*>[\\s\\S]*?<h3[^>]*>([^<]*)</h3>`));
    expect(section?.[1]).toBe("קרן כספית מתחדשת");
    const moved = await loader({ params: { id: "money-market-fund-renewable" } } as Parameters<typeof loader>[0]).catch((r: unknown) => r);
    expect(moved instanceof Response && moved.status).toBe(301);
    expect(moved instanceof Response && moved.headers.get("Location")).toBe(at);
    expect(rulesPath({ product: "money-market-fund-renewable" })).toBe("/rules?product=money-market-fund-renewable");
    expect(dealPagePath({ wrapper: "money-market-fund-renewable" })).toBe("/deal?wrapper=money-market-fund-renewable");
  });

  it("ships the head of every rule its words state", () => {
    for (const r of ["MF-01", "MF-07", "MF-08", "MF-09", "MF-10", "MF-15", "MF-16", "MF-24", "MF-29", "MF-30", "MF-34", "MF-35", "MF-36", "MF-37", "MF-41", "MF-71", "MF-74", "MF-79", "MF-80", "REG-10", "BANK-06", "TXS-05", "TXS-08", "TXS-09", "TXS-24"]) expect(data.heads[r], r).toBeDefined();
  });
});
