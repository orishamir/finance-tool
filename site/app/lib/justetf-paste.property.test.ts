// The justETF paste reader (justetf-paste.ts) fuzzed: whatever text is pasted it neither throws nor reads a value of the wrong shape; on a real
// page with lines lost, what it still reads is what the page says, never a neighbour's value (the chart's or the risk section's currency, a
// listing in another currency); and noise that changes nothing a person reads (blank lines, spaces, Windows line ends, text before or after,
// the page pasted twice) changes nothing it reads; and when the page changes (an advertisement or a similar fund's box dropped in anywhere,
// printing the page's own words with other values, or its sections in another order) each answer is the page's or left unread, never wrong.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { BUY_ABROAD } from "./custom-entries";
import { draftWithPaste, readPastedPage, type PastedFund } from "./justetf-paste";
import { isharesEurope, isharesEuropeLive, vanguardAllWorldDist, xtrackersEurope } from "./justetf-paste-fixtures";
import { FUND_YEARS_CURRENCIES } from "./index-years";
import { draftOf, indexYearsOf } from "./typed-fund-fixtures";

const PAGES = [isharesEuropeLive, isharesEurope, xtrackersEurope, vanguardAllWorldDist];
const live = readPastedPage(isharesEuropeLive);
const liveLines = isharesEuropeLive.split("\n");
const years = indexYearsOf("2026-12-06", [36.25, 2.43, 20.66, -14.53], "USD");

/** Every value read has the shape its field promises. */
function wellFormed(p: PastedFund): void {
  for (const n of [p.ter, p.yield]) if (n !== null) expect(Number.isFinite(n) && n >= 0).toBe(true);
  expect(new Set(p.returns.map((r) => r.year)).size).toBe(p.returns.length);
  for (const r of p.returns) expect(Number.isFinite(r.pct)).toBe(true);
  if (p.returnsCurrency !== null) expect(FUND_YEARS_CURRENCIES).toContain(p.returnsCurrency);
  if (p.quote !== null) expect([/^[A-Z]{3}$/.test(p.quote.currency), Number.isFinite(p.quote.value) && p.quote.value > 0]).toEqual([true, true]);
  if (p.inception !== null) expect(new Date(`${p.inception}T00:00:00Z`).toISOString().slice(0, 10)).toBe(p.inception);
  if (p.isin !== null) expect(p.isin).toMatch(/^[A-Z]{2}[A-Z0-9]{9}\d$/);
  if (p.index !== null) expect([p.index.trim() === p.index && p.index !== "", /[\t\r\n]/.test(p.index)]).toEqual([true, false]);
  expect(new Set(p.buyAt).size).toBe(p.buyAt.length);
  for (const a of p.buyAt) expect(BUY_ABROAD).toContain(a);
  const { draft } = draftWithPaste(draftOf(null, { buyAt: null, country: null }, false, years), p, years, true);
  if (draft.unitPrice !== null) expect(draft.unitPrice.value > 0).toBe(true);
  if (p.isin !== null) expect(draft.number).toBe(p.isin);
}

/** A line a page might hold: one of the pages' own lines, a label with a stray value, or anything at all. */
const line = fc.oneof(
  fc.constantFrom(...PAGES.flatMap((p) => p.split("\n"))),
  fc.tuple(fc.constantFrom("Quote", "Performance", "TER", "Total expense ratio", "Fund domicile", "Inception/ Listing Date", "Index", "ISIN", "2025", "EUR", "USD", "Listing\tTrade Currency"), fc.string()).map(([a, b]) => `${a}\t${b}`),
  fc.constantFrom("EUR", "USD", "ILS", "GBP", "Performance", "Quote", "EUR 0", "EUR 1,234.5", "USD -3", "EUR 1e9", "2025\t+%", "2025\t+-3%", "9999\t5%", "0000\t1%", "31 February 2020", "ISIN XX0000000000", "ISIN IE00B4K48X8", "Index", "Index\t", "S&P 500", "Investment focus"),
  fc.string(),
  fc.string({ unit: "grapheme", maxLength: 40 }),
);

describe("whatever is pasted, the reader neither throws nor reads a value of the wrong shape", () => {
  it("on lines drawn from real pages, labels with stray values and arbitrary text", () => {
    fc.assert(fc.property(fc.array(line, { maxLength: 120 }), (ls) => wellFormed(readPastedPage(ls.join(fc.sample(fc.constantFrom("\n", "\r\n"), 1)[0])))));
  });
  it("on arbitrary text", () => {
    fc.assert(fc.property(fc.string({ unit: "binary", maxLength: 2000 }), (t) => wellFormed(readPastedPage(t))));
  });
});

describe("on part of the real page, what is read is what the page says", () => {
  // a person who copies part of a page copies one stretch of it, from any line to any line below
  it("never the chart's or the risk section's currency, a listing in another currency, or another number", () => {
    fc.assert(
      fc.property(fc.nat({ max: liveLines.length }), fc.nat({ max: liveLines.length }), (a, b) => {
        const p = readPastedPage(liveLines.slice(Math.min(a, b), Math.max(a, b)).join("\n"));
        wellFormed(p);
        if (p.returnsCurrency !== null) expect(p.returnsCurrency).toBe("USD");
        if (p.quote !== null) expect(p.quote).toEqual(live.quote);
        for (const r of p.returns) expect(live.returns).toContainEqual(r);
        for (const [k, v] of [["isin", p.isin], ["index", p.index], ["ter", p.ter], ["hedged", p.hedged], ["payout", p.payout], ["country", p.country], ["inception", p.inception]] as const) if (v !== null) expect(v, k).toEqual(live[k]);
        for (const a of p.buyAt) expect(live.buyAt).toContain(a);
      }),
    );
  });
});

describe("noise that changes nothing a person reads changes nothing the reader reads", () => {
  const blank = fc.constantFrom("", " ", "\t", "  ", " ");
  it("blank lines anywhere, spaces at either end of a line, Windows line ends, text before or after, the page twice", () => {
    for (const page of PAGES) {
      const clean = readPastedPage(page);
      const lines = page.split("\n");
      fc.assert(
        fc.property(
          fc.array(fc.array(blank, { maxLength: 2 }), { minLength: lines.length, maxLength: lines.length }),
          fc.array(fc.constantFrom("", " ", "  "), { minLength: lines.length, maxLength: lines.length }),
          fc.constantFrom("\n", "\r\n"),
          fc.constantFrom("", "Some notes of mine\n", "copied from justETF:\n\n"),
          fc.constantFrom("", "\n\nthanks", `\n${page}`),
          (blanks, pads, eol, before, after) => {
            const noisy = before + lines.flatMap((l, i) => [...(blanks[i] ?? []), `${pads[i] ?? ""}${l}${pads[i] ?? ""}`]).join(eol) + after;
            expect(readPastedPage(noisy)).toEqual(clean);
          },
        ),
      );
    }
  });
});

/** Boxes a changed page might carry, each printing the page's own words with another fund's or an advertiser's values. */
const ADS = [
  "Advertisement\nOpen a broker account today\nLearn more",
  "Advertisement\nPerformance\nOur robo-advisor beat the market",
  "Sponsored\nEUR\nPerformance\nSee our fund",
  "Advertisement\nQuote\nUSD 9.99\nper month",
  "Sponsored\nEUR 0.00 order fee",
  "Sponsored: Vanguard FTSE All-World\n2025\t+8.36%\n2024\t+24.65%\n2023\t+17.78%\n2022\t-13.01%",
  "Cheaper alternative\nTER\n0.07% p.a.",
  "Similar ETF\nTotal expense ratio\t0.05% p.a.",
  "Similar ETF\nFund domicile\tLuxembourg\nCurrency hedged\tYes",
  "New fund!\nInception/ Listing Date\t1 March 2024\nInception Date\n2 April 2024",
  "Also listed\nListing\tTrade Currency\nNYSE Arca\tUSD",
  "Similar ETF\nDistribution policy\tDistributing\nDistribution frequency\tQuarterly\nCurrent dividend yield\t3.10%",
  "Compare with\nAmundi MSCI Europe\nAmundi MSCI Europe\nISIN LU1681042609",
  "Similar ETF\nIndex\tS&P 500",
  "Popular index\nIndex\nMSCI World",
  "Sponsored\nISIN US0000000001",
].map((a) => a.split("\n"));

/** Each answer the changed page gives is the page's own, or none. */
function trueOrUnread(p: PastedFund): void {
  wellFormed(p);
  for (const k of ["name", "isin", "index", "ter", "hedged", "payout", "perYear", "yield", "country", "inception", "returnsCurrency", "quote"] as const) if (p[k] !== null) expect(p[k], k).toEqual(live[k]);
  for (const r of p.returns) expect(live.returns).toContainEqual(r);
  for (const a of p.buyAt) expect(live.buyAt).toContain(a);
}

describe("when the page changes, each answer is the page's or left unread, never another value", () => {
  it("boxes dropped in anywhere", () => {
    // each box whole between two of the page's lines, never inside another box
    fc.assert(
      fc.property(fc.array(fc.tuple(fc.nat({ max: liveLines.length }), fc.constantFrom(...ADS)), { maxLength: 4 }), (drops) => {
        const changed = liveLines.flatMap((l, i) => [...drops.filter(([at]) => at === i).flatMap(([, ad]) => ad), l]).concat(drops.filter(([at]) => at === liveLines.length).flatMap(([, ad]) => ad));
        trueOrUnread(readPastedPage(changed.join("\n")));
      }),
    );
  });
  it("its sections in another order", () => {
    const sections = isharesEuropeLive.split("\n…\n");
    fc.assert(fc.property(fc.shuffledSubarray(sections, { minLength: sections.length, maxLength: sections.length }), (order) => trueOrUnread(readPastedPage(order.join("\n…\n")))));
  });
  it("every box at every line of the page", () => {
    for (const ad of ADS) for (let at = 0; at <= liveLines.length; at++) trueOrUnread(readPastedPage([...liveLines.slice(0, at), ...ad, ...liveLines.slice(at)].join("\n")));
  });
});
