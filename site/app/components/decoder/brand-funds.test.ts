// A company page's fund tables follow the index page's rules for chips (design.md, "Say a catch only where it earns it"; guidelines/working.md
// 4.3, the plan grid): a label the index page says as no chip is no chip here, and a chip of the tax inside a fund that every fund of a table
// carries is one line under the table, on no row. Rendered for every company page on the collected data; patterns only.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { invest } from "../../copy";
import { brandFunds, loadBrands, type BrandFundRow } from "../../lib/brands.server";
import { DIVIDEND_TAX_COUNTS, isChip, label } from "../../lib/labels";
import { BrandFundList } from "./brand-funds";

const tables = loadBrands().flatMap((b) => brandFunds(b).map((g) => ({ name: `${b.id} ${g.kind}`, group: g })));
const html = (g: (typeof tables)[number]["group"]) => renderToStaticMarkup(createElement(MemoryRouter, null, createElement(BrandFundList, { funds: g.funds, kind: g.kind })));
/** The chips a table draws, by label id: each fund's row draws a chip twice, in the table and in the phone's row. */
const drawn = (page: string, id: string) => page.split(`data-label="${id}"`).length - 1;

describe("a company page's fund tables say each label as the index page does", () => {
  it("there are company pages with labelled funds to check", () => {
    expect(tables.filter((t) => t.group.funds.some((f) => f.labels.length > 0)).length).toBeGreaterThan(0);
  });
  it("a label the index page says as no chip is no chip on a company page", () => {
    const said = tables.flatMap(({ name, group }) => {
      const page = html(group);
      const ids = [...new Set(group.funds.flatMap((f) => f.labels.filter((l) => !isChip(l)).map((l) => l.id)))];
      return ids.filter((id) => drawn(page, id) > 0).map((id) => `${name}: ${id}`);
    });
    expect(said).toEqual([]);
  });
  it("no chip of the tax inside a fund is on every row of a table of two or more funds", () => {
    const everyRow = tables.flatMap(({ name, group }) => {
      if (group.funds.length < 2) return [];
      const page = html(group);
      const ids = [...new Set(group.funds.flatMap((f) => f.labels.map((l) => l.id)))];
      // a chip under the table, after its lead, is drawn once; on every row it is drawn twice a row
      return ids.filter((id) => drawn(page, id) >= 2 * group.funds.length && group.funds.every((f) => f.labels.some((l) => l.id === id && isChip(l)))).filter((id) => Object.hasOwn(DIVIDEND_TAX_COUNTS, id)).map((id) => `${name}: ${id}`);
    });
    expect(everyRow).toEqual([]);
  });
  it("is caught where a table draws a label the index page says as no chip", () => {
    // the receipt's tax line names the tax on each distribution, so the index page draws no chip of it (`LabelSay`)
    const distribution = label("tax-distribution");
    expect(isChip(distribution)).toBe(false);
    const row = (id: string): BrandFundRow => ({ id, name: `קרן ${id}`, number: null, follows: null, page: null, labels: [label("pays-distributing"), distribution], fixed: null, variable: null, trustee: null, noVariable: true, noTrustee: true, promotions: [] });
    const page = html({ kind: "etf", funds: [row("a"), row("b")] });
    expect(drawn(page, distribution.id)).toBe(0);
    expect(drawn(page, "pays-distributing")).toBeGreaterThan(0);
  });
  it("what every fund of a table carries is said once, under it", () => {
    const lifted = tables.filter(({ group }) => html(group).includes(invest.lists.funds.allCarry));
    for (const { name, group } of lifted) expect(html(group).split(invest.lists.funds.allCarry).length - 1, name).toBe(1);
  });
});

describe("a company page's fund number opens the fund's own page", () => {
  const rows = (kind: string) => tables.filter((t) => t.group.kind === kind).flatMap((t) => t.group.funds).flatMap((f) => (f.number !== null && f.number !== "" ? [{ page: f.page, number: f.number }] : []));
  it("an ETF's opens its ETF page on the market site, and says so", () => {
    expect(rows("etf").length).toBeGreaterThan(0);
    for (const f of rows("etf")) expect(f.page).toEqual({ site: "tase-market", href: `https://market.tase.co.il/he/market_data/etf/${f.number}/major_data` });
    const etf = tables.find((t) => t.group.kind === "etf" && t.group.funds.some((f) => f.page !== null));
    const first = etf?.group.funds.find((f) => f.page !== null);
    if (!etf || !first) throw new Error("an ETF with a page");
    expect(html(etf.group)).toContain(`aria-label="${first.number ?? ""}, בדף הקרן באתר הבורסה"`);
  });
  it("a tracking fund's opens its page on Maya", () => {
    expect(rows("tracking").length).toBeGreaterThan(0);
    for (const f of rows("tracking")) expect(f.page).toEqual({ site: "maya", href: `https://maya.tase.co.il/he/funds/mutual-funds/${f.number}` });
  });
});
