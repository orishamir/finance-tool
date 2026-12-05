// READING_LABEL_RULES lists every rule the engine labels by name as the site's own reading, so the data check can ask each rule a figure may
// rest on as a reading for the sentence that says why (`readingLabelRules`, data-schema §3.1 `reading_he`). The one label that names its
// rule through a value is the inside tax's net-deduction rule, which comes from the data.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { READING_LABEL_RULES } from "../src/result.ts";
import { readingLabelRules } from "../src/open-readings.ts";

const src = fileURLToPath(new URL("../src/", import.meta.url));
const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)]));

describe("READING_LABEL_RULES", () => {
  it("names exactly the rules the engine labels by name as a reading", () => {
    const named = new Set<string>();
    const throughValue: string[] = [];
    for (const f of walk(src).filter((x) => x.endsWith(".ts"))) {
      // the code's lines only: a comment may name the call ("label("reading", …)")
      const code = readFileSync(f, "utf8").split("\n").filter((line) => !/^\s*(\*|\/\/|\/\*)/.test(line)).join("\n");
      // the argument may itself be a call one level deep ("netRuleOf(t.net)")
      for (const m of code.matchAll(/\.label\("reading",\s*((?:[^()]|\([^()]*\))+)\)/g)) {
        const arg = (m[1] ?? "").trim();
        const id = /^"([A-Z0-9]+-[A-Z0-9]+)"$/.exec(arg)?.[1];
        if (id) named.add(id);
        else throughValue.push(arg);
      }
    }
    expect(throughValue).toEqual(["netRuleOf(t.net)"]);
    expect([...named].sort()).toEqual([...READING_LABEL_RULES].sort());
  });

  it("adds the tax-index cases' rules and the net-deduction rules it is given", () => {
    const all = readingLabelRules(["ETF-126"]);
    for (const id of [...READING_LABEL_RULES, "TXF-04", "TXS-14", "ETF-126"]) expect(all).toContain(id);
    expect(new Set(all).size).toBe(all.length);
  });
});
