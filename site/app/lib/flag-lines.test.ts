// Every flag an engine run can raise has its words on the site (copy.ts `flags`): a figure's sheet shows the line beside the code, and a
// code with no line would show "הערה על החישוב:" and the bare code.
import { describe, expect, it } from "vitest";
import { RUN_FLAG_CODES } from "@finance-tool/engine";
import { flagCard, flagSaidBy, flags } from "../copy";

describe("the flag lines", () => {
  it("has a card in copy.ts for every flag code an engine run can raise (RUN_FLAG_CODES): its own, or the one that says it", () => {
    const missing = RUN_FLAG_CODES.filter((code) => !flags[flagCard(code)]?.text.trim());
    expect(missing).toEqual([]);
  });
  it("gives a flag another's card only where it has none of its own, and points only at a card that says itself", () => {
    for (const [code, card] of Object.entries(flagSaidBy)) {
      expect(flags[code], code).toBeUndefined();
      expect(flags[card], card).toBeDefined();
      expect(flagSaidBy[card], card).toBeUndefined();
    }
  });
});

describe("each line says what its rule says", () => {
  it("G-20: leaving commissions out of the gain is the site's choice, beside form 1325, which counts them (TXS-06)", () => {
    expect(flags["G-20"]?.text).toContain("בחירה של האתר");
    expect(flags["G-20"]?.text).toContain("1325");
    expect(flags["G-20"]?.text).not.toContain("לא נמצא מקור");
  });

  it("G-39: a makam's commissions against its discount at redemption are not in the rule base, with no claim the tax is high", () => {
    expect(flags["G-39"]?.text).toContain("דמי הניכיון");
    expect(flags["G-39"]?.text).not.toContain("1325");
    expect(flags["G-39"]?.text).not.toContain("גבוה");
  });

  it("G-09: the makam discount is taxed at TXI-11's 15%, with no conflict left to state", () => {
    expect(flags["G-09"]?.text).toContain("15%");
    expect(flags["G-09"]?.text).not.toContain("20%");
  });

  it("TXF-21 is a distribution's advance by 30 April, and TXF-22 a sale's report and advance by 31 July and 31 January", () => {
    expect(flags["TXF-21"]?.text).toContain("30 באפריל");
    expect(flags["TXF-21"]?.text).not.toContain("רווחי הון");
    expect(flags["TXF-22"]?.text).toContain("31 ביולי");
    expect(flags["TXF-22"]?.text).toContain("31 בינואר");
    expect(flags["TXF-22"]?.text).not.toContain("30 באפריל");
  });

  it("G-03 names commuting the part above the minimum annuity (PEN-28)", () => {
    expect(flags["G-03"]?.text).toContain("סכום הקצבה המזערי");
    expect(flags["G-03"]?.text).toContain("להוון");
  });

  it("G-10 gives the accrued-interest payment as the site's assumption (TXI OQ5)", () => {
    expect(flags["G-10"]?.text).toContain("האתר מניח");
  });

  it("TXF-27 labels a trust-form fund's US situs as the site's reading with gaps", () => {
    expect(flags["TXF-27"]?.text).toContain("נאמנות");
    expect(flags["TXF-27"]?.text).toContain("קריאה של האתר");
  });
});
