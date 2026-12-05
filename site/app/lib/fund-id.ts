// What a fund's number is, read once where the person types it: an ISIN (ETF-133, ETF-134), whose first two letters name the country the
// fund is registered in or none, or a Tel Aviv security number, digits alone, which every Israeli fund has (ETF-20)
// and a foreign fund traded in Tel Aviv has too (ETF-32). Each is its own type, made only by `readFundNumber`; the pages a number
// opens are built from it (`justEtfUrl`, `taseUrl`).
import type { CountryAnswer } from "./custom-entries";

declare const isinBrand: unique symbol;
/** An ISIN, upper case, made only by `readFundNumber`. */
export type Isin = string & { readonly [isinBrand]: true };
declare const taseBrand: unique symbol;
/** A Tel Aviv security number, digits alone, made only by `readFundNumber`. */
export type TaseNumber = string & { readonly [taseBrand]: true };

/** An ISIN as the rule base backs reading one: twelve characters, the first two letters, the last a digit (ETF-133, ETF-134). */
const ISIN = /^[A-Z]{2}[A-Z0-9]{9}\d$/;
/**
 * A Tel Aviv security number: digits alone. The rule base says every Israeli fund has one (ETF-20) and lists foreign funds in Tel Aviv
 * by theirs (ETF-32, eight digits with a leading 0); how many digits one has is not settled (its
 * open question 15), so any count up to ten is read as one.
 */
const TASE_NUMBER = /^\d{1,10}$/;
/** The first two letters of an ISIN that name no country (ETF-133): an international, European or other code a fund's country is not read from. */
const NO_COUNTRY = new Set(["XS", "EU", "EZ", "XT", "QZ", "XA", "XB", "XC", "XD"]);
/** The country answers an ISIN's letters name; any other country's letters are "another country". */
export const COUNTRY_OF_LETTERS: Readonly<Record<string, CountryAnswer>> = { IE: "IE", LU: "LU", US: "US", IL: "IL" };

/**
 * What a fund's number is: an ISIN with its letters, which name its country (`country`) or none (a code of ETF-133's that names no
 * country); a Tel Aviv security number (`tase`); text that starts as an ISIN would, twelve characters or more, that is not one
 * (`not-isin`); or anything else, nothing typed or a number still being typed (`none`).
 */
export type FundNumber = { kind: "isin"; isin: Isin; letters: string; country: CountryAnswer | null } | { kind: "tase"; number: TaseNumber } | { kind: "not-isin" } | { kind: "none" };

export function readFundNumber(text: string): FundNumber {
  const t = text.trim().toUpperCase();
  if (ISIN.test(t)) {
    const letters = t.slice(0, 2);
    // the brand is set here, after the pattern that makes an ISIN
    return { kind: "isin", isin: t as Isin, letters, country: NO_COUNTRY.has(letters) ? null : (COUNTRY_OF_LETTERS[letters] ?? "other") };
  }
  // the brand is set here, after the pattern that makes a security number
  if (TASE_NUMBER.test(t)) return { kind: "tase", number: t as TaseNumber };
  return /^[A-Z]{2}/.test(t) && t.length >= 12 ? { kind: "not-isin" } : { kind: "none" };
}

/** Whether a number is one a save takes: an ISIN or a Tel Aviv security number. */
export const isFundNumber = (n: FundNumber): n is Extract<FundNumber, { kind: "isin" | "tase" }> => n.kind === "isin" || n.kind === "tase";

/** The fund's page on justETF, by its ISIN: the profile address justETF gives every fund. */
export const justEtfUrl = (isin: Isin): string => `https://www.justetf.com/en/etf-profile.html?isin=${isin}`;

/**
 * The fund's page on the Tel Aviv exchange's sites, by its security number: an Israeli fund's on Maya, the exchange's reports site (as
 * data/rules/cat-42.json cites its fund list); a foreign fund traded in Tel Aviv on the market site (as data/rules/etf-92.json cites a
 * fund's page). Before the country is answered, Maya's, where every Israeli fund is.
 */
export const taseUrl = (number: TaseNumber, country: CountryAnswer | null): string =>
  country === null || country === "IL" ? `https://maya.tase.co.il/he/funds/mutual-funds/${number}` : `https://market.tase.co.il/he/market_data/security/${number}/major_data`;
