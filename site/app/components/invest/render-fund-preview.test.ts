// The fund panel's preview of a typed fund's row (D44, D103): the row the fund list draws once the fund is saved, a name and one figure, and
// none of the fund's labels, which stand under the panel's checklist instead. The expected row is the list's own, drawn from the same answers
// saved as a fund; the labels are the ones the page reads for that fund (`optionLabels`, `fundLabels`).
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { draftPriceUnit, fundDraftOf, fundFromDraft, recordOfFund, withCustomEntries, type FundDraft } from "../../lib/custom-entries";
import { buildInvest, indexById, optionOfFund, rulesRate, typedGapList } from "../../lib/invest";
import { fundLabels, optionLabels } from "../../lib/labels";
import { FundPreview, panelStateOf } from "./custom-entries";
import type { PanelWorld } from "./editors";
import { pickOfHeadline } from "./pair";
import { bundle, html, lists, plan, shown, t } from "./render-fixtures";

function must<T>(x: T | null | undefined, what: string): T {
  if (x === null || x === undefined) throw new Error(`no ${what}`);
  return x;
}
const index = must(indexById(bundle, "index-sp500"), "S&P 500");
const view = buildInvest({ bundle, index, plan });
const pick = must(pickOfHeadline(view), "pair in the receipt");
const world: PanelWorld = { wb: bundle, bundle, index, plan, view, customs: [], pick, chosen: false };

/**
 * A US fund bought in dollars that pays its dividends out, with its unit price: its labels include taxes (on what it pays out, the US estate
 * tax's question).
 */
const start = { ...fundDraftOf(null, { buyAt: "us-usd", country: "US" }), buyAt: "us-usd" as const };
const unit = must(draftPriceUnit(start, "USD"), "unit of its price");
const draft: FundDraft & { buyAt: "us-usd" } = { ...start, name: "קרן בדיקה אמריקנית", fixed: 0.03, payout: "distributing", yield: 1.3, perYear: 4, hedged: false, tracking: "physical", unitPrice: { value: 500, unit } };

/** A list row's cells as the reader sees them: the row's own element, up to its end. */
function rowText(markup: string, key: string): string {
  const at = markup.indexOf(`data-pick-key="${key}"`);
  if (at < 0) return "";
  const open = markup.indexOf(">", at) + 1;
  let depth = 1;
  const tags = /<(\/?)div\b[^>]*>/g;
  tags.lastIndex = open;
  for (let m = tags.exec(markup); m; m = tags.exec(markup)) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) return shown(markup.slice(open, m.index));
  }
  return shown(markup.slice(open));
}

/** The preview as the panel draws it, as the reader sees it. */
const preview = (d: FundDraft) => rowText(html(createElement(FundPreview, { draft: d, index, world, editing: null, today: t })), "custom-fund-preview");

/** The same answers saved as a fund, and its row as the fund list draws it, the pair in the receipt the same. */
function listRow(d: FundDraft & { buyAt: "us-usd" }): string {
  const f = fundFromDraft(d, "custom-fund-saved", index.id, t, "USD");
  const b = withCustomEntries(bundle, [f]);
  return rowText(lists(buildInvest({ bundle: b, index, plan }), b, plan, pick), f.id);
}

describe("the fund panel's preview is the row the fund list will draw", () => {
  it("a fund the receipt's account prices: its name and its figure against the pair in the receipt, as the list's row", () => {
    const row = listRow(draft);
    expect(row).toContain("קרן בדיקה אמריקנית");
    expect(preview(draft)).toBe(row);
  });

  it("a fund with no fee typed: its name and why it has no price, as the list's row", () => {
    const blank = { ...draft, fixed: null };
    expect(preview(blank)).toBe(listRow(blank));
  });

  it("shows none of the fund's labels, its tax labels among them; they stand under the checklist, but the tax inside the fund its item says", () => {
    const f = fundFromDraft(draft, "custom-fund-saved", index.id, t, "USD");
    const rec = recordOfFund(f, "USD");
    const labels = [...optionLabels(f.kind), ...fundLabels(rec, index, optionOfFund(rec, index.exposure ?? undefined), typedGapList(rec, index), rulesRate(bundle))];
    // the fund has tax labels, so the preview has some to leave out
    expect(labels.filter((l) => l.family === "tax").length).toBeGreaterThan(1);
    const text = preview(draft);
    for (const l of labels) expect(text, l.id).not.toContain(l.text);
    const under = panelStateOf(draft, index, t, rulesRate(bundle)).labels.map((l) => l.id);
    expect(under).toEqual(labels.filter((l) => !l.id.startsWith("tax-fund-dividend")).map((l) => l.id));
  });
});
