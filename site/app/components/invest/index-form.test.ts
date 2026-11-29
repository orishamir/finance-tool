// The form of an index the person adds (D44, method F-107): its country table's checks, what it says a fund on the index can be counted for,
// and what a save does, new and edited. The expected ends are F-107 (b)'s table times the yield and shares typed, worked by hand; none is
// copied from what the code printed.
import { describe, expect, it } from "vitest";
import { COMPANY_COUNTRIES } from "@finance-tool/engine";
import { buildIndicesBundle } from "../../lib/providers.server";
import { countryErrors, INDEX_COUNTRIES, otherShare, rowsKept, type CountryRow, type CountryShare, type IndexCountry } from "../../lib/index-facts";
import { entered } from "../../lib/value";
import type { CustomIndex } from "../../lib/invest";
import { invest as copy } from "../../copy";
import { indexHolds, indexSaveOf, reachOf, type IndexDraft } from "./index-form";

const bundle = buildIndicesBundle();
const t = bundle.today;
const shares = (xs: [IndexCountry, number][]): CountryShare[] => xs.map(([country, v]) => ({ country, share: entered(v, "pct", t) }));
const rows = (xs: [IndexCountry | null, number | null][]): CountryRow[] => xs.map(([country, share]) => ({ country, share }));
/** MSCI Europe as its factsheet gives it: yield 3.1%, five countries read and Sweden, 20% elsewhere. */
/** What an item says under it, as text. */
const noteOf = (x: { note?: unknown } | undefined): string => (typeof x?.note === "string" ? x.note : "");
const europe = { dividendYield: entered(3.1, "pct_per_year", t), countries: shares([["uk", 22], ["fr", 17], ["ch", 15], ["de", 14], ["nl", 7], ["se", 5]]) };

describe("the country table", () => {
  it("offers first the countries whose rates the rule base has read, in the engine's order, then Israel", () => {
    expect(INDEX_COUNTRIES.slice(0, COMPANY_COUNTRIES.length)).toEqual([...COMPANY_COUNTRIES]);
    expect(INDEX_COUNTRIES[COMPANY_COUNTRIES.length]).toBe("il");
    expect(new Set(INDEX_COUNTRIES).size).toBe(INDEX_COUNTRIES.length);
    for (const x of INDEX_COUNTRIES) expect(copy.indexCountries[x], x).toBeTruthy();
  });

  it("checks that the shares together are at most 100%, and that a share has its country", () => {
    expect(countryErrors(rows([["uk", 60], ["fr", 40]]))).toEqual([]);
    expect(countryErrors(rows([["uk", 60], ["fr", 40.5]]))).toEqual(["over-100"]);
    expect(countryErrors(rows([[null, 10]]))).toEqual(["no-country"]);
    // a row being typed, with neither, is no error
    expect(countryErrors(rows([[null, null], ["uk", 30]]))).toEqual([]);
  });

  it("says what an index holds in short: its two biggest countries and how many more", () => {
    expect(indexHolds(europe)).toBe("בריטניה, צרפת ועוד 4 מדינות");
    expect(indexHolds({ countries: shares([["jp", 30], ["us", 60], ["ca", 10]]) })).toBe("ארה״ב, יפן ועוד מדינה אחת");
    expect(indexHolds({ countries: shares([["us", 100]]) })).toBe("ארה״ב");
    expect(indexHolds({})).toBeNull();
  });

  it("keeps a row with a country and a share above 0, each country once; the other countries are what is left of 100%, computed", () => {
    expect(rowsKept(rows([["uk", 22], [null, 5], ["fr", null], ["uk", 3], ["de", 0]]))).toEqual([{ country: "uk", share: 22 }]);
    expect(otherShare(europe.countries)).toBeCloseTo(20, 9);
    expect(otherShare(shares([["us", 100]]))).toBe(0);
  });
});

describe("what a fund on the index can be counted for, as the form is typed (F-107)", () => {
  it("MSCI Europe: a Luxembourg fund 0.260% to 0.442% a year, an Irish or Israeli one 0.167% to 0.442%, at two ends that say on which countries' claims", () => {
    const { items, standing } = reachOf(bundle, europe);
    const lu = items.find((x) => x.id === "held-luxembourg");
    expect(lu?.state).toBe("range");
    // Luxembourg: France 0 to 25%, Switzerland 35%, Germany 15 to 26.375%, the Netherlands 15%, the UK 0; × 3.1% × each share
    expect(noteOf(lu)).toContain("0.26%");
    expect(noteOf(lu)).toContain("0.44%");
    expect(noteOf(lu)).toContain(copy.indexCountries.fr);
    expect(noteOf(lu)).not.toContain(copy.indexCountries.ch);
    // Ireland and Israel share their ends on these countries: Switzerland 15 to 35% too
    const ie = items.find((x) => x.id === "held-ireland-israel");
    expect(noteOf(ie)).toContain("0.17%");
    expect(noteOf(ie)).toContain(copy.indexCountries.ch);
    expect(items.find((x) => x.id === "unread")).toMatchObject({ state: "left-out", text: copy.indexForm.reach.unread("25%") });
    expect(noteOf(items.find((x) => x.id === "unread"))).toContain(copy.indexCountries.se);
    expect(items.find((x) => x.id === "us-keeps")?.state).toBe("left-out");
    expect(standing).toBe("rangeUnread");
  });

  it("with no yield or no countries, says what to enter, and that until then nothing is counted", () => {
    const noYield = reachOf(bundle, { countries: europe.countries });
    expect(noYield.items.filter((x) => x.state === "fill").map((x) => x.id)).toEqual(["need-yield"]);
    expect(noYield.items.some((x) => x.id.startsWith("held-"))).toBe(false);
    expect(noYield.standing).toBe("missing");
    expect(reachOf(bundle, {}).items.filter((x) => x.state === "fill").map((x) => x.id)).toEqual(["need-yield", "need-countries"]);
  });

  it("an index all in countries not read counts nothing; one all in countries read leaves nothing out", () => {
    expect(reachOf(bundle, { dividendYield: europe.dividendYield, countries: shares([["se", 100]]) }).standing).toBe("unread");
    const whole = reachOf(bundle, { dividendYield: europe.dividendYield, countries: shares([["uk", 50], ["nl", 50]]) });
    expect(whole.items.find((x) => x.id === "unread")).toBeUndefined();
    // the UK withholds nothing and the Netherlands' 15% is the same for every fund country: one figure, 15% × 3.1% × 50%
    expect(whole.items.find((x) => x.id === "held-luxembourg-ireland-israel-us")?.text).toContain("0.23%");
  });
});

describe("saving the form", () => {
  const draft = (over: Partial<IndexDraft> = {}): IndexDraft => ({ name: "MSCI Europe", yieldPct: 3.1, rows: rows([["uk", 22], ["se", 5]]), ...over });
  const saved: CustomIndex = { id: "custom-msci-europe", name: "MSCI Europe", added: "2026-01-02", ...europe };

  it("a new index: its id from its name, today's date, the yield and each share as entered", () => {
    const r = indexSaveOf(draft(), null, [], bundle, t);
    if (r.kind !== "save") throw new Error(r.kind);
    expect(r.index).toMatchObject({ id: "custom-msci-europe", name: "MSCI Europe", added: t });
    expect(r.index.dividendYield).toMatchObject({ value: 3.1, unit: "pct_per_year", state: "entered" });
    expect(r.index.countries?.map((x) => [x.country, x.share.value, x.share.unit, x.share.state])).toEqual([["uk", 22, "pct", "entered"], ["se", 5, "pct", "entered"]]);
  });

  it("a name the site knows goes to its page instead; a name another added index has, or none, or a table over 100%, is said and not saved", () => {
    expect(indexSaveOf(draft({ name: "S&P 500" }), null, [], bundle, t)).toEqual({ kind: "known", id: "index-sp500" });
    expect(indexSaveOf(draft(), null, [saved], bundle, t)).toEqual({ kind: "wrong", errors: ["name-taken"] });
    expect(indexSaveOf(draft({ name: "  " }), null, [], bundle, t)).toEqual({ kind: "wrong", errors: ["name-empty"] });
    expect(indexSaveOf(draft({ rows: rows([["uk", 80], ["fr", 30]]) }), null, [], bundle, t)).toEqual({ kind: "wrong", errors: ["over-100"] });
  });

  it("an edit keeps the index's id and the day it was added, and the date of each value it does not change", () => {
    const r = indexSaveOf({ name: "MSCI Europe (EUR)", yieldPct: 3.1, rows: [...europe.countries.map((x) => ({ country: x.country, share: x.share.value as number })).slice(0, 5), { country: "se", share: 6 }] }, saved, [saved], bundle, "2026-12-01");
    if (r.kind !== "save") throw new Error(r.kind);
    expect(r.index).toMatchObject({ id: saved.id, name: "MSCI Europe (EUR)", added: "2026-01-02" });
    expect(r.index.dividendYield).toBe(saved.dividendYield);
    expect(r.index.countries?.[0]?.share).toBe(saved.countries?.[0]?.share);
    // the share changed is dated the day of the edit
    expect(r.index.countries?.find((x) => x.country === "se")?.share).toMatchObject({ value: 6, checked: "2026-12-01" });
    // its own name is not taken by itself
    expect(indexSaveOf(draft(), saved, [saved], bundle, t).kind).toBe("save");
  });

  it("an edit that clears the yield or every country leaves them out of the index", () => {
    const r = indexSaveOf({ name: "MSCI Europe", yieldPct: null, rows: rows([[null, null]]) }, saved, [saved], bundle, t);
    if (r.kind !== "save") throw new Error(r.kind);
    expect(r.index.dividendYield).toBeUndefined();
    expect(r.index.countries).toBeUndefined();
  });
});
