// What the person says of an index they added (D44): its dividend yield and the share of each country in it, as the index's factsheet gives
// them. One answer per index, shown to every fund on it. They feed the tax inside a fund on it (method F-107, "On an index the person
// added"): each country whose rates the rule base has read counts at its share and the index's yield; the rest of the index, in countries it
// has not read or not typed ("מדינות אחרות", what the shares leave of 100%), is not counted, and said (G-44).
//
// No runtime import of invest.ts or the engine: state.ts reads this file on every page. Which countries the rule base has read is the
// engine's (`COMPANY_COUNTRIES`, `isCompanyCountry`); a test holds them first in this list, in the same order.
import type { ValueObject } from "@finance-tool/schema";

/**
 * The countries the form offers: the eight whose dividend rates the rule base has read (the engine's `COMPANY_COUNTRIES`), Israel, then
 * others common in an index's country table, which the form marks as not researched.
 */
export const INDEX_COUNTRIES = ["us", "uk", "ch", "fr", "de", "nl", "jp", "ca", "il", "se", "dk", "it", "es", "fi", "no", "be", "ie", "at", "pt", "au", "nz", "hk", "sg", "cn", "tw", "in", "kr", "br", "mx", "za", "sa"] as const;
export type IndexCountry = (typeof INDEX_COUNTRIES)[number];
export const isIndexCountry = (x: unknown): x is IndexCountry => typeof x === "string" && (INDEX_COUNTRIES as readonly string[]).includes(x);

/** One country of an index and its share, percent of the index, entered. */
export interface CountryShare {
  country: IndexCountry;
  share: ValueObject;
}

/** The person's answers about an index they added, as the index keeps them; each absent until given. */
export interface IndexFacts {
  /** The countries typed, each once, their shares above 0 and together at most 100. */
  countries?: CountryShare[];
  /** The index's dividend yield, percent a year, entered: F-107's `y`, the same for each country's part. */
  dividendYield?: ValueObject;
}

const shareOf = (c: CountryShare): number => (typeof c.share.value === "number" ? c.share.value : 0);

/** What the countries typed leave of the whole index, percent: its "other countries", computed, never typed. */
export const otherShare = (countries: readonly CountryShare[]): number => Math.max(0, 100 - countries.reduce((a, c) => a + shareOf(c), 0));

/** A row of the form's country table as typed: either part may be missing while it is typed. */
export interface CountryRow {
  country: IndexCountry | null;
  share: number | null;
}

/**
 * What is wrong in the country table, as a whole: shares together above 100%, or a row with a share and no country. A share's own range
 * (above 0, at most 100) is its field's check; a country can be chosen once, since the form offers each row only those not chosen.
 */
export type CountryError = "over-100" | "no-country";
export function countryErrors(rows: readonly CountryRow[]): CountryError[] {
  const out: CountryError[] = [];
  if (rows.reduce((a, r) => a + (r.share ?? 0), 0) > 100 + 1e-9) out.push("over-100");
  if (rows.some((r) => r.country === null && r.share !== null)) out.push("no-country");
  return out;
}

/** The rows that make an index's countries: a country with a share above 0, each country once (the first). */
export function rowsKept(rows: readonly CountryRow[]): { country: IndexCountry; share: number }[] {
  const seen = new Set<IndexCountry>();
  const out: { country: IndexCountry; share: number }[] = [];
  for (const r of rows) {
    if (r.country === null || r.share === null || !(r.share > 0) || seen.has(r.country)) continue;
    seen.add(r.country);
    out.push({ country: r.country, share: r.share });
  }
  return out;
}

/** What the index lacks of what the tax inside a fund on it needs: its yield, its countries, or both; none where it has both. */
export type IndexLacks = "yield" | "countries" | "both" | null;
export function indexLacks(facts: IndexFacts): IndexLacks {
  const y = !facts.dividendYield;
  const c = !facts.countries?.length;
  return y && c ? "both" : y ? "yield" : c ? "countries" : null;
}
