// The stairs' selection logic: rows, climb, ceiling, scale and the start, on a small grid and on the engine's own numbers.
import { describe, expect, it } from "vitest";
import { buildInvest, indexById } from "./invest";
import { buildIndicesBundle } from "./providers.server";
import { chainOf, ceilingOf, climbFrom, gridOf, laneCases, LANES, middleStart, rowsAt, unitOf, type Grid } from "./stairs";
import { entered } from "./value";
import { defined } from "@finance-tool/schema";

/** accounts A..C, funds: t1, t2 (tracking), h1 (hedged tracking), e1 (etf). */
const V: Record<string, number | null> = { "A|t1": 100, "B|t1": 110, "C|t1": null, "A|t2": 105, "B|t2": 120, "C|t2": 90, "A|e1": 95, "B|e1": 99, "C|e1": 98, "A|h1": 200, "B|h1": 200, "C|h1": null };
const g: Grid = {
  accounts: ["A", "B", "C"],
  funds: [{ id: "t1", kind: "tr", hedged: false }, { id: "t2", kind: "tr", hedged: false }, { id: "h1", kind: "tr", hedged: true }, { id: "e1", kind: "etf", hedged: false }],
  kinds: ["tr", "etf"],
  cell: (a, f) => (V[`${a}|${f}`] == null ? null : { v: defined(V[`${a}|${f}`], "V[`${a}|${f}`] is there") }),
  why: () => "n",
};

describe("rowsAt", () => {
  const rows = rowsAt(g, { a: "A", f: "t1" });
  it("has one row per single change: other accounts, other kinds, other funds of the kind", () => {
    expect(rows.map((r) => r.key)).toEqual(["account|B", "account|C", "kind|etf", "fund|t2", "fund|h1"]);
  });
  it("gives a difference only where both ends are priced, and a reason where not", () => {
    expect(defined(rows.find((r) => r.key === "account|B"), "rows.find((r) => r.key === \"account|B\") is there").d).toBe(10);
    expect(rows.find((r) => r.key === "account|C")).toMatchObject({ d: null, why: "n" });
  });
  it("hedged rows are shown but never rank", () => {
    expect(rows.find((r) => r.key === "fund|h1")).toMatchObject({ hedged: true, d: 100 });
  });
});

describe("climb and ceiling", () => {
  it("the ceiling ignores hedged pairs", () => expect(ceilingOf(g)).toEqual({ v: 120, pos: { a: "B", f: "t2" } }));
  it("climbs by the largest ranked gain each time, and stops", () => {
    expect(climbFrom(g, { a: "A", f: "t1" }).map((r) => r.to)).toEqual([{ a: "B", f: "t1" }, { a: "B", f: "t2" }]);
  });
  it("a taken step that loses money stays, and the chain goes on from it", () => {
    const c = defined(chainOf(g, { start: { a: "A", f: "t1" }, taken: [{ lane: "kind", to: { a: "A", f: "e1" } }] }), "chainOf(g, { start: { a: \"A\", f: \"t1\" }, taken: [{ lane: \"ki is there");
    expect(c.chain.map((s) => s.d)).toEqual([null, -5, 10, 15]);
    expect(c.here).toBe(1);
  });
  it("a taken step the plan no longer prices ends the taken part", () => {
    const c = defined(chainOf(g, { start: { a: "A", f: "t1" }, taken: [{ lane: "account", to: { a: "C", f: "t1" } }] }), "chainOf(g, { start: { a: \"A\", f: \"t1\" }, taken: [{ lane: \"ac is there");
    expect(c.taken).toEqual([]);
  });
});

describe("unitOf", () => {
  const row = (d: number) => ({ lane: "account", to: { a: "x", f: "y" }, key: String(d), kind: null, v: 0, d, hedged: false, why: null }) as const;
  it("is the larger of the biggest gain and the second-largest loss among rows that rank", () => {
    expect(unitOf([row(50), row(-30), row(-400), row(-900)])).toBe(400);
    expect(unitOf([row(500), row(-30), row(-400)])).toBe(500);
    expect(unitOf([row(-30)])).toBe(30);
  });
});

describe("on the engine's numbers (S&P 500, 10,000 now + 500 a month, 10 years, 7%, 2%)", () => {
  // The rates of 23.10.2026: the refresh changes the real file every working day, and these sums must not move with it.
  const fx = { date: "2026-10-23", checked: "2026-10-25", perEur: { USD: 1.1193, ILS: 3.4939, JPY: 175.51, GBP: 0.83728 }, attribution: "", staleAfterDays: 5, sourceUrl: "" };
  const bundle = { ...buildIndicesBundle(), fx };
  const t = bundle.today;
  const plan = { amountNow: 10000, monthly: 500, years: 10, grossReturn: 0.07, inflation: 0.02, age: null, income: null, values: { amount: entered(10000, "nis", t), monthly: entered(500, "nis_per_month", t), years: entered(10, "years", t), returnV: entered(7, "pct_per_year", t), inflation: entered(2, "pct_per_year", t) } };
  const view = buildInvest({ bundle, index: defined(indexById(bundle, "index-sp500"), "indexById(bundle, \"index-sp500\") is there"), plan });
  const grid = gridOf(view, bundle.snapshots);
  const steps = (a: string, f: string) => defined(chainOf(grid, { start: { a, f }, taken: [] }), "chainOf(grid, { start: { a, f }, taken: [] }) is there").chain.map((s) => [Math.round(s.v), s.d]);
  // the top the climbs reach is the page's own pair (its headline), whichever fund the records put there
  const top = Math.round(view.headline?.valueN ?? Number.NaN);
  it("the ceiling is the page's own pair", () => expect(Math.round(ceilingOf(grid)?.v ?? Number.NaN)).toBe(top));
  it("Hapoalim with the MTF fund: two steps, then the page's own pair", () => expect(steps("hapoalim", "1150333")).toEqual([[79283, null], [84048, 4765], [top, top - 84048]]));
  // the accumulating iShares is ranked (TXF-11: its own annex reports the ruling). Bought in whole units (F-109), the iShares unit of USD 815
  // makes 500 a month wait. Invesco's swap share class bought abroad (ie00b3ycgj38) keeps its income and bears no tax on the index's
  // dividends (F-133 (b)), and leaves the most of the S&P 500's funds at Interactive Brokers, so each climb abroad ends on it
  const invescoAtIb = () => Math.round(grid.cell("interactive-brokers", "ie00b3ycgj38")?.v ?? Number.NaN);
  it("Bank Jerusalem with the accumulating iShares: to Interactive Brokers, then Invesco's swap fund there", () => expect(steps("jerusalem", "ie00b5bmr087")).toEqual([[76811, null], [84098, 7287], [invescoAtIb(), invescoAtIb() - 84098]]));
  it("Interactive Israel with the same iShares: to Invesco's swap fund there, then to Interactive Brokers (Tiered, the automatic conversion) with it", () => {
    const c = defined(chainOf(grid, { start: { a: "interactive-israel", f: "ie00b5bmr087" }, taken: [] }), "chainOf(grid, { start: { a: \"interactive-israel\", f: \"ie00b5 is there");
    expect(c.chain.map((s) => [Math.round(s.v), s.d])).toEqual([[84067, null], [84283, 216], [invescoAtIb(), invescoAtIb() - 84283]]);
    expect(defined(c.chain[1], "c.chain[1] is there").pos).toMatchObject({ a: "interactive-israel", f: "ie00b3ycgj38" });
    expect(defined(c.chain[2], "c.chain[2] is there").pos).toMatchObject({ a: "interactive-brokers", f: "ie00b3ycgj38" });
  });
  it("Interactive Brokers with the distributing iShares: one change improves, to Invesco's swap fund there, and the top is the page's own pair", () => {
    const c = defined(chainOf(grid, { start: { a: "interactive-brokers", f: "ie0031442068" }, taken: [] }), "chainOf(grid, { start: { a: \"interactive-brokers\", f: \"ie003 is there");
    expect(c.chain.map((s) => s.pos)).toEqual([{ a: "interactive-brokers", f: "ie0031442068" }, { a: "interactive-brokers", f: "ie00b3ycgj38" }]);
    expect(Math.round(c.chain[0]?.v ?? Number.NaN)).toBe(84181);
    expect(invescoAtIb()).toBeGreaterThan(84181);
    expect(Math.round(c.ceiling.v)).toBe(top);
  });
  // the lanes' held heights are measured from these cases: every lane any start shows has a case with each of its rows, in the
  // same state, so no start draws a lane taller than its hold
  it("every lane from every priced start is covered by one of the lane's cases", () => {
    const cases = laneCases(grid);
    const sig = (r: { readonly key: string; readonly d: number | null; readonly why: string | null; readonly hedged: boolean; readonly to: { readonly f: string }; readonly lane: string }) => `${r.key}:${String(r.d == null ? r.why : "p")}:${r.hedged}:${r.lane === "kind" ? r.to.f : ""}`;
    for (const a of grid.accounts)
      for (const f of grid.funds) {
        if (!grid.cell(a, f.id)) continue;
        const rows = rowsAt(grid, { a, f: f.id });
        for (const lane of LANES) {
          const mine = rows.filter((r) => r.lane === lane).map(sig);
          if (!mine.length) continue;
          expect(cases[lane].some((c) => { const have = new Set(c.map(sig)); return mine.every((x) => have.has(x)); }), `${lane} at ${a} with ${f.id}`).toBe(true);
        }
      }
    expect(cases.account.length).toBeLessThan(grid.funds.length + 1);
  });
  it("opens with no pick on a priced pair that ranks, of an exchange-traded fund", () => {
    const s = defined(middleStart(grid), "middleStart(grid) is there");
    expect(grid.cell(s.a, s.f)).not.toBeNull();
    expect(defined(grid.funds.find((f) => f.id === s.f), "grid.funds.find((f) => f.id === s.f) is there").kind).toBe("il-etf");
  });
});
