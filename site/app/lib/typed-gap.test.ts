// A gap to its index the person enters for a fund they type (F-92 (a)): it runs on F-92 (b) and F-133 (b) as a collected fund's years do, so
// a typed fund with a collected fund's facts runs to the collected fund's figure. The expected gaps are the means of the records' own yearly
// figures (data/funds/), worked out here; the expected figures are the collected records' own runs, never what the typed run printed.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { FundRecord } from "@finance-tool/schema";
import { comparedGapOf, gapListOf } from "@finance-tool/engine";
import { customFundGaps, fundDraftOf, fundFromDraft, recordOfFund, validCustomFunds, withCustomEntries, type BuyAt, type CustomFund, type FundDraft } from "./custom-entries";
import { fundWayAt, indexById, reportGapFigure, type FundWay, type WayPrice } from "./invest";
import { buildIndicesBundle } from "./providers.server";
import type { WorkbenchInputs } from "./providers";
import { entered } from "./value";

const bundle = buildIndicesBundle();
const t = bundle.today;
const plan: WorkbenchInputs = {
  amountNow: 20_000, monthly: 1_000, years: 15, grossReturn: 0.06, inflation: 0.02, age: null, income: null,
  values: { amount: entered(20_000, "nis", t), monthly: entered(1_000, "nis_per_month", t), years: entered(15, "years", t), returnV: entered(6, "pct_per_year", t), inflation: entered(2, "pct_per_year", t) },
};
const SP = "index-sp500";

function must<T>(v: T | null | undefined, what: string): T {
  if (v === null || v === undefined) throw new Error(`missing: ${what}`);
  return v;
}

const record = (file: string): FundRecord => JSON.parse(readFileSync(new URL(`../../../data/funds/${file}`, import.meta.url), "utf8")) as FundRecord;
const invesco = record("ie00b3ycgj38@2026-11-29.json");
const ishares = record("ie00b5bmr087@2026-11-07.json");

/** F-92 (a): the mean of a record's yearly gaps, fund less index, percent a year. */
const meanGap = (r: FundRecord) => {
  const ys = must(r.tracking_record, `${r.id}'s years`).years;
  return ys.reduce((a, y) => a + (y.fund_pct - y.tracking_pct), 0) / ys.length;
};

/** A fund typed with a collected record's facts: bought in Europe in dollars, Irish, accumulating, at its yearly fee and unit price. */
const typedLike = (r: FundRecord, more: Partial<Omit<FundDraft, "buyAt">>, id = `custom-fund-${r.id}`, buyAt: BuyAt = "europe-usd"): CustomFund =>
  fundFromDraft(
    {
      ...fundDraftOf(null, { buyAt, country: "IE" }),
      buyAt,
      name: id,
      fixed: must(r.fees.fixed_management?.value as number | undefined, "the yearly fee"),
      payout: "accumulating",
      hedged: false,
      tracking: r.replication?.method === "swap" ? "swap" : "physical",
      unitPrice: { value: must(r.share_price?.value as number | undefined, "the unit price"), unit: "usd" },
      ...more,
    },
    id,
    SP,
    t,
    "USD",
  );

const priced = (w: FundWay) => Object.fromEntries(Object.entries(w.byHouse).flatMap(([h, at]) => ("valueN" in at ? [[h, (at as WayPrice).valueN]] : [])));
const sp = must(indexById(bundle, SP), "the S&P 500");
const wayOf = (f: CustomFund | null, fundId: string) => {
  const b = f ? withCustomEntries(bundle, [f]) : bundle;
  return must(fundWayAt({ bundle: b, index: must(indexById(b, SP), "the S&P 500"), plan, fundId }), fundId);
};

describe("a typed fund with a collected fund's facts and its mean gap runs to the collected fund's figure (F-92 (a), (b), F-133 (b))", () => {
  for (const [name, r] of [["Invesco's S&P 500 swap fund (ie00b3ycgj38)", invesco], ["iShares' S&P 500 fund that holds the shares (ie00b5bmr087)", ishares]] as const) {
    it(name, () => {
      const typed = typedLike(r, { gap: meanGap(r), gapDividends: "net" });
      const collected = priced(wayOf(null, r.id));
      const mine = priced(wayOf(typed, typed.id));
      expect(Object.keys(collected).length).toBeGreaterThan(0);
      expect(Object.keys(mine).sort()).toEqual(Object.keys(collected).sort());
      for (const [house, v] of Object.entries(collected)) expect(mine[house], house).toBeCloseTo(v, 6);
    });
  }

  it("A-07 from the entered gap is the collected record's A-07 from its years, and it comes from the gap entered, not from the site's reading", () => {
    const typed = typedLike(invesco, { gap: meanGap(invesco), gapDividends: "net" });
    const b = withCustomEntries(bundle, [typed]);
    const rec = must(b.funds.find((f) => f.id === typed.id), "the typed record");
    const mine = must(reportGapFigure(b, rec, gapListOf(rec, sp.exposure ?? undefined, [])), "the typed fund's A-07");
    const theirs = must(reportGapFigure(bundle, invesco, gapListOf(invesco, sp.exposure ?? undefined, bundle.funds.filter((f) => f.exposure_id === SP))), "Invesco's A-07");
    expect(mine.value.value).toBeCloseTo(theirs.value.value as number, 9);
    expect(mine.value.computed_from?.formula).toBe("F-133");
    expect(mine.value.doubt).toBeUndefined();
  });
});

describe("a gap left empty changes nothing; one whose index's version is not said runs as net", () => {
  it("an empty gap runs as a fund saved before the question was asked", () => {
    const empty = typedLike(invesco, {});
    expect(empty.gap).toBeUndefined();
    expect(recordOfFund(empty, "USD").entered_gap).toBeUndefined();
    const { gap: _gap, gapDividends: _d, ...older } = fundDraftOf(empty);
    const before = fundFromDraft({ ...fundDraftOf(null, { buyAt: "europe-usd", country: "IE" }), ...older, buyAt: "europe-usd" }, empty.id, SP, t, "USD");
    expect(priced(wayOf(empty, empty.id))).toEqual(priced(wayOf(before, before.id)));
  });

  it("\"not sure\" runs as net, and the net reading never leaves the holder more than the gross one", () => {
    // on the S&P 500 a gross gap is not compared (F-92 (d)): it runs as no gap, where the swap's deduction is the site's reading (F-133 (a))
    const g = meanGap(invesco);
    const net = priced(wayOf(typedLike(invesco, { gap: g, gapDividends: "net" }), `custom-fund-${invesco.id}`));
    const unsure = priced(wayOf(typedLike(invesco, { gap: g, gapDividends: "unsure" }), `custom-fund-${invesco.id}`));
    expect(unsure).toEqual(net);
  });

  it("where F-92 (d) compares a gross gap (an exempt Israeli fund on TA-125), the net reading leaves the holder no more than the gross one", () => {
    // F-133 (b) charges `max(w, s + D)` against a net index and (c) `max(0, s)` against a gross one, with D ≥ 0 and w ≥ 0
    const TA = "index-ta125";
    const israeli = (gapDividends: FundDraft["gapDividends"], gap: number) =>
      fundFromDraft({ ...fundDraftOf(null, { buyAt: "tase", country: "IL" }, true), buyAt: "tase", name: "custom-fund-ta", fixed: 0.25, variable: 0.1, trustee: 0.02, payout: "accumulating", hedged: false, tracking: "physical", gap, gapDividends }, "custom-fund-ta", TA, t, "NIS");
    for (const gap of [-1, -0.2, 0.3]) {
      const value = (d: FundDraft["gapDividends"]) => {
        const f = israeli(d, gap);
        const b = withCustomEntries(bundle, [f]);
        return priced(must(fundWayAt({ bundle: b, index: must(indexById(b, TA), "TA-125"), plan, fundId: f.id }), f.id));
      };
      const net = value("net"), gross = value("gross"), unsure = value("unsure");
      expect(Object.keys(net).length).toBeGreaterThan(0);
      expect(unsure).toEqual(net);
      for (const [house, v] of Object.entries(net)) expect(v, `${gap} at ${house}`).toBeLessThanOrEqual(must(gross[house], `${house} gross`) + 1e-6);
    }
  });

  it("\"not sure\" carries the site's cautious reading on A-07, \"net\" none", () => {
    const run = (gapDividends: FundDraft["gapDividends"]) => {
      const typed = typedLike(invesco, { gap: -0.5, gapDividends });
      const b = withCustomEntries(bundle, [typed]);
      const rec = must(b.funds.find((f) => f.id === typed.id), "the typed record");
      return must(reportGapFigure(b, rec, gapListOf(rec, sp.exposure ?? undefined, [])), "A-07").value;
    };
    expect(run("unsure").doubt).toMatch(/גרסת הנטו/);
    expect(run("net").doubt).toBeUndefined();
    expect(run("unsure").value).toBe(run("net").value);
  });
});

describe("a typed hedged fund is priced on a gap entered that F-92 (d) compares (F-92 (c))", () => {
  it("none entered, or one against a gross index, has no price; one against the net index has", () => {
    const hedged = (more: Partial<Omit<FundDraft, "buyAt">>) => typedLike(invesco, { hedged: true, ...more }, "custom-fund-hedged", "tase");
    expect(customFundGaps(recordOfFund(hedged({}), "USD"))).toContain("no-hedge-entered");
    expect(customFundGaps(recordOfFund(hedged({ gap: -2, gapDividends: "gross" }), "USD"))).toContain("hedge-gap-apart");
    const priceable = hedged({ gap: -2, gapDividends: "net" });
    expect(customFundGaps(recordOfFund(priceable, "USD"))).not.toContain("no-hedge-entered");
    expect(Object.keys(priced(wayOf(priceable, priceable.id))).length).toBeGreaterThan(0);
  });
});

describe("a saved fund with a gap (F-92 (a))", () => {
  const saved = typedLike(invesco, { gap: -0.25, gapDividends: "gross" });
  const savedGap = must(saved.gap?.kind === "difference" ? saved.gap.value : null, "the gap saved");
  const fromReturns = typedLike(invesco, { gapForm: "returns", gapReturns: { fund: 80, index: 81.5, years: 5 }, gapDividends: "net" }, "custom-fund-returns");
  it("reads back as it was saved, and an export carries it, in either form", () => {
    const back = validCustomFunds(JSON.parse(JSON.stringify([saved, fromReturns])) as unknown[]);
    expect(back).toEqual([saved, fromReturns]);
    expect(recordOfFund(must(back[0], "the fund"), "USD").entered_gap).toEqual({ gap: savedGap, dividends: "gross" });
  });
  it("from the fund's and its index's returns over one period, the record holds their difference over its years, listing them", () => {
    // 80.0% against 81.5% over 5 years: 1.5 points behind over 5 years, 0.3 a year behind
    const g = must(recordOfFund(fromReturns, "USD").entered_gap, "the gap").gap;
    expect(g.value).toBeCloseTo(-0.3, 12);
    expect(Object.keys((g as { computed_from?: { inputs: object } }).computed_from?.inputs ?? {})).toHaveLength(3);
  });
  it("an older entry, saved before the question, loads unchanged", () => {
    const { gap: _gap, ...older } = saved;
    expect(validCustomFunds([older])).toEqual([older]);
  });
  it("a gap not of the shape the panel saves is not read, and the fund is kept", () => {
    const bad = [{ kind: "difference", value: savedGap, dividends: "maybe" }, { kind: "difference", value: { ...savedGap, value: 500 }, dividends: "net" }, { value: savedGap, dividends: "net" }, { ...fromReturns.gap, years: { ...savedGap, unit: "years", value: 0 } }, "x"];
    for (const gap of bad) {
      const [back] = validCustomFunds([{ ...saved, gap }]);
      expect(back?.id).toBe(saved.id);
      expect(back?.gap).toBeUndefined();
    }
  });
  it("a gap below zero is kept, since a fund that trailed its index is entered with a minus", () => {
    expect(comparedGapOf(recordOfFund(saved, "USD"), undefined)).toBeNull();
    const trailing = typedLike(invesco, { gap: -1.2, gapDividends: "net" });
    const back = validCustomFunds([trailing])[0]?.gap;
    expect(back?.kind === "difference" ? back.value.value : null).toBe(-1.2);
  });
});
