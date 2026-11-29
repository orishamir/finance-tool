// F-134: the worked examples of docs/method.md F-134, each worked by hand there.
import { describe, expect, it } from "vitest";
import { indexContribution, indexMove, pointsAsChange } from "../src/index.ts";

describe("F-134 what a part adds to a weighted index's change", () => {
  it("is its weight times its own change: 5% that rises 2% adds 0.1%", () => {
    expect(indexContribution(5, 2)).toBeCloseTo(0.1, 12);
  });

  it("reads points against the starting value: 10 points are 10% of 100 and 1% of 1,000", () => {
    expect(pointsAsChange(10, 100)).toBeCloseTo(10, 12);
    expect(pointsAsChange(10, 1000)).toBeCloseTo(1, 12);
    expect(pointsAsChange(10, 0)).toBeNull();
    expect(pointsAsChange(10, -100)).toBeNull();
  });

  it("adds the drawing's shares to a rise of 0.6%, 6 points from 1,000, to 1,006", () => {
    const m = indexMove(
      [
        { weightPct: 40, changePct: 3 },
        { weightPct: 30, changePct: -2 },
        { weightPct: 20, changePct: 5 },
        { weightPct: 10, changePct: -10 },
      ],
      1000,
    );
    [1.2, -0.6, 1, -1].forEach((a, i) => expect(m.contributions[i]).toBeCloseTo(a, 12));
    expect(m.changePct).toBeCloseTo(0.6, 12);
    expect(m.points).toBeCloseTo(6, 9);
    expect(m.after).toBeCloseTo(1006, 9);
    expect(m.weightSum).toBe(100);
  });

  it("adds the drawing's goods to a rise of 2.1%, 21 points from 1,000, to 1,021", () => {
    const m = indexMove(
      [
        { weightPct: 40, changePct: 3 },
        { weightPct: 30, changePct: 2 },
        { weightPct: 20, changePct: -1 },
        { weightPct: 10, changePct: 5 },
      ],
      1000,
    );
    [1.2, 0.6, -0.2, 0.5].forEach((a, i) => expect(m.contributions[i]).toBeCloseTo(a, 12));
    expect(m.changePct).toBeCloseTo(2.1, 12);
    expect(m.points).toBeCloseTo(21, 9);
    expect(m.after).toBeCloseTo(1021, 9);
  });

  it("takes weights that do not come to 100 as shares of their sum: 50, 30, 20 and 20 of 120", () => {
    const m = indexMove(
      [
        { weightPct: 50, changePct: 3 },
        { weightPct: 30, changePct: -2 },
        { weightPct: 20, changePct: 5 },
        { weightPct: 20, changePct: -10 },
      ],
      1000,
    );
    expect(m.weightSum).toBe(120);
    [1.25, -0.5, 5 / 6, -5 / 3].forEach((a, i) => expect(m.contributions[i]).toBeCloseTo(a, 12));
    expect(m.changePct).toBeCloseTo(-1 / 12, 12);
  });

  it("adds nothing where there are no parts or the weights come to zero", () => {
    expect(indexMove([], 1000)).toEqual({ contributions: [], changePct: 0, points: 0, after: 1000, weightSum: 0 });
    const zero = indexMove([{ weightPct: 0, changePct: 5 }], 1000);
    expect(zero.contributions).toEqual([0]);
    expect(zero.after).toBe(1000);
  });
});
