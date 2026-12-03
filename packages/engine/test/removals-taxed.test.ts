// F-08 step 5: units removed during the run to pay a fee or a year's surtax are sold, each a sale for tax. Its gain is measured as any sale's
// (TXS-02); a year's sales are one base, taxed at the exit's rate that year, the tax paid by selling more units; the exit year's join the exit
// sale's; a year that ends in a loss leaves it unused (G-07, TXS-18).
import { describe, expect, it } from "vitest";
import { runSecurities, type RunResult, type SecuritiesInput } from "../src/index.ts";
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
});
