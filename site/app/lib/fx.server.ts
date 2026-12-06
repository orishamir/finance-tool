// Reads data/series/ecb-fx.json (the ECB's daily euro reference rates, D26) into the FxSnapshot the pages carry.
// Server-only: the `.server` suffix keeps node:fs out of the browser bundle.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { root } from "./data.server";
import type { FxHistory, FxSnapshot } from "./fx";
import { readJsonCached } from "./read-cache.server";
import { defined } from "@finance-tool/schema";

/** Builds the snapshot from a parsed series record (the newest reference day's observations). */
export function snapshotFromSeries(rec: { readonly observations: readonly { readonly key?: string; readonly date: string; readonly value: unknown; readonly checked: string }[]; readonly terms_of_use: { readonly attribution?: string }; readonly stale_after_days: number; readonly flow?: string }): FxSnapshot {
  const newest = rec.observations.reduce((d, o) => (o.date > d ? o.date : d), "");
  const perEur: Record<string, number> = {};
  let checked = "";
  for (const o of rec.observations) {
    if (o.date !== newest || (o.key === undefined || o.key === "") || typeof o.value !== "number") continue;
    perEur[o.key] = o.value;
    if (o.checked > checked) checked = o.checked;
  }
  return {
    date: newest,
    checked,
    perEur,
    attribution: rec.terms_of_use.attribution ?? "הבנק המרכזי האירופי (ECB)",
    staleAfterDays: rec.stale_after_days,
    sourceUrl: "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml",
  };
}

let cached: FxSnapshot | null = null;

/** The site's exchange rates; null only if the series file is missing. */
export function loadFx(): FxSnapshot | null {
  if (cached) return cached;
  const p = join(root, "data/series/ecb-fx.json");
  if (!existsSync(p)) return null;
  cached = snapshotFromSeries(readJsonCached(p) as Parameters<typeof snapshotFromSeries>[0]);
  return cached;
}

let cachedHistory: FxHistory | null = null;

/** The ECB's month-end rates as shekels per dollar (F-93), from data/series/ecb-fx-month-end.json; null if the file is missing. */
export function loadFxHistory(): FxHistory | null {
  if (cachedHistory) return cachedHistory;
  const p = join(root, "data/series/ecb-fx-month-end.json");
  if (!existsSync(p)) return null;
  const rec = readJsonCached(p) as { readonly observations: readonly { readonly key?: string; readonly date: string; readonly value: unknown; readonly checked: string; readonly source: FxHistory["source"] }[]; readonly terms_of_use: { readonly attribution?: string } };
  const by = new Map<string, Record<string, number>>();
  let checked = "";
  for (const o of rec.observations) {
    if ((o.key === undefined || o.key === "") || typeof o.value !== "number") continue;
    by.set(o.date, { ...by.get(o.date), [o.key]: o.value });
    if (o.checked > checked) checked = o.checked;
  }
  const points = [...by.entries()].filter(([, r]) => r.ILS !== undefined && r.ILS !== 0 && !Number.isNaN(r.ILS) && r.USD).toSorted(([a], [b]) => a.localeCompare(b)).map(([date, r]) => ({ date, rate: defined(r.ILS, "r.ILS is there") / defined(r.USD, "r.USD is there"), ils: defined(r.ILS, "r.ILS is there"), usd: defined(r.USD, "r.USD is there") }));
  const first = rec.observations[0]?.source;
  cachedHistory = { points, checked, attribution: rec.terms_of_use.attribution ?? "", sourceUrl: first?.url ?? "", source: first ?? { url: "", title: "", publisher: "", strength: "primary" } };
  return cachedHistory;
}
