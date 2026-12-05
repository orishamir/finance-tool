// A fund's gap to its index from its own reports, and the dollar against the shekel from the ECB's month-end rates (the index page's hedged and unhedged funds).
// Pure functions; the page supplies the records.

export interface GapYear {
  readonly year: number;
  /** The fund's return in the calendar year, percent. */
  readonly fund_pct: number;
  /** Its tracking asset's return in the same year, percent. */
  readonly tracking_pct: number;
  /**
   * The fees charged that year, percent of average net assets (an Israeli annual report's "הוצאות שנפרעו מנכסי הקרן"): fixed and variable
   * management and trustee. Omitted where the document prints no such table (a foreign fund's): F-92 (b) then uses today's listed fees.
   */
  readonly fees_charged?: { readonly fixed: number; readonly variable: number; readonly trustee: number };
}

/** F-92 (b) The fees `c_y` charged in a year, as a fraction: the year's own when the record has them, else `fees` (today's listed fees). */
export function feesInYear(y: GapYear, fees: number): number {
  const c = y.fees_charged;
  return c ? (c.fixed + c.variable + c.trustee) / 100 : fees;
}

/** F-92 (b) The year's shortfall beyond the fees charged that year, as a fraction: `−(u_y − t_y)/100 − c_y`. */
const beyondInYear = (y: GapYear, fees: number) => -(y.fund_pct - y.tracking_pct) / 100 - feesInYear(y, fees);

/** A record's yearly figures as `tracking_record` holds them, with the benchmark the document names (data-schema §3.5). */
export interface TrackingRecordLike {
  readonly years: readonly GapYear[];
  readonly benchmark: { readonly name: string; readonly dividends: "net" | "gross" | "unstated"; readonly read?: { readonly dividends: "net" | "gross"; readonly rule_ids: readonly string[]; readonly from: readonly string[] } };
}

/**
 * F-92 (d) The years a record's gap and A-07 rest on: every full year its report prints, whatever version of the index it names, since a
 * gap is never dropped for its version; `comparedGapOf` reads them at that version's reading (net, gross, or, where no official document
 * states it, the net reading). Null for a record with no year (never an empty list, so no guard that reads "compared" passes on nothing).
 */
export function comparedYears(record: TrackingRecordLike | undefined): readonly GapYear[] | null {
  return record && record.years.length > 0 ? record.years : null;
}

/**
 * F-95's gaps: whether a record's years count in a kind's gap, its return less its index set beside other funds' as they are, with no
 * reading of the version between them: only against an index its documents name net, the version every fund on a foreign index with both
 * kinds is measured against, so a gross or unstated index does not set one fund against another kind of index (F-92 (d) reads them all).
 */
export function kindGapCounted(record: TrackingRecordLike | undefined): boolean {
  return comparedYears(record) !== null && record?.benchmark.dividends === "net";
}

/**
 * F-92 (a) The gap to the index ("מול המדד"): the mean over the full years of the fund's return less its tracking asset's, in percent a
 * year, after every cost the fund bore. Positive: the fund did better than its index. Null with no full year.
 */
export function gapToIndex(years: readonly GapYear[]): number | null {
  if (years.length === 0) return null;
  return years.reduce((a, y) => a + (y.fund_pct - y.tracking_pct), 0) / years.length;
}

/**
 * F-92 (b) A-07 from the reports (the site's convention): what the fund fell short of its index beyond the
 * fees it charged, as an annual fraction, each year set against that year's own fees: `A-07 = max(0, mean_y(−(u_y − t_y)/100 − c_y))`.
 * `c_y` is the year's `fees_charged` (fixed, variable and trustee), and `fees`, the fund's listed fees today as a fraction, stands in for a
 * year without them (a foreign fund's document prints one year's fee). Forward, the fund costs today's listed fixed and trustee fees, the
 * variable fee of `variableForward` (the mean charged in the years at today's rate; else the listed rate), plus A-07. A fund that
 * did at least as well as its fees imply takes 0: a past lead is not counted as a gain (a fund with a short record could not earn one,
 * and a negative fund cost would break F-91's bars). Null with no full year.
 */
export function trackingBeyondFees(years: readonly GapYear[], fees: number): number | null {
  const s = shortfallBeyondFees(years, fees);
  return s === null ? null : Math.max(0, s);
}

/** F-92 (b)'s mean shortfall beyond the fees charged, before its floor: `mean_y(−(u_y − t_y)/100 − c_y)`, which F-133 (b) raises. Null with no full year. */
export function shortfallBeyondFees(years: readonly GapYear[], fees: number): number | null {
  if (years.length === 0) return null;
  return years.reduce((a, y) => a + beyondInYear(y, fees), 0) / years.length;
}

/**
 * F-92 (a) What a person said of a fund they typed that a record's `tracking_record` says: how the index it measures itself against counts
 * dividends (`unstated` where they were not sure), and its gap `G` to that index, percent a year after every cost the fund bore, null where
 * they gave none; and, where they gave the index's gross return beside the net returns the gap was worked out from, what the net version
 * took off in those years (`deduction`, F-133 (f), percent a year), null where they gave none.
 */
export interface EnteredTracking {
  readonly benchmark: TrackingRecordLike["benchmark"]["dividends"];
  readonly gap: number | null;
  readonly deduction: number | null;
}

/**
 * F-92 (a) A typed fund's gap from the fund's and its index's cumulative returns over one period its own document prints, percent, and the
 * period's length in years, each annualised by compounding: `G = ((1 + U)^(1/n) − (1 + T)^(1/n)) × 100`, percent a year. Null for a period
 * of no length.
 */
export function gapOverPeriod(fundPct: number, indexPct: number, years: number): number | null {
  if (years <= 0) return null;
  const yearly = (pct: number) => Math.pow(1 + pct / 100, 1 / years);
  return (yearly(fundPct) - yearly(indexPct)) * 100;
}

/**
 * F-92 (b) for an entered gap: the shortfall beyond the fees, before its floor, `−G/100 − c`, with `c` today's listed fees as a fraction, as
 * a foreign record's years are set against them; the same as `shortfallBeyondFees` over years whose mean is `G` and that print no fees.
 */
export const shortfallOfGap = (gap: number, fees: number): number => -gap / 100 - fees;

/** The first calendar year wholly at a rate in force from `since` (YYYY-MM-DD): its own year when it starts on 1 January, else the next. */
export const firstFullYear = (since: string): number => Number(since.slice(0, 4)) + (since.slice(5) === "01-01" ? 0 : 1);

/**
 * F-92 (b) The variable management fee counted forward, as an annual fraction: the mean of the variable fee charged (`fees_charged.variable`)
 * over the record's years charged at today's listed rate, in place of that rate; null where there is none, and the listed rate stands.
 * A-07 is measured against the fees charged each year, the variable fee among them, so counting the listed rate in full on top counts it
 * twice (Kesem 5139696, paid back 0.215% in 2025 at a 0.3% rate, was 2.635% a year forward against a 2.12-point shortfall). The fee is paid
 * back to the fund on a day its gap is negative, at the published rate (ETF-14); how the positive fee is charged each prospectus says for
 * its own funds (ETF-14 open question 8). Counting only the years at today's rate is the site's convention:
 * Meitav 5124573 charged 0% from 2022 to 2025 at a 0% rate and is at 0.3% from 1.1.2026.
 * `since` is the day today's rate came into force, as the report's table "שינויים במאפייני הקרן" prints it (`variable_rate_since`): null
 * when it prints no change of the variable fee, and every year counts; else the years from the first whole calendar year at that rate.
 * `undefined` (not read; a foreign record, whose document prints no yearly fees) gives null.
 */
export function variableForward(years: readonly GapYear[], since: string | null | undefined): number | null {
  const at = variableForwardYears(years, since);
  return at ? at.reduce((a, y) => a + y.fees_charged!.variable, 0) / at.length / 100 : null;
}

/** The years `variableForward` takes its mean over (a sheet lists these and no others); null where it gives null. */
export function variableForwardYears(years: readonly GapYear[], since: string | null | undefined): readonly GapYear[] | null {
  if (since === undefined || years.some((y) => !y.fees_charged)) return null;
  const at = since === null ? years : years.filter((y) => y.year >= firstFullYear(since));
  return at.length === 0 ? null : at;
}

export interface RatePoint {
  /** The month end, YYYY-MM-DD, as the series dates it. */
  readonly date: string;
  /** Shekels per one dollar on that day (F-84's cross rate). */
  readonly rate: number;
}

/**
 * F-93 (a) The dollar's change against the shekel in each full calendar year: December's rate over the previous December's, less 1,
 * in percent. `points` are month ends, oldest first.
 */
export function yearlyChanges(points: readonly RatePoint[]): readonly { readonly year: number; readonly pct: number }[] {
  const dec = points.filter((p) => p.date.slice(5, 7) === "12");
  const out: { year: number; pct: number }[] = [];
  for (let i = 1; i < dec.length; i++) {
    const a = dec[i - 1]!, b = dec[i]!;
    if (Number(b.date.slice(0, 4)) === Number(a.date.slice(0, 4)) + 1) out.push({ year: Number(b.date.slice(0, 4)), pct: (b.rate / a.rate - 1) * 100 });
  }
  return out;
}

/**
 * F-93 (b) The average yearly change over every stretch of `years` whole years that starts at a month end: `(r_{t+12H} / r_t)^(1/H) − 1`,
 * in percent; the lowest, the highest and how many stretches. Null when the series is shorter than one stretch.
 */
export function stretchRange<P extends RatePoint>(points: readonly P[], years: number): { readonly low: number; readonly high: number; readonly count: number; readonly from: string; readonly to: string; readonly lowAt: Stretch<P>; readonly highAt: Stretch<P> } | null {
  const h = Math.round(years);
  if (h < 1) return null;
  const k = 12 * h;
  let low = Infinity, high = -Infinity, count = 0, lowI = 0, highI = 0;
  for (let i = 0; i + k < points.length; i++) {
    const c = (Math.pow(points[i + k]!.rate / points[i]!.rate, 1 / h) - 1) * 100;
    if (c < low) [low, lowI] = [c, i];
    if (c > high) [high, highI] = [c, i];
    count++;
  }
  const at = (i: number): Stretch<P> => ({ start: points[i]!, end: points[i + k]! });
  return count === 0 ? null : { low, high, count, from: points[0]!.date, to: points[points.length - 1]!.date, lowAt: at(lowI), highAt: at(highI) };
}

/** The month ends a stretch's change is measured between: `r_t` and `r_{t+12H}`. */
export interface Stretch<P extends RatePoint = RatePoint> {
  readonly start: P;
  readonly end: P;
}

export interface KindFund {
  readonly hedged: boolean;
  readonly years: readonly GapYear[];
  /** The record's years count in its kind's gap (`kindGapCounted`); false leaves them out of the gaps, never out of the returns. Omitted: counted. */
  readonly compared?: boolean;
}

/** The lowest and highest of a kind's funds in a year, and how many funds. */
export interface Spread {
  readonly low: number;
  readonly high: number;
  readonly count: number;
}

export interface KindYear {
  readonly year: number;
  /** The dollar against the shekel that calendar year (F-93), percent. */
  readonly dollar: number;
  /** The index in its own currency: the hedged funds' tracking asset, percent. */
  readonly index: number;
  readonly unhedged: Spread;
  readonly hedged: Spread;
}

export interface KindRecord {
  /** Oldest first: the years with a report of each kind and a full year of the dollar. */
  readonly years: readonly KindYear[];
  /** The years compounded, over the funds of each kind with every one of them; null with one year, or a kind with no such fund. */
  readonly together: { readonly dollar: number; readonly index: number; readonly unhedged: Spread; readonly hedged: Spread } | null;
  /** Each kind's return less its index over those years, in points: every fund-year whose record counts in its kind's gap (`kindGapCounted`); null for a kind with none. */
  readonly gaps: { readonly unhedged: Spread | null; readonly hedged: Spread | null };
  /** The year the index fell as the dollar rose the most, and the year it rose as the dollar fell the most; null without one. */
  readonly fell: KindYear | null;
  readonly rose: KindYear | null;
}

const spread = (xs: readonly number[], count = xs.length): Spread => ({ low: Math.min(...xs), high: Math.max(...xs), count });
const compound = (xs: readonly number[]) => (xs.reduce((a, x) => a * (1 + x / 100), 1) - 1) * 100;

/**
 * F-95 What each kind of fund did in the same years, from the funds' own reports and the dollar's yearly change (F-93). Nothing here is
 * about the future or depends on a plan. Null when no year has a report of each kind.
 */
export function kindRecord(funds: readonly KindFund[], dollar: readonly { readonly year: number; readonly pct: number }[]): KindRecord | null {
  const of = (hedged: boolean) => funds.filter((f) => f.hedged === hedged);
  const inYear = (kind: readonly KindFund[], year: number) => kind.flatMap((f) => f.years.filter((y) => y.year === year));
  const allYears = [...new Set(funds.flatMap((f) => f.years.map((y) => y.year)))].sort((a, b) => a - b);
  const years: KindYear[] = [];
  for (const year of allYears) {
    const d = dollar.find((x) => x.year === year);
    const u = inYear(of(false), year), h = inYear(of(true), year);
    if (!d || u.length === 0 || h.length === 0) continue;
    years.push({ year, dollar: d.pct, index: h[0]!.tracking_pct, unhedged: spread(u.map((y) => y.fund_pct)), hedged: spread(h.map((y) => y.fund_pct)) });
  }
  if (years.length === 0) return null;
  const covered = new Set(years.map((y) => y.year));
  const reports = (kind: readonly KindFund[]) => kind.flatMap((f) => f.years.filter((y) => covered.has(y.year)));
  const grown = (kind: readonly KindFund[]) =>
    kind.filter((f) => [...covered].every((y) => f.years.some((x) => x.year === y))).map((f) => f.years.filter((y) => covered.has(y.year)));
  const un = grown(of(false)), he = grown(of(true));
  const together =
    years.length > 1 && un.length > 0 && he.length > 0
      ? { dollar: compound(years.map((y) => y.dollar)), index: compound(years.map((y) => y.index)), unhedged: spread(un.map((f) => compound(f.map((y) => y.fund_pct)))), hedged: spread(he.map((f) => compound(f.map((y) => y.fund_pct)))) }
      : null;
  // a gap is a return less its index, so only a fund whose years are against an index its documents name net gives one (`kindGapCounted`),
  // and no fund's is set beside another version of the index; its returns count either way
  const gaps = (kind: readonly KindFund[]) => {
    const xs = reports(kind.filter((f) => f.compared !== false)).map((y) => y.fund_pct - y.tracking_pct);
    return xs.length === 0 ? null : spread(xs);
  };
  const fell = years.filter((y) => y.index < 0 && y.dollar > 0).sort((a, b) => b.dollar - a.dollar)[0] ?? null;
  const rose = years.filter((y) => y.index > 0 && y.dollar < 0).sort((a, b) => a.dollar - b.dollar)[0] ?? null;
  return { years, together, gaps: { unhedged: gaps(of(false)), hedged: gaps(of(true)) }, fell, rose };
}
