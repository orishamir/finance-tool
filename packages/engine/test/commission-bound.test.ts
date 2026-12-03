// F-12: which bound sets a trade's commission (`commissionBound`), which the run counts on its monthly orders for the page's line on what
// they paid: the cap wins over the minimum, a minimum binds where the rate comes to less, and a flat price for small trades is neither.
import { describe, expect, it } from "vitest";
import { commissionBound, type Commission } from "../src/formulas/fees.ts";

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
  it("none on no line or no trade", () => {
    expect(commissionBound(undefined, 500, terms)).toBeNull();
    expect(commissionBound(line({ min: 89 }), 0, terms)).toBeNull();
  });
});
