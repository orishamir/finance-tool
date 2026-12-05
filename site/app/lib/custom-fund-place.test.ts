// A fund the person types (D44): where they buy it and where it is registered make its kind, exchange and currency (F-65); a fund bought in
// euros runs in euros (F-84, F-109); and what they say of an index they added, where its companies are and its dividend yield, feeds F-107
// and says what is not counted. The expected answers are the panel's table as the method states it, the ECB's own rate (data/series/ecb-fx.json), TXF-16's
// rate from the rule base and F-107's formula; none is copied from what the code printed.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { FundRecord } from "@finance-tool/schema";
import { countriesAt, customFundGaps, draftWithPlace, isIncomplete, recordOfFund, taxesInFeeAt, validCustomFunds, withCustomEntries, type BuyAt, type CustomFund, type CountryAnswer, type FundDraft, type FundTracking, missingOf, fundOfAnswers } from "./custom-entries";
import type { CustomIndex } from "./invest";
import { buildInvest, dollarBound, fundWayAt, indexById, indexSeenBy, kindOf, optionOfFund, pairCosts, pairValueFigure, refOfCustom, rulesRate, type FundWay, type IndexRef, type WayPrice, allFunds } from "./invest";
import { dividendTaxLabel as dividendTaxLabelOn, fundLabels as fundLabelsOn, hedgedIntoLabel, labelDefs, listingLabel, type NetReadingWhy } from "./labels";
import { invest as copy, numbers } from "../copy";
import { reasonText } from "../components/invest/parts";
import { panelStateOf, statusWords } from "../components/invest/custom-entries";
import { labelsOf, steadyOf } from "../components/invest/pair";
import { PairLists } from "../components/invest/lists";
import { LabelSheetHost, NeedList } from "../components/kit";
import { ProvenanceProvider } from "../components/provenance";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { buildIndicesBundle } from "./providers.server";
import type { WorkbenchInputs } from "./providers";
import { addedIndex, asAnswered, withCent, fundFromDraft, draftOf, indexYearsOf, INDEX_GROSS, yearsLagging } from "./typed-fund-fixtures";
import { isAddedIndexId } from "./index-years";
import { entered, sheetFlags, type SiteValue } from "./value";
import { crossesWith } from "./pair-pick";

/** Why a typed fund has no price (`customFundGaps`), under the option its record falls in with no index read (`optionOfFund`). */
const gapsOf = (f: CustomFund) => {
  const r = recordOfFund(f, "USD");
  return customFundGaps(r, optionOfFund(r, undefined));
};

const bundle = buildIndicesBundle();
/** The bundle with F-107 (b)'s rates as the method prints them (`withMethodRates`): what a case that rests on one cell's rate runs on. */
/** The labels as the page reads them for a typed fund. */
const dividendTaxLabel = (rec: FundRecord, index: IndexRef) => dividendTaxLabelOn(rec, index, rulesRate(bundle));
const fundLabels = (rec: FundRecord, index: IndexRef, option: Parameters<typeof fundLabelsOn>[2]) => fundLabelsOn(rec, index, option, rulesRate(bundle), bundle.rules);
const t = bundle.today;
/** A fund's number a save takes: a Tel Aviv security number, which rules out no answer the tests give (fund-number.ts `buyChoices`). */
const NUMBER = "1234567";
/** What a save checks a draft against on a collected foreign index: no other fund, a new one's id, the hedge asked. */
const checks = { others: [], id: "custom-fund-new", on: { kind: "answers" as const }, asksHedge: true, today: t };
const plan: WorkbenchInputs = {
  amountNow: 20_000, monthly: 1_000, years: 15, grossReturn: 0.06, inflation: 0.02, age: null, income: null,
  values: { amount: entered(20_000, "nis", t), monthly: entered(1_000, "nis_per_month", t), years: entered(15, "years", t), returnV: entered(6, "pct_per_year", t), inflation: entered(2, "pct_per_year", t) },
};
const SP = "index-sp500";

function must<T>(v: T | null | undefined, what: string): T {
  if (v === null || v === undefined) throw new Error(`missing: ${what}`);
  return v;
}

/** An accumulating unhedged fund holding its index's shares, with its yearly fee typed and, bought on an exchange, a unit price (`withCent`), bought and registered as the two answers say. */
/** On an index the person added (`addedIndex`, whose years are `INDEX_GROSS`), the fund is measured by its years, each 0.2 points behind the index's. */
const fundAt = (buyAt: BuyAt, country: CountryAnswer, more: Partial<FundDraft> = {}, indexId = SP, id = `custom-fund-${buyAt}-${country.toLowerCase()}`): CustomFund => {
  const d = asAnswered(withCent({ ...draftOf(null, { buyAt, country }), buyAt, name: id, fixed: 0.07, variable: 0, trustee: 0, payout: "accumulating", tracking: "physical", hedged: false, ...more }));
  if (!isAddedIndexId(indexId)) return fundFromDraft(d, id, indexId, t);
  const years = indexYearsOf(t, INDEX_GROSS);
  return fundFromDraft({ ...d, years: yearsLagging(years, 0.2) }, id, indexId, t, null, years);
};


/** A saved fund as a save before `measure` wrote it: its answers on a collected index flat on the entry, which `validCustomFunds` still reads. */
function flatSaved(f: CustomFund): Record<string, unknown> {
  const { measure, ...rest } = JSON.parse(JSON.stringify(f)) as Record<string, unknown> & { measure: Record<string, unknown> };
  const { kind: _kind, ...answers } = measure;
  return { ...rest, ...answers };
}

const priced = (w: FundWay) => Object.entries(w.byHouse).flatMap(([h, at]) => ("valueN" in at ? [[h, at as WayPrice] as const] : []));

describe("where the person buys a fund and where it is registered make its kind, exchange and currency (F-65)", () => {
  it("each answer gives the kind, the exchange and the currency the method names", () => {
    const cases: [BuyAt, CountryAnswer, string, string | undefined, string | null][] = [
      ["manager", "IL", "il-tracking", undefined, "ILS"],
      ["tase", "IL", "il-etf", undefined, "ILS"],
      ["tase", "IE", "tase-foreign", undefined, "ILS"],
      ["us-usd", "US", "abroad", "us", "USD"],
      ["europe-eur", "IE", "abroad", "europe", "EUR"],
      ["europe-usd", "IE", "abroad", "europe", "USD"],
    ];
    for (const [buyAt, country, kind, exchange, tradesIn] of cases) {
      const f = fundAt(buyAt, country);
      expect([buyAt, country, f.kind, f.exchange, f.tradesIn]).toEqual([buyAt, country, kind, exchange, tradesIn]);
    }
  });

  it("a fund bought abroad is in the currency it is bought in; one in Tel Aviv stands in by its index's", () => {
    expect(recordOfFund(fundAt("europe-eur", "IE"), "USD").currency).toBe("EUR");
    expect(recordOfFund(fundAt("us-usd", "US"), "EUR").currency).toBe("USD");
    expect(recordOfFund(fundAt("tase", "IE"), "EUR").currency).toBe("EUR");
    expect(recordOfFund(fundAt("manager", "IL"), "USD").currency).toBe("NIS");
  });

  it("Israel is closed abroad, and the only country from the manager; a closed country gives way as the answer changes", () => {
    for (const at of ["us-usd", "europe-eur", "europe-usd"] as const) expect(countriesAt(at)).not.toContain("IL");
    expect(countriesAt("manager")).toEqual(["IL"]);
    expect(countriesAt("tase")).toEqual(expect.arrayContaining(["IL", "IE", "US", "other"]));
    // abroad, another country is an answer of its own: a fund registered where no rule reads
    for (const at of ["us-usd", "europe-eur", "europe-usd"] as const) expect(countriesAt(at)).toContain("other");
    const inTase = { ...draftOf(null, { buyAt: "tase", country: "IL" }), name: "x" };
    expect(draftWithPlace(inTase, { buyAt: "europe-eur", country: "IL" }).country).toBeNull();
    expect(draftWithPlace(inTase, { buyAt: "manager", country: null }).country).toBe("IL");
    expect(draftWithPlace({ ...inTase, country: "IE" }, { buyAt: "us-usd", country: "IE" }).country).toBe("IE");
    expect(draftWithPlace({ ...inTase, country: "other" }, { buyAt: "us-usd", country: "other" }).country).toBe("other");
  });

  it("a fund is not saved before its five answers, and each one missing holds it on its own", () => {
    expect(missingOf({ ...draftOf(null), number: NUMBER, name: "א", hedged: false }, checks)).toEqual(["place-none", "country-none", "fee-none", "payout-none", "tracking-none"]);
    const all = { ...draftOf(null, { buyAt: "europe-eur", country: "IE" }), number: NUMBER, name: "א", hedged: false, fixed: 0.07, payout: "accumulating" as const, tracking: "physical" as const };
    expect(missingOf(all, checks)).toEqual([]);
    expect(missingOf({ ...all, buyAt: null }, checks)).toEqual(["place-none"]);
    expect(missingOf({ ...all, country: null }, checks)).toEqual(["country-none"]);
    expect(missingOf({ ...all, fixed: null }, checks)).toEqual(["fee-none"]);
    expect(missingOf({ ...all, payout: null }, checks)).toEqual(["payout-none"]);
    expect(missingOf({ ...all, tracking: null }, checks)).toEqual(["tracking-none"]);
    // an Israeli fund's yearly cost is its three fees: one left empty holds it
    const israeli = { ...all, ...draftWithPlace(all, { buyAt: "tase", country: "IL" }), variable: 0, trustee: 0 };
    expect(missingOf(israeli, checks)).toEqual([]);
    expect(missingOf({ ...israeli, trustee: null }, checks)).toEqual(["fee-none"]);
  });

  it("every reason a typed fund has no price is listed, not only the first", () => {
    const f = fundAt("europe-eur", "other", { payout: "distributing", hedged: true });
    expect(gapsOf(f)).toEqual(["no-hedge-entered", "domicile-unknown", "need-yield"]);
    expect(gapsOf(fundAt("europe-eur", "IE"))).toEqual([]);
  });
});

describe("a fund bought in euros runs in euros (F-65, F-84, F-109)", () => {
  const eur = fundAt("europe-eur", "IE", { unitPrice: { value: 100, unit: "eur" } }, SP, "custom-fund-in-eur");
  const usd = fundAt("europe-usd", "IE", { unitPrice: { value: 100, unit: "usd" } }, SP, "custom-fund-in-usd");
  const b = withCustomEntries(bundle, [eur, usd], []);
  const sp = must(indexById(b, SP), "S&P 500");
  const wayEur = must(fundWayAt({ bundle: b, index: sp, plan, fundId: eur.id }), "the euro fund");
  const wayUsd = must(fundWayAt({ bundle: b, index: sp, plan, fundId: usd.id }), "the dollar fund");

  it("its unit price is typed and kept in euros, and the houses buy it in whole units", () => {
    expect(eur.unitPrice).toMatchObject({ value: 100, unit: "eur", state: "entered" });
    expect(must(validCustomFunds([JSON.parse(JSON.stringify(eur))])[0], "read back")).toEqual(eur);
    expect(priced(wayEur).some(([, at]) => at.units !== null)).toBe(true);
  });

  it("it is priced where the same fund in dollars on the same exchange is, and its conversion is at the ECB's shekels per euro", () => {
    expect(priced(wayEur).map(([h]) => h)).toEqual(priced(wayUsd).map(([h]) => h));
    // F-84: S_EUR = E_ILS, the ECB's shekels per euro on the reference day
    const ecb = JSON.parse(readFileSync(join(import.meta.dirname, "../../../data/series/ecb-fx.json"), "utf8")) as { observations: { key: string; value: number; date: string }[] };
    const ils = ecb.observations.filter((o) => o.key === "ILS").sort((x, y) => x.date.localeCompare(y.date)).at(-1);
    const [house] = must(priced(wayEur)[0], "a house that prices it");
    const costs = must(pairCosts({ bundle: b, index: sp, plan, fundId: eur.id, providerId: house }), "the pair's costs");
    const inputs = costs.left.computed_from?.inputs as Record<string, SiteValue>;
    expect(inputs[copy.pair.rateInput("EUR")]?.value).toBeCloseTo(must(ils, "the ECB's shekel").value, 4);
    expect(inputs[copy.pair.rateInput("USD")]).toBeUndefined();
  });

  it("on an index in dollars it is a fund in another currency than its index, as a collected one is, and moves with the dollar", () => {
    expect(wayEur.otherCurrency).toEqual({ kind: "follows-index", currency: "EUR", index: "USD" });
    expect(wayUsd.otherCurrency).toBeNull();
  });

  it("on an index the person added, whose currency is not known, it moves with the euro, and its label names it", () => {
    const custom: CustomIndex = addedIndex("custom-europe", "MSCI Europe", t);
    const f = fundAt("europe-eur", "IE", {}, custom.id, "custom-fund-europe");
    const bc = withCustomEntries(bundle, [f], [custom]);
    const index = refOfCustom(custom);
    const w = must(fundWayAt({ bundle: bc, index, plan, fundId: f.id }), "the fund on its index");
    expect(w.otherCurrency).toBeNull();
    expect(priced(w).length).toBeGreaterThan(0);
    const rec = must(bc.funds.at(-1), "the record");
    const currency = fundLabels(rec, indexSeenBy(index, rec, bc), "abroad").find((l) => l.family === "currency");
    // what the person said is the currency they buy in, not the index's (ETF-28): the label says so, never that the index is in it
    expect(currency?.id).toBe("currency-bought");
    expect(currency?.text).toContain(copy.currencies.EUR);
    expect(currency?.explain).not.toContain("כי המדד מחושב בו");
    expect(currency?.explain).toContain("זו קריאה של האתר");
  });
});



describe("a saved entry that is not the shape the panel saves never breaks the page", () => {
  const base = fundAt("us-usd", "IE");
  const json = flatSaved(base);

  it("a fund whose place is not one of the panel's answers is left out, and the others load", () => {
    const { tradesIn: _t, ...noCurrency } = json;
    const back = validCustomFunds([noCurrency, { ...json, id: "custom-fund-eur-on-us", tradesIn: "EUR" }, { ...json, id: "custom-fund-kept" }]);
    expect(back.map((f) => f.id)).toEqual(["custom-fund-kept"]);
  });

  it("a fund saved as following its index in a mix of ways, one of the panel's answers, loads; one saved with a way that is no answer is left out", () => {
    expect(validCustomFunds([{ ...json, id: "custom-fund-mixed", tracking: "mixed" }, { ...json, id: "custom-fund-blend", tracking: "blend" }, { ...json, id: "custom-fund-kept", tracking: "swap" }]).map((f) => f.id)).toEqual(["custom-fund-mixed", "custom-fund-kept"]);
  });


});


// A fund saved before a save asked for its five answers may lack any of them, or hold an answer the form no longer offers: "not sure" of its
// country, in Tel Aviv or abroad, or bought abroad, not sure where. Each shape below is one the form saved then; each loads as an incomplete
// fund that asks for what it lacks, with what it has kept and nothing guessed, and none is priced.
describe("a fund saved without one of its five answers loads as incomplete, asks for it, and is never priced", () => {
  const abroadJson = flatSaved(fundAt("us-usd", "IE"));
  const israeliJson = flatSaved(fundAt("tase", "IL", {}, SP, "custom-fund-old-israeli"));
  const SHAPES: [string, Record<string, unknown>, Partial<Record<keyof FundDraft, unknown>>, string][] = [
    ["its payout not said", { ...abroadJson, id: "custom-fund-old-payout", payout: null }, { buyAt: "us-usd", country: "IE", payout: null }, "payout-none"],
    ["its way of following the index not said", { ...abroadJson, id: "custom-fund-old-tracking", tracking: null }, { buyAt: "us-usd", country: "IE", tracking: null }, "tracking-none"],
    ["its yearly fee not entered", { ...abroadJson, id: "custom-fund-old-fee", fixed: null }, { buyAt: "us-usd", country: "IE", fixed: null }, "fee-none"],
    ["an Israeli fund with one of its three fees not entered", { ...israeliJson, variable: null }, { buyAt: "tase", country: "IL", variable: null }, "fee-none"],
    ["in Tel Aviv, \"not sure\" of its country", { ...abroadJson, id: "custom-fund-old-tase-unsure", kind: "tase-unknown", country: "unsure", exchange: undefined, tradesIn: "ILS", unitPrice: undefined }, { buyAt: "tase", country: null }, "country-none"],
    ["bought abroad, \"not sure\" of its country", { ...abroadJson, id: "custom-fund-old-abroad-unsure", country: "unsure" }, { buyAt: "us-usd", country: null }, "country-none"],
    ["bought abroad, not sure where", { ...abroadJson, id: "custom-fund-old-abroad", exchange: undefined, tradesIn: null }, { buyAt: null, country: "IE" }, "place-none"],
  ];

  for (const [shape, saved, lacks, error] of SHAPES) {
    it(`${shape}: kept, as an incomplete fund whose draft asks for it, read back as it is, and with no price`, () => {
      const [read] = validCustomFunds([saved]);
      const f = must(read, "the fund, kept");
      expect(isIncomplete(f)).toBe(true);
      const draft = draftOf(f);
      expect(draft).toMatchObject({ name: saved.name, ...lacks });
      expect(fundOfAnswers(draft, { id: f.id, indexId: f.indexId, on: { kind: "answers" }, today: t, before: null })).toBeNull();
      expect(missingOf({ ...draft, number: NUMBER }, { ...checks, id: f.id })).toEqual([error]);
      // as the state writes it back and reads it again
      expect(validCustomFunds([JSON.parse(JSON.stringify(f))])).toEqual([f]);
      // never priced: the page's funds hold no record of it
      expect(withCustomEntries(bundle, [f], []).funds.some((r) => r.id === f.id)).toBe(false);
    });
  }

  it("given what it lacks, it saves as a fund like any other, and is priced", () => {
    const [read] = validCustomFunds([{ ...abroadJson, id: "custom-fund-old-payout", payout: null }]);
    const draft = { ...draftOf(must(read, "the fund")), payout: "accumulating" as const };
    const f = fundFromDraft(asAnswered(draft), "custom-fund-old-payout", SP, t, read ?? null);
    expect(isIncomplete(f)).toBe(false);
    const b = withCustomEntries(bundle, [f], []);
    expect(priced(must(fundWayAt({ bundle: b, index: must(indexById(b, SP), "S&P 500"), plan, fundId: f.id }), "its way")).length).toBeGreaterThan(0);
  });

  it("on an Israeli index, whose panel offers Israel as the only country, an incomplete fund's draft opens with it, so the fund can be completed", () => {
    const TA35 = "index-ta35";
    const onTa35 = (id: string, more: Record<string, unknown>) => ({ ...israeliJson, id, indexId: TA35, ...more });
    for (const [shape, saved, buyAt] of [
      ["in Tel Aviv, \"not sure\" of its country", onTa35("custom-fund-ta35-unsure", { kind: "tase-unknown", country: "unsure", exchange: undefined, tradesIn: "ILS", unitPrice: undefined }), "tase"],
      ["in Tel Aviv, of another country", onTa35("custom-fund-ta35-lu", { incomplete: true, buyAt: "tase", country: "LU", payout: null }), "tase"],
      ["bought abroad, not sure where", onTa35("custom-fund-ta35-abroad", { kind: "abroad", country: "unsure", exchange: undefined, tradesIn: null, unitPrice: undefined }), null],
    ] as const) {
      const [read] = validCustomFunds([saved]);
      const f = must(read, shape);
      expect(isIncomplete(f), shape).toBe(true);
      const draft = draftOf(f, undefined, true);
      expect(draft, shape).toMatchObject({ buyAt, country: "IL" });
      expect(missingOf(draft, { ...checks, id: f.id }), shape).not.toContain("country-none");
    }
  });
});


describe("wherever a typed fund may bear dividend tax inside it that the run does not count, its label and checklist say so (D56, F-107, TXF-53 to TXF-57)", () => {
  const ref = (id: string) => must(indexById(bundle, id), id);
  const labelOn = (f: CustomFund, index = ref(SP)) => dividendTaxLabel(must(withCustomEntries(bundle, [f], []).funds.at(-1), "the record"), index);
  const tracked = (buyAt: BuyAt, country: CountryAnswer, tracking: FundTracking, indexId = SP) => fundAt(buyAt, country, { tracking }, indexId, `custom-fund-${buyAt}-${country}-${tracking}`.toLowerCase());

  it("an Irish fund that follows the S&P 500 through futures or a mix runs at the cautious end of two, as a collected one; one on a swap at the net index's deduction on the site's reading (F-107, F-133 (a))", () => {
    for (const tracking of ["futures", "mixed"] as const) expect(labelOn(tracked("europe-usd", "IE", tracking)), String(tracking)).toBe("tax-fund-dividend-range");
    // the reading says the person did not say the index's version, where a collected fund's says no document names it
    expect(labelOn(tracked("europe-usd", "IE", "swap"))).toBe("tax-fund-dividend-net-reading");
  });

  it("a fund of another country, holding the shares, runs at the cautious end of the countries it may be registered in, bought abroad or in Tel Aviv (F-107)", () => {
    expect(labelOn(tracked("europe-usd", "other", "physical"))).toBe("tax-fund-dividend-range");
    expect(labelOn(tracked("tase", "other", "physical"))).toBe("tax-fund-dividend-range");
    // what a futures fund's price deducts is the index's, whatever its country, and no rule says it: the cautious end of two, the net index's
    // deduction, for a futures fund as for a collected one (F-107, F-133)
    expect(labelOn(tracked("europe-usd", "other", "futures"))).toBe("tax-fund-dividend-range");
  });

  it("a US fund that pays out its income bears none on US companies, and may on any other's (TXF-56)", () => {
    const paying = (indexId = SP, tracking: FundTracking = "physical") => fundAt("us-usd", "US", { tracking, payout: "distributing" }, indexId, `custom-fund-us-paying-${indexId}`);
    expect(labelOn(paying())).toBeNull();
    expect(labelOn(paying("index-msci-world"), ref("index-msci-world"))).toBe("tax-fund-dividend-us-fund");
  });

  it("a US fund that keeps its income bears US tax inside on what it keeps (TXF-50): not counted", () => {
    expect(labelOn(tracked("us-usd", "US", "physical"))).toBe("tax-fund-dividend-us-keeps");
    expect(labelOn(tracked("us-usd", "US", "swap"))).toBe("tax-fund-dividend-us-keeps");
  });

  it("an Irish fund holding the shares of MSCI World: F-107 counts the US part, and the label says the rest is not (TXF-54)", () => {
    const world = ref("index-msci-world");
    const f = tracked("europe-usd", "IE", "physical", world.id);
    expect(labelOn(f, world)).toBe("tax-fund-dividend-part");
    const b = withCustomEntries(bundle, [f], []);
    const [, at] = must(priced(must(fundWayAt({ bundle: b, index: world, plan, fundId: f.id }), f.id))[0], "a priced house");
    const inputs = must(at.value.computed_from, "the figure's working").inputs as Record<string, SiteValue>;
    expect(inputs[copy.pair.fundInputs.insideTax]?.computed_from?.formula).toBe("F-107");
    // the US part at the one reading a collected Irish fund runs on (F-107 (b)): no doubt of two ends
    expect(inputs[copy.pair.fundInputs.insideTax]?.doubt).toBeUndefined();
  });

  it("an Israeli fund on the S&P 500 is counted where it holds the shares, at the cautious end of two on futures, and on a swap at the net index's deduction on the site's reading (F-107, F-133 (a)); on an index of Israeli companies, which may hold foreign shares (ETF-44), it is not counted (TXF-57)", () => {
    expect(labelOn(tracked("tase", "IL", "futures"))).toBe("tax-fund-dividend-range");
    expect(labelOn(tracked("manager", "IL", "physical"))).toBe("tax-fund-dividend");
    expect(labelOn(tracked("tase", "IL", "swap"))).toBe("tax-fund-dividend-net-reading");
    expect(labelOn(tracked("manager", "IL", "physical", "index-ta35"), ref("index-ta35"))).toBe("tax-fund-dividend-il-fund");
  });

  it("each label not counted is an open tax label that names what it leaves out, says in words that it is not counted, and states no rate", () => {
    const ids = ["tax-fund-dividend-swap", "tax-fund-dividend-us-keeps", "tax-fund-dividend-us-fund", "tax-fund-dividend-il-fund", "tax-fund-dividend-left-out"] as const;
    for (const id of ids) {
      expect(labelDefs[id].tone).toBe("open");
      expect(copy.labels[id].explain).toContain("לא כולל");
      expect(copy.labels[id].explain).not.toMatch(/\d+(\.\d+)?%/);
    }
    // each says a different thing, so in different words (one chip text, one meaning)
    expect(new Set(ids.map((id) => copy.labels[id].text)).size).toBe(ids.length);
    // the checklist's note under a swap's tax says which way leaving it out moves the cost
    expect(copy.customEntries.needs.dividendTax["tax-fund-dividend-swap"]).toContain("העלות של הקרן יכולה להיות גבוהה ממה שמוצג");
  });


});


/** The checklist's note under a swap fund's tax read at its net index, by why the site reads it (`NetReadingWhy`). */
const readingNote = (why: NetReadingWhy): string => {
  return copy.customEntries.needs.dividendTaxReading[why];
};

describe("the panel's checklist: an answer not given is never done (D56)", () => {
  const answeredAt = (buyAt: BuyAt, country: CountryAnswer, more: Partial<FundDraft> = {}): FundDraft => withCent({ ...draftOf(null, { buyAt, country }), name: "קרן", fixed: 0.07, variable: 0, trustee: 0, payout: "accumulating", tracking: "physical", hedged: false, ...more });
  const stateOf = (d: FundDraft, index = must(indexById(bundle, SP), "S&P 500")) => panelStateOf(d, index, t, bundle);
  const itemOf = (d: FundDraft, id: string) => stateOf(d).needs.find((x) => x.id === id);

  it("an Irish fund on futures on the S&P 500 is counted at the cautious end of two, and one on a swap on the site's reading of the net index's deduction (F-107, F-133 (a))", () => {
    const w = copy.customEntries.needs.dividendTax;
    expect(itemOf(answeredAt("europe-usd", "IE", { tracking: "futures" }), "dividendTax")).toMatchObject({ state: "range", note: w["tax-fund-dividend-range"] });
    expect(itemOf(answeredAt("europe-usd", "IE", { tracking: "swap" }), "dividendTax")).toMatchObject({ state: "stand-in", note: readingNote("not-said") });
    // said gross, the note says the answer and why the reading stands (F-133 (a))
    expect(itemOf(answeredAt("europe-usd", "IE", { tracking: "swap", indexVersion: "gross" }), "dividendTax")).toMatchObject({ state: "stand-in", note: readingNote("said-gross") });
    expect(readingNote("said-gross")).not.toBe(readingNote("not-said"));
    // counted at its cautious end: the price leaves nothing of it out
    expect(stateOf(answeredAt("europe-usd", "IE", { tracking: "futures" })).without).not.toContain(copy.customEntries.needs.without.dividendTax);
  });

  it("an Irish fund on a swap on MSCI World is counted on the site's reading of its net index, and its item says so under it (F-133 (a))", () => {
    const world = must(indexById(bundle, "index-msci-world"), "MSCI World");
    const s = stateOf(answeredAt("europe-usd", "IE", { tracking: "swap" }), world);
    const item = must(s.needs.find((x) => x.id === "dividendTax"), "the dividend tax item");
    expect(item).toMatchObject({ state: "stand-in", note: readingNote("not-said") });
    // a state whose note shows: the list says the note under every item that is not done
    const html = renderToString(createElement(NeedList, { items: [item] }));
    expect(html).toContain(readingNote("not-said"));
    // the reading counts the tax: the price leaves none of it out
    expect(s.without).not.toContain(copy.customEntries.needs.without.dividendTax);
  });

  it("a US fund that keeps its income, and an Irish one holding MSCI World's shares, are priced without what is not counted", () => {
    const w = copy.customEntries.needs.dividendTax;
    expect(itemOf(answeredAt("us-usd", "US", { tracking: "physical" }), "dividendTax")).toMatchObject({ state: "left-out", note: w["tax-fund-dividend-us-keeps"] });
    const world = must(indexById(bundle, "index-msci-world"), "MSCI World");
    expect(stateOf(answeredAt("europe-usd", "IE", { tracking: "physical" }), world).needs.find((x) => x.id === "dividendTax")).toMatchObject({ state: "left-out", note: w["tax-fund-dividend-part"] });
  });

  it("before the hedge is answered, the labels under the checklist say nothing of the currency, the one it is bought in among it", () => {
    const added: CustomIndex = addedIndex("custom-nikkei", "ניקיי", t);
    const draft = { ...answeredAt("europe-eur", "IE", { years: yearsLagging(must(added.years, "its years"), 0.2), yearsCurrency: "EUR", launched: "2000" }), hedged: null };
    const ids = panelStateOf(draft, refOfCustom(added), t, bundle).labels.map((x) => x.label.id);
    expect(ids).not.toContain("currency-bought");
    expect(panelStateOf({ ...draft, hedged: false }, refOfCustom(added), t, bundle).labels.map((x) => x.label.id)).toContain("currency-bought");
  });



  it("the gap to the index, when not entered, is named as not counted and the status names it; the spread, which no fund counts, is not in the list (the funds list says it once)", () => {
    const w = copy.customEntries.needs;
    const onExchange = stateOf(answeredAt("us-usd", "US", { tracking: "swap", payout: "distributing", yield: 1.2, perYear: 4 }));
    expect(onExchange.needs.find((x) => x.id === "gap")).toMatchObject({ state: "left-out", note: w.gapNotEntered });
    expect(onExchange.needs.find((x) => (x.id as string) === "spread")).toBeUndefined();
    expect(onExchange.status).toBe("left-out");
    expect(onExchange.without).toEqual([w.without.gap]);
    // bought from its manager, a fund trades on no exchange (A-08): no spread, but the gap still
    const fromManager = stateOf(answeredAt("manager", "IL", { tracking: "physical" }));
    expect(fromManager.needs.find((x) => (x.id as string) === "spread")).toBeUndefined();
    expect(fromManager.needs.find((x) => x.id === "gap")?.state).toBe("left-out");
    // a hedged fund's gap is missing: no price without it (F-92 (c))
    expect(stateOf(answeredAt("us-usd", "US", { hedged: true })).needs.find((x) => x.id === "gap")).toMatchObject({ state: "missing", note: w.gap });
  });

  it("a gap entered with its index's version not said stands in where the net reading charges more than the gross one, and is done where the two charge alike (F-92 (d))", () => {
    const w = copy.customEntries.needs;
    const unsure = answeredAt("europe-usd", "IE", { tracking: "physical", indexVersion: "unsure", gap: -0.5 });
    expect(itemOf(unsure, "gap")).toMatchObject({ state: "stand-in", note: w.gapVersion });
    expect(itemOf({ ...unsure, indexVersion: "net" }, "gap")).toMatchObject({ state: "done" });
    // the NASDAQ-100's record holds no part whose yield the site has, and the TA-125 no net deduction: A-07 is the same at either version
    for (const id of ["index-nasdaq100", "index-ta125"]) {
      const gap = stateOf(unsure, must(indexById(bundle, id), id)).needs.find((x) => x.id === "gap");
      expect(gap, id).toMatchObject({ state: "done" });
      expect(gap?.note, id).toBeUndefined();
    }
  });

  it("an Irish fund holding MSCI World's shares is priced without part of the dividend tax, and the status says only part", () => {
    const s = stateOf(answeredAt("europe-usd", "IE", { tracking: "physical" }), must(indexById(bundle, "index-msci-world"), "MSCI World"));
    expect(s.without).toContain(copy.customEntries.needs.without.dividendTaxPart);
    expect(s.without).not.toContain(copy.customEntries.needs.without.dividendTax);
  });

  it("a Luxembourg fund, which pays out or not, has the checklist of its Irish twin and no item, status or phone bar of its subscription tax, which its yearly fee holds; the fee's hint says so, resting on TXF-65", () => {
    for (const more of [{}, { payout: "distributing" as const, yield: 1.2, perYear: 4 as const }]) {
      const lu = stateOf(answeredAt("europe-usd", "LU", { tracking: "physical", ...more }));
      const ie = stateOf(answeredAt("europe-usd", "IE", { tracking: "physical", ...more }));
      expect(lu.needs.map((x) => x.id)).toEqual(ie.needs.map((x) => x.id));
      expect(lu.needs.find((x) => x.id === "country")?.state).toBe("done");
      expect(lu.status).toBe("left-out");
      // what is left out is only what was not entered: the gap to the index
      expect(lu.without).toEqual([copy.customEntries.needs.without.gap]);
      expect(statusWords(lu.status, lu.without, lu.needs).short).toBe(copy.customEntries.statusShort.notEntered);
    }
    expect(taxesInFeeAt("LU")).toEqual([{ tax: "subscription-tax", rule: "TXF-65" }]);
    for (const other of ["IE", "US", "IL", "other"] as const) expect(taxesInFeeAt(other), other).toEqual([]);
  });

  it("a country not given is missing wherever the fund is bought, and done once given", () => {
    for (const at of ["tase", "us-usd", "europe-eur"] as const) expect(itemOf({ ...answeredAt(at, "IE"), country: null }, "country")?.state, at).toBe("missing");
    expect(itemOf(answeredAt("tase", "other", { tracking: "swap" }), "country")?.state).toBe("done");
    expect(itemOf(answeredAt("us-usd", "other", { tracking: "swap" }), "country")?.state).toBe("done");
  });
});

describe("a fund in euros on an index in dollars says so, and moves with the dollar like any fund on the index (F-65, F-94)", () => {
  const eur = fundAt("europe-eur", "IE", { tracking: "swap" }, SP, "custom-fund-eur-swap");
  const usd = fundAt("europe-usd", "IE", { tracking: "swap" }, SP, "custom-fund-usd-swap");
  const b = withCustomEntries(bundle, [eur, usd], []);
  const view = buildInvest({ bundle: b, index: must(indexById(b, SP), "S&P 500"), plan });
  const way = (id: string) => must(allFunds(view).find((f) => f.rec.id === id), id);

  it("the label says it is bought in euros and moves with the dollar, that its price can differ a little, and that its tax is the figure that leaves less (method §13), not a reading", () => {
    const { text, explain } = listingLabel("currency-follows-index", "EUR", "USD", true);
    expect(text).toContain(copy.currencies.EUR);
    expect(explain).toContain("הקרן נקנית באירו");
    expect(explain).toContain(`זז עם שער ה${copy.currencies.USD} מול השקל`);
    expect(explain).toContain("שונה מעט");
    expect(explain).toContain("לפי הדרך שמשאירה לכם פחות");
    expect(explain).not.toContain("קריאה של האתר");
  });

  it("the line's price near the unit's value is the site's assumption for every fund, with what ETF-129 says of a UCITS beside it where the fund may be one, never as a promise about its line; Xetra's rule (ETF-130) is no premise of the label", () => {
    const ucits = listingLabel("currency-follows-index", "EUR", "USD", true);
    const other = listingLabel("currency-follows-index", "EUR", "USD", false);
    expect(ucits.rests.rules).toContain("ETF-129");
    expect(ucits.explain).toContain("האתר מניח");
    expect(ucits.explain).toContain("עושה שוק");
    // what ETF-129 says and no more: one class at least, on a regulated market or a multilateral trading facility, said after the site's
    // assumptions and what follows from them, never as their ground
    expect(ucits.explain).toContain("סדרה אחת לפחות");
    expect(ucits.explain).toContain("בבורסה או במערכת מסחר רב־צדדית");
    expect(ucits.explain).toContain("לא מחייבים זאת בכל מקום שבו היא נקנית");
    expect(ucits.explain.indexOf("עושה שוק")).toBeGreaterThan(ucits.explain.indexOf("לכן בשקלים"));
    const own = listingLabel("currency-own", "EUR", "ILS", true).explain;
    expect(own).toContain("בבורסה או במערכת מסחר רב־צדדית");
    expect(own.indexOf("עושה שוק")).toBeGreaterThan(own.indexOf("לכן בשקלים"));
    expect(other.rests.rules).not.toContain("ETF-129");
    expect(other.explain).not.toContain("עושה שוק");
    expect(other.explain).toContain("האתר מניח");
    for (const l of [ucits, other, listingLabel("currency-own", "EUR", "ILS", true), listingLabel("currency-own", "EUR", "ILS", false)]) expect(l.rests.rules).not.toContain("ETF-130");
    expect(listingLabel("currency-own", "EUR", "ILS", false).explain).toContain("האתר מניח");
    // the euro fund on the S&P 500 is registered in Ireland, a UCITS
    const rests = must(labelsOf(view, way(eur.id), b).find((l) => l.id === "currency-follows-index"), "its label").rests;
    expect("rules" in rests ? rests.rules : []).toContain("ETF-129");
  });

  it("its figure at the dollar's upper bound lists the dollar at the bound and the euro held still, and its doubt says the euro holds still while the dollar moves (F-94)", () => {
    const sp = must(indexById(b, SP), "S&P 500");
    const house = must(Object.keys(way(eur.id).byHouse).find((h) => "valueN" in (way(eur.id).byHouse[h] ?? {})), "a house that prices it");
    const bound = must(dollarBound(b, "hi"), "P-02's upper bound");
    const at = (fundId: string) => must(pairValueFigure({ bundle: b, index: sp, plan, fundId, providerId: house, fxChange: bound.value as number, about: fundId, dollarChange: bound }), fundId);
    const inputs = at(eur.id).computed_from?.inputs as Record<string, SiteValue>;
    expect(inputs[copy.kinds.dollarChangeInput]).toBe(bound);
    const held = inputs[copy.kinds.heldStillInput(must(copy.currencies.EUR, "the euro's word"))];
    expect(held?.value).toBe(0);
    expect(at(eur.id).doubt).toContain("לא זז מול השקל, בזמן ששער המטבע של המדד זז");
    // the dollar twin is bought in its index's currency: nothing is held still beside the bound
    const twin = at(usd.id).computed_from?.inputs as Record<string, SiteValue>;
    expect(twin[copy.kinds.heldStillInput(must(copy.currencies.EUR, "the euro's word"))]).toBeUndefined();
    expect(twin[copy.kinds.dollarChangeInput]).toBe(bound);
  });

  it("its row carries the label that it is bought in another currency than its index's; the dollar twin's does not", () => {
    const ids = (id: string) => labelsOf(view, way(id), b).map((l) => l.id);
    expect(ids(eur.id)).toContain("currency-follows-index");
    expect(ids(usd.id)).not.toContain("currency-follows-index");
    const l = must(labelsOf(view, way(eur.id), b).find((x) => x.id === "currency-follows-index"), "the label");
    expect(l.explain).toContain(copy.currencies.EUR);
    expect(l.explain).toContain(copy.currencies.USD);
  });

  it("the figure's steady currency is the dollar for it and for its twin: both move with the index's currency", () => {
    expect(steadyOf(view, b, eur.id)).toBe(copy.pair.steadyIn(must(copy.currencies.USD, "the dollar's word")));
    expect(steadyOf(view, b, usd.id)).toBe(copy.pair.steadyIn(must(copy.currencies.USD, "the dollar's word")));
  });

  it("the dollar's range against a hedged pick runs over the dollar twin and the euro fund alike", () => {
    const hedged = allFunds(view).filter((f) => kindOf(f.rec) === "hedged");
    const house = Object.keys(way(eur.id).byHouse).find((h) => "valueN" in (way(eur.id).byHouse[h] ?? {}) && "valueN" in (way(usd.id).byHouse[h] ?? {}) && hedged.some((f) => "valueN" in (f.byHouse[h] ?? {})));
    const pickFund = hedged.find((f) => house && "valueN" in (f.byHouse[house] ?? {}));
    if (!house || !pickFund) throw new Error("a house that prices both twins and a hedged fund");
    const data = { rules: {}, terms: {}, dimensions: {}, today: t };
    const lists = createElement(LabelSheetHost, null, createElement(PairLists, { view, bundle: b, plan, livePlan: plan, today: t, pick: { house, fund: pickFund.rec.id }, chosen: false, onPick: () => undefined, moved: null }));
    // oxlint-disable-next-line react/no-children-prop -- ProvenanceProvider's props type requires `children`, which createElement's third argument does not meet in a .ts file
    const out = renderToString(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data, children: lists })));
    const row = (id: string) => {
      const at = out.indexOf(`data-pick-key="${id}"`);
      expect(at).toBeGreaterThan(-1);
      const next = out.slice(at + 1).search(/data-pick-key="/);
      return out.slice(at, next < 0 ? undefined : at + 1 + next).replace(/<[^>]*>/g, " ");
    };
    const range = new RegExp(`\\s${copy.kinds.between}\\s`);
    expect(row(usd.id)).toMatch(range);
    expect(row(eur.id)).toMatch(range);
  });

  it("its figure at a steady dollar carries the open question with no mark, both readings giving one tax; at the dollar's rise it is the euro's tax, which leaves less, and says so (TXF OQ34)", () => {
    const sp = must(indexById(b, SP), "S&P 500");
    const house = must(Object.keys(way(eur.id).byHouse).find((h) => "valueN" in (way(eur.id).byHouse[h] ?? {})), "a house that prices it");
    const at = (fxChange: number) => must(pairValueFigure({ bundle: b, index: sp, plan, fundId: eur.id, providerId: house, fxChange, about: eur.name }), `the figure at ${fxChange}%`);
    const steady = at(0);
    // a figure both readings give the same changes no choice: its card is kept, so the figure's sheet says nothing of it
    expect(steady.flags).toContain("TXF-OQ34");
    expect(sheetFlags(steady)).not.toContain("TXF-OQ34");
    expect(steady.doubt).toBeUndefined();
    const rising = at(3);
    expect(rising.flags ?? []).not.toContain("TXF-OQ34");
    expect(rising.doubt).toBe(numbers.denominationDoubt.documents.line.text);
  });

  it("a fund that moves with a currency of its own takes no range, and a pick that is one gives none (F-94)", () => {
    const unhedged = way(usd.id);
    const hedged = must(allFunds(view).find((f) => kindOf(f.rec) === "hedged" && Object.values(f.byHouse).some((x) => "valueN" in x)), "a priced hedged fund");
    const house = must(Object.keys(hedged.byHouse).find((h) => "valueN" in (hedged.byHouse[h] ?? {}) && "valueN" in (unhedged.byHouse[h] ?? {})), "a house that prices both");
    const own: FundWay = { ...hedged, otherCurrency: { kind: "own", currency: "EUR" } };
    expect(crossesWith(true, unhedged, house)(hedged)).toBe(true);
    expect(crossesWith(true, unhedged, house)(own)).toBe(false);
    expect(crossesWith(true, own, house)(unhedged)).toBe(false);
    expect(labelsOf(view, own, b).map((l) => l.id)).toContain("currency-own");
  });
});

// A foreign fund in Tel Aviv on an index the person added and said is in shekels: they name no currency of its own (it is bought in shekels),
// and the run stands the dollar in for it (F-65); its row names no currency they never entered.
describe("a typed foreign fund in Tel Aviv on an index in shekels names no currency of its own (F-65)", () => {
  const index: CustomIndex = addedIndex("custom-shekel", "Shekel index", t);
  const f = fundAt("tase", "IE", { tracking: "physical", shekelIndex: true }, index.id, "custom-fund-tase-ie-shekel");
  const b = withCustomEntries(bundle, [f], [index]);
  const view = buildInvest({ bundle: b, index: refOfCustom(index), plan });
  const way = must(allFunds(view).find((x) => x.rec.id === f.id), "its row");

  it("its row says its own currency is not known, and neither its label nor its steady currency names the dollar that stands in", () => {
    expect(way.otherCurrency).toEqual({ kind: "own", currency: null });
    const own = must(labelsOf(view, way, b).find((l) => l.id === "currency-own"), "its label");
    expect(own.text).toBe(copy.labels["currency-own"].notSaid.text);
    expect(own.explain).not.toContain(must(copy.currencies.USD, "the dollar's word"));
    expect(steadyOf(view, b, f.id)).toBe(copy.pair.steadyFundCurrency);
  });
});

// TXF-27's threshold is in dollars: a fund registered in the United States and bought in euros is measured against it in dollars, so its run
// takes the dollar's rate beside the euro's (F-84).
describe("a typed US fund bought in euros is measured against the US estate threshold in dollars (TXF-27)", () => {
  it("is priced, its run holding the dollar's rate beside the euro's, and flags the threshold where its holding passes it", () => {
    const f = fundAt("europe-eur", "US", { tracking: "physical", unitPrice: { value: 100, unit: "eur" } }, SP, "custom-fund-us-in-eur");
    const b = withCustomEntries(bundle, [f], []);
    const way = must(fundWayAt({ bundle: b, index: must(indexById(b, SP), "S&P 500"), plan, fundId: f.id }), "its row");
    const at = priced(way);
    expect(at.length).toBeGreaterThan(0);
    // the plan's 20,000 shekels and 1,000 a month for 15 years pass 60,000 dollars
    for (const [house, p] of at) expect(p.value.flags ?? [], house).toContain("TXF-27");
  });
});

// On an index the person added the site does not know its currency: a fund they say is bought in euros moves with the euro, which stands in
// for it (F-65), so the dollar's range does not reach it and its figure lists no dollar change; one bought in dollars moves with the dollar.
describe("a fund bought in euros on an index the person added takes no range across the dollar (F-65, F-94)", () => {
  const index: CustomIndex = addedIndex("custom-euro-stand-in", "Euro stand-in", t);
  const eur = fundAt("europe-eur", "IE", { tracking: "physical", unitPrice: { value: 100, unit: "eur" } }, index.id, "custom-fund-added-eur");
  const usd = fundAt("europe-usd", "IE", { tracking: "physical" }, index.id, "custom-fund-added-usd");
  const hedged = fundAt("europe-usd", "IE", { tracking: "physical", hedged: true, gapForm: "returns", gapReturns: { fund: 60, index: 64, years: 5 } }, index.id, "custom-fund-added-hedged");
  const b = withCustomEntries(bundle, [eur, usd, hedged], [index]);
  const ref = refOfCustom(index);
  const view = buildInvest({ bundle: b, index: ref, plan });
  const way = (id: string) => must(allFunds(view).find((f) => f.rec.id === id), id);
  const house = must(Object.keys(way(eur.id).byHouse).find((h) => [eur, usd].every((f) => "valueN" in (way(f.id).byHouse[h] ?? {}))), "a house that prices both");

  it("a hedged fund saved on it stays on the page with its reason and no price: its years would set a hedge against an index that has none", () => {
    const row = must(allFunds(view).find((f) => f.rec.id === hedged.id), "the hedged fund's row");
    expect(row.reason).toEqual({ code: "hedged-on-added" });
    expect(priced(row)).toEqual([]);
    expect(reasonText({ code: "hedged-on-added" }, "etf")).toBe(copy.reasons.hedgedOnAdded);
  });

  it("at the dollar's bound the euro fund's figure lists no dollar change; the dollar fund's does", () => {
    const bound = must(dollarBound(b, "hi"), "P-02's upper bound");
    const at = (fundId: string) => must(pairValueFigure({ bundle: b, index: ref, plan, fundId, providerId: house, fxChange: bound.value as number, about: fundId, dollarChange: bound }), fundId).computed_from?.inputs as Record<string, SiteValue>;
    expect(at(eur.id)[copy.kinds.dollarChangeInput]).toBeUndefined();
    expect(at(usd.id)[copy.kinds.dollarChangeInput]).toBe(bound);
  });
});



// A collected record of a hedged class in another currency than its index's: the Irish S&P 500 fund's record given a euro currency, a hedge
// and a 12-month gap, so the class runs end to end as a record collected from its own documents would.
describe("a euro-hedged class on the S&P 500 moves with the euro, takes no range across the dollar, and says so (F-65, F-94, TXF-63)", () => {
  const base = must(bundle.funds.find((f) => f.id === "ie00b5bmr087"), "the Irish S&P 500 fund's record");
  const gap = { ...base.fees.fixed_management, value: 0.2 } as NonNullable<FundRecord["fees"]["tracking_difference_12m"]>;
  const hedged: FundRecord = { ...base, id: "test-eur-hedged-class", currency: "EUR", hedged: true, fees: { ...base.fees, tracking_difference_12m: gap } };
  const b = { ...bundle, funds: [...bundle.funds, hedged] };
  const view = buildInvest({ bundle: b, index: must(indexById(b, SP), "S&P 500"), plan });
  const way = must(allFunds(view).find((f) => f.rec.id === hedged.id), "its row");

  it("is priced, and its run moves it with its own currency, not its index's", () => {
    expect(priced(way).length).toBeGreaterThan(0);
    expect(way.otherCurrency).toEqual({ kind: "hedged", currency: "EUR", index: "USD" });
  });

  it("takes no difference across the dollar beside an unhedged pick, and a pick that is it gives none", () => {
    const unhedged = must(allFunds(view).find((f) => kindOf(f.rec) === "unhedged" && f.otherCurrency === null && priced(f).some(([h]) => h in way.byHouse && "valueN" in (way.byHouse[h] ?? {}))), "an unhedged fund priced at a house that prices it");
    const house = must(priced(unhedged).map(([h]) => h).find((h) => "valueN" in (way.byHouse[h] ?? {})), "a house that prices both");
    expect(crossesWith(true, unhedged, house)(way)).toBe(false);
    expect(crossesWith(true, way, house)(unhedged)).toBe(false);
  });

  it("its chip says it neutralises the index's currency into the euro, and its figure rests on the euro holding still", () => {
    const ids = labelsOf(view, way, b).map((l) => l.id);
    expect(ids).toContain("hedged-into");
    expect(ids).not.toContain("hedged");
    expect(ids).not.toContain("currency-follows-index");
    expect(must(labelsOf(view, way, b).find((l) => l.id === "hedged-into"), "the chip").explain).toContain(`שער ה${copy.currencies.EUR} מול השקל`);
    expect(steadyOf(view, b, hedged.id)).toBe(copy.pair.steadyIn(must(copy.currencies.EUR, "the euro's word")));
    // an Irish fund: as far as the hedge succeeds the class moves with its assets, which its prospectus must say (ETF-109)
    const chip = must(labelsOf(view, way, b).find((l) => l.id === "hedged-into"), "the chip");
    expect("rules" in chip.rests ? chip.rests.rules : []).toContain("ETF-109");
    expect(chip.explain).toContain("צפוי לזוז עם הנכסים של הקרן");
    expect(chip.explain).not.toContain("האתר מניח גם");
    // that the class is bought in its own currency is the site's assumption, which ETF-109 does not say (one ISIN can trade in several, ETF-130)
    expect(chip.explain).toContain("האתר מניח שזה גם המטבע של סוג היחידות שלה");
  });

  it("on a fund registered elsewhere the chip says the site assumes the hedge moves the class with its assets, and rests on no Irish rule", () => {
    const other = hedgedIntoLabel("EUR", "assumed");
    expect(other.rests.rules).not.toContain("ETF-109");
    expect(other.explain).toContain("האתר מניח גם שככל שהנטרול מצליח");
    expect(other.explain).toContain("האתר מניח שזה גם המטבע של סוג היחידות שלה");
  });

  it("on an Irish fund the person typed, which may be no UCITS, the chip says what ETF-109 says of a UCITS only, and that the site assumes it otherwise", () => {
    const typedIrish = recordOfFund(fundAt("europe-eur", "IE", { tracking: "swap", hedged: true }), "USD");
    const chip = must(fundLabels(typedIrish, must(indexById(bundle, SP), "S&P 500"), "abroad").find((l) => l.id === "hedged-into"), "the chip");
    expect("rules" in chip.rests ? chip.rests.rules : []).toContain("ETF-109");
    expect(chip.explain).toContain("אם הקרן היא קרן סל מסוג UCITS");
    expect(chip.explain).toContain("אם היא לא, האתר מניח שכך");
    expect(chip.explain).not.toContain("בקרן אירית, הכללים");
  });
});

describe("an Israeli fund the person typed is run on the exempt track, the site's reading (F-04, TXS-24)", () => {
  it("its figures carry the reading on TXS-24, whose record says it in words; a collected Israeli fund's, whose track its record holds, do not", () => {
    const ta = "index-ta125";
    const f = fundAt("manager", "IL", {}, ta);
    const b = withCustomEntries(bundle, [f], []);
    const index = must(indexById(b, ta), "TA-125");
    const typed = priced(must(fundWayAt({ bundle: b, index, plan, fundId: f.id }), "the typed fund on TA-125"));
    expect(typed.length).toBeGreaterThan(0);
    for (const [house, at] of typed) expect(at.value.labels, house).toContainEqual({ code: "reading", ruleId: "TXS-24" });
    const collected = must(allFunds(buildInvest({ bundle, index: must(indexById(bundle, ta), "TA-125"), plan })).find((x) => x.rec.domicile === "IL" && priced(x).length > 0), "a collected Israeli fund priced on TA-125");
    for (const [house, at] of priced(collected)) expect(at.value.labels ?? [], `${collected.rec.id} at ${house}`).not.toContainEqual({ code: "reading", ruleId: "TXS-24" });
    expect(must(bundle.rules.find((r) => r.id === "TXS-24"), "TXS-24's record").reading_he).toBeTruthy();
  });
});
