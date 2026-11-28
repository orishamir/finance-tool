// D29, second wave: the study fund, the provident fund for investing and the pensions. Every figure equals an engine run; the holding
// on each side is the same index; a gap is a gap, never a number.
import { createElement, Fragment } from "react";
import { describe, expect, it } from "vitest";
import { html } from "../components/invest/render-fixtures";
import { keepIndexWhole } from "../components/kit/name";
import { beginnerContent, productContent } from "../content/guide";
import { calendarMonthOf, ruleBook, runInputs, runPlanned, taxYearOf } from "@finance-tool/engine";
import { buildGuidePage } from "./guide.server";
import { fact } from "./guide-signature";
import { entered as enteredValue } from "./value";
import { runTimeline } from "./engine";
import { hishtalmutTerms, pensionModel, runWith, studyRange, studyStanding, studyYear, studyYears, taxedAfterLock, waitFigures } from "./guide-signature-g2";
import { signatureRegistry } from "../components/guide-signature";
import { flags, guideSignature as copy } from "../copy";
import { buildInvest, indexById } from "./invest";
import { buildIndicesBundle } from "./providers.server";
import { loadParameters } from "./data.server";
import { loadFunds } from "./instruments.server";

const page = (id: string) => buildGuidePage(id)!;
/** The fund P-05 names for the securities account's example (data/parameters). */
const p05Fund = String(loadParameters().find((p) => p.method_id === "P-05")?.instruments?.["brokerage-account"]?.fund);
const entered = (amount_now: number, monthly_deposit: number) => ({ amount_now, monthly_deposit });

describe("the pages have their visuals", () => {
  it("registers each page with its copy", () => {
    for (const id of ["keren-hishtalmut", "pension-comprehensive", "pension-general", "provident-for-annuity"]) {
      expect(signatureRegistry[id], id).toBeDefined();
      // a product guide's visual has the frame's words; a beginner guide's (D122) has its own headings
      expect(copy.pages[id] ?? beginnerContent(id)?.titles, id).toBeDefined();
      expect(page(id).signature, id).not.toBeNull();
    }
  });
});

describe("study fund", () => {
  const d = page("keren-hishtalmut").signature!;
  it("holds the same index as the brokerage account's fund, from the catalogue and the regulator's track", () => {
    expect(fact(d, "indexName")!.value).toBe("מדד S&P 500");
    expect(fact(d, "trackNumber")!.value).toBe("13245");
    expect(String(fact(d, "trackName")!.value)).toContain("S&P");
    expect(fact(d, "fundNumber")!.value).toBe(p05Fund);
    expect(fact(d, "trackFee")!.value).toBe(0.54);
    // the page's own run (P-05 track 880, a general track) is not the holding: the bundle carries the index track's fee
    expect(d.bundles["keren-hishtalmut"]!.terms.fees!.balance).toBeCloseTo(0.0054, 10);
    expect(Number(fact(d, "rangeMin")!.value)).toBeLessThan(Number(fact(d, "rangeMax")!.value));
  });
  const employee = { employment: "employee" as const, income: 12000, ownMonthly: 300, employerMonthly: 900, returnPct: 7 };
  const self = { employment: "self-employed" as const, income: 12000, ownMonthly: 500, employerMonthly: 0, returnPct: 7 };

  it("tells an employee's money as two runs, which add up: own, employer, return, tax, left", () => {
    const b = d.bundles["keren-hishtalmut"]!;
    const years = studyYears(d, employee, 12);
    expect(years).toHaveLength(12);
    const y8 = years[7]!.slice!;
    expect(y8.own + y8.extra + y8.gain - y8.tax).toBeCloseTo(y8.net, 6);
    const terms = hishtalmutTerms(b, { employment: "employee", income: 12000, early: false });
    const own = runWith(b, { amount_now: 0, monthly_deposit: 300, "A-01": 7 }, 96, { terms: { ...terms, hishtalmut: { ...terms.hishtalmut!, salaryFollowsPrices: true } }, profile: { annualIncome: 144000 } })!;
    const emp = runWith(b, { amount_now: 0, monthly_deposit: 900, "A-01": 7 }, 96, { terms: { ...terms, hishtalmut: { ...terms.hishtalmut!, salaryFollowsPrices: true, money: "employer" } }, profile: { annualIncome: 144000 } })!;
    expect(y8.net).toBeCloseTo(own.real + emp.real, 6);
    // each month's deposit in today's money
    expect(y8.own).toBeCloseTo(96 * 300, -1);
    expect(y8.extra).toBeCloseTo(96 * 900, -1);
    expect(y8.gain).toBeGreaterThan(0);
  });
  it("taxes nothing from the lock's end while the deposits stay under the limits, and the employer's deposits before it", () => {
    const years = studyYears(d, employee, 12);
    for (let y = 6; y <= 12; y++) expect(years[y - 1]!.slice!.tax).toBeCloseTo(0, 6);
    expect(years[2]!.slice!.taxFromSalary).toBe(0); // under the ceiling, all of an early withdrawal's tax is paid at the withdrawal
    const y3 = years[2]!.slice!;
    expect(y3.tax).toBeGreaterThan(0.1 * y3.extra); // F-47: the employer's deposits are income, not only the gains
    expect(y3.own + y3.extra + y3.gain - y3.tax).toBeCloseTo(y3.net, 6);
    expect(years[2]!.runs).toHaveLength(2);
  });
  it("does not stack what was income when paid under the own gains of an early withdrawal", () => {
    const b = d.bundles["keren-hishtalmut"]!;
    const y = studyYear(b, 6, { ...employee, income: 35000, ownMonthly: 875, employerMonthly: 2625 }, 5);
    const [mine, employer] = y.runs;
    expect(employer!.detail.earlyEmployerDeposits!).toBeLessThan(employer!.detail.grossBalance! - employer!.detail.earlyGains!);
    // the same own run stacked on the whole balance is taxed more: the salary 35,000 case crosses a schedule's step between the two
    const t = hishtalmutTerms(b, { employment: "employee", income: 35000, early: true });
    const whole = runWith(b, { amount_now: 0, monthly_deposit: 875, "A-01": 7 }, 60, { terms: { ...t, hishtalmut: { ...t.hishtalmut!, salaryFollowsPrices: true } }, profile: { annualIncome: 420000, otherIncome: 420000 + employer!.detail.grossBalance! } })!;
    expect(mine!.taxAtExit).toBeLessThan(whole.taxAtExit);
  });
  it("stacks the own gains of an early withdrawal on the salary and what the employer's run paid out", () => {
    const b = d.bundles["keren-hishtalmut"]!;
    const low = studyYear(b, 6, { ...employee, employerMonthly: 0 }, 5).slice!;
    const high = studyYear(b, 6, employee, 5).slice!;
    expect(high.tax).toBeGreaterThan(low.tax);
  });
  it("taxes what is above a limit even after the lock", () => {
    const over = studyYears(d, { ...employee, ownMonthly: 840 }, 12); // 7% of the salary, the benefit stops at 2.5%
    expect(over[7]!.slice!.tax).toBeGreaterThan(0);
    const high = studyYears(d, { ...employee, income: 20000, ownMonthly: 500, employerMonthly: 1500 }, 12);
    const y8 = high[7]!.slice!;
    expect(y8.tax).toBeGreaterThan(0); // the employer's part above the ceiling is salary when paid (TXH-03)
    expect(y8.taxFromSalary).toBeGreaterThan(0); // most of it was paid along the way, and what is left is the tax on the gains at the withdrawal (TXH-11)
    expect(y8.taxFromSalary).toBeLessThan(y8.tax);
    expect(y8.own + y8.extra + y8.gain - y8.tax).toBeCloseTo(y8.net, 6);
  });
  it("moves with every input", () => {
    const base = studyYears(d, employee, 12)[9]!.slice!.net;
    expect(studyYears(d, { ...employee, ownMonthly: 200 }, 12)[9]!.slice!.net).toBeLessThan(base);
    expect(studyYears(d, { ...employee, employerMonthly: 600 }, 12)[9]!.slice!.net).toBeLessThan(base);
    expect(studyYears(d, { ...employee, returnPct: 3 }, 12)[9]!.slice!.net).toBeLessThan(base);
    expect(studyYears(d, { ...employee, returnPct: 1 }, 12)[9]!.slice!.gain).toBeLessThan(0);
    expect(studyYears(d, { ...employee, feePct: 1.5 }, 12)[9]!.slice!.net).toBeLessThan(base);
    expect(studyYears(d, { ...employee, feePct: 0.54 }, 12)[9]!.slice!.net).toBeCloseTo(base, 6); // the track's own fee, typed
    expect(fact(d, "feeCap")!.value).toBe(2);
    expect(studyRange(d, { ...employee, feePct: 1.5 }, 10).fund).toEqual(studyRange(d, employee, 10).fund); // the collected range does not move with the typed fee
  });
  it("gives a self-employed person no number before the lock ends (TXH-07 is not in the engine) and the tax back after it", () => {
    const years = studyYears(d, self, 12);
    for (let y = 1; y < 6; y++) expect(years[y - 1]).toEqual({ slice: null, gap: "self-employed-early", runs: [] });
    expect(d.gaps).toContain("selfEmployedEarly");
    const y10 = years[9]!.slice!;
    expect(y10.tax).toBe(0);
    expect(y10.extra).toBeGreaterThan(0);
    expect(y10.own).toBeCloseTo(120 * 500, -1);
    expect(y10.own + y10.extra + y10.gain).toBeCloseTo(y10.net, 6);
    expect(studyYears(d, { ...self, income: 30000 }, 12)[9]!.slice!.extra).toBeGreaterThan(y10.extra); // a higher bracket saves more
  });
  it("says where the reader's own deposits stand against the limit", () => {
    const stand = (c: Parameters<typeof studyYears>[1]) => studyStanding(d, c, studyYears(d, c, 12))!;
    const over = stand({ ...employee, income: 18000, ownMonthly: 450, employerMonthly: 1350 });
    expect(over.over[0]).toBeCloseTo(450 - 0.025 * 15712, 6);
    expect(over.over[1]).toBeCloseTo(1350 - 0.075 * 15712, 6);
    expect(over.grows).toBe(true);
    const crossing = stand({ ...employee, income: 14000, ownMonthly: 350, employerMonthly: 1050 });
    expect(crossing.over).toEqual([0, 0]);
    expect(crossing.firstOverYear).toBe(6);
    const room = stand({ ...employee, employerMonthly: 600 });
    expect(room.room[1]).toBeCloseTo(300, 6);
    expect(room.firstOverYear).toBeNull();
    const exact = stand(employee);
    expect(exact.room[1]).toBeCloseTo(0, 6);
    expect(exact.firstOverYear).toBeNull();
    expect(exact.grows).toBe(false);
    const self12 = stand(self);
    expect(self12.per).toBe("year");
    expect(self12.grows).toBe(false);
  });
  it("gives a self-employed person's room for a whole tax year, whatever the run date's month (F-97)", () => {
    // 15,000 a month of business income, 1,500 a month after the tax back: a year is 18,000, and the deduction (4.5% of 180,000 = 8,100,
    // TXH-05) gives back 20% of it (the 120,720 to 228,000 band, TXG-02), so 19,620 is deposited; the benefited amount is 20,566 (TXH-08)
    const c = { ...self, income: 15000, ownMonthly: 1500 };
    const st = studyStanding(d, c, studyYears(d, c, 12))!;
    expect(st.per).toBe("year");
    expect(st.over[0]).toBe(0);
    expect(st.room[0]).toBeCloseTo(946, 6);
    // the room holds the 1,620 back, valued at the brackets without credit points: the figure carries G-23; an employee's month holds none
    expect(st.flags).toEqual(["G-23"]);
    expect(studyStanding(d, employee, studyYears(d, employee, 12))!.flags).toEqual([]);
  });
  it("has no tax after the lock on an own deposit above the limit that earned less than prices rose", () => {
    const low = { ...employee, income: 10000, ownMonthly: 500, employerMonthly: 500, returnPct: 1 };
    const years = studyYears(d, low, 12);
    expect(studyStanding(d, low, years)!.over[0]).toBeCloseTo(250, 6);
    expect(taxedAfterLock(years, 6)).toBe(false);
    expect(taxedAfterLock(studyYears(d, { ...low, returnPct: 7 }, 12), 6)).toBe(true);
    expect(taxedAfterLock(studyYears(d, { ...employee, income: 20000, ownMonthly: 500, employerMonthly: 1500, returnPct: 1 }, 12), 6)).toBe(true); // the employer's part above the ceiling is salary when paid
  });
  it("gives the range over the collected fees and, for a self-employed person, the account's range (rule 3)", () => {
    const y = studyYears(d, employee, 12)[7]!.slice!;
    const r = studyRange(d, employee, 8);
    expect(r.fund!.low).toBeLessThanOrEqual(y.net);
    expect(r.fund!.high).toBeGreaterThanOrEqual(y.net);
    expect(r.account).toBeNull();
    const s = studyRange(d, self, 10);
    expect(s.fund!.high).toBeGreaterThan(s.fund!.low);
    expect(s.account!.net).toBeGreaterThanOrEqual(s.account!.range!.low);
    expect(s.account!.net).toBeLessThanOrEqual(s.account!.range!.high);
    expect(studyRange(d, self, 3).fund).toBeNull();
  });
});

describe("the guides' securities-account range and the indices page", () => {
  const bundle = buildIndicesBundle();
  const t = bundle.today;
  const money = (n: number) => enteredValue(n, "nis", t);
  const plan = { amountNow: 10000, monthly: 500, years: 10, grossReturn: 0.07, inflation: 0.02, age: null, income: null, values: { amount: money(10000), monthly: enteredValue(500, "nis_per_month", t), years: enteredValue(10, "years", t), returnV: enteredValue(7, "pct_per_year", t), inflation: enteredValue(2, "pct_per_year", t) } };
  const view = buildInvest({ bundle, index: indexById(bundle, "index-sp500")!, plan });
  // the fund the guides' brokerage account holds (P-05's), as the study fund's page names it
  const study = page("keren-hishtalmut").signature;
  const held = String(study ? fact(study, "fundNumber")?.value : "");
  const onFund = view.houses.flatMap((h) => h.entries.filter((e) => e.fund.number === held && e.price).map((e) => ({ id: h.provider.id, value: e.price!.valueN }))).sort((a, b) => b.value - a.value);
  it("keren-hishtalmut: counts the same houses and names the same pick", () => {
    const d = page("keren-hishtalmut").signature!;
    expect(fact(d, "brokerCount")!.value).toBe(onFund.length);
    const best = String(fact(d, "brokerBestName")!.value);
    expect(onFund[0]!.id).toBe("psagot");
    expect(best).toContain("פסגות");
  });
  it("prices the pick the same on both pages", () => {
    const run = runWith(page("keren-hishtalmut").signature!.bundles["brokerage-best"]!, entered(10000, 500), 120)!;
    expect(Math.abs(run.real - onFund[0]!.value) / onFund[0]!.value).toBeLessThan(0.001);
  });
});

describe("pensions", () => {
  const general = page("pension-general").signature!;
  it("splits the deposit at the legal minimum rates on the insured wage (PEN-03, PEN-04)", () => {
    const m = pensionModel(general, "pension-general", { salary: 12000, years: 10, insurancePct: null })!;
    expect(m.wage).toBe(12000);
    expect(m.you).toBeCloseTo(720, 9);
    expect(m.employer).toBeCloseTo(780, 9);
    expect(m.severance).toBeCloseTo(720, 9);
    expect(m.total).toBeCloseTo(2220, 9);
    const high = pensionModel(general, "pension-general", { salary: 30000, years: 10, insurancePct: null })!;
    expect(high.wage).toBe(Number(fact(general, "avgWage")!.value));
    expect(high.you).toBeCloseTo(0.06 * high.wage, 9);
  });
  it("returns the credit on the person's own part, by F-31 below the beneficiary threshold and F-32 above it (TXP-01 to TXP-04)", () => {
    const low = pensionModel(general, "pension-general", { salary: 8000, years: 10, insurancePct: null })!;
    expect(low.relief.beneficiary).toBe(false);
    expect(low.relief.formula).toBe("F-31");
    expect(low.relief.monthly).toBeCloseTo(0.35 * low.you, 9); // under the credited cap: 35% of what was paid
    const mid = pensionModel(general, "pension-general", { salary: 12000, years: 10, insurancePct: null })!;
    expect(mid.relief.beneficiary).toBe(true); // 26,640 a year of deposits reach the 26,436 threshold
    expect(mid.relief.formula).toBe("F-32");
    expect(mid.relief.monthly).toBeCloseTo((0.35 * 0.07 * 116400) / 12, 6); // credited up to 7% of the eligible income (TXP-02)
    expect(mid.netYou).toBeCloseTo(mid.you - mid.relief.monthly, 9);
  });
  it("caps the credit at the year's tax, a tax without credit points, and carries the flags that say so (TXP-01, TXP OQ20, G-23)", () => {
    // the deposit is 6% of the salary, so 35% of it stays far below the 10% first band: the cap does not bind, the flags stand
    const m = pensionModel(general, "pension-general", { salary: 4000, years: 10, insurancePct: null })!;
    expect(m.relief.monthly).toBeCloseTo(0.35 * m.you, 9);
    expect(m.relief.flags).toEqual(["G-23", "TXP-OQ20"]);
  });
  it("lets the engine's F-30 find the same gross deposit, so the balance is the ledger's", () => {
    const annuity = page("provident-for-annuity").signature!;
    const b = annuity.bundles["provident-for-annuity"]!;
    const m = pensionModel(annuity, "provident-for-annuity", { salary: 12000, years: 10, insurancePct: null })!;
    const plan = runInputs(
      b.record,
      [b.p05],
      { ...b.terms, pension: { employment: "employee", monthlySalary: 12000, existingEmployeeRate: 0, employer: { pensionRate: 0.065, severanceRate: 0.06 } } },
      { entered: { amount_now: enteredValue(0, "nis", b.runDate), monthly_deposit: enteredValue(m.netYou, "nis_per_month", b.runDate) }, profile: { annualIncome: 144000 }, scenarioIncome: true, firstMonth: calendarMonthOf(b.runDate) },
    );
    expect(plan.run).toBe("runPension");
    if (plan.run !== "runPension") return;
    plan.input.goal.contributions = "nominal";
    const run = runPlanned(plan, { rules: b.rules, runDate: b.runDate }) as ReturnType<typeof runPlanned> & { deposits: number[] };
    // the same gross deposit while the caps are frozen (2026 and 2027); from 2028 the eligible-income cap grows with the CPI (F-119),
    // so the same net outlay earns more credit and buys a larger gross deposit, up to the salary's 7%. Month 1 is the run date's month, so
    // 2028 starts on the calendar's 1 January, not 24 months after the run date
    const yearOf = (m0: number) => Number(b.runDate.slice(0, 4)) + taxYearOf(m0, calendarMonthOf(b.runDate)) - 1;
    const first2028 = Array.from({ length: 120 }, (_, i) => i + 1).find((m0) => yearOf(m0) === 2028)!;
    expect(first2028).toBe(26 - calendarMonthOf(b.runDate) - 12 * (Number(b.runDate.slice(0, 4)) - 2026));
    // the run date's own tax year holds only the months from the run date, and the year's cap is the whole year's (F-31), so its few
    // deposits are credited in full and the same net outlay buys a larger gross deposit there; a whole frozen year buys the drawing's
    const first2027 = Array.from({ length: 120 }, (_, i) => i + 1).find((m0) => yearOf(m0) === 2027)!;
    for (let m0 = 1; m0 < first2027; m0++) expect(run.deposits[m0]).toBeGreaterThanOrEqual(m.you - 1e-6);
    for (let m0 = first2027; m0 < first2028; m0++) expect(run.deposits[m0]).toBeCloseTo(m.you, 6);
    for (let m0 = first2028; m0 <= 120; m0++) expect(run.deposits[m0]).toBeGreaterThan(m.you);
    expect(run.detail.grossDeposits).toBeGreaterThan(m.you * 12 * 10);
    expect(m.balance!.real).toBeGreaterThan(0);
    // the balance carries what its runs rest on: the caps grown from 2028 (G-36) and the credit at a tax without credit points (TXP OQ20, G-23)
    const balance = m.balance;
    if (!balance) throw new Error("the model has no balance");
    expect(balance.flags.map((f) => f.code)).toEqual(expect.arrayContaining(["G-36", "TXP-OQ20", "G-23"]));
    // each as the run records it, a code with the month it applies from where the run gives one, so the figure can keep that month
    for (const f of balance.flags) expect(typeof f, String(f.code)).toBe("object");
    expect(m.general).toBeNull();
  });
  it("gives the same balance at every salary from the average wage up, since the deposits are the same and nothing is above TXP-10's limit", () => {
    const annuity = page("provident-for-annuity").signature!;
    const book = ruleBook({ rules: annuity.bundles["provident-for-annuity"]!.rules, runDate: annuity.bundles["provident-for-annuity"]!.runDate });
    const average = book.amount("PEN-04", "average_wage");
    const at = (salary: number) => pensionModel(annuity, "provident-for-annuity", { salary, years: 10, insurancePct: null })!;
    const base = at(average);
    for (const salary of [30000, 50000, 100000]) {
      const m = at(salary);
      expect(m.total).toBeCloseTo(base.total, 9);
      expect(m.balance!.real).toBeCloseTo(base.balance!.real, 6);
    }
  });
  it("has no insurance for a provident fund for annuity (PEN-35), and no balance where no track is named", () => {
    const annuity = page("provident-for-annuity").signature!;
    const a = pensionModel(annuity, "provident-for-annuity", { salary: 12000, years: 10, insurancePct: 0.5 })!;
    expect(a.insuranceMonthly).toBeNull();
    expect(a.balance!.real).toBeGreaterThan(0);
    const comp = page("pension-comprehensive").signature!;
    const c = pensionModel(comp, "pension-comprehensive", { salary: 12000, years: 10, insurancePct: null })!;
    expect(c.balance).toBeNull();
    expect(c.balanceGap).toBe("no-fees");
    expect(c.you).toBeCloseTo(720, 9); // the deposit split needs no track
    expect(comp.gaps).toContain("pensionTrack");
    expect(general.gaps).toContain("annuityFactors");
    // the insurance is F-53 on the whole deposit, in a pension fund
    expect(pensionModel(comp, "pension-comprehensive", { salary: 12000, years: 10, insurancePct: 0.3 })!.insuranceMonthly).toBeCloseTo(0.003 * c.total, 9);
  });
  it("sends the general fund only the deposit above the comprehensive fund's ceiling, which the minimum rates never reach (PEN-10, PEN-08)", () => {
    const ceiling = Number(fact(general, "comprehensiveCeiling")!.value);
    expect(ceiling).toBeCloseTo(5645.29, 2);
    for (const salary of [4000, 12000, 30000, 60000]) {
      const m = pensionModel(general, "pension-general", { salary, years: 10, insurancePct: 0.5 })!;
      expect(m.total).toBeLessThan(ceiling);
      expect(m.general).toEqual({ ceiling, toGeneral: 0 });
      expect(m.balance).toBeNull();
      expect(m.balanceGap).toBe("below-ceiling");
      expect(m.insuranceMonthly).toBeNull();
      expect(m.rules).toContain("PEN-08");
    }
    expect(general.ruleIds).toEqual(expect.arrayContaining(["PEN-08", "PEN-10"]));
  });
  it("gives no general-fund balance for an excess, since the rule base does not divide it between the parts", () => {
    const b = general.bundles["pension-general"]!;
    // a ceiling under the deposit, as a change in the ceiling or the rates would bring
    const lower = b.rules.map((r) => (r.id === "PEN-08" ? { ...r, figures: { ...r.figures, monthly_deposit_ceiling: { ...(r.figures?.monthly_deposit_ceiling as object), value: 2000 } } } : r)) as typeof b.rules;
    const d = { ...general, bundles: { ...general.bundles, "pension-general": { ...b, rules: lower } } };
    const m = pensionModel(d, "pension-general", { salary: 12000, years: 10, insurancePct: null })!;
    expect(m.general!.ceiling).toBe(2000);
    expect(m.general!.toGeneral).toBeCloseTo(m.total - 2000, 9);
    expect(m.balance).toBeNull();
    expect(m.balanceGap).toBe("general-split");
  });
});

describe("the provident guides' own timelines at the slider's ends", () => {
  it("runs with no monthly deposit, and with nothing at all, on the rules the page ships (a discount that ends after deposits stop reads PF-14)", () => {
    for (const id of ["kupat-gemel-lehashkaa", "keren-hishtalmut"]) {
      const b = page(id).bundle!;
      for (const entered of [{ monthly_deposit: 0 }, { amount_now: 0, monthly_deposit: 0 }, { monthly_deposit: 10000 }]) {
        for (const age of [null, 65]) {
          const t = runTimeline(b, { entered, age });
          expect(t.kind === "failed" ? `${id} ${JSON.stringify(entered)} ${age}: ${t.message}` : "ok").toBe("ok");
        }
      }
    }
    expect(page("kupat-gemel-lehashkaa").bundle!.rules.map((r) => r.id)).toContain("PF-14");
  });
});

describe("a timeline its open question stops", () => {
  it("names the question with the rule, for the band to open its card (KGL OQ15)", () => {
    // 6,970 a month into a kupat gemel lehashkaa at −1%: 83,640 a year, under 2026's ceiling and over 2027's lowered one, so the readings
    // route different amounts and the drawing stops on KGL-03 with the question
    const t = runTimeline(page("kupat-gemel-lehashkaa").bundle!, { entered: { amount_now: 0, monthly_deposit: 6_970, "A-02": -1 } as never, age: null });
    expect(t).toMatchObject({ kind: "blocked", ruleId: "KGL-03", question: "KGL OQ15" });
  });

  it("names the method gap with the rule where no reading of the case exists, for the band to show its line (G-38)", () => {
    // No page runs child savings today, whose CS-03 stops at a fall (F-54). A page's bundle with its surtax threshold linked every 1 January
    // instead of frozen meets the same case: at −1% the threshold for a later year has no reading, and the drawing stops on TXG-09 naming
    // G-38, whether the run throws (a deposit) or its ledger lists it (a brokerage account).
    const linkedSurtax = (id: string) => {
      const b = page(id).bundle!;
      const rules = b.rules.map((r) =>
        r.id === "TXG-09" ? { ...r, figures: { ...r.figures, threshold: { ...(r.figures?.threshold as object), update_rule: "cpi-linked 1 jan" } } } : r,
      ) as typeof b.rules;
      return { ...b, rules };
    };
    for (const id of ["bank-deposit", "brokerage-account"]) {
      const t = runTimeline(linkedSurtax(id), { entered: { "A-02": -1 } as never, age: null });
      expect(t, id).toMatchObject({ kind: "blocked", ruleId: "TXG-09", gap: "G-38" });
      expect(t, id).not.toHaveProperty("question");
    }
    expect(flags["G-38"]).toBeTruthy();
  });
});

describe("the study fund's wait figures (F-96)", () => {
  it("count only the income tax at the withdrawal, not what the salary pays on the employer's money above the limit, at a salary above 15,712", () => {
    const d = page("keren-hishtalmut").signature!;
    const income = 40000;
    const plan = { employment: "employee" as const, income, ownMonthly: income * 0.025, employerMonthly: income * 0.075, returnPct: 7, feePct: null };
    const years = studyYears(d, plan, 12);
    const lock = Number(fact(d, "lockYears")!.value);
    const at = years[lock - 2]!.slice!;
    const end = years[lock - 1]!.slice!;
    // the salary pays tax on the excess every year, so the lock year carries more of it than the year before
    expect(end.taxFromSalary).toBeGreaterThan(at.taxFromSalary);
    expect(at.taxFromSalary).toBeGreaterThan(0);
    const w = waitFigures(at, end);
    expect(w.saved).toBeCloseTo(at.tax - at.taxFromSalary - (end.tax - end.taxFromSalary), 6);
    expect(w.saved).toBeGreaterThan(0);
    // the whole tax's difference would understate it by the salary-paid tax of the year waited
    expect(w.saved).toBeGreaterThan(at.tax - end.tax);
    expect(w.more).toBeCloseTo(end.net + end.taxFromSalary - end.own - end.extra - (at.net + at.taxFromSalary - at.own - at.extra), 6);
  });
});

describe("the securities account's guide names the example's fund from its record", () => {
  it("the cost inside the fund is said of P-05's fund, by the name its record gives", () => {
    const name = loadFunds().find((f) => f.id === p05Fund)?.names.he[0];
    if (!name) throw new Error(`P-05's fund ${p05Fund} has a record with a Hebrew name`);
    const data = page("brokerage-account");
    expect(data.exampleFund).toBe(name);
    const use = productContent("brokerage-account")?.use;
    if (!use) throw new Error("the securities account's guide has a use section");
    const out = html(createElement(Fragment, null, use({ figure: () => null, exampleFund: data.exampleFund })));
    // a Hebrew name laid out right to left whatever letter it starts with, its index's name kept with its number (MixedName)
    expect(out).toContain(`<bdi dir="rtl">${keepIndexWhole(name).replace(/&/g, "&amp;")}</bdi>`);
  });
});
