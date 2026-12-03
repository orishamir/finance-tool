// D6 as amended 2026-10-26: makam is a security held in a securities account, not a wrapper, so the account's member decides its custody (F-14).
// A bank may not charge custody on makam (BRK-17, BANK-18); a non-bank member's tariff line applies as published (BRK-52).
import { describe, expect, it } from "vitest";
import { runMakam, type MakamInput } from "../src/ledgers/makam.ts";
import type { GainTax } from "../src/ledgers/common.ts";
import { context } from "./golden/harness.ts";

const ctx = context();
function must<T>(v: T | null | undefined, what: string): T {
  if (v === null || v === undefined) throw new Error(`missing: ${what}`);
  return v;
}
const base: MakamInput = {
  goal: { amountNow: 100_000, monthly: 0, months: 24 },
  market: { inflation: 0.03 },
  makam: { yield: 0.039 },
  // S06's buy line plus a quarterly custody line of 0.1% (the shape of a broker's tariff)
  tariff: { buy: { rate: 0.001, min: 20 }, custody: { rate: 0.001, everyMonths: 3 } },
};

describe("makam custody follows the account's member (F-14)", () => {
  it("at a bank no custody is charged, and the run equals S06", () => {
    const bank = runMakam({ ...base, memberKind: "bank" }, ctx);
    const s06 = runMakam({ ...base, tariff: { buy: base.tariff.buy! } }, ctx);
    expect(bank.fees.custody).toBe(0);
    expect(bank.real).toBeCloseTo(s06.real, 6);
    expect(bank.rules.map((r) => r.id)).toContain("BRK-17");
  });

  it("the default is a bank, the case P-05's tariff is", () => {
    expect(runMakam(base, ctx).fees.custody).toBe(0);
  });

  it("at a non-bank member the tariff's custody line is charged on the series held", () => {
    const broker = runMakam({ ...base, memberKind: "non-bank" }, ctx);
    const bank = runMakam({ ...base, memberKind: "bank" }, ctx);
    // seven quarter-ends with paper held (the series redeemed at month 24 is paid out), each about 0.1% of a balance near 100,000
    expect(broker.fees.custody).toBeGreaterThan(690);
    expect(broker.fees.custody).toBeLessThan(760);
    expect(broker.real).toBeLessThan(bank.real);
    expect(broker.formulas).toContain("F-14");
    // the figure rests on BRK-52 (no rule limits a non-bank member's custody on makam), not on the bank ban
    expect(broker.rules.map((r) => r.id)).toContain("BRK-52");
    expect(broker.rules.map((r) => r.id)).not.toContain("BRK-17");
  });

  it("a sale before redemption deducts the exit year's custody from the gain once, where the gain's computation counts it (TXS-06, G-20)", () => {
    const sold = { ...base, goal: { ...base.goal, months: 18 }, tariff: { ...base.tariff, sell: { rate: 0.001, min: 20 } }, gainTax: { by: "self" } } as const;
    const broker = runMakam({ ...sold, memberKind: "non-bank" }, ctx);
    const bank = runMakam({ ...sold, memberKind: "bank" }, ctx);
    expect(broker.taxAtExit).toBeLessThan(bank.taxAtExit);
    expect(broker.rules.map((r) => r.id)).toContain("TXS-06");
    // a house that withholds and confirms no fee deducts none (the cautious reading of TXS OQ12)
    const withheld = runMakam({ ...sold, memberKind: "non-bank", gainTax: undefined }, ctx);
    expect(withheld.detail.exitYearFees).toBe(0);
    expect(withheld.detail.deductedFees).toBe(0);
  });

  // 2026-11-07 (a fresh reader of the makam guide): 15% of the gain shown was not the tax shown, because the tax is on the gain less
  // the exit year's custody. The run now says its base, so the page can show it.
  it("the run states the taxed base: the sale's gain less the exit year's fees, and the tax is the rate on it", () => {
    const sold = { ...base, goal: { ...base.goal, months: 18 }, tariff: { ...base.tariff, sell: { rate: 0.001, min: 20 } }, gainTax: { by: "self" } } as const;
    const broker = runMakam({ ...sold, memberKind: "non-bank" }, ctx);
    const bank = runMakam({ ...sold, memberKind: "bank" }, ctx);
    expect(broker.detail.exitYearFees).toBeGreaterThan(0);
    expect(broker.detail.exitYearFees).toBeLessThanOrEqual(broker.fees.custody);
    // the slices sold that year to pay custody are sales too: their gain joins the sale's (TXI-12), before the year's fees come off
    expect(broker.detail.exitYearSliceGain).toBeGreaterThan(0);
    expect(broker.detail.taxedGain).toBeCloseTo(broker.detail.saleGain! + broker.detail.exitYearSliceGain! - broker.detail.exitYearFees!, 9);
    expect(broker.taxAtExit).toBeCloseTo(0.15 * broker.detail.taxedGain!, 9);
    // at a bank nothing is deducted: the base is the sale's gain, which counts the sale's and the purchase's commissions (TXS-06)
    expect(bank.detail.exitYearFees).toBe(0);
    expect(bank.detail.taxedGain).toBeCloseTo(bank.detail.saleGain!, 9);
    expect(bank.taxAtExit).toBeCloseTo(0.15 * bank.detail.saleGain!, 9);
    // at a house that withholds and counts no fee, the year's slices were withheld on at their sales: the exit's tax is the year's less that
    const withheld = runMakam({ ...sold, memberKind: "non-bank", gainTax: undefined }, ctx);
    expect(withheld.detail.taxedGain).toBeCloseTo(must(withheld.detail.saleGain, "the sale's gain") + must(withheld.detail.exitYearSliceGain, "the exit year's slices' gain"), 9);
    expect(withheld.taxAtExit).toBeCloseTo(0.15 * must(withheld.detail.saleGain, "the sale's gain"), 9);
  });

  // 2026-11-07 (an independent check): custody is paid by selling a slice of the paper, and each slice is a sale before redemption, so its own
  // gain is a capital gain of its tax year (TXI-12), less the year's custody where the gain's computation counts it (TXS-06), withheld at the
  // slice's sale where the house withholds.
  it("the gain on the slices sold for custody is counted: with the fees deducted it adds up to every gain of the run, in each case", () => {
    // a lump sum and monthly deposits, a year that starts in month 1 or in month 7, with and without the account's monthly fee
    const shapes = [{}, { monthly: 1_000, firstMonth: 7 }] as const;
    for (const months of [6, 12, 13, 18, 24, 30]) for (const shape of shapes) for (const monthlyFee of [0, 15]) {
      // the person reporting the gain counts every item (TXS-06); a house that withholds and confirms none counts none (G-20)
      for (const memberKind of ["bank", "non-bank"] as const) for (const gainTax of [{ by: "self" }, undefined] as const) {
        const r = runMakam({ ...base, goal: { ...base.goal, ...shape, months }, memberKind, tariff: { ...base.tariff, monthlyFee, sell: { rate: 0.001, min: 20 } }, ...(gainTax ? { gainTax } : {}) }, ctx);
        const fees = Object.values(r.fees).reduce((a, b) => a + b, 0);
        // every gain of the run: what it paid out, plus its tax and fees, less what was paid in, less the commissions the capital gains
        // count (TXS-06): the sale's own, and the purchase commissions of the paper sold, slices included
        const lossUnused = r.detail.lossUnused ?? Number.NaN;
        const gain = r.nominal + r.taxAtExit + r.taxDuring + fees - r.paidIn - (r.detail.commissionsInGains ?? Number.NaN);
        expect(r.detail.saleGain! + r.detail.sliceGain! + r.detail.taxedDiscount!).toBeCloseTo(gain, 6);
        // each year: its gains above its counted fees are taxed (at the exit, or at its slices' sales), its fees take the rest, and a loss is
        // left unused (G-07): no discount takes it (F-24)
        expect(Math.max(0, must(r.detail.taxedGain, "the taxed gain")) + must(r.detail.taxedAtSlices, "the slices' taxed gain") + must(r.detail.deductedFees, "the fees deducted") + must(r.detail.taxedDiscount, "the taxed discount") - lossUnused).toBeCloseTo(gain, 6);
        expect(r.flags.some((f) => f.code === "G-07")).toBe(lossUnused > 0);
        // where the person reports, the fees always cover a year's slices; where the house withholds and counts none, they are taxed
        if (gainTax) expect(r.detail.taxedAtSlices).toBe(0);
        else {
          // every slice's gain, less the exit year's where an exit sale takes it into the exit's base
          const soldAtExit = r.detail.taxedGain !== 0 || r.detail.saleGain !== 0;
          expect(r.detail.taxedAtSlices).toBeCloseTo(must(r.detail.sliceGain, "the slices' gain") - (soldAtExit ? must(r.detail.exitYearSliceGain, "the exit year's slices' gain") : 0), 6);
        }
        // with no redemption every commission of the run is in a capital gain: the purchase's in the cost, the sale's off the consideration
        // (TXS-06); with one, the commissions counted are the run's less those of the paper redeemed (G-39). A run whose series all mature
        // within the horizon (12 months and more, a lump sum bought in month 1) redeems one
        if (!gainTax) expect(r.detail.commissionsInGains).toBe(0);
        else if (months < 12) expect(r.detail.commissionsInGains).toBeCloseTo(r.fees.trade, 9);
        else expect(r.detail.commissionsInGains).toBeLessThan(r.fees.trade);
        if (memberKind === "bank" && monthlyFee === 0) expect(r.detail.sliceGain).toBe(0);
        else expect(r.detail.sliceGain).toBeGreaterThan(0);
        if (r.detail.sliceGain! > 0) expect(r.rules.map((x) => x.id)).toEqual(expect.arrayContaining(["TXI-12"]));
        if (must(r.detail.deductedFees, "the fees deducted") > 0 || must(r.detail.commissionsInGains, "the commissions in the gains") > 0) expect(r.rules.map((x) => x.id)).toContain("TXS-06");
      }
    }
  });

  // TXI-17 sets a securities loss against interest on securities of the same year, but whether a makam's discount is such interest is open
  // (TXI open question 22): the run sets no loss against a discount, the cautious side (F-24). Monthly deposits for 13 months, sold at month
  // 13: the sale of eleven series, each a few months old, whose 20 NIS minimum sale commissions are more than their gains, where the person
  // reports the gain and counts them (TXS-06).
  it("sets no year's capital loss against that year's discount, and flags it as unused (G-07)", () => {
    const input: MakamInput = { ...base, goal: { amountNow: 0, monthly: 1_000, months: 13 }, tariff: { buy: { rate: 0.001, min: 1 }, sell: { rate: 0.001, min: 20 } }, gainTax: { by: "self" } };
    const r = runMakam(input, ctx);
    const loss = -(r.detail.saleGain ?? Number.NaN);
    expect(loss).toBeGreaterThan(0);
    expect(r.detail.lossUnused).toBeCloseTo(loss, 9);
    expect(r.flags.map((f) => f.code)).toContain("G-07");
    expect(r.rules.map((x) => x.id)).not.toContain("TXI-17");
    // the discount's tax is the rate on the whole discount, and A-14 changes nothing
    expect(r.taxDuring).toBeCloseTo(0.15 * must(r.detail.taxedDiscount, "the taxed discount"), 9);
    const none = runMakam({ ...input, profile: { refundClaimed: false } }, ctx);
    expect(none.nominal).toBeCloseTo(r.nominal, 9);
  });

  it("a year with no sale owes nothing on its slices where the fees come off: the year's fees are more than the slices' gain", () => {
    const one = runMakam({ ...base, goal: { ...base.goal, months: 12 }, memberKind: "non-bank", gainTax: { by: "self" } }, ctx);
    expect(one.detail.sliceGain).toBeGreaterThan(0);
    expect(one.detail.sliceGain).toBeLessThan(one.fees.custody);
    expect(one.detail.deductedFees).toBeCloseTo(one.detail.sliceGain!, 9);
    expect(one.taxDuring).toBeCloseTo(0.15 * one.detail.taxedDiscount!, 9);
  });

  it("where the house withholds and counts no fee, each slice's gain is withheld on at its sale, and the slice pays that tax too (TXS-05, G-20)", () => {
    // an income whose tax uses every credit point every resident has, so no G-23 bound stands beside G-20's (method §13)
    const one = runMakam({ ...base, goal: { ...base.goal, months: 12 }, memberKind: "non-bank", profile: { annualIncome: 144_000 } }, ctx);
    const self = runMakam({ ...base, goal: { ...base.goal, months: 12 }, memberKind: "non-bank", gainTax: { by: "self" }, profile: { annualIncome: 144_000 } }, ctx);
    expect(one.detail.taxedAtSlices).toBeCloseTo(must(one.detail.sliceGain, "the slices' gain"), 9);
    expect(one.taxDuring).toBeCloseTo(0.15 * (must(one.detail.taxedDiscount, "the taxed discount") + must(one.detail.sliceGain, "the slices' gain")), 9);
    // the slices sell more paper than the fees alone, by that tax: the run leaves less than the one whose fees come off
    expect(one.detail.sliceGain).toBeGreaterThan(must(self.detail.sliceGain, "the slices' gain where the person reports"));
    expect(one.nominal).toBeLessThan(self.nominal);
    // the run says so where the bound reaches P-01 of what is left; this one's, under it, a run with no threshold says
    const bound = self.nominal - one.nominal;
    expect(bound / one.nominal).toBeLessThan(must(ctx.tieThreshold, "the tie threshold"));
    expect(one.flags.map((f) => f.code)).not.toContain("G-20");
    // with no tie threshold every bound of half an agora or more is raised: the bound is there, and P-01 alone keeps it off the figure above
    const noThreshold = runMakam({ ...base, goal: { ...base.goal, months: 12 }, memberKind: "non-bank", profile: { annualIncome: 144_000 } }, { rules: ctx.rules, runDate: ctx.runDate });
    expect(noThreshold.flags.map((f) => f.code)).toContain("G-20");
  });

  it("at redemption the run states the discount taxed, and the tax is the rate on it (TXI-11)", () => {
    const one = runMakam({ ...base, goal: { ...base.goal, months: 12 }, memberKind: "non-bank", gainTax: { by: "self" } }, ctx);
    expect(one.detail.taxedGain).toBe(0);
    expect(one.detail.taxedDiscount).toBeGreaterThan(0);
    expect(one.taxDuring).toBeCloseTo(0.15 * one.detail.taxedDiscount!, 9);
  });
});

describe("the account's monthly fee follows a security into the account (F-17)", () => {
  it("a broker's monthly account fee is charged on makam held there", () => {
    const fee = runMakam({ ...base, memberKind: "non-bank", tariff: { buy: base.tariff.buy!, monthlyFee: 50 } }, ctx);
    const none = runMakam({ ...base, memberKind: "non-bank", tariff: { buy: base.tariff.buy! } }, ctx);
    // 23 months with paper held (month 24 pays the last series out)
    expect(fee.fees.fixed).toBeCloseTo(50 * 23, 6);
    expect(fee.real).toBeLessThan(none.real);
    expect(fee.formulas).toContain("F-17");
  });
});

describe("F-24: a redemption pays the tariff's line that names it (2026-10-31)", () => {
  const goal = { amountNow: 10_000, monthly: 500, months: 120 };
  const flat = { rate: 0.001, min: 18, flatUpTo: { amount: 4, upTo: 30_000 } };
  // an income whose tax uses every credit point every resident has, so no G-23 bound stands beside G-39's (method §13)
  const plan: MakamInput = { goal, market: { inflation: 0.02 }, makam: { yield: 0.0325 }, tariff: { buy: flat, sell: flat }, profile: { annualIncome: 144_000 } };
  it("once a month on the paper of that month's maturity: 109 redemptions over ten years, 4 NIS each", () => {
    const without = runMakam(plan, ctx);
    const paid = runMakam({ ...plan, tariff: { ...plan.tariff, redeem: flat } }, ctx);
    expect(paid.fees.trade - without.fees.trade).toBeCloseTo(4 * (120 - 11), 6);
    expect(paid.nominal).toBeLessThan(without.nominal);
    // the redemption's commission does not reduce the taxed discount (G-39); 15% of 109 commissions of 4 NIS, with what it would have
    // bought through the rolls after each, is far below P-01 of what is left, so the run raises nothing
    expect(paid.flags.map((f) => f.code)).not.toContain("G-39");
  });
  it("G-39 is raised where the commissions off each discount would leave P-01 of what is left more, through the rolls after them", () => {
    // a 20 NIS minimum on 500 NIS a year, two rolls: 15% of the commissions is above 0.5% of what is left
    const small: MakamInput = { goal: { amountNow: 500, monthly: 0, months: 24 }, market: { inflation: 0.02 }, makam: { yield: 0.04 }, tariff: { buy: { rate: 0.001, min: 20 } }, profile: { annualIncome: 144_000 } };
    expect(runMakam(small, ctx).flags.map((f) => f.code)).toContain("G-39");
    expect(runMakam({ ...small, goal: { ...small.goal, amountNow: 100_000 } }, ctx).flags.map((f) => f.code)).not.toContain("G-39");
  });
  it("is charged on the face value redeemed, and does not reduce the tax on the discount", () => {
    const one = { goal: { amountNow: 100_000, monthly: 0, months: 12 }, market: { inflation: 0.02 }, makam: { yield: 0.0325 }, tariff: {} } satisfies MakamInput;
    const without = runMakam(one, ctx);
    const paid = runMakam({ ...one, tariff: { redeem: { rate: 0.001, min: 2 } } }, ctx);
    const face = 100_000 * (1 + 0.0325);
    expect(paid.fees.trade).toBeCloseTo(0.001 * face, 6);
    expect(paid.taxDuring).toBeCloseTo(without.taxDuring, 6);
    expect(without.nominal - paid.nominal).toBeCloseTo(0.001 * face, 6);
  });
  it("a tariff with no such line charges nothing, as before", () => {
    expect(runMakam({ ...plan, tariff: { buy: flat, sell: flat, redeem: undefined } }, ctx).nominal).toBe(runMakam(plan, ctx).nominal);
  });
});

describe("a makam's G-20 and G-39 push the same way and are tested together (method §13, P-01)", () => {
  // a 20 NIS minimum on each purchase; the run ends six months into its second series, which is sold: G-39 bounds the first redemption's
  // discount, G-20 the sale's gain where the house counts no commission. An income whose tax uses every credit point keeps G-23 out
  const plan = (gainTax: GainTax): MakamInput => ({ goal: { amountNow: 2_000, monthly: 0, months: 18 }, market: { inflation: 0.02 }, makam: { yield: 0.04 }, tariff: { buy: { rate: 0.001, min: 20 }, sell: { rate: 0.001, min: 20 } }, gainTax, profile: { annualIncome: 600_000 } });
  const run = (tieThreshold: number, gainTax: GainTax) => runMakam(plan(gainTax), { ...ctx, tieThreshold }).flags.map((f) => f.code);
  // each bound as a share of what is left: G-39's, the highest threshold it is raised at alone (with every item counted, no G-20); G-20's,
  // its amount back at the exit's index over what the run leaves
  let lo = 0;
  let hi = 0.1;
  for (let k = 0; k < 40; k++) {
    const mid = (lo + hi) / 2;
    if (run(mid, { by: "self" }).includes("G-39")) lo = mid;
    else hi = mid;
  }
  const g39 = lo;
  const withheld = runMakam(plan({ by: "withholder", counts: {} }), { ...ctx, tieThreshold: 0 });
  const exitIndex = withheld.series.at(-1)?.index ?? Number.NaN;
  const g20 = ((withheld.flags.find((f) => f.code === "G-20")?.amount ?? 0) * exitIndex) / withheld.nominal;
  it("G-39 and G-20, each below the threshold, are raised where together they reach it", () => {
    expect(g20).toBeGreaterThan(g39);
    const between = (g20 + (g39 + g20)) / 2;
    expect(run(between, { by: "self" })).not.toContain("G-39");
    const both = run(between, { by: "withholder", counts: {} });
    expect(both).toContain("G-39");
    expect(both).toContain("G-20");
  });
  it("G-39 below the threshold does not ride on G-20 where G-20 reaches it alone", () => {
    const between = (g39 + g20) / 2;
    const flags = run(between, { by: "withholder", counts: {} });
    expect(flags).toContain("G-20");
    expect(flags).not.toContain("G-39");
  });
});
