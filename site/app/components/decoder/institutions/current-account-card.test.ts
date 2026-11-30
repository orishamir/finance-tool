// A bank's current account as its card says what each of its values is, a figure, a word or "unknown", never the record's own "null"; it
// prints the bank's doubt and folds the bank's conditions, never the record's English notes; and it has no line of a deposit's (no term,
// break, exits or renewal: the money is there at any time).
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { buildInstitution } from "../../../lib/institutions.server";
import { loadDepositTerms } from "../../../lib/instruments.server";
import { r4catalogue } from "../../../copy";
import { ProvenanceProvider } from "../../provenance";
import { CurrentAccountCard } from "./current-account-card";

const data = { rules: {}, terms: {}, dimensions: {}, today: "2026-11-30" };
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("a bank's current account card", () => {
  const banks = [...new Set(loadDepositTerms().map((d) => d.bank))];
  // each account with the rules its own page loads, as the page renders it
  const cards = banks.flatMap((id) => {
    const page = buildInstitution(id);
    const known = new Set(Object.keys(page?.rules ?? {}));
    return page?.groups.flatMap((g) => g.products.filter((p) => p.currentAccount).map((p) => ({ p, wrapperName: g.wrapperName, known }))) ?? [];
  });
  const render = (r: (typeof cards)[number]) => renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data } as never, createElement(CurrentAccountCard, { p: r.p, known: r.known, wrapperName: r.wrapperName }))));

  it("never prints a record's null or undefined", () => {
    expect(cards.length).toBeGreaterThan(5);
    const bad = cards.filter((r) => /\b(null|undefined|NaN)\b/.test(text(render(r)))).map((r) => r.p.id);
    expect(bad).toEqual([]);
  });

  it("prints the bank's conditions and doubt, never its English notes", () => {
    for (const r of cards) {
      const html = text(render(r));
      if (r.p.conditions) expect(html, r.p.id).toContain(r4catalogue.currentConditions);
      if (r.p.doubt) expect(html, r.p.id).toContain(r.p.doubt.slice(0, 12));
      expect(html, r.p.id).not.toMatch(/\b(Printed|Read|Conditions|DOUBT|Nominal)\b/);
      for (const q of [r.p.conditions ?? "", r.p.doubt ?? ""]) expect(q, r.p.id).not.toMatch(/[A-Za-z]{3,}\s+[A-Za-z]{3,}/);
    }
    expect(cards.some((r) => r.p.doubt)).toBe(true);
  });

  it("has no line of a deposit's, and quotes nothing about a break", () => {
    const l = r4catalogue.labels;
    const line = (label: string) => new RegExp(`<dt[^>]*>(?:\\s*<[^>]+>)*\\s*${label}\\s*(?:<[^>]+>\\s*)*</dt>`);
    for (const r of cards) {
      const html = render(r);
      expect(html, r.p.id).toMatch(line(l.linkage));
      for (const label of [l.term, l.breakTerms, l.exits, l.autoRenew]) expect(html, `${r.p.id} ${label}`).not.toMatch(line(label));
      expect(r.p.breakTerms.quotes, r.p.id).toEqual([]);
    }
  });
});
