import { describe, expect, it } from "vitest";
import { defined } from "../src/index.ts";

describe("the panic module's `defined` (packages/schema/src/panic.ts)", () => {
  it("hands back a value that is there, the falsy ones included", () => {
    expect(defined(0, "a count")).toBe(0);
    expect(defined("", "a name")).toBe("");
    expect(defined(false, "a flag")).toBe(false);
    expect(Number.isNaN(defined(Number.NaN, "a rate"))).toBe(true);
    const row = { id: "a" };
    expect(defined(row, "a row")).toBe(row);
  });

  it("stops on null and on undefined, naming the promise that broke", () => {
    expect(() => defined(null, "the fund has a manager")).toThrow("the fund has a manager: null");
    expect(() => defined(undefined, "the year is in the series")).toThrow("the year is in the series: undefined");
  });
});
