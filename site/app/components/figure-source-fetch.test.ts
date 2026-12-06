// A sourced figure's sheet whose rule the page holds only the head of: the figure's own source (its title, link and checked date) shows at
// once, while the rule's card file is on its way; the Hebrew names it borrows from the rule's source join when the file arrives; and when
// the file fails, the own source stays with the retry line under it.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { rule as ruleCopy, system } from "../copy";
import { loadRules } from "../lib/data.server";
import { fmt } from "../lib/format";
import { ruleCardData } from "../lib/rule-uses.server";
import { ruleHeadOf } from "../lib/rule-head";
import { documentKey, pickSources } from "../lib/sources";
import type { SiteValue } from "../lib/value";
import { ProvenanceProvider, type ProvenanceData } from "./provenance";
import { SheetContent, fetchCard } from "./provenance-sheets";

const today = "2026-11-26";
const checked = "2026-10-14";
const all = loadRules();

/** A value the test needs, or a failure that names it. */
function must<T>(v: T | undefined | null, what: string): T {
  if (v === undefined || v === null) throw new Error(`missing: ${what}`);
  return v;
}

// a rule whose sources cite one document once, by a Hebrew title the figure's own source does not carry: the name the figure borrows
const rule = must(
  Object.values(all).find((r) => {
    if (r.strength === "open") return false;
    const sources = pickSources(r);
    const s = sources[0];
    return !!s?.title_he && /^https:/.test(s.url) && !s.page && !s.quote && !s.fragment && sources.filter((x) => documentKey(x.url) === documentKey(s.url)).length === 1;
  }),
  "a rule citing one document once by a Hebrew title",
);
const cited = must(pickSources(rule)[0], "the rule's source");
const titleHe = must(cited.title_he, "the source's Hebrew title");
const file = must(ruleCardData(rule.id), `${rule.id}'s card data`);
const head = ruleHeadOf(rule, { rules: all, today });

const figure = (more: Partial<SiteValue> = {}): SiteValue => ({
  value: 1.5,
  unit: "pct",
  source: { url: cited.url, title: "An English title of the document", publisher: "A publisher", strength: "primary" },
  checked,
  effective_from: null,
  effective_to: null,
  update_rule: "market",
  state: "sourced",
  rule_ids: [rule.id],
  ...more,
});

const page = (id: string): ProvenanceData => ({ rules: {}, terms: {}, dimensions: {}, today, heads: { [id]: { ...head, id } } });
/** The sheet's markup, and its words alone. */
const sheet = (value: SiteValue, data: ProvenanceData) => {
  const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data } as never, createElement(SheetContent, { item: { kind: "value", value }, data, headId: "h", descId: "d" }))));
  const words = (html.split("<dialog")[0] ?? "").replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  return { html, words };
};
/** The figure's own source as its sheet must show it from the first moment: its link, its title and the date it was checked. */
const expectOwnSource = (s: { readonly html: string; readonly words: string }) => {
  expect(s.html).toContain(`href="${cited.url.replaceAll("&", "&amp;")}`);
  expect(s.words).toContain(fmt.date(checked));
};

describe("a sourced figure's sheet whose rule the page holds only the head of", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows its own source while the rule's file is on its way, adds the borrowed Hebrew title when it arrives", async () => {
    let arrive: (r: Response) => void = () => undefined;
    vi.stubGlobal("fetch", vi.fn(async () => new Promise<Response>((res) => (arrive = res))));
    const on = fetchCard(rule.id);
    const waiting = sheet(figure(), page(rule.id));
    expectOwnSource(waiting);
    expect(waiting.words).not.toContain(titleHe);
    expect(waiting.words).not.toContain(ruleCopy.loadFailed);
    expect(waiting.words).not.toContain(system.loading);
    // the fetch starts after the schema's import: wait until it has been called before answering it
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
    arrive(new Response(JSON.stringify(file), { status: 200 }));
    await on;
    const arrived = sheet(figure(), page(rule.id));
    expectOwnSource(arrived);
    expect(arrived.words).toContain(titleHe);
    expect(arrived.words).not.toContain(ruleCopy.loadFailed);
  });

  it("keeps its own source after the rule's file fails, with the retry line under it", async () => {
    // an id of its own, so the visit's store of fetched files holds this test's failure only
    const id = `${rule.id}-FAILS`;
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))));
    await fetchCard(id);
    const failed = sheet(figure({ rule_ids: [id] }), page(id));
    expectOwnSource(failed);
    expect(failed.words).toContain(ruleCopy.loadFailed);
    expect(failed.words).toContain(ruleCopy.retry);
    expect(failed.words.indexOf(fmt.date(checked))).toBeLessThan(failed.words.indexOf(ruleCopy.loadFailed));
  });
});
