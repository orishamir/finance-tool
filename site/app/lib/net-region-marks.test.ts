// The mark F-133 (b) and (e) put on the index page (guidelines/working.md 4.3): the "~" of a fund's whole cost beyond its fees at two ends,
// where its gap against the net version of an index the person added with a region is read at that publisher's deduction over the
// region's countries (`net-region`); and what the receipt's fund line charges beyond its fees, row by row (`beyondFeesOf`). The plan grid
// runs the page over plans on added indices with typed funds; the card check opens the figures' sheets. Patterns only, never pinned
// amounts, so a data refresh does not break them.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import type { FundRecord } from "@finance-tool/schema";
import { invest, numbers } from "../copy";
import { CatchSheet } from "../components/provenance-sheets";
import { ProvenanceProvider, catchesOf, type CatchPlace } from "../components/provenance";
import { allFunds, beyondFeesOf, buildInvest, indexById, pairCostsKept, pairRow, refOfCustom, type CustomIndex, type InvestView, type WayPrice } from "./invest";
import { buildIndicesBundle } from "./providers.server";
import type { IndicesBundle, WorkbenchInputs } from "./providers";
import { entered, type SiteValue } from "./value";
import { fundDraftOf, fundFromDraft, withCustomEntries, type CustomFund, type FundDraft } from "./custom-entries";
import type { PublisherAnswer } from "./index-region";
import { asAnswered, withCent } from "./typed-fund-fixtures";

const bundle = buildIndicesBundle();
const t = bundle.today;

function must<T>(v: T | null | undefined, what: string): T {
  if (v === null || v === undefined) throw new Error(`missing: ${what}`);
  return v;
}

const planOf = (amount: number, monthly: number, years: number): WorkbenchInputs => ({
  amountNow: amount, monthly, years, grossReturn: 0.07, inflation: 0.02, age: null, income: null, currentAccounts: true,
  values: { amount: entered(amount, "nis", t), monthly: entered(monthly, "nis_per_month", t), years: entered(years, "years", t), returnV: entered(7, "pct_per_year", t), inflation: entered(2, "pct_per_year", t) },
});
const PLANS = { default: planOf(10000, 500, 10), small: planOf(0, 200, 5), lump: planOf(10000, 0, 10) } as const;

/** An index the person added in Europe, its yield typed, with the publisher said or not. */
const europe = (id: string, publisher: PublisherAnswer | null, yieldPct = 2.88): CustomIndex => ({
  id, name: id, added: t, region: "europe", dividendYield: entered(yieldPct, "pct_per_year", t, invest.customEntries.fields.indexYield), ...(publisher ? { publisher } : {}),
});
const INDICES = { msci: europe("custom-eu-msci", "msci"), sp: europe("custom-eu-sp", "sp-dji"), other: europe("custom-eu-other", "other"), unsaid: europe("custom-eu-unsaid", null), msciHigh: europe("custom-eu-msci-high", "msci", 3.5) } as const;
type IndexName = keyof typeof INDICES;

/** Funds typed on each index: a gap against the net version, one not sure of the version, one against the gross version, and one with no gap. */
const FORMS: [string, Partial<Omit<FundDraft, "buyAt">>][] = [
  ["lu-net", { tracking: "physical", indexVersion: "net", gap: 0.2, country: "LU", fixed: 0.12 }],
  ["ie-net", { tracking: "physical", indexVersion: "net", gap: 0.23, country: "IE", fixed: 0.12 }],
  ["ie-unsure", { tracking: "physical", indexVersion: "unsure", gap: -0.3, country: "IE", fixed: 0.12 }],
  ["ie-gross", { tracking: "physical", indexVersion: "gross", gap: -0.3, country: "IE", fixed: 0.12 }],
  ["ie-none", { tracking: "physical", country: "IE", fixed: 0.12 }],
];
const fundsOn = (index: CustomIndex): CustomFund[] => {
  const base = { ...fundDraftOf(null, { buyAt: "europe-usd", country: "IE" }), buyAt: "europe-usd" as const, fixed: 0.12, payout: "accumulating" as const, hedged: false };
  return FORMS.map(([form, more]) => fundFromDraft(asAnswered(withCent({ ...base, ...more, name: `${index.id} ${form}` })), `custom-fund-${index.id}-${form}`, index.id, t));
};
const DATA: IndicesBundle = withCustomEntries(bundle, Object.values(INDICES).flatMap(fundsOn), Object.values(INDICES));

const views = new Map<string, InvestView>();
const viewAt = (index: IndexName, plan: keyof typeof PLANS): InvestView => {
  const key = `${index} ${plan}`;
  let v = views.get(key);
  if (!v) views.set(key, (v = buildInvest({ bundle: DATA, index: refOfCustom(INDICES[index]), plan: PLANS[plan] })));
  return v;
};
const runsOf = (view: InvestView): { house: string; rec: FundRecord; way: WayPrice }[] =>
  allFunds(view).flatMap((f) => Object.entries(f.byHouse).flatMap(([house, way]) => ("valueN" in way ? [{ house, rec: f.rec, way: way as WayPrice }] : [])));

/** The "~" of a cost at two ends of an added index's net deduction: the run's label, with its ends. */
const netRegion = (v: SiteValue) => (v.labels ?? []).flatMap((l) => (l.code === "cautious" && l.ends?.why === "net-region" ? [l.ends] : []));
const form = (rec: FundRecord) => rec.id.slice(rec.id.lastIndexOf("-", rec.id.lastIndexOf("-") - 1) + 1);
/** Whether a fund's gap is read against the net version: said so, or not sure (F-92 (d)). */
const againstNet = (rec: FundRecord) => rec.entered_tracking?.gap && rec.entered_tracking.benchmark !== "gross";

describe("the \"~\" of a cost at two ends of an added index's net deduction, on a grid of plans", () => {
  for (const plan of Object.keys(PLANS) as (keyof typeof PLANS)[]) {
    for (const index of Object.keys(INDICES) as IndexName[]) {
      it(`${index}, the ${plan} plan: only a fund whose gap is read against the net version of an index whose publisher is said carries it, at every house alike`, () => {
        const said = INDICES[index].publisher === "msci" || INDICES[index].publisher === "sp-dji";
        const runs = runsOf(viewAt(index, plan));
        expect(runs.length).toBeGreaterThan(0);
        for (const { house, rec, way } of runs) {
          const marked = netRegion(way.value).length > 0;
          // where what is left is 0 at both ends (the account takes it all) the ends leave the same, and there is no doubt to say
          if (marked || way.valueN > 0) expect(marked, `${rec.id} at ${house}`).toBe(!!(said && againstNet(rec)));
        }
        // never on every row: the fund with no gap and the one against gross carry none
        if (said) expect(runs.every((r) => netRegion(r.way.value).length > 0)).toBe(false);
      });
    }
  }
  it("it follows its cause: the same fund on the same index with the publisher not said, or another, carries none and is read at (d)", () => {
    for (const plan of Object.keys(PLANS) as (keyof typeof PLANS)[]) {
      for (const index of ["other", "unsaid"] as const) for (const { rec, way } of runsOf(viewAt(index, plan))) expect(netRegion(way.value), `${rec.id} ${plan}`).toEqual([]);
    }
  });
  it("its ends move where their cause moves: a higher yield raises the high end, and the low end stays at the floor for a fund that led the index", () => {
    const highOf = (index: IndexName) => {
      const run = must(runsOf(viewAt(index, "default")).find((r) => form(r.rec) === "ie-net"), `${index}'s Irish fund`);
      return must(netRegion(run.way.value)[0], `${index}'s ends`);
    };
    const low = highOf("msci");
    const high = highOf("msciHigh");
    expect(high.high).toBeGreaterThan(low.high);
    expect([low.low, high.low]).toEqual([0, 0]);
  });
});

describe("the card check: the \"~\" of an added index's net deduction opens on the sheet of every figure that carries it, and on no other", () => {
  const data = { rules: {}, terms: {}, dimensions: {}, today: t };
  const place: CatchPlace = { today: t, figure: false, staleSaid: false, aheadSaid: false, onPage: (v) => v };
  const words = (html: string) => html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const sheetText = (v: SiteValue) => words(renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data } as never, createElement(CatchSheet, { value: v, catches: catchesOf(v, place), exact: false, data: data as never, headId: "h", descId: "d" })))));
  const inputsOf = (v: SiteValue) => (v.computed_from?.inputs ?? {}) as Record<string, SiteValue>;
  const a07Of = (fund: SiteValue) => Object.values(inputsOf(fund)).find((v) => v.computed_from?.formula === "F-133" || v.computed_from?.formula === "F-92");
  const pairOf = (index: IndexName, form: string) => {
    const fundId = `custom-fund-${INDICES[index].id}-${form}`;
    const run = must(runsOf(viewAt(index, "default")).find((r) => r.rec.id === fundId), `${fundId} priced`);
    return { fundId, house: run.house, pc: must(pairCostsKept({ bundle: DATA, index: refOfCustom(INDICES[index]), plan: PLANS.default, fundId, providerId: run.house }), `${run.house} prices ${fundId}`) };
  };
  const doubt = numbers.insideTaxDoubt["net-region"];
  it("a fund against the net version of MSCI's index: its cost's line and what is left say both ends and why", () => {
    for (const f of ["lu-net", "ie-net", "ie-unsure"]) {
      const { pc } = pairOf("msci", f);
      const line = must(a07Of(pc.fund), `${f}'s cost line`);
      expect(line.computed_from?.formula, f).toBe("F-133");
      for (const v of [line, pc.left]) {
        expect(netRegion(v).length, f).toBeGreaterThan(0);
        expect(sheetText(v), f).toContain(doubt.line());
      }
      // nothing inside the fund beside its years (F-133 (b))
      expect(inputsOf(pc.fund)[invest.pair.fundInputs.insideTax], f).toBeUndefined();
      // its high end is the line's figure
      expect(Number(line.value), f).toBeCloseTo(must(netRegion(line)[0], `${f}'s ends`).high * 100, 3);
    }
  });
  it("a fund against gross, one with no gap, and any fund on an index whose publisher is not said: no sheet says it", () => {
    for (const [index, f] of [["msci", "ie-gross"], ["msci", "ie-none"], ["unsaid", "ie-net"], ["other", "lu-net"]] as const) {
      const { pc } = pairOf(index, f);
      for (const v of [pc.left, pc.fund, pc.tax, ...Object.values(inputsOf(pc.fund))]) expect(sheetText(v), `${index} ${f}`).not.toContain(doubt.line());
    }
  });
});

describe("what the receipt's fund line charges beyond its fees (`beyondFeesOf`)", () => {
  /** The run of a fund at the first house that prices it, on the page's plan. */
  const runOf = (b: IndicesBundle, indexId: string, fundId: string, ref = indexById(b, indexId)) => {
    const index = must(ref, indexId);
    const view = buildInvest({ bundle: b, index, plan: PLANS.default });
    const f = must(allFunds(view).find((x) => x.rec.id === fundId), `${fundId} on ${indexId}`);
    const providerId = must(Object.keys(f.byHouse).find((h) => "valueN" in (f.byHouse[h] ?? {})), `a house that prices ${fundId}`);
    return must(pairRow({ bundle: b, index, plan: PLANS.default, fundId, providerId, fxChange: 0 }), `${fundId}'s run`).run;
  };
  const pct = (v: SiteValue | null) => (v ? Number(v.value) : 0);
  /** A figure as the page writes it, % a year to the thousandth, against the run's fraction: within half a thousandth. */
  const near = (shown: number, run: number, what: string) => expect(Math.abs(shown - run * 100), what).toBeLessThanOrEqual(0.0005 + 1e-9);
  it("adds up to what the run charges beyond the fees, A-11 and A-07, % a year, on every collected fund of the foreign indices", () => {
    let together = 0;
    let apart = 0;
    for (const indexId of ["index-sp500", "index-msci-world", "index-msci-acwi"]) {
      const view = buildInvest({ bundle, index: must(indexById(bundle, indexId), indexId), plan: PLANS.default });
      for (const f of allFunds(view)) {
        if (!Object.values(f.byHouse).some((w) => "valueN" in w)) continue;
        const run = runOf(bundle, indexId, f.rec.id);
        const a11 = run.detail.insideTax ?? 0;
        const a07 = run.detail.trackingGap ?? 0;
        const b = beyondFeesOf(bundle, f.rec);
        if (b.kind === "together") {
          together++;
          expect(a11, f.rec.id).toBe(0);
          near(pct(b.value), a07, f.rec.id);
        } else {
          apart++;
          near(pct(b.tax), a11, f.rec.id);
          near(pct(b.lag), Math.max(0, a07), f.rec.id);
        }
      }
    }
    expect(together).toBeGreaterThan(0);
    expect(apart).toBeGreaterThan(0);
  });
  it("on an added MSCI index in Europe, a fund's tax and gap together are one row from its low end to its figure, the run's high end", () => {
    const fundId = `custom-fund-${INDICES.msci.id}-ie-net`;
    const rec = must(DATA.funds.find((f) => f.id === fundId), fundId);
    const b = beyondFeesOf(DATA, rec);
    if (b.kind !== "together") throw new Error(`${fundId}: ${b.kind}`);
    expect(b.from).toBe("entered");
    expect(b.low).toBe(0);
    const run = runOf(DATA, INDICES.msci.id, fundId, refOfCustom(INDICES.msci));
    near(pct(b.value), run.detail.trackingGap ?? 0, fundId);
    // on the index whose publisher is not said, the tax inside the fund and the lag apart, each as the run charges it (F-133 (d))
    const unsaidId = `custom-fund-${INDICES.unsaid.id}-ie-net`;
    const u = beyondFeesOf(DATA, must(DATA.funds.find((f) => f.id === unsaidId), unsaidId));
    if (u.kind !== "apart") throw new Error(`${unsaidId}: ${u.kind}`);
    const ur = runOf(DATA, INDICES.unsaid.id, unsaidId, refOfCustom(INDICES.unsaid));
    near(pct(u.tax), ur.detail.insideTax ?? 0, unsaidId);
    near(pct(u.lag), Math.max(0, ur.detail.trackingGap ?? 0), unsaidId);
  });
});
