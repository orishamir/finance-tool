// F-107 and F-133: the tax a fund bears on what it receives from its index (A-11), by fund country and company country from the rule
// files, the net index's deduction, a fund's gap measured from it, and the two ends of a fund the site does not know.
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  comparedYears,
  deductionOverPeriod,
  deductionOverYears,
  dividendsOf,
  fundOf,
  gapFromNet,
  heldCaseOf,
  heldDividendTax,
  INSIDE_TAX_ROWS,
  insideTaxEnds,
  insideTaxCaseOf,
  insideTaxEndsLabel,
  insideTaxOf,
  netDeduction,
  netYearsCase,
  partsScope,
  publisherReading,
  placeBearsNothing,
  recordDistribution,
  REGION_COUNTRIES,
  runSecurities,
  shortfallBeyondFees,
  sumFees,
  usDividendsOf,
  type AddedDividends,
  type InsideTax,
  type RateOf,
} from "../src/index.ts";
import { context, loadRules } from "./golden/harness.ts";

function must<T>(v: T | null | undefined, what: string): T {
  if (v === null || v === undefined) throw new Error(`missing: ${what}`);
  return v;
}

const rules = loadRules();
const ctx = context(rules);
const read = (p: string) => JSON.parse(readFileSync(new URL(`../../../data/${p}`, import.meta.url), "utf8"));
const sp500 = read("instruments/exposures/index-sp500.json");
const world = read("instruments/exposures/index-msci-world.json");
const acwi = read("instruments/exposures/index-msci-acwi.json");
const nasdaq = read("instruments/exposures/index-nasdaq100.json");
const ishares = read("funds/ie00b5bmr087@2026-11-07.json"); // Irish, holds the shares
const swap = read("funds/1183441@2026-11-07.json"); // Irish, a swap on the S&P 500
/**
 * An index whose net deduction is not known, with parts the site holds: the S&P 500's US part without its net rule. No collected index is
 * one today (the NASDAQ-100 has no part), so the cases F-133 (d) keeps for one are held on this.
 */
const { net_deduction_rule: _spNet, ...noNet } = sp500;

/** A rule figure as the rule file holds it, as a fraction: the rates the method's worked examples rest on. */
const rate: RateOf = (rule, figure) => {
  const v = rules.find((r) => r.id === rule)?.figures?.[figure] as { value: number } | undefined;
  if (!v) throw new Error(`no figure ${rule} ${figure}`);
  return v.value / 100;
};
/**
 * F-107 (b)'s table as docs/method.md prints it, as a rate: what a test of the logic runs on, so that a refresh of data/rules/ never moves
 * it. The site's tests hold the same table (site/app/lib/method-rates-fixtures.ts).
 */
const METHOD_TABLE: Record<string, Record<string, number>> = {
  "TXF-53": { us: 30, uk: 0, ch: 35, fr: 25, de: 26.375, nl: 15, jp: 15.315, ca: 25 },
  "TXF-16": { irish_fund_us_dividend_treaty_rate: 15 },
  "TXF-54": { ch_accepted: 15, fr_accepted: 0, de_accepted: 15 },
  "TXF-55": { fr_accepted: 0, de_accepted: 15 },
  "TXF-56": { us: 0, ch: 15, fr_treaty: 15, de_accepted: 15, jp_treaty: 10, ca_treaty: 15 },
  "TXF-57": { us_accepted: 25, ch_accepted: 15, fr_accepted: 0, de_accepted: 15 },
};
/** F-133 (e)'s publishers' rates as docs/method.md prints them: MSCI's "Foreign" column (TXF-59), S&P's US rate (ETF-126), with F-107 (b)'s table. */
const METHOD_NET: Record<string, Record<string, number>> = {
  "TXF-59": { us: 30, uk: 0, nl: 15, fr: 25, de: 26.375, ch: 35, jp: 15.315, ca: 25 },
  "ETF-126": { us: 30 },
};
const methodRate2: RateOf = (rule, figure) => {
  const v = METHOD_NET[rule]?.[figure] ?? METHOD_TABLE[rule]?.[figure];
  if (v === undefined) throw new Error(`the method has no ${rule} ${figure}`);
  return v / 100;
};
const methodRate: RateOf = (rule, figure) => {
  const v = METHOD_TABLE[rule]?.[figure];
  if (v === undefined) throw new Error(`the method's table has no ${rule} ${figure}`);
  return v / 100;
};
/** The method's worked index parts (F-107, F-133): MSCI USA's 1.13% on MSCI World's 72.77% and ACWI's 64.63%, the S&P 500 whole. */
const worldUs = [{ countries: ["us"] as const, yield: 0.0113, weight: 0.7277 }];
const acwiUs = [{ countries: ["us"] as const, yield: 0.0113, weight: 0.6463 }];
const sp500Us = [{ countries: ["us"] as const, yield: 0.0113, weight: 1 }];
const pct = (x: number) => x * 100;

describe("F-107 the tax a fund bears on what it receives from its index", () => {
  it("is each part's rate times its yield times its share, summed", () => {
    expect(heldDividendTax([{ rate: 0.15, yield: 0.0113, weight: 1 }])).toBeCloseTo(0.001695, 12);
    expect(heldDividendTax([{ rate: 0.15, yield: 0.0113, weight: 0.7277 }, { rate: 0.35, yield: 0.03, weight: 0.1 }])).toBeCloseTo(0.15 * 0.0113 * 0.7277 + 0.35 * 0.03 * 0.1, 12);
  });
  it("reads each fund country's row from the rule files: the method's worked rates, the claim accepted and the table's domestic end, % a year", () => {
    const held = (fund: "ireland" | "luxembourg" | "us" | "israel", parts: InsideTax["parts"]) => insideTaxEnds({ basis: { kind: "held", fund, ends: "both" }, parts }, rate);
    // the table's other end, the company country's own rate where the claim is refused (F-107 (b)), which no run charges
    const refused = (fund: "ireland" | "israel", parts: InsideTax["parts"]) => heldDividendTax(parts.map((p) => ({ rate: rate(...INSIDE_TAX_ROWS[fund].cells[must(p.countries[0], "a country")].high), yield: p.yield, weight: p.weight })));
    const ie = held("ireland", worldUs);
    expect(pct(ie.low)).toBeCloseTo(0.123345, 6);
    // one country: both ends are its one accepted rate (F-107, "On an index the person added")
    expect(ie.high).toBe(ie.low);
    expect(pct(refused("ireland", worldUs))).toBeCloseTo(0.24669, 6);
    expect(pct(held("ireland", acwiUs).low)).toBeCloseTo(0.109548, 5);
    expect(pct(refused("ireland", acwiUs))).toBeCloseTo(0.219096, 5);
    expect(pct(held("ireland", sp500Us).low)).toBeCloseTo(0.1695, 6);
    expect(pct(refused("ireland", sp500Us))).toBeCloseTo(0.339, 6);
    expect(pct(held("israel", sp500Us).low)).toBeCloseTo(0.2825, 6);
    expect(pct(refused("israel", sp500Us))).toBeCloseTo(0.339, 6);
    // Luxembourg's US rate is settled at 30% by its own list (TXF-55): one figure, no open end
    const lu = held("luxembourg", sp500Us);
    expect(pct(lu.low)).toBeCloseTo(0.339, 6);
    expect(lu.high).toBe(lu.low);
    expect(lu.open).toBeUndefined();
    // a US fund bears none on its US companies (TXF-56)
    expect(held("us", sp500Us).high).toBe(0);
  });
  it("bounds an added index's region over the countries read, each with the fund's claim accepted: an Irish fund on Europe at a 3% yield, 0 to 0.45% a year, flagged TXF-OQ29", () => {
    const region = (fund: "ireland" | "luxembourg" | "us" | "israel", r: keyof typeof REGION_COUNTRIES) => insideTaxEnds({ basis: { kind: "held", fund, ends: "both" }, parts: [{ countries: REGION_COUNTRIES[r], yield: 0.03, weight: 1 }] }, rate);
    const e = region("ireland", "europe");
    expect(e.low).toBe(0);
    expect(pct(e.high)).toBeCloseTo(0.15 * 3, 9);
    expect(e.flags).toContain("TXF-OQ29");
    expect(e.open).toEqual({ rule: "TXF-54", why: "region", parts: "region" });
    // the method's table: the whole world's dearest accepted rate for an Irish or an Israeli fund is Canada's 25%; a Luxembourg fund's is
    // Switzerland's 35%, which its own list settles (TXF-55); a US fund's 15%, in Europe and the world alike
    expect(pct(region("ireland", "world").high)).toBeCloseTo(0.25 * 3, 9);
    expect(pct(region("israel", "europe").high)).toBeCloseTo(0.15 * 3, 9);
    expect(pct(region("israel", "world").high)).toBeCloseTo(0.25 * 3, 9);
    expect(pct(region("luxembourg", "europe").high)).toBeCloseTo(0.35 * 3, 9);
    expect(pct(region("luxembourg", "world").high)).toBeCloseTo(0.35 * 3, 9);
    expect(pct(region("us", "europe").high)).toBeCloseTo(0.15 * 3, 9);
    expect(pct(region("us", "world").high)).toBeCloseTo(0.15 * 3, 9);
    for (const f of ["ireland", "luxembourg", "us", "israel"] as const) for (const r of ["europe", "world"] as const) expect(region(f, r).low, `${f} ${r}`).toBe(0);
    // the claim accepted at both ends, each claim's question stands on the figure: an Israeli fund on the world, the US row's and Canada's
    expect(region("israel", "world").flags).toEqual(expect.arrayContaining(["TXS-OQ24", "TXF-OQ30", "TXF-OQ29"]));
  });
  it("says where a refused claim leaves a region's fund more than the high end, on the method's table: an Irish, an Israeli or a US fund, never a Luxembourg one", () => {
    // a refused claim leaves the fund more than the high end where a claim held open is below a domestic rate above it (TXF-53): France's
    // 25% and Germany's 26.375% over a US fund's 15%, Switzerland's 35% over an Irish or Israeli fund's 15% or 25%; never for a Luxembourg
    // fund, whose high end is Switzerland's 35%, above every domestic rate it claims below (France's, Germany's)
    const labelOf = (fund: "ireland" | "luxembourg" | "us" | "israel", r: keyof typeof REGION_COUNTRIES) => {
      const t: InsideTax = { basis: { kind: "held", fund, ends: "both" }, parts: [{ countries: REGION_COUNTRIES[r], yield: 0.03, weight: 1 }] };
      return insideTaxEndsLabel(t, insideTaxEnds(t, methodRate), methodRate);
    };
    for (const r of ["europe", "world"] as const) {
      for (const f of ["ireland", "us", "israel"] as const) expect(labelOf(f, r), `${f} ${r}`).toMatchObject({ why: "region", refused: "above-high" });
      expect(labelOf("luxembourg", r), r).toMatchObject({ why: "region", refused: "within-high" });
    }
    expect(methodRate("TXF-53", "ch")).toBeGreaterThan(Math.max(methodRate("TXF-53", "fr"), methodRate("TXF-53", "de")));
    // and the cells' ownership holds on the live rules too: every rate the table names is a figure of its rule
    for (const [rule, figures] of Object.entries(METHOD_TABLE)) for (const f of Object.keys(figures)) expect(() => rate(rule, f), `${rule} ${f}`).not.toThrow();
  });
  it("reads an added index of one country read as that country's cell: Japan at a 2% yield, Luxembourg and Irish funds 15.315% × y, a US fund 10% × y, its claim accepted", () => {
    const japan: AddedDividends = { source: "added", place: { country: "jp" }, yield: 0.02 };
    const typed = { replication: "physical" as const, withholding: null, publishedGap: false, tracksNet: false, typed: true };
    const ends = (domicile: string, distribution: "accumulating" | "distributing" = "accumulating") => {
      const c = insideTaxOf({ ...typed, domicile, distribution }, japan, { net: null, gross: false });
      if (c.kind !== "counted") throw new Error(`${domicile}: ${c.kind}`);
      return { ...insideTaxEnds(c.tax, rate), scope: partsScope(c.tax) };
    };
    // F-107 (b)'s Japan column: Luxembourg 15.315% (TXF-55), Ireland 15.315% (no treaty read), one figure each, the whole index
    for (const domicile of ["LU", "IE"]) {
      const e = ends(domicile);
      expect(pct(e.low), domicile).toBeCloseTo(15.315 * 0.02, 9);
      expect(e.high, domicile).toBe(e.low);
      expect(e.open, domicile).toBeUndefined();
      expect(e.scope, domicile).toBe("whole");
    }
    // Luxembourg's own list settles Japan's rate for its funds (TXF-55); the table stars Ireland's, whose treaty claim is open (TXF OQ29)
    expect(ends("LU").flags).toEqual([]);
    expect(ends("IE").flags).toEqual(["TXF-OQ29"]);
    // a US fund that pays out: the treaty's 10%, its claim accepted, one figure as for a collected fund, flagged with the cell's question
    // (F-107, "One reading, or two ends")
    const us = ends("US", "distributing");
    expect(pct(us.low)).toBeCloseTo(10 * 0.02, 9);
    expect(us.high).toBe(us.low);
    expect(us.open).toBeUndefined();
    expect(us.flags).toEqual(["TXF-OQ29"]);
  });
  it("flags a starred cell with its question alone, one figure at the domestic rate: Ireland and the US on the Netherlands TXF OQ29, Israel TXF OQ30", () => {
    const one = (fund: "ireland" | "us" | "israel" | "luxembourg", c: "nl" | "jp" | "ca") => insideTaxEnds({ basis: { kind: "held", fund, ends: "both" }, parts: [{ countries: [c], yield: 0.03, weight: 1 }] }, rate);
    const starred = [["ireland", "nl", "TXF-OQ29"], ["ireland", "jp", "TXF-OQ29"], ["ireland", "ca", "TXF-OQ29"], ["israel", "nl", "TXF-OQ30"], ["israel", "jp", "TXF-OQ30"], ["israel", "ca", "TXF-OQ30"], ["us", "nl", "TXF-OQ29"]] as const;
    for (const [fund, c, question] of starred) {
      const e = one(fund, c);
      expect(e.low, `${fund} ${c}`).toBe(e.high);
      expect(e.low, `${fund} ${c}`).toBeCloseTo(rate("TXF-53", c) * 0.03, 12);
      expect(e.open, `${fund} ${c}`).toBeUndefined();
      expect(e.flags, `${fund} ${c}`).toEqual([question]);
    }
    // a cell Luxembourg's list settles carries none
    for (const c of ["nl", "jp", "ca"] as const) expect(one("luxembourg", c).flags, c).toEqual([]);
  });
  it("cites Luxembourg's own list where it settles a domestic rate (TXF-55), beside the rates read", () => {
    const lu = insideTaxEnds({ basis: { kind: "held", fund: "luxembourg", ends: "both" }, parts: sp500Us }, rate);
    expect(lu.cites).toContain("TXF-55");
    expect(insideTaxEnds({ basis: { kind: "held", fund: "ireland", ends: "both" }, parts: sp500Us }, rate).cites).not.toContain("TXF-55");
  });
  it("holds every figure of TXF-53 to TXF-57 in its table, and every rate it names exists in the rule files", () => {
    const named = new Set(Object.values(INSIDE_TAX_ROWS).flatMap((row) => Object.values(row.cells).flatMap((c) => [c.low, c.high].map(([r, f]) => `${r}:${f}`))));
    for (const ref of named) {
      const [rule, figure] = ref.split(":") as [string, string];
      expect(rules.find((r) => r.id === rule)?.figures?.[figure], ref).toBeDefined();
    }
    for (const id of ["TXF-53", "TXF-54", "TXF-55", "TXF-56", "TXF-57"]) {
      const figures = Object.keys(must(rules.find((r) => r.id === id), id).figures ?? {});
      expect(figures.length, id).toBeGreaterThan(0);
      for (const f of figures) expect(named.has(`${id}:${f}`), `${id}:${f}`).toBe(true);
    }
    for (const [country, row] of Object.entries(INSIDE_TAX_ROWS)) expect(rules.some((r) => r.id === row.rule), country).toBe(true);
  });
  it("at the accepted rate alone, a collected fund carries the question that holds its claim open", () => {
    const e = insideTaxEnds({ basis: { kind: "held", fund: "ireland", ends: "accepted" }, parts: sp500Us }, rate);
    expect(e.high).toBe(e.low);
    expect(e.flags).toEqual(["TXF-OQ7"]);
    expect(insideTaxEnds({ basis: { kind: "held", fund: "israel", ends: "accepted" }, parts: sp500Us }, rate).flags).toEqual(["TXS-OQ24"]);
  });
});

describe("F-133 a net index's deduction, and a fund's gap measured from it", () => {
  it("is MSCI's rate on each part: MSCI World's US part 0.246690% a year, ACWI's 0.219096%", () => {
    expect(pct(netDeduction([{ rate: 0.3, yield: 0.0113, weight: 0.7277 }]))).toBeCloseTo(0.24669, 6);
    expect(pct(insideTaxEnds({ basis: { kind: "net", statement: "fund" }, parts: acwiUs, net: { source: "collected" as const, rule: "TXF-59" } }, rate).low)).toBeCloseTo(0.219096, 5);
  });
  it("is S&P's rate on the S&P 500 whole: 30% × 1.13% = 0.339% a year (ETF-126)", () => {
    expect(pct(insideTaxEnds({ basis: { kind: "net", statement: "reading" }, parts: sp500Us, net: { source: "collected" as const, rule: "ETF-126" } }, rate).low)).toBeCloseTo(0.339, 9);
  });
  it("raises the mean shortfall by the deduction, floored after, as the fund's whole cost beyond its fees: the method's worked Irish fund", () => {
    // fees 0.20%, led the net index by 0.05 points: s = −0.25%, s + D = −0.003310%, charged 0; fell 0.30 points short: s = 0.10%, charged
    // 0.346690% (F-133 (b), "What the method proves")
    expect(gapFromNet(-0.0025, 0.0024669)).toBe(0);
    expect(pct(gapFromNet(0.001, 0.0024669))).toBeCloseTo(0.34669, 9);
  });
  it("is one figure, max(0, s + D), whatever the fund's country or way: the method's worked funds on the S&P 500, % a year", () => {
    const base = { distribution: "accumulating" as const, withholding: null, publishedGap: false, tracksNet: false, typed: false };
    const sp = { source: "collected" as const, parts: sp500Us, netRule: "ETF-126" };
    // D = 30% × 1.13% = 0.339; led the net index by 0.20 at a fee of 0.07%: s = −0.27, 0.069; lagged it by 0.50: s = 0.43, 0.769
    for (const [s, cost] of [[-0.0027, 0.069], [0.0043, 0.769]] as const) {
      for (const domicile of ["IE", "LU", "US", "IL", "DE", "unknown"]) {
        for (const replication of ["physical", "swap", "futures", "mixed", null] as const) {
          for (const withholding of [null, 0.0005]) {
            const c = insideTaxOf({ ...base, domicile, replication, withholding }, sp, { net: { shortfall: s }, gross: false });
            const what = `${s} ${domicile} ${replication} ${withholding}`;
            if (c.kind !== "counted") throw new Error(`${what}: not counted`);
            const e = insideTaxEnds(c.tax, methodRate2);
            expect([e.low, e.high, e.open, e.flags], what).toEqual([0, 0, undefined, []]);
            expect(pct(must(e.gap, "the cost").high), what).toBeCloseTo(cost, 9);
            expect(must(e.gap, "the cost").low, what).toBe(must(e.gap, "the cost").high);
          }
        }
      }
    }
  });
  it("on an index the person added as MSCI's, in Europe, at a yield of 2.88%: D 0 to 35% × 2.88% = 1.008, the cost at two ends ranked at the high end", () => {
    const europe: AddedDividends = { source: "added", place: { region: "europe" }, yield: 0.0288, publisher: "msci" };
    const base = { distribution: "accumulating" as const, withholding: null, publishedGap: false, tracksNet: true, typed: true, replication: "physical" as const };
    // a Luxembourg fund holding the shares, TER 0.12%, that led the net index by 0.20: s = −0.32, 0 to 0.688; an Irish one, TER 0.12%, that
    // led it by 0.23: s = −0.35, 0 to 0.658
    for (const [domicile, s, high] of [["LU", -0.0032, 0.688], ["IE", -0.0035, 0.658]] as const) {
      const c = insideTaxOf({ ...base, domicile }, europe, { net: { shortfall: s }, gross: false });
      if (c.kind !== "counted") throw new Error(`${domicile}: not counted`);
      expect(c.tax).toMatchObject({ basis: { kind: "none" }, net: { rule: "TXF-59" } });
      const e = insideTaxEnds(c.tax, methodRate2);
      expect([e.low, e.high], domicile).toEqual([0, 0]);
      expect(pct(must(e.deduction, "D").low), domicile).toBe(0);
      expect(pct(must(e.deduction, "D").high), domicile).toBeCloseTo(1.008, 9);
      expect(must(e.gap, "the cost").low, domicile).toBe(0);
      expect(pct(must(e.gap, "the cost").high), domicile).toBeCloseTo(high, 9);
      expect(e.open, domicile).toEqual({ rule: "TXF-59", why: "net-region", parts: "region" });
      expect(insideTaxEndsLabel(c.tax, e, methodRate2), domicile).toEqual({ why: "net-region", parts: "region", low: 0, high: expect.closeTo(high / 100, 12) });
    }
  });
  it("reads an added index's deduction from its publisher: MSCI's own table (TXF-59), S&P's at TXF-53's rates through ETF-126, and none for another (F-133 (e), (d))", () => {
    const base = { domicile: "IE", distribution: "accumulating" as const, withholding: null, publishedGap: false, tracksNet: true, typed: true, replication: "physical" as const };
    const years = { net: { shortfall: 0 }, gross: false };
    const japan = (publisher?: "msci" | "sp-dji"): AddedDividends => ({ source: "added", place: { country: "jp" }, yield: 0.02, ...(publisher ? { publisher } : {}) });
    // one country: D = τ × y, 15.315% × 2% = 0.3063% at both publishers' rates, one figure, nothing open
    for (const publisher of ["msci", "sp-dji"] as const) {
      const c = insideTaxOf(base, japan(publisher), years);
      if (c.kind !== "counted") throw new Error(`${publisher}: not counted`);
      const e = insideTaxEnds(c.tax, methodRate2);
      expect(pct(must(e.gap, "the cost").high), publisher).toBeCloseTo(0.3063, 9);
      expect(must(e.gap, "the cost").low, publisher).toBe(must(e.gap, "the cost").high);
      expect(e.open, publisher).toBeUndefined();
    }
    const sp = insideTaxOf(base, japan("sp-dji"), years);
    expect(sp).toMatchObject({ kind: "counted", tax: { net: { rule: "ETF-126", rates: "TXF-53" } } });
    if (sp.kind === "counted") expect(insideTaxEnds(sp.tax, methodRate2).cites).toEqual(["ETF-126"]);
    // no publisher said: the dearer of (d)'s reading, 15.315% × 2% + max(0, 0), and (b)'s 0 + 0.3063 at each publisher, which tie, so (d)'s
    // stands, one figure with no doubt (F-133 (e))
    const unsaid = insideTaxOf(base, japan(), years);
    expect(unsaid).toMatchObject({ kind: "counted", tax: { basis: { kind: "publisher-not-said", reading: { kind: "held", fund: "ireland", ends: "accepted" } }, years: { shortfall: 0 } } });
    if (unsaid.kind !== "counted") throw new Error("not counted");
    const u = insideTaxEnds(unsaid.tax, methodRate2);
    expect([pct(u.low), pct(u.high), u.gap, u.publisherDoubt, publisherReading(unsaid.tax, methodRate2).at]).toEqual([expect.closeTo(0.3063, 9), expect.closeTo(0.3063, 9), { low: 0, high: 0 }, false, "reading"]);
  });
  it("never ranks a swap, futures or mixed fund on an added index better for saying less of its publisher: its cautious end bounds the publisher's deduction", () => {
    const base = { withholding: null, publishedGap: false, tracksNet: true, typed: true };
    const total = (c: ReturnType<typeof insideTaxOf>, s: number) => {
      if (c.kind !== "counted") return Math.max(0, s);
      const e = insideTaxEnds(c.tax, methodRate2);
      return e.high + (e.gap ? e.gap.high : Math.max(0, s));
    };
    for (const place of [{ region: "europe" as const }, { region: "world" as const }, { region: "us" as const }, { country: "jp" as const }, { country: "ch" as const }]) {
      for (const publisher of ["msci", "sp-dji"] as const) {
        for (const domicile of ["IE", "LU", "US", "IL", "unknown"]) {
          for (const replication of ["swap", "futures", "mixed"] as const) {
            for (const distribution of ["distributing", "accumulating"] as const) {
              for (const s of [-0.01, -0.003, 0, 0.004]) {
                const f = { ...base, domicile, replication, distribution };
                const y = { net: { shortfall: s }, gross: false };
                const said = total(insideTaxOf(f, { source: "added", place, yield: 0.025, publisher }, y), s);
                const unsaid = total(insideTaxOf(f, { source: "added", place, yield: 0.025 }, y), s);
                expect(unsaid, `${JSON.stringify(place)} ${publisher} ${domicile} ${replication} ${distribution} ${s}`).toBeGreaterThanOrEqual(said - 1e-12);
              }
            }
          }
        }
      }
    }
  });
});

describe("F-133 (e) an added index whose publisher is not said", () => {
  const base = { distribution: "accumulating" as const, withholding: null, publishedGap: false, tracksNet: true, typed: true };
  const europe = (publisher?: "msci" | "sp-dji", y = 0.025): AddedDividends => ({ source: "added", place: { region: "europe" }, yield: y, ...(publisher ? { publisher } : {}) });
  const years = (s: number) => ({ net: { shortfall: s }, gross: false });
  const counted = (c: ReturnType<typeof insideTaxOf>): InsideTax => {
    if (c.kind !== "counted") throw new Error(`not counted: ${c.kind}`);
    return c.tax;
  };
  it("charges the method's worked Irish fund, holding the shares in Europe at a yield of 2.5%, s = −0.30: MSCI said 0.575; not said the dearer of 0.375 and 0.575", () => {
    const fund = { ...base, domicile: "IE", replication: "physical" as const };
    const said = insideTaxEnds(counted(insideTaxOf(fund, europe("msci"), years(-0.003))), methodRate2);
    expect(pct(must(said.gap, "MSCI's cost").high)).toBeCloseTo(0.575, 9);
    const t = counted(insideTaxOf(fund, europe(), years(-0.003)));
    expect(t.basis).toEqual({ kind: "publisher-not-said", reading: { kind: "held", fund: "ireland", ends: "both" } });
    // (d)'s reading: 15% × 2.5% = 0.375 at its high end, beside max(0, −0.30) = 0
    expect(pct(insideTaxEnds({ basis: { kind: "held", fund: "ireland", ends: "both" }, parts: t.parts }, methodRate2).high)).toBeCloseTo(0.375, 9);
    const e = insideTaxEnds(t, methodRate2);
    expect([e.low, e.high, e.publisherDoubt, publisherReading(t, methodRate2).at]).toEqual([0, 0, true, "msci"]);
    expect(pct(must(e.gap, "the cost").high)).toBeCloseTo(0.575, 9);
    // charged at MSCI's reading as its own case has it, from max(0, s + 0) to its figure, its deduction the dearest publisher's reading and
    // not MSCI's rule: its "~" held open by the countries' own rates, and S&P's rule, compared, cited beside MSCI's rates (F-133 (e))
    expect(must(e.gap, "the cost").low).toBe(0);
    expect(e.open).toEqual({ rule: "TXF-53", why: "net-region", parts: "region" });
    expect(e.cites).toContain("ETF-126");
    expect(must(netYearsCase(t, methodRate2), "the case its years carry")).toMatchObject({ tax: { basis: { kind: "none" }, net: { rule: "TXF-59" } }, publisherDoubt: true });
  });
  it("charges (d)'s reading where it is dearer: a swap fund in Europe at 2.5% that led the net index, s = −0.30, at 0 to 0.875 beside max(0, s)", () => {
    const t = counted(insideTaxOf({ ...base, domicile: "IE", replication: "swap" }, europe(), years(-0.003)));
    expect(t.basis).toEqual({ kind: "publisher-not-said", reading: { kind: "cautious", why: "swap-deduction-unknown", funds: [] } });
    const e = insideTaxEnds(t, methodRate2);
    // (d): 35% × 2.5% = 0.875 + 0; MSCI's and S&P's: max(0, −0.30 + 0.875) = 0.575
    expect([e.low, pct(e.high), e.gap, e.publisherDoubt, publisherReading(t, methodRate2).at]).toEqual([0, expect.closeTo(0.875, 9), { low: 0, high: 0 }, true, "reading"]);
    expect(e.open).toEqual({ rule: "TXF-53", why: "swap-deduction-unknown", parts: "region" });
    expect(insideTaxEndsLabel(t, e, methodRate2)).toEqual({ why: "swap-deduction-unknown", parts: "region", low: 0, high: expect.closeTo(0.00875, 12) });
    expect(netYearsCase(t, methodRate2)).toBeNull();
  });
  it("charges a US fund that keeps its income the dearer of max(0, s) and (b) at each publisher: in Europe at 2.5%, s = −0.30, 0.575; s = −1.00, 0 with no doubt", () => {
    const fund = { ...base, domicile: "US", replication: "physical" as const };
    // (d) counts no tax of its own (TXF-50), so its reading is max(0, s) alone; (b): max(0, s + 35% × 2.5%) at MSCI's and S&P's high ends
    const t = counted(insideTaxOf(fund, europe(), years(-0.003)));
    expect(t.basis).toEqual({ kind: "publisher-not-said", reading: { kind: "us-keeps" } });
    const e = insideTaxEnds(t, methodRate2);
    expect([e.low, e.high, pct(must(e.gap, "the cost").high), e.publisherDoubt, publisherReading(t, methodRate2).at]).toEqual([0, 0, expect.closeTo(0.575, 9), true, "msci"]);
    // led the net index by more than any deduction: every reading charges 0, one figure with no doubt, at (d)'s
    const led = counted(insideTaxOf(fund, europe(), years(-0.01)));
    const l = insideTaxEnds(led, methodRate2);
    expect([l.low, l.high, l.gap, l.publisherDoubt, publisherReading(led, methodRate2).at]).toEqual([0, 0, { low: 0, high: 0 }, false, "reading"]);
    // with the publisher said, its years are (b)'s at that publisher's deduction, as for every fund (F-133 (b))
    expect(counted(insideTaxOf(fund, europe("msci"), years(-0.003))).basis).toEqual({ kind: "none" });
    // without years, or against the gross version, it is not counted, or counted in its gap, for its own reasons (TXF-50, F-133 (c))
    expect(insideTaxOf(fund, europe(), { net: null, gross: false })).toEqual({ kind: "not-counted", why: "us-keeps" });
    expect(insideTaxOf(fund, europe(), { net: null, gross: true })).toEqual({ kind: "gap-gross" });
  });
  it("labels the run with the doubt of a publisher not said only where the readings it compares differ", () => {
    const run = (t: InsideTax) =>
      runSecurities(
        {
          goal: { amountNow: 20_000, monthly: 500, months: 120 },
          market: { grossReturn: 0.07, inflation: 0.025, returnIn: "instrument", fxChange: 0 },
          fund: { kind: "foreign-fund", drag: { management: 0.001, insideTax: t } },
          tariff: { buy: { rate: 0.001, min: 5 }, sell: { rate: 0.001, min: 5 }, currency: { code: "USD", startRate: 3.7 } },
          profile: {},
        },
        ctx,
      );
    const fund = { ...base, domicile: "IE", replication: "physical" as const };
    const marked = (r: ReturnType<typeof run>) => r.labels.some((l) => l.code === "cautious" && l.publisher === "not-said");
    const unsaid = run(counted(insideTaxOf(fund, europe(), years(-0.003))));
    const msci = run(counted(insideTaxOf(fund, europe("msci"), years(-0.003))));
    expect(marked(unsaid)).toBe(true);
    expect(marked(msci)).toBe(false);
    // charged as MSCI's reading is, at its high end
    expect(unsaid.detail.trackingGap).toBeCloseTo(must(msci.detail.trackingGap, "MSCI's A-07"), 12);
    expect(unsaid.detail.insideTax).toBe(0);
    // a place every reading charges alike, the United Kingdom's 0: one figure, no doubt
    const uk = run(counted(insideTaxOf(fund, { source: "added", place: { country: "uk" }, yield: 0.03 }, years(0.001))));
    expect(marked(uk)).toBe(false);
  });
});

describe("F-133 (f) what the net index took off, from the index's own returns", () => {
  const base = { distribution: "accumulating" as const, withholding: null, publishedGap: false, tracksNet: true, typed: true, replication: "physical" as const };
  const europe = (publisher?: "msci" | "sp-dji"): AddedDividends => ({ source: "added", place: { region: "europe" }, yield: 0.0288, ...(publisher ? { publisher } : {}) });
  it("is the gross return's yearly rate less the net one's over a period, and the mean of gross less net year by year: the method's 5 years, net 40%, gross 45%, 0.753 a year", () => {
    expect(must(deductionOverPeriod(45, 40, 5), "D")).toBeCloseTo(0.753, 3);
    expect(deductionOverPeriod(45, 40, 0)).toBeNull();
    expect(deductionOverYears([{ year: 2024, gross_pct: 10, net_pct: 9.5 }, { year: 2025, gross_pct: -4, net_pct: -4.6 }])).toBeCloseTo(0.55, 12);
    expect(deductionOverYears([])).toBeNull();
  });
  it("stands in place of the publisher's deduction on an added index with a region, one figure whatever the publisher: the Luxembourg fund 0.433, the Irish one 0.403", () => {
    const d = must(deductionOverPeriod(45, 40, 5), "D") / 100;
    for (const publisher of ["msci", "sp-dji", undefined] as const) {
      for (const [domicile, s, cost] of [["LU", -0.0032, 0.433], ["IE", -0.0035, 0.403]] as const) {
        const what = `${publisher ?? "not said"} ${domicile}`;
        const c = insideTaxOf({ ...base, domicile }, europe(publisher), { net: { shortfall: s }, gross: false, measured: d });
        if (c.kind !== "counted") throw new Error(`${what}: not counted`);
        expect(c.tax.basis, what).toEqual({ kind: "none" });
        expect(c.tax.net, what).toEqual({ source: "measured", deduction: d });
        const e = insideTaxEnds(c.tax, methodRate2);
        expect([e.low, e.high, e.open, e.publisherDoubt, e.cites, e.flags], what).toEqual([0, 0, undefined, undefined, [], []]);
        expect(must(e.deduction, "D"), what).toEqual({ low: d, high: d });
        expect(must(e.gap, "the cost").low, what).toBe(must(e.gap, "the cost").high);
        expect(pct(must(e.gap, "the cost").high), what).toBeCloseTo(cost, 3);
        expect(insideTaxEndsLabel(c.tax, e, methodRate2), what).toBeNull();
        expect(netYearsCase(c.tax, methodRate2), what).toEqual({ tax: c.tax, publisherDoubt: false });
      }
    }
  });
  it("is the whole cost of a US fund that keeps its income too, as (b) is, and is read nowhere else: not on one country, not without a gap against the net version", () => {
    const d = 0.00753;
    const us = insideTaxOf({ ...base, domicile: "US" }, europe(), { net: { shortfall: -0.0035 }, gross: false, measured: d });
    expect(us).toMatchObject({ kind: "counted", tax: { basis: { kind: "none" }, net: { source: "measured" } } });
    // one country: its deduction is τ × y, one figure already, and the method reads the gross return only on a region
    const japan = insideTaxOf({ ...base, domicile: "IE" }, { source: "added", place: { country: "jp" }, yield: 0.02, publisher: "msci" }, { net: { shortfall: 0 }, gross: false, measured: d });
    expect(japan).toMatchObject({ kind: "counted", tax: { net: { source: "publisher" } } });
    // a collected index reads its own rule
    const sp = insideTaxOf({ ...base, domicile: "IE" }, { source: "collected", parts: sp500Us, netRule: "ETF-126" }, { net: { shortfall: 0 }, gross: false, measured: d });
    expect(sp).toMatchObject({ kind: "counted", tax: { net: { source: "collected" } } });
    // with no years, or against gross, there is nothing to stand in for
    expect(insideTaxOf({ ...base, domicile: "IE" }, europe("msci"), { net: null, gross: true, measured: d })).toEqual({ kind: "gap-gross" });
  });
  it("is read from a typed fund's record only beside a gap the person said is against the net version", () => {
    const rec = (benchmark: "net" | "unstated" | "gross") => ({
      ...ishares,
      id: "custom-fund-f133f",
      domicile: "LU",
      tracking_record: undefined,
      fees: { ...ishares.fees, fixed_management: { ...ishares.fees.fixed_management, value: 0.12 }, tracking_difference_12m: null },
      entered_tracking: { benchmark, gap: { ...ishares.fees.fixed_management, value: 0.2 }, deduction: { ...ishares.fees.fixed_management, value: 0.753 } },
    });
    const dividends = europe("msci");
    const net = insideTaxCaseOf(rec("net"), { dividends, typed: true, published: false });
    expect(net).toMatchObject({ kind: "counted", tax: { net: { source: "measured", deduction: 0.00753 } } });
    if (net.kind !== "counted") throw new Error("not counted");
    expect(pct(must(insideTaxEnds(net.tax, methodRate2).gap, "the cost").high)).toBeCloseTo(0.433, 9);
    // not sure of the version: read at the net reading, at the publisher's deduction, as F-133 (f) is for a gap against the net version
    expect(insideTaxCaseOf(rec("unstated"), { dividends, typed: true, published: false })).toMatchObject({ kind: "counted", tax: { net: { source: "publisher" } } });
    expect(insideTaxCaseOf(rec("gross"), { dividends, typed: true, published: false })).toEqual({ kind: "gap-gross" });
  });
});

describe("F-133 (a), (e) a swap fund with no years on an added index whose publisher is said", () => {
  const base = { distribution: "distributing" as const, withholding: null, publishedGap: false, tracksNet: false, typed: true, replication: "swap" as const };
  const noYears = { net: null, gross: false };
  const counted = (c: ReturnType<typeof insideTaxOf>): InsideTax => {
    if (c.kind !== "counted") throw new Error(`not counted: ${c.kind}`);
    return c.tax;
  };
  it("bears the publisher's deduction: in Europe at 3%, 0 to 35% × 3% = 1.05 at MSCI's and at S&P's rates, ranked at the high end; in Japan at 2%, 0.3063, one figure", () => {
    for (const publisher of ["msci", "sp-dji"] as const) {
      for (const domicile of ["IE", "LU", "US", "IL", "unknown"]) {
        const c = insideTaxOf({ ...base, domicile }, { source: "added", place: { region: "europe" }, yield: 0.03, publisher }, noYears);
        if (c.kind !== "counted") throw new Error(`${publisher} ${domicile}: not counted`);
        expect(c.tax.basis, domicile).toEqual({ kind: "net", statement: "reading" });
        const e = insideTaxEnds(c.tax, methodRate2);
        expect([e.low, pct(e.high)], `${publisher} ${domicile}`).toEqual([0, expect.closeTo(1.05, 9)]);
        expect(e.open, `${publisher} ${domicile}`).toEqual({ rule: publisher === "msci" ? "TXF-59" : "ETF-126", why: "swap-region", parts: "region" });
        expect(e.cites, `${publisher} ${domicile}`).toEqual(publisher === "msci" ? ["TXS-41"] : ["TXS-41", "ETF-126"]);
        expect(insideTaxEndsLabel(c.tax, e, methodRate2), `${publisher} ${domicile}`).toEqual({ why: "swap-region", parts: "region", low: 0, high: expect.closeTo(0.0105, 12) });
      }
      const jp = insideTaxOf({ ...base, domicile: "IE", tracksNet: true }, { source: "added", place: { country: "jp" }, yield: 0.02, publisher }, noYears);
      if (jp.kind !== "counted") throw new Error(`${publisher} Japan: not counted`);
      expect(jp.tax.basis).toEqual({ kind: "net", statement: "entered" });
      const e = insideTaxEnds(jp.tax, methodRate2);
      expect([pct(e.low), pct(e.high), e.open]).toEqual([expect.closeTo(0.3063, 9), expect.closeTo(0.3063, 9), undefined]);
    }
  });
  it("labels the run of a swap fund that does not say what it measures against with the publisher's own net rule as the site's reading: MSCI's TXF-59, S&P's ETF-126", () => {
    for (const [publisher, rule] of [["msci", "TXF-59"], ["sp-dji", "ETF-126"]] as const) {
      const t = counted(insideTaxOf({ ...base, domicile: "IE" }, { source: "added", place: { country: "jp" }, yield: 0.02, publisher }, noYears));
      const run = runSecurities(
        {
          goal: { amountNow: 20_000, monthly: 500, months: 120 },
          market: { grossReturn: 0.07, inflation: 0.025, returnIn: "instrument", fxChange: 0 },
          fund: { kind: "foreign-fund", drag: { management: 0.001, insideTax: t } },
          tariff: { buy: { rate: 0.001, min: 5 }, sell: { rate: 0.001, min: 5 }, currency: { code: "USD", startRate: 3.7 } },
          profile: {},
        },
        ctx,
      );
      const readings = run.labels.filter((l) => l.code === "reading").map((l) => l.ruleId);
      expect(readings, publisher).toContain(rule);
      for (const other of ["TXF-59", "ETF-126", "ETF-49"].filter((r) => r !== rule)) expect(readings, publisher).not.toContain(other);
    }
  });
  it("stays at the cautious end with the publisher not said, its swap's side the highest own rate (TXF-53)", () => {
    const europe = (publisher?: "msci" | "sp-dji"): AddedDividends => ({ source: "added", place: { region: "europe" }, yield: 0.03, ...(publisher ? { publisher } : {}) });
    const c = counted(insideTaxOf({ ...base, domicile: "IE" }, europe(), noYears));
    expect(c.basis).toEqual({ kind: "cautious", why: "swap-deduction-unknown", funds: [] });
    const e = insideTaxEnds(c, methodRate2);
    // TXF-53's highest in Europe, Switzerland's 35% × 3% = 1.05, flagged for the countries not read
    expect([e.low, pct(e.high), e.open, e.flags, e.formulas]).toEqual([0, expect.closeTo(1.05, 9), { rule: "TXF-53", why: "swap-deduction-unknown", parts: "region" }, ["TXF-OQ29"], ["F-107"]]);
  });
  it("a futures, mixed or way-not-recorded fund with no years, the publisher said: its cautious end's swap side is the publisher's deduction at its high end, citing the publisher's rule (F-107)", () => {
    const at = (publisher: "msci" | "sp-dji" | undefined, place: AddedDividends["place"], replication: "futures" | "mixed" | null) =>
      counted(insideTaxOf({ ...base, domicile: "IE", replication }, { source: "added", place, yield: 0.03, ...(publisher ? { publisher } : {}) }, noYears));
    for (const publisher of ["msci", "sp-dji"] as const) {
      const rule = publisher === "msci" ? "TXF-59" : "ETF-126";
      // a futures fund in Europe at 3%: 0 to the publisher's D at its high end, 35% × 3% = 1.05, on the publisher's rule, F-133
      const fut = insideTaxEnds(at(publisher, { region: "europe" }, "futures"), methodRate2);
      expect([fut.low, pct(fut.high), fut.open, fut.flags, fut.formulas], publisher).toEqual([0, expect.closeTo(1.05, 9), { rule, why: "futures", parts: "region" }, [], ["F-133"]]);
      expect([pct(must(fut.deduction, "D").low), pct(must(fut.deduction, "D").high)], publisher).toEqual([0, expect.closeTo(1.05, 9)]);
      expect(fut.cites, publisher).toEqual(publisher === "msci" ? ["TXS-41"] : ["TXS-41", "ETF-126"]);
      // a mixed fund or one whose way is not recorded may also hold the shares: the Irish row's 15% × 3% = 0.45 is below the swap's side,
      // so it is ranked at 1.05, its open case on the row's rule (F-107), the publisher's rule cited for the swap's side
      for (const replication of ["mixed", null] as const) {
        const e = insideTaxEnds(at(publisher, { region: "europe" }, replication), methodRate2);
        expect([e.low, pct(e.high), e.open?.rule, e.formulas], `${publisher} ${replication}`).toEqual([0, expect.closeTo(1.05, 9), "TXF-54", ["F-107", "F-133"]]);
        if (publisher === "sp-dji") expect(e.cites, `${publisher} ${replication}`).toContain("ETF-126");
      }
      // in Japan at 3%, one country: the publisher's D, 15.315% × 3% = 0.45945, one figure of D
      const jp = insideTaxEnds(at(publisher, { country: "jp" }, "futures"), methodRate2);
      expect([pct(jp.high), jp.open?.rule, jp.deduction?.low === jp.deduction?.high], publisher).toEqual([expect.closeTo(0.45945, 9), rule, true]);
    }
    // not said, the same fund's swap side is TXF-53's highest own rate, uncited by any publisher
    const unsaid = insideTaxEnds(at(undefined, { region: "europe" }, "futures"), methodRate2);
    expect([pct(unsaid.high), unsaid.open?.rule, unsaid.formulas, unsaid.cites]).toEqual([expect.closeTo(1.05, 9), "TXF-53", ["F-107"], ["TXS-41"]]);
  });
});

describe("F-133 the net index's deduction over the parts", () => {
  it("reads a collected index's parts one company country each, and refuses a part that names more: a broken record", () => {
    const net = { source: "collected" as const, rule: "TXF-59" };
    const two = [{ countries: ["us", "uk"] as const, yield: 0.02, weight: 1 }];
    for (const basis of [{ kind: "net" as const, statement: "fund" as const }, { kind: "cautious" as const, why: "futures" as const, funds: [] }]) {
      expect(() => insideTaxEnds({ basis, parts: two, net }, methodRate2), basis.kind).toThrow(/one company country/);
    }
    expect(() => insideTaxEnds({ basis: { kind: "none" }, parts: two, net, years: { shortfall: 0 } }, methodRate2)).toThrow(/one company country/);
    // an added index's publisher reads a region's countries at two ends
    const e = insideTaxEnds({ basis: { kind: "net", statement: "reading" }, parts: two, net: { source: "publisher", publisher: "msci", rule: "TXF-59", rates: "TXF-59" } }, methodRate2);
    expect([pct(e.low), pct(e.high)]).toEqual([0, expect.closeTo(0.6, 9)]);
  });
});

describe("two ends", () => {
  it("say what of the index they are on: a region's countries, the US part of a wider index, or the whole", () => {
    expect(partsScope({ parts: [{ countries: REGION_COUNTRIES.europe, yield: 0.03, weight: 1 }] })).toBe("region");
    expect(partsScope({ parts: worldUs })).toBe("part");
    expect(partsScope({ parts: sp500Us })).toBe("whole");
    expect(insideTaxEnds({ basis: { kind: "held", fund: "ireland", ends: "both" }, parts: [{ countries: REGION_COUNTRIES.world, yield: 0.03, weight: 1 }] }, rate).open).toEqual({ rule: "TXF-54", why: "region", parts: "region" });
  });
  it("carry the doubt that holds them open exactly where the low end differs from the high", () => {
    const fundCountries = ["ireland", "luxembourg", "us", "israel"] as const;
    const one = (c: "jp" | "uk") => [{ countries: [c] as const, yield: 0.03, weight: 1 }];
    const parts: InsideTax["parts"][] = [worldUs, acwiUs, sp500Us, ...Object.values(REGION_COUNTRIES).map((countries) => [{ countries, yield: 0.03, weight: 1 }]), one("jp"), one("uk"), [{ countries: REGION_COUNTRIES.europe, yield: 0, weight: 1 }]];
    const cases: InsideTax[] = parts.flatMap((p) => {
      const single = p.every((x) => x.countries.length === 1);
      const net = single ? { net: { source: "collected" as const, rule: "TXF-59" } } : {};
      return [
        ...fundCountries.flatMap((fund) => [
          { basis: { kind: "held" as const, fund, ends: "both" as const }, parts: p },
          { basis: { kind: "held" as const, fund, ends: "accepted" as const }, parts: p },
        ]),
        ...(single ? [{ basis: { kind: "net" as const, statement: "fund" as const }, parts: p, ...net }] : []),
        { basis: { kind: "none" as const }, parts: p },
        ...[-0.01, 0, 0.002].flatMap((shortfall) => [{ basis: { kind: "none" as const }, parts: p, net: { source: "publisher" as const, publisher: "msci" as const, rule: "TXF-59", rates: "TXF-59" }, years: { shortfall } }, { basis: { kind: "none" as const }, parts: p, net: { source: "publisher" as const, publisher: "sp-dji" as const, rule: "ETF-126", rates: "TXF-53" }, years: { shortfall } }]),
      ];
    });
    for (const t of cases) {
      const e = insideTaxEnds(t, rate);
      expect(e.open !== undefined, JSON.stringify(t)).toBe(e.low !== e.high || (e.gap !== undefined && e.gap.low !== e.gap.high));
    }
  });
  it("are one figure, 0, on a place whose every country's own rate is 0, for every fund however it follows the index (TXF-53)", () => {
    const places = [...Object.entries(REGION_COUNTRIES).map(([region, countries]) => ({ place: { region: region as keyof typeof REGION_COUNTRIES }, countries })), ...["us", "uk", "ch", "fr", "de", "nl", "jp", "ca"].map((c) => ({ place: { country: c as "uk" }, countries: [c as "uk"] }))];
    const free = places.filter((x) => placeBearsNothing(x.place, rate));
    // the place bears nothing exactly where every country's domestic rate is 0, and some place read is one
    for (const x of places) expect(placeBearsNothing(x.place, rate), JSON.stringify(x.place)).toBe(x.countries.every((c) => rate("TXF-53", c) === 0));
    expect(free.length).toBeGreaterThan(0);
    for (const { countries } of free) {
      const p = [{ countries, yield: 0.03, weight: 1 }];
      const cases: InsideTax[] = (["ireland", "luxembourg", "us", "israel"] as const).map((fund) => ({ basis: { kind: "held" as const, fund, ends: "both" as const }, parts: p }));
      for (const t of cases) {
        const e = insideTaxEnds(t, rate);
        expect([e.low, e.high, e.open], JSON.stringify(t)).toEqual([0, 0, undefined]);
      }
    }
  });
});

describe("the case of each fund (method F-107, F-133)", () => {
  const base = { domicile: "IE", replication: "physical" as const, distribution: "accumulating" as const, withholding: null, publishedGap: false, tracksNet: false, typed: false };
  const noYears = { net: null, gross: false };
  it("reads the collected index: the S&P 500's US part with ETF-126, MSCI World's with TXF-59, the NASDAQ-100 none", () => {
    expect(dividendsOf(sp500)).toEqual({ source: "collected", parts: [{ countries: ["us"], ...must(usDividendsOf(sp500), "the S&P 500's US part") }], netRule: "ETF-126" });
    expect(dividendsOf(world).netRule).toBe("TXF-59");
    expect(dividendsOf(nasdaq).parts).toEqual([]);
  });
  it("charges every fund with years against a net index whose deduction is known from them, whatever way it follows it", () => {
    const years = { net: { shortfall: 0.001 }, gross: false };
    // the years carry the fund's whole cost beyond its fees, its tax among it: nothing beside them, however it holds the index (F-133 (b))
    for (const replication of ["physical", "swap", "futures", "mixed", null] as const) expect(insideTaxOf({ ...base, domicile: "IL", replication }, dividendsOf(world), years), String(replication)).toMatchObject({ kind: "counted", tax: { basis: { kind: "none" }, years: { shortfall: 0.001 } } });
    // the S&P 500's are counted so too, its deduction known (ETF-126); on an index whose deduction is not known, years change nothing (F-133
    // (d)): a swap fund runs at the cautious end, as with none
    for (const replication of ["swap", "mixed"] as const) expect(insideTaxOf({ ...base, domicile: "IL", replication }, dividendsOf(sp500), years), replication).toMatchObject({ kind: "counted", tax: { basis: { kind: "none" }, net: { rule: "ETF-126" }, years: { shortfall: 0.001 } } });
    expect(insideTaxOf({ ...base, domicile: "IL", replication: "swap" }, dividendsOf(noNet), years)).toEqual(insideTaxOf({ ...base, domicile: "IL", replication: "swap" }, dividendsOf(noNet), noYears));
    expect(insideTaxOf({ ...base, domicile: "IL", replication: "swap" }, dividendsOf(noNet), years)).toMatchObject({ kind: "counted", tax: { basis: { kind: "cautious", why: "swap-deduction-unknown" } } });
  });
  it("needs no record's own figure beside its years against a net index (F-133 (b)), and lets it stand alone only without them (F-107 (a))", () => {
    const years = { net: { shortfall: 0.001 }, gross: false };
    expect(insideTaxOf({ ...base, withholding: 0.0005 }, dividendsOf(world), years)).toMatchObject({ kind: "counted", tax: { basis: { kind: "none" }, years: { shortfall: 0.001 } } });
    expect(insideTaxOf({ ...base, withholding: 0.0005 }, dividendsOf(world), noYears)).toEqual({ kind: "own-figure" });
    expect(insideTaxOf({ ...base, withholding: 0.0005 }, dividendsOf(noNet), years)).toEqual({ kind: "own-figure" });
    // a published 12-month gap stands, whatever else the record holds (A-11 (2))
    expect(insideTaxOf({ ...base, publishedGap: true }, dividendsOf(world), noYears)).toEqual({ kind: "own-figure" });
  });
  it("keeps every case the method leaves not counted", () => {
    expect(insideTaxOf({ ...base, domicile: "US", distribution: "accumulating" }, dividendsOf(sp500), noYears)).toEqual({ kind: "not-counted", why: "us-keeps" });
    // a swap, futures or mixed fund on an index with no part whose yield the site holds
    for (const replication of ["swap", "futures", "mixed"] as const) expect(insideTaxOf({ ...base, domicile: "IL", replication }, dividendsOf(nasdaq), noYears), replication).toEqual({ kind: "not-counted", why: "synthetic" });
    expect(insideTaxOf(base, dividendsOf(nasdaq), noYears)).toEqual({ kind: "not-counted", why: "no-parts" });
    expect(insideTaxOf({ ...base, replication: null }, dividendsOf(nasdaq), noYears)).toEqual({ kind: "not-counted", why: "no-parts" });
    expect(insideTaxOf({ ...base, domicile: "LU", typed: true }, undefined, noYears)).toEqual({ kind: "not-counted", why: "no-parts" });
    // a fund of a country F-107 has no row for, on an index with no part: what the index lacks, as for any country
    expect(insideTaxOf({ ...base, domicile: "DE" }, dividendsOf(nasdaq), noYears)).toEqual({ kind: "not-counted", why: "no-parts" });
    expect(insideTaxOf({ ...base, domicile: "unknown", replication: "mixed" }, dividendsOf(nasdaq), noYears)).toEqual({ kind: "not-counted", why: "synthetic" });
    expect(insideTaxOf({ ...base, domicile: "IL" }, dividendsOf(sp500), { net: null, gross: true })).toEqual({ kind: "gap-gross" });
    // a US fund that keeps its income, with years against a gross index: its tax is counted in its gap, as any fund's (F-133 (c))
    expect(insideTaxOf({ ...base, domicile: "US", distribution: "accumulating" }, dividendsOf(sp500), { net: null, gross: true })).toEqual({ kind: "gap-gross" });
  });
  it("reads a swap fund with no years as paying its net index: the fund's statement where its own document names the net index, else the site's reading", () => {
    expect(insideTaxOf({ ...base, domicile: "IL", replication: "swap", tracksNet: true }, dividendsOf(world), noYears)).toMatchObject({ kind: "counted", tax: { basis: { kind: "net", statement: "fund" } } });
    expect(insideTaxOf({ ...base, domicile: "IL", replication: "swap" }, dividendsOf(world), noYears)).toMatchObject({ kind: "counted", tax: { basis: { kind: "net", statement: "reading" } } });
    expect(insideTaxOf({ ...base, domicile: "IL", replication: "swap", typed: true }, dividendsOf(world), noYears)).toMatchObject({ kind: "counted", tax: { basis: { kind: "net", statement: "reading" } } });
    expect(insideTaxOf({ ...base, domicile: "IL", replication: "swap", typed: true, tracksNet: true }, dividendsOf(world), noYears)).toMatchObject({ kind: "counted", tax: { basis: { kind: "net", statement: "entered" } } });
    // on the S&P 500 alike, its deduction known (ETF-126): a collected swap fund with no years whose record says nothing of its benchmark
    // on the site's reading, and a typed one
    expect(insideTaxOf({ ...base, domicile: "IL", replication: "swap" }, dividendsOf(sp500), noYears)).toMatchObject({ kind: "counted", tax: { basis: { kind: "net", statement: "reading" }, net: { rule: "ETF-126" } } });
    expect(insideTaxOf({ ...base, replication: "swap", typed: true }, dividendsOf(sp500), noYears)).toMatchObject({ kind: "counted", tax: { basis: { kind: "net", statement: "reading" } } });
  });
  it("runs a typed fund on the rule a collected fund with the same facts runs on, one reading (F-107, \"One reading, or two ends\")", () => {
    for (const exposure of [sp500, world, noNet]) {
      for (const replication of ["physical", "swap", "futures", "mixed", null] as const) {
        for (const domicile of ["IE", "LU", "US", "IL", "DE"]) {
          const f = { ...base, domicile, replication };
          const typed = insideTaxOf({ ...f, typed: true }, dividendsOf(exposure), noYears);
          const collected = insideTaxOf(f, dividendsOf(exposure), noYears);
          expect(typed, `${exposure.id} ${replication} ${domicile}`).toEqual(collected);
        }
      }
    }
    // the one thing a typed fund says of its own: that its index is the net one, the person's answer where a document's would stand
    expect(insideTaxOf({ ...base, replication: "swap", typed: true, tracksNet: true }, dividendsOf(sp500), noYears)).toMatchObject({ kind: "counted", tax: { basis: { kind: "net", statement: "entered" } } });
  });
  it("holds both ends only on a region whose countries' shares are not known, the claim's reading not settling where the dividends come from", () => {
    expect(insideTaxOf({ ...base, typed: true }, dividendsOf(sp500), noYears)).toMatchObject({ kind: "counted", tax: { basis: { kind: "held", fund: "ireland", ends: "accepted" } } });
    const europe: AddedDividends = { source: "added", place: { region: "europe" }, yield: 0.03 };
    expect(insideTaxOf({ ...base, typed: true }, europe, noYears)).toMatchObject({ kind: "counted", tax: { basis: { kind: "held", fund: "ireland", ends: "both" } } });
  });
});

describe("the cautious end: a fund whose holdings do not say what it bears, with no years against a net index (F-107)", () => {
  const base = { domicile: "IE", distribution: "accumulating" as const, withholding: null, publishedGap: false, tracksNet: false, typed: false };
  const noYears = { net: null, gross: false };
  const endsOf = (c: ReturnType<typeof insideTaxOf>) => {
    if (c.kind !== "counted") throw new Error(`not counted: ${JSON.stringify(c)}`);
    return insideTaxEnds(c.tax, rate);
  };
  const europe: AddedDividends = { source: "added", place: { region: "europe" }, yield: 0.03 };
  it("runs futures, mixed and a way not said at 0 to the swap's D on a collected index, ranked at D: the method's worked figures, % a year", () => {
    // on the S&P 500 an Israeli mixed fund, a futures fund of any country, an Irish fund whose record does not say: 0 to 0.339
    for (const f of [{ domicile: "IL", replication: "mixed" as const }, { domicile: "DE", replication: "futures" as const }, { domicile: "IE", replication: null }, { domicile: "US", replication: null, distribution: "distributing" as const }]) {
      const c = insideTaxOf({ ...base, ...f }, dividendsOf(sp500), noYears);
      const e = endsOf(c);
      expect(e.low, JSON.stringify(f)).toBe(0);
      expect(pct(e.high), JSON.stringify(f)).toBeCloseTo(pct(0.3 * must(usDividendsOf(sp500), "the S&P 500's part").yield), 9);
      expect(e.open?.parts, JSON.stringify(f)).toBe("whole");
    }
    // on the method's worked part of MSCI World: an Irish fund whose way is not recorded, the swap's 0.246690 above its held 0.123345
    const ie = insideTaxEnds({ basis: { kind: "cautious", why: "way-not-recorded", funds: ["ireland"] }, parts: worldUs, net: { source: "collected" as const, rule: "TXF-59" } }, rate);
    expect([ie.low, pct(ie.high)]).toEqual([0, expect.closeTo(0.24669, 6)]);
    expect(ie.open).toEqual({ rule: "TXF-54", why: "way-not-recorded", parts: "part" });
    expect(pct(must(ie.deduction, "D").high)).toBeCloseTo(0.24669, 6);
    const fut = insideTaxEnds({ basis: { kind: "cautious", why: "futures", funds: [] }, parts: acwiUs, net: { source: "collected" as const, rule: "TXF-59" } }, rate);
    expect(pct(fut.high)).toBeCloseTo(0.219096, 5);
    expect(fut.open).toEqual({ rule: "TXF-59", why: "futures", parts: "part" });
  });
  it("is never ranked better than the fund that holds the shares, nor than the swap fund, for every fund country and index", () => {
    for (const exposure of [sp500, world, acwi]) {
      for (const domicile of ["IE", "LU", "US", "IL"]) {
        const f = { ...base, domicile, distribution: "distributing" as const };
        const held = endsOf(insideTaxOf({ ...f, replication: "physical" }, dividendsOf(exposure), noYears)).high;
        const swapped = endsOf(insideTaxOf({ ...f, replication: "swap" }, dividendsOf(exposure), noYears)).high;
        for (const replication of ["futures", "mixed", null] as const) {
          const high = endsOf(insideTaxOf({ ...f, replication }, dividendsOf(exposure), noYears)).high;
          expect(high, `${exposure.id} ${domicile} ${replication}`).toBeGreaterThanOrEqual(Math.max(held, swapped) - 1e-15);
        }
      }
    }
    // on an added region, a fund that holds the shares at its greatest accepted rate, a way not said at the region's highest own rate
    for (const domicile of ["IE", "LU", "US", "IL"]) {
      const held = endsOf(insideTaxOf({ ...base, domicile, distribution: "distributing", replication: "physical", typed: true }, europe, noYears)).high;
      for (const replication of ["futures", "mixed", null] as const) {
        const high = endsOf(insideTaxOf({ ...base, domicile, distribution: "distributing", replication, typed: true }, europe, noYears)).high;
        expect(high, `${domicile} ${replication}`).toBeGreaterThanOrEqual(held);
      }
    }
  });
  it("on an index the person added, whose net deduction is not known, the swap's side is the highest own rate of its countries: Europe at 3%, 0 to 1.05% a year, flagged TXF-OQ29", () => {
    const e = endsOf(insideTaxOf({ ...base, replication: null, typed: true }, europe, noYears));
    expect(e.low).toBe(0);
    expect(pct(e.high)).toBeCloseTo(0.35 * 3, 9);
    expect(e.open).toEqual({ rule: "TXF-54", why: "way-not-recorded", parts: "region" });
    expect(e.flags).toEqual(["TXF-OQ29"]);
    // a place that bears nothing: one figure, 0, nothing open
    const uk: AddedDividends = { source: "added", place: { country: "uk" }, yield: 0.03 };
    for (const replication of ["futures", "mixed", null] as const) {
      const free = endsOf(insideTaxOf({ ...base, replication, typed: true }, uk, noYears));
      expect([free.low, free.high, free.open], String(replication)).toEqual([0, 0, undefined]);
    }
  });
  it("runs a fund of a country not said, or one F-107 has no row for, that holds the shares over the rows its kind allows, ranked at the dearest: on the S&P 500 0.1695 to 0.339 (Ireland's 15%, Luxembourg's 30%), % a year", () => {
    const sp = must(usDividendsOf(sp500), "the S&P 500's part").yield;
    for (const domicile of ["unknown", "other", "DE"]) {
      const c = insideTaxOf({ ...base, domicile, replication: "physical", typed: domicile !== "DE" }, dividendsOf(sp500), noYears);
      expect(c, domicile).toMatchObject({ kind: "counted", tax: { basis: { kind: "cautious", why: "country-no-row", funds: ["ireland", "luxembourg"] } } });
      const e = endsOf(c);
      expect(pct(e.low), domicile).toBeCloseTo(15 * sp, 9);
      expect(pct(e.high), domicile).toBeCloseTo(30 * sp, 9);
      expect(e.open, domicile).toEqual({ rule: "TXF-55", why: "country-no-row", parts: "whole" });
      // every row's open claim stands on the figure; Luxembourg's 30% is its own list's (TXF-55)
      expect(e.flags, domicile).toEqual(["TXF-OQ7"]);
      expect(e.cites, domicile).toEqual(["TXF-55"]);
    }
    // one that pays out may be a US fund, whose 0 on US companies is the low end (TXF-56)
    const pays = endsOf(insideTaxOf({ ...base, domicile: "unknown", distribution: "distributing", replication: "physical", typed: true }, dividendsOf(sp500), noYears));
    expect([pays.low, pct(pays.high)]).toEqual([0, expect.closeTo(30 * sp, 9)]);
    // an added region: its rows' least and greatest, Europe at 3% 0 to 1.05% (Luxembourg's Switzerland 35%), flagged TXF-OQ29
    const eu = endsOf(insideTaxOf({ ...base, domicile: "unknown", replication: "physical", typed: true }, europe, noYears));
    expect([eu.low, pct(eu.high)]).toEqual([0, expect.closeTo(0.35 * 3, 9)]);
    expect(eu.open).toEqual({ rule: "TXF-55", why: "country-no-row", parts: "region" });
    expect(eu.flags).toContain("TXF-OQ29");
    // one country whose every row bears the same: Japan at 2%, 15.315% × 2% = 0.3063% a year, one figure and nothing open
    const japan: AddedDividends = { source: "added", place: { country: "jp" }, yield: 0.02 };
    const jp = endsOf(insideTaxOf({ ...base, domicile: "unknown", replication: "physical", typed: true }, japan, noYears));
    expect([pct(jp.low), pct(jp.high), jp.open]).toEqual([expect.closeTo(0.3063, 9), expect.closeTo(0.3063, 9), undefined]);
  });
  it("runs a mixed fund, or one whose way is not said, of a country not said at 0 to the swap's side, never below its rows' dearest", () => {
    for (const replication of ["mixed", null] as const) {
      const c = insideTaxOf({ ...base, domicile: "unknown", replication, typed: true }, dividendsOf(sp500), noYears);
      expect(c, String(replication)).toMatchObject({ kind: "counted", tax: { basis: { kind: "cautious", funds: ["ireland", "luxembourg"] } } });
      const e = endsOf(c);
      expect(e.low).toBe(0);
      expect(pct(e.high)).toBeCloseTo(30 * must(usDividendsOf(sp500), "the S&P 500's part").yield, 9);
    }
  });
  it("runs a swap fund on an index whose net deduction is not known at 0 to the highest own rate of its countries: Europe at 3%, 0 to 1.05% a year; Japan at 2%, 0 to 0.3063%", () => {
    for (const domicile of ["IE", "LU", "US", "IL", "unknown"]) {
      const c = insideTaxOf({ ...base, domicile, distribution: "distributing", replication: "swap", typed: true }, europe, noYears);
      expect(c, domicile).toMatchObject({ kind: "counted", tax: { basis: { kind: "cautious", why: "swap-deduction-unknown", funds: [] } } });
      const e = endsOf(c);
      expect([e.low, pct(e.high)], domicile).toEqual([0, expect.closeTo(0.35 * 3, 9)]);
      expect(e.open, domicile).toEqual({ rule: "TXF-53", why: "swap-deduction-unknown", parts: "region" });
      expect(e.flags, domicile).toEqual(["TXF-OQ29"]);
    }
    const japan: AddedDividends = { source: "added", place: { country: "jp" }, yield: 0.02 };
    const jp = endsOf(insideTaxOf({ ...base, replication: "swap", typed: true }, japan, noYears));
    expect([jp.low, pct(jp.high)]).toEqual([0, expect.closeTo(0.3063, 9)]);
    // a collected index whose deduction is taken away: the S&P 500's own US rate, 30% × its yield
    const sp = endsOf(insideTaxOf({ ...base, replication: "swap" }, dividendsOf(noNet), noYears));
    expect([sp.low, pct(sp.high)]).toEqual([0, expect.closeTo(30 * must(usDividendsOf(sp500), "the S&P 500's part").yield, 9)]);
    // a place that bears nothing: one figure, 0
    const uk: AddedDividends = { source: "added", place: { country: "uk" }, yield: 0.03 };
    const free = endsOf(insideTaxOf({ ...base, replication: "swap", typed: true }, uk, noYears));
    expect([free.low, free.high, free.open]).toEqual([0, 0, undefined]);
  });
  it("never ranks a fund that says less of itself better than one that says it: a country not said against every country said, a swap on an added index against the shares held there", () => {
    for (const exposure of [dividendsOf(sp500), dividendsOf(world), europe]) {
      for (const distribution of ["accumulating", "distributing"] as const) {
        const said = ["IE", "LU", "US", "IL"].filter((d) => !(d === "US" && distribution === "accumulating"));
        const heldHigh = (domicile: string) => endsOf(insideTaxOf({ ...base, domicile, distribution, replication: "physical", typed: true }, exposure, noYears)).high;
        const notSaid = endsOf(insideTaxOf({ ...base, domicile: "unknown", distribution, replication: "physical", typed: true }, exposure, noYears)).high;
        for (const d of said.filter((x) => x !== "IL")) expect(notSaid, `${d} ${distribution}`).toBeGreaterThanOrEqual(heldHigh(d) - 1e-15);
        if (exposure === europe) {
          const swapped = endsOf(insideTaxOf({ ...base, distribution, replication: "swap", typed: true }, exposure, noYears)).high;
          for (const d of said) expect(swapped, `swap against ${d} ${distribution}`).toBeGreaterThanOrEqual(heldHigh(d) - 1e-15);
        }
      }
    }
  });
  it("runs a collected fund at its cautious end, labelled with both ends and why (F-107, \"One reading, or two ends\")", () => {
    const mixed = { ...ishares, id: "mixed", replication: { ...ishares.replication, method: "mixed" }, tracking_record: undefined, domicile: "IL" };
    const run = runSecurities(
      {
        goal: { amountNow: 20_000, monthly: 500, months: 120 },
        market: { grossReturn: 0.07, inflation: 0.025, returnIn: "instrument", fxChange: 0 },
        fund: fundOf(mixed, "israeli-fund", { dividends: dividendsOf(sp500) }).fund,
        tariff: { buy: { rate: 0.001, min: 5 }, sell: { rate: 0.001, min: 5 } },
        profile: {},
      },
      ctx,
    );
    const D = 0.3 * must(usDividendsOf(sp500), "the S&P 500's part").yield;
    expect(run.detail.insideTax).toBeCloseTo(D, 12);
    expect(run.labels).toContainEqual({ code: "cautious", ruleId: "TXF-57", ends: { low: 0, high: expect.closeTo(D, 12), why: "mixed", parts: "whole" } });
  });
});

describe("the run", () => {
  /** A run of the fund as the page runs it: by default a foreign fund; `kind` as a test gives it. */
  const runOf = (rec: typeof ishares, opts: { typed?: boolean; exposure?: typeof sp500; kind?: Parameters<typeof fundOf>[1] } = {}) => {
    const exposure = opts.exposure ?? sp500;
    return runSecurities(
      {
        goal: { amountNow: 20_000, monthly: 500, months: 120 },
        market: { grossReturn: 0.07, inflation: 0.025, returnIn: "instrument", fxChange: 0 },
        fund: fundOf(rec, opts.kind ?? "foreign-fund", { distribution: rec.distribution_policy === "distributing" ? recordDistribution(rec) : undefined, dividends: dividendsOf(exposure), typed: opts.typed }).fund,
        tariff: { buy: { rate: 0.001, min: 5 }, sell: { rate: 0.001, min: 5 }, currency: { code: "USD", startRate: 3.7 } },
        profile: {},
      },
      ctx,
    );
  };
  it("costs a collected Irish fund what the same figure written in the record costs, and names F-107, TXF-16 and TXF-OQ7", () => {
    // on an index whose deduction is not known, where the record's own figure stands alone (F-107 (a))
    const computed = runOf(ishares, { exposure: noNet });
    const written = runOf({ ...ishares, fees: { ...ishares.fees, fund_level_withholding_drag: { ...ishares.fees.fixed_management, value: 15 * sp500.us_dividends.yield.value / 100 } } }, { exposure: noNet });
    const none = runOf({ ...ishares, fees: { ...ishares.fees, fund_level_withholding_drag: { ...ishares.fees.fixed_management, value: 0 } } }, { exposure: noNet });
    expect(computed.nominal).toBeCloseTo(written.nominal, 6);
    expect(computed.nominal).toBeLessThan(none.nominal);
    expect(computed.formulas).toContain("F-107");
    expect(written.formulas).not.toContain("F-107");
    expect(computed.rules.map((r) => r.id)).toContain("TXF-16");
    expect(computed.flags.map((f) => f.code)).toContain("TXF-OQ7");
    expect(written.flags.map((f) => f.code)).not.toContain("TXF-OQ7");
  });
  it("charges a swap fund on the S&P 500 with years against its net index F-133 (b), w = 0: its years carry what its swap deducts", () => {
    expect(fundOf(swap, "tase-foreign-fund", { dividends: dividendsOf(sp500) }).fund.drag?.insideTax).toMatchObject({ basis: { kind: "none" }, net: { rule: "ETF-126" }, years: {} });
    // on an index whose deduction is not known it runs at the cautious end (F-133 (d), F-107)
    expect(fundOf(swap, "tase-foreign-fund", { dividends: dividendsOf(noNet) }).fund.drag?.insideTax?.basis).toEqual({ kind: "cautious", why: "swap-deduction-unknown", funds: [] });
  });
  it("puts the case in the drag and no longer calls the record's own figure uncollected; the record's figure or a published gap stands instead", () => {
    const { fund, notCollected } = fundOf(ishares, "foreign-fund", { dividends: dividendsOf(noNet) });
    expect(fund.drag?.insideTax?.basis).toEqual({ kind: "held", fund: "ireland", ends: "accepted" });
    expect(fund.drag?.foreignWithholding).toBeUndefined();
    expect(notCollected).not.toContain("fund_level_withholding_drag");
    // the record's own figure with no years against a net index: it stands, and the run counts nothing beside it (F-107 (a))
    const own = { ...ishares, fees: { ...ishares.fees, fund_level_withholding_drag: { ...ishares.fees.fixed_management, value: 0.2 } } };
    const d = must(fundOf(own, "foreign-fund", { dividends: dividendsOf(noNet) }).fund.drag, "the drag");
    expect(d.insideTax).toBeUndefined();
    expect(d.foreignWithholding).toBeCloseTo(0.002, 12);
    // a published 12-month gap may hold the tax already: no inside tax (A-11 (2))
    const published = { ...ishares, fees: { ...ishares.fees, tracking_difference_12m: { ...ishares.fees.fixed_management, value: 0.05 } } };
    const p = fundOf(published, "foreign-fund", { dividends: dividendsOf(noNet) });
    expect(p.fund.drag?.insideTax).toBeUndefined();
    expect(p.fund.drag?.foreignWithholding).toBeUndefined();
  });
  it("runs a typed fund that holds the shares at the accepted rate, flagged with its row's question, as the collected fund with its facts", () => {
    const facts = { ...ishares, tracking_record: undefined };
    const typed = runOf({ ...facts, id: "typed" }, { typed: true });
    const collected = runOf(facts);
    expect(typed.labels.some((l) => l.code === "cautious" && "ends" in l)).toBe(false);
    expect(typed.detail.insideTax).toBeCloseTo(15 * sp500.us_dividends.yield.value / 100 / 100, 12);
    expect(typed.flags.map((f) => f.code)).toContain("TXF-OQ7");
    expect(typed.real).toBeCloseTo(collected.real, 6);
  });
  it("raises a collected MSCI fund's A-07 by F-133 (b), and charges a swap fund with no years the net index's deduction", () => {
    const files = readdirSync(new URL("../../../data/funds/", import.meta.url)).filter((f) => f.endsWith(".json")).sort();
    const latest = new Map<string, ReturnType<typeof read>>();
    for (const f of files) { const r = read(`funds/${f}`); latest.set(r.id, r); }
    // MTF's MSCI World swap fund: its annual report names MSCI's net index as its tracking asset and prints no full year (F-133 (a))
    const swapNoYears = must(latest.get("5140165"), "5140165");
    expect(swapNoYears.tracking_record?.years).toEqual([]);
    const d = runOf(swapNoYears, { exposure: world });
    const worldUs = must(usDividendsOf(world), "MSCI World's US part");
    const D = netDeduction([{ rate: 0.3, ...worldUs }]);
    expect(d.detail.insideTax).toBeCloseTo(D, 12);
    expect(d.formulas).toContain("F-133");
    expect(d.labels.some((l) => l.code === "reading" && l.ruleId === "TXF-59")).toBe(false);
    // SWDA: its whole cost beyond its fees max(0, s + D), s its mean shortfall beyond the fees charged against the net index, with no tax of
    // its own beside it (F-133 (b))
    const swdaRec = must(latest.get("ie00b4l5y983"), "SWDA");
    const swda = runOf(swdaRec, { exposure: world });
    const s = must(shortfallBeyondFees(must(comparedYears(swdaRec.tracking_record), "SWDA's years"), sumFees(swdaRec)), "SWDA's shortfall");
    expect(swda.detail.insideTax).toBe(0);
    expect(swda.detail.trackingGap).toBeCloseTo(Math.max(0, s + D), 12);
    expect(swda.formulas).toContain("F-133");
    // Kesem's ACWI swap fund fell short of the net index, so its cost is s + D, above the floor, where a deduction left out would show
    const kesemRec = must(latest.get("1147362"), "1147362");
    const kesem = runOf(kesemRec, { exposure: acwi });
    const acwiUs = must(usDividendsOf(acwi), "ACWI's US part");
    const Dacwi = netDeduction([{ rate: 0.3, ...acwiUs }]);
    const sKesem = must(shortfallBeyondFees(must(comparedYears(kesemRec.tracking_record), "1147362's years"), sumFees(kesemRec)), "1147362's shortfall");
    expect(sKesem).toBeGreaterThan(0);
    expect(kesem.detail.insideTax).toBe(0);
    expect(kesem.detail.trackingGap).toBeCloseTo(sKesem + Dacwi, 12);
    // the record's own figure, with those years, is not needed: they carry the fund's tax (F-107 (a), F-133 (b))
    const own = runOf({ ...kesemRec, fees: { ...kesemRec.fees, fund_level_withholding_drag: { ...kesemRec.fees.fixed_management, value: 0.05 } } }, { exposure: acwi });
    expect(own.detail.insideTax).toBe(0);
    expect(own.detail.trackingGap).toBeCloseTo(sKesem + Dacwi, 12);
    expect(own.formulas).toContain("F-133");
  });
  it("charges every Irish fund on the S&P 500 that holds the shares and has years F-133 (b)'s max(0, s + D), its index's version stated or not, with nothing inside the fund beside it", () => {
    const files = readdirSync(new URL("../../../data/funds/", import.meta.url)).filter((f) => f.endsWith(".json")).sort();
    const latest = new Map<string, ReturnType<typeof read>>();
    for (const f of files) { const r = read(`funds/${f}`); latest.set(r.id, r); }
    const all = [...latest.values()].filter((x) => x.exposure_id === sp500.id);
    const checked: string[] = [];
    for (const rec of all) {
      if (rec.domicile !== "IE" || rec.replication?.method !== "physical" || !rec.tracking_record) continue;
      const drag = fundOf(rec, "foreign-fund", { dividends: dividendsOf(sp500) }).fund.drag;
      const t = drag?.insideTax;
      if (!t?.years) continue;
      expect(t.basis, rec.id).toEqual({ kind: "none" });
      const s = must(shortfallBeyondFees(must(comparedYears(rec.tracking_record), `${rec.id}'s years`), sumFees(rec)), `${rec.id}'s shortfall`);
      const D = netDeduction([{ rate: 0.3, ...must(usDividendsOf(sp500), "the S&P 500's US part") }]);
      // F-92's unraised A-07 is not charged beside it, and the run charges the years' whole cost, with no tax inside the fund beside it
      expect(drag?.tracking, rec.id).toBeUndefined();
      const run = runOf(rec, { kind: "foreign-fund" });
      expect(run.detail.trackingGap, rec.id).toBeCloseTo(Math.max(0, s + D), 12);
      expect(run.detail.insideTax, rec.id).toBe(0);
      checked.push(rec.id);
    }
    // ie0031442068's documents do not state its index's version: its years are read at the net version all the same (F-92 (d))
    expect(checked.sort()).toEqual(["1159250", "ie0031442068", "ie00b3xxrp09", "ie00b5bmr087", "ie00bfmxxd54"]);
  });
  /**
   * A fund typed with the facts of iShares' S&P 500 fund, its yearly fee 0.07%, and a gap entered as the person said it: its index's version
   * (`unstated` where they were not sure), its domicile and way of following as given (none: not said). The S&P 500's figures: y = 1.13%, D
   * = 30% × 1.13% = 0.339% (ETF-126), an Irish fund's w = 15% × 1.13% = 0.1695% (TXF-16), a Luxembourg fund's 30% × 1.13% = 0.339% (TXF-55).
   */
  const typedGap = (benchmark: "net" | "gross" | "unstated", gap: number, more: { domicile?: string; replication?: "physical" | "swap" | "futures" | "mixed" | null } = {}) => {
    const { tracking_record: _years, replication, ...facts } = ishares;
    const method = more.replication === undefined ? replication.method : more.replication;
    return { ...facts, id: "custom-fund-gap", domicile: more.domicile ?? "IE", ...(method ? { replication: { ...replication, method } } : {}), entered_tracking: { benchmark, gap: { ...ishares.fees.fixed_management, value: gap } } };
  };
  const costOf = (rec: ReturnType<typeof typedGap>) => {
    const run = runOf(rec, { typed: true });
    return { a07: must(run.detail.trackingGap, "A-07"), a11: must(run.detail.insideTax, "A-11"), labels: run.labels };
  };
  it("runs an entered gap whose index's version is not said at the net reading, the cautious end, and one against gross at the gross reading (F-92 (d))", () => {
    // tracking difference −0.50, fee 0.07%: s = 0.50% − 0.07% = 0.43%. Net: the fund's tax and gap together max(0, s + D) = 0.43 + 0.339 =
    // 0.769% a year, nothing beside it (F-133 (b)); gross: A-07 = max(0, s) = 0.43%, the fund's tax in its gap
    const net = costOf(typedGap("net", -0.5));
    expect(net.a07).toBeCloseTo(0.00769, 12);
    expect(net.a11).toBe(0);
    expect(net.labels.some((l) => l.code === "cautious")).toBe(false);
    const unsure = costOf(typedGap("unstated", -0.5));
    expect(unsure.a07).toBeCloseTo(0.00769, 12);
    expect(unsure.a11).toBe(0);
    expect(unsure.labels).toContainEqual({ code: "cautious", ruleId: "ETF-10", version: "not-said", gap: "entered" });
    const gross = costOf(typedGap("gross", -0.5));
    expect(gross.a07).toBeCloseTo(0.0043, 12);
    expect(gross.a11).toBe(0);
    expect(gross.labels.some((l) => l.code === "cautious")).toBe(false);
    // not sure never ranks better than either answer it could have given
    for (const g of [-2, -0.5, 0, 0.2, 1]) {
      const total = (b: "net" | "gross" | "unstated") => { const c = costOf(typedGap(b, g)); return c.a07 + c.a11; };
      expect(total("unstated"), String(g)).toBeGreaterThanOrEqual(total("net") - 1e-12);
      expect(total("unstated"), String(g)).toBeGreaterThanOrEqual(total("gross") - 1e-12);
    }
  });
  it("charges a net gap entered max(0, s + D) whatever the fund's country or way, one figure with no doubt (F-133 (b))", () => {
    // tracking difference +0.20 against the net index, fee 0.07%: s = −0.20% − 0.07% = −0.27%, s + D = 0.069%; −0.50: s + D = 0.769%
    for (const [gap, cost] of [[0.2, 0.00069], [-0.5, 0.00769]] as const) {
      for (const domicile of ["IE", "LU", "US", "IL", "unknown", "other", "DE"]) {
        for (const replication of ["physical", "swap", "futures", "mixed", null] as const) {
          const c = costOf(typedGap("net", gap, { domicile, replication }));
          const what = `${gap} ${domicile} ${replication}`;
          expect(c.a11, what).toBe(0);
          expect(c.a07, what).toBeCloseTo(cost, 12);
          expect(c.labels.some((l) => l.code === "cautious"), what).toBe(false);
        }
      }
    }
  });
  it("raises a fund that fell short of the S&P 500's net index by D: Harel's mixed fund 5127527, its cost s + D with nothing beside it", () => {
    const files = readdirSync(new URL("../../../data/funds/", import.meta.url)).filter((f) => f.endsWith(".json")).sort();
    const latest = new Map<string, ReturnType<typeof read>>();
    for (const f of files) { const r = read(`funds/${f}`); latest.set(r.id, r); }
    const harel = must(latest.get("5127527"), "5127527");
    const s = must(shortfallBeyondFees(must(comparedYears(harel.tracking_record), "5127527's years"), sumFees(harel)), "5127527's shortfall");
    const D = netDeduction([{ rate: 0.3, ...must(usDividendsOf(sp500), "the S&P 500's US part") }]);
    expect(s).toBeGreaterThan(0);
    const drag = must(fundOf(harel, "israeli-fund", { dividends: dividendsOf(sp500) }).fund.drag, "5127527's drag");
    expect(drag.insideTax?.basis).toEqual({ kind: "none" });
    // F-92's unraised A-07 is not charged beside F-133 (b)'s
    expect(drag.tracking).toBeUndefined();
    // the run, of the same kind, charges it so, with nothing inside the fund beside it
    const run = runOf(harel, { kind: "israeli-fund" });
    expect(run.detail.insideTax).toBe(0);
    expect(run.detail.trackingGap).toBeCloseTo(s + D, 12);
    expect(run.formulas).toContain("F-133");
  });
});

describe("an index that pays no dividend (method F-107, a yield typed as 0)", () => {
  const typed = { withholding: null, publishedGap: false, tracksNet: false, typed: true };
  const noYears = { net: null, gross: false };
  const places = [...Object.keys(REGION_COUNTRIES).map((region) => ({ region: region as keyof typeof REGION_COUNTRIES })), ...(["uk", "ch", "fr", "de", "nl", "jp", "ca"] as const).map((country) => ({ country }))];
  it("has nothing to tax, however the fund follows it and wherever it is registered: 0, one figure, no question open on it", () => {
    for (const place of places) {
      const zero: AddedDividends = { source: "added", place, yield: 0 };
      for (const domicile of ["IE", "LU", "US", "IL", "unknown"]) {
        for (const replication of ["physical", "swap", "futures", "mixed", null] as const) {
          const c = insideTaxOf({ ...typed, domicile, replication, distribution: "distributing" }, zero, noYears);
          const what = `${JSON.stringify(place)} ${domicile} ${replication}`;
          expect(c, what).toMatchObject({ kind: "counted", tax: { basis: { kind: "no-dividends" } } });
          if (c.kind !== "counted") continue;
          const e = insideTaxEnds(c.tax, rate);
          expect([e.low, e.high, e.open, e.flags], what).toEqual([0, 0, undefined, []]);
        }
      }
      // a US fund that keeps its income stays not counted, for its own reasons (TXF-50)
      expect(insideTaxOf({ ...typed, domicile: "US", replication: "physical", distribution: "accumulating" }, zero, noYears), JSON.stringify(place)).toEqual({ kind: "not-counted", why: "us-keeps" });
    }
  });
  it("is the case the index form shows for each fund country, at a 0 yield and at another (`heldCaseOf`, as `insideTaxOf` reads it)", () => {
    for (const place of places) {
      for (const y of [0, 0.02]) {
        const d: AddedDividends = { source: "added", place, yield: y };
        for (const [domicile, fund] of [["IE", "ireland"], ["LU", "luxembourg"], ["US", "us"], ["IL", "israel"]] as const) {
          const c = insideTaxOf({ ...typed, domicile, replication: "physical", distribution: "distributing" }, d, noYears);
          expect(c, `${JSON.stringify(place)} ${y} ${fund}`).toEqual({ kind: "counted", tax: heldCaseOf(fund, [{ countries: "region" in place ? REGION_COUNTRIES[place.region] : [place.country], yield: y, weight: 1 }]) });
        }
      }
    }
  });
});

describe("what a refused claim does to a region's high end, read with no record (`RuleBook.glance`)", () => {
  const europe: AddedDividends = { source: "added", place: { region: "europe" }, yield: 0.03 };
  const irish = { ...ishares, tracking_record: undefined, id: "irish-on-europe" };
  const runOn = (c: ReturnType<typeof context>) =>
    runSecurities(
      {
        goal: { amountNow: 20_000, monthly: 500, months: 120 },
        market: { grossReturn: 0.07, inflation: 0.025, returnIn: "instrument", fxChange: 0 },
        fund: fundOf(irish, "foreign-fund", { dividends: europe, typed: true }).fund,
        tariff: { buy: { rate: 0.001, min: 5 }, sell: { rate: 0.001, min: 5 }, currency: { code: "USD", startRate: 3.7 } },
        profile: {},
      },
      c,
    );
  // an Irish fund on Europe reads the UK's and the Netherlands' own rates (TXF-53) for its ends, and only looks at France's, Germany's and
  // Switzerland's, the rates where its claims there are refused
  const looked = ["fr", "de", "ch"];
  it("names none of the rates it only looks at among the run's inputs", () => {
    const run = runOn(ctx);
    const own = must(run.rules.find((r) => r.id === "TXF-53"), "TXF-53 among the run's rules");
    expect(own.figures.map((f) => f.name)).toEqual(expect.arrayContaining(["uk", "nl"]));
    for (const name of looked) {
      expect(own.figures.map((f) => f.name), name).not.toContain(name);
      for (const u of own.uses) expect(u.figures, `${name} on ${u.part}`).not.toContain(name);
    }
    expect(run.labels).toContainEqual(expect.objectContaining({ code: "cautious", ruleId: "TXF-54", ends: expect.objectContaining({ why: "region", refused: "above-high" }) }));
  });
  it("does not stop the run on a rate it only looks at that is past its date", () => {
    const stale = rules.map((r) => (r.id === "TXF-53" ? { ...r, figures: { ...r.figures, ch: { ...(r.figures?.ch as object), effective_to: "2000-01-01" } } } : r)) as typeof rules;
    const run = runOn(context(stale));
    expect(run.nominal).toBeCloseTo(runOn(ctx).nominal, 9);
  });
});
