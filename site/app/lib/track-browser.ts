// The track browser (D54): every company's tracks of one product, grouped by company or by what the money is
// invested in, with a filter, a search and a sort. The loader ships each product's tracks compactly (`TbData`, built by
// `track-browser.server.ts`); this expands one product into the value objects the page shows, then filters, sorts and groups them.
// Pure: no React, no storage. Nothing here ranks a track: the sort is the person's action on a sourced column, and the order of the
// groups is a way to read the list (F-99, F-100).
import { companyAssets, groupFeeRange, kindStockMedian } from "@finance-tool/engine";
import { trackPath } from "./site-paths";
import { trackBrowser as t } from "../copy";
import { exposureShares, type CompactHoldings, type ExposureShares, type HoldingsTemplate } from "./track-exposure";
import { trackLabels, youngerThanYears } from "./track-labels";
import { kindLabel, kindWordSet, nameAddsToKind, nameSaysKind, normName, shortTrackNames } from "./track-names";
import { countPhrase, fmt, heCollator } from "./format";
import { normalize } from "./normalize";
import type { ListSort } from "./list-sort";
import { computed, depositFeeNoneByRule, expandFee, numberOf, type CompactFee, type SiteValue } from "./value";
import { defined } from "@finance-tool/schema";

/** The six products with tracks of the regulator's, in the order of the chips; the first one the page opens with is `defaultProduct`. */
export const trackProductIds: readonly string[] = ["provident-for-annuity", "ira-provident", "keren-hishtalmut", "ira-hishtalmut", "kupat-gemel-lehashkaa", "pension-comprehensive", "pension-general", "child-savings-provident"];
export const defaultProduct: string = "kupat-gemel-lehashkaa";
/** The product whose fee figure is what members over 21 paid, averaged over the whole track (CS OQ9). */
export const CHILD_SAVINGS = "child-savings-provident";

// ---------------------------------------------------------------- what the loader ships

/** One track, as shipped. Short keys: a product holds up to 182 of these. */
export interface TbRow {
  readonly f: number; // fund id
  readonly c: number; // index into `companies`
  readonly n: string; // the name as the regulator's file writes it
  readonly sub: string; // SUB_SPECIALIZATION, as written
  readonly sp: string; // SPECIALIZATION
  readonly inc: string | null; // inception date
  readonly b: CompactFee; // average fee from savings
  readonly d: CompactFee; // average fee from deposits
  readonly h: CompactHoldings | null; // assets, stock exposure, currency exposure (NIS millions at the period end)
  readonly y3: CompactFee | null; // average annual yield, 3 years
  readonly y5: CompactFee | null; // average annual yield, 5 years
  readonly s?: 1; // a self-managed (IRA) fund: each member directs its money (IRA-01), so it has no one yield to show
  readonly jo?: string; // the open question that holds whether new members may join (`joining_open`)
}

export interface TbTemplates {
  readonly balance: SiteValue;
  readonly deposit: SiteValue;
  readonly holdings: HoldingsTemplate | null;
  readonly y3: SiteValue | null;
  readonly y5: SiteValue | null;
}

export interface TbProduct {
  readonly id: string;
  readonly name: string;
  /** A type the site has no guide or tracks page for (a company's page only): its id is the regulator's type. */
  readonly noPage?: true;
  readonly dataset: "gemelnet" | "pensia-net";
  /** The report period of this product's tracks ("2026-09"). */
  readonly period: string;
  readonly templates: TbTemplates;
  readonly rows: TbRow[];
}

export interface TbData {
  readonly today: string;
  /** The month the regulator's figures are as of ("2026-09"). */
  readonly reportPeriod: string;
  /** The calendar year the fee averages belong to, as a sourced text value (its sheet is the fee average's), or null. */
  readonly feeYear: SiteValue | null;
  /** The report period as a sourced value (the page's line, with the stale clock). */
  readonly period: SiteValue;
  /** The companies that have a track in any of the products: the short name the site calls them, the legal name, the address of the page. */
  readonly companies: { readonly id: string; readonly name: string; readonly fullName: string }[];
  readonly products: TbProduct[];
}

// ---------------------------------------------------------------- one product, expanded

export interface TbTrack {
  readonly id: number;
  /** The regulator's file the track is in: where its fund number links. */
  readonly dataset: TbProduct["dataset"];
  /** Index into `TbData.companies`. */
  readonly company: number;
  readonly companyName: string;
  /** The name as the regulator's file writes it: the search matches it, the track page shows it. */
  readonly fullName: string;
  /** The name without the words every track of its company begins with (lib/track-names.ts). */
  short: string;
  /** The regulator's kind (SUBSPECIALIZATION) as the page words it, "" for a product without kinds. */
  sub: string;
  /** The regulator's kind (SPECIALIZATION). */
  readonly kind: string;
  readonly isNew: boolean;
  /** The inception date and the report period: what the labels beside the name read (lib/track-labels.ts). */
  readonly inception: string | null;
  readonly reportPeriod: string;
  /** The open question that holds whether new members may join, or null: the labels beside the name say so. */
  readonly joiningOpen: string | null;
  readonly fee: SiteValue;
  readonly deposit: SiteValue;
  readonly exposure: ExposureShares | null;
  readonly assets: SiteValue | null;
  readonly y3: SiteValue | null;
  readonly y5: SiteValue | null;
  /** The track is younger than the window: its empty yield says "less than N years" and not "not reported". */
  readonly young3: boolean;
  readonly young5: boolean;
  /** A self-managed (IRA) fund: each member directs its money (IRA-01); its yields are not shown, its cell says why. */
  readonly selfManaged: boolean;
  /** F-87, for the order of the kinds and the sort. */
  readonly stock: number | null;
  /** Its company has another track of the same kind in this product: in the one list of a kind, its name tells the two apart. */
  twin: boolean;
  readonly href: string;
}

export interface TbCompany {
  readonly index: number;
  readonly id: string;
  readonly name: string;
  readonly fullName: string;
  readonly tracks: TbTrack[];
  /** F-99, over every track of the company in this product, whatever the filter. */
  readonly assets: SiteValue | null;
}

export interface TbKind {
  readonly sub: string;
  readonly kind: string;
  readonly count: number;
  /** The median of F-87 over the kind's tracks (F-100). */
  readonly median: number | null;
}

export interface ProductView {
  readonly id: string;
  readonly name: string;
  readonly noPage?: true;
  readonly dataset: TbProduct["dataset"];
  readonly hasKinds: boolean;
  readonly tracks: TbTrack[];
  /** In the order of the groups by company: the company with the most assets in this product first. */
  readonly companies: TbCompany[];
  /** In the order of the groups by kind: the highest median stock share first. */
  readonly kinds: TbKind[];
}


export function buildProductView(data: TbData, productId: string): ProductView | null {
  const p = data.products.find((x) => x.id === productId);
  if (!p) return null;
  const tpl = p.templates;
  const tracks: TbTrack[] = p.rows.map((r) => {
    const exposure = exposureShares(r.h, tpl.holdings, p.period, data.today);
    const co = defined(data.companies[r.c], "data.companies[r.c] is there");
    return {
      id: r.f,
      dataset: p.dataset,
      company: r.c,
      companyName: co.name,
      fullName: r.n,
      short: r.n,
      sub: kindLabel(r.sub),
      kind: r.sp.trim(),
      isNew: trackLabels({ inception: r.inc, reportPeriod: p.period }).includes("new"),
      inception: r.inc,
      reportPeriod: p.period,
      joiningOpen: r.jo ?? null,
      fee: expandFee(r.b, tpl.balance),
      deposit: expandFee(r.d, tpl.deposit),
      exposure,
      assets: r.h && tpl.holdings ? expandFee(r.h.assets, tpl.holdings.assets) : null,
      y3: r.y3 && tpl.y3 ? expandFee(r.y3, tpl.y3) : null,
      y5: r.y5 && tpl.y5 ? expandFee(r.y5, tpl.y5) : null,
      young3: youngerThanYears(r.inc, p.period, 3),
      young5: youngerThanYears(r.inc, p.period, 5),
      selfManaged: r.s === 1,
      stock: numberOf(exposure?.stock),
      twin: false,
      href: trackPath(co.id, r.f),
    };
  });
  const hasKinds = tracks.some((x) => x.sub !== "");

  // one kind written two ways ("עוקב מדדים - גמיש", "עוקב מדדים גמיש") is one group, under the spelling most of its tracks use
  const spellings = new Map<string, Map<string, number>>();
  for (const x of tracks) if (x.sub) {
    const m = spellings.get(normName(x.sub)) ?? new Map<string, number>();
    spellings.set(normName(x.sub), m.set(x.sub, (m.get(x.sub) ?? 0) + 1));
  }
  for (const x of tracks) if (x.sub) x.sub = [...spellings.get(normName(x.sub))!.entries()].toSorted((a, b) => b[1] - a[1] || heCollator.compare(a[0], b[0]))[0]![0];
  const bySub = new Map<string, TbTrack[]>();
  for (const x of tracks) if (x.sub) bySub.set(x.sub, [...(bySub.get(x.sub) ?? []), x]);
  for (const list of bySub.values()) for (const x of list) x.twin = list.some((y) => y !== x && y.company === x.company);
  // F-100: the kinds from the highest median stock share to the lowest, ties by the number of tracks, a kind with no share last
  const kinds: TbKind[] = [...bySub.entries()]
    .map(([sub, list]) => ({ sub, kind: defined(list[0], "list[0] is there").kind, count: list.length, median: kindStockMedian(list.map((x) => x.stock)) }))
    .toSorted((a, b) => (b.median ?? -1) - (a.median ?? -1) || b.count - a.count || heCollator.compare(a.sub, b.sub));

  const kindWords = kindWordSet(kinds.map((k) => k.sub));
  const byCompany = new Map<number, TbTrack[]>();
  for (const x of tracks) byCompany.set(x.company, [...(byCompany.get(x.company) ?? []), x]);
  const companies: TbCompany[] = [...byCompany.entries()].map(([index, list]) => {
    const co = defined(data.companies[index], "data.companies[index] is there");
    const short = shortTrackNames(co.name, list.map((x) => ({ key: x.id, name: x.fullName })), kindWords);
    for (const x of list) x.short = short.get(x.id) ?? x.fullName;
    const sum = companyAssets(list.map((x) => numberOf(x.assets)));
    const inputs = Object.fromEntries(list.filter((x) => x.assets).map((x) => [`${x.fullName} (${x.id})`, defined(x.assets, "x.assets is there")]));
    // `S = Σ A_i`, each track that reported its assets one of the terms; one that did not adds nothing and is listed beside them
    const working = { kind: "formula", entry: "F-99", line: 0, symbols: {}, terms: "A_i" } as const;
    return { index, id: co.id, name: co.name, fullName: co.fullName, tracks: list, assets: computed(sum, "nis_millions", "F-99", inputs, { today: data.today, about: `${t.about.assets} ${p.name}`, working }) };
  });
  // F-99: the company with the most assets in this product first, ties by name
  companies.sort((a, b) => (numberOf(b.assets) ?? -1) - (numberOf(a.assets) ?? -1) || heCollator.compare(a.name, b.name));
  return { id: p.id, name: p.name, ...(p.noPage ? { noPage: p.noPage } : {}), dataset: p.dataset, hasKinds, tracks, companies, kinds };
}

/** The glossary terms behind the "?" of the column heads, by their Hebrew names: only where the card says what the head leaves out (an
 * average, not anyone's price; the money of all the savers together). The loader ships these cards. `fee` and `depositFee` are the
 * regulator's averages the fee columns show; `savingsCard` and `depositCard` are the fees themselves, each card for the products it names;
 * `direct` is what comes on top of the fee from the savings, which a company page's savings fee "?" says the column leaves out (PF-10). */
export const HELP_TERMS = {
  fee: "שיעור דמי ניהול ממוצעת שנתי – נכסים",
  depositFee: "שיעור דמי ניהול ממוצעת- הפקדות",
  savingsCard: "דמי ניהול מחיסכון",
  depositCard: "דמי ניהול מהפקדה",
  exposure: 'חשיפה למניות ולמט"ח',
  assets: "יתרת נכסים לסוף תקופה",
  direct: "הוצאות ישירות בשל ביצוע עסקאות",
} as const;

/**
 * The cards a fee column's "?" opens, by their Hebrew names: first the regulator's average the column shows (what the figure is: what the
 * product's savers were charged on average, not a price offered), then the fee's own card where that card names the product (`wrappers`
 * gives a card's products; a card that does not name the product is left out, so no card speaks of a fee the product may not charge).
 */
export function feeMarkTerms(side: "savings" | "deposit", product: string, wrappers: (term: string) => readonly string[] | undefined): string[] {
  const [average, card] = side === "savings" ? [HELP_TERMS.fee, HELP_TERMS.savingsCard] : [HELP_TERMS.depositFee, HELP_TERMS.depositCard];
  return [average, ...((wrappers(card)?.includes(product)) === true ? [card] : [])];
}

// ---------------------------------------------------------------- filter, sort, group

/** "company": the tracks under their companies' headings; "kind": one kind chosen, its tracks of every company in one list. */
export type GroupBy = "company" | "kind";
export type SortId = "name" | "fee" | "dep" | "stock" | "assets";

/** What each column head sorts by. `natural` is the direction the first click gives: 1 smallest first (the lowest fee, A to ת), -1 largest first (the most stocks, the largest assets). */
export const SORTS: Record<SortId, { readonly natural: 1 | -1 }> = {
  name: { natural: 1 },
  fee: { natural: 1 },
  dep: { natural: 1 },
  stock: { natural: -1 },
  assets: { natural: -1 },
};

export const SORT_IDS = Object.keys(SORTS) as SortId[];

export type SortState = ListSort<SortId>;

export const defaultSort: SortState = { id: "fee", dir: 1 };

/** Whether the column's values run from small to large in the current order (the arrow's direction). */
export const ascending = (s: SortState): boolean => s.dir * SORTS[s.id].natural === 1;

const keyOf = (x: TbTrack, id: SortId): number | null => {
  if (id === "fee") return numberOf(x.fee);
  // a fee from deposits the rule says the product has none of (PF-06) is 0, as the calculations take it; one not reported stays empty
  if (id === "dep") return depositFeeNoneByRule(x.deposit) ? 0 : numberOf(x.deposit);
  if (id === "stock") return x.stock;
  if (id === "assets") return numberOf(x.assets);
  return null;
};

/**
 * Order the tracks. A missing figure goes last in either direction; ties fall back to the lower fee, then the company, then the name.
 * `by`: the name column sorts the short names under a company's heading and the company names under a kind's.
 */
export function sortTracks(list: readonly TbTrack[], s: SortState, by: GroupBy): TbTrack[] {
  const d = s.dir * SORTS[s.id].natural;
  const tie = (a: TbTrack, b: TbTrack): number => (numberOf(a.fee) ?? 1e9) - (numberOf(b.fee) ?? 1e9) || heCollator.compare(a.companyName, b.companyName) || heCollator.compare(a.short, b.short) || a.id - b.id;
  if (s.id === "name") {
    const label = (x: TbTrack): string => (by === "company" ? x.short : x.companyName);
    return [...list].toSorted((a, b) => d * heCollator.compare(label(a), label(b)) || tie(a, b));
  }
  return [...list].toSorted((a, b) => {
    const x = keyOf(a, s.id);
    const y = keyOf(b, s.id);
    if (x === null || y === null) return x === null && y === null ? tie(a, b) : x === null ? 1 : -1;
    return d * (x - y) || tie(a, b);
  });
}

/**
 * The columns whose head sorts in this grouping: those whose figure differs between the tracks of at least one group, since the sort
 * acts inside each group ("sorting by דמי ניהול doesnt work" on the pension products, whose fee is the fund's
 * own, one for all its tracks; and no study fund has a fee from deposits). The name always sorts. A chosen kind is one of the groups by
 * kind; the heads do not change with it, so a column whose figures are equal in that kind still sorts (nothing moves).
 */
export function sortableIn(view: ProductView, by: GroupBy): ReadonlySet<SortId> {
  const groups = new Map<string | number, TbTrack[]>();
  for (const x of view.tracks) {
    const g = by === "company" ? x.company : x.sub;
    groups.set(g, [...(groups.get(g) ?? []), x]);
  }
  const out = new Set<SortId>(["name"]);
  for (const id of ["fee", "dep", "stock", "assets"] as const) {
    // a missing figure is last either way, so only reported figures that differ give an order
    if ([...groups.values()].some((list) => new Set(list.map((x) => keyOf(x, id)).filter((k) => k !== null)).size > 1)) out.add(id);
  }
  return out;
}

/** The sort in force: the one chosen, or, where its column does not sort here, the first that does of fee, stock, assets, name. */
export function sortInForce(chosen: SortState, sortable: ReadonlySet<SortId>): SortState {
  if (sortable.has(chosen.id)) return chosen;
  const id = defined((["fee", "stock", "assets", "name"] as const).find((x) => sortable.has(x)), "([\"fee\", \"stock\", \"assets\", \"name\"] as const).find((x) => so is there");
  return { id, dir: 1 };
}

/** A name or a search as the list compares them: the site search's normalisation (niqqud, final letters, quotes), then no spaces, quotes or dashes. */
const searchKey = (s: string): string => normName(normalize(s));

/** Whether a track answers the search: its fund number, its name, its company's short or full name. */
export function matchesSearch(x: TbTrack, company: TbCompany | undefined, q: string): boolean {
  const n = searchKey(q.trim());
  if (!n) return true;
  return String(x.id).includes(n) || [x.fullName, x.companyName, company?.fullName ?? ""].some((name) => searchKey(name).includes(n));
}

export function filterTracks(view: ProductView, query: { readonly kind: string; readonly q: string }): TbTrack[] {
  const byIndex = new Map(view.companies.map((c) => [c.index, c]));
  return view.tracks.filter((x) => (!query.kind || x.sub === query.kind) && matchesSearch(x, byIndex.get(x.company), query.q));
}

export interface TbGroup {
  readonly key: string;
  readonly by: GroupBy;
  /** The company, or the kind. */
  readonly title: string;
  /** The company's page. */
  readonly companyId?: string;
  /** The tracks shown, in the chosen order. */
  readonly tracks: TbTrack[];
  /** The tracks of the group before the filter (a company's own). */
  readonly total: number;
  /** F-99: a company's assets in this product. */
  readonly assets: SiteValue | null;
  /** F-100: the lowest and the highest fee among the shown tracks, null when none reported one. */
  readonly fees: { readonly low: SiteValue; readonly high: SiteValue } | null;
}

/** F-100's fee range of a group's shown tracks as two computed values over the fees it read. `about`: the sheets' headers, the group's by default. */
export function feeRangeOf(list: readonly TbTrack[], today: string, about: { readonly low: string; readonly high: string } = { low: t.about.feeLow, high: t.about.feeHigh }): TbGroup["fees"] {
  const range = groupFeeRange(list.map((x) => numberOf(x.fee)));
  if (!range) return null;
  const inputs = Object.fromEntries(list.filter((x) => numberOf(x.fee) !== null).map((x) => [`${x.companyName}: ${x.fullName} (${x.id})`, x.fee]));
  const make = (value: number, header: string): SiteValue => computed(value, "pct_per_year", "F-100", inputs, { today, about: header });
  return { low: make(range.low, about.low), high: make(range.high, about.high) };
}

/** The groups of the shown tracks, in their order, without the groups left empty. `sorted` is already in the chosen order. */
export function buildGroups(view: ProductView, sorted: readonly TbTrack[], by: GroupBy, today: string): TbGroup[] {
  if (by === "company" || !view.hasKinds) {
    const bucket = new Map<number, TbTrack[]>();
    for (const x of sorted) bucket.set(x.company, [...(bucket.get(x.company) ?? []), x]);
    return view.companies
      .filter((c) => bucket.has(c.index))
      .map((c) => ({ key: `c:${c.id}`, by: "company" as const, title: c.name, companyId: c.id, tracks: defined(bucket.get(c.index), "bucket.get(c.index) is there"), total: c.tracks.length, assets: c.assets, fees: feeRangeOf(defined(bucket.get(c.index), "bucket.get(c.index) is there"), today) }));
  }
  const bucket = new Map<string, TbTrack[]>();
  for (const x of sorted) bucket.set(x.sub, [...(bucket.get(x.sub) ?? []), x]);
  return view.kinds
    .filter((k) => bucket.has(k.sub))
    .map((k) => ({ key: `k:${k.sub}`, by: "kind" as const, title: k.sub, tracks: defined(bucket.get(k.sub), "bucket.get(k.sub) is there"), total: k.count, assets: null, fees: feeRangeOf(defined(bucket.get(k.sub), "bucket.get(k.sub) is there"), today) }));
}

/** Whether a row under a company's heading shows its kind as a chip: its short name does not say it already. */
export const showsKindChip = (x: TbTrack): boolean => Boolean(x.sub) && !nameSaysKind(x.short, x.sub);

/** Whether a row in the one list of a kind shows its short name under the company: only to tell apart two tracks of one company in
 *  that kind (a name that only says the kind again, "עוקב S&P 500" under the S&P 500 kind, is not wanted). */
export const showsShortName = (x: TbTrack): boolean => x.twin && nameAddsToKind(x.short, x.sub);

/** The yield's empty word: "אין" for a track younger than the window, written beside the window (shorter than "פחות מ־3 שנים"), else "not reported". */
export function missingYield(x: TbTrack, years: 3 | 5): string {
  if (x.selfManaged) return t.yield.selfManaged;
  return (years === 3 ? x.young3 : x.young5) ? t.yield.young : t.yield.missing;
}

// ---------------------------------------------------------------- the words of the page

/** "אין מסלולים", "מסלול אחד", "שני מסלולים", "16 מסלולים". */
export function tracksPhrase(k: number): string {
  return countPhrase(k, { zero: t.count.tracksNone, one: t.count.tracksOne, two: t.count.tracksTwo, many: t.count.tracksMany });
}

/** An amount in NIS millions as the page writes it: "19.14 מיליארד ₪" from a thousand million up (`fmt.nisBillions`), else "850 מיליון ₪". */
export function assetsText(millions: number): string {
  return millions >= 1000 ? fmt.nisBillions(millions * 1e6) : `${fmt.decimals(millions, 0, { isolate: false })} ${t.assets.million}`;
}

