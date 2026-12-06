// The index page's heavy work, pure and in plain data both ways, so it runs in a Web Worker (lib/invest-worker.ts) as well as on the page
// (lib/invest-run.ts): the view of one plan (`buildInvest`, about 830 ms on a phone slowed four times for the S&P 500), what each plan
// number changed by the same share does to one pair's result (F-89, F-90: 4 lines of 21 runs), and which account leaves the most with one
// fund at each mix of today's amount and monthly deposit (F-131, lib/account-map.ts: a few hundred points, most at two or three
// accounts, about a second in node on the S&P 500, in a worker of its own; the prices it reads are kept between maps, lib/map-surface.ts),
// and the same areas over a window the person moved the map to, with none of the plan's line searches (`mapWindow`: over points priced
// before, a few milliseconds), and one fund the person is typing priced at every account (`fundWayAt`, about 50 ms on a phone slowed four
// times on the S&P 500) with, where its row in the fund list will show one, its difference over the dollar's range against the pair the
// page will then show (`crossAfter`, four runs and more), which the fund panel's preview reads. A request names its data by number, and
// carries it only the first time: the worker keeps the latest it was sent, and the last views it built, which a fund typed is put in.
import { changedByShare, sweep } from "@finance-tool/engine";
import { accountMap, mapWindow, type AccountMap, type LeftAt, type MapWindow, type WindowMap } from "./account-map";
import { p05Range } from "./engine";
import { SurfaceCache } from "./map-surface";
import { buildInvest, fundWayAt, pairCosts, pairLeft, providersOfInvest, tieShareOf, viewWithFund, type CustomIndex, type FundWay, type IndexRef, type InvestView } from "./invest";
import { crossAfter, type Cross, type PickAddress } from "./pair-pick";
import { withCustomEntries, type CustomFund } from "./custom-entries";
import { priced } from "./stretch";
import type { IndicesBundle, WorkbenchInputs } from "./providers";
import type { SiteValue } from "./value";

/** The view of one plan on one index. */
interface ViewAsk {
  readonly index: IndexRef;
  readonly plan: WorkbenchInputs;
  readonly yourBroker: string | null;
}

/** F-89 and F-90 on the pair the page prices: each share of `shares` is a percent. */
interface ChangesAsk {
  readonly index: IndexRef;
  readonly plan: WorkbenchInputs;
  readonly house: string;
  readonly fund: string;
  readonly shares: readonly number[];
}

/** The plan numbers F-89 changes: each one's field in the plan, and how its slider reads it (a return is a fraction in the plan, percent on the slider). */
const CHANGED = [
  { id: "amount", key: "amountNow", scale: 1 },
  { id: "monthly", key: "monthly", scale: 1 },
  { id: "years", key: "years", scale: 1 },
  { id: "ret", key: "grossReturn", scale: 100 },
] as const satisfies readonly { readonly id: string; readonly key: keyof WorkbenchInputs; readonly scale: number }[];

/**
 * F-89 and F-90: the value left on the plan (F-65's figure, with what it reads), and for each number the values it is changed to and what is
 * left after each; with the pair it was worked out for (the index, the house and the fund), and its plan and shares.
 */
export interface PlanChanges {
  readonly index: string;
  readonly house: string;
  readonly fund: string;
  readonly plan: WorkbenchInputs;
  readonly shares: readonly number[];
  readonly base: SiteValue;
  readonly lines: readonly { readonly id: (typeof CHANGED)[number]["id"]; readonly key: (typeof CHANGED)[number]["key"]; readonly scale: number; readonly tos: readonly number[]; readonly ys: readonly (number | null)[] }[];
}

/** F-131 on one fund: which account leaves the most at each mix of today's amount and monthly deposit, the plan's other numbers held. */
interface MapAsk {
  readonly index: IndexRef;
  readonly plan: WorkbenchInputs;
  readonly fund: string;
}

/** F-131 over a window the person moved the map of `MapAsk` to. */
interface WindowAsk extends MapAsk {
  readonly window: MapWindow;
}

/**
 * A fund the person is typing, on the data with their indices (`customs`) and the fund added, put in the view the page shows (`ViewAsk`'s)
 * in place of the saved fund it edits (`editing`, null for a new one); `address`: what the page's address names of the pair (`pickAt`),
 * null where it names none; `today`: the day the fund list dates its differences on.
 */
interface WayAsk extends ViewAsk {
  readonly fund: CustomFund;
  readonly customs: readonly CustomIndex[];
  readonly editing: string | null;
  readonly address: PickAddress | null;
  readonly today: string;
}

/**
 * A fund the person is typing priced at every account (`fundWayAt`), and where its row in the fund list will show its difference over the
 * dollar's range against the pair the page will then show (F-94, `crossAfter`).
 */
export interface WayAnswer {
  readonly way: FundWay;
  readonly cross: { readonly x: Cross } | null;
}

/** F-131's answer: the map, or none, where no account prices the fund. */
export type MapAnswer = { readonly kind: "map"; readonly map: AccountMap } | { readonly kind: "unranked" };

/** Each kind of work: what it is asked, and what it answers. */
export interface Works {
  readonly view: { readonly ask: ViewAsk; readonly answer: InvestView };
  readonly changes: { readonly ask: ChangesAsk; readonly answer: PlanChanges | null };
  readonly map: { readonly ask: MapAsk; readonly answer: MapAnswer };
  /** Null where no account is ranked at the plan, where the plan's map is none either. */
  readonly window: { readonly ask: WindowAsk; readonly answer: WindowMap | null };
  /** Null where the fund's kind is not one the index has (`fundWayAt`). */
  readonly way: { readonly ask: WayAsk; readonly answer: WayAnswer | null };
}
export type WorkKind = keyof Works;

/** F-89 and F-90: every plan number changed by the same share; null where the pair has no value left on the plan. */
function planChanges(bundle: IndicesBundle, a: ChangesAsk): PlanChanges | null {
  const pair = { bundle, index: a.index, fundId: a.fund, providerId: a.house };
  const base = pairCosts({ ...pair, plan: a.plan })?.left ?? null;
  if (!base) return null;
  const left = (p: WorkbenchInputs): number | null => pairLeft({ ...pair, plan: p });
  const lines = CHANGED.map(({ id, key, scale }) => {
    const tos = a.shares.map((sh) => changedByShare(a.plan[key] * scale, sh / 100, id === "years"));
    return { id, key, scale, tos, ys: [...sweep(left, a.plan, key, tos, scale)] };
  });
  return { index: a.index.id, house: a.house, fund: a.fund, plan: a.plan, shares: a.shares, base, lines };
}

/**
 * What each account leaves with one fund at a point (`WayPrice.valueN`, the figure the account list ranks by), only where the list ranks
 * the pair: priced as the lists price it (`fundWayAt`), the plan's other numbers held.
 */
export function leftWith(bundle: IndicesBundle, index: IndexRef, plan: WorkbenchInputs, fund: string): LeftAt {
  return (amount, monthly, houses) => {
    const way = fundWayAt({ bundle, index, plan: { ...plan, amountNow: amount, monthly }, fundId: fund, ...(houses ? { houses } : {}) });
    return new Map(Object.values(way?.byHouse ?? {}).flatMap((w) => (priced(w) ? [[w.providerId, w.valueN] as const] : [])));
  };
}

/** The map's prices kept between maps (`SurfaceCache`): the last 8 surfaces, about 100 MB in all at most. */
const surfaces = new SurfaceCache(8, 100e6);
/** Each set of data by number, for the surfaces' keys. */
const dataIds = new WeakMap<IndicesBundle, number>();
let dataCount = 0;

/** The surface key of a map's request: its data, index and fund, and the plan without today's amount and the monthly deposit. */
function surfaceKey(bundle: IndicesBundle, a: MapAsk): string {
  let n = dataIds.get(bundle);
  if (n === undefined) {
    n = ++dataCount;
    dataIds.set(bundle, n);
  }
  const { amountNow: _a, monthly: _m, values, ...rest } = a.plan;
  const { amount: _va, monthly: _vm, ...others } = values;
  return JSON.stringify([n, a.index.id, a.fund, rest, others]);
}

/** The map's prices kept, for a test and a measure: how many surfaces, the points they hold, and the bytes estimated. */
export const mapCache = () => surfaces.size();

/** What a map of the request is worked out on: its prices read through the surface kept for it, the houses' order, θ, the plan's point, and
 *  the reach of the plan's sliders (P-05). */
function mapInputs(bundle: IndicesBundle, a: MapAsk) {
  // the reach is P-05's: with no slider range there is no axis to draw, and a map on 0 would be points at NaN, so the work fails, naming it
  const reach = (key: string): number => {
    const max = p05Range(bundle.p05, "sliders", key)?.max;
    if (!(typeof max === "number" && max > 0)) throw new Error(`F-131: P-05 has no slider range for ${key}, so the account map has no reach`);
    return max;
  };
  return {
    leftAt: surfaces.left(surfaceKey(bundle, a), leftWith(bundle, a.index, a.plan, a.fund)),
    order: providersOfInvest(bundle).map((s) => s.id),
    theta: tieShareOf(bundle),
    plan: { amount: a.plan.amountNow, monthly: a.plan.monthly },
    reach: { amount: reach("amount_now"), monthly: reach("monthly_deposit") },
  };
}

/** F-131 over a window the person moved the map to: the areas there, on the prices kept for the plan's map. */
function windowOf(bundle: IndicesBundle, a: WindowAsk): WindowMap | null {
  const got = mapWindow({ ...mapInputs(bundle, a), window: a.window });
  surfaces.bound();
  return got;
}

/** F-131: the map for the plan, its switches looked for as far as the plan's sliders reach (P-05), a tie to the house the headline takes. */
function mapOf(bundle: IndicesBundle, a: MapAsk): MapAnswer {
  const map = accountMap(mapInputs(bundle, a));
  surfaces.bound();
  return map ? { kind: "map", map } : { kind: "unranked" };
}

/** How many views the worker keeps (`viewOf`): the page's own and the one before it, as its data. */
const KEPT_VIEWS = 2;
/** The views built last, each with the data and the request it is of. */
const views: { readonly bundle: IndicesBundle; readonly key: string; readonly view: InvestView }[] = [];

/**
 * The view of a plan on an index (`buildInvest`), kept: the view the page shows is the one it asked of this worker last, so a fund the
 * person types is put in it without a new run of every fund, and one not kept (a worker started again) is built again.
 */
function viewOf(bundle: IndicesBundle, a: ViewAsk): InvestView {
  const key = JSON.stringify([a.index, a.plan, a.yourBroker]);
  const kept = views.find((v) => v.bundle === bundle && v.key === key);
  if (kept) return kept.view;
  const view = buildInvest({ bundle, index: a.index, plan: a.plan, yourBroker: a.yourBroker });
  views.push({ bundle, key, view });
  if (views.length > KEPT_VIEWS) views.shift();
  return view;
}

/** A fund the person is typing, priced, and its difference over the dollar's range where its row will show one. */
function wayOf(bundle: IndicesBundle, a: WayAsk): WayAnswer | null {
  const withFund = withCustomEntries(bundle, [a.fund], a.customs);
  const way = fundWayAt({ bundle: withFund, index: a.index, plan: a.plan, fundId: a.fund.id });
  if (!way) return null;
  const view = viewWithFund({ bundle: withFund, index: a.index, plan: a.plan }, viewOf(bundle, a), way, a.editing);
  return { way, cross: crossAfter({ bundle: withFund, plan: a.plan, view, way, address: a.address, editing: a.editing, today: a.today }) };
}

/** The work of each kind, on the data it names. */
export const work: { [K in WorkKind]: (bundle: IndicesBundle, ask: Works[K]["ask"]) => Works[K]["answer"] } = {
  view: viewOf,
  changes: planChanges,
  map: mapOf,
  window: windowOf,
  way: wayOf,
};

/**
 * How many sets of data the worker keeps, the latest sent: the page's own and the one its last answer was worked out on. The page keeps the
 * same list of what it sent to each worker, letting go of the oldest the same way, and a worker reads messages in the order they were sent,
 * so a request that names its data by number always finds it there.
 */
export const KEPT_DATA = 2;

/** What the page sends the worker: a request on the data of its number, with the data the first time; every message is answered once. */
export type ToWorker = { readonly id: number; readonly data: number; readonly bundle?: IndicesBundle } & { [K in WorkKind]: { readonly kind: K; readonly ask: Works[K]["ask"] } }[WorkKind];

/** What the worker answers a request: its result, or the error it threw. */
export type FromWorker = { readonly id: number; readonly answer: Works[WorkKind]["answer"] } | { readonly id: number; readonly failed: string };
