// An account built on a house (F-101). The pure part: the starting points a house offers (its price list, each group or joining offer that
// states numbers), the group's prices as an account keeps them, and the tariff the engine runs, built in layers: the house's own list tariff
// (which the provider workbench reads with its `buildTariff` at level list, so no second reading of a price list exists), then the group's
// values on the lines they name, then the person's own. A group's price ends at its own `for_months` and the stay in the group ends them all
// (F-101: a sequence of tariffs). A typed account kept from before the deal took its place keeps its group in this shape until it moves
// into a deal (the move, method §10.4).
//
// state.ts reads custom-entries.ts, which reads this, on every page, so it imports nothing of invest.ts or the copy files; of the engine
// it runs only the two pure tariff helpers it builds with (`conversionWithRate`, `withSumsIn`).
import { conversionWithRate, withSumsIn, type Commission, type CommissionSum, type Custody, type EnteredTariff, type LayeredRun, type LayeredUnusable, type SecuritiesTariff } from "@finance-tool/engine";
import type { FeesSnapshot, GroupEntry, GroupPrice, GroupPriceValue, ValueObject } from "@finance-tool/schema";
import type { CustomBroker } from "./custom-entries";
import { numberOf, percentValue, type SiteValue } from "./value";
import { defined, assertNever, fractionOf, perYear, unitsOfCents, yearlyOver } from "@finance-tool/schema";

// ---------------------------------------------------------------- what the entry keeps of a group

/** A group or joining offer as it stood in the house's record when the account was started (docs/data-schema.md 3.6): kept whole, so a later change of the record moves nothing in the row. */
export interface GroupCopy {
  /** The entry's name, for display. */
  readonly name: string;
  readonly kind: GroupEntry["kind"];
  /** The date of the record it was copied from. */
  readonly snapshot: string;
  /** Every price of the entry, with its words and source; the ones with a `value` are the ones the row prices. */
  readonly prices: readonly GroupPrice[];
  /**
   * The fees whose price the person chose to use although its words do not name fund units (the panel's "use this price"). An adopted price is
   * read like one that names funds: it keeps its own end (`for_months`) and the person's stay in the group. Absent: none.
   */
  readonly adopted?: readonly GroupFee[];
  /** F-102: the group's own current-account price where its annex prints one (the record's `current_account` of the entry): exempt for
   *  `exemptMonths` from joining, with where the annex prints it. Read only where the bank's row counts its current account. A copy saved
   *  before it existed has none; one saved before its source was kept has no `source`. */
  readonly currentAccount?: { readonly exemptMonths: number; readonly source?: { readonly url: string; readonly title: string; readonly page?: number } };
}

/** The house an account is built on, by its provider id (so a newer price list is followed), and the group it started from, if any. */
export interface BrokerBase {
  readonly houseId: string;
  /** For display when the house is no longer on the site. */
  readonly houseName: string;
  readonly group: GroupCopy | null;
}

export type GroupFee = GroupPrice["fee"];

// ---------------------------------------------------------------- starting points

export interface StartingPoint {
  /** `list`, or `group:<n>` for the n-th entry of the record's groups. */
  readonly key: string;
  readonly kind: "list" | GroupEntry["kind"];
  readonly nameHe: string;
  /** Null for the price list. */
  readonly group: GroupCopy | null;
  /** How many of the entry's prices state numbers (the ones the row prices), and how many are words only. */
  readonly priced: number;
  readonly wordsOnly: number;
  /** The months the entry's prices hold from joining, each once, where the record prints them (Leumi's opening offer: 12). A price that prints none holds for as long as the person stays; the "until when" field starts empty. */
  readonly endsMonths: readonly number[];
}

/** The distinct `for_months` of a group's prices, in order: the ends the record prints. A price that states none has no end of its own. */
export function priceEndsOf(prices: readonly Pick<GroupPrice, "value">[]): readonly number[] {
  return [...new Set(prices.flatMap((p) => (p.value?.for_months !== undefined ? [p.value.for_months] : [])))].toSorted((a, b) => a - b);
}

export const copyOfGroup = (s: Pick<FeesSnapshot, "snapshot">, e: GroupEntry): GroupCopy => ({ name: e.name_he, kind: e.kind, snapshot: s.snapshot, prices: e.prices.map((p) => structuredClone(p)), ...(e.current_account ? { currentAccount: { exemptMonths: e.current_account.for_months, source: { url: e.current_account.source.url, title: e.current_account.source.title, ...(e.current_account.source.page !== undefined ? { page: e.current_account.source.page } : {}) } } } : {}) });

/** The price list first, then each group or offer of the house's latest record that states at least one price in numbers, in the record's order. */
export function startingPointsOf(s: FeesSnapshot): readonly StartingPoint[] {
  const out: StartingPoint[] = [{ key: "list", kind: "list", nameHe: "", group: null, priced: 0, wordsOnly: 0, endsMonths: [] }];
  const groups = s.groups;
  if (groups?.state !== "prices") return out;
  groups.entries.forEach((e, i) => {
    const priced = e.prices.filter((p) => p.value).length;
    if (priced === 0) return;
    out.push({ key: `group:${i}`, kind: e.kind, nameHe: e.name_he, group: copyOfGroup(s, e), priced, wordsOnly: e.prices.length - priced, endsMonths: priceEndsOf(e.prices) });
  });
  return out;
}

export const baseOf = (s: Pick<FeesSnapshot, "id" | "snapshot"> & { readonly provider: Pick<FeesSnapshot["provider"], "name_he"> }, point: Pick<StartingPoint, "group">): BrokerBase => ({ houseId: s.id, houseName: s.provider.name_he, group: point.group });

// ---------------------------------------------------------------- a group's figures, as sourced values

/** The lines of a group's prices that state numbers, by fee. */
export function groupValues(g: GroupCopy | null | undefined): Partial<Record<GroupFee, { readonly price: GroupPrice; readonly value: GroupPriceValue }>> {
  const out: Partial<Record<GroupFee, { readonly price: GroupPrice; readonly value: GroupPriceValue }>> = {};
  for (const price of g?.prices ?? []) if (price.value) out[price.fee] = { price, value: price.value };
  return out;
}

export type FigurePart = "rate" | "discount" | "floor" | "flat" | "flat_up_to" | "per_share" | "min" | "max" | "exempt" | "for_months";

/** One number of a group price as a sourced value: the group's own document is its source, a company's figure (institution strength)
 * shown only beside that house, so its own (D31: plain sourced, no caution). */
/** A cited place's page and the words its web page opens at, when the record has them (`sourceHref` reads both). */
const placeOf = (s: { readonly page?: number | undefined; readonly fragment?: unknown }) => ({ ...(s.page !== undefined && s.page !== 0 && !Number.isNaN(s.page) ? { page: s.page } : {}), ...(s.fragment ? { fragment: s.fragment } : {}) });

export function groupFigure(g: GroupCopy, houseName: string, price: GroupPrice, part: FigurePart): SiteValue | null {
  const v = price.value;
  if (!v) return null;
  const trade = price.fee.startsWith("trade");
  const usd = v.currency === "USD";
  let value: number | undefined;
  let unit: ValueObject["unit"] = "pct";
  switch (part) {
    case "rate": value = v.rate_pct; unit = trade ? "pct_of_trade" : "pct_of_balance_per_period"; break;
    case "discount": value = v.discount_pct; unit = "pct"; break;
    case "floor": value = v.not_below_pct; unit = "pct_of_trade"; break;
    case "flat": value = v.flat; unit = usd ? "usd_per_trade" : "nis_per_trade"; break;
    case "flat_up_to": value = v.flat_up_to; unit = usd ? "usd" : "nis"; break;
    case "per_share": value = v.per_share_cents === undefined ? undefined : unitsOfCents(v.per_share_cents); unit = "usd_per_share"; break;
    case "min": value = v.min; unit = trade ? (usd ? "usd_per_trade" : "nis_per_trade") : "nis"; break;
    case "max": value = v.max; unit = trade ? (usd ? "usd_per_trade" : "nis_per_trade") : "nis"; break;
    case "exempt": value = v.exempt ? 0 : undefined; unit = trade ? "pct_of_trade" : "pct_of_balance_per_period"; break;
    case "for_months": value = v.for_months; unit = "months"; break;
    default:
      assertNever(part);
  }
  if (value === undefined) return null;
  return {
    value,
    unit,
    // the price's own place in the document (its PDF page, the words its web page opens at), for the figure's source link
    source: { url: price.source.url, title: price.source.title, publisher: houseName, strength: "institution", ...placeOf(price.source) },
    own: houseName,
    checked: g.snapshot,
    effective_from: null,
    effective_to: null,
    update_rule: "provider-set",
    state: "sourced",
    about: `${g.name}: ${price.price_he}`,
  };
}

const PARTS: readonly FigurePart[] = ["rate", "discount", "floor", "flat", "flat_up_to", "per_share", "min", "max", "exempt", "for_months"];
/** Every number of the group's priced lines the run reads (those whose words name fund units) as a sourced value, for a computed figure's list of inputs (D7). */
export function groupInputs(b: Pick<CustomBroker, "base">): Record<string, SiteValue> {
  const g = b.base?.group;
  if (!b.base || !g) return {};
  const out: Record<string, SiteValue> = {};
  for (const { price } of Object.values(groupValues(g))) for (const part of price.names_fund || g.adopted?.includes(price.fee) === true ? PARTS : []) {
    const fig = groupFigure(g, b.base.houseName, price, part);
    if (fig) out[`${g.name}: ${price.fee} ${part}`] = fig;
  }
  return out;
}

// ---------------------------------------------------------------- the layers

const MONTHS = { month: 1, quarter: 3, year: 12 } as const;
const without = <T extends object, K extends keyof T>(o: T, ...keys: readonly K[]): Omit<T, K> => {
  const copy = { ...o };
  for (const k of keys) delete copy[k];
  return copy;
};

/** Thrown inside a layer that needs what the run lacks; `layeredTariff` hands it to the workbench as the provider's reason. */
class Unusable {
  readonly out: LayeredUnusable;
  constructor(out: LayeredUnusable) {
    this.out = out;
  }
}

/** An amount of a group price in shekels: shekels as they are, dollars at the run's rate (a run without one cannot price it). */
function inShekels(amount: number, currency: GroupPriceValue["currency"], run: LayeredRun): number {
  if (currency !== "USD") return amount;
  const rate = run.fx?.USD;
  if (typeof rate !== "number" || !(rate > 0)) throw new Unusable({ unusable: "needs-fx-rate", detail: "a group price in dollars: no dollar exchange rate in the run" });
  return amount * rate;
}

/**
 * The currency a group's sums set in `currency` (shekels where none) are kept in, and each sum in it (F-12): a sum in the fund's own currency
 * stays in it and is charged at its rate at each trade; a sum in shekels stays in shekels; a sum in another currency is shekels at the run's rate
 * for it. The line's own sums keep theirs (`Commission.sumIn`), so a line may hold sums in two currencies, each read at its own rate.
 */
function taking(currency: GroupPriceValue["currency"], run: LayeredRun): { readonly in: "nis" | "instrument"; readonly sum: (amount: number) => number } {
  if (run.currency && (currency ?? "ILS") === run.currency.code) return { in: "instrument", sum: (a) => a };
  return { in: "nis", sum: (a) => inShekels(a, currency, run) };
}

/** What a commission's own rate shape is made of: a stated rate (a percent, a price per share) replaces all of it and keeps the bounds. */
const RATE_SHAPE = ["flatUpTo", "perShare", "perShareAbove", "perCurrencyUnit"] as const;

/**
 * A group's price over a trade commission: replaces what the price states, keeps what it does not (silence is not zero). A stated rate replaces
 * the commission's whole rate shape (a flat price, a price per share), keeping its minimum and maximum unless the price states its own
 * .
 */
export function groupTrade(list: Commission | undefined, v: GroupPriceValue, run: LayeredRun): Commission {
  if (v.exempt) return { rate: 0 };
  // a price that states a sum sets it in its own currency beside the line's sums (`taking`)
  const states = v.flat !== undefined || v.per_share_cents !== undefined || v.min !== undefined || v.max !== undefined;
  const c = list;
  const { in: cur, sum } = states ? taking(v.currency, run) : { in: "nis" as const, sum: (a: number) => a };
  const stated: readonly CommissionSum[] = [...(v.min !== undefined ? (["min"] as const) : []), ...(v.max !== undefined ? (["max"] as const) : [])];
  const bounds = (): Pick<Commission, "min" | "max"> => ({ ...(v.min !== undefined ? { min: sum(v.min) } : {}), ...(v.max !== undefined ? { max: sum(v.max) } : {}) });
  if (v.flat !== undefined) {
    const amount = sum(v.flat);
    const upTo = v.flat_up_to === undefined ? Infinity : sum(v.flat_up_to);
    const flat = { ...(c ?? { rate: 0 }), flatUpTo: { amount, upTo } };
    // the line's own minimum stays in its currency; where it has none the flat price is the minimum, in the price's currency
    return c?.min !== undefined ? withSumsIn(flat, cur, "flatUpTo") : withSumsIn({ ...flat, min: amount }, cur, "flatUpTo", "min");
  }
  if (v.per_share_cents !== undefined) {
    if ((run.sharePrice === undefined || run.sharePrice === 0 || Number.isNaN(run.sharePrice))) throw new Unusable({ unusable: "needs-share-price", detail: "a group price per share: the fund record has no share_price" });
    return withSumsIn({ ...without(c ?? { rate: 0 }, ...RATE_SHAPE), rate: 0, perShare: sum(unitsOfCents(v.per_share_cents)), ...bounds() }, cur, "perShare", ...stated);
  }
  const base = without(c ?? { rate: 0 }, ...RATE_SHAPE);
  if (v.discount_pct !== undefined) {
    const keep = 1 - fractionOf(v.discount_pct);
    const rate = (c?.rate ?? 0) * keep;
    // a discount is off the whole price of the house for the fee, whatever shape it has; each sum keeps its currency
    return {
      ...base,
      rate: v.not_below_pct !== undefined ? Math.max(rate, fractionOf(v.not_below_pct)) : rate,
      ...(c?.flatUpTo ? { flatUpTo: { amount: c.flatUpTo.amount * keep, upTo: c.flatUpTo.upTo } } : {}),
      ...(c?.perShare ? { perShare: c.perShare * keep } : {}),
      ...(c?.perShareAbove ? { perShareAbove: { shares: c.perShareAbove.shares, perShare: c.perShareAbove.perShare * keep } } : {}),
      ...(c?.perCurrencyUnit ? { perCurrencyUnit: c.perCurrencyUnit * keep } : {}),
    };
  }
  return withSumsIn({ ...base, rate: v.rate_pct === undefined ? 0 : fractionOf(v.rate_pct), ...bounds() }, cur, ...stated);
}

/** A group's price over a custody line. A bound printed for a charging period of the list is carried per month into the group's period (F-14). */
export function groupCustody(c: Custody | undefined, v: GroupPriceValue, run: LayeredRun): Custody | undefined {
  if (v.exempt) return { rate: 0, everyMonths: c?.everyMonths ?? 3 };
  if (v.discount_pct !== undefined) return c ? { ...c, rate: c.rate * (1 - fractionOf(v.discount_pct)) } : undefined;
  const every = v.per ? (v.per === "trade" ? (c?.everyMonths ?? 3) : MONTHS[v.per]) : (c?.everyMonths ?? 3);
  const perMonth = (b: number | undefined): number | undefined => (b === undefined || !c ? undefined : (b / c.everyMonths) * every);
  const min = v.min !== undefined ? inShekels(v.min, v.currency, run) : perMonth(c?.min);
  const max = v.max !== undefined ? inShekels(v.max, v.currency, run) : perMonth(c?.max);
  return { rate: v.rate_pct === undefined ? 0 : fractionOf(v.rate_pct), everyMonths: every, ...(min !== undefined ? { min } : {}), ...(max !== undefined ? { max } : {}) };
}

// ---------------------------------------------------------------- which of a group's prices the run reads

/** One price of the group the run applies: the fee it is for, its numbers, which side it covers and the month it ends (Infinity: it does not). */
interface Part {
  /** `account`: the group's own current-account price (F-102), exempt. */
  readonly fee: "trade" | "custody" | "account";
  readonly value: GroupPriceValue;
  /** `buy` or `sell` where the words name only that side. */
  readonly side: GroupPriceValue["side"];
  readonly end: number;
}

/**
 * The group's prices the run reads on this kind of holding. A price is read only if its own words name fund units (`names_fund`, D42 and "no price
 * from analogy": a price for shares and bonds is not a price for a fund) or the person adopted it (`GroupCopy.adopted`); the panel shows the others'
 * words beside the list price, with a way to use one. A house whose price list has no line for the kind of holding has none for a group's price
 * to replace. Each price ends at its own `for_months`, and the person's stay in the group (`stayMonths`) ends them all no later.
 */
export function partsOf(g: GroupCopy | null | undefined, list: SecuritiesTariff, run: LayeredRun, stayMonths: number | null): readonly Part[] {
  const values = groupValues(g);
  const side = run.instrumentClass === "foreign_securities" ? "abroad" : "israel";
  const out: Part[] = [];
  const adopted = g?.adopted ?? [];
  const add = (fee: Part["fee"], at: (typeof values)[GroupFee]): void => {
    if (!at || !(at.price.names_fund || adopted.includes(at.price.fee))) return;
    out.push({ fee, value: at.value, side: at.value.side, end: Math.min(at.value.for_months ?? Infinity, stayMonths ?? Infinity) });
  };
  if (list.buy || list.sell) add("trade", values[`trade_${side}`]);
  if (list.custody) add("custody", values[`custody_${side}`]);
  // F-102: only where the row counts the bank's current account (the list carries its minimum), for its own end and the stay
  if (list.currentAccount !== undefined && g?.currentAccount) {
    const months = g.currentAccount.exemptMonths;
    out.push({ fee: "account", value: { exempt: true, for_months: months }, side: undefined, end: Math.min(months, stayMonths ?? Infinity) });
  }
  return out;
}

/** The tariff with the group's prices on the lines they name; a fee the group says nothing about stays the list's. */
export function applyParts(list: SecuritiesTariff, parts: readonly Part[], run: LayeredRun): SecuritiesTariff {
  return parts.reduce<SecuritiesTariff>((out, part) => {
    if (part.fee === "account") return { ...out, currentAccount: 0 };
    if (part.fee === "trade")
      return {
        ...out,
        // a price that names a purchase alone or a sale alone leaves the other side the list's price
        ...(part.side !== "sell" ? { buy: groupTrade(list.buy, part.value, run) } : {}),
        ...(part.side !== "buy" ? { sell: groupTrade(list.sell, part.value, run) } : {}),
        // the list's standing-order line stays; a monthly purchase pays the lower of it and the group's regular price
        ...(part.side !== "sell" && list.buyStanding ? { cheaperOfStandingTrade: true } : {}),
      };
    const c = groupCustody(list.custody, part.value, run);
    return c ? { ...out, custody: c } : out;
  }, { ...list });
}

// ---------------------------------------------------------------- the person's own values

/** The numbers the person typed in an account built on a house: the draft's own fields, null meaning "as the base". */
type Own = Pick<CustomBroker, "tradePct" | "tradeMin" | "custodyPct" | "custodyMin" | "fxPct" | "monthlyFee">;

/**
 * The person's own values over a tariff: each fee type they typed replaces that part of the line; one they left empty is the base's. `list` is the
 * house's own tariff: a custody rate the person typed keeps the list's minimum and maximum, in the period of the tariff it is laid over, unless they
 * typed a minimum of their own. The list's standing-order line (and its conversion line) stays under a regular price they typed; a monthly purchase
 * pays the lower of the two.
 */
export function applyOwn(base: SecuritiesTariff, own: Own, list: SecuritiesTariff = base): SecuritiesTariff {
  const pct = percentValue(own.tradePct);
  const min = numberOf(own.tradeMin);
  const line = (c: Commission | undefined): Commission => {
    const was: Commission = { ...(c ?? { rate: 0 }) };
    // a rate of one's own replaces a flat price, and the minimum that came with it
    const rated: Commission = pct === null ? was : { ...without(was, ...RATE_SHAPE), rate: fractionOf(pct) };
    const next: Commission = pct !== null && was.flatUpTo !== undefined && min === null ? without(rated, "min") : rated;
    // a minimum typed in shekels stays in shekels beside the line's other sums, each in its own currency (`Commission.sumIn`)
    return min !== null ? withSumsIn({ ...next, min }, "nis", "min") : next;
  };
  const trade: Partial<SecuritiesTariff> = pct !== null || min !== null ? { buy: line(base.buy), sell: line(base.sell), ...(base.buyStanding ? { cheaperOfStandingTrade: true } : {}) } : {};
  const cPct = percentValue(own.custodyPct);
  const cMin = numberOf(own.custodyMin);
  const custody = (): Custody => {
    const every = base.custody?.everyMonths ?? list.custody?.everyMonths ?? 1;
    // the list's bound is printed for the list's period; per month it is the same in every period (F-14)
    const fromList = (b: number | undefined): number | undefined => (b === undefined || !list.custody ? undefined : (b / list.custody.everyMonths) * every);
    const keptMin = base.custody?.min ?? fromList(list.custody?.min);
    const keptMax = base.custody?.max ?? fromList(list.custody?.max);
    // typed as a percent a year and shekels a month: a period of `every` months is `every / 12` of the year and `every` months (F-14)
    const ownMin = cMin !== null ? cMin * every : undefined;
    return {
      rate: cPct !== null ? yearlyOver(perYear(fractionOf(cPct)), every) : (base.custody?.rate ?? 0),
      everyMonths: every,
      ...(keptMin !== undefined ? { min: ownMin ?? keptMin } : {}),
      ...(keptMax !== undefined ? { max: keptMax } : {}),
      ...(keptMin === undefined && ownMin !== undefined ? { min: ownMin } : {}),
    };
  };
  const fx = percentValue(own.fxPct);
  const monthly = numberOf(own.monthlyFee);
  return {
    ...base,
    ...trade,
    ...(cPct !== null || cMin !== null ? { custody: custody() } : {}),
    // a rate of one's own replaces the conversion's rate and a price per unit of currency, and keeps its bounds and its steps by size (a flat
    // price for a small conversion among them): the typed rate prices what the steps leave to the line, so it never makes a small conversion
    // dearer than the list (F-13)
    ...(fx !== null ? { fx: base.fx === undefined ? fractionOf(fx) : conversionWithRate(base.fx, fractionOf(fx)) } : {}),
    ...(fx !== null && base.fxStanding !== undefined ? { cheaperOfStandingFx: true } : {}),
    // F-101 (1): the typed rate is laid over each side's own line, so a sale the list prices on a line of its own (F-13) keeps that line's
    // bounds and steps (Interactive Brokers' spot order, its USD 2 minimum) at the typed rate
    ...(fx !== null && base.fxSale ? { fxSale: { ...base.fxSale, fx: conversionWithRate(base.fxSale.fx, fractionOf(fx)) } } : {}),
    ...(monthly !== null ? { monthlyFee: monthly } : {}),
  };
}

// ---------------------------------------------------------------- the sequence of tariffs

/** The lines the entered tariff names: everything the layers built (the provider's own `currency` stays the run's). */
function enteredOf(t: SecuritiesTariff): Omit<EnteredTariff, "until"> {
  return {
    ...(t.buy ? { buy: t.buy } : {}),
    ...(t.buyStanding ? { buyStanding: t.buyStanding } : {}),
    ...(t.sell ? { sell: t.sell } : {}),
    ...(t.redeem ? { redeem: t.redeem } : {}),
    ...(t.custody ? { custody: t.custody } : {}),
    ...(t.fx !== undefined ? { fx: t.fx } : {}),
    ...(t.fxStanding !== undefined ? { fxStanding: t.fxStanding } : {}),
    ...(t.fxSpread !== undefined ? { fxSpread: t.fxSpread } : {}),
    ...(t.fxSale !== undefined ? { fxSale: t.fxSale } : {}),
    ...(t.monthlyFee !== undefined ? { monthlyFee: t.monthlyFee } : {}),
    ...(t.currentAccount !== undefined ? { currentAccount: t.currentAccount } : {}),
    ...(t.cheaperOfStandingTrade === true ? { cheaperOfStandingTrade: true } : {}),
    ...(t.cheaperOfStandingFx === true ? { cheaperOfStandingFx: true } : {}),
  };
}

export const untilMonthsOf = (b: Pick<CustomBroker, "untilYears">): number | null => (b.untilYears === null || b.untilYears === undefined ? null : Math.max(0, Math.round(b.untilYears * 12)));

/**
 * The tariff of an account built on a house (F-101), from the house's own list tariff for the fund and channel: the list, the group's prices
 * that name the holding, the person's. Each group price holds to its own end (`for_months`) and to the person's stay in the group (`untilYears`),
 * whichever is first; every month after the last of those ends is the list with the person's values. The person's own values hold for the whole plan.
 * The result is a sequence of tariffs, one for each stretch between two ends.
 */
export function layeredTariff(b: Pick<CustomBroker, "base" | "untilYears" | "tradePct" | "tradeMin" | "custodyPct" | "custodyMin" | "fxPct" | "monthlyFee">, list: SecuritiesTariff, run: LayeredRun): EnteredTariff | LayeredUnusable {
  try {
    const parts = partsOf(b.base?.group ?? null, list, run, untilMonthsOf(b));
    const ends = [...new Set(parts.map((p) => p.end).filter(Number.isFinite))].toSorted((a, c) => a - c);
    // the stretch that ends at `ends[k]` holds the prices that have not ended by then; the last stretch, the ones that never end
    const at = (k: number): EnteredTariff => {
      const held = parts.filter((p) => p.end >= (ends[k] ?? Infinity));
      const out = enteredOf(applyOwn(applyParts(list, held, run), b, list));
      // F-102: the group's own current-account price keeps where its annex prints it, for the row's sources
      const source = held.some((p) => p.fee === "account") ? b.base?.group?.currentAccount?.source : undefined;
      return source ? { ...out, currentAccountSource: source } : out;
    };
    let sequence: EnteredTariff = at(ends.length);
    for (let k = ends.length - 1; k >= 0; k--) sequence = { ...at(k), until: { months: defined(ends[k], "ends[k] is there"), then: sequence } };
    return sequence;
  } catch (e) {
    if (e instanceof Unusable) return e.out;
    throw e;
  }
}

/** The builder `ProviderInput.layered` takes, for one account: how the move tests price a typed account before its move (deal-account/move-fixtures.ts). */
export const layeredOf = (b: CustomBroker) => (list: SecuritiesTariff, run: LayeredRun): EnteredTariff | LayeredUnusable => layeredTariff(b, list, run);
