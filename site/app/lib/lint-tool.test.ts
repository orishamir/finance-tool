// tools/lint.mjs holds every Oxlint rule and every kind of knip finding to its recorded count in each file (guidelines/code.md, "The checks decide").
// These tests hold its reading of the two tools' reports, the ratchet's verdicts, and its reading of the comments that silence a rule.
import { describe, expect, it } from "vitest";
// @ts-expect-error: a plain node script without types
import { accept, compare, countsOf, directiveProblems, fails, knipCounts, lowered, oxlintCounts, raiseReasons, sorted, unexplainedRaises } from "../../../tools/lint.mjs";

// a silencing comment is spelled in pieces here, so the scan of this file does not read the examples as this file's own
const c = (words: string) => `${"/"}/ ${words}`;
const oxDiag = (code: string | undefined, filename: string, message = "m", labels: readonly unknown[] = [{ span: { line: 1 } }]) => ({ ...(code ? { code } : {}), filename, message, labels });

describe("tools/lint.mjs", () => {
  it("counts Oxlint's findings by rule and file", () => {
    const counts = oxlintCounts([oxDiag("typescript(no-non-null-assertion)", "a.ts"), oxDiag("typescript(no-non-null-assertion)", "a.ts"), oxDiag("typescript(no-non-null-assertion)", "b.ts")]);
    expect(counts).toEqual({ "typescript(no-non-null-assertion)": { "a.ts": 2, "b.ts": 1 } });
  });

  it("labels a finding with no rule by what it is: a comment that silences nothing, a file that does not parse, a failure of the tool", () => {
    const counts = oxlintCounts([
      oxDiag(undefined, "a.ts", "Unused oxlint-disable directive (no problems were reported)."),
      oxDiag(undefined, "b.ts", "Unexpected token"),
      oxDiag(undefined, "c.ts", "tsgolint exited", []),
    ]);
    expect(counts).toEqual({ "unused-disable-directive": { "a.ts": 1 }, "parse-error": { "b.ts": 1 }, "tool-failure": { "c.ts": 1 } });
  });

  it("counts knip's findings by kind and file, and only its kinds", () => {
    const issues = [
      { file: "a.ts", owners: [{ name: "someone" }], exports: [{ name: "x" }, { name: "y" }], types: [], duplicates: [] },
      { file: "package.json", dependencies: [{ name: "d3-array" }], exports: [] },
    ];
    expect(knipCounts(issues)).toEqual({ exports: { "a.ts": 2 }, dependencies: { "package.json": 1 } });
  });

  it("fails a new finding in a file the record holds, even where another file's count fell by as many", () => {
    const baseline = { oxlint: { r: { "a.ts": 2, "b.ts": 1 } } };
    const result = compare(baseline, { oxlint: { r: { "a.ts": 1, "b.ts": 2 } } });
    expect(result.rose).toEqual([{ tool: "oxlint", rule: "r", file: "b.ts", was: 1, now: 2 }]);
    expect(result.fell).toEqual([{ tool: "oxlint", rule: "r", file: "a.ts", was: 2, now: 1 }]);
    expect(fails(result)).toBe(true);
  });

  it("allows no finding in a file the record does not hold, nor of a rule it does not hold: moved code meets the rules in its new place", () => {
    const { rose } = compare({ oxlint: { r: { "a.ts": 3 } } }, { oxlint: { r: { "a.ts": 2, "moved.ts": 1 }, "typescript(no-floating-promises)": { "a.ts": 1 } }, knip: { files: { "d.ts": 1 } } });
    expect(rose.map((r: { readonly rule: string; readonly file: string }) => `${r.rule} ${r.file}`).toSorted()).toEqual(["files d.ts", "r moved.ts", "typescript(no-floating-promises) a.ts"]);
  });

  it("fails a count below its record until the record is lowered", () => {
    const baseline = { oxlint: { r: { "a.ts": 2 }, s: { "a.ts": 3 } } };
    const current = { oxlint: { r: { "a.ts": 2 }, s: { "a.ts": 1 } } };
    const result = compare(baseline, current);
    expect(result).toEqual({ rose: [], fell: [{ tool: "oxlint", rule: "s", file: "a.ts", was: 3, now: 1 }] });
    expect(fails(result)).toBe(true);
    expect(fails(compare(lowered(baseline, current), current))).toBe(false);
  });

  it("lowers each count to the lower of its record and the run's, and never raises one: a rise, a new file and a new rule stay out", () => {
    const baseline = { oxlint: { r: { "a.ts": 2, "b.ts": 1, "gone.ts": 4 }, s: { "a.ts": 3 } } };
    const current = { oxlint: { r: { "a.ts": 1, "b.ts": 5, "new.ts": 2 }, s: { "a.ts": 3 }, t: { "a.ts": 1 } }, knip: { files: { "x.ts": 1 } } };
    expect(lowered(baseline, current)).toEqual({ oxlint: { r: { "a.ts": 1, "b.ts": 1 }, s: { "a.ts": 3 } } });
  });

  it("passes counts equal to the record", () => {
    const counts = { oxlint: { r: { "a.ts": 2 } }, knip: { exports: { "b.ts": 1 } } };
    expect(fails(compare(counts, counts))).toBe(false);
  });

  it("accepts the counts of a rule the record lacks, changes nothing else, and refuses a rule it holds or one with no finding", () => {
    const baseline = { oxlint: { r: { "a.ts": 1 } } };
    const current = { oxlint: { r: { "a.ts": 2, "b.ts": 1 }, s: { "a.ts": 7 } }, knip: { files: { "x.ts": 1 } } };
    expect(accept(baseline, current, "s", new Set())).toEqual({ kind: "record", record: { oxlint: { r: { "a.ts": 1 }, s: { "a.ts": 7 } } } });
    expect(accept(baseline, current, "files", new Set())).toEqual({ kind: "record", record: { ...baseline, knip: { files: { "x.ts": 1 } } } });
    expect(accept(baseline, current, "r", new Set())).toEqual({ kind: "error", error: expect.stringMatching(/already holds r/) });
    expect(accept(baseline, current, "no-such-rule", new Set())).toEqual({ kind: "error", error: expect.stringMatching(/no-such-rule/) });
  });

  it("writes the record with its keys in order", () => {
    expect(JSON.stringify(sorted({ oxlint: { b: { "z.ts": 1, "a.ts": 2 }, a: {} } }))).toBe('{"oxlint":{"a":{},"b":{"a.ts":2,"z.ts":1}}}');
  });

  it("allows a rule silenced on its own line, the line before, with its reason, and nothing else", () => {
    expect(directiveProblems(`${c("oxlint-disable-next-line typescript/no-non-null-assertion -- the line above checks the index")}\nconst a = b[0]!;`)).toEqual([]);
    expect(directiveProblems(`  ${c("oxlint-disable-next-line typescript/no-non-null-assertion, react/refs -- checked above")}`)).toEqual([]);
    expect(directiveProblems(`{/${"*"} oxlint-disable-next-line react/no-danger -- the markup is ours */}`)).toEqual([]);
    expect(directiveProblems(`const a = b[0]!; ${c("oxlint-disable-line typescript/no-non-null-assertion -- checked above")}`)).toHaveLength(1);
    expect(directiveProblems(`const a = 1; ${c("oxlint-disable-next-line typescript/no-non-null-assertion -- after code")}`)).toHaveLength(1);
    expect(directiveProblems(c("oxlint-disable-next-line typescript/no-non-null-assertion"))).toHaveLength(1);
    expect(directiveProblems(c("oxlint-disable-next-line -- no rule named"))).toHaveLength(1);
    expect(directiveProblems(c("oxlint-disable typescript/no-explicit-any -- a whole file"))).toHaveLength(1);
    expect(directiveProblems(`/${"*"} oxlint-enable */`)).toHaveLength(1);
    expect(directiveProblems(c("eslint-disable-next-line react-hooks/exhaustive-deps -- a reason"))).toHaveLength(1);
    expect(directiveProblems('const s = "oxlint-disable is a word in a sentence";')).toEqual([]);
  });

  it("allows no comment that silences the rules of hooks or a dependency list", () => {
    expect(directiveProblems(c("oxlint-disable-next-line react/exhaustive-deps -- runs once on purpose"))).toHaveLength(1);
    expect(directiveProblems(c("oxlint-disable-next-line react-hooks/exhaustive-deps -- runs once on purpose"))).toHaveLength(1);
    expect(directiveProblems(c("oxlint-disable-next-line typescript/no-non-null-assertion, react/rules-of-hooks -- a hook in a branch"))).toHaveLength(1);
  });

  it("reads a rule of hooks under every spelling Oxlint takes: bare, with the plugin's package name, in any case", () => {
    for (const rule of ["exhaustive-deps", "eslint-plugin-react-hooks/exhaustive-deps", "REACT/exhaustive-deps", "rules-of-hooks", "eslint-plugin-react-hooks/rules-of-hooks", "React-Hooks/Rules-Of-Hooks"])
      expect([rule, directiveProblems(c(`oxlint-disable-next-line ${rule} -- a reason`))]).toEqual([rule, [expect.stringContaining("never silenced")]]);
  });

  it("takes as a rule's name only a word that starts with a letter or @", () => {
    expect(directiveProblems(c("oxlint-disable-next-line -- -- r"))).toHaveLength(1);
    expect(directiveProblems(c("oxlint-disable-next-line @next/next/no-img-element -- a reason"))).toEqual([]);
  });

  it("reads a block comment whole, so a silencing comment that starts on a later line of one is seen", () => {
    expect(directiveProblems(`/${"*"}\n oxlint-disable no-debugger\n*/\ndebugger;`)).toHaveLength(1);
    expect(directiveProblems(`debugger; /${"*"}\noxlint-disable-line no-debugger */`)).toHaveLength(1);
    expect(directiveProblems(`/${"*"}\n * eslint-disable no-debugger\n */`)).toHaveLength(1);
    expect(directiveProblems(`/${"*"} oxlint-disable-next-line no-debugger -- a reason\n*/\ndebugger;`)).toHaveLength(1);
    expect(directiveProblems(`/${"*"}*\n * The one way allowed is oxlint-disable-next-line, on its own line.\n */`)).toEqual([]);
  });

  it("counts a silencing comment under each rule it silences, so a `mut` shows apart from any other escape hatch", () => {
    const counts = oxlintCounts([
      oxDiag("finance(disable-comment)", "a.ts", "finance/mutable-field: a comment that silences a rule"),
      oxDiag("finance(disable-comment)", "a.ts", "typescript/no-explicit-any: a comment that silences a rule"),
      oxDiag("finance(disable-comment)", "a.ts", "every rule: a comment that silences a rule"),
    ]);
    expect(counts).toEqual({
      "finance(disable-comment:finance/mutable-field)": { "a.ts": 1 },
      "finance(disable-comment:typescript/no-explicit-any)": { "a.ts": 1 },
      "finance(disable-comment)": { "a.ts": 1 },
    });
  });

  it("allows a `mut` comment to silence finance/mutable-* rules only", () => {
    expect(directiveProblems(c("oxlint-disable-next-line finance/mutable-field, finance/mutable-array -- a list filled in place"))).toEqual([]);
    expect(directiveProblems(c("oxlint-disable-next-line finance/mutable-field, finance/kind-if -- a list filled in place"))).toEqual([expect.stringContaining("a `mut`")]);
    expect(directiveProblems(c("oxlint-disable-next-line typescript/no-unsafe-call, finance/mutable-array -- a list filled in place"))).toHaveLength(1);
  });

  it("holds the record against the base's: a raise needs its reason in a commit, a silencing count is held even where the base had none, and a rule new to the record is not", () => {
    const base = { oxlint: { r: { "a.ts": 2 } } };
    const record = { oxlint: { r: { "a.ts": 3, "b.ts": 1 }, "finance(disable-comment:finance/mutable-field)": { "a.ts": 1 }, "new-rule": { "a.ts": 5 } } };
    const raised = (reasons: ReadonlySet<string>) => (unexplainedRaises(base, record, reasons) as { file: string; rule: string }[]).map((r) => `${r.file} ${r.rule}`);
    expect(raised(new Set())).toEqual(["a.ts r", "b.ts r", "a.ts finance(disable-comment:finance/mutable-field)"]);
    const reasons = raiseReasons("Moves the code.\n\nBaseline-raise: a.ts r the helper moved here from c.ts\n  Baseline-raise: b.ts r a new file for it\nBaseline-raise: a.ts finance(disable-comment:finance/mutable-field)\n");
    expect([...reasons]).toEqual(["a.ts r", "b.ts r"]);
    expect(raised(reasons)).toEqual(["a.ts finance(disable-comment:finance/mutable-field)"]);
    expect(unexplainedRaises(record, base, new Set())).toEqual([]);
  });

  it("reads a record from JSON as its counts, leaving out what is not a count and keeping a rule with no file", () => {
    expect(countsOf({ oxlint: { r: { "a.ts": 2, "b.ts": "x" }, empty: {} }, knip: 3 })).toEqual({ oxlint: { r: { "a.ts": 2 }, empty: {} } });
    expect(countsOf(null)).toEqual({});
  });

  it("fails the run while a silencing comment breaks the rule", () => {
    const counts = { oxlint: { r: { "a.ts": 2 } } };
    const result = compare(counts, counts);
    expect(fails(result, ["a.ts line 1: oxlint-disable"])).toBe(true);
    expect(fails(result, [])).toBe(false);
  });
});
