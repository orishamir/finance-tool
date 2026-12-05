// The lint rules that hold code.md's "Rust is the model" (.oxlintrc.json, and the project's own in tools/lint-rules.mjs): each catches the
// code planted here, and leaves alone what the guideline allows. Oxlint runs with the repository's own settings over a small project of
// planted files laid out as the repository is, so each rule's file scope (the engine, the tests, the error boundary) is read as it is.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** Each planted file, by its place in the repository; a line ending in `// <rule> …` is one each rule named must catch, at that line. */
const PLANTED: Record<string, string> = {
  "site/app/planted.ts": `
export function planted(a: number, b: string, list: number[], box: { n: number }, field: { value: string }, data: Record<string, number>, key: string, flag: string | null) {
  const same = a == 1; // eslint(eqeqeq)
  const nullish = flag == null;
  const sum = a + b; // typescript(restrict-plus-operands)
  const nan = isNaN(a) ? NaN : 0; // unicorn(prefer-number-properties)
  const needless = a as number; // typescript(no-unnecessary-type-assertion) typescript(consistent-type-assertions)
  const cast = b as unknown; // typescript(consistent-type-assertions)
  const literal = [1, 2] as const;
  if (flag) return null; // typescript(strict-boolean-expressions)
  const coerced = +b; // eslint(no-implicit-coercion)
  const sorted = list.sort((x, y) => x - y); // unicorn(no-array-sort)
  box.n = 2; // eslint(no-param-reassign)
  const found = key in data; // finance(in-dynamic-key)
  const written = "toString" in data;
  const typed = Number(field.value); // finance(number-of-value)
  return { same, nullish, sum, nan, needless, cast, literal, coerced, sorted, found, written, typed };
}
export const withDefault = (rate = 0.25): number => rate;
`,
  "site/app/classes.ts": `export class Planted {} // eslint(max-classes-per-file)
`,
  // React has no way but a class to catch a render's error
  "site/app/components/tool-boundary.tsx": `export class ToolBoundary {}
`,
  // a test builds odd values on purpose: the ratchets leave it alone
  "site/app/planted.test.ts": `export const odd = (b: string, list: number[], flag: string | null) => (flag ? (b as unknown) : list.sort());
`,
  "packages/engine/src/planted.ts": `export function rate(base: number, years = 1): number { // finance(default-param)
  return base * years;
}
export const options = ({ fee = 0 }: { fee?: number }): number => fee; // finance(default-param)
`,
};

/** The rule codes Oxlint reports, as `file:line rule`. */
let found: string[] = [];
let dir = "";

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "lint-rules-"));
  const config = JSON.parse(readFileSync(join(ROOT, ".oxlintrc.json"), "utf8").replace(/^\s*\/\/.*$/gm, "")) as { jsPlugins: string[]; ignorePatterns?: string[]; $schema?: string };
  const { ignorePatterns: _ignored, $schema: _schema, ...rest } = config;
  writeFileSync(join(dir, ".oxlintrc.json"), JSON.stringify({ ...rest, jsPlugins: config.jsPlugins.map((p) => join(ROOT, p)) }));
  writeFileSync(join(dir, "tsconfig.json"), JSON.stringify({ extends: join(ROOT, "tsconfig.base.json"), include: ["**/*"] }));
  for (const [file, text] of Object.entries(PLANTED)) {
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    writeFileSync(join(dir, file), text.trimStart());
  }
  const r = spawnSync(join(ROOT, "node_modules/.bin/oxlint"), ["--format", "json"], { cwd: dir, encoding: "utf8", maxBuffer: 64 << 20 });
  const out = JSON.parse(r.stdout) as { diagnostics: { code?: string; message: string; filename: string; labels?: { span: { line: number } }[] }[] };
  found = out.diagnostics.map((d) => `${d.filename}:${d.labels?.[0]?.span.line ?? 0} ${d.code ?? d.message}`);
}, 60_000);

afterAll(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
});

/** What each planted file must raise: every line marked with a rule, as `file:line rule`. */
const expected = Object.entries(PLANTED).flatMap(([file, text]) =>
  text
    .trimStart()
    .split("\n")
    .flatMap((line, i) => (/\/\/ (.+)$/.exec(line)?.[1] ?? "").split(" ").filter((rule) => /^[\w-]+\([\w-]+\)$/.test(rule)).map((rule) => `${file}:${i + 1} ${rule}`)),
);

describe("the lint rules of code.md's Rust model", () => {
  it.each(expected)("catch the planted %s", (want) => {
    expect(found).toContain(want);
  });

  it("raise nothing else on the planted files: not `== null`, not `as const`, not a written key with `in`, not a default outside the engine, not the error boundary, not a test", () => {
    const ours = new Set(expected.map((e) => e.split(" ")[1]));
    expect(found.filter((f) => ours.has(f.split(" ")[1]) && !expected.includes(f))).toEqual([]);
  });
});
