// The link under a typed fund's question: this fund's page where the question's "?" names one, when its number gives that page
// (fund-id.ts `whereUrl`), the unit price's help chosen by where the fund is bought (custom-entries.ts `unitPriceWhere`). The expected
// addresses are justETF's profile address and the Tel Aviv market site's security page, as the founder opened them on 2026-12-06.
import { describe, expect, it } from "vitest";
import { invest as copy } from "../copy";
import { draftPriceUnit, unitPriceWhere } from "./custom-entries";
import { readFundNumber, whereUrl, type Where } from "./fund-id";

const where = copy.customEntries.where;
const isin = readFundNumber("IE00B4L5Y983");
const tase = readFundNumber("1148162");
const empty = readFundNumber("");

/** The unit price's help for a fund bought at `buyAt`. */
function priceWhere(buyAt: "tase" | "europe-eur"): Where {
  const unit = draftPriceUnit({ buyAt });
  if (unit === null) throw new Error(`no unit price at ${buyAt}`);
  return unitPriceWhere(unit);
}

describe("the link under a question opens this fund's page where its help names one", () => {
  it("an ISIN opens the fund's justETF page under a question whose help names justETF", () => {
    for (const w of [where.country, where.yearly, where.payout, where.yield, where.perYear, where.tracking, where.hedged, where.buyAt, where.years, copy.customEntries.launchedWhere, priceWhere("europe-eur")]) {
      expect(whereUrl(w.page, isin)).toBe("https://www.justetf.com/en/etf-profile.html?isin=IE00B4L5Y983");
    }
  });

  it("a Tel Aviv security number opens the market site's page under the unit price of a fund bought in Tel Aviv", () => {
    expect(whereUrl(priceWhere("tase").page, tase)).toBe("https://market.tase.co.il/he/market_data/security/1148162/major_data");
  });

  it("a Tel Aviv security number opens nothing under a question whose help names justETF", () => {
    for (const w of [where.country, where.yearly, where.payout, where.tracking, where.buyAt, where.years, priceWhere("europe-eur")]) expect(whereUrl(w.page, tase)).toBeNull();
  });

  it("an ISIN opens nothing under the unit price of a fund bought in Tel Aviv, whose help names the market site", () => {
    expect(whereUrl(priceWhere("tase").page, isin)).toBeNull();
  });

  it("an empty number, or one still being typed, opens nothing", () => {
    for (const read of [empty, readFundNumber("IE00B4")]) {
      expect(whereUrl(where.country.page, read)).toBeNull();
      expect(whereUrl(priceWhere("tase").page, read)).toBeNull();
    }
  });

  it("an Israeli fund's fees open no page while Maya shows no data", () => {
    expect(whereUrl(where.israeliFees.page, tase)).toBeNull();
    expect(whereUrl(where.israeliFees.page, isin)).toBeNull();
  });

  it("the help a link sits under names the page it opens", () => {
    const all: readonly Where[] = [...Object.values(where), copy.customEntries.launchedWhere, copy.customEntries.numberWhere, copy.customEntries.gapWhere, copy.customEntries.gapWhereHedged];
    for (const w of all) {
      if (w.page === "justetf") expect(w.text).toContain("justETF");
      if (w.page === "tase-market") expect(w.text).toContain("באתר הבורסה בתל אביב");
    }
  });
});
