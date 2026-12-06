// What a price's form can hold (method §10.6, F-110): narrow questions on a price or a form, each answered from one list of forms. This is
// the only place a list of forms appears; everything else asks these. Pure; no Hebrew.
import type { BoundCurrency, FormId, Price } from "../core";

/** A price on an action: a share of each action, a sum for each unit, a sum on each action. */
export type OnActionPrice = Extract<Price, { readonly form: "action" | "perUnit" | "perAction" }>;
/** A price that bounds an action: a share of each action or a sum for each unit, which may have bounds per action and a flat price. */
export type ActionBoundedPrice = Extract<Price, { readonly form: "action" | "perUnit" }>;
/** A price with a minimum and a maximum: per action (a share, a sum per unit) or per charge (a share of what is held). */
export type BoundedPrice = Extract<Price, { readonly form: "action" | "perUnit" | "held" }>;
/** A price whose main figure is a rate: a share of each action, a share of what is held. */
export type RatePrice = Extract<Price, { readonly form: "action" | "held" }>;
/** A price whose main figure is a sum: a sum for each unit, a sum per period, a sum on each action, a sum for each dollar converted. */
export type AmountPrice = Extract<Price, { readonly form: "perUnit" | "sum" | "perAction" | "perDollar" }>;
/** A price that charges something: every form but free. */
export type ChargedPrice = Exclude<Price, { readonly form: "free" }>;

/** The forms on an action, which a third party's fee takes too (F-117). */
export const ON_ACTION_FORMS = ["action", "perUnit", "perAction"] as const satisfies readonly FormId[];
const ON_ACTION: readonly FormId[] = ON_ACTION_FORMS;
const BOUNDS_ACTION: readonly FormId[] = ["action", "perUnit"];
const BOUNDED: readonly FormId[] = ["action", "perUnit", "held"];
const BY_RATE: readonly FormId[] = ["action", "held"];

/**
 * What a form's main figure is: a rate (a share of each action or of what is held), a sum (per period or on each action), a sum for each
 * unit, or agorot for each dollar converted, which are neither. A change of form carries the figure only into a form whose figure is of
 * the same kind.
 */
const FIGURE_KIND: Readonly<Record<Exclude<FormId, "free">, "rate" | "sum" | "unit" | "dollar">> = { action: "rate", held: "rate", sum: "sum", perAction: "sum", perUnit: "unit", perDollar: "dollar" };

/**
 * Whether a form is on an action: its price has a place for a discount, a third party's fee, notes on an order, a percent maximum and a
 * currency (whether a fee's price holds the last two is its capacity's, capacity.ts).
 */
export const formOnAction = (form: FormId): boolean => ON_ACTION.includes(form);
/** Whether a form bounds an action: its minimum, maximum and flat price (where its fee holds them) price the action the same way in each such form. */
export const formBoundsAction = (form: FormId): boolean => BOUNDS_ACTION.includes(form);
/** Whether a form has a minimum and a maximum: per action (a share of each action, a sum for each unit) or per charge (a share of what is held). */
export const formBounded = (form: FormId): boolean => BOUNDED.includes(form);
/** Whether a form charges something. */
export const formCharged = (form: FormId): boolean => form !== "free";
/** Whether a form is charged on what is held or on the account: a share of what is held, a sum per period. */
export const formOnHolding = (form: FormId): boolean => form === "held" || form === "sum";
/** Whether two forms' main figures are of the same kind (`FIGURE_KIND`). */
export const sameFigureKind = (a: FormId, b: FormId): boolean => a !== "free" && b !== "free" && FIGURE_KIND[a] === FIGURE_KIND[b];

/** Whether a price is on an action (`formOnAction`). */
export const onAction = (p: Price): p is OnActionPrice => formOnAction(p.form);
/** Whether a price bounds an action (`formBoundsAction`): it may have bounds per action and a flat price. */
export const boundsAction = (p: Price): p is ActionBoundedPrice => formBoundsAction(p.form);
/** Whether a price may have a minimum and a maximum, per action or per charge. */
export const hasBounds = (p: Price): p is BoundedPrice => formBounded(p.form);
/** Whether a price charges something, and so may be offset against another fee or carry a refund. */
export const charged = (p: Price): p is ChargedPrice => formCharged(p.form);
/** Whether a price's main figure is a rate. */
export const byRate = (p: Price): p is RatePrice => BY_RATE.includes(p.form);
/** Whether a price's main figure is a sum. */
export const byAmount = (p: Price): p is AmountPrice => charged(p) && !byRate(p);

/**
 * The currency that prices something in a price (F-110, F-112): a sum per unit's and a sum per action's always, a share's only with a bound
 * or a flat price typed; none for the shekel. A currency that prices nothing is not carried into another form.
 */
export function pricedCurrency(p: Price): BoundCurrency | undefined {
  if (!onAction(p) || !p.currency || p.currency === "ILS") return undefined;
  return !byRate(p) || p.min || p.max || p.flat ? p.currency : undefined;
}

/**
 * A key of a price beside its form's own figure and periods that a part is kept in: its bounds, its percent maximum, its flat price, a held
 * share's maximum on each security, sums in the trade's currency (each a capacity field too, capacity.ts), a discount, a third party's fee,
 * notes on an order, an offset and a refund.
 */
export type PartKey = "min" | "max" | "cap" | "flat" | "perSecurity" | "inTrade" | "discount" | "third" | "notes" | "offset" | "refund";

/** Where each part key has a place: the forms whose price type holds it. A part kept in a key stands only in these forms. */
export const KEY_FORMS: Readonly<Record<PartKey, (form: FormId) => boolean>> = {
  min: formBounded,
  max: formBounded,
  cap: formOnAction,
  flat: formBoundsAction,
  perSecurity: (form) => form === "held",
  inTrade: formOnAction,
  discount: formOnAction,
  third: formOnAction,
  notes: formOnAction,
  offset: formCharged,
  refund: formCharged,
};
export const PART_KEYS = Object.keys(KEY_FORMS) as readonly PartKey[];
