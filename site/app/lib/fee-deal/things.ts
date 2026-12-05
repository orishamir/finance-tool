// Adding a thing a fee changes by, and a case's slot or a thing of the band opened (method §10.6, F-114): the question a thing asks once,
// what adding it does to the cases, a slot's choices, and a thing's menu. Every word is from the copy; a component only lays them out.
import { feeDeal as copy } from "../../copy";
import { hasCases, isRange, namesPlaces, thingValues, type CasesFee, type Fee } from "./model";
import { canAddBy, newBy, ownKept, removeBy, type NewBy } from "./edits/case";
import { type DealRead } from "./deal-read";
import { BY_MAX, CONDITIONS, isPlaceKind, isRangeKind, isWordsKind, type ByKind, type ConditionValues, type RangeUnit } from "./offers/conditions";
import { thingName, valueWords, whenWords, type WhenWords } from "./case-words";
import { assertNever } from "@finance-tool/schema";

// ---------------------------------------------------------------- adding a thing, and a case's slot opened

/** The values a thing of a list or a track is split into at one tap (the founder's choice, 2026-11-19): the two most price lists name first. */
const USUAL: Partial<Record<ByKind, readonly string[]>> = {
  channel: ["direct", "branch"],
  what: ["tase", "us"],
  held: ["tase", "us"],
  currency: ["USD", "EUR"],
  track: copy.cases.usualTracks,
};

/**
 * The value the "+" beside a thing's heads adds at once, with no question: the first the site names that the cases name not yet, else a
 * name of the person's to rename in its head ("מסלול 3", "ערך 3", "סוג 6", the last, of what is bought or held, added with a place of its
 * own, `NEW_PLACE`); null for a range, whose new step asks its boundary.
 */
export function nextValue(fee: CasesFee, t: number): string | null {
  const b = fee.by[t];
  if (!b || isRange(b)) return null;
  const had = thingValues(fee, t);
  const how = CONDITIONS[b.kind].values;
  const site = how.kind === "list" ? how.ids.find((id) => !had.includes(id)) : undefined;
  if (site) return site;
  const noun = copy.cases.copyNoun[b.kind] ?? copy.cases.copyNoun.own!;
  for (let n = had.length + 1; ; n++) {
    const name = copy.cases.newValue.replace("{noun}", noun).replace("{n}", String(n));
    if (!had.includes(name)) return name;
  }
}

/**
 * The thing a tap in the toolbox adds at once, split into its usual values, each renamed or added to in its head afterwards; null for a
 * range (it needs its top) and a condition of the person's own (it needs its name), which ask first (`byQuestion`).
 */
export function usualBy(kind: ByKind): NewBy | null {
  const values = USUAL[kind];
  return values ? newBy(kind, { values: [...values], own: [], label: "", top: null, unit: null }) : null;
}

/** A range's unit as a choice says it: a currency's sign, or the words for units or actions. */
const unitWords = (u: RangeUnit): string => (u === "units" || u === "actions" ? copy.cases.units[u]! : (copy.panel.signs[u] ?? u));

/**
 * The question a thing asks once when it is added to a fee: its words; for a list, the values the site names to tick, and the
 * line for a value in the person's own words; how such a value is typed (`typed`: its name's label, whether where it is bought and its
 * currency are asked, and whether the question opens on typing one, for a thing whose values are the person's words alone); a condition's
 * name (`label`); for a range, its units (the first its usual one); and why it cannot be added, where it cannot (`off`: a fourth thing, or
 * one the fee changes by already).
 */
export interface ByQuestion {
  readonly kind: ByKind;
  readonly ask: string;
  readonly values?: readonly { readonly id: string; readonly words: string }[];
  readonly other?: string;
  readonly typed?: { readonly name: string; readonly place: boolean; readonly open: boolean };
  readonly label?: string;
  readonly units?: readonly { readonly unit: RangeUnit; readonly words: string }[];
  readonly add: string;
  readonly cancel: string;
  readonly off?: string;
}

export function byQuestion(fee: Fee, kind: ByKind): ByQuestion {
  const c = copy.cases;
  const base = { kind, add: c.add, cancel: c.cancel, ...(canAddBy(fee, kind) || kind === "own" ? {} : { off: (fee.by?.length ?? 0) >= BY_MAX ? c.full : "" }) };
  const values: ConditionValues = CONDITIONS[kind].values;
  const typed = { name: c.slot.nameBy[kind] ?? c.slot.ownName, place: isPlaceKind(kind), open: isWordsKind(kind) };
  switch (values.kind) {
    case "range":
      return { ...base, ask: c.ask.range!.replace("{thing}", thingName(fee.kind, { kind })), units: values.units.map((u) => ({ unit: u, words: unitWords(u) })) };
    case "list":
      return { ...base, ask: c.ask[kind]!, values: values.ids.map((id) => ({ id, words: valueWords(kind, id) })), other: c.otherBy[kind] ?? c.otherValue, typed };
    case "own":
      return { ...base, ask: c.ask[kind]!, typed, label: c.ownLabel };
    case "track":
      return { ...base, ask: c.ask[kind]!, typed };
    default:
      return assertNever(values);
  }
}

/**
 * What adding a thing does to a fee's cases, as the question says it under its values: each case copied to each value ticked (a range's to
 * "עד" and "מעל"), and how many cases there are before and after (`count`, with `{from}` and `{to}` for the two numbers; none for a fee
 * with one case, where the copies say it all).
 */
export function copiesWords(fee: Fee, kind: ByKind, ticked: number): { readonly line: string; readonly from: number; readonly to: number; readonly count: string | null } {
  const c = copy.cases.copies;
  const from = hasCases(fee) ? fee.cases.length : 1;
  const to = from * (isRangeKind(kind) ? 2 : Math.max(ticked, 1));
  const line = isRangeKind(kind) ? c.range : `${c.lead}${copy.cases.copyNoun[kind] ?? ""}${c.tail}`;
  return { line, from, to, count: from > 1 ? c.count : null };
}

/**
 * A case's slot, opened: for a list, its values to tick (several may be), any value, and the line for one in the
 * person's words; for a track, its name as the list writes it and whether it is the person's; for a condition, its value; for a range,
 * whether the case is up to a top or above the last, the top, its unit, and the case before it in the range's order.
 */
export type SlotEdit =
  | { readonly kind: "list"; readonly title: string; readonly options: readonly { readonly id: string; readonly words: string; readonly ticked: boolean }[]; readonly any: { readonly words: string; readonly ticked: boolean }; readonly other: string }
  | { readonly kind: "track"; readonly title: string; readonly name: string | null; readonly any: { readonly words: string; readonly ticked: boolean }; readonly mine: boolean; readonly myTrack: string }
  | { readonly kind: "own"; readonly title: string; readonly name: string | null; readonly any: { readonly words: string; readonly ticked: boolean } }
  | { readonly kind: "range"; readonly title: string; readonly upTo: number | null; readonly any: { readonly words: string; readonly ticked: boolean }; readonly unit: RangeUnit; readonly units: readonly { readonly unit: RangeUnit; readonly words: string }[]; readonly before: WhenWords | null };

export function slotEdit(r: DealRead, feeId: string, caseId: string, t: number): SlotEdit | null {
  const fee = r.deal.fees.find((f) => f.id === feeId);
  if (!fee || !hasCases(fee)) return null;
  const c = fee.cases.find((x) => x.id === caseId);
  const b = fee.by[t];
  if (!c || !b) return null;
  const w = c.when[t]!;
  const any = { words: copy.cases.any[b.kind]!, ticked: w === "any" };
  const thing = thingName(fee.kind, b);
  const named = Array.isArray(w) ? w : [];
  const values = CONDITIONS[b.kind].values;
  switch (values.kind) {
    case "range": {
      if (!isRange(b)) return null;
      const step = typeof w === "number" ? w : null;
      const before = step !== null && step > 0 ? whenWords(fee, step - 1, t, r.today) : null;
      return { kind: "range", title: copy.cases.slot.range.replace("{thing}", thing), upTo: step !== null && step < b.tops.length ? b.tops[step]!.v : null, any, unit: b.unit, units: values.units.map((u) => ({ unit: u, words: unitWords(u) })), before };
    }
    case "track":
      return { kind: "track", title: copy.cases.slot.trackName, name: named[0] ?? null, any, mine: !!c.mine, myTrack: copy.cases.slot.myTrack };
    case "own":
      return { kind: "own", title: thing, name: named[0] ?? null, any };
    case "list": {
      const ids = [...values.ids, ...(namesPlaces(b) && b.own ? b.own.map((o) => o.name) : [])];
      // a value of the person's own the thing keeps that its list does not (a channel, a currency) is a choice too
      for (const v of thingValues(fee, t)) if (!ids.includes(v)) ids.push(v);
      return { kind: "list", title: copy.cases.slot.list.replace("{thing}", thing), options: ids.map((id) => ({ id, words: valueWords(b.kind, id), ticked: named.includes(id) })), any, other: copy.cases.otherBy[b.kind] ?? copy.cases.otherValue };
    }
    default:
      return assertNever(values);
  }
}

// ---------------------------------------------------------------- a thing of the band's head, opened

/**
 * A thing of a fee's band head, opened while the fee is open: its spoken name, its values as the cases name them, each once in the cases' order,
 * then each value it keeps that no case names (`By.values`); the action
 * that stops the price changing by it (`removeBy`); and what that does to the cases (`after`): how many there are before and after where
 * cases merge, that they stay as they are where none merge, or that the fee keeps one case's price where it was its only thing; whose
 * price a merged case keeps, the person's track's or the first case's, as `removeBy` keeps it (`ownKept`).
 */
export interface ThingMenu {
  /** The menu's spoken name: "המחיר משתנה לפי {thing}". */
  readonly name: string;
  readonly title: string;
  readonly values: readonly WhenWords[];
  readonly stop: string;
  readonly after: string;
}

export function thingMenu(r: DealRead, feeId: string, t: number): ThingMenu | null {
  const fee = r.deal.fees.find((f) => f.id === feeId);
  if (!fee || !hasCases(fee) || !fee.by[t]) return null;
  const m = copy.cases.thingMenu;
  const b = fee.by[t];
  const thing = thingName(fee.kind, b);
  const seen = new Set<string>();
  const values: WhenWords[] = [];
  for (const c of fee.cases) {
    const key = JSON.stringify(c.when[t]);
    if (seen.has(key)) continue;
    seen.add(key);
    values.push(whenWords(fee, c.when[t]!, t, r.today));
  }
  const named = new Set(fee.cases.flatMap((c) => (Array.isArray(c.when[t]) ? c.when[t] : [])));
  for (const v of thingValues(fee, t)) if (!named.has(v)) values.push(whenWords(fee, [v], t, r.today));
  const left = removeBy(fee, t);
  const from = fee.cases.length;
  const to = hasCases(left) ? left.cases.length : 1;
  const own = ownKept(fee, t);
  const after = !hasCases(left) ? (own ? m.slimOwn : m.slim) : to < from ? (own ? m.mergeOwn : m.merge).replace("{from}", String(from)).replace("{to}", String(to)) : m.kept;
  return { name: `${copy.cases.changesBy} ${thing}`, title: m.title, values, stop: m.stop.replace("{thing}", thing), after };
}
