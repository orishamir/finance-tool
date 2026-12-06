// A house's terms on the indices page (D106, `TermsPopup`): the deal popup filled from the house's latest price list, inside the kit's
// `ReadOnly`, which is never saved or changed. Rendered on the collected data, but for one list: on an index with a fund bought abroad, at a
// house that trades it but whose list has no case for it, the terms say what the list lacks and offer nothing that changes the deal, while
// the editable popup on the same deal offers to add that case. Under each fee's name, the terms keep the one average of what the plan buys,
// and at its end what the plan charges for it, the receipt's own figure in the shekels of the horizon.
import { createElement, type ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { help, houseAverage, invest, numbers, provenance as provenanceWords, site } from "../../copy";
import { feesData } from "../../lib/fees.server";
import { buildInvest, dealOnFunds, hasKinds, indexById, knownIndices, pairCosts, type IndexRef, allFunds } from "../../lib/invest";
import { accountLinesOf, receiptAmounts, receiptChain, type ReceiptAmounts } from "../../lib/receipt";
import { dealProviderId, withDeals } from "../../lib/deal-account/bundle";
import { houseDeal } from "../../lib/deal-account/house-deal";
import { dealStore } from "../../lib/fee-deal/store";
import type { FeesData } from "../../lib/fee-page-data";
import { pickOfHeadline } from "../../lib/pair-pick";
import { DealPopup, TermsPopup, type DealWorld } from "./deal-account";
import { FIXED_AVERAGES, bundle, html, plan, shown, t } from "./render-fixtures";

const w = invest.dealAccount;
const data = feesData();

/** The terms of house `house` on `world`, as the popup draws them, on `on` (the fee page's data unless given). */
const terms = (world: DealWorld, house: string, on: FeesData = data): string | null => {
  const first = houseDeal(`house:${house}`, on, t);
  if (!first) return null;
  const popup: ReactElement = createElement(TermsPopup, { data: on, today: t, first, world, house, headId: "terms", onOwn: () => undefined });
  return html(popup);
};

/** The popup on a new deal filled from house `house`'s latest list, editable, as the page opens it from the house. */
const editable = (world: DealWorld, house: string, on: FeesData = data): string | null => {
  const first = houseDeal(`house:${house}`, on, t);
  if (!first) return null;
  return html(createElement(DealPopup, { data: on, today: t, saved: [], writable: true, first, world, headId: "deal", onDeleted: () => undefined }));
};

/** The words that open the line under a fee saying what the deal lacks for the funds bought abroad (`AbroadCaseLine`). */
const LACKS = w.abroad.lacks("").slice(0, 20);

/** Each button's words: its spoken name where it has one, else its text. */
const buttons = (out: string): readonly string[] => [...out.matchAll(/<button([^>]*)>([\s\S]*?)<\/button>/g)].map((m) => /aria-label="([^"]*)"/.exec(m[1] ?? "")?.[1] ?? shown(m[2] ?? "").trim());

/** The page's world on `index`: its plan, its funds, the pair its headline picks. */
function worldOn(index: IndexRef): DealWorld {
  const view = buildInvest({ bundle, index, plan });
  const head = pickOfHeadline(view);
  return { bundle, index, plan, view, pick: head ? { house: head.house, fund: head.fund } : null, kinds: hasKinds(view) && !!bundle.dollarRange };
}

/**
 * An index with a fund bought abroad that trades in Europe, and a house that trades there whose list, in `on`, has no case for it: the
 * collected lists have none since a house that trades abroad on one exchange only says it does not sell a fund on the other (2026-11-25),
 * so `on` is the fee page's data with the Europe case taken out of Psagot's trade fee, while the page's bundle still prices Psagot there.
 * The deal the list fills, priced on that fund on the page's plan, waits on a case of a trade.
 */
const HOUSE = "psagot";
const on: FeesData = {
  ...data,
  houses: data.houses.map((h) => (h.id !== HOUSE ? h : { ...h, fees: h.fees.map((f) => (f.kind === "trade" && f.cases ? { ...f, cases: f.cases.filter((c) => !c.when.some((w) => Array.isArray(w) && w.includes("europe"))) } : f)) })),
};
function abroadGap(): { readonly world: DealWorld; readonly house: string; readonly on: FeesData } | null {
  const deal = houseDeal(`house:${HOUSE}`, on, t);
  if (!deal) return null;
  for (const index of knownIndices(bundle)) {
    const world = worldOn(index);
    const abroad = allFunds(world.view).filter((x) => x.option === "abroad").map((f) => f.rec.id);
    if (abroad.length === 0) continue;
    const got = dealOnFunds({ bundle: withDeals(bundle, [deal], on.kinds), index, plan, fundIds: abroad, providerId: dealProviderId(deal.id) });
    for (const at of got.values()) {
      const missing = at.kind === "fail" && at.reason.code === "deal-unpriced" ? at.reason.missing : null;
      if (missing?.why === "case" && missing.kind === "trade") return { world, house: HOUSE, on };
    }
  }
  return null;
}

describe("a house's terms (TermsPopup, read-only)", () => {
  const found = abroadGap();
  it("the data has an index with a fund bought abroad at a house that trades it, on a list with no case for it", () => {
    expect(found).not.toBeNull();
  });
  it("say what the house's list lacks for the funds bought abroad, and offer nothing that changes the deal: the only buttons are the figures' sources and catches, the fold and the way to enter terms of one's own", () => {
    if (!found) throw new Error("no index has a fund bought abroad at a house whose list lacks its case");
    const { world, house, on: list } = found;
    const writes = [vi.spyOn(dealStore, "update"), vi.spyOn(dealStore, "set")];
    const out = terms(world, house, list) ?? "";
    expect(shown(out)).toContain(LACKS);
    expect(shown(out)).not.toContain(w.abroad.add);
    const short = world.view.providers.find((p) => p.id === house)?.short ?? house;
    // a calculated figure opens nothing; the caution "?" after one with a catch opens what the catch is
    const catchMark = new RegExp(`^${help.catchLabel.replace("{about}", ".+")}$`);
    const other = buttons(out).filter((b) => !b.endsWith(`, ${numbers.details}`) && !catchMark.test(b) && b !== provenanceWords.idRef.question && b !== site.close && b !== w.fromHouse(short));
    expect(other).toEqual([]);
    // nothing was written to the device's deals while the terms were drawn
    for (const write of writes) expect(write).not.toHaveBeenCalled();
    for (const write of writes) write.mockRestore();
  });
});

describe("the editable deal popup on the same house's list", () => {
  it("offers to add the case the list lacks for the funds bought abroad", () => {
    const found = abroadGap();
    if (!found) throw new Error("no index has a fund bought abroad at a house whose list lacks its case");
    const out = editable(found.world, found.house, found.on) ?? "";
    expect(shown(out)).toContain(LACKS);
    expect(buttons(out)).toContain(`+ ${w.abroad.add}`);
  });
});

describe("the averages under a fee's name in a house's terms", () => {
  it("are the one column of what the plan buys, never every column of the fee's kind", () => {
    const index = knownIndices(bundle)[0];
    const world = index ? worldOn(index) : null;
    const house = world?.pick?.house;
    if (!world || !house) throw new Error("the first index's headline picks no house");
    // the house's every column fixed: a trade's kind holds three, so every column would name each of them
    const on: FeesData = { ...data, houses: data.houses.map((h) => (h.id === house ? { ...h, everyColumn: FIXED_AVERAGES } : h)) };
    const text = shown(terms(world, house, on) ?? "");
    const lines = [...text.matchAll(new RegExp(`${houseAverage.paidBy("[^ ]+(?: [^ ]+)?")}(.{0,60})`, "g"))].map((m) => m[1] ?? "");
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) for (const name of Object.values(houseAverage.columns)) expect(line).not.toContain(name);
  });
});

describe("each fee's figure on the plan in a house's terms (F-128, F-129)", () => {
  it("is the receipt's figure for the same fee on the same pair, in the shekels of the horizon, not in today's money", () => {
    const index = indexById(bundle, "index-sp500");
    const world = index ? worldOn(index) : null;
    const pick = world?.pick;
    if (!world || !pick) throw new Error("the S&P 500's headline picks no pair");
    const first = houseDeal(`house:${pick.house}`, data, t);
    if (!first) throw new Error(`${pick.house} fills no deal`);
    // the pair the popup reads: the deal filled from the house's list, on the headline's fund
    const pc = pairCosts({ bundle: withDeals(bundle, [first], data.kinds), index: world.index, plan, fundId: pick.fund, providerId: dealProviderId(first.id) });
    if (!pc) throw new Error(`the deal filled from ${pick.house} prices ${pick.fund}`);
    // a fee the plan charges that took nothing has no line on the receipt and "0 ₪" in the terms: neither is compared
    const feesOf = (r: ReceiptAmounts) => accountLinesOf(pc, r, t).flatMap((l) => (l.kind === "deal" && l.amount !== 0 ? [-l.amount] : [])).toSorted((a, b) => a - b);
    const horizon = feesOf(receiptChain(pc).nominal);
    const today = feesOf(receiptAmounts(pc));
    // the plan's inflation sets them apart: 2% a year over its years
    expect(horizon).not.toEqual(today);
    const text = shown(terms(world, pick.house) ?? "").replace(/[⁦-⁩‎‏]/g, "");
    const got = [...text.matchAll(new RegExp(`${w.onPlan}\\s*([−+-]?[\\d,]+(?:\\.\\d+)?) ₪`, "g"))].map((m) => Number((m[1] ?? "").replace(/,/g, "").replace("−", "-"))).filter((n) => n !== 0).toSorted((a, b) => a - b);
    expect(got).toEqual(horizon);
  });
});
