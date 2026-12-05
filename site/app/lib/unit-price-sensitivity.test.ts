// How much a wrong unit price (F-109, `share_price` in data/funds/) moves a fund's figure: each fund is run at the house where its figure
// stands (`FundWay.best` with the price as collected) with the price ×0.8, ×1.0 and ×1.2, and the real value left at the horizon is read at
// that house each time. The bound below is what the collected data meets; a refresh that pushes a fund past it fails here, which says the
// price must be refreshed more often (or the bound read again). A measurement over the live data/, asked for by the founder to set how
// often a unit price must be refreshed: the funds are named, and one whose record loses its price fails as missing.
import { describe, expect, it } from "vitest";
import type { FundRecord } from "@finance-tool/schema";
import { buildIndicesBundle } from "./providers.server";
import { p05Bounds } from "./engine";
import { enteredPlan } from "./entered-plan";
import { fundWayAt, indexById, type WayPrice } from "./invest";
import type { IndicesBundle, WorkbenchInputs } from "./providers";
import { entered } from "./value";

const bundle = buildIndicesBundle();
/** The plan the indices page starts on: every field at P-05's example. */
const defaultPlan: WorkbenchInputs = enteredPlan(bundle, { entered: {}, age: null, employment: null }, p05Bounds(bundle.p05)).plan;
/** A small monthly plan: nothing today and 500 ₪ a month, the rest as the default. */
const smallPlan: WorkbenchInputs = {
  ...defaultPlan,
  amountNow: 0,
  monthly: 500,
  values: { ...defaultPlan.values, amount: entered(0, "nis", bundle.today), monthly: entered(500, "nis_per_month", bundle.today) },
};

/**
 * A cheap Tel Aviv line of a foreign fund, a middling one, a dear one, a fund bought abroad, and two Israeli ETFs priced at TASE's last price:
 * the dearest of the collected ones (85,470 agorot) and a cheap one (476.9 agorot); each with its unit price collected.
 */
const FUNDS = [
  { id: "1183441", about: "Invesco S&P 500, Tel Aviv line" },
  { id: "1159235", about: "iShares MSCI ACWI, Tel Aviv line" },
  { id: "1159243", about: "iShares NASDAQ 100, Tel Aviv line" },
  { id: "ie00b5bmr087", about: "iShares Core S&P 500, bought abroad" },
  { id: "1146505", about: "Kesem NASDAQ 100, an Israeli ETF" },
  { id: "1144336", about: "Tachlit MSCI ACWI hedged, an Israeli ETF" },
] as const;
const FACTORS = [0.8, 1.2] as const;
/**
 * The largest change a 20% error in the unit price makes to the real value left, as a share of it, that the collected data is allowed:
 * set from the measurement with room (on 2026-12-04 the largest was 0.62%, the NASDAQ-100 line at about USD 1,600 a unit on 500 ₪ a
 * month), so a refresh that moves a fund past it is read before it goes live.
 */
const BOUND = 0.01;

function must<T>(v: T | null | undefined, what: string): T {
  if (v === null || v === undefined) throw new Error(`missing: ${what}`);
  return v;
}

/** The bundle with one fund's unit price multiplied by `k`. */
function withPrice(b: IndicesBundle, id: string, k: number): IndicesBundle {
  const funds = b.funds.map((f): FundRecord => {
    if (f.id !== id) return f;
    const p = must(f.share_price, `${id}'s share_price`);
    return { ...f, share_price: { ...p, value: (p.value as number) * k } };
  });
  return { ...b, funds };
}

/** The real value left at the house the fund's figure stands at with its price as collected, and at that house with the price ×k. */
function changeAt(id: string, plan: WorkbenchInputs, k: number): { readonly house: string; readonly base: number; readonly moved: number; readonly share: number } {
  const rec = must(bundle.funds.find((f) => f.id === id), `fund ${id}`);
  const index = must(indexById(bundle, must(rec.exposure_id, `${id}'s exposure`)), `${id}'s index`);
  const way = must(fundWayAt({ bundle, index, plan, fundId: id }), `${id} on its index`);
  expect(way.noUnitPrice, `${id} is priced at its unit price`).toBe(false);
  const best = must(way.best, `${id}'s house`);
  const other = must(fundWayAt({ bundle: withPrice(bundle, id, k), index, plan, fundId: id }), `${id} at ×${k}`);
  const at = other.byHouse[best.providerId] as WayPrice | undefined;
  const moved = must(at && "valueN" in at ? at.valueN : null, `${id} at ${best.providerId} at ×${k}`);
  return { house: best.providerId, base: best.valueN, moved, share: (moved - best.valueN) / best.valueN };
}

describe("a wrong unit price moves a fund's real value left by little (F-109)", () => {
  const plans = [
    { name: "the default plan", plan: defaultPlan },
    { name: "500 ₪ a month", plan: smallPlan },
  ] as const;
  for (const { name, plan } of plans) {
    for (const f of FUNDS) {
      it(`${f.about} (${f.id}), ${name}: ×0.8 and ×1.2 move it by under ${BOUND * 100}%`, () => {
        for (const k of FACTORS) {
          const c = changeAt(f.id, plan, k);
          expect(Math.abs(c.share)).toBeLessThan(BOUND);
        }
      });
    }
  }
});
