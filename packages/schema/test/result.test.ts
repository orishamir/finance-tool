import { describe, expect, it } from "vitest";
import { andThen, err, mapResult, ok, type Result } from "../src/index.ts";

/** Half of an even number, or why not: a step that may fail. */
const half = (n: number): Result<number, string> => (n % 2 === 0 ? ok(n / 2) : err(`${n} is odd`));

describe("Result (packages/schema/src/result.ts)", () => {
  it("survives structuredClone, as a message to the worker is copied: the copy reads the same, and the helpers still take it", () => {
    const sent: Result<{ amount: number; dates: string[] }, { kind: "missing"; field: string }> = ok({ amount: 1250.5, dates: ["2026-12-05"] });
    const copy = structuredClone(sent);
    expect(copy).toEqual(sent);
    expect(copy).not.toBe(sent);
    expect(mapResult(copy, (v) => v.amount)).toEqual({ ok: true, value: 1250.5 });
    const refused: Result<number, { kind: "missing"; field: string }> = err({ kind: "missing", field: "amount" });
    const back = structuredClone(refused);
    expect(back).toEqual({ ok: false, error: { kind: "missing", field: "amount" } });
    expect(Object.getPrototypeOf(back)).toBe(Object.prototype);
  });

  it("is plain data: its own keys are the tag and the value or the error, and JSON round-trips it", () => {
    expect(Object.keys(ok(3))).toEqual(["ok", "value"]);
    expect(Object.keys(err("no"))).toEqual(["ok", "error"]);
    expect(JSON.parse(JSON.stringify(err("no")))).toEqual(err("no"));
  });

  it("maps the value and leaves the error as it was", () => {
    expect(mapResult(half(8), (n) => n + 1)).toEqual(ok(5));
    expect(mapResult(half(7), (n) => n + 1)).toEqual(err("7 is odd"));
  });

  it("chains steps that may fail, stopping at the first error", () => {
    expect(andThen(half(8), half)).toEqual(ok(2));
    expect(andThen(half(6), half)).toEqual(err("3 is odd"));
    expect(andThen(half(5), half)).toEqual(err("5 is odd"));
  });
});
