// The one parse of a typed fund's draft (`parseFund`): what a save still needs, why a fund can't be added at all, and the fund it saves; the
// answers the fund's number leaves possible and the pages it opens (fund-number.ts, fund-id.ts); and a document saved when an added index
// asked its region, yield and publisher, read now (state.ts `readState`).
import { describe, expect, it } from "vitest";
import { blockOf, missingOf, parseFund, validCustomFunds, withCustomEntries, type FundContext, type FundDraft } from "./custom-entries";
import { buyChoices, countryChoices } from "./fund-number";
import { justEtfUrl, readFundNumber, taseUrl } from "./fund-id";
import { readState } from "./state";
import { buildIndicesBundle } from "./providers.server";
import { draftOf, indexYearsOf, yearsLagging } from "./typed-fund-fixtures";
import { entered } from "./value";

const t = "2026-12-05";
const years = indexYearsOf(t, [20, 9, 16, -9.5]);
const onAdded: FundContext = { others: [], id: "custom-fund-new", indexId: "custom-europe", on: { kind: "years", index: years }, asksHedge: true, today: t, before: null };
/** An Irish fund bought in Europe in euros on the added index, every answer given, trailing the index by 0.3 points a year. */
const whole: FundDraft = { ...draftOf(null, { buyAt: "europe-eur", country: "IE" }, false, years), name: "Irish", number: "IE00B4K48X80", fixed: 0.12, hedged: false, payout: "accumulating", unitPrice: { value: 40, unit: "eur" }, years: yearsLagging(years, 0.3), yearsCurrency: "EUR", launched: "2009" };

describe("the one parse of a fund's draft on an index the person added", () => {
  it("with every answer it is the fund, measured by its four years, with no way of following asked", () => {
    const r = parseFund(whole, onAdded);
    if (r.kind !== "complete") throw new Error(JSON.stringify(r));
    expect(r.fund.measure.kind).toBe("years");
    expect(r.fund.measure.kind === "years" ? r.fund.measure.years.map((y) => [y.year, y.fund.value]) : null).toEqual([[2025, 19.7], [2024, 8.7], [2023, 15.7], [2022, -9.8]]);
    expect(r.fund.number).toBe("IE00B4K48X80");
  });
  it("needs its number, each of the index's years, and a paying-out fund's yield and how often", () => {
    expect(missingOf({ ...whole, number: "" }, onAdded)).toEqual(["number-none"]);
    expect(missingOf({ ...whole, number: "IE00B4K48X8" }, onAdded)).toEqual(["number-none"]);
    expect(missingOf({ ...whole, years: whole.years.slice(1) }, onAdded)).toEqual(["years-none"]);
    expect(missingOf({ ...whole, payout: "distributing" }, onAdded)).toEqual(["yield-none", "per-year-none"]);
    expect(missingOf(whole, { ...onAdded, on: { kind: "years", index: null } })).toEqual(["index-years-none"]);
  });
  it("a 0% fee is a fee, and a TASE security number is a number", () => {
    expect(missingOf({ ...whole, fixed: 0 }, onAdded)).toEqual([]);
    expect(missingOf({ ...whole, number: "1159250" }, onAdded)).toEqual([]);
  });
});

describe("why a fund can't be added: its own shape, with no fund", () => {
  it("a hedged fund on an index the person added", () => {
    expect(parseFund({ ...whole, hedged: true }, onAdded)).toMatchObject({ kind: "blocked", why: { kind: "hedged" } });
    // on a collected index a hedged fund is measured by its gap, as before
    expect(blockOf({ ...whole, hedged: true }, { kind: "answers" }, t)).toBeNull();
  });
  it("launched in or after the index's first year: no four full years", () => {
    expect(parseFund({ ...whole, launched: "2023" }, onAdded)).toMatchObject({ kind: "blocked", why: { kind: "young", launched: 2023 } });
    // a year alone can't say a fund launched on the first day of the index's first year has all of it, so that year blocks too
    expect(blockOf({ ...whole, launched: "2022" }, onAdded.on, t)).toEqual({ kind: "young", launched: 2022 });
    expect(blockOf({ ...whole, launched: "2009" }, onAdded.on, t)).toBeNull();
  });
  it("registered in another country and paying out: what that country withholds from each distribution is not known", () => {
    const other = { ...whole, country: "other" as const, payout: "distributing" as const, yield: 1.3, perYear: 4 as const };
    expect(parseFund(other, onAdded)).toMatchObject({ kind: "blocked", why: { kind: "other-payout" } });
    expect(blockOf({ ...other, payout: "accumulating" }, onAdded.on, t)).toBeNull();
  });
  it("years that work out to a yearly gap beyond 100% either way", () => {
    expect(parseFund({ ...whole, years: yearsLagging(years, -150) }, onAdded)).toMatchObject({ kind: "blocked", why: { kind: "years-beyond" } });
    expect(blockOf({ ...whole, years: yearsLagging(years, 90) }, onAdded.on, t)).toBeNull();
  });
});

describe("the fund's number limits the answers drawn and opens its page", () => {
  it("a Tel Aviv security number is bought in Israel alone; an Israeli ISIN too, and registered in Israel alone", () => {
    expect(buyChoices(readFundNumber("1159250"))).toEqual(["manager", "tase"]);
    expect(buyChoices(readFundNumber("IL0011437006"))).toEqual(["manager", "tase"]);
    expect(countryChoices("tase", readFundNumber("IL0011437006"))).toEqual(["IL"]);
  });
  it("an ISIN of another country is never bought from a manager, and never registered in Israel", () => {
    const ie = readFundNumber("IE00B4K48X80");
    expect(buyChoices(ie)).toEqual(["tase", "us-usd", "europe-eur", "europe-usd"]);
    expect(countryChoices("tase", ie)).toEqual(["IE", "LU", "US", "other"]);
    // abroad, Israel is never an answer, whatever the number
    expect(countryChoices("europe-eur", readFundNumber(""))).toEqual(["IE", "LU", "US", "other"]);
  });
  it("opens the fund on justETF by its ISIN, and on the Tel Aviv exchange's sites by its security number, by its country and where it is bought", () => {
    const ie = readFundNumber("ie00b4k48x80");
    if (ie.kind !== "isin") throw new Error("an ISIN");
    expect(justEtfUrl(ie.isin)).toBe("https://www.justetf.com/en/etf-profile.html?isin=IE00B4K48X80");
    const n = readFundNumber("1159250");
    if (n.kind !== "tase") throw new Error("a security number");
    expect(taseUrl(n.number, { buyAt: null, country: "IL" })).toBe("https://maya.tase.co.il/he/funds/mutual-funds/1159250");
    expect(taseUrl(n.number, { buyAt: "manager", country: "IL" })).toBe("https://maya.tase.co.il/he/funds/mutual-funds/1159250");
    // an Israeli ETF's own page is on the market site: Maya's page of an ETF shows no data (1148162, 2026-12-06)
    expect(taseUrl(n.number, { buyAt: "tase", country: "IL" })).toBe("https://market.tase.co.il/he/market_data/etf/1159250/major_data");
    expect(taseUrl(n.number, { buyAt: null, country: null })).toBe("https://market.tase.co.il/he/market_data/security/1159250/major_data");
    expect(taseUrl(n.number, { buyAt: "tase", country: null })).toBe("https://market.tase.co.il/he/market_data/security/1159250/major_data");
    expect(taseUrl(n.number, { buyAt: "tase", country: "IE" })).toBe("https://market.tase.co.il/he/market_data/security/1159250/major_data");
  });
});

describe("a document saved when an added index asked its region, dividend yield and publisher (version 3)", () => {
  const pct = entered(2.88, "pct_per_year", "2026-11-01");
  const fee = entered(0.12, "pct_per_year", "2026-11-01");
  const old = {
    version: 3, goals: [], inputs: {}, holdings: [], uncatalogued: [], imports: [], savedComparisons: [],
    customIndices: [{ id: "custom-msci-europe", name: "MSCI Europe", added: "2026-11-01", region: "europe", dividendYield: pct, publisher: "msci" }],
    customFunds: [{ id: "custom-fund-old", name: "Old Irish", number: "IE00B4K48X80", indexId: "custom-msci-europe", kind: "abroad", exchange: "europe", tradesIn: "EUR", country: "IE", fixed: fee, variable: null, trustee: null, hedged: false, payout: "accumulating", yield: null, perYear: null, tracking: "physical", indexVersion: "net", added: "2026-11-01" }],
  };
  it("loads without error: the index is kept with no years, and its fund waits on them, never priced", () => {
    const r = readState(JSON.parse(JSON.stringify(old)), 3);
    if (!r.ok) throw new Error(JSON.stringify(r.refusal));
    const [index] = r.state.customIndices ?? [];
    expect(index).toEqual({ id: "custom-msci-europe", name: "MSCI Europe", added: "2026-11-01", years: null });
    const funds = validCustomFunds(old.customFunds);
    expect(funds.map((f) => ("incomplete" in f ? [f.id, f.tracking, f.years] : [f.id]))).toEqual([["custom-fund-old", null, []]]);
    const bundle = buildIndicesBundle();
    expect(withCustomEntries(bundle, funds, r.state.customIndices ?? []).funds.some((f) => f.id === "custom-fund-old")).toBe(false);
  });
});
