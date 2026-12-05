// F-133 (e): saying less of an added index's publisher never ranks a fund better. For any fund on an index the person added, what the run
// charges beyond the fees, A-11 and A-07 at the end it ranks, with the publisher not said is never below what it charges with MSCI said or
// with S&P Dow Jones Indices said, over the rule files as they are, so a refresh of data/rules/ keeps it.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { insideTaxEnds, insideTaxOf, type AddedDividends, type AddedPlace, type IndexPublisher, type InsideTaxYears, type RateOf } from "../src/index.ts";
import { loadRules } from "./golden/harness.ts";

const rules = loadRules();
const rate: RateOf = (rule, figure) => {
  const v = rules.find((r) => r.id === rule)?.figures?.[figure] as { value: number } | undefined;
  if (!v) throw new Error(`no figure ${rule} ${figure}`);
  return v.value / 100;
};

const places: AddedPlace[] = [
  { region: "us" },
  { region: "europe" },
  { region: "world" },
  ...(["uk", "ch", "fr", "de", "nl", "jp", "ca"] as const).map((country) => ({ country })),
];

/**
 * A fund on the added index: its country, how it follows the index, what it does with its income, whether it says it measures against the
 * net version. A US fund that keeps its income is left out: with no deduction known it is not counted, for its own reasons (F-107, TXF-50),
 * and only years against a net index whose deduction is known count it (F-133 (b)).
 */
const fund = fc
  .record({
    domicile: fc.constantFrom("IE", "LU", "US", "IL", "DE"),
    replication: fc.constantFrom("physical" as const, "swap" as const, "futures" as const, "mixed" as const, null),
    distribution: fc.constantFrom("accumulating" as const, "distributing" as const),
    tracksNet: fc.boolean(),
  })
  .filter((f) => !(f.domicile === "US" && f.distribution !== "distributing"))
  .map((f) => ({ ...f, withholding: null, publishedGap: false, typed: true }));

/** Its years or gap: none, against the net version or not sure of it (`net`), or against the gross version, F-92 (b)'s shortfall. */
const years = fc.oneof(
  fc.constant({ net: null, gross: false } as InsideTaxYears),
  fc.double({ min: -0.02, max: 0.02, noNaN: true }).map((s): InsideTaxYears => ({ net: { shortfall: s }, gross: false })),
  fc.constant({ net: null, gross: true } as InsideTaxYears),
);

/** What the run charges beyond the fees at the end it ranks: A-11 and A-07, the years' own A-07 where the case does not carry it. */
function charged(f: Parameters<typeof insideTaxOf>[0], d: AddedDividends, y: InsideTaxYears, shortfall: number): number {
  const c = insideTaxOf(f, d, y);
  const lag = y.net || y.gross ? Math.max(0, shortfall) : 0;
  if (c.kind !== "counted") return lag;
  const e = insideTaxEnds(c.tax, rate);
  return e.high + (e.gap ? e.gap.high : lag);
}

describe("F-133 (e): an added index's publisher not said", () => {
  it("never charges a fund less than with MSCI or S&P Dow Jones Indices said", () => {
    fc.assert(
      fc.property(fund, fc.constantFrom(...places), fc.double({ min: 0, max: 0.06, noNaN: true }), years, fc.double({ min: -0.02, max: 0.02, noNaN: true }), (f, place, y, yrs, grossShortfall) => {
        const s = yrs.net ? yrs.net.shortfall : grossShortfall;
        const index = (publisher?: IndexPublisher): AddedDividends => ({ source: "added", place, yield: y, ...(publisher ? { publisher } : {}) });
        const unsaid = charged(f, index(), yrs, s);
        for (const publisher of ["msci", "sp-dji"] as const) expect(unsaid).toBeGreaterThanOrEqual(charged(f, index(publisher), yrs, s) - 1e-12);
      }),
    );
  });
});
