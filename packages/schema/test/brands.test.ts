import { describe, expect, it } from "vitest";
import {
  asFraction,
  asPercent,
  chargedOver,
  fractionOf,
  groupPriceValue,
  isoDateOn,
  parseFraction,
  parseCurrency,
  parseIsoDate,
  parsePercent,
  percentOf,
  perYear,
  unitsOfCents,
  yearlyOver,
  type Fraction,
  type IsoDate,
  type MonthlyRate,
  type Percent,
  type YearlyRate,
} from "../src/index.ts";

describe("the units' brands (packages/schema/src/brands.ts)", () => {
  it("parse a percent or a fraction from any finite number, and refuse what is not one", () => {
    expect(parsePercent(-30)).toEqual({ ok: true, value: -30 });
    expect(parsePercent(150).ok).toBe(true);
    expect(parsePercent(Number.NaN).ok).toBe(false);
    expect(parseFraction(Number.POSITIVE_INFINITY).ok).toBe(false);
    expect(parseFraction(0.25)).toEqual({ ok: true, value: 0.25 });
  });

  it("parse a calendar date written YYYY-MM-DD, and refuse a day that is not on the calendar", () => {
    expect(parseIsoDate("2028-02-29")).toEqual({ ok: true, value: "2028-02-29" });
    expect(parseIsoDate("2026-02-29").ok).toBe(false);
    expect(parseIsoDate("2026-13-01").ok).toBe(false);
    expect(parseIsoDate("2026-1-05").ok).toBe(false);
  });

  it("read a year below 100 as written, not as a year of the 1900s", () => {
    expect(parseIsoDate("0099-12-31")).toEqual({ ok: true, value: "0099-12-31" });
    expect(parseIsoDate("0000-02-29")).toEqual({ ok: true, value: "0000-02-29" });
    // 1900 had no 29 February, and neither had the year 1
    expect(parseIsoDate("0001-02-29").ok).toBe(false);
  });

  it("check a number the code worked out at birth: a NaN or an infinity panics rather than becoming a percent, a fraction or a rate", () => {
    expect(() => asPercent(Number.NaN)).toThrow(/finite/);
    expect(() => asFraction(Number.POSITIVE_INFINITY)).toThrow(/finite/);
    expect(() => perYear(Number.NaN)).toThrow(/finite/);
    expect(() => isoDateOn(new Date("not a date"))).toThrow(/Invalid Date/);
  });

  it("read a currency's code as ISO 4217, the shekel's NIS as ILS, and refuse what is not three letters", () => {
    expect(parseCurrency("usd")).toEqual({ ok: true, value: "USD" });
    expect(parseCurrency("NIS")).toEqual({ ok: true, value: "ILS" });
    expect(parseCurrency("US$").ok).toBe(false);
    expect(parseCurrency("").ok).toBe(false);
  });

  it("change a unit through the function that names the change, with the arithmetic it replaces, to the last bit", () => {
    for (const p of [0.075, 0.1, 0.25, 1.05, 12.5, 33.3]) {
      expect(fractionOf(asPercent(p))).toBe(p / 100);
      expect(percentOf(asFraction(p))).toBe(p * 100);
      // a yearly custody percent over a quarter, as the page computed it before: ((p / 100) * 3) / 12
      expect(yearlyOver(perYear(fractionOf(asPercent(p))), 3)).toBe(((p / 100) * 3) / 12);
      // a rate per `per` months over a charging period, as the deal's reader computed it: (f * every) / per
      expect(chargedOver(asFraction(p / 100), 12, 3)).toBe(((p / 100) * 3) / 12);
      expect(chargedOver(asPercent(p), 3, 12)).toBe((p * 12) / 3);
    }
    expect(unitsOfCents(0.5)).toBe(0.005);
  });

  it("read the date a clock shows on its own calendar, not the UTC date", () => {
    // 00:30 on 5 December in Israel is still 4 December in UTC
    expect(isoDateOn(new Date(2026, 11, 5, 0, 30))).toBe("2026-12-05");
  });

  it("give a schema's percent field its brand, the number unchanged", () => {
    const v = groupPriceValue.parse({ discount_pct: 50, not_below_pct: 0.05 });
    expect(v.discount_pct).toBe(50);
    const kept: Percent | undefined = v.discount_pct;
    expect(kept).toBe(50);
  });

  it("keep the units apart in the types: a fraction is no percent, a yearly rate no monthly one, a plain number neither", () => {
    // @ts-expect-error: a fraction is not a percent
    const wrongUnit: Percent = asFraction(0.25);
    // @ts-expect-error: a rate a year is not a rate a month
    const wrongPeriod: MonthlyRate = perYear(0.05);
    // @ts-expect-error: a number from outside has no unit until its parser gives it one
    const bare: Fraction = 0.25;
    // @ts-expect-error: text has no calendar until parseIsoDate reads it
    const date: IsoDate = "2026-12-05";
    // a rate a year is a fraction
    const yearly: Fraction = perYear(0.05) satisfies YearlyRate;
    expect([wrongUnit, wrongPeriod, bare, date, yearly]).toHaveLength(5);
  });
});
