// Cases from the finance review of the release 1 engine (2026-10-23): each pins a rule the golden
// scenarios do not reach.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { RuleRecord } from "@finance-tool/schema";
import {
  BlockedError,
  beneficiaryRelief,
  deductionValue,
  endValue,
  exitTax,
  fundOf,
  runPension,
  taxAtBrackets,
  type PensionInput,
  type PensionRelief,
  ruleBook,
  runBond,
  runDeposit,
  runMakam,
  runProvident,
  runSecurities,
  Tally,
  flagLeftOut,
  securitiesBlockedBy,
  surtax,
  type TaxIndexStatement,
  type GainTax,
  type RunResult,
  type SecuritiesInput,
} from "../src/index.ts";
import { context, loadRules, runDate } from "./golden/harness.ts";

const rules = loadRules();
const ctx = context(rules);
const codes = (r: { readonly flags: readonly { readonly code: string }[] }) => r.flags.map((f) => f.code);
const ids = (r: { readonly rules: readonly { readonly id: string }[] }) => r.rules.map((u) => u.id);
function must<T>(v: T | null | undefined, what: string): T {
  if (v === null || v === undefined) throw new Error(`missing: ${what}`);
  return v;
}

const fund = (over: Partial<SecuritiesInput> = {}): SecuritiesInput => ({
  goal: { amountNow: 100_000, monthly: 0, months: 60 },
  market: { grossReturn: 0.06, inflation: 0.025, fxChange: 0.01 },
  fund: { kind: "tase-foreign-fund", drag: { management: 0.0007 } },
  tariff: { buy: { rate: 0.003, min: 25 }, sell: { rate: 0.003, min: 25 } },
  profile: {},
  ...over,
});

describe("tax years are calendar years (F-01, TXG-01)", () => {
  it("resets the kupat gemel lehashkaa ceiling on 1 January, not 12 months after the start", () => {
    const r = runProvident(
      {
        wrapper: "kupat-gemel-lehashkaa",
        goal: { amountNow: 83_641, monthly: 5_000, months: 12, contributions: "nominal", firstMonth: 10 },
        market: { grossReturn: 0.05, inflation: 0.02 },
        fees: { deposit: 0, balance: 0.008, direct: 0.001 },
        profile: {},
      },
      ctx,
    );
    expect(r.routed.map((x) => x.month)).toEqual([1, 2, 3]);
  });
});

describe("IRA hishtalmut (F-51)", () => {
  const ira = (managerFee: number, months: number) =>
    runSecurities(
      fund({
        goal: { amountNow: 100_000, monthly: 0, months },
        market: { grossReturn: 0.06, inflation: 0.025 },
        fund: { kind: "israeli-fund", drag: { management: 0.008 } },
        wrapper: { kind: "ira-hishtalmut", managerFee, clockStartMonth: 0 },
      }),
      ctx,
    );

  it("is valued at the end of the lock when the horizon is earlier (B3, D16)", () => {
    const r = ira(0.003, 48);
    expect(r.exitMonth).toBe(72);
    expect(r.outcome).toMatchObject({ code: "listed-not-ranked", reason: "B3", untilMonth: 72 });
  });

  it("caps the manager's fee at PF-06", () => {
    expect(ira(0.03, 84).fees.manager).toBeCloseTo(ira(0.02, 84).fees.manager, 6);
  });
});

it("applies the self-employed benefited amount per year, not per month (TXH-08, F-46)", () => {
  const r = runProvident(
    {
      wrapper: "keren-hishtalmut",
      goal: { amountNow: 15_000, monthly: 0, months: 84 },
      market: { grossReturn: 0.06, inflation: 0.025 },
      fees: { deposit: 0, balance: 0.006, direct: 0.0011 },
      hishtalmut: { employment: "self-employed", clockStartMonth: 0 },
      profile: { annualIncome: 200_000 },
    },
    ctx,
  );
  expect(r.taxAtExit).toBe(0);
  expect(r.detail.excessRealGain).toBe(0);
});

it("applies the age-60 brackets to linked interest during the holding (F-42, TXI-19)", () => {
  const r = runDeposit(
    {
      goal: { amountNow: 100_000, monthly: 0, months: 12 },
      market: { inflation: 0.03 },
      deposit: { rate: 0.02, termMonths: 12, linkage: "cpi" },
      profile: { ageAtStart: 65, otherIncome: 0 },
    },
    ctx,
  );
  const realInterest = 100_000 * 1.03 * 0.02;
  expect(r.taxDuring).toBeCloseTo(0.1 * realInterest, 6);
  expect(codes(r)).toContain("G-21");
});

describe("surtax on the year's total (F-43, TXG-09, TXG-10)", () => {
  it("adds the exit-year gain to the special income already received that year", () => {
    const book = ruleBook(ctx);
    const e = exitTax(book, { otherIncome: 700_000 }, 12, 15_000, 0.25, false, 15_000);
    expect(e.surtax).toBeCloseTo(0.03 * (700_000 + 30_000 - 721_560) - 0, 6);
  });

  it("charges the 2% only on the wrapper's own capital income above the threshold", () => {
    const s = surtax(0, 10_000, 1_000_000, { rate: 0.03, threshold: 721_560 }, { rate: 0.02, threshold: 721_560 });
    expect(s.onCapital).toBeCloseTo(200, 6);
  });
});

describe("an Israeli fund the person typed, run on the exempt track (F-04, TXS-24)", () => {
  it("carries the reading on its tax at exit, and on its tax during the run where it distributes, whose tax is an exempt fund's (TXS-10)", () => {
    const typed = { kind: "israeli-fund", notKnown: "documents", drag: { management: 0.003 } } as const;
    const usesOf = (r: ReturnType<typeof runSecurities>) => (r.rules.find((u) => u.id === "TXS-24")?.uses ?? []).map((u) => u.part);
    const pays = runSecurities(fund({ fund: { ...typed, distribution: { yield: 0.02, perYear: 1 } } }), ctx);
    expect(pays.labels).toContainEqual({ code: "reading", ruleId: "TXS-24" });
    expect(usesOf(pays)).toEqual(expect.arrayContaining(["taxAtExit", "taxDuring"]));
    expect(usesOf(runSecurities(fund({ fund: typed }), ctx))).toEqual(["taxAtExit"]);
    // a collected fund's track is its record's: no reading
    expect(runSecurities(fund({ fund: { kind: "israeli-fund", drag: { management: 0.003 }, distribution: { yield: 0.02, perYear: 1 } } }), ctx).rules.some((u) => u.id === "TXS-24")).toBe(false);
  });
});

describe("an accumulating foreign fund (TXF-11, G-18, product D120)", () => {
  /** The same run of an accumulating foreign fund with and without the ruling its own annex reports (`saleOnlyRuling`). */
  const pair = (f: Pick<SecuritiesInput["fund"], "kind" | "domicile" | "recordCurrency">, market: SecuritiesInput["market"]) => {
    const base = { ...f, drag: { management: 0.0007 } };
    return [runSecurities(fund({ market, fund: base }), ctx), runSecurities(fund({ market, fund: { ...base, saleOnlyRuling: true } }), ctx)] as const;
  };
  const markets: SecuritiesInput["market"][] = [
    { grossReturn: 0.06, inflation: 0.025, fxChange: 0.01 },
    { grossReturn: -0.04, inflation: 0.02, fxChange: -0.03 },
  ];

  it("is ranked on the site's reading, labelled a reading of TXF-11, and equals the run on a ruling apart from that label", () => {
    for (const market of markets)
      for (const f of [{ kind: "foreign-fund", domicile: "ireland" }, { kind: "tase-foreign-fund", recordCurrency: "USD" }] as const) {
        const [reading, ruled] = pair(f, market);
        expect(reading.outcome).toEqual({ code: "eligible" });
        expect(reading.labels).toContainEqual({ code: "reading", ruleId: "TXF-11" });
        expect(reading.labels.some((l) => l.code === "secondary-source" && l.ruleId === "TXF-11")).toBe(false);
        expect(ruled.labels.some((l) => l.ruleId === "TXF-11")).toBe(false);
        const { labels, ...rest } = reading;
        const { labels: ruledLabels, ...ruledRest } = ruled;
        expect(rest).toEqual(ruledRest);
        expect(labels.filter((l) => l.ruleId !== "TXF-11")).toEqual(ruledLabels);
      }
  });

  it("keeps the Tel Aviv annex's ruling off the same units bought abroad: their run rests on the site's reading, with the same figures", () => {
    const rec = JSON.parse(readFileSync(new URL("../../../data/funds/ie00b5bmr087@2026-11-07.json", import.meta.url), "utf8"));
    if (!rec.tax_ruling || rec.distribution_policy !== "accumulating") throw new Error("ie00b5bmr087 is an accumulating fund whose record carries the Tel Aviv annex's ruling");
    expect(fundOf(rec, "tase-foreign-fund").fund.saleOnlyRuling).toBe(true);
    const abroad = fundOf(rec, "foreign-fund").fund;
    expect(abroad.saleOnlyRuling).toBeUndefined();
    for (const market of markets) {
      const reading = runSecurities(fund({ market, fund: abroad }), ctx);
      const ruled = runSecurities(fund({ market, fund: { ...abroad, saleOnlyRuling: true } }), ctx);
      expect(reading.labels).toContainEqual({ code: "reading", ruleId: "TXF-11" });
      const { labels: _reading, ...rest } = reading;
      const { labels: _ruled, ...ruledRest } = ruled;
      expect(rest).toEqual(ruledRest);
    }
  });
});

describe("foreign funds on TASE (TXF-04)", () => {
  const reading = { code: "cautious", ruleId: "TXF-04", notKnown: "documents" } as const;
  /** Whether a run carries any label on TXF-04: the site's reading of it or its cautious one. */
  const labelsTxf04 = (r: { readonly labels: readonly { readonly ruleId: string }[] }) => r.labels.some((l) => l.ruleId === "TXF-04");
  /** The same run made under one reading of TXF OQ10 (method §13): the exchange rate of the record's currency, or the CPI. */
  const under = (id: "fx" | "cpi") => ({ ...ctx, readings: { "TXF OQ10": id } });
  /** A line whose annex states no index, its documents read (a collected record): the site's reading of TXF OQ10 applies (D119). */
  const unstated = { kind: "tase-foreign-fund" as const, drag: { management: 0.0007 }, saleOnlyRuling: true, recordCurrency: "USD" };
  /** The same line typed by the person: the site read none of its documents, so it meets both readings. */
  const typed = { ...unstated, notKnown: "documents" as const };

  it("runs a line whose annex states no index, its documents read, on the CPI alone, labelled the site's reading of TXF-04 (F-04, D119)", () => {
    for (const market of [{ grossReturn: 0.06, inflation: 0.025, fxChange: 0.01 }, { grossReturn: 0.06, inflation: 0.025, fxChange: -0.03 }, { grossReturn: -0.04, inflation: 0.02, fxChange: -0.01 }]) {
      const input = fund({ market, fund: unstated });
      expect(securitiesBlockedBy(unstated, ctx)).toBeNull();
      const r = runSecurities(input, ctx);
      const onCpi = runSecurities(fund({ market, fund: typed }), under("cpi"));
      const { labels, ...rest } = r;
      const { labels: cpiLabels, ...cpiRest } = onCpi;
      expect(rest).toEqual(cpiRest);
      expect(labels).toEqual([...cpiLabels, { code: "reading", ruleId: "TXF-04" }]);
      expect(codes(r)).not.toContain("TXF-OQ10");
      // the rule is open and gives the run nothing to read: the label names a rule the run's rules do not list
      expect(ids(r)).not.toContain("TXF-04");
      expect(r.outcome).toEqual({ code: "eligible" });
    }
  });

  it("runs a line whose annex states no index, typed by the person, under both readings of TXF OQ10 and keeps the result that leaves less, labelled the site's cautious reading of TXF-04 (F-04, D84, D119)", () => {
    // a rising dollar, a falling one, a dollar that moves as prices do, a loss, and a plan with monthly deposits
    const markets = [
      { grossReturn: 0.06, inflation: 0.025, fxChange: 0.01 },
      { grossReturn: 0.06, inflation: 0.025, fxChange: -0.03 },
      { grossReturn: 0.06, inflation: 0.025, fxChange: 0.025 },
      { grossReturn: -0.04, inflation: 0.02, fxChange: -0.01 },
    ];
    let splits = 0;
    let agreements = 0;
    for (const market of markets) {
      for (const goal of [{ amountNow: 100_000, monthly: 0, months: 60 }, { amountNow: 20_000, monthly: 1_500, months: 96 }]) {
        const input = fund({ goal, market, fund: typed });
        expect(securitiesBlockedBy(typed, ctx)).toBeNull();
        const r = runSecurities(input, ctx);
        const [onFx, onCpi] = [runSecurities(input, under("fx")), runSecurities(input, under("cpi"))];
        const byReading = [onFx, onCpi];
        const low = byReading.reduce((a, b) => (b.real < a.real ? b : a));
        const { flags: _f, labels, ...rest } = r;
        const { flags: _g, labels: lowLabels, ...lowRest } = low;
        // the result is the lower reading's, whole; where the two values split it carries the site's cautious reading of TXF-04, and where
        // they are the same the question's flag instead, as any open reading whose readings agree (method §13)
        expect(rest).toEqual(lowRest);
        for (const x of byReading) expect(r.real).toBeLessThanOrEqual(x.real);
        const split = Math.abs(onFx.real - onCpi.real) > 1e-9 * Math.max(1, Math.abs(onFx.real), Math.abs(onCpi.real));
        if (split) splits++;
        else agreements++;
        expect(labels).toEqual(split ? [...lowLabels, reading] : lowLabels);
        expect(codes(r).includes("TXF-OQ10")).toBe(!split);
        // the rule is open and gives the run nothing: the figures rest on the reading, not on a rule read
        expect(ids(r)).not.toContain("TXF-04");
        expect(r.outcome).toEqual({ code: "eligible" });
      }
    }
    // the markets reach both: a dollar that moves as prices do gives the readings one value, and the others split them
    expect(splits).toBeGreaterThan(0);
    expect(agreements).toBeGreaterThan(0);
  });

  it("stops a run on a question nested in a cautious case where under one reading it stops the exit tax: no reading is taken (method §13)", () => {
    // A-02 below 0 and an exit after 2027 move the s.120ב amounts at a falling CPI (TXG OQ17); with this income the surtax's readings split
    // under the CPI reading, whose run then has a value before the exit tax only, while the exchange-rate reading's run is taxed
    const input = fund({
      goal: { amountNow: 1_000_000, monthly: 0, months: 72 },
      market: { grossReturn: 0.06, inflation: -0.01, fxChange: 0.03 },
      fund: typed,
      tariff: {},
      profile: { ageAtStart: 65, otherIncome: 300_000 },
    });
    const [onFx, onCpi] = [runSecurities(input, under("fx")), runSecurities(input, under("cpi"))];
    expect(onFx.outcome).toEqual({ code: "eligible" });
    expect(onCpi.outcome).toEqual({ code: "listed-not-ranked", reason: "TXG-09", question: "TXG OQ17" });
    const r = runSecurities(input, ctx);
    // the run stands as the reading that stopped, whole: listed on the nested question, with no cautious label and no figure to rank
    expect(r).toEqual(onCpi);
    expect(r.labels).not.toContainEqual(reading);
  });

  it("takes the CPI under both readings for a Tel Aviv line in shekels, stops the kind with no fund record on TXF-04, and runs a line that distributes on its index (F-04, F-20, G-35, D85)", () => {
    const shekel = { ...typed, recordCurrency: "ILS" };
    const r = runSecurities(fund({ fund: shekel }), ctx);
    expect(r.detail.realGain).toBeCloseTo(runSecurities(fund({ fund: shekel }), under("cpi")).detail.realGain ?? Number.NaN, 9);
    expect(r.detail.realGain).toBeCloseTo(runSecurities(fund({ fund: typed }), under("cpi")).detail.realGain ?? Number.NaN, 9);
    expect(codes(r)).toContain("TXF-OQ10");
    expect(r.labels).not.toContainEqual(reading);
    const kind = { kind: "tase-foreign-fund" as const };
    // the kind with no fund record has no currency for the exchange-rate reading
    expect(securitiesBlockedBy(kind, ctx)).toEqual({ ruleId: "TXF-04" });
    expect(() => runSecurities(fund({ fund: kind }), ctx)).toThrow(BlockedError);
    // a line that distributes, its legal form unknown to the run, runs on the same index as one that does not: the site's reading of TXF-04
    // where its documents were read, the readings in turn where they were not, and the index its annex states where it states one; its
    // distributions are taxed on the site's reading that they are a dividend (TXF open question 19), which stops nothing
    const paying = { ...unstated, domicile: "ireland" as const, distribution: { yield: 0.015, perYear: 4 } };
    expect(securitiesBlockedBy(paying, ctx)).toBeNull();
    const paid = runSecurities(fund({ fund: paying }), ctx);
    expect(paid.outcome).toEqual({ code: "eligible" });
    expect(paid.labels).toContainEqual({ code: "reading", ruleId: "TXF-04" });
    expect(paid.labels).toContainEqual({ code: "reading", ruleId: "TXF-08" });
    expect(paid.detail.realGain).toBeCloseTo(runSecurities(fund({ fund: { ...paying, notKnown: "documents" as const } }), under("cpi")).detail.realGain ?? Number.NaN, 9);
    expect(securitiesBlockedBy({ ...paying, notKnown: "documents" as const }, ctx)).toBeNull();
    const statedPaying = { ...paying, statedIndex: statement("fx") };
    expect(securitiesBlockedBy(statedPaying, ctx)).toBeNull();
    const statedPaid = runSecurities(fund({ fund: statedPaying }), ctx);
    expect(statedPaid.statements).toEqual([statement("fx")]);
    expect(statedPaid.detail.realGain).toBeCloseTo(runSecurities(fund({ fund: { ...paying, notKnown: "documents" as const } }), under("fx")).detail.realGain ?? Number.NaN, 9);
    for (const r of [paid, statedPaid]) expect(codes(r)).not.toContain("TXF-OQ19");
  });

  it("stops a run in a foreign currency with no exchange-rate path for its record's currency (F-04)", () => {
    expect(() => runSecurities(fund({ market: { grossReturn: 0.06, inflation: 0.025 }, fund: typed }), under("fx"))).toThrow(/market\.fxChange/);
  });

  // D84: the fund's own annex states its index under its ruling. The oracle is the same fund with no statement, run under the reading of
  // TXF OQ10 that names the same index: the figures must be the same, the source the fund's statement.
  const statement = (index: "fx" | "cpi"): TaxIndexStatement => ({
    term: "tax-index" as const,
    ...(index === "fx" ? { index, currency: "USD" } : { index }),
    source: { url: "https://mayafiles.tase.co.il/rpdf/1244001-1245000/P1244042-01.pdf", title: "נספח לתשקיף קרן חוץ נסחרת", publisher: "BlackRock (iShares VII plc)", strength: "institution" as const },
    page: 17,
    quote: "בסיס המדד לחישוב סכום אינפלציוני יהא על פי השינוי בשער המטבע העיקרי",
    checked: "2026-11-25",
  });
  it("runs a fund whose annex states the main currency on the exchange rate, carrying the statement and citing no TXF-04 (F-04, D84)", () => {
    for (const market of [{ grossReturn: 0.06, inflation: 0.025, fxChange: 0.01 }, { grossReturn: -0.02, inflation: 0.025, fxChange: -0.03 }]) {
      const stated = statement("fx");
      // the annex that states the index reports the ruling that taxes the fund at sale only (TXF-11), so the fund is ranked
      const f = { kind: "tase-foreign-fund" as const, drag: { management: 0.0007 }, saleOnlyRuling: true, statedIndex: stated };
      expect(securitiesBlockedBy(f, ctx)).toBeNull();
      const r = runSecurities(fund({ market, fund: f }), ctx);
      const oracle = runSecurities(fund({ market, fund: typed }), under("fx"));
      const unforced = runSecurities(fund({ market, fund: typed }), ctx);
      expect(r.detail.realGain).toBeCloseTo(oracle.detail.realGain ?? Number.NaN, 6);
      expect(r.nominal).toBeCloseTo(oracle.nominal, 6);
      expect(r.statements).toEqual([stated]);
      expect(ids(r)).not.toContain("TXF-04");
      expect(r.outcome).toEqual({ code: "eligible" });
      // what makes the exchange rate the index is the statement, so the stated run carries no reading of TXF-04, where the unstated oracle,
      // typed, carries the site's cautious reading if its two readings leave different values, and the question's flag if they leave the
      // same (a loss, taxed under neither); on a fall the part of the loss equal to the fall is disallowed (TXS-02, F-09)
      expect(labelsTxf04(r)).toBe(false);
      const onCpi = runSecurities(fund({ market, fund: typed }), under("cpi"));
      if (Math.abs(oracle.real - onCpi.real) > 1e-6) expect(unforced.labels).toContainEqual(reading);
      else expect(codes(unforced)).toContain("TXF-OQ10");
      if (market.fxChange < 0) expect(r.detail.fallDisallowed).toBeGreaterThan(0);
    }
  });

  it("runs a fund whose annex states the CPI on the CPI, carrying the statement (F-04, D84)", () => {
    const stated = statement("cpi");
    const f = { kind: "tase-foreign-fund" as const, drag: { management: 0.0007 }, statedIndex: stated };
    const r = runSecurities(fund({ fund: f }), ctx);
    const oracle = runSecurities(fund({ fund: { ...typed, saleOnlyRuling: false } }), under("cpi"));
    const onFx = runSecurities(fund({ fund: { ...f, statedIndex: statement("fx") } }), ctx);
    expect(r.detail.realGain).toBeCloseTo(oracle.detail.realGain ?? Number.NaN, 6);
    expect(r.detail.realGain).not.toBeCloseTo(onFx.detail.realGain ?? Number.NaN, 0);
    expect(r.statements).toEqual([stated]);
    expect(ids(r)).not.toContain("TXF-04");
    expect(labelsTxf04(r)).toBe(false);
  });

  it("taxes the real gain over the index the annex states: worked by hand, one sum, no costs, five years (F-04, F-09, TXF-02)", () => {
    // 25% of the gain above the stated index: 100,000 × 1.06⁵ less 100,000 × 1.03⁵ on the dollar, less 100,000 × 1.025⁵ on the CPI
    const bare = (index: "fx" | "cpi") => fund({ market: { grossReturn: 0.06, inflation: 0.025, fxChange: 0.03 }, fund: { kind: "tase-foreign-fund", drag: {}, saleOnlyRuling: true, statedIndex: statement(index) }, tariff: {} });
    expect(runSecurities(bare("fx"), ctx).taxAtExit).toBeCloseTo(0.25 * (100_000 * 1.06 ** 5 - 100_000 * 1.03 ** 5), 2);
    expect(runSecurities(bare("cpi"), ctx).taxAtExit).toBeCloseTo(0.25 * (100_000 * 1.06 ** 5 - 100_000 * 1.025 ** 5), 2);
  });

  it("gives a Tel Aviv line the index its record's annex states, and the same record bought abroad none (fundOf)", () => {
    const rec = JSON.parse(readFileSync(new URL("../../../data/funds/1159250@2026-11-07.json", import.meta.url), "utf8"));
    const index = { basis: "main-currency", currency: "USD", page: 17, quote: "בסיס המדד", currency_quote: "דולר ארה\"ב", checked: "2026-11-25" };
    const stated = { ...rec, tax_ruling: { ...rec.tax_ruling, index } };
    expect(fundOf(stated, "tase-foreign-fund").fund.statedIndex).toEqual({
      term: "tax-index",
      index: "fx",
      currency: "USD",
      source: { url: rec.tax_ruling.source.url, title: rec.tax_ruling.source.title, publisher: rec.tax_ruling.source.publisher, strength: "institution", document: "prospectus-annex" },
      page: 17,
      quote: "בסיס המדד",
      checked: "2026-11-25",
    });
    expect(fundOf({ ...stated, tax_ruling: { ...stated.tax_ruling, index: { basis: "cpi", page: 16, quote: "מדד המחירים לצרכן", checked: "2026-11-25" } } }, "tase-foreign-fund").fund.statedIndex?.index).toBe("cpi");
    expect(fundOf(stated, "foreign-fund").fund.statedIndex).toBeUndefined();
    const { index: _none, ...noIndex } = stated.tax_ruling;
    expect(fundOf({ ...stated, tax_ruling: noIndex }, "tase-foreign-fund").fund.statedIndex).toBeUndefined();
    // the record's currency, one reading of the index of a line whose annex states none (TXF OQ10); none for the units bought abroad
    expect(fundOf(rec, "tase-foreign-fund").fund.recordCurrency).toBe("USD");
    expect(fundOf({ ...rec, currency: "NIS" }, "tase-foreign-fund").fund.recordCurrency).toBe("ILS");
    expect(fundOf(rec, "foreign-fund").fund.recordCurrency).toBeUndefined();
  });

  it("keeps TXF-03 for the same units bought abroad, whatever statement the record carries (F-04)", () => {
    const abroad = { kind: "foreign-fund" as const, domicile: "ireland" as const, drag: { management: 0.0007 } };
    const plain = runSecurities(fund({ fund: abroad }), ctx);
    const carrying = runSecurities(fund({ fund: { ...abroad, statedIndex: statement("cpi") } }), ctx);
    expect(carrying.detail.realGain).toBeCloseTo(plain.detail.realGain ?? Number.NaN, 9);
    expect(carrying.statements).toBeUndefined();
    expect(ids(carrying)).toContain("TXF-03");
  });

  it("names no open rule for a fund whose tax index is known (F-04)", () => {
    expect(securitiesBlockedBy({ kind: "israeli-fund" }, ctx)).toBeNull();
    expect(securitiesBlockedBy({ kind: "foreign-fund" }, ctx)).toBeNull();
    expect(securitiesBlockedBy({ kind: "money-market-daily" }, ctx)).toBeNull();
  });
});

it("does not tax the holder on a taxable fund's distributions (TXS-11)", () => {
  const r = runSecurities(
    fund({
      market: { grossReturn: 0.04, inflation: 0.02 },
      fund: { kind: "money-market-taxable", distribution: { yield: 0.03, perYear: 12 } },
      tariff: {},
    }),
    ctx,
  );
  expect(r.taxDuring).toBe(0);
});

it("a taxable fund's distributions, exempt to the holder, add nothing to the surtax above its threshold (TXS-11, TXG-09)", () => {
  const r = runSecurities(
    fund({
      goal: { amountNow: 1_000_000, monthly: 0, months: 24 },
      market: { grossReturn: 0.04, inflation: 0.02 },
      fund: { kind: "money-market-taxable", distribution: { yield: 0.03, perYear: 12 } },
      tariff: {},
      profile: { annualIncome: 2_000_000 },
    }),
    ctx,
  );
  expect(r.taxDuring).toBe(0);
});

describe("an open rule at exit lists the wrapper with its pre-tax value (B3)", () => {
  it("securities", () => {
    const open = rules.map((r): RuleRecord => (r.id === "TXS-09" ? { ...r, strength: "open", figures: undefined } : r));
    const r = runSecurities(fund({ fund: { kind: "israeli-fund" }, market: { grossReturn: 0.06, inflation: 0.02 } }), context(open));
    expect(r.outcome).toEqual({ code: "listed-not-ranked", reason: "TXS-09" });
    expect(r.taxAtExit).toBe(0);
    // its pre-tax value is no end value: the run's end value is the rule it is listed on, and the same run with the rule settled gives its own
    expect(endValue(r)).toEqual({ kind: "blocked", ruleId: "TXS-09" });
    const settled = runSecurities(fund({ fund: { kind: "israeli-fund" }, market: { grossReturn: 0.06, inflation: 0.02 } }), context(rules));
    expect(endValue(settled)).toEqual({ kind: "settled", nominal: settled.nominal, real: settled.real });
  });

  it("a study fund still locked at the horizon (B3) has its end value, at its first lawful exit", () => {
    expect(endValue({ nominal: 1000, real: 900, outcome: { code: "listed-not-ranked", reason: "B3", untilMonth: 72 } })).toEqual({ kind: "settled", nominal: 1000, real: 900 });
  });

  it("study fund with an excess, when the real base is not stated", () => {
    const noBase = rules.map((r) =>
      r.id === "TXH-11"
        ? ({ ...r, figures: { ...r.figures, real_base: { ...(r.figures!["real_base"] as object), value: false } } } as unknown as RuleRecord)
        : r,
    );
    const r = runProvident(
      {
        wrapper: "keren-hishtalmut",
        goal: { amountNow: 0, monthly: 500, months: 84, contributions: "nominal" },
        market: { grossReturn: 0.06, inflation: 0.025 },
        fees: { deposit: 0, balance: 0.006, direct: 0.0011 },
        hishtalmut: { employment: "employee", monthlySalary: 20_000, clockStartMonth: 0 },
        profile: {},
      },
      context(noBase),
    );
    expect(r.outcome).toEqual({ code: "listed-not-ranked", reason: "TXH-11" });
    expect(r.nominal).toBe(r.detail.grossBalance);
  });
});

it("tests TXI-20 against income including the interest itself", () => {
  const r = runDeposit(
    {
      goal: { amountNow: 200_000, monthly: 0, months: 12 },
      market: { inflation: 0 },
      deposit: { rate: 0.05, termMonths: 12, linkage: "unlinked" },
      profile: { annualIncome: 65_000 },
    },
    ctx,
  );
  expect(r.detail.txi20Deduction).toBeCloseTo(10_920 - (65_000 + 10_000 - 69_840), 6);
  expect(r.taxDuring).toBeCloseTo(0.15 * (10_000 - r.detail.txi20Deduction!), 6);
});

it("applies the age-60 brackets to a kupat gemel lehashkaa exit (F-44 with F-42, TXK-06; 2026-10-26), settled through a return", () => {
  const input = {
    wrapper: "kupat-gemel-lehashkaa" as const,
    goal: { amountNow: 50_000, monthly: 0, months: 60 },
    market: { grossReturn: 0.06, inflation: 0.025 },
    fees: { deposit: 0, balance: 0.008, direct: 0.001 },
  };
  const r = runProvident({ ...input, profile: { ageAtStart: 62, otherIncome: 0 } }, ctx);
  const under60 = runProvident({ ...input, profile: { ageAtStart: 30, otherIncome: 0 } }, ctx);
  // With no other income the whole real gain sits in the 10% bracket (TXG-04), below 25%.
  expect(r.taxAtExit).toBeCloseTo(0.1 * r.detail.realGain!, 6);
  expect(under60.taxAtExit).toBeCloseTo(0.25 * under60.detail.realGain!, 6);
  expect(ids(r)).not.toContain("TXS-23");
  // The manager withholds 20% (TXK-26); the final tax is settled in the return (flag TXK-26, not G-21).
  expect(codes(r)).toContain("TXK-26");
  expect(codes(r)).not.toContain("G-21");
  expect(codes(r)).not.toContain("TXK-06");
});

it("raises the US estate-tax flag only when the dollar value is known (TXF-27)", () => {
  const r = runSecurities(
    fund({
      goal: { amountNow: 150_000, monthly: 0, months: 12 },
      fund: { kind: "foreign-fund", domicile: "us", w8ben: true, distribution: { yield: 0.013, perYear: 4 } },
    }),
    ctx,
  );
  expect(codes(r)).not.toContain("TXF-27");
});

describe("flags the method asks for", () => {
  it("an exit's gain counts the commissions its tax's computation counts: both where the person reports it, what the house confirms where it withholds, none otherwise (TXS-06, TXS-47, G-20)", () => {
    // no return, no inflation, no fund cost: the units sell for what they cost, so the gain is minus the commissions it counts
    const flat = (over: Partial<SecuritiesInput>) => runSecurities(fund({ market: { grossReturn: 0, inflation: 0 }, fund: { kind: "israeli-fund", drag: {} }, ...over }), ctx);
    const self = flat({ gainTax: { by: "self" } });
    expect(self.fees.trade).toBeGreaterThan(0);
    expect(self.detail.nominalGain).toBeCloseTo(-self.fees.trade, 6);
    // a foreign broker withholds no Israeli tax: the person reports, so a run that names no computation counts both there (TXF-22)
    expect(flat({ broker: "foreign" }).detail.nominalGain).toBeCloseTo(-self.fees.trade, 6);
    // a house that withholds and confirms none counts none, the cautious reading of TXS OQ12; a run that names no house is run so
    expect(flat({}).detail.nominalGain).toBeCloseTo(0, 6);
    expect(flat({ gainTax: { by: "withholder", counts: {} } }).detail.nominalGain).toBeCloseTo(0, 6);
    // one confirming the sale commission (Bank Hapoalim, TXS-47) counts it alone: the one order of 100,000 at 0.3% pays 100,000 − V with
    // V × 1.003 = 100,000, and the sale pays the rest of the trade fees
    const purchase = 100_000 - 100_000 / 1.003;
    expect(flat({ gainTax: { by: "withholder", counts: { sale: ["TXS-47"] } } }).detail.nominalGain).toBeCloseTo(-(self.fees.trade - purchase), 6);
    // an unlinked bond bought and sold at par, its coupons bought back, with no custody line: the gain is every commission paid where the
    // person reports it, and nothing at a house that confirms none
    const bond = (gainTax?: GainTax) =>
      runBond(
        {
          goal: { amountNow: 10_000, monthly: 500, months: 24 },
          market: { inflation: 0.02 },
          bond: { coupon: 0.0375, linkage: "unlinked", couponEveryMonths: 12 },
          tariff: { buy: { rate: 0.002, min: 30 }, sell: { rate: 0.002, min: 30 } },
          profile: {},
          ...(gainTax ? { gainTax } : {}),
        },
        ctx,
      );
    const bondSelf = bond({ by: "self" });
    expect(bondSelf.detail.gain).toBeCloseTo(-bondSelf.fees.trade, 6);
    expect(bond().detail.gain).toBeCloseTo(0, 6);
    // the loss the commissions make is set against the bond's own coupons of the exit year through the return (TXI-17 (a)): their 15% on it
    // comes back, and nothing is left unused where the coupons cover it
    const bondLeft = bond();
    // the exit year's coupon is the second year's: the loss is set against it up to its size, and what it cannot take is left unused
    const offset = Math.min(bondSelf.fees.trade, must(bondSelf.detail.coupon2, "the second year's coupon"));
    expect(bondSelf.detail.lossOffset).toBeCloseTo(offset, 6);
    expect(bondLeft.taxDuring - bondSelf.taxDuring).toBeCloseTo(0.15 * offset, 6);
    expect(bondSelf.nominal - bondLeft.nominal).toBeCloseTo(0.15 * offset, 6);
    expect(bondSelf.rules.map((r) => r.id)).toContain("TXI-17");
    expect(codes(bondSelf).includes("G-07")).toBe(bondSelf.fees.trade > offset + 1e-9);
    // with no return filed (A-14 off) nothing comes back, and the loss is left unused (G-07)
    const noReturn = runBond({ goal: { amountNow: 10_000, monthly: 500, months: 24 }, market: { inflation: 0.02 }, bond: { coupon: 0.0375, linkage: "unlinked", couponEveryMonths: 12 }, tariff: { buy: { rate: 0.002, min: 30 }, sell: { rate: 0.002, min: 30 } }, profile: { refundClaimed: false }, gainTax: { by: "self" } }, ctx);
    expect(noReturn.detail.lossOffset).toBe(0);
    expect(noReturn.taxDuring).toBeCloseTo(bondLeft.taxDuring, 6);
    expect(codes(noReturn)).toContain("G-07");
    expect(codes(bondSelf)).toContain("G-10");
    // a capital loss is measured in nominal terms only (TXS-02; circular 10/2025 s.2.1): a CPI-linked bond whose real gain is the
    // commissions below zero while the index lifted its nominal gain above it has none: its gain for tax is 0 (F-09), so nothing is set
    // against its coupons and no loss is left unused
    const linked = runBond({ goal: { amountNow: 10_000, monthly: 500, months: 24 }, market: { inflation: 0.03 }, bond: { coupon: 0.01, linkage: "cpi", couponEveryMonths: 12 }, tariff: { buy: { rate: 0.002, min: 30 }, sell: { rate: 0.002, min: 30 } }, profile: {}, gainTax: { by: "self" } }, ctx);
    expect(linked.detail.gain).toBe(0);
    expect(linked.detail.loss).toBe(0);
    expect(linked.detail.lossOffset).toBe(0);
    expect(codes(linked)).not.toContain("G-07");
    // the year's fees come off the gain only up to it: with a custody line the loss is still the commissions' alone (s.92(א)(5), TX2 OQ11)
    const withCustody = runBond({ goal: { amountNow: 10_000, monthly: 500, months: 24 }, market: { inflation: 0.02 }, bond: { coupon: 0.0375, linkage: "unlinked", couponEveryMonths: 12 }, tariff: { buy: { rate: 0.002, min: 30 }, sell: { rate: 0.002, min: 30 }, custody: { rate: 0.002, everyMonths: 1 } }, profile: {}, gainTax: { by: "self" } }, ctx);
    expect(withCustody.detail.exitYearFees).toBeGreaterThan(0);
    // the loss is the commissions the units still held and the sale carry (the units custody took took theirs), no fee in it
    expect(withCustody.detail.loss).toBeGreaterThan(0);
    expect(withCustody.detail.loss).toBeLessThanOrEqual(withCustody.fees.trade);
    expect(withCustody.detail.gain).toBeCloseTo(-(withCustody.detail.loss ?? Number.NaN), 6);
    // an income whose tax uses every credit point every resident has, so no G-23 bound stands beside G-39's (method §13)
    const makam = runMakam(
      { goal: { amountNow: 10_000, monthly: 0, months: 12 }, market: { inflation: 0.02 }, makam: { yield: 0.04 }, tariff: { buy: { rate: 0.001, min: 20 } }, profile: { annualIncome: 144_000 } },
      ctx,
    );
    // the series bought in month 1 is redeemed in month 12: its purchase commission is left out of the taxed discount (G-39), whose 15% of
    // 20 NIS is below P-01 of the 10,000 NIS left, so nothing is raised
    expect(codes(makam)).not.toContain("G-39");
    // held past the horizon, the series is sold: the 20 NIS minimum buys 9,980 of paper, whose gain is its share of the sale less 9,980,
    // and less the commission where the gain counts it, against the same run with no commission
    const sale = (buy?: { rate: number; min: number }, gainTax?: GainTax) =>
      runMakam({ goal: { amountNow: 10_000, monthly: 0, months: 6 }, market: { inflation: 0.02 }, makam: { yield: 0.04 }, tariff: buy ? { buy } : {}, ...(gainTax ? { gainTax } : {}) }, ctx);
    const free = sale();
    const sold = sale({ rate: 0.001, min: 20 }, { by: "self" });
    expect(sold.fees.trade).toBe(20);
    expect(sold.detail.saleGain).toBeCloseTo((9_980 / 10_000) * ((free.detail.saleGain ?? Number.NaN) + 10_000) - 9_980 - 20, 6);
    expect(codes(sold)).not.toContain("G-39");
    expect(sale({ rate: 0.001, min: 20 }).detail.saleGain).toBeCloseTo((9_980 / 10_000) * ((free.detail.saleGain ?? Number.NaN) + 10_000) - 9_980, 6);
  });

  it("G-20: commissions left out at a withholding house raise the tax figure's catch, with how much lower the tax could be, from P-01 of what is left", () => {
    // in today's shekels at the exit, as every figure of the run (F-06)
    const atExit = (r: RunResult) => must(r.series.find((p) => p.month === r.exitMonth), "the exit month's point").index;
    const g20 = (r: RunResult) => r.flags.find((f) => f.code === "G-20");
    // 200 a month at 0.3% with a minimum of 25: the commissions are an eighth of each order, so counting them would lower the tax by more
    // than 0.5% of what is left. The two computations pay the same commissions and differ only in the exit's tax, a flat 25% under 60
    const small = (gainTax?: GainTax) => fund({ goal: { amountNow: 0, monthly: 200, months: 60 }, fund: { kind: "israeli-fund", drag: {} }, ...(gainTax ? { gainTax } : {}) });
    const theta = { ...ctx, tieThreshold: 0.005 };
    const left = runSecurities(small(), theta);
    const counted = runSecurities(small({ by: "self" }), theta);
    expect(counted.fees).toEqual(left.fees);
    const lower = left.taxAtExit - counted.taxAtExit;
    expect(lower / left.nominal).toBeGreaterThan(0.005);
    expect(g20(left)).toMatchObject({ code: "G-20", month: 60, amount: expect.closeTo(lower / atExit(left), 2) as number });
    // the run that raised it is named on it, so a figure built from it and another run's can tell the two apart (method G-20)
    expect(g20(left)?.run).toBeTypeOf("number");
    expect(g20(runSecurities(small(), { ...theta, rules: [...theta.rules] }))?.run).toBe(g20(left)?.run);
    expect(g20(runSecurities(fund({ goal: { amountNow: 0, monthly: 210, months: 60 }, fund: { kind: "israeli-fund", drag: {} } }), theta))?.run).not.toBe(g20(left)?.run);
    expect(g20(counted)).toBeUndefined();
    // a house that confirms the sale commission leaves out only the purchases': the bound is the tax counting those would lower
    const sale = runSecurities(small({ by: "withholder", counts: { sale: ["TXS-47"] } }), theta);
    expect(g20(sale)?.amount).toBeCloseTo((sale.taxAtExit - counted.taxAtExit) / atExit(sale), 2);
    // under P-01 of what is left, no catch: one order of 100,000 leaves out 0.3% twice, a bound near 0.15% of the amount
    // an income whose tax uses every credit point every resident has, so no G-23 bound stands beside G-20's (method §13)
    const big = runSecurities(fund({ fund: { kind: "israeli-fund", drag: {} }, profile: { annualIncome: 144_000 } }), theta);
    const bigCounted = runSecurities(fund({ fund: { kind: "israeli-fund", drag: {} }, gainTax: { by: "self" }, profile: { annualIncome: 144_000 } }), theta);
    expect((big.taxAtExit - bigCounted.taxAtExit) / big.nominal).toBeGreaterThan(0);
    expect((big.taxAtExit - bigCounted.taxAtExit) / big.nominal).toBeLessThan(0.005);
    expect(g20(big)).toBeUndefined();
    // a run made with no threshold says any bound above 0
    expect(g20(runSecurities(fund({ fund: { kind: "israeli-fund", drag: {} } }), { rules: ctx.rules, runDate: ctx.runDate }))?.amount).toBeCloseTo((big.taxAtExit - bigCounted.taxAtExit) / atExit(big), 2);
    // a gain the commissions would not have lowered (the flat market's, no gain at all) raises none
    expect(g20(runSecurities(fund({ market: { grossReturn: 0, inflation: 0 }, fund: { kind: "israeli-fund", drag: {} } }), ctx))).toBeUndefined();
    // a CPI-linked bond sold at par plus its index (A-27) has no real gain before its commissions: counting them makes a loss, which the
    // bond's own coupons of the exit year take through the return (TXI-17 (a)), so the bound is that coupons' tax back, under P-01 of what is
    // left here, so said by a run with no threshold
    const linked = (gainTax?: GainTax) =>
      runBond({ goal: { amountNow: 0, monthly: 300, months: 36 }, market: { inflation: 0.03 }, bond: { coupon: 0.01, linkage: "cpi", couponEveryMonths: 12 }, tariff: { buy: { rate: 0.002, min: 30 }, sell: { rate: 0.002, min: 30 } }, profile: {}, ...(gainTax ? { gainTax } : {}) }, { rules: ctx.rules, runDate: ctx.runDate });
    const bondLeft = linked();
    const bondCounted = linked({ by: "self" });
    expect(bondLeft.taxAtExit).toBeCloseTo(bondCounted.taxAtExit, 9);
    expect(bondCounted.detail.couponTaxBack).toBeGreaterThan(0);
    expect(g20(bondLeft)?.amount).toBeCloseTo((bondCounted.nominal - bondLeft.nominal) / atExit(bondLeft), 2);
    // a makam sold at the horizon says it as a fund does: eleven series of 300 a month at 10%, each paying the 20 NIS minimum both ways
    const makam = (gainTax?: GainTax) =>
      runMakam({ goal: { amountNow: 0, monthly: 300, months: 11 }, market: { inflation: 0.02 }, makam: { yield: 0.1 }, tariff: { buy: { rate: 0.001, min: 20 }, sell: { rate: 0.001, min: 20 } }, ...(gainTax ? { gainTax } : {}) }, theta);
    const makamLeft = makam();
    const makamCounted = makam({ by: "self" });
    // the bound is what the run with every item counted leaves more, its lower tax with what that cash bought in the meantime (F-24)
    const makamLower = makamCounted.nominal - makamLeft.nominal;
    expect(makamLower).toBeGreaterThanOrEqual(makamLeft.taxAtExit + makamLeft.taxDuring - makamCounted.taxAtExit - makamCounted.taxDuring - 1e-9);
    expect(makamLower / makamLeft.nominal).toBeGreaterThan(0.005);
    expect(g20(makamLeft)?.amount).toBeCloseTo(makamLower / atExit(makamLeft), 2);
    expect(g20(makamCounted)).toBeUndefined();
  });

  it("G-20's bound is the whole tax's: above the surtax threshold, the 3% on the gain the items would have lowered is in it (F-43)", () => {
    const atExit = (r: RunResult) => must(r.series.find((p) => p.month === r.exitMonth), "the exit month's point").index;
    const g20 = (r: RunResult) => r.flags.find((f) => f.code === "G-20");
    // 1,000 a month for ten years: the gain stays above 0 with every commission counted, so each shekel the commissions take off it is taxed
    // at 25% (TXS-09) and, above the threshold, 3% more (TXG-09)
    const run = (profile: SecuritiesInput["profile"], gainTax?: GainTax) => runSecurities(fund({ goal: { amountNow: 0, monthly: 1_000, months: 120 }, fund: { kind: "israeli-fund", drag: {} }, profile, ...(gainTax ? { gainTax } : {}) }), ctx);
    const rich = { otherIncome: 2_000_000 };
    const left = run(rich);
    const counted = run(rich, { by: "self" });
    expect(counted.detail.realGain).toBeGreaterThan(0);
    const less = must(left.detail.realGain, "the real gain, commissions left out") - must(counted.detail.realGain, "the real gain, all counted");
    expect(left.taxAtExit - counted.taxAtExit).toBeCloseTo(0.28 * less, 6);
    expect(run({}).taxAtExit - run({}, { by: "self" }).taxAtExit).toBeCloseTo(0.25 * less, 6);
    expect(g20(left)?.amount).toBeCloseTo((left.taxAtExit - counted.taxAtExit) / atExit(left), 2);
  });

  it("a flag raised again keeps the earliest month any raise named, as G-21 at the age-60 brackets and then at a year's surtax (TXG-11)", () => {
    const t = new Tally();
    t.flag("G-21");
    t.flag("G-21", 24);
    t.flag("G-21", 12);
    t.flag("G-21");
    expect(t.flags).toEqual([{ code: "G-21", month: 12 }]);
  });

  it("G-20 is raised only from an agora: two computations that differ by rounding raise nothing", () => {
    const at = (lower: number, read = true) => {
      const t = new Tally();
      flagLeftOut(t, { lower, indexAtExit: 1.1, exitMonth: 12, read });
      return t.flags;
    };
    // in today's shekels (÷ 1.1), then to the agora: 0.0045 is no agora, 0.0059 one
    expect(at(0.005)).toEqual([]);
    expect(at(1e-9)).toEqual([]);
    // the commissions it bounds are the account's own (`Flag.account`)
    expect(at(0.0065)).toEqual([{ code: "G-20", month: 12, amount: 0.01, account: {} }]);
    // where the house's documents were not read, the words say the site did not check
    expect(at(0.0065, false)).toEqual([{ code: "G-20", month: 12, amount: 0.01, form: "unread", account: {} }]);
  });

  it("the exit year's custody and account fees come off the gain only where the computation counts them, and a house's own words carry its rule's strength (TXS-06, TXS-47, G-20)", () => {
    const withFees = (gainTax?: GainTax) =>
      runSecurities(fund({ goal: { amountNow: 100_000, monthly: 0, months: 24 }, fund: { kind: "israeli-fund", drag: {} }, tariff: { buy: { rate: 0.003, min: 25 }, sell: { rate: 0.003, min: 25 }, custody: { rate: 0.002, everyMonths: 1 }, monthlyFee: 10 }, ...(gainTax ? { gainTax } : {}) }), ctx);
    const none = withFees();
    const all = withFees({ by: "self" });
    // each run's own exit-year fees: the units its sales during the run took for their tax differ with what the gain counts (F-08 step 5)
    const feesOf = (r: typeof none) => must(r.detail.exitYearCustody, "the exit year's custody") + must(r.detail.exitYearAccount, "the exit year's account fees");
    const fees = feesOf(none);
    expect(fees).toBeGreaterThan(0);
    expect(none.detail.exitYearFees).toBe(0);
    expect(all.detail.exitYearFees).toBeCloseTo(feesOf(all), 9);
    // Bank Hapoalim's words: the sale commission, custody and account fees, each on TXS-47, an institution's rule
    const hapoalim = withFees({ by: "withholder", counts: { sale: ["TXS-47"], custody: ["TXS-47"], account: ["TXS-47"] } });
    expect(hapoalim.detail.exitYearFees).toBeCloseTo(feesOf(hapoalim), 9);
    // its gain is the one that counts nothing less those fees and less the sale's commission, which is part of the run's trade fees
    const saleOff = must(none.detail.realGain, "the real gain, nothing counted") - fees - must(hapoalim.detail.realGain, "Bank Hapoalim's real gain");
    expect(saleOff).toBeGreaterThan(0);
    expect(saleOff).toBeLessThan(hapoalim.fees.trade);
    expect(hapoalim.rules.map((r) => r.id)).toContain("TXS-47");
    expect(hapoalim.labels).toContainEqual(expect.objectContaining({ ruleId: "TXS-47", code: "institution-source" }));
    expect(none.rules.map((r) => r.id)).not.toContain("TXS-47");
    expect(all.rules.map((r) => r.id)).not.toContain("TXS-47");
  });

  it("G-14 when a provident track has no direct expenses figure", () => {
    const r = runProvident(
      {
        wrapper: "kupat-gemel-lehashkaa",
        goal: { amountNow: 10_000, monthly: 0, months: 12 },
        market: { grossReturn: 0.05, inflation: 0.02 },
        fees: { deposit: 0, balance: 0.008, direct: 0 },
        profile: {},
      },
      ctx,
    );
    expect(codes(r)).toContain("G-14");
  });
});

it("charges no custody on money-market fund units (BRK-17, BANK-18)", () => {
  const r = runSecurities(
    fund({
      market: { grossReturn: 0.03, inflation: 0.02 },
      fund: { kind: "money-market-daily", drag: { management: 0.0018 } },
      tariff: { custody: { rate: 0.0015, min: 15, everyMonths: 3 } },
    }),
    ctx,
  );
  expect(r.fees.custody).toBe(0);
});

it("keeps the run date's tax year", () => {
  expect(ruleBook({ rules, runDate }).taxYear).toBe(2026);
});

// ---------------------------------------------------------------------------------------------------------
// Independent finance review, 2026-10-23, second batch.

describe("M1: a self-employed person below the beneficiary threshold gets TXP-05 limb (1), not limb (2)", () => {
  // Brackets: a flat 30% so the deduction's value is easy to check by hand. Business income of 100,000, no
  // employer deposits, deposits under the TXP-03 threshold (26,436). Eligible income E = min(100,000, 164,400)
  // = 100,000 (TXP-05, eligible_income_cap_non_work); 7% x E = 7,000; 12% x E = 12,000; the credit cap is 5% x E
  // = 5,000 (TXP-02 no-work-income limb), floor 2,268.
  const book = ruleBook(ctx);
  const flat = [{ upTo: null, rate: 0.3 }];
  const business: PensionRelief = { taxableIncome: 100_000, insuredIncome: 0, existingOwn: 0, employer: 0, businessIncome: true };
  const relief = (p: PensionRelief, gross: number) => beneficiaryRelief(book, p, gross, taxAtBrackets(flat), false);

  it("under the 12% line: 7% of the income is deducted, the rest earns the 35% credit", () => {
    // Deposit 10,000: deduction min(10,000, 7,000) + min(4,000, max(0, 10,000 - 12,000)) = 7,000 (value 30% = 2,100).
    // Left 3,000: credited min(3,000, max(2,268, 5,000)) = 3,000; credit 35% = 1,050. Relief 3,150.
    const r = relief(business, 10_000);
    expect(r.beneficiary).toBe(false);
    expect(r.tier1).toBeCloseTo(7_000, 9);
    expect(r.deductionValue).toBeCloseTo(2_100, 9);
    expect(r.credited).toBeCloseTo(3_000, 9);
    expect(r.credit).toBeCloseTo(1_050, 9);
    expect(r.relief).toBeCloseTo(3_150, 9);
  });

  it("over the 12% line: 4% more is deducted on the part above it, and the credit stops at 5%", () => {
    // Deposit 14,000: deduction 7,000 + min(4,000, 14,000 - 12,000 = 2,000) = 9,000 (value 2,700).
    // Left 5,000: credited min(5,000, 5,000) = 5,000; credit 1,750. Relief 4,450.
    const r = relief(business, 14_000);
    expect(r.deduction).toBeCloseTo(9_000, 9);
    expect(r.deductionValue).toBeCloseTo(2_700, 9);
    expect(r.credited).toBeCloseTo(5_000, 9);
    expect(r.relief).toBeCloseTo(4_450, 9);
    // Deposit 20,000: deduction 7,000 + min(4,000, 8,000) = 11,000; left 9,000, credited at the 5,000 cap.
    const big = relief(business, 20_000);
    expect(big.deduction).toBeCloseTo(11_000, 9);
    expect(big.credited).toBeCloseTo(5_000, 9);
    expect(big.relief).toBeCloseTo(0.3 * 11_000 + 0.35 * 5_000, 9);
  });

  it("caps the eligible income at 164,400 (TXP-05)", () => {
    // Income 300,000: E = 164,400; 7% x E = 11,508; deposit 11,508 is deducted whole.
    const r = relief({ ...business, taxableIncome: 300_000 }, 11_508);
    expect(r.deduction).toBeCloseTo(11_508, 9);
    expect(r.relief).toBeCloseTo(0.3 * 11_508, 9);
  });

  it("leaves the work-income path unchanged: limb (2) 5% of non-insured work income, credit 7%", () => {
    // Deposit 10,000: deduction 5% x 100,000 = 5,000 (value 1,500); left 5,000, cap 7% x 100,000 = 7,000, credit
    // 35% x 5,000 = 1,750; relief 3,250 (the business path above gives 3,150).
    const work = relief({ ...business, businessIncome: false }, 10_000);
    expect(work.tier1).toBeCloseTo(5_000, 9);
    expect(work.relief).toBeCloseTo(3_250, 9);
  });

  it("the pension run marks a self-employed person's income as business income", () => {
    // One tax year of 12 deposits; the deposit of 10,000 earns the relief of the first case at the real brackets.
    const brackets = book.brackets("TXG-02", "brackets");
    const reliefOf10k = deductionValue(brackets, 100_000, 7_000) + 0.35 * 3_000;
    const input: PensionInput = {
      wrapper: "pension-comprehensive",
      goal: { amountNow: 0, monthly: (10_000 - reliefOf10k) / 12, months: 12, contributions: "nominal" },
      market: { grossReturn: 0.05, inflation: 0.02 },
      fees: { deposit: 0, balance: 0, direct: 0 },
      insurance: { rate: 0 },
      pension: { employment: "self-employed", annualIncome: 100_000 },
      profile: { ageAtStart: 30 },
    };
    const r = runPension(input, ctx);
    expect(r.years[0]!.gross).toBeCloseTo(10_000, 4);
    expect(r.years[0]!.beneficiary).toBe(false);
    expect(r.years[0]!.deduction).toBeCloseTo(7_000, 4);
    expect(r.detail.reliefTotal).toBeCloseTo(reliefOf10k, 4);
  });
});

describe("M3: a study fund's lock is 3 years from the first payment at retirement age (TXH-10, KH-12)", () => {
  const fundAt = (ageAtStart: number, months: number) =>
    runProvident(
      {
        wrapper: "keren-hishtalmut",
        goal: { amountNow: 10_000, monthly: 0, months },
        market: { grossReturn: 0.05, inflation: 0.025 },
        fees: { deposit: 0, balance: 0.006, direct: 0.0011 },
        hishtalmut: { employment: "employee", monthlySalary: 12_000, clockStartMonth: 0 },
        profile: { ageAtStart },
      },
      ctx,
    );

  it("from age 62 the first lawful exit is month 60, when the person reaches 67 (PEN-26), not month 72", () => {
    // The profile has no sex, so the higher retirement age, 67 (PEN-26; also the mandatory age), is used: the
    // person reaches it at 12 x (67 - 62) = 60 months, after the 36 months of TXH-10. Exit = max(36, 60) = 60 < 72.
    const r = fundAt(62, 48);
    expect(r.exitMonth).toBe(60);
    expect(r.outcome).toMatchObject({ code: "listed-not-ranked", reason: "B3", untilMonth: 60 });
    expect(ids(r)).toEqual(expect.arrayContaining(["TXH-10", "PEN-26"]));
    expect(r.labels).toContainEqual(expect.objectContaining({ code: "reading", ruleId: "KH-12" }));
  });

  it("from age 65 the exit is 3 years from the first payment: max(36, 12 x (67 - 65) = 24) = 36", () => {
    const r = fundAt(65, 24);
    expect(r.exitMonth).toBe(36);
    expect(r.outcome).toMatchObject({ code: "listed-not-ranked", reason: "B3", untilMonth: 36 });
    // A horizon past month 36 is lawful at the horizon and ranks.
    expect(fundAt(65, 40).outcome).toEqual({ code: "eligible" });
  });

  it("a person who is young keeps the 6-year lock and no KH-12 reading label", () => {
    const r = fundAt(22, 48);
    expect(r.exitMonth).toBe(72);
    expect(r.labels.some((l) => l.ruleId === "KH-12")).toBe(false);
    expect(fundAt(62, 72).outcome).toEqual({ code: "eligible" });
  });
});
