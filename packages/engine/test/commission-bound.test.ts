// F-12: which bound sets a trade's commission (`commissionBound`), which the run counts on its monthly orders for the page's line on what
// they paid: the cap wins over the minimum, a minimum binds where the rate comes to less, and a flat price for small trades is neither.
import { describe, expect, it } from "vitest";
import { commissionBound, type Commission } from "../src/formulas/fees.ts";
import { runSecurities, type SecuritiesInput } from "../src/ledgers/securities.ts";
import { context } from "./golden/harness.ts";

const terms = { fxRate: 1, sharePrice: undefined };
const line = (over: Partial<Commission>): Commission => ({ rate: 0.003, ...over }) as Commission;

describe("commissionBound", () => {
  it("the minimum, where the rate on the trade comes to less", () => {
    expect(commissionBound(line({ min: 89 }), 500, terms)).toBe("min");
    expect(commissionBound(line({ min: 89 }), 50_000, terms)).toBeNull();
  });
  it("the cap, which wins over the minimum where it lowers the commission", () => {
    // 0.3% with an 89 ₪ minimum and a cap of 27% of the trade: on 200 ₪ the minimum makes 89 ₪, the cap 54 ₪
    expect(commissionBound(line({ min: 89, cap: 0.27 }), 200, terms)).toBe("cap");
    // on 500 ₪ the cap is 135 ₪, above the minimum's 89 ₪: the minimum binds
    expect(commissionBound(line({ min: 89, cap: 0.27 }), 500, terms)).toBe("min");
  });
  it("a line of one sum per trade (no rate, its minimum its maximum: F-114's sum per action) is that sum, never a minimum", () => {
    expect(commissionBound({ rate: 0, min: 12, max: 12 }, 500, terms)).toBe("fixed");
    expect(commissionBound({ rate: 0, min: 12 }, 50_000, terms)).toBe("fixed");
    // a rate beside it makes it a minimum again
    expect(commissionBound({ rate: 0.001, min: 12, max: 12 }, 500, terms)).toBe("min");
    // the same sum in one currency: in the fund's currency both is one sum, 12 dollars beside 12 shekels is not
    expect(commissionBound({ rate: 0, min: 12, max: 12, in: "instrument" }, 500, { fxRate: 3.7, sharePrice: undefined })).toBe("fixed");
    expect(commissionBound({ rate: 0, min: 12, max: 12, sumIn: { min: "instrument" } }, 500, { fxRate: 3.7, sharePrice: undefined })).toBe("min");
  });
  it("none on no line or no trade", () => {
    expect(commissionBound(undefined, 500, terms)).toBeNull();
    expect(commissionBound(line({ min: 89 }), 0, terms)).toBeNull();
  });
});

describe("the run's count of what set each monthly order's commission (A-28, F-12, F-109)", () => {
  const ctx = context();
  // no return and no inflation: a shekel buys a shekel's worth, 12 months of a monthly deposit
  const run = (monthly: number, buy: Commission, standing: { buyStanding?: Commission; cheaperOfStandingTrade?: boolean } = {}) =>
    runSecurities(
      {
        goal: { amountNow: 0, monthly, months: 12 },
        market: { grossReturn: 0, inflation: 0 },
        fund: { kind: "israeli-fund", drag: {} },
        tariff: { buy, sell: { rate: 0 }, ...standing },
        profile: {},
      } as SecuritiesInput,
      ctx,
    ).detail;
  it("500 ₪ a month at 0.1% with a 10 ₪ minimum: every month's order placed at the minimum", () => {
    expect(run(500, { rate: 0.001, min: 10 })).toMatchObject({ monthlyBuys: 12, monthlyOrders: 12, monthlySkipped: 0, monthlyAtMinimum: 12, monthlyCapped: 0, monthlyFixed: 0 });
  });
  it("the same with a cap of 1% of the trade: the cap sets every order's commission, and wins over the minimum", () => {
    expect(run(500, { rate: 0.001, min: 10, cap: 0.01 })).toMatchObject({ monthlyOrders: 12, monthlyAtMinimum: 0, monthlyCapped: 12 });
  });
  it("a sum of 10 ₪ per trade: every order at that sum, none at a minimum", () => {
    expect(run(500, { rate: 0, min: 10, max: 10 })).toMatchObject({ monthlyOrders: 12, monthlyAtMinimum: 0, monthlyFixed: 12 });
  });
  it("counts apart the orders priced on the standing-order line, and none there where the regular way wins on it (F-12, F-101)", () => {
    // a standing order at 0.05% with a 3 ₪ minimum: every monthly order on it, at its minimum
    expect(run(500, { rate: 0.001, min: 10 }, { buyStanding: { rate: 0.0005, min: 3 } })).toMatchObject({ monthlyAtMinimum: 12, monthlyAtMinimumStanding: 12 });
    // a standing order dearer than a regular price the person set: each order is placed the regular way, at its 10 ₪ minimum
    expect(run(500, { rate: 0.001, min: 10 }, { buyStanding: { rate: 0.001, min: 20 }, cheaperOfStandingTrade: true })).toMatchObject({ monthlyAtMinimum: 12, monthlyAtMinimumStanding: 0 });
    // no standing-order line: none
    expect(run(500, { rate: 0.001, min: 10 })).toMatchObject({ monthlyAtMinimumStanding: 0, monthlyCappedStanding: 0, monthlyFixedStanding: 0 });
  });
  it("8 ₪ a month against a 10 ₪ minimum: the cash cannot pay it, so an order goes out only once it can, and the months between are not placed", () => {
    const d = run(8, { rate: 0.001, min: 10 });
    expect(d.monthlyBuys).toBe(12);
    expect(d.monthlySkipped).toBeGreaterThan(0);
    expect((d.monthlyOrders ?? 0) + (d.monthlySkipped ?? 0)).toBe(12);
    expect(d.monthlyAtMinimum).toBe(d.monthlyOrders);
  });
});
