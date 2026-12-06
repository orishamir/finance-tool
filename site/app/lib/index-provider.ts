// The provider an index's typed name belongs to, so the index form can say where that provider prints the index's yearly gross returns
// (copy `invest.indexForm.where`). Only the providers whose path to that table was seen have their own help; any other name, a STOXX
// one too, gets the general help.

/** The providers with their own help, and the general help for every other name. */
export type IndexProvider = "msci" | "sp" | "ftse" | "nasdaq" | "solactive" | "generic";

/** Each provider's words, as whole lowercase words of the name; FTSE Russell's indices carry either of its two names. */
const WORDS: Readonly<Record<Exclude<IndexProvider, "generic">, readonly string[]>> = {
  msci: ["msci"],
  sp: ["s&p"],
  ftse: ["ftse", "russell"],
  nasdaq: ["nasdaq"],
  solactive: ["solactive"],
};

const PROVIDERS = ["msci", "sp", "ftse", "nasdaq", "solactive"] as const;

/** A word of the name is the provider's word itself or that word with digits glued to it ("S&P500", "FTSE100"). */
const isWord = (word: string, of: string): boolean => word.startsWith(of) && /^\d*$/.test(word.slice(of.length));

/**
 * The provider whose word is a whole word of the name, in any case. A name with no provider's word, a Hebrew one included, and a name
 * with the words of two providers, which the page can't tell apart, get the general help.
 */
export function providerOf(name: string): IndexProvider {
  const words = name.toLowerCase().split(/[^a-z0-9&]+/).filter((w) => w !== "");
  const found = PROVIDERS.filter((p) => WORDS[p].some((of) => words.some((w) => isWord(w, of))));
  return found.length === 1 ? (found[0] ?? "generic") : "generic";
}
