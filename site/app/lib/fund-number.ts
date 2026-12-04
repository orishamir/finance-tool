// The number a person types for a fund they add ("סימול או ISIN"), read for what it says of the fund's other answers: an ISIN's first two
// letters, for a fund the country it is registered in. What the number fills is a default the person can change, and the panel says it was
// filled from the number (`FundDraft.fromNumber`). A number of digits alone says nothing of where the fund is bought: an Israeli open
// tracking fund, bought from its manager, has a seven-digit number as a Tel Aviv ETF does, and no rule ties the one to the other; such a
// number only finds a collected fund (`collectedOf`).
import type { FundRecord } from "@finance-tool/schema";
import { countryChoicesAt, draftWithPlace, isCustomFund, type BuyAt, type CountryAnswer, type FundDraft } from "./custom-entries";

/** An ISIN as the rule base backs reading one: twelve characters, the first two letters, the last a digit (ETF-133, ETF-134). */
const ISIN = /^[A-Z]{2}[A-Z0-9]{9}\d$/;
/** The first two letters of an ISIN that name no country (ETF-133): an international, European or other code a fund's country is not read from. */
const NO_COUNTRY = new Set(["XS", "EU", "EZ", "XT", "QZ", "XA", "XB", "XC", "XD"]);
/** The country answers an ISIN's letters name; any other country's letters are "another country". */
const COUNTRY_OF_LETTERS: Readonly<Record<string, CountryAnswer>> = { IE: "IE", LU: "LU", US: "US", IL: "IL" };

/**
 * What a fund's number is: an ISIN with its letters, which name its country (`country`) or none (a code of ETF-133's that names no
 * country); text that starts as an ISIN would, twelve characters or more, that is not one (`not-isin`); or anything else, a number still
 * being typed or a TASE security number among it.
 */
export type FundNumber = { kind: "isin"; letters: string; country: CountryAnswer | null } | { kind: "not-isin" } | { kind: "other" };

export function readFundNumber(text: string): FundNumber {
  const t = text.trim().toUpperCase();
  if (ISIN.test(t)) {
    const letters = t.slice(0, 2);
    return { kind: "isin", letters, country: NO_COUNTRY.has(letters) ? null : (COUNTRY_OF_LETTERS[letters] ?? "other") };
  }
  return /^[A-Z]{2}/.test(t) && t.length >= 12 ? { kind: "not-isin" } : { kind: "other" };
}

/** The two letters an ISIN of a fund registered in this country starts with; none for another country or not sure. */
function lettersOf(country: CountryAnswer): string | null {
  return Object.entries(COUNTRY_OF_LETTERS).find(([, c]) => c === country)?.[0] ?? null;
}

/** The answer a country stands as among the country question's answers after this answer to where the fund is bought: abroad, "not sure" stands for another country too. */
function answerAt(country: CountryAnswer, buyAt: BuyAt | null): CountryAnswer {
  return country === "other" && countryChoicesAt(buyAt).unsureIsOther ? "unsure" : country;
}

/**
 * The draft with the number typed, and what the number fills: an ISIN whose letters name a country fills the country where the person has
 * not chosen one ("not sure", or one the number filled before). A fill the number no longer gives goes back to unanswered; an ISIN being
 * edited that still starts with the letters of the country it filled keeps it, so its prefix stays and the box is not rewritten under the
 * person's caret. Nothing else of the draft moves: where the fund is bought, and its unit price, are the person's. `asksCountry`: the panel
 * asks the country (not on an Israeli index, nor for a fund bought from its manager, which is Israeli).
 */
export function draftWithNumber(d: FundDraft, text: string, currencyOfIndex: string | null, asksCountry: boolean): FundDraft {
  const read = readFundNumber(text);
  let next: FundDraft = { ...d, number: text };
  // the country: from an ISIN's letters, where none is chosen
  const fill = read.kind === "isin" && asksCountry ? read.country : null;
  if (fill && (d.country === "unsure" || d.fromNumber.country)) {
    const placed = next.buyAt ? draftWithPlace(next, { buyAt: next.buyAt, country: fill }, currencyOfIndex) : { ...next, country: fill };
    // filled where the answer it stands as is open after where the fund is bought, not where a closed one gave way to "not sure"
    next = { ...placed, fromNumber: { country: placed.country === answerAt(fill, placed.buyAt) } };
  } else if (!fill && d.fromNumber.country && !startsWithLettersOf(text, d.country) && !mayBeRestOfIsin(text)) next = { ...next, country: "unsure", fromNumber: { country: false } };
  return next;
}

/**
 * Whether text may be what follows an ISIN's two letters, still being typed or edited: up to ten letters and digits. Behind a country's
 * letters it is kept as typed (`numberFromBox`) and the letters stay shown (`prefixOf`), so a TASE security number or a ticker typed
 * there is stored as itself, and the rest of an ISIN keeps its letters on screen until it is whole.
 */
const mayBeRestOfIsin = (text: string): boolean => /^[A-Z0-9]{1,10}$/.test(text.trim().toUpperCase());

/** Whether a number starts with the two letters of an ISIN of a fund registered in this country. */
const startsWithLettersOf = (number: string, country: CountryAnswer): boolean => {
  const letters = lettersOf(country);
  return !!letters && number.trim().toUpperCase().startsWith(letters);
};

/** The draft with an answer the person chose to where it is bought or where it is registered: what the number filled of it is theirs now. */
export function draftWithChosenPlace(d: FundDraft, place: { buyAt: BuyAt; country: CountryAnswer }, chose: "buyAt" | "country", currencyOfIndex: string | null): FundDraft {
  const next = draftWithPlace(d, place, currencyOfIndex);
  // a country the new answer closed gave way: it is no longer the number's
  const countryKept = next.country === d.country;
  return { ...next, fromNumber: { country: chose === "country" || !countryKept ? false : d.fromNumber.country } };
}

/** A country chosen before where the fund is bought is: the number's fill of it is the person's now. */
export const draftWithChosenCountry = (d: FundDraft, country: CountryAnswer): FundDraft => ({ ...d, country, fromNumber: { country: false } });

/**
 * The fixed letters before the number's box: the chosen country's, where it has them and the number is empty, starts with them, or may
 * still be the rest of its ISIN (`mayBeRestOfIsin`); none for a number that is anything else (an ISIN of another country, a longer text).
 * None for Israel: an Israeli fund is also known by its TASE security number, which its letters would only stand in front of.
 */
export function prefixOf(d: Pick<FundDraft, "country" | "number">): string | null {
  const letters = d.country === "IL" ? null : lettersOf(d.country);
  if (!letters) return null;
  return d.number === "" || d.number.toUpperCase().startsWith(letters) || mayBeRestOfIsin(d.number) ? letters : null;
}

/** What the box shows of the number behind its prefix: the number less the letters where it holds them, else the number as typed. */
export const boxText = (number: string, prefix: string | null): string => (prefix && number.toUpperCase().startsWith(prefix) ? number.slice(prefix.length) : number);

/**
 * The number from what is in the box behind a prefix: text that starts with the prefix's letters keeps them once (no "LULU…"); a whole ISIN
 * of other letters stands as typed; an empty box is no number. The letters join anything else only where the two make a whole ISIN, twelve
 * characters of its shape; anything shorter, the rest of an ISIN still being typed, a TASE security number or a ticker, is the number as
 * typed, so a collected fund's TASE number behind Ireland's letters finds it (`collectedOf`) and a part of an ISIN is never stored as one.
 */
export function numberFromBox(box: string, prefix: string | null): string {
  if (!prefix) return box;
  const t = box.trim().toUpperCase();
  if (t === "" || t.startsWith(prefix)) return box.trim() === "" ? "" : box;
  if (readFundNumber(box).kind === "isin") return box;
  const joined = `${prefix}${box.trim()}`;
  return readFundNumber(joined).kind === "isin" ? joined : box;
}

/**
 * What the number says against the country chosen: an ISIN whose letters name another country than the one the person chose (the run uses
 * theirs), with the answer a tap switches to where the question offers it; or a text that starts as an ISIN would and is not one, which
 * may be a typo, said instead, since a typo can make the letters wrong. Null where they agree, or the number says nothing of it.
 */
export type NumberNote = { kind: "other-country"; letters: string; isin: CountryAnswer; chosen: CountryAnswer; switchTo: CountryAnswer | null } | { kind: "not-isin" };

export function numberNoteOf(d: Pick<FundDraft, "number" | "country" | "buyAt" | "fromNumber">, asksCountry: boolean): NumberNote | null {
  const read = readFundNumber(d.number);
  if (read.kind === "not-isin") return { kind: "not-isin" };
  if (read.kind !== "isin" || !read.country || !asksCountry || d.country === "unsure" || d.fromNumber.country) return null;
  const isin = answerAt(read.country, d.buyAt);
  if (isin === d.country) return null;
  const choices = countryChoicesAt(d.buyAt);
  return { kind: "other-country", letters: read.letters, isin: read.country, chosen: d.country, switchTo: choices.open.includes(isin) ? isin : null };
}

/** The collected fund, on any index, whose ISIN or TASE security number the number is; none for a fund the person typed. */
export function collectedOf(number: string, funds: readonly FundRecord[]): FundRecord | null {
  const t = number.trim().toUpperCase();
  if (t === "") return null;
  return funds.find((f) => !isCustomFund(f) && (f.identifiers.isin?.toUpperCase() === t || f.identifiers.tase_number === t)) ?? null;
}
