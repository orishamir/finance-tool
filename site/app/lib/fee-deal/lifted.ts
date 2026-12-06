// What the fee page lifts (by a grip, or from a thing's own surface), where each can be dropped, and what a drop does (method §10.6, F-114): a
// table's column, a ladder's step, a grid's row or column, a cell, a table's part row, a part of any price of the open case, a thing of the
// band's head, and a fee's card. Dropped on a place, a thing moves there (a column or a row among its own, a part onto the same price of
// another case or another fee, the price of its side starting the same month, a case into a grid's empty place), or swaps (two things of a
// head, two cases of a grid); a part of the purchase's first price dropped on a head (a grid's row or column, the fee's condition) goes into
// every case of it; a grid's case alone in its row or its column, dropped on another head of that side, moves its row or column there; a
// part cell takes no other cell. Dropped in the bin, it is taken away. Each drop is one of the pure edits
// (edits/arrange.ts, edits/cells.ts, edits/case.ts) and says, where it took something the person gave, what it did, for the undo line.
// Pure.
import { parseJson } from "@finance-tool/schema";
import { assertNever } from "@finance-tool/schema";
import { feeDeal as copy } from "../../copy";
import { fmt } from "../format";
import { hasCases, sameContent, type Fee, type FeeDeal, type When } from "./model";
import { valueKey, WHOLE } from "./layout";
import { isPartRow, type PartRow } from "./part-rows";
import { moveCase, moveValue, orderFees, removeColumn, removeStep, removeValue, swapThings } from "./edits/arrange";
import { cellHolds, cellMovesTo, clearCells, currencyClash, FIRST as FIRST_PRICE, isFirst, priceView, type CurrencyClash, type PriceAt, type SumsIn, moveCell, moveCellTo, moveNoteTo, noteToCases, partToCases, pricesOf, viewOf, withPrices, withView, withoutCell, withoutNote, type CellRow } from "./edits/cells";
import type { Note } from "./core";
import { removeCase, setWhen } from "./edits/case";
import { updateFee } from "./edits/deal";

/** A thing lifted, with the words it is named by (`name`) where its undo line names it. */
export type Lifted =
  | { readonly k: "col"; readonly fee: string; readonly case: string }
  | { readonly k: "step"; readonly fee: string; readonly t: number; readonly step: number; readonly name: string }
  | { readonly k: "value"; readonly fee: string; readonly t: number; readonly key: string; readonly name: string }
  | { readonly k: "cell"; readonly fee: string; readonly cases: readonly string[]; readonly row: CellRow; readonly along: number }
  | { readonly k: "row"; readonly fee: string; readonly row: PartRow }
  /**
   * A part of one price of the open case (`price`: its side, and the month it starts): its row's content, or one note alone (`note`), which
   * leaves the price's other notes.
   */
  | { readonly k: "part"; readonly fee: string; readonly case: string | null; readonly price: PriceAt; readonly row: PartRow; readonly note?: Note }
  /** A thing of the band's head, by its place, with its words (so the chip a swap moves is not taken for the one now in its place). */
  | { readonly k: "thing"; readonly fee: string; readonly t: number; readonly name?: string }
  | { readonly k: "fee"; readonly fee: string; readonly group: string };

/** A place a lifted thing may be dropped on. */
export type LiftTarget =
  /** A case's head, the open case, or a fee whose price changes by nothing (`case` null). */
  | { readonly k: "case"; readonly fee: string; readonly case: string | null }
  /** A cell: its cases, its part row (or the whole case), and the thing it spans along. */
  | { readonly k: "cell"; readonly fee: string; readonly cases: readonly string[]; readonly row: CellRow; readonly along: number }
  /** A table's column head, by its case. */
  | { readonly k: "col"; readonly fee: string; readonly case: string }
  /** A grid's row or column head, by its value of thing `t`. */
  | { readonly k: "value"; readonly fee: string; readonly t: number; readonly key: string }
  /**
   * A grid's place no case holds: the value of thing `t` it is at, and of the grid's other thing the value of case `row`'s, or `other`
   * where it is given (a row or a column no case holds, whose value no case names).
   */
  | { readonly k: "place"; readonly fee: string; readonly row: string; readonly t: number; readonly when: When; readonly other?: When }
  /** A thing of a fee's band head. */
  | { readonly k: "thing"; readonly fee: string; readonly t: number }
  /** A fee's card, by its group. */
  | { readonly k: "fee"; readonly fee: string; readonly group: string }
  /**
   * The cases of a head, a part applied to every one of them: a grid's row or column head, or the fee's condition head (every case). With
   * the thing they stand along (`along`, the span their cell joins) and the words each is told apart by among them (`names`, for the undo
   * line).
   */
  | { readonly k: "cases"; readonly fee: string; readonly cases: readonly string[]; readonly along: number; readonly names: Readonly<Record<string, string>> };

const PREFIX = "lift:";
/** A lifted thing as the carried item's id. */
export const liftId = (l: Lifted): string => `${PREFIX}${JSON.stringify(l)}`;
/** The lifted thing a carried item names; null for anything else (a toolbox card). */
export function liftedOf(item: string): Lifted | null {
  if (!item.startsWith(PREFIX)) return null;
  const v = parseJson(item.slice(PREFIX.length));
  return v.ok ? (v.value as Lifted) : null;
}

/** The result of a drop: the deal after it, and, where it took something the person gave, the fee it changed and the undo line's words. */
export interface LiftResult {
  readonly deal: FeeDeal;
  readonly kept?: { readonly feeId: string; readonly words: string };
}

const feeOf = (deal: FeeDeal, id: string) => deal.fees.find((f) => f.id === id);

/** The fee a drop changes, as the result of one fee's edit; null where it changed nothing. */
function oneFee(deal: FeeDeal, fee: Fee, next: Fee, words?: string): LiftResult | null {
  if (next === fee || sameContent(next, fee)) return null;
  return { deal: updateFee(deal, fee.id, () => next), ...(words ? { kept: { feeId: fee.id, words } } : {}) };
}

/** The fees in the order the page shows them (`shown`), with `id` moved to stand before `before` in its group. */
function reordered(shown: readonly string[], id: string, before: string): readonly string[] {
  const rest = shown.filter((x) => x !== id);
  const at = rest.indexOf(before);
  const from = shown.indexOf(id), to = shown.indexOf(before);
  // dropped on a card after its own place, it goes after that card
  rest.splice(at + (from < to ? 1 : 0), 0, id);
  return rest;
}

/**
 * What dropping `l` on `on` does to the deal (`copy`: the modifier key was held, so a part stays where it was too), with `shown` the fees'
 * ids in the order the page shows them; null where the place does not take it (`liftTakes`).
 */
export function liftDrop(deal: FeeDeal, l: Lifted, on: LiftTarget, opts: { readonly copy?: boolean; readonly shown?: readonly string[] } = {}): LiftResult | null {
  const fee = feeOf(deal, l.fee);
  if (!fee) return null;
  switch (l.k) {
    case "col": {
      if (on.fee !== l.fee || !hasCases(fee)) return null;
      // onto a column with no case (a value no case names): the column's value moves there
      const c = fee.cases.find((x) => x.id === l.case);
      if (on.k === "value" && c && on.t === 0 && fee.by.length === 1) return oneFee(deal, fee, moveValue(fee, 0, valueKey(c.when[0]!), on.key));
      if (on.k !== "col" || on.case === l.case) return null;
      return oneFee(deal, fee, moveCase(fee, l.case, on.case));
    }
    case "value":
      if (on.k !== "value" || on.fee !== l.fee || on.t !== l.t || on.key === l.key || !hasCases(fee)) return null;
      return oneFee(deal, fee, moveValue(fee, l.t, l.key, on.key));
    case "cell": {
      if (!hasCases(fee)) return null;
      const whole = l.row === WHOLE && l.cases.length === 1 && on.fee === l.fee;
      // a grid's case onto another's cell: the two swap places, each taking the other's row and column
      if (whole && on.k === "cell" && on.row === WHOLE && on.cases.length === 1) return on.cases[0] === l.cases[0] ? null : oneFee(deal, fee, swapPlaces(fee, l.cases[0]!, on.cases[0]!), copy.cases.lifted.swappedCases);
      // a part cell takes no other cell: a neighbour takes its price only by a stretch over a place left empty (reach.ts)
      if (on.k === "cell") return null;
      // a whole case into a grid's place no case holds: it takes the place's row and its column, so it stands there alone
      if (whole && on.k === "place") return oneFee(deal, fee, intoPlace(fee, l.cases[0]!, on), copy.cases.lifted.movedCase);
      // a case alone on its value of a side, onto another head of that side: its row or column moves there, as the head's own grip moves it
      if (whole && on.k === "value") return oneFee(deal, fee, aloneMoved(fee, l.cases[0]!, on.t, on.key));
      if (l.row !== WHOLE && isPartRow(l.row) && on.k === "cases") return headDrop(deal, fee, l.cases, l.row, on, !!opts.copy);
      if (l.row !== WHOLE && isPartRow(l.row)) return partDrop(deal, fee, l.cases[0]!, l.row, on, !!opts.copy, l.cases.slice(1));
      return null;
    }
    case "part":
      // a head's cases take the purchase's first price's parts alone: it is the price their cells and their parts said once stand on
      if (on.k === "cases") return !isFirst(l.price) ? null : l.note ? noteHeadDrop(deal, fee, l.case, l.note, on, !!opts.copy) : headDrop(deal, fee, [l.case], l.row, on, !!opts.copy);
      return l.note ? noteDrop(deal, fee, l.case, l.note, on, !!opts.copy, l.price) : partDrop(deal, fee, l.case, l.row, on, !!opts.copy, [], l.price);
    case "thing":
      if (on.k !== "thing" || on.fee !== l.fee || on.t === l.t) return null;
      return oneFee(deal, fee, swapThings(fee, l.t, on.t));
    case "fee": {
      if (on.k !== "fee" || on.fee === l.fee || on.group !== l.group || !opts.shown) return null;
      const next = orderFees(deal, reordered(opts.shown, l.fee, on.fee));
      return next === deal ? null : { deal: next };
    }
    // a ladder's step and a part row in every case are only taken away, never dropped anywhere
    case "step":
    case "row":
      return null;
    default:
      return assertNever(l);
  }
}

/**
 * A fee whose case `id` stands at a grid's place no case holds (`on`): its value of the place's thing is the place's, and of the other
 * of the grid's two things the place's `other`, else the row's (the case `on.row`'s). Left as it is where the case, or the row's case
 * that gives the other value, is gone.
 */
function intoPlace(fee: Fee, id: string, on: Extract<LiftTarget, { readonly k: "place" }>): Fee {
  const other = on.other ?? caseIn(fee, on.row)?.when[1 - on.t];
  if (other === undefined || !caseIn(fee, id)) return fee;
  return [0, 1].reduce((x, j) => setWhen(x, id, j, j === on.t ? on.when : other), fee);
}

/**
 * A fee whose cases `a` and `b` swap places in its grid: each takes the other's values of the grid's two things (its first down the side,
 * its second across), so each stands where the other stood, over the same places; their prices and any third thing's value stay theirs.
 * Left as it is where either is gone.
 */
function swapPlaces(fee: Fee, a: string, b: string): Fee {
  const ca = caseIn(fee, a), cb = caseIn(fee, b);
  if (!hasCases(fee) || !ca || !cb) return fee;
  return [0, 1].reduce<Fee>((x, j) => (fee.by[j] ? setWhen(setWhen(x, a, j, cb.when[j]!), b, j, ca.when[j]!) : x), fee);
}

/**
 * A fee whose case `id`, the only case on its value of thing `t`, has that value moved to where value `at` stands (`moveValue`): its row or
 * column moved. Left as it is where another case shares the value, where it is any value, or where the value is `at` already.
 */
function aloneMoved(fee: Fee, id: string, t: number, at: string): Fee {
  const c = caseIn(fee, id);
  if (!hasCases(fee) || !c || c.when[t] === undefined) return fee;
  const key = valueKey(c.when[t]);
  if (key === at || fee.cases.some((o) => o.id !== id && valueKey(o.when[t]!) === key)) return fee;
  return moveValue(fee, t, key, at);
}

const caseIn = (fee: Fee, id: string) => (hasCases(fee) ? fee.cases.find((c) => c.id === id) : undefined);

/**
 * A part row of price `at` dropped on another case of its fee (it moves there) or on another fee's case or line (it moves there, where that
 * fee takes it): onto the same price of the case it lands on, its side's price starting the same month, and nowhere where that case has no
 * such price. A line over several cases (`from` and `also`) leaves every one of them unless copied, so the part stands only where it was
 * dropped: on one of its own cases, it stays there alone (copied, nothing changes).
 */
function partDrop(deal: FeeDeal, fee: Fee, from: string | null, row: PartRow, on: LiftTarget, keep: boolean, also: readonly string[] = [], at: PriceAt = FIRST_PRICE): LiftResult | null {
  if (on.k !== "case" && on.k !== "cell") return null;
  const to = on.k === "case" ? on.case : on.cases[0]!;
  if (on.fee === fee.id) {
    if (!hasCases(fee) || from === null || to === null) return null;
    if (to === from) return keep ? null : oneFee(deal, fee, partOut(fee, also, row));
    // the case it lands on had that row's part: kept for the undo, which says what was replaced
    // a case the line already covered held this very part: nothing the person gave there is replaced
    const target = priceView(caseIn(fee, to)!, at);
    const had = !!target && cellHolds(target, row) && !also.includes(to);
    const moved = moveCell(fee, from, to, row, keep, at);
    return oneFee(deal, fee, keep ? moved : partOut(moved, also.filter((id) => id !== to), row), had ? copy.cases.lifted.replaced.replace("{what}", copy.cases.rowHeads[row] ?? "") : undefined);
  }
  const other = feeOf(deal, on.fee);
  if (!other) return null;
  const moved = moveCellTo(fee, from, other, to, row, keep, at);
  if (!moved) return null;
  const left = keep ? moved.from : partOut(moved.from, also, row);
  return { deal: updateFee(updateFee(deal, fee.id, () => left), other.id, () => moved.to) };
}

/**
 * One note of price `at` dropped on another case, of its fee or another: added to the notes of that case's same price, taken from its own
 * case unless copied (`moveNoteTo`).
 */
function noteDrop(deal: FeeDeal, fee: Fee, from: string | null, note: Note, on: LiftTarget, keep: boolean, at: PriceAt): LiftResult | null {
  if (on.k !== "case" && on.k !== "cell") return null;
  const to = on.k === "case" ? on.case : on.cases[0]!;
  const other = feeOf(deal, on.fee);
  if (!other) return null;
  const moved = moveNoteTo(fee, from, other, to, note, keep, at);
  if (!moved) return null;
  return { deal: other.id === fee.id ? updateFee(deal, fee.id, () => moved.to) : updateFee(updateFee(deal, fee.id, () => moved.from), other.id, () => moved.to) };
}

/** The cases of `from` a part leaves where it is moved onto a head (`copy`: none): those the head does not cover, where it is the same fee. */
const leaves = (from: readonly (string | null)[], same: boolean, on: Extract<LiftTarget, { readonly k: "cases" }>, copy: boolean): readonly (string | null)[] =>
  copy ? [] : from.filter((id) => !(same && id !== null && on.cases.includes(id)));

/** Fee `fee` without part row `row` in cases `ids` (a null id: the fee's own price, where it changes by nothing). */
function partOut(fee: Fee, ids: readonly (string | null)[], row: PartRow): Fee {
  if (hasCases(fee)) return clearCells(fee, ids.filter((id): id is string => id !== null), row);
  const x = pricesOf(fee, null);
  return ids.includes(null) && x && cellHolds(x, row) ? withPrices(fee, null, withoutCell(x, row)) : fee;
}

/** Why a sum cannot go onto a price in its currency, in words with no full stop: "המקסימום בשקלים והמינימום כאן בדולרים". */
export function clashWords(c: CurrencyClash): string {
  const w = copy.cases.lifted.currency;
  const inWords = (x: SumsIn) => (x.inTrade ? w.sumIn.trade! : w.sumIn[x.currency]!);
  const sub = (t: string) => t.replace("{moved}", w.sumOf[c.moved] ?? "").replace("{from}", inWords(c.from)).replace("{other}", w.sumOf[c.other] ?? "").replace("{here}", inWords(c.here));
  return sub(c.other === c.moved ? w.shekelsOnly : w.clash);
}

/** Why each of cases `ids` of fee `to` cannot take part row `row` of prices `src` in its currency, by case; a case that can, or cannot for another reason, is not named. */
function clashesIn(to: Fee, src: Parameters<typeof currencyClash>[1], row: PartRow, ids: readonly string[]): ReadonlyMap<string, CurrencyClash> {
  const out = new Map<string, CurrencyClash>();
  for (const id of ids) {
    const c = caseIn(to, id);
    const clash = c && currencyClash(to.kind, src, c, row);
    if (clash) out.set(id, clash);
  }
  return out;
}

/**
 * A part row (of the open case, or a cell over cases `from`) dropped on a head: every case the head covers takes it (`partToCases`),
 * replacing what it held there; the source keeps it where the head covers it, else it leaves the cases it stood in unless copied, as a part
 * dropped on another case does. A case that cannot take its sums in their currency (`currencyClash`) is left as it is and named, with why.
 * The undo line names the cases whose own part was replaced and those left out; a drop onto another fee's head keeps one only where it
 * leaves the source as it was (the undo puts back one fee), so one that leaves a case out keeps the part where it was too, for its line.
 */
function headDrop(deal: FeeDeal, fee: Fee, from: readonly (string | null)[], row: PartRow, on: Extract<LiftTarget, { readonly k: "cases" }>, keepAsked: boolean): LiftResult | null {
  const to = feeOf(deal, on.fee);
  const src = pricesOf(fee, from[0] ?? null);
  if (!to || !hasCases(to) || !src) return null;
  const same = to.id === fee.id;
  const own = same ? (from[0] ?? undefined) : undefined;
  const put = partToCases(to, src, row, on.cases, on.along, own);
  if (put === to) return null;
  const out = clashesIn(to, src, row, on.cases.filter((id) => id !== own));
  const keep = keepAsked || (!same && out.size > 0);
  const replaced = on.cases.filter((id) => {
    if (id === own) return false;
    const was = caseIn(to, id), now = caseIn(put, id);
    return !!was && !!now && cellHolds(was, row) && !sameContent(was.stages, now.stages);
  });
  const w = copy.cases.lifted;
  const said = [
    ...(replaced.length ? [w.replacedIn.replace("{where}", replaced.map((id) => on.names[id] ?? "").join(", ")).replace("{what}", copy.cases.rowHeads[row] ?? "")] : []),
    ...[...out].map(([id, c]) => w.currency.leftOut.replace("{where}", on.names[id] ?? "").replace("{why}", clashWords(c))),
  ];
  const words = said.length ? said.join(" ") : undefined;
  const gone = leaves(from, same, on, keep);
  if (same) return oneFee(deal, fee, partOut(put, gone, row), words);
  const left = partOut(fee, gone, row);
  const next = updateFee(updateFee(deal, fee.id, () => left), to.id, () => put);
  return { deal: next, ...(words && left === fee ? { kept: { feeId: to.id, words } } : {}) };
}

/** One note dropped on a head: added to every case it covers (`noteToCases`), taken from its own case where the head does not cover it, unless copied. */
function noteHeadDrop(deal: FeeDeal, fee: Fee, from: string | null, note: Note, on: Extract<LiftTarget, { readonly k: "cases" }>, keep: boolean): LiftResult | null {
  const to = feeOf(deal, on.fee);
  if (!to || !hasCases(to)) return null;
  const put = noteToCases(to, note, on.cases);
  if (put === to) return null;
  const same = to.id === fee.id;
  const gone = leaves([from], same, on, keep);
  if (same) return oneFee(deal, fee, gone.length ? withoutNote(put, from, note) : put);
  return { deal: updateFee(updateFee(deal, fee.id, () => (gone.length ? withoutNote(fee, from, note) : fee)), to.id, () => put) };
}

/** Whether `on` takes `l` (`liftDrop` would change something). */
export const liftTakes = (deal: FeeDeal, l: Lifted, on: LiftTarget, shown?: readonly string[]): boolean => liftDrop(deal, l, on, { shown: shown ?? deal.fees.map((f) => f.id) }) !== null;

/**
 * Why a part lifted from one fee does not drop on another fee's case: that fee has no such price (no price of its side starting that
 * month, no sale priced apart), or its kind does not take it there; or its sums are in a currency the place does not count them in. Null
 * where it does, or where the place is not another fee's.
 */
export function liftWhy(deal: FeeDeal, l: Lifted, on: LiftTarget): string | null {
  if ((l.k !== "part" && l.k !== "cell") || (on.k !== "case" && on.k !== "cell" && on.k !== "cases")) return null;
  const from = feeOf(deal, l.fee), to = feeOf(deal, on.fee);
  const row = l.row;
  if (!from || !to || !isPartRow(row) || liftTakes(deal, l, on)) return null;
  const fromCase = l.k === "part" ? l.case : l.cases[0]!;
  // a part names its price; a cell stands on the purchase's first
  const at = l.k === "part" ? l.price : FIRST_PRICE;
  // a head takes the purchase's first price's parts alone, and says nothing of another's
  if (on.k === "cases" && !isFirst(at)) return null;
  const targets = on.k === "case" ? [on.case] : on.k === "cell" ? [on.cases[0]!] : on.cases;
  // another fee with no such price: no sale priced apart (whatever the month), or no price of its side starting that month
  if (on.fee !== l.fee && !targets.some((id) => viewOf(to, id, at))) {
    if (at.side === "sell" && !targets.some((id) => viewOf(to, id, { side: "sell", from: null }))) return copy.cases.lifted.noSale;
    if (at.from !== null) return copy.cases.lifted.noPriceFrom.replace("{month}", fmt.period(at.from));
  }
  // its sums in a currency the place does not count them in: of a head, the first case the head covers
  const src = viewOf(from, fromCase, at);
  const clash = src && targets.map((id) => (id === fromCase && from.id === to.id ? null : currencyClash(to.kind, src, viewOf(to, id, at) ?? src, row))).find((c) => c);
  if (clash) return `${clashWords(clash)}.`;
  // another fee whose kind does not take it in any case the head covers
  if (on.fee === l.fee) return null;
  return targets.some((id) => cellMovesTo(from, fromCase, to, id, row, at)) ? null : copy.cases.lifted.notHere;
}

/** Whether the bin takes `l`: it can be taken away (`liftRemove` would change something). */
export const binTakes = (deal: FeeDeal, l: Lifted): boolean => liftRemove(deal, l) !== null;

/**
 * What the bin does with `l`: a column's case, a ladder's step, a grid's row or column, a cell's cases (a grid) or its part (a table), a
 * part row in every case, a part of a price of the open case. Each keeps an undo, with its words; null where nothing can be taken away (the last
 * case, a thing of a head, a fee's card).
 */
export function liftRemove(deal: FeeDeal, l: Lifted): LiftResult | null {
  const fee = feeOf(deal, l.fee);
  if (!fee) return null;
  const w = copy.cases.lifted;
  switch (l.k) {
    case "col":
      return oneFee(deal, fee, removeColumn(fee, l.case), copy.cases.caseRemoved);
    case "step":
      return oneFee(deal, fee, removeStep(fee, l.t, l.step), w.step.replace("{name}", l.name));
    case "value":
      return oneFee(deal, fee, removeValue(fee, l.t, l.key), (l.t === 0 ? w.row : w.column).replace("{name}", l.name));
    case "cell": {
      if (l.row === WHOLE) {
        let next = fee;
        for (const id of l.cases) next = removeCase(next, id);
        return oneFee(deal, fee, next, l.cases.length > 1 ? w.cases : copy.cases.caseRemoved);
      }
      return isPartRow(l.row) ? oneFee(deal, fee, clearCells(fee, l.cases, l.row), w.part[l.row]) : null;
    }
    case "row":
      return hasCases(fee) ? oneFee(deal, fee, clearCells(fee, fee.cases.map((c) => c.id), l.row), w.part[l.row]) : null;
    case "part": {
      if (l.note) return oneFee(deal, fee, withoutNote(fee, l.case, l.note, l.price), w.noteRemoved);
      const x = viewOf(fee, l.case, l.price);
      // a free price's part has nothing to take away: `withoutCell` leaves it as it is, so the bin takes nothing from it
      if (!x || !cellHolds(x, l.row)) return null;
      if (hasCases(fee)) return l.case ? oneFee(deal, fee, clearCells(fee, [l.case], l.row, l.price), w.part[l.row]) : null;
      return oneFee(deal, fee, withPrices(fee, null, withView(fee, l.price, withoutCell(x, l.row))), w.part[l.row]);
    }
    // a thing of a head and a fee's card are moved, never taken away
    case "thing":
    case "fee":
      return null;
    default:
      return assertNever(l);
  }
}
