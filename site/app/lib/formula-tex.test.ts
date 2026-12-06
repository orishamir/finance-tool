// The math docs/method.md writes for a formula (what a figure's working is drawn from), with the Hebrew key to its symbols from copy.ts.
// The two live in different files, so this keeps them in step: every formula written as math has a key, every key a formula, every
// symbol the key explains is in the formula, a formula of several lines names each, and KaTeX reads every line without an error.
import katex from "katex";
import { describe, expect, it } from "vitest";
import { formulaKeys, formulaNames } from "../copy";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { loadFormulaTex, WORKING_MARK } from "./data.server";

const tex = loadFormulaTex();

describe("the working lines method.md marks outside a formula's own paragraph", () => {
  const doc = readFileSync(join(import.meta.dirname, "../../../docs/method.md"), "utf8");
  it("each names a formula that has an entry", () => {
    const marks = [...doc.matchAll(WORKING_MARK)];
    expect(marks.length).toBeGreaterThan(0);
    for (const m of marks) expect(doc, m[1]).toMatch(new RegExp(`^\\*\\*${String(m[1])} `, "m"));
  });
  it("every line of math in the list under an entry is marked, so none is read or left out unseen", () => {
    const unmarked: string[] = [];
    for (const m of doc.matchAll(/^\*\*(F-\d{2,3}) .*((?:\n- .*)*)/gm))
      for (const t of (m[2] ?? "").matchAll(/(<!-- working: F-\d{2,3} -->\s*)?\$`([^`]+)`\$/g)) if (!t[1]) unmarked.push(`${String(m[1])}: ${String(t[2])}`);
    expect(unmarked).toEqual([]);
  });
});

describe("the formulas method.md writes as math", () => {
  it("are some, and each is a formula the site names", () => {
    expect(Object.keys(tex).length).toBeGreaterThan(0);
    for (const id of Object.keys(tex)) expect(formulaNames[id], id).toBeTruthy();
  });
  it("each has a key in copy.ts, and each key a formula", () => {
    expect(Object.keys(formulaKeys).sort()).toEqual(Object.keys(tex).sort());
  });
  it("every symbol a key explains is in its formula", () => {
    for (const [id, key] of Object.entries(formulaKeys)) {
      const all = (tex[id] ?? []).join(" ");
      for (const [symbol] of key.symbols) expect(all, `${id} ${symbol}`).toContain(symbol);
    }
  });
  it("an entry of several formulas names each, one name a line", () => {
    for (const [id, lines] of Object.entries(tex)) {
      if (lines.length > 1) expect(formulaKeys[id]?.lines?.length, id).toBe(lines.length);
      else expect(formulaKeys[id]?.lines, id).toBeUndefined();
    }
  });
  it("KaTeX reads every line and every symbol", () => {
    for (const [id, lines] of Object.entries(tex)) {
      for (const line of [...lines, ...(formulaKeys[id]?.symbols.map(([s]) => s) ?? [])]) expect(() => katex.renderToString(line, { throwOnError: true }), `${id}: ${line}`).not.toThrow();
    }
  });
});
