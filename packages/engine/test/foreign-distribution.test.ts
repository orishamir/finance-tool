// F-20, product D85: a foreign fund's distribution is taxed on the site's reading that it is a dividend, whatever the fund's legal form
// (TXF open question 19): 25% in Israel (TXF-08), the foreign tax withheld from it credited up to that (TXF-17, TXF-18). The rates are
// the rule base's: TXF-08's 25%, TXF-12's 25% for a US fund with a W-8BEN, TXF-13's 30% without one, Ireland's nothing (TXF-28),
// Luxembourg's nothing (TXF-62), whose subscription tax on the fund its yearly fee already holds (TXF-65).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { fundRecord, legalStructures } from "@finance-tool/schema";
import { beforeTax, fundOf, runSecurities, securitiesBlockedBy, waitingReal, type Fund, type SecuritiesInput } from "../src/index.ts";
import { context, loadRules } from "./golden/harness.ts";

const ctx = context(loadRules());
const codes = (r: { readonly flags: readonly { readonly code: string }[] }) => r.flags.map((f) => f.code);

const ISRAELI = 0.25;
const CASES: { name: string; fund: Partial<Fund>; w: number }[] = [
  { name: "a US fund with a W-8BEN", fund: { domicile: "us", w8ben: true }, w: 0.25 },
  { name: "a US fund without one", fund: { domicile: "us", w8ben: false }, w: 0.3 },
  { name: "an Irish fund", fund: { domicile: "ireland" }, w: 0 },
  { name: "a Luxembourg fund", fund: { domicile: "luxembourg" }, w: 0 },
];

/** No cost anywhere, so a month's value before its distribution is the accumulating run's balance in that month. */
const input = (fund: Fund, months: number): SecuritiesInput => ({
  goal: { amountNow: 100_000, monthly: 0, months },
  market: { grossReturn: 0.06, returnIn: "instrument", inflation: 0.025, fxChange: 0 },
  fund,
  tariff: { currency: { code: "USD", startRate: 3.5 } },
  profile: {},
});

describe("a foreign fund's distribution, taxed on the site's reading that it is a dividend (F-20, D85, TXF open question 19)", () => {
  const yearly = 0.02;
  const perYear = 4;
  for (const kind of ["foreign-fund", "tase-foreign-fund"] as const) {
    for (const c of CASES) {
      const base: Fund = { kind, drag: {}, ...c.fund, ...(kind === "tase-foreign-fund" ? { recordCurrency: "USD" } : {}) };
      const paying: Fund = { ...base, distribution: { yield: yearly, perYear } };

      it(`${kind}, ${c.name}: one distribution pays max(0, 25% − min(w, 25%)) of it in Israel and w abroad`, () => {
        // three months: the only distribution is in month 3, before any tax has touched the holding
        const accumulating = runSecurities(input(base, 3), ctx);
        const month3 = accumulating.series[3];
        if (!month3) throw new Error("a three-month run has a month 3");
        const dist = month3.balance * (yearly / perYear);
        expect(dist).toBeGreaterThan(0);
        const r = runSecurities(input(paying, 3), ctx);
        const credit = Math.min(c.w * dist, ISRAELI * dist);
        expect(r.detail.foreignTax).toBeCloseTo(c.w * dist, 6);
        expect(r.detail.israeliTaxOnDistributions).toBeCloseTo(Math.max(0, ISRAELI * dist - credit), 6);
      });

      it(`${kind}, ${c.name}: over many distributions, each pays the same shares, and the run is ranked with the reading's label`, () => {
        expect(securitiesBlockedBy(paying, ctx)).toBeNull();
        const r = runSecurities(input(paying, 60), ctx);
        const israeliShare = Math.max(0, ISRAELI - Math.min(c.w, ISRAELI));
        // the taxes are the same share of every distribution, so of their sum: the Israeli part beside the foreign one
        const { israeliTaxOnDistributions: israeli = Number.NaN, foreignTax: foreign = Number.NaN } = r.detail;
        if (c.w > 0) expect(israeli).toBeCloseTo((israeliShare / c.w) * foreign, 6);
        else expect(r.detail.foreignTax).toBe(0);
        if (c.w >= ISRAELI) expect(israeli).toBe(0);
        expect(israeli + foreign).toBeGreaterThan(0);
        expect(r.outcome).toEqual({ code: "eligible" });
        expect(r.labels).toContainEqual({ code: "reading", ruleId: "TXF-08" });
        expect(codes(r)).not.toContain("TXF-OQ19");
        // the reading is the distribution's: a fund that pays nothing out carries no label on TXF-08
        expect(runSecurities(input(base, 60), ctx).labels.some((l) => l.ruleId === "TXF-08")).toBe(false);
      });
    }
  }

  it("a Luxembourg fund's distribution cites TXF-62 and is taxed as its Irish twin's, which cites TXF-28", () => {
    for (const kind of ["foreign-fund", "tase-foreign-fund"] as const) {
      const twin = (domicile: "ireland" | "luxembourg"): Fund => ({ kind, drag: {}, domicile, distribution: { yield: yearly, perYear }, ...(kind === "tase-foreign-fund" ? { recordCurrency: "USD" } : {}) });
      const lu = runSecurities(input(twin("luxembourg"), 60), ctx);
      const ie = runSecurities(input(twin("ireland"), 60), ctx);
      expect(lu.rules.map((u) => u.id), kind).toContain("TXF-62");
      expect(lu.rules.map((u) => u.id), kind).not.toContain("TXF-28");
      expect(lu.detail, kind).toEqual(ie.detail);
      expect(lu.series, kind).toEqual(ie.series);
    }
  });

  it("a Luxembourg fund's run, paying out or not, reads the subscription tax on its fee line as changing nothing and flags nothing for it, so it runs as its Irish twin (TXF-65)", () => {
    for (const kind of ["foreign-fund", "tase-foreign-fund"] as const) {
      for (const distribution of [undefined, { yield: yearly, perYear }]) {
        const fund = (domicile: "ireland" | "luxembourg"): Fund => ({ kind, drag: { management: 0.002 }, domicile, ...(distribution ? { distribution } : {}), ...(kind === "tase-foreign-fund" ? { recordCurrency: "USD" } : {}) });
        const lu = runSecurities(input(fund("luxembourg"), 60), ctx);
        const ie = runSecurities(input(fund("ireland"), 60), ctx);
        const what = `${kind}, ${distribution ? "distributing" : "accumulating"}`;
        // the tax is inside the fund's yearly fee (its TER or ongoing charges), so the rule is read on that line and changes nothing
        expect(lu.rules.find((u) => u.id === "TXF-65")?.uses, what).toEqual([{ part: "fees", line: "fund", changed: false, figures: [] }]);
        expect(codes(lu), what).not.toContain("TXF-65");
        expect(lu.series, what).toEqual(ie.series);
        expect(ie.rules.map((u) => u.id), what).not.toContain("TXF-65");
      }
    }
  });

  it("a fund the person typed carries the same label: the reading is the run's, not a check on where the fund came from", () => {
    const typed: Fund = { kind: "tase-foreign-fund", drag: {}, domicile: "us", w8ben: true, recordCurrency: "USD", notKnown: "documents", distribution: { yield: yearly, perYear } };
    const r = runSecurities(input(typed, 60), ctx);
    expect(r.labels).toContainEqual({ code: "reading", ruleId: "TXF-08" });
    expect(r.detail.israeliTaxOnDistributions).toBe(0);
  });

  // a fund organised as a company pays a dividend, which TXF-08 taxes: settled, so no reading; any other form, or none known, is read
  for (const form of [...legalStructures, undefined]) {
    it(`a fund whose document names its form ${form ?? "nowhere"} ${form === "company" ? "cites TXF-08 with no label" : "carries the reading of TXF-08"}`, () => {
      const f: Fund = { kind: "foreign-fund", drag: {}, domicile: "us", w8ben: true, distribution: { yield: yearly, perYear }, ...(form ? { legalStructure: form } : {}) };
      const r = runSecurities(input(f, 60), ctx);
      expect(r.rules.map((u) => u.id)).toContain("TXF-08");
      expect(r.labels.some((l) => l.ruleId === "TXF-08")).toBe(form !== "company");
      if (form !== "company") expect(r.labels).toContainEqual({ code: "reading", ruleId: "TXF-08" });
      // the form changes the label, never the figure
      expect(r.real).toBe(runSecurities(input({ ...f, legalStructure: "statutory-trust" }, 60), ctx).real);
    });
  }

  it("a US fund with no entry runs with the W-8BEN given (D121), and one entered as not given pays 30% and loses the 5% over the credit", () => {
    const us: Fund = { kind: "foreign-fund", drag: {}, domicile: "us", distribution: { yield: yearly, perYear } };
    const month3 = runSecurities(input({ ...us, distribution: undefined }, 3), ctx).series[3];
    if (!month3) throw new Error("a three-month run has a month 3");
    const dist = month3.balance * (yearly / perYear);
    const assumed = runSecurities(input(us, 3), ctx);
    expect(assumed.detail).toMatchObject({ israeliTaxOnDistributions: 0 });
    expect(assumed.detail.foreignTax).toBeCloseTo(0.25 * dist, 6);
    expect(assumed.real).toBe(runSecurities(input({ ...us, w8ben: true }, 3), ctx).real);
    expect(assumed.rules.map((u) => u.id)).toEqual(expect.arrayContaining(["TXF-12", "TXF-13"]));
    const notGiven = runSecurities(input({ ...us, w8ben: false }, 3), ctx);
    expect(notGiven.detail.foreignTax).toBeCloseTo(0.3 * dist, 6);
    expect(notGiven.detail.israeliTaxOnDistributions).toBe(0);
    // the 5% the credit does not reach is lost: the taxes on the distribution are 30% of it, not 25%
    expect(notGiven.taxDuring - assumed.taxDuring).toBeCloseTo(0.05 * dist, 6);
  });

  it("a company that follows a bond index keeps the reading: whether its distribution is interest or a dividend is TXF open question 14", () => {
    const company: Fund = { kind: "foreign-fund", drag: {}, domicile: "ireland", legalStructure: "company", distribution: { yield: yearly, perYear } };
    const labelled = (f: Fund) => runSecurities(input(f, 60), ctx).labels.some((l) => l.code === "reading" && l.ruleId === "TXF-08");
    expect(labelled({ ...company, exposureKind: "equity_index" })).toBe(false);
    expect(labelled(company)).toBe(false);
    expect(labelled({ ...company, exposureKind: "bond_index" })).toBe(true);
    expect(fundOf(fundRecord.parse(JSON.parse(readFileSync(new URL("../../../data/funds/ie00b5bmr087@2026-11-07.json", import.meta.url), "utf8"))), "foreign-fund", { exposureKind: "bond_index" }).fund.exposureKind).toBe("bond_index");
  });

  it("a record's legal structure reaches the run: a company-form record runs with its form, one with none with none (fundOf)", () => {
    const read = (f: string) => fundRecord.parse(JSON.parse(readFileSync(new URL(`../../../data/funds/${f}.json`, import.meta.url), "utf8")));
    const company = read("ie00b5bmr087@2026-11-07");
    expect(company.legal_structure?.form).toBe("company");
    expect(fundOf(company, "foreign-fund").fund.legalStructure).toBe("company");
    const { legal_structure: _form, ...unknown } = company;
    expect(fundOf(unknown, "foreign-fund").fund.legalStructure).toBeUndefined();
  });

});

describe("F-91, F-109: the cash waiting for a whole unit of a fund that pays out is carried at what the holder keeps", () => {
  // an account that charges nothing: bought in whole units, the run leaves less than bought by amount only by what the waiting cash missed
  // (W), which is the whole of the account's cost, so its fees are nothing. Carried at the fund's return before the tax on its
  // distributions, W would count a tax the waiting cash never paid.
  const fund = (over: Partial<Fund>): Fund => ({ kind: "foreign-fund", drag: { management: 0.0003 }, domicile: "us", w8ben: true, distribution: { yield: 0.02, perYear: 4 }, ...over });
  const plan = (f: Fund, units: boolean): SecuritiesInput => ({
    goal: { amountNow: 10_000, monthly: 500, months: 120 },
    market: { grossReturn: 0.07, returnIn: "instrument", inflation: 0.02, fxChange: 0 },
    fund: f,
    tariff: { currency: { code: "USD", startRate: 3.5 } },
    profile: {},
    ...(units ? { wholeUnits: { price: 2_400 } } : {}),
  });
  for (const [name, f] of [
    ["a US fund, its tax taken in the US", fund({})],
    ["an Irish fund, its tax taken in Israel", fund({ domicile: "ireland" })],
    ["a fund paying 6% a year", fund({ distribution: { yield: 0.06, perYear: 4 } })],
    ["a fund that pays nothing out", fund({ distribution: undefined })],
  ] as const) {
    it(`${name}: the account's cost is the waiting cash alone`, () => {
      const byAmount = runSecurities(plan(f, false), ctx);
      const inUnits = runSecurities(plan(f, true), ctx);
      const w = waitingReal(inUnits);
      if (w === null) throw new Error("a run in whole units reports its waiting cash");
      expect(w).toBeGreaterThan(0);
      const cost = beforeTax(byAmount) - beforeTax(inUnits);
      expect(Math.abs(cost - w), `cost ${cost} w ${w}`).toBeLessThan(0.01);
    });
  }
});
