// ECB adapter: the daily euro reference rates (decision D26: the site gives exchange rates itself; the person never types
// one) and the month-end rates of the dollar and the shekel (F-93). Run: npm run refresh -- ecb-fx ecb-fx-month-end
// The daily file keeps the latest reference day only, one observation per currency (`key` = ISO code, value = units of
// that currency per one euro). Terms: https://www.ecb.europa.eu/services/using-our-site/disclaimer/html/index.en.html (read):
// free use if the information appears accurately, the ECB is cited, and any modification is stated.
import { seriesRecord, type SeriesObservation, type SeriesRecord, defined } from "@finance-tool/schema";
import { USER_AGENT, type Downloaded } from "./cma.ts";
import { keepChecked, lastDate, refreshSeries, type SeriesDiff, type SeriesRefreshOptions, type SeriesSpec, type SourceReport } from "./series-common.ts";

export const ECB_URL = "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml";
export const TERMS_URL = "https://www.ecb.europa.eu/services/using-our-site/disclaimer/html/index.en.html";
export const FX_UNIT = "fx_per_eur";
export const CODES = ["ILS", "USD"] as const;
export const API_URL = `https://data-api.ecb.europa.eu/service/data/EXR/M.${CODES.join("+")}.EUR.SP00.E?format=csvdata&startPeriod=2000-01`;
/** The ECB's page of the day's euro reference rates: it prints each rate of the daily XML, the shekel's among them (read). */
export const DAILY_PAGE = "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html";
/**
 * The ECB Data Portal's page of the EXR dataset, which holds both month-end series the file keeps (read). Each series also has a page of
 * its own, but the site gives one source to a month-end point and the dollar-shekel rate is read from both series, so the source names
 * the two together.
 */
export const MONTH_END_PAGE = "https://data.ecb.europa.eu/data/datasets/EXR";
export const PUBLISHER_HE = "הבנק המרכזי האירופי";

/** The source of every daily rate: the page that prints the day's rates, and the XML the refresh reads as `fetched_from`. */
export const dailySource = (): SeriesObservation["source"] => ({
  url: DAILY_PAGE,
  title: "ECB euro foreign exchange reference rates (daily)",
  publisher: "European Central Bank",
  publisher_he: PUBLISHER_HE,
  strength: "primary",
  fetched_from: ECB_URL,
});

/** The source of every month-end rate: the dataset's page on the Data Portal, naming both series, and the CSV the refresh reads as `fetched_from`. */
export const monthEndSource = (): SeriesObservation["source"] => ({
  url: MONTH_END_PAGE,
  title: `ECB Data Portal, EXR: ECB reference exchange rates, monthly, end of period (${CODES.map((c) => `EXR.M.${c}.EUR.SP00.E`).join(", ")})`,
  publisher: "European Central Bank",
  publisher_he: PUBLISHER_HE,
  strength: "primary",
  fetched_from: API_URL,
});

// Pipeline configuration (not site parameters): the sanity threshold. The dollar and the shekel never moved this much between two reference days.
export const SANITY = { maxChangePct: 10 } as const;

export interface BuildCtx {
  readonly runDate: string;
  readonly sha256: string;
}

export interface EcbDay {
  readonly date: string;
  /** Units of the currency per one euro, by ISO code. */
  readonly rates: Readonly<Record<string, number>>;
}

/** Reads the ECB's eurofxref XML: one `<Cube time='YYYY-MM-DD'>` holding `<Cube currency='USD' rate='1.1193'/>` rows. */
export function parseEcbXml(xml: string): EcbDay {
  const day = /<Cube\s+time=['"](\d{4}-\d{2}-\d{2})['"]\s*>([\s\S]*?)<\/Cube>/.exec(xml);
  if (!day) throw new Error("ECB XML: no <Cube time='...'> element");
  const rates: Record<string, number> = {};
  for (const m of defined(day[2], "day[2] is there").matchAll(/<Cube\s+currency=['"]([A-Z]{3})['"]\s+rate=['"]([0-9.]+)['"]\s*\/>/g)) {
    const n = Number(m[2]);
    if (!Number.isFinite(n) || n <= 0) throw new Error(`ECB XML: bad rate for ${String(m[1])}: ${String(m[2])}`);
    rates[defined(m[1], "the pattern has a group 1 that takes part in every match")] = n;
  }
  for (const code of ["USD", "ILS"]) if (!Object.hasOwn(rates, code)) throw new Error(`ECB XML: no ${code} rate (the site needs it)`);
  return { date: defined(day[1], "day[1] is there"), rates };
}

/** The series file for one ECB day, checked (read) on `ctx.runDate`. */
export function buildSeries(day: EcbDay, ctx: BuildCtx): SeriesRecord {
  const source = dailySource();
  return {
    id: "ecb-fx",
    names: { he: ["שערי הייחוס היומיים של האירו (הבנק המרכזי האירופי)"], en: ["ECB euro foreign exchange reference rates"] },
    publisher: "European Central Bank",
    flow: "ECB eurofxref daily XML (ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml)",
    series_code: "eurofxref-daily",
    unit: FX_UNIT,
    cadence: "daily",
    stale_after_days: 5,
    terms_of_use: {
      terms_url: TERMS_URL,
      read_on: "2026-10-25",
      attribution: "הבנק המרכזי האירופי (ECB), שערי הייחוס היומיים של האירו. הנתונים מועתקים כפי שפורסמו; החישובים באתר (שער בשקלים ליחידת מטבע) הם חישוב של האתר ולא של הבנק המרכזי האירופי.",
    },
    rule_ids: [],
    raw: { archive_key: `ecb-fx/${ctx.runDate}.xml.gz`, sha256: ctx.sha256 },
    notes:
      "Units of each currency per one euro, as the ECB prints them (published around 16:00 CET on working days, the rate is for that day). One observation per currency, `key` is the ISO code; the file keeps the latest reference day only. ECB copyright conditions (read 2026-10-25): use is free if the information appears accurately, the ECB is cited, and any modification is stated. NIS per unit of another currency is a cross rate computed by the site (ILS per EUR divided by the currency per EUR). The ECB's rates are reference rates, not rates at which anyone trades; the Bank of Israel's representative rates stay a link (D20).",
    observations: Object.entries(day.rates)
      .toSorted(([a], [b]) => a.localeCompare(b))
      .map(([code, rate]) => ({
        key: code,
        date: day.date,
        value: rate,
        unit: FX_UNIT as never,
        source,
        checked: ctx.runDate,
        effective_from: day.date,
        effective_to: day.date,
        update_rule: "market" as const,
        state: "sourced" as const,
      })),
  };
}

export interface MonthRate {
  readonly code: string;
  /** YYYY-MM */
  readonly month: string;
  /** Units of the currency per one euro on the month's last reference day. */
  readonly rate: number;
}

/** Reads the Data Portal's CSV: a header row naming CURRENCY, TIME_PERIOD and OBS_VALUE, one row per month and currency. */
export function parseMonthCsv(csv: string): readonly MonthRate[] {
  const [head, ...rows] = csv.trim().split(/\r?\n/);
  const cols = defined(head, "head is there").split(",");
  const iC = cols.indexOf("CURRENCY"), iT = cols.indexOf("TIME_PERIOD"), iV = cols.indexOf("OBS_VALUE");
  if (iC < 0 || iT < 0 || iV < 0) throw new Error("ECB CSV: no CURRENCY, TIME_PERIOD or OBS_VALUE column");
  const out: MonthRate[] = [];
  for (const r of rows) {
    // the title columns hold quoted commas; the first columns, which these are, never do
    const c = r.split(",");
    const rate = Number(c[iV]);
    if (!/^\d{4}-\d{2}$/.test(c[iT] ?? "") || !Number.isFinite(rate) || rate <= 0) throw new Error(`ECB CSV: bad row ${r.slice(0, 60)}`);
    out.push({ code: defined(c[iC], "c[iC] is there"), month: defined(c[iT], "c[iT] is there"), rate });
  }
  for (const code of CODES) if (!out.some((x) => x.code === code)) throw new Error(`ECB CSV: no ${code} rows`);
  return out;
}

const lastDay = (month: string): string => {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return `${month}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}`;
};

/** The series file, checked (read) on `ctx.runDate`: months both currencies have, oldest first. */
export function buildMonthSeries(rates: readonly MonthRate[], ctx: BuildCtx): SeriesRecord {
  const source = monthEndSource();
  const months = [...new Set(rates.map((r) => r.month))].filter((m) => CODES.every((c) => rates.some((r) => r.code === c && r.month === m))).toSorted();
  return {
    id: "ecb-fx-month-end",
    names: { he: ["שערי הייחוס של האירו בסוף כל חודש (הבנק המרכזי האירופי)"], en: ["ECB euro reference rates, end of month"] },
    publisher: "European Central Bank",
    flow: "ECB Data Portal API, EXR dataflow, CSV (data-api.ecb.europa.eu/service/data/EXR/M.ILS+USD.EUR.SP00.E)",
    series_code: "EXR.M.ILS+USD.EUR.SP00.E",
    unit: FX_UNIT,
    cadence: "monthly",
    stale_after_days: 45,
    terms_of_use: {
      terms_url: TERMS_URL,
      read_on: "2026-10-25",
      attribution: "הבנק המרכזי האירופי (ECB), שערי הייחוס של האירו בסוף כל חודש. הנתונים מועתקים כפי שפורסמו; השינוי של הדולר מול השקל הוא חישוב של האתר ולא של הבנק המרכזי האירופי.",
    },
    rule_ids: [],
    raw: { archive_key: `ecb-fx-month-end/${ctx.runDate}.csv.gz`, sha256: ctx.sha256 },
    notes:
      "Units of the dollar and of the shekel per one euro on each month's last reference day, as the ECB publishes them (series EXR.M.<code>.EUR.SP00.E, observation status A). The shekel series starts in January 2000. The dollar against the shekel is a cross rate computed by the site (ILS per EUR divided by USD per EUR), F-93. Reference rates, not rates at which anyone trades; the Bank of Israel's representative rates stay a link (D20).",
    observations: months.flatMap((m) =>
      CODES.map((code) => {
        const date = lastDay(m);
        return { key: code, date, value: defined(rates.find((r) => r.code === code && r.month === m), "rates.find((r) => r.code === code && r.month === m) is there").rate, unit: FX_UNIT as never, source, checked: ctx.runDate, effective_from: date, effective_to: date, update_rule: "market" as const, state: "sourced" as const };
      }),
    ),
  };
}

const sameRate = (a: SeriesObservation, b: SeriesObservation): boolean => a.key === b.key && a.date === b.date && a.value === b.value;

/** Rows already stored keep their `checked` while the value is unchanged (`keepChecked`). */
export function keepStored(next: SeriesRecord, previous: SeriesRecord | null): SeriesRecord {
  const stored = previous?.observations ?? [];
  return { ...next, observations: next.observations.map((o) => keepChecked(o, stored.find((p) => sameRate(p, o)))) };
}

/** Reasons the new file must not be written; empty when it is fine. `previous` may hold an earlier reference day. */
export function sanityCheck(next: SeriesRecord, previous: SeriesRecord | null): readonly string[] {
  const reasons: string[] = [];
  const prevLast = previous && lastDate(previous);
  const nextLast = lastDate(next);
  if (!previous || prevLast === null || prevLast === "" || nextLast === null || nextLast === "") return reasons;
  if (nextLast < prevLast) reasons.push(`latest day ${nextLast} is older than the stored ${prevLast}`);
  for (const code of CODES) {
    const was = previous.observations.find((o) => o.key === code && o.date === prevLast)?.value;
    const now = next.observations.find((o) => o.key === code && o.date === nextLast)?.value;
    if (typeof was !== "number" || typeof now !== "number") continue;
    const change = (Math.abs(now - was) / was) * 100;
    if (change > SANITY.maxChangePct) reasons.push(`${code} moved ${change.toFixed(1)}% from ${was} (${prevLast}) to ${now} (${nextLast}); the limit is ${SANITY.maxChangePct}%`);
  }
  return reasons;
}

export function diffSeries(previous: SeriesRecord | null, next: SeriesRecord): SeriesDiff {
  const stored = previous?.observations ?? [];
  const changed = next.observations.filter((o) => !stored.some((p) => sameRate(p, o))).length;
  const last = lastDate(next);
  return {
    isEmpty: changed === 0 && stored.length === next.observations.length,
    newPeriod: !previous || last !== lastDate(previous),
    summary: `latest ${String(last)}; ${changed} rate(s) new or changed`,
  };
}

const fetchEcb = (name: string, url: string) => async (): Promise<Downloaded> => {
  const res = await fetch(url, { headers: { "User-Agent": USER_AGENT }, redirect: "follow" });
  if (!res.ok) throw new Error(`${name}: download failed, HTTP ${res.status}`);
  return { bytes: new Uint8Array(await res.arrayBuffer()), lastModified: null };
};

const decode = (dl: Downloaded): string => new TextDecoder("utf-8").decode(dl.bytes);
const validated = (file: SeriesRecord, previous: SeriesRecord | null): { readonly file: SeriesRecord; readonly problems: readonly string[] } => ({ file: keepStored(seriesRecord.parse(file), previous), problems: [] });

const archive = (id: string): { readonly tag: (runDate: string) => string; readonly title: string; readonly notes: string } => ({
  tag: (runDate: string) => `raw-${id}-${runDate.slice(0, 7)}`,
  title: `Raw ECB downloads (${id})`,
  notes: `Raw gzipped response from the European Central Bank (docs/architecture.md section 3.3). Evidence for data/series/${id}.json.`,
});

export const ecbFxSpec: SeriesSpec = {
  source: "ecb-fx",
  id: "ecb-fx",
  fetchRaw: fetchEcb("ecb-fx", ECB_URL),
  build: (dl, previous, ctx) => validated(buildSeries(parseEcbXml(decode(dl)), ctx), previous),
  sanity: sanityCheck,
  diff: diffSeries,
  archive: archive("ecb-fx"),
  sourceOf: () => dailySource(),
};

export const ecbMonthEndSpec: SeriesSpec = {
  source: "ecb-fx-month-end",
  id: "ecb-fx-month-end",
  fetchRaw: fetchEcb("ecb-fx-month-end", API_URL),
  build: (dl, previous, ctx) => validated(buildMonthSeries(parseMonthCsv(decode(dl)), ctx), previous),
  sanity: sanityCheck,
  diff: diffSeries,
  archive: archive("ecb-fx-month-end"),
  sourceOf: () => monthEndSource(),
};

export const refreshEcbFx = (opts: SeriesRefreshOptions): Promise<SourceReport> => refreshSeries(ecbFxSpec, opts);
export const refreshEcbMonthEnd = (opts: SeriesRefreshOptions): Promise<SourceReport> => refreshSeries(ecbMonthEndSpec, opts);
