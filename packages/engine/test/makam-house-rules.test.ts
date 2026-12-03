// F-09, method §13: a makam's slices are sales during the run, so where a house's own words put a fee into their gains and it lowers their
// tax, the tax during the run rests on that house's rule (TXS-47), whatever the run ends on.
import { describe, expect, it } from "vitest";
import { runMakam } from "../src/index.ts";
import type { GainTax } from "../src/ledgers/common.ts";
import { context } from "./golden/harness.ts";

const ctx = context();
describe("a makam at a house whose own words count its fees (TXS-47)", () => {
  it("carries the house's rule on its tax during the run, though it ends on a redemption", () => {
    const run = (gainTax?: GainTax) =>
      runMakam({ goal: { amountNow: 100_000, monthly: 0, months: 24 }, market: { inflation: 0.02 }, makam: { yield: 0.04 }, tariff: { custody: { rate: 0.002, everyMonths: 1 } }, memberKind: "non-bank", profile: {}, ...(gainTax ? { gainTax } : {}) }, ctx);
    const hapoalim = run({ by: "withholder", counts: { custody: ["TXS-47"] } });
    expect(hapoalim.taxAtExit).toBe(0);
    expect(hapoalim.detail.deductedFees).toBeGreaterThan(0);
    expect(hapoalim.rules.map((r) => r.id)).toContain("TXS-47");
    expect(hapoalim.labels).toContainEqual(expect.objectContaining({ ruleId: "TXS-47", code: "institution-source" }));
    expect(run().rules.map((r) => r.id)).not.toContain("TXS-47");
  });
});
