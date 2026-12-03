// Method G-23: the credit points every resident has, 2 for residence and ¼ for travel (TXG-36), at 242 a month each in 2026 (TXG-05), are
// 2.25 × 242 × 12 = 6,534 a year. G-23 is raised on a run's relief where valuing it against the tax less those points would leave at least
// P-01 (0.5%) less, and in its tax wording where those points the person's income tax leaves unused, max(0, 6,534 − τ(Y)), could take that
// much off the run's tax. Worked by hand from TXG-02's 2026 bands: 10% to 84,120, 14% to 120,720, 20% to 228,000.
import { describe, expect, it } from "vitest";
import {
  beneficiaryRelief,
  creditPointsMayLower,
  employeeCredit,
  limitStanding,
  pointsFloor,
  pointsUnused,
  reliefFlags,
  ruleBook,
  runPension,
  runProvident,
  runSecurities,
  taxAtBrackets,
  taxLessPoints,
  type PensionInput,
  type ProvidentInput,
  type RunResult,
  type SecuritiesInput,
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
    expect(reliefFlags(r)).toEqual(["TXP-OQ20"]);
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
    expect(limitStanding([r]).flags).toEqual(["G-23"]);
  });
  it("on 144,000 a year the tax left after the points covers the deduction's value: neither carries it", () => {
    const r = runProvident(self(144_000), ctx);
    expect(forms(r)).toEqual([]);
    expect(limitStanding([r]).flags).toEqual([]);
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
