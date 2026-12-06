// A fund the person types (D44): it runs through the engine's path, ranks with the collected funds, and goes through the saved state and the
// export file; and an account typed before a deal took its place leaves, once moved into a deal (the move, method §10.4), what it left. The expected figures
// are printed by tests/golden/expected_custom_entries.py, none written by hand.
import { defined, asPercent } from "@finance-tool/schema";
import { PairReceipt } from "../components/invest/receipt";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it } from "vitest";
import { calendarMonthOf } from "@finance-tool/engine";
import type { FundRecord } from "@finance-tool/schema";
import { pickOfHeadline } from "./pair-pick";
import { PairLists } from "../components/invest/lists";
import { EditorsContext, type Editors } from "../components/invest/editors";
import { invest, numbers } from "../copy";
import { LabelSheetHost } from "../components/kit";
import { ProvenanceProvider } from "../components/provenance";
import { addedIndex, asAnswered, withCent, fundFromDraft, draftOf, yearsLagging } from "./typed-fund-fixtures";
import type { CustomIndex } from "./invest";
import { fundTerms, validCustomBrokers, validCustomFunds, withCustomEntries, type BuyAt, type CustomBroker, type CustomFund, type CountryAnswer, type FundDraft, type FundTracking, missingOf } from "./custom-entries";
import { feesData } from "./fees.server";
import { fxRunInput } from "./fx";
import { dealProviderId, withDeals } from "./deal-account/bundle";
import { dealOfTypedAccount, movedDealId, type MoveContext } from "./deal-account/move";
import { fundLabels } from "./labels";
import { baseOf, startingPointsOf } from "./own-account";
import { buildInvest, indexById, indexSeenBy, optionOfFund, refOfCustom, rulesRate, type WayPrice, allFunds } from "./invest";
import { buildIndicesBundle } from "./providers.server";
import type { WorkbenchInputs } from "./providers";
import { applyImport, buildStateFile, dropTypedAccounts, replaceState, ensureLoaded, exportCounts, flush, getSnapshot, isEmptyState, readImport, removeCustomFund, removeCustomIndex, resetStore, saveCustomFund, saveCustomIndex, STATE_KEY, stateFileText, type StateV3 } from "./state";
import type { PlanBounds } from "./plan-bounds";
import { entered, ruleFigure, type SiteValue } from "./value";
import { stretchOf } from "./stretch";

/** The plan numbers' bounds an import checks against, fixed here (P-05's as written on 2026-11-23: the horizon slider's 1 to 40 years, its
 *  `pct` and `age` ranges). */
const BOUNDS: PlanBounds = {
  amount_now: { min: 0, max: null, whole: false },
  monthly_deposit: { min: 0, max: null, whole: false },
  horizon_years: { min: 1, max: 40, whole: true },
  "A-01": { min: -50, max: 50, whole: false },
  "A-02": { min: -50, max: 50, whole: false },
  age: { min: 0, max: 120, whole: true },
};

const bundle = buildIndicesBundle();
const t = bundle.today;
/** What a save checks a draft against on a collected index: no other fund, a new one's id, the hedge asked where `hedge`. */
const checks = (hedge: boolean) => ({ others: [], id: "custom-fund-new", on: { kind: "answers" as const }, asksHedge: hedge, today: t });
const plan: WorkbenchInputs = {
  amountNow: 6000,
  monthly: 400,
  years: 20,
  grossReturn: 0.07,
  inflation: 0.02,
  age: null,
  income: null,
  values: { amount: entered(6000, "nis", t), monthly: entered(400, "nis_per_month", t), years: entered(20, "years", t), returnV: entered(7, "pct_per_year", t), inflation: entered(2, "pct_per_year", t) },
};

// the terms of tests/golden/expected_custom_entries.py, as a typed account kept them: every line typed, a fee not charged as 0; a minimum
// of 0 is no minimum, as in the golden script
const typedAccount = (id: string, name: string, v: { tradePct?: number; tradeMin?: number; custodyPct?: number; custodyMin?: number; fxPct?: number; monthlyFee?: number }): CustomBroker => ({
  id, name, added: t,
  tradePct: v.tradePct === undefined ? null : entered(v.tradePct, "pct_of_trade", t),
  tradeMin: v.tradeMin === undefined ? null : entered(v.tradeMin, "nis_per_trade", t),
  custodyPct: v.custodyPct === undefined ? null : entered(v.custodyPct, "pct_per_year", t),
  custodyMin: v.custodyMin === undefined ? null : entered(v.custodyMin, "nis_per_month", t),
  fxPct: v.fxPct === undefined ? null : entered(v.fxPct, "pct_of_trade", t),
  monthlyFee: v.monthlyFee === undefined ? null : entered(v.monthlyFee, "nis_per_month", t),
  sells: { israeli: true, abroad: true },
});
const cheap = typedAccount("custom-broker-cheap", "הצעה זולה", { tradePct: 0.05, tradeMin: 1, custodyPct: 0.02, custodyMin: 0, fxPct: 0.2, monthlyFee: 0 });
const dear = typedAccount("custom-broker-dear", "הצעה יקרה", { tradePct: 0.5, tradeMin: 30, custodyPct: 0.4, custodyMin: 10, fxPct: 1, monthlyFee: 20 });
const zeros = typedAccount("custom-broker-zeros", "הצעה ריקה", { tradePct: 0, tradeMin: 0, custodyPct: 0, custodyMin: 0, fxPct: 0, monthlyFee: 0 });
/** Only the commission it was offered, the rest left empty. */
const partial = typedAccount("custom-broker-partial", "רק עמלה", { tradePct: 0.08 });
const data = feesData();
const moveCtx: MoveContext = { houses: data.houses, kinds: data.kinds, snapshots: bundle.snapshots, fx: bundle.fx ? fxRunInput(bundle.fx) : {}, today: t };
/**
 * The panel's answers that make each kind of fund, and how it follows its index: from its manager, an Israeli tracking fund; in Tel Aviv,
 * an Israeli ETF where it is registered in Israel and a foreign fund where it is registered abroad (Ireland, where the case does not turn
 * on the country), each holding the index's shares; abroad, an Irish fund bought in Europe in dollars that follows the index through a
 * swap, whose tax inside is the net index's deduction, as the golden script prices it (F-133 (a)).
 */
const PLACE = {
  "il-tracking": { buyAt: "manager", country: "IL", tracking: "physical" },
  "il-etf": { buyAt: "tase", country: "IL", tracking: "physical" },
  "tase-foreign": { buyAt: "tase", country: "IE", tracking: "physical" },
  abroad: { buyAt: "europe-usd", country: "IE", tracking: "swap" },
} as const satisfies Record<string, { buyAt: BuyAt; country: CountryAnswer; tracking: FundTracking }>;
/**
 * A fund draft of a kind that says it accumulates and is unhedged, as the golden script prices it, with a fee of 0 for each of an Israeli
 * fund's fees the test does not set; a fund bought on an exchange with a unit price of one cent, or one agora, which it needs for a price
 * (F-109) and which buys nearly as by amount.
 */
const said = (kind: keyof typeof PLACE): FundDraft => {
  const { tracking, ...place } = PLACE[kind];
  return withCent({ ...draftOf(null, place), variable: 0, trustee: 0, payout: "accumulating" as const, tracking, hedged: false });
};
const fund = fundFromDraft(asAnswered({ ...said("il-tracking"), name: "קרן שלי", fixed: 0.2, variable: 0.05, trustee: 0.02 }), "custom-fund-mine", "index-ta125", t);
const abroad = fundFromDraft(asAnswered({ ...said("abroad"), name: "קרן בחו״ל שלי", fixed: 0.1 }), "custom-fund-abroad", "index-sp500", t);

type Expected = { cheapIl: number; dearIl: number; cheapAbroad: number; ibiIl: number; zerosIl: number };
/** Printed by the script, by the calendar month of month 1: the run starts in its run date's month (F-01). */
const EXPECTED_BY_MONTH: Record<number, Expected> = {
  1: { cheapIl: 153229.01, dearIl: 130830.70, cheapAbroad: 145359.78, ibiIl: 147832.35, zerosIl: 154017.67 },
  2: { cheapIl: 153229.01, dearIl: 130830.70, cheapAbroad: 145359.78, ibiIl: 147832.35, zerosIl: 154017.67 },
  3: { cheapIl: 153229.01, dearIl: 130830.70, cheapAbroad: 145359.78, ibiIl: 147832.35, zerosIl: 154017.67 },
  4: { cheapIl: 153229.01, dearIl: 130830.70, cheapAbroad: 145359.78, ibiIl: 147832.35, zerosIl: 154017.67 },
  5: { cheapIl: 153229.01, dearIl: 130830.70, cheapAbroad: 145359.78, ibiIl: 147832.35, zerosIl: 154017.67 },
  6: { cheapIl: 153229.01, dearIl: 130830.70, cheapAbroad: 145359.78, ibiIl: 147832.35, zerosIl: 154017.67 },
  7: { cheapIl: 153229.01, dearIl: 130830.70, cheapAbroad: 145359.78, ibiIl: 147832.35, zerosIl: 154017.67 },
  8: { cheapIl: 153229.01, dearIl: 130830.70, cheapAbroad: 145359.78, ibiIl: 147832.35, zerosIl: 154017.67 },
  9: { cheapIl: 153229.01, dearIl: 130830.70, cheapAbroad: 145359.78, ibiIl: 147832.35, zerosIl: 154017.67 },
  10: { cheapIl: 153229.01, dearIl: 130830.70, cheapAbroad: 145359.78, ibiIl: 147832.35, zerosIl: 154017.67 },
  11: { cheapIl: 153229.01, dearIl: 130830.70, cheapAbroad: 145359.78, ibiIl: 147832.35, zerosIl: 154017.67 },
  12: { cheapIl: 153229.01, dearIl: 130830.70, cheapAbroad: 145359.78, ibiIl: 147832.35, zerosIl: 154017.67 },
};
const EXPECTED = defined(EXPECTED_BY_MONTH[calendarMonthOf(t)], "EXPECTED_BY_MONTH[calendarMonthOf(t)] is there");

const ta125 = defined(indexById(bundle, "index-ta125"), "indexById(bundle, \"index-ta125\") is there");
const sp = defined(indexById(bundle, "index-sp500"), "indexById(bundle, \"index-sp500\") is there");

function must<T>(v: T | null | undefined, what: string): T {
  if (v === null || v === undefined) throw new Error(`missing: ${what}`);
  return v;
}
const priced = (x: unknown): x is WayPrice => !!x && typeof x === "object" && "valueN" in x;


/** A typed fund on an index the person added, measured by its years: each year 0.3 points behind the index's. */
function onAddedIndex(d: FundDraft, id: string, custom: CustomIndex, today: string): CustomFund {
  const years = must(custom.years, "the added index's years");
  return fundFromDraft({ ...d, years: yearsLagging(years, 0.3) }, id, custom.id, today, null, years);
}

describe("an account typed from scratch, moved into a deal, leaves what the script says (the move, method §10.4)", () => {
  const deals = [cheap, dear, zeros, partial].map((a) => dealOfTypedAccount(a, moveCtx));
  const b = withDeals(withCustomEntries(bundle, [fund, abroad], []), deals, data.kinds);
  const view = buildInvest({ bundle: b, index: ta125, plan });
  const mine = defined(allFunds(view).find((f) => f.rec.id === fund.id), "allFunds(view).find((f) => f.rec.id === fund.id) is there");
  const valueAt = (a: CustomBroker, f = mine) => {
    const at = f.byHouse[dealProviderId(movedDealId(a.id))];
    return priced(at) ? at.valueN : NaN;
  };

  it("on an Israeli fund and on a fund bought abroad, the figures the script printed for the typed account", () => {
    expect(valueAt(cheap)).toBeCloseTo(EXPECTED.cheapIl, 1);
    expect(valueAt(dear)).toBeCloseTo(EXPECTED.dearIl, 1);
    expect(valueAt(zeros)).toBeCloseTo(EXPECTED.zerosIl, 1);
    const onSp = buildInvest({ bundle: b, index: sp, plan });
    expect(valueAt(cheap, defined(allFunds(onSp).find((f) => f.rec.id === abroad.id), "allFunds(onSp).find((f) => f.rec.id === abroad.id) is there"))).toBeCloseTo(EXPECTED.cheapAbroad, 1);
  });

  it("an account with a field left empty has no price anywhere, and is never ranked (silence is not zero)", () => {
    for (const f of allFunds(view)) expect(priced(f.byHouse[dealProviderId(movedDealId(partial.id))])).toBe(false);
    expect(defined(view.headline, "view.headline is there").providerId).not.toBe(dealProviderId(movedDealId(partial.id)));
  });
});

describe("a fund the person types is priced at the collected houses under its kind's rules (D44)", () => {
  const b = withDeals(withCustomEntries(bundle, [fund, abroad], []), [dealOfTypedAccount(cheap, moveCtx)], data.kinds);
  const view = buildInvest({ bundle: b, index: ta125, plan });
  const mine = defined(allFunds(view).find((f) => f.rec.id === fund.id), "allFunds(view).find((f) => f.rec.id === fund.id) is there");
  const spView = buildInvest({ bundle: b, index: sp, plan });
  const mineAbroad = defined(allFunds(spView).find((f) => f.rec.id === abroad.id), "allFunds(spView).find((f) => f.rec.id === abroad.id) is there");

  it("an Israeli tracking fund leaves what the script says at IBI, and has a row at every house, priced where a collected fund is", () => {
    expect((mine.byHouse["ibi"] as WayPrice).valueN).toBeCloseTo(EXPECTED.ibiIl, 1);
    const collected = view.options.find((o) => o.id === "il-tracking")!.funds.find((f) => f.rec.id !== fund.id)!;
    for (const p of view.providers.filter((x) => !x.custom)) {
      expect(mine.byHouse[p.id], p.id).toBeTruthy();
      // a house that sells the kind fund by fund (One Zero, BRK-38) cannot say whether it sells a fund the person typed: no price there
      const at = defined(mine.byHouse[p.id], "mine.byHouse[p.id] is there");
      if (bundle.snapshots.find((s) => s.id === p.id)?.fundByFund) {
        expect(priced(at), p.id).toBe(false);
        expect("reason" in at && at.reason, p.id).toEqual({ code: "sold-fund-by-fund" });
      }
      else expect(priced(mine.byHouse[p.id]), p.id).toBe(priced(collected.byHouse[p.id]));
    }
  });

  it("each kind falls in its own option and tariff class", () => {
    const kinds = ["il-tracking", "il-etf", "tase-foreign", "abroad"] as const;
    for (const kind of kinds) {
      const f = fundFromDraft(asAnswered({ ...said(kind), name: kind, fixed: 0.1, variable: 0, trustee: 0 }), `custom-fund-${kind}`, "index-sp500", t);
      const rec = defined(withCustomEntries(bundle, [f], []).funds.at(-1), "withCustomEntries(bundle, [f], []).funds.at(-1) is there");
      expect(optionOfFund(rec, undefined)).toBe(kind);
      expect(rec.distribution_policy).toBe("accumulating");
    }
  });

  it("a foreign fund typed abroad that accumulates is ranked on the site's reading of TXF-11, its figure tagged with it, as a collected one is (D120)", () => {
    const at = mineAbroad.byHouse[dealProviderId(movedDealId(cheap.id))] as WayPrice;
    expect(stretchOf([mineAbroad], dealProviderId(movedDealId(cheap.id)))?.best).toBe(at.valueN);
    expect(at.valueN).toBeCloseTo(EXPECTED.cheapAbroad, 1);
    expect(at.value.labels).toContainEqual({ code: "reading", ruleId: "TXF-11" });
    // the readings make no doubt: beside TXF-11's, the site's reading of the net index the swap pays (ETF-126, F-133 (a)), and with every
    // answer given, nothing the person left out puts a doubt on the figure
    expect(at.value.labels).toContainEqual({ code: "reading", ruleId: "ETF-126" });
    expect(at.value.doubtParts ?? []).toEqual([]);
  });

  it("a fund typed as US-domiciled and distributing is priced on the site's reading that its distribution is a dividend, its figures tagged with it, as a collected one's are (F-20, D85)", () => {
    for (const kind of ["abroad", "tase-foreign"] as const) {
      const f = fundFromDraft(asAnswered({ ...said(kind), name: kind, fixed: 0.1, payout: "distributing", yield: 1.2, perYear: 4, country: "US" }), `custom-fund-us-${kind}`, "index-sp500", t);
      const v = buildInvest({ bundle: withCustomEntries(bundle, [f], []), index: sp, plan });
      const mineUs = allFunds(v).find((x) => x.rec.id === f.id);
      if (!mineUs) throw new Error(`the typed ${kind} fund is on the S&P 500's list`);
      expect(mineUs.reason, kind).toBeUndefined();
      const priced = Object.values(mineUs.byHouse).flatMap((w) => ("valueN" in w ? [w] : []));
      expect(priced.length, kind).toBeGreaterThan(0);
      for (const w of priced) expect(w.value.labels, kind).toContainEqual({ code: "reading", ruleId: "TXF-08" });
    }
  });

  it("an Israeli fund typed on an index in a foreign currency has a status not known: its chip says so, never that the currency is taxed (F-04)", () => {
    for (const kind of ["il-tracking", "il-etf"] as const) {
      const f = fundFromDraft(asAnswered({ ...said(kind), name: kind, fixed: 0.1, variable: 0, trustee: 0 }), `custom-fund-${kind}`, "index-sp500", t);
      const rec = withCustomEntries(bundle, [f], []).funds.at(-1);
      if (!rec) throw new Error("the typed fund is in the bundle");
      expect(rec.tax_status.foreign_investment_fund?.value).toBeNull();
      const ids = fundLabels(rec, sp, kind, rulesRate(bundle), bundle.rules).map((l) => l.id);
      expect(ids).toContain("tax-currency-unknown");
      expect(ids).not.toContain("tax-currency");
    }
    // a fund typed abroad has no such status
    expect(withCustomEntries(bundle, [abroad], []).funds.at(-1)?.tax_status).not.toHaveProperty("foreign_investment_fund");
  });

  it("in Tel Aviv, another country is a foreign fund priced as the Irish one is (F-65)", () => {
    // on a swap, so the tax inside the fund is the index's whatever the fund's country (F-107): the run reads no country
    const at = (country: CountryAnswer) => {
      const f = fundFromDraft(asAnswered({ ...said("tase-foreign"), country, tracking: "swap", name: country, fixed: 0.1 }), `custom-fund-tase-${country.toLowerCase()}`, "index-sp500", t);
      const typed = allFunds(buildInvest({ bundle: withCustomEntries(bundle, [f], []), index: sp, plan })).find((x) => x.rec.id === f.id);
      if (!typed) throw new Error(`the ${country} fund is on the S&P 500's list`);
      return { kind: f.kind, typed, values: Object.values(typed.byHouse).flatMap((w) => ("valueN" in w ? [w.valueN] : [])) };
    };
    const ireland = at("IE");
    const other = at("other");
    expect(other.kind).toBe("tase-foreign");
    expect(other.typed.reason).toBeUndefined();
    expect(other.values.length).toBeGreaterThan(0);
    // an accumulating fund's run reads no country: what another country's fund leaves is what the Irish one's does, house by house
    expect(other.values).toEqual(ireland.values);
    // distributing, its country's withholding on a payout is not known (F-20): no price, with that reason
    const dist = fundFromDraft(asAnswered({ ...said("tase-foreign"), country: "other", tracking: "swap", name: "dist", fixed: 0.1, payout: "distributing", yield: 1.2, perYear: 4 }), "custom-fund-tase-other-dist", "index-sp500", t);
    expect(allFunds(buildInvest({ bundle: withCustomEntries(bundle, [dist], []), index: sp, plan })).find((x) => x.rec.id === dist.id)?.reason).toEqual({ code: "domicile-unknown" });
  });

  it("a Tel Aviv foreign fund typed on a dollar index is priced on the reading that leaves less, its doubt saying the site read none of its documents (F-04)", () => {
    const f = fundFromDraft(asAnswered({ ...said("tase-foreign"), name: "חוץ", fixed: 0.1, tracking: "mixed" }), "custom-fund-tase", "index-sp500", t);
    const v = buildInvest({ bundle: withCustomEntries(bundle, [f], []), index: sp, plan });
    const typed = allFunds(v).find((x) => x.rec.id === f.id);
    const figures = Object.values(typed?.byHouse ?? {}).filter((x): x is WayPrice => "valueN" in x);
    expect(figures.length).toBeGreaterThan(0);
    // following its index in a mix of ways, the tax inside it is at the cautious end of two, as for a collected fund whose way is not
    // recorded (F-107): that doubt stands beside TXF-04's, each with its own rule
    for (const at of figures) {
      expect(at.value.doubt).toContain(must(numbers.readingDoubt["TXF-04"]?.documents?.text, "TXF-04's doubt"));
      expect(at.value.doubtParts?.map((d) => d.words).some((w) => w.includes(numbers.insideTaxDoubt.mixed.text("", "", "whole").slice(-40)))).toBe(true);
      // the Irish row's rule holds the two ends open (F-107), beside TXF-04's
      expect([...(at.value.doubtRules ?? [])].sort()).toEqual(["TXF-04", "TXF-54"]);
    }
  });

  it("a hedged fund has no price, with the reason, as a collected fund with no report", () => {
    const hedged = fundFromDraft(asAnswered({ ...said("il-tracking"), name: "מנוטרלת", fixed: 0.1, variable: 0, trustee: 0, hedged: true }), "custom-fund-hedged", "index-sp500", t);
    const v = buildInvest({ bundle: withCustomEntries(bundle, [hedged], []), index: sp, plan });
    const f = defined(allFunds(v).find((x) => x.rec.id === hedged.id), "allFunds(v).find((x) => x.rec.id === hedged.id) is there");
    expect(f.reason).toEqual({ code: "no-hedge-entered" });
    expect(Object.keys(f.byHouse)).toEqual([]);
  });

  it("belongs to the index it was added on, a custom index too", () => {
    expect(allFunds(view).some((f) => f.rec.id === abroad.id)).toBe(false);
    const custom = addedIndex("custom-nikkei", "ניקיי", t);
    const onCustom = onAddedIndex(asAnswered({ ...said("il-tracking"), name: "על ניקיי", fixed: 0.3, variable: 0, trustee: 0 }), "custom-fund-nikkei", custom, t);
    const v = buildInvest({ bundle: withCustomEntries(bundle, [onCustom], [custom]), index: refOfCustom(custom), plan });
    const f = defined(allFunds(v).find((x) => x.rec.id === onCustom.id), "allFunds(v).find((x) => x.rec.id === onCustom.id) is there");
    expect(allFunds(v).map((x) => x.rec.id)).toEqual([onCustom.id]);
    // an Israeli fund the person typed on an index not in shekels: whether it is a foreign-investment fund is not known, so it is run under
    // both readings of TXS OQ26 (F-04); at the plan's 2% inflation and a steady currency they differ, and it is priced on the one that leaves
    // less, its figure marked as the site's reading of TXS-14
    expect(f.reason).toBeUndefined();
    expect(f.best?.valueN).toBeGreaterThan(0);
    expect(f.best?.value.doubtRules).toEqual(["TXS-14"]);
    // the site read none of its documents, and its doubt says so
    expect(f.best?.value.doubt).toBe(numbers.readingDoubt["TXS-14"]?.documents?.text);
    // where the currency moves as prices do, the readings agree: it is ranked, and is the page's headline
    const agree = buildInvest({ bundle: withCustomEntries(bundle, [onCustom], [custom]), index: refOfCustom(custom), plan, assumptions: { fxChange: asPercent(2) } });
    expect(allFunds(agree).find((x) => x.rec.id === onCustom.id)?.best?.valueN).toBeGreaterThan(0);
    expect(agree.headline?.fund.rec.id).toBe(onCustom.id);
  });

  it("on an index the person added, the currency is named by no one: חשיפה למט״ח, never the dollar (founder, 2026-11-05)", () => {
    const custom = addedIndex("custom-nikkei", "ניקיי", t);
    const onCustom = onAddedIndex(asAnswered({ ...said("il-tracking"), name: "על ניקיי", fixed: 0.3 }), "custom-fund-nikkei", custom, t);
    const rec = defined(withCustomEntries(bundle, [onCustom], [custom]).funds.at(-1), "withCustomEntries(bundle, [onCustom], [custom]).funds.at(-1) is there");
    const labels = fundLabels(rec, refOfCustom(custom), optionOfFund(rec, undefined), rulesRate(bundle), bundle.rules);
    expect(labels.map((l) => l.id)).toContain("currency-foreign");
    expect(labels.map((l) => l.id)).not.toContain("currency");
    expect(labels.map((l) => l.text).join(" ")).not.toContain("דולר");
    // a hedged fund on an index the person added keeps its record, listed with its reason and no price; its labels name no dollar either
    const hedgedRec = must(withCustomEntries(bundle, [{ ...onCustom, hedged: true }], [custom]).funds.find((f) => f.id === onCustom.id), "the hedged record");
    expect(fundLabels(hedgedRec, refOfCustom(custom), optionOfFund(hedgedRec, undefined), rulesRate(bundle), bundle.rules).map((l) => l.explain).join(" ")).not.toContain("דולר");
  });

  it("on an index the person added, a fund that moves with a foreign currency keeps the foreign-currency label", () => {
    const custom = addedIndex("custom-ta-tech", "טכנולוגיה ישראלית", t);
    const index = refOfCustom(custom);
    expect(index.israeli).toBe(false);
    const foreignFund = onAddedIndex(asAnswered({ ...said("il-tracking"), name: "זר", fixed: 0.2 }), "custom-fund-zar", custom, t);
    const b2 = withCustomEntries(bundle, [foreignFund], [custom]);
    const r2 = must(b2.funds.at(-1), "the record");
    expect(fundLabels(r2, indexSeenBy(index, r2, b2), "il-tracking", rulesRate(b2), b2.rules).map((l) => l.id)).toContain("currency-foreign");
  });

  it("its number is the one typed, never the site's id, and links nowhere", () => {
    expect(mine.number).toBe("");
    const numbered = fundFromDraft(asAnswered({ ...said("il-etf"), name: "עם מספר", number: "1234567", fixed: 0.1 }), "custom-fund-numbered", "index-ta125", t);
    const v = buildInvest({ bundle: withCustomEntries(bundle, [numbered], []), index: ta125, plan });
    expect(defined(allFunds(v).find((f) => f.rec.id === numbered.id), "allFunds(v).find((f) => f.rec.id === numbered.id) is there").number).toBe("1234567");
  });
});

describe("what the person says the fund does (2026-11-05): nothing is filled in for them", () => {
  const priceOf = (f: CustomFund) => defined(allFunds(buildInvest({ bundle: withCustomEntries(bundle, [f], []), index: sp, plan })).find((x) => x.rec.id === f.id), "allFunds(buildInvest({ bundle: withCustomEntries(bundle, [f] is there");
  const ids = (f: CustomFund) => { const rec = defined(withCustomEntries(bundle, [f], []).funds.at(-1), "withCustomEntries(bundle, [f], []).funds.at(-1) is there"); return fundLabels(rec, sp, optionOfFund(rec, sp.exposure ?? undefined), rulesRate(bundle), bundle.rules).map((l) => l.id); };
  const abroadDraft = { ...said("abroad"), name: "חו״ל", fixed: 0.07 };

  it("a distributing foreign fund of another country has no price, its withholding not known (F-20); of a country with a row it needs its yield, and is priced with it", () => {
    const noCountry = fundFromDraft(asAnswered({ ...abroadDraft, payout: "distributing", country: "other", yield: 1.2, perYear: 4 }), "custom-fund-dist", "index-sp500", t);
    expect(priceOf(noCountry).reason).toEqual({ code: "domicile-unknown" });
    const noYield = fundFromDraft(asAnswered({ ...abroadDraft, payout: "distributing", country: "IE" }), "custom-fund-dist", "index-sp500", t);
    expect(priceOf(noYield).reason).toEqual({ code: "need-yield" });
    const full = fundFromDraft(asAnswered({ ...abroadDraft, payout: "distributing", country: "IE", yield: 1.2, perYear: 4 }), "custom-fund-dist", "index-sp500", t);
    expect(priceOf(full).reason).toBeUndefined();
    expect(priceOf(full).best?.valueN).toBeGreaterThan(0);
    expect(ids(full)).toEqual(expect.arrayContaining(["pays-distributing", "tax-distribution"]));
  }, 120_000);

  it("the country and the way it follows its index are its labels", () => {
    const f = fundFromDraft(asAnswered({ ...abroadDraft, country: "US", tracking: "swap" }), "custom-fund-us", "index-sp500", t);
    expect(ids(f)).toEqual(expect.arrayContaining(["follow-swap", "pays-accumulating", "ask-estate"]));
    // the form bears only on what a US fund pays out: a fund that pays nothing out has no figure that assumes it
    expect(ids(f)).not.toContain("ask-w8");
    expect(ids(fundFromDraft(asAnswered({ ...abroadDraft, country: "US", payout: "distributing", yield: 1.2, perYear: 4 }), "custom-fund-us-dist", "index-sp500", t))).toContain("ask-w8");
    // the tax inside an Irish fund on the S&P 500 is charged, and said, where the fund holds the index's shares (F-107), at the one reading
    // a collected Irish fund that holds them runs on: not on a swap
    expect(ids(fundFromDraft(asAnswered({ ...abroadDraft, country: "IE", tracking: "physical" }), "custom-fund-ie", "index-sp500", t))).toContain("tax-fund-dividend");
    expect(ids(fundFromDraft(asAnswered({ ...abroadDraft, country: "IE", tracking: "swap" }), "custom-fund-ie-swap", "index-sp500", t))).not.toContain("tax-fund-dividend");
  });

  it("a Luxembourg fund, abroad or in Tel Aviv: accumulating, priced with one figure of the tax inside it (TXF-55's US cell is the domestic rate); distributing, priced as its Irish twin, since neither country deducts from the distribution (TXF-62, TXF-28)", () => {
    const usYield = must(sp.exposure?.us_dividends?.yield.value, "the S&P 500's dividend yield");
    const usRate = must(ruleFigure(must(bundle.rules.find((r) => r.id === "TXF-53"), "TXF-53"), "us", t)?.value, "TXF-53's US rate");
    for (const place of [{ buyAt: "europe-usd", country: "LU" }, { buyAt: "tase", country: "LU" }] as const) {
      const draft = withCent({ ...draftOf(null, place), buyAt: place.buyAt, hedged: false, name: "LU", fixed: 0.07, tracking: "physical" as const });
      const acc = priceOf(fundFromDraft(asAnswered({ ...draft, payout: "accumulating" }), `custom-fund-lu-acc-${place.buyAt}`, "index-sp500", t));
      expect(acc.reason, place.buyAt).toBeUndefined();
      const tax = must((acc.best?.value.computed_from?.inputs as Record<string, SiteValue> | undefined)?.[invest.pair.fundInputs.insideTax], "the tax inside the fund");
      expect(tax.value).toBeCloseTo(((usRate as number) / 100) * (usYield as number), 3);
      expect(tax.doubt).toBeUndefined();
      // the Irish twin differs only in its country: its inside tax is F-107 (b)'s accepted reading, the treaty rate (TXF-16), below the
      // Luxembourg fund's domestic rate, and Ireland deducts nothing from the distribution either (TXF-28): it leaves at least as much
      const paying = { ...draft, payout: "distributing" as const, yield: 1.2, perYear: 4 as const };
      const lu = priceOf(fundFromDraft(asAnswered(paying), `custom-fund-lu-dist-${place.buyAt}`, "index-sp500", t));
      const ie = priceOf(fundFromDraft(asAnswered({ ...paying, country: "IE" }), `custom-fund-ie-dist-${place.buyAt}`, "index-sp500", t));
      expect(lu.reason, place.buyAt).toBeUndefined();
      expect(must(lu.best, "the Luxembourg fund's best house").valueN).toBeGreaterThan(0);
      const priced = (w: (typeof lu)["byHouse"]) => Object.fromEntries(Object.entries(w).flatMap(([id, x]) => ("valueN" in x ? [[id, x.valueN]] : [])));
      expect(Object.keys(priced(lu.byHouse)).length, place.buyAt).toBeGreaterThan(0);
      const ieTax = must((ie.best?.value.computed_from?.inputs as Record<string, SiteValue> | undefined)?.[invest.pair.fundInputs.insideTax], "the Irish twin's tax inside");
      const treaty = must(ruleFigure(must(bundle.rules.find((r) => r.id === "TXF-16"), "TXF-16"), "irish_fund_us_dividend_treaty_rate", t)?.value, "TXF-16's treaty rate");
      expect(ieTax.value).toBeCloseTo(((treaty as number) / 100) * (usYield as number), 3);
      const ieAt = priced(ie.byHouse);
      expect(Object.keys(ieAt).sort(), place.buyAt).toEqual(Object.keys(priced(lu.byHouse)).sort());
      for (const [house, v] of Object.entries(priced(lu.byHouse))) expect(must(ieAt[house], house), `${place.buyAt} at ${house}`).toBeGreaterThanOrEqual(v as number);
    }
  });

  it("a Luxembourg fund, collected or typed, paying out or not, has no label resting on its subscription tax and no figure flagging it: its yearly fee already holds it (TXF-65)", () => {
    const rulesOf = (rec: FundRecord) => fundLabels(rec, sp, optionOfFund(rec, sp.exposure ?? undefined), rulesRate(bundle), bundle.rules).flatMap((l) => ("rules" in l.rests ? l.rests.rules : []));
    // every house the fund is priced at, each with its figure's flags
    const pricedAt = (f: ReturnType<typeof allFunds>[number]) => Object.values(f.byHouse).flatMap((x) => ("valueN" in x ? [x.value.flags ?? []] : []));
    const collectedIe = must(bundle.funds.find((f) => f.id === "ie00b5bmr087"), "a collected Irish fund on the S&P 500");
    for (const payout of ["accumulating", "distributing"] as const) {
      const paying = payout === "distributing" ? { yield: 1.2, perYear: 4 as const } : {};
      const typed = fundFromDraft(asAnswered({ ...abroadDraft, country: "LU", tracking: "physical", payout, ...paying }), `custom-fund-lu-${payout}`, "index-sp500", t);
      const typedRec = must(withCustomEntries(bundle, [typed], []).funds.at(-1), "the typed Luxembourg fund's record");
      // a collected fund registered in Luxembourg: no fund in data/ is, so one is made from an Irish one, paying out as the typed one does
      const collectedRec: FundRecord = { ...collectedIe, id: `lu-collected-${payout}`, domicile: "LU", distribution_policy: payout, ...(typedRec.distribution ? { distribution: typedRec.distribution } : {}) };
      const collected = must(allFunds(buildInvest({ bundle: { ...bundle, funds: [...bundle.funds, collectedRec] }, index: sp, plan })).find((x) => x.rec.id === collectedRec.id), "the collected Luxembourg fund");
      for (const [what, rec, fund] of [["typed", typedRec, priceOf(typed)], ["collected", collectedRec, collected]] as const) {
        expect(fund.reason, `${what}, ${payout}`).toBeUndefined();
        expect(rulesOf(rec), `${what}, ${payout}`).not.toContain("TXF-65");
        expect(pricedAt(fund).length, `${what}, ${payout}: priced at some house`).toBeGreaterThan(0);
        for (const flags of pricedAt(fund)) expect(flags, `${what}, ${payout}`).not.toContain("TXF-65");
      }
    }
  });

  it("an Irish fund holding the S&P 500's shares, typed, runs at the treaty rate F-107 (b) accepts, the one reading a collected Irish fund runs on, with no doubt of two ends", () => {
    const usYield = must(sp.exposure?.us_dividends?.yield.value, "the S&P 500's dividend yield") as number;
    const low = (must(ruleFigure(must(bundle.rules.find((r) => r.id === "TXF-16"), "TXF-16"), "irish_fund_us_dividend_treaty_rate", t)?.value, "TXF-16") as number / 100) * usYield;
    const held = priceOf(fundFromDraft(asAnswered({ ...abroadDraft, country: "IE", tracking: "physical" }), "custom-fund-ie-ends", "index-sp500", t));
    const tax = must((held.best?.value.computed_from?.inputs as Record<string, SiteValue> | undefined)?.[invest.pair.fundInputs.insideTax], "the tax inside the fund");
    expect(tax.value).toBeCloseTo(low, 3);
    expect(tax.doubt).toBeUndefined();
  });

  it("an Irish fund said to hold the shares runs with the US tax on their dividends (F-107), and its figure's sheet lists it", () => {
    const words = invest.pair.fundInputs;
    const held = priceOf(fundFromDraft(asAnswered({ ...abroadDraft, payout: "accumulating", country: "IE", tracking: "physical" }), "custom-fund-held", "index-sp500", t));
    const swapped = priceOf(fundFromDraft(asAnswered({ ...abroadDraft, payout: "accumulating", country: "IE", tracking: "swap" }), "custom-fund-swapped", "index-sp500", t));
    const tax = (held.best!.value.computed_from!.inputs as Record<string, SiteValue>)[words.insideTax];
    expect(tax?.computed_from?.formula).toBe("F-107");
    // the swap fund, read as paying S&P's net index, is charged its deduction D = 30% × y (F-133 (a), ETF-126 on the site's reading), above
    // the treaty rate the fund that holds the shares bears (TXF-16): it leaves less
    const usYield = must(sp.exposure?.us_dividends?.yield.value, "the S&P 500's dividend yield") as number;
    const high = (must(ruleFigure(must(bundle.rules.find((r) => r.id === "TXF-53"), "TXF-53"), "us", t)?.value, "TXF-53 us") as number / 100) * usYield;
    const swappedBest = must(swapped.best, "the swap fund's best house");
    const swapTax = (must(swappedBest.value.computed_from, "its working").inputs as Record<string, SiteValue>)[words.insideTax];
    expect(swapTax?.value).toBeCloseTo(high, 3);
    expect(must(tax?.value, "the held fund's tax") as number).toBeLessThan(swapTax?.value as number);
    expect(must(held.best, "the held fund's best house").valueN).toBeGreaterThan(swappedBest.valueN);
  });

  it("all of it is kept through a save and a reload", () => {
    const f = fundFromDraft(asAnswered({ ...abroadDraft, payout: "distributing", country: "IE", yield: 1.2, perYear: 4, tracking: "physical" }), "custom-fund-kept", "index-sp500", t);
    const [back] = validCustomFunds([JSON.parse(JSON.stringify(f))]);
    expect(back).toEqual(f);
  });

  it("on a foreign index the hedge must be chosen; on an Israeli one it is never asked", () => {
    expect(missingOf({ ...said("abroad"), number: "1234567", name: "א", fixed: 0.1, hedged: null }, checks(true))).toEqual(["hedged-none"]);
    expect(missingOf({ ...said("il-tracking"), ...draftOf(null, PLACE["il-tracking"], true), number: "1234567", name: "א", fixed: 0.1, variable: 0, trustee: 0, payout: "accumulating", tracking: "physical" }, checks(false))).toEqual([]);
  });
});

describe("the rows mark what was typed (D7)", () => {
  const b = withCustomEntries(bundle, [fund], []);
  const view = buildInvest({ bundle: b, index: ta125, plan });
  const pick = defined(pickOfHeadline(view), "pickOfHeadline(view) is there");
  const data = { rules: {}, terms: {}, dimensions: {}, today: t };
  const html = (el: React.ReactElement) => renderToString(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data, children: createElement(LabelSheetHost, null, el) })));
  it("the lists and the result name it in the entered colour, and link to no tariff or company page", () => {
    const out = html(createElement("div", null, createElement(PairLists, { view, bundle: b, plan, livePlan: plan, today: t, pick, chosen: true, onPick: () => undefined, moved: null }), createElement(PairReceipt, { view, bundle: b, plan, pick, chosen: true })));
    expect(out).toContain(fund.name);
    expect(out).toContain("text-entered");
    expect(out).not.toContain('href="local"');
    // the site's own id is a key of the row, never a word on it
    expect(out.replace(/<[^>]*>/g, " ")).not.toContain("custom-fund-");
    expect(out).not.toMatch(/href="[^"]*custom-(fund|broker)-/);
  });
});

describe("a typed row that cannot be priced is still where its terms are changed (D44)", () => {
  const blank = fundFromDraft(asAnswered({ ...said("il-etf"), name: "בלי מחיר יחידה", fixed: 0.2, unitPrice: null }), "custom-fund-blank", "index-ta125", t);
  const b = withCustomEntries(bundle, [fund, blank], []);
  const view = buildInvest({ bundle: b, index: ta125, plan });
  const pick = defined(pickOfHeadline(view), "pickOfHeadline(view) is there");
  const data = { rules: {}, terms: {}, dimensions: {}, today: t };
  const noop = () => undefined;
  const editors: Editors = { addFund: noop, addFundOn: noop, edit: noop, editIndex: noop, funds: [fund, blank], waiting: [], world: null };
  const out = renderToString(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data, children: createElement(LabelSheetHost, null, createElement(EditorsContext.Provider, { value: editors }, createElement(PairLists, { view, bundle: b, plan, livePlan: plan, today: t, pick, chosen: false, onPick: noop, moved: null }))) })));
  /** A row as drawn, up to the next row. */
  const row = (id: string) => {
    const at = out.indexOf(`data-pick-key="${id}"`);
    expect(at).toBeGreaterThan(-1);
    const next = out.slice(at + 1).search(/data-pick-key="/);
    return out.slice(out.lastIndexOf("<div", at), next < 0 ? undefined : at + 1 + next);
  };
  it("a fund bought on an exchange with its unit price left empty: no pick, and the pencil that opens its panel beside its name", () => {
    const r = row(blank.id);
    expect(r).toContain('aria-disabled="true"');
    expect(r).toContain(`aria-label="${invest.customEntries.editFund}"`);
  });
  it("a typed fund that is priced has the pencil on its row too, with no line of its terms, and the collected rows carry none", () => {
    expect(row(fund.id)).toContain(`aria-label="${invest.customEntries.editFund}"`);
    // no line of what was typed under its name: none of its figures' words
    for (const term of fundTerms(fund)) expect(row(fund.id), term.word).not.toContain(term.word);
    const collected = defined(view.providers.find((p) => !p.custom), "view.providers.find((p) => !p.custom) is there");
    expect(row(collected.id)).not.toContain(invest.customEntries.editFund);
  });
});

describe("what the panel checks", () => {
  it("a name is required and not taken", () => {
    expect(missingOf({ ...draftOf(null, PLACE["il-etf"]), name: " " }, checks(true))).toContain("name-empty");
    expect(missingOf({ ...draftOf(fund), number: "1234567" }, { ...checks(true), others: [fund] })).toEqual(["name-taken"]);
  });
  it("a draft opens as it was saved; a foreign fund keeps one charge", () => {
    const f = fundFromDraft(asAnswered({ ...said("abroad"), name: "ח", fixed: 0.1, variable: 5, trustee: 5 }), "custom-fund-x", "index-sp500", t);
    expect(f.variable).toBeNull();
    expect(f.trustee).toBeNull();
  });
});

function memoryStorage() {
  const data = new Map<string, string>();
  return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k), clear: () => data.clear(), key: () => null, get length() { return data.size; } } as unknown as Storage & { data: Map<string, string> };
}

describe("kept on the device and carried in the export file (D44)", () => {
  let storage: Storage & { data: Map<string, string> };
  const site = { version: "t", data: t };
  const json = (x: unknown) => JSON.parse(JSON.stringify(x));
  beforeEach(() => {
    storage = memoryStorage();
    resetStore(storage);
  });

  it("round trip: a fund saved and a typed account waiting to move into a deal, read back, exported, imported, equal; removing restores the document", () => {
    ensureLoaded();
    const empty = json(getSnapshot().state);
    replaceState({ ...getSnapshot().state, customBrokers: [cheap] });
    saveCustomFund(fund);
    flush(true);
    const raw = JSON.parse(defined(storage.data.get(STATE_KEY), "storage.data.get(STATE_KEY) is there"));
    expect(raw.customBrokers).toEqual(json([cheap]));
    expect(raw.customFunds).toEqual(json([fund]));
    resetStore(storage);
    ensureLoaded();
    expect(json(getSnapshot().state.customBrokers)).toEqual(json([cheap]));
    expect(json(getSnapshot().state.customFunds)).toEqual(json([fund]));
    const state = getSnapshot().state;
    expect(exportCounts(state).funds).toBe(1);
    expect(exportCounts(state).accounts).toBe(1);
    expect(isEmptyState(state)).toBe(false);
    const read = readImport(stateFileText(buildStateFile(state, site, new Date("2026-10-31T10:00:00Z"))), BOUNDS);
    if (!read.ok) throw new Error("refused");
    expect(json(read.preview.state.customBrokers)).toEqual(json([cheap]));
    expect(json(read.preview.state.customFunds)).toEqual(json([fund]));
    dropTypedAccounts([cheap.id]);
    removeCustomFund(fund.id);
    expect(json(getSnapshot().state)).toEqual(empty);
    expect(getSnapshot().state.customBrokers).toBeUndefined();
    expect(getSnapshot().state.customFunds).toBeUndefined();
  });

  it("removing a custom index takes its funds with it", () => {
    ensureLoaded();
    const custom = { id: "custom-nikkei", name: "ניקיי", added: t, years: null };
    saveCustomIndex(custom);
    saveCustomFund({ ...fund, indexId: custom.id });
    saveCustomFund(abroad);
    removeCustomIndex(custom.id);
    expect(defined(getSnapshot().state.customFunds, "getSnapshot().state.customFunds is there").map((f) => f.id)).toEqual([abroad.id]);
  });

  it("what fails its check is left out, not a reason to refuse the file", () => {
    const old = { version: 3, goals: [], inputs: {}, holdings: [], uncatalogued: [], imports: [], savedComparisons: [] };
    storage.data.set(STATE_KEY, JSON.stringify(old));
    expect(ensureLoaded().status).toBe("ok");
    expect(getSnapshot().state.customBrokers).toBeUndefined();
    resetStore(storage);
    const bad: unknown[] = [
      5,
      { id: "x" },
      { ...json(cheap), id: "leumi" }, // not an id of an entry: it would stand for a collected house
      { ...json(cheap), id: "custom-broker-a", name: " " },
      { ...json(cheap), id: "custom-broker-b", tradePct: { ...json(cheap.tradePct), value: 500 } },
      { ...json(cheap), id: "custom-broker-c", tradePct: { ...json(cheap.tradePct), value: -1 } },
      { ...json(cheap), id: "custom-broker-d", tradePct: { ...json(cheap.tradePct), state: "sourced" } }, // never a sourced look
      { ...json(cheap), id: "custom-broker-e", tradeMin: { ...json(cheap.tradeMin), unit: "usd" } },
      { ...json(cheap), id: "custom-broker-f", sells: { israeli: false, abroad: false } },
    ];
    storage.data.set(STATE_KEY, JSON.stringify({ ...old, customBrokers: [json(cheap), ...bad, json(cheap)], customFunds: [json(fund), { ...json(fund), id: "custom-fund-a", kind: "other" }, { ...json(fund), id: "custom-fund-b", indexId: "" }] }));
    ensureLoaded();
    expect(defined(getSnapshot().state.customBrokers, "getSnapshot().state.customBrokers is there").map((x) => x.id)).toEqual([cheap.id]);
    expect(defined(getSnapshot().state.customFunds, "getSnapshot().state.customFunds is there").map((x) => x.id)).toEqual([fund.id]);
    expect(validCustomBrokers([json(dear)]).length).toBe(1);
    expect(validCustomFunds([json(abroad)]).length).toBe(1);
  });

  it("a bad base or years leave the entry out, not the file", () => {
    // an account built on a group of Mercantile's, kept three years, with its own minimum (F-101), as the indices page saved one
    const mercantile = defined(bundle.snapshots.find((s) => s.id === "mercantile"), "bundle.snapshots.find((s) => s.id === \"mercantile\") is there");
    const point = defined(startingPointsOf(mercantile).find((p) => p.group), "startingPointsOf(mercantile).find((p) => p.group) is there");
    const top: CustomBroker = { ...typedAccount("custom-broker-top", "החשבון שלי", { tradeMin: 12 }), base: baseOf(mercantile, point), untilYears: 3 };
    expect(validCustomBrokers([json(top)])).toEqual([json(top)]);
    const bad = [
      { ...json(top), id: "custom-broker-a", base: { ...json(top.base), houseId: "Bad Id" } },
      { ...json(top), id: "custom-broker-b", base: { ...json(top.base), group: { ...json(defined(top.base, "top.base is there").group), prices: [] } } },
      { ...json(top), id: "custom-broker-c", untilYears: -1 },
      { ...json(top), id: "custom-broker-d", untilYears: "3" },
      { ...json(top), id: "custom-broker-e", base: { ...json(top.base), group: { ...json(defined(top.base, "top.base is there").group), prices: [{ fee: "trade_israel", price_he: "x", holdings_he: "y", names_fund: false, source: { url: "u", title: "t", quote: "q" }, value: { rate_pct: 1 } }] } } },
    ];
    expect(validCustomBrokers([json(top), ...bad]).map((x) => x.id)).toEqual([top.id]);
  });

  it("an entry saved before accounts were built on a house loads unchanged, with no base; moved, a line left empty is a fee with no price yet (D56)", () => {
    // the six fees as the saved state of 2026-10-31 held them, each figure with the words of its field
    const old = {
      id: "custom-broker-cheap",
      name: "הצעה זולה",
      added: t,
      tradePct: entered(0.05, "pct_of_trade", t, "עמלת קנייה ומכירה, באחוזים"),
      tradeMin: entered(1, "nis_per_trade", t, "עמלה מזערית"),
      custodyPct: entered(0.02, "pct_per_year", t, "דמי משמרת, באחוזים בשנה"),
      custodyMin: null,
      fxPct: entered(0.2, "pct_of_trade", t, "המרת מטבע"),
      monthlyFee: null,
      sells: { israeli: true, abroad: true },
    };
    const loaded = validCustomBrokers([json(old)]);
    expect(loaded).toEqual([old]);
    expect("base" in defined(loaded[0], "loaded[0] is there")).toBe(false);
    const deal = dealOfTypedAccount(defined(loaded[0], "loaded[0] is there"), moveCtx);
    const blank = (kind: string) => deal.fees.filter((f) => f.kind === kind).flatMap((f) => (f.stages ?? []).map((st) => Object.values(st.price).some((x) => typeof x === "object" && x !== null && "blank" in x)));
    expect(blank("custody")).toEqual([true]);
    expect(blank("fixed_period")).toEqual([true]);
    expect(blank("trade")).toEqual([false]);
  });

  it("import add keeps the device's and adds the file's others; replace takes the file's", () => {
    const base: StateV3 = { version: 3, goals: [], inputs: {}, holdings: [], uncatalogued: [], imports: [], savedComparisons: [] };
    const brokers = (x: CustomBroker[]) => ({ ...base, customBrokers: x });
    const merged = applyImport(brokers([cheap]), brokers([{ ...cheap, name: "מהקובץ" }, dear]), "add", t);
    expect(defined(merged.state.customBrokers, "merged.state.customBrokers is there").map((x) => x.name)).toEqual([cheap.name, dear.name]);
    const funds = (x: CustomFund[]) => ({ ...base, customFunds: x });
    expect(defined(applyImport(funds([fund]), funds([abroad]), "add", t).state.customFunds, "applyImport(funds([fund]), funds([abroad]), \"add\", t).state. is there").map((x) => x.id)).toEqual([fund.id, abroad.id]);
    expect(defined(applyImport(brokers([cheap]), brokers([dear]), "replace", t).state.customBrokers, "applyImport(brokers([cheap]), brokers([dear]), \"replace\", t) is there").map((x) => x.id)).toEqual([dear.id]);
  });
});

