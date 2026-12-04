// Golden scenarios (tests/golden/scenarios.md) for the formulas release 1 computes (docs/architecture.md §7).
// Inputs are the scenario's own; expected values are the approved independent check.
import { describe, expect, it } from "vitest";
import {
  runBond,
  runDeposit,
  runMakam,
  runProvident,
  runSecurities,
  type RunResult,
  type SecuritiesInput,
} from "../../src/index.ts";
import { context, g23Keys, golden, pointsBound } from "./harness.ts";

const ctx = context();
const flagCodes = (r: RunResult) => r.flags.map((f) => f.code);
const labelOf = (r: RunResult, ruleId: string) => r.labels.find((l) => l.ruleId === ruleId)?.code;
const yearEnd = (r: RunResult, year: number) => r.series[12 * year]!;

// Method G-23: a run with no other income entered leaves the 2¼ credit points every resident has unused beside its tax, so G-23 is raised in its
// tax wording where what they could take off the run's tax reaches P-01 of what it leaves (§13); the bound is the independent check's.

// S14's Israeli accumulating ETF at a bank brokerage: reused by S33, S34, S36 and S47.
const s14Fund = {
  kind: "israeli-fund" as const,
  drag: { management: 0.008, variable: 0.003, trustee: 0.000085 },
  halfSpread: 0.0005,
};
const s14Tariff = {
  buy: { rate: 0.003, min: 25 },
  sell: { rate: 0.003, min: 25 },
  custody: { rate: 0.0015, min: 15, everyMonths: 3 },
};
const s08Bond = { coupon: 0.0375, linkage: "unlinked" as const, couponEveryMonths: 12 };
const s08Tariff = {
  buy: { rate: 0.002, min: 30 },
  sell: { rate: 0.002, min: 30 },
  custody: { rate: 0.001, min: 10, everyMonths: 3 },
};

const s11: SecuritiesInput = {
  goal: { amountNow: 50_000, monthly: 1_000, months: 24 },
  market: { grossReturn: 0.0325, inflation: 0.03 },
  fund: { kind: "money-market-daily", drag: { management: 0.0016, trustee: 0.0002 } },
  tariff: {},
  profile: {},
};

describe("Part A: the ledger on single instruments", () => {
  it("S01 unlinked bank deposit, one-month ladder", () => {
    const r = runDeposit(
      {
        goal: { amountNow: 50_000, monthly: 1_000, months: 36 },
        market: { inflation: 0.03 },
        deposit: { rate: 0.035, termMonths: 1, linkage: "unlinked" },
        profile: { annualIncome: 144_000 },
      },
      ctx,
    );
    const g = golden("S01");
    g.value("real", r.real, 86_120.54);
    g.value("nominal", r.nominal, 94_106.24);
    g.value("paid in", r.paidIn, 87_690.8);
    g.value("interest", r.detail.interest, 7_547.57);
    g.value("tax during", r.taxDuring, 1_132.14);
    g.value("tax at exit", r.taxAtExit, 0);
    g.value("TXI-20 deduction", r.detail.txi20Deduction, 0);
    g.value("year 1 balance", yearEnd(r, 1).balance, 63_899.47);
    g.value("year 2 tax to date", yearEnd(r, 2).taxDuring, 676.91);
    g.done();
  });

  it("S02 same deposit, contributions constant in nominal terms", () => {
    const r = runDeposit(
      {
        goal: { amountNow: 50_000, monthly: 1_000, months: 36, contributions: "nominal" },
        market: { inflation: 0.03 },
        deposit: { rate: 0.035, termMonths: 1, linkage: "unlinked" },
        profile: { annualIncome: 144_000 },
      },
      ctx,
    );
    const g = golden("S02");
    g.value("real", r.real, 84_523.92);
    g.value("nominal", r.nominal, 92_361.56);
    g.value("paid in", r.paidIn, 86_000);
    g.value("tax during", r.taxDuring, 1_122.63);
    g.value("tax at exit", r.taxAtExit, 0);
    g.done();
  });

  it("S03 CPI-linked one-year deposit", () => {
    const r = runDeposit(
      {
        goal: { amountNow: 100_000, monthly: 0, months: 36 },
        market: { inflation: 0.03 },
        deposit: { rate: 0.012, termMonths: 12, linkage: "cpi" },
        profile: {},
      },
      ctx,
    );
    const g = golden("S03");
    g.value("real", r.real, 102_724.37);
    g.value("nominal", r.nominal, 112_249.7);
    g.value("tax during", r.taxDuring, 963.88);
    g.value("tax at exit", r.taxAtExit, 0);
    g.value("year 1 tax", yearEnd(r, 1).taxDuring, 309);
    g.value("G-23 bound", pointsBound(r), 963.88);
    g.done();
    expect(g23Keys(r)).toEqual(["G-23 tax"]);
  });

  it("S04 prime-linked monthly deposit, 15% bucket (TXI-04)", () => {
    const r = runDeposit(
      {
        goal: { amountNow: 50_000, monthly: 1_000, months: 36 },
        market: { inflation: 0.03 },
        deposit: { rate: 0.0475 - 0.014, termMonths: 1, linkage: "prime" },
        profile: { annualIncome: 144_000 },
      },
      ctx,
    );
    const g = golden("S04");
    g.value("real", r.real, 85_859.33);
    g.value("nominal", r.nominal, 93_820.81);
    g.value("tax during", r.taxDuring, 1_081.77);
    g.value("tax at exit", r.taxAtExit, 0);
    g.done();
    // since 2026-10-26 TXI-04 states the prime case (the statutory index is the CPI or an exchange rate), so it is cited, not labelled a reading
    expect(labelOf(r, "TXI-04")).toBeUndefined();
    expect(r.rules.map((u) => u.id)).toContain("TXI-04");
  });

  it("S05 current-account credit balance", () => {
    const r = runDeposit(
      {
        goal: { amountNow: 30_000, monthly: 0, months: 12 },
        market: { inflation: 0.03 },
        deposit: { kind: "current-account", rate: 0.005, termMonths: 1, linkage: "unlinked" },
        profile: {},
      },
      ctx,
    );
    const g = golden("S05");
    g.value("real", r.real, 29_249.96);
    g.value("nominal", r.nominal, 30_127.46);
    g.value("tax during", r.taxDuring, 22.49);
    g.value("tax at exit", r.taxAtExit, 0);
    g.done();
  });

  it("S06 makam rolled yearly", () => {
    const r = runMakam(
      {
        goal: { amountNow: 100_000, monthly: 0, months: 24 },
        market: { inflation: 0.03 },
        makam: { yield: 0.039 },
        tariff: { buy: { rate: 0.001, min: 20 } },
      },
      ctx,
    );
    const g = golden("S06");
    g.value("real", r.real, 100_411.66);
    g.value("nominal", r.nominal, 106_526.73);
    g.value("trade", r.fees.trade, 203.01);
    g.value("custody", r.fees.custody, 0);
    g.value("tax on the discount", r.taxDuring, 1_187.6);
    g.value("G-23 bound", pointsBound(r), 1_187.6);
    g.done();
    expect(g23Keys(r)).toEqual(["G-23 tax"]);
    expect(r.taxAtExit).toBe(0);
    expect(flagCodes(r)).toContain("G-09");
  });

  it("S07 makam sold before redemption", () => {
    const r = runMakam(
      {
        goal: { amountNow: 100_000, monthly: 0, months: 18 },
        market: { inflation: 0.03 },
        makam: { yield: 0.039 },
        tariff: { buy: { rate: 0.001, min: 20 }, sell: { rate: 0.001, min: 20 } },
      },
      ctx,
    );
    const g = golden("S07");
    g.value("real", r.real, 100_155.62);
    g.value("nominal", r.nominal, 104_696.26);
    g.value("trade", r.fees.trade, 308.11);
    g.value("tax during", r.taxDuring, 584.42);
    g.value("tax at exit", r.taxAtExit, 298.71);
    g.value("G-23 bound", pointsBound(r), 883.12);
    g.done();
    expect(g23Keys(r)).toEqual(["G-23 tax"]);
    // the G-20 bound, 31.23, is below P-01 of what is left alone, and G-23's is not below it, so it counts beside nothing (method §13)
    expect(flagCodes(r)).not.toContain("G-20");
  });

  it("S08 unlinked fixed-rate government bond", () => {
    const r = runBond(
      {
        goal: { amountNow: 100_000, monthly: 0, months: 36 },
        market: { inflation: 0.03 },
        bond: s08Bond,
        tariff: s08Tariff,
        profile: {},
      },
      ctx,
    );
    const g = golden("S08");
    g.value("real", r.real, 98_902.71);
    g.value("nominal", r.nominal, 108_073.66);
    g.value("trade", r.fees.trade, 469.47);
    g.value("custody", r.fees.custody, 1_235.31);
    g.value("tax during", r.taxDuring, 1_725.61);
    g.value("tax at exit", r.taxAtExit, 0);
    g.value("year 1 coupon", r.detail.coupon1, 3_731.3);
    g.value("gain at exit", r.detail.gain, 0);
    g.value("G-23 bound", pointsBound(r), 1_725.61);
    g.done();
    expect(g23Keys(r)).toEqual(["G-23 tax"]);
  });

  it("S57 unlinked government bond above the surtax threshold: the surtax during the run leaves the account (F-43)", () => {
    const run = (profile: { otherIncome?: number }) => runBond({ goal: { amountNow: 100_000, monthly: 0, months: 36 }, market: { inflation: 0.03 }, bond: s08Bond, tariff: s08Tariff, profile }, ctx);
    const r = run({ otherIncome: 1_000_000 });
    const g = golden("S57");
    g.value("real", r.real, 98_578.95);
    g.value("nominal", r.nominal, 107_719.88);
    g.value("trade", r.fees.trade, 469.01);
    g.value("custody", r.fees.custody, 1_233.94);
    g.value("tax during", r.taxDuring, 2_068.43);
    g.value("tax at exit", r.taxAtExit, 0);
    const s08 = run({});
    g.value("less than S08", s08.nominal - r.nominal, 353.78);
    g.value("real, less than S08", s08.real - r.real, 323.76);
    g.done();
    expect(r.flags).toContainEqual({ code: "G-21", month: 12 });
    // the brackets read past their freeze raise no flag (method G-36), and no G-23: a run with no relief on a deposit has none on the relief,
    // and the other income of 1,000,000 is taxed far above the 2¼ points every resident has, so it leaves none unused for the tax the run
    // charges (method G-23)
    expect(flagCodes(r)).not.toContain("G-36");
    expect(flagCodes(r)).not.toContain("G-23");
  });

  it("S09 CPI-linked government bond", () => {
    const r = runBond(
      {
        goal: { amountNow: 100_000, monthly: 0, months: 36 },
        market: { inflation: 0.03 },
        bond: { coupon: 0.019, linkage: "cpi", couponEveryMonths: 12 },
        tariff: s08Tariff,
        profile: {},
      },
      ctx,
    );
    const g = golden("S09");
    g.value("real", r.real, 102_625.72);
    g.value("nominal", r.nominal, 112_141.89);
    g.value("trade", r.fees.trade, 481.17);
    g.value("custody", r.fees.custody, 1_270.69);
    g.value("tax during", r.taxDuring, 1_519.94);
    g.value("tax at exit", r.taxAtExit, 0);
    g.value("real gain at exit", r.detail.gain, 0);
    g.value("G-23 bound", pointsBound(r), 1_519.94);
    g.done();
    expect(g23Keys(r)).toEqual(["G-23 tax"]);
  });

  const s10 = { goal: { amountNow: 100_000, monthly: 0, months: 36 }, market: { inflation: -0.01 }, bond: { coupon: 0.019, linkage: "cpi" as const, couponEveryMonths: 12 }, tariff: s08Tariff, profile: {} };
  it("S10 CPI-linked bond under deflation, no floor", () => {
    // the 2028 coupon reads that year's surtax threshold at a falling CPI, which TXG OQ17 holds open; every reading it allows gives the same
    // run, since the scenario's income never reaches the threshold, so the figures stand and carry the question (method §13)
    const r = runBond(s10, ctx);
    const g = golden("S10");
    // 2026-10-26: the CPI fell, so each lot's inflationary amount is zero and the nominal loss counts only beyond the fall (TXS-02).
    g.value("gain at exit", r.detail.gain, 0);
    g.value("real", r.real, 102_622.17);
    g.value("nominal", r.nominal, 99_574.19);
    g.value("trade", r.fees.trade, 456.34);
    g.value("custody", r.fees.custody, 1_190.84);
    g.value("tax during", r.taxDuring, 1_403.43);
    g.value("tax at exit", r.taxAtExit, 0);
    g.value("G-23 bound", pointsBound(r), 1_403.43);
    g.done();
    expect(g23Keys(r)).toEqual(["G-23 tax"]);
    // the bank's withholding counts no commission, so the fall leaves no loss (no G-07); counted, the commissions would make one in nominal
    // terms after the fall's cap, which the exit year's coupon would take through the return (TXI-17 (a)): a bound under P-01 of what is
    // left, so no G-20 (method §13)
    expect(flagCodes(r)).not.toContain("G-07");
    expect(flagCodes(r)).not.toContain("G-20");
    expect(flagCodes(r)).toContain("TXG-OQ17");
    expect(r.outcome).toEqual({ code: "eligible" });
  });

  it("S11 daily money-market fund at a bank", () => {
    const r = runSecurities(s11, ctx);
    const g = golden("S11");
    g.value("real", r.real, 74_103.42);
    g.value("nominal", r.nominal, 78_616.31);
    g.value("paid in", r.paidIn, 74_754.06);
    g.value("fund", r.fees.fund, 232.18);
    g.value("trade", r.fees.trade, 0);
    g.value("custody", r.fees.custody, 0);
    g.value("tax during", r.taxDuring, 0);
    g.value("tax at exit", r.taxAtExit, 36.57);
    g.value("real gain", r.detail.realGain, 146.29);
    g.value("year 1 balance", yearEnd(r, 1).balance, 63_927.1);
    g.done();
    expect(g23Keys(r)).toEqual([]);
    expect(labelOf(r, "MF-34")).toBe("proxy");
  });

  it("S12 renewable money-market fund, quarterly dates", () => {
    const r = runSecurities(
      {
        goal: { amountNow: 100_000, monthly: 0, months: 14 },
        market: { grossReturn: 0.0357, inflation: 0.03 },
        fund: { kind: "money-market-renewable", fixedDatesEveryMonths: 3 },
        tariff: {},
        profile: {},
      },
      ctx,
    );
    const g = golden("S12");
    g.value("nominal", r.nominal, 103_427.5);
    g.value("real at the exit date", r.real, 100_415.05);
    g.value("tax at exit", r.taxAtExit, 142.5);
    g.done();
    expect(g23Keys(r)).toEqual([]);
    expect(r.exitMonth).toBe(12);
    expect(Object.values(r.fees).reduce((a, b) => a + b, 0)).toBe(0);
  });

  it("S13 taxable shekel money-market fund (derived)", () => {
    const r = runSecurities({ ...s11, fund: { ...s11.fund, kind: "money-market-taxable" } }, ctx);
    const g = golden("S13");
    g.value("real", r.real, 73_540.48);
    g.value("nominal", r.nominal, 78_019.09);
    g.value("fund", r.fees.fund, 231.18);
    g.value("fund-level tax", r.detail.fundLevelTax, 616.98);
    g.value("tax during", r.taxDuring, 0);
    g.value("tax at exit", r.taxAtExit, 0);
    g.done();
    expect(labelOf(r, "TXS-12")).toBe("derived");
  });

  it("S14 Israeli accumulating ETF on a foreign index, bank brokerage", () => {
    const r = runSecurities(
      {
        goal: { amountNow: 20_000, monthly: 2_000, months: 60 },
        market: { grossReturn: 0.06, inflation: 0.025 },
        fund: s14Fund,
        tariff: s14Tariff,
        profile: {},
      },
      ctx,
    );
    const g = golden("S14");
    g.value("real", r.real, 142_622.28);
    g.value("nominal", r.nominal, 161_364.01);
    g.value("paid in", r.paidIn, 147_853.75);
    g.value("trade", r.fees.trade, 2_053.25);
    g.value("spread", r.fees.spread, 156.8);
    g.value("custody", r.fees.custody, 2_766.75);
    g.value("fund", r.fees.fund, 4_955.31);
    g.value("tax during", r.taxDuring, 49.4);
    g.value("tax at exit", r.taxAtExit, 2_619.42);
    g.value("real gain", r.detail.realGain, 10_477.68);
    g.value("exit-year custody deducted", r.detail.exitYearFees, 0);
    g.value("year 1 balance", yearEnd(r, 1).balance, 45_309.58);
    g.value("year 3 fees to date", yearEnd(r, 3).fees, 4_140.02);
    g.value("G-23 bound", pointsBound(r), 2_668.82);
    g.done();
    expect(g23Keys(r)).toEqual(["G-23 tax"]);
  });

  it("S15 Israeli open tracking fund, same index, no trading costs", () => {
    const r = runSecurities(
      {
        goal: { amountNow: 20_000, monthly: 2_000, months: 60 },
        market: { grossReturn: 0.06, inflation: 0.025 },
        fund: { kind: "israeli-fund", drag: { trustee: 0.0002 } },
        tariff: { ...s14Tariff, buy: { rate: 0.001, min: 10 }, sell: { rate: 0.001, min: 10 } },
        profile: {},
      },
      ctx,
    );
    const g = golden("S15");
    g.value("real", r.real, 147_482.9);
    g.value("nominal", r.nominal, 166_863.37);
    g.value("trade", r.fees.trade, 791.03);
    g.value("spread", r.fees.spread, 0);
    g.value("custody", r.fees.custody, 2_846.28);
    g.value("fund", r.fees.fund, 91.85);
    g.value("tax at exit", r.taxAtExit, 4_011.38);
    g.value("G-23 bound", pointsBound(r), 4_087.07);
    g.done();
    expect(g23Keys(r)).toEqual(["G-23 tax"]);
  });

  it("S16 TASE-registered foreign fund, FX index for tax", () => {
    const s16: SecuritiesInput = {
      goal: { amountNow: 100_000, monthly: 0, months: 60 },
      market: { grossReturn: 0.06, inflation: 0.025, fxChange: 0.01 },
      fund: { kind: "tase-foreign-fund", recordCurrency: "USD", notKnown: "documents", drag: { management: 0.0007, foreignWithholding: 0.0023 } },
      tariff: { ...s14Tariff, custody: { rate: 0.0015, everyMonths: 3 } },
      profile: {},
    };
    // the fund's annex states no index and the site did not read its documents (`notKnown`), so TXF OQ10 holds it between the exchange rate
    // and the CPI (F-04, D119); the scenario's arithmetic is the exchange rate's, made under that reading
    const r = runSecurities(s16, { ...ctx, readings: { "TXF OQ10": "fx" as const } });
    const g = golden("S16");
    g.value("real", r.real, 106_596.11);
    g.value("nominal", r.nominal, 120_603.71);
    g.value("trade", r.fees.trade, 681.45);
    g.value("spread", r.fees.spread, 0);
    g.value("custody", r.fees.custody, 3_416.8);
    g.value("fund", r.fees.fund, 1_692.74);
    g.value("tax at exit", r.taxAtExit, 6_461.97);
    g.value("real gain vs the exchange rate", r.detail.realGain, 25_847.88);
    g.value("G-23 bound", pointsBound(r), 6_563.35);
    g.done();
    expect(g23Keys(r)).toEqual(["G-23 tax"]);
    expect(labelOf(r, "TXF-11")).toBe("reading");
    expect(r.outcome).toEqual({ code: "eligible" });
  });

  // S17 to S19: a distributing ETF at a foreign broker, in USD. Filled in (Q5): 3.107 NIS/USD, USD 776.56 a share.
  const s17: SecuritiesInput = {
    goal: { amountNow: 100_000, monthly: 2_000, months: 60 },
    market: { grossReturn: 0.06, returnIn: "instrument", inflation: 0.025, fxChange: 0.01 },
    fund: {
      kind: "foreign-fund",
      domicile: "us",
      w8ben: true,
      drag: { management: 0.0003 },
      distribution: { yield: 0.013, perYear: 4 },
      sharePrice: 776.56,
    },
    tariff: {
      currency: { code: "USD", startRate: 3.107 },
      buy: { rate: 0, min: 2.5, in: "instrument", perShareAbove: { shares: 250, perShare: 0.01 } },
      sell: { rate: 0, min: 2.5, in: "instrument", perShareAbove: { shares: 250, perShare: 0.01 } },
      fx: 0.002,
    },
    broker: "foreign",
    profile: {},
  };

  it("S17 US-domiciled distributing ETF at a foreign broker, with W-8BEN", () => {
    const r = runSecurities(s17, ctx);
    const g = golden("S17");
    g.value("real", r.real, 244_332.03);
    g.value("nominal", r.nominal, 276_439.27);
    g.value("trade", r.fees.trade, 653.45);
    g.value("spread", r.fees.spread, 0);
    g.value("custody", r.fees.custody, 0);
    g.value("fund", r.fees.fund, 281.95);
    g.value("fx", r.fees.fx, 1_030.98);
    g.value("foreign tax", r.detail.foreignTax, 3_123.76);
    g.value("Israeli tax", r.detail.israeliTaxOnDistributions, 0);
    g.value("tax at exit", r.taxAtExit, 10_620.72);
    g.value("real gain", r.detail.realGain, 42_482.87);
    g.value("G-23 bound", pointsBound(r), 7_036.4);
    g.done();
    expect(g23Keys(r)).toEqual(["G-23 tax"]);
    expect(r.flags).toContainEqual({ code: "TXF-27", month: 33 });
    // the distributions' advance by 30 April (TXF-21), and the sale's report and advance by 31 July or 31 January (TXF-22)
    expect(flagCodes(r)).toContain("TXF-21");
    expect(flagCodes(r)).toContain("TXF-22");
    // with no distribution only the sale is left to report: TXF-22, and no TXF-21, whose 30 April is a distribution's advance
    const { distribution: _distribution, ...accumulating } = s17.fund;
    const sale = runSecurities({ ...s17, fund: accumulating }, ctx);
    expect(flagCodes(sale)).toContain("TXF-22");
    expect(flagCodes(sale)).not.toContain("TXF-21");
  });

  it("S18 same ETF without a W-8BEN", () => {
    const r = runSecurities({ ...s17, fund: { ...s17.fund, w8ben: false } }, ctx);
    const g = golden("S18");
    g.value("real", r.real, 243_718.17);
    g.value("nominal", r.nominal, 275_744.73);
    g.value("trade", r.fees.trade, 653.45);
    g.value("fund", r.fees.fund, 281.54);
    g.value("fx", r.fees.fx, 1_029.56);
    g.value("foreign tax", r.detail.foreignTax, 3_743.19);
    g.value("Israeli tax", r.detail.israeliTaxOnDistributions, 0);
    g.value("tax at exit", r.taxAtExit, 10_605.31);
    g.value("G-23 bound", pointsBound(r), 7_036.4);
    g.done();
    expect(g23Keys(r)).toEqual(["G-23 tax"]);
    expect(r.flags).toContainEqual({ code: "TXF-27", month: 33 });
  });

  it("S19 Irish distributing ETF at a foreign broker", () => {
    const r = runSecurities(
      {
        ...s17,
        fund: { ...s17.fund, domicile: "ireland", drag: { management: 0.0007, foreignWithholding: 0.0023 } },
      },
      ctx,
    );
    const g = golden("S19");
    g.value("real", r.real, 242_408.24);
    g.value("nominal", r.nominal, 274_262.67);
    g.value("trade", r.fees.trade, 653.45);
    g.value("fund", r.fees.fund, 2_802.4);
    g.value("fx", r.fees.fx, 1_025.2);
    g.value("foreign tax", r.detail.foreignTax, 0);
    g.value("Israeli tax", r.detail.israeliTaxOnDistributions, 3_103.69);
    g.value("tax at exit", r.taxAtExit, 9_913.61);
    g.value("G-23 bound", pointsBound(r), 9_267.19);
    g.done();
    expect(g23Keys(r)).toEqual(["G-23 tax"]);
    // 2026-10-26: Ireland deducts nothing from an Irish ETF's distribution to an Israeli resident (TXF-28), so G-05 is closed and no longer flagged.
    expect(flagCodes(r)).not.toContain("G-05");
    expect(r.rules.map((u) => u.id)).toContain("TXF-28");
    expect(flagCodes(r)).not.toContain("TXF-27");
  });
});

describe("Part B: provident-family wrappers", () => {
  const kgl = {
    wrapper: "kupat-gemel-lehashkaa" as const,
    goal: { amountNow: 20_000, monthly: 2_000, months: 60 },
    market: { grossReturn: 0.06, inflation: 0.025 },
    fees: { deposit: 0, balance: 0.008, direct: 0.001 },
    profile: {},
  };

  it("S20 kupat gemel lehashkaa, list fees", () => {
    const r = runProvident(kgl, ctx);
    const g = golden("S20");
    g.value("real", r.real, 148_018.98);
    g.value("nominal", r.nominal, 167_469.89);
    g.value("gross balance", r.detail.grossBalance, 170_494.14);
    g.value("balance fees", r.fees.balance, 3_686.78);
    g.value("direct expenses", r.fees.direct, 460.85);
    g.value("deposit fees", r.fees.deposit, 0);
    g.value("tax during", r.taxDuring, 0);
    g.value("tax at exit", r.taxAtExit, 3_024.25);
    g.value("year 2 balance", yearEnd(r, 2).balance, 73_920.26);
    g.value("G-23 bound", pointsBound(r), 3_024.25);
    g.done();
    expect(g23Keys(r)).toEqual(["G-23 tax"]);
    expect(r.routed).toEqual([]);
    // 2026-11-07: G-02 is answered by law (TXK-07), so the run no longer flags it.
    expect(flagCodes(r)).not.toContain("G-02");
    // 2026-10-26: no National Insurance on the lump sum's gains (TXK-27), so G-11 is no longer flagged for it.
    expect(flagCodes(r)).not.toContain("G-11");
    expect(r.rules.map((u) => u.id)).toContain("TXK-27");
    // 2026-10-25 tax-bases research: TXK-07's base and rate rest on the Ordinance (s.3(ה4)(3), s.9(13), s.125ג) and the 2016 bill's notes, so no institution label.
    expect(labelOf(r, "TXK-07")).toBeUndefined();
  });

  it("S21 kupat gemel lehashkaa, ceiling breached", () => {
    const r = runProvident({ ...kgl, goal: { amountNow: 90_000, monthly: 0, months: 12 } }, ctx);
    const g = golden("S21");
    g.value("accepted", r.paidIn, 83_641);
    g.value("routed", r.routed.reduce((a, x) => a + x.amount, 0), 6_359);
    g.value("G-23 bound", pointsBound(r), 533.2);
    g.done();
    expect(g23Keys(r)).toEqual(["G-23 tax"]);
    expect(r.routed).toEqual([{ month: 0, amount: 6_359 }]);
  });

  it("S22 kupat gemel lehashkaa, fee discount cannot end inside 5 years", () => {
    const r = runProvident(
      { ...kgl, fees: { ...kgl.fees, balance: 0.005, discount: { months: 24, listRate: 0.0105 } } },
      ctx,
    );
    const g = golden("S22");
    g.value("real", r.real, 149_026.95);
    g.value("nominal", r.nominal, 168_610.32);
    g.value("balance fees", r.fees.balance, 2_317.48);
    g.value("tax at exit", r.taxAtExit, 3_404.39);
    g.value("G-23 bound", pointsBound(r), 3_404.39);
    g.done();
    expect(g23Keys(r)).toEqual(["G-23 tax"]);
    expect(flagCodes(r)).toContain("PF-13");
  });

  it("F-16 a discounted deposit fee reverts to its list rate after PF-13's 5 years, not before", () => {
    // 0% on deposits for 60 months, then the 4% list rate: the 12 nominal deposits of months 61 to 72 pay 4% of 2,000 each
    const run = (months: number, depositDiscount?: { months: number; listRate: number }) =>
      runProvident({ ...kgl, goal: { ...kgl.goal, months, contributions: "nominal" as const }, fees: { ...kgl.fees, deposit: 0, ...(depositDiscount ? { depositDiscount } : {}) } }, ctx);
    const inside = run(60, { months: 0, listRate: 0.04 });
    expect(inside.fees.deposit).toBe(0);
    expect(inside.real).toBeCloseTo(run(60).real, 9);
    const after = run(72, { months: 0, listRate: 0.04 });
    expect(after.fees.deposit).toBeCloseTo(0.04 * 2_000 * 12, 9);
    expect(flagCodes(after)).toContain("PF-13");
    // a printed period longer than five years holds: 84 months covers all 72
    expect(run(72, { months: 84, listRate: 0.04 }).fees.deposit).toBe(0);
  });

  const s23 = {
    wrapper: "keren-hishtalmut" as const,
    goal: { amountNow: 0, monthly: 300, months: 84, contributions: "nominal" as const },
    market: { grossReturn: 0.06, inflation: 0.025 },
    fees: { deposit: 0, balance: 0.006, direct: 0.0011 },
    hishtalmut: { employment: "employee" as const, monthlySalary: 12_000, clockStartMonth: 0 },
    profile: {},
  };

  it("S23 keren hishtalmut, employee, own money past 6 years", () => {
    const r = runProvident(s23, ctx);
    const g = golden("S23");
    g.value("real", r.real, 25_547.77);
    g.value("nominal", r.nominal, 30_368.28);
    g.value("paid in", r.paidIn, 25_200);
    g.value("balance fees", r.fees.balance, 607.7);
    g.value("direct expenses", r.fees.direct, 111.41);
    g.value("tax at exit", r.taxAtExit, 0);
    g.done();
    expect(r.outcome.code).toBe("eligible");
  });

  it("S24(a) keren hishtalmut, horizon 4 years: listed with its value at the 6-year exit", () => {
    const r = runProvident({ ...s23, goal: { ...s23.goal, months: 48 } }, ctx);
    const g = golden("S24");
    g.value("value at month 72", r.nominal, 17_739.1);
    g.value("real at month 72", r.real, 15_296.37);
    g.value("balance at month 48", r.series[48]!.balance, 16_013.59);
    g.done();
    expect(r.exitMonth).toBe(72);
    expect(r.outcome).toMatchObject({ code: "listed-not-ranked", reason: "B3", untilMonth: 72 });
  });

  it("S25 keren hishtalmut, salary above the determining-salary cap (own money)", () => {
    const r = runProvident(
      { ...s23, goal: { ...s23.goal, monthly: 500 }, hishtalmut: { ...s23.hishtalmut, monthlySalary: 20_000 } },
      ctx,
    );
    const g = golden("S25");
    g.value("real", r.real, 42_362.61);
    g.value("nominal", r.nominal, 50_355.83);
    g.value("benefited a month", r.detail.benefitedMonthly, 392.8);
    g.value("excess a month", r.detail.excessMonthly, 107.2);
    g.value("tax on the excess gains", r.taxAtExit, 257.96);
    g.done();
    // 2026-10-25 scope pass: TXH-11's real base now rests on the Chief Economist paper (primary), so the run carries no institution label.
    expect(labelOf(r, "TXH-11")).toBeUndefined();
  });

  it("S33 IRA hishtalmut with brokerage inside", () => {
    const r = runSecurities(
      {
        goal: { amountNow: 250_000, monthly: 0, months: 60 },
        market: { grossReturn: 0.06, inflation: 0.025 },
        fund: s14Fund,
        tariff: {
          buy: { rate: 0.001, min: 15 },
          sell: { rate: 0.001, min: 15 },
          custody: { rate: 0.0005, everyMonths: 3 },
        },
        wrapper: { kind: "ira-hishtalmut", managerFee: 0.003, clockStartMonth: -72 },
        profile: {},
      },
      ctx,
    );
    const g = golden("S33");
    g.value("real", r.real, 272_092.92);
    g.value("nominal", r.nominal, 307_848.16);
    g.value("trade", r.fees.trade, 557.91);
    g.value("spread", r.fees.spread, 282.46);
    g.value("custody", r.fees.custody, 2_795.46);
    g.value("fund", r.fees.fund, 15_380.09);
    g.value("IRA manager", r.fees.manager, 4_178.82);
    g.value("tax", r.taxAtExit + r.taxDuring, 0);
    g.value("year 1 balance", yearEnd(r, 1).balance, 260_392.65);
    g.done();
  });
});

describe("Part C: exit-year tax features", () => {
  it("S34 exit at age 60 with low other income", () => {
    const r = runSecurities(
      {
        goal: { amountNow: 300_000, monthly: 0, months: 60 },
        market: { grossReturn: 0.06, inflation: 0.025 },
        fund: s14Fund,
        tariff: s14Tariff,
        profile: { ageAtStart: 55, otherIncome: 60_000 },
      },
      ctx,
    );
    const g = golden("S34");
    g.value("real gain", r.detail.realGain, 38_791.88);
    g.value("tax at the brackets", r.taxAtExit, 4_183.29);
    g.value("withheld", r.detail.withheld, 9_752.64);
    g.value("refund", r.detail.refund, 5_514.68);
    g.value("nominal after refund", r.nominal, 361_760.16);
    g.value("real", r.real, 319_743.27);
    g.value("trade", r.fees.trade, 1_998.44);
    g.value("spread", r.fees.spread, 338.18);
    g.value("custody", r.fees.custody, 10_024.88);
    g.value("fund", r.fees.fund, 18_375.83);
    g.done();
    // what the other income of 60,000 leaves of the points unused and G-20's bound are each below P-01 of what is left, and so are they
    // together: each year's tax is lowered once, so the tax G-20 takes off the years whose sales paid custody (F-08 step 5) comes off
    // what the points can take off those years, which held all of it (method §13, `boundsRaised`)
    expect(g23Keys(r)).toEqual([]);
    expect(r.flags.map((f) => f.code)).not.toContain("G-20");
  });

  it("S35 exit at 60 holding an unlinked bond: fixed 15% unchanged", () => {
    const r = runBond(
      {
        goal: { amountNow: 300_000, monthly: 0, months: 60 },
        market: { inflation: 0.025 },
        bond: s08Bond,
        tariff: s08Tariff,
        profile: { ageAtStart: 55, otherIncome: 60_000 },
      },
      ctx,
    );
    const g = golden("S35");
    g.value("real", r.real, 302_752.55);
    g.value("nominal", r.nominal, 342_536.72);
    g.value("trade", r.fees.trade, 1_383.98);
    g.value("custody", r.fees.custody, 6_358.59);
    g.value("tax during", r.taxDuring, 8_872.82);
    g.value("tax at exit", r.taxAtExit, 0);
    g.value("gain", r.detail.gain, 0);
    g.value("G-23 bound", pointsBound(r), 3_666.54);
    g.done();
    expect(g23Keys(r)).toEqual(["G-23 tax"]);
  });

  it("S36 surtax year", () => {
    const r = runSecurities(
      {
        goal: { amountNow: 2_000_000, monthly: 0, months: 36 },
        market: { grossReturn: 0.08, inflation: 0.02 },
        fund: s14Fund,
        tariff: s14Tariff,
        profile: { otherIncome: 600_000 },
      },
      ctx,
    );
    const g = golden("S36");
    g.value("real gain", r.detail.realGain, 306_044.93);
    g.value("capital-gains tax", r.detail.capitalGainsTax, 76_919.92);
    g.value("surtax 3%", r.detail.surtax, 5_150.65);
    g.value("surtax 2%", r.detail.capitalSurtax, 0);
    g.value("nominal", r.nominal, 2_294_828.16);
    g.value("real", r.real, 2_162_467.83);
    g.value("trade", r.fees.trade, 13_132.98);
    g.value("spread", r.fees.spread, 2_209.13);
    g.value("custody", r.fees.custody, 39_652.42);
    g.value("fund", r.fees.fund, 72_457.86);
    g.done();
  });

  it("S37 negative real gain", () => {
    const r = runSecurities(
      {
        ...s11,
        goal: { amountNow: 100_000, monthly: 0, months: 24 },
        market: { grossReturn: 0.01, inflation: 0.03 },
      },
      ctx,
    );
    const g = golden("S37");
    g.value("real", r.real, 95_808.94);
    g.value("nominal", r.nominal, 101_643.7);
    g.value("nominal gain", r.detail.nominalGain, 1_643.7);
    g.value("real gain", r.detail.realGain, -4_446.3);
    g.value("tax", r.taxAtExit, 0);
    g.value("fund", r.fees.fund, 362.83);
    g.done();
    expect(flagCodes(r)).toContain("G-07");
  });
});

describe("Part D: capability outputs (release 1 part)", () => {
  it("S47 illustrative timeline for guide pages", () => {
    const goal = { amountNow: 10_000, monthly: 500, months: 120 };
    // each run's real value at a year end, before exit (F-06), and after exit at the horizon
    const years = (r: RunResult) => r.series.filter((p) => p.month > 0 && p.month % 12 === 0).map((p) => ({ real: p.balance / p.index }));
    const series = (r: RunResult) => ({ exitReal: r.real, years: years(r) });
    const runs = {
      deposit: series(
        runDeposit(
          { goal, market: { inflation: 0.02 }, deposit: { rate: 0.035, termMonths: 1, linkage: "unlinked" }, profile: {} },
          ctx,
        ),
      ),
      mmf: series(runSecurities({ ...s11, goal, market: { grossReturn: 0.0325, inflation: 0.02 } }, ctx)),
      etf: series(runSecurities({ goal, market: { grossReturn: 0.05, inflation: 0.02 }, fund: s14Fund, tariff: s14Tariff, profile: {} }, ctx)),
      kgl: series(
        runProvident(
          {
            wrapper: "kupat-gemel-lehashkaa",
            goal,
            market: { grossReturn: 0.05, inflation: 0.02 },
            fees: { deposit: 0, balance: 0.008, direct: 0.001 },
            profile: {},
          },
          ctx,
        ),
      ),
    };
    const g = golden("S47");
    g.value("deposit exit", runs.deposit.exitReal, 74_245.96);
    g.value("MMF exit", runs.mmf.exitReal, 73_339.31);
    g.value("ETF exit", runs.etf.exitReal, 70_048.42);
    g.value("KGL exit", runs.kgl.exitReal, 76_594.44);
    g.value("deposit year 1", runs.deposit.years[0]!.real, 16_141.88);
    g.value("MMF year 5", runs.mmf.years[4]!.real, 41_389.71);
    g.value("ETF year 7", runs.etf.years[6]!.real, 52_614.16);
    g.value("ETF year 10", runs.etf.years[9]!.real, 72_061.43);
    g.value("KGL year 3", runs.kgl.years[2]!.real, 29_214.49);
    g.value("KGL year 10", runs.kgl.years[9]!.real, 78_792.58);
    g.done();
  });
});

// Scenarios that need formulas from later releases (docs/architecture.md §7). Each becomes a test with its release.
describe("later releases", () => {
  it.todo("S47 pension series: F-30, F-31, F-53 (R2)");
});
