// Which provider an index's typed name belongs to (index-provider.ts): the provider's name as a whole word, in any case, with or without
// the digits glued to it; any other name, a Hebrew one, a STOXX one, or one that names two providers, gets the general help.
import { describe, expect, it } from "vitest";
import { providerOf, type IndexProvider } from "./index-provider";

describe("providerOf", () => {
  it.each<[string, IndexProvider]>([
    ["MSCI World", "msci"],
    ["msci europe", "msci"],
    ["MSCI ACWI IMI", "msci"],
    ["מדד MSCI World", "msci"],
    ["S&P 500", "sp"],
    ["s&p 500 equal weight", "sp"],
    ["S&P500", "sp"],
    ["FTSE All-World", "ftse"],
    ["ftse 100", "ftse"],
    ["FTSE100", "ftse"],
    ["Russell 2000", "ftse"],
    ["russell 1000 value", "ftse"],
    ["Nasdaq-100", "nasdaq"],
    ["NASDAQ 100", "nasdaq"],
    ["Nasdaq100", "nasdaq"],
    ["Solactive GBS Developed Markets Large & Mid Cap", "solactive"],
    ["solactive us large cap", "solactive"],
  ])("%s is %s", (name, provider) => {
    expect(providerOf(name)).toBe(provider);
  });

  it.each([
    "תל אביב 35",
    "מדד ת״א 125",
    "מדד המניות הגדולות בארה״ב",
    "EURO STOXX 50",
    "STOXX Europe 600",
    "Dow Jones Industrial Average",
    "",
    "   ",
    // a provider's letters inside another word are not its name
    "MSCIX",
    "Spanish Equity",
    "Russellville",
    "Nasdaqish",
    "Solactiveness",
    // two providers in one name: the page can't tell which, so the help is the general one
    "MSCI FTSE blend",
  ])("%j gets the general help", (name) => {
    expect(providerOf(name)).toBe("generic");
  });
});
