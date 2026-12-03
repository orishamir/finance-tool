// F-102 (D64): a bank's current account, counted on its row. F-103 (D67): a charge for each
// corporate event abroad, priced on each dividend of a fund bought abroad that pays dividends. The snapshots are copies of real records with
// the value under test set here, so the test does not move when a record is refreshed.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { corporateEventFee, countsCurrentAccount, currentAccountFee, providerWorkbench, runSecurities, withoutFeeLine, type ComparedProvider, type GainTax, type ProviderInput, type SecuritiesInput, type WorkbenchInput } from "../src/index.ts";
import { context, loadRules } from "./golden/harness.ts";

const ctx = context(loadRules());
const read = (p: string) => JSON.parse(readFileSync(new URL(`../../../data/${p}`, import.meta.url), "utf8"));
const source = { url: "https://example.org/tariff.pdf", title: "תעריפון", publisher: "Test bank", strength: "institution" as const };
const vo = (value: number, unit: string) => ({ value, unit, source, checked: "2026-11-06", effective_from: null, effective_to: null, update_rule: "provider-set", state: "sourced" });
const leumi = { ...read("fees/leumi@2026-11-04.json"), current_account: { monthly_minimum: vo(5.5, "nis_per_month") } };
// the indices page reads a conversion between two foreign currencies apart (site lib/invest `scoped`); so does this test
const oneZeroRecord = read("fees/one-zero@2026-11-04.json");
// and without its own corporate-event line (D67), so the test sets the line it measures
const oneZero = { ...oneZeroRecord, lines: oneZeroRecord.lines.filter((l: { id: string; base: string }) => !l.id.endsWith("fx-to-fx") && l.base !== "corporate_event") };
const eventLine = { id: "one-zero-test-corporate-event", base: "corporate_event", applies_to: ["foreign_securities"], level: "list", rate: vo(50, "usd_per_event"), min: null, max: null, period: null, channel: null, band: null, statement_code: null, names: { tariff: ["הוצאות קסטודיאן בחו\"ל"] } };
const oneZeroEvents = { ...oneZero, lines: [...oneZero.lines.filter((l: { base: string }) => l.base !== "corporate_event"), eventLine] };

const compared = (input: WorkbenchInput): ComparedProvider => {
  const row = providerWorkbench(input, ctx).rows[0]!;
  if (row.kind !== "compared") throw new Error(`${row.id} was not compared: ${JSON.stringify(row.reason)}`);
  return row;
};
const israeli = (p: ProviderInput): WorkbenchInput => ({
  goal: { amountNow: 10_000, monthly: 500, months: 120 },
  market: { grossReturn: 0.06, inflation: 0.02 },
  fund: { kind: "israeli-fund", drag: { management: 0.001 } },
  profile: {},
  behaviour: { ordersPerMonth: 1 },
  instrumentClass: "mutual_fund_units",
  channel: "direct",
  theta: 0.005,
  providers: [p],
});

describe("F-102 the current account at a bank (D64)", () => {
  it("charges the monthly minimum out of what is held, never more than is held", () => {
    expect(currentAccountFee(5.5, 1_000)).toBe(5.5);
    expect(currentAccountFee(5.5, 3)).toBe(3);
    expect(currentAccountFee(undefined, 1_000)).toBe(0);
    expect(currentAccountFee(5.5, -1)).toBe(0);
  });

  it("counts every bank with a current account, and no house without one", () => {
    expect(countsCurrentAccount(leumi)).toBe(true);
    expect(countsCurrentAccount({ current_account: undefined })).toBe(false);
  });

  it("a counted current account is a line of its own: 120 monthly minimums paid, and the row's cost grows by about them and their growth", () => {
    const without = compared(israeli({ snapshot: leumi, level: "list" }));
    const counted = compared(israeli({ snapshot: leumi, level: "list", currentAccount: true }));
    expect(without.run.fees.account).toBe(0);
    expect(counted.run.fees.account).toBeCloseTo(120 * 5.5, 6);
    expect(counted.byType.map((t) => t.line)).toContain("account");
    expect(without.byType.map((t) => t.line)).not.toContain("account");
    // the row's cost grows by exactly what the account takes from what is left in today's money (its figure on a growing fund is pinned by
    // the golden run below, "grown_account"; lens review S8)
    const extra = counted.horizonCost.value as number;
    const base = without.horizonCost.value as number;
    expect(extra - base).toBeCloseTo(without.run.real - counted.run.real, 6);
    expect(extra - base).toBeGreaterThan(0);
    expect(counted.lineSources.some((s) => s.lineId === "current-account")).toBe(true);
  });

  it("is not a fee the sale gain is reduced by (TXS-06): the exit tax does not fall when it is counted", () => {
    const without = compared(israeli({ snapshot: leumi, level: "list" }));
    const counted = compared(israeli({ snapshot: leumi, level: "list", currentAccount: true }));
    // units removed lower the gain a little, so the tax falls by no more than 25% of the gain those units would have made
    const fall = without.run.taxAtExit - counted.run.taxAtExit;
    expect(fall).toBeGreaterThanOrEqual(0);
    expect(fall).toBeLessThan(0.25 * (counted.run.fees.account * 0.6));
  });
});

describe("F-102 with BANK-35: the payment-account cap from 1.7.2027 is flagged, not applied", () => {
  // the run date is 2026-10-23, so month 1 starts that day and 1.7.2027 falls in month 9
  it("flags the month the cap starts where a counted minimum is above the cap for two actions a month, and keeps the figure", () => {
    const counted = compared(israeli({ snapshot: leumi, level: "list", currentAccount: true }));
    expect(counted.run.flags).toContainEqual({ code: "BANK-35", month: 9, account: { charge: "current_account" } });
    expect(counted.run.fees.account).toBeCloseTo(120 * 5.5, 6);
  });
  it("does not flag a minimum at or under the cap, an account not counted, or a plan that ends before the cap", () => {
    const yahavLike = { ...leumi, current_account: { monthly_minimum: vo(4, "nis_per_month") } };
    expect(compared(israeli({ snapshot: yahavLike, level: "list", currentAccount: true })).run.flags.map((f) => f.code)).not.toContain("BANK-35");
    expect(compared(israeli({ snapshot: leumi, level: "list" })).run.flags.map((f) => f.code)).not.toContain("BANK-35");
    const short = { ...israeli({ snapshot: leumi, level: "list", currentAccount: true }), goal: { amountNow: 10_000, monthly: 500, months: 6 } };
    expect(compared(short).run.flags.map((f) => f.code)).not.toContain("BANK-35");
  });
  it("lists BANK-35 among the run's rules only where it flags (lens review M1): a minimum under the cap, or none, cites nothing", () => {
    const yahavLike = { ...leumi, current_account: { monthly_minimum: vo(4, "nis_per_month") } };
    const zero = { ...leumi, current_account: { monthly_minimum: vo(0, "nis_per_month") } };
    const ids = (input: WorkbenchInput) => compared(input).run.rules.map((r) => r.id);
    expect(ids(israeli({ snapshot: leumi, level: "list", currentAccount: true }))).toContain("BANK-35");
    expect(ids(israeli({ snapshot: yahavLike, level: "list", currentAccount: true }))).not.toContain("BANK-35");
    expect(ids(israeli({ snapshot: zero, level: "list", currentAccount: true }))).not.toContain("BANK-35");
    expect(ids(israeli({ snapshot: leumi, level: "list" }))).not.toContain("BANK-35");
  });
});

describe("F-103 a charge for each corporate event abroad (D67)", () => {
  it("is the amount at the month's rate, never more than is held", () => {
    expect(corporateEventFee({ amount: 50, in: "instrument" }, 3.7, 10_000)).toBeCloseTo(185, 9);
    expect(corporateEventFee({ amount: 50, in: "instrument" }, 3.7, 100)).toBe(100);
    expect(corporateEventFee(undefined, 3.7, 10_000)).toBe(0);
  });

  it("a sum in shekels is charged as it is, whatever the month's rate", () => {
    expect(corporateEventFee({ amount: 185, in: "nis" }, 4.4, 10_000)).toBeCloseTo(185, 9);
  });

  const abroad = (distribution: { yield: number; perYear: number } | undefined): WorkbenchInput => ({
    goal: { amountNow: 50_000, monthly: 0, months: 60 },
    market: { grossReturn: 0.06, inflation: 0.02, returnIn: "instrument", fxChange: 0 },
    fund: { kind: "foreign-fund", drag: { management: 0.0003 }, domicile: "us", w8ben: true, ...(distribution ? { distribution } : {}) },
    profile: {},
    instrumentClass: "foreign_securities",
    channel: "direct",
    currency: { code: "USD", startRate: 3.7 },
    fx: { USD: 3.7 },
    theta: 0.005,
    providers: [{ snapshot: oneZeroEvents, level: "list" }],
  });

  it("charges 50 dollars on each dividend of a fund bought abroad: four a year for five years at a steady dollar", () => {
    const paying = compared(abroad({ yield: 0.015, perYear: 4 }));
    const plain = compared({ ...abroad({ yield: 0.015, perYear: 4 }), providers: [{ snapshot: oneZero, level: "list" }] });
    expect(paying.run.fees.custody - plain.run.fees.custody).toBeCloseTo(20 * 50 * 3.7, 6);
    expect(paying.linesUsed).toContain("one-zero-test-corporate-event");
    expect(paying.byType.map((t) => t.line)).toContain("custody");
    // exactly what the charges take from what is left in today's money (pinned on a growing fund by the golden run "grown_events"; lens review S8)
    expect((paying.horizonCost.value as number) - (plain.horizonCost.value as number)).toBeCloseTo(plain.run.real - paying.run.real, 6);
  });

  it("the record's own line is the one measured: 50 dollars for each event, on funds bought abroad", () => {
    const own = oneZeroRecord.lines.filter((l: { base: string }) => l.base === "corporate_event");
    expect(own.map((l: { id: string; rate: { value: number; unit: string }; applies_to: string[] }) => [l.id, l.rate.value, l.rate.unit, l.applies_to])).toEqual([["one-zero-custodian-corporate-event", 50, "usd_per_event", ["foreign_securities"]]]);
  });

  it("leaves an accumulating fund at its price, and a fund in Tel Aviv too", () => {
    const acc = compared(abroad(undefined));
    const accPlain = compared({ ...abroad(undefined), providers: [{ snapshot: oneZero, level: "list" }] });
    expect(acc.run.fees.custody).toBe(accPlain.run.fees.custody);
    expect(acc.linesUsed).not.toContain("one-zero-test-corporate-event");
    const tlv = compared(israeli({ snapshot: oneZeroEvents, level: "list" }));
    const tlvPlain = compared(israeli({ snapshot: oneZero, level: "list" }));
    expect(tlv.horizonCost.value).toBe(tlvPlain.horizonCost.value);
  });

  it("leaves a foreign fund listed in Tel Aviv at its price, though it is quoted in dollars and pays dividends (D67)", () => {
    // the one case where the run has a currency: only the line's own class keeps F-103 off
    const listed = (snapshot: unknown): WorkbenchInput => ({ ...abroad({ yield: 0.015, perYear: 4 }), instrumentClass: "tase_foreign_fund_units", providers: [{ snapshot, level: "list" }] as WorkbenchInput["providers"] });
    const tlv = compared(listed(oneZeroEvents));
    const tlvPlain = compared(listed(oneZero));
    expect(tlv.linesUsed).not.toContain("one-zero-test-corporate-event");
    expect(tlv.run.fees.custody).toBe(tlvPlain.run.fees.custody);
    expect(tlv.horizonCost.value).toBe(tlvPlain.horizonCost.value);
  });
});

/** Printed by tests/golden/expected_d64_d67.py, from docs/method.md alone, at no return, inflation, fund cost or exchange-rate change. */
const EXPECTED = {
  account_all_along: { account: 132.0, custody: 198.3403654080676, left: 21518.129954977325, trade: 151.52967961461155 },
  account_exempt_12: { account: 66.0, custody: 198.94839617249312, left: 21583.45653224366, trade: 151.59507158384713 },
  account_runs_out: { account: 20.0, custody: 0.0, left: 0.0, trade: 0.0 },
  dividends_24: { custody: 1480.0, fx: 392.7085267985702, left: 96161.55487248652, taxDuring: 1965.7366007149062 },
  dividends_run_out: { custody: 398.3938375, fx: 0.0, left: 0.0, taxDuring: 1.6061625000000002 },
  grown_account: { account: 660.0, nominal: 96154.9611210037, real: 78880.55888017702, taxAtExit: 4946.907618218536 },
  grown_events: { custody: 5342.63488697252, nominal: 56448.13041299854, real: 51126.810872349866, taxAtExit: 2783.761004877726, taxDuring: 1031.0821939146194 },
  grown_no_account: { account: 0.0, nominal: 96946.86656129015, real: 79530.1971617779, taxAtExit: 5014.093913469089 },
  grown_no_events: { custody: 1705.6400918414527, nominal: 60395.672265245084, real: 54702.22115102262, taxAtExit: 2980.5958241408316, taxDuring: 1067.0253937075088 },
};

describe("golden figures of F-102 and F-103 (finance review 2, should-fix 10)", () => {
  const LIST = { rate: 0.001, min: 5 };
  const CUSTODY = { rate: 0.0015, everyMonths: 3 };
  const israeliRun = (tariff: SecuritiesInput["tariff"], goal: SecuritiesInput["goal"]) =>
    runSecurities({ goal, market: { grossReturn: 0, inflation: 0 }, fund: { kind: "israeli-fund", drag: {} }, tariff, profile: {} }, ctx);
  const plan24 = { amountNow: 10_000, monthly: 500, months: 24 };

  it("a current account paid each month after custody, at 5.50 all along", () => {
    const r = israeliRun({ buy: LIST, sell: LIST, custody: CUSTODY, currentAccount: 5.5 }, plan24);
    const e = EXPECTED.account_all_along;
    expect(r.fees.account).toBeCloseTo(e.account, 6);
    expect(r.fees.custody).toBeCloseTo(e.custody, 6);
    expect(r.fees.trade).toBeCloseTo(e.trade, 6);
    expect(r.nominal).toBeCloseTo(e.left, 6);
    expect(r.taxAtExit).toBe(0);
    expect(r.formulas).toContain("F-102");
  });

  it("a group exempt for 12 months pays nothing for them, then the ordinary minimum (F-101)", () => {
    const r = israeliRun({ buy: LIST, sell: LIST, custody: CUSTODY, currentAccount: 0, until: { months: 12, then: { buy: LIST, sell: LIST, custody: CUSTODY, currentAccount: 5.5 } } }, plan24);
    const e = EXPECTED.account_exempt_12;
    expect(r.fees.account).toBeCloseTo(e.account, 6);
    expect(r.fees.custody).toBeCloseTo(e.custody, 6);
    expect(r.fees.trade).toBeCloseTo(e.trade, 6);
    expect(r.nominal).toBeCloseTo(e.left, 6);
  });

  it("never more than is held: 20 held pays 5.50, 5.50, 5.50, then 3.50 and nothing", () => {
    const r = israeliRun({ currentAccount: 5.5 }, { amountNow: 20, monthly: 0, months: 6 });
    expect(r.fees.account).toBeCloseTo(EXPECTED.account_runs_out.account, 9);
    expect(r.nominal).toBeCloseTo(EXPECTED.account_runs_out.left, 9);
  });

  const abroadRun = (amountNow: number, months: number, fx: number) =>
    runSecurities(
      {
        goal: { amountNow, monthly: 0, months },
        market: { grossReturn: 0, inflation: 0, returnIn: "instrument", fxChange: 0 },
        fund: { kind: "foreign-fund", drag: {}, domicile: "ireland", distribution: { yield: 0.04, perYear: 4 } },
        tariff: { currency: { code: "USD", startRate: 3.7 }, fx, perDividend: { amount: 50, in: "instrument" } },
        profile: {},
      },
      ctx,
    );

  it("50 dollars on each of eight dividends, after the dividend is taxed and reinvested", () => {
    const r = abroadRun(100_000, 24, 0.002);
    const e = EXPECTED.dividends_24;
    expect(r.fees.custody).toBeCloseTo(e.custody, 6);
    expect(r.fees.fx).toBeCloseTo(e.fx, 6);
    expect(r.taxDuring).toBeCloseTo(e.taxDuring, 6);
    expect(r.nominal).toBeCloseTo(e.left, 6);
    expect(r.formulas).toContain("F-103");
  });

  it("on a growing fund: the current account's 5.50 a month for ten years, out of what is left and its tax (lens review S8)", () => {
    const grown = (a?: number) =>
      runSecurities({ goal: { amountNow: 10_000, monthly: 500, months: 120 }, market: { grossReturn: 0.06, inflation: 0.02 }, fund: { kind: "israeli-fund", drag: { management: 0.001 } }, tariff: { buy: LIST, sell: LIST, custody: CUSTODY, ...(a ? { currentAccount: a } : {}) }, profile: {} }, ctx);
    for (const [r, e] of [[grown(5.5), EXPECTED.grown_account], [grown(), EXPECTED.grown_no_account]] as const) {
      expect(r.fees.account).toBeCloseTo(e.account, 6);
      expect(r.nominal).toBeCloseTo(e.nominal, 6);
      expect(r.real).toBeCloseTo(e.real, 6);
      expect(r.taxAtExit).toBeCloseTo(e.taxAtExit, 6);
    }
  });

  it("on a growing fund: 50 dollars on each of twenty dividends, out of what is left and its tax (lens review S8)", () => {
    const grown = (perDividend?: number) =>
      runSecurities(
        {
          goal: { amountNow: 50_000, monthly: 0, months: 60 },
          market: { grossReturn: 0.06, inflation: 0.02, returnIn: "instrument", fxChange: 0 },
          fund: { kind: "foreign-fund", drag: { management: 0.0003 }, domicile: "ireland", distribution: { yield: 0.015, perYear: 4 } },
          tariff: { currency: { code: "USD", startRate: 3.7 }, fx: 0.002, custody: CUSTODY, ...(perDividend ? { perDividend: { amount: perDividend, in: "instrument" as const } } : {}) },
          profile: {},
        },
        ctx,
      );
    for (const [r, e] of [[grown(50), EXPECTED.grown_events], [grown(), EXPECTED.grown_no_events]] as const) {
      expect(r.fees.custody).toBeCloseTo(e.custody, 6);
      expect(r.nominal).toBeCloseTo(e.nominal, 6);
      expect(r.real).toBeCloseTo(e.real, 6);
      expect(r.taxDuring).toBeCloseTo(e.taxDuring, 6);
      expect(r.taxAtExit).toBeCloseTo(e.taxAtExit, 6);
    }
  });

  it("never more than is held: 400 held pays 185, 185 and what is left", () => {
    const r = abroadRun(400, 12, 0);
    expect(r.fees.custody).toBeCloseTo(EXPECTED.dividends_run_out.custody, 9);
    expect(r.nominal).toBeCloseTo(EXPECTED.dividends_run_out.left, 9);
  });
});

describe("flags and records of F-102 and F-103 (finance review 2)", () => {
  const israeliRun = (tariff: SecuritiesInput["tariff"], months: number) =>
    runSecurities({ goal: { amountNow: 10_000, monthly: 500, months }, market: { grossReturn: 0.05, inflation: 0.02 }, fund: { kind: "israeli-fund", drag: {} }, tariff, profile: {} }, ctx);

  it("BANK-35 sits on the first month from the cap's start that charges above it: an exempt stretch charges nothing", () => {
    // the run date is 2026-10-23: 1.7.2027 is month 9; a group exempt for 48 months first charges in month 49
    const exempt = israeliRun({ currentAccount: 0, until: { months: 48, then: { currentAccount: 5.5 } } }, 120);
    expect(exempt.flags.filter((f) => f.code === "BANK-35")).toEqual([{ code: "BANK-35", month: 49, account: { charge: "current_account" } }]);
    // exempt for the whole plan: no flag
    expect(israeliRun({ currentAccount: 0, until: { months: 48, then: { currentAccount: 5.5 } } }, 48).flags.map((f) => f.code)).not.toContain("BANK-35");
    expect(israeliRun({ currentAccount: 5.5 }, 120).flags).toContainEqual({ code: "BANK-35", month: 9, account: { charge: "current_account" } });
  });

  it("names F-102 and F-103 among the run's formulas only where they charge", () => {
    expect(israeliRun({ currentAccount: 5.5 }, 24).formulas).toContain("F-102");
    expect(israeliRun({ currentAccount: 0 }, 24).formulas).not.toContain("F-102");
    expect(israeliRun({}, 24).formulas).not.toContain("F-103");
  });

  it("flags G-32 on the first charge per dividend in the exit tax year (TXS-06 unsettled), not before it, and only where taking the year's charges off the gain would lower the tax by P-01 of what is left", () => {
    const run = (months: number, amountNow = 20_000) =>
      runSecurities(
        {
          goal: { amountNow, monthly: 0, months, firstMonth: 1 },
          market: { grossReturn: 0.06, inflation: 0.02, returnIn: "instrument", fxChange: 0 },
          fund: { kind: "foreign-fund", drag: {}, domicile: "ireland", distribution: { yield: 0.02, perYear: 4 } },
          tariff: { currency: { code: "USD", startRate: 3.7 }, fx: 0, perDividend: { amount: 50, in: "instrument" as const } },
          // an income whose tax uses every credit point every resident has, so no G-23 bound stands beside G-32's (method §13)
          profile: { annualIncome: 144_000 },
        },
        ctx,
      );
    // the run starts in January: months 13 to 24 are the exit tax year of a 24-month plan, and its first dividend is month 15; four charges
    // of 185 NIS that year, whose 25% is 185 NIS, above P-01's 0.5% of about 20,000 NIS left
    expect(run(24).flags.filter((f) => f.code === "G-32")).toEqual([{ code: "G-32", month: 15, account: {} }]);
    // a plan that ends in month 14 sells before any dividend of its tax year
    expect(run(14).flags.map((f) => f.code)).not.toContain("G-32");
    // the same charges on 200,000 NIS are below P-01 of what is left: they change no choice, and raise nothing
    expect(run(24, 200_000).flags.map((f) => f.code)).not.toContain("G-32");
  });

  it("keeps the current account's sources for every stretch: the group's exemption and the ordinary minimum after it", () => {
    const exemptSource = { url: "https://example.org/annex.pdf", title: "נספח", page: 34 };
    const listUrl = leumi.current_account.monthly_minimum.source.url;
    const sourcesOf = (entered: WorkbenchInput["providers"][number]["entered"]) =>
      compared(israeli({ snapshot: leumi, level: "entered", currentAccount: true, entered })).lineSources.filter((x) => x.lineId === "current-account").map((x) => [x.level, x.url]);
    // the shape the site builds (own-account enteredOf copies the list's minimum into every stretch; lens review S4)
    expect(sourcesOf({ currentAccount: 0, currentAccountSource: exemptSource, until: { months: 48, then: { currentAccount: 5.5 } } })).toEqual([
      ["entered", exemptSource.url],
      ["list", listUrl],
    ]);
    // a stretch with nothing of its own
    expect(sourcesOf({ currentAccount: 0, currentAccountSource: exemptSource, until: { months: 48, then: {} } })).toEqual([
      ["entered", exemptSource.url],
      ["list", listUrl],
    ]);
    // an account built on a bank with no group: the list's minimum, copied, rests on the price list
    expect(sourcesOf({ currentAccount: 5.5 })).toEqual([["list", listUrl]]);
  });

  it("removing the current account takes it out of every stretch, and removing custody takes the charge per dividend with it", () => {
    const tariff: SecuritiesInput["tariff"] = { currentAccount: 0, until: { months: 48, then: { currentAccount: 5.5 } } };
    const plan = { run: "runSecurities" as const, input: { goal: { amountNow: 10_000, monthly: 500, months: 120 }, market: { grossReturn: 0.05, inflation: 0.02 }, fund: { kind: "israeli-fund" as const, drag: {} }, tariff, profile: {} } };
    const none = withoutFeeLine(plan, "account");
    expect(none.run === "runSecurities" ? [none.input.tariff.currentAccount, none.input.tariff.until?.then.currentAccount] : null).toEqual([undefined, undefined]);
    const abroad = { run: "runSecurities" as const, input: { ...plan.input, tariff: { custody: { rate: 0.001, everyMonths: 3 }, perDividend: { amount: 50, in: "instrument" as const }, currency: { code: "USD", startRate: 3.7 } } } };
    const gone = withoutFeeLine(abroad, "custody");
    expect(gone.run === "runSecurities" ? [gone.input.tariff.custody, gone.input.tariff.perDividend] : null).toEqual([undefined, undefined]);
  });
});

describe("F-103 at an average level follows custody (finance review 2, should-fix 7)", () => {
  it("is left out where an average replaces the custody line, and charged where custody is at the list", () => {
    const custody = oneZeroEvents.lines.find((l: { base: string; applies_to: string[] }) => l.base === "custody" && l.applies_to.includes("foreign_securities"));
    expect(custody).toBeDefined();
    // the record's line is 0% with no period; the test gives it a quarter, so an average can be charged on it
    const lines = oneZeroEvents.lines.map((l: { id: string }) => (l.id === custody.id ? { ...l, period: "quarter" } : l));
    const averaged = { ...oneZeroEvents, lines, averages: [{ line_id: custody.id, level: "regulator_average", band: null, rate: vo(0.025, "pct_of_balance_per_period") }] };
    const input = (snapshot: unknown, level: ProviderInput["level"]): WorkbenchInput => ({
      goal: { amountNow: 50_000, monthly: 0, months: 60 },
      market: { grossReturn: 0.06, inflation: 0.02, returnIn: "instrument", fxChange: 0 },
      fund: { kind: "foreign-fund", drag: { management: 0.0003 }, domicile: "us", w8ben: true, distribution: { yield: 0.015, perYear: 4 } },
      profile: {},
      instrumentClass: "foreign_securities",
      channel: "direct",
      currency: { code: "USD", startRate: 3.7 },
      fx: { USD: 3.7 },
      theta: 0.005,
      providers: [{ snapshot, level } as ProviderInput],
    });
    expect(compared(input(averaged, "list")).linesUsed).toContain("one-zero-test-corporate-event");
    const avg = compared(input(averaged, "regulator_average"));
    expect(avg.linesUsed).not.toContain("one-zero-test-corporate-event");
    expect(avg.run.fees.custody).toBeGreaterThan(0);
  });
});

describe("bounds on what is left that push the same way are tested together (method §13, P-01)", () => {
  // a foreign fund at a house that withholds and counts no commission (G-20) and charges per dividend (G-32): both say the run could leave more
  const run = (tieThreshold: number, gainTax: GainTax) =>
    runSecurities(
      {
        goal: { amountNow: 20_000, monthly: 0, months: 24, firstMonth: 1 },
        market: { grossReturn: 0.06, inflation: 0.02, returnIn: "instrument", fxChange: 0 },
        fund: { kind: "foreign-fund", drag: {}, domicile: "ireland", distribution: { yield: 0.02, perYear: 4 } },
        tariff: { currency: { code: "USD", startRate: 3.7 }, fx: 0, buy: { rate: 0.01, min: 0 }, sell: { rate: 0.01, min: 0 }, perDividend: { amount: 50, in: "instrument" as const } },
        profile: {},
        gainTax,
      },
      { ...ctx, tieThreshold },
    ).flags.map((f) => f.code);
  const self: GainTax = { by: "self" };
  const none: GainTax = { by: "withholder", counts: {} };
  it("G-32 below the threshold alone is raised where G-20's bound beside it brings the two to it", () => {
    // the highest threshold at which G-32 alone is raised, where the person's own computation counts every commission and leaves no G-20
    let lo = 0;
    let hi = 0.1;
    for (let k = 0; k < 40; k++) {
      const mid = (lo + hi) / 2;
      if (run(mid, self).includes("G-32")) lo = mid;
      else hi = mid;
    }
    const above = hi * 1.02;
    expect(run(above, self)).not.toContain("G-32");
    // at the same threshold, a house that counts no commission adds G-20's bound: together they reach it, and both are raised
    const both = run(above, none);
    expect(both).toContain("G-32");
    expect(both).toContain("G-20");
  });
});
