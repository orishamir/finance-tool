// F-12, F-13 and F-84: tariff amounts set in a foreign currency, and the conversion lines of a monthly purchase.
// Expected figures: tests/golden/expected_fx_lines.py, from the formulas alone, with no return, fund cost or inflation.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseCurrency, type Currency } from "@finance-tool/schema";
import { crossRate, feeLines, fxFee, providerWorkbench, runSecurities, withoutFeeLine, type NotComparableProvider, type SecuritiesInput, type WorkbenchInput } from "../src/index.ts";
import { buildTariff } from "../src/providers/workbench.ts";
import { context } from "./golden/harness.ts";

const ctx = context();
const read = (p: string) => JSON.parse(readFileSync(new URL(`../../../data/fees/${p}.json`, import.meta.url), "utf8"));
const psagot = read("psagot@2026-10-23");

// F-84 on the example day of method.md: 3.4939 shekels and 1.1193 dollars per one euro.
const perEur = { ILS: 3.4939, USD: 1.1193 };
/** A currency's code from its parser, as a fixture states one. */
const code = (c: string): Currency => {
  const r = parseCurrency(c);
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
const fx = { USD: crossRate(perEur, code("USD"))!, EUR: crossRate(perEur, code("EUR"))! };
const EUROPE = "מניות ו-ETF הנסחרות בבורסות אירופה";

const plain = (tariff: SecuritiesInput["tariff"], goal: Partial<SecuritiesInput["goal"]> = {}): SecuritiesInput => ({
  goal: { amountNow: 0, monthly: 400, months: 12, ...goal },
  market: { grossReturn: 0, inflation: 0, returnIn: "instrument", fxChange: 0 },
  fund: { kind: "foreign-fund", drag: {} },
  tariff: { currency: { code: "USD", startRate: fx.USD }, ...tariff },
  profile: {},
});
const workbench = (over: Partial<WorkbenchInput> & Pick<WorkbenchInput, "providers">): WorkbenchInput => ({
  goal: { amountNow: 0, monthly: 400, months: 12 },
  market: { grossReturn: 0, inflation: 0, returnIn: "instrument", fxChange: 0 },
  fund: { kind: "foreign-fund", drag: {} },
  profile: {},
  instrumentClass: "foreign_securities",
  currency: { code: "USD", startRate: fx.USD },
  fx,
  theta: 0.005,
  ...over,
});
/** The tariff with no conversion line read: a run in shekels. */
const tradeTariffOf = (snapshot: unknown, band: string) => {
  const { currency: _, ...input } = workbench({ providers: [] });
  return buildTariff(input, { snapshot, level: "list", band }, snapshot as Parameters<typeof buildTariff>[2]);
};

describe("a minimum in euros (F-12, F-84)", () => {
  it("is converted at the run's euro rate, as dollars and pounds are", () => {
    const { tariff } = tradeTariffOf(psagot, EUROPE);
    expect(tariff.buy).toMatchObject({ rate: 0.0015 });
    expect(tariff.buy!.min).toBeCloseTo(52.4085, 6);
    expect(tariff.sell!.min).toBeCloseTo(52.4085, 6);
  });

  it("twelve orders of 400 NIS and the sale pay the minimum", () => {
    const { tariff } = tradeTariffOf(psagot, EUROPE);
    const r = runSecurities(plain({ buy: tariff.buy!, sell: tariff.sell! }), ctx);
    expect(r.fees.trade).toBeCloseTo(681.3105, 4);
  });

  it("with no euro rate in the run the house is not comparable, and says so", () => {
    const out = providerWorkbench(workbench({ fx: { USD: fx.USD }, providers: [{ snapshot: psagot, level: "list", band: EUROPE }] }), ctx);
    const row = out.rows[0] as NotComparableProvider;
    expect(row.kind).toBe("not-comparable");
    expect(row.reason.code).toBe("needs-fx-rate");
  });
});

describe("a recurring plan's conversion on a monthly purchase (F-13, D41)", () => {
  const israel = read("interactive-israel@2026-10-25");
  const EUROPE_II = "מניות ותעודות סל הנסחרות באירופה";
  const built = buildTariff(workbench({ providers: [] }), { snapshot: israel, level: "list", band: EUROPE_II }, israel);
  const line = { rate: 0.00002, min: 10 };
  const lump = { amountNow: 6000 };

  it("reads the band from the tariff: the regular line stays regular, the plan's line prices nothing", () => {
    expect(built.tariff.fx).toEqual(line);
    expect(built.tariff.fxStanding).toBe(0);
    expect(built.linesUsed).toEqual(expect.arrayContaining(["interactive-israel-fx-ils", "interactive-israel-fx-recurring-plan"]));
    expect(built.lineSources.find((s) => s.lineId === "interactive-israel-fx-recurring-plan")?.url).toContain("inter-il.com");
  });

  it("the lump sum and the sale pay the line, the twelve monthly purchases nothing", () => {
    expect(runSecurities(plain({ fx: line, fxStanding: 0 }, lump), ctx).fees.fx).toBeCloseTo(20, 8);
  });

  it("without a plan every conversion pays the line: 120 NIS more in the year", () => {
    expect(runSecurities(plain({ fx: line }, lump), ctx).fees.fx).toBeCloseTo(140, 8);
  });

  it("a tariff with no plan line has no such price", () => {
    const hapoalim = read("hapoalim@2026-10-31");
    expect(buildTariff({ ...workbench({ providers: [] }), channel: "direct" }, { snapshot: hapoalim, level: "list" }, hapoalim).tariff.fxStanding).toBeUndefined();
  });

  it("removing the conversion line removes the recurring plan's conversion too", () => {
    const plan = { run: "runSecurities", input: plain({ fx: { rate: 0.001, min: 10 }, fxStanding: 0.0005 }) } as const;
    const gone = withoutFeeLine(plan, "fx");
    expect(gone.run === "runSecurities" && gone.input.tariff.fxStanding).toBeUndefined();
  });
});

describe("a conversion priced per dollar, on the line for the fund's currency (F-13)", () => {
  const tariffFor = (code: string) => {
    const input = workbench({ currency: { code, startRate: fx.USD }, providers: [] });
    return buildTariff(input, { snapshot: psagot, level: "list", band: EUROPE }, psagot);
  };

  it("a dollar fund reads the line printed for the dollar, as shekels a dollar", () => {
    const t = tariffFor("USD");
    expect(t.tariff.fx).toEqual({ rate: 0, perCurrencyUnit: 0.015 });
    expect(t.linesUsed).toContain("psagot-fx-conversion-usd");
    expect(t.linesUsed).not.toContain("psagot-fx-conversion-other");
    expect(fxFee(t.tariff.fx, 400, { fxRate: fx.USD })).toBeCloseTo(1.92215, 5);
  });

  it("a fund in another currency reads the line with no currency, a percentage", () => {
    const t = tariffFor("EUR");
    expect(t.tariff.fx).toBe(0.005);
    expect(t.linesUsed).toContain("psagot-fx-conversion-other");
  });

  it("twelve orders of 400 NIS and the sale, conversion and commission together", () => {
    const { tariff } = tariffFor("USD");
    const r = runSecurities(plain({ buy: tariff.buy!, sell: tariff.sell!, fx: tariff.fx! }), ctx);
    expect(r.fees.fx).toBeCloseTo(42.746808, 5);
    expect(r.fees.trade).toBeCloseTo(681.3105, 4);
    expect(r.nominal).toBeCloseTo(4075.942692, 4);
  });

  it("is a fee line of its own, and removing it takes the whole price away", () => {
    const { tariff } = tariffFor("USD");
    const plan = { run: "runSecurities", input: plain({ buy: tariff.buy!, sell: tariff.sell!, fx: tariff.fx! }) } as const;
    expect(feeLines(plan)).toContain("fx");
    const without = withoutFeeLine(plan, "fx");
    expect(without.run === "runSecurities" && without.input.tariff.fx).toBeUndefined();
  });

  it("a per-dollar price on a fund in another currency is the record's error, not a silent figure", () => {
    const snapshot = { ...psagot, lines: psagot.lines.map((l: { id: string; conversion_currency?: string }) => { if (l.id !== "psagot-fx-conversion-usd") return l; const { conversion_currency: _, ...rest } = l; return rest; }).filter((l: { id: string }) => l.id !== "psagot-fx-conversion-other") };
    expect(() => buildTariff(workbench({ currency: { code: "EUR", startRate: fx.EUR }, providers: [] }), { snapshot, level: "list", band: EUROPE }, snapshot)).toThrow(/per dollar/);
  });
});

describe("a spread the price list limits (F-13, D56, D65)", () => {
  // the three houses whose price lists print a ceiling on the spread; the line's fee and spread are as each record holds them
  const fxLine = (name: string) => (read(name).lines as { id: string; base: string; level: string }[]).find((l) => l.base === "fx" && l.level === "list")!;
  // only the record's conversion lines: the trade lines need a band the test does not name
  const fxOnly = (name: string) => { const r = read(name); return { ...r, lines: r.lines.filter((l: { base: string }) => l.base === "fx") }; };
  const buildOf = (name: string) => buildTariff(workbench({ providers: [], channel: "direct" }), { snapshot: fxOnly(name), level: "list" }, fxOnly(name));
  const tariffOf = (name: string) => buildOf(name).tariff;
  it("is priced at its ceiling, beside the conversion fee, in a field of its own", () => {
    expect(tariffOf("altshuler-trade@2026-11-05")).toMatchObject({ fx: 0, fxSpread: expect.closeTo(0.007, 10) }); // no fee, "עד 0.7%"
    expect(tariffOf("meitav-trade@2026-11-04")).toMatchObject({ fx: expect.closeTo(0.0013, 10), fxSpread: expect.closeTo(0.008, 10) }); // 0.13% and "עד 0.8%"
    expect(tariffOf("ibi@2026-11-04")).toMatchObject({ fx: 0, fxSpread: expect.closeTo(0.007, 10) }); // "וללא עמלה", "עד 0.7%"
    // 2026-11-08: the account agreement's annex, 0.7% under USD 15,000 and 0.5% above; one spread, so the higher for every conversion
    expect(tariffOf("ibi@2026-11-08")).toMatchObject({ fx: 0, fxSpread: expect.closeTo(0.007, 10) });
  });
  it("a spread with no ceiling is not priced: the fee alone", () => {
    expect(tariffOf("leumi@2026-11-04").fx).toBeCloseTo(0.0016, 10);
    expect(tariffOf("leumi@2026-11-04").fxSpread).toBeUndefined();
    expect(fxLine("leumi@2026-11-04")).toMatchObject({ spread: { value: null } });
  });
  // finance review 2, should-fix 6: the spread is charged on every conversion, beside whichever conversion price applies
  it("is charged on each conversion beside the fee: a lump sum, a monthly order, a recurring plan's free conversion and the sale", () => {
    const at = (tariff: SecuritiesInput["tariff"]) => runSecurities(plain(tariff, { amountNow: 1_000 }), ctx);
    // 1,000 now and 400 a month for 12 months, at no return: every conversion pays 0.13% and 0.8% of its amount
    const merged = at({ fx: 0.0093 });
    const apart = at({ fx: 0.0013, fxSpread: 0.008 });
    expect(apart.fees.fx).toBeCloseTo(merged.fees.fx, 9);
    expect(apart.nominal).toBeCloseTo(merged.nominal, 9);
    // a recurring plan that converts free still pays the spread on its monthly orders
    const plan = at({ fx: 0.0013, fxStanding: 0, fxSpread: 0.008 });
    const planNoSpread = at({ fx: 0.0013, fxStanding: 0 });
    expect(plan.fees.fx - planNoSpread.fees.fx).toBeGreaterThan(0.008 * 12 * 400 * 0.99);
  });
  it("stays beside a conversion price set over the house's list, and goes with the line when the line is removed", () => {
    const meitav = fxOnly("meitav-trade@2026-11-04");
    const typed = buildTariff(workbench({ providers: [], channel: "direct" }), { snapshot: meitav, level: "entered", entered: { fx: 0.001, fxSpread: 0.008 } }, meitav).tariff;
    expect(typed).toMatchObject({ fx: 0.001, fxSpread: 0.008 });
    const input = plain({ fx: 0.0013, fxSpread: 0.008 });
    expect(feeLines({ run: "runSecurities", input: plain({ fx: 0, fxSpread: 0.007 }) })).toContain("fx");
    const removed = withoutFeeLine({ run: "runSecurities", input }, "fx");
    expect(removed.run === "runSecurities" && removed.input.tariff.fxSpread).toBeFalsy();
  });
  it("is listed among the values the row rests on", () => {
    const build = buildOf("meitav-trade@2026-11-04");
    expect(build.linesUsed).toContain("meitav-trade-fx-conversion");
    expect(build.strengths.filter((s) => s === "institution").length).toBeGreaterThanOrEqual(2);
  });
});

describe("F-13 with F-116: a price per dollar takes no share off", () => {
  it("a step that takes a share off a conversion priced per dollar is refused, as no deal can hold one", () => {
    // planted: Psagot's dollar line with a step half off up to USD 100, which no record prints
    const line = psagot.lines.find((l: { id: string }) => l.id === "psagot-fx-conversion-usd");
    const src = { url: "x", title: "x", checked: "2026-11-25", quote: "x" };
    const off = { ...line, size_tiers: [{ up_to: { ...line.rate, value: 100, unit: "usd" }, on: "fee", discount_pct: { ...line.rate, value: 50, unit: "pct" }, source: src }, { up_to: null, on: "fee", exempt: true, source: src }] };
    const snapshot = { ...psagot, lines: psagot.lines.map((l: { id: string }) => (l.id === line.id ? off : l)) };
    const [row] = providerWorkbench(workbench({ providers: [{ snapshot, level: "list", band: EUROPE }] }), ctx).rows;
    expect((row as NotComparableProvider).reason).toMatchObject({ code: "record-error", detail: expect.stringMatching(/share off a conversion priced per dollar/) });
  });
});
