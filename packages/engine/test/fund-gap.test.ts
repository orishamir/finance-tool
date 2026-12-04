// F-92 to F-94 (2026-10-29): a fund's gap to its index from its reports, the dollar against the shekel from month-end rates, and where
// two results meet. Expected figures are the reports' own numbers worked through each formula's definition.
import { describe, expect, it } from "vitest";
import { comparedGapOf, comparedYears, gapOverPeriod, gapVersionOf, firstFullYear, shortfallBeyondFees, shortfallOfGap, gapToIndex, kindRecord, stretchRange, trackingBeyondFees, variableForward, yearlyChanges } from "../src/index.ts";

// Harel's hedged S&P 500 fund 5127527, annual report 31.12.2025: fund against the index in dollars
const hedged = [
  { year: 2025, fund_pct: 15.32, tracking_pct: 17.43 },
  { year: 2024, fund_pct: 21.86, tracking_pct: 24.16 },
  { year: 2023, fund_pct: 23.6, tracking_pct: 25.7 },
  { year: 2022, fund_pct: -21.78, tracking_pct: -18.52 },
];
// Harel's unhedged tracking fund 5129275: ahead of its index every year
const ahead = [
  { year: 2025, fund_pct: 3.04, tracking_pct: 2.61 },
  { year: 2024, fund_pct: 25.48, tracking_pct: 24.96 },
];

describe("F-92 the gap to the index", () => {
  it("is the mean of the fund's return less its index's", () => {
    expect(gapToIndex(hedged)).toBeCloseTo((-2.11 - 2.3 - 2.1 - 3.26) / 4, 10);
    expect(gapToIndex([])).toBeNull();
  });
  it("gives A-07 as the shortfall beyond the fees, and 0 for a fund ahead of its fees", () => {
    // 0.32% fees (0% fixed, 0.3% variable, 0.02% trustee)
    expect(trackingBeyondFees(hedged, 0.0032)).toBeCloseTo(0.024425 - 0.0032, 10);
    expect(trackingBeyondFees(ahead, 0.00125)).toBe(0);
    expect(trackingBeyondFees([], 0.01)).toBeNull();
  });
  // MTF TA-90 1150259, annual report 30.06.2026: returns p. 6, fees charged p. 8 ("הוצאות שנפרעו מנכסי הקרן"); listed fees today 0.705%
  const mtf90 = [
    { year: 2025, fund_pct: 45.67, tracking_pct: 46.56, fees_charged: { fixed: 0.6, variable: 0.07, trustee: 0.005 } },
    { year: 2024, fund_pct: 30.26, tracking_pct: 30.86, fees_charged: { fixed: 0.45, variable: 0.1, trustee: 0.005 } },
    { year: 2023, fund_pct: 3.91, tracking_pct: 4.27, fees_charged: { fixed: 0.45, variable: 0.1, trustee: 0.0054 } },
  ];
  it("sets each year against the fees charged that year, not today's (2026-11-07, the site's convention)", () => {
    // per year −gap − c_y, in points: 0.89 − 0.675, 0.60 − 0.555, 0.36 − 0.5554; their mean, as a fraction
    const each = [0.89 - 0.675, 0.6 - 0.555, 0.36 - 0.5554];
    expect(trackingBeyondFees(mtf90, 0.00705)).toBeCloseTo(each.reduce((a, x) => a + x, 0) / 3 / 100, 12);
    // today's fees against the mean gap would give 0: max(0, 0.6167% − 0.705%)
    expect(trackingBeyondFees(mtf90.map(({ fees_charged: _, ...y }) => y), 0.00705)).toBe(0);
    // the mean is taken before the floor: 2023 moved to a 0.27-point shortfall, 0.2854 points inside its fees, offsets 2025's 0.215
    expect(trackingBeyondFees([mtf90[0]!, { ...mtf90[2]!, fund_pct: 4.0 }], 0.00705)).toBe(0);
  });
  it("counts a variable fee paid back to the fund as a negative charge (Kesem 5139696, 2025: −0.215% variable, 0.03% trustee)", () => {
    const kesem = [{ year: 2025, fund_pct: 15.2, tracking_pct: 17.32, fees_charged: { fixed: 0, variable: -0.215, trustee: 0.03 } }];
    // 2.12 points behind, against fees of −0.185%: 2.305% beyond them
    expect(trackingBeyondFees(kesem, 0.0033)).toBeCloseTo(0.02305, 12);
  });
  it("uses today's fees for a year without its own", () => {
    const mixed = [mtf90[0]!, { year: 2024, fund_pct: 30.26, tracking_pct: 30.86 }];
    expect(trackingBeyondFees(mixed, 0.00705)).toBeCloseTo((0.215 + (0.6 - 0.705)) / 2 / 100, 12);
  });
});

describe("F-92 (b) the variable fee counted forward (pass 6, the lead's decision of 2026-11-07)", () => {
  // Kesem 5139696, annual report 2025: paid back 0.215% in its one year, at today's 0.3% rate (no change in its table of changes)
  const kesem = [{ year: 2025, fund_pct: 18.2, tracking_pct: 20.32, fees_charged: { fixed: 0, variable: -0.215, trustee: 0.03 } }];
  it("is the mean charged over the years, not the listed rate: the fund's past cost forward, not that cost plus the rate again", () => {
    expect(variableForward(kesem, null)).toBeCloseTo(-0.00215, 12);
    // forward fees + A-07 = the past shortfall: 0 fixed + 0.03 trustee − 0.215 variable + 2.305 beyond = 2.12 points (was 2.635 with 0.3 listed)
    expect(0 + 0.0003 + variableForward(kesem, null)! + trackingBeyondFees(kesem, 0.0033)!).toBeCloseTo(0.0212, 12);
  });
  // MTF MSCI World 5122569: variable 0% -> 0.3% on 1.1.24 (its table of changes, p. 8); charged 0, 0, 0.3, 0.23 in 2022 to 2025
  const mtf = [
    { year: 2025, fund_pct: 4.68, tracking_pct: 4.96, fees_charged: { fixed: 0.25, variable: 0.23, trustee: 0.02 } },
    { year: 2024, fund_pct: 21.18, tracking_pct: 21.37, fees_charged: { fixed: 0.25, variable: 0.3, trustee: 0.02 } },
    { year: 2023, fund_pct: 28.01, tracking_pct: 27.46, fees_charged: { fixed: 0.37, variable: 0, trustee: 0.02 } },
    { year: 2022, fund_pct: -7.81, tracking_pct: -7.82, fees_charged: { fixed: 0.37, variable: 0, trustee: 0.02 } },
  ];
  it("counts only the years charged at today's rate: a year at a 0% rate says nothing of 0.3%", () => {
    expect(variableForward(mtf, "2024-01-01")).toBeCloseTo((0.3 + 0.23) / 2 / 100, 12);
    expect(variableForward(mtf, null)).toBeCloseTo((0.23 + 0.3) / 4 / 100, 12);
  });
  it("gives no figure where no whole year is at today's rate, or the record does not say since when (the listed rate stands)", () => {
    expect(variableForward(mtf, "2026-01-01")).toBeNull();
    expect(variableForward(mtf, undefined)).toBeNull();
    expect(variableForward(mtf.map(({ fees_charged: _, ...y }) => y), null)).toBeNull();
    expect(variableForward([], null)).toBeNull();
  });
  it("starts at the first whole calendar year at the rate", () => {
    expect(firstFullYear("2024-01-01")).toBe(2024);
    expect(firstFullYear("2023-02-27")).toBe(2024);
    expect(variableForward(mtf, "2023-02-27")).toBeCloseTo((0.3 + 0.23) / 2 / 100, 12);
  });
});

describe("F-93 the dollar against the shekel", () => {
  const pts = [
    { date: "2020-12-31", rate: 3.2 },
    { date: "2021-06-30", rate: 3.3 },
    { date: "2021-12-31", rate: 3.36 },
    { date: "2022-06-30", rate: 3.4 },
    { date: "2022-12-31", rate: 3.024 },
  ];
  it("changes year on year from December to December", () => {
    const y = yearlyChanges(pts);
    expect(y.map((x) => x.year)).toEqual([2021, 2022]);
    expect(y[0]!.pct).toBeCloseTo(5, 10);
    expect(y[1]!.pct).toBeCloseTo(-10, 10);
  });
  it("ranges the average yearly change over every stretch from a month end", () => {
    // monthly points: 25 months, the rate up 1% a month
    const m = Array.from({ length: 25 }, (_, i) => ({ date: `20${String(10 + Math.floor(i / 12)).padStart(2, "0")}-${String((i % 12) + 1).padStart(2, "0")}-28`, rate: 3 * Math.pow(1.01, i) }));
    const r = stretchRange(m, 1)!;
    expect(r.count).toBe(13);
    expect(r.low).toBeCloseTo((Math.pow(1.01, 12) - 1) * 100, 8);
    expect(r.high).toBeCloseTo(r.low, 8);
    expect(stretchRange(m, 3)).toBeNull();
  });
  it("names the month ends of the lowest and the highest stretch", () => {
    // yearly points: 3.0, 3.6 (+20%), 3.24 (−10%), 3.564 (+10%)
    const y = [3, 3.6, 3.24, 3.564].map((rate, i) => ({ date: `${2020 + i}-12-31`, rate }));
    // each step is 12 points apart: pad the months between with the year's rate
    const m = y.flatMap((p, i) => (i === 0 ? [p] : Array.from({ length: 12 }, (_, j) => (j === 11 ? p : { date: `${2020 + i}-${String(j + 1).padStart(2, "0")}-28`, rate: y[i - 1]!.rate }))));
    const r = stretchRange(m, 1)!;
    expect(r.low).toBeCloseTo(-10, 8);
    expect(r.high).toBeCloseTo(20, 8);
    expect([r.lowAt.start.date, r.lowAt.end.date]).toEqual(["2021-12-31", "2022-12-31"]);
    expect([r.highAt.start.date, r.highAt.end.date]).toEqual(["2020-12-31", "2021-12-31"]);
    expect(r.highAt.end.rate / r.highAt.start.rate - 1).toBeCloseTo(0.2, 10);
  });
});

describe("F-94 where two results meet", () => {
  it("sets the two kinds side by side, year by year", () => {
    const funds = [
      { hedged: true, years: [{ year: 2022, fund_pct: -21.78, tracking_pct: -18.52 }, { year: 2025, fund_pct: 15.32, tracking_pct: 17.43 }, { year: 2021, fund_pct: 25, tracking_pct: 26 }] },
      { hedged: false, years: [{ year: 2022, fund_pct: -8.15, tracking_pct: -7.55 }, { year: 2025, fund_pct: 1.85, tracking_pct: 2.61 }] },
      { hedged: false, years: [{ year: 2022, fund_pct: -7.35, tracking_pct: -7.55 }, { year: 2025, fund_pct: 3.04, tracking_pct: 2.61 }] },
      { hedged: false, years: [{ year: 2025, fund_pct: 2.5, tracking_pct: 2.61 }] },
    ];
    const r = kindRecord(funds, [{ year: 2021, pct: -3.4 }, { year: 2022, pct: 13.4 }, { year: 2025, pct: -12.5 }])!;
    // 2021 has no unhedged report, so it is left out everywhere
    expect(r.years.map((y) => y.year)).toEqual([2022, 2025]);
    expect(r.years[1]!.unhedged).toEqual({ low: 1.85, high: 3.04, count: 3 });
    expect(r.years[0]!.index).toBe(-18.52);
    expect(r.gaps.hedged!.low).toBeCloseTo(-3.26, 6);
    expect(r.gaps.hedged!.high).toBeCloseTo(-2.11, 6);
    expect(r.gaps.unhedged!.count).toBe(5);
    expect(r.fell!.year).toBe(2022);
    expect(r.rose!.year).toBe(2025);
    // compounded over the two funds with both years, not the third
    expect(r.together!.unhedged.count).toBe(2);
    expect(r.together!.hedged.low).toBeCloseTo((0.7822 * 1.1532 - 1) * 100, 6);
    expect(r.together!.dollar).toBeCloseTo((1.134 * 0.875 - 1) * 100, 6);
  });

  it("has no record without a year of each kind, and no together with one year", () => {
    const h = { hedged: true, years: [{ year: 2025, fund_pct: 18.2, tracking_pct: 20.32 }] };
    const u = { hedged: false, years: [{ year: 2024, fund_pct: 20, tracking_pct: 20 }] };
    expect(kindRecord([h, u], [{ year: 2024, pct: 1 }, { year: 2025, pct: -12 }])).toBeNull();
    const one = kindRecord([h, { hedged: false, years: [{ year: 2025, fund_pct: 4.05, tracking_pct: 4.96 }] }], [{ year: 2025, pct: -12 }])!;
    expect(one.together).toBeNull();
    expect(one.fell).toBeNull();
    expect(one.rose!.year).toBe(2025);
  });
});

describe("F-95 with F-92 (d): the gaps only over compared years", () => {
  const dollar = [{ year: 2025, pct: -12 }, { year: 2024, pct: 1 }];
  const un = { hedged: false, years: ahead };
  const he = { hedged: true, years: hedged.filter((y) => y.year >= 2024) };
  it("leaves a fund whose years are not compared out of its kind's gaps, never out of its returns", () => {
    const off = { hedged: false, years: [{ year: 2025, fund_pct: 9, tracking_pct: 2.61 }, { year: 2024, fund_pct: 30, tracking_pct: 24.96 }], compared: false };
    const all = kindRecord([un, he, off], dollar)!;
    // the returns count it: 9% is the unhedged high in 2025
    expect(all.years.find((y) => y.year === 2025)!.unhedged.high).toBe(9);
    // the gaps do not: they are the compared fund's alone
    expect(all.gaps.unhedged).toEqual(kindRecord([un, he], dollar)!.gaps.unhedged);
  });
  it("gives no gap for a kind with no compared year", () => {
    const r = kindRecord([un, { ...he, compared: false }], dollar)!;
    expect(r.gaps.hedged).toBeNull();
    expect(r.gaps.unhedged).not.toBeNull();
  });
});

describe("F-92 (d) the years a gap rests on, and the version they are read against", () => {
  const years = [{ year: 2025, fund_pct: 17.58, tracking_pct: 17.43 }];
  const net = { years, benchmark: { name: "S&P 500 - NTR", dividends: "net" as const } };
  const gross = { years, benchmark: { name: 'ת"א 90', dividends: "gross" as const } };
  const unstated = { years, benchmark: { name: "S&P 500 Index", dividends: "unstated" as const } };
  it("takes every record's years, whatever version of the index it names: a gap is never dropped for its version", () => {
    for (const t of [net, gross, unstated, { years, benchmark: { name: 'ת"א-35', dividends: "unstated" as const } }]) expect(comparedYears(t), t.benchmark.name).toBe(years);
    expect(comparedYears(undefined)).toBeNull();
  });
  it("a record with no year is not compared: null, never an empty list (S4)", () => {
    const empty = { years: [], benchmark: { name: "x", dividends: "net" as const } };
    expect(comparedYears(empty)).toBeNull();
    expect(comparedYears({ ...empty, benchmark: { name: "x", dividends: "gross" as const } })).toBeNull();
    // the guard that reads "compared" (comparedYears !== null) does not pass on nothing
    expect(comparedYears(empty) !== null).toBe(false);
  });
  it("reads net and gross as said, and a version nothing says at the net reading, not said: one rule for a record's years and a gap entered", () => {
    expect(gapVersionOf("net")).toEqual({ benchmark: "net", said: true });
    expect(gapVersionOf("gross")).toEqual({ benchmark: "gross", said: true });
    expect(gapVersionOf("unstated")).toEqual({ benchmark: "net", said: false });
    const rec = (tracking_record: typeof net | typeof gross | typeof unstated) => ({ id: "x", tracking_record, entered_tracking: undefined });
    expect(comparedGapOf(rec(net) as never)).toEqual({ kind: "years", years, benchmark: "net", said: true });
    expect(comparedGapOf(rec(gross) as never)).toEqual({ kind: "years", years, benchmark: "gross", said: true });
    expect(comparedGapOf(rec(unstated) as never)).toEqual({ kind: "years", years, benchmark: "net", said: false });
    const typed = (benchmark: "net" | "gross" | "unstated") => ({ id: "t", tracking_record: undefined, entered_tracking: { benchmark, gap: { value: -0.5, unit: "pct_per_year" } } });
    for (const b of ["net", "gross", "unstated"] as const) expect(comparedGapOf(typed(b) as never), b).toEqual({ kind: "entered", gap: -0.5, ...gapVersionOf(b) });
  });
});

describe("F-92 (a), (b) a gap entered for a typed fund", () => {
  it("its shortfall beyond today's listed fees is the years' shortfall, for years whose mean is that gap and that print no fees", () => {
    const cases = [
      [{ year: 2024, fund_pct: 24.9, tracking_pct: 24.5 }, { year: 2025, fund_pct: 17.8, tracking_pct: 17.4 }],
      [{ year: 2023, fund_pct: 10, tracking_pct: 12.5 }],
      [{ year: 2022, fund_pct: -18.2, tracking_pct: -18.5 }, { year: 2023, fund_pct: 26.2, tracking_pct: 25.7 }, { year: 2024, fund_pct: 1, tracking_pct: 3 }],
    ];
    for (const years of cases) for (const fees of [0, 0.0005, 0.0122]) {
      const mean = years.reduce((a, y) => a + (y.fund_pct - y.tracking_pct), 0) / years.length;
      expect(shortfallOfGap(mean, fees)).toBeCloseTo(shortfallBeyondFees(years, fees) ?? Number.NaN, 12);
    }
  });
  it("from the fund's and its index's returns over one period, is the difference of the two compounded yearly returns", () => {
    // 1.08^5 = 1.4693280768, 1.07^5 = 1.4025517307: a fund up 46.93280768% over 5 years against 40.25517307% is one point a year ahead
    expect(gapOverPeriod(46.93280768, 40.25517307, 5)).toBeCloseTo(1, 6);
    expect(gapOverPeriod(12.4, 12.1, 1)).toBeCloseTo(0.3, 12);
    expect(gapOverPeriod(10, 9, 0)).toBeNull();
  });
});
