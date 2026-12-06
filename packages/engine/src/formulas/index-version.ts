// F-92 (e): the version of the index a collected fund measures itself against, read from the index returns its own documents print, where
// those documents do not name the version (`benchmark.dividends` "unstated"). The reading is derived from the records each time they are
// loaded, never written into them, so it follows every refresh of the data.
import type { FundRecord } from "@finance-tool/schema";

/**
 * F-92 (e) conditions 2 and 3: the rounding two printed figures may differ by and still be one value, half a unit of the last decimal each
 * side prints, summed: 0.01 points where both print two decimals, 0.055 where one prints tenths. `decimals` is each record's printed
 * precision (`printedDecimals`).
 */
export const versionTolerance = (decimals: number, otherDecimals: number): number => 0.5 * 10 ** -decimals + 0.5 * 10 ** -otherDecimals;

/**
 * F-92 (e): the decimals a record prints its index returns to, the most any of its years shows (a figure printed "17.80" is held as 17.8,
 * so one year alone can understate it; the most among them does not overstate it).
 */
export function printedDecimals(years: readonly PrintedYear[]): number {
  return Math.max(0, ...years.map((y) => decimalsOf(y.tracking_pct)));
}

/** The decimals a number shows as it is held: 17.43 two, 17.4 one, 17 none. */
function decimalsOf(x: number): number {
  const t = String(Math.abs(x));
  if (t.includes("e")) throw new Error(`F-92 (e): ${x} is not a printed return`);
  const dot = t.indexOf(".");
  return dot < 0 ? 0 : t.length - dot - 1;
}

/** F-92 (e) condition 4: the fewest full years a record must share with a documented one for its printed returns to show its version. */
export const VERSION_MIN_YEARS = 3;

/**
 * F-92 (e) condition 3: the index provider's own rule on how its return versions are built, by index, which proves price ≤ net ≤ gross for
 * that index alone: S&P Dow Jones Indices' (ETF-40) for the S&P 500, MSCI's (ETF-49) for MSCI World and MSCI ACWI. On an index no such rule
 * covers (the NASDAQ-100, the Tel Aviv indices, an index the person added) the gross branch does not apply.
 */
export const INDEX_VERSIONS_RULE: Readonly<Record<string, string>> = { "index-sp500": "ETF-40", "index-msci-world": "ETF-49", "index-msci-acwi": "ETF-49" };

/** A year's index return as a record prints it, percent. */
interface PrintedYear {
  readonly year: number;
  readonly tracking_pct: number;
}

/** The version a record's printed index returns show beside one documented net record, with the full years they share. */
export interface PrintedVersion {
  readonly version: "net" | "gross";
  readonly years: number;
}

/**
 * F-92 (e) against one record whose own document names the net version: net where the printed index return equals the documented one
 * within the two records' rounding (`versionTolerance` of their `printedDecimals`) in every full year they share; gross where it is above
 * it by more than that in every such year, and only where the index's own rule on its versions is known (`grossProved`); null with fewer
 * than `VERSION_MIN_YEARS` shared years, or where the years are mixed (equal in some, above in others, or below in any).
 */
export function versionAgainstNet(printed: readonly PrintedYear[], net: readonly PrintedYear[], grossProved: boolean): PrintedVersion | null {
  const diffs = printed.flatMap((p) => {
    const n = net.find((x) => x.year === p.year);
    return n ? [p.tracking_pct - n.tracking_pct] : [];
  });
  if (diffs.length < VERSION_MIN_YEARS) return null;
  const tol = versionTolerance(printedDecimals(printed), printedDecimals(net));
  // a difference of the tolerance less a float's error is within it
  const eps = 1e-9;
  if (diffs.every((d) => Math.abs(d) <= tol + eps)) return { version: "net", years: diffs.length };
  if (grossProved && diffs.every((d) => d > tol + eps)) return { version: "gross", years: diffs.length };
  return null;
}

/**
 * What F-92 (e) reads of a record: the version, the provider's rule it rests on, the documented records that gave it, and the document of
 * the one that shares the most full years with it, with those years, its manager and the date its years were read.
 */
export type VersionRead = NonNullable<NonNullable<FundRecord["tracking_record"]>["benchmark"]["read"]>;

type VersionRecord = Pick<FundRecord, "id" | "exposure_id" | "currency" | "tracking_record" | "hedged" | "manager">;

/**
 * F-92 (e)'s assumption: a printed series under the index's name is one of the versions its provider names. A benchmark whose name marks
 * another series (a currency-hedged one, or one in local currencies) is neither read nor set beside another; no record's name marks one
 * today.
 */
const VARIANT_NAME = /hedged|local|ממוגן|מגודר|מנוטרל/i;

/**
 * F-92 (e) condition 1: a record whose own document names the net version of its index: `benchmark.dividends` "net" with the document that
 * says so (its own `source`, or a `page` of the record's report), with at least one full year.
 */
const documentedNet = (r: VersionRecord): boolean => {
  const t = r.tracking_record;
  return !!t && t.years.length > 0 && t.benchmark.dividends === "net" && t.benchmark.read === undefined && (t.benchmark.source !== undefined || t.benchmark.page !== undefined) && !VARIANT_NAME.test(t.benchmark.name);
};

/** Where a documented record names its net version: its benchmark's own document at its page, else its report at the benchmark's page. */
function namedIn(t: NonNullable<VersionRecord["tracking_record"]>): Pick<VersionRead, "source" | "page"> {
  const b = t.benchmark;
  if (b.source) return { source: b.source, ...(b.page !== undefined ? { page: b.page } : {}) };
  const page = b.page ?? t.page;
  return { source: t.source, ...(page !== null && page !== undefined ? { page } : {}) };
}

/**
 * F-92 (e) over the records: for each record whose documents do not name its index's version, the version its printed index returns show
 * beside every documented net record on the same index in the same currency (`versionAgainstNet`). Each documented record that shares
 * enough years gives its answer; the reading stands where at least one gives one and none gives the other, and names those that gave it.
 * A record no documented one answers, or one two answer apart, stays unstated.
 */
export function indexVersionsRead(records: readonly VersionRecord[]): ReadonlyMap<string, VersionRead> {
  const out = new Map<string, VersionRead>();
  for (const r of records) {
    const t = r.tracking_record;
    if (!t || t.benchmark.dividends !== "unstated" || t.years.length === 0 || VARIANT_NAME.test(t.benchmark.name)) continue;
    const rule = INDEX_VERSIONS_RULE[r.exposure_id];
    const answers = records
      // the same index, in the same currency, hedged alike: a hedged fund prints its index's return in the index's own currency, an
      // unhedged one in the fund's
      .filter((x) => x.id !== r.id && x.exposure_id === r.exposure_id && x.currency === r.currency && (x.hedged === true) === (r.hedged === true) && documentedNet(x))
      .flatMap((x) => {
        const v = versionAgainstNet(t.years, x.tracking_record?.years ?? [], rule !== undefined);
        return v ? [{ id: x.id, ...v }] : [];
      });
    const versions = new Set(answers.map((a) => a.version));
    const version = [...versions][0];
    if (versions.size !== 1 || !version) continue;
    // the net branch rests on no rule of the provider's: returns equal to a documented net version's are that version's, whatever else it
    // computes, so it cites none; the gross branch rests on the provider's rule and cites it
    const from = answers.map((a) => a.id).sort();
    // the label links the document of the record that shares the most years with it, the first by id among equals, and says those years
    const best = [...answers].sort((a, b) => b.years - a.years || a.id.localeCompare(b.id))[0];
    const ref = best && records.find((x) => x.id === best.id);
    const named = ref?.tracking_record;
    if (!best || !ref || !named) continue;
    out.set(r.id, { dividends: version, rule_ids: version === "gross" && rule ? [rule] : [], from, years: best.years, ...namedIn(named), manager: ref.manager, checked: named.checked });
  }
  return out;
}

/**
 * The records with F-92 (e)'s reading on each record it reads (`benchmark.read`), every other record as it is: what the site loads, so the
 * engine and every page read one version for each fund.
 */
export function withIndexVersionsRead<R extends VersionRecord>(records: readonly R[]): readonly R[] {
  const read = indexVersionsRead(records);
  if (read.size === 0) return [...records];
  return records.map((r) => {
    const v = read.get(r.id);
    const t = r.tracking_record;
    return v && t ? { ...r, tracking_record: { ...t, benchmark: { ...t.benchmark, read: v } } } : r;
  });
}
