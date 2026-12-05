// A gap to its index the person enters for a fund they type (F-92 (a)), and the index's version they say it measures against: they run on
// F-92 (b) and F-133 as a collected fund's `tracking_record` does, so a typed fund with a collected fund's facts runs to the collected
// fund's figure. The expected gaps are the means of the records' own yearly figures (data/funds/), worked out here; the expected figures
// are the collected records' own runs, never what the typed run printed.
import { readFileSync } from "node:fs";
import { PERIOD_RETURN_MAX } from "./index-years";
import { describe, expect, it } from "vitest";
import type { FundRecord } from "@finance-tool/schema";
import { comparedGapOf } from "@finance-tool/engine";
import { answeredFunds, customFundGaps, draftGapBeyond, gapFormOf, gapFormsFor, gapProblemOf, periodGap, PERIOD_YEARS_MAX, recordOfFund, validCustomFunds, withCustomEntries, type BuyAt, type CustomFund, type FundDraft } from "./custom-entries";
import { fundWayAt, indexById, optionOfFund, reportGapFigure, rulesRate, type FundWay, type WayPrice } from "./invest";
import { panelStateOf } from "../components/invest/custom-entries";
import { dividendTaxChip, dividendTaxLabel } from "./labels";
import { buildIndicesBundle } from "./providers.server";
import type { WorkbenchInputs } from "./providers";
import { entered } from "./value";
import { numbers } from "../copy";
import { asAnswered, withCent, fundFromDraft, draftOf, answersOf } from "./typed-fund-fixtures";

/** Why a typed fund has no price (`customFundGaps`), under the option its record falls in with no index read (`optionOfFund`). */
const gapsOf = (f: CustomFund) => {
  const r = recordOfFund(f, "USD", null);
  return customFundGaps(r, optionOfFund(r, undefined));
};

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
const vanguardDist = record("ie00b3xxrp09@2026-11-07.json");
// as the site loads it, with the version its printed returns show (F-92 (e)), which a record read from its file does not hold
const iusa = must(bundle.funds.find((f) => f.id === "ie0031442068"), "ie0031442068");

/** F-92 (a): the mean of a record's yearly gaps, fund less index, percent a year. */
const meanGap = (r: FundRecord) => {
  const ys = must(r.tracking_record, `${r.id}'s years`).years;
  return ys.reduce((a, y) => a + (y.fund_pct - y.tracking_pct), 0) / ys.length;
};

/** A record's years as the yearly rows a person types from the fund's own table. */
const rowsOf = (r: FundRecord): FundDraft["gapRows"] => must(r.tracking_record, `${r.id}'s years`).years.map((y) => ({ year: y.year, fund: y.fund_pct, index: y.tracking_pct }));

/**
 * A fund typed with a collected record's facts: Irish, at its yearly fee, paying out as it does, bought in Europe in dollars at its unit price
 * unless `buyAt` says otherwise, elsewhere at the least unit price (`withCent`).
 */
const typedLike = (r: FundRecord, more: Partial<Omit<FundDraft, "buyAt">>, id = `custom-fund-${r.id}`, buyAt: BuyAt = "europe-usd"): CustomFund =>
  fundFromDraft(
    asAnswered(withCent({
      ...draftOf(null, { buyAt, country: "IE" }),
      buyAt,
      name: id,
      fixed: must(r.fees.fixed_management?.value as number | undefined, "the yearly fee"),
      payout: must(r.distribution_policy, "the payout"),
      ...(r.distribution ? { yield: r.distribution.yield.value as number, perYear: r.distribution.per_year as FundDraft["perYear"] } : {}),
      hedged: false,
      tracking: r.replication?.method === "swap" ? "swap" : "physical",
      ...(buyAt === "europe-usd" ? { unitPrice: { value: must(r.share_price?.value as number | undefined, "the unit price"), unit: "usd" as const } } : {}),
      ...more,
    })),
    id,
    SP,
    t,
  );

const priced = (w: FundWay) => Object.fromEntries(Object.entries(w.byHouse).flatMap(([h, at]) => ("valueN" in at ? [[h, (at as WayPrice).valueN]] : [])));
const wayOf = (f: CustomFund | null, fundId: string) => {
  const b = f ? withCustomEntries(bundle, [f], []) : bundle;
  return must(fundWayAt({ bundle: b, index: must(indexById(b, SP), "the S&P 500"), plan, fundId }), fundId);
};
const sameFigures = (mine: Record<string, number>, theirs: Record<string, number>) => {
  expect(Object.keys(theirs).length).toBeGreaterThan(0);
  expect(Object.keys(mine).sort()).toEqual(Object.keys(theirs).sort());
  for (const [house, v] of Object.entries(theirs)) expect(mine[house], house).toBeCloseTo(v, 6);
};


/** A saved fund as the device would hold it with `gap` in place of its answers' gap: what `validCustomFunds` is given to read. */
const gapIn = (f: CustomFund, gap: unknown): Record<string, unknown> => ({ ...f, measure: { ...f.measure, gap } });

describe("a typed fund with a collected fund's facts and its gap runs to the collected fund's figure (F-92 (a), (b), F-133 (b), F-107)", () => {
  const funds = [
    ["Invesco's S&P 500 swap fund (ie00b3ycgj38)", invesco],
    ["iShares' S&P 500 fund that holds the shares (ie00b5bmr087)", ishares],
    ["Vanguard's S&P 500 fund that pays out its dividends (ie00b3xxrp09)", vanguardDist],
    // its documents do not say which version of the index it measures against, and its printed returns show the net one (F-92 (e)): typed
    // as that version, it runs as the record does, neither with the "~"
    ["iShares' S&P 500 fund that pays out, its index's version not stated (ie0031442068)", iusa],
  ] as const;
  /**
   * The version the person picks for a record's benchmark: what its documents say, or what its printed returns show (F-92 (e)), which a
   * person reading those returns would pick; "not sure" where neither says it.
   */
  const versionOf = (r: FundRecord): FundDraft["indexVersion"] => {
    const b = r.tracking_record?.benchmark;
    return b?.read?.dividends ?? (b?.dividends === "unstated" ? "unsure" : (b?.dividends ?? null));
  };
  for (const [name, r] of funds) {
    it(`${name}, the gap typed as one figure`, () => {
      sameFigures(priced(wayOf(typedLike(r, { gap: meanGap(r), indexVersion: versionOf(r) }), `custom-fund-${r.id}`)), priced(wayOf(null, r.id)));
    });
    it(`${name}, the gap typed year by year from the fund's own table`, () => {
      sameFigures(priced(wayOf(typedLike(r, { gapForm: "years", gapRows: rowsOf(r), indexVersion: versionOf(r) }), `custom-fund-${r.id}`)), priced(wayOf(null, r.id)));
    });
    it(`${name}: the typed fund's figures carry the "~" of a version not said exactly where the record's do`, () => {
      const doubts = (w: FundWay) => Object.fromEntries(Object.entries(w.byHouse).flatMap(([h, at]) => ("valueN" in at ? [[h, Object.values(numbers.gapVersionDoubt).some((d) => ((at as WayPrice).value.doubt ?? "").includes(d.text))]] : [])));
      const theirs = doubts(wayOf(null, r.id));
      expect(doubts(wayOf(typedLike(r, { gap: meanGap(r), indexVersion: versionOf(r) }), `custom-fund-${r.id}`))).toEqual(theirs);
      expect(Object.values(theirs).every((d) => d === (r.tracking_record?.benchmark.dividends === "unstated" && !r.tracking_record.benchmark.read)), r.id).toBe(true);
    });
  }

  it("A-07 from the entered gap is the collected record's A-07 from its years, and it comes from the gap entered, not from the site's reading", () => {
    const typed = typedLike(invesco, { gap: meanGap(invesco), indexVersion: "net" });
    const b = withCustomEntries(bundle, [typed], []);
    const rec = must(b.funds.find((f) => f.id === typed.id), "the typed record");
    const mine = must(reportGapFigure(b, rec), "the typed fund's A-07");
    const theirs = must(reportGapFigure(bundle, invesco), "Invesco's A-07");
    expect(mine.value.value).toBeCloseTo(theirs.value.value as number, 9);
    expect(mine.value.computed_from?.formula).toBe("F-133");
    expect(mine.value.doubt).toBeUndefined();
  });

  it("a typed fund changes no other fund's figure: the collected funds on its index run as they do without it", () => {
    const typed = typedLike(invesco, { gap: -3, indexVersion: "net" });
    for (const r of [invesco, ishares, vanguardDist]) expect(priced(wayOf(typed, r.id)), r.id).toEqual(priced(wayOf(null, r.id)));
  });
});

describe("a gap left empty changes nothing; one whose index's version is not said runs at the net reading, the cautious end (F-92 (d))", () => {
  it("an empty gap runs as a fund saved before the questions were asked", () => {
    const empty = typedLike(invesco, {});
    expect(answersOf(empty).gap).toBeUndefined();
    expect(answersOf(empty).indexVersion).toBeUndefined();
    expect(recordOfFund(empty, "USD", null).entered_tracking).toBeUndefined();
    const { gap: _gap, gapForm: _f, gapReturns: _r, gapRows: _y, indexVersion: _v, ...older } = draftOf(empty);
    const before = fundFromDraft(asAnswered({ ...draftOf(null, { buyAt: "europe-usd", country: "IE" }), ...older, buyAt: "europe-usd" }), empty.id, SP, t);
    expect(priced(wayOf(empty, empty.id))).toEqual(priced(wayOf(before, before.id)));
  });

  it("a gap whose index's version is \"not sure\", or not answered, is never dropped: it runs as the same gap against the net version, which charges at least the gross one", () => {
    const id = `custom-fund-${invesco.id}`;
    const none = priced(wayOf(typedLike(invesco, { indexVersion: "unsure" }), id));
    const net = priced(wayOf(typedLike(invesco, { gap: -2, indexVersion: "net" }, id), id));
    const gross = priced(wayOf(typedLike(invesco, { gap: -2, indexVersion: "gross" }, id), id));
    expect(net).not.toEqual(none);
    for (const indexVersion of ["unsure", null] as const) {
      const typed = typedLike(invesco, { gap: -2, indexVersion }, id);
      expect(comparedGapOf(recordOfFund(typed, "USD", null))).toEqual({ kind: "entered", gap: -2, benchmark: "net", said: false });
      const mine = priced(wayOf(typed, id));
      expect(mine, String(indexVersion)).toEqual(net);
      // what is left: the net reading leaves at most what the gross one does, at every account
      for (const [house, v] of Object.entries(mine)) expect(v, house).toBeLessThanOrEqual((gross[house] ?? Number.NaN) + 1e-9);
      // and each figure says the version was not said, with the "~" of a cautious reading; the net answer's says nothing of it
      const way = wayOf(typed, id);
      for (const at of Object.values(way.byHouse)) if ("valueN" in at) expect((at as WayPrice).value.doubt, String(indexVersion)).toContain(numbers.gapVersionDoubt.entered.text);
    }
    for (const at of Object.values(wayOf(typedLike(invesco, { gap: -2, indexVersion: "net" }, id), id).byHouse)) if ("valueN" in at) expect((at as WayPrice).value.doubt ?? "").not.toContain(numbers.gapVersionDoubt.entered.text);
  });

  it("a typed fund's gap is compared alone, whatever the funds collected on its index measure against, in the panel as on the page (F-92 (d))", () => {
    const ta = must(indexById(bundle, "index-ta125"), "TA-125");
    const draft = (indexVersion: FundDraft["indexVersion"], gap: number | null) =>
      withCent({ ...draftOf(null, { buyAt: "tase", country: "IL" }, true), buyAt: "tase" as const, name: "custom-fund-ta", fixed: 0.25, variable: 0.1, trustee: 0.02, payout: "accumulating" as const, hedged: false, tracking: "physical" as const, gap, indexVersion });
    const fund = (d: ReturnType<typeof draft>) => fundFromDraft(asAnswered(d), "custom-fund-ta", ta.id, t);
    const gross = draft("gross", -1);
    const rec = recordOfFund(fund(gross), "NIS", null);
    expect(comparedGapOf(rec)).toMatchObject({ kind: "entered", benchmark: "gross", said: true });
    // what the panel reads and what the page reads once it is saved: the same record, compared alone
    const saved = must(withCustomEntries(bundle, [fund(gross)], []).funds.find((f) => f.id === rec.id), "the typed record");
    expect(comparedGapOf(saved)).toEqual(comparedGapOf(rec));
    expect(panelStateOf(gross, ta, t, bundle).needs.find((x) => x.id === "gap")?.state).toBe("done");
    // compared, the gap moves the fund's price
    const value = (d: ReturnType<typeof draft>) => {
      const f = fund(d);
      const b = withCustomEntries(bundle, [f], []);
      return priced(must(fundWayAt({ bundle: b, index: must(indexById(b, ta.id), "TA-125"), plan, fundId: f.id }), f.id));
    };
    const none = value(draft(null, null));
    expect(Object.keys(none).length).toBeGreaterThan(0);
    expect(value(gross)).not.toEqual(none);
  });
});

describe("the index's version on its own, with no gap: a swap fund's deduction (F-133 (a))", () => {
  it("net, as the person said it, is their statement; not said, or gross, the site's reading, which says the answer; the deduction the same", () => {
    const id = `custom-fund-${invesco.id}`;
    const said = typedLike(invesco, { indexVersion: "net" }, id);
    const notSaid = typedLike(invesco, {}, id);
    const gross = typedLike(invesco, { indexVersion: "gross" }, id);
    const labelOf = (f: CustomFund) => {
      const b = withCustomEntries(bundle, [f], []);
      const rec = must(b.funds.find((x) => x.id === id), "the typed record");
      const index = must(indexById(b, SP), "the S&P 500");
      const chip = dividendTaxChip(rec, index, rulesRate(b), b.rules);
      return { id: dividendTaxLabel(rec, index, rulesRate(b)), explain: chip?.explain ?? "" };
    };
    expect(labelOf(said).id).toBe("tax-fund-dividend-net-entered");
    expect(labelOf(notSaid).id).toBe("tax-fund-dividend-net-reading");
    expect(labelOf(gross).id).toBe("tax-fund-dividend-net-reading");
    // the reading's words say the answer: none, or the gross version
    expect(labelOf(notSaid).explain).toContain("לא הזנתם מול איזו גרסה");
    expect(labelOf(gross).explain).toContain("הזנתם שהקרן נמדדת מול גרסת הברוטו");
    expect(priced(wayOf(said, id))).toEqual(priced(wayOf(notSaid, id)));
    expect(priced(wayOf(said, id))).toEqual(priced(wayOf(gross, id)));
  });
});

describe("a typed hedged fund is priced on the gap entered, which F-92 (d) always compares (F-92 (c))", () => {
  const hedged = (more: Partial<Omit<FundDraft, "buyAt">>) => typedLike(invesco, { hedged: true, ...more }, "custom-fund-hedged", "tase");
  // a hedged fund's returns against the plain index over five years: 60% against 64%
  const period = { gapForm: "returns" as const, gapReturns: { fund: 60, index: 64, years: 5 } };

  it("none entered has no price; one entered has, against the version said or, not said, at the net reading", () => {
    expect(gapsOf(hedged({}))).toContain("no-hedge-entered");
    for (const indexVersion of ["net", "gross", "unsure", null] as const) {
      const priceable = hedged({ ...period, indexVersion });
      expect(gapsOf(priceable), String(indexVersion)).toEqual([]);
      expect(Object.keys(priced(wayOf(priceable, priceable.id))).length, String(indexVersion)).toBeGreaterThan(0);
    }
    const yearly = hedged({ gapForm: "years", gapRows: [{ year: 2024, fund: 20, index: 22 }], indexVersion: "net" });
    expect(gapsOf(yearly)).toEqual([]);
  });

  it("is asked its returns over a period or year by year, never one figure, which leaves its hedging cost out (ETF-75, ETF-108)", () => {
    expect(gapFormsFor(true)).toEqual(["returns", "years"]);
    expect(gapFormsFor(false)).toContain("difference");
    expect(gapFormsFor(null)).toContain("difference");
    // one figure typed, then the hedge answered yes: the form asks over a period, and no figure is saved
    const draft: FundDraft = { ...draftOf(null, { buyAt: "tase", country: "IE" }), hedged: true, gapForm: "difference", gap: -0.3 };
    expect(gapFormOf(draft)).toBe("returns");
    const figure = hedged({ gap: -0.3, indexVersion: "net" });
    expect(answersOf(figure).gap).toBeUndefined();
    expect(gapsOf(figure)).toContain("no-hedge-entered");
    // a hedged fund's single figure in a saved file is not read, and the fund is kept
    const plain = typedLike(invesco, { gap: -0.3, indexVersion: "net" }, "custom-fund-hedged", "tase");
    const [back] = validCustomFunds([{ ...plain, hedged: true }]);
    expect(back?.id).toBe(plain.id);
    expect((back ? answersOf(back) : undefined)?.gap).toBeUndefined();
    expect((validCustomFunds([plain])[0] ? answersOf(validCustomFunds([plain])[0]) : undefined)?.gap?.kind).toBe("difference");
  });
});

describe("a saved fund with a gap (F-92 (a))", () => {
  const saved = typedLike(invesco, { gap: -0.25, indexVersion: "gross" });
  const savedAnswer = answersOf(saved).gap;
  const savedGap = must(savedAnswer?.kind === "difference" ? savedAnswer.value : null, "the gap saved");
  const fromReturns = typedLike(invesco, { gapForm: "returns", gapReturns: { fund: 80, index: 81.5, years: 5 }, indexVersion: "net" }, "custom-fund-returns");
  const fromYears = typedLike(invesco, { gapForm: "years", gapRows: [{ year: 2024, fund: 24.5, index: 24.9 }, { year: 2025, fund: 17.2, index: 17.4 }, { year: 2023, fund: null, index: 26 }], indexVersion: "unsure" }, "custom-fund-years");

  it("reads back as it was saved, and an export carries it, in each form", () => {
    const back = validCustomFunds(JSON.parse(JSON.stringify([saved, fromReturns, fromYears])) as unknown[]);
    expect(back).toEqual([saved, fromReturns, fromYears]);
    const funds = answeredFunds(back, []);
    expect(recordOfFund(must(funds[0], "the fund"), "USD", null).entered_tracking).toEqual({ benchmark: "gross", gap: savedGap });
    expect(recordOfFund(must(funds[2], "the fund"), "USD", null).entered_tracking?.benchmark).toBe("unstated");
  });

  it("from the fund's and its index's returns over one period, each compounded to a year, the record holds their difference, listing them", () => {
    // 80.0% and 81.5% over 5 years: 1.8^(1/5) − 1.815^(1/5) = 1.1247461 − 1.1266145, −0.1868 points a year
    const g = must(recordOfFund(fromReturns, "USD", null).entered_tracking?.gap, "the gap");
    expect(g.value).toBeCloseTo(-0.18683593, 7);
    expect(Object.keys((g as { computed_from?: { inputs: object } }).computed_from?.inputs ?? {})).toHaveLength(3);
  });

  it("from years, the mean of the years wholly typed, listing their returns; a row left half-typed is not among them", () => {
    // 2024: 24.5 − 24.9 = −0.4; 2025: 17.2 − 17.4 = −0.2; the mean −0.3
    const yearsGap = answersOf(fromYears).gap;
    expect(yearsGap?.kind === "years" ? yearsGap.rows.map((r) => r.year) : null).toEqual([2024, 2025]);
    const g = must(recordOfFund(fromYears, "USD", null).entered_tracking?.gap, "the gap");
    expect(g.value).toBeCloseTo(-0.3, 12);
    expect(Object.keys((g as { computed_from?: { inputs: object } }).computed_from?.inputs ?? {})).toHaveLength(4);
  });

  it("rows that name a year twice save no gap", () => {
    const twice = typedLike(invesco, { gapForm: "years", gapRows: [{ year: 2024, fund: 1, index: 2 }, { year: 2024, fund: 3, index: 3 }] }, "custom-fund-twice");
    expect(answersOf(twice).gap).toBeUndefined();
  });

  it("an older entry, saved before the questions, loads unchanged", () => {
    // saved before the questions: its way of following held flat, with no version and no gap; it reads back as the answers measure
    const { measure: _measure, ...rest } = saved;
    const older = { ...rest, tracking: answersOf(saved).tracking };
    expect(validCustomFunds([older])).toEqual([{ ...rest, measure: { kind: "answers", tracking: answersOf(saved).tracking } }]);
  });

  it("a gap or a version not of the shape the panel saves is not read, and the fund is kept", () => {
    const yearsGap = answersOf(fromYears).gap;
    const rows = (yearsGap?.kind === "years" ? yearsGap.rows : []) as readonly object[];
    const bad = [
      { kind: "difference", value: { ...savedGap, value: 500 } },
      { value: savedGap },
      { ...answersOf(fromReturns).gap, years: { ...savedGap, unit: "years", value: 0 } },
      { kind: "years", rows: [] },
      { kind: "years", rows: [rows[0], rows[0]] },
      { kind: "years", rows: [{ ...rows[0], year: 1900 }] },
      "x",
    ];
    for (const gap of bad) {
      const [back] = validCustomFunds([gapIn(saved, gap)]);
      expect(back?.id).toBe(saved.id);
      expect((back ? answersOf(back) : undefined)?.gap).toBeUndefined();
    }
    const [noVersion] = validCustomFunds([{ ...saved, measure: { ...saved.measure, indexVersion: "maybe" } }]);
    expect((noVersion ? answersOf(noVersion) : undefined)?.indexVersion).toBeUndefined();
  });

  it("a gap below zero is kept, since a fund that trailed its index is entered with a minus", () => {
    const trailing = typedLike(invesco, { gap: -1.2, indexVersion: "net" });
    const back = (validCustomFunds([trailing])[0] ? answersOf(validCustomFunds([trailing])[0]) : undefined)?.gap;
    expect(back?.kind === "difference" ? back.value.value : null).toBe(-1.2);
  });
});

describe("a gap with a problem holds the save, so nothing typed there drops out unseen", () => {
  const draft = (more: Partial<FundDraft>): FundDraft => ({ ...draftOf(null, { buyAt: "europe-usd", country: "IE" }), ...more });
  it("a period's returns or its length typed in part, a yearly row with its year or a return missing, a year twice, returns beyond the site's bound", () => {
    expect(gapProblemOf(draft({ gapForm: "returns", gapReturns: { fund: 60, index: null, years: 5 } }), t)).toBe("partial");
    expect(gapProblemOf(draft({ gapForm: "years", gapRows: [{ year: 2024, fund: 20, index: 22 }, { year: 2023, fund: null, index: 26 }] }), t)).toBe("partial");
    expect(gapProblemOf(draft({ gapForm: "years", gapRows: [{ year: 2024, fund: null, index: null }] }), t)).toBe("partial");
    expect(gapProblemOf(draft({ gapForm: "years", gapRows: [{ year: 2024, fund: 1, index: 2 }, { year: 2024, fund: 3, index: 3 }] }), t)).toBe("twice");
    expect(gapProblemOf(draft({ gapForm: "returns", gapReturns: { fund: 10_000, index: -99, years: 1 } }), t)).toBe("beyond");
  });
  it("none where the gap saves as typed, or nothing of it is typed: an empty row added is no row", () => {
    expect(gapProblemOf(draft({}), t)).toBeNull();
    expect(gapProblemOf(draft({ gapForm: "returns", gapReturns: { fund: 60, index: 64, years: 5 } }), t)).toBeNull();
    expect(gapProblemOf(draft({ gapForm: "years", gapRows: [{ year: 2024, fund: 20, index: 22 }, { year: null, fund: null, index: null }] }), t)).toBeNull();
    // a form not asked holds nothing: returns typed in part while the form asked is the tracking difference
    expect(gapProblemOf(draft({ gapForm: "difference", gapReturns: { fund: 60, index: null, years: null }, gap: -0.3 }), t)).toBeNull();
  });
  it("takes a return of a long period that a factsheet prints: 45 years at 11% a year, about 10,800%, is a return the form takes (F-92 (a)'s bounds)", () => {
    const fund = (Math.pow(1.11, 45) - 1) * 100;
    expect(fund).toBeGreaterThan(10_000);
    expect(fund).toBeLessThan(PERIOD_RETURN_MAX);
    expect(Math.pow(1.2, PERIOD_YEARS_MAX) * 100 - 100).toBeLessThan(PERIOD_RETURN_MAX);
    const saved = typedLike(invesco, { gapForm: "returns", gapReturns: { fund, index: (Math.pow(1.112, 45) - 1) * 100, years: 45 }, indexVersion: "net" }, "custom-fund-long");
    expect(answersOf(saved).gap?.kind).toBe("returns");
    expect((validCustomFunds([saved])[0] ? answersOf(validCustomFunds([saved])[0]) : undefined)?.gap?.kind).toBe("returns");
  });
});

describe("a period of at least a year, a gap no fund has, and years that are over (F-92 (a))", () => {
  const returns = (fund: number, index: number, years: number) => typedLike(invesco, { gapForm: "returns", gapReturns: { fund, index, years }, indexVersion: "net" }, "custom-fund-returns");
  const periodDraft = (gapReturns: FundDraft["gapReturns"]): FundDraft => ({ ...draftOf(null, { buyAt: "europe-usd", country: "IE" }), gapForm: "returns", gapReturns });
  // the parser's view of a saved gap: the one a year's period saves, with the returns and period put in
  const saved = must(answersOf(returns(10, 20, 2)).gap, "a saved period gap") as Extract<NonNullable<ReturnType<typeof answersOf>["gap"]>, { kind: "returns" }>;
  const savedAs = (fund: number, index: number, years: number) => ({ ...saved, fund: { ...saved.fund, value: fund }, index: { ...saved.index, value: index }, years: { ...saved.years, value: years } });

  for (const [fund, index, years, what] of [
    [50, 40, 0.0001, "50% against 40% over 0.0001 years, whose yearly rates overflow to no number"],
    [10, 20, 0.01, "10% against 20% over 0.01 years, a gap of thousands of points a year"],
  ] as const)
    it(`${what}: under a year, the form refuses the period, the draft saves no gap and a saved one is not read`, () => {
      expect(periodGap(fund, index, years)).toBeNull();
      expect(answersOf(returns(fund, index, years)).gap).toBeUndefined();
      expect(draftGapBeyond(periodDraft({ fund, index, years }), t)).toBe(false);
      const [back] = validCustomFunds([gapIn(returns(10, 20, 2), savedAs(fund, index, years))]);
      expect((back ? answersOf(back) : undefined)?.gap).toBeUndefined();
    });

  it("over a year, returns that work out beyond 100% a year either way are no gap, said under them; a gap within it is kept", () => {
    // 10,000% against −99% over a year: 101 − 0.01, a gap of 10,099 points
    expect(periodGap(10_000, -99, 1)).toBeNull();
    expect(draftGapBeyond(periodDraft({ fund: 10_000, index: -99, years: 1 }), t)).toBe(true);
    expect(answersOf(returns(10_000, -99, 1)).gap).toBeUndefined();
    expect((validCustomFunds([gapIn(returns(10, 20, 2), savedAs(10_000, -99, 1))])[0] ? answersOf(validCustomFunds([gapIn(returns(10, 20, 2), savedAs(10_000, -99, 1))])[0]) : undefined)?.gap).toBeUndefined();
    // 10% against 20% over a year: −10 points, within it
    expect(periodGap(10, 20, 1)).toBeCloseTo(-10, 12);
    expect(draftGapBeyond(periodDraft({ fund: 10, index: 20, years: 1 }), t)).toBe(false);
    expect(answersOf(returns(10, 20, 1)).gap?.kind).toBe("returns");
  });

  it("year by year, a mean beyond 100% a year is no gap, and a year not over when it was typed is not among the years", () => {
    const years = (gapRows: FundDraft["gapRows"]) => typedLike(invesco, { gapForm: "years", gapRows, indexVersion: "net" }, "custom-fund-years");
    expect(answersOf(years([{ year: 2024, fund: 500, index: 10 }])).gap).toBeUndefined();
    expect(draftGapBeyond({ ...draftOf(null, { buyAt: "europe-usd", country: "IE" }), gapForm: "years", gapRows: [{ year: 2024, fund: 500, index: 10 }] }, t)).toBe(true);
    const thisYear = Number(t.slice(0, 4));
    expect(answersOf(years([{ year: thisYear, fund: 5, index: 6 }])).gap).toBeUndefined();
    expect(answersOf(years([{ year: thisYear - 1, fund: 5, index: 6 }])).gap?.kind).toBe("years");
    // a saved row of a year not over on the day its returns were typed is not read
    const kept = must(answersOf(years([{ year: thisYear - 1, fund: 5, index: 6 }])).gap, "the saved years") as Extract<NonNullable<ReturnType<typeof answersOf>["gap"]>, { kind: "years" }>;
    const row = must(kept.rows[0], "the row");
    expect((validCustomFunds([gapIn(returns(10, 20, 2), { ...kept, rows: [{ ...row, year: thisYear }] })])[0] ? answersOf(validCustomFunds([gapIn(returns(10, 20, 2), { ...kept, rows: [{ ...row, year: thisYear }] })])[0]) : undefined)?.gap).toBeUndefined();
    expect((validCustomFunds([gapIn(returns(10, 20, 2), kept)])[0] ? answersOf(validCustomFunds([gapIn(returns(10, 20, 2), kept)])[0]) : undefined)?.gap).toEqual(kept);
  });
});
