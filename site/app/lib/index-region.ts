// What the person says of an index they added (D44), in its form: where its companies are, its dividend yield, and who publishes it. One
// answer per index, shown to every fund on it. They feed the tax inside a fund on it (method F-107, "On an index the person added"): a
// region the method bounds over its countries' rates (the United States, Europe, the whole world), or one country whose rates the rule base
// has read, with the yield typed, gives the index one part over those countries; a place whose every rate is 0 bears nothing, whatever the
// yield; Israel and "another place, or not sure" have no rule that reaches them (G-44), so they give none. The publisher gives what its net
// version deducts, which a fund's gap entered against that version is read with (F-133 (e)): MSCI's or S&P Dow Jones Indices'; another, or
// not sure, gives none (F-133 (d)).
//
// No runtime import of invest.ts or the engine: state.ts reads this file on every page. Whether a place bears nothing is read from the rule
// files, so a caller that holds them passes it in (`BearsNothing`). The single countries are the engine's `COMPANY_COUNTRIES` but the
// United States, which a test holds.
import type { AddedDividends, AddedPlace, CompanyCountry, DividendRegion, IndexPublisher } from "@finance-tool/engine";
import type { ValueObject } from "@finance-tool/schema";

/** Where the companies of an index are: a region, one country read (`country`), Israel, or "other", "another place, or not sure". */
export type IndexRegion = "us" | "europe" | "world" | "country" | "israel" | "other";
export const INDEX_REGIONS: readonly IndexRegion[] = ["us", "europe", "world", "country", "israel", "other"];
const isIndexRegion = (x: unknown): x is IndexRegion => typeof x === "string" && (INDEX_REGIONS as readonly string[]).includes(x);

/** The countries an index can be all in, as "one country": those whose rates the rule base has read, but the United States, a region of its own. */
export const ONE_COUNTRIES = ["jp", "uk", "ch", "fr", "de", "nl", "ca"] as const satisfies readonly Exclude<CompanyCountry, "us">[];
export type OneCountry = (typeof ONE_COUNTRIES)[number];
const isOneCountry = (x: unknown): x is OneCountry => typeof x === "string" && (ONE_COUNTRIES as readonly string[]).includes(x);

/**
 * Where the person said an index's companies are: a region, Israel or another place; or one country, with which. The fields are flat, as
 * the device keeps them; none until said.
 */
export type IndexPlace = { region: Exclude<IndexRegion, "country">; country?: undefined } | { region: "country"; country: OneCountry };
type NoPlace = { region?: undefined; country?: undefined };

/**
 * Where its companies are, as said or not, from the device's flat fields: "one country" only with one of the countries the form offers.
 * Null where nothing that parses is said.
 */
export function parseIndexPlace(region: unknown, country: unknown): IndexPlace | null {
  if (!isIndexRegion(region)) return null;
  if (region !== "country") return { region };
  return isOneCountry(country) ? { region, country } : null;
}

/** Who publishes an index the person added, as the form asks it: one whose net deduction the method reads (F-133 (e)), or "other", another or not sure. */
export type PublisherAnswer = IndexPublisher | "other";
/** Every answer once, in the order the form shows them: a publisher the engine adds fails to compile here until the form asks it. */
const ANSWERS = { msci: true, "sp-dji": true, other: true } as const satisfies Record<PublisherAnswer, true>;
// the keys of a table typed by `satisfies Record<PublisherAnswer, true>`, so each is an answer and every answer is one, in written order
export const PUBLISHER_ANSWERS: readonly PublisherAnswer[] = Object.keys(ANSWERS) as PublisherAnswer[];

/** A publisher as the device keeps it; undefined where nothing that parses is said, which reads as not said (F-133 (d)). */
const isPublisher = (x: unknown): x is PublisherAnswer => typeof x === "string" && (PUBLISHER_ANSWERS as readonly string[]).includes(x);
export const parsePublisher = (x: unknown): PublisherAnswer | undefined => (isPublisher(x) ? x : undefined);

/** The person's answers about an index they added, as the index keeps them; each absent until given. */
export type IndexFacts = (IndexPlace | NoPlace) & {
  /** The index's dividend yield, percent a year, entered: F-107's `y` where its place has a rule it feeds (`asksYield`). */
  dividendYield?: ValueObject;
  /** Who publishes it (F-133 (e)), asked where the yield is; absent on an index saved before the form asked it, which reads as not said. */
  publisher?: PublisherAnswer;
};

/** F-107: the region the method bounds an index's dividend tax over, by where its companies are; null where no rule reaches it (G-44). */
const DIVIDEND_REGION = { us: "us", europe: "europe", world: "world", israel: null, other: null } as const satisfies Record<Exclude<IndexRegion, "country">, DividendRegion | null>;

/** F-107's place of an index: its region, or its one country; null where none is said, or none with a rule. */
function placeOf(facts: IndexFacts): AddedPlace | null {
  if (facts.region === undefined) return null;
  if (facts.region === "country") return { country: facts.country };
  const region = DIVIDEND_REGION[facts.region];
  return region ? { region } : null;
}

/** Whether no fund bears a tax on the dividends of a place (engine `placeBearsNothing`, read from the rule files by the caller). */
export type BearsNothing = (place: AddedPlace) => boolean;

/**
 * How F-107 stands on an index the person added: its yield can be counted (a place with a rule and a yield typed); its place bears
 * nothing, whatever the yield (`untaxed`); it lacks its yield, its place or both, which the person can give in its form; or no rule reaches
 * its place: Israeli companies (Israel's rate on a dividend to a foreign fund is not in the rule base, G-44), or another place.
 */
export type TypedDividendTax = "counted" | "untaxed" | "need-yield" | "need-place" | "need-both" | "israel" | "other-place";

export function typedDividendTax(facts: IndexFacts, bearsNothing: BearsNothing): TypedDividendTax {
  if (facts.region === "israel") return "israel";
  if (facts.region === "other") return "other-place";
  const place = placeOf(facts);
  if (!place) return facts.dividendYield ? "need-place" : "need-both";
  if (bearsNothing(place)) return "untaxed";
  return facts.dividendYield ? "counted" : "need-yield";
}

/** Whether the form asks for the index's dividend yield: where its place, said or still to be said, has a rule the yield feeds (F-107). */
export function asksYield(facts: IndexFacts, bearsNothing: BearsNothing): boolean {
  const t = typedDividendTax(facts, bearsNothing);
  return t !== "israel" && t !== "other-place" && t !== "untaxed";
}

/** What an added index lacks of what the tax inside a fund on it needs, which its form can give: its yield, its place, or both; null where it lacks nothing it can be given. */
export type IndexLacks = "yield" | "place" | "both" | null;
export function indexLacks(facts: IndexFacts, bearsNothing: BearsNothing): IndexLacks {
  const t = typedDividendTax(facts, bearsNothing);
  return t === "need-yield" ? "yield" : t === "need-place" ? "place" : t === "need-both" ? "both" : null;
}

/**
 * What the engine reads of an index the person added (F-107, F-133 (e)): its place and yield, a fraction, only where they can be counted;
 * with its publisher where it is one whose net deduction the method reads.
 */
export function dividendsOfTyped(facts: IndexFacts): AddedDividends | undefined {
  const place = placeOf(facts);
  const y = facts.dividendYield?.value;
  const p = facts.publisher;
  return place && typeof y === "number" ? { source: "added", place, yield: y / 100, ...(p && p !== "other" ? { publisher: p } : {}) } : undefined;
}

/**
 * F-133 (f): whether a fund's gap against the net version of this index can carry the index's gross return beside its net returns: an
 * index with a region whose dividends the engine reads (`dividendsOfTyped`), the one place it reads what the net version took off in place
 * of the publisher's deduction over the region's countries.
 */
export function readsGrossReturn(facts: IndexFacts): boolean {
  const d = dividendsOfTyped(facts);
  return !!d && "region" in d.place;
}
