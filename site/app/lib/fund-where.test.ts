// The link under a typed fund's question: this fund's page where the question's "?" names one, when its number and answers give that page
// (fund-id.ts `whereUrl`), the unit price's help chosen by where the fund is bought (custom-entries.ts `unitPriceWhere`); and the Tel Aviv
// number an Israeli ISIN holds (`taseNumberOfIsin`). The expected addresses are justETF's profile address, the Tel Aviv market site's
// security and ETF pages and Maya's fund page, as the founder opened them on 2026-12-06; the ISINs' numbers are the Israeli rows of
// data/funds, which print both, and Maya's page of 5139282, which prints IL0051392822.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { invest as copy } from "../copy";
import { draftPriceUnit, unitPriceWhere, type BuyAt, type CountryAnswer } from "./custom-entries";
import { israeliFundOf, readFundNumber, rowAt, taseNumberOf, taseNumberOfIsin, whereUrl, type FundNumber, type FundPlace, type Where } from "./fund-id";

const where = copy.customEntries.where;
const isin = readFundNumber("IE00B4L5Y983");
const tase = readFundNumber("1148162");
const ilIsin = readFundNumber("IL0011437006");
const empty = readFundNumber("");
const foreign: FundPlace = { buyAt: "europe-eur", country: "IE" };
const none: FundPlace = { buyAt: null, country: null };
const place = (buyAt: BuyAt | null, country: CountryAnswer | null): FundPlace => ({ buyAt, country });

/** The unit price's help for a fund bought at `buyAt`. */
function priceWhere(buyAt: "tase" | "europe-eur"): Where {
  const unit = draftPriceUnit({ buyAt });
  if (unit === null) throw new Error(`no unit price at ${buyAt}`);
  return unitPriceWhere(unit);
}

const href = (w: Where, read: FundNumber, at: FundPlace): string | null => whereUrl(w.pages, read, at)?.href ?? null;

describe("the link under a question opens this fund's page where its help names one", () => {
  it("an ISIN opens the fund's justETF page under a question whose help names justETF", () => {
    for (const w of [where.country, where.yearly, where.payout, where.yield, where.perYear, where.tracking, where.hedged, where.buyAt, where.years, copy.customEntries.launchedWhere, priceWhere("europe-eur")]) {
      expect(whereUrl(w.pages, isin, foreign)).toEqual({ site: "justetf", href: "https://www.justetf.com/en/etf-profile.html?isin=IE00B4L5Y983" });
    }
  });

  it("a foreign fund's Tel Aviv security number opens the market site's security page under the unit price of a fund bought in Tel Aviv", () => {
    for (const at of [place("tase", "IE"), place("tase", null)]) expect(whereUrl(priceWhere("tase").pages, tase, at)).toEqual({ site: "tase-market", href: "https://market.tase.co.il/he/market_data/security/1148162/major_data" });
  });

  it("a Tel Aviv security number opens nothing under a question whose help names justETF alone", () => {
    for (const w of [where.country, where.yearly, where.tracking, where.buyAt, where.years, priceWhere("europe-eur")]) expect(href(w, tase, place("tase", "IL"))).toBeNull();
  });

  it("an ISIN opens nothing under the unit price of a fund bought in Tel Aviv, whose help names the exchange's sites", () => {
    expect(href(priceWhere("tase"), isin, place("tase", "IE"))).toBeNull();
  });

  it("an empty number, or one still being typed, opens nothing", () => {
    for (const read of [empty, readFundNumber("IE00B4"), readFundNumber("IL00114")]) {
      expect(href(where.country, read, none)).toBeNull();
      expect(href(priceWhere("tase"), read, place("tase", "IL"))).toBeNull();
      expect(href(where.israeliFees, read, place("tase", "IL"))).toBeNull();
    }
  });

  it("the help a link sits under names the page it opens", () => {
    const all: readonly Where[] = [...Object.values(where), copy.customEntries.launchedWhere, copy.customEntries.numberWhere, copy.customEntries.gapWhere, copy.customEntries.gapWhereHedged];
    for (const w of all) {
      if (w.pages.includes("justetf")) expect(w.text).toContain("justETF");
      if (w.pages.includes("tase-market")) expect(w.text).toContain("באתר הבורסה בתל אביב");
      if (w.pages.includes("israeli-fund")) expect(w.text).toContain("באתר הבורסה");
    }
  });
});

describe("an Israeli fund's link opens its own page: an ETF's on the market site, a mutual fund's on Maya", () => {
  const etf = { site: "tase-market", href: "https://market.tase.co.il/he/market_data/etf/1148162/major_data" };
  const maya = { site: "maya", href: "https://maya.tase.co.il/he/funds/mutual-funds/1148162" };

  it("an Israeli fund bought on the exchange opens its ETF page under the fees, the payout and the unit price", () => {
    for (const w of [where.israeliFees, where.payout, priceWhere("tase")]) expect(whereUrl(w.pages, tase, place("tase", "IL"))).toEqual(etf);
  });

  it("an Israeli fund bought through its manager opens its Maya page under the fees and the payout", () => {
    for (const w of [where.israeliFees, where.payout]) expect(whereUrl(w.pages, tase, place("manager", "IL"))).toEqual(maya);
  });

  it("the help of each question an Israeli fund's own page answers names both places", () => {
    for (const w of [where.israeliFees, where.payout]) {
      expect(w.text).toContain("באתר הבורסה");
      expect(w.text).toContain("במאיה");
    }
  });

  it("an Israeli fund whose buy place is not answered gets no Israeli link", () => {
    expect(israeliFundOf(tase, place(null, "IL"))).toBeNull();
    for (const w of [where.israeliFees, where.payout]) expect(href(w, tase, place(null, "IL"))).toBeNull();
  });

  it("a fund not answered as Israeli gets no Israeli link", () => {
    expect(israeliFundOf(tase, place("tase", null))).toBeNull();
    expect(israeliFundOf(tase, place("tase", "IE"))).toBeNull();
    expect(href(where.israeliFees, tase, place("tase", "IE"))).toBeNull();
  });

  it("an Israeli ISIN opens the same pages by the number it holds", () => {
    expect(israeliFundOf(ilIsin, place("tase", "IL"))).toEqual({ kind: "etf", number: "1143700" });
    expect(israeliFundOf(ilIsin, place("manager", "IL"))).toEqual({ kind: "mutual", number: "1143700" });
    expect(whereUrl(where.israeliFees.pages, ilIsin, place("tase", "IL"))).toEqual({ site: "tase-market", href: "https://market.tase.co.il/he/market_data/etf/1143700/major_data" });
    expect(whereUrl(where.payout.pages, ilIsin, place("manager", "IL"))).toEqual({ site: "maya", href: "https://maya.tase.co.il/he/funds/mutual-funds/1143700" });
    expect(whereUrl(priceWhere("tase").pages, ilIsin, place("tase", "IL"))).toEqual({ site: "tase-market", href: "https://market.tase.co.il/he/market_data/etf/1143700/major_data" });
  });

  it("questions the ETF page does not answer keep no Israeli link", () => {
    for (const w of [where.hedged, where.tracking, where.indexVersion, copy.customEntries.gapWhere, copy.customEntries.gapWhereHedged]) expect(w.pages).not.toContain("israeli-fund");
  });
});

describe("an Israeli ISIN holds the fund's Tel Aviv number", () => {
  const isinOf = (text: string) => {
    const r = readFundNumber(text);
    if (r.kind !== "isin") throw new Error(`${text} is not an ISIN`);
    return r.isin;
  };

  it("reads the number out of the nine digits after IL, without the zeros before it", () => {
    expect(taseNumberOfIsin(isinOf("IL0011437006"))).toBe("1143700");
    expect(taseNumberOfIsin(isinOf("IL0012010034"))).toBe("1201003");
    expect(taseNumberOfIsin(isinOf("IL0051392822"))).toBe("5139282");
  });

  it("reads no number out of another country's ISIN", () => {
    expect(taseNumberOfIsin(isinOf("IE00B4L5Y983"))).toBeNull();
    expect(taseNumberOfIsin(isinOf("US0378331005"))).toBeNull();
  });

  it("gives every Israeli row of data/funds the number the row prints beside its ISIN", () => {
    const dir = fileURLToPath(new URL("../../../data/funds/", import.meta.url));
    const rows = readdirSync(dir)
      .filter((f) => f.endsWith(".json"))
      .map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")) as { readonly domicile?: string; readonly identifiers?: { readonly isin?: string | null; readonly tase_number?: string | null } })
      .filter((r) => r.domicile === "IL" && typeof r.identifiers?.isin === "string" && typeof r.identifiers.tase_number === "string");
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) expect(taseNumberOfIsin(isinOf(r.identifiers?.isin ?? ""))).toBe(r.identifiers?.tase_number);
  });
});

describe("the number box opens an Israeli ISIN's Tel Aviv page, since justETF lists no Israeli fund", () => {
  it("gives the Tel Aviv number of a typed number or an Israeli ISIN, and none of a foreign ISIN", () => {
    expect(taseNumberOf(readFundNumber("1148162"))).toBe("1148162");
    expect(taseNumberOf(readFundNumber("IL0051392822"))).toBe("5139282");
    expect(taseNumberOf(readFundNumber("IE00B5BMR087"))).toBeNull();
    expect(taseNumberOf(readFundNumber(""))).toBeNull();
  });
});

describe("an Israeli ISIN gets no justETF link, since justETF lists no Israeli fund", () => {
  it("opens nothing under a question whose help names justETF alone", () => {
    const where: Where = { about: "", text: "", pages: ["justetf"], rows: [] };
    expect(whereUrl(where.pages, readFundNumber("IL0051392822"), { country: "IL", buyAt: null })).toBeNull();
    expect(whereUrl(where.pages, readFundNumber("IE00B5BMR087"), { country: "IE", buyAt: null })?.site).toBe("justetf");
  });
});

describe("a link opens its page at the row the answer is in", () => {
  const j = { site: "justetf", href: "https://www.justetf.com/en/etf-profile.html?isin=IE00B5BMR087" } as const;
  it("names the row's words on the link's own site", () => {
    expect(rowAt(j, where.country.rows)).toBe("Fund domicile");
    expect(rowAt({ site: "maya", href: "https://maya.tase.co.il/he/funds/mutual-funds/5139282" }, where.israeliFees.rows)).toBe("דמי ניהול (%)");
    expect(rowAt({ site: "tase-market", href: "https://market.tase.co.il/he/market_data/etf/1148162/major_data" }, where.payout.rows)).toBe("מדיניות תשלומים");
  });
  it("names none where the help names no row on that site, so the page opens at its top", () => {
    expect(rowAt(j, priceWhere("europe-eur").rows)).toBeNull();
    expect(rowAt(j, where.israeliFees.rows)).toBeNull();
  });
  it("gives every question that links a page its own row there, but the unit price bought abroad", () => {
    for (const w of [where.buyAt, where.country, where.yearly, where.years, where.payout, where.tracking, where.hedged]) expect(rowAt(j, w.rows)).not.toBeNull();
    for (const w of [where.israeliFees, where.payout]) for (const site of ["tase-market", "maya"] as const) expect(rowAt({ site, href: "" }, w.rows)).not.toBeNull();
  });
});
