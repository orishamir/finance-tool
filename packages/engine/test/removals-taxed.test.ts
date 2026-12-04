// F-08 step 5: units removed during the run to pay a fee or a year's surtax are sold, each a sale for tax. Its gain is measured as any sale's
// (TXS-02); a year's sales are one base, taxed at the exit's rate that year, the tax paid by selling more units; the exit year's join the exit
// sale's; a year that ends in a loss leaves it unused (G-07, TXS-18).
import { describe, expect, it } from "vitest";
import { runBond, runSecurities, type RunResult, type SecuritiesInput } from "../src/index.ts";
import { firstFifo, LotQueue } from "../src/ledgers/lots.ts";
import { context } from "./golden/harness.ts";

const ctx = context();
const run = (market: SecuritiesInput["market"], extra: Partial<SecuritiesInput> = {}): RunResult =>
  runSecurities(
    {
      goal: { amountNow: 100_000, monthly: 0, months: 48 },
      market,
      fund: { kind: "israeli-fund", drag: {} },
      tariff: { custody: { rate: 0.003, everyMonths: 3, min: 20 } },
      profile: {},
      ...extra,
    },
    ctx,
  );
const num = (v: unknown) => (typeof v === "number" ? v : Number.NaN);

describe("a removal of units is a sale for tax (F-08 step 5)", () => {
  it("taxes a removal's gain in its year, so the tax over the run is 25% of the sales' gains and the exit's", () => {
    const r = run({ grossReturn: 0.08, inflation: 0.02 });
    expect(num(r.detail.salesGain)).toBeGreaterThan(0);
    expect(num(r.detail.withheldAtSales)).toBeGreaterThan(0);
    // a market that rises every year: no year's sales end in a loss, and the bank's computation counts no custody (G-20)
    expect(num(r.detail.salesLossUnused)).toBe(0);
    expect(r.taxDuring).toBeCloseTo(num(r.detail.withheldAtSales), 9);
    expect(r.taxDuring + r.taxAtExit).toBeCloseTo(0.25 * (num(r.detail.salesGain) + num(r.detail.realGain)), 6);
    // what was withheld at the exit year's sales comes off the exit's tax
    expect(r.taxAtExit).toBeCloseTo(0.25 * (num(r.detail.realGain) + num(r.detail.salesGainExitYear)) - num(r.detail.withheldExitYear), 6);
    expect(r.flags.map((f) => f.code)).not.toContain("G-07");
  });

  it("leaves a year's loss on its sales unused, and says so at that year's close (G-07)", () => {
    const r = run({ grossReturn: -0.1, inflation: 0.02 });
    expect(num(r.detail.salesGain)).toBeLessThan(0);
    expect(num(r.detail.salesLossUnused)).toBeGreaterThan(0);
    expect(num(r.detail.withheldAtSales)).toBe(0);
    expect(r.taxDuring).toBe(0);
    expect(r.flags).toContainEqual({ code: "G-07", month: 12 });
  });

  it("measures a loss in nominal terms only: a sale whose nominal gain is above 0 has no loss, though the index rose more", () => {
    // the price rises by less than the CPI: each sale has a real loss and a nominal gain, so its gain counts 0 and nothing is withheld
    const r = run({ grossReturn: 0.01, inflation: 0.05 });
    expect(num(r.detail.salesGain)).toBe(0);
    expect(num(r.detail.withheldAtSales)).toBe(0);
    expect(num(r.detail.salesLossUnused)).toBe(0);
  });

  it("measures the exit's loss as a removal's when it joins its year's sales: a real loss with a nominal gain gives back nothing they paid", () => {
    // a house that withholds and confirms it counts the sale's commission (TXS-47), not the custody: the exit's 2% commission comes off its
    // consideration and leaves a real loss with a nominal gain, while the exit year's custody sales, the oldest units at the bid with no
    // commission, gain in real terms and pay their tax. The exit adds 0 to their base (F-09), so none of that tax comes back
    const r = runSecurities(
      {
        goal: { amountNow: 100_000, monthly: 0, months: 18 },
        market: { grossReturn: 0.04, inflation: 0.03 },
        fund: { kind: "israeli-fund", drag: {} },
        tariff: { custody: { rate: 0.003, everyMonths: 1 }, sell: { rate: 0.02 } },
        profile: {},
        gainTax: { by: "withholder", counts: { sale: ["TXS-47"] } },
      },
      ctx,
    );
    expect(num(r.detail.realGain)).toBeLessThan(0);
    expect(num(r.detail.nominalGain)).toBeGreaterThan(0);
    expect(num(r.detail.withheldExitYear)).toBeGreaterThan(0);
    expect(num(r.detail.givenBack)).toBe(0);
  });
});

describe("a bond's removal of units is a sale for tax (F-08 step 5)", () => {
  // S10: a CPI-linked bond under deflation; counted as where the person reports the gain, a removal's share of the purchase commission is a
  // loss, set against that year's coupon through the return (TXI-17 (a)); the figures of tests/golden/workings.md, S10 step 5
  const s10 = {
    goal: { amountNow: 100_000, monthly: 0, months: 36 },
    market: { inflation: -0.01 },
    bond: { coupon: 0.019, linkage: "cpi" as const, couponEveryMonths: 12 },
    tariff: { buy: { rate: 0.002, min: 30 }, sell: { rate: 0.002, min: 30 }, custody: { rate: 0.001, min: 10, everyMonths: 3 } },
    profile: {},
  };

  it("gives back the coupons' tax on a year's loss on its sales, and joins the exit year's to the exit's loss", () => {
    const r = runBond({ ...s10, gainTax: { by: "self" } }, ctx);
    expect(num(r.detail.salesGain)).toBeLessThan(0);
    expect(num(r.detail.withheldAtSales)).toBe(0);
    expect(num(r.detail.salesCouponTaxBack)).toBeCloseTo(0.4, 2);
    expect(num(r.detail.salesLossUnused)).toBe(0);
    expect(num(r.detail.loss)).toBeCloseTo(447.95, 2);
  });

  it("leaves a year's loss unused where no return is filed, and says so at that year's close (G-07)", () => {
    const r = runBond({ ...s10, gainTax: { by: "self" }, profile: { refundClaimed: false } }, ctx);
    expect(num(r.detail.salesCouponTaxBack)).toBe(0);
    expect(num(r.detail.salesLossUnused)).toBeGreaterThan(0);
    expect(r.flags).toContainEqual({ code: "G-07", month: 12 });
  });

  it("gains nothing on a sale at the index where the gain counts no commission", () => {
    const r = runBond(s10, ctx);
    expect(Math.abs(num(r.detail.salesGain))).toBeLessThan(1e-6);
    expect(num(r.detail.salesCouponTaxBack)).toBe(0);
  });
});

describe("the units a removal sells, read before they are taken (F-08 step 5, `firstFifo`)", () => {
  it("reads the oldest units with their share of basis and commission, takes nothing, and is what `removeFifo` then takes", () => {
    const q = new LotQueue();
    q.push(10, 100, 2, 1);
    q.push(20, 300, 6, 1.1);
    q.push(5, 90, 1, 1.2);
    q.removeFifo(4);
    expect([...q.iter()]).toEqual(q.lots());
    const before = q.lots();
    const first = firstFifo(q.iter(), 16);
    expect(q.lots()).toEqual(before);
    expect(first).toHaveLength(2);
    expect(first[0]).toEqual({ units: 6, basis: 60, commission: 1.2, index: 1 });
    expect(first[1]?.units).toBeCloseTo(10, 12);
    expect(first[1]?.basis).toBeCloseTo(150, 9);
    expect(first[1]?.commission).toBeCloseTo(3, 12);
    expect(first[1]?.index).toBe(1.1);
    q.removeFifo(16);
    // what is left is the lots less the units read: the rest of the second lot and the third whole
    const left = q.lots();
    expect(left).toHaveLength(2);
    expect(left[0]?.units).toBeCloseTo(10, 12);
    expect(left[0]?.basis).toBeCloseTo(300 - (first[1]?.basis ?? 0), 9);
    expect(left[1]).toEqual({ units: 5, basis: 90, commission: 1, index: 1.2 });
    // past the units held it reads every lot, and from an empty queue nothing
    expect(firstFifo(q.iter(), 1_000).reduce((s, l) => s + l.units, 0)).toBeCloseTo(15, 12);
    q.removeFifo(1_000);
    expect(firstFifo(q.iter(), 1)).toEqual([]);
  });
});
