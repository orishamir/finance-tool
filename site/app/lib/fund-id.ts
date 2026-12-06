// What a fund's number is, read once where the person types it: an ISIN (ETF-133, ETF-134), whose first two letters name the country the
// fund is registered in or none, or a Tel Aviv security number, digits alone, which every Israeli fund has (ETF-20)
// and a foreign fund traded in Tel Aviv has too (ETF-32). Each is its own type, made only by `readFundNumber`; the pages a number
// opens are built from it (`justEtfUrl`, `taseUrl`, `whereUrl`).
import { assertNever } from "@finance-tool/schema";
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
export type FundNumber = { readonly kind: "isin"; readonly isin: Isin; readonly letters: string; readonly country: CountryAnswer | null } | { readonly kind: "tase"; readonly number: TaseNumber } | { readonly kind: "not-isin" } | { readonly kind: "none" };

/** The one check that makes an ISIN, and so its brand. */
const isIsin = (t: string): t is Isin => ISIN.test(t);
/** The one check that makes a Tel Aviv security number, and so its brand. */
const isTaseNumber = (t: string): t is TaseNumber => TASE_NUMBER.test(t);

export function readFundNumber(text: string): FundNumber {
  const t = text.trim().toUpperCase();
  if (isIsin(t)) {
    const letters = t.slice(0, 2);
    return { kind: "isin", isin: t, letters, country: NO_COUNTRY.has(letters) ? null : (COUNTRY_OF_LETTERS[letters] ?? "other") };
  }
  if (isTaseNumber(t)) return { kind: "tase", number: t };
  return /^[A-Z]{2}/.test(t) && t.length >= 12 ? { kind: "not-isin" } : { kind: "none" };
}

/** Whether a number is one a save takes: an ISIN or a Tel Aviv security number. */
export const isFundNumber = (n: FundNumber): n is Extract<FundNumber, { readonly kind: "isin" | "tase" }> => n.kind === "isin" || n.kind === "tase";

/** The fund's page on justETF, by its ISIN: the profile address justETF gives every fund. */
export const justEtfUrl = (isin: Isin): string => `https://www.justetf.com/en/etf-profile.html?isin=${isin}`;

/**
 * The fund's page on the Tel Aviv exchange's market site, by its security number: every security traded in Tel Aviv has one, and it
 * prints the last price in agorot, "שער אחרון (באגורות)" (1148162, an Israeli fund, and 1159094, a foreign fund traded in Tel Aviv, read
 * 2026-12-06).
 */
const taseMarketUrl = (number: TaseNumber): string => `https://market.tase.co.il/he/market_data/security/${number}/major_data`;

/**
 * The fund's page on the Tel Aviv exchange's sites, by its security number: an Israeli fund's on Maya, the exchange's reports site (as
 * data/rules/cat-42.json cites its fund list); any other on the market site (as data/rules/etf-92.json cites a fund's page). Before the
 * country is answered, the market site's: it has a page for every security traded in Tel Aviv, Israeli or foreign, while Maya sends a
 * foreign fund's number to its home page (1159094, iShares MSCI Europe, 2026-12-06).
 */
export const taseUrl = (number: TaseNumber, country: CountryAnswer | null): string => (country === "IL" ? `https://maya.tase.co.il/he/funds/mutual-funds/${number}` : taseMarketUrl(number));

/**
 * The page a question's "where to find it" names, which a fund's number can open on its own: justETF's, by an ISIN, or the Tel Aviv
 * market site's, by a security number.
 */
export type WherePage = "justetf" | "tase-market";

/** A question's "?": what the answer changes and where to find it, and the page those words name, or none where they name no page a number opens. */
export type Where = { readonly about: string; readonly text: string; readonly page: WherePage | null };

/** This fund's page where a question's help names one, when its number gives that page; null where the number is not one that page takes. */
export function whereUrl(page: WherePage | null, read: FundNumber): string | null {
  switch (read.kind) {
    case "isin":
      return page === "justetf" ? justEtfUrl(read.isin) : null;
    case "tase":
      return page === "tase-market" ? taseMarketUrl(read.number) : null;
    case "not-isin":
    case "none":
      return null;
    default:
      return assertNever(read);
  }
}
