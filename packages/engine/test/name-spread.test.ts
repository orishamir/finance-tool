// F-135 over fixed shares and names: the edges of the spread and the site's split of "אשראי ואג"ח" by the track's name. The worked example of
// docs/method.md, over the regulator's 2026-10 file and the site's selection of tracks, is site/app/lib/track-spread.test.ts.
import { describe, expect, it } from "vitest";
import { nameStockSpread, trackListName, WITH_STOCKS_NAME } from "../src/formulas/track-groups.ts";

describe("F-135 the spread of one name's stock share", () => {
  it("leaves out a track without a share, takes the first of a tie, and is null when no track has one", () => {
    expect(nameStockSpread([null, 40, 20, 20, 90, 90, null])).toEqual({ low: 20, high: 90, lowAt: 2, highAt: 4, count: 5 });
    expect(nameStockSpread([null, null])).toBeNull();
    expect(nameStockSpread([])).toBeNull();
  });

  it("keeps a share above 100% as it is", () => {
    expect(nameStockSpread([100.8, 33.7])).toEqual({ low: 33.7, high: 100.8, lowAt: 1, highAt: 0, count: 2 });
  });
});

describe("F-135's names", () => {
  it("names a track of the kind אשראי ואג\"ח whose name says מניות by the list's version with stocks", () => {
    expect(trackListName('אשראי ואג"ח', 'מור גמל להשקעה אשראי ואג"ח עם מניות')).toBe(WITH_STOCKS_NAME);
    expect(WITH_STOCKS_NAME).toBe('אשראי ואג"ח עם מניות');
  });

  it("keeps every other kind as the regulator writes it", () => {
    expect(trackListName(" מניות ", "מגדל גמל להשקעה מניות")).toBe("מניות");
    expect(trackListName('אשראי ואג"ח', "הראל גמל להשקעה אשראי ואג\"ח")).toBe('אשראי ואג"ח');
  });
});
