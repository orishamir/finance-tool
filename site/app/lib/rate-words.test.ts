import { describe, expect, it } from "vitest";
import type { FeesSnapshot } from "@finance-tool/schema";
import { STANDING_ORDER_BAND } from "@finance-tool/engine";
import { monthlyBound, rateWords } from "./rate-words";
import { buildIndicesBundle } from "./providers.server";
import { allFunds, buildInvest, indexById, pairCosts, type MonthlyOrders, type PairCosts } from "./invest";
import { plan as fixturePlan } from "../components/invest/render-fixtures";
import type { WorkbenchInputs } from "./providers";
import { entered } from "./value";

type Line = FeesSnapshot["lines"][number];
const src = { url: "https://example.org/list.pdf", title: "תעריפון", publisher: "בית", strength: "institution" as const };
const fig = (value: number | null, unit: string) => ({ value, unit, source: src, checked: "2026-11-01", effective_from: null, effective_to: null, tax_year: null, update_rule: "provider-set", state: "sourced", notes: null }) as unknown as NonNullable<Line["rate"]>;
const line = (over: Partial<Line> & Pick<Line, "base" | "rate">): Line => ({ id: `l-${over.base}-${over.band ?? ""}`, applies_to: ["all"], level: "list", min: null, max: null, period: null, channel: null, band: null, names: { tariff: [] }, ...over }) as unknown as Line;
const priced = (lines: Line[], extra: Partial<PairCosts["priced"]> = {}): PairCosts["priced"] => ({ lines, currentAccount: null, house: "בית", entered: false, currency: "ILS", ...extra });

describe("a fee's rate as the price list prints it (the receipt's account lines)", () => {
  it("a trade line: its share of each trade and its minimum", () => {
    const w = rateWords("trade", priced([line({ base: "trade", rate: fig(0.07, "pct_of_trade"), min: fig(2, "nis_per_trade") })]), 500);
    expect(w).toEqual([{ standing: false, parts: [{ kind: "rate", value: expect.objectContaining({ value: 0.07 }), per: "trade" }, { kind: "min", value: expect.objectContaining({ value: 2 }), per: null }] }]);
  });
  it("custody: the share of the balance for the period the list prints, and a bound for that period or a month", () => {
    const w = rateWords("custody", priced([line({ base: "custody", rate: fig(0.03, "pct_of_balance_per_period"), period: "quarter", min: fig(5, "nis_per_month") })]), 500);
    expect(w![0]!.parts.map((p) => [p.kind, p.per])).toEqual([["rate", "quarter"], ["min", "month"]]);
  });
  it("a custody bound per trade is not read into: no rate is said", () => {
    expect(rateWords("custody", priced([line({ base: "custody", rate: fig(0.1, "pct_of_balance_per_period"), period: "year", min: fig(4, "nis_per_trade") })]), 500)).toBeNull();
  });
  it("a standing-order line is said before the regular one, and only where there is a monthly deposit", () => {
    const lines = [line({ base: "trade", rate: fig(0.1, "pct_of_trade") }), line({ base: "trade", rate: fig(0, "pct_of_trade"), band: STANDING_ORDER_BAND })];
    expect(rateWords("trade", priced(lines), 500)!.map((x) => x.standing)).toEqual([true, false]);
    expect(rateWords("trade", priced(lines), 0)!.map((x) => x.standing)).toEqual([false]);
  });
  it("two regular lines of one base, or the person's own prices: nothing is said", () => {
    expect(rateWords("trade", priced([line({ base: "trade", rate: fig(0.1, "pct_of_trade") }), line({ base: "trade", rate: fig(0.2, "pct_of_trade"), id: "x" } as Partial<Line> & Pick<Line, "base" | "rate">)]), 500)).toBeNull();
    expect(rateWords("trade", priced([line({ base: "trade", rate: fig(0.07, "pct_of_trade") })], { entered: true }), 500)).toBeNull();
  });
  it("a flat price for an order or a conversion up to a sum is said after the bounds, with the sum; one in a unit the line does not explain says nothing", () => {
    const trade = rateWords("trade", priced([line({ base: "trade", rate: fig(0.1, "pct_of_trade"), min: fig(26, "nis_per_trade"), flat_up_to: { amount: fig(4, "nis_per_trade"), up_to: fig(30000, "nis") } } as Partial<Line> & Pick<Line, "base" | "rate">)]), 500);
    expect(trade![0]!.parts.map((p) => p.kind)).toEqual(["rate", "min", "flat"]);
    expect(trade![0]!.parts[2]).toMatchObject({ value: expect.objectContaining({ value: 4 }), upTo: expect.objectContaining({ value: 30000 }), per: "eachTrade" });
    const fx = rateWords("fx", priced([line({ base: "fx", rate: fig(0.17, "pct_of_trade"), min: fig(5.7, "usd"), max: fig(2300, "usd"), flat_up_to: { amount: fig(3.3, "usd"), up_to: fig(99, "usd") }, spread: fig(0.3, "pct_of_trade") } as Partial<Line> & Pick<Line, "base" | "rate">)]), 500);
    expect(fx![0]!.parts.map((p) => p.kind)).toEqual(["rate", "min", "max", "flat", "spread"]);
    expect(fx![0]!.parts[3]).toMatchObject({ upTo: expect.objectContaining({ value: 99 }), per: "conversion" });
    expect(rateWords("trade", priced([line({ base: "trade", rate: fig(0.1, "pct_of_trade"), flat_up_to: { amount: fig(4, "pct_of_trade"), up_to: fig(30000, "nis") } } as Partial<Line> & Pick<Line, "base" | "rate">)]), 500)).toBeNull();
  });
  it("a line with an offer (a price for its first months, the price it reverts to, or the offer's words): nothing is said", () => {
    const base = { base: "trade" as const, rate: fig(0, "pct_of_trade") };
    for (const extra of [{ discount_months: fig(6, "months") }, { reverts_to: fig(0.1, "pct_of_trade") }, { offer_he: "מבצע להצטרפות" }])
      expect(rateWords("trade", priced([line({ ...base, ...extra } as Partial<Line> & Pick<Line, "base" | "rate">)]), 500)).toBeNull();
    // and on a standing order's line beside a plain regular one
    const lines = [line({ base: "trade", rate: fig(0.1, "pct_of_trade") }), line({ base: "trade", rate: fig(0, "pct_of_trade"), band: STANDING_ORDER_BAND, offer_he: "מבצע" } as Partial<Line> & Pick<Line, "base" | "rate">)];
    expect(rateWords("trade", priced(lines), 500)).toBeNull();
  });
  it("a conversion: its share and the spread the list limits; agorot a dollar carry their own unit", () => {
    expect(rateWords("fx", priced([line({ base: "fx", rate: fig(0.5, "pct_of_trade"), spread: fig(0.3, "pct_of_trade") } as Partial<Line> & Pick<Line, "base" | "rate">)]), 500)![0]!.parts.map((p) => p.kind)).toEqual(["rate", "spread"]);
    expect(rateWords("fx", priced([line({ base: "fx", rate: fig(0.015, "nis_per_usd") })]), 500)![0]!.parts[0]!.per).toBeNull();
  });
  it("a bank's current account: the monthly minimum the run counts, said as the month's price and not as a bound; the remainder and the fund are never a line of the list", () => {
    const cur = { monthly_minimum: fig(5.5, "nis_per_month") } as NonNullable<FeesSnapshot["current_account"]>;
    expect(rateWords("account", priced([], { currentAccount: cur }), 500)).toEqual([{ standing: false, parts: [{ kind: "rate", value: expect.objectContaining({ value: 5.5 }), per: "month" }] }]);
    expect(rateWords("fund" as never, priced([]), 500)).toBeNull();
  });
});

describe("on the collected price lists", () => {
  const bundle = buildIndicesBundle();
  const t = bundle.today;
  const plan: WorkbenchInputs = {
    amountNow: 10000, monthly: 500, years: 10, grossReturn: 0.07, inflation: 0.02, age: null, income: null,
    values: { amount: entered(10000, "nis", t), monthly: entered(500, "nis_per_month", t), years: entered(10, "years", t), returnV: entered(7, "pct_per_year", t), inflation: entered(2, "pct_per_year", t) },
    currentAccounts: true,
  };
  const index = indexById(bundle, "index-sp500")!;
  const view = buildInvest({ bundle, index, plan });
  const fund = view.headline!.fund.rec.id;
  it("every priced line's rate comes from a line of the house's own record, or is not said", () => {
    let said = 0;
    for (const p of view.providers) {
      const pc = pairCosts({ bundle, index, plan, fundId: fund, providerId: p.id });
      if (!pc) continue;
      const own = bundle.snapshots.find((s) => s.id === p.id);
      for (const l of pc.account) {
        const w = rateWords(l.line, pc.priced, plan.monthly);
        if (!w) continue;
        said++;
        for (const x of w) for (const part of x.parts) {
          const inRecord = own?.lines.some((r) => [r.rate, r.min, r.max, r.cap, r.spread].includes(part.value as never)) || own?.current_account?.monthly_minimum === part.value;
          expect(inRecord, `${p.id} ${l.line}`).toBe(true);
        }
      }
    }
    expect(said).toBeGreaterThan(10);
  });
});

describe("what the monthly buys paid on the trade line, from the run's own orders (A-28, F-12, F-109)", () => {
  const list = (extra: Partial<Line> = {}) => priced([line({ base: "trade", rate: fig(0.1, "pct_of_trade"), min: fig(26, "nis_per_trade"), ...extra })]);
  const orders = (o: Partial<MonthlyOrders>): MonthlyOrders => ({ buys: 120, placed: 120, skipped: 0, atMinimum: 0, capped: 0, fixed: 0, standing: { atMinimum: 0, capped: 0, fixed: 0 }, ...o });
  it("every month's buy went out and paid the minimum: the minimum, on every buy", () => {
    expect(monthlyBound(list(), 500, orders({ atMinimum: 120 }))).toEqual({ kind: "min", figure: expect.objectContaining({ value: 26 }), line: expect.objectContaining({ base: "trade", band: null }), all: true, count: 120, of: 120 });
  });
  it("in whole units the cash waits and fewer orders go out: how many of those placed paid it, never every buy", () => {
    const b = monthlyBound(list(), 500, orders({ placed: 20, skipped: 100, atMinimum: 20 }));
    expect(b).toMatchObject({ kind: "min", all: false, count: 20, of: 20 });
  });
  it("the cap wins over the minimum where it sets most orders' commission", () => {
    const b = monthlyBound(list({ max: fig(27, "pct_of_trade") }), 200, orders({ capped: 120 }));
    expect(b).toMatchObject({ kind: "cap", figure: expect.objectContaining({ value: 27 }), all: true });
  });
  it("a line of one sum per trade: that sum on every buy, never a minimum (F-114)", () => {
    const fixed = priced([line({ base: "trade", rate: fig(0, "pct_of_trade"), min: fig(12, "usd_per_trade"), max: fig(12, "usd_per_trade") })]);
    expect(monthlyBound(fixed, 500, orders({ fixed: 120 }))).toMatchObject({ kind: "fixed", figure: expect.objectContaining({ value: 12 }), all: true });
  });
  it("no order placed (cash that never pays the commission), or fewer than half at a bound: no line", () => {
    expect(monthlyBound(list(), 500, orders({ placed: 0, skipped: 120 }))).toBeNull();
    expect(monthlyBound(list(), 500, orders({ atMinimum: 60 }))).toBeNull();
  });
  it("the figure of the line each month's order was priced on: the regular line where the run chose it over a standing order (F-12)", () => {
    const two = priced([line({ base: "trade", rate: fig(0.1, "pct_of_trade"), min: fig(26, "nis_per_trade") }), line({ base: "trade", rate: fig(0.1, "pct_of_trade"), min: fig(10, "nis_per_trade"), band: STANDING_ORDER_BAND })]);
    const regular = monthlyBound(two, 500, orders({ atMinimum: 120 }));
    expect(regular).toMatchObject({ kind: "min", figure: expect.objectContaining({ value: 26 }), all: true });
    expect(regular?.line.band).toBeNull();
    const standing = monthlyBound(two, 500, orders({ atMinimum: 120, standing: { atMinimum: 120, capped: 0, fixed: 0 } }));
    expect(standing).toMatchObject({ kind: "min", figure: expect.objectContaining({ value: 10 }), all: true });
    expect(standing?.line.band).toBe(STANDING_ORDER_BAND);
    // half on each line: no one line's minimum set most orders' commission
    expect(monthlyBound(two, 500, orders({ atMinimum: 120, standing: { atMinimum: 60, capped: 0, fixed: 0 } }))).toBeNull();
  });
  it("a deal's orders, which the run keeps no count of, or no monthly deposit: no line", () => {
    expect(monthlyBound(list(), 500, null)).toBeNull();
    expect(monthlyBound(list(), 0, orders({ atMinimum: 120 }))).toBeNull();
  });
});

describe("the run's monthly orders on the collected data", () => {
  const bundle = buildIndicesBundle();
  const t = bundle.today;
  const plan: WorkbenchInputs = { ...fixturePlan, amountNow: 0, monthly: 500, values: { ...fixturePlan.values, amount: entered(0, "nis", t), monthly: entered(500, "nis_per_month", t) } };
  it("a Tel Aviv line bought in whole units at a bank: orders wait, so no line says every buy pays the minimum", () => {
    const index = indexById(bundle, "index-sp500");
    if (!index) throw new Error("the S&P 500 index is in the collected data");
    const view = buildInvest({ bundle, index, plan });
    let seen = 0;
    for (const f of allFunds(view))
        for (const [house, at] of Object.entries(f.byHouse)) {
          if (!at || !("units" in at) || !at.units || at.units.skipped === 0) continue;
          const pc = pairCosts({ bundle, index, plan, fundId: f.rec.id, providerId: house });
          if (!pc?.monthlyOrders) continue;
          seen++;
          expect(pc.monthlyOrders.skipped, `${house} ${f.rec.id}`).toBeGreaterThan(0);
          expect(monthlyBound(pc.priced, 500, pc.monthlyOrders)?.all ?? false, `${house} ${f.rec.id}`).toBe(false);
        }
    expect(seen, "a whole-unit pair whose cash waits").toBeGreaterThan(0);
  });
});
