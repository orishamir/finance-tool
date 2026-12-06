// What a track holds in shares and in foreign currency (F-87, F-88, D34): the track table's exposure bars and two rows of the track
// page. The loader sends each track's CMA amounts compacted against one template per group (as the fees are); this rebuilds them and
// computes the shares. Pure: no React, no storage.
import { currencyExposureShare, stockExposureShare } from "@finance-tool/engine";
import { cmaAbout, company as copy } from "../copy";
import { fmt } from "./format";
import { compactFee, computed, expandFee, staleCma, templateRow, type Caveat, type CompactFee, type SiteValue } from "./value";
import type { ValueObject } from "@finance-tool/schema";

/** A track's amounts of data-schema 3.13 `holdings`, NIS millions at the period end. */
export interface Holdings {
  readonly total_assets: ValueObject;
  readonly stock_market_exposure: ValueObject;
  readonly foreign_currency_exposure?: ValueObject;
}

export interface HoldingsTemplate {
  readonly assets: SiteValue;
  readonly exposure: SiteValue;
  readonly currency: SiteValue | null;
}

export interface CompactHoldings {
  readonly assets: CompactFee;
  readonly exposure: CompactFee;
  currency?: CompactFee;
}

/** The two shares of one track; either is null when its file has no such amount. */
export interface ExposureShares {
  readonly stock: SiteValue | null;
  readonly currency: SiteValue | null;
}

/**
 * One group's template: for each amount, a track's that has a number and no note where one exists (`templateRow`), with the monthly stale
 * rule of the CMA data and the amount's head line for its sheet. Null when no track has them.
 */
export function holdingsTemplate(list: readonly (Holdings | undefined)[], period: string, today: string): HoldingsTemplate | null {
  const held = list.filter((h): h is Holdings => Boolean(h));
  if (held.length === 0) return null;
  const stale = staleCma(period, today);
  const month = fmt.period(period);
  const assetsRow = templateRow(held, (h) => h.total_assets);
  const exposureRow = templateRow(held, (h) => h.stock_market_exposure);
  if (!assetsRow || !exposureRow) return null;
  const assets = assetsRow.total_assets;
  const exposure = exposureRow.stock_market_exposure;
  const fx = templateRow(held.filter((h) => h.foreign_currency_exposure), (h) => h.foreign_currency_exposure)?.foreign_currency_exposure;
  return {
    assets: { ...assets, stale, about: cmaAbout.total_assets(month) },
    exposure: { ...exposure, stale, about: cmaAbout.stock_market_exposure(month) },
    currency: fx ? { ...fx, stale, about: cmaAbout.foreign_currency_exposure(month) } : null,
  };
}

export function compactHoldings(h: Holdings | undefined, template: HoldingsTemplate | null): CompactHoldings | null {
  if (!h || !template) return null;
  const out: CompactHoldings = { assets: compactFee(h.total_assets, template.assets), exposure: compactFee(h.stock_market_exposure, template.exposure) };
  if (h.foreign_currency_exposure && template.currency) out.currency = compactFee(h.foreign_currency_exposure, template.currency);
  return out;
}

/** The rule a share rests on: CAT-44 defines the exposure the share divides, what is held plus exposure through derivatives on it. */
const EXPOSURE_RULE = "CAT-44";

/** A share's note: with no share, why not; a share has none. */
function shareNote(value: number | null, reported: boolean): string | undefined {
  if (value === null) return reported ? copy.stock.noteNoAssets : copy.stock.noteMissing;
  return undefined;
}

/** A share as the page shows it: a whole percent, one decimal under 1% so a small exposure does not read as none. */
const shownShare = (pct: number): number => (pct > 0 && pct < 1 ? Math.round(pct * 10) / 10 : Math.round(pct));

/** A share shown above 100% says why exposure can pass the assets (CAT-44), as a caveat, so its "?" shows it; one shown at 100% or below,
 *  nothing, so the sentence never stands under a figure of 100%. */
function shareCaveat(value: number | null): Caveat | undefined {
  return value !== null && shownShare(value) > 100 ? { id: "CAT-44", ...copy.stock.above100 } : undefined;
}

/**
 * One share as a computed site value over two sourced amounts, stale where the amounts are (`computed` carries it). A share that cannot be
 * computed is a value of null whose note says why: an amount not reported, or assets of 0; such a value names no rule. A page that shows a
 * share ships the rules its `rulesUsed` names.
 */
function share(formula: "F-87" | "F-88", amount: SiteValue, assets: SiteValue, period: string, today: string): SiteValue {
  const reported = typeof assets.value === "number" && typeof amount.value === "number";
  const fn = formula === "F-87" ? stockExposureShare : currencyExposureShare;
  const value = reported ? fn(amount.value as number, assets.value as number) : null;
  const notes = shareNote(value, reported);
  const about = `${formula === "F-87" ? copy.stock.about : copy.stock.aboutCurrency} ${fmt.period(period)}`;
  const amountKey = formula === "F-87" ? "stock_market_exposure" : "foreign_currency_exposure";
  const inputs: Record<string, SiteValue> = { [amountKey]: amount, total_assets: assets };
  // the share is the one line method.md draws for each, `s = E / A × 100` and `c = X / A × 100`
  const working = { kind: "formula", entry: formula, line: 0, symbols: { [amountKey]: formula === "F-87" ? "E" : "X", total_assets: "A" } } as const;
  const caveat = shareCaveat(value);
  return computed(value, "pct", formula, inputs, { today, rules: [{ id: EXPOSURE_RULE, strength: "primary" }], about, notes, ...(caveat ? { caveat } : {}), working });
}

/** F-87 and F-88 for one track; null only when the track's data file has no amounts at all. */
export function exposureShares(c: CompactHoldings | null, template: HoldingsTemplate | null, period: string, today: string): ExposureShares | null {
  if (!c || !template) return null;
  const assets = expandFee(c.assets, template.assets);
  const stock = share("F-87", expandFee(c.exposure, template.exposure), assets, period, today);
  const currency = c.currency && template.currency ? share("F-88", expandFee(c.currency, template.currency), assets, period, today) : null;
  return { stock, currency };
}

/**
 * A share as the page shows it: a whole percent, one decimal under 1% so a small exposure does not read as none (the sheet keeps the
 * exact figure). A share that could not be computed reads "עוד לא דווח", or "אין נכסים" for a track that reported assets of 0.
 */
export function shareText(v: SiteValue): string {
  if (typeof v.value !== "number") return v.notes === copy.stock.noteNoAssets ? copy.stock.noAssets : copy.stock.missing;
  return fmt.pct(shownShare(v.value));
}

/** The share a bar draws, 0 to 1 (a figure above 100% fills the bar; its number says how much). Null draws an empty bar. */
export const shareFraction = (v: SiteValue | null): number => (v && typeof v.value === "number" ? Math.max(0, Math.min(100, v.value)) / 100 : 0);
