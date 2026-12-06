// The marks a fund measured by its years against an index the person added puts on the index page (guidelines/working.md 4.3, method
// F-92 (a), F-133 (c)): its cost beyond its fees is the mean of its yearly shortfalls against the index's gross years less its fees, never
// below zero, with no tax inside it apart and no "~" of two ends; the figure of that cost lists both returns of each year. The plan grid
// runs the page over plans on two added indices with typed funds of each country; the card check opens the cost's sheet. The expected
// costs are worked out by hand from the typed inputs alone (F-92 (b): `max(0, mean_y(t_y − u_y) − c)`), so a data refresh does not move them.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import type { FundRecord } from "@finance-tool/schema";
import { invest } from "../copy";
import { CatchSheet } from "../components/provenance-sheets";
import { ProvenanceProvider, catchesOf, type CatchPlace } from "../components/provenance";
import { withCustomEntries, type CustomFund } from "./custom-entries";
import { allFunds, buildInvest, pairCostsKept, refOfCustom, type CustomIndex, type InvestView, type WayPrice } from "./invest";
import { buildIndicesBundle } from "./providers.server";
import type { IndicesBundle, WorkbenchInputs } from "./providers";
import { draftOf, fundFromDraft, indexYearsOf, type withCent } from "./typed-fund-fixtures";
import { entered, type SiteValue } from "./value";
import { draftPriceUnit, type CountryAnswer } from "./custom-entries";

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

/** Two indices the person added, each with its four gross years: one in euros, one in dollars. */
const INDICES = {
  eur: { id: "custom-years-eur", name: "Europe", added: t, years: indexYearsOf(t, [20.07, 8.84, 16.15, -9.42], "EUR") },
  usd: { id: "custom-years-usd", name: "World", added: t, years: indexYearsOf(t, [17.5, 24.0, 22.2, -18.1], "USD") },
} as const satisfies Record<string, CustomIndex>;
type IndexName = keyof typeof INDICES;

/**
 * The funds on each: by country and how far each year it trailed (a lag above zero) or led (below) the index, TER 0.12%. The cost beyond
 * the fees, % a year: Ireland 0.35 − 0.12 = 0.23; Luxembourg 0.05 − 0.12 below zero, so 0; the United States, paying out, 0.50 − 0.12 =
 * 0.38; another country, keeping its income, 0.20 − 0.12 = 0.08.
 */
const FUNDS: readonly { readonly id: string; readonly country: CountryAnswer; readonly lag: number; readonly payout: "accumulating" | "distributing"; readonly cost: number }[] = [
  { id: "ie", country: "IE", lag: 0.35, payout: "accumulating", cost: 0.23 },
  { id: "lu", country: "LU", lag: 0.05, payout: "accumulating", cost: 0 },
  { id: "us", country: "US", lag: 0.5, payout: "distributing", cost: 0.38 },
  { id: "other", country: "other", lag: 0.2, payout: "accumulating", cost: 0.08 },
];
/** A unit price of 100 in the unit the fund's place takes: a real fund's order of size, so a buy in whole units takes a few tries, not hundreds (one cent, `withCent`, made this file time out on GitHub). The costs checked here do not depend on it. */
const atHundred = <D extends Parameters<typeof withCent>[0]>(d: D): D => {
  const unit = draftPriceUnit(d);
  return unit ? { ...d, unitPrice: { value: unit === "agorot" ? 10000 : 100, unit } } : d;
};
const fundId = (index: IndexName, id: string) => `custom-fund-${INDICES[index].id}-${id}`;
const fundsOn = (index: IndexName): readonly CustomFund[] => {
  const i = INDICES[index];
  return FUNDS.map((f) => {
    const d = atHundred({ ...draftOf(null, { buyAt: "us-usd", country: f.country }, false, i.years), name: `${index} ${f.id}`, number: "IE00B4K48X80", fixed: 0.12, payout: f.payout, yield: f.payout === "distributing" ? 1.5 : null, perYear: f.payout === "distributing" ? (4 as const) : null, hedged: false });
    return fundFromDraft({ ...d, years: i.years.rows.map((r) => ({ year: r.year, fund: Number(r.gross.value) - f.lag })) }, fundId(index, f.id), i.id, t, null, i.years);
  });
};
const DATA: IndicesBundle = withCustomEntries(bundle, [...fundsOn("eur"), ...fundsOn("usd")], Object.values(INDICES));

const views = new Map<string, InvestView>();
const viewAt = (index: IndexName, plan: keyof typeof PLANS): InvestView => {
  const key = `${index} ${plan}`;
  let v = views.get(key);
  if (!v) views.set(key, (v = buildInvest({ bundle: DATA, index: refOfCustom(INDICES[index]), plan: PLANS[plan] })));
  return v;
};
const runsOf = (view: InvestView): readonly { readonly house: string; readonly rec: FundRecord; readonly way: WayPrice }[] =>
  allFunds(view).flatMap((f) => Object.entries(f.byHouse).flatMap(([house, way]) => ("valueN" in way ? [{ house, rec: f.rec, way }] : [])));
const twoEnds = (v: SiteValue) => (v.labels ?? []).some((l) => l.code === "cautious" && l.ends !== undefined);

describe("a fund measured by its years against an added index's gross years, on a grid of plans (F-92 (a), F-133 (c))", () => {
  for (const plan of Object.keys(PLANS) as (keyof typeof PLANS)[]) {
    for (const index of Object.keys(INDICES) as IndexName[]) {
      it(`${index}, the ${plan} plan: every fund is priced, at its cost beyond its fees, with nothing inside it apart and no "~" of two ends`, () => {
        const runs = runsOf(viewAt(index, plan));
        for (const f of FUNDS) {
          const mine = runs.filter((r) => r.rec.id === fundId(index, f.id));
          expect(mine.length, f.id).toBeGreaterThan(0);
          for (const { house, way } of mine) {
            expect(twoEnds(way.value), `${f.id} at ${house}`).toBe(false);
            const pc = must(pairCostsKept({ bundle: DATA, index: refOfCustom(INDICES[index]), plan: PLANS[plan], fundId: fundId(index, f.id), providerId: house }), `${house} prices ${f.id}`);
            const inputs = (pc.fund.computed_from?.inputs ?? {}) as Record<string, SiteValue>;
            expect(inputs[invest.pair.fundInputs.insideTax], f.id).toBeUndefined();
          }
        }
      });
    }
  }
  it("the record of each fund holds its yearly gap against the gross version, no way of following, and the cost F-92 (b) gives", () => {
    for (const index of Object.keys(INDICES) as IndexName[]) {
      for (const f of FUNDS) {
        const rec = must(DATA.funds.find((r) => r.id === fundId(index, f.id)), f.id);
        expect(rec.replication, f.id).toBeUndefined();
        expect(rec.entered_tracking?.benchmark, f.id).toBe("gross");
        expect(Number(rec.entered_tracking?.gap?.value), f.id).toBeCloseTo(-f.lag, 9);
        const view = viewAt(index, "default");
        const run = must(runsOf(view).find((r) => r.rec.id === rec.id), `${f.id} priced`);
        const pc = must(pairCostsKept({ bundle: DATA, index: refOfCustom(INDICES[index]), plan: PLANS.default, fundId: rec.id, providerId: run.house }), `${f.id} kept`);
        const line = Object.values((pc.fund.computed_from?.inputs ?? {}) as Record<string, SiteValue>).find((v) => v.computed_from?.formula === "F-92");
        if (f.cost === 0) expect(line === undefined || Number(line.value) === 0, f.id).toBe(true);
        else expect(Number(must(line, `${f.id}'s cost beyond its fees`).value), f.id).toBeCloseTo(f.cost, 6);
      }
    }
  });
});

describe("the card check: the yearly gap of a fund measured by its years opens on its sheet with both returns of every year", () => {
  const data = { rules: {}, terms: {}, dimensions: {}, today: t };
  const place: CatchPlace = { today: t, figure: false, staleSaid: false, aheadSaid: false, onPage: (v) => v };
  const words = (html: string) => html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const sheetText = (v: SiteValue) => words(renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data } as never, createElement(CatchSheet, { value: v, catches: catchesOf(v, place), exact: false, data, headId: "h", descId: "d" })))));
  it("the gap on the Irish fund's record lists each year's fund and index return, and its sheet opens on the figure", () => {
    const rec = must(DATA.funds.find((r) => r.id === fundId("eur", "ie")), "the Irish fund");
    const gap = must(rec.entered_tracking?.gap, "its gap");
    const inputs = Object.keys(gap.state === "computed" ? (gap.computed_from?.inputs ?? {}) : {});
    for (const r of INDICES.eur.years.rows) {
      expect(inputs).toContain(invest.customEntries.fields.yearFund(r.year));
      expect(inputs).toContain(invest.customEntries.fields.yearIndex(r.year));
    }
    // its sheet opens on the figure, with no doubt of two ends on it
    expect(sheetText(gap as SiteValue)).toContain("0.35%");
    expect(twoEnds(gap as SiteValue)).toBe(false);
  });
});
