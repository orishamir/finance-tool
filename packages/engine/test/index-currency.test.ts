// F-65: a fund bought on a line in another currency than its index's. On Xetra one ISIN trades in several currencies (ETF-130, Xetra's own
// rule), and on F-65's assumption the euro line's price is the unit's dollar value over the euro's rate in dollars, so in shekels the euro
// cancels (method F-65, with F-84's cross rate) and the fund moves with the dollar like a dollar line of the same unit. Expected: the dollar line's own run, which is the
// proof's right-hand side; and, for the tax, each reading of TXF OQ34 forced in turn, the run keeping the one that leaves less.
import { describe, expect, it } from "vitest";
import type { FundRecord } from "@finance-tool/schema";
import { denominationIndex, fundOf, runSecurities, type RunContext, type SecuritiesInput } from "../src/index.ts";
import { context } from "./golden/harness.ts";

const ctx = context();
// F-84 on the example day of method.md: 3.4939 shekels and 1.1193 dollars per one euro, so S_USD = E_ILS / E_USD and S_EUR = E_ILS
const rate = { USD: 3.4939 / 1.1193, EUR: 3.4939 };
const drag = { management: 0.0007, tracking: 0.0005 };
/** P-02's bounds of A-03 and its default, as fractions a year (method F-94). */
const BOUNDS = [-0.03, 0, 0.03] as const;

/** The same unit and fees, on a dollar line at A-03 `f`. */
const dollarLine = (f: number, tariff: SecuritiesInput["tariff"] = {}): SecuritiesInput => ({
  goal: { amountNow: 20_000, monthly: 1_000, months: 120 },
  market: { grossReturn: 0.06, inflation: 0.025, returnIn: "instrument", fxChange: f },
  fund: { kind: "foreign-fund", drag },
  tariff: { currency: { code: "USD", startRate: rate.USD }, ...tariff },
  profile: {},
});
/** On the euro line: the dollar at A-03 `f`, the euro held flat (its A-03 at its default, F-94), its conversion at S_EUR. */
const euroLine = (f: number, tariff: SecuritiesInput["tariff"] = {}): SecuritiesInput => ({
  ...dollarLine(f),
  market: { grossReturn: 0.06, inflation: 0.025, returnIn: "instrument", fxChange: 0, indexFxChange: f },
  fund: { kind: "foreign-fund", drag, indexCurrency: { code: "USD", moves: "index", line: "known" } },
  tariff: { currency: { code: "EUR", startRate: rate.EUR }, ...tariff },
});
const under = (reading: "line" | "index"): RunContext => ({ ...ctx, readings: { [denominationIndex.question]: reading } });

describe("a fund on a euro line of a dollar index moves with the dollar (F-65)", () => {
  for (const f of BOUNDS) {
    it(`at A-03 = ${f * 100}% it leaves what the dollar line leaves, measured by the dollar and with no conversion line`, () => {
      const usd = runSecurities(dollarLine(f), ctx);
      const eur = runSecurities(euroLine(f), under("index"));
      expect(eur.nominal).toBeCloseTo(usd.nominal, 6);
      expect(eur.real).toBeCloseTo(usd.real, 6);
      expect(eur.taxAtExit).toBeCloseTo(usd.taxAtExit, 6);
    });

    it(`at A-03 = ${f * 100}% a conversion priced as a share of what is converted costs the same in shekels on either line`, () => {
      const fx = { fx: 0.0025 };
      const usd = runSecurities(dollarLine(f, fx), ctx);
      const eur = runSecurities(euroLine(f, fx), under("index"));
      expect(eur.fees.fx).toBeGreaterThan(0);
      expect(eur.fees.fx).toBeCloseTo(usd.fees.fx, 6);
      expect(eur.real).toBeCloseTo(usd.real, 6);
    });
  }

  it("a conversion's minimum is in euros at S_EUR, so it is what differs", () => {
    // 5 of the instrument's currency a conversion: 5 euros on the euro line, 5 dollars on the dollar line
    const fx = { fx: { rate: 0, min: 5, in: "instrument" as const } };
    const usd = runSecurities({ ...dollarLine(0, fx), goal: { amountNow: 0, monthly: 1_000, months: 12 } }, ctx);
    const eur = runSecurities({ ...euroLine(0, fx), goal: { amountNow: 0, monthly: 1_000, months: 12 } }, under("index"));
    // twelve purchases and the sale, each at the minimum, at a flat rate
    expect(eur.fees.fx).toBeCloseTo(13 * 5 * rate.EUR, 6);
    expect(usd.fees.fx).toBeCloseTo(13 * 5 * rate.USD, 6);
  });

  it("is run with A-03 for its index's currency, or not at all", () => {
    const { indexFxChange: _, ...market } = euroLine(0).market;
    expect(() => runSecurities({ ...euroLine(0), market }, ctx)).toThrow(/indexFxChange/);
    expect(() => runSecurities({ ...euroLine(0), fund: { kind: "tase-foreign-fund", drag, indexCurrency: { code: "USD", moves: "index", line: "known" }, recordCurrency: "USD" } }, ctx)).toThrow(/F-65/);
  });

  it("is run on a line whose currency it names, other than its index's, or not at all", () => {
    expect(() => runSecurities({ ...euroLine(0), tariff: {} }, ctx)).toThrow(/tariff\.currency/);
    expect(() => runSecurities({ ...euroLine(0), tariff: { currency: { code: "USD", startRate: rate.USD } } }, ctx)).toThrow(/line's own/);
  });
});

describe("its tax is measured on the currency that leaves less (TXF-03, TXF OQ34)", () => {
  for (const f of BOUNDS) {
    it(`at A-03 = ${f * 100}% the run keeps the lower of the euro's and the dollar's figures`, () => {
      const line = runSecurities(euroLine(f), under("line"));
      const index = runSecurities(euroLine(f), under("index"));
      const run = runSecurities(euroLine(f), ctx);
      expect(run.real).toBeCloseTo(Math.min(line.real, index.real), 9);
      const split = Math.abs(line.real - index.real) > 1e-9 * Math.max(1, Math.abs(line.real));
      const cautious = run.labels.find((l) => l.code === "cautious" && l.ruleId === "TXF-03");
      expect(!!cautious).toBe(split);
      expect(run.flags.some((x) => x.code === "TXF-OQ34")).toBe(!split);
    });
  }

  it("with the dollar rising and the euro flat, the euro leaves less: a flat rate gives no inflationary amount, so the whole gain is taxed", () => {
    const line = runSecurities(euroLine(0.03), under("line"));
    const index = runSecurities(euroLine(0.03), under("index"));
    expect(line.real).toBeLessThan(index.real);
    expect(runSecurities(euroLine(0.03), ctx).real).toBeCloseTo(line.real, 9);
  });

  it("with the dollar falling, no reading gives a negative inflationary amount, so the two agree (TXF-03)", () => {
    const line = runSecurities(euroLine(-0.03), under("line"));
    const index = runSecurities(euroLine(-0.03), under("index"));
    expect(index.real).toBeCloseTo(line.real, 6);
  });

  it("a loss under the dollar's fall pays no tax on either reading, and leaves the shekels the fall leaves, by hand", () => {
    // 10,000 shekels now, no deposit, no fee, a return of 0 in dollars, the dollar falling 3% a year and the euro still for ten years: the
    // units are worth 10,000 × 0.97^10 shekels at the end, a loss on both readings (on the euro's flat path the whole fall is a loss; on
    // the dollar's the fall is the index's own), so nothing is taxed, and what is left in today's money is that over 1.025^10
    const loss: SecuritiesInput = { ...euroLine(-0.03), goal: { amountNow: 10_000, monthly: 0, months: 120 }, market: { grossReturn: 0, inflation: 0.025, returnIn: "instrument", fxChange: 0, indexFxChange: -0.03 }, fund: { kind: "foreign-fund", drag: {}, indexCurrency: { code: "USD", moves: "index", line: "known" } } };
    const nominal = 10_000 * 0.97 ** 10;
    for (const reading of ["line", "index"] as const) {
      const r = runSecurities(loss, under(reading));
      expect(r.nominal, reading).toBeCloseTo(nominal, 4);
      expect(r.taxAtExit, reading).toBe(0);
      expect(r.real, reading).toBeCloseTo(nominal / 1.025 ** 10, 4);
    }
    const run = runSecurities(loss, ctx);
    expect(run.labels.some((l) => l.code === "cautious")).toBe(false);
    expect(run.flags.some((x) => x.code === "TXF-OQ34")).toBe(true);
  });

  it("the cautious label says what the site does not know: a typed fund's documents, else the law alone", () => {
    const typed = runSecurities({ ...euroLine(0.03), fund: { ...euroLine(0.03).fund, notKnown: "documents" } }, ctx);
    const collected = runSecurities(euroLine(0.03), ctx);
    expect(typed.labels).toContainEqual({ code: "cautious", ruleId: "TXF-03", denomination: "documents", taken: "line" });
    expect(collected.labels).toContainEqual({ code: "cautious", ruleId: "TXF-03", denomination: "law", taken: "line" });
  });
});

// A hedged euro class of a dollar fund neutralises the dollar into the euro (ETF-109 reg. 75(3)): its value moves with the euro, as a fund
// in euros with no other currency does, and its tax index is open between the euro and the dollar (TXF-63, TXF OQ34), the dollar held still.
describe("a hedged euro class on a dollar index moves with the euro, and its tax takes the currency that leaves less (F-65, TXF-63)", () => {
  /** The class at the euro's A-03 `f`, the dollar held flat for the index reading. */
  const hedgedClass = (f: number): SecuritiesInput => ({
    ...euroLine(0),
    market: { grossReturn: 0.06, inflation: 0.025, returnIn: "instrument", fxChange: f, indexFxChange: 0 },
    fund: { kind: "foreign-fund", drag, indexCurrency: { code: "USD", moves: "line", line: "known" } },
  });
  /** A fund in euros with no other currency: the euro its only one, its value and tax index both. */
  const euroFund = (f: number): SecuritiesInput => ({ ...hedgedClass(f), fund: { kind: "foreign-fund", drag } });

  for (const f of BOUNDS) {
    it(`at the euro's A-03 = ${f * 100}% it leaves, on the euro's reading, what a fund in euros alone leaves`, () => {
      const own = runSecurities(euroFund(f), ctx);
      const line = runSecurities(hedgedClass(f), under("line"));
      expect(line.nominal).toBeCloseTo(own.nominal, 6);
      expect(line.real).toBeCloseTo(own.real, 6);
    });
  }

  it("with the euro steady both readings stand still and agree: the question is flagged, with no cautious label", () => {
    const run = runSecurities(hedgedClass(0), ctx);
    expect(run.flags.some((x) => x.code === "TXF-OQ34")).toBe(true);
    expect(run.labels.some((l) => l.code === "cautious")).toBe(false);
  });

  it("with the euro rising and the dollar flat, the dollar's reading taxes the whole gain and leaves less, and stands", () => {
    const line = runSecurities(hedgedClass(0.03), under("line"));
    const index = runSecurities(hedgedClass(0.03), under("index"));
    expect(index.real).toBeLessThan(line.real);
    const run = runSecurities(hedgedClass(0.03), ctx);
    expect(run.real).toBeCloseTo(index.real, 9);
    expect(run.labels).toContainEqual({ code: "cautious", ruleId: "TXF-03", denomination: "law", taken: "index" });
  });
});

// A fund the person typed as bought abroad, not sure where, names no currency it is bought in: the index's stands in for it, and it may be
// bought in another, so it meets TXF OQ34's two readings as a fund bought in another currency does, its line's measured by a currency held
// still (F-65). Saying less must never leave more: at the dollar's upper bound it leaves what the euro line leaves, not the dollar line's.
describe("a fund bought abroad, not sure where, is measured as one bought in another currency (F-65, TXF OQ34)", () => {
  /** On a dollar index at A-03 `f`, the dollar standing in for the currency it is bought in. */
  const notSaid = (f: number): SecuritiesInput => ({
    ...dollarLine(f),
    market: { grossReturn: 0.06, inflation: 0.025, returnIn: "instrument", fxChange: f, indexFxChange: f },
    fund: { kind: "foreign-fund", drag, indexCurrency: { code: "USD", moves: "index", line: "not-said" } },
  });

  it("with the dollar steady the two readings agree, and it leaves what the dollar line leaves: flagged, with no cautious label", () => {
    const run = runSecurities(notSaid(0), ctx);
    expect(run.real).toBeCloseTo(runSecurities(dollarLine(0), ctx).real, 6);
    expect(run.flags.some((x) => x.code === "TXF-OQ34")).toBe(true);
    expect(run.labels.some((l) => l.code === "cautious")).toBe(false);
  });

  it("at the dollar's upper bound it leaves what the euro line leaves, less than the dollar line, on the cautious reading", () => {
    const run = runSecurities(notSaid(0.03), ctx);
    const euro = runSecurities(euroLine(0.03), ctx);
    expect(run.real).toBeCloseTo(euro.real, 6);
    expect(run.real).toBeLessThan(runSecurities(dollarLine(0.03), ctx).real);
    expect(run.labels).toContainEqual({ code: "cautious", ruleId: "TXF-03", denomination: "line-not-said", taken: "line" });
  });

  for (const f of BOUNDS) {
    it(`at A-03 = ${f * 100}% it never leaves more than the dollar line or the euro line`, () => {
      const run = runSecurities(notSaid(f), ctx);
      expect(run.real).toBeLessThanOrEqual(runSecurities(dollarLine(f), ctx).real + 1e-6);
      expect(run.real).toBeLessThanOrEqual(runSecurities(euroLine(f), ctx).real + 1e-6);
    });
  }

  it("read on its euro line, one line it could be on (`candidate`), it leaves what the euro line leaves, its cautious figure saying the line was not said", () => {
    const candidate: SecuritiesInput = { ...euroLine(0.03), fund: { kind: "foreign-fund", drag, indexCurrency: { code: "USD", moves: "index", line: "candidate" } } };
    const run = runSecurities(candidate, ctx);
    expect(run.real).toBeCloseTo(runSecurities(euroLine(0.03), ctx).real, 9);
    expect(run.labels).toContainEqual({ code: "cautious", ruleId: "TXF-03", denomination: "line-not-said", taken: "line" });
    // a line in its index's own currency is the stand-in, never a candidate
    expect(() => runSecurities({ ...candidate, tariff: { currency: { code: "USD", startRate: rate.USD } } }, ctx)).toThrow(/F-65/);
  });

  it("is run in its index's currency, whose path is the index's", () => {
    expect(() => runSecurities({ ...notSaid(0), tariff: { currency: { code: "EUR", startRate: rate.EUR } } }, ctx)).toThrow(/F-65/);
    expect(() => runSecurities({ ...notSaid(0.03), market: { ...notSaid(0.03).market, fxChange: 0 } }, ctx)).toThrow(/F-65/);
  });
});

// TXF-27's threshold is in dollars, so a US-domiciled fund's holding is measured in dollars whatever line it is bought on: on a euro line of
// a dollar index, at the dollar's path (F-65), never in euros. 200,000 shekels is about 64,000 dollars and 57,000 euros at F-84's example rates.
describe("a US-domiciled fund on a euro line is measured against the US estate threshold in dollars (TXF-27)", () => {
  /** Held a year with no return: the dollar at A-03 `f`, the euro held still. */
  const usFund = (f: number): SecuritiesInput => ({
    ...euroLine(f),
    goal: { amountNow: 200_000, monthly: 0, months: 12 },
    market: { grossReturn: 0, inflation: 0, returnIn: "instrument", fxChange: 0, indexFxChange: f },
    fund: { kind: "foreign-fund", drag: {}, domicile: "us", indexCurrency: { code: "USD", moves: "index", line: "known" } },
    tariff: { currency: { code: "EUR", startRate: rate.EUR, dollarRate: rate.USD } },
  });
  const flagged = (run: ReturnType<typeof runSecurities>) => run.flags.some((x) => x.code === "TXF-27");

  it("over 60,000 dollars and under 60,000 euros, it is over the threshold", () => {
    expect(flagged(runSecurities(usFund(0), under("index")))).toBe(true);
  });

  it("at the dollar's bounds it is measured on the dollar's path, on which its holding in dollars holds still", () => {
    // its shekel value moves with the dollar, so in dollars it holds still whatever the dollar does
    for (const f of BOUNDS) expect(flagged(runSecurities(usFund(f), under("index"))), `A-03 ${f}`).toBe(true);
  });

  it("a run given no dollar rate does not measure it in euros: the threshold is left unlooked at", () => {
    const noRate: SecuritiesInput = { ...usFund(0), tariff: { currency: { code: "EUR", startRate: rate.EUR } } };
    const run = runSecurities(noRate, under("index"));
    expect(flagged(run)).toBe(false);
    // nor is the rule recorded as read: nothing was set against it
    expect(run.rules.some((r) => r.id === "TXF-27")).toBe(false);
    expect(runSecurities(usFund(0), under("index")).rules.some((r) => r.id === "TXF-27")).toBe(true);
  });

  it("a fund in euros that moves with nothing but the euro is measured at the dollar's start rate, held for the run (F-12)", () => {
    const euroOnly: SecuritiesInput = { ...usFund(0), market: { grossReturn: 0, inflation: 0, returnIn: "instrument", fxChange: 0.03 }, fund: { kind: "foreign-fund", drag: {}, domicile: "us" } };
    expect(flagged(runSecurities(euroOnly, ctx))).toBe(true);
  });
});

describe("which fund is bought in another currency than its index's (fundOf, F-65)", () => {
  const record = (over: Partial<FundRecord>): FundRecord =>
    ({
      id: "x",
      names: { he: [], en: ["X"] },
      identifiers: {},
      domicile: "IE",
      currency: "EUR",
      exposure_id: "index-sp500",
      distribution_policy: "accumulating",
      legal_form: "",
      tax_status: { il_fund_tax_track: null },
      fees: { fixed_management: { value: 0.07, unit: "pct_per_year" } },
      ...over,
    }) as unknown as FundRecord;

  it("one bought abroad in euros on a dollar index that keeps the dollar moves with the dollar", () => {
    expect(fundOf(record({}), "foreign-fund", { foreignCurrency: "USD" }).fund.indexCurrency).toEqual({ code: "USD", moves: "index", line: "known" });
  });

  it("a hedged euro class on a dollar index moves with the euro, its tax index still open between the two (TXF-63)", () => {
    expect(fundOf(record({ hedged: true }), "foreign-fund", { foreignCurrency: "USD" }).fund.indexCurrency).toEqual({ code: "USD", moves: "line", line: "known" });
  });

  it("a typed one bought abroad on an exchange not said, its index's currency standing in, may be bought in another (TXF OQ34)", () => {
    const typed = record({ currency: "USD", exchange: "unknown" });
    expect(fundOf(typed, "foreign-fund", { foreignCurrency: "USD", typed: true }).fund.indexCurrency).toEqual({ code: "USD", moves: "index", line: "not-said" });
    expect(fundOf({ ...typed, hedged: true }, "foreign-fund", { foreignCurrency: "USD", typed: true }).fund.indexCurrency).toEqual({ code: "USD", moves: "line", line: "not-said" });
    expect(fundOf(typed, "foreign-fund", { typed: true }).fund.indexCurrency).toBeUndefined();
    // the same record read in euros is one line it could be on, in another currency than its index's
    expect(fundOf({ ...typed, currency: "EUR" }, "foreign-fund", { foreignCurrency: "USD", typed: true }).fund.indexCurrency).toEqual({ code: "USD", moves: "index", line: "candidate" });
  });

  it("one in the index's currency, and one on an index in shekels, are not bought in another currency than their index's", () => {
    expect(fundOf(record({ currency: "USD" }), "foreign-fund", { foreignCurrency: "USD" }).fund.indexCurrency).toBeUndefined();
    expect(fundOf(record({}), "foreign-fund", {}).fund.indexCurrency).toBeUndefined();
  });
});
