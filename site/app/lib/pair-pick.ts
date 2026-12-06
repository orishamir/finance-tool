// The pair the index page sets in the receipt, read off its view (routes/invest.tsx): the one the address names (`?house=`, `?fund=`),
// else the cheapest way; and what a fund's row in the fund list says against it where the fund is of the other kind, its difference over
// the dollar's range (F-94). Pure and free of the page's components, so the page's worker reads it as the page does (lib/invest-work.ts).
import { assertNever } from "@finance-tool/schema";
import { invest as c } from "../copy";
import { allFunds, dollarBound, hasKinds, kindOf, pairValueFigure, type FundWay, type IndexRef, type InvestView, type WayPrice } from "./invest";
import type { IndicesBundle, WorkbenchInputs } from "./providers";
import { priced } from "./stretch";
import { differenceOf, type SiteValue } from "./value";

export interface Pick {
  readonly house: string;
  readonly fund: string;
}

/** The default pick: the cheapest complete way. */
export const pickOfHeadline = (view: InvestView): Pick | null => (view.headline ? { house: view.headline.providerId, fund: view.headline.fund.rec.id } : null);

/**
 * What the address names of the pair: both halves (a pick on the page), the account alone (a house's page sends it), or the fund alone.
 */
export type PickAddress = { readonly kind: "both"; readonly house: string; readonly fund: string } | { readonly kind: "house"; readonly house: string } | { readonly kind: "fund"; readonly fund: string };

/** The address's pair from its `?house=` and `?fund=`; null where it names neither. */
export function addressOf(house: string | null, fund: string | null): PickAddress | null {
  if (house !== null && house !== "" && fund !== null && fund !== "") return { kind: "both", house, fund };
  if (house !== null && house !== "") return { kind: "house", house };
  if (fund !== null && fund !== "") return { kind: "fund", fund };
  return null;
}

/**
 * Whether a pair is one the page may show: an account the view lists that prices the fund. A fund priced nowhere (a distributing fund whose
 * yield is not known, or one whose tax index is an open rule) keeps its row with the reason, and is not a pair to show; nor is a pair the
 * account no longer prices (a broker the person typed and changed, D44).
 */
const showable = (view: InvestView, p: Pick): boolean =>
  allFunds(view).some((f) => f.rec.id === p.fund && Object.values(f.byHouse).some((x) => "valueN" in x) && "valueN" in (f.byHouse[p.house] ?? {})) && view.providers.some((x) => x.id === p.house);

/**
 * The pair the address names, read off a view: both halves as named; the account alone at its cheapest way on the index; the fund alone at
 * the account where it leaves the most. Null where that pair is not one to show (`showable`): the page then shows its own.
 */
export function pickAt(view: InvestView, a: PickAddress): Pick | null {
  const shown = (p: Pick | null): Pick | null => (p && showable(view, p) ? p : null);
  switch (a.kind) {
    case "both":
      return shown({ house: a.house, fund: a.fund });
    case "house": {
      const best = view.houses.find((h) => h.provider.id === a.house)?.best;
      return shown(best ? { house: a.house, fund: best.fund.rec.id } : null);
    }
    case "fund": {
      const best = allFunds(view).find((f) => f.rec.id === a.fund)?.best;
      return shown(best ? { house: best.providerId, fund: a.fund } : null);
    }
    default:
      return assertNever(a);
  }
}

// ---------------------------------------------------------------- the two kinds in the fund list (F-94)

/** Whether the list shows the two kinds apart: an index with a priced fund of each (`hasKinds`) and the dollar's range to set them against. */
export const kindsShown = (view: InvestView, bundle: IndicesBundle): boolean => hasKinds(view) && Boolean(bundle.dollarRange);

/** A fund's kind's place in the list: where it shows the two kinds, the unhedged first. */
export const kindRank = (kinds: boolean) => (f: FundWay): number => (kinds && kindOf(f.rec) === "hedged" ? 1 : 0);

/** The funds an account prices, in the list's order: where it shows the two kinds, the unhedged first; in each, by what they leave there. */
export function pricedOrderAt(funds: readonly FundWay[], house: string, kinds: boolean): readonly FundWay[] {
  const rank = kindRank(kinds);
  return funds.filter((f) => priced(f.byHouse[house])).toSorted((a, b) => rank(a) - rank(b) || (b.byHouse[house] as WayPrice).valueN - (a.byHouse[house] as WayPrice).valueN);
}

/**
 * Whether a fund's row shows its difference over the dollar's range (F-94, `crossOf`) against the pair whose fund is `pickFund` at `house`:
 * where the list shows the two kinds, a fund of the other kind the account prices. A fund in another currency than its index's that moves
 * with its own (`OtherCurrency` "hedged" or "own") is not moved by the dollar's range: it is left out, and a pair whose fund is one gives no
 * range. One that moves with its index's currency (`follows-index`) crosses like any unhedged fund on the
 * index, and so does any other fund whose run A-03 moves in dollars or in no currency; one on an index the person added that moves with the
 * currency they said it is bought in, not the dollar, is left out (`FundWay.a03`).
 */
export const crossesWith = (kinds: boolean, pickFund: FundWay, house: string) => (f: FundWay): boolean =>
  kinds && movesAcross(pickFund) && kindOf(f.rec) !== kindOf(pickFund.rec) && movesAcross(f) && priced(f.byHouse[house]);

/** F-94: whether the dollar's range reaches a fund's figure as it reaches its kind's: every fund but one that moves with a currency of its own. */
const movesAcross = (f: FundWay): boolean => {
  const o = f.otherCurrency;
  // a fund on an index the person added whose stand-in is the currency it is bought in, not the dollar, moves with that one (F-65)
  if (!o) return f.a03 === null || f.a03 === "USD";
  switch (o.kind) {
    // it moves with its index's currency, which the dollar's range reaches only where that is the dollar
    case "follows-index":
      return f.a03 === "USD";
    case "hedged":
    case "own":
      return false;
    default:
      return assertNever(o);
  }
};

/** The pair in the receipt's name in a difference's inputs: the receipt's words for it (`invest.shownPair`) and its fund. */
export const pickKeyOf = (chosen: boolean, fundName: string): string => c.pair.input(`${c.shownPair(chosen).name}, ${fundName}`, c.pair.colLeft);

/** A fund of the other kind against the pair in the receipt, over the dollar's range (F-94): each end's difference, and the two figures its sheet opens. */
export interface Cross {
  readonly atLo: number;
  readonly atHi: number;
  readonly lo: SiteValue;
  readonly hi: SiteValue;
}

/**
 * A fund of the other kind against the pair in the receipt: its difference runs over the dollar's range (F-94), from the dollar's fall to its
 * rise; each difference is the fund's pair less the receipt's at the same end of P-02's range. Null where the page runs no dollar range or
 * the receipt's pair has no value at its ends.
 */
export function crossOf(a: { readonly bundle: IndicesBundle; readonly index: IndexRef; readonly plan: WorkbenchInputs; readonly pick: Pick; readonly pickName: string; readonly pickKey: string; readonly today: string; readonly about: string }): ((f: { readonly id: string; readonly name: string }) => Cross | null) | null {
  const range = a.bundle.dollarRange;
  if (!range) return null;
  const bound = { lo: dollarBound(a.bundle, "lo"), hi: dollarBound(a.bundle, "hi") };
  const at = (f: { readonly id: string; readonly name: string }, end: "lo" | "hi"): SiteValue | null => pairValueFigure({ bundle: a.bundle, index: a.index, plan: a.plan, fundId: f.id, providerId: a.pick.house, fxChange: range[end], about: f.name, dollarChange: bound[end] });
  const pLo = at({ id: a.pick.fund, name: a.pickName }, "lo"), pHi = at({ id: a.pick.fund, name: a.pickName }, "hi");
  if (!pLo || !pHi) return null;
  const gap = (v: SiteValue, name: string, p: SiteValue): SiteValue => differenceOf([c.pair.input(name, c.pair.colLeft), v], [a.pickKey, p], "F-94", { today: a.today, about: a.about, round: Math.round });
  return (f) => {
    const lo = at(f, "lo"), hi = at(f, "hi");
    return lo && hi ? { atLo: (lo.value as number) - (pLo.value as number), atHi: (hi.value as number) - (pHi.value as number), lo: gap(lo, f.name, pLo), hi: gap(hi, f.name, pHi) } : null;
  };
}

// ---------------------------------------------------------------- a fund the person is typing, once saved

/**
 * The pair the page will set in the receipt once a fund is saved (routes/invest.tsx), read off the view with the fund in it (`viewWithFund`)
 * as the page will read its view then: the pair the address names (`pickAt`), the fund edited (`editing`) standing in for itself as `way`;
 * else the headline; null where no fund has a price, which leaves the list of an index with no fund. `chosen`: the pair is the address's.
 */
export function pairAfter(address: PickAddress | null, view: InvestView, way: FundWay, editing: string | null): { readonly pick: Pick; readonly chosen: boolean } | null {
  const pick = address && pickAt(view, address.kind !== "house" && address.fund === editing ? { ...address, fund: way.rec.id } : address);
  if (pick) return { pick, chosen: true };
  const head = pickOfHeadline(view);
  return head && { pick: head, chosen: false };
}

/**
 * Where the row of the fund `way` in the view with it (`view`) shows its difference over the dollar's range against the pair after the save
 * (`pairAfter`), as the fund list draws it (F-94); null where its row shows one amount or none. `bundle` holds the fund; `today` is the
 * list's day.
 */
export function crossAfter(a: { readonly bundle: IndicesBundle; readonly plan: WorkbenchInputs; readonly view: InvestView; readonly way: FundWay; readonly address: PickAddress | null; readonly editing: string | null; readonly today: string }): { readonly x: Cross } | null {
  const { bundle, view, way } = a;
  const pair = pairAfter(a.address, view, way, a.editing);
  if (!pair || pair.pick.fund === way.rec.id) return null;
  const { pick, chosen } = pair;
  const funds = allFunds(view);
  const pickFund = funds.find((f) => f.rec.id === pick.fund);
  const kinds = kindsShown(view, bundle);
  const crosses = pickFund ? crossesWith(kinds, pickFund, pick.house) : null;
  if (!pickFund || crosses?.(way) !== true) return null;
  const crossAt = crossOf({ bundle, index: view.index, plan: a.plan, pick, pickName: pickFund.name, pickKey: pickKeyOf(chosen, pickFund.name), today: a.today, about: c.shownPair(chosen).diffAbout });
  const x = crossAt?.({ id: way.rec.id, name: way.name });
  if (!crossAt || !x) return null;
  return { x };
}
