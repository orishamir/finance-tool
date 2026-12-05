// The compiler settings every package extends (tsconfig.base.json) hold what guidelines/code.md no longer writes out: each catches the
// code planted here. The compiler runs with the repository's own settings over a small project of one planted file.
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** The planted file; a line ending in `// TS<code> …` is one the compiler must reject with each code named, at that line. */
const PLANTED = `
export enum Colour { Red } // TS1294
export const unused = (a: number, b: number): number => a; // TS6133
export const _ok = (_a: number, b: number): number => b;
export function unreachable(): number {
  return 1;
  const late = 2; // TS7027 TS6133
}
export function label(): void {
  here: for (;;) break; // TS7028
}
export const first = (list: number[]): number => list[0] + 1; // TS2532
`;

let errors: string[] = [];
let dir = "";

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "compiler-flags-"));
  writeFileSync(join(dir, "tsconfig.json"), JSON.stringify({ extends: join(ROOT, "tsconfig.base.json"), include: ["*.ts"] }));
  writeFileSync(join(dir, "planted.ts"), PLANTED.trimStart());
  writeFileSync(join(dir, "imports.ts"), 'import "./no-such-module";\n');
  const r = spawnSync(join(ROOT, "node_modules/.bin/tsc"), ["-p", dir], { cwd: dir, encoding: "utf8" });
  errors = [...r.stdout.matchAll(/^(\S+?)\((\d+),\d+\): error (TS\d+)/gm)].map((m) => `${m[1]?.split("/").at(-1) ?? ""}:${m[2] ?? ""} ${m[3] ?? ""}`);
}, 60_000);

afterAll(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
});

/** What the planted files must raise: every line marked with a code, as `file:line code`. */
const expected = [
  ...PLANTED.trimStart()
    .split("\n")
    .flatMap((line, i) => (/\/\/ ((?:TS\d+ ?)+)$/.exec(line)?.[1] ?? "").split(" ").filter(Boolean).map((code) => `planted.ts:${i + 1} ${code}`)),
  // a side-effect import of a module that isn't there (noUncheckedSideEffectImports)
  "imports.ts:1 TS2882",
];

describe("the compiler settings of tsconfig.base.json", () => {
  it.each(expected)("reject the planted %s", (want) => {
    expect(errors).toContain(want);
  });

  it("raise nothing else: an unused parameter named with a leading `_` passes", () => {
    expect(errors.filter((e) => !expected.includes(e))).toEqual([]);
  });
});
