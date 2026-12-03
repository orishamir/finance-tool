// The fund panel's preview of a typed fund's row (D44, D103): the row the fund list draws once the fund is saved, a name and one figure,
// and none of the fund's labels; under the checklist only the labels that say what the panel doesn't. The expected row is the list's own,
// drawn by the fund list (`PairLists`) or the list of an index with no fund (`NoFundLists`) from the same answers saved as a fund, the pair
// in the receipt the one the page would then set (the person's pick, else the headline of a new run of the view).
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { BUY_ABROAD, BUY_IN_ISRAEL, countriesAt, draftPriceUnit, fundDraftOf, PAYOUTS, TRACKINGS, fundFromDraft, recordOfFund, withCustomEntries, type BuyAt, type CountryAnswer, type CustomFund, type FundDraft } from "../../lib/custom-entries";
import { buildInvest, indexById, optionOfFund, refOfCustom, rulesRate, typedGapList, type CustomIndex, type IndexRef, type InvestView, allFunds } from "../../lib/invest";
import type { IndicesBundle } from "../../lib/providers";
import { DIVIDEND_TAX_COUNTS, fundLabels } from "../../lib/labels";
import { work } from "../../lib/invest-work";
import { invest as copy } from "../../copy";
import { FundPreview, panelStateOf, unitPriceDate, withQuestionWay, withRuledNotes } from "./custom-entries";
import type { PagePair, PanelWorld } from "./editors";
import { NoFundLists } from "./no-fund";
import { pickOfHeadline, type Pick, type PickAddress } from "../../lib/pair-pick";
import { NeedList } from "../kit";
import { bundle, html, lists, plan, shown, t } from "./render-fixtures";
import { withCent } from "../../lib/typed-fund-fixtures";

function must<T>(x: T | null | undefined, what: string): T {
  if (x === null || x === undefined) throw new Error(`no ${what}`);
  return x;
}
const sp500 = must(indexById(bundle, "index-sp500"), "S&P 500");
const added: CustomIndex = { id: "custom-nikkei", name: "ניקיי", added: t };
const nikkei = refOfCustom(added);

/**
 * A fund's answers in the panel: bought and registered as `buyAt` and `country` say, accumulating, unhedged and physical, its fee `fixed`,
 * and, bought on an exchange, a unit price (`withCent`).
 */
function answers(name: string, buyAt: BuyAt, country: CountryAnswer, more: Partial<Omit<FundDraft, "buyAt">> = {}): FundDraft & { buyAt: BuyAt } {
  return withCent({ ...fundDraftOf(null, { buyAt, country }), buyAt, name, fixed: 0.07, variable: 0, trustee: 0, payout: "accumulating", hedged: false, tracking: "physical", ...more });
}

/**
 * A US fund bought in dollars that pays its dividends out, with its unit price: its labels include taxes (on what it pays out, the US estate
 * tax's question).
 */
const start = answers("קרן בדיקה אמריקנית", "us-usd", "US");
const unit = must(draftPriceUnit(start, "USD"), "unit of its price");
const draft = { ...start, fixed: 0.03, payout: "distributing" as const, yield: 1.3, perYear: 4 as const, unitPrice: { value: 500, unit } };

/** Where the panel stands: the data before the person's funds, the index, and the indices the person added. */
interface Page {
  base: IndicesBundle;
  index: IndexRef;
  customs: CustomIndex[];
}
const SP: Page = { base: bundle, index: sp500, customs: [] };
/** An index the person added: every fund on it is theirs, so which one leaves the most is up to the test. */
const NIKKEI: Page = { base: bundle, index: nikkei, customs: [added] };

const saved = (d: FundDraft & { buyAt: BuyAt }, id: string, page: Page = SP): CustomFund => fundFromDraft(d, id, page.index.id, t, page.index.exposure?.currency ?? null);

/** The page as it stands before the save: the person's funds in the data, its view as the page's worker builds it, and what stands where the pair goes. */
function worldOf(page: Page, funds: CustomFund[], pair: PagePair): PanelWorld {
  const b = withCustomEntries(page.base, funds, page.customs);
  return { wb: page.base, bundle: b, index: page.index, plan, view: work.view(b, { index: page.index, plan, yourBroker: null }), customs: page.customs, pair, today: t };
}
const HEADLINE: PagePair = { kind: "headline" };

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

/** The preview as the panel draws it on `page`, as the reader sees it; `editing`, the saved fund the panel edits. */
const preview = (d: FundDraft, world: PanelWorld | null, editing: string | null = null, page: Page = SP) =>
  rowText(html(createElement(FundPreview, { draft: d, index: page.index, world, editing, today: t })), "custom-fund-preview");

/**
 * The pair the address names, on a view as the page reads it then: both halves; an account alone at its cheapest fund; a fund alone at the
 * account where it leaves the most. Null where that pair has no price.
 */
function addressed(view: InvestView, a: PickAddress | null): Pick | null {
  if (!a) return null;
  let pick: Pick | null = null;
  if (a.kind === "both") pick = { house: a.house, fund: a.fund };
  if (a.kind === "house") {
    const best = view.houses.find((h) => h.provider.id === a.house)?.best;
    pick = best ? { house: a.house, fund: best.fund.rec.id } : null;
  }
  if (a.kind === "fund") {
    const best = allFunds(view).find((f) => f.rec.id === a.fund)?.best;
    pick = best ? { house: best.providerId, fund: a.fund } : null;
  }
  return pick && allFunds(view).some((f) => f.rec.id === pick.fund && "valueN" in (f.byHouse[pick.house] ?? {})) ? pick : null;
}

/**
 * The fund saved, `next` in place of the one of its id among `before` or added, and its row as the page then draws it: in the fund list
 * against the pair the address names on the new view (`address`, while that pair has a price) else the headline of a new run of the view,
 * or with no headline in the list of an index with no fund.
 */
function listRow(page: Page, before: CustomFund[], next: CustomFund, address: PickAddress | null = null): string {
  const b = withCustomEntries(page.base, before.some((f) => f.id === next.id) ? before.map((f) => (f.id === next.id ? next : f)) : [...before, next], page.customs);
  const view = buildInvest({ bundle: b, index: page.index, plan });
  const named = addressed(view, address);
  const pick = named ?? pickOfHeadline(view);
  if (!pick) return rowText(html(createElement(NoFundLists, { view, bundle: b, years: plan.years, monthly: plan.monthly, mayaHref: null, beside: false })), next.id);
  return rowText(lists(view, b, plan, pick, { chosen: !!named }), next.id);
}

/** What stands where the pair goes on an address that names `a`. */
const AT = (a: PickAddress): PagePair => ({ kind: "address", address: a });

/** A figure in a row: an amount in shekels, or the word for no difference. */
const FIGURE = new RegExp(`₪|${copy.lists.funds.same}`);

describe("the fund panel's preview is the row the fund list will draw", () => {
  it("a fund the receipt's account prices: its name and its figure against the pair in the receipt, as the list's row", () => {
    const row = listRow(SP, [], saved(draft, "custom-fund-saved"));
    expect(row).toContain("קרן בדיקה אמריקנית");
    expect(row).toMatch(FIGURE);
    expect(preview(draft, worldOf(SP, [], HEADLINE))).toBe(row);
  });

  it("a fund with no fee typed: its name and why it has no price, as the list's row", () => {
    const blank = { ...draft, fixed: null };
    const row = listRow(SP, [], saved(blank, "custom-fund-saved"));
    expect(row).not.toMatch(FIGURE);
    expect(preview(blank, worldOf(SP, [], HEADLINE))).toBe(row);
  });

  it("a hedged fund on the S&P 500, which without its gap to the index has no price: why, as the list's row", () => {
    const hedged = answers("קרן מגודרת", "tase", "IL", { hedged: true });
    expect(preview(hedged, worldOf(SP, [], HEADLINE))).toBe(listRow(SP, [], saved(hedged, "custom-fund-saved")));
  });

  describe("a fund of the other kind than the pair's: its difference over the dollar's range, as the list's row", () => {
    // the S&P 500 with only its hedged funds collected, so the unhedged funds on it are the person's, in the order their fees make
    const HEDGED_ONLY: Page = { base: { ...bundle, funds: bundle.funds.filter((f) => f.exposure_id !== sp500.exposure?.id || f.hedged === true) }, index: sp500, customs: [] };
    const view = buildInvest({ bundle: HEDGED_ONLY.base, index: sp500, plan });
    const hedgedFund = must(allFunds(view).find((f) => f.best), "a priced hedged fund on the S&P 500");
    const pick: PickAddress = { kind: "both", house: must(hedgedFund.best, "its best account").providerId, fund: hedgedFund.rec.id };
    const unhedged = (name: string, fixed: number) => answers(name, "tase", "US", { fixed });
    const first = saved(unhedged("קרן ראשונה", 0), "custom-fund-first", HEDGED_ONLY);

    it("the first fund of that kind in the list carries no \"?\": what the range is, the head of those rows says", () => {
      const d = unhedged("קרן בדיקה", 0.1);
      const row = listRow(HEDGED_ONLY, [], saved(d, "custom-fund-saved", HEDGED_ONLY), pick);
      expect(row).toContain(copy.kinds.between);
      expect(row).not.toContain("?");
      expect(preview(d, worldOf(HEDGED_ONLY, [], AT(pick)))).toBe(row);
    });

    it("one under another of its kind does not", () => {
      const d = unhedged("קרן בדיקה", 0.5);
      const row = listRow(HEDGED_ONLY, [first], saved(d, "custom-fund-saved", HEDGED_ONLY), pick);
      expect(row).toContain(copy.kinds.between);
      expect(row).not.toContain("?");
      expect(preview(d, worldOf(HEDGED_ONLY, [first], AT(pick)))).toBe(row);
    });
  });

  describe("the pair after the save, where the person has not picked one: the headline of the view with the fund in it", () => {
    const head = saved(answers("קרן ראשונה", "us-usd", "US", { fixed: 0.5 }), "custom-fund-head", NIKKEI);

    it("a new fund cheaper than the headline becomes the pair: its row says so in its figure's place", () => {
      const d = answers("קרן זולה", "us-usd", "US", { fixed: 0.05 });
      const row = listRow(NIKKEI, [head], saved(d, "custom-fund-saved", NIKKEI));
      expect(row).toContain(copy.shownPair(false).row);
      expect(preview(d, worldOf(NIKKEI, [head], HEADLINE), null, NIKKEI)).toBe(row);
    });

    it("the headline's fund edited dearer: the headline moves to another fund, and its row has its figure against that one", () => {
      const other = saved(answers("קרן שנייה", "us-usd", "US", { fixed: 1 }), "custom-fund-other", NIKKEI);
      const dearer = answers("קרן ראשונה", "us-usd", "US", { fixed: 2 });
      const row = listRow(NIKKEI, [head, other], saved(dearer, head.id, NIKKEI));
      expect(row).toMatch(FIGURE);
      expect(preview(dearer, worldOf(NIKKEI, [head, other], HEADLINE), head.id, NIKKEI)).toBe(row);
    });
  });

  describe("an address that names one half: the page reads it again on the view with the fund saved", () => {
    const head = saved(answers("קרן ראשונה", "tase", "US", { fixed: 0.5 }), "custom-fund-head", NIKKEI);
    const other = saved(answers("קרן שנייה", "tase", "US", { fixed: 1 }), "custom-fund-other", NIKKEI);
    const view = buildInvest({ bundle: withCustomEntries(bundle, [head, other], [added]), index: nikkei, plan });
    const house = must(allFunds(view).find((f) => f.rec.id === head.id)?.best, "the first fund's best account").providerId;

    it("the account alone, and a new fund that leaves more there than its cheapest: the fund becomes the pair, its row says so", () => {
      const d = answers("קרן זולה", "tase", "US", { fixed: 0.05 });
      const row = listRow(NIKKEI, [head, other], saved(d, "custom-fund-saved", NIKKEI), { kind: "house", house });
      expect(row).toContain(copy.shownPair(true).row);
      expect(preview(d, worldOf(NIKKEI, [head, other], AT({ kind: "house", house })), null, NIKKEI)).toBe(row);
    });

    it("the account alone, and its cheapest fund edited dearer than another there: that one becomes the pair, the row has its figure against it", () => {
      const dearer = answers("קרן ראשונה", "tase", "US", { fixed: 2 });
      const row = listRow(NIKKEI, [head, other], saved(dearer, head.id, NIKKEI), { kind: "house", house });
      expect(row).toMatch(FIGURE);
      expect(preview(dearer, worldOf(NIKKEI, [head, other], AT({ kind: "house", house })), head.id, NIKKEI)).toBe(row);
    });

    it("the fund alone, edited to be bought abroad: the pair is the fund at the account where it then leaves the most", () => {
      const moved = answers("קרן ראשונה", "us-usd", "US", { fixed: 0.5 });
      const row = listRow(NIKKEI, [head, other], saved(moved, head.id, NIKKEI), { kind: "fund", fund: head.id });
      expect(row).toContain(copy.shownPair(true).row);
      expect(preview(moved, worldOf(NIKKEI, [head, other], AT({ kind: "fund", fund: head.id })), head.id, NIKKEI)).toBe(row);
    });

    it("the fund alone, another fund added: the pair stays that fund, and the row has its figure against it", () => {
      const d = answers("קרן זולה", "tase", "US", { fixed: 0.05 });
      const row = listRow(NIKKEI, [head, other], saved(d, "custom-fund-saved", NIKKEI), { kind: "fund", fund: other.id });
      expect(row).toMatch(FIGURE);
      expect(preview(d, worldOf(NIKKEI, [head, other], AT({ kind: "fund", fund: other.id })), null, NIKKEI)).toBe(row);
    });
  });

  describe("editing a saved fund", () => {
    const before = saved(draft, "custom-fund-mine");
    const view = buildInvest({ bundle: withCustomEntries(bundle, [before]), index: sp500, plan });
    const pick: PickAddress = { kind: "both", house: must(allFunds(view).find((f) => f.rec.id === before.id)?.best, "its best account").providerId, fund: before.id };

    it("the fund in the receipt, which the person picked: the chosen row, its word in its figure's place", () => {
      const edited = { ...draft, fixed: 0.05 };
      const row = listRow(SP, [before], saved(edited, before.id), pick);
      expect(row).toContain(copy.shownPair(true).row);
      expect(preview(edited, worldOf(SP, [before], AT(pick)), before.id)).toBe(row);
    });

    it("the fund in the receipt left with no price: the page falls back to its own pair, and the row says why it has none", () => {
      const blank = { ...draft, fixed: null };
      const row = listRow(SP, [before], saved(blank, before.id), pick);
      expect(row).not.toMatch(FIGURE);
      expect(preview(blank, worldOf(SP, [before], AT(pick)), before.id)).toBe(row);
    });

    it("its saved row is not another fund of its name: no words beside the name tell the two apart", () => {
      const edited = { ...draft, fixed: 0.04 };
      const row = listRow(SP, [before], saved(edited, before.id));
      expect(row).not.toContain("·");
      expect(preview(edited, worldOf(SP, [before], HEADLINE), before.id)).toBe(row);
    });
  });

  describe("no pair on the page: an index the person added, with no fund yet", () => {
    it("its first fund, priced, becomes the pair: its row says so in its figure's place", () => {
      const d = answers("קרן יפנית", "us-usd", "US");
      const row = listRow(NIKKEI, [], saved(d, "custom-fund-saved", NIKKEI));
      expect(row).toContain(copy.shownPair(false).row);
      expect(preview(d, worldOf(NIKKEI, [], HEADLINE), null, NIKKEI)).toBe(row);
    });

    it("its first fund with no fee: the list of an index with no fund, which says why", () => {
      const blank = answers("קרן יפנית", "us-usd", "US", { fixed: null });
      const row = listRow(NIKKEI, [], saved(blank, "custom-fund-saved", NIKKEI));
      expect(row).toContain("קרן יפנית");
      expect(row.length).toBeGreaterThan("קרן יפנית".length);
      expect(preview(blank, worldOf(NIKKEI, [], HEADLINE), null, NIKKEI)).toBe(row);
    });
  });

  describe("where the page will draw no row for it: the name alone, and the page's words for why where it says them", () => {
    it("the hedge not answered: the fund can't be saved", () => {
      expect(preview({ ...draft, hedged: null }, worldOf(SP, [], HEADLINE))).toBe("קרן בדיקה אמריקנית");
    });

    it("a plan that puts in nothing: the page's words for it", () => {
      expect(preview(draft, worldOf(SP, [], { kind: "nothing" }))).toBe(`קרן בדיקה אמריקנית${copy.empty.title}`);
    });

    it("a fund of an option the page can't run, with no rate to run it on: the list draws no row for it", () => {
      const NO_RATE: Page = { ...NIKKEI, base: { ...bundle, fx: undefined } };
      const d = answers("קרן יפנית", "us-usd", "US");
      expect(listRow(NO_RATE, [], saved(d, "custom-fund-saved", NO_RATE))).toBe("");
      expect(preview(d, worldOf(NO_RATE, [], HEADLINE), null, NO_RATE)).toBe("קרן יפנית");
    });

    it("the page shows no view yet, or still another index's", () => {
      expect(preview(draft, null)).toBe("קרן בדיקה אמריקנית");
      expect(preview(draft, worldOf(NIKKEI, [], HEADLINE))).toBe("קרן בדיקה אמריקנית");
    });
  });
});

describe("the labels under the checklist say only what the panel doesn't", () => {
  const f = saved(draft, "custom-fund-saved");
  const rec = recordOfFund(f, "USD");
  const labelsOf = (r: typeof rec) => fundLabels(r, sp500, optionOfFund(r, sp500.exposure ?? undefined), typedGapList(bundle, r, sp500), rulesRate(bundle));
  const labels = labelsOf(rec);

  it("the preview row shows none of the fund's labels", () => {
    const text = preview(draft, worldOf(SP, [], HEADLINE));
    for (const l of labels) expect(text, l.id).not.toContain(l.text);
  });

  // what the panel says elsewhere: its chips' answers (how the fund follows its index, what it does with dividends, its hedge) and, in its
  // checklist, the tax inside the fund

  // the US fund that pays out, and an Irish fund bought in Europe in dollars, whose label of the tax inside it the checklist says
  const funds = { "a US fund": draft, "an Irish fund": answers("קרן אירית", "europe-usd", "IE") };
  for (const [what, d] of Object.entries(funds))
    it(`${what}: every label the site reads of it but the tax inside it, which its checklist item says, in the fund's order, each with the answer that gave it where that answer is not the label itself`, () => {
      const all = labelsOf(recordOfFund(saved(d, "custom-fund-saved"), "USD")).map((l) => l.id);
      const items = panelStateOf(d, sp500, t, bundle).labels;
      expect(items.length).toBeGreaterThan(0);
      expect(items.map((x) => x.label.id)).toEqual(all.filter((id) => !Object.hasOwn(DIVIDEND_TAX_COUNTS, id)));
      const said = items.flatMap((x) => (x.reason === null ? [] : [x.reason]));
      for (const r of said) expect(r).toMatch(/\.$/);
    });

  it("among the two funds' labels is the tax inside the fund, which the checklist says, so leaving it out is seen", () => {
    const all = Object.values(funds).flatMap((d) => labelsOf(recordOfFund(saved(d, "custom-fund-saved"), "USD")).map((l) => l.id));
    expect(all.some((id) => Object.hasOwn(DIVIDEND_TAX_COUNTS, id))).toBe(true);
  });

  it("the checklist's item for the tax inside the fund opens the rules its label rests on", () => {
    // an Irish fund bought in Europe in dollars whose way of following is not said: the tax inside it is not counted, which its label says
    const irish = answers("קרן אירית", "europe-usd", "IE", { tracking: null });
    const tax = must(labelsOf(recordOfFund(saved(irish, "custom-fund-saved"), "USD")).find((l) => l.id.startsWith("tax-fund-dividend")), "the label of the tax inside the fund");
    if (!("rules" in tax.rests)) throw new Error("the tax label rests on no rules");
    const needs = withRuledNotes(panelStateOf(irish, sp500, t, bundle).needs);
    const markup = html(createElement(NeedList, { items: needs }));
    expect(markup).toContain(`data-opens="${tax.rests.rules.join(" ")}"`);
  });

  it("an item not done that the form asks is the way to its question; a done one is words alone", () => {
    const noFee = { ...answers("קרן אירית", "europe-usd", "IE"), fixed: null };
    const needs = withQuestionWay(panelStateOf(noFee, sp500, t, bundle).needs, "panel");
    const fee = must(needs.find((x) => x.id === "fee"), "the fee's item");
    expect(fee.state).toBe("missing");
    expect(fee.go).toBeTypeOf("function");
    expect(must(needs.find((x) => x.id === "payout"), "the payout's item").go).toBeUndefined();
    const markup = html(createElement(NeedList, { items: [fee] }));
    expect(markup).toMatch(new RegExp(`<button[^>]*>${copy.customEntries.needs.items.fee}</button>`));
  });

  it("a fund bought on an exchange without its unit price has it missing, the way to its question, and says no price until it is entered; one bought from its manager is not asked it (F-109)", () => {
    const w = copy.customEntries.needs;
    for (const [buyAt, country] of [["tase", "IL"], ["us-usd", "US"], ["europe-usd", "IE"]] as const) {
      const none = { ...answers("קרן", buyAt, country), unitPrice: null };
      const item = must(withQuestionWay(panelStateOf(none, sp500, t, bundle).needs, "panel").find((x) => x.id === "unitPrice"), `${buyAt}'s unit price item`);
      expect(item, buyAt).toMatchObject({ state: "missing", note: w.unitPriceNotEntered });
      expect(item.go, buyAt).toBeTypeOf("function");
      expect(panelStateOf(answers("קרן", buyAt, country), sp500, t, bundle).needs.find((x) => x.id === "unitPrice")?.state, buyAt).toBe("done");
    }
    const manager = { ...answers("קרן מחקה", "manager", "IL"), unitPrice: null };
    expect(panelStateOf(manager, sp500, t, bundle).needs.find((x) => x.id === "unitPrice")).toBeUndefined();
  });

  it("the unit price's day is the saved fund's while the price stays as saved, and today once it is typed again", () => {
    const d = answers("קרן אמריקנית", "us-usd", "US", { unitPrice: { value: 42.67, unit: "usd" } });
    const fund = fundFromDraft(d, "custom-fund-saved", sp500.id, "2026-01-05", "USD");
    expect(unitPriceDate(fund, d, t)).toBe("2026-01-05");
    expect(unitPriceDate(fund, { ...d, unitPrice: { value: 43, unit: "usd" } }, t)).toBe(t);
    expect(unitPriceDate(null, d, t)).toBe(t);
    expect(unitPriceDate(fund, { ...d, unitPrice: null }, t)).toBeNull();
  });

  it("every label the panel shows says the answer that gave it, on any answers, on a foreign, an Israeli and an added index: none falls back to the answers together, and the labels that are an answer itself (payout, currency hedge, how it follows) carry no reason", () => {
    const ta = must(indexById(bundle, "index-ta125"), "TA-125");
    const other = copy.customEntries.labelBecause.other;
    // the labels whose answer is chosen just above them in the form: what the fund does with dividends, the currency hedge, how it follows its index
    const isAnswer = (id: string) => /^(follow-|pays-|hedged|currency$|currency-many$|currency-foreign$)/.test(id);
    let shownLabels = 0;
    let reasonless = 0;
    for (const index of [sp500, ta, nikkei])
      for (const buyAt of [...BUY_IN_ISRAEL, ...BUY_ABROAD])
        for (const country of countriesAt(buyAt))
          for (const payout of PAYOUTS)
            for (const tracking of [...TRACKINGS, null])
              for (const hedged of index.israeli ? [false] : [false, true])
                for (const shekelIndex of index.custom && !hedged ? [false, true] : [false]) {
                  const d = { ...answers("קרן", buyAt, country, { payout, tracking, hedged, shekelIndex }), ...(payout === "distributing" ? { yield: 1.5, perYear: 4 as const } : {}) };
                  for (const x of panelStateOf(d, index, t, bundle).labels) {
                    shownLabels++;
                    const at = `${x.label.id} on ${index.id}, ${buyAt}, ${String(country)}`;
                    if (isAnswer(x.label.id)) {
                      reasonless++;
                      expect(x.reason, at).toBeNull();
                    } else {
                      expect(x.reason, at).toBeTypeOf("string");
                      expect(x.reason, at).not.toBe(other);
                    }
                  }
                }
    expect(shownLabels).toBeGreaterThan(reasonless);
    expect(reasonless).toBeGreaterThan(0);
  });

  it("the yield's item leads to the yield's field, and each item's way leads to a question of its own id", () => {
    // what the way asks the page for, read off a stand-in document (the tests run with none)
    const asked: string[] = [];
    const doc = globalThis as { document?: unknown };
    const before = doc.document;
    doc.document = { getElementById: (id: string) => (asked.push(id), null) };
    try {
      const d = { ...answers("קרן", "europe-usd", "IE", { payout: "distributing" }), yield: null };
      const item = must(withQuestionWay(panelStateOf(d, sp500, t, bundle).needs, "panel").find((x) => x.id === "yield"), "the yield's item");
      expect(item.state).toBe("missing");
      item.go?.();
      expect(asked).toEqual(["panel-yield"]);
    } finally {
      doc.document = before;
    }
  });
});
