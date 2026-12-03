// A chip of the tax inside a fund that every fund in a list carries alike changes no choice between them (design.md, "Say a catch only
// where it earns it"): the list says it once, in a line under it, and no row carries it. The three chips of an added index that lacks its
// details are one chip, whose card names what is missing.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { invest } from "../copy";
import { chipsEveryFundCarries, label } from "../lib/labels";
import type { BrandFundRow } from "../lib/brands.server";
import { BrandFundList } from "./decoder/brand-funds";

const swap = label("tax-fund-dividend-swap");
const counted = label("tax-fund-dividend");
const hedged = label("hedged");

describe("a chip every fund in a list carries", () => {
  it("is said once for the list where every fund carries it with the same words", () => {
    expect(chipsEveryFundCarries([[swap, hedged], [swap], [hedged, swap]]).map((l) => l.id)).toEqual(["tax-fund-dividend-swap"]);
  });
  it("stays on the funds where one fund lacks it or carries other words", () => {
    expect(chipsEveryFundCarries([[swap], [counted]])).toEqual([]);
    expect(chipsEveryFundCarries([[swap], [{ ...swap, explain: "אחר" }]])).toEqual([]);
  });
  it("is only a chip of the tax inside a fund, and a list of one fund keeps its chip", () => {
    expect(chipsEveryFundCarries([[hedged], [hedged]])).toEqual([]);
    expect(chipsEveryFundCarries([[swap]])).toEqual([]);
  });

  const row = (id: string, labels = [swap]): BrandFundRow => ({ id, name: `קרן ${id}`, number: null, follows: null, mayaHref: null, labels, fixed: null, variable: null, trustee: null, noVariable: true, noTrustee: true, promotions: [] });
  const page = (funds: BrandFundRow[]) => renderToStaticMarkup(createElement(MemoryRouter, null, createElement(BrandFundList, { funds, kind: "etf" })));
  const chips = (html: string) => html.split(`data-label="${swap.id}"`).length - 1;
  it("on a company page: one line under the table, and no row's chip", () => {
    const html = page([row("a"), row("b"), row("c")]);
    expect(chips(html)).toBe(1);
    expect(html).toContain(invest.lists.funds.allCarry);
    expect(html.indexOf(invest.lists.funds.allCarry)).toBeGreaterThan(html.indexOf("קרן c"));
  });
  it("on a company page where it sets a fund apart: on that fund's row, twice (the table and the phone's row), with no line", () => {
    const html = page([row("a"), row("b", [counted])]);
    expect(chips(html)).toBe(2);
    expect(html).not.toContain(invest.lists.funds.allCarry);
  });
});

describe("the chip of an added index that lacks its details", () => {
  const ids = ["tax-fund-dividend-need-yield", "tax-fund-dividend-need-place", "tax-fund-dividend-need-index"] as const;
  it("reads the same whatever is missing, and its card names what is", () => {
    expect(new Set(ids.map((id) => label(id).text))).toEqual(new Set(["מס דיבידנד בקרן: חסרים פרטי המדד"]));
    expect(label("tax-fund-dividend-need-yield").explain).toContain("תשואת הדיבידנד");
    expect(label("tax-fund-dividend-need-yield").explain).not.toContain("איפה החברות");
    expect(label("tax-fund-dividend-need-place").explain).toContain("איפה החברות");
    expect(label("tax-fund-dividend-need-place").explain).not.toContain("תשואת הדיבידנד");
    expect(label("tax-fund-dividend-need-index").explain).toContain("איפה החברות");
    expect(label("tax-fund-dividend-need-index").explain).toContain("תשואת הדיבידנד");
  });
});
