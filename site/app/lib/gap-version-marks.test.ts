// The marks F-92 (d) and F-133 (b) put on the index page (guidelines/working.md 4.3): the "~" of a gap read at the net version because
// nothing states which version of the index it is against (`gapVersionNotSaid`), and the labels of the tax inside a fund that follows its
// index without holding its shares (`tax-fund-dividend-swap-years`, `-synthetic-years`, and their typed twins). The plan grid runs the page
// over plans and indices, collected and with typed funds in it; the card check opens the figures' sheets for a few pairs. Patterns only,
// never pinned amounts, so a data refresh does not break them.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { comparedGapOf } from "@finance-tool/engine";
import type { FundRecord } from "@finance-tool/schema";
import { numbers } from "../copy";
import { CatchSheet } from "../components/provenance-sheets";
import { ProvenanceProvider, catchesOf, type CatchPlace } from "../components/provenance";
import { allFunds, buildInvest, indexById, pairCostsKept, rulesRate, type InvestView, type WayPrice } from "./invest";
import { dividendTaxLabel } from "./labels";
import { buildIndicesBundle } from "./providers.server";
import type { IndicesBundle, WorkbenchInputs } from "./providers";
import { entered, type SiteValue } from "./value";
import { fundDraftOf, fundFromDraft, isCustomFund, withCustomEntries, type CustomFund, type FundDraft } from "./custom-entries";
import { withCent } from "./typed-fund-fixtures";

const bundle = buildIndicesBundle();
const t = bundle.today;

function must<T>(v: T | null | undefined, what: string): T {
  if (v === null || v === undefined) throw new Error(`missing: ${what}`);
  return v;
}

/** A plan as the page runs it, at the rate and inflation of the site's example (P-05). */
const planOf = (amount: number, monthly: number, years: number): WorkbenchInputs => ({
  amountNow: amount, monthly, years, grossReturn: 0.07, inflation: 0.02, age: null, income: null, currentAccounts: true,
  values: { amount: entered(amount, "nis", t), monthly: entered(monthly, "nis_per_month", t), years: entered(years, "years", t), returnV: entered(7, "pct_per_year", t), inflation: entered(2, "pct_per_year", t) },
});
/** The page's own plan (P-05), a small monthly one with nothing now, and a sum with no deposits. */
const PLANS = { default: planOf(10000, 500, 10), small: planOf(0, 200, 5), lump: planOf(10000, 0, 10) } as const;
type PlanName = keyof typeof PLANS;
const INDICES = ["index-sp500", "index-msci-world", "index-msci-acwi"] as const;

/** Funds the person typed on the S&P 500, each with a gap entered: its version not said, net, gross, and a futures and a mixed fund on net. */
const typedFunds: CustomFund[] = (() => {
  const base = { ...fundDraftOf(null, { buyAt: "europe-usd", country: "IE" }), buyAt: "europe-usd" as const, fixed: 0.07, payout: "accumulating" as const, hedged: false };
  const forms: [string, Partial<Omit<FundDraft, "buyAt">>][] = [
    ["unsure", { tracking: "physical", indexVersion: "unsure", gap: -0.5 }],
    ["net", { tracking: "physical", indexVersion: "net", gap: -0.5 }],
    ["gross", { tracking: "physical", indexVersion: "gross", gap: -0.5 }],
    ["futures", { tracking: "futures", indexVersion: "net", gap: -0.3 }],
    ["mixed", { tracking: "mixed", indexVersion: "unsure", gap: -0.3 }],
  ];
  return forms.map(([form, more]) => fundFromDraft(withCent({ ...base, ...more, name: `typed ${form}` }, "USD"), `custom-fund-marks-${form}`, "index-sp500", t, "USD"));
})();
const BUNDLES = { collected: bundle, typed: withCustomEntries(bundle, typedFunds) } as const;
type Data = keyof typeof BUNDLES;

const refOf = (b: IndicesBundle, index: string) => {
  const ref = indexById(b, index);
  if (!ref) throw new Error(`${index}: no such index`);
  return ref;
};
const views = new Map<string, InvestView>();
const viewAt = (index: string, plan: PlanName, set: Data = "collected"): InvestView => {
  const key = `${index} ${plan} ${set}`;
  let v = views.get(key);
  if (!v) views.set(key, (v = buildInvest({ bundle: BUNDLES[set], index: refOf(BUNDLES[set], index), plan: PLANS[plan] })));
  return v;
};

/** Every priced run on the view: each fund at each house. */
const runsOf = (view: InvestView): { house: string; rec: FundRecord; way: WayPrice }[] =>
  allFunds(view).flatMap((f) => Object.entries(f.byHouse).flatMap(([house, way]) => ("valueN" in way ? [{ house, rec: f.rec, way: way as WayPrice }] : [])));

/** The "~" of a gap read at the net version: the run's label, and its words in the figure's doubt. */
const versionMark = (v: SiteValue): boolean => (v.labels ?? []).some((l) => l.code === "cautious" && "version" in l && !!l.version);
const versionWords = (v: SiteValue): boolean => Object.values(numbers.gapVersionDoubt).some((d) => (v.doubt ?? "").includes(d.text));
/** Whether nothing states the version a fund's gap is against (F-92 (d)): its record's benchmark `unstated`, or "not sure" for a typed one. */
const notSaid = (rec: FundRecord): boolean => comparedGapOf(rec)?.said === false && typeof rec.fees.tracking_difference_12m?.value !== "number";

describe("the \"~\" of a gap read at the net version, on a grid of plans", () => {
  for (const set of Object.keys(BUNDLES) as Data[])
    for (const index of INDICES)
      for (const plan of Object.keys(PLANS) as PlanName[]) {
        const runs = () => runsOf(viewAt(index, plan, set)).filter((r) => set === "collected" || isCustomFund(r.rec));
        it(`${index}, the ${plan} plan, ${set}: only a fund whose gap's version nothing states carries it, its words beside it, and at every house alike`, () => {
          const byFund = new Map<string, boolean[]>();
          for (const r of runs()) {
            const mark = versionMark(r.way.value);
            if (mark) expect(notSaid(r.rec), `${r.rec.id} at ${r.house}`).toBe(true);
            expect(versionWords(r.way.value), `${r.rec.id} at ${r.house}: words follow the label`).toBe(mark);
            byFund.set(r.rec.id, [...(byFund.get(r.rec.id) ?? []), mark]);
          }
          // the mark comes from the fund's record, so a fund carries it at every house that prices it, or at none
          for (const [id, marks] of byFund) expect(new Set(marks).size, id).toBe(1);
        });
        it(`${index}, the ${plan} plan, ${set}: it is never on every fund a house prices`, () => {
          const byHouse = new Map<string, boolean[]>();
          for (const r of runsOf(viewAt(index, plan, set))) byHouse.set(r.house, [...(byHouse.get(r.house) ?? []), versionMark(r.way.value)]);
          for (const [house, marks] of byHouse) if (marks.length > 1) expect(marks.every(Boolean), house).toBe(false);
        });
      }

  it("the collected data's funds whose documents do not state their index's version carry it on the S&P 500, and the typed \"not sure\" funds do; the funds that say it do not", () => {
    const runs = runsOf(viewAt("index-sp500", "default", "typed"));
    const marked = new Set(runs.filter((r) => versionMark(r.way.value)).map((r) => r.rec.id));
    for (const id of ["ie0031442068", "us-ivv", "us-voo", "custom-fund-marks-unsure"]) expect(marked.has(id), id).toBe(true);
    for (const id of ["ie00b5bmr087", "ie00b3ycgj38", "custom-fund-marks-net", "custom-fund-marks-gross", "custom-fund-marks-futures"]) expect(marked.has(id), id).toBe(false);
  });

  it("it follows its cause: the same record with its version stated as net loses it and leaves the same, stated as gross loses it and leaves at least as much", () => {
    for (const id of ["ie0031442068", "us-voo"]) {
      const as = (dividends: "net" | "gross" | "unstated") => {
        const funds = bundle.funds.map((f) => (f.id === id && f.tracking_record ? { ...f, tracking_record: { ...f.tracking_record, benchmark: { ...f.tracking_record.benchmark, dividends } } } : f));
        const b = { ...bundle, funds };
        return runsOf(buildInvest({ bundle: b, index: refOf(b, "index-sp500"), plan: PLANS.default })).filter((r) => r.rec.id === id);
      };
      const unstated = as("unstated"), net = as("net"), gross = as("gross");
      expect(unstated.length, id).toBeGreaterThan(0);
      for (const r of unstated) expect(versionMark(r.way.value), `${id} at ${r.house}`).toBe(true);
      for (const r of [...net, ...gross]) expect(versionMark(r.way.value), `${id} at ${r.house}`).toBe(false);
      for (const r of unstated) {
        const n = net.find((x) => x.house === r.house), g = gross.find((x) => x.house === r.house);
        expect(r.way.valueN, `${id} at ${r.house}`).toBeCloseTo(n?.way.valueN ?? Number.NaN, 6);
        expect(r.way.valueN, `${id} at ${r.house}`).toBeLessThanOrEqual((g?.way.valueN ?? Number.NaN) + 1e-6);
      }
    }
  });
});

describe("the labels of the tax inside a fund that does not hold its index's shares, on every index", () => {
  const rate = rulesRate(BUNDLES.typed);
  for (const index of INDICES)
    it(`${index}: a swap fund's years take the swap's label, a futures or mixed fund's the synthetic one, and neither is on every fund`, () => {
      const view = viewAt(index, "default", "typed");
      const ids = allFunds(view).map((f) => ({ rec: f.rec, id: dividendTaxLabel(f.rec, view.index, rate) }));
      for (const { rec, id } of ids) {
        const method = rec.replication?.method;
        if (id === "tax-fund-dividend-swap-years" || id === "tax-fund-dividend-swap-entered") expect(method, rec.id).toBe("swap");
        if (id === "tax-fund-dividend-synthetic-years" || id === "tax-fund-dividend-synthetic-entered") expect(method === "futures" || method === "mixed", rec.id).toBe(true);
        // a fund with years or a gap entered whose way is futures or mixed never takes the swap's words
        if (method === "futures" || method === "mixed") expect(id === "tax-fund-dividend-swap-years" || id === "tax-fund-dividend-swap-entered", rec.id).toBe(false);
      }
      const synthetic = ids.filter((x) => x.id === "tax-fund-dividend-synthetic-years" || x.id === "tax-fund-dividend-synthetic-entered");
      expect(synthetic.length, index).toBeGreaterThan(0);
      expect(synthetic.length, index).toBeLessThan(ids.length);
    });
  it("a typed futures or mixed fund with a gap and a collected one with years take the same words but their source", () => {
    const view = viewAt("index-sp500", "default", "typed");
    const of = (id: string) => dividendTaxLabel(must(allFunds(view).find((f) => f.rec.id === id), id).rec, view.index, rate);
    expect(of("custom-fund-marks-futures")).toBe("tax-fund-dividend-synthetic-entered");
    expect(of("custom-fund-marks-mixed")).toBe("tax-fund-dividend-synthetic-entered");
    expect(of("5127527")).toBe("tax-fund-dividend-synthetic-years");
  });
});

describe("the card check: the \"~\" of a version not stated opens on the sheet of the figure that carries it, and on no other", () => {
  const data = { rules: {}, terms: {}, dimensions: {}, today: t };
  const place: CatchPlace = { today: t, figure: false, staleSaid: false, aheadSaid: false, onPage: (v) => v };
  const words = (html: string) => html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const sheetText = (v: SiteValue) => words(renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data } as never, createElement(CatchSheet, { value: v, catches: catchesOf(v, place), exact: false, data: data as never, headId: "h", descId: "d" })))));
  const pairOf = (set: Data, fund: string) => {
    const b = BUNDLES[set];
    const view = viewAt("index-sp500", "default", set);
    const f = allFunds(view).find((x) => x.rec.id === fund);
    const house = f && Object.keys(f.byHouse).find((h) => "valueN" in (f.byHouse[h] ?? {}));
    if (!f || !house) throw new Error(`${fund} is priced on the S&P 500`);
    const pc = pairCostsKept({ bundle: b, index: refOf(b, "index-sp500"), plan: PLANS.default, fundId: fund, providerId: house });
    if (!pc) throw new Error(`${house} prices ${fund}`);
    return pc;
  };
  const first = (s: string) => s.slice(0, 60);
  /** A-07 from the fund's reports or its gap entered, as the fund's part lists it among its inputs (F-92 (b), F-133 (b)). */
  const a07Of = (fund: SiteValue): SiteValue | undefined => Object.values((fund.computed_from?.inputs ?? {}) as Record<string, SiteValue>).find((v) => v.computed_from?.formula === "F-133" || v.computed_from?.formula === "F-92");
  it("VOO's figures say its documents do not state the version, in the years' words, never the typed fund's", () => {
    const pc = pairOf("collected", "us-voo");
    // what is left and the state's part carry it, and the fund's part lists the A-07 it rests on, which carries it on its own row
    for (const v of [pc.left, pc.tax, must(a07Of(pc.fund), "VOO's A-07")]) {
      expect(versionMark(v)).toBe(true);
      const text = sheetText(v);
      expect(text).toContain(first(numbers.gapVersionDoubt.years.text));
      expect(text).not.toContain(first(numbers.gapVersionDoubt.entered.text.slice(numbers.gapVersionDoubt.entered.line.length + 1)));
    }
  });
  it("a typed \"not sure\" fund's figures say the person did not choose the version", () => {
    // what is left and the state's part carry it from the run; the fund's part lists the gap as the person entered it, with no mark
    const pc = pairOf("typed", "custom-fund-marks-unsure");
    expect(versionMark(pc.fund)).toBe(false);
    for (const v of [pc.left, pc.tax]) {
      expect(versionMark(v)).toBe(true);
      expect(sheetText(v)).toContain(first(numbers.gapVersionDoubt.entered.text.slice(numbers.gapVersionDoubt.entered.line.length + 1)));
    }
  });
  it("a fund whose version is stated carries no such mark, and its sheets do not say it", () => {
    for (const [set, fund] of [["collected", "ie00b5bmr087"], ["typed", "custom-fund-marks-net"], ["typed", "custom-fund-marks-gross"]] as const) {
      const pc = pairOf(set, fund);
      for (const v of [pc.left, pc.fund, pc.tax, ...[a07Of(pc.fund)].filter((x): x is SiteValue => x !== undefined)]) {
        expect(versionMark(v), fund).toBe(false);
        const text = sheetText(v);
        for (const d of Object.values(numbers.gapVersionDoubt)) expect(text, fund).not.toContain(first(d.text.slice(d.line.length + 1)));
      }
    }
  });
});
