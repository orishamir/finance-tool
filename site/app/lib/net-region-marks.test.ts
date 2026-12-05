// The marks F-133 (b), (e) and (f) put on the index page (guidelines/working.md 4.3): the "~" of a fund's whole cost beyond its fees at two
// ends, where its gap against the net version of an index the person added with a region is read at a publisher's deduction over the
// region's countries (`net-region`); the "~" of a publisher not said, where that gap is charged the dearer of (d)'s reading and (b)'s at
// MSCI's and S&P's deductions (`PublisherCautiousLabel`); neither where the person gave the index's gross return beside the gap's net
// returns, which shows what the net version took off in those years (F-133 (f)); and what the receipt's fund line charges beyond its fees,
// row by row (`beyondFeesOf`). The plan grid runs the page over plans on added indices with typed funds; the card check opens the figures'
// sheets. Patterns only, never pinned amounts, so a data refresh does not break them; the worked example of F-133 (f) is over typed inputs
// alone.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import type { FundRecord } from "@finance-tool/schema";
import { invest, numbers } from "../copy";
import { CatchSheet } from "../components/provenance-sheets";
import { ProvenanceProvider, catchesOf, type CatchPlace } from "../components/provenance";
import { allFunds, beyondFeesOf, buildInvest, indexById, pairCostsKept, pairRow, refOfCustom, rulesRate, type CustomIndex, type InvestView, type WayPrice } from "./invest";
import { dividendTaxChip } from "./labels";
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

/**
 * F-133 (f)'s worked example: over 5 years, the net index 40%, its gross version 45%; a fund that led the net index by `lead` points a year
 * has the cumulative return that compounds to that lead over the period (F-92 (a)).
 */
const MEASURED = { net: 40, gross: 45, years: 5 } as const;
const fundReturn = (lead: number) => (Math.pow(Math.pow(1 + MEASURED.net / 100, 1 / MEASURED.years) + lead / 100, MEASURED.years) - 1) * 100;
const measured = (lead: number): Partial<FundDraft> => ({ gapForm: "returns", gapReturns: { fund: fundReturn(lead), index: MEASURED.net, years: MEASURED.years, gross: MEASURED.gross } });
/**
 * Funds typed on each index: a gap against the net version, one not sure of the version, one against the gross version, one with no gap,
 * a swap fund and a futures fund with no gap, a US fund that keeps its income with a gap against the net version; and gaps against the net
 * version from returns with the index's gross return beside them (F-133 (f)): the method's Luxembourg and Irish funds over a period, a US
 * fund that keeps its income, and an Irish fund year by year.
 */
const FORMS: [string, Partial<Omit<FundDraft, "buyAt">>][] = [
  ["lu-net", { tracking: "physical", indexVersion: "net", gap: 0.2, country: "LU", fixed: 0.12 }],
  ["ie-net", { tracking: "physical", indexVersion: "net", gap: 0.23, country: "IE", fixed: 0.12 }],
  ["ie-unsure", { tracking: "physical", indexVersion: "unsure", gap: -0.3, country: "IE", fixed: 0.12 }],
  ["ie-gross", { tracking: "physical", indexVersion: "gross", gap: -0.3, country: "IE", fixed: 0.12 }],
  ["ie-none", { tracking: "physical", country: "IE", fixed: 0.12 }],
  ["ie-swap", { tracking: "swap", country: "IE", fixed: 0.12 }],
  ["ie-futures", { tracking: "futures", country: "IE", fixed: 0.12 }],
  ["us-net", { tracking: "physical", indexVersion: "net", gap: 0.23, country: "US", fixed: 0.12 }],
  ["lu-measured", { tracking: "physical", indexVersion: "net", ...measured(0.2), country: "LU", fixed: 0.12 }],
  ["ie-measured", { tracking: "physical", indexVersion: "net", ...measured(0.23), country: "IE", fixed: 0.12 }],
  ["us-measured", { tracking: "physical", indexVersion: "net", ...measured(0.23), country: "US", fixed: 0.12 }],
  ["ie-grossyears", { tracking: "physical", indexVersion: "net", gapForm: "years", gapRows: [{ year: 2024, fund: 9.2, index: 9.4, gross: 10.1 }, { year: 2025, fund: 5.1, index: 5.3, gross: 5.9 }], country: "IE", fixed: 0.12 }],
];
const fundsOn = (index: CustomIndex): CustomFund[] => {
  const base = { ...fundDraftOf(null, { buyAt: "europe-usd", country: "IE" }), buyAt: "europe-usd" as const, fixed: 0.12, payout: "accumulating" as const, hedged: false };
  return FORMS.map(([form, more]) => fundFromDraft(asAnswered(withCent({ ...base, ...more, name: `${index.id} ${form}` })), `custom-fund-${index.id}-${form}`, index.id, t, null, index));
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
/** The "~" of an added index's publisher not said (F-133 (e)): the run's label. */
const unsaidMark = (v: SiteValue) => (v.labels ?? []).some((l) => l.code === "cautious" && l.publisher === "not-said");
/** Whether the index's publisher is said as one whose deduction the site reads. */
const saidOf = (index: IndexName) => INDICES[index].publisher === "msci" || INDICES[index].publisher === "sp-dji";
const form = (rec: FundRecord) => rec.id.slice(rec.id.lastIndexOf("-", rec.id.lastIndexOf("-") - 1) + 1);
/** Whether a fund's gap is read against the net version: said so, or not sure (F-92 (d)). */
const againstNet = (rec: FundRecord) => rec.entered_tracking?.gap && rec.entered_tracking.benchmark !== "gross";
/** Whether its gap carries what the net version took off in its years, from the index's gross return (F-133 (f)): then neither "~" stands. */
const measuredBy = (rec: FundRecord) => !!rec.entered_tracking?.deduction;
/** Whether its gap is read at a publisher's deduction over the region's countries (F-133 (b), (e)). */
const atRegion = (rec: FundRecord) => !!againstNet(rec) && !measuredBy(rec);

describe("the \"~\" of a cost at two ends of an added index's net deduction, on a grid of plans", () => {
  for (const plan of Object.keys(PLANS) as (keyof typeof PLANS)[]) {
    for (const index of Object.keys(INDICES) as IndexName[]) {
      it(`${index}, the ${plan} plan: only a fund whose gap is read against the net version carries it, every such fund where the publisher is said, at every house alike, and none whose gap carries the index's gross return`, () => {
        const said = saidOf(index);
        const runs = runsOf(viewAt(index, plan));
        expect(runs.length).toBeGreaterThan(0);
        for (const { house, rec, way } of runs) {
          const marked = netRegion(way.value).length > 0;
          // F-133 (f): what the net version took off is one figure, whatever the publisher
          if (measuredBy(rec)) expect(marked, `${rec.id} at ${house}`).toBe(false);
          // where what is left is 0 at both ends (the account takes it all) the ends leave the same, and there is no doubt to say
          if (!marked && way.valueN <= 0) continue;
          // the publisher not said, only where the gap is charged at a publisher's reading (F-133 (e))
          if (said || !againstNet(rec)) expect(marked, `${rec.id} at ${house}`).toBe(atRegion(rec));
        }
        expect(runs.some((r) => measuredBy(r.rec))).toBe(true);
        // never on every row: the fund with no gap and the one against gross carry none
        expect(runs.every((r) => netRegion(r.way.value).length > 0)).toBe(false);
      });
      it(`${index}, the ${plan} plan: the "~" of a publisher not said is on exactly the funds whose gap is read against the net version of an index whose publisher is not said`, () => {
        const said = saidOf(index);
        const runs = runsOf(viewAt(index, plan));
        for (const { house, rec, way } of runs) if (way.valueN > 0) expect(unsaidMark(way.value), `${rec.id} at ${house}`).toBe(!said && atRegion(rec));
        expect(runs.every((r) => unsaidMark(r.way.value))).toBe(false);
      });
    }
  }
  it("it follows its cause: with the publisher not said, or another, an Irish fund against the net version is charged at a publisher's reading, its ends and all, never leaving more than with MSCI said; a Luxembourg one, whose (d) reading is dearer, at (d)'s", () => {
    for (const plan of Object.keys(PLANS) as (keyof typeof PLANS)[]) {
      const msci = new Map(runsOf(viewAt("msci", plan)).map((r) => [`${form(r.rec)} ${r.house}`, r.way]));
      for (const index of ["other", "unsaid"] as const) {
        for (const { rec, house, way } of runsOf(viewAt(index, plan))) {
          const said = must(msci.get(`${form(rec)} ${house}`), `${form(rec)} at ${house} on MSCI's index`);
          expect(way.valueN, `${rec.id} ${plan}`).toBeLessThanOrEqual(said.valueN + 1e-6);
          if (form(rec) === "ie-net" || form(rec) === "ie-unsure" || form(rec) === "us-net") expect(netRegion(way.value), `${rec.id} ${plan}`).toEqual(netRegion(said.value));
          if (form(rec) === "lu-net" && way.valueN > 0) expect([netRegion(way.value), unsaidMark(way.value)], `${rec.id} ${plan}`).toEqual([[], true]);
        }
      }
    }
  });
  it("it follows its cause: a fund whose gap carries the index's gross return is charged alike whatever the publisher, said or not, and leaves no less than at MSCI's region's high end", () => {
    for (const plan of Object.keys(PLANS) as (keyof typeof PLANS)[]) {
      const at = (index: IndexName) => new Map(runsOf(viewAt(index, plan)).filter((r) => measuredBy(r.rec)).map((r) => [`${form(r.rec)} ${r.house}`, r.way.valueN]));
      const msci = at("msci");
      expect(msci.size).toBeGreaterThan(0);
      for (const index of ["sp", "other", "unsaid"] as const) {
        for (const [key, left] of at(index)) expect(left, `${key} on ${index}, ${plan}`).toBeCloseTo(must(msci.get(key), `${key} on MSCI's index`), 6);
      }
      // the same fund with its gap alone is charged at the region's high end, here 35% × 2.88% = 1.008 against 0.753: it leaves no more
      const regionOf = new Map(runsOf(viewAt("msci", plan)).filter((r) => form(r.rec) === "lu-net" || form(r.rec) === "ie-net").map((r) => [`${form(r.rec).slice(0, 2)} ${r.house}`, r.way.valueN]));
      for (const [key, left] of msci) {
        const alone = regionOf.get(`${key.slice(0, 2)} ${key.split(" ")[1]}`);
        if (alone !== undefined && (key.startsWith("lu-measured") || key.startsWith("ie-measured"))) expect(left, key).toBeGreaterThanOrEqual(alone - 1e-6);
      }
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
  // the doubt's own last sentence, which no other doubt shares (its line is the same as a version or publisher not said's)
  const own = must(doubt.text("", "").split(". ").at(-1), "the net-region doubt's last sentence");
  it("a fund against the net version of MSCI's index: its cost's line and what is left say both ends and why", () => {
    for (const f of ["lu-net", "ie-net", "ie-unsure"]) {
      const { pc } = pairOf("msci", f);
      const line = must(a07Of(pc.fund), `${f}'s cost line`);
      expect(line.computed_from?.formula, f).toBe("F-133");
      for (const v of [line, pc.left]) {
        expect(netRegion(v).length, f).toBeGreaterThan(0);
        expect(sheetText(v), f).toContain(own);
      }
      // nothing inside the fund beside its years (F-133 (b))
      expect(inputsOf(pc.fund)[invest.pair.fundInputs.insideTax], f).toBeUndefined();
      // its high end is the line's figure
      expect(Number(line.value), f).toBeCloseTo(must(netRegion(line)[0], `${f}'s ends`).high * 100, 3);
    }
  });
  it("a fund against gross, one with no gap, and one on an index whose publisher is not said charged at (d)'s reading: no sheet says it", () => {
    for (const [index, f] of [["msci", "ie-gross"], ["msci", "ie-none"], ["unsaid", "lu-net"], ["other", "lu-net"]] as const) {
      const { pc } = pairOf(index, f);
      for (const v of [pc.left, pc.fund, pc.tax, ...Object.values(inputsOf(pc.fund))]) expect(sheetText(v), `${index} ${f}`).not.toContain(own);
    }
  });
});

describe("the card check: the \"~\" of a publisher not said opens on the sheet of every figure that carries it, and on no other", () => {
  const data = { rules: {}, terms: {}, dimensions: {}, today: t };
  const place: CatchPlace = { today: t, figure: false, staleSaid: false, aheadSaid: false, onPage: (v) => v };
  const words = (html: string) => html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").replace(/&amp;/g, "&");
  const sheetText = (v: SiteValue) => words(renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data } as never, createElement(CatchSheet, { value: v, catches: catchesOf(v, place), exact: false, data: data as never, headId: "h", descId: "d" })))));
  const inputsOf = (v: SiteValue) => (v.computed_from?.inputs ?? {}) as Record<string, SiteValue>;
  const a07Of = (fund: SiteValue) => Object.values(inputsOf(fund)).find((v) => v.computed_from?.formula === "F-133" || v.computed_from?.formula === "F-92");
  const pairOf = (index: IndexName, form: string) => {
    const fundId = `custom-fund-${INDICES[index].id}-${form}`;
    const run = must(runsOf(viewAt(index, "default")).find((r) => r.rec.id === fundId), `${fundId} priced`);
    return must(pairCostsKept({ bundle: DATA, index: refOfCustom(INDICES[index]), plan: PLANS.default, fundId, providerId: run.house }), `${run.house} prices ${fundId}`);
  };
  // the doubt's own words, after the line it shares with other doubts
  const own = numbers.publisherDoubt.text.slice(numbers.publisherDoubt.line.length + 1);
  it("an Irish fund against the net version, or not sure of it, charged at a publisher's reading: its cost's line and what is left say it, and nothing inside the fund apart", () => {
    for (const index of ["unsaid", "other"] as const) {
      for (const f of ["ie-net", "ie-unsure"]) {
        const pc = pairOf(index, f);
        const line = must(a07Of(pc.fund), `${f}'s cost line`);
        expect(line.computed_from?.formula, `${index} ${f}`).toBe("F-133");
        expect(inputsOf(pc.fund)[invest.pair.fundInputs.insideTax], `${index} ${f}`).toBeUndefined();
        for (const v of [line, pc.left]) {
          expect(unsaidMark(v), `${index} ${f}`).toBe(true);
          expect(sheetText(v), `${index} ${f}`).toContain(own);
        }
      }
    }
  });
  it("a Luxembourg fund against the net version, charged at (d)'s reading: its inside tax and what is left say it, its lag beside it", () => {
    for (const index of ["unsaid", "other"] as const) {
      const pc = pairOf(index, "lu-net");
      const inside = must(inputsOf(pc.fund)[invest.pair.fundInputs.insideTax], `${index}'s Luxembourg fund's inside tax`);
      for (const v of [inside, pc.left]) {
        expect(unsaidMark(v), index).toBe(true);
        expect(sheetText(v), index).toContain(own);
      }
      const lag = a07Of(pc.fund);
      if (lag) expect(unsaidMark(lag), index).toBe(false);
    }
  });
  it("a fund against gross or with no gap, and any fund on an index whose publisher is said: no sheet says it", () => {
    for (const [index, f] of [["unsaid", "ie-gross"], ["unsaid", "ie-none"], ["other", "ie-gross"], ["msci", "ie-net"], ["msci", "lu-net"], ["sp", "ie-unsure"]] as const) {
      const pc = pairOf(index, f);
      for (const v of [pc.left, pc.fund, pc.tax, ...Object.values(inputsOf(pc.fund))]) {
        expect(unsaidMark(v), `${index} ${f}`).toBe(false);
        expect(sheetText(v), `${index} ${f}`).not.toContain(own);
      }
    }
  });
});

describe("a swap fund with no gap on an added index: its publisher's deduction where it is said, the cautious end where not (F-133 (a), (e))", () => {
  const data = { rules: {}, terms: {}, dimensions: {}, today: t };
  const place: CatchPlace = { today: t, figure: false, staleSaid: false, aheadSaid: false, onPage: (v) => v };
  const words = (html: string) => html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").replace(/&amp;/g, "&");
  const sheetText = (v: SiteValue) => words(renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data } as never, createElement(CatchSheet, { value: v, catches: catchesOf(v, place), exact: false, data: data as never, headId: "h", descId: "d" })))));
  const whyOf = (v: SiteValue) => (v.labels ?? []).flatMap((l) => (l.code === "cautious" && l.ends ? [l.ends.why] : []));
  /** Each doubt's words after its range, which the two share. */
  const ownOf = (why: "swap-region" | "swap-deduction-unknown") => numbers.insideTaxDoubt[why].text("", "", "region").split("הקצה שמשאיר לכם פחות. ")[1] ?? "";
  const insideOf = (index: IndexName) => {
    const fundId = `custom-fund-${INDICES[index].id}-ie-swap`;
    const run = must(runsOf(viewAt(index, "default")).find((r) => r.rec.id === fundId), `${fundId} priced`);
    const pc = must(pairCostsKept({ bundle: DATA, index: refOfCustom(INDICES[index]), plan: PLANS.default, fundId, providerId: run.house }), `${run.house} prices ${fundId}`);
    return { run: run.way.value, inside: must(((pc.fund.computed_from?.inputs ?? {}) as Record<string, SiteValue>)[invest.pair.fundInputs.insideTax], `${fundId}'s inside tax`) };
  };
  it("on every plan, the run's \"~\" says why by whether the publisher is said, on the swap fund alone", () => {
    for (const plan of Object.keys(PLANS) as (keyof typeof PLANS)[]) {
      for (const index of Object.keys(INDICES) as IndexName[]) {
        for (const { rec, house, way } of runsOf(viewAt(index, plan))) {
          if (way.valueN <= 0) continue;
          const swapWhy = whyOf(way.value).filter((w) => w === "swap-region" || w === "swap-deduction-unknown");
          expect(swapWhy, `${rec.id} at ${house}`).toEqual(form(rec) === "ie-swap" ? [saidOf(index) ? "swap-region" : "swap-deduction-unknown"] : []);
        }
      }
    }
  });
  it("its inside tax's sheet says whose deduction it bears where the publisher is said, and that it is not known only where it is not", () => {
    for (const index of Object.keys(INDICES) as IndexName[]) {
      const { inside } = insideOf(index);
      const text = sheetText(inside);
      const [is, isNot] = saidOf(index) ? (["swap-region", "swap-deduction-unknown"] as const) : (["swap-deduction-unknown", "swap-region"] as const);
      expect(text, index).toContain(ownOf(is));
      expect(text, index).not.toContain(ownOf(isNot));
    }
  });
  it("its label says what the publisher's net version deducts in that publisher's words: S&P's and MSCI's each on regular dividends (ETF-126, ETF-49)", () => {
    for (const index of ["msci", "sp"] as const) {
      const rec = must(DATA.funds.find((f) => f.id === `custom-fund-${INDICES[index].id}-ie-swap`), `${index}'s swap fund`);
      const chip = must(dividendTaxChip(rec, refOfCustom(INDICES[index]), rulesRate(DATA), DATA.rules), `${index}'s swap fund's label`);
      expect(chip.explain, index).toContain("מכל דיבידנד רגיל");
      // the whole of an added index: nothing outside a part the site holds
      expect(chip.explain, index).not.toContain("מחוץ לארה״ב");
    }
  });
  it("its high end moves where its cause moves: a higher yield raises it", () => {
    const high = (index: IndexName) => must((insideOf(index).inside.labels ?? []).flatMap((l) => (l.code === "cautious" && l.ends ? [l.ends] : []))[0], `${index}'s ends`).high;
    expect(high("msciHigh")).toBeGreaterThan(high("msci"));
  });
});

describe("a futures fund with no gap on an added index: its cautious end's swap side is the publisher's deduction where it is said (F-107)", () => {
  const inputsOf = (v: SiteValue) => (v.computed_from?.inputs ?? {}) as Record<string, SiteValue>;
  /** Every rule a figure rests on, its inputs' among them. */
  const rulesOf = (v: SiteValue): string[] => [...(v.rulesUsed ?? []).map((r) => r.id), ...Object.values(inputsOf(v)).flatMap(rulesOf)];
  /** The publisher's own net rule, by the rule record that names it as that institution's (D30). */
  const publisherRule = (index: IndexName) => {
    const p = INDICES[index].publisher;
    const rule = DATA.rules.find((r) => r.scope === "institution" && r.scope_institutions?.some((i) => i.id === p) && /net/i.test(r.title) && r.figures && "ch" in r.figures);
    return p === "sp-dji" ? "ETF-126" : (rule?.id ?? null);
  };
  it("on every plan: the run's flag for the region's countries not read is on it exactly where the publisher is not said", () => {
    for (const plan of Object.keys(PLANS) as (keyof typeof PLANS)[]) {
      for (const index of Object.keys(INDICES) as IndexName[]) {
        const run = must(runsOf(viewAt(index, plan)).find((r) => form(r.rec) === "ie-futures"), `${index}'s futures fund`);
        if (run.way.valueN <= 0) continue;
        expect((run.way.value.flags ?? []).includes("TXF-OQ29"), `${index} ${plan}`).toBe(!saidOf(index));
      }
    }
  });
  it("its inside tax rests on the publisher's rule and names the publisher where it is said, and on neither where it is not", () => {
    for (const index of Object.keys(INDICES) as IndexName[]) {
      const fundId = `custom-fund-${INDICES[index].id}-ie-futures`;
      const run = must(runsOf(viewAt(index, "default")).find((r) => r.rec.id === fundId), `${fundId} priced`);
      const pc = must(pairCostsKept({ bundle: DATA, index: refOfCustom(INDICES[index]), plan: PLANS.default, fundId, providerId: run.house }), `${run.house} prices ${fundId}`);
      const inside = must(inputsOf(pc.fund)[invest.pair.fundInputs.insideTax], `${fundId}'s inside tax`);
      const rules = rulesOf(inside);
      for (const rule of ["TXF-59", "ETF-126"]) expect(rules.includes(rule), `${index} ${rule}`).toBe(saidOf(index) && publisherRule(index) === rule);
      expect((inside.flags ?? []).includes("TXF-OQ29"), index).toBe(!saidOf(index));
      const about = inside.about ?? "";
      for (const name of ["MSCI", "S&P Dow Jones Indices"]) expect(about.includes(name), `${index} ${name}`).toBe(saidOf(index) && invest.indexForm.publisherNames[INDICES[index].publisher ?? "other"] === name);
    }
  });
  it("its high end moves where its cause moves: a higher yield raises it", () => {
    const high = (index: IndexName) => {
      const run = must(runsOf(viewAt(index, "default")).find((r) => form(r.rec) === "ie-futures"), `${index}'s futures fund`);
      return must((run.way.value.labels ?? []).flatMap((l) => (l.code === "cautious" && l.ends?.why === "futures" ? [l.ends] : []))[0], `${index}'s ends`).high;
    };
    expect(high("msciHigh")).toBeGreaterThan(high("msci"));
  });
});

describe("an added index whose publisher is not said: its deduction is the dearest publisher's reading, not one publisher's rule (F-133 (e))", () => {
  const inputsOf = (v: SiteValue) => (v.computed_from?.inputs ?? {}) as Record<string, SiteValue>;
  const pairOf = (index: IndexName, form: string) => {
    const fundId = `custom-fund-${INDICES[index].id}-${form}`;
    const run = must(runsOf(viewAt(index, "default")).find((r) => r.rec.id === fundId), `${fundId} priced`);
    return must(pairCostsKept({ bundle: DATA, index: refOfCustom(INDICES[index]), plan: PLANS.default, fundId, providerId: run.house }), `${run.house} prices ${fundId}`);
  };
  const w = invest.pair.fundInputs;
  const costOf = (pc: ReturnType<typeof pairOf>) => must(Object.values(inputsOf(pc.fund)).find((v) => v.computed_from?.formula === "F-133"), "the cost's line");
  it("the cost's line and its deduction say the dearest publisher's reading and rest on every publisher's rule, its inputs the charged publisher's rates alone; with MSCI said, MSCI's alone", () => {
    for (const index of ["unsaid", "other"] as const) {
      for (const f of ["ie-net", "ie-unsure", "us-net"]) {
        const cost = costOf(pairOf(index, f));
        const d = must(inputsOf(cost)[w.netDeduction], `${index} ${f}'s deduction`);
        for (const v of [cost, d]) {
          const about = v.about ?? "";
          expect(about, `${index} ${f}`).toContain(w.dearestPublisher);
          expect(about, `${index} ${f}`).not.toMatch(/לפי הכללים של (MSCI|S&P)/);
        }
        const rules = (d.rulesUsed ?? []).map((r) => r.id);
        for (const rule of ["TXF-59", "ETF-126"]) expect(rules, `${index} ${f}`).toContain(rule);
        // D's inputs are the charged publisher's rates alone: neither (d)'s treaty rates nor the other publisher's table, whose rule it cites
        const rateRules = new Set(Object.values(inputsOf(d)).flatMap((v) => v.rule_ids ?? []));
        expect([...rateRules], `${index} ${f}`).toHaveLength(1);
        // its "~" of two ends is held open by no publisher's rule
        expect((cost.labels ?? []).flatMap((l) => (l.code === "cautious" && l.ends?.why === "net-region" ? [l.ruleId] : [])), `${index} ${f}`).toEqual(["TXF-53"]);
      }
    }
    const said = costOf(pairOf("msci", "ie-net"));
    const d = must(inputsOf(said)[w.netDeduction], "MSCI's deduction");
    expect(d.about ?? "").not.toContain(w.dearestPublisher);
    expect((d.rulesUsed ?? []).map((r) => r.id)).not.toContain("ETF-126");
    expect((said.labels ?? []).flatMap((l) => (l.code === "cautious" && l.ends?.why === "net-region" ? [l.ruleId] : []))).toEqual(["TXF-59"]);
  });
  it("a US fund that keeps its income, against the net version: counted at a publisher's reading where it is not said, its tax and gap together, as where it is said", () => {
    for (const index of ["unsaid", "other", "msci", "sp"] as const) {
      const fundId = `custom-fund-${INDICES[index].id}-us-net`;
      const b = beyondFeesOf(DATA, must(DATA.funds.find((x) => x.id === fundId), fundId));
      expect(b.kind, index).toBe("together");
    }
    // with no gap, or against gross, it is not counted beside its gap, whatever the publisher (TXF-50, F-133 (c))
    for (const index of ["unsaid", "msci"] as const) expect(inputsOf(pairOf(index, "ie-gross").fund)[w.insideTax], index).toBeUndefined();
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
    // on the index whose publisher is not said, charged at a publisher's reading, one row as with MSCI said (F-133 (e))
    const unsaidId = `custom-fund-${INDICES.unsaid.id}-ie-net`;
    const u = beyondFeesOf(DATA, must(DATA.funds.find((f) => f.id === unsaidId), unsaidId));
    if (u.kind !== "together") throw new Error(`${unsaidId}: ${u.kind}`);
    const ur = runOf(DATA, INDICES.unsaid.id, unsaidId, refOfCustom(INDICES.unsaid));
    expect(ur.detail.insideTax ?? 0, unsaidId).toBe(0);
    near(pct(u.value), ur.detail.trackingGap ?? 0, unsaidId);
    expect(u.low, unsaidId).toBe(0);
  });
  it("on an added index whose publisher is not said, a fund charged at (d)'s reading has the tax inside it and the lag apart, each as the run charges it (F-133 (e))", () => {
    for (const index of ["unsaid", "other"] as const) {
      const fundId = `custom-fund-${INDICES[index].id}-lu-net`;
      const b = beyondFeesOf(DATA, must(DATA.funds.find((f) => f.id === fundId), fundId));
      if (b.kind !== "apart") throw new Error(`${fundId}: ${b.kind}`);
      const run = runOf(DATA, INDICES[index].id, fundId, refOfCustom(INDICES[index]));
      expect(run.detail.insideTax ?? 0, fundId).toBeGreaterThan(0);
      near(pct(b.tax), run.detail.insideTax ?? 0, fundId);
      near(pct(b.lag), Math.max(0, run.detail.trackingGap ?? 0), fundId);
    }
  });
});

describe("F-133 (f): a gap against the net version with the index's gross return beside its returns", () => {
  const data = { rules: {}, terms: {}, dimensions: {}, today: t };
  const place: CatchPlace = { today: t, figure: false, staleSaid: false, aheadSaid: false, onPage: (v) => v };
  const words = (html: string) => html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").replace(/&amp;/g, "&");
  const sheetText = (v: SiteValue) => words(renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data } as never, createElement(CatchSheet, { value: v, catches: catchesOf(v, place), exact: false, data: data as never, headId: "h", descId: "d" })))));
  const inputsOf = (v: SiteValue) => (v.computed_from?.inputs ?? {}) as Record<string, SiteValue>;
  const w = invest.pair.fundInputs;
  const f = invest.customEntries.fields;
  const recOf = (index: IndexName, form: string) => must(DATA.funds.find((x) => x.id === `custom-fund-${INDICES[index].id}-${form}`), `${index} ${form}`);
  const pairOf = (index: IndexName, form: string) => {
    const fundId = `custom-fund-${INDICES[index].id}-${form}`;
    const run = must(runsOf(viewAt(index, "default")).find((r) => r.rec.id === fundId), `${fundId} priced`);
    return must(pairCostsKept({ bundle: DATA, index: refOfCustom(INDICES[index]), plan: PLANS.default, fundId, providerId: run.house }), `${run.house} prices ${fundId}`);
  };
  const regionOwn = must(numbers.insideTaxDoubt["net-region"].text("", "").split(". ").at(-1), "the net-region doubt's last sentence");
  const publisherOwn = numbers.publisherDoubt.text.slice(numbers.publisherDoubt.line.length + 1);
  it("the method's worked example: over 5 years, net 40%, gross 45%, D 0.753 a year; the Luxembourg fund 0.433 and the Irish one 0.403 beside their TER, one figure each, on every publisher", () => {
    for (const index of ["msci", "sp", "other", "unsaid"] as const) {
      for (const [form, cost] of [["lu-measured", 0.433], ["ie-measured", 0.403]] as const) {
        const b = beyondFeesOf(DATA, recOf(index, form));
        if (b.kind !== "together") throw new Error(`${index} ${form}: ${b.kind}`);
        expect(b.low, `${index} ${form}`).toBeNull();
        expect(Number(b.value.value), `${index} ${form}`).toBeCloseTo(cost, 3);
        const d = must(inputsOf(b.value)[w.netDeduction], `${index} ${form}'s deduction`);
        expect(Number(d.value), `${index} ${form}`).toBeCloseTo(0.753, 3);
        expect([netRegion(b.value), unsaidMark(b.value)], `${index} ${form}`).toEqual([[], false]);
      }
    }
  });
  it("its deduction is entered: worked out from the gross and net returns and the period the person typed, each listed on its sheet, resting on no publisher's rule", () => {
    for (const index of ["msci", "unsaid"] as const) {
      const b = beyondFeesOf(DATA, recOf(index, "ie-measured"));
      if (b.kind !== "together") throw new Error(b.kind);
      const d = must(inputsOf(b.value)[w.netDeduction], "the deduction");
      expect(d.computed_from?.formula, index).toBe("F-133");
      expect(d.about, index).toBe(f.deductionFromReturns);
      const ins = inputsOf(d);
      expect(Object.keys(ins).sort(), index).toEqual([f.gapGross, f.gapIndex, f.gapYears].sort());
      for (const v of Object.values(ins)) expect(v.state, index).toBe("entered");
      expect([ins[f.gapGross]?.value, ins[f.gapIndex]?.value, ins[f.gapYears]?.value], index).toEqual([MEASURED.gross, MEASURED.net, MEASURED.years]);
      expect((b.value.rulesUsed ?? []).map((r) => r.id), index).not.toContain("TXF-59");
      expect((b.value.rulesUsed ?? []).map((r) => r.id), index).not.toContain("ETF-126");
      expect(b.value.about, index).toBe(w.beyondNetMeasuredAbout(false));
    }
    // year by year: the mean of gross less net over the years typed, (10.1 − 9.4 + 5.9 − 5.3) / 2 = 0.65, each year's two returns listed
    const y = beyondFeesOf(DATA, recOf("msci", "ie-grossyears"));
    if (y.kind !== "together") throw new Error(y.kind);
    const dy = must(inputsOf(y.value)[w.netDeduction], "the yearly deduction");
    expect(Number(dy.value)).toBeCloseTo(0.65, 9);
    expect(dy.about).toBe(f.deductionFromYears);
    expect(Object.keys(inputsOf(dy)).sort()).toEqual([f.gapRowGross(2024), f.gapRowIndex(2024), f.gapRowGross(2025), f.gapRowIndex(2025)].sort());
  });
  it("the card check: no sheet of its pair says the region's two ends or a publisher not said, and the sheets of the same fund with its gap alone do", () => {
    for (const index of ["msci", "unsaid", "other"] as const) {
      for (const form of ["lu-measured", "ie-measured", "us-measured", "ie-grossyears"]) {
        const pc = pairOf(index, form);
        for (const v of [pc.left, pc.fund, pc.tax, ...Object.values(inputsOf(pc.fund))]) {
          const text = sheetText(v);
          expect(text, `${index} ${form}`).not.toContain(regionOwn);
          expect(text, `${index} ${form}`).not.toContain(publisherOwn);
        }
        // nothing inside the fund beside its gap (F-133 (b))
        expect(inputsOf(pc.fund)[w.insideTax], `${index} ${form}`).toBeUndefined();
      }
    }
    expect(sheetText(pairOf("msci", "ie-net").left)).toContain(regionOwn);
    expect(sheetText(pairOf("unsaid", "ie-net").left)).toContain(publisherOwn);
  });
  it("the receipt's fund line: its tax and gap together are one row, the run's whole A-07, with A-11 0", () => {
    for (const index of ["msci", "unsaid"] as const) {
      for (const form of ["lu-measured", "us-measured", "ie-grossyears"]) {
        const rec = recOf(index, form);
        const b = beyondFeesOf(DATA, rec);
        if (b.kind !== "together") throw new Error(`${index} ${form}: ${b.kind}`);
        const view = viewAt(index, "default");
        const fw = must(allFunds(view).find((x) => x.rec.id === rec.id), rec.id);
        const providerId = must(Object.keys(fw.byHouse).find((h) => "valueN" in (fw.byHouse[h] ?? {})), `a house that prices ${rec.id}`);
        const run = must(pairRow({ bundle: DATA, index: refOfCustom(INDICES[index]), plan: PLANS.default, fundId: rec.id, providerId, fxChange: 0 }), `${rec.id}'s run`).run;
        expect(run.detail.insideTax ?? 0, `${index} ${form}`).toBe(0);
        expect(Math.abs(Number(b.value.value) - (run.detail.trackingGap ?? 0) * 100), `${index} ${form}`).toBeLessThanOrEqual(0.0005 + 1e-9);
      }
    }
  });
});

describe("a run whose A-07 is replaced whole (the dollar section's step on a fund's shortfall, `pairRow` with `tracking`)", () => {
  it("reads the fund as one with no years: replaced by what its years charged, it leaves what the run with them leaves, on an added index whose publisher is not said as on one whose publisher is", () => {
    for (const index of ["unsaid", "other", "msci", "sp"] as const) {
      for (const form of ["lu-net", "ie-net", "us-net", "ie-unsure", "ie-measured"]) {
        const fundId = `custom-fund-${INDICES[index].id}-${form}`;
        const view = viewAt(index, "default");
        const fw = must(allFunds(view).find((x) => x.rec.id === fundId), fundId);
        const providerId = must(Object.keys(fw.byHouse).find((h) => "valueN" in (fw.byHouse[h] ?? {})), `a house that prices ${fundId}`);
        const args = { bundle: DATA, index: refOfCustom(INDICES[index]), plan: PLANS.default, fundId, providerId, fxChange: 0 };
        const run = must(pairRow(args), `${fundId}'s run`);
        const used = run.run.detail.trackingGap ?? 0;
        const replaced = must(pairRow({ ...args, tracking: used }), `${fundId}'s run with its A-07 replaced`);
        // (d)'s reading keeps the tax inside the fund beside the lag; a publisher's reading, or (b)'s, holds it in the whole cost
        expect(replaced.run.detail.insideTax ?? 0, `${index} ${form}`).toBeCloseTo(run.run.detail.insideTax ?? 0, 12);
        expect(replaced.real, `${index} ${form}`).toBeCloseTo(run.real, 6);
      }
    }
  });
});
