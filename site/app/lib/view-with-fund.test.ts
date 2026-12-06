// `viewWithFund` reads the index page's view once one fund joins it or takes another's place, from that fund's way alone. It must be the
// view a new run of the whole view (`buildInvest`) gives on the page's data once the fund is saved, as the save keeps it (state.ts
// `saveCustomFund`: an edited fund keeps its id and its place among the person's funds), on everything the view holds.
import { describe, expect, it } from "vitest";
import { withCustomEntries, type BuyAt, type CountryAnswer, type CustomFund } from "./custom-entries";
import { allFunds, buildInvest, fundWayAt, indexById, refOfCustom, viewWithFund, type CustomIndex, type IndexRef, type InvestView } from "./invest";
import { buildIndicesBundle } from "./providers.server";
import type { IndicesBundle, WorkbenchInputs } from "./providers";
import { withDeals } from "./deal-account/bundle";
import { data, fromHouse } from "./deal-account/plan-fixtures";
import type { FeeDeal } from "./fee-deal/model";
import { entered, fundOrigin } from "./value";
import { addedIndex, asAnswered, withCent, fundFromDraft, draftOf, yearsLagging } from "./typed-fund-fixtures";

const bundle = buildIndicesBundle();
const t = bundle.today;
const plan: WorkbenchInputs = {
  amountNow: 20_000, monthly: 1_000, years: 15, grossReturn: 0.06, inflation: 0.02, age: null, income: null,
  values: { amount: entered(20_000, "nis", t), monthly: entered(1_000, "nis_per_month", t), years: entered(15, "years", t), returnV: entered(6, "pct_per_year", t), inflation: entered(2, "pct_per_year", t) },
};
const sp500 = (() => {
  const i = indexById(bundle, "index-sp500");
  if (!i) throw new Error("no S&P 500");
  return i;
})();
/** An index the person added, with its four years: every fund on it is theirs, so which one leaves the most is up to the test. */
const added: CustomIndex = addedIndex("custom-nikkei", "ניקיי", t);
const addedYears = (() => {
  if (!added.years) throw new Error("no years on the added index");
  return added.years;
})();
const nikkei = refOfCustom(added);

/** The id the fund panel gives the fund a draft would save, beside the person's saved funds (custom-entries.tsx). */
const PREVIEW = "custom-fund-preview";

/**
 * A fund the person typed, accumulating and unhedged, its yearly fee 0.07% unless `more` says otherwise, with a unit price where it is
 * bought on an exchange (`withCent`). On the index the person added it is measured by its years, each 0.2 points behind the index's.
 */
const fundOf = (id: string, buyAt: BuyAt, country: CountryAnswer, more: Partial<Parameters<typeof fundFromDraft>[0]> = {}, index: IndexRef = sp500): CustomFund => {
  const d = asAnswered(withCent({ ...draftOf(null, { buyAt, country }), buyAt, name: id, fixed: 0.07, variable: 0, trustee: 0, payout: "accumulating", tracking: "physical", hedged: false, ...more }));
  return index.custom ? fundFromDraft({ ...d, years: yearsLagging(addedYears, 0.2) }, id, index.id, t, null, addedYears) : fundFromDraft(d, id, index.id, t);
};

/** Where the page stands: the index, the data before the person's entries, and the accounts the person saved (F-128). */
interface Page {
  readonly index: IndexRef;
  readonly base: IndicesBundle;
  readonly deals: readonly FeeDeal[];
}
const SP: Page = { index: sp500, base: bundle, deals: [] };
const NIKKEI: Page = { index: nikkei, base: bundle, deals: [] };
/** An account the person saved, filled from a house's price list. */
const deal = fromHouse("psagot");

/** The page's data with the person's funds, then their deals, as the page joins them (routes/invest.tsx). */
function pageData(page: Page, funds: readonly CustomFund[]): IndicesBundle {
  const typed = withCustomEntries(page.base, funds, page.index.custom ? [added] : []);
  return page.deals.length > 0 ? withDeals(typed, page.deals, data.kinds) : typed;
}

/**
 * A copy of `x` with every string `from` read as `to`, and the origin of a catch from that fund (`fundOrigin`) as the other's: the fund the
 * panel previews under its own id, named as the fund saved.
 */
function renamed<T>(x: T, from: string, to: string): T {
  const seen = new Map<object, unknown>();
  const walk = (v: unknown): unknown => {
    if (v === from) return to;
    if (v === fundOrigin(from)) return fundOrigin(to);
    if (!v || typeof v !== "object") return v;
    const kept = seen.get(v);
    if (kept) return kept;
    const out: Record<string, unknown> | unknown[] = Array.isArray(v) ? [] : {};
    seen.set(v, out);
    for (const [k, y] of Object.entries(v)) (out as Record<string, unknown>)[k] = walk(y);
    return out;
  };
  return walk(x) as T;
}

/**
 * The view from `viewWithFund` as the fund panel reads it, and from a new run once the fund is saved. The panel prices the fund `next`
 * under its own id on the page's data, and puts it in the page's view in place of the fund it edits (`editing`); the save keeps the edited
 * fund's id and place, or adds a new fund after the others.
 */
function both(page: Page, saved: readonly CustomFund[], next: CustomFund, editing: string | null): { readonly quick: InvestView; readonly full: InvestView } {
  const before = pageData(page, saved);
  const view = buildInvest({ bundle: before, index: page.index, plan });
  const withDraft = withCustomEntries(before, [{ ...next, id: PREVIEW }], page.index.custom ? [added] : []);
  const way = fundWayAt({ bundle: withDraft, index: page.index, plan, fundId: PREVIEW });
  if (!way) throw new Error("no way for the fund");
  const quick = viewWithFund({ bundle: withDraft, index: page.index, plan }, view, way, editing);
  const after = editing ? saved.map((f) => (f.id === editing ? { ...next, id: editing } : f)) : [...saved, next];
  return { quick: renamed(quick, PREVIEW, editing ?? next.id), full: buildInvest({ bundle: pageData(page, after), index: page.index, plan }) };
}

describe("a fund joining the index page's view is the view a new run gives once it is saved", () => {
  it("a new fund on the S&P 500", () => {
    const { quick, full } = both(SP, [], fundOf("custom-fund-new", "tase", "US"), null);
    expect(quick).toEqual(full);
  });

  it("a new hedged fund, which without its gap to the index has no price", () => {
    const { quick, full } = both(SP, [], fundOf("custom-fund-hedged", "tase", "IL", { hedged: true, fixed: 0.2 }), null);
    expect(quick).toEqual(full);
  });

  it("a saved fund edited into another kind, from Tel Aviv to abroad", () => {
    const saved = fundOf("custom-fund-moved", "tase", "IL");
    const { quick, full } = both(SP, [saved, fundOf("custom-fund-other", "tase", "IL", { fixed: 0.3 })], fundOf("custom-fund-moved", "us-usd", "US"), saved.id);
    expect(quick).toEqual(full);
  }, 120_000);

  it("a new fund beside an account the person saved, which prices it", () => {
    const page = { ...SP, deals: [deal] };
    const { quick, full } = both(page, [], fundOf("custom-fund-new", "tase", "US"), null);
    expect(allFunds(full).find((f) => f.rec.id === "custom-fund-new")?.byHouse).toHaveProperty(Object.keys(pageData(page, []).deals?.byId ?? {})[0] ?? "no deal");
    expect(quick).toEqual(full);
  });

  it("a saved fund edited beside an account the person saved, on an index the person added", () => {
    const page = { ...NIKKEI, deals: [deal] };
    const mine = fundOf("custom-fund-mine", "tase", "US", {}, nikkei);
    const { quick, full } = both(page, [mine, fundOf("custom-fund-other", "tase", "US", { fixed: 0.2 }, nikkei)], fundOf("custom-fund-mine", "tase", "US", { fixed: 0.4 }, nikkei), mine.id);
    expect(quick).toEqual(full);
  });

  it("a new fund cheaper than the headline on an index the person added takes the headline", () => {
    const head = fundOf("custom-fund-head", "us-usd", "US", { fixed: 0.5 }, nikkei);
    const { quick, full } = both(NIKKEI, [head], fundOf("custom-fund-cheap", "us-usd", "US", { fixed: 0.05 }, nikkei), null);
    expect(quick.headline?.fund.rec.id).toBe("custom-fund-cheap");
    expect(quick).toEqual(full);
  }, 120_000);

  it("the headline's fund edited dearer: the headline and its option's best way move to another fund", () => {
    const head = fundOf("custom-fund-head", "us-usd", "US", { fixed: 0.5 }, nikkei);
    const other = fundOf("custom-fund-other", "us-usd", "US", { fixed: 1 }, nikkei);
    const { quick, full } = both(NIKKEI, [head, other], fundOf("custom-fund-head", "us-usd", "US", { fixed: 2 }, nikkei), head.id);
    expect(quick.headline?.fund.rec.id).toBe(other.id);
    expect(quick.options.find((o) => o.id === "abroad")?.bestWay?.fund.rec.id).toBe(other.id);
    expect(quick).toEqual(full);
  });

  it("a fund edited to leave what another leaves keeps its place before it", () => {
    const first = fundOf("custom-fund-first", "us-usd", "US", { fixed: 0.5 }, nikkei);
    const second = fundOf("custom-fund-second", "us-usd", "US", { fixed: 0.3 }, nikkei);
    const { quick, full } = both(NIKKEI, [first, second], fundOf("custom-fund-first", "us-usd", "US", { fixed: 0.3 }, nikkei), first.id);
    const funds = quick.options.find((o) => o.id === "abroad")?.funds ?? [];
    expect(funds.map((f) => f.rec.id)).toEqual([first.id, second.id]);
    expect(funds[0]?.best?.valueN).toBe(funds[1]?.best?.valueN);
    expect(quick).toEqual(full);
  });

  it("an option with no rate to run on takes no fund, as a new run gives it none", () => {
    const page = { ...NIKKEI, base: { ...bundle, fx: undefined } };
    const { quick, full } = both(page, [], fundOf("custom-fund-new", "us-usd", "US", {}, nikkei), null);
    expect(quick.options.find((o) => o.id === "abroad")?.notRunnable).toBe("no-rate");
    expect(quick).toEqual(full);
  });
});

describe("a fund with a yearly record of its own", () => {
  it("joins as any fund does: F-92 (d) compares each fund's gap alone, so no other fund's way moves with it", () => {
    const full = buildInvest({ bundle, index: sp500, plan });
    const recorded = allFunds(full).find((f) => !!f.rec.tracking_record && !!f.best);
    if (!recorded) throw new Error("no priced fund on the S&P 500 with a yearly record");
    const before = buildInvest({ bundle: { ...bundle, funds: bundle.funds.filter((f) => f.id !== recorded.rec.id) }, index: sp500, plan });
    const way = fundWayAt({ bundle, index: sp500, plan, fundId: recorded.rec.id });
    if (!way) throw new Error(`no way for ${recorded.rec.id}`);
    expect(viewWithFund({ bundle, index: sp500, plan }, before, way, null)).toEqual(full);
  });
});
