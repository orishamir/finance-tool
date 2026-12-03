// Method G-23: the credit points every resident has, 2 for residence and ¼ for travel (TXG-36), at 242 a month each in 2026 (TXG-05), are
// 2.25 × 242 × 12 = 6,534 a year. G-23 is raised on a run's relief where valuing it against the tax less those points would leave at least
// P-01 (0.5%) less, and in its tax wording where those points the person's income tax leaves unused, max(0, 6,534 − τ(Y)), could take that
// much off the run's tax. Worked by hand from TXG-02's 2026 bands: 10% to 84,120, 14% to 120,720, 20% to 228,000.
import { describe, expect, it } from "vitest";
import {
  boundsRaised,
  beneficiaryRelief,
  creditPointsOnSum,
  creditPointsMayLower,
  employeeCredit,
  limitStanding,
  pointsFloor,
  pointsUnused,
  pointsUnusedTogether,
  reliefReadings,
  ruleBook,
  runPension,
  runProvident,
  runSecurities,
  taxAtBrackets,
  taxedBeside,
  taxLessPoints,
  type PensionInput,
  type ProvidentInput,
  type RunResult,
  type SecuritiesInput,
  withoutCreditPoints,
} from "../src/index.ts";
import { context } from "./golden/harness.ts";

const ctx = { ...context(), tieThreshold: 0.005 };
const book = ruleBook(ctx);
const brackets = book.brackets("TXG-02", "brackets");
const forms = (r: Pick<RunResult, "flags">) => r.flags.filter((f) => f.code === "G-23").map((f) => f.form ?? "relief");

describe("the floor of credit points every resident has (TXG-36, TXG-05)", () => {
  it("is 2¼ points at twelve times 242 a month: 6,534 a year", () => {
    expect(pointsFloor(book)).toBeCloseTo(6_534, 9);
  });
  it("takes the tax down to 0 and no further, and leaves unused what the tax on the income does not use", () => {
    // 60,000 a year: 10% of it is 6,000, under the 6,534 of the points; 144,000: 8,412 + 5,124 + 4,656 = 18,192, above them
    expect(taxLessPoints(brackets, 6_534).on(60_000)).toBe(0);
    expect(taxLessPoints(brackets, 6_534).on(144_000)).toBeCloseTo(18_192 - 6_534, 6);
    expect(pointsUnused(brackets, 60_000, 6_534)).toBeCloseTo(534, 6);
    expect(pointsUnused(brackets, 144_000, 6_534)).toBe(0);
  });
});

describe("a relief of 0 has nothing for the points to lower", () => {
  it("where the existing deposits' credit uses the whole tax, F-32's deduction only moves tax from that credit: no G-23", () => {
    // Business income 7,000: tax 700. The 2,268 already deposited are credited at 35%, 793.80, capped at 700. A new 2,000 is deducted
    // (TXP-05 limb 1) 7% × 7,000 = 490 plus 4% × 7,000 = 280: 770, saving 77, which the existing credit loses, now capped at 623: relief 0.
    const tax = taxAtBrackets(brackets);
    const r = beneficiaryRelief(book, { taxableIncome: 7_000, insuredIncome: 0, existingOwn: 2_268, employer: 0, businessIncome: true }, 2_000, tax, false);
    expect(r.deductionValue).toBeCloseTo(77, 9);
    expect(r.credit).toBeCloseTo(-77, 9);
    expect(r.relief).toBeCloseTo(0, 9);
    expect(creditPointsMayLower(r)).toBe(false);
    // the credit the cap cuts is still TXP OQ20's: were the part above the tax refunded, the new money would get its 77
    expect(reliefReadings(r).map((x) => x.code)).toEqual(["TXP-OQ20"]);
  });
  it("a credit valued at the brackets is above 0 and may be lowered", () => {
    const r = employeeCredit(book, { taxableIncome: 60_000, insuredIncome: 60_000, existingOwn: 0, employer: 7_500 }, 3_600, taxAtBrackets(brackets));
    expect(creditPointsMayLower(r)).toBe(true);
  });
});

describe("G-23 on a pension's relief", () => {
  const employee = (salary: number, years = 10): PensionInput => ({
    wrapper: "pension-comprehensive",
    goal: { amountNow: 0, monthly: 0.06 * salary * 0.65, months: 12 * years, contributions: "nominal", firstMonth: 12 },
    market: { grossReturn: 0.05, inflation: 0.025 },
    fees: { deposit: 0.01, balance: 0.002, direct: 0 },
    insurance: { rate: 0 },
    pension: { employment: "employee", monthlySalary: salary, existingEmployeeRate: 0, employer: { pensionRate: 0.065, severanceRate: 0.06 } },
    profile: {},
  });
  it("an employee on 5,000 a month: the year's tax, 6,000, is under the points, so at the floor there is no credit at all", () => {
    expect(forms(runPension(employee(5_000), ctx))).toEqual(["relief"]);
  });
  it("the floor's credit is cut by a cap the person's own does not reach, so that G-23 rests on TXP OQ20's cautious reading too", () => {
    // on 5,000 a month the credit, 35% of about 3,600 a year, is under the year's tax of 6,000, so the person's cap does not bind; at the
    // floor the tax is max(0, 6,000 − 6,534) = 0, and the whole credit is the part above it, lost only on that reading
    const low = runPension(employee(5_000), ctx).flags.map((f) => f.code);
    expect(low).toContain("G-23");
    expect(low).toContain("TXP-OQ20");
    expect(runPension(employee(12_000), ctx).flags.map((f) => f.code)).not.toContain("TXP-OQ20");
  });
  it("an employee on 12,000 a month: the tax left after the points, 11,658, covers the credit, so the floor changes nothing over ten years", () => {
    expect(forms(runPension(employee(12_000), ctx))).toEqual([]);
  });
  it("over thirty years at a salary that stays as entered while the points grow with prices from 2028 (F-119), the later years' credit is cut", () => {
    expect(forms(runPension(employee(12_000, 30), ctx))).toEqual(["relief"]);
  });
  const self = (income: number): PensionInput => ({
    wrapper: "pension-comprehensive",
    goal: { amountNow: 0, monthly: 500, months: 120, firstMonth: 12 },
    market: { grossReturn: 0.05, inflation: 0.025 },
    fees: { deposit: 0.01, balance: 0.002, direct: 0 },
    insurance: { rate: 0 },
    pension: { employment: "self-employed", annualIncome: income },
    profile: {},
  });
  it("a self-employed person on 60,000 a year carries it; on 144,000 does not", () => {
    expect(forms(runPension(self(60_000), ctx))).toEqual(["relief"]);
    expect(forms(runPension(self(144_000), ctx))).toEqual([]);
  });
});

describe("G-23 on a self-employed study fund's deduction (TXH-05) and its standing (F-97)", () => {
  const self = (income: number): ProvidentInput => ({
    wrapper: "keren-hishtalmut",
    goal: { amountNow: 0, monthly: 1_000, months: 120, firstMonth: 12 },
    market: { grossReturn: 0.05, inflation: 0.025 },
    fees: { deposit: 0, balance: 0.005, direct: 0 },
    hishtalmut: { employment: "self-employed", clockStartMonth: 0 },
    profile: { annualIncome: income },
  });
  it("on 60,000 a year the deduction is worth nothing at the floor, and the run and its room carry it", () => {
    const r = runProvident(self(60_000), ctx);
    expect(forms(r)).toEqual(["relief"]);
    expect(limitStanding([r], ctx).flags).toEqual({ over: [], room: ["G-23"] });
  });
  it("on 144,000 a year the tax left after the points covers the deduction's value: neither carries it", () => {
    const r = runProvident(self(144_000), ctx);
    expect(forms(r)).toEqual([]);
    expect(limitStanding([r], ctx).flags).toEqual({ over: [], room: [] });
  });
});

describe("G-23 on a tax the run charges: the points the income leaves unused", () => {
  const fund = (income: number): SecuritiesInput => ({
    goal: { amountNow: 10_000, monthly: 1_000, months: 120, firstMonth: 12 },
    market: { grossReturn: 0.06, inflation: 0.025 },
    fund: { kind: "israeli-fund", drag: {} },
    tariff: {},
    profile: { annualIncome: income },
  });
  it("an exit tax: on 60,000 a year the 534 left unused, grown with prices from 2028, is above 0.5% of what is left; on 144,000 none is left", () => {
    expect(forms(runSecurities(fund(60_000), ctx))).toEqual(["tax"]);
    expect(forms(runSecurities(fund(144_000), ctx))).toEqual([]);
  });
  it("with the refund not claimed no return is filed, and no point comes back", () => {
    expect(forms(runSecurities({ ...fund(60_000), profile: { annualIncome: 60_000, refundClaimed: false } }, ctx))).toEqual([]);
  });
  const employer = (salary: number, monthly: number, early = false): ProvidentInput => ({
    wrapper: "keren-hishtalmut",
    goal: { amountNow: 0, monthly, months: 60 },
    market: { grossReturn: 0.06, inflation: 0.02 },
    fees: { deposit: 0, balance: 0.006, direct: 0 },
    hishtalmut: { employment: "employee", monthlySalary: salary, clockStartMonth: 0, money: "employer", ...(early ? { earlyWithdrawal: true } : {}) },
    profile: { annualIncome: 12 * salary },
  });
  it("F-52's tax on the employer's money above the limit: on 5,000 a month the 534 unused each year come off it; on 12,000 none are left", () => {
    // 1,000 a month on 5,000: 625 above 7.5% of the salary, 7,500 a year taxed at 10% on top of the 60,000
    expect(forms(runProvident(employer(5_000, 1_000), ctx))).toEqual(["tax"]);
    expect(forms(runProvident(employer(12_000, 1_500), ctx))).toEqual([]);
  });
  it("F-47's tax on an early withdrawal: the same", () => {
    expect(forms(runProvident(employer(5_000, 1_000, true), ctx))).toEqual(["tax"]);
    expect(forms(runProvident(employer(12_000, 1_500, true), ctx))).toEqual([]);
  });
});

describe("bounds beside one another on what a run leaves (method §13)", () => {
  // P-01 at 1%: 10 of the 1,000 left
  const at = { tieThreshold: 0.01 };
  it("a bound below the threshold is added only to others below it: one that reaches it alone carries none", () => {
    expect(boundsRaised(at, { g20: 3, g23: 14 }, 1_000, 100)).toEqual({ g20: false, g23: true });
    expect(boundsRaised(at, { g20: 6, g39: 5 }, 1_000, 100)).toEqual({ g20: true, g39: true });
    expect(boundsRaised(at, { g20: 6, g23: 40, g39: 5 }, 1_000, 100)).toEqual({ g20: true, g23: true, g39: true });
  });
  it("together they never lower the tax by more than the tax: 6 and 5 on a tax of 9 do not reach 10", () => {
    expect(boundsRaised(at, { g20: 6, g39: 5 }, 1_000, 9)).toEqual({ g20: false, g39: false });
  });
});

describe("the points of a year come off the person's tax once (method G-23)", () => {
  it("two taxes of one year share the fewest points either leaves unused; another year's are its own", () => {
    // year 1: 400 + 400 against min(500, 300) = 300; year 2: 100 against 500
    expect(pointsUnusedTogether([{ year: 1, tax: 400, unused: 500 }, { year: 1, tax: 400, unused: 300 }, { year: 2, tax: 100, unused: 500 }])).toBe(400);
  });
  it("so two runs of one person, tested on what they leave together, are not given the year's points twice", () => {
    const run = (unused: number) => ({ nominal: 1_000, creditPoints: { taxes: [{ year: 1, tax: 400, unused }] } });
    // 20% of the 2,000 left is 400: 300 shared falls short, where 500 + 300 counted apart would not
    expect(creditPointsOnSum([run(500), run(300)], { tieThreshold: 0.2 })).toEqual([]);
    expect(creditPointsOnSum([run(500), run(450)], { tieThreshold: 0.2 })).toEqual([{ code: "G-23", form: "tax" }]);
  });
});

describe("a bound reads the income its own tax reads (method G-23)", () => {
  const employer: ProvidentInput = {
    wrapper: "keren-hishtalmut",
    goal: { amountNow: 0, monthly: 1_000, months: 84, contributions: "nominal" },
    market: { grossReturn: 0.06, inflation: 0.02 },
    fees: { deposit: 0, balance: 0.006, direct: 0 },
    hishtalmut: { employment: "employee", monthlySalary: 5_000, clockStartMonth: 0, money: "employer" },
    profile: { annualIncome: 600_000 },
  };
  it("F-52's tax sits beside twelve months of the salary, the exit's beside the person's income", () => {
    const r = runProvident(employer, ctx);
    const taxes = r.creditPoints?.taxes ?? [];
    // 1,000 a month on 5,000: 625 above 7.5% of it, 7,500 in 2026 taxed at 10% on top of 60,000, which leaves 534 of the 6,534 unused
    const first = taxes.filter((t) => t.year === 1);
    expect(first).toHaveLength(1);
    expect(first[0]?.tax).toBeCloseTo(750, 6);
    expect(first[0]?.unused).toBeCloseTo(534, 6);
    // in the exit's year, F-52's tax still leaves points unused, and the exit's tax on the excess's gain reads the 600,000 entered, whose tax
    // uses every point: the year's taxes share none
    const last = taxes.filter((t) => t.year === 7).map((t) => t.unused);
    expect(last).toHaveLength(2);
    expect(Math.min(...last)).toBe(0);
    expect(Math.max(...last)).toBeGreaterThan(0);
    expect(forms(r)).toEqual(["tax"]);
  });
  it("with no income entered, the exit's tax on a study fund's excess sits beside twelve months of the salary (A-13), as F-47's does", () => {
    // 500 a month on 20,000: 107.20 a month above 2.5% of the 15,712 ceiling; τ(240,000) = 8,412 + 5,124 + 21,456 + 31% × 12,000 = 38,712,
    // far above the 6,534 of the points, so none is left unused. On 60,000 entered, the exit's year, 2032, has the points grown with prices
    // five years from 2028 (F-119), 6,534 × 1.025^5, against the 6,000 of tax on 60,000, still all in the first band
    const own = (profile: ProvidentInput["profile"]): ProvidentInput => ({
      wrapper: "keren-hishtalmut",
      goal: { amountNow: 0, monthly: 500, months: 84, contributions: "nominal" },
      market: { grossReturn: 0.06, inflation: 0.025 },
      fees: { deposit: 0, balance: 0.006, direct: 0.0011 },
      hishtalmut: { employment: "employee", monthlySalary: 20_000, clockStartMonth: 0 },
      profile,
    });
    const salaried = runProvident(own({}), ctx);
    expect(salaried.creditPoints?.taxes.map((t) => t.unused)).toEqual([0]);
    expect(forms(salaried)).toEqual([]);
    expect(runProvident(own({ annualIncome: 60_000 }), ctx).creditPoints?.taxes[0]?.unused).toBeCloseTo(6_534 * 1.025 ** 5 - 6_000, 6);
  });
  it("with no income entered and a tax that reads none, the income beside it is 0", () => {
    const r = runSecurities({ goal: { amountNow: 10_000, monthly: 0, months: 12 }, market: { grossReturn: 0.06, inflation: 0.025 }, fund: { kind: "israeli-fund", drag: {} }, tariff: {}, profile: {} }, ctx);
    expect(r.creditPoints?.taxes[0]?.unused).toBeCloseTo(6_534, 6);
  });
  it("the schedule beside it is the personal-effort brackets, TXG-04's from the year the person reaches 60, TXG-02's for F-52 at any age", () => {
    expect(taxedBeside(book, { annualIncome: 100_000 }, 1).schedule).toBe("TXG-02");
    expect(taxedBeside(book, { annualIncome: 100_000, ageAtStart: 65 }, 1)).toEqual({ income: 100_000, schedule: "TXG-04" });
    expect(taxedBeside(book, { ageAtStart: 65 }, 1, 1, 60_000, false)).toEqual({ income: 60_000, schedule: "TXG-02" });
  });
});

describe("a figure that tests G-23 against itself drops each run's own (`withoutCreditPoints`)", () => {
  it("drops G-23 in both wordings and a reading only a run at the floor rests on, and keeps a run's own reading, whichever run raised it", () => {
    const flags = [{ code: "G-23" }, { code: "G-23", form: "tax" as const }, { code: "TXP-OQ20", form: "floor" as const }, { code: "TXP-OQ20" }, { code: "G-14" }];
    expect(withoutCreditPoints(flags)).toEqual([{ code: "TXP-OQ20" }, { code: "G-14" }]);
  });
});
