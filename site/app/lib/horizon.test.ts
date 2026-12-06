// A fee, cost or tax figure in the shekels of the horizon (`atHorizon`, F-129) is its figure in today's money times the run's index at the
// horizon, and says so on its sheet: its inputs are that figure and the index, its working F-129's first line. Over a grid of plans and
// every priced pair, it carries exactly the catches of the figure in today's money (the card check, guidelines/working.md 4.3): the index is
// the plan's own and raises none, so no mark the calculation raised is lost and none is added.
import { describe, expect, it } from "vitest";
import { invest } from "../copy";
import { catchesOf, type CatchPlace } from "../components/provenance";
import { atHorizon } from "./horizon";
import { accountSum } from "./invest";
import { buildIndicesBundle } from "./providers.server";
import { allPricedPairs } from "./receipt-fixtures";
import type { SiteValue } from "./value";

const bundle = buildIndicesBundle();
const t = bundle.today;
const place: CatchPlace = { today: t, figure: false, staleSaid: false, aheadSaid: false, onPage: (v) => v };

describe("a figure in the shekels of the horizon (F-129)", () => {
  for (const [index, years, monthly, returnPct] of [["index-sp500", 10, 500, 7], ["index-sp500", 15, 500, 11], ["index-ta125", 25, 0, 7], ["index-msci-world", 3, 2000, -5]] as const) {
    it(`${index}, ${years} years, ${monthly} a month, at ${returnPct}%: the account's fees, the waiting cash, the fund's part and the tax are each their figure times I_T, with its catches`, { timeout: 60_000 }, () => {
      const pcs = allPricedPairs(bundle, index, { years, monthly, returnPct });
      expect(pcs.length).toBeGreaterThan(5);
      for (const pc of pcs) {
        const I = pc.index.value as number;
        // 2% a year (P-05) over the plan's years: F-02, F-03
        expect(I, pc.providerId).toBeCloseTo(1.02 ** years, 9);
        const figures: readonly SiteValue[] = [accountSum(pc, "x", t), pc.fund, pc.tax, ...(pc.waiting ? [pc.waiting] : []), ...(pc.dealLines ?? pc.account).map((l) => l.cost)];
        for (const v of figures) {
          const where = `${pc.providerId} ${pc.fundId} ${v.about ?? ""}`;
          const n = atHorizon(v, pc.index, "x", t);
          expect(n.value as number, where).toBeCloseTo((v.value as number) * I, 6);
          expect(n.computed_from?.formula, where).toBe("F-129");
          expect(n.computed_from?.working, where).toMatchObject({ kind: "formula", entry: "F-129", line: 0 });
          const inputs = n.computed_from?.inputs as Record<string, SiteValue>;
          expect(Object.keys(inputs), where).toEqual([invest.receipt.nominal.today, invest.pair.indexInput]);
          expect(inputs[invest.receipt.nominal.today], where).toBe(v);
          expect(n.about, where).toBe(invest.receipt.nominal.about("x"));
          // a plain sum (the account's fees, `accountSum`) says none of its own, each where its input stands; read as a figure of its own
          // it carries its inputs' (`sumOf`), and so does the figure in the shekels of the horizon worked out from it
          expect(catchesOf(n, place), where).toEqual(catchesOf(v.plain === true ? { ...v, plain: false } : v, place));
        }
      }
    });
  }
});
