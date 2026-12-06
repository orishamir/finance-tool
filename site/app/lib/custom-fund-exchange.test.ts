// A fund the person types abroad (D44): the exchange it trades on and its unit price, as they say them (F-65, F-109, F-128). The fund is
// read on its line's exchange everywhere, as a collected fund whose tickers name it, a deal filled from a house's list among the accounts.
// No figure here is written by hand: each side of a comparison is the page's own pricing of another fund or another answer.
import { describe, expect, it } from "vitest";
import type { FundExchange, FundRecord } from "@finance-tool/schema";
import { answeredFunds, draftWithPlace, recordOfFund, validCustomFunds, withCustomEntries, type BuyAt, type CustomFund, type CountryAnswer } from "./custom-entries";
import { buildInvest, dealOnPlan, dealRunOf, fundWayAt, indexById, venueOfFund, type DealOnPlan, type FundWay, type WayPrice } from "./invest";
import { buildIndicesBundle } from "./providers.server";
import type { WorkbenchInputs } from "./providers";
import { entered, type SiteValue } from "./value";
import { feesData } from "./fees.server";
import { fillDeal } from "./fee-deal/templates";
import { newDeal } from "./fee-deal/model";
import { dealProviderId, planContextOf, withDeals } from "./deal-account/bundle";
import { feesOnPlan, whatOfRun } from "./deal-account/plan";
import { dealTiles } from "./deal-account/tiles";
import { asAnswered, fundFromDraft, draftOf } from "./typed-fund-fixtures";

const bundle = buildIndicesBundle();
const t = bundle.today;
const plan: WorkbenchInputs = {
  amountNow: 20_000, monthly: 1_000, years: 15, grossReturn: 0.06, inflation: 0.02, age: null, income: null,
  values: { amount: entered(20_000, "nis", t), monthly: entered(1_000, "nis_per_month", t), years: entered(15, "years", t), returnV: entered(6, "pct_per_year", t), inflation: entered(2, "pct_per_year", t) },
};
const SP = "index-sp500";
/** A value the test needs, or a failure that names it. */
function must<T>(v: T | null | undefined, what: string): T {
  if (v === null || v === undefined) throw new Error(`missing: ${what}`);
  return v;
}
const indexOf = (b: typeof bundle) => must(indexById(b, SP), "the S&P 500 index");

/** A new draft with the panel's first two answers. */
const draftAt = (buyAt: BuyAt, country: CountryAnswer) => ({ ...draftOf(null, { buyAt, country }), buyAt });
/** The panel's answer for a fund bought abroad on an exchange in dollars. */
const AT_EXCHANGE: Record<FundExchange, BuyAt> = { us: "us-usd", europe: "europe-usd" };

/**
 * An accumulating fund on the S&P 500 that holds the shares, unhedged, on its exchange in dollars, with a unit price in dollars (100 unless
 * another, or null for none, which leaves it no price, F-109), registered in Ireland unless another country is given.
 */
const typed = (exchange: FundExchange, unitPrice: number | null = 100, domicile: CountryAnswer = "IE"): CustomFund =>
  fundFromDraft(
    asAnswered({ ...draftAt(AT_EXCHANGE[exchange], domicile), name: `שלי ${exchange} ${domicile}`, fixed: 0.07, payout: "accumulating", tracking: "physical", hedged: false, unitPrice: unitPrice === null ? null : { value: unitPrice, unit: "usd" } }),
    `custom-fund-${exchange}-${domicile.toLowerCase()}${unitPrice === null ? "-bare" : unitPrice === 100 ? "" : `-${Math.round(unitPrice * 100)}`}`,
    SP,
    t,
  );

/** A collected fund with the typed fund's terms, its exchange named by a ticker as a collected record names it. */
function twinOf(f: CustomFund, exchange: FundExchange): FundRecord {
  const { exchange: _, ...rec } = recordOfFund(f, "USD");
  return { ...rec, id: `twin-${exchange}`, identifiers: { ...rec.identifiers, ticker: exchange === "us" ? { "NYSE Arca": "TWIN" } : { LSE: "TWIN" } } };
}

const wayOf = (b: typeof bundle, fundId: string): FundWay => {
  const w = fundWayAt({ bundle: b, index: indexOf(b), plan, fundId });
  if (!w) throw new Error(`fund ${fundId} is on the index`);
  return w;
};
const left = (w: FundWay, house: string): number | null => {
  const at = w.byHouse[house];
  return at && "valueN" in at ? at.valueN : null;
};
const houses = bundle.snapshots.map((s) => s.id);

describe("a fund typed abroad on a named exchange is read there, as a collected fund on that exchange (F-65, F-109)", () => {
  it.each(["us", "europe"] as const)("on %s, with a unit price: every house leaves what it leaves on the collected twin, in whole units", (exchange) => {
    // a US fund that keeps its income: the tax inside it is not counted, typed or collected (F-107), so the twins differ by nothing else;
    // an Irish one whose way is not said runs at the widest two ends typed and on one reading collected
    const f = typed(exchange, 100, "US");
    const b0 = withCustomEntries(bundle, [f], []);
    const b = { ...b0, funds: [...b0.funds, twinOf(f, exchange)] };
    const mine = wayOf(b, f.id);
    const twin = wayOf(b, `twin-${exchange}`);
    const priced = houses.filter((h) => left(twin, h) !== null);
    expect(priced.length).toBeGreaterThan(3);
    for (const h of houses) expect([h, left(mine, h)]).toEqual([h, left(twin, h)]);
    // the unit price is read: some house buys whole units, and the row no longer says the price was not collected
    expect(priced.some((h) => (mine.byHouse[h] as WayPrice).units !== null)).toBe(true);
    expect(mine.noUnitPrice).toBe(false);
  });
});

describe("a typed fund as saved and read back (F-65, F-109)", () => {
  it("the exchange and the unit price are kept through a save and a reload", () => {
    const f = typed("europe", 87.5);
    const back = must(answeredFunds(validCustomFunds([JSON.parse(JSON.stringify(f))]), [])[0], "the fund read back");
    expect(back).toEqual(f);
    expect(recordOfFund(back, "USD").share_price).toMatchObject({ value: 87.5, unit: "usd", state: "entered" });
  });

  it("a unit price keeps the day it was typed when saved again unchanged, and takes the day it is changed", () => {
    const first = typed("us", 100);
    const draft = asAnswered(draftOf(first));
    const same = fundFromDraft(draft, first.id, SP, "2099-01-01", first);
    expect(same.unitPrice).toEqual(first.unitPrice);
    const changed = fundFromDraft({ ...draft, unitPrice: { value: 101, unit: "usd" } }, first.id, SP, "2099-01-01", first);
    expect(changed.unitPrice?.checked).toBe("2099-01-01");
  });

  it("a unit price in a unit its kind is not typed in is not read back: a fund in Tel Aviv in agorot, a fund abroad in its currency", () => {
    const etf = fundFromDraft(asAnswered({ ...draftAt("tase", "IL"), name: "סל", fixed: 0.1, variable: 0, trustee: 0, payout: "accumulating", tracking: "physical", hedged: false, unitPrice: { value: 12_345, unit: "agorot" } }), "custom-fund-etf", SP, t);
    expect(etf.unitPrice?.unit).toBe("agorot");
    const etfPrice = must(etf.unitPrice, "the ETF's unit price");
    const inShekels = { ...etf, id: "custom-fund-etf-nis", unitPrice: { ...etfPrice, unit: "nis" } };
    const abroadInAgorot = { ...typed("us", 100), unitPrice: { ...must(typed("us", 100).unitPrice, "the fund's unit price"), unit: "agorot" } };
    const [a, b, c] = validCustomFunds(JSON.parse(JSON.stringify([etf, inShekels, abroadInAgorot])));
    expect(a?.unitPrice).toEqual(etf.unitPrice);
    expect(b?.id).toBe(inShekels.id);
    expect(b?.unitPrice).toBeUndefined();
    expect(c?.unitPrice).toBeUndefined();
  });
});

describe("a unit price typed in agorot for a fund bought in Tel Aviv (F-109, ETF-32)", () => {
  it("is read as a hundredth of a shekel: every house leaves what it leaves on the same fund priced in shekels", () => {
    const draft = { ...draftAt("tase", "IL"), fixed: 0.1, variable: 0, trustee: 0, payout: "accumulating" as const, tracking: "physical" as const, hedged: false, unitPrice: { value: 12_345, unit: "agorot" as const } };
    const etf = fundFromDraft(asAnswered({ ...draft, name: "סל באגורות" }), "custom-fund-etf-agorot", SP, t);
    expect(etf.unitPrice?.unit).toBe("agorot");
    // the same fund, its price in shekels as a collected record's NAV would be: a record, since the page reads no typed price in shekels
    const shekels = fundFromDraft(asAnswered({ ...draft, name: "סל בשקלים" }), "custom-fund-etf-shekels", SP, t);
    const inShekels: CustomFund = { ...shekels, unitPrice: { ...must(shekels.unitPrice, "the fund's unit price"), value: 123.45, unit: "nis" } };
    const b0 = withCustomEntries(bundle, [etf], []);
    const b = { ...b0, funds: [...b0.funds, recordOfFund(inShekels, "USD")] };
    const a = wayOf(b, etf.id);
    const s = wayOf(b, inShekels.id);
    const priced = houses.filter((h) => left(s, h) !== null);
    expect(priced.length).toBeGreaterThan(3);
    expect(priced.some((h) => (s.byHouse[h] as WayPrice).units !== null)).toBe(true);
    for (const h of houses) expect([h, left(a, h)]).toEqual([h, left(s, h)]);
  });
});

describe("an account made from Interactive Israel's price list prices a typed fund on every answer (F-128)", () => {
  const data = feesData();
  const deal = must(fillDeal({ ...newDeal("brokerage-account", "interactive-israel"), id: "deal-interactive-israel" }, "house:interactive-israel", data, t), "Interactive Israel's deal");
  const pid = dealProviderId(deal.id);
  // its US line is a price per share (BRK-40), so the fund's unit price is typed
  const funds = [typed("us", 100, "other"), typed("europe", 100, "other")];
  const bare = typed("us", null);
  const b = withDeals(withCustomEntries(bundle, [...funds, bare], []), [deal], data.kinds);
  const ix = indexOf(b);
  const valueOf = (d: DealOnPlan | null | undefined) => (d?.kind === "ok" ? d.valueN : null);

  it("with no unit price, has none, for the reason the fund's row has none (F-109)", () => {
    const d = dealOnPlan({ bundle: b, index: ix, plan, fundId: bare.id, providerId: pid });
    expect(d?.kind === "fail" ? d.reason.code : null).toBe("unit-price-unknown");
    expect(wayOf(b, bare.id).reason).toEqual({ code: "unit-price-unknown" });
  });

  it("with no case for Europe in its trade fee, has no sum, and its failure is read on Europe, where the case lacks", () => {
    const trade = must(deal.fees.find((f) => f.kind === "trade"), "the deal's trade fee");
    if (!("cases" in trade) || !trade.cases) throw new Error("the trade fee has cases");
    const europeCase = must(trade.cases.find((c) => JSON.stringify(c).includes("europe")), "the trade fee's case for Europe");
    const usOnly = { ...deal, id: "deal-ii-us-only", fees: deal.fees.map((f) => (f === trade ? { ...trade, cases: trade.cases.filter((c) => c !== europeCase) } : f)) };
    const pidUs = dealProviderId(usOnly.id);
    const b2 = withDeals(withCustomEntries(bundle, funds, []), [usOnly], data.kinds);
    // on the US exchange alone it prices the fund; on Europe it lacks the case
    const [onUs, onEurope] = funds;
    expect(valueOf(dealOnPlan({ bundle: b2, index: ix, plan, fundId: must(onUs, "the US fund").id, providerId: pidUs }))).not.toBeNull();
    const europeFund = must(onEurope, "the Europe fund");
    const eu = dealOnPlan({ bundle: b2, index: ix, plan, fundId: europeFund.id, providerId: pidUs });
    expect(eu?.kind === "fail" ? eu.reason.code : null).toBe("deal-unpriced");
    expect(eu?.listing).toBe("europe");
    expect(wayOf(b2, europeFund.id).byHouse[pidUs]?.listing).toBe("europe");
    // the run the case is offered for is Europe's, and on it the trade fee lacks its case
    const run = must(dealRunOf({ bundle: b2, index: ix, plan, fundId: europeFund.id, listing: eu?.listing }), "the deal's run");
    expect(whatOfRun(run)).toBe("europe");
    expect(feesOnPlan(usOnly, run, planContextOf(b2, usOnly, data.kinds, false)).filter((x) => x.on === "missing").map((x) => x.fee)).toEqual([trade.id]);
  });
});

describe("the popup's place tile (F-128)", () => {
  const data = feesData();
  const deal = must(fillDeal({ ...newDeal("brokerage-account", "interactive-israel"), id: "deal-ii-tiles" }, "house:interactive-israel", data, t), "Interactive Israel's deal");
  const pid = dealProviderId(deal.id);
  const b = withDeals(bundle, [deal], data.kinds);
  const view = buildInvest({ bundle: b, index: indexOf(b), plan });
  const funds = view.options.flatMap((o) => o.funds);
  const named = must(funds[0], "a fund").rec.id;
  const other = must(funds[1], "a second fund").rec.id;
  const ok = (valueN: number): DealOnPlan => ({ kind: "ok", valueN, byFee: {}, accountCost: 0, reach: [], figure: () => { throw new Error("not read"); }, left: () => { throw new Error("not read"); }, index: { value: 1 } as SiteValue });

  it("ranks the deal where it has an amount on the named fund", () => {
    const got = new Map([[named, ok(100_000)], [other, ok(90_000)]]);
    expect(dealTiles(view, got, pid, deal.name, "interactive-israel", named, funds).place).not.toBeNull();
  });

  it("has no place where the named fund has no amount, though another fund has one", () => {
    const got = new Map<string, DealOnPlan>([[named, { kind: "fail", reason: { code: "data-missing", recorded: null } }], [other, ok(90_000)]]);
    const tiles = dealTiles(view, got, pid, deal.name, "interactive-israel", named, funds);
    expect(tiles.left).toBeNull();
    expect(tiles.place).toBeNull();
  });
});

describe("what the record says of the exchange (F-65)", () => {
  it("names the exchange of the line the fund is bought on", () => {
    expect(recordOfFund(typed("us", null, "other"), "USD").exchange).toBe("us");
  });

  it("a collected record with no exchange ticker, registered outside the United States, names no exchange and is never priced: the data check refuses it", () => {
    const { exchange: _, ...rec } = recordOfFund(typed("us", 100, "other"), "USD");
    const collected: FundRecord = { ...rec, id: "collected-lu", domicile: "LU" };
    expect(venueOfFund(collected)).toBeNull();
    const b = { ...bundle, funds: [...bundle.funds, collected] };
    expect(() => wayOf(b, collected.id)).toThrow(/names no exchange/);
  });
  it("a collected record's tickers name its exchange, the keys of SIX and Deutsche Boerse among them", () => {
    const { exchange: _, ...rec } = recordOfFund(typed("us", 100, "other"), "USD");
    for (const key of ["SIX", "Deutsche Boerse", "Xetra", "LSE_GBP", "Euronext Amsterdam"]) expect([key, venueOfFund({ ...rec, domicile: "IE", identifiers: { ...rec.identifiers, ticker: { [key]: "X" } } })]).toEqual([key, "europe"]);
    for (const key of ["NYSE Arca", "NASDAQ"]) expect([key, venueOfFund({ ...rec, domicile: "IE", identifiers: { ...rec.identifiers, ticker: { [key]: "X" } } })]).toEqual([key, "us"]);
  });
});

describe("the generic fund abroad at a deal priced on both exchanges (F-63)", () => {
  const data = feesData();
  // Psagot's deal, its trade in the United States priced as its trade in Europe is, a share of the trade with a minimum, in dollars: the
  // generic fund has no unit price, which its own price per unit there would need, so the deal is priced on both exchanges
  const filled = must(fillDeal({ ...newDeal("brokerage-account", "psagot"), id: "deal-psagot" }, "house:psagot", data, t), "Psagot's deal");
  const filledTrade = must(filled.fees.find((f) => f.kind === "trade"), "the deal's trade fee");
  if (!("cases" in filledTrade) || !filledTrade.cases) throw new Error("the trade fee has cases");
  const caseOn = (exchange: FundExchange) => must(filledTrade.cases?.find((c) => JSON.stringify(c.when).includes(`"${exchange}"`)), `the trade fee's case for ${exchange}`);
  const usCase = caseOn("us");
  const europeStages = caseOn("europe").stages.map((st) => ({ ...st, price: { ...st.price, currency: "USD" } }));
  const trade = { ...filledTrade, cases: filledTrade.cases.map((c) => (c === usCase ? ({ ...usCase, stages: europeStages } as typeof c) : c)) };
  const deal = { ...filled, fees: filled.fees.map((f) => (f === filledTrade ? trade : f)) };
  const cases = trade.cases;
  // the deal without its trade fee's case for the other exchange, so it is priced on this one alone
  const onlyOn = (exchange: FundExchange) => {
    const other = exchange === "us" ? "europe" : "us";
    return { ...deal, id: `deal-psagot-only-${exchange}`, fees: deal.fees.map((f) => (f === trade ? { ...trade, cases: cases.filter((c) => !JSON.stringify(c).includes(`"${other}"`)) } : f)) };
  };
  const deals = [deal, onlyOn("us"), onlyOn("europe")];
  const b = withDeals(bundle, deals, data.kinds);
  const view = buildInvest({ bundle: b, index: indexOf(b), plan });
  const cells = must(view.options.find((o) => o.id === "abroad"), "the option abroad").cells;
  const cellOf = (id: string) => must(cells.find((c) => c.providerId === dealProviderId(id)), `the cell of ${id}`);

  it("is priced on the exchange whose reading leaves the more, its account costing what it costs on that exchange alone", () => {
    const us = cellOf("deal-psagot-only-us");
    const europe = cellOf("deal-psagot-only-europe");
    expect(us.kind).toBe("cost");
    expect(europe.kind).toBe("cost");
    const both = cellOf(deal.id);
    const cheaper = must(us.costN, "the US cost") <= must(europe.costN, "the Europe cost") ? us : europe;
    expect(us.costN).not.toBe(europe.costN);
    expect([both.costN, both.venue]).toEqual([cheaper.costN, cheaper.venue]);
  });
});

describe("the unit price as the panel types it (F-109)", () => {
  // bought in dollars in the United States: its price is typed in dollars
  const abroad = { ...draftAt("us-usd", "IE"), name: "קרן", fixed: 0.07, payout: "accumulating" as const, tracking: "physical" as const, hedged: false, unitPrice: { value: 100, unit: "usd" as const } };

  it("is cleared on a kind whose price is typed in another unit, and kept on one typed in the same unit", () => {
    expect(draftWithPlace(abroad, { buyAt: "tase", country: "IL" }).unitPrice).toBeNull();
    expect(draftWithPlace(abroad, { buyAt: "manager", country: "IL" }).unitPrice).toBeNull();
    expect(draftWithPlace(abroad, { buyAt: "europe-eur", country: "IE" }).unitPrice).toBeNull();
    expect(draftWithPlace(abroad, { buyAt: "europe-usd", country: "IE" }).unitPrice).toEqual(abroad.unitPrice);
    const etf = { ...abroad, ...draftAt("tase", "IL"), unitPrice: { value: 12_345, unit: "agorot" as const } };
    expect(draftWithPlace(etf, { buyAt: "tase", country: "IE" }).unitPrice).toEqual(etf.unitPrice);
  });

  it("is not saved in a unit other than the kind's", () => {
    expect(fundFromDraft(asAnswered({ ...abroad, buyAt: "tase", country: "IL", variable: 0, trustee: 0 }), "custom-fund-a", SP, t).unitPrice).toBeUndefined();
    expect(fundFromDraft(asAnswered(abroad), "custom-fund-c", SP, t).unitPrice).toMatchObject({ value: 100, unit: "usd" });
  });

  it("is not read back where it is not a price, and the fund is kept", () => {
    const f = typed("us", 100);
    const price = must(f.unitPrice, "the fund's unit price");
    const back = validCustomFunds(JSON.parse(JSON.stringify([{ ...f, id: "custom-fund-neg", unitPrice: { ...price, value: -5 } }, { ...f, id: "custom-fund-text", unitPrice: { ...price, value: "abc" } }])));
    expect(back.map((x) => [x.id, x.unitPrice])).toEqual([["custom-fund-neg", undefined], ["custom-fund-text", undefined]]);
  });
});
