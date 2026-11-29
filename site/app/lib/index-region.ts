// What the person says of an index they added (D44), in its form: where its companies are, and its dividend yield. One answer per index,
// shown to every fund on it. They feed the tax inside a fund on it (method F-107, "On an index the person added"): a region the method
// bounds over its countries' rates (the United States, Europe, the whole world), or one country whose rates the rule base has read, with
// the yield typed, gives the index one part over those countries; Israel and "another place, or not sure" have no rule that reaches them
// (G-44), so they give none.
//
// No runtime import of invest.ts or the engine: state.ts reads this file on every page. The single countries are the engine's
// `COMPANY_COUNTRIES` but the United States, which a test holds.
import type { AddedDividends, AddedPlace, CompanyCountry, DividendRegion } from "@finance-tool/engine";
import type { ValueObject } from "@finance-tool/schema";

/** Where the companies of an index are: a region, one country read (`country`, which `IndexFacts.country` names), Israel, or "other", "another place, or not sure". */
export type IndexRegion = "us" | "europe" | "world" | "country" | "israel" | "other";
export const INDEX_REGIONS: readonly IndexRegion[] = ["us", "europe", "world", "country", "israel", "other"];
export const isIndexRegion = (x: unknown): x is IndexRegion => typeof x === "string" && (INDEX_REGIONS as readonly string[]).includes(x);

/** The countries an index can be all in, as "one country": those whose rates the rule base has read, but the United States, a region of its own. */
export const ONE_COUNTRIES = ["jp", "uk", "ch", "fr", "de", "nl", "ca"] as const satisfies readonly Exclude<CompanyCountry, "us">[];
export type OneCountry = (typeof ONE_COUNTRIES)[number];
export const isOneCountry = (x: unknown): x is OneCountry => typeof x === "string" && (ONE_COUNTRIES as readonly string[]).includes(x);

/** F-107: the region the method bounds an index's dividend tax over, by where its companies are; null where no rule reaches it (G-44). */
const DIVIDEND_REGION = { us: "us", europe: "europe", world: "world", israel: null, other: null } as const satisfies Record<Exclude<IndexRegion, "country">, DividendRegion | null>;

/** Whether a fund on an index in this place has a rule its dividend yield feeds (F-107), so the form asks for the yield: every place but Israel and another. */
export const asksYield = (region: IndexRegion | undefined): boolean => region !== "israel" && region !== "other";

/** The person's answers about an index they added, as the index keeps them; each absent until given. */
export interface IndexFacts {
  region?: IndexRegion;
  /** The one country its companies are in, where `region` is "country"; read nowhere else. */
  country?: OneCountry;
  /** The index's dividend yield, percent a year, entered: F-107's `y` where its place has a rule (`asksYield`). */
  dividendYield?: ValueObject;
}

/** F-107's place of an index: its region, or its one country; null where none is said, or none with a rule. */
function placeOf(facts: IndexFacts): AddedPlace | null {
  if (facts.region === undefined) return null;
  if (facts.region === "country") return facts.country ? { country: facts.country } : null;
  const region = DIVIDEND_REGION[facts.region];
  return region ? { region } : null;
}

/**
 * How F-107 stands on an index the person added: its yield can be counted (a place with a rule and a yield typed); it lacks its yield,
 * its place or both, which the person can give in its form; or no rule reaches its place: Israeli companies (Israel's rate on a dividend
 * to a foreign fund is not in the rule base, G-44), or another place.
 */
export type TypedDividendTax = "counted" | "need-yield" | "need-place" | "need-both" | "israel" | "other-place";

export function typedDividendTax(facts: IndexFacts): TypedDividendTax {
  if (facts.region === "israel") return "israel";
  if (facts.region === "other") return "other-place";
  if (!placeOf(facts)) return facts.dividendYield ? "need-place" : "need-both";
  return facts.dividendYield ? "counted" : "need-yield";
}

/** What an added index lacks of what the tax inside a fund on it needs, which its form can give: its yield, its place, or both; null where it lacks nothing it can be given. */
export type IndexLacks = "yield" | "place" | "both" | null;
export function indexLacks(facts: IndexFacts): IndexLacks {
  const t = typedDividendTax(facts);
  return t === "need-yield" ? "yield" : t === "need-place" ? "place" : t === "need-both" ? "both" : null;
}

/** What the engine reads of an index the person added (F-107): its place and yield, a fraction; only where they can be counted. */
export function dividendsOfTyped(facts: IndexFacts): AddedDividends | undefined {
  const place = placeOf(facts);
  const y = facts.dividendYield?.value;
  return place && typeof y === "number" ? { source: "added", place, yield: y / 100 } : undefined;
}
