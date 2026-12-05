// One fee open in place (method §10.6, `panel`): the case open, its slots, and each price's parts with the figures each edits and the
// currency chooser beside its first sum, a part the toolbox added that asks for what it needs at the place it was added (places.ts), and
// what the case can do (be copied, be taken away).
import { feeOf } from "./cases";
import { anySourced, hasCases, pricedOf, type BoundCurrency, type Case, type Fee, type MonthKey, type Price, type Priced } from "./model";
import { boundsAction } from "./offers/capabilities";
import { keeps, sumCurrency } from "./offers/capacity";
import { type Figure } from "./offers/figures";
import { PART_IDS, PARTS, type Ask, type PartId, type PartKind, type PendingPart } from "./offers/parts";
import { placePrice, stillWaits, type Place, type Waiting } from "./places";
import { FLAT_BLANK, PENDING, type PartWords, type PendingWords } from "./part-words";
import { priceView, refOf, type DealRead, type FeeRef, type PriceView } from "./deal-read";
import { type ByKind } from "./offers/conditions";
import { figureFields, firstCase, saidParts, whenWords, type PartField, type WhenWords } from "./case-words";

// ---------------------------------------------------------------- one fee's panel, and the case open in place

/** One fee open in place: the fee, and its case open (a slim fee's price, which opens the same way) with its slots and its parts' fields. */
export interface Panel extends FeeRef {
  readonly open: OpenCase;
}

/** A field of a part in the open case (case-words.ts). */
export type { PartField };

/**
 * A part of the open case's price: its id, kind, words around its fields, and its fields. Every part can be taken away but the price
 * itself. The month a price changes from is no part of a price: it is the divider between two prices (`OpenStage.until`).
 */
export type LinePart = Exclude<PartId, "until">;
export interface OpenPart {
  readonly id: LinePart;
  readonly kind: PartKind;
  readonly words: PartWords;
  readonly fields: readonly PartField[];
  /**
   * What its bin does: takes the part away (`part`); takes the charge away (`charge`, a form of the price), which leaves the price free and
   * is kept for the undo; or nothing, for a free price, which has no bin.
   */
  readonly remove: "part" | "charge" | null;
  /** The price's currency chooser stands beside it (`OpenStage.chooser`). */
  readonly chooser?: true;
}

/**
 * A price's currency, where the fee may keep its sums in another: chosen beside the price's first sum (a sum per unit's or per action's,
 * else the minimum's, else the maximum's), shown plain while the price still holds a figure a template filled (a change of currency makes
 * the whole price the person's).
 */
export interface Chooser {
  readonly currency: BoundCurrency;
  readonly plain: boolean;
}

/**
 * One price of the open case: its place among its side's prices, the month it ends (the divider after it, where the next price starts), its
 * parts, and its currency chooser (none where it has no sum to stand beside).
 */
export interface OpenStage {
  readonly k: number;
  readonly until?: MonthKey;
  readonly parts: readonly OpenPart[];
  readonly chooser: Chooser | null;
}

/**
 * A part the toolbox added that asks, where it will stand, for what it needs: the part and what it asks, the place it asks at (the place it
 * was added at: on its price; for the month a price changes from, at the foot of its side's prices), its words (said for the price at the
 * place, `placePrice`), its box's spoken name and sign (`PENDING`), and the figure whose box it becomes once given.
 */
export interface OpenPending extends PendingWords {
  readonly part: PendingPart;
  readonly ask: Exclude<Ask, null>;
  readonly place: Place;
  readonly figure?: Figure;
}

/** A slot of the open case: one thing, how the case names it now, and whether its track is the person's. */
export interface Slot {
  readonly thing: number;
  readonly kind: ByKind;
  readonly words: WhenWords;
  readonly mine?: boolean;
}

/**
 * The case open in place (or a slim fee's price): its id (null for a slim fee), its slots, each of its prices on each side with their
 * parts in the toolbox's order of kinds, and whether it may be copied (a fee with cases) and removed (one of two or more cases).
 */
export interface OpenCase {
  readonly case: string | null;
  readonly slots: readonly Slot[];
  readonly buy: readonly OpenStage[];
  readonly sell?: readonly OpenStage[];
  /** A part the toolbox added that still asks for what it needs, on this case; null where none does. */
  readonly pending: OpenPending | null;
  readonly canCopy: boolean;
  readonly canRemove: boolean;
}

/**
 * A price's parts with the figures each edits, in the order a line says them, and a sale priced apart where the line has one. Every part
 * can be taken away but the price's form.
 */
function openParts(fee: Fee, p: Price, view: PriceView, line: { readonly sale: boolean }): readonly OpenPart[] {
  const said = saidParts({ kind: fee.kind, p, view }, line.sale).filter((x): x is typeof x & { readonly id: LinePart } => x.id !== "until");
  // a flat price nobody typed yet is in the price too: it shows as an empty part where a typed one stands, after the bounds
  if (boundsAction(p) && p.flat && !said.some((x) => x.id === "flat")) {
    const at = said.findIndex((x) => PART_IDS.indexOf(x.id) > PART_IDS.indexOf("flat"));
    said.splice(at < 0 ? said.length : at, 0, { id: "flat", kind: PARTS.flat.kind, words: FLAT_BLANK });
  }
  // a part a price keeps goes by its bin; a charge goes by its bin too, leaving the price free; a free price has none
  const remove = (id: LinePart): OpenPart["remove"] => (PARTS[id].form === undefined ? "part" : PARTS[id].form === "free" ? null : "charge");
  return said.map((x) => ({ ...x, fields: figureFields(x.id, p, view), remove: remove(x.id) }));
}

/** The parts the currency chooser may stand beside, in the order it looks for them: a sum per unit's or per action's, a minimum's, a maximum's. */
const CHOOSER_ON: readonly PartId[] = ["perUnit", "perAction", "min", "max"];

/** A price's parts with its currency chooser beside its first sum, where the fee may keep the price's sums in another currency. */
function withChooser(fee: Fee, p: Price, parts: readonly OpenPart[]): { readonly parts: readonly OpenPart[]; readonly chooser: Chooser | null } {
  const on = keeps(fee.kind, p.form, "currency") ? CHOOSER_ON.find((id) => parts.some((x) => x.id === id)) : undefined;
  if (!on) return { parts, chooser: null };
  const marked = parts.map((x) => (x.id === on ? { ...x, chooser: true as const, fields: x.fields.map((f) => (f.figure === "rate" ? f : { ...f, bare: true as const })) } : x));
  return { parts: marked, chooser: { currency: sumCurrency(fee.kind, p), plain: anySourced(p) } };
}

/** A part the toolbox added that still asks for what it needs, at the place it was added (places.ts). */
export type PendingAt = Waiting;

/** A part of a price as a toolbox card's landing copy draws it: the part, and whether it is the copy of one the card's tap puts there. */
export interface LandedPart {
  readonly part: OpenPart;
  readonly lands: boolean;
}

/**
 * A price's parts while a toolbox card shows where it would land on it: the parts it has after the card's tap (`after`, the open case
 * as the tap leaves it, places.ts), in their fixed order, each it has now drawn as it is now (`now`), each the tap puts on drawn as its
 * landing copy; one the tap takes away (the "חינם" of a free price a charge stands in) is not drawn.
 */
export const landedParts = (now: OpenStage, after: OpenStage): readonly LandedPart[] =>
  after.parts.map((p) => {
    const was = now.parts.find((x) => x.id === p.id);
    return was ? { part: was, lands: false } : { part: p, lands: true };
  });

/**
 * The part asking at a place while a toolbox card shows where it would land there: the one asking there after the card's tap (`after`),
 * drawn as it is now where it is the one asking now (`now`), else as the landing copy of the part the tap leaves asking there; none where
 * none asks there after it.
 */
export const landedPending = (now: OpenPending | null, after: OpenPending | null): { readonly pending: OpenPending; readonly lands: boolean } | null =>
  !after ? null : now && now.part === after.part ? { pending: now, lands: false } : { pending: after, lands: true };

/**
 * A pending part as the open case asks it, at its place in case `x`; null where it waits there no more (`stillWaits`: its side's prices
 * changed, its side or its price is gone, or the price can no longer hold it), so it never asks on another price.
 */
function pendingOn(fee: Fee, x: Priced, w: Waiting): OpenPending | null {
  if (!stillWaits(fee.kind, x, w)) return null;
  const { part, place } = w;
  const ask = PARTS[part].ask;
  const figure = ask === "sum" || ask === "pct" ? PARTS[part].figures[0] : undefined;
  return { part, ask, place, ...PENDING[part]({ kind: fee.kind, p: placePrice(x, place) }), ...(figure ? { figure } : {}) };
}

/** The case open in place: the fee's slots for the case, its prices' parts, and the part `pending` asking at its place. */
export function openCase(r: DealRead, fee: Fee, caseId: string | undefined, pending: PendingAt | null = null): OpenCase {
  const priced = pricedOf(fee, caseId);
  const c = hasCases(fee) ? (priced as Case) : null;
  const stagesOf = (stages: Priced["stages"], apart: boolean): readonly OpenStage[] =>
    stages.map((s, k) => ({ k, ...(s.until ? { until: s.until } : {}), ...withChooser(fee, s.price, openParts(fee, s.price, priceView([fee], 0, s.price, r.today), { sale: apart && k === 0 })) }));
  return {
    case: c?.id ?? null,
    slots: c && hasCases(fee) ? fee.by.map((b, t) => ({ thing: t, kind: b.kind, words: whenWords(fee, c.when[t]!, t, r.today), ...(b.kind === "track" ? { mine: !!c.mine } : {}) })) : [],
    // a sale priced apart is said by its own head over its prices, with its bin, never as a part of the purchase's
    buy: stagesOf(priced.stages, false),
    ...(priced.sale ? { sell: stagesOf(priced.sale, false) } : {}),
    pending: pending ? pendingOn(fee, priced, pending) : null,
    canCopy: !!c,
    canRemove: !!c && hasCases(fee) && fee.cases.length > 1,
  };
}

/**
 * One fee open in place, from the deal read once (`readDealFor`); null where the deal has no fee with that id. For a fee with cases, the
 * case open is `caseId`, else its first, which the edits edit where they name no case. Every price is there as typed, the passed ones too:
 * the open case edits them all. `pending`: a part the toolbox added that asks for what it needs in the case open, at its place.
 */
export function panel(r: DealRead, feeId: string, caseId?: string, pending: PendingAt | null = null): Panel | null {
  const fee = r.deal.fees.find((f) => f.id === feeId);
  if (!fee) return null;
  const shown = caseId ?? firstCase(fee);
  const priced = pricedOf(fee, shown);
  // a fee not read (prices out of order, not given, no case for the picks) is named on its own
  const at = r.fees.findIndex((x) => feeOf(x) === fee.id && (!hasCases(fee) || x.read?.case === (priced as Case).id));
  return { ...refOf(at >= 0 ? r.fees[at]! : { fee: fee.id, kind: fee.kind, ...(fee.name ? { name: fee.name } : {}), ...(r.copied[fee.id] ? { house: r.copied[fee.id] } : {}) }, r.today), fee: fee.id, open: openCase(r, fee, shown, pending) };
}
