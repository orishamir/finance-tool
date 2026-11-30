// F-137: the worked examples of docs/method.md F-137, each worked by hand there.
import { describe, expect, it } from "vitest";
import { fallAndRise } from "../src/index.ts";

describe("F-137 the rise a fall needs to return", () => {
  it("needs a rise of 100% after a fall of 50% from 100, and a rise of 50% returns it to 75", () => {
    const r = fallAndRise(50, 100);
    expect(r?.after).toBeCloseTo(50, 12);
    expect(r?.neededRisePct).toBeCloseTo(100, 12);
    expect(r?.sameRiseBack).toBeCloseTo(75, 12);
  });

  it("needs 25% after a fall of 20%, and 20% returns it to 96", () => {
    const r = fallAndRise(20, 100);
    expect(r?.after).toBeCloseTo(80, 12);
    expect(r?.neededRisePct).toBeCloseTo(25, 12);
    expect(r?.sameRiseBack).toBeCloseTo(96, 12);
  });

  it("needs 1,900% after a fall of 95%, and 95% returns it to 9.75", () => {
    const r = fallAndRise(95, 100);
    expect(r?.after).toBeCloseTo(5, 12);
    expect(r?.neededRisePct).toBeCloseTo(1900, 9);
    expect(r?.sameRiseBack).toBeCloseTo(9.75, 12);
  });

  it("needs 5.2631…% after a fall of 5%, and 5% returns it to 99.75", () => {
    const r = fallAndRise(5, 100);
    expect(r?.neededRisePct).toBeCloseTo(100 / 19, 12);
    expect(r?.sameRiseBack).toBeCloseTo(99.75, 12);
  });

  it("scales with the starting price: a fall of 50% from 240 needs 100% and a rise of 50% returns it to 180", () => {
    const r = fallAndRise(50, 240);
    expect(r?.after).toBeCloseTo(120, 12);
    expect(r?.neededRisePct).toBeCloseTo(100, 12);
    expect(r?.sameRiseBack).toBeCloseTo(180, 12);
  });

  it("needs nothing after no fall, and has no answer for a fall of 100% or more, or below zero", () => {
    expect(fallAndRise(0, 100)).toEqual({ after: 100, neededRisePct: 0, sameRiseBack: 100 });
    expect(fallAndRise(100, 100)).toBeNull();
    expect(fallAndRise(120, 100)).toBeNull();
    expect(fallAndRise(-5, 100)).toBeNull();
    expect(fallAndRise(Number.NaN, 100)).toBeNull();
  });
});
