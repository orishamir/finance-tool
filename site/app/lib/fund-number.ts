// The fund's number in the panel, its first question: what it says of the fund's other answers and what it opens. An ISIN's first two
// letters name the country the fund is registered in; what the number fills is a default the person can change, and the panel says it was
// filled from the number (`FundDraft.fromNumber`). The number also limits the answers the panel draws (`buyChoices`, `countryChoices`): a
// fund bought from its manager is an Israeli tracking fund, which an ISIN of another country never is, and a Tel Aviv security number is
// bought in Israel. A number of digits alone says nothing of where in Israel the fund is bought: an Israeli open tracking fund has one as a
// Tel Aviv ETF does, and no rule ties the one to the other. Any number finds a collected fund it is (`collectedOf`).
import { assertNever, type FundRecord } from "@finance-tool/schema";
import { asksCountry as asksCountryAt, BUY_ABROAD, BUY_IN_ISRAEL, countriesAt, draftWithPlace, isCustomFund, type BuyAt, type CountryAnswer, type FundDraft } from "./custom-entries";
import { COUNTRY_OF_LETTERS, readFundNumber, type FundNumber } from "./fund-id";

/**
 * Where a fund with this number may be bought, the panel's answers in its order: in Israel only for a Tel Aviv security number or an
 * Israeli ISIN; for an ISIN of another country, or of none, in Tel Aviv or abroad, never from its manager, which sells only an Israeli fund
 * (`BUY_AT`); every answer before a number is read.
 */
export function buyChoices(n: FundNumber): readonly BuyAt[] {
  switch (n.kind) {
    case "tase":
      return BUY_IN_ISRAEL;
    case "isin":
      return n.country === "IL" ? BUY_IN_ISRAEL : ["tase", ...BUY_ABROAD];
    case "not-isin":
    case "none":
      return [...BUY_IN_ISRAEL, ...BUY_ABROAD];
    default:
      return assertNever(n);
  }
}

/**
 * The countries the panel draws for where the fund is bought and its number (`countriesAt`): an Israeli ISIN leaves Israel alone, an ISIN
 * of another country or of none every country but Israel; a security number, or none read, leaves what the place does.
 */
export function countryChoices(at: BuyAt | null, n: FundNumber): readonly CountryAnswer[] {
  const open = countriesAt(at);
  if (n.kind !== "isin") return open;
  return n.country === "IL" ? open.filter((x) => x === "IL") : open.filter((x) => x !== "IL");
}


/** The two letters an ISIN of a fund registered in this country starts with; none for another country or none chosen. */
function lettersOf(country: CountryAnswer | null): string | null {
  return Object.entries(COUNTRY_OF_LETTERS).find(([, c]) => c === country)?.[0] ?? null;
}

/**
 * The draft with the number typed, and what the number fills. First what the number rules out goes back to unanswered: where it is bought,
 * and its unit price with it, where `buyChoices` leaves that answer out, and the country where `countryChoices` does. Then an ISIN whose
 * letters name a country fills the country where none is chosen (none, or one the number filled before). A fill the number no longer gives
 * goes back to unanswered; an ISIN being edited that still starts with the letters of the country it filled keeps it, so its prefix stays
 * and the box is not rewritten under the person's caret. `asksCountry`: the index lets the panel ask the country (not an Israeli index);
 * a fund bought from its manager, which is Israeli, is not asked it either.
 */
export function draftWithNumber(d: FundDraft, text: string, asksCountry: boolean): FundDraft {
  const read = readFundNumber(text);
  const buyAt = d.buyAt !== null && buyChoices(read).includes(d.buyAt) ? d.buyAt : null;
  const country = d.country !== null && countryChoices(buyAt, read).includes(d.country) ? d.country : null;
  let next: FundDraft = { ...d, number: text, buyAt, country, unitPrice: buyAt === d.buyAt ? d.unitPrice : null, fromNumber: { country: country === d.country && d.fromNumber.country } };
  // the country: from an ISIN's letters, where none is chosen
  const fill = read.kind === "isin" && asksCountry && asksCountryAt(buyAt) ? read.country : null;
  if (fill && (next.country === null || next.fromNumber.country)) {
    const placed = next.buyAt ? draftWithPlace(next, { buyAt: next.buyAt, country: fill }) : { ...next, country: fill };
    // filled where the country is open after where the fund is bought, not where a closed one gave way to none
    next = { ...placed, fromNumber: { country: placed.country === fill } };
  } else if (!fill && next.fromNumber.country && !startsWithLettersOf(text, next.country) && !mayBeRestOfIsin(text)) next = { ...next, country: null, fromNumber: { country: false } };
  return next;
}

/**
 * Whether text may be what follows an ISIN's two letters, still being typed or edited: up to ten letters and digits. Behind a country's
 * letters it is kept as typed (`numberFromBox`) and the letters stay shown (`prefixOf`), so a TASE security number or a ticker typed
 * there is stored as itself, and the rest of an ISIN keeps its letters on screen until it is whole.
 */
const mayBeRestOfIsin = (text: string): boolean => /^[A-Z0-9]{1,10}$/.test(text.trim().toUpperCase());

/** Whether a number starts with the two letters of an ISIN of a fund registered in this country. */
const startsWithLettersOf = (number: string, country: CountryAnswer | null): boolean => {
  const letters = lettersOf(country);
  return !!letters && number.trim().toUpperCase().startsWith(letters);
};

/** The draft with an answer the person chose to where it is bought or where it is registered: what the number filled of it is theirs now. */
export function draftWithChosenPlace(d: FundDraft, place: { readonly buyAt: BuyAt; readonly country: CountryAnswer | null }, chose: "buyAt" | "country"): FundDraft {
  const next = draftWithPlace(d, place);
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
  if ((letters === null || letters === "")) return null;
  return d.number === "" || d.number.toUpperCase().startsWith(letters) || mayBeRestOfIsin(d.number) ? letters : null;
}

/** What the box shows of the number behind its prefix: the number less the letters where it holds them, else the number as typed. */
export const boxText = (number: string, prefix: string | null): string => (prefix !== null && prefix !== "" && number.toUpperCase().startsWith(prefix) ? number.slice(prefix.length) : number);

/**
 * The number from what is in the box behind a prefix: text that starts with the prefix's letters keeps them once (no "LULU…"); a whole ISIN
 * of other letters stands as typed; an empty box is no number. The letters join anything else only where the two make a whole ISIN, twelve
 * characters of its shape; anything shorter, the rest of an ISIN still being typed, a TASE security number or a ticker, is the number as
 * typed, so a collected fund's TASE number behind Ireland's letters finds it (`collectedOf`) and a part of an ISIN is never stored as one.
 */
export function numberFromBox(box: string, prefix: string | null): string {
  if ((prefix === null || prefix === "")) return box;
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
export type NumberNote = { readonly kind: "other-country"; readonly letters: string; readonly isin: CountryAnswer; readonly chosen: CountryAnswer; readonly switchTo: CountryAnswer | null } | { readonly kind: "not-isin" };

export function numberNoteOf(d: Pick<FundDraft, "number" | "country" | "buyAt" | "fromNumber">, asksCountry: boolean): NumberNote | null {
  const read = readFundNumber(d.number);
  if (read.kind === "not-isin") return { kind: "not-isin" };
  if (read.kind !== "isin" || !read.country || !asksCountry || d.country === null || d.fromNumber.country || read.country === d.country) return null;
  return { kind: "other-country", letters: read.letters, isin: read.country, chosen: d.country, switchTo: countryChoices(d.buyAt, read).includes(read.country) ? read.country : null };
}

/** The collected fund, on any index, whose ISIN or TASE security number the number is; none for a fund the person typed. */
export function collectedOf(number: string, funds: readonly FundRecord[]): FundRecord | null {
  const t = number.trim().toUpperCase();
  if (t === "") return null;
  return funds.find((f) => !isCustomFund(f) && (f.identifiers.isin?.toUpperCase() === t || f.identifiers.tase_number === t)) ?? null;
}
