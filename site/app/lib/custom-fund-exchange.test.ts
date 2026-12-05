// A fund the person types abroad (D44): the exchange it trades on and its unit price, as they say them (F-65, F-109, F-128). Said, the fund
// is read on that exchange everywhere, as a collected fund whose tickers name it; not said, a fund registered in the United States is read
// there (ETF-93), as a collected fund with no exchange ticker; any other is of no known exchange (ETF-95), and every account is read on each
// exchange and priced on the one that leaves the least, a deal filled from a house's list among them; abroad not sure where names no currency
// either, so it is read on every line the panel's answers abroad name, in dollars on either exchange and in euros in Europe. No figure here is written by hand: each side of a comparison is the page's own
// pricing of another fund or another answer.
import { describe, expect, it } from "vitest";
import type { FundExchange, FundRecord } from "@finance-tool/schema";
import { abroadLines, draftWithPlace, fundDraftOf, fundFromDraft, fundsAsRead, recordOfFund, validCustomFunds, withCustomEntries, type BuyAt, type CustomFund, type CountryAnswer } from "./custom-entries";
import { buildInvest, dealOnPlan, dollarBound, pairCosts, pairValue, pairValueFigure, dealRunOf, fundWayAt, indexById, venueOfFund, type DealOnPlan, type FundWay, type WayPrice } from "./invest";
import { invest as copy, numbers } from "../copy";
import { leftOf } from "../components/invest/receipt";
import type { SiteValue } from "./value";
import { buildIndicesBundle } from "./providers.server";
import type { WorkbenchInputs } from "./providers";
import { entered } from "./value";
import { feesData } from "./fees.server";
import { fillDeal } from "./fee-deal/templates";
import { newDeal } from "./fee-deal/model";
import { dealProviderId, planContextOf, withDeals } from "./deal-account/bundle";
import { feesOnPlan, whatOfRun } from "./deal-account/plan";
import { fxRunInput } from "./fx";
import { dealTiles } from "./deal-account/tiles";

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
const draftAt = (buyAt: BuyAt, country: CountryAnswer) => ({ ...fundDraftOf(null, { buyAt, country }), buyAt });
/** The panel's answer for a fund bought abroad on an exchange in dollars, or abroad not sure where. */
const AT_EXCHANGE: Record<FundExchange | "none", BuyAt> = { us: "us-usd", europe: "europe-usd", none: "abroad" };

/**
 * An accumulating fund on the S&P 500, unhedged, its exchange as said (null: not sure), with a unit price in dollars (100 unless another, or
 * null for none, which leaves it no price, F-109), registered in Ireland unless another country (null: other or not known) is given.
 */
const typed = (exchange: FundExchange | null, unitPrice: number | null = 100, domicile: CountryAnswer = "IE"): CustomFund =>
  fundFromDraft(
    { ...draftAt(AT_EXCHANGE[exchange ?? "none"], domicile), name: `שלי ${exchange ?? "לא ידוע"} ${domicile}`, fixed: 0.07, payout: "accumulating", hedged: false, unitPrice: unitPrice === null ? null : { value: unitPrice, unit: "usd" } },
    `custom-fund-${exchange ?? "unsure"}-${domicile.toLowerCase()}${unitPrice === null ? "-bare" : unitPrice === 100 ? "" : `-${Math.round(unitPrice * 100)}`}`,
    SP,
    t,
    "USD",
  );

/** F-84's shekels per unit of each currency on the bundle's day, at which the euro line prices a unit typed in dollars (the workbench's `fundForRun`). */
const rates = fxRunInput(must(bundle.fx, "the bundle's rates"));
/** The same fund bought in euros in Europe, its unit price the dollar price at F-84's cross rate: the euro line abroad not sure where could be. */
const typedEur = (unitPrice: number, domicile: CountryAnswer): CustomFund =>
  fundFromDraft(
    { ...draftAt("europe-eur", domicile), name: `שלי אירו ${domicile}`, fixed: 0.07, payout: "accumulating", hedged: false, unitPrice: { value: (unitPrice * must(rates.USD, "USD")) / must(rates.EUR, "EUR"), unit: "eur" } },
    `custom-fund-europe-eur-${domicile.toLowerCase()}${unitPrice === 100 ? "" : `-${Math.round(unitPrice * 100)}`}`,
    SP,
    t,
    "USD",
  );
/** The least of what each line leaves, none where one has none (a house with no price on a line the fund could be on has none). */
const leastOf = (xs: (number | null)[]): number | null => (xs.some((x) => x === null) ? null : Math.min(...(xs as number[])));
/** Equal as priced, to a millionth of a shekel: the euro line's unit price is the dollar price at a cross rate, as the twin's is typed. */
const near = (a: number | null, b: number | null) => (a === null || b === null ? a === b : Math.abs(a - b) < 1e-6);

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
  return at && "valueN" in at ? (at as WayPrice).valueN : null;
};
const reasonAt = (w: FundWay, house: string): string | null => {
  const at = w.byHouse[house];
  return at && "reason" in at ? at.reason.code : null;
};
const houses = bundle.snapshots.map((s) => s.id);

describe("a fund typed abroad on a named exchange is read there, as a collected fund on that exchange (F-65, F-109)", () => {
  it.each(["us", "europe"] as const)("on %s, with a unit price: every house leaves what it leaves on the collected twin, in whole units", (exchange) => {
    // a US fund that keeps its income: the tax inside it is not counted, typed or collected (F-107), so the twins differ by nothing else;
    // an Irish one whose way is not said runs at the widest two ends typed and on one reading collected
    const f = typed(exchange, 100, "US");
    const b0 = withCustomEntries(bundle, [f]);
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

describe("a fund typed abroad whose exchange is not given goes by its country only where it is registered in the United States (F-65)", () => {
  it("registered in the United States, every house reads it as on the US exchange (ETF-93)", () => {
    const unsure = typed(null, 100, "US");
    const known = typed("us", 100, "US");
    const b = withCustomEntries(bundle, [unsure, known]);
    expect(venueOfFund(recordOfFund(unsure, "USD"))).toBe("us");
    const a = wayOf(b, unsure.id);
    const k = wayOf(b, known.id);
    expect(houses.filter((h) => left(k, h) !== null).length).toBeGreaterThan(3);
    for (const h of houses) expect([h, left(a, h), reasonAt(a, h)]).toEqual([h, left(k, h), reasonAt(k, h)]);
  });

  it("registered in Ireland, every house reads it as a fund of no known exchange and currency: the least of its lines, none where one has none (ETF-95, F-65)", () => {
    const funds = [typed("us", 100, "IE"), typed("europe", 100, "IE"), typedEur(100, "IE"), typed(null, 100, "IE")];
    const b = withCustomEntries(bundle, funds);
    expect(venueOfFund(recordOfFund(typed(null, 100, "IE"), "USD"))).toBeNull();
    const [us, europe, euro, unsure] = funds.map((f) => wayOf(b, f.id)) as [FundWay, FundWay, FundWay, FundWay];
    expect(houses.filter((h) => left(unsure, h) !== null).length).toBeGreaterThan(3);
    for (const h of houses) {
      const want = leastOf([left(us, h), left(europe, h), left(euro, h)]);
      expect([h, near(left(unsure, h), want)], `${left(unsure, h)} against ${want}`).toEqual([h, true]);
    }
  });

  it("registered in Ireland, One Zero, whose lines abroad name the United States alone, does not sell it, as it does not sell the collected iShares Core S&P 500, saying no exchange of the fund's", () => {
    const f = typed(null, 100, "IE");
    const b = withCustomEntries(bundle, [f]);
    expect(reasonAt(wayOf(b, "ie00b5bmr087"), "one-zero")).toBe("other-venue");
    expect(reasonAt(wayOf(b, f.id), "one-zero")).toBe("other-venue");
    const at = wayOf(b, f.id).byHouse["one-zero"];
    expect(at && "reason" in at ? at.reason : null).toEqual({ code: "other-venue", venue: "us", fundVenue: null });
  });
});

describe("a fund typed abroad with neither its exchange nor its country (F-65)", () => {
  // the exchange changes a house's whole units (F-109), much at a dear unit and little at a cheap one, where mostly the lines read differ
  describe.each([100, 1])("unit price %s", (price) => {
    const funds = [typed("us", price, "unsure"), typed("europe", price, "unsure"), typedEur(price, "unsure"), typed(null, price, "unsure")];
    const b = withCustomEntries(bundle, funds);
    const [us, europe, euro, unsure] = funds.map((f) => wayOf(b, f.id)) as [FundWay, FundWay, FundWay, FundWay];

    it("each house leaves the least of what it leaves on its lines, in dollars on either exchange and in euros in Europe, and has no price where one has none", () => {
      let both = 0;
      for (const h of houses) {
        const a = left(us, h);
        const e = left(europe, h);
        const want = leastOf([a, e, left(euro, h)]);
        expect([h, near(left(unsure, h), want)], `${left(unsure, h)} against ${want}`).toEqual([h, true]);
        if (a !== null && e !== null && a !== e) both++;
      }
      // the comparison means something: some house prices the two exchanges differently
      expect(both).toBeGreaterThan(0);
    });

    it("a house whose lines abroad name one exchange does not sell it, as on the other exchange", () => {
      expect(reasonAt(unsure, "one-zero")).toBe("other-venue");
    });

    it("its reason does not say which exchange the fund trades on, which nobody gave", () => {
      const at = unsure.byHouse["one-zero"];
      expect(at && "reason" in at ? at.reason : null).toEqual({ code: "other-venue", venue: "us", fundVenue: null });
    });

    it("each row names the exchange its price is on (F-63)", () => {
      const priced = houses.flatMap((h) => { const at = unsure.byHouse[h]; return at && "valueN" in at ? [[h, at.venue] as const] : []; });
      expect(priced.length).toBeGreaterThan(3);
      for (const [h, venue] of priced) expect([h, venue === "us" || venue === "europe"]).toEqual([h, true]);
    });
  });

  it("at a unit of 100 dollars, where a house's euro line leaves less than its dollar lines it is priced on the euro line, saying less leaving no more (Psagot's conversion, BRK-79; Interactive Israel's European minimum in the trade's currency, BRK-40)", () => {
    const funds = [typed("us", 100, "unsure"), typed("europe", 100, "unsure"), typedEur(100, "unsure"), typed(null, 100, "unsure")];
    const b = withCustomEntries(bundle, funds);
    const [us, europe, euro, unsure] = funds.map((f) => wayOf(b, f.id)) as [FundWay, FundWay, FundWay, FundWay];
    for (const h of ["psagot", "interactive-israel"]) {
      const e = left(euro, h);
      expect([h, e !== null && e < must(left(europe, h), h) && e < must(left(us, h), h)]).toEqual([h, true]);
      expect([h, near(left(unsure, h), e)]).toEqual([h, true]);
      expect((unsure.byHouse[h] as WayPrice).currency).toBe("EUR");
    }
  });

  it("priced on its euro line, its figure at the dollar's upper bound says what a line not said says: the currency held still named by none, and the line not said's doubt (F-65, F-94)", () => {
    const f = typed(null, 100, "unsure");
    const b = withCustomEntries(bundle, [f]);
    const bound = must(dollarBound(b, "hi"), "P-02's upper bound");
    // Psagot prices it on the euro line, as the test above shows
    expect((wayOf(b, f.id).byHouse.psagot as WayPrice).currency).toBe("EUR");
    const fig = must(pairValueFigure({ bundle: b, index: indexOf(b), plan, fundId: f.id, providerId: "psagot", fxChange: bound.value as number, about: f.id, dollarChange: bound }), "the figure at the bound");
    expect(fig.doubt).toContain(numbers.denominationDoubt["line-not-said"].line.text);
    expect(fig.doubt ?? "").not.toContain(numbers.denominationDoubt.documents.line.text);
    const inputs = must(fig.computed_from, "the figure's calculation").inputs as Record<string, SiteValue>;
    expect(inputs[copy.kinds.heldStillNotSaid.input]?.value).toBe(0);
    expect(inputs[copy.kinds.heldStillInput(must(copy.currencies.EUR, "the euro's word"))]).toBeUndefined();
  });

  it("with no unit price it has no price at any house, and the reason says so (F-109)", () => {
    const f = typed(null, null, "unsure");
    const w = wayOf(withCustomEntries(bundle, [f]), f.id);
    expect(w.reason).toEqual({ code: "unit-price-unknown" });
    expect(houses.some((h) => { const at = w.byHouse[h]; return !!at && "valueN" in at; })).toBe(false);
  });

  it("with a unit price, some house buys it in whole units on the exchange it is priced on (F-109)", () => {
    const f = typed(null, 100, "unsure");
    const w = wayOf(withCustomEntries(bundle, [f]), f.id);
    const priced = houses.flatMap((h) => { const at = w.byHouse[h]; return at && "valueN" in at ? [at] : []; });
    expect(priced.length).toBeGreaterThan(3);
    expect(priced.some((at) => at.units !== null)).toBe(true);
    expect(w.noUnitPrice).toBe(false);
  });
});

describe("a pair on a fund typed abroad with neither its exchange nor its country is read at every dollar change on the line its house prices it on at the plan's (F-65, F-94, F-95)", () => {
  const funds = [typed("europe", 100, "unsure"), typedEur(100, "unsure"), typed(null, 100, "unsure")];
  const b = withCustomEntries(bundle, funds);
  const ix = indexOf(b);
  const [europe, euro, unsure] = funds.map((f) => f.id) as [string, string, string];
  /** What the pair at Psagot leaves at a dollar change, the plan's own A-03 `plan03` unless 0. */
  const at = (fundId: string, fxChange: number, plan03 = 0) => must(pairValue({ bundle: b, index: ix, plan, fundId, providerId: "psagot", fxChange, ...(plan03 ? { assumptions: { fxChange: plan03 } } : {}) }), `${fundId} at ${fxChange}%`);
  const costsAt = (fundId: string, fxChange: number) => must(pairCosts({ bundle: b, index: ix, plan, fundId, providerId: "psagot", fxChange }), `${fundId}'s costs`).left.value as number;

  it("on a steady dollar Psagot prices it on the euro line; a point down, where Europe's dollar line leaves less, it is still read on the euro line", () => {
    // the premise: the euro line leaves the least on a steady dollar, Europe's dollar line a point down
    expect(at(euro, 0)).toBeLessThan(at(europe, 0));
    expect(at(europe, -1)).toBeLessThan(at(euro, -1));
    expect(near(at(unsure, 0), at(euro, 0))).toBe(true);
    expect(near(at(unsure, -1), at(euro, -1))).toBe(true);
    // F-95's tax share reads the pair's costs a point from 0 on the same line
    expect(near(costsAt(unsure, -1), costsAt(euro, -1))).toBe(true);
  });

  it("with the plan's dollar a point down, where it is priced on Europe's dollar line, a steady dollar reads that line too", () => {
    expect(near(at(unsure, -1, -1), at(europe, -1, -1))).toBe(true);
    expect(near(at(unsure, 0, -1), at(europe, 0, -1))).toBe(true);
  });
});

describe("on an index in euros, a fund typed abroad with neither its exchange nor its country is priced only on the lines the panel's answers name (F-65)", () => {
  const exposures = bundle.exposures.map((e) => (e.id === SP ? { ...e, currency: "EUR" } : e));
  // its unit price in the euro that stands in for the currency it is bought in (`fundCurrencyOf`)
  const f = fundFromDraft({ ...draftAt("abroad", "unsure"), name: "שלי מדד באירו", fixed: 0.07, payout: "accumulating", hedged: false, unitPrice: { value: 100, unit: "eur" } }, "custom-fund-unsure-eur-index", SP, t, "EUR");
  const b = withCustomEntries({ ...bundle, exposures }, [f]);

  it("each house's price is on one of them, never on the US exchange in euros, which no answer names", () => {
    const lines = abroadLines().map((l) => `${l.exchange} ${l.currency}`);
    const w = wayOf(b, f.id);
    const priced = houses.flatMap((h) => { const at = w.byHouse[h]; return at && "valueN" in at ? [[h, `${at.venue} ${at.currency}`] as const] : []; });
    expect(priced.length).toBeGreaterThan(3);
    for (const [h, line] of priced) expect([h, line, lines.includes(line)]).toEqual([h, line, true]);
  });
});

describe("a typed fund as saved and read back (F-65, F-109)", () => {
  it("the exchange and the unit price are kept through a save and a reload", () => {
    const f = typed("europe", 87.5);
    const back = must(validCustomFunds([JSON.parse(JSON.stringify(f))])[0], "the fund read back");
    expect(back).toEqual(f);
    expect(recordOfFund(back, "USD").share_price).toMatchObject({ value: 87.5, unit: "usd", state: "entered" });
  });

  it("a unit price keeps the day it was typed when saved again unchanged, and takes the day it is changed", () => {
    const first = typed("us", 100);
    const draft = { ...fundDraftOf(first), buyAt: "us-usd" as const };
    const same = fundFromDraft(draft, first.id, SP, "2099-01-01", "USD", first);
    expect(same.unitPrice).toEqual(first.unitPrice);
    const changed = fundFromDraft({ ...draft, unitPrice: { value: 101, unit: "usd" } }, first.id, SP, "2099-01-01", "USD", first);
    expect(changed.unitPrice?.checked).toBe("2099-01-01");
  });

  it("a unit price in a unit its kind is not typed in is not read back: a fund in Tel Aviv in agorot, a fund abroad in its currency", () => {
    const etf = fundFromDraft({ ...draftAt("tase", "IL"), name: "סל", fixed: 0.1, variable: 0, trustee: 0, payout: "accumulating", hedged: false, unitPrice: { value: 12_345, unit: "agorot" } }, "custom-fund-etf", SP, t, "USD");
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
    const draft = { ...draftAt("tase", "IL"), fixed: 0.1, variable: 0, trustee: 0, payout: "accumulating" as const, hedged: false, unitPrice: { value: 12_345, unit: "agorot" as const } };
    const etf = fundFromDraft({ ...draft, name: "סל באגורות" }, "custom-fund-etf-agorot", SP, t, "USD");
    expect(etf.unitPrice?.unit).toBe("agorot");
    // the same fund, its price in shekels as a collected record's NAV would be: a record, since the page reads no typed price in shekels
    const shekels = fundFromDraft({ ...draft, name: "סל בשקלים" }, "custom-fund-etf-shekels", SP, t, "USD");
    const inShekels: CustomFund = { ...shekels, unitPrice: { ...must(shekels.unitPrice, "the fund's unit price"), value: 123.45, unit: "nis" } };
    const b0 = withCustomEntries(bundle, [etf]);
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
  const unsureFund = typed(null, 100, "unsure");
  const funds = [typed("us", 100, "unsure"), typed("europe", 100, "unsure"), unsureFund];
  const euroFund = typedEur(100, "unsure");
  const bare = typed("us", null);
  const b = withDeals(withCustomEntries(bundle, [...funds, euroFund, bare]), [deal], data.kinds);
  const ix = indexOf(b);
  const [us, europe, unsure] = funds.map((f) => dealOnPlan({ bundle: b, index: ix, plan, fundId: f.id, providerId: pid }));
  const euro = dealOnPlan({ bundle: b, index: ix, plan, fundId: euroFund.id, providerId: pid });
  const valueOf = (d: DealOnPlan | null | undefined) => (d?.kind === "ok" ? d.valueN : null);
  // the line the fund not known is priced on: the one of the three that leaves the least
  const lines = [{ at: us, listing: "us", currency: "USD" }, { at: europe, listing: "europe", currency: "USD" }, { at: euro, listing: "europe", currency: "EUR" }] as const;
  const least = lines.reduce((a, x) => (must(valueOf(x.at), x.listing) < must(valueOf(a.at), a.listing) ? x : a));

  it("has a sum on each line and, with neither the exchange nor the country, the least of them, in dollars on either exchange and in euros in Europe", () => {
    for (const x of lines) expect(valueOf(x.at)).not.toBeNull();
    expect(near(valueOf(unsure), valueOf(least.at))).toBe(true);
  });

  it("with no unit price, has none, for the reason the fund's row has none (F-109)", () => {
    const d = dealOnPlan({ bundle: b, index: ix, plan, fundId: bare.id, providerId: pid });
    expect(d?.kind === "fail" ? d.reason.code : null).toBe("unit-price-unknown");
    expect(wayOf(b, bare.id).reason).toEqual({ code: "unit-price-unknown" });
  });

  it("its fees read for the fund not known are read on the exchange and in the currency its sum is on, so none lacks a case", () => {
    const listing = unsure?.listing;
    const currency = unsure?.kind === "ok" ? (unsure.currency ?? "USD") : null;
    expect([listing, currency]).toEqual([least.listing, least.currency]);
    // the page's own entry for the fund at the deal carries the same exchange and currency
    const entry = wayOf(b, unsureFund.id).byHouse[pid];
    expect([entry?.listing, entry?.currency ?? "USD"]).toEqual([listing, currency]);
    const run = must(dealRunOf({ bundle: b, index: ix, plan, fundId: unsureFund.id, listing, currency: unsure?.currency }), "the deal's run");
    expect([run.listing, run.currency]).toEqual([listing, currency]);
    const on = feesOnPlan(deal, run, planContextOf(b, deal, data.kinds, false));
    expect(on.filter((x) => x.on === "missing")).toEqual([]);
  });

  it("with no case for Europe in its trade fee, has no sum, and its failure is read on Europe, where the case lacks", () => {
    const trade = must(deal.fees.find((f) => f.kind === "trade"), "the deal's trade fee");
    if (!("cases" in trade) || !trade.cases) throw new Error("the trade fee has cases");
    const europeCase = must(trade.cases.find((c) => JSON.stringify(c).includes("europe")), "the trade fee's case for Europe");
    const usOnly = { ...deal, id: "deal-ii-us-only", fees: deal.fees.map((f) => (f === trade ? { ...trade, cases: trade.cases.filter((c) => c !== europeCase) } : f)) };
    const pidUs = dealProviderId(usOnly.id);
    const b2 = withDeals(withCustomEntries(bundle, funds), [usOnly], data.kinds);
    // on the US exchange alone it prices the fund; on Europe it lacks the case
    const [onUs, onEurope] = funds;
    expect(valueOf(dealOnPlan({ bundle: b2, index: ix, plan, fundId: must(onUs, "the US fund").id, providerId: pidUs }))).not.toBeNull();
    const eu = dealOnPlan({ bundle: b2, index: ix, plan, fundId: must(onEurope, "the Europe fund").id, providerId: pidUs });
    expect(eu?.kind === "fail" ? eu.reason.code : null).toBe("deal-unpriced");
    const got = dealOnPlan({ bundle: b2, index: ix, plan, fundId: unsureFund.id, providerId: pidUs });
    expect(got?.kind).toBe("fail");
    expect(got?.kind === "fail" ? got.reason.code : null).toBe("deal-unpriced");
    expect(got?.listing).toBe("europe");
    expect(wayOf(b2, unsureFund.id).byHouse[pidUs]?.listing).toBe("europe");
    // the run the case is offered for is Europe's, and on it the trade fee lacks its case
    const run = must(dealRunOf({ bundle: b2, index: ix, plan, fundId: unsureFund.id, listing: got?.listing }), "the deal's run");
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
  const ok = (valueN: number): DealOnPlan => ({ kind: "ok", valueN, byFee: {}, accountCost: 0, reach: [], figure: () => { throw new Error("not read"); }, left: () => { throw new Error("not read"); } });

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
  it("says it is not known where the exchange was not given and the country is not the United States; registered there it follows it, as a collected record's", () => {
    expect(recordOfFund(typed(null, null, "unsure"), "USD").exchange).toBe("unknown");
    expect(recordOfFund(typed(null, null, "IE"), "USD").exchange).toBe("unknown");
    expect(recordOfFund(typed(null, null, "US"), "USD").exchange).toBeUndefined();
    expect(recordOfFund(typed("us", null, "unsure"), "USD").exchange).toBe("us");
  });

  it("a collected record with no exchange ticker, registered outside the United States, names no exchange and is never priced: the data check refuses it", () => {
    const { exchange: _, ...rec } = recordOfFund(typed(null, 100, "unsure"), "USD");
    const collected: FundRecord = { ...rec, id: "collected-lu", domicile: "LU" };
    expect(venueOfFund(collected)).toBeNull();
    const b = { ...bundle, funds: [...bundle.funds, collected] };
    expect(() => wayOf(b, collected.id)).toThrow(/names no exchange/);
  });
  it("a collected record's tickers name its exchange, the keys of SIX and Deutsche Boerse among them", () => {
    const { exchange: _, ...rec } = recordOfFund(typed(null, 100, "unsure"), "USD");
    for (const key of ["SIX", "Deutsche Boerse", "Xetra", "LSE_GBP", "Euronext Amsterdam"]) expect([key, venueOfFund({ ...rec, domicile: "IE", identifiers: { ...rec.identifiers, ticker: { [key]: "X" } } })]).toEqual([key, "europe"]);
    for (const key of ["NYSE Arca", "NASDAQ"]) expect([key, venueOfFund({ ...rec, domicile: "IE", identifiers: { ...rec.identifiers, ticker: { [key]: "X" } } })]).toEqual([key, "us"]);
  });
});

describe("the caution of a fund whose exchange is not known is on its figure (F-65)", () => {
  // on a swap, whose tax inside it is the net index's deduction whatever its country, one figure on the site's reading (F-133 (a)): its
  // exchange is the one thing not given that the figure doubts
  const unsure: CustomFund = { ...typed(null, 100, "unsure"), tracking: "swap" };
  const known: CustomFund = { ...typed("us", 100, "unsure"), tracking: "swap" };
  const b = withCustomEntries(bundle, [unsure, known]);
  const pricedAt = (w: FundWay) => houses.flatMap((h) => { const at = w.byHouse[h]; return at && "valueN" in at ? [at as WayPrice] : []; });

  it("what it leaves at every account carries the doubt that says so, and that an account priced on one exchange only has none", () => {
    const priced = pricedAt(wayOf(b, unsure.id));
    expect(priced.length).toBeGreaterThan(3);
    for (const at of priced) expect([at.providerId, at.value.doubt]).toEqual([at.providerId, copy.customEntries.exchangeUnknownDoubt.least.text]);
  });

  it("a fund whose exchange was given carries none", () => {
    for (const at of pricedAt(wayOf(b, known.id))) expect([at.providerId, at.value.doubt]).toEqual([at.providerId, undefined]);
  });

  it("the pair's own figure, which its headline and receipt show, carries the same doubt as its row", () => {
    const index = must(indexById(b, SP), SP);
    const at = must(pricedAt(wayOf(b, unsure.id))[0], "a priced account");
    const pc = must(pairCosts({ bundle: b, index, plan, fundId: unsure.id, providerId: at.providerId }), "the pair");
    expect(pc.left.doubt).toBe(copy.customEntries.exchangeUnknownDoubt.least.text);
    const pk = must(pairCosts({ bundle: b, index, plan, fundId: known.id, providerId: at.providerId }), "the known pair");
    expect(pk.left.doubt).toBeUndefined();
  });

  it("a figure at another dollar change than the plan's, read on the line the account is priced on at the plan's, says another line can leave more or less there (F-94, F-95)", () => {
    const index = must(indexById(b, SP), SP);
    const at = must(pricedAt(wayOf(b, unsure.id))[0], "a priced account");
    const bound = must(dollarBound(b, "hi"), "P-02's upper bound");
    const pair = { bundle: b, index, plan, fundId: unsure.id, providerId: at.providerId };
    const atBound = must(pairValueFigure({ ...pair, fxChange: bound.value as number, about: "", dollarChange: bound }), "the figure at the bound");
    // beside it, away from A-03 = 0, the doubt of its tax index (TXF OQ34)
    const exchangeWords = (v: SiteValue) => (v.doubtParts ?? []).filter((p) => p.ruleId === "ETF-95").map((p) => p.words);
    expect(exchangeWords(atBound)).toEqual([copy.customEntries.exchangeUnknownDoubt.plan.text]);
    expect(exchangeWords(must(pairCosts({ ...pair, fxChange: 1 }), "the pair a point up").left)).toEqual([copy.customEntries.exchangeUnknownDoubt.plan.text]);
    // at the plan's own dollar change the line is the least of its lines there
    expect(exchangeWords(must(pairValueFigure({ ...pair, fxChange: 0, about: "" }), "the figure at the plan's"))).toEqual([copy.customEntries.exchangeUnknownDoubt.least.text]);
  });

  it("the receipt's total and its gain, worked out from the pair's figure, carry the same doubt and open ETF-95's card", () => {
    const index = must(indexById(b, SP), SP);
    const at = must(pricedAt(wayOf(b, unsure.id))[0], "a priced account");
    const pc = must(pairCosts({ bundle: b, index, plan, fundId: unsure.id, providerId: at.providerId }), "the pair");
    const total = leftOf(pc, bundle.today);
    // the sum's inputs are the figures it adds up (`sumOf`)
    const gainOf = (v: SiteValue) => v.computed_from?.inputs[copy.receipt.gain] as SiteValue | undefined;
    const gain = must(gainOf(total), "the gain");
    for (const v of [pc.left, total, gain]) {
      expect(v.doubt).toBe(copy.customEntries.exchangeUnknownDoubt.least.text);
      expect(v.doubtRules).toEqual(["ETF-95"]);
    }
    const pk = must(pairCosts({ bundle: b, index, plan, fundId: known.id, providerId: at.providerId }), "the known pair");
    const knownTotal = leftOf(pk, bundle.today);
    expect(knownTotal.doubt).toBeUndefined();
    expect(must(gainOf(knownTotal), "the known gain").doubt).toBeUndefined();
  });
});

describe("a house with lines on both exchanges that prices one of them and not the other (F-65)", () => {
  // Interactive Israel's list prices each exchange on its own line: its line for Europe is left with no value, so it has no price there
  const europeLine = "interactive-israel-buy-sell-europe";
  const snapshots = bundle.snapshots.map((s) => (s.id === "interactive-israel" ? { ...s, lines: s.lines.map((l) => (l.id === europeLine ? { ...l, rate: { ...l.rate, value: null } } : l)) } : s));
  const unsure = typed(null, 100, "unsure");
  const onEurope = typed("europe", 100, "unsure");
  const onUs = typed("us", 100, "unsure");
  const b = withCustomEntries({ ...bundle, snapshots }, [unsure, onEurope, onUs]);
  const at = (f: CustomFund) => wayOf(b, f.id).byHouse["interactive-israel"];

  it("has no price for a fund with neither the exchange nor the country, with the reason it has none on the failing exchange", () => {
    expect(left(wayOf(b, onUs.id), "interactive-israel")).not.toBeNull();
    const failing = at(onEurope);
    expect(failing && "reason" in failing ? failing.reason.code : null).not.toBeNull();
    const got = at(unsure);
    expect(got && "valueN" in got).toBe(false);
    expect(got && "reason" in got ? got.reason : null).toEqual(failing && "reason" in failing ? failing.reason : "a reason on Europe");
    expect(got?.listing).toBe("europe");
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
  // abroad, not sure where: the fund's currency stands in by its index's (`fundCurrencyOf`)
  const abroad = { ...draftAt("abroad", "IE"), name: "קרן", fixed: 0.07, payout: "accumulating" as const, hedged: false, unitPrice: { value: 100, unit: "usd" as const } };

  it("is cleared on a kind whose price is typed in another unit, and kept on one typed in the same unit", () => {
    expect(draftWithPlace(abroad, { buyAt: "tase", country: "IL" }, "USD").unitPrice).toBeNull();
    expect(draftWithPlace(abroad, { buyAt: "manager", country: "IL" }, "USD").unitPrice).toBeNull();
    expect(draftWithPlace(abroad, { buyAt: "europe-eur", country: "IE" }, "USD").unitPrice).toBeNull();
    expect(draftWithPlace(abroad, { buyAt: "europe-usd", country: "IE" }, "USD").unitPrice).toEqual(abroad.unitPrice);
    const etf = { ...abroad, ...draftAt("tase", "IL"), unitPrice: { value: 12_345, unit: "agorot" as const } };
    expect(draftWithPlace(etf, { buyAt: "tase", country: "IE" }, "USD").unitPrice).toEqual(etf.unitPrice);
  });

  it("is not saved in a unit other than the kind's at the fund's currency", () => {
    expect(fundFromDraft({ ...abroad, ...draftAt("tase", "IL") }, "custom-fund-a", SP, t, "USD").unitPrice).toBeUndefined();
    expect(fundFromDraft(abroad, "custom-fund-b", SP, t, "EUR").unitPrice).toBeUndefined();
    expect(fundFromDraft(abroad, "custom-fund-c", SP, t, "USD").unitPrice).toMatchObject({ value: 100, unit: "usd" });
  });

  it("is not read back where it is not a price, and the fund is kept", () => {
    const f = typed("us", 100);
    const price = must(f.unitPrice, "the fund's unit price");
    const back = validCustomFunds(JSON.parse(JSON.stringify([{ ...f, id: "custom-fund-neg", unitPrice: { ...price, value: -5 } }, { ...f, id: "custom-fund-text", unitPrice: { ...price, value: "abc" } }])));
    expect(back.map((x) => [x.id, x.unitPrice])).toEqual([["custom-fund-neg", undefined], ["custom-fund-text", undefined]]);
  });

  it("is not read on a fund whose currency stands in by its index's, where the index is in another currency than the price, and the fund is bought by amount", () => {
    const f = typed(null, 100);
    const exposures = bundle.exposures.map((e) => (e.id === SP ? { ...e, currency: "EUR" } : e));
    const [read] = fundsAsRead({ exposures }, [f]);
    expect(read?.id).toBe(f.id);
    expect(read?.unitPrice).toBeUndefined();
    expect(fundsAsRead(bundle, [f])[0]).toBe(f);
  });
  it("is kept on a fund bought on the US exchange, whose currency the person said, on an index in euros: its price is in the dollar it is bought in", () => {
    const f = typed("us", 100);
    const exposures = bundle.exposures.map((e) => (e.id === SP ? { ...e, currency: "EUR" } : e));
    const [read] = fundsAsRead({ exposures }, [f]);
    expect(read).toBe(f);
    expect(read?.unitPrice).toMatchObject({ value: 100, unit: "usd" });
  });
});
