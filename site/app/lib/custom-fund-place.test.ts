// A fund the person types (D44): where they buy it and where it is registered make its kind, exchange and currency (F-65); a fund bought in
// euros runs in euros (F-84, F-109); and what they say of an index they added, where its companies are and its dividend yield, feeds F-107
// and says what is not counted. The expected answers are the panel's table as the method states it, the ECB's own rate (data/series/ecb-fx.json), TXF-16's
// rate from the rule base and F-107's formula; none is copied from what the code printed.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { FundRecord } from "@finance-tool/schema";
import { answered, countriesAt, customFundGaps, draftWithPlace, fundDraftOf, fundErrors, fundFromDraft, isIncomplete, recordOfFund, taxesInFeeAt, validCustomFunds, withCustomEntries, type BuyAt, type CustomFund, type CountryAnswer, type FundDraft, type FundTracking } from "./custom-entries";
import type { CustomIndex } from "./invest";
import { buildInvest, dollarBound, fundWayAt, indexById, indexSeenBy, kindOf, optionOfFund, pairCosts, pairValueFigure, refOfCustom, rulesRate, type FundWay, type IndexRef, type WayPrice, allFunds } from "./invest";
import { dividendTaxLabel as dividendTaxLabelOn, dividendTaxWhy, fundLabels as fundLabelsOn, hedgedIntoLabel, label, labelDefs, listingLabel, rangeOfIndex, type NetReadingWhy } from "./labels";
import { flags, help, invest as copy, kit, numbers } from "../copy";
import { panelStateOf, statusWords, withIndexWay } from "../components/invest/custom-entries";
import { labelsOf, listChipsOf, steadyOf } from "../components/invest/pair";
import { PairReceipt } from "../components/invest/receipt";
import { pickOfHeadline } from "./pair-pick";
import { PairLists } from "../components/invest/lists";
import { LabelSheetHost, NeedList } from "../components/kit";
import { ProvenanceProvider, catchesOf, type CatchPlace } from "../components/provenance";
import { CatchSheet } from "../components/provenance-sheets";
import { createElement } from "react";
import { renderToStaticMarkup, renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { buildIndicesBundle } from "./providers.server";
import type { WorkbenchInputs } from "./providers";
import { validCustomIndices } from "./state";
import { ONE_COUNTRIES } from "./index-region";
import { asAnswered, withCent } from "./typed-fund-fixtures";
import { METHOD_RATES, withMethodRates } from "./method-rates-fixtures";
import { entered, ruleFigure, sheetFlags, type SiteValue } from "./value";
import { fmt } from "./format";
import { crossesWith } from "./pair-pick";

/** Why a typed fund has no price (`customFundGaps`), under the option its record falls in with no index read (`optionOfFund`). */
const gapsOf = (f: CustomFund) => {
  const r = recordOfFund(f, "USD");
  return customFundGaps(r, optionOfFund(r, undefined));
};

const bundle = buildIndicesBundle();
/** The bundle with F-107 (b)'s rates as the method prints them (`withMethodRates`): what a case that rests on one cell's rate runs on. */
const fixed = { ...bundle, rules: withMethodRates(bundle.rules) };
/** The labels as the page reads them for a typed fund. */
const dividendTaxLabel = (rec: FundRecord, index: IndexRef) => dividendTaxLabelOn(rec, index, rulesRate(bundle));
const fundLabels = (rec: FundRecord, index: IndexRef, option: Parameters<typeof fundLabelsOn>[2]) => fundLabelsOn(rec, index, option, rulesRate(bundle), bundle.rules);
const t = bundle.today;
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
const fundAt = (buyAt: BuyAt, country: CountryAnswer, more: Partial<FundDraft> = {}, indexId = SP, id = `custom-fund-${buyAt}-${country.toLowerCase()}`): CustomFund =>
  fundFromDraft(asAnswered(withCent({ ...fundDraftOf(null, { buyAt, country }), buyAt, name: id, fixed: 0.07, variable: 0, trustee: 0, payout: "accumulating", tracking: "physical", hedged: false, ...more })), id, indexId, t);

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
    const inTase = { ...fundDraftOf(null, { buyAt: "tase", country: "IL" }), name: "x" };
    expect(draftWithPlace(inTase, { buyAt: "europe-eur", country: "IL" }).country).toBeNull();
    expect(draftWithPlace(inTase, { buyAt: "manager", country: null }).country).toBe("IL");
    expect(draftWithPlace({ ...inTase, country: "IE" }, { buyAt: "us-usd", country: "IE" }).country).toBe("IE");
    expect(draftWithPlace({ ...inTase, country: "other" }, { buyAt: "us-usd", country: "other" }).country).toBe("other");
  });

  it("a fund is not saved before its five answers, and each one missing holds it on its own", () => {
    expect(fundErrors({ ...fundDraftOf(null), name: "א", hedged: false }, [], null)).toEqual(["place-none", "country-none", "fee-none", "payout-none", "tracking-none"]);
    const all = { ...fundDraftOf(null, { buyAt: "europe-eur", country: "IE" }), name: "א", hedged: false, fixed: 0.07, payout: "accumulating" as const, tracking: "physical" as const };
    expect(fundErrors(all, [], null)).toEqual([]);
    expect(fundErrors({ ...all, buyAt: null }, [], null)).toEqual(["place-none"]);
    expect(fundErrors({ ...all, country: null }, [], null)).toEqual(["country-none"]);
    expect(fundErrors({ ...all, fixed: null }, [], null)).toEqual(["fee-none"]);
    expect(fundErrors({ ...all, payout: null }, [], null)).toEqual(["payout-none"]);
    expect(fundErrors({ ...all, tracking: null }, [], null)).toEqual(["tracking-none"]);
    // an Israeli fund's yearly cost is its three fees: one left empty holds it
    const israeli = { ...all, ...draftWithPlace(all, { buyAt: "tase", country: "IL" }), variable: 0, trustee: 0 };
    expect(fundErrors(israeli, [], null)).toEqual([]);
    expect(fundErrors({ ...israeli, trustee: null }, [], null)).toEqual(["fee-none"]);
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
  const b = withCustomEntries(bundle, [eur, usd]);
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
    const custom: CustomIndex = { id: "custom-europe", name: "MSCI Europe", added: t };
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

describe("what the person says of an index they added feeds F-107, and the label says what is not counted", () => {
  const irish = (indexId: string) => fundAt("europe-usd", "IE", { tracking: "physical" }, indexId, `custom-fund-on-${indexId}`);
  const run = (index: CustomIndex, on: typeof bundle = bundle) => {
    const f = irish(index.id);
    const b = withCustomEntries(on, [f], [index]);
    const ref = refOfCustom(index);
    const rec = must(b.funds.at(-1), "the record");
    const w = must(fundWayAt({ bundle: b, index: ref, plan, fundId: f.id }), "the fund");
    const [house, at] = must(priced(w)[0], "a priced house");
    const inputs = at.value.computed_from?.inputs as Record<string, SiteValue>;
    const rate = rulesRate(on);
    return { label: dividendTaxLabelOn(rec, ref, rate), labels: fundLabelsOn(rec, ref, "abroad", rate, on.rules), inputs, valueN: at.valueN, house, flags: at.value.flags ?? [] };
  };
  const words = copy.pair.fundInputs;
  const yieldTyped = entered(1.5, "pct_per_year", t, copy.customEntries.fields.indexYield);

  it("US companies with the yield typed: F-107 is counted at the one reading (b) accepts, w = ρ × y_US at TXF-16's treaty rate with the yield as entered, as on a collected index of US companies", () => {
    const r = run({ id: "custom-us", name: "US", added: t, region: "us", dividendYield: yieldTyped });
    expect(r.label).toBe("tax-fund-dividend");
    const tax = must(r.inputs[words.insideTax], "F-107's figure");
    expect(tax.computed_from?.formula).toBe("F-107");
    const typedYield = (must(tax.computed_from, "F-107's working").inputs as Record<string, SiteValue>)[words.indexYield];
    expect(typedYield).toMatchObject({ value: 1.5, state: "entered" });
    const rho = must(ruleFigure(must(bundle.rules.find((x) => x.id === "TXF-16"), "TXF-16"), "irish_fund_us_dividend_treaty_rate", t), "TXF-16's rate");
    expect(tax.value).toBeCloseTo(((rho.value as number) / 100) * 0.015 * 100, 3);
    expect(tax.doubt).toBeUndefined();
  });

  it("US companies with no yield: nothing counted, and the label says the yield is needed, in the caution role the person can act on", () => {
    const r = run({ id: "custom-us-bare", name: "US", added: t, region: "us" });
    expect(r.label).toBe("tax-fund-dividend-need-index");
    expect(needWords(r.labels)).toBe(copy.labels["tax-fund-dividend-need-index"].explain.yield);
    expect(r.inputs[words.insideTax]).toBeUndefined();
    expect(labelDefs["tax-fund-dividend-need-index"].tone).toBe("caution");
  });

  /** The two ends a figure's cautious label carries (method F-107, "One reading, or two ends"). */
  const endsOf = (v: SiteValue) => {
    for (const l of v.labels ?? []) if ("code" in l && l.code === "cautious" && l.ends) return l.ends;
    throw new Error("no cautious label with two ends");
  };
  const ratesOf = (ids: [string, string][]) => ids.map(([rule, figure]) => (must(ruleFigure(must(bundle.rules.find((x) => x.id === rule), rule), figure, t), `${rule} ${figure}`).value as number) / 100);
  const europeYield = entered(3.1, "pct_per_year", t, copy.customEntries.fields.indexYield);

  // the three indices an added index must stand for: the Russell 2000 (ארה״ב), MSCI Europe (אירופה) and MSCI World (כל העולם)
  it("an Irish fund holding the shares of an added index in Europe or the whole world, at a typed 3.1%, runs at F-107 (b)'s two ends, ranked at the high one; in the US, at the one treaty rate", () => {
    // the ends over each region's countries (F-107, "On an index the person added"), from the rule files: the least and the greatest rate
    // with the fund's claim accepted
    const europe: [string, string][] = [["TXF-53", "uk"], ["TXF-54", "ch_accepted"], ["TXF-54", "fr_accepted"], ["TXF-54", "de_accepted"], ["TXF-53", "nl"]];
    const world: [string, string][] = [...europe, ["TXF-16", "irish_fund_us_dividend_treaty_rate"], ["TXF-53", "jp"], ["TXF-53", "ca"]];
    const lows = { europe: ratesOf(europe), world: ratesOf(world) };
    const highs = lows;
    const us = run({ id: "custom-us-31", name: "us", added: t, region: "us", dividendYield: europeYield });
    expect(us.label).toBe("tax-fund-dividend");
    expect(must(us.inputs[words.insideTax], "F-107's figure").value).toBeCloseTo(must(ratesOf([["TXF-16", "irish_fund_us_dividend_treaty_rate"]])[0], "TXF-16") * 0.031 * 100, 3);
    for (const region of ["europe", "world"] as const) {
      const r = run({ id: `custom-${region}-31`, name: region, added: t, region, dividendYield: europeYield });
      expect(r.label, region).toBe("tax-fund-dividend-range");
      const tax = must(r.inputs[words.insideTax], "F-107's figure");
      const ends = endsOf(tax);
      expect(ends.low, region).toBeCloseTo(Math.min(...lows[region]) * 0.031, 12);
      expect(ends.high, region).toBeCloseTo(Math.max(...highs[region]) * 0.031, 12);
      expect(tax.value, region).toBeCloseTo(ends.high * 100, 3);
      expect(ends.parts, region).toBe("region");
    }
  });

  it("on an added index in the US, Europe or the whole world with no yield, the fund's item is to fill, and its label says what is missing", () => {
    for (const region of ["us", "europe", "world"] as const) {
      const r = run({ id: `custom-${region}-bare`, name: region, added: t, region });
      expect(r.label, region).toBe("tax-fund-dividend-need-index");
      expect(needWords(r.labels), region).toBe(copy.labels["tax-fund-dividend-need-index"].explain.yield);
      expect(r.inputs[words.insideTax], region).toBeUndefined();
    }
  });

  it("an added index of one country read: Japan at 2%, an Irish fund holding the shares bears Japan's own rate, one figure flagged with the treaty claim the table stars open (F-107 (b), TXF OQ29)", () => {
    const r = run({ id: "custom-nikkei-2", name: "Nikkei 225", added: t, region: "country", country: "jp", dividendYield: entered(2, "pct_per_year", t, copy.customEntries.fields.indexYield) });
    expect(r.label).toBe("tax-fund-dividend");
    const tax = must(r.inputs[words.insideTax], "F-107's figure");
    const [jp] = ratesOf([["TXF-53", "jp"]]);
    expect(tax.value).toBeCloseTo(must(jp, "Japan's rate") * 0.02 * 100, 3);
    expect(tax.flags).toEqual(["TXF-OQ29"]);
    expect(tax.labels ?? []).toEqual([]);
  });

  it("an added index of France's companies: an Irish fund holding the shares bears France's 0 on its claim, held open by TXF OQ29, so its run's figure is that 0 with its flag and source, and its label says the 0 is counted on the claim's being accepted, opening its row's rules (F-107 (b), A-11 (3))", () => {
    // on the method's table, France's cell for an Irish fund is 0 where its claim is accepted, 25% where it is refused
    const r = run({ id: "custom-cac40", name: "CAC 40", added: t, region: "country", country: "fr", dividendYield: europeYield }, fixed);
    expect(METHOD_RATES["TXF-54"]?.fr_accepted).toBe(0);
    expect(r.label).toBe("tax-fund-dividend-claim-open");
    const chip = must(r.labels.find((l) => l.id === "tax-fund-dividend-claim-open"), "the label of a 0 on a claim held open");
    // never that the fund pays the tax and the calculation counts it: the 0 rests on the claim's being accepted
    expect(chip.explain).not.toBe(label("tax-fund-dividend").explain);
    expect(chip.explain).toContain("מניח");
    // its "?" opens the fund's own row, the country's own rate and the rule that a tax the fund bears is not credited in Israel (TXF-16),
    // never another row's
    expect("rules" in chip.rests ? chip.rests.rules : []).toEqual(expect.arrayContaining(["TXF-54", "TXF-53", "TXF-16"]));
    for (const other of ["TXF-55", "TXF-56", "TXF-57"]) expect("rules" in chip.rests ? chip.rests.rules : [], other).not.toContain(other);
    const tax = must(r.inputs[words.insideTax], "F-107's figure");
    expect(tax.value).toBe(0);
    expect(tax.flags).toEqual(["TXF-OQ29"]);
    expect(tax.rulesUsed?.map((x) => x.id)).toContain("TXF-54");
    expect(tax.labels ?? []).toEqual([]);
  });

  it("a yield typed as 0 has nothing to tax: no figure, no open question and no label, on one country whose claim is held open at 0 or above it, and on a region (F-107, `no-dividends`)", () => {
    const y0 = entered(0, "pct_per_year", t, copy.customEntries.fields.indexYield);
    for (const place of [{ region: "country", country: "fr" }, { region: "country", country: "jp" }, { region: "europe" }, { region: "world" }] as const) {
      for (const on of [bundle, fixed]) {
        const r = run({ id: `custom-zero-${"country" in place ? place.country : place.region}`, name: "x", added: t, ...place, dividendYield: y0 }, on);
        const what = JSON.stringify(place);
        expect(r.label, what).toBeNull();
        expect(r.labels.some((l) => l.id.startsWith("tax-fund-dividend")), what).toBe(false);
        expect(r.inputs[words.insideTax], what).toBeUndefined();
        expect(r.flags.filter((f) => /^TX[FS]-OQ/.test(f)), what).toEqual([]);
      }
    }
  });

  // the place whose every country's own rate is 0 is found from the rule files, never named
  const free = must(ONE_COUNTRIES.find((c) => ratesOf([["TXF-53", c]])[0] === 0), "a country read that withholds nothing");
  it("one country whose own rate is 0: no fund on it bears the tax, with no label, however it follows the index and with no yield typed (F-107, TXF-53)", () => {
    for (const dividendYield of [undefined, yieldTyped]) {
      const index: CustomIndex = { id: `custom-free-${dividendYield ? "y" : "n"}`, name: "x", added: t, region: "country", country: free, ...(dividendYield ? { dividendYield } : {}) };
      const r = run(index);
      expect(r.label, index.id).toBeNull();
      expect(r.inputs[words.insideTax], index.id).toBeUndefined();
      for (const tracking of ["swap", "futures"] as const) {
        const f = fundAt("europe-usd", "IE", { tracking }, index.id, `custom-fund-free-${tracking}`);
        expect(dividendTaxLabel(must(withCustomEntries(bundle, [f], [index]).funds.at(-1), "the record"), refOfCustom(index)), String(tracking)).toBeNull();
      }
      // a US fund that keeps its income is not counted for its own reasons (TXF-50)
      const keeps = fundAt("us-usd", "US", { payout: "accumulating" }, index.id, "custom-fund-free-us");
      expect(dividendTaxLabel(must(withCustomEntries(bundle, [keeps], [index]).funds.at(-1), "the record"), refOfCustom(index))).toBe("tax-fund-dividend-us-keeps");
    }
  });

  it("Europe or the whole world with the yield typed: F-107 is counted as two ends (F-107(b)), the run on the cautious one, and the label says so", () => {
    for (const region of ["europe", "world"] as const) {
      const r = run({ id: `custom-${region}`, name: region, added: t, region, dividendYield: yieldTyped });
      expect(r.label).toBe("tax-fund-dividend-range");
      const tax = must(r.inputs[words.insideTax], "F-107's figure");
      expect(tax.computed_from?.formula).toBe("F-107");
      expect(tax.labels?.some((l) => "code" in l && l.code === "cautious" && l.ends !== undefined)).toBe(true);
    }
  });

  it("Israel: no rule gives Israel's rate on a dividend to a foreign fund (G-44), so nothing is counted, and the label says so without naming US tax", () => {
    const r = run({ id: "custom-israel", name: "israel", added: t, region: "israel", dividendYield: yieldTyped });
    expect(r.label).toBe("tax-fund-dividend-israel");
    expect(r.inputs[words.insideTax]).toBeUndefined();
    const l = must(r.labels.find((x) => x.id === "tax-fund-dividend-israel"), "the label");
    expect(l.explain).not.toContain("אמריקני");
  });

  it("another place: the countries are not known, so nothing is counted, and the label says why", () => {
    const r = run({ id: "custom-other", name: "x", added: t, region: "other", dividendYield: yieldTyped });
    expect(r.label).toBe("tax-fund-dividend-place");
    expect(r.inputs[words.insideTax]).toBeUndefined();
  });

  it("a place not said is what the index lacks, with its yield or without", () => {
    for (const [facts, lacks] of [[{ dividendYield: yieldTyped }, "place"], [{}, "both"]] as const) {
      const r = run({ id: `custom-lacks-${Object.keys(facts).join("-") || "none"}`, name: "x", added: t, ...facts });
      expect(r.label, lacks).toBe("tax-fund-dividend-need-index");
      expect(needWords(r.labels), lacks).toBe(copy.labels["tax-fund-dividend-need-index"].explain[lacks]);
      expect(r.inputs[words.insideTax], lacks).toBeUndefined();
    }
  });

  it("a swap fund on an index the person added, whose net version's deduction no rule names, runs at the cautious end of two, up to the highest own rate of its countries (F-107, F-133 (d))", () => {
    const f = fundAt("europe-usd", "IE", { tracking: "swap" }, "custom-us", "custom-fund-swap");
    const index: CustomIndex = { id: "custom-us", name: "US", added: t, region: "us", dividendYield: yieldTyped };
    expect(dividendTaxLabel(must(withCustomEntries(bundle, [f], [index]).funds.at(-1), "the record"), refOfCustom(index))).toBe("tax-fund-dividend-range");
  });
  it("a swap or futures fund on an added index in a region with a rule but no yield typed asks for the yield, as a fund that holds the shares does", () => {
    for (const tracking of ["swap", "futures"] as const) {
      const f = fundAt("europe-usd", "IE", { tracking }, "custom-us-bare", `custom-fund-${tracking}-bare`);
      const index: CustomIndex = { id: "custom-us-bare", name: "US", added: t, region: "us" };
      const rec = must(withCustomEntries(bundle, [f], [index]).funds.at(-1), "the record");
      expect(dividendTaxLabel(rec, refOfCustom(index)), tracking).toBe("tax-fund-dividend-need-index");
      expect(needWords(fundLabels(rec, refOfCustom(index), "abroad")), tracking).toBe(copy.labels["tax-fund-dividend-need-index"].explain.yield);
    }
  });
});


describe("a saved entry that is not the shape the panel saves never breaks the page", () => {
  const base = fundAt("us-usd", "IE");
  const json = JSON.parse(JSON.stringify(base)) as Record<string, unknown>;

  it("a fund whose place is not one of the panel's answers is left out, and the others load", () => {
    const { tradesIn: _t, ...noCurrency } = json;
    const back = validCustomFunds([noCurrency, { ...json, id: "custom-fund-eur-on-us", tradesIn: "EUR" }, { ...json, id: "custom-fund-kept" }]);
    expect(back.map((f) => f.id)).toEqual(["custom-fund-kept"]);
  });

  it("a fund saved as following its index in a mix of ways, one of the panel's answers, loads; one saved with a way that is no answer is left out", () => {
    expect(validCustomFunds([{ ...json, id: "custom-fund-mixed", tracking: "mixed" }, { ...json, id: "custom-fund-blend", tracking: "blend" }, { ...json, id: "custom-fund-kept", tracking: "swap" }]).map((f) => f.id)).toEqual(["custom-fund-mixed", "custom-fund-kept"]);
  });

  it("a region that is not an answer, or a yield that is not one, reads as not said, and the index is kept", () => {
    const [junk, kept] = validCustomIndices([
      { id: "custom-b", name: "ב", region: "גרמניה", dividendYield: { value: 3 }, added: t },
      { id: "custom-c", name: "ג", region: "europe", dividendYield: entered(2.5, "pct_per_year", t), added: t },
    ]);
    expect(junk).toEqual({ id: "custom-b", name: "ב", added: t });
    expect(kept?.region).toBe("europe");
    // one country: kept with a country the form offers; with none, or one it does not offer, the place reads as not said
    const [japan, none, sweden, us] = validCustomIndices([
      { id: "custom-jp", name: "Nikkei", region: "country", country: "jp", added: t },
      { id: "custom-x", name: "x", region: "country", added: t },
      { id: "custom-se", name: "se", region: "country", country: "se", added: t },
      { id: "custom-us1", name: "us", region: "country", country: "us", added: t },
    ]);
    expect([japan?.region, japan?.country]).toEqual(["country", "jp"]);
    for (const x of [none, sweden, us]) expect([x?.region, x?.country], x?.id).toEqual([undefined, undefined]);
    expect(kept?.dividendYield?.value).toBe(2.5);
  });

  it("an index's publisher loads where it is one of the form's answers; one saved before the form asked it, or that is no answer, reads as not said (F-133 (e), (d))", () => {
    const [msci, sp, other, before, junk] = validCustomIndices([
      { id: "custom-m", name: "m", region: "europe", publisher: "msci", added: t },
      { id: "custom-s", name: "s", region: "europe", publisher: "sp-dji", added: t },
      { id: "custom-o", name: "o", region: "europe", publisher: "other", added: t },
      { id: "custom-b", name: "b", region: "europe", added: t },
      { id: "custom-j", name: "j", region: "europe", publisher: "FTSE", added: t },
    ]);
    expect([msci?.publisher, sp?.publisher, other?.publisher]).toEqual(["msci", "sp-dji", "other"]);
    for (const x of [before, junk]) expect(x && "publisher" in x, x?.id).toBe(false);
    // the export file is the state document as JSON: the field goes out and comes back as it was
    expect(validCustomIndices(JSON.parse(JSON.stringify([msci])))[0]).toEqual(msci);
  });
});


// A fund saved before a save asked for its five answers may lack any of them, or hold an answer the form no longer offers: "not sure" of its
// country, in Tel Aviv or abroad, or bought abroad, not sure where. Each shape below is one the form saved then; each loads as an incomplete
// fund that asks for what it lacks, with what it has kept and nothing guessed, and none is priced.
describe("a fund saved without one of its five answers loads as incomplete, asks for it, and is never priced", () => {
  const abroadJson = JSON.parse(JSON.stringify(fundAt("us-usd", "IE"))) as Record<string, unknown>;
  const israeliJson = JSON.parse(JSON.stringify(fundAt("tase", "IL", {}, SP, "custom-fund-old-israeli"))) as Record<string, unknown>;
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
      const draft = fundDraftOf(f);
      expect(draft).toMatchObject({ name: saved.name, ...lacks });
      expect(answered(draft)).toBe(false);
      expect(fundErrors(draft, [], f.id)).toEqual([error]);
      // as the state writes it back and reads it again
      expect(validCustomFunds([JSON.parse(JSON.stringify(f))])).toEqual([f]);
      // never priced: the page's funds hold no record of it
      expect(withCustomEntries(bundle, [f]).funds.some((r) => r.id === f.id)).toBe(false);
    });
  }

  it("given what it lacks, it saves as a fund like any other, and is priced", () => {
    const [read] = validCustomFunds([{ ...abroadJson, id: "custom-fund-old-payout", payout: null }]);
    const draft = { ...fundDraftOf(must(read, "the fund")), payout: "accumulating" as const };
    const f = fundFromDraft(asAnswered(draft), "custom-fund-old-payout", SP, t, read ?? null);
    expect(isIncomplete(f)).toBe(false);
    const b = withCustomEntries(bundle, [f]);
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
      const draft = fundDraftOf(f, undefined, true);
      expect(draft, shape).toMatchObject({ buyAt, country: "IL" });
      expect(fundErrors(draft, [], f.id), shape).not.toContain("country-none");
    }
  });
});


describe("wherever a typed fund may bear dividend tax inside it that the run does not count, its label and checklist say so (D56, F-107, TXF-53 to TXF-57)", () => {
  const ref = (id: string) => must(indexById(bundle, id), id);
  const labelOn = (f: CustomFund, index = ref(SP)) => dividendTaxLabel(must(withCustomEntries(bundle, [f]).funds.at(-1), "the record"), index);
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
    // on an added index of another place, the rest may bear it; on one that lacks its place, that is what is missing
    for (const [region, id] of [["other", "tax-fund-dividend-us-fund"], [undefined, "tax-fund-dividend-need-index"]] as const) {
      const added: CustomIndex = { id: `custom-${region ?? "none"}`, name: "x", added: t, ...(region ? { region } : {}) };
      const f = paying(added.id);
      expect(dividendTaxLabel(must(withCustomEntries(bundle, [f], [added]).funds.at(-1), "the record"), refOfCustom(added)), String(region)).toBe(id);
    }
    const us: CustomIndex = { id: "custom-us-only", name: "x", added: t, region: "us" };
    expect(dividendTaxLabel(must(withCustomEntries(bundle, [paying(us.id)], [us]).funds.at(-1), "the record"), refOfCustom(us))).toBeNull();
  });

  it("a US fund that keeps its income bears US tax inside on what it keeps (TXF-50): not counted", () => {
    expect(labelOn(tracked("us-usd", "US", "physical"))).toBe("tax-fund-dividend-us-keeps");
    expect(labelOn(tracked("us-usd", "US", "swap"))).toBe("tax-fund-dividend-us-keeps");
  });

  it("an Irish fund holding the shares of MSCI World: F-107 counts the US part, and the label says the rest is not (TXF-54)", () => {
    const world = ref("index-msci-world");
    const f = tracked("europe-usd", "IE", "physical", world.id);
    expect(labelOn(f, world)).toBe("tax-fund-dividend-part");
    const b = withCustomEntries(bundle, [f]);
    const [, at] = must(priced(must(fundWayAt({ bundle: b, index: world, plan, fundId: f.id }), f.id))[0], "a priced house");
    const inputs = must(at.value.computed_from, "the figure's working").inputs as Record<string, SiteValue>;
    expect(inputs[copy.pair.fundInputs.insideTax]?.computed_from?.formula).toBe("F-107");
    // the US part at the one reading a collected Irish fund runs on (F-107 (b)): no doubt of two ends
    expect(inputs[copy.pair.fundInputs.insideTax]?.doubt).toBeUndefined();
  });
  it("the \"?\" of a fund's two ends asks which countries an added index's companies are in only on an added index", () => {
    const d = numbers.insideTaxDoubt;
    for (const refused of ["above-high", "within-high"] as const) {
      expect(d.region.text("0.1%", "0.3%", "region", refused)).toContain("במדד שהוספתם");
      expect(d.region.text("0.1%", "0.3%", "part", refused)).toContain("המניות האמריקניות");
    }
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

  it("on an index the person said is in shekels, of another place, no label says its companies are outside Israel or the United States", () => {
    const added: CustomIndex = { id: "custom-shekel", name: "במדד בשקלים", added: t, region: "other" };
    for (const [buyAt, country, id] of [["manager", "IL", "tax-fund-dividend-il-fund"], ["us-usd", "US", "tax-fund-dividend-us-fund"]] as const) {
      const f = fundAt(buyAt, country, { tracking: "physical", payout: "distributing", shekelIndex: true }, added.id, `custom-fund-shekel-${buyAt}`);
      const b = withCustomEntries(bundle, [f], [added]);
      const rec = must(b.funds.at(-1), "the record");
      expect(dividendTaxLabel(rec, indexSeenBy(refOfCustom(added), rec, b))).toBe(id);
      expect(copy.labels[id].explain.startsWith("אם הקרן מחזיקה")).toBe(true);
      expect(copy.customEntries.needs.dividendTax[id]).toContain("אם הקרן מחזיקה");
    }
  });

  it("on an index of Israeli companies the label of what is not counted says nothing of tax withheld abroad", () => {
    const israel: CustomIndex = { id: "custom-israel", name: "ת״א", added: t, region: "israel" };
    const f = tracked("europe-usd", "IE", "physical", israel.id);
    const rec = must(withCustomEntries(bundle, [f], [israel]).funds.at(-1), "the record");
    const l = must(fundLabels(rec, refOfCustom(israel), "abroad").find((x) => x.id === "tax-fund-dividend-israel"), "the label");
    expect(l.explain).not.toContain("בחו״ל");
    expect(copy.customEntries.needs.dividendTax["tax-fund-dividend-israel"]).not.toContain("בחו״ל");
  });
});


/** The words of what an added index lacks among a fund's labels, which say what it lacks (`ofNeed`). */
const needWords = (labels: readonly { id: string; explain: string }[]) => labels.find((l) => l.id === "tax-fund-dividend-need-index")?.explain;

/** The checklist's note under a swap fund's tax read at its net index, by why the site reads it (`NetReadingWhy`). */
const readingNote = (why: NetReadingWhy): string => {
  return copy.customEntries.needs.dividendTaxReading[why];
};

describe("the panel's checklist: an answer not given is never done (D56)", () => {
  const draftOf = (buyAt: BuyAt, country: CountryAnswer, more: Partial<FundDraft> = {}): FundDraft => withCent({ ...fundDraftOf(null, { buyAt, country }), name: "קרן", fixed: 0.07, variable: 0, trustee: 0, payout: "accumulating", tracking: "physical", hedged: false, ...more });
  const stateOf = (d: FundDraft, index = must(indexById(bundle, SP), "S&P 500")) => panelStateOf(d, index, t, bundle);
  const itemOf = (d: FundDraft, id: string) => stateOf(d).needs.find((x) => x.id === id);

  it("an Irish fund on futures on the S&P 500 is counted at the cautious end of two, and one on a swap on the site's reading of the net index's deduction (F-107, F-133 (a))", () => {
    const w = copy.customEntries.needs.dividendTax;
    expect(itemOf(draftOf("europe-usd", "IE", { tracking: "futures" }), "dividendTax")).toMatchObject({ state: "range", note: w["tax-fund-dividend-range"] });
    expect(itemOf(draftOf("europe-usd", "IE", { tracking: "swap" }), "dividendTax")).toMatchObject({ state: "stand-in", note: readingNote("not-said") });
    // said gross, the note says the answer and why the reading stands (F-133 (a))
    expect(itemOf(draftOf("europe-usd", "IE", { tracking: "swap", indexVersion: "gross" }), "dividendTax")).toMatchObject({ state: "stand-in", note: readingNote("said-gross") });
    expect(readingNote("said-gross")).not.toBe(readingNote("not-said"));
    // counted at its cautious end: the price leaves nothing of it out
    expect(stateOf(draftOf("europe-usd", "IE", { tracking: "futures" })).without).not.toContain(copy.customEntries.needs.without.dividendTax);
  });

  it("an Irish fund on a swap on MSCI World is counted on the site's reading of its net index, and its item says so under it (F-133 (a))", () => {
    const world = must(indexById(bundle, "index-msci-world"), "MSCI World");
    const s = stateOf(draftOf("europe-usd", "IE", { tracking: "swap" }), world);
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
    expect(itemOf(draftOf("us-usd", "US", { tracking: "physical" }), "dividendTax")).toMatchObject({ state: "left-out", note: w["tax-fund-dividend-us-keeps"] });
    const world = must(indexById(bundle, "index-msci-world"), "MSCI World");
    expect(stateOf(draftOf("europe-usd", "IE", { tracking: "physical" }), world).needs.find((x) => x.id === "dividendTax")).toMatchObject({ state: "left-out", note: w["tax-fund-dividend-part"] });
  });

  it("before the hedge is answered, the labels under the checklist say nothing of the currency, the one it is bought in among it", () => {
    const added: CustomIndex = { id: "custom-nikkei", name: "ניקיי", added: t };
    const draft = { ...draftOf("europe-eur", "IE"), hedged: null };
    const ids = panelStateOf(draft, refOfCustom(added), t, bundle).labels.map((x) => x.label.id);
    expect(ids).not.toContain("currency-bought");
    expect(panelStateOf({ ...draft, hedged: false }, refOfCustom(added), t, bundle).labels.map((x) => x.label.id)).toContain("currency-bought");
  });

  it("on an added index with no yield, the dividend tax is to fill, says what is missing, leads to the index's form, and the fund is still priced without it", () => {
    for (const region of ["us", "europe", "world"] as const) {
      const bare: CustomIndex = { id: `custom-bare-${region}`, name: "x", added: t, region };
      const s = stateOf(draftOf("europe-eur", "LU", { tracking: "physical" }), refOfCustom(bare));
      const item = must(s.needs.find((x) => x.id === "dividendTax"), "the dividend tax item");
      expect(item, region).toMatchObject({ state: "fill", note: copy.customEntries.needs.dividendTaxNeed.yield });
      expect(s.status, region).toBe("left-out");
      expect(s.without, region).toContain(copy.customEntries.needs.without.dividendTax);
      expect(statusWords(s.status, s.without, s.needs).short, region).toBe(copy.customEntries.statusShort.fill.yield);
      // the item says it, and no label under the checklist says it again
      expect(s.labels.some((x) => x.label.id.startsWith("tax-fund-dividend")), region).toBe(false);
      // the item to fill carries the way to the index's form, and no other item does
      const shown = renderToString(createElement(NeedList, { items: withIndexWay(s.needs, () => undefined) }));
      expect(shown, region).toContain(copy.customEntries.needs.fillIndex);
      expect(withIndexWay(s.needs, () => undefined).filter((x) => x.action !== undefined).map((x) => x.id), region).toEqual(["dividendTax"]);
    }
  });

  it("on an added index in a region with its yield, a fund whose answers are complete has its tax done, following the index, whose form says the range; a range its own answers open stays one", () => {
    const y = entered(3.1, "pct_per_year", t);
    const europe = refOfCustom({ id: "custom-europe", name: "MSCI Europe", added: t, region: "europe", dividendYield: y });
    const taxOn = (d: FundDraft, index: IndexRef) => must(stateOf(d, index).needs.find((x) => x.id === "dividendTax"), "the dividend tax item");
    const w = copy.customEntries.needs;
    // an Irish, a Luxembourg and an Israeli fund holding the shares, and a US one that pays out: the range is only the region's, the index
    // form's line for its kind
    const drafts = { IE: draftOf("europe-eur", "IE", { tracking: "physical" }), LU: draftOf("europe-eur", "LU", { tracking: "physical" }), IL: draftOf("manager", "IL", { tracking: "physical" }), US: draftOf("us-usd", "US", { tracking: "physical", payout: "distributing", yield: 1.2, perYear: 4 }) };
    for (const [country, d] of Object.entries(drafts)) {
      const item = taxOn(d, europe);
      expect(item.state, country).toBe("done");
      const html = renderToString(createElement(NeedList, { items: [item] }));
      expect(html.replace(/<[^>]+>/g, ""), country).toContain(w.dividendTaxByIndex.text);
      expect(html, country).toContain(`aria-label="${help.markLabel.replace("{about}", w.items.dividendTax)}"`);
      expect(html, country).not.toContain(kit.needStates.range);
      expect(html, country).not.toContain(w.dividendTax["tax-fund-dividend-range"]);
    }
    // what the fund itself is, or how it follows the index, opens or widens the range: another country, futures, a mix, or a swap, whose
    // deduction its own terms set (TXS-41, F-107)
    for (const d of [draftOf("europe-eur", "other", { tracking: "physical" }), draftOf("europe-eur", "IE", { tracking: "futures" }), draftOf("europe-eur", "IE", { tracking: "mixed" }), draftOf("europe-eur", "IE", { tracking: "swap" })]) {
      expect(taxOn(d, europe), `${d.country} ${String(d.tracking)}`).toMatchObject({ state: "range", note: w.dividendTax["tax-fund-dividend-range"] });
    }
    // a US fund that keeps its income: its own answer, said on its checklist (the index's form never says it)
    expect(taxOn(draftOf("us-usd", "US", { tracking: "physical" }), europe)).toMatchObject({ state: "left-out", note: w.dividendTax["tax-fund-dividend-us-keeps"] });
    // one country with its claim settled: one figure, done, with nothing under it
    const japan = refOfCustom({ id: "custom-japan", name: "Nikkei 225", added: t, region: "country", country: "jp", dividendYield: y });
    const jp = taxOn(draftOf("europe-eur", "IE", { tracking: "physical" }), japan);
    expect(jp.state).toBe("done");
    expect(jp.note).toBeUndefined();
  });

  it("the gap to the index, when not entered, is named as not counted and the status names it; the spread, which no fund counts, is not in the list (the funds list says it once)", () => {
    const w = copy.customEntries.needs;
    const onExchange = stateOf(draftOf("us-usd", "US", { tracking: "swap", payout: "distributing", yield: 1.2, perYear: 4 }));
    expect(onExchange.needs.find((x) => x.id === "gap")).toMatchObject({ state: "left-out", note: w.gapNotEntered });
    expect(onExchange.needs.find((x) => (x.id as string) === "spread")).toBeUndefined();
    expect(onExchange.status).toBe("left-out");
    expect(onExchange.without).toEqual([w.without.gap]);
    // bought from its manager, a fund trades on no exchange (A-08): no spread, but the gap still
    const fromManager = stateOf(draftOf("manager", "IL", { tracking: "physical" }));
    expect(fromManager.needs.find((x) => (x.id as string) === "spread")).toBeUndefined();
    expect(fromManager.needs.find((x) => x.id === "gap")?.state).toBe("left-out");
    // a hedged fund's gap is missing: no price without it (F-92 (c))
    expect(stateOf(draftOf("us-usd", "US", { hedged: true })).needs.find((x) => x.id === "gap")).toMatchObject({ state: "missing", note: w.gap });
  });

  it("a gap entered with its index's version not said stands in where the net reading charges more than the gross one, and is done where the two charge alike (F-92 (d))", () => {
    const w = copy.customEntries.needs;
    const unsure = draftOf("europe-usd", "IE", { tracking: "physical", indexVersion: "unsure", gap: -0.5 });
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
    const s = stateOf(draftOf("europe-usd", "IE", { tracking: "physical" }), must(indexById(bundle, "index-msci-world"), "MSCI World"));
    expect(s.without).toContain(copy.customEntries.needs.without.dividendTaxPart);
    expect(s.without).not.toContain(copy.customEntries.needs.without.dividendTax);
  });

  it("a Luxembourg fund, which pays out or not, has the checklist of its Irish twin and no item, status or phone bar of its subscription tax, which its yearly fee holds; the fee's hint says so, resting on TXF-65", () => {
    for (const more of [{}, { payout: "distributing" as const, yield: 1.2, perYear: 4 as const }]) {
      const lu = stateOf(draftOf("europe-usd", "LU", { tracking: "physical", ...more }));
      const ie = stateOf(draftOf("europe-usd", "IE", { tracking: "physical", ...more }));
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
    for (const at of ["tase", "us-usd", "europe-eur"] as const) expect(itemOf({ ...draftOf(at, "IE"), country: null }, "country")?.state, at).toBe("missing");
    expect(itemOf(draftOf("tase", "other", { tracking: "swap" }), "country")?.state).toBe("done");
    expect(itemOf(draftOf("us-usd", "other", { tracking: "swap" }), "country")?.state).toBe("done");
  });
});

describe("a fund in euros on an index in dollars says so, and moves with the dollar like any fund on the index (F-65, F-94)", () => {
  const eur = fundAt("europe-eur", "IE", { tracking: "swap" }, SP, "custom-fund-eur-swap");
  const usd = fundAt("europe-usd", "IE", { tracking: "swap" }, SP, "custom-fund-usd-swap");
  const b = withCustomEntries(bundle, [eur, usd]);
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
  const index: CustomIndex = { id: "custom-shekel", name: "Shekel index", added: t };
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
    const b = withCustomEntries(bundle, [f]);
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
  const index: CustomIndex = { id: "custom-euro-stand-in", name: "Euro stand-in", added: t };
  const eur = fundAt("europe-eur", "IE", { tracking: "physical", unitPrice: { value: 100, unit: "eur" } }, index.id, "custom-fund-added-eur");
  const usd = fundAt("europe-usd", "IE", { tracking: "physical" }, index.id, "custom-fund-added-usd");
  const hedged = fundAt("europe-usd", "IE", { tracking: "physical", hedged: true, gapForm: "returns", gapReturns: { fund: 60, index: 64, years: 5 } }, index.id, "custom-fund-added-hedged");
  const b = withCustomEntries(bundle, [eur, usd, hedged], [index]);
  const ref = refOfCustom(index);
  const view = buildInvest({ bundle: b, index: ref, plan });
  const way = (id: string) => must(allFunds(view).find((f) => f.rec.id === id), id);
  const house = must(Object.keys(way(eur.id).byHouse).find((h) => [eur, usd, hedged].every((f) => "valueN" in (way(f.id).byHouse[h] ?? {}))), "a house that prices all three");

  it("the dollar's range against a hedged pick reaches the fund bought in dollars and not the one bought in euros", () => {
    expect(crossesWith(true, way(hedged.id), house)(way(usd.id))).toBe(true);
    expect(crossesWith(true, way(hedged.id), house)(way(eur.id))).toBe(false);
  });

  it("at the dollar's bound the euro fund's figure lists no dollar change; the dollar fund's does", () => {
    const bound = must(dollarBound(b, "hi"), "P-02's upper bound");
    const at = (fundId: string) => must(pairValueFigure({ bundle: b, index: ref, plan, fundId, providerId: house, fxChange: bound.value as number, about: fundId, dollarChange: bound }), fundId).computed_from?.inputs as Record<string, SiteValue>;
    expect(at(eur.id)[copy.kinds.dollarChangeInput]).toBeUndefined();
    expect(at(usd.id)[copy.kinds.dollarChangeInput]).toBe(bound);
  });
});

describe("funds on an index the person added that all lack its yield", () => {
  const index: CustomIndex = { id: "custom-us-two", name: "US", added: t, region: "us" };
  const funds = [fundAt("europe-usd", "IE", { tracking: "physical" }, index.id, "custom-fund-two-a"), fundAt("europe-usd", "IE", { tracking: "physical" }, index.id, "custom-fund-two-b")];
  const b = withCustomEntries(bundle, funds, [index]);
  const view = buildInvest({ bundle: b, index: refOfCustom(index), plan });
  const pick = must(pickOfHeadline(view), "a pair on the added index");
  const data = { rules: {}, terms: {}, dimensions: {}, today: t };
  // oxlint-disable-next-line react/no-children-prop -- ProvenanceProvider's props type requires `children`, which createElement's third argument does not meet in a .ts file
  const render = (el: React.ReactElement) => renderToString(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data, children: createElement(LabelSheetHost, null, el) })));
  const need = 'data-label="tax-fund-dividend-need-index"';
  it("carry the one chip of what the index lacks, which a line under the fund list says once, and no receipt", () => {
    expect(listChipsOf(view, b).map((l) => l.id)).toEqual(["tax-fund-dividend-need-index"]);
    const lists = render(createElement(PairLists, { view, bundle: b, plan, livePlan: plan, today: t, pick, chosen: false, onPick: () => undefined, moved: null }));
    expect(lists.split(need).length - 1).toBe(1);
    expect(lists).toContain(copy.lists.funds.allCarry);
    const receipt = render(createElement(PairReceipt, { view, bundle: b, plan, pick, chosen: true }));
    expect(receipt).not.toContain(need);
  });
});

describe("the tax at two ends on an index the person added, said once on the index where only its region opens them (F-107)", () => {
  const y = entered(3.1, "pct_per_year", t, copy.customEntries.fields.indexYield);
  const INDICES: CustomIndex[] = [
    { id: "custom-grid-europe", name: "MSCI Europe", added: t, region: "europe", dividendYield: y },
    { id: "custom-grid-world", name: "MSCI World", added: t, region: "world", dividendYield: y },
    { id: "custom-grid-japan", name: "Nikkei 225", added: t, region: "country", country: "jp", dividendYield: y },
    { id: "custom-grid-france", name: "CAC 40", added: t, region: "country", country: "fr", dividendYield: y },
  ];
  /** Funds of every kind on the index: holding the shares in each country F-107 (b) has a row for, and each answer that opens a range of its own. */
  const KINDS: [string, BuyAt, CountryAnswer, Partial<FundDraft>][] = [
    ["ie", "europe-usd", "IE", { tracking: "physical" }],
    ["lu", "europe-usd", "LU", { tracking: "physical" }],
    ["il", "manager", "IL", { tracking: "physical" }],
    ["us-pays", "us-usd", "US", { tracking: "physical", payout: "distributing", yield: 1.2, perYear: 4 }],
    ["futures", "europe-usd", "IE", { tracking: "futures" }],
    ["mixed", "europe-usd", "IE", { tracking: "mixed" }],
    ["swap", "europe-usd", "IE", { tracking: "swap" }],
    ["country", "europe-usd", "other", { tracking: "physical" }],
  ];
  /** A plan as the page runs it (`plan`'s rates): a small monthly one with nothing now, and a sum with no deposits. */
  const planOf = (amount: number, monthly: number, years: number): WorkbenchInputs => ({ ...plan, amountNow: amount, monthly, years, values: { ...plan.values, amount: entered(amount, "nis", t), monthly: entered(monthly, "nis_per_month", t), years: entered(years, "years", t) } });
  const PLANS: Record<string, WorkbenchInputs> = { small: planOf(0, 200, 5), lump: planOf(10_000, 0, 10) };
  const fundsOn = (index: CustomIndex) => KINDS.map(([kind, buyAt, country, more]) => fundAt(buyAt, country, more, index.id, `custom-fund-grid-${index.id}-${kind}`));
  const RANGE = "tax-fund-dividend-range";
  const rowRule = { ie: "TXF-54", lu: "TXF-55", il: "TXF-57", "us-pays": "TXF-56" } as const;

  for (const index of INDICES) {
    const b = withCustomEntries(bundle, fundsOn(index), [index]);
    const ref = refOfCustom(index);
    const rate = rulesRate(b);
    for (const [name, p] of Object.entries(PLANS)) {
      it(`${index.name}, the ${name} plan: a fund's chip of two ends follows what opens them, never the region alone, and its figure keeps its "~" either way`, () => {
        const view = buildInvest({ bundle: b, index: ref, plan: p });
        const typed = allFunds(view).filter((f) => f.rec.id.startsWith("custom-fund-grid-"));
        expect(typed.length).toBe(KINDS.length);
        for (const f of typed) {
          const seen = indexSeenBy(view.index, f.rec, b);
          const chip = labelsOf(view, f, b).some((l) => l.id === RANGE);
          const region = dividendTaxWhy(f.rec, seen, rate) === "region";
          // the chip shows exactly where the run is at two ends for a reason of the fund's own
          expect(chip, f.rec.id).toBe(dividendTaxLabel(f.rec, seen) === RANGE && !region);
          expect(rangeOfIndex(f.rec, seen, rate) !== null, f.rec.id).toBe(region);
          // the run's figure is at two ends wherever its label says so, region or not: its "~" says both, where no chip does
          for (const [house, at] of priced(f)) {
            const inside = (at.value.computed_from?.inputs as Record<string, SiteValue> | undefined)?.[copy.pair.fundInputs.insideTax];
            const ends = (inside?.labels ?? []).find((l) => "code" in l && l.code === "cautious" && l.ends !== undefined);
            expect(ends !== undefined, `${f.rec.id} at ${house}`).toBe(dividendTaxLabel(f.rec, seen) === RANGE);
            // a figure that carries an open question, a 0 among them, is said by the fund's label: never nothing (A-11 (3))
            if (inside?.flags?.length) expect(dividendTaxLabel(f.rec, seen), `${f.rec.id} at ${house}`).not.toBeNull();
            // a range's ends in its sheet are the figure's, rounded as it is
            if (ends && "ends" in ends && ends.ends) expect(inside?.value, `${f.rec.id} at ${house}`).toBe(Math.round(ends.ends.high * 100 * 1000) / 1000);
          }
        }
        // a region only where the index is one: on one country every fund that holds the shares has one figure
        expect(typed.some((f) => dividendTaxWhy(f.rec, indexSeenBy(view.index, f.rec, b), rate) === "region")).toBe(index.region !== "country");
        // the chip is a fund's own: never on every fund of the list, so never the list's line
        expect(listChipsOf(view, b).map((l) => l.id)).not.toContain(RANGE);
      }, 120_000);
    }
  }

  it("a fund whose range is the region's: the rules behind its checklist's \"?\" are its own row's of F-107 (b) over the index's countries, never another row's", () => {
    const [europe] = INDICES;
    if (!europe) throw new Error("the Europe index");
    const b = withCustomEntries(bundle, fundsOn(europe), [europe]);
    const rate = rulesRate(b);
    for (const [kind, rule] of Object.entries(rowRule)) {
      const rec = must(b.funds.find((f) => f.id === `custom-fund-grid-${europe.id}-${kind}`), kind);
      const r = must(rangeOfIndex(rec, refOfCustom(europe), rate), `${kind}'s range is the region's`);
      expect(r.rules[0], kind).toBe(rule);
      for (const other of Object.values(rowRule).filter((x) => x !== rule)) expect(r.rules, kind).not.toContain(other);
      // the UK's own 0% and the Netherlands' own rate read for the rows that take them (TXF-53)
      expect(r.rules, kind).toContain("TXF-53");
    }
  });

  it("the card check: a region fund's inside tax opens on its sheet with both ends and the region as why, as its chip did", () => {
    const [europe] = INDICES;
    if (!europe) throw new Error("the Europe index");
    // on the method's table, so what a refused claim does to each row's high end does not move with a refresh of the rules
    const b = withCustomEntries(fixed, fundsOn(europe), [europe]);
    const view = buildInvest({ bundle: b, index: refOfCustom(europe), plan: must(PLANS.small, "the small plan") });
    const data = { rules: {}, terms: {}, dimensions: {}, today: t };
    const place: CatchPlace = { today: t, figure: false, staleSaid: false, aheadSaid: false, onPage: (v) => v };
    const words = (html: string) => html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    const sheetText = (v: SiteValue) => words(renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data } as never, createElement(CatchSheet, { value: v, catches: catchesOf(v, place), exact: false, data: data as never, headId: "h", descId: "d" })))));
    // the region's own words, whatever the two ends: each country at the rate F-107 (b) counts for the fund's row, and whether a refused
    // claim leaves it more than the high end, which on the method's table it does for every row but Luxembourg's, whose high end is
    // Switzerland's 35%, above every domestic rate it claims below (TXF-53, TXF-55)
    const refusedOf = { ie: "above-high", lu: "within-high", il: "above-high", "us-pays": "above-high" } as const;
    const regionWords = (refused: "above-high" | "within-high") => numbers.insideTaxDoubt.region.text("", "", "region", refused).split("האזור שלהן. ")[1] ?? "";
    expect(regionWords("above-high")).not.toBe(regionWords("within-high"));
    for (const kind of ["ie", "lu", "il", "us-pays"] as const) {
      const f = must(allFunds(view).find((x) => x.rec.id === `custom-fund-grid-${europe.id}-${kind}`), kind);
      expect(labelsOf(view, f, b).some((l) => l.id === RANGE), kind).toBe(false);
      const [house, at] = must(priced(f)[0], `a house that prices ${kind}`);
      const inside = must((at.value.computed_from?.inputs as Record<string, SiteValue> | undefined)?.[copy.pair.fundInputs.insideTax], `${kind}'s inside tax at ${house}`);
      expect(catchesOf(inside, place).length, kind).toBeGreaterThan(0);
      expect(sheetText(inside), kind).toContain(regionWords(refusedOf[kind]));
      // never that every country accepts the fund's claim: a settled cell has none (TXF-55), and the UK withholds nothing by its own law
      expect(sheetText(inside), kind).not.toContain("המדינות מקבלות את הבקשה");
      // the ends as the figure rounds them, to the thousandth of a percent
      expect(sheetText(inside), kind).toContain(fmt.pctNonZero(must(inside.value as number | null, "the figure")));
    }
  });

  it("the card check: a fund of another country, holding the shares, opens its inside tax on its sheet with why its ends are the rows its kind allows wherever its chip of two ends shows; no other fund's sheet says it", () => {
    const data = { rules: {}, terms: {}, dimensions: {}, today: t };
    const place: CatchPlace = { today: t, figure: false, staleSaid: false, aheadSaid: false, onPage: (v) => v };
    const words = (html: string) => html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    const sheetText = (v: SiteValue) => words(renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data } as never, createElement(CatchSheet, { value: v, catches: catchesOf(v, place), exact: false, data: data as never, headId: "h", descId: "d" })))));
    // the doubt's own words, after its two ends: the country chosen is one the site has no rates for
    const noRow = numbers.insideTaxDoubt["country-no-row"].text("", "", "whole").split("הקצה שמשאיר לכם פחות. ")[1] ?? "";
    expect(noRow).not.toBe("");
    const shown: string[] = [];
    for (const index of INDICES) {
      const b = withCustomEntries(bundle, fundsOn(index), [index]);
      const view = buildInvest({ bundle: b, index: refOfCustom(index), plan: must(PLANS.small, "the small plan") });
      for (const [kind] of KINDS) {
        const f = must(allFunds(view).find((x) => x.rec.id === `custom-fund-grid-${index.id}-${kind}`), `${index.name} ${kind}`);
        const at = priced(f)[0];
        if (!at) continue;
        const inside = (at[1].value.computed_from?.inputs as Record<string, SiteValue> | undefined)?.[copy.pair.fundInputs.insideTax];
        const says = !!inside && sheetText(inside).includes(noRow.slice(0, 40));
        // where the rows its kind allows bear one rate there (one country whose cell is the same for each), it is one figure, with no chip
        const chip = labelsOf(view, f, b).some((l) => l.id === RANGE);
        expect(says, `${index.name} ${kind}`).toBe(kind === "country" && chip);
        if (says) shown.push(index.name);
      }
    }
    expect(shown.length).toBeGreaterThan(0);
  });

  it("the card check: on France's companies, a fund whose 0 is a claim held open opens its inside tax of 0 on its sheet with that question (F-107, A-11 (3))", () => {
    const france = must(INDICES.find((x) => x.country === "fr"), "the France index");
    // on the method's table, whose France cell for these rows is 0 on a claim held open
    const b = withCustomEntries(fixed, fundsOn(france), [france]);
    const view = buildInvest({ bundle: b, index: refOfCustom(france), plan: must(PLANS.small, "the small plan") });
    const data = { rules: {}, terms: {}, dimensions: {}, today: t };
    const place: CatchPlace = { today: t, figure: false, staleSaid: false, aheadSaid: false, onPage: (v) => v };
    const words = (html: string) => html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    const sheetText = (v: SiteValue) => words(renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data } as never, createElement(CatchSheet, { value: v, catches: catchesOf(v, place), exact: false, data: data as never, headId: "h", descId: "d" })))));
    for (const [kind, flag] of [["ie", "TXF-OQ29"], ["lu", "TXF-OQ29"], ["il", "TXF-OQ30"]] as const) {
      const f = must(allFunds(view).find((x) => x.rec.id === `custom-fund-grid-${france.id}-${kind}`), kind);
      const [house, at] = must(priced(f)[0], `a house that prices ${kind}`);
      const inside = must((at.value.computed_from?.inputs as Record<string, SiteValue> | undefined)?.[copy.pair.fundInputs.insideTax], `${kind}'s inside tax at ${house}`);
      expect(inside.value, kind).toBe(0);
      expect(inside.flags, kind).toEqual([flag]);
      expect(sheetText(inside), kind).toContain(must(flags[flag], flag).line);
    }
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
    const b = withCustomEntries(bundle, [f]);
    const index = must(indexById(b, ta), "TA-125");
    const typed = priced(must(fundWayAt({ bundle: b, index, plan, fundId: f.id }), "the typed fund on TA-125"));
    expect(typed.length).toBeGreaterThan(0);
    for (const [house, at] of typed) expect(at.value.labels, house).toContainEqual({ code: "reading", ruleId: "TXS-24" });
    const collected = must(allFunds(buildInvest({ bundle, index: must(indexById(bundle, ta), "TA-125"), plan })).find((x) => x.rec.domicile === "IL" && priced(x).length > 0), "a collected Israeli fund priced on TA-125");
    for (const [house, at] of priced(collected)) expect(at.value.labels ?? [], `${collected.rec.id} at ${house}`).not.toContainEqual({ code: "reading", ruleId: "TXS-24" });
    expect(must(bundle.rules.find((r) => r.id === "TXS-24"), "TXS-24's record").reading_he).toBeTruthy();
  });
});
