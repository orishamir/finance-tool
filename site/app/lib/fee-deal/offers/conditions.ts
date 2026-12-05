// The things a fee's price may change by (method §10.6, F-114, F-115), one definition each: how its values are named (from a list, a
// range's steps, the person's track or condition), which fees it can split, a range's units, whether a range is read across sizes, the
// thing it is picked and said as (what is held, as what is bought), and whether the reading picks it at all. The toolbox's things, the
// question a thing asks when it is added, a deal read from the device or a link, and the reading's picks all read this registry, and the
// kinds they narrow by (`RangeKind`, `ListKind`, `PlaceKind`, the model's `By`, the edits' `NewBy`, the picks a saved deal may hold) are
// derived from it. Adding a thing is adding an entry here and its words in the copy. Pure; no Hebrew.
import type { FeeKindId } from "../core";
import { CHANNEL_IDS, CURRENCY_IDS, isConversion, onHolding, WHAT_IDS } from "../shapes";

/**
 * A thing a fee's price may change by (F-114): what is bought (`what`), what is held (`held`, the same values, for a fee on what is held),
 * the channel, the track the person chose, the currency (a conversion's), the size of the action, the size of the portfolio, the trading
 * in a month (`volume`), the number of actions in a month (`count`), or a condition in the person's own words (`own`).
 */
export type ByKind = "what" | "held" | "channel" | "track" | "currency" | "actionSize" | "portfolioSize" | "volume" | "count" | "own";

/**
 * What a range's tops count: a sum in a currency (the size of an action, of the portfolio, of a month's trading), units (a month's trading
 * in shares), or actions (the number of actions in a month).
 */
export type RangeUnit = "ILS" | "USD" | "EUR" | "GBP" | "units" | "actions";

/**
 * How a thing's values are named: from a list the site knows, or in the person's words beside it (`list`, with the site's ids); as steps
 * of a range, with its tops in a unit (`range`, its units, the first the usual one); a list whose values the person names says where each
 * is bought and its currency (`places`); a track's name in the person's words (`track`); a
 * condition's value under its own name (`own`).
 */
export type ConditionValues = { readonly kind: "list"; readonly ids: readonly string[]; readonly places?: true } | { readonly kind: "range"; readonly units: readonly RangeUnit[] } | { readonly kind: "track" } | { readonly kind: "own" };

export interface ConditionDef {
  readonly values: ConditionValues;
  /** The thing it is picked, said and named as, where another's: what is held is what is bought, one pick for both (F-114). */
  readonly pickAs?: ByKind;
  /** Never a pick of its own: the reading takes its value from another pick (the currency, from what is bought, F-114). */
  readonly picked?: false;
  /** Whether a fee of `kind` can change by it: what is bought on an action, what is held on a holding, the currency on a conversion. */
  readonly fits: (kind: FeeKindId) => boolean;
  /**
   * Whether a range is read across sizes rather than picked (F-115), on a fee charged on what is held or on the account (`onHoldingFee`,
   * by its prices' form) or not. Every other thing is picked.
   */
  readonly readAcross?: (onHoldingFee: boolean) => boolean;
  /**
   * What a month's activity a range counts, where it counts one: the trading in the month, or the number of actions in it. A month the
   * method reads as it is, not as the reading picks it (F-126's month with nothing in it, F-127's month of one action), sets such a
   * thing to what that month holds (`MonthHeld`).
   */
  readonly month?: "trading" | "actions";
}

const SUMS: readonly RangeUnit[] = ["ILS", "USD", "EUR", "GBP"];
const always = () => true;
/** A fee on an action: what is bought and the size of the action split it; a fee on what is held or on the account is split by what is held. */
const actionFee = (kind: FeeKindId) => !onHolding(kind);

/** Every thing, in the toolbox's order: what is bought (or held, or the currency), the track, the channel, then the sizes, then a condition. */
export const CONDITIONS = {
  what: { values: { kind: "list", ids: WHAT_IDS, places: true }, fits: (k: FeeKindId) => !isConversion(k) && actionFee(k) },
  held: { values: { kind: "list", ids: WHAT_IDS, places: true }, pickAs: "what", fits: (k: FeeKindId) => !isConversion(k) && onHolding(k) },
  currency: { values: { kind: "list", ids: CURRENCY_IDS }, picked: false, fits: isConversion },
  track: { values: { kind: "track" }, fits: always },
  channel: { values: { kind: "list", ids: CHANNEL_IDS }, fits: always },
  actionSize: { values: { kind: "range", units: SUMS }, fits: actionFee, readAcross: always },
  portfolioSize: { values: { kind: "range", units: SUMS }, fits: always, readAcross: (onHoldingFee: boolean) => onHoldingFee },
  volume: { values: { kind: "range", units: [...SUMS, "units"] }, fits: always, month: "trading" },
  count: { values: { kind: "range", units: ["actions"] }, fits: always, month: "actions" },
  own: { values: { kind: "own" }, fits: always },
} as const satisfies Record<ByKind, ConditionDef>;

export const BY_KINDS = Object.keys(CONDITIONS) as readonly ByKind[];

/** How a thing's values are named, by the thing (`CONDITIONS[k].values`). */
export type ValuesOf<K extends ByKind> = (typeof CONDITIONS)[K]["values"];
type KindsWhere<C> = { [K in ByKind]: ValuesOf<K> extends C ? K : never }[ByKind];

/** The things whose values are steps of a range, each with its tops (F-114). */
export type RangeKind = KindsWhere<{ readonly kind: "range" }>;
/** The things whose values are named from a list the site knows, or in the person's words: what is bought or held, the channel, the currency. */
export type ListKind = KindsWhere<{ readonly kind: "list" }>;
/** The list things whose values say where they are bought and in what currency: what is bought, what is held. */
export type PlaceKind = KindsWhere<{ readonly places: true }>;
/** The things whose values are the person's words alone: a track's names, a condition's values. */
export type WordsKind = KindsWhere<{ readonly kind: "track" | "own" }>;

/** The most things one fee's price changes by. */
export const BY_MAX = 3;

/** The things a fee may change by, in the toolbox's order (`CONDITIONS`). */
export const conditionsFor = (kind: FeeKindId): readonly ByKind[] => BY_KINDS.filter((k) => CONDITIONS[k].fits(kind));

const def = (k: ByKind): ConditionDef => CONDITIONS[k];
export const isRangeKind = (k: ByKind): k is RangeKind => def(k).values.kind === "range";
export const isListKind = (k: ByKind): k is ListKind => def(k).values.kind === "list";
/** Whether a thing's values say where they are bought and their currency (what is bought or held). */
export const isPlaceKind = (k: ByKind): k is PlaceKind => { const v = def(k).values; return v.kind === "list" && !!v.places; };
/** Whether a thing is a condition of the person's own, under a name of their own. */
export const isOwnKind = (k: ByKind): boolean => def(k).values.kind === "own";
/** Whether a thing's values are the person's words alone (a track's, a condition's): its question opens on typing one. */
export const isWordsKind = (k: ByKind): k is WordsKind => def(k).values.kind === "track" || def(k).values.kind === "own";

/** The thing a thing is picked, said and named as (`pickAs`): what is held as what is bought, any other as itself. */
export const pickKind = (k: ByKind): ByKind => def(k).pickAs ?? k;
/** The key a thing is picked by in the reading: what it is picked as, or a condition's name after `own:`. */
export const thingKey = (k: ByKind, label?: string): string => (def(k).values.kind === "own" ? `own:${label?.trim() ?? ""}` : pickKind(k));
/** Whether the reading may pick a thing of its own (the currency is taken from what is bought instead, F-114). */
export const isPicked = (k: ByKind): boolean => def(k).picked !== false;
/** The keys of the things the reading takes from another pick, never a pick of their own (`picked`: the currency). */
export const TAKEN_KEYS: readonly string[] = BY_KINDS.filter((k) => !isPicked(k)).map(pickKind);
/** Whether a range is read across sizes on every fee, and so is never picked (the size of the action, F-115). */
const alwaysAcross = (k: ByKind): boolean => !!def(k).readAcross?.(true) && !!def(k).readAcross?.(false);

/**
 * The keys a saved deal's picks may name, besides a condition's (`own:` and its name): each thing as it is picked (`pickKind`), but a range
 * read across sizes on every fee. A new thing is among them as it is added.
 */
export const PICK_KEYS: readonly string[] = [...new Set(BY_KINDS.filter((k) => def(k).values.kind !== "own" && !alwaysAcross(k)).map(pickKind))];
export const RANGE_KINDS = BY_KINDS.filter(isRangeKind);

/** The units each range may count in, the first its usual one. */
export const RANGE_UNITS = Object.fromEntries(RANGE_KINDS.map((k) => [k, (CONDITIONS[k].values as Extract<ConditionValues, { kind: "range" }>).units])) as Readonly<Record<RangeKind, readonly RangeUnit[]>>;

/** The values the site names for each list thing, in the order a list shows them. */
export const LIST_IDS = Object.fromEntries(BY_KINDS.filter(isListKind).map((k) => [k, (CONDITIONS[k].values as Extract<ConditionValues, { kind: "list" }>).ids])) as Readonly<Record<ListKind, readonly string[]>>;

/** What a month's activity a thing counts (`month`): the trading in it, the number of actions in it, or none. */
export const monthOf = (by: ByKind): "trading" | "actions" | undefined => def(by).month;

/** Whether a range is read across sizes rather than picked (F-115): the size of the action always, the size of the portfolio on a holding. */
export const readAcross = (onHoldingFee: boolean, by: ByKind): boolean => !!def(by).readAcross?.(onHoldingFee);
