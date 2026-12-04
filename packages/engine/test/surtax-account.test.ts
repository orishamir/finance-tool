// F-43: the surtax on a year's income during the run leaves the account at the year's close, the way its fees are paid (securities and
// bond: units removed oldest first; makam: the waiting cash, then a slice of the series held) and its refunds come in (a deposit: netted
// into what rolls over). So with other income above the threshold, what the run leaves falls by that surtax and by what it would have
// earned there to the horizon.
import { describe, expect, it } from "vitest";
import { runBond, runDeposit, runMakam, runSecurities, type RunResult } from "../src/index.ts";
import type { Profile } from "../src/ledgers/common.ts";
import { context } from "./golden/harness.ts";

const ctx = context();
const rich: Profile = { otherIncome: 2_000_000 };
// a year's close at month 12 and the horizon a month later, so the first year's surtax has a month to grow, and all tax after it is paid
// at the horizon
const goal = { amountNow: 1_000_000, monthly: 0, months: 13 };
const at = (r: RunResult, m: number) => {
  const point = r.series.find((p) => p.month === m);
  if (!point) throw new Error(`the run's series has no month ${m}`);
  return point;
};
/** A figure the run's detail holds. */
const figure = (r: RunResult, key: string) => {
  const value = r.detail[key];
  if (value === undefined) throw new Error(`the run's detail has no ${key}`);
  return value;
};
/** What the run leaves before every tax paid after the first year's close: each of those is paid at the horizon. */
const beforeLaterTax = (r: RunResult) => r.nominal + r.taxAtExit + r.taxDuring - at(r, 12).taxDuring;

function holds(run: (profile: Profile) => RunResult) {
  const base = run({});
  const high = run(rich);
  // the first year's surtax, all of it taken out of the account at its close
  const surtax = at(high, 12).taxDuring - at(base, 12).taxDuring;
  expect(surtax).toBeGreaterThan(0);
  expect(at(base, 12).balance - at(high, 12).balance).toBeCloseTo(surtax, 6);
  // at the horizon the account is short of that surtax and what it would have earned in the account since
  const growth = beforeLaterTax(base) / at(base, 12).balance;
  expect(growth).toBeGreaterThan(1);
  const drop = beforeLaterTax(base) - beforeLaterTax(high);
  expect(drop).toBeCloseTo(surtax * growth, 6);
  expect(drop).toBeGreaterThan(surtax);
  // settled through the return, never withheld (TXG-11): the run says so from the year's close
  expect(high.flags).toContainEqual(expect.objectContaining({ code: "G-21" }));
  expect(base.flags.map((f) => f.code)).not.toContain("G-21");
}

describe("the surtax during the run is paid out of the account (F-43)", () => {
  it("a securities account, on its fund's yearly distribution", () => {
    holds((profile) =>
      runSecurities({ goal, market: { grossReturn: 0.06, inflation: 0.02 }, fund: { kind: "israeli-fund", drag: {}, distribution: { yield: 0.04, perYear: 1 } }, tariff: {}, profile }, ctx),
    );
  });

  it("a securities account's surtax of the horizon's year comes off the sale's cash, as a bond's does, the units sold whole", () => {
    const run = (profile: Profile) => runSecurities({ goal: { ...goal, months: 12 }, market: { grossReturn: 0.06, inflation: 0.02 }, fund: { kind: "israeli-fund", drag: {}, distribution: { yield: 0.04, perYear: 1 } }, tariff: {}, profile }, ctx);
    const base = run({});
    const high = run(rich);
    const surtax = high.taxDuring - base.taxDuring;
    expect(surtax).toBeGreaterThan(0);
    expect(high.taxAtExit - base.taxAtExit).toBeGreaterThanOrEqual(0);
    expect(base.nominal + base.taxAtExit - (high.nominal + high.taxAtExit)).toBeCloseTo(surtax, 6);
    expect(high.detail.realGain).toBeCloseTo(figure(base, "realGain"), 6);
  });

  it("a government bond, on its coupons", () => {
    // sold at par, a bond earns only its coupons: the next is paid in month 24, and nothing grows from it to the horizon a month later
    holds((profile) => runBond({ goal: { ...goal, months: 25 }, market: { inflation: 0.02 }, bond: { coupon: 0.05, linkage: "unlinked", couponEveryMonths: 12 }, tariff: {}, profile }, ctx));
  });

  it("a makam, on its discounts", () => {
    holds((profile) => runMakam({ goal, market: { inflation: 0.02 }, makam: { yield: 0.04 }, tariff: {}, profile }, ctx));
  });

  it("a deposit, on its interest, netted into what rolls over", () => {
    holds((profile) => runDeposit({ goal, market: { inflation: 0.02 }, deposit: { rate: 0.04, termMonths: 12, linkage: "unlinked" }, profile }, ctx));
  });
});

describe("a makam's surtax and the slice that pays it (F-24, F-43)", () => {
  it("the slice sold for the surtax pays its own surtax too, and the year's taxes add up to the run's tax during it", () => {
    // a non-bank member's custody, paid by slices: a year's slice gains are taxed at the slices, and with other income above the threshold
    // every shekel of the year's discount and taxed gains carries the 3% general surtax, the capital part staying under its threshold
    const r = runMakam(
      { goal: { amountNow: 1_000_000, monthly: 0, months: 24 }, market: { inflation: 0.02 }, makam: { yield: 0.04 }, tariff: { custody: { rate: 0.002, everyMonths: 1 } }, memberKind: "non-bank", profile: rich },
      ctx,
    );
    const d = r.detail;
    expect(d.surtaxDuring).toBeGreaterThan(0);
    expect(d.taxedAtSlices).toBeGreaterThan(0);
    // the horizon is a redemption, so there is no exit sale and no exit tax
    expect(r.taxAtExit).toBe(0);
    expect(d.surtaxDuring).toBeCloseTo(0.03 * (figure(r, "taxedDiscount") + figure(r, "taxedAtSlices")), 6);
    expect(r.taxDuring).toBeCloseTo(0.15 * figure(r, "taxedDiscount") + figure(r, "withheldAtSlices") + figure(r, "surtaxDuring"), 6);
  });
});

describe("an IRA hishtalmut owes no tax during the run (F-27, TXK-18)", () => {
  it("its fund's distributions bear no Israeli tax and add nothing to a year's surtax", () => {
    const run = (profile: Profile) =>
      runSecurities({ goal, market: { grossReturn: 0.06, inflation: 0.02 }, fund: { kind: "israeli-fund", drag: {}, distribution: { yield: 0.04, perYear: 1 } }, tariff: {}, profile, wrapper: { kind: "ira-hishtalmut", managerFee: 0.005, clockStartMonth: 0 } }, ctx);
    const base = run({});
    expect(base.taxDuring).toBe(0);
    expect(base.rules.map((r) => r.id)).toContain("TXK-18");
    expect(base.rules.map((r) => r.id)).not.toContain("TXS-10");
    const high = run(rich);
    expect(high.taxDuring).toBe(0);
    expect(high.flags.map((f) => f.code)).not.toContain("G-21");
  });

  it("a US fund's dividends inside it are withheld at the 30% with no treaty, the cautious side, since a provident fund's treaty residence is open (TXK OQ7, TXF-13, TXF-53)", () => {
    const run = (wrapper: boolean) =>
      runSecurities({ goal, market: { grossReturn: 0.06, inflation: 0.02, fxChange: 0 }, fund: { kind: "foreign-fund", domicile: "us", drag: {}, distribution: { yield: 0.04, perYear: 1 } }, tariff: {}, profile: {}, ...(wrapper ? { wrapper: { kind: "ira-hishtalmut" as const, managerFee: 0, clockStartMonth: 0 } } : {}) }, ctx);
    const ira = run(true);
    expect(ira.flags.map((f) => f.code)).toContain("TXK-OQ7");
    expect(ira.rules.map((r) => r.id)).toContain("TXF-13");
    // the 30% is the US's own rate on a foreign holder with no treaty, the most it withholds
    expect(ira.rules.map((r) => r.id)).toContain("TXF-53");
    // the whole tax during the run is the 30% the US withholds on the year's distribution, none of it Israeli
    const direct = run(false);
    expect(direct.flags.map((f) => f.code)).not.toContain("TXK-OQ7");
    expect(ira.detail.israeliTaxOnDistributions).toBe(0);
    expect(ira.detail.foreignTax).toBeCloseTo(ira.taxDuring, 6);
    // the first year's distribution, the same in both, is withheld at 30% in the IRA and, held directly with the form, at the treaty's 25%
    // (TXF-12), the Israeli tax on it then made up to 25% by the credit (the IRA's run goes on to its lock, B3)
    expect(at(ira, 12).taxDuring / at(direct, 12).taxDuring).toBeCloseTo(0.3 / 0.25, 6);
  });
});

describe("a makam that ends in a sale (F-24, F-43)", () => {
  it("whose loss gives back the year's withholding at its slices: the run's tax during it still adds up", () => {
    // a non-bank member's custody, paid by slices whose gains are withheld on; held past the horizon, the series is sold, and the sale's
    // 5,000 NIS minimum, which the house's computation counts, makes a loss, so the year's settling gives the slices' withholding back
    const r = runMakam(
      { goal: { amountNow: 100_000, monthly: 0, months: 18 }, market: { inflation: 0.02 }, makam: { yield: 0.04 }, tariff: { custody: { rate: 0.002, everyMonths: 1 }, sell: { rate: 0.001, min: 5_000 } }, memberKind: "non-bank", profile: {}, gainTax: { by: "withholder", counts: { sale: ["TXS-47"] } } },
      ctx,
    );
    const d = r.detail;
    expect(d.givenBack).toBeGreaterThan(0);
    expect(r.taxAtExit).toBe(0);
    expect(r.taxDuring).toBeCloseTo(0.15 * figure(r, "taxedDiscount") + figure(r, "withheldAtSlices") - figure(r, "givenBack") + figure(r, "surtaxDuring"), 6);
  });
});
