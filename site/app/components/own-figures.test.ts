// D31 on screen: no caution icon on a company's figure about its own product; the icon stays on one out of context.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { computed, type SiteValue } from "../lib/value";
import { Num, OwnCompanyPage, ProvenanceProvider, catchesOf } from "./provenance";
import { CatchSheet, ValueSheet } from "./provenance-sheets";
import { FeeFigure } from "./kit";

const fee = (extra: Partial<SiteValue> = {}): SiteValue => ({
  value: 0.24,
  unit: "pct_per_year",
  source: { url: "https://example.org/harel.pdf", title: "הדוח של הראל על הקרן", publisher: "הראל", strength: "institution" },
  checked: "2026-09-30",
  effective_from: null,
  effective_to: null,
  update_rule: "provider-set",
  state: "sourced",
  ...extra,
});

const data = { rules: {}, terms: {}, dimensions: {}, today: "2026-10-26" };
const inProvider = (child: ReturnType<typeof createElement>) => renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data, children: child })));
// the caution mark is the triangle icon with the caution colour
const caution = (html: string) => (html.match(/text-caution/g) ?? []).length;

describe("Num", () => {
  it("shows no caution icon for a company's own figure", () => {
    expect(caution(inProvider(createElement(Num, { value: fee({ own: "הראל" }) })))).toBe(0);
  });
  it("shows the caution icon for a company's figure out of context", () => {
    expect(caution(inProvider(createElement(Num, { value: fee() })))).toBeGreaterThan(0);
  });
  it("does not say 'לפי החברה' in the label of an own figure", () => {
    expect(inProvider(createElement(Num, { value: fee({ own: "הראל" }) }))).not.toContain("לפי החברה");
    expect(inProvider(createElement(Num, { value: fee() }))).toContain("לפי החברה");
  });
});

describe("the sheet", () => {
  const sheet = (v: SiteValue) => inProvider(createElement(ValueSheet, { value: v, exact: false, data, headId: "h", descId: "d" }));
  it("an own figure shows its source line and no amber block", () => {
    const html = sheet(fee({ own: "הראל" }));
    expect(html).toContain("הדוח של הראל על הקרן");
    expect(html).not.toContain("לפי החברה");
  });
  it("an out-of-context figure keeps the amber block", () => {
    expect(sheet(fee())).toContain("לפי החברה");
  });
  // each input opens its own sheet with its source, so a calculated figure's catch sheet prints none of its inputs' sources
  const catchSheet = (v: SiteValue) => inProvider(createElement(CatchSheet, { value: v, catches: catchesOf(v, { today: "2026-11-07", figure: true, staleSaid: false, aheadSaid: false, onPage: (x) => x }), exact: false, data, headId: "h", descId: "d" }));
  it("a catch sheet names no input's source: each input is a figure that opens its own sheet", () => {
    const other = fee({ source: { url: "https://example.org/other.pdf", title: "מסמך אחר", publisher: "הראל", strength: "institution" } });
    const html = catchSheet(computed(0.37, "pct_per_year", "F-92", { a: fee({ own: "הראל" }), b: other }, { today: "2026-11-07", lead: "מה המספר אומר", signed: true }));
    expect(html).not.toContain("הדוח של הראל על הקרן");
    expect(html).not.toContain("מסמך אחר");
  });
  it("a catch sheet heads a signed figure with its sign", () => {
    expect(catchSheet(computed(0.37, "pct_per_year", "F-92", { a: fee({ own: "הראל" }) }, { today: "2026-11-07", signed: true }))).toContain("+0.37%");
    expect(catchSheet(computed(-0.37, "pct_per_year", "F-92", {}, { today: "2026-11-07", signed: true }))).toContain("−0.37%");
  });
});

describe("a fund's fee in a list of funds", () => {
  it("has the figure and no caution icon", () => {
    const html = inProvider(createElement(FeeFigure, { value: fee({ own: "הראל" }) }));
    expect(html).toContain("0.24");
    expect(caution(html)).toBe(0);
  });
});

describe("a figure on a page about one company", () => {
  // the page's company and where its own documents live, as PageShell fills them
  const page = { ...data, pageCompanies: ["harel"], companies: { harel: { name: "הראל", href: "/companies/harel", hasPage: true, docs: { own_hosts: ["harel-group.co.il"] } } } };
  const onPage = (v: SiteValue) => renderToStaticMarkup(createElement(MemoryRouter, null, createElement(OwnCompanyPage, null, createElement(ProvenanceProvider, { data: page } as never, createElement(Num, { value: v })))));
  it("is the company's own where its source is the company's document: no caution", () => {
    expect(caution(onPage(fee({ source: { url: "https://www.harel-group.co.il/fees.pdf", title: "דוח", publisher: "הראל", strength: "institution" } })))).toBe(0);
  });
  it("keeps its caution where its source is another company's document", () => {
    expect(caution(onPage(fee({ source: { url: "https://example.org/other.pdf", title: "דוח", publisher: "אחרת", strength: "institution" } })))).toBeGreaterThan(0);
  });
  // a figure worked out from company figures, at figure size where a computed figure shows the caution of a company source it rests on
  const big = (v: SiteValue) => renderToStaticMarkup(createElement(MemoryRouter, null, createElement(OwnCompanyPage, null, createElement(ProvenanceProvider, { data: page } as never, createElement(Num, { value: v, size: "figure" })))));
  const harel = fee({ source: { url: "https://www.harel-group.co.il/fees.pdf", title: "דוח", publisher: "הראל", strength: "institution" } });
  const other = fee({ source: { url: "https://example.org/other.pdf", title: "דוח", publisher: "אחרת", strength: "institution" } });
  it("worked out from the company's own documents only, is its own: no caution", () => {
    expect(caution(big(computed(0.48, "pct_per_year", "F-111", { a: harel, b: harel }, { today: "2026-10-26" })))).toBe(0);
  });
  it("worked out from another company's document too, carries no caution either: a calculated figure carries none for a company's document (design.md)", () => {
    expect(caution(big(computed(0.48, "pct_per_year", "F-111", { a: harel, b: other }, { today: "2026-10-26" })))).toBe(0);
  });
});
