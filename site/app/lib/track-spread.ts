// The track guide's chart (method F-135): for one product and one track name, every track of that name across the companies, each at its
// stock share (F-87) in the latest month of the regulator's data. The loader sends each name's tracks with their amounts compacted against
// one template per product (as the tracks page does, lib/track-exposure.ts); this rebuilds each track's share and the spread of the name.
// Pure: no React, no storage.
import { nameStockSpread, WITH_STOCKS_NAME } from "@finance-tool/engine";
import { computed, type SiteValue } from "./value";
import { exposureShares, type CompactHoldings, type HoldingsTemplate } from "./track-exposure";

/** The products the chart offers, in its order, by the site's product id; the first is the one it opens on. */
export const SPREAD_PRODUCTS = ["kupat-gemel-lehashkaa", "keren-hishtalmut", "provident-for-annuity"] as const;
export type SpreadProduct = (typeof SPREAD_PRODUCTS)[number];

/**
 * The track names the chart offers, in its order, as F-135 names them (the regulator's kind, and the site's "אשראי ואג"ח" with stocks); the
 * first is the one it opens on. Which names it offers is an editorial choice, the approved drawing's.
 */
export const SPREAD_NAMES = ["משולב סחיר", "כללי", "מניות", 'אשראי ואג"ח', WITH_STOCKS_NAME] as const;
export type SpreadName = (typeof SPREAD_NAMES)[number];
export const isSpreadName = (n: string): n is SpreadName => (SPREAD_NAMES as readonly string[]).includes(n);

/**
 * What the regulator's list sets for a name, as the chart draws it, by the rule whose words it states and the keys of that rule's figures
 * the words read: `range`, the stock share it requires, from one figure to another (a dashed line at each), with the rule a "?" after the
 * words opens a line on (`help`); `cap`, the most it allows in stocks (a dashed line there); `floor`, no stock share, only the least on the
 * assets it names (its words alone); `none`, no mix at all (its words alone).
 */
type NameRule =
  | { readonly kind: "range"; readonly rule: string; readonly from: string; readonly to: string; readonly help: string }
  | { readonly kind: "cap"; readonly rule: string; readonly to: string }
  | { readonly kind: "floor"; readonly rule: string; readonly min: string }
  | { readonly kind: "none"; readonly rule: string };

/** Each name's rule on the chart: CAT-23 for "כללי", CAT-47, CAT-48 and CAT-57 for the others, and CAT-44, the exposure the shares divide. */
export const NAME_RULES: Readonly<Record<SpreadName, NameRule>> = {
  "משולב סחיר": { kind: "floor", rule: "CAT-48", min: "exposure_min" },
  כללי: { kind: "none", rule: "CAT-23" },
  מניות: { kind: "range", rule: "CAT-47", from: "exposure_min", to: "exposure_max", help: "CAT-44" },
  'אשראי ואג"ח': { kind: "floor", rule: "CAT-57", min: "exposure_min" },
  [WITH_STOCKS_NAME]: { kind: "cap", rule: "CAT-57", to: "stock_max" },
};

/** The rules the chart's words and figures open, which the page ships. */
export const SPREAD_RULES: readonly string[] = [...new Set(Object.values(NAME_RULES).flatMap((r) => (r.kind === "range" ? [r.rule, r.help] : [r.rule])))];

/** One track as the loader sends it: its fund id, its company's name as the site calls it, its own name and its amounts. */
export interface SpreadRow {
  readonly f: number;
  readonly c: string;
  readonly n: string;
  readonly h: CompactHoldings;
}

export interface SpreadProductData {
  readonly id: SpreadProduct;
  readonly period: string;
  readonly template: HoldingsTemplate;
  readonly names: Partial<Record<SpreadName, readonly SpreadRow[]>>;
}

export interface TrackSpreadData {
  readonly products: readonly SpreadProductData[];
}

/** One track at its share: the computed figure, and its number. */
interface SpreadTrack {
  readonly id: string;
  readonly company: string;
  readonly name: string;
  readonly share: SiteValue;
  readonly value: number;
}

/** What the chart shows for one product and one name. */
export interface SpreadView {
  readonly tracks: readonly SpreadTrack[];
  readonly low: SpreadTrack;
  readonly high: SpreadTrack;
  /** F-135's spread's two ends, as computed figures over the two tracks' shares. */
  readonly lowShare: SiteValue;
  readonly highShare: SiteValue;
  readonly count: SiteValue;
  readonly companies: SiteValue;
  /** Every track is of a different company. */
  readonly oneEach: boolean;
}

/** The tracks of one product and one name, each at its share, and the spread over them; null when no track of it has a share. */
export function spreadView(product: SpreadProductData, name: SpreadName, today: string): SpreadView | null {
  const rows = product.names[name] ?? [];
  const tracks: readonly SpreadTrack[] = rows.flatMap((r) => {
    const share = exposureShares(r.h, product.template, product.period, today)?.stock;
    return share && typeof share.value === "number" ? [{ id: String(r.f), company: r.c, name: r.n, share, value: share.value }] : [];
  });
  const spread = nameStockSpread(tracks.map((t) => t.value));
  if (!spread) return null;
  const low = tracks[spread.lowAt];
  const high = tracks[spread.highAt];
  // the spread's ends are places in `tracks`, the list it was computed over
  if (!low || !high) throw new Error("track-spread: the spread names a track outside the list it was computed over");
  const companies = new Set(tracks.map((t) => t.company)).size;
  const end = (t: SpreadTrack): SiteValue => computed(t.value, "pct", "F-135", { share: t.share }, { today });
  return {
    tracks,
    low,
    high,
    lowShare: end(low),
    highShare: end(high),
    count: computed(spread.count, "count", "F-135", {}, { today }),
    companies: computed(companies, "count", "F-135", {}, { today }),
    oneEach: companies === spread.count,
  };
}
