// For the receipt's tests: every priced pair of an index on a plan, the collected data's own (lib/receipt.test.ts).
import { buildInvest, indexById, pairCosts, type PairCosts } from "./invest";
import type { IndicesBundle, WorkbenchInputs } from "./providers";
import { entered } from "./value";
import { defined } from "@finance-tool/schema";

/** A plan at 7% a year unless `returnPct` says otherwise. */
export function planOf(t: string, p: { readonly years: number; readonly monthly: number; readonly amountNow?: number; readonly returnPct?: number }): WorkbenchInputs {
  const amountNow = p.amountNow ?? 10000;
  const ret = p.returnPct ?? 7;
  return {
    amountNow, monthly: p.monthly, years: p.years, grossReturn: ret / 100, inflation: 0.02, age: null, income: null,
    values: { amount: entered(amountNow, "nis", t), monthly: entered(p.monthly, "nis_per_month", t), years: entered(p.years, "years", t), returnV: entered(ret, "pct_per_year", t), inflation: entered(2, "pct_per_year", t) },
    currentAccounts: true,
  };
}

export function allPricedPairs(bundle: IndicesBundle, indexId: string, p: { readonly years: number; readonly monthly: number; readonly returnPct?: number }): readonly PairCosts[] {
  const plan = planOf(bundle.today, p);
  const index = defined(indexById(bundle, indexId), "indexById(bundle, indexId) is there");
  const view = buildInvest({ bundle, index, plan });
  return view.options.filter((o) => o.exists).flatMap((o) => o.funds).flatMap((f) => Object.entries(f.byHouse).flatMap(([house, at]) => ("valueN" in at ? [pairCosts({ bundle, index, plan, fundId: f.rec.id, providerId: house })].filter((x): x is PairCosts => Boolean(x)) : [])));
}
