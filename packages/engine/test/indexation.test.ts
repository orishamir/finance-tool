// F-119: an amount s.120ב moves, in a later tax year (TXG-09, TXG-06). Frozen through 2027 at the 2026 figure, then grown by the CPI rise of
// each year before, the 2027 rise first; a year's rise is the run's inflation (A-02). Figures worked by hand in the comments.
import { describe, expect, it } from "vitest";
import { cpiLinkedAmount, freezeEnd, indexedAmount, yearlyMoveOf } from "../src/formulas/indexation.ts";
import { BlockedError, ruleBook } from "../src/resolver.ts";
import { acrossReadings, fallReadings, mergedFlags, mergedLabels, OpenReadingError, openReadingOf, openReadings, sameResult, stoppedOnQuestion } from "../src/open-readings.ts";
import { runProvident } from "../src/ledgers/provident.ts";
import { runPension } from "../src/ledgers/pension.ts";
import { runSecurities } from "../src/ledgers/securities.ts";
import { runDeposit } from "../src/ledgers/deposit.ts";
import { PROVIDENT_RESULT_FIELDS } from "../src/ledgers/provident.ts";
import { EMPLOYER_LINE_FIELDS, PENSION_RESULT_FIELDS } from "../src/ledgers/pension.ts";
import { RUN_RESULT_FIELDS, type Label, type Outcome, type ResultFields } from "../src/result.ts";
import { context } from "./golden/harness.ts";
import { s23, s23Hishtalmut } from "./rule-uses-runs.ts";

const ctx = context(); // run date 2026-10-23: grid year 1 is 2026

describe("F-119 the formula", () => {
  it("reads the freeze's last year from the figure's update rule", () => {
    expect(freezeEnd("frozen 2025-2027")).toBe(2027);
    expect(freezeEnd("fixed in law")).toBeNull();
    expect(freezeEnd(undefined)).toBeNull();
    expect(yearlyMoveOf("frozen 2025-2027")).toEqual({ kind: "frozen", frozenTo: 2027 });
    expect(yearlyMoveOf("cpi-linked 1 jan")).toEqual({ kind: "cpi-linked" });
    expect(yearlyMoveOf("average-wage-linked")).toBeNull();
    expect(yearlyMoveOf("fixed in law")).toBeNull();
  });
  it("keeps the amount through the freeze, then grows it by one year's rise for each year after 2027", () => {
    expect(indexedAmount(721_560, 2026, 2027, 2026, 0.02)).toBe(721_560);
    expect(indexedAmount(721_560, 2026, 2027, 2027, 0.02)).toBe(721_560);
    // 2028: the 2027 rise alone, 721,560 × 1.02 = 735,991.20; 2030: × 1.02³ = 765,725.24
    expect(indexedAmount(721_560, 2026, 2027, 2028, 0.02)).toBeCloseTo(735_991.2, 6);
    expect(indexedAmount(721_560, 2026, 2027, 2030, 0.02)).toBeCloseTo(765_725.244, 2);
    // a figure read after the freeze grows from its own year
    expect(indexedAmount(800_000, 2029, 2027, 2031, 0.03)).toBeCloseTo(800_000 * 1.03 ** 2, 6);
  });
});

describe("F-119 in the rule book", () => {
  it("serves the surtax threshold, a band's bound and a relief cap in a later tax year; rates and figures that are not frozen do not move", () => {
    const book = ruleBook(ctx, { inflation: 0.02 });
    expect(book.inYear(1).amount("TXG-09", "threshold")).toBe(721_560);
    expect(book.inYear(2).amount("TXG-09", "threshold")).toBe(721_560);
    expect(book.inYear(3).amount("TXG-09", "threshold")).toBeCloseTo(735_991.2, 6);
    expect(book.inYear(3).amount("TXG-10", "threshold")).toBeCloseTo(735_991.2, 6);
    expect(book.inYear(5).amount("TXP-02", "eligible_income_cap")).toBeCloseTo(116_400 * 1.02 ** 3, 6);
    expect(book.inYear(5).brackets("TXG-04", "brackets")[0]!.upTo).toBeCloseTo(84_120 * 1.02 ** 3, 6);
    expect(book.inYear(5).brackets("TXG-04", "brackets").at(-1)!.upTo).toBeNull();
    expect(book.inYear(5).brackets("TXG-04", "brackets")[0]!.rate).toBe(book.brackets("TXG-04", "brackets")[0]!.rate);
    expect(book.inYear(9).rate("TXG-09", "rate")).toBe(0.03);
    expect(book.inYear(9).amount("TXG-04", "age")).toBe(60);
    // s.9(16ב)'s self-employed benefited deposit is one of the s.120א reliefs: 20,566 through 2027, then × 1.02 a year
    expect(book.inYear(2).amount("TXH-08", "self_employed_benefited")).toBe(20_566);
    expect(book.inYear(4).amount("TXH-08", "self_employed_benefited")).toBeCloseTo(20_566 * 1.02 ** 2, 6);
    // linked to the average wage: held at its 2026 figure (G-36)
    expect(book.inYear(9).amount("TXP-03", "threshold")).toBe(book.amount("TXP-03", "threshold"));
    // amounts s.120ב moves were read for years after the freeze, each into a figure (G-36); read through 2027 alone, none was
    expect(book.indexedChanged()).toBe(true);
    const frozen = ruleBook(ctx, { inflation: 0.02 });
    frozen.inYear(2).amount("TXG-09", "threshold");
    expect(frozen.indexedChanged()).toBe(false);
  });
  it("refuses an indexed figure when the run gave no inflation, and reads every figure as before in the run's own year", () => {
    const bare = ruleBook(ctx);
    expect(bare.inYear(2).amount("TXG-09", "threshold")).toBe(721_560);
    expect(() => bare.inYear(3).amount("TXG-09", "threshold")).toThrow(/F-119/);
  });
});

describe("open readings at a falling CPI (method §13, TXG OQ17, KGL OQ15)", () => {
  it("lowers, holds or carries an amount over the years' rises", () => {
    const [lower, hold, carry] = fallReadings;
    // a 2% fall then a 3% rise, from 100: lower 100 × 0.98 × 1.03 = 100.94; hold 100 × 1 × 1.03 = 103; carry max(1, 0.98, 1.0094) = 100.94
    expect(lower!.amount(100, [-0.02, 0.03])).toBeCloseTo(100.94, 9);
    expect(hold!.amount(100, [-0.02, 0.03])).toBeCloseTo(103, 9);
    expect(carry!.amount(100, [-0.02, 0.03])).toBeCloseTo(100.94, 9);
    // a 2% fall then a 1% rise: carry stays at 100 (0.98 × 1.01 = 0.9898 is under the level the amount was read at)
    expect(carry!.amount(100, [-0.02, 0.01])).toBe(100);
    expect(fallReadings.map((r) => r.amount(100, [-0.01, -0.01]))).toEqual([100 * 0.99 * 0.99, 100, 100]);
  });

  it("covers every amount s.120ב freezes, and KGL-03's ceiling alone of the amounts linked every 1 January", () => {
    expect(openReadingOf({ kind: "frozen", frozenTo: 2027 }, "TXH-08")).toMatchObject({ ruleId: "TXG-09", question: "TXG OQ17" });
    expect(openReadingOf({ kind: "cpi-linked" }, "KGL-03")).toMatchObject({ ruleId: "KGL-03", question: "KGL OQ15" });
    expect(openReadingOf({ kind: "cpi-linked" }, "CS-04")).toBeNull();
  });

  it("reads an s.120ב amount after the freeze under the run's reading, and stops a run that has chosen none", () => {
    const book = (readings?: Record<string, "lower" | "hold" | "carry" | null>) => ruleBook({ ...ctx, ...(readings ? { readings } : {}) }, { inflation: -0.01 });
    // the frozen years read as before; 2028 is one move: 721,560 × 0.99 lowered, 721,560 held or carried
    expect(book().inYear(2).amount("TXG-09", "threshold")).toBe(721_560);
    expect(() => book().inYear(3).amount("TXG-09", "threshold")).toThrow(OpenReadingError);
    expect(book({ "TXG OQ17": "lower" }).inYear(3).amount("TXG-09", "threshold")).toBeCloseTo(721_560 * 0.99, 6);
    expect(book({ "TXG OQ17": "hold" }).inYear(4).amount("TXG-09", "threshold")).toBe(721_560);
    expect(book({ "TXG OQ17": "carry" }).inYear(4).amount("TXG-09", "threshold")).toBe(721_560);
    // null: the readings disagreed, and the run stops on the rule with the question kept
    try {
      book({ "TXG OQ17": null }).inYear(3).brackets("TXG-02", "brackets");
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(BlockedError);
      expect(e).toMatchObject({ ruleId: "TXG-09", question: "TXG OQ17" });
    }
  });

  it("shows a run that every reading gives alike, flagged with the question", () => {
    // 100,000 in a bond for 4 years at −1%: the surtax threshold of 2029 is never reached, under any reading
    const r = runSecurities(
      { goal: { amountNow: 100_000, monthly: 0, months: 48 }, market: { grossReturn: 0.05, inflation: -0.01 }, fund: { kind: "israeli-fund", drag: {} }, tariff: {}, profile: {} },
      ctx,
    );
    expect(r.outcome).toEqual({ code: "eligible" });
    expect(r.flags.map((f) => f.code)).toContain("TXG-OQ17");
    expect(r.taxAtExit).toBeGreaterThan(0);
  });

  it("lists a run the readings split at its exit, with the rule and the question as the reason", () => {
    // 5,000,000 for 4 years at 8% and −1%, other income 700,000: the 2029 exit crosses the surtax threshold, which a fall lowers under one
    // reading and leaves under the others, so the surtax differs and the run is listed with its value before the exit tax
    const r = runSecurities(
      { goal: { amountNow: 5_000_000, monthly: 0, months: 48 }, market: { grossReturn: 0.08, inflation: -0.01 }, fund: { kind: "israeli-fund", drag: {} }, tariff: {}, profile: { otherIncome: 700_000 } },
      ctx,
    );
    expect(r.outcome).toEqual({ code: "listed-not-ranked", reason: "TXG-09", question: "TXG OQ17" });
    expect(r.taxAtExit).toBe(0);
    expect(stoppedOnQuestion(r)).toEqual({ ruleId: "TXG-09", question: "TXG OQ17" });
  });

  it("stops a kupat gemel lehashkaa whose deposits meet a ceiling the readings set apart (KGL OQ15)", () => {
    // 83,641 every January from 2026 at −1%: 2027's ceiling is 82,804.59 lowered and 83,641 held, so what is routed differs
    const kgl = (monthly: number) =>
      runProvident(
        { wrapper: "kupat-gemel-lehashkaa", goal: { amountNow: 0, monthly, months: 24, contributions: "nominal" }, market: { grossReturn: 0.05, inflation: -0.01 }, fees: { deposit: 0, balance: 0, direct: 0 }, profile: {}, depositsEvery: { months: 12, firstMonth: 1 } },
        ctx,
      );
    expect(() => kgl(83_641)).toThrow(expect.objectContaining({ ruleId: "KGL-03", question: "KGL OQ15" }));
    // 20,000 a year meets neither: the same run under every reading, flagged
    expect(kgl(20_000).flags.map((f) => f.code)).toContain("KGL-OQ15");
  });

  it("compares the readings on a run's outputs, not its working: a pension whose capping tax differs by reading but whose relief does not", () => {
    // salary 8,000, 6% of it (480 a month) for 10 years at −1%: from 2028 the brackets differ by reading, so the year's tax the credit is
    // capped at differs, but the credit stays under it in every reading, so the balances, the relief and the tax paid are the same
    const r = runPension(
      {
        wrapper: "provident-for-annuity",
        goal: { amountNow: 0, monthly: 480, months: 120, contributions: "nominal", firstMonth: 1 },
        market: { grossReturn: 0.05, inflation: -0.01 },
        fees: { deposit: 0, balance: 0, direct: 0.001 },
        insurance: { rate: 0 },
        pension: { employment: "employee", monthlySalary: 8_000, existingEmployeeRate: 0 },
        profile: {},
      },
      ctx,
    );
    expect(stoppedOnQuestion(r)).toBeNull();
    expect(r.flags.map((f) => f.code)).toContain("TXG-OQ17");
    expect(r.working.years.every((y) => !y.creditCap.binds)).toBe(true);
    expect(r.nominal).toBeGreaterThan(0);
  });

  it("keeps two runs that agree number for number on the outputs their type declares, and tells apart two that do not", () => {
    type R = { a: number; b: number[]; outcome?: { code: string }; flags: { code: string }[]; working?: { tax: number } };
    const fields: ResultFields<R> = { a: "output", b: "output", outcome: "output", flags: "trail", working: "working" };
    expect(sameResult<R>({ a: 1, b: [2, 3], flags: [{ code: "x" }] }, { a: 1, b: [2, 3], flags: [] }, fields)).toBe(true);
    expect(sameResult<R>({ a: 1, b: [2, 3], flags: [] }, { a: 1, b: [2, 3.01], flags: [] }, fields)).toBe(false);
    expect(sameResult<R>({ a: 1, b: [], flags: [], outcome: { code: "eligible" } }, { a: 1, b: [], flags: [], outcome: { code: "listed-not-ranked" } }, fields)).toBe(false);
    // the working is left out, by its declaration, not by its name: a field named so inside an output is compared
    expect(sameResult<R>({ a: 1, b: [], flags: [], working: { tax: 1 } }, { a: 1, b: [], flags: [], working: { tax: 2 } }, fields)).toBe(true);
    expect(sameResult({ a: { working: 1 } }, { a: { working: 2 } }, { a: "output" })).toBe(false);
  });

  it("keeps the flags, labels and rules of every reading where their outputs agree, so a caveat raised under one reading only is not dropped", () => {
    const open = openReadings.find((o) => o.question === "TXG OQ17")!;
    const [one, two] = open.readings;
    const eligible = { code: "eligible" as const };
    const run = (c: typeof ctx) => {
      const choice = c.readings?.[open.question];
      if (choice === undefined) throw new OpenReadingError(open);
      const rule = (id: string, figure: string) => ({ id, strength: "primary" as const, dimensions: [], figures: [{ name: figure, strength: "primary" as const }], uses: [{ part: null, changed: true, figures: [figure] }] });
      return choice === one!.id
        ? { nominal: 1, outcome: eligible, flags: [{ code: "A" }, { code: "C", month: 9 }], labels: [{ code: "institution-source" as const, ruleId: "X" }], rules: [rule("X", "a")] }
        : {
            nominal: 1,
            outcome: eligible,
            flags: [{ code: "A", month: 2 }, { code: "B", month: 3 }, { code: "C", month: 4 }],
            labels: [{ code: "reading" as const, ruleId: "X" }, { code: "derived" as const, ruleId: "Y" }],
            rules: [rule("X", "b"), rule("Y", "c")],
          };
    };
    expect(two).toBeDefined();
    const r = acrossReadings(ctx, run, { nominal: "output", outcome: "output", flags: "trail", labels: "trail", rules: "trail" });
    // one flag a code, in the order they first appear, from the earliest month a reading raises it, a flag with no month (the whole run)
    // the earliest of all, then the question's own
    expect(r.flags).toEqual([{ code: "A" }, { code: "C", month: 4 }, { code: "B", month: 3 }, { code: "TXG-OQ17" }]);
    // one label a rule, the strongest a reading gives it, and every rule a label names is among the rules, with the figures any reading read
    expect(r.labels).toEqual([{ code: "reading", ruleId: "X" }, { code: "derived", ruleId: "Y" }]);
    expect(r.rules.map((u) => [u.id, u.figures.map((f) => f.name)])).toEqual([["X", ["a", "b"]], ["Y", ["c"]]]);
    for (const l of r.labels) expect(r.rules.map((u) => u.id)).toContain(l.ruleId);
    expect(mergedFlags([{ flags: [{ code: "A", month: 5 }] }, { flags: [{ code: "A" }] }])).toEqual([{ code: "A" }]);
    expect(mergedFlags([{ flags: [{ code: "A" }] }, { flags: [{ code: "A", month: 5 }] }])).toEqual([{ code: "A" }]);
    expect(mergedFlags([{ flags: [{ code: "A", month: 5 }] }, { flags: [{ code: "A", month: 2 }] }])).toEqual([{ code: "A", month: 2 }]);
    expect(mergedLabels([{ labels: [{ code: "derived", ruleId: "Z" }] }, { labels: [{ code: "secondary-source", ruleId: "Z" }] }])).toEqual([{ code: "derived", ruleId: "Z" }]);
  });

  it("lets the reading that leaves less stand, whole, where a cautious case's readings split; a stopping case stops on its question", () => {
    // a made-up case of each policy, over two readings whose results differ in the value and in another output
    const cautious = { kind: "tax-index" as const, ruleId: "R-1", question: "R OQ1", onSplit: "cautious" as const, readings: [{ id: "principal" as const }, { id: "cpi" as const }], siteReading: "principal" as const };
    const stopping = { ...cautious, onSplit: "stop" as const };
    const none: Label[] = [];
    const outcome: Outcome = { code: "eligible" };
    const byReading = { principal: { real: 90, nominal: 120, outcome, flags: [{ code: "F" }], labels: none }, cpi: { real: 95, nominal: 125, outcome, flags: [{ code: "C" }], labels: none } };
    const runOf = (open: typeof cautious | typeof stopping, notKnown?: "status") => (c: typeof ctx) => {
      const choice = c.readings?.[open.question];
      if (choice === undefined) throw new OpenReadingError(open, notKnown);
      if (choice === null) throw new BlockedError(open.ruleId, open.question);
      return byReading[choice as "principal" | "cpi"];
    };
    const fields = { real: "value", nominal: "output", outcome: "output", flags: "trail", labels: "trail" } as const;
    // the lower value's result, every field of it, no flag of the question, and the site's cautious reading of the case's rule
    expect(acrossReadings(ctx, runOf(cautious, "status"), fields)).toEqual({ ...byReading.principal, labels: [{ code: "cautious", ruleId: "R-1", notKnown: "status" }] });
    expect(() => acrossReadings(ctx, runOf(stopping), fields)).toThrow(BlockedError);
    // a type that declares no value has none to read
    expect(() => acrossReadings(ctx, runOf(cautious, "status"), { real: "output", nominal: "output", outcome: "output", flags: "trail", labels: "trail" })).toThrow(/declares 0/);
    // a cautious case met for a fund the site knows is a broken invariant: such a fund takes the site's own reading (D119)
    expect(() => acrossReadings(ctx, runOf(cautious), fields)).toThrow(/only for a fund the site does not know/);
    // and it stops before any reading is explored: the run is made once, with no reading chosen
    const made: (string | null | undefined)[] = [];
    const counted = (c: typeof ctx) => {
      made.push(c.readings?.[cautious.question]);
      return runOf(cautious)(c);
    };
    expect(() => acrossReadings(ctx, counted, fields)).toThrow(/only for a fund the site does not know/);
    expect(made).toEqual([undefined]);
  });

  it("takes a cautious case's readings that leave the same value as agreeing, and weighs no value before the exit tax against one after it", () => {
    const cautious = { kind: "tax-index" as const, ruleId: "R-1", question: "R OQ1", onSplit: "cautious" as const, readings: [{ id: "principal" as const }, { id: "cpi" as const }], siteReading: "principal" as const };
    const none: Label[] = [];
    const eligible: Outcome = { code: "eligible" };
    type Run = { real: number; nominal: number; outcome: Outcome; flags: { code: string }[]; labels: Label[] };
    const runOf = (byReading: Record<"principal" | "cpi", Run>) => (c: typeof ctx) => {
      const choice = c.readings?.[cautious.question];
      if (choice === undefined) throw new OpenReadingError(cautious, "status");
      return byReading[choice as "principal" | "cpi"];
    };
    const fields = { real: "value", nominal: "output", outcome: "output", flags: "trail", labels: "trail" } as const;
    // the same value, another output different: the readings agree, the first stands with the question's flag, and no label
    const tie = { principal: { real: 90, nominal: 120, outcome: eligible, flags: [], labels: none }, cpi: { real: 90, nominal: 125, outcome: eligible, flags: [], labels: none } };
    expect(acrossReadings(ctx, runOf(tie), fields)).toEqual({ ...tie.principal, flags: [{ code: "R-OQ1" }] });
    // one reading's run stopped before its exit tax on a nested question, its value before that tax above the other's after it: the run
    // stands as the reading that stopped, with no label
    const stopped: Outcome = { code: "listed-not-ranked", reason: "TXG-09", question: "TXG OQ17" };
    const nested = { principal: { real: 90, nominal: 120, outcome: eligible, flags: [], labels: none }, cpi: { real: 95, nominal: 125, outcome: stopped, flags: [], labels: none } };
    expect(acrossReadings(ctx, runOf(nested), fields)).toEqual(nested.cpi);
    const below = { ...nested, cpi: { ...nested.cpi, real: 80 } };
    expect(acrossReadings(ctx, runOf(below), fields)).toEqual(below.cpi);
    // where they split, the label says what the case was met knowing of the fund
    const split = { ...tie, cpi: { ...tie.cpi, real: 85 } };
    expect(acrossReadings(ctx, runOf(split), fields).labels).toEqual([{ code: "cautious", ruleId: "R-1", notKnown: "status" }]);
  });

  it("compares a field a result gains unless its type declares it working: a new output counts until it is declared otherwise", () => {
    // a field the declaration does not name, as a run's result would carry before its type's declaration lists it, is compared
    const a = { ...({ nominal: 100, flags: [] } as const), gained: 1 };
    const b = { ...({ nominal: 100, flags: [] } as const), gained: 2 };
    const declared = { nominal: "output", flags: "trail" } as const;
    expect(sameResult(a, b, declared as ResultFields<typeof a>)).toBe(false);
    expect(sameResult(a, b, { ...declared, gained: "working" })).toBe(true);
    // every field of every result type a ledger compares is declared, each with a role (a field added to a type fails to compile otherwise),
    // and the fields that are not compared are exactly these: re-declaring an output (`detail`, `routed`, `years`) as working or trail fails;
    // the value, what a cautious reading reads (`SplitPolicy`), is compared as an output, and every type declares the one, what is left
    const notOutputs = (fields: Readonly<Record<string, string>>) => Object.fromEntries(Object.entries(fields).filter(([, role]) => role !== "output" && role !== "value"));
    const trail = { flags: "trail", labels: "trail", formulas: "trail", rules: "trail", statements: "trail", profileUsed: "trail" };
    expect(notOutputs(RUN_RESULT_FIELDS)).toEqual(trail);
    expect(notOutputs(PROVIDENT_RESULT_FIELDS)).toEqual(trail);
    expect(notOutputs(PENSION_RESULT_FIELDS)).toEqual({ ...trail, working: "working" });
    expect(notOutputs(EMPLOYER_LINE_FIELDS)).toEqual(trail);
    for (const fields of [RUN_RESULT_FIELDS, PROVIDENT_RESULT_FIELDS, PENSION_RESULT_FIELDS, EMPLOYER_LINE_FIELDS]) {
      for (const role of Object.values(fields)) expect(["output", "value", "trail", "working"]).toContain(role);
      expect(Object.entries(fields).filter(([, role]) => role === "value").map(([k]) => k)).toEqual(["real"]);
    }
    expect(PROVIDENT_RESULT_FIELDS.routed).toBe("output");
    expect(PENSION_RESULT_FIELDS).toMatchObject({ detail: "output", years: "output", deposits: "output", exit: "output" });
    expect(EMPLOYER_LINE_FIELDS).toMatchObject({ line: "output", ranked: "output", exit: "output" });
    expect(Object.keys(RUN_RESULT_FIELDS).sort()).toEqual(
      ["dealReach", "detail", "exitMonth", "fees", "feesCarried", "feesCarriedBy", "flags", "formulas", "labels", "nominal", "outcome", "paidIn", "profileUsed", "real", "rules", "series", "statements", "taxAtExit", "taxDuring", "waitingCarried"],
    );
  });
});

describe("F-120 an amount linked to the CPI every 1 January", () => {
  it("grows from the year after the one read, by one year's rise each year", () => {
    expect(cpiLinkedAmount(83_641, 2026, 2026, 0.025)).toBe(83_641);
    // 2027: 83,641 × 1.025 = 85,732.025; 2029: × 1.025³ = 90,072.21
    expect(cpiLinkedAmount(83_641, 2026, 2027, 0.025)).toBeCloseTo(85_732.025, 6);
    expect(cpiLinkedAmount(83_641, 2026, 2029, 0.025)).toBeCloseTo(90_072.21, 1);
  });
  it("serves KGL-03's ceiling in a later year, and flags no G-36; at a falling CPI it is an open reading (KGL OQ15)", () => {
    const book = ruleBook(ctx, { inflation: 0.025 });
    expect(book.inYear(2).amount("KGL-03", "ceiling")).toBeCloseTo(83_641 * 1.025, 6);
    expect(book.indexedChanged()).toBe(false);
    expect(() => ruleBook(ctx, { inflation: -0.01 }).inYear(3).amount("KGL-03", "ceiling")).toThrow(OpenReadingError);
    expect(ruleBook({ ...ctx, readings: { "KGL OQ15": "lower" } }, { inflation: -0.01 }).inYear(3).amount("KGL-03", "ceiling")).toBeCloseTo(83_641 * 0.99 ** 2, 6);
    expect(ruleBook({ ...ctx, readings: { "KGL OQ15": "hold" } }, { inflation: -0.01 }).inYear(3).amount("KGL-03", "ceiling")).toBe(83_641);
  });
  it("stops a figure linked to the CPI every 1 January of a rule no open reading covers, at a falling CPI, on its rule with the method gap (G-38)", () => {
    // CS-04's monthly addition is linked every 1 January; no open question names a fall for it, and the method has no reading
    expect(ruleBook(ctx, { inflation: 0.02 }).inYear(2).amount("CS-04", "monthly_addition")).toBeCloseTo(58 * 1.02, 9);
    try {
      ruleBook(ctx, { inflation: -0.01 }).inYear(2).amount("CS-04", "monthly_addition");
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(BlockedError);
      expect(e).toMatchObject({ ruleId: "CS-04", gap: "G-38" });
      expect((e as Error).message).toContain("G-38");
    }
  });
  it("lets a kupat gemel lehashkaa take the year's ceiling: a deposit of the 2027 ceiling in 2027 is all accepted", () => {
    // 85,000 a year in January of each year (2026 grid, run date 2026-10-23, month 1 = January): 2026's ceiling is 83,641, so 1,359 is
    // routed; 2027's is 85,732.03 at 2.5%, so nothing is
    const r = runProvident(
      {
        wrapper: "kupat-gemel-lehashkaa",
        goal: { amountNow: 0, monthly: 85_000, months: 24, contributions: "nominal" },
        market: { grossReturn: 0.05, inflation: 0.025 },
        fees: { deposit: 0, balance: 0, direct: 0 },
        profile: {},
        depositsEvery: { months: 12, firstMonth: 1 },
      },
      ctx,
    );
    expect(r.routed).toEqual([{ month: 1, amount: 85_000 - 83_641 }]);
  });
});

describe("F-119 in a run", () => {
  // S36's run: 2,000,000 now, 8% a year, 2% inflation, 36 months: exit in grid year 3, 2028
  const s36 = (months: number) =>
    runSecurities(
      {
        goal: { amountNow: 2_000_000, monthly: 0, months },
        market: { grossReturn: 0.08, inflation: 0.02 },
        fund: { kind: "israeli-fund", drag: { management: 0.008, variable: 0.003, trustee: 0.000085 }, halfSpread: 0.0005 },
        tariff: { buy: { rate: 0.003, min: 25 }, sell: { rate: 0.003, min: 25 }, custody: { rate: 0.0015, min: 15, everyMonths: 3 } },
        profile: { otherIncome: 600_000 },
      },
      ctx,
    );
  it("taxes the exit year's surtax above that year's threshold, and flags G-36 when a year after the freeze is read", () => {
    const r = s36(36);
    // workings S36: 3% of 600,000 + 292,128.70 − 735,991.20 = 156,137.50, 4,684.12
    // the exit year's sales during the run (its custody) are in its income with the exit's gain (F-08 step 5)
    expect(r.detail.surtax).toBeCloseTo(0.03 * (600_000 + (r.detail.realGain as number) + (r.detail.salesGainExitYear as number) - 735_991.2), 6);
    expect(r.flags.map((f) => f.code)).toContain("G-36");
    // an exit in 2027 reads the frozen figure: no flag
    expect(s36(24).flags.map((f) => f.code)).not.toContain("G-36");
  });
});

describe("G-36 only where an amount s.120ב moves, read for a year after its freeze, went into a figure (F-119)", () => {
  const codes = (r: { flags: { code: string }[] }) => r.flags.map((f) => f.code);
  it("holds each read on its own: a rule taken in 2026 leaves its 2028 amount, only looked at, out, and a figure taken leaves the rule's other", () => {
    const during = ruleBook(ctx, { inflation: 0.02 }).on("taxDuring");
    during.inYear(1).peek.amount("TXG-09", "threshold");
    during.inYear(1).took("TXG-09");
    during.inYear(3).peek.amount("TXG-09", "threshold");
    // taken on the run year's book, which is not the year read
    during.took("TXG-09");
    expect(during.indexedChanged()).toBe(false);
    during.inYear(3).took("TXG-09");
    expect(during.indexedChanged()).toBe(true);
    const relief = ruleBook(ctx, { inflation: 0.02 }).on("relief").inYear(3);
    relief.peek.amount("TXP-02", "eligible_income_cap");
    relief.peek.amount("TXP-02", "credit_floor");
    relief.took("TXP-02", "credit_floor");
    expect(relief.indexedChanged()).toBe(true);
    const other = ruleBook(ctx, { inflation: 0.02 }).on("relief").inYear(3);
    other.peek.amount("TXP-02", "credit_floor");
    other.rate("TXP-02", "credited_pct_of_income");
    other.took("TXP-02", "credited_pct_of_income");
    expect(other.indexedChanged()).toBe(false);
  });
  it("is raised on an early keren hishtalmut withdrawal whose gains are taxed at the brackets of 2029", () => {
    // 48 months on the January grid: the withdrawal is in grid year 4, 2029, its gains taxed at TXG-02's brackets of that year (F-47)
    const r = runProvident({ ...s23, goal: { ...s23.goal, months: 48 }, hishtalmut: { ...s23Hishtalmut, earlyWithdrawal: true } }, ctx);
    expect(r.detail.earlyTaxOnGains).toBeGreaterThan(0);
    expect(codes(r)).toContain("G-36");
  });
  it("is not raised on a capital gain taxed at the flat 25% with no age, whose surtax threshold of 2030 no income reaches", () => {
    const r = runSecurities(
      { goal: { amountNow: 100_000, monthly: 0, months: 60 }, market: { grossReturn: 0.06, inflation: 0.025 }, fund: { kind: "israeli-fund", drag: { management: 0.001 } }, tariff: {}, profile: {} },
      ctx,
    );
    expect(r.taxAtExit).toBeGreaterThan(0);
    expect(r.detail.surtax).toBe(0);
    expect(codes(r)).not.toContain("G-36");
  });
  it("is not raised on a current account at 0%, which owes no tax", () => {
    const r = runDeposit(
      { goal: { amountNow: 30_000, monthly: 0, months: 60 }, market: { inflation: 0.025 }, deposit: { kind: "current-account", rate: 0, termMonths: 1, linkage: "unlinked" }, profile: {} },
      ctx,
    );
    expect(r.taxDuring + r.taxAtExit).toBe(0);
    expect(codes(r)).not.toContain("G-36");
  });
  it("is raised where the surtax threshold of a year after the freeze kept a surtax the frozen threshold would charge", () => {
    // 100,000 for 60 months at 3%: the exit is in 2030, whose threshold is 721,560 × 1.03³ = 788,474.27. An income between the two thresholds
    // owes surtax at the frozen one and none at the indexed one, so the indexed amount set the figure, at 0
    for (const otherIncome of [730_000, 745_000, 760_000]) {
      const r = runSecurities(
        { goal: { amountNow: 100_000, monthly: 0, months: 60 }, market: { grossReturn: 0.06, inflation: 0.03 }, fund: { kind: "israeli-fund", drag: { management: 0.001 } }, tariff: {}, profile: { otherIncome } },
        ctx,
      );
      expect(r.detail.surtax, `${otherIncome}`).toBe(0);
      expect(codes(r), `${otherIncome}`).toContain("G-36");
    }
  });
  it("is not raised on an F-31 credit whose income is below the cap and whose cap is above the floor, from 2028 as before", () => {
    // S27 at a salary of 7,000: 84,000 a year is below the 116,400 cap of every year, and 7% of it, 5,880, above the 2,268 floor, so neither
    // sets the amount credited; the credit stays under the year's tax, so the brackets set nothing either
    const r = runPension(
      {
        wrapper: "pension-comprehensive",
        goal: { amountNow: 0, monthly: 300, months: 360 },
        market: { grossReturn: 0.05, inflation: 0.02 },
        fees: { deposit: 0.01, balance: 0.0022, direct: 0 },
        insurance: { rate: 0.015 },
        pension: { employment: "employee", monthlySalary: 7_000, existingEmployeeRate: 0.06, employer: { pensionRate: 0.065, severanceRate: 0.06 } },
        profile: { ageAtStart: 30 },
      },
      ctx,
    );
    expect(r.years.every((y) => y.formula === "F-31")).toBe(true);
    expect(r.years[0]?.credit).toBeGreaterThan(0);
    expect(r.working.years.some((y) => y.creditCap.binds)).toBe(false);
    expect(codes(r)).not.toContain("G-36");
  });
  it("is raised on that credit where the floor sets the amount credited, in a year after the freeze", () => {
    // a salary of 2,500: 7% of 30,000 is 2,100, under the floor of 2,268 × 1.02 in 2028, and what is paid, 1,800 existing and 3,600 new, is
    // above it, so the floor sets the amount credited
    const r = runPension(
      {
        wrapper: "pension-comprehensive",
        goal: { amountNow: 0, monthly: 300, months: 36 },
        market: { grossReturn: 0.05, inflation: 0.02 },
        fees: { deposit: 0, balance: 0, direct: 0 },
        insurance: { rate: 0 },
        pension: { employment: "employee", monthlySalary: 2_500, existingEmployeeRate: 0.06, employer: { pensionRate: 0.065, severanceRate: 0.06 } },
        profile: { ageAtStart: 30 },
      },
      ctx,
    );
    expect(r.years[2]?.formula).toBe("F-31");
    expect(r.years[2]?.credit).toBeCloseTo(0.35 * (2_268 * 1.02 - 1_800), 6);
    expect(codes(r)).toContain("G-36");
  });
  it("is raised where the surtax threshold of a year after the freeze is met (S36's run, as above)", () => {
    const r = runSecurities(
      {
        goal: { amountNow: 2_000_000, monthly: 0, months: 36 },
        market: { grossReturn: 0.08, inflation: 0.02 },
        fund: { kind: "israeli-fund", drag: { management: 0.008, variable: 0.003, trustee: 0.000085 }, halfSpread: 0.0005 },
        tariff: { buy: { rate: 0.003, min: 25 }, sell: { rate: 0.003, min: 25 }, custody: { rate: 0.0015, min: 15, everyMonths: 3 } },
        profile: { otherIncome: 600_000 },
      },
      ctx,
    );
    expect(r.detail.surtax).toBeGreaterThan(0);
    expect(codes(r)).toContain("G-36");
  });
});
