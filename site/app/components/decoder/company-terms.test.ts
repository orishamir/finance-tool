// /documents' folds of the companies with no page here list their entries as a company page lists its own (D101, D116): each entry a
// line whose title is the button that opens its card, the rule's code nowhere on the line, and the card not drawn in the fold. Each
// line keeps an element id of its own, where an address of the entry lands. Rendered on the collected data: whatever the records say.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { beforeAll, describe, expect, it } from "vitest";
import { ProvenanceProvider, type ProvenanceData } from "../provenance";
import { NoPageCompanyTerms } from "./company-terms";

let html = "";
let companies: readonly { readonly id: string; readonly name: string; readonly ids: readonly string[] }[] = [];
let render: (list: readonly { readonly id: string; readonly name: string; readonly ids: readonly string[] }[]) => string = () => "";

beforeAll(async () => {
  const { loadRules } = await import("../../lib/data.server");
  const { companyLinks, noPageCompanyTerms, ownDocuments } = await import("../../lib/institutions.server");
  const all = loadRules();
  companies = noPageCompanyTerms(all).companies;
  const rules = Object.fromEntries(companies.flatMap((c) => c.ids).flatMap((id) => (all[id] ? [[id, all[id]]] : [])));
  const data = { rules, terms: {}, dimensions: {}, today: "2026-11-30", ownDocs: ownDocuments(all), companies: companyLinks() } as ProvenanceData;
  render = (list) => renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data } as never, createElement(NoPageCompanyTerms, { companies: list, none: [] })))).replace(/<!-- -->/g, "");
  html = render(companies);
});

/** The page's words, tags gone. */
const words = () => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("the entries of a company with no page here", () => {
  it("there are some", () => {
    expect(companies.length).toBeGreaterThan(0);
  });
  it("are each a line whose title is a button, one button per entry", () => {
    const entries = companies.reduce((n, c) => n + c.ids.length, 0);
    const lines = [...html.matchAll(/<li\b[^>]*>\s*<button\b/g)];
    expect(lines).toHaveLength(entries);
  });
  it("show no rule's code, which only the card they open shows", () => {
    const text = words();
    for (const id of companies.flatMap((c) => c.ids)) expect(text, id).not.toContain(id);
  });
  it("keep an element id each, the entry's own under the first company that lists it, where an address of it lands", () => {
    const ids = [...html.matchAll(/<li\b[^>]*\bid="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of new Set(companies.flatMap((c) => c.ids))) expect(ids, id).toContain(id);
    for (const c of companies) expect(html, c.id).toContain(`id="terms-${c.id}"`);
  });
  it("give an entry two companies list an id under each, its own under the first", () => {
    const id = companies.flatMap((c) => c.ids)[0];
    if (!id) throw new Error("no company with no page lists an entry");
    const shared = render([
      { id: "first", name: "א", ids: [id] },
      { id: "second", name: "ב", ids: [id] },
    ]);
    const ids = [...shared.matchAll(/<li\b[^>]*\bid="([^"]+)"/g)].map((m) => m[1]);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
    expect(ids[0]).toBe(id);
  });
});
