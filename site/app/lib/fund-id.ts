// What a fund's number is, read once where the person types it: an ISIN (ETF-133, ETF-134), whose first two letters name the country the
// fund is registered in or none, or a Tel Aviv security number, digits alone, which every Israeli fund has (ETF-20)
// and a foreign fund traded in Tel Aviv has too (ETF-32). Each is its own type, made only by `readFundNumber`; the pages a number
// opens are built from it (`justEtfUrl`, `taseUrl`, `whereUrl`).
import { assertNever } from "@finance-tool/schema";
import type { BuyAt, CountryAnswer } from "./custom-entries";

declare const isinBrand: unique symbol;
/** An ISIN, upper case, made only by `readFundNumber`. */
export type Isin = string & { readonly [isinBrand]: true };
declare const taseBrand: unique symbol;
/** A Tel Aviv security number, digits alone, made only by `readFundNumber` and `taseNumberOfIsin`. */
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

/** The Tel Aviv exchange's two sites a fund's page is on: the market site, with every traded security's prices, and Maya, its reports site. */
export type TaseSite = "tase-market" | "maya";

/** A fund's page on one of the exchange's sites: its address and the site, which the link's words name. */
export interface TasePage {
  readonly site: TaseSite;
  readonly href: string;
}

/**
 * A security's generic page on the market site, by its Tel Aviv number: every security traded in Tel Aviv has one, a foreign fund's too,
 * and it prints the last price in agorot, "שער אחרון (באגורות)", but no fees (1148162, an Israeli ETF, and 1159094, a foreign fund traded
 * in Tel Aviv, read 2026-12-06).
 */
const taseSecurityHref = (number: string): string => `https://market.tase.co.il/he/market_data/security/${number}/major_data`;

/** The kind of an Israeli fund that decides where its own page is: an ETF (קרן סל), traded on the exchange, or any other fund, a mutual fund bought through its manager among them. */
export type IsraeliFundKind = "etf" | "mutual";

/**
 * An Israeli fund's own page, with its fees and its payout policy, by its kind and Tel Aviv number. An ETF's is on the market site under
 * "etf", the page Maya's own fund list (maya.tase.co.il/he/funds/all) links each ETF to; its "פרטי קרן" part prints "מדיניות תשלומים", the
 * fixed, variable and trustee fees and the prospectus's link, and its top part "שער אחרון" in agorot (1148162, read 2026-12-06; its fees
 * match data/funds/1148162@2026-12-04.json). Maya's page of an ETF shows its name and no data: its data call answered 404 for 1148162 and
 * 1143718. Any other fund's is on Maya, which prints its buy and redemption prices, "מדיניות תשלומים", its ISIN and its three fees
 * (5139282, read 2026-12-06); the market site has no page for it ("etf" and "security" both fall back to the exchange's home page). On Maya
 * an ETF's number sits under the same "mutual-funds" address as any other fund's; "etfs" does not exist there (47 of 47 checked).
 */
export function israeliFundPage(kind: IsraeliFundKind, number: string): TasePage {
  switch (kind) {
    case "etf":
      return { site: "tase-market", href: `https://market.tase.co.il/he/market_data/etf/${number}/major_data` };
    case "mutual":
      return { site: "maya", href: `https://maya.tase.co.il/he/funds/mutual-funds/${number}` };
    default:
      return assertNever(kind);
  }
}

/** The fund's page on justETF, by its ISIN: the profile address justETF gives every fund. */
export const justEtfUrl = (isin: Isin): string => `https://www.justetf.com/en/etf-profile.html?isin=${isin}`;

/**
 * The Tel Aviv security number an Israeli ISIN holds: "IL", then the number zero-padded to nine digits, then a check digit. Every Israeli
 * row of data/funds with an ISIN follows it, for example 1143700 and IL0011437006, 1201003 and IL0012010034, 1218916 and IL0012189168
 * (data/funds/*@2026-12-04.json), as Maya prints 5139282's as IL0051392822 (read 2026-12-06). Null for any other ISIN, and for an Israeli
 * one whose middle is not digits.
 */
export function taseNumberOfIsin(isin: Isin): TaseNumber | null {
  const middle = /^IL(\d{9})\d$/.exec(isin)?.[1];
  if (middle === undefined) return null;
  const number = middle.replace(/^0+/, "");
  return isTaseNumber(number) ? number : null;
}

/** The Tel Aviv number a fund's number gives: the number typed, or the one an Israeli ISIN holds (`taseNumberOfIsin`); none for any other. */
export function taseNumberOf(read: FundNumber): TaseNumber | null {
  switch (read.kind) {
    case "tase":
      return read.number;
    case "isin":
      return taseNumberOfIsin(read.isin);
    case "not-isin":
    case "none":
      return null;
    default:
      return assertNever(read);
  }
}

/**
 * Where the fund is bought and where it is registered, as the panel answered them, which decide an Israeli fund's page: an Israeli fund
 * bought on the exchange is an ETF, one bought through its manager a mutual fund (`BUY_AT`).
 */
export type FundPlace = { readonly buyAt: BuyAt | null; readonly country: CountryAnswer | null };

/** An Israeli fund's own page: its kind, which names the site (`israeliFundPage`), and its Tel Aviv number. */
export type IsraeliFund = { readonly kind: IsraeliFundKind; readonly number: TaseNumber };

/**
 * The Israeli fund a number and the panel's answers name, whose own page a link can open: a fund registered in Israel, its Tel Aviv
 * number typed or read out of its Israeli ISIN (`taseNumberOfIsin`), bought on the exchange (an ETF) or through its manager (a mutual
 * fund). None before where it is bought is answered, since the two kinds' pages are on different sites.
 */
export function israeliFundOf(read: FundNumber, place: FundPlace): IsraeliFund | null {
  if (place.country !== "IL") return null;
  const number = taseNumberOf(read);
  if (number === null) return null;
  switch (place.buyAt) {
    case "tase":
      return { kind: "etf", number };
    case "manager":
      return { kind: "mutual", number };
    case null:
    case "us-usd":
    case "europe-eur":
    case "europe-usd":
      return null;
    default:
      return assertNever(place.buyAt);
  }
}

/**
 * The fund's page on the Tel Aviv exchange's sites, which the number's box opens, by its security number: an Israeli fund's own page
 * (`israeliFundPage`), an ETF's for one bought on the exchange, else Maya's, before where it is bought is answered too; any other fund's
 * generic page on the market site, which every security traded in Tel Aviv has, while Maya sends a foreign fund's number to its home page
 * (1159094, iShares MSCI Europe, 2026-12-06). Before the country is answered, the market site's.
 */
export const taseUrl = (number: TaseNumber, place: FundPlace): string => (place.country === "IL" ? israeliFundPage(place.buyAt === "tase" ? "etf" : "mutual", number).href : taseSecurityHref(number));

/**
 * A page a question's "where to find it" names, which a fund's number can open on its own: justETF's, by an ISIN; the Tel Aviv market
 * site's generic page, by a security number; an Israeli fund's own page (`israeliFundOf`).
 */
export type WherePage = "justetf" | "tase-market" | "israeli-fund";

/** A question's "?": what the answer changes and where to find it, and the pages those words name, none where they name no page a number opens. */
/**
 * The row an answer is in on one site's page, by its words: the link opens the page scrolled to them, by a text fragment (`#:~:text=`,
 * the URL Fragment Text Directive, WICG https://wicg.github.io/scroll-to-text-fragment/), built by the kit's `DocLink` through
 * `sourceHref`. The browser scrolls to the first match; one that doesn't support it, or a page where the words aren't found, opens at the
 * top. Each row's words are the first match on its page, read 2026-12-06 on justETF (IE00B5BMR087), the market site's ETF page (1148162)
 * and Maya (5139282); clicked from another page, each scrolled to its row, the exchange's pages too, though they draw their content late.
 */
export type WhereRow = { readonly site: FundSite; readonly words: string };

/**
 * A question's "?": what the answer changes and where to find it, the pages those words name (none where they name no page a number
 * opens), and the row the answer is in on each site's page; a site without its row opens at the top, where its answer is (justETF's
 * current price).
 */
export type Where = { readonly about: string; readonly text: string; readonly pages: readonly WherePage[]; readonly rows: readonly WhereRow[] };

/** A site a link to this fund's page opens, which its words name. */
export type FundSite = "justetf" | TaseSite;

/** This fund's page under a question: its address and the site it is on. */
export type WhereLink = { readonly site: FundSite; readonly href: string };

/** The words of the row the answer is in on the link's site, none where the help names no row there. */
export const rowAt = (link: WhereLink, rows: readonly WhereRow[]): string | null => rows.find((r) => r.site === link.site)?.words ?? null;

/**
 * This fund's page where a question's help names one, when its number gives that page; null where none does. An Israeli fund's own page
 * comes first where the help names it, since it is the fund's own; else justETF's by an ISIN, or the market site's by a security number.
 */
export function whereUrl(pages: readonly WherePage[], read: FundNumber, place: FundPlace): WhereLink | null {
  const israeli = pages.includes("israeli-fund") ? israeliFundOf(read, place) : null;
  if (israeli) return israeliFundPage(israeli.kind, israeli.number);
  switch (read.kind) {
    case "isin":
      // justETF lists no Israeli fund: an Israeli ISIN, which holds a Tel Aviv number, gets no justETF link
      return pages.includes("justetf") && taseNumberOfIsin(read.isin) === null ? { site: "justetf", href: justEtfUrl(read.isin) } : null;
    case "tase":
      return pages.includes("tase-market") ? { site: "tase-market", href: taseSecurityHref(read.number) } : null;
    case "not-isin":
    case "none":
      return null;
    default:
      return assertNever(read);
  }
}
