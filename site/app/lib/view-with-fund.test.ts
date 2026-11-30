// `viewWithFund` reads the index page's view once one fund joins it or takes another's place, from that fund's way alone. It must hold
// what a new run of the whole view (`buildInvest`) gives on the bundle with the fund saved: the order of every option's funds, each fund's
// price at every account, the headline, the houses' best ways and the count of funds.
import { describe, expect, it } from "vitest";
import { fundDraftOf, fundFromDraft, withCustomEntries, type BuyAt, type CountryAnswer, type CustomFund } from "./custom-entries";
import { buildInvest, fundWayAt, indexById, refOfCustom, viewWithFund, type CustomIndex, type IndexRef, type InvestView } from "./invest";
import { buildIndicesBundle } from "./providers.server";
import type { WorkbenchInputs } from "./providers";
import { entered } from "./value";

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
/** An index the person added: every fund on it is theirs, so which one leaves the most is up to the test. */
const added: CustomIndex = { id: "custom-nikkei", name: "ניקיי", added: t };
const nikkei = refOfCustom(added);

/** A fund the person typed, accumulating and unhedged, its yearly fee 0.07% unless `more` says otherwise. */
const fundOf = (id: string, buyAt: BuyAt, country: CountryAnswer, more: Partial<Parameters<typeof fundFromDraft>[0]> = {}, index: IndexRef = sp500): CustomFund =>
  fundFromDraft({ ...fundDraftOf(null, { buyAt, country }), buyAt, name: id, fixed: 0.07, variable: 0, trustee: 0, payout: "accumulating", hedged: false, ...more }, id, index.id, t, index.exposure?.currency ?? null);

/** What a view says that the page reads off it. */
function read(view: InvestView) {
  return {
    options: view.options.map((o) => ({ id: o.id, funds: o.funds.map((f) => ({ id: f.rec.id, best: f.best?.valueN ?? null, at: Object.fromEntries(Object.entries(f.byHouse).map(([h, x]) => [h, "valueN" in x ? x.valueN : null])) })) })),
    headline: view.headline && { house: view.headline.providerId, fund: view.headline.fund.rec.id, value: view.headline.valueN },
    houses: view.houses.map((h) => ({ id: h.provider.id, best: h.best?.fund.rec.id ?? null, entries: h.entries.map((e) => e.fund.rec.id) })),
    fundCount: view.fundCount,
  };
}

/** The view from `viewWithFund` and from a new run, `saved` the person's funds before, `next` the fund saved in place of `replacing` or added. */
function both(saved: CustomFund[], next: CustomFund, replacing: string | null, index: IndexRef = sp500) {
  const customs = index.custom ? [added] : [];
  const before = withCustomEntries(bundle, saved, customs);
  const view = buildInvest({ bundle: before, index, plan });
  const withNext = withCustomEntries(before, [next], customs);
  const way = fundWayAt({ bundle: withNext, index, plan, fundId: next.id });
  if (!way) throw new Error("no way for the fund");
  const quick = viewWithFund({ bundle: withNext, index, plan }, view, way, replacing);
  const after = withCustomEntries(bundle, [...saved.filter((f) => f.id !== replacing), next], customs);
  return { quick: read(quick), full: read(buildInvest({ bundle: after, index, plan })) };
}

describe("a fund joining the index page's view is read as a new run of the view reads it", () => {
  it("a new fund on the S&P 500", () => {
    const { quick, full } = both([], fundOf("custom-fund-new", "tase", "US"), null);
    expect(quick).toEqual(full);
  });

  it("a new hedged fund, which without its gap to the index has no price", () => {
    const { quick, full } = both([], fundOf("custom-fund-hedged", "tase", "IL", { hedged: true, fixed: 0.2 }), null);
    expect(quick).toEqual(full);
  });

  it("a new fund with no fee, priced nowhere", () => {
    const { quick, full } = both([], fundOf("custom-fund-blank", "us-usd", "US", { fixed: null }), null);
    expect(quick).toEqual(full);
  });

  it("a saved fund edited into another kind, from Tel Aviv to abroad", () => {
    const saved = fundOf("custom-fund-moved", "tase", "IL");
    const { quick, full } = both([fundOf("custom-fund-other", "tase", "IL", { fixed: 0.3 }), saved], fundOf("custom-fund-moved-next", "us-usd", "US"), saved.id);
    expect(quick).toEqual(full);
  });

  it("a new fund cheaper than the headline on an index the person added takes the headline", () => {
    const head = fundOf("custom-fund-head", "us-usd", "US", { fixed: 0.5 }, nikkei);
    const { quick, full } = both([head], fundOf("custom-fund-cheap", "us-usd", "US", { fixed: 0.05 }, nikkei), null, nikkei);
    expect(quick.headline?.fund).toBe("custom-fund-cheap");
    expect(quick).toEqual(full);
  });

  it("the headline's fund edited dearer: the headline moves to another fund", () => {
    const head = fundOf("custom-fund-head", "us-usd", "US", { fixed: 0.5 }, nikkei);
    const other = fundOf("custom-fund-other", "us-usd", "US", { fixed: 1 }, nikkei);
    const { quick, full } = both([head, other], fundOf("custom-fund-head-next", "us-usd", "US", { fixed: 2 }, nikkei), head.id, nikkei);
    expect(quick.headline?.fund).toBe(other.id);
    // the new run has the edited fund under its own id: the rest is the same
    expect(quick).toEqual(full);
  });
});
