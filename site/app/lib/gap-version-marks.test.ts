// The marks F-92 (d), (e) and F-133 (b) put on the index page (guidelines/working.md 4.3): the "~" of a gap read at the net version because
// nothing states which version of the index it is against (`gapVersionNotSaid`), the label of a version read from the fund's printed
// returns instead (`index-version-read`), and the labels of the tax inside a fund that follows its
// index without holding its shares (`tax-fund-dividend-swap-years`, `-synthetic-years`, and their typed twins). The plan grid runs the page
// over plans and indices, collected and with typed funds in it; the card check opens the figures' sheets for a few pairs. Patterns only,
// never pinned amounts, so a data refresh does not break them.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { comparedGapOf } from "@finance-tool/engine";
import type { FundRecord } from "@finance-tool/schema";
import { invest, numbers } from "../copy";
import { CatchSheet } from "../components/provenance-sheets";
import { gapStateOf, gapValue } from "../components/invest/pair";
import { ProvenanceProvider, catchesOf, type CatchPlace } from "../components/provenance";
import { allFunds, buildInvest, indexById, pairCostsKept, pairRow, refOfCustom, rulesRate, type CustomIndex, type InvestView, type WayPrice } from "./invest";
import { dividendTaxLabel, fundLabels, versionReadDearer } from "./labels";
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
    // what they leave unsaid takes the dearest answer's w; with a lag this deep both ends cost the same (F-133 (b))
    ["way", { tracking: null, indexVersion: "net", gap: -0.5 }],
    ["country", { tracking: "physical", indexVersion: "net", gap: -0.5, country: "unsure" }],
    // ahead of its index: A-07 is 0 at either version, and only w, which the gross reading does not count, sets the net reading dearer
    ["lead", { tracking: "physical", indexVersion: "unsure", gap: 0.5 }],
  ];
  return forms.map(([form, more]) => fundFromDraft(withCent({ ...base, ...more, name: `typed ${form}` }, "USD"), `custom-fund-marks-${form}`, "index-sp500", t, "USD"));
})();
/**
 * The collected data with no version read from printed returns (F-92 (e)): each record whose documents do not name its version as it would
 * stand with no documented record to set it beside, so the "~" of a version not stated is met on collected records too.
 */
const unread: IndicesBundle = {
  ...bundle,
  funds: bundle.funds.map((f) => {
    const t = f.tracking_record;
    if (!t?.benchmark.read) return f;
    const { read: _read, ...benchmark } = t.benchmark;
    return { ...f, tracking_record: { ...t, benchmark } };
  }),
};
const BUNDLES = { collected: bundle, typed: withCustomEntries(bundle, typedFunds), unread } as const;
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
/** Whether a record's version was read from its printed returns (F-92 (e)). */
const versionRead = (rec: FundRecord): boolean => !!rec.tracking_record?.benchmark.read;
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
        it(`${index}, the ${plan} plan, ${set}: a fund whose version was read from its printed returns never carries it, and carries the reading's label instead`, () => {
          const rate = rulesRate(BUNDLES[set]);
          const view = viewAt(index, plan, set);
          for (const r of runsOf(view).filter((x) => versionRead(x.rec))) {
            expect(versionMark(r.way.value), `${r.rec.id} at ${r.house}`).toBe(false);
            const f = must(allFunds(view).find((x) => x.rec.id === r.rec.id), r.rec.id);
            expect(fundLabels(f.rec, view.index, f.option, rate, BUNDLES[set].rules).map((l) => l.id), r.rec.id).toContain("index-version-read");
          }
          for (const f of allFunds(view).filter((x) => !versionRead(x.rec))) expect(fundLabels(f.rec, view.index, f.option, rate, BUNDLES[set].rules).map((l) => l.id), f.rec.id).not.toContain("index-version-read");
        });
        it(`${index}, the ${plan} plan, ${set}: it is never on every fund a house prices`, () => {
          const byHouse = new Map<string, boolean[]>();
          for (const r of runsOf(viewAt(index, plan, set))) byHouse.set(r.house, [...(byHouse.get(r.house) ?? []), versionMark(r.way.value)]);
          for (const [house, marks] of byHouse) if (marks.length > 1) expect(marks.every(Boolean), house).toBe(false);
        });
      }

  it("on the S&P 500 the typed \"not sure\" funds carry it, and the collected funds whose documents do not state the version do only where their printed returns do not show it (F-92 (e))", () => {
    const runs = runsOf(viewAt("index-sp500", "default", "typed"));
    const marked = new Set(runs.filter((r) => versionMark(r.way.value)).map((r) => r.rec.id));
    expect(marked.has("custom-fund-marks-unsure")).toBe(true);
    // today every such collected record's returns show its version: VOO and IVV gross, IE0031442068 net
    for (const id of ["ie0031442068", "us-ivv", "us-voo"]) {
      const rec = must(bundle.funds.find((f) => f.id === id), id);
      expect(versionRead(rec), id).toBe(true);
      expect(marked.has(id), id).toBe(false);
    }
    for (const id of ["ie00b5bmr087", "ie00b3ycgj38", "custom-fund-marks-net", "custom-fund-marks-gross", "custom-fund-marks-futures"]) expect(marked.has(id), id).toBe(false);
    const unreadRuns = runsOf(viewAt("index-sp500", "default", "unread"));
    for (const id of ["ie0031442068", "us-ivv", "us-voo"]) expect(unreadRuns.some((r) => r.rec.id === id && versionMark(r.way.value)), `${id} with nothing read`).toBe(true);
  });

  it("it follows its cause: the same record with its version stated as net loses it and leaves the same, stated as gross loses it and leaves at least as much", () => {
    for (const id of ["ie0031442068", "us-voo"]) {
      // the version as each answer would give it, with nothing read from the printed returns (F-92 (e))
      const as = (dividends: "net" | "gross" | "unstated") => {
        const funds = unread.funds.map((f) => (f.id === id && f.tracking_record ? { ...f, tracking_record: { ...f.tracking_record, benchmark: { ...f.tracking_record.benchmark, dividends } } } : f));
        const b = { ...unread, funds };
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
  const inputsOf = (v: SiteValue) => (v.computed_from?.inputs ?? {}) as Record<string, SiteValue>;
  /** A-07 from the fund's reports or its gap entered, as the fund's part lists it among its inputs (F-92 (b), F-133 (b)). */
  const a07Of = (fund: SiteValue): SiteValue | undefined => Object.values((fund.computed_from?.inputs ?? {}) as Record<string, SiteValue>).find((v) => v.computed_from?.formula === "F-133" || v.computed_from?.formula === "F-92");
  it("VOO's figures, with nothing read from its printed returns, say its documents do not state the version, in the years' words, never the typed fund's", () => {
    const pc = pairOf("unread", "us-voo");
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
  it("a typed fund's A-07 line is a collected one's: the gap with the net index's deduction and its own counted tax among its inputs (F-133 (b))", () => {
    const keys = (v: SiteValue | undefined) => Object.keys((must(v, "an A-07 line").computed_from?.inputs ?? {}) as Record<string, SiteValue>);
    const w = invest.pair.fundInputs;
    for (const [set, fund] of [["collected", "ie00b5bmr087"], ["typed", "custom-fund-marks-net"], ["typed", "custom-fund-marks-unsure"]] as const) {
      const a07 = a07Of(pairOf(set, fund).fund);
      expect(a07?.computed_from?.formula, fund).toBe("F-133");
      expect(keys(a07), fund).toEqual(expect.arrayContaining([w.netDeduction, w.insideTax]));
    }
  });
  it("where the two ends of w cost the same, the sheets split as the run does, at the high end, with no doubt (F-133 (b))", () => {
    // S&P 500, fee 0.07%, −0.50 against the net index: A-07 = 0.43 + 0.339 − w, w Ireland's 0.1695 (way not said) or Luxembourg's 0.339
    // (country not said), 0.839% a year with the fee either way
    for (const [fund, a07, tax] of [["custom-fund-marks-way", 0.5995, 0.1695], ["custom-fund-marks-country", 0.43, 0.339]] as const) {
      const pc = pairOf("typed", fund);
      const line = must(a07Of(pc.fund), `${fund}'s A-07`);
      expect(line.value, fund).toBeCloseTo(a07, 2);
      const inside = must(inputsOf(pc.fund)[invest.pair.fundInputs.insideTax], `${fund}'s inside tax`);
      expect(inside.value, fund).toBeCloseTo(tax, 2);
      for (const v of [line, inside, pc.left, pc.tax]) expect(v.doubt, fund).toBeUndefined();
    }
  });
  it("where A-07 is the same at either version and only the fund's counted tax is not, that tax carries it, and A-07 does not (F-92 (d))", () => {
    const pc = pairOf("typed", "custom-fund-marks-lead");
    const line = must(a07Of(pc.fund), "the A-07 line");
    expect(line.value).toBe(0);
    expect(versionMark(line)).toBe(false);
    const inner = must(inputsOf(line)[invest.pair.fundInputs.insideTax], "the A-07 line's inside tax");
    const inside = must(inputsOf(pc.fund)[invest.pair.fundInputs.insideTax], "the run's inside tax");
    for (const v of [inner, inside, pc.left, pc.tax]) {
      expect(v.value).toBeGreaterThan(0);
      expect(versionMark(v)).toBe(true);
      expect(sheetText(v)).toContain(first(numbers.gapVersionDoubt.entered.text.slice(numbers.gapVersionDoubt.entered.line.length + 1)));
    }
  });
  it("a run whose A-07 is replaced whole carries no doubt of a version, which only its years' reading had (F-92 (d))", () => {
    const b = BUNDLES.typed;
    const fundId = "custom-fund-marks-unsure";
    const f = must(allFunds(viewAt("index-sp500", "default", "typed")).find((x) => x.rec.id === fundId), fundId);
    const providerId = must(Object.keys(f.byHouse).find((h) => "valueN" in (f.byHouse[h] ?? {})), `a house that prices ${fundId}`);
    const run = (tracking?: number) => must(pairRow({ bundle: b, index: refOf(b, "index-sp500"), plan: PLANS.default, fundId, providerId, fxChange: 0, ...(tracking === undefined ? {} : { tracking }) }), `${fundId}'s run`).run;
    const marked = (r: ReturnType<typeof run>) => r.labels.some((l) => l.code === "cautious" && "version" in l && !!l.version);
    expect(marked(run())).toBe(true);
    expect(marked(run(0.002))).toBe(false);
  });
  it("VOO and IVV, whose printed returns show the gross version, run on it: A-07 is the shortfall beyond the fees, with no net deduction and no \"~\" (F-92 (e), F-133 (c))", () => {
    for (const fund of ["us-voo", "us-ivv"]) {
      const pc = pairOf("collected", fund);
      const line = must(a07Of(pc.fund), `${fund}'s A-07`);
      expect(line.computed_from?.formula, fund).toBe("F-92");
      expect(Object.keys(inputsOf(line)), fund).not.toContain(invest.pair.fundInputs.netDeduction);
      for (const v of [pc.left, pc.fund, pc.tax, line]) expect(versionMark(v), fund).toBe(false);
      // the same record with nothing read runs at the net reading, which charges its deduction beside its shortfall
      const before = must(a07Of(pairOf("unread", fund).fund), `${fund}'s A-07 with nothing read`);
      expect(Number(before.value), fund).toBeGreaterThan(Number(line.value));
    }
  });
  it("the gap's sheet says the version was read from the fund's printed returns, and the column reads it as that version", () => {
    for (const [id, version] of [["us-voo", "gross"], ["us-ivv", "gross"], ["ie0031442068", "net"]] as const) {
      const rec = must(bundle.funds.find((f) => f.id === id), id);
      expect(gapStateOf(rec), id).toBe(version);
      const kind = inputsOf(must(gapValue(rec, t), `${id}'s gap`))[invest.kinds.gapInputKind];
      expect(kind?.value, id).toBe(invest.kinds.gapKindRead[version]);
      // a calculation of F-92 (e), not another fund's document stated as this one's: that document is its input, on its own date
      expect([kind?.state, kind?.computed_from?.formula], id).toEqual(["computed", "F-92"]);
      const read = must(rec.tracking_record?.benchmark.read, `${id}'s reading`);
      const from = must(inputsOf(must(kind, `${id}'s kind`))[invest.kinds.gapInputReadFrom], `${id}'s reference`);
      expect([from.value, from.source.url, from.checked, from.own], id).toEqual([invest.kinds.gapKindWord.net, read.source.url, read.checked, read.manager]);
    }
  });
  it("IE0031442068, whose printed returns equal the net version's, runs at the net version as a fund that states it, with no \"~\"", () => {
    const pc = pairOf("collected", "ie0031442068");
    const line = must(a07Of(pc.fund), "its A-07");
    expect(line.computed_from?.formula).toBe("F-133");
    expect(Object.keys(inputsOf(line))).toEqual(expect.arrayContaining([invest.pair.fundInputs.netDeduction, invest.pair.fundInputs.insideTax]));
    for (const v of [pc.left, pc.fund, pc.tax, line, ...Object.values(inputsOf(line))]) expect(versionMark(v)).toBe(false);
    // its sheet's words are a stated version's
    expect(line.about).toBe(invest.pair.fundInputs.beyondNetAbout(must(bundle.funds.find((f) => f.id === "ie0031442068")?.tracking_record, "its years").years.map((y) => y.year), "S&P Dow Jones Indices", false, "listed"));
    // a foreign fund's years are set against today's listed fees (F-92 (b)), never fees it charged each year
    expect(line.about).toContain("שהיא גובה היום");
    expect(line.about).not.toContain("שגבתה");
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
  it("on an index the person added, a typed fund holding its shares with its version not chosen: the run, its inside tax's sheet and the checklist all carry the doubt, since w alone sets the net reading dearer (F-92 (d))", () => {
    // no net deduction is known on an added index, so A-07 is max(0, s) at either version and the net reading adds w, which the gross one does not
    const index: CustomIndex = { id: "custom-marks-us", name: "US", added: t, region: "us", dividendYield: entered(1.5, "pct_per_year", t, invest.customEntries.fields.indexYield) };
    const draft = { ...fundDraftOf(null, { buyAt: "europe-usd", country: "IE" }), buyAt: "europe-usd" as const, fixed: 0.07, payout: "accumulating" as const, hedged: false, tracking: "physical" as const, gap: -0.5 };
    const b = withCustomEntries(bundle, ["unsure", "net"].map((v) => fundFromDraft(withCent({ ...draft, indexVersion: v as FundDraft["indexVersion"], name: `added ${v}` }, "USD"), `custom-fund-added-${v}`, index.id, t, "USD")), [index]);
    const ref = refOfCustom(index);
    for (const [version, marked] of [["unsure", true], ["net", false]] as const) {
      const fundId = `custom-fund-added-${version}`;
      const rec = must(b.funds.find((f) => f.id === fundId), fundId);
      const view = buildInvest({ bundle: b, index: ref, plan: PLANS.default });
      const house = must(Object.entries(must(allFunds(view).find((f) => f.rec.id === fundId), `${fundId} on the added index`).byHouse).find(([, w]) => "valueN" in w)?.[0], `a house that prices ${fundId}`);
      const pc = must(pairCostsKept({ bundle: b, index: ref, plan: PLANS.default, fundId, providerId: house }), `${house} prices ${fundId}`);
      const inside = must(inputsOf(pc.fund)[invest.pair.fundInputs.insideTax], `${fundId}'s inside tax`);
      expect(inside.value, fundId).toBeGreaterThan(0);
      for (const v of [pc.left, pc.tax, inside]) expect(versionMark(v), fundId).toBe(marked);
      if (marked) expect(sheetText(inside)).toContain(first(numbers.gapVersionDoubt.entered.text.slice(numbers.gapVersionDoubt.entered.line.length + 1)));
      expect(versionReadDearer(rec, ref, rulesRate(b)), fundId).toBe(marked);
    }
  });
});
