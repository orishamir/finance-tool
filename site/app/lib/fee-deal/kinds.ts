// The kinds a deal can be (method §10.6): every product record that lists fee bases, with its bases and its legal caps (`fee_caps`,
// data-schema §3.3), as the fee page's data carries them. F-113 judges a typed price against its fee's cap here.
import { capStanding, chargesNothing, type CapStanding } from "@finance-tool/engine";
import { asPercent, fractionOf, type FeeBase, type FeeCap, type ProductId, type ProductRecord } from "@finance-tool/schema";
import type { SiteValue } from "../value";
import { mainFigure, type Price, type ProviderKind } from "./model";
import { boundsAction, charged, hasBounds, onAction, type ChargedPrice } from "./offers/capabilities";
import { enginePrice } from "./to-engine";
import { type FeeKindId } from "./shapes";
import { capacity } from "./offers/capacity";
import { recordValue } from "./values";

/** A securities account's kind: the deal the indices page reads (F-128) and a house's whole price list fills. */
export const ACCOUNT_KIND = "brokerage-account";

/**
 * One kind of deal: a product record's id, its first Hebrew name, the fee bases it allows and their caps, and the regulator its record names
 * (data-schema §3.3, `regulator`), which the rule table reads (offers/rules.ts).
 */
export interface DealKind {
  readonly id: ProductId;
  readonly name: string;
  readonly bases: readonly FeeBase[];
  readonly caps: Partial<Record<FeeBase, FeeCap>>;
  readonly regulator: string;
}

/**
 * The kinds of the product records, for the fee page's data: every record that lists a fee base. Built at build time; each cap ships
 * without its record's working notes, which the page does not show.
 */
export function dealKindsOf(records: readonly ProductRecord[]): readonly DealKind[] {
  const shipped = (c: FeeCap): FeeCap => {
    const { notes: _notes, ...rest } = c;
    return rest;
  };
  return records
    .filter((r) => r.fee_bases_allowed.length > 0)
    .map((r) => ({ id: r.id, name: r.names.he[0]!, bases: [...r.fee_bases_allowed], caps: Object.fromEntries(Object.entries(r.fee_caps ?? {}).map(([b, c]) => [b, shipped(c)])), regulator: String(r.regulator.value) }));
}

export const kindById = (kinds: readonly DealKind[], id: ProductId | null): DealKind | null => (id === null ? null : (kinds.find((k) => k.id === id) ?? null));

/** The record's cap entry for a fee, where the fee is a record base the record caps. */
export const capOf = (kind: DealKind | null, fee: FeeKindId): FeeCap | undefined => {
  const base = capacity(fee).base;
  return base && kind ? kind.caps[base] : undefined;
};

/**
 * How a ban is said (offers/offer.ts, `Ban`): the rules that ban the fee, whether that is the site's reading of them, and whether a
 * distribution fee may still be charged on the units.
 */
export interface BanSaid {
  readonly rules: readonly string[];
  readonly reading?: true;
  readonly distribution?: true;
}

/**
 * A fee's cap line, as the page states it beside the fee: `value`, a cap with a value (zero where the law allows no such fee), with its
 * unit, whom it binds, the case it holds in alone (`caveat`) and its rules; `none`, the record says the law sets no cap (its value is
 * empty), with the case where it says one is set all the same; `absent`, the record has no entry for the fee, or the fee is no record base;
 * `banned`, the law bans the fee for the deal (the rule table's `ban`, read in `DealRead.banned`), with the rules that ban it.
 */
export type CapLine =
  | { readonly state: "value"; readonly value: SiteValue; readonly binds?: FeeCap["binds"]; readonly caveat?: FeeCap["caveat"]; readonly ruleIds: readonly string[] }
  | { readonly state: "none"; readonly value: SiteValue; readonly caveat?: FeeCap["caveat"]; readonly ruleIds: readonly string[] }
  | { readonly state: "absent" }
  | { readonly state: "banned"; readonly ban: BanSaid };

export function capLine(kind: DealKind | null, fee: FeeKindId): CapLine {
  const cap = capOf(kind, fee);
  if (!cap) return { state: "absent" };
  const { binds, caveat, ...vo } = cap;
  const value = recordValue(vo);
  const ruleIds = cap.rule_ids ?? [];
  if (typeof cap.value !== "number") return { state: "none", value, ...(caveat ? { caveat } : {}), ruleIds };
  return { state: "value", value, ...(binds ? { binds } : {}), ...(caveat ? { caveat } : {}), ruleIds };
}

/**
 * A price in its cap's unit (F-113's `x`), and whether it was `converted` from another period than the cap's by F-111's plain multiple. It is
 * the price charged: a discount is taken off as F-116 takes it off (its rate, its sum per action, and its minimum where the list says so),
 * and a third party's fee is not the provider's and is left out (F-117). A free price is 0; a share of what is held against a yearly cap is
 * its yearly rate (`rate × 12 / per`, converted where `per` is not a year), and against a cap per period its share of each charge (`rate ×
 * every / per`, converted where the two differ); a share of an action against a share of a deposit or a trade is its rate; a sum in shekels
 * on each action against a sum per transfer or trade is the sum; a sum per period against a monthly sum is its month's part (converted
 * where the period is not a month). A sum per unit, and a sum per action in another currency, state no figure in a cap's unit. Where the
 * cap is 0 the unit does not matter: a price that charges anything (F-110), a rate of zero with a minimum among them, is above it, so `x`
 * is its main figure, or its minimum where the rate is zero, and 0 for a price that charges nothing. Undefined where the price's form is
 * not one the cap's unit states.
 */
export function inCapUnit(p: Price, unit: FeeCap["unit"], cap: number): { readonly x: number; readonly converted: boolean } | undefined {
  const as = (x: number, converted = false) => ({ x, converted });
  if (!charged(p)) return as(0);
  const own = withoutThird(p);
  // F-116: the share left after the discount, on the rate or the sum, and on the minimum where the list says the discount is on it too
  const left = onAction(own) && own.discount ? 1 - fractionOf(asPercent(own.discount.pct.v)) : 1;
  const minLeft = onAction(own) && own.discount?.alsoMin ? left : 1;
  if (cap === 0) {
    if (chargesNothing(enginePrice(own))) return as(0);
    const main = mainFigure(own)!.v * (own.form === "held" ? 1 : left);
    return as(main > 0 ? main : hasBounds(own) && own.min ? own.min.v * (own.form === "held" ? 1 : minLeft) : boundsAction(own) && own.flat ? own.flat.amount.v : 0);
  }
  switch (unit) {
    case "pct_per_year":
      return own.form === "held" ? as((own.rate.v * 12) / own.per, own.per !== 12) : undefined;
    case "pct_of_balance_per_period":
      return own.form === "held" ? as((own.rate.v * own.every) / own.per, own.every !== own.per) : undefined;
    case "pct_of_deposit":
    case "pct_of_trade":
    case "pct":
      return own.form === "action" ? as(own.rate.v * left) : undefined;
    case "nis_per_transfer":
    case "nis_per_trade":
      return own.form === "perAction" && (own.currency ?? "ILS") === "ILS" ? as(own.amount.v * left) : undefined;
    case "nis_per_month":
      return own.form === "sum" ? as(own.amount.v / own.every, own.every !== 1) : undefined;
    default:
      return undefined;
  }
}

/** A price without its third party's fee: F-113 judges the provider's own price (F-117). */
const withoutThird = (p: ChargedPrice): ChargedPrice => {
  if (!onAction(p) || !p.third) return p;
  const { third: _t, ...rest } = p;
  return rest;
};

/** F-113's answer for one price, or `other-form` where the price is typed in a form the cap's unit does not state. */
export type Standing = CapStanding | { readonly judged: false; readonly why: "other-form" };

/**
 * F-113 One price of a fee against the kind's cap for it, judged for the deal's provider. A cap with a `caveat` is never judged, whatever
 * the price and the cap's value (an empty one included).
 */
export function standingOf(kind: DealKind | null, fee: FeeKindId, p: Price, provider: ProviderKind | undefined): Standing {
  const cap = capOf(kind, fee);
  if (cap?.caveat !== undefined) return capStanding(undefined, cap, provider);
  if (!cap || typeof cap.value !== "number") return { judged: false, why: "no-cap" };
  const x = inCapUnit(p, cap.unit, cap.value);
  if (x === undefined) return { judged: false, why: "other-form" };
  return capStanding(x.x, cap, provider, x.converted);
}
