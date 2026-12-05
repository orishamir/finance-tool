// G-20 on the index page (method F-09, G-20): each house's run is computed as the house's own record says who computes the tax on a sale
// and what its gain counts (`gain_tax`), so the bound G-20 carries is that house's own, the same run with every item counted against this
// run, and the receipt's tax line carries it where the run raised it. Read off every fund's run at every house (`FundWay.byHouse`), on a grid
// of plans, at the indices the page opens most.
import { asPercent } from "@finance-tool/schema";
import { flagKey } from "@finance-tool/engine";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { flags as flagCopy } from "../copy";
import { CatchSheet } from "../components/provenance-sheets";
import { Num, ProvenanceProvider, catchesOf, type CatchPlace } from "../components/provenance";
import { taxOf } from "../components/invest/receipt";
import { allFunds, buildInvest, indexById, pairCostsKept, pairRow, tieShareOf, type InvestView, type WayPrice } from "./invest";
import { buildIndicesBundle } from "./providers.server";
import type { BundleSnapshot, IndicesBundle, WorkbenchInputs } from "./providers";
import { entered, sheetFlags, type SiteValue } from "./value";
import { isCustomFund, withCustomEntries, type BuyAt, type CustomFund, type FundDraft } from "./custom-entries";
import { asAnswered, withCent, fundFromDraft, draftOf } from "./typed-fund-fixtures";

const bundle = buildIndicesBundle();
const t = bundle.today;
const theta = tieShareOf(bundle);
const place: CatchPlace = { today: t, figure: false, staleSaid: false, aheadSaid: false, onPage: (v) => v };

/** A plan as the page runs it: every bank's row counts its current account (D64), the rate and inflation of the site's example (P-05). */
const planOf = (amount: number, monthly: number, years: number): WorkbenchInputs => ({
  amountNow: amount, monthly, years, grossReturn: 0.07, inflation: 0.02, age: null, income: null, currentAccounts: true,
  values: { amount: entered(amount, "nis", t), monthly: entered(monthly, "nis_per_month", t), years: entered(years, "years", t), returnV: entered(7, "pct_per_year", t), inflation: entered(2, "pct_per_year", t) },
});
/** The page's own plan (P-05: 10,000 ₪, 500 ₪ a month, 10 years), a small monthly one with nothing now, and a sum with no deposits. */
const PLANS = { default: planOf(10000, 500, 10), small: planOf(0, 200, 5), lump: planOf(10000, 0, 10) } as const;
const INDICES = ["index-sp500", "index-ta125"] as const;

const refOf = (b: IndicesBundle, index: string) => {
  const ref = indexById(b, index);
  if (!ref) throw new Error(`${index}: no such index in the collected data`);
  return ref;
};
const viewOf = (b: IndicesBundle, index: string, plan: WorkbenchInputs): InvestView => buildInvest({ bundle: b, index: refOf(b, index), plan });
/** A value a map holds for a key the test put there. */
function got<K, V>(m: ReadonlyMap<K, V>, k: K): V {
  const v = m.get(k);
  if (v === undefined) throw new Error(`no entry for ${String(k)}`);
  return v;
}

/** Every priced run on the view: each fund at each house. */
function runsOf(view: InvestView): readonly { readonly house: string; readonly fund: string; readonly way: WayPrice }[] {
  return allFunds(view).flatMap((f) => Object.entries(f.byHouse).flatMap(([house, way]) => ("valueN" in way ? [{ house, fund: f.rec.id, way }] : [])));
}

const g20 = (way: Pick<WayPrice, "value">): number | undefined => (way.value.flags?.includes("G-20") ? (way.value.flagAmounts?.["G-20"] ?? Number.NaN) : undefined);
/** The other bounds on what is left that push the way G-20 does, a lower tax and more left (G-32, G-39). */
// the flags that push the way G-20 does: G-32, G-39 and G-23 in its tax wording (its key, `SiteValue.flags`)
const beside = (way: Pick<WayPrice, "value">): readonly string[] => (way.value.flags ?? []).filter((c) => c === "G-32" || c === "G-39" || c === flagKey({ code: "G-23", form: "tax" }));
const snapOf = (b: IndicesBundle, id: string): BundleSnapshot => {
  const s = b.snapshots.find((x) => x.id === id);
  if (!s) throw new Error(`${id}: no such house in the collected data`);
  return s;
};

/**
 * Funds the person typed on each index, their gaps entered against the net index as one figure and year by year: on the S&P 500 an Irish
 * fund bought in Europe in dollars, on the TA-125 an Israeli ETF in Tel Aviv.
 */
const typedOn = (index: (typeof INDICES)[number]): readonly CustomFund[] => {
  const start: Omit<FundDraft, "buyAt"> & { buyAt: "europe-usd" | "tase" } =
    index === "index-sp500"
      ? { ...draftOf(null, { buyAt: "europe-usd", country: "IE" }), buyAt: "europe-usd", fixed: 0.07 }
      : { ...draftOf(null, { buyAt: "tase", country: "IL" }, true), buyAt: "tase", fixed: 0.25, variable: 0.1, trustee: 0.02 };
  const base = { ...start, payout: "accumulating" as const, hedged: false, tracking: "physical" as const, indexVersion: "net" as const };
  const forms = { figure: { gap: -0.3 }, years: { gapForm: "years" as const, gapRows: [{ year: 2024, fund: 24.5, index: 24.9 }, { year: 2025, fund: 17.2, index: 17.6 }] } };
  return Object.entries(forms).map(([form, gap]) => fundFromDraft(asAnswered(withCent({ ...base, ...gap, name: `typed ${form}` })), `custom-fund-${index}-${form}`, index, t));
};
/** The collected data, and the same with the typed funds in it. */
const BUNDLES = { collected: bundle, typed: withCustomEntries(bundle, INDICES.flatMap(typedOn), []) } as const;
type Data = keyof typeof BUNDLES;

const views = new Map<string, InvestView>();
const viewAt = (index: string, plan: keyof typeof PLANS, set: Data = "collected"): InvestView => {
  const key = `${index} ${plan} ${set}`;
  let v = views.get(key);
  if (!v) views.set(key, (v = viewOf(BUNDLES[set], index, PLANS[plan])));
  return v;
};
/** The runs a grid row checks: every fund's on the collected data, the typed funds' alone where they are in it. */
const runsAt = (index: string, plan: keyof typeof PLANS, set: Data) => runsOf(viewAt(index, plan, set)).filter((r) => set === "collected" || r.fund.startsWith("custom-fund-"));

describe("G-20 on the index page, on a grid of plans", () => {
  for (const set of Object.keys(BUNDLES) as Data[])
    for (const index of INDICES)
      for (const plan of Object.keys(PLANS) as (keyof typeof PLANS)[]) {
        const of = set === "typed" ? `, the typed funds' runs` : "";
        it(`${index}, the ${plan} plan${of}: never at Interactive Brokers, where the person reports and every item counts`, () => {
          const at = runsAt(index, plan, set).filter((r) => r.house === "interactive-brokers");
          for (const r of at) expect(g20(r.way), `${r.fund}`).toBeUndefined();
        });

        it(`${index}, the ${plan} plan${of}: raised only at P-01 of what is left or more, alone or with a bound beside it, with an amount`, () => {
          for (const r of runsAt(index, plan, set)) {
            const amount = g20(r.way);
            if (amount === undefined) continue;
            expect(amount, `${r.house} ${r.fund}`).toBeGreaterThan(0);
            // the engine compares the bound with what is left before either is rounded to the agora; below P-01 alone it is raised only with
            // another bound on what is left that pushes the same way and is itself below it, which the run then raises too (`boundsRaised`,
            // method G-20 and §13)
            if (amount >= theta * r.way.valueN - 0.01) continue;
            expect(beside(r.way), `${r.house} ${r.fund}: ${amount} below P-01 alone`).not.toEqual([]);
          }
        });

        it(`${index}, the ${plan} plan${of}: worded as not checked only where the house's documents were not read for it`, () => {
          for (const r of runsAt(index, plan, set)) {
            if (g20(r.way) === undefined) continue;
            const read = (snapOf(bundle, r.house).gain_tax?.searched_in?.length ?? 0) > 0;
            expect(r.way.value.flagForms?.["G-20"], `${r.house} ${r.fund}`).toBe(read ? undefined : "unread");
          }
        });

        it(`${index}, the ${plan} plan${of}: each house's bound is its own, so houses whose accounts cost differently give different bounds`, () => {
          for (const f of allFunds(viewAt(index, plan, set)).filter((x) => set === "collected" || isCustomFund(x.rec))) {
            const bounds = Object.entries(f.byHouse).flatMap(([house, way]) => {
              const amount = "valueN" in way ? g20(way) : undefined;
              return "valueN" in way && amount !== undefined ? [{ house, amount, cost: way.accountCost }] : [];
            });
            for (const a of bounds)
              for (const b of bounds) if (a.house < b.house && Math.abs(a.cost - b.cost) > 1) expect(a.amount, `${f.rec.id}: ${a.house} and ${b.house}`).not.toBe(b.amount);
          }
        });
      }

  it("the default plan has bounds to compare: G-20 is raised at several houses on each index", () => {
    for (const index of INDICES) expect(new Set(runsOf(viewAt(index, "default")).filter((r) => g20(r.way) !== undefined).map((r) => r.house)).size).toBeGreaterThan(3);
  });

  it("the typed funds are on the grid: each, in each form of its gap, is priced at several houses and carries G-20 at some on the default plan", () => {
    for (const index of INDICES)
      for (const f of typedOn(index)) {
        const runs = runsAt(index, "default", "typed").filter((r) => r.fund === f.id);
        expect(runs.length, f.id).toBeGreaterThan(3);
        expect(runs.some((r) => g20(r.way) !== undefined), f.id).toBe(true);
      }
  });

  it("a bank with a high minimum commission carries G-20, worded on its own documents, on the small monthly plan", () => {
    const leumi = viewAt("index-ta125", "small").houses.find((h) => h.provider.id === "leumi")?.best?.price;
    if (!leumi) throw new Error("Leumi prices no fund on the TA-125 on the small plan");
    expect(g20(leumi)).toBeGreaterThan(0);
    expect(leumi.value.flagForms?.["G-20"]).toBeUndefined();
  });
});

describe("a house whose record confirms an item never has that item in its bound", () => {
  /** The bundle with Hapoalim's record counting these items in the gain, on the same source, and nothing else changed. */
  const hapoalimCounting = (items: readonly string[]): IndicesBundle => {
    const own = snapOf(bundle, "hapoalim");
    const g = own.gain_tax;
    if (!g || g.computed_by !== "withholder" || !g.counts[0]) throw new Error("Hapoalim's record names no item its withholding counts");
    const source = g.counts[0];
    const counts = items.map((item) => ({ ...source, item: item as typeof source.item }));
    return { ...bundle, snapshots: bundle.snapshots.map((s) => (s.id === "hapoalim" ? { ...s, gain_tax: { ...g, counts } } : s)) };
  };
  const confirmed = (snapOf(bundle, "hapoalim").gain_tax?.counts ?? []).map((c) => c.item);
  const ALL = ["purchase_commission", "sale_commission", "custody_fee", "account_fee"];

  it("Hapoalim confirms its sale commission, custody and account fee, and leaves its purchase commission out", () => {
    expect([...confirmed].sort()).toEqual(["account_fee", "custody_fee", "sale_commission"]);
  });

  for (const index of INDICES)
    for (const plan of ["default", "small"] as const)
      it(`${index}, the ${plan} plan: Hapoalim's bound is its purchase commission alone`, () => {
        const ways = (b: IndicesBundle) => new Map(runsOf(viewOf(b, index, PLANS[plan])).filter((r) => r.house === "hapoalim").map((r) => [r.fund, r.way]));
        const asRecorded = new Map(runsOf(viewAt(index, plan)).filter((r) => r.house === "hapoalim").map((r) => [r.fund, r.way]));
        const none = ways(hapoalimCounting([]));
        const all = ways(hapoalimCounting(ALL));
        let raised = 0;
        for (const [fund, way] of asRecorded) {
          const bound = g20(way);
          // with every item counted nothing is left out: the bound as recorded is what the purchase commission alone takes
          expect(g20(got(all, fund)), fund).toBeUndefined();
          if (bound === undefined) continue;
          raised += 1;
          // counting none of them adds what the confirmed items take to the bound, so they were not in it
          const wider = g20(got(none, fund));
          expect(wider, fund).toBeGreaterThan(bound);
        }
        expect(raised).toBeGreaterThan(0);
      });
});

describe("the receipt's tax line carries G-20 where the run raised it, and only there", () => {
  const data = { rules: {}, terms: {}, dimensions: {}, today: t };
  const place: CatchPlace = { today: t, figure: false, staleSaid: false, aheadSaid: false, onPage: (v) => v };
  const words = (html: string) => html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const sheetOf = (index: string, plan: keyof typeof PLANS, house: string, fund: string) => {
    const pc = pairCostsKept({ bundle, index: refOf(bundle, index), plan: PLANS[plan], fundId: fund, providerId: house });
    if (!pc) throw new Error(`${house} prices no ${fund}`);
    const tax = taxOf(pc);
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data } as never, createElement(CatchSheet, { value: tax, catches: catchesOf(tax, place), exact: false, data: data, headId: "h", descId: "d" }))));
    return { tax, html, text: words(html) };
  };
  // the words of G-20's line after its amount, as the sheet writes them for a house whose documents were read
  const after = (flagCopy["G-20"]?.text.split("{amount}")[1] ?? "").trim();

  it("for a bank on the small plan, the tax figure's sheet says G-20 with the run's own amount", () => {
    const leumi = viewAt("index-ta125", "small").houses.find((h) => h.provider.id === "leumi")?.best;
    if (!leumi?.price) throw new Error("Leumi prices no fund on the TA-125 on the small plan");
    const { tax, html, text } = sheetOf("index-ta125", "small", "leumi", leumi.fund.rec.id);
    expect(tax.flagAmounts?.["G-20"]).toBe(leumi.price.value.flagAmounts?.["G-20"]);
    expect(html).toContain('data-flag="G-20"');
    expect(after.length).toBeGreaterThan(60);
    expect(text).toContain(after.slice(0, 60));
  });

  it("at Interactive Brokers the tax figure carries no G-20, whatever else its mark opens", () => {
    for (const index of INDICES) {
      const ib = viewAt(index, "default").houses.find((h) => h.provider.id === "interactive-brokers")?.best;
      if (!ib?.price) continue;
      const { tax, html } = sheetOf(index, "default", "interactive-brokers", ib.fund.rec.id);
      expect(tax.flags ?? []).not.toContain("G-20");
      expect(html).not.toContain('data-flag="G-20"');
    }
  });

  it("on every house's best pair of the default and small plans, the tax line carries G-20 exactly where the row does, with its amount", () => {
    for (const index of INDICES)
      for (const plan of ["default", "small"] as const)
        for (const h of viewAt(index, plan).houses) {
          const way = h.best?.price;
          if (!h.best || !way) continue;
          const pc = pairCostsKept({ bundle, index: refOf(bundle, index), plan: PLANS[plan], fundId: h.best.fund.rec.id, providerId: h.provider.id });
          if (!pc) continue;
          expect(pc.tax.flagAmounts?.["G-20"], `${index} ${plan} ${h.provider.id}`).toBe(way.value.flagAmounts?.["G-20"]);
          expect(pc.tax.flagForms?.["G-20"], `${index} ${plan} ${h.provider.id}`).toBe(way.value.flagForms?.["G-20"]);
        }
  });

  it("beside the site's reading of a foreign fund's tax, G-20 shares the figure's one amber mark, and its sheet says both, the reading first", () => {
    const pair = runsOf(viewAt("index-sp500", "default")).find((r) => {
      if (g20(r.way) === undefined) return false;
      const pc = pairCostsKept({ bundle, index: refOf(bundle, "index-sp500"), plan: PLANS.default, fundId: r.fund, providerId: r.house });
      return !!pc && catchesOf(taxOf(pc), place).some((c) => c.kind === "reading");
    });
    if (!pair) throw new Error("no house's run on the S&P 500 carries G-20 beside a reading on its tax");
    const { tax, html } = sheetOf("index-sp500", "default", pair.house, pair.fund);
    const kinds = catchesOf(tax, place).map((c) => c.kind);
    expect(kinds).toEqual(expect.arrayContaining(["flags", "reading"]));
    // one mark after the figure opens them both
    const figure = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data } as never, createElement(Num, { value: tax }))));
    const marks = [...figure.matchAll(/data-kinds="([^"]*)" data-catch-mark="([^"]*)"/g)];
    expect(marks.map((m) => m[2])).toEqual(["uncertain"]);
    expect((marks[0]?.[1] ?? "").split(" ")).toEqual(expect.arrayContaining(["not-known", "reading"]));
    expect(html.indexOf('data-kind="reading"')).toBeGreaterThanOrEqual(0);
    expect(html.indexOf('data-kind="reading"')).toBeLessThan(html.indexOf('data-flag="G-20"'));
  });
});

// TXF OQ34 on the index page (method F-65, §13): a fund the person types, bought in euros on the dollar's S&P 500, moves with the dollar and
// is run under both readings of its tax index, the euro's path and the dollar's. On a steady dollar both paths stand still and give one
// tax: the open question changes no choice and marks no figure (its card is kept). With the dollar rising (A-03 at P-02's upper bound, 3%)
// and the euro still, the euro's reading taxes the whole rise and leaves less: the figures after the exit tax carry the cautious reading's
// doubt on TXF-03, and no figure before it does, since only the exit tax reads the tax index. Its dollar twin (the same fund bought in
// dollars) meets no such case. Read off every house's run of each, on a grid of plans, at both changes of the dollar.
describe("a typed fund in euros on the S&P 500 (TXF OQ34), on a grid of plans and the dollar steady or rising", () => {
  const fundAt = (buyAt: BuyAt, id: string): CustomFund =>
    fundFromDraft(asAnswered(withCent({ ...draftOf(null, { buyAt, country: "IE" }), buyAt, name: id, fixed: 0.07, variable: 0, trustee: 0, payout: "accumulating", tracking: "physical", hedged: false })), id, "index-sp500", t);
  const eur = fundAt("europe-eur", "custom-fund-grid-eur");
  const usd = fundAt("europe-usd", "custom-fund-grid-usd");
  const typed = withCustomEntries(bundle, [eur, usd], []);
  const DOLLAR = [0, 3] as const;
  const euroViews = new Map<string, InvestView>();
  const euroView = (plan: keyof typeof PLANS, fxChange: number): InvestView => {
    const key = `${plan} ${fxChange}`;
    let v = euroViews.get(key);
    if (!v) euroViews.set(key, (v = buildInvest({ bundle: typed, index: refOf(typed, "index-sp500"), plan: PLANS[plan], assumptions: { fxChange: asPercent(fxChange) } })));
    return v;
  };
  const on = (v: InvestView, fund: string) => runsOf(v).filter((r) => r.fund === fund);
  /** The tax the euro fund's run at `house` pays at its exit, on the reading that stood. */
  const taxAt = (plan: keyof typeof PLANS, fxChange: number, house: string): number => pairRow({ bundle: typed, index: refOf(typed, "index-sp500"), plan: PLANS[plan], fundId: eur.id, providerId: house, fxChange: asPercent(fxChange) })?.run.taxAtExit ?? Number.NaN;
  const cautious = (v: SiteValue): boolean => (v.labels ?? []).some((l) => l.code === "cautious" && l.ruleId === "TXF-03") || (v.doubtRules ?? []).includes("TXF-03");

  for (const plan of Object.keys(PLANS) as (keyof typeof PLANS)[])
    for (const fx of DOLLAR) {
      it(`the ${plan} plan, the dollar ${fx === 0 ? "steady" : `rising ${fx}%`}: the euro fund's cost before tax never carries the reading of its tax index`, () => {
        const runs = on(euroView(plan, fx), eur.id);
        expect(runs.length).toBeGreaterThan(0);
        for (const r of runs) {
          expect(cautious(r.way.cost), `${r.house}: the cost before tax`).toBe(false);
          expect(r.way.cost.doubtRules ?? [], `${r.house}: the cost before tax`).not.toContain("TXF-03");
          expect((r.way.cost.flags ?? []).filter((f) => f === "TXF-OQ34"), `${r.house}: the cost before tax`).toEqual([]);
        }
      });

      it(`the ${plan} plan, the dollar ${fx === 0 ? "steady" : `rising ${fx}%`}: what is left carries the doubt only where the readings split, with the dollar moving, and no mark of the question where they agree`, () => {
        for (const r of on(euroView(plan, fx), eur.id)) {
          const v = r.way.value;
          if (fx === 0) {
            // both paths stand still: one tax, the question flagged and its card kept, no doubt and no mark for it
            expect(cautious(v), `${r.house}`).toBe(false);
            expect(v.flags ?? [], `${r.house}`).toContain("TXF-OQ34");
            expect(sheetFlags(v), `${r.house}`).not.toContain("TXF-OQ34");
            expect(catchesOf(v, place).flatMap((c) => (c.kind === "reading" ? c.rules : [])), `${r.house}`).not.toContain("TXF-03");
          } else if (taxAt(plan, fx, r.house) > 0) {
            // the euro still and the dollar up: the euro's reading taxes more and leaves less, and stands, its doubt on the figure
            expect(cautious(v), `${r.house}`).toBe(true);
            expect(v.doubtRules ?? [], `${r.house}`).toContain("TXF-03");
            expect(catchesOf(v, place).some((c) => c.kind === "reading" && c.rules.includes("TXF-03")), `${r.house}`).toBe(true);
            expect(v.flags ?? [], `${r.house}`).not.toContain("TXF-OQ34");
          } else {
            // nothing taxed at the exit under the reading that stood (an account whose fees take the whole gain): both readings give one
            // tax, and the question is flagged, its card kept
            expect(cautious(v), `${r.house}`).toBe(false);
            expect(v.flags ?? [], `${r.house}`).toContain("TXF-OQ34");
          }
        }
        if (fx > 0) expect(on(euroView(plan, fx), eur.id).filter((r) => cautious(r.way.value)).length).toBeGreaterThan(0);
      });

      it(`the ${plan} plan, the dollar ${fx === 0 ? "steady" : `rising ${fx}%`}: the dollar twin meets no such case, so the mark follows the fund's record`, () => {
        const runs = on(euroView(plan, fx), usd.id);
        expect(runs.length).toBeGreaterThan(0);
        for (const r of runs) {
          expect(cautious(r.way.value), r.house).toBe(false);
          expect(r.way.value.flags ?? [], r.house).not.toContain("TXF-OQ34");
        }
      });
    }

  it("the doubt is on the dollar's rise and not on its steady run, so it moves where its cause moves", () => {
    for (const plan of Object.keys(PLANS) as (keyof typeof PLANS)[]) {
      const at = (fx: number) => new Map(on(euroView(plan, fx), eur.id).map((r) => [r.house, r.way.value]));
      const steady = at(0), rising = at(3);
      for (const [house, v] of rising) if (cautious(v)) expect(cautious(got(steady, house)), `${plan} ${house} steady`).toBe(false);
    }
  });
});
