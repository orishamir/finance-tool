import { describe, expect, it } from "vitest";
import { buildIndicesBundle } from "./providers.server";
import { allPricedPairs } from "./receipt-fixtures";
import { accountLinesOf, jointLines, receiptAmounts, receiptChain, takenWords } from "./receipt";
import { loadFormulaTex } from "./data.server";
import { withValues } from "./working";
import type { PairCosts } from "./invest";
import type { SiteValue } from "./value";
import { defined } from "@finance-tool/schema";

const bundle = buildIndicesBundle();

describe("the receipt's lines add up as a reader adds them", () => {
  for (const [index, years, monthly] of [["index-sp500", 10, 500], ["index-ta125", 25, 0], ["index-msci-world", 1, 2000]] as const) {
    it(`${index}, ${years} years, ${monthly} a month: paid in + added − tax − account − fund = left, at every account`, () => {
      const pcs = allPricedPairs(bundle, index, { years, monthly });
      expect(pcs.length).toBeGreaterThan(5);
      for (const pc of pcs) {
        const r = receiptAmounts(pc);
        const where = `${pc.providerId} ${pc.fundId}`;
        expect(r.paidIn + r.added - r.tax - r.account - r.fund - r.waiting, where).toBe(r.left);
        expect(r.accountLines.reduce((a, x) => a + x, 0) + r.remainder, where).toBe(r.account);
        // the account's figure is its fees, the waiting cash beside them; every figure is its own rounding within a shekel
        expect(r.account, where).toBe(Math.round(pc.accountFees));
        expect(r.waiting, where).toBe(Math.round(pc.waitingN));
        expect(r.left, where).toBe(Math.round(pc.left.value as number));
        expect(Math.abs(r.tax - (pc.tax.value as number)), where).toBeLessThan(2);
        expect(Math.abs(r.fund - (pc.fund.value as number)), where).toBeLessThan(2);
        expect(r.gain, where).toBe(r.left - r.paidIn);
      }
    });
  }
});

describe("the account's remainder is shared among its lines in proportion to their size where it holds only what they take from each other (F-91, the receipt's rounding)", () => {
  for (const [index, years, monthly] of [["index-sp500", 10, 500], ["index-ta125", 25, 0], ["index-ta125", 20, 500]] as const) {
    it(`${index}, ${years} years, ${monthly} a month: no remainder of its own where a line is above zero, and each line within a shekel of its share`, () => {
      const pcs = allPricedPairs(bundle, index, { years, monthly });
      expect(pcs.some((pc) => Math.abs(pc.interaction) >= 1), "a pair whose remainder is a shekel or more").toBe(true);
      for (const pc of pcs) {
        const where = `${pc.providerId} ${pc.fundId}`;
        const own = (pc.dealLines ?? pc.account).map((l) => l.cost.value as number);
        const sum = own.reduce((a, x) => a + x, 0);
        const r = receiptAmounts(pc);
        if (pc.dealLines || pc.units || !(sum > 0) || own.some((x) => x < 0) || !(pc.accountFees > 0)) {
          // no share: each line its own, the remainder on a line of its own; a deal's lines (F-128) and a whole-unit run's (F-109) are each
          // what was paid on it carried, and their remainder holds what is no fee's (the orders placed in other months, the surtax on the
          // carried money's distributions)
          expect(jointLines(pc, bundle.today), where).toBeNull();
          own.forEach((x, i) => expect(Math.abs((r.accountLines[i] ?? Number.NaN) - x), `${where} line ${i}`).toBeLessThan(1));
          expect(r.accountLines.reduce((a, x) => a + x, 0) + r.remainder, where).toBe(r.account);
          continue;
        }
        expect(r.remainder, where).toBe(0);
        // a line's share: what it costs, times the account's fees over what the lines cost alone
        own.forEach((x, i) => expect(Math.abs((r.accountLines[i] ?? Number.NaN) - (x * pc.accountFees) / sum), `${where} line ${i}`).toBeLessThan(1));
      }
    });
  }
});

describe("a whole-unit run's remainder keeps a line of its own (F-91, Rounding)", () => {
  it("index-sp500, 10 years, 500 a month: a Tel Aviv line bought in whole units shares nothing", () => {
    const units = allPricedPairs(bundle, "index-sp500", { years: 10, monthly: 500 }).filter((pc) => pc.units);
    expect(units.length, "a whole-unit pair").toBeGreaterThan(0);
    for (const pc of units) expect(jointLines(pc, bundle.today), `${pc.providerId} ${pc.fundId}`).toBeNull();
  });
});

describe("where no share can be taken, the remainder keeps a line of its own (F-91, Rounding)", () => {
  const n = (value: number) => ({ value, unit: "nis", state: "computed", checked: "2026-11-14", source: { url: "docs/method.md#F-91", title: "F-91", publisher: "מקור", strength: "primary" } }) as unknown as SiteValue;
  // the whole figures: 1,000 ₪ grown to 1,100 ₪, 50 ₪ to the fund and nothing to the tax, the account's fees the rest
  const pcOf = (lines: readonly number[], interaction: number) => {
    const fees = lines.reduce((a, x) => a + x, 0) + interaction;
    return { paidIn: n(1000), base: 1100, left: n(1050 - fees), accountFees: fees, waitingN: 0, account: lines.map((x, i) => ({ line: i === 0 ? "trade" : "custody", cost: n(x) })), dealLines: undefined, interaction, remainder: n(interaction), fund: n(50), tax: n(0) } as unknown as PairCosts;
  };
  const kept = (pc: PairCosts, lines: readonly number[]) => {
    const r = receiptAmounts(pc);
    expect(jointLines(pc, bundle.today)).toBeNull();
    expect(r.accountLines).toEqual(lines.map(Math.round));
    expect(r.remainder).toBe(Math.round(pc.interaction));
    expect(r.accountLines.reduce((a, x) => a + x, 0) + r.remainder).toBe(r.account);
    const written = accountLinesOf(pc, r, bundle.today);
    expect(written.map((l) => l.kind)).toEqual(["list", "list", "remainder"]);
    expect(written.at(-1)?.amount).toBe(r.remainder);
  };
  it("fees not above zero: a share would turn every line into money given back, so each line is its own and the remainder apart", () => {
    kept(pcOf([5, 3], -10), [5, 3]);
    kept(pcOf([5, 3], -8), [5, 3]);
  });
  it("a line below zero: no share is taken", () => kept(pcOf([20, -4], 6), [20, -4]));
  it("lines above zero and fees above zero: each line takes its share and no remainder line is written", () => {
    const pc = pcOf([30, 10], 4);
    const r = receiptAmounts(pc);
    expect(r.remainder).toBe(0);
    expect(r.accountLines).toEqual([33, 11]);
    expect(accountLinesOf(pc, r, bundle.today).map((l) => l.kind)).toEqual(["list", "list"]);
  });
});

describe("each account line with its share is a figure of F-91 whose working gives it (L_f = ℓ_f × fees / S)", () => {
  const tex = loadFormulaTex()["F-91"]?.[0];
  it("method.md draws the line", () => expect(tex).toBeTruthy());
  for (const [index, years, monthly] of [["index-ta125", 20, 500], ["index-sp500", 10, 500]] as const) {
    it(`${index}, ${years} years, ${monthly} a month: the line alone times the fees over the lines alone is the figure, at every account that shares`, () => {
      const pcs = allPricedPairs(bundle, index, { years, monthly }).filter((pc) => jointLines(pc, bundle.today));
      expect(pcs.length).toBeGreaterThan(5);
      for (const pc of pcs) {
        const where = `${pc.providerId} ${pc.fundId}`;
        const lines = jointLines(pc, bundle.today) ?? [];
        const own = (pc.dealLines ?? pc.account).map((l) => l.cost);
        expect(lines.reduce((a, v) => a + (v.value as number), 0), where).toBeCloseTo(pc.accountFees, 6);
        for (const [i, v] of lines.entries()) {
          const from = v.computed_from;
          expect(from?.formula, where).toBe("F-91");
          const inputs = (from?.inputs ?? {}) as Record<string, SiteValue>;
          const [line = Number.NaN, fees = Number.NaN, all = Number.NaN] = Object.values(inputs).map((x) => x.value as number);
          expect(line, where).toBe(own[i]?.value);
          expect(fees, where).toBeCloseTo(pc.accountFees, 6);
          expect(all, where).toBeCloseTo(own.reduce((a, x) => a + (x.value as number), 0), 6);
          expect((line * fees) / all, where).toBeCloseTo(v.value as number, 6);
          // the line of math with the figure's values in it reads as a calculation
          const w = from?.working;
          expect(w?.kind === "formula" && w.entry === "F-91" && tex && withValues(tex, w, inputs, 8), where).toBeTruthy();
          // the line's own catches, not the other lines'
          expect(v.flags ?? [], where).toEqual(own[i]?.flags ?? []);
        }
      }
    });
  }
});

describe("in whole units the receipt writes the fees charged as fees and the waiting cash on its own line (F-91, F-109)", () => {
  // the S&P 500 page's plan, 10,000 ₪ now and 500 ₪ a month for 10 years, at a fall and at a rise
  for (const returnPct of [-5, 7]) {
    it(`at ${returnPct}% a year: the account's fees are its lines and a small remainder, the waiting cash ${returnPct < 0 ? "a gain" : "a cost"} apart`, () => {
      const pcs = allPricedPairs(bundle, "index-sp500", { years: 10, monthly: 500, returnPct }).filter((pc) => pc.units);
      expect(pcs.length).toBeGreaterThan(10);
      for (const pc of pcs) {
        const where = `${pc.providerId} ${pc.fundId}`;
        const r = receiptAmounts(pc);
        const lines = pc.account.reduce((a, l) => a + (l.cost.value as number), 0);
        // the fees charged: every line carried, and a remainder that is their interplay, not the waiting cash
        expect(lines, where).toBeGreaterThan(0);
        // (up to 16% at Excellence, method F-91: the remainder holds the growth of the tax its fees' sales paid, F-08 step 5)
        expect(Math.abs(pc.interaction), where).toBeLessThan(0.17 * lines);
        expect(r.account, where).toBeGreaterThan(0);
        expect(pc.accountFees + pc.waitingN, where).toBeCloseTo(pc.accountCost, 9);
        // the waiting cash missed the fund's move: a rise is a cost, a fall a gain
        if (Math.abs(pc.waitingN) >= 1) expect(Math.sign(pc.waitingN), where).toBe(Math.sign(returnPct));
      }
    });
  }
  it("Interactive Brokers with the Irish S&P 500 fund at −5%: the account charges what its lines carried, and the waiting cash's gain stays out of it", () => {
    const pc = allPricedPairs(bundle, "index-sp500", { years: 10, monthly: 500, returnPct: -5 }).find((x) => x.providerId === "interactive-brokers" && x.fundId === "ie00b5bmr087");
    // the pair is in whole units while the house's record says nothing of selling that listing by amount (F-109); a record that does moves the case
    expect(pc?.units, "the pair is no longer bought in whole units: pick another").toBeTruthy();
    const r = receiptAmounts(defined(pc, "pc is there"));
    const lines = defined(pc, "pc is there").account.reduce((a, l) => a + (l.cost.value as number), 0);
    expect(r.account).toBe(Math.round(lines + defined(pc, "pc is there").interaction));
    expect(Math.abs(defined(pc, "pc is there").interaction)).toBeLessThan(1);
    expect(r.waiting).toBeLessThan(0);
    // the account's whole part (F-91) is the fees and the waiting cash together, below the fees by the waiting cash's gain
    expect(Math.abs(Math.round(defined(pc, "pc is there").accountCost) - (r.account + r.waiting))).toBeLessThanOrEqual(1);
    expect(defined(pc, "pc is there").accountCost).toBeLessThan(r.account);
  });
});

describe("the receipt as written: the shekels of the horizon down to the value before tax, then the inflation, then the tax in today's money (F-129, F-130)", () => {
  for (const [index, years, monthly, returnPct] of [["index-sp500", 10, 500, 7], ["index-sp500", 10, 500, -5], ["index-ta125", 25, 0, 7], ["index-msci-world", 1, 2000, 7]] as const) {
    it(`${index}, ${years} years, ${monthly} a month, at ${returnPct}%: paid in + added − account − fund − waiting − inflation − tax = left, at every account`, () => {
      const pcs = allPricedPairs(bundle, index, { years, monthly, returnPct });
      expect(pcs.length).toBeGreaterThan(5);
      for (const pc of pcs) {
        const where = `${pc.providerId} ${pc.fundId}`;
        const ch = receiptChain(pc);
        const n = ch.nominal;
        const real = receiptAmounts(pc);
        const I = pc.index.value as number;
        // the chain adds up in whole shekels to the same figure the receipt in today's money ends on
        expect(n.paidIn + n.added - n.account - n.fund - n.waiting, where).toBe(ch.beforeTax);
        expect(ch.beforeTax - ch.inflation - ch.tax, where).toBe(ch.left);
        expect(ch.left, where).toBe(real.left);
        expect(ch.left, where).toBe(Math.round(pc.left.value as number));
        // the deposits are as paid (F-05), every cost line before the inflation is F-91's figure times I_T, each within a shekel
        expect(n.paidIn, where).toBe(Math.round(pc.paidInNominal.value as number));
        expect(n.account, where).toBe(Math.round(pc.accountFees * I));
        expect(Math.abs(n.fund - (pc.fund.value as number) * I), where).toBeLessThan(2);
        // the tax is in today's money, after the inflation: F-91's state, not the state times I_T
        expect(ch.tax, where).toBe(real.tax);
        expect(Math.abs(ch.tax - (pc.tax.value as number)), where).toBeLessThan(2);
        // on the collected data, the inflation stays within a few shekels of B^real × (I_T − 1): each whole figure is its own rounding
        const beforeTaxToday = (pc.left.value as number) + (pc.tax.value as number);
        expect(Math.abs(ch.inflation - beforeTaxToday * (I - 1)), where).toBeLessThan(3);
      }
    });
  }
});

describe("a zero tax takes no rounding", () => {
  it("the shekel the whole figures leave goes to the fund, never a +1 ₪ or −1 ₪ on a tax of zero", () => {
    const n = (value: number) => ({ value }) as SiteValue;
    // the whole figures leave 102 ₪ for the fund and the tax, the fund being 100.4 ₪ and the tax 0, and on the other side 99 ₪
    // the engine's tax on a gain of zero is float dust around 0, never exactly 0
    for (const [left, fund, dust] of [[898.4, 100.4, 0], [901.4, 100.4, 0], [898.4, 100.4, 1e-11], [901.4, 100.4, -1e-11]] as const) {
      const pc = { paidIn: n(500), base: 1000.4, left: n(left), accountFees: 0, waitingN: 0, account: [], dealLines: undefined, interaction: 0, fund: n(fund), tax: n(dust) } as unknown as PairCosts;
      const r = receiptAmounts(pc);
      expect(r.tax).toBe(0);
      expect(r.fund).toBe(Math.round(1000.4) - Math.round(left));
    }
  });
});

describe("a cost line's amount reads as what it did to the money", () => {
  it("taken: a true minus; under zero (given back): a plus, never a cost; zero: no sign", () => {
    const bare = (x: string) => x.replace(/[\u2066\u2069]/g, "");
    expect(bare(takenWords(1057))).toBe("−1,057 ₪");
    expect(bare(takenWords(-3))).toBe("+3 ₪");
    expect(bare(takenWords(0))).toBe("0 ₪");
    // isolated, so the sign keeps its side inside Hebrew
    expect(takenWords(-3).startsWith("\u2066")).toBe(true);
  });
});
