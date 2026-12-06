// The side stores the export file carries beside the state document: the entered offers
// (`mekor.v2.offers`; the house-ranking page that wrote them is gone, and they stay on the device), the variant
// assumptions (`mekor.v2.variants`; the funds page that wrote them is gone, and they stay on the device), the
// switching checklist's ticks (`mekor.v2.playbook-ticks`; the switching page is gone, D38, and the ticks stay on the device), the
// entered rates (`mekor.v2.own-rates`) and the fee page's saved deals (`mekor.v2.fee-deals`, fee-deal/store.ts).
// This file only reads and writes their storage keys, checks every item, and merges. The merge of the stores INTO the state
// document is pending the founder's approval, so the document's version stays 3.
//
// File shape (`StateFile.sideStores`, optional: a file from before this carries none):
//   { offers: EnteredOffer[], variantAssumptions: { [exposureId]: FundAssumptions }, playbookTicks: { [key]: string[] },
//     ownRates: { [goalId]: { [wrapperId]: pctPerYear | { rate?, fee?, provider?, index? } } }, deals: FeeDeal[] } (the object form as lib/own-rate.ts reads it) (ownRates (sweep), deals; a file without one reads as none;
//   a tick key of the old `wrapper|from|to` shape is folded into the wrapper's key on import)
// Keys of the stores are kept verbatim (a tick key is a product id, or an old `wrapper|from|to` key, folded on import).
import { defined, andThen, err, mapResult, ok, parseJson, valueObject, type Result, type Thrown } from "@finance-tool/schema";
import type { Store } from "./edge";
import { readDeal, type FeeDeal } from "./fee-deal/model";
import { DEALS_KEY, dealsDoc, parseDeals, readDealsDoc } from "./fee-deal/store";
import { OWN_RATES_KEY, parseOwnRates, type OwnRates } from "./own-rate";

export const SIDE_KEYS = { offers: "mekor.v2.offers", variants: "mekor.v2.variants", ticks: "mekor.v2.playbook-ticks", ownRates: OWN_RATES_KEY, deals: DEALS_KEY } as const;
/** What the last "add" imports put into the side stores (a `SideStores` holding only those items), so "מחיקת מה שיובא" can take exactly them out. */
export const IMPORTED_SIDE_KEY = "mekor.v2.imported-side";

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);

export interface SideStores {
  offers: Rec[];
  variantAssumptions: Record<string, Rec>;
  playbookTicks: Record<string, string[]>;
  /** goal id -> wrapper id -> % a year (lib/own-rate.ts); absent in a file from before the own-rate store. */
  ownRates: OwnRates;
  /** The fee page's saved deals (fee-deal/store.ts); absent in a file from before the deal store. */
  deals: FeeDeal[];
}

export const emptySide = (): SideStores => ({ offers: [], variantAssumptions: {}, playbookTicks: {}, ownRates: {}, deals: [] });

export interface SideCounts {
  offers: number;
  variants: number;
  ticks: number;
  ownRates: number;
  deals: number;
}

export const noSideCounts = (): SideCounts => ({ offers: 0, variants: 0, ticks: 0, ownRates: 0, deals: 0 });
const countRates = (r: OwnRates): number => Object.values(r).reduce((n, w) => n + Object.keys(w).length, 0);

export function sideCounts(s: SideStores): SideCounts {
  return { offers: s.offers.length, variants: Object.keys(s.variantAssumptions).length, ticks: Object.values(s.playbookTicks).reduce((n, ids) => n + ids.length, 0), ownRates: countRates(s.ownRates), deals: s.deals.length };
}

export const sideTotal = (s: SideStores): number => {
  const c = sideCounts(s);
  return c.offers + c.variants + c.ticks + c.ownRates + c.deals;
};

export const sideIsEmpty = (s: SideStores): boolean => sideTotal(s) === 0;

export interface SideProblem {
  /** Which side store and which item, for the message. */
  readonly store: "offers" | "variants" | "ticks" | "ownRates";
  readonly item: string;
  readonly reason: "structure" | "not-number";
}

/** A saved deal in an import file that is not a deal (`readDeal`): its id where it has one. Kept apart from `SideProblem`, whose stores are the ones the transfer panel names. */
export interface DealProblem {
  readonly store: "deals";
  readonly item: string;
  readonly reason: "structure";
}

const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

// ---------------------------------------------------------------- checking one item

/** Every value object under an offer's lines (and its date) must be one, with a finite number or a text. */
function offerProblem(o: unknown): "structure" | "not-number" | null {
  if (!isRec(o) || typeof o.providerId !== "string" || o.providerId === "" || !isRec(o.lines) || typeof o.savedAt !== "string") return "structure";
  const vos: unknown[] = [];
  const l = o.lines;
  for (const k of ["trade", "custody", "fx"] as const) {
    const line = l[k];
    if (line === undefined) continue;
    if (!isRec(line)) return "structure";
    vos.push(line.rate, line.min, line.max);
    if (k === "custody" && !(num(line.everyMonths) && line.everyMonths > 0)) return "not-number";
  }
  vos.push(l.monthlyFee, o.offeredOn);
  for (const v of vos) {
    if (v === undefined) continue;
    const r = valueObject.safeParse(v);
    if (!r.success) return "structure";
    if (r.data.unit === "text") continue;
    if (!num(r.data.value) || r.data.value < 0) return "not-number";
  }
  if (l.trade === undefined && l.custody === undefined && l.fx === undefined && l.monthlyFee === undefined) return "structure";
  return null;
}

function assumptionsProblem(v: unknown): "structure" | "not-number" | null {
  if (!isRec(v)) return "structure";
  if (v.fxChange !== undefined && !num(v.fxChange)) return "not-number";
  if (v.w8ben !== undefined && typeof v.w8ben !== "boolean") return "structure";
  if (v.fxStart !== undefined) {
    if (!isRec(v.fxStart)) return "structure";
    for (const n of Object.values(v.fxStart)) if (!num(n) || n <= 0) return "not-number";
  }
  if (v.distributions !== undefined) {
    if (!isRec(v.distributions)) return "structure";
    for (const d of Object.values(v.distributions)) {
      if (!isRec(d) || !num(d.yield) || d.yield < 0 || !num(d.perYear) || ![1, 2, 3, 4, 6, 12].includes(d.perYear)) return "not-number";
    }
  }
  return null;
}

/** Reads the `sideStores` of an import file: what is sound, and one problem per item that is not (a deal's in `dealProblems`). */
export function readSideFile(raw: unknown): { readonly side: SideStores | null; readonly problems: readonly SideProblem[]; readonly dealProblems: readonly DealProblem[] } {
  if (raw === undefined) return { side: null, problems: [], dealProblems: [] };
  const problems: SideProblem[] = [];
  const dealProblems: DealProblem[] = [];
  const side = emptySide();
  if (!isRec(raw)) return { side: null, problems: [{ store: "offers", item: "", reason: "structure" }], dealProblems };
  if (raw.offers !== undefined) {
    if (!Array.isArray(raw.offers)) problems.push({ store: "offers", item: "", reason: "structure" });
    else
      for (const o of raw.offers) {
        const p = offerProblem(o);
        if (p) problems.push({ store: "offers", item: isRec(o) && typeof o.providerId === "string" ? o.providerId : "", reason: p });
        else if (!side.offers.some((x) => x.providerId === (o as Rec).providerId)) side.offers.push(o as Rec);
      }
  }
  if (raw.variantAssumptions !== undefined) {
    if (!isRec(raw.variantAssumptions)) problems.push({ store: "variants", item: "", reason: "structure" });
    else
      for (const [id, v] of Object.entries(raw.variantAssumptions)) {
        const p = assumptionsProblem(v);
        if (p) problems.push({ store: "variants", item: id, reason: p });
        else side.variantAssumptions[id] = v as Rec;
      }
  }
  if (raw.playbookTicks !== undefined) {
    if (!isRec(raw.playbookTicks)) problems.push({ store: "ticks", item: "", reason: "structure" });
    else
      for (const [k, ids] of Object.entries(raw.playbookTicks)) {
        if (!Array.isArray(ids) || !ids.every((x) => typeof x === "string")) problems.push({ store: "ticks", item: k, reason: "structure" });
        else side.playbookTicks[k] = [...new Set(ids)];
      }
  }
  if (raw.ownRates !== undefined) {
    if (!isRec(raw.ownRates)) problems.push({ store: "ownRates", item: "", reason: "structure" });
    else {
      side.ownRates = parseOwnRates(raw.ownRates);
      for (const [goal, rates] of Object.entries(raw.ownRates)) {
        const kept = side.ownRates[goal] ?? {};
        if (!isRec(rates)) problems.push({ store: "ownRates", item: goal, reason: "structure" });
        else for (const [w, v] of Object.entries(rates)) if (!(w in kept)) problems.push({ store: "ownRates", item: `${goal}/${w}`, reason: num(v) || isRec(v) ? "not-number" : "structure" });
      }
    }
  }
  if (raw.deals !== undefined) {
    if (!Array.isArray(raw.deals)) dealProblems.push({ store: "deals", item: "", reason: "structure" });
    else
      for (const d of raw.deals) {
        const deal = readDeal(d);
        if (!deal) dealProblems.push({ store: "deals", item: isRec(d) && typeof d.id === "string" ? d.id.slice(0, 40) : "", reason: "structure" });
        else if (!side.deals.some((x) => x.id === deal.id)) side.deals.push(deal);
      }
  }
  // a tick key written by the old keying folds into its wrapper's key (migrateTickKeys, below)
  side.playbookTicks = migrateTickKeys(side.playbookTicks);
  return { side, problems, dealProblems };
}

// ---------------------------------------------------------------- the device

/** Why a stored document is not read: the store or its text can't be read, or it keeps none, or it is not a document this page writes. */
type NotRead = Thrown | "none" | "not a document";

/** The JSON a store keeps under `key`. */
function readJson(s: Store, key: string): Result<unknown, NotRead> {
  return andThen(
    andThen(s.get(key), (raw) => (raw === null || raw === "" ? err("none") : ok(raw))),
    parseJson,
  );
}

/** The document a store keeps under `key`, of the version this page writes. */
function readDoc(s: Store, key: string): Result<Rec, NotRead> {
  return andThen(readJson(s, key), (v) => (isRec(v) && v.version === 1 ? ok(v) : err("not a document")));
}

/** What the device holds in the side keys (items that do not check out are left out, as the stores themselves drop them). */
export function readSideStores(s: Store | null): SideStores {
  const out = emptySide();
  if (!s) return out;
  const o = readDoc(s, SIDE_KEYS.offers);
  if (o.ok && Array.isArray(o.value.offers)) for (const x of o.value.offers) if (!offerProblem(x)) out.offers.push(x as Rec);
  const v = readDoc(s, SIDE_KEYS.variants);
  if (v.ok && isRec(v.value.byExposure)) for (const [id, a] of Object.entries(v.value.byExposure)) if (!assumptionsProblem(a)) out.variantAssumptions[id] = a as Rec;
  const t = readDoc(s, SIDE_KEYS.ticks);
  if (t.ok && isRec(t.value.byKey)) for (const [k, ids] of Object.entries(t.value.byKey)) if (Array.isArray(ids) && ids.every((x) => typeof x === "string")) out.playbookTicks[k] = ids;
  const r = mapResult(readJson(s, SIDE_KEYS.ownRates), parseOwnRates);
  out.ownRates = r.ok ? r.value : {};
  const d = mapResult(readDoc(s, SIDE_KEYS.deals), parseDeals);
  out.deals = d.ok ? d.value : [];
  return out;
}

/** The items the last imports added (see IMPORTED_SIDE_KEY), empty when none. */
export function readImportedSide(s: Store | null): SideStores {
  if (!s) return emptySide();
  const imported = mapResult(readJson(s, IMPORTED_SIDE_KEY), importedSideOf);
  return imported.ok ? imported.value : emptySide();
}

/** The items a stored record of the last imports holds, each kind checked as the device's stores check it. */
function importedSideOf(j: unknown): SideStores {
  const out = emptySide();
  if (isRec(j) && Array.isArray(j.offers)) out.offers = j.offers.filter((o: unknown) => isRec(o) && typeof o.providerId === "string") as Rec[];
  if (isRec(j) && isRec(j.variantAssumptions)) out.variantAssumptions = j.variantAssumptions as Record<string, Rec>;
  if (isRec(j) && isRec(j.playbookTicks)) for (const [k, ids] of Object.entries(j.playbookTicks)) if (Array.isArray(ids)) out.playbookTicks[k] = ids.filter((x) => typeof x === "string");
  if (isRec(j)) out.ownRates = parseOwnRates(j.ownRates);
  if (isRec(j) && Array.isArray(j.deals)) out.deals = j.deals.map(readDeal).filter((d): d is FeeDeal => d !== null);
  return out;
}

/** Takes the items an "add" import brought out of the device's side stores (those not since replaced by the person), and forgets the record. */
export function removeImportedSide(s: Store | null): boolean {
  if (!s) return false;
  const imp = readImportedSide(s);
  const dev = readSideStores(s);
  const offers = dev.offers.filter((o) => !imp.offers.some((x) => x.providerId === o.providerId && JSON.stringify(x) === JSON.stringify(o)));
  const variantAssumptions = Object.fromEntries(Object.entries(dev.variantAssumptions).filter(([id, a]) => !(id in imp.variantAssumptions && JSON.stringify(imp.variantAssumptions[id]) === JSON.stringify(a))));
  const playbookTicks: Record<string, string[]> = {};
  for (const [k, ids] of Object.entries(dev.playbookTicks)) {
    const left = ids.filter((id) => !(imp.playbookTicks[k] ?? []).includes(id));
    if (left.length > 0) playbookTicks[k] = left;
  }
  const ownRates: OwnRates = {};
  for (const [g, rates] of Object.entries(dev.ownRates)) {
    const left = Object.fromEntries(Object.entries(rates).filter(([w, v]) => JSON.stringify(imp.ownRates[g]?.[w]) !== JSON.stringify(v)));
    if (Object.keys(left).length > 0) ownRates[g] = left;
  }
  const deals = dev.deals.filter((d) => !imp.deals.some((x) => x.id === d.id && JSON.stringify(x) === JSON.stringify(d)));
  const kept = writeSideStores(s, { offers, variantAssumptions, playbookTicks, ownRates, deals });
  return s.remove(IMPORTED_SIDE_KEY).ok && kept;
}

/** The result of merging a file's side stores into the device's. */
export interface SideMerge {
  readonly merged: SideStores;
  readonly added: SideCounts;
  /** Items the file had that the device already held (same provider, same exposure, same tick, same deal id). */
  readonly skipped: number;
  /** Only the items this merge put in (for the "delete what was imported" record). */
  readonly addedItems: SideStores;
}

/**
 * "Add": an offer of a provider the device already has stays as it is (the device's own wins), a variant assumption of an
 * exposure likewise, a deal with an id the device has likewise, and ticks are a union. "Replace": each store takes the file's (a file
 * with no `sideStores` leaves them as they are).
 */
export function mergeSide(device: SideStores, file: SideStores | null, mode: "add" | "replace"): SideMerge {
  if (!file) return { merged: device, added: noSideCounts(), skipped: 0, addedItems: emptySide() };
  if (mode === "replace") return { merged: file, added: sideCounts(file), skipped: 0, addedItems: emptySide() };
  let skipped = 0;
  const added = noSideCounts();
  const addedItems = emptySide();
  const offers = [...device.offers];
  for (const o of file.offers) {
    if (offers.some((x) => x.providerId === o.providerId)) skipped += 1;
    else {
      offers.push(o);
      addedItems.offers.push(o);
      added.offers += 1;
    }
  }
  const variantAssumptions = { ...device.variantAssumptions };
  for (const [id, a] of Object.entries(file.variantAssumptions)) {
    if (id in variantAssumptions) skipped += 1;
    else {
      variantAssumptions[id] = a;
      addedItems.variantAssumptions[id] = a;
      added.variants += 1;
    }
  }
  const playbookTicks: Record<string, string[]> = Object.fromEntries(Object.entries(device.playbookTicks).map(([k, v]) => [k, [...v]]));
  for (const [k, ids] of Object.entries(file.playbookTicks)) {
    const have = (playbookTicks[k] ??= []);
    for (const id of ids) {
      if (have.includes(id)) skipped += 1;
      else {
        have.push(id);
        (addedItems.playbookTicks[k] ??= []).push(id);
        added.ticks += 1;
      }
    }
  }
  const ownRates: OwnRates = Object.fromEntries(Object.entries(device.ownRates).map(([g, r]) => [g, { ...r }]));
  for (const [g, rates] of Object.entries(file.ownRates)) {
    for (const [w, v] of Object.entries(rates)) {
      if (ownRates[g]?.[w] !== undefined) skipped += 1;
      else {
        (ownRates[g] ??= {})[w] = v;
        (addedItems.ownRates[g] ??= {})[w] = v;
        added.ownRates += 1;
      }
    }
  }
  const deals = [...device.deals];
  for (const d of file.deals) {
    if (deals.some((x) => x.id === d.id)) skipped += 1;
    else {
      deals.push(d);
      addedItems.deals.push(d);
      added.deals += 1;
    }
  }
  return { merged: { offers, variantAssumptions, playbookTicks, ownRates, deals }, added, skipped, addedItems };
}
/** The stored deals the device holds that the page cannot open (fee-deal/store.ts): kept as stored when the deals are written. */
function unreadDealsOn(s: Store): readonly unknown[] {
  const unread = mapResult(readJson(s, SIDE_KEYS.deals), (doc) => readDealsDoc(doc).unread);
  return unread.ok ? unread.value : [];
}

/** Writes the side keys and tells the stores of this page (a `storage` event reaches only other tabs on its own). Returns whether the device kept them. */
export function writeSideStores(s: Store | null, side: SideStores): boolean {
  if (!s) return false;
  const docs: readonly [string, unknown][] = [
    [SIDE_KEYS.offers, { version: 1, offers: side.offers }],
    [SIDE_KEYS.variants, { version: 1, byExposure: side.variantAssumptions }],
    [SIDE_KEYS.ticks, { version: 1, byKey: side.playbookTicks }],
    [SIDE_KEYS.ownRates, side.ownRates],
    [SIDE_KEYS.deals, dealsDoc(side.deals, unreadDealsOn(s))],
  ];
  let ok = true;
  for (const [key, doc] of docs) {
    const wrote = s.set(key, JSON.stringify(doc));
    if (!wrote.ok) ok = false;
    else if (typeof window !== "undefined" && typeof StorageEvent !== "undefined") window.dispatchEvent(new StorageEvent("storage", { key }));
  }
  return ok;
}

/**
 * A ticks key written by the old keying (`wrapper|from|to`) folds into its wrapper's key, as a union of the ids. The ticks were the
 * switching guide's checklist; the guide is gone, and the ticks stay on the device and in the transfer file.
 */
export function migrateTickKeys(byKey: Record<string, string[]>): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [k, ids] of Object.entries(byKey)) {
    const wrapper = defined(k.split("|")[0], "k.split(\"|\")[0] is there");
    out[wrapper] = [...new Set([...(out[wrapper] ?? []), ...ids])];
  }
  return out;
}
