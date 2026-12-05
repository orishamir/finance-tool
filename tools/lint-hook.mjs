// A Claude Code hook (.claude/settings.json, PostToolUse on Edit, Write and MultiEdit): lints the one file an agent just wrote, at once,
// and holds it to tools/lint-baseline.json as `npm run lint` does (tools/lint.mjs). It exits 2 with the new findings when the file's count
// for a rule rose above its record, so the agent sees them before going on; an edit that keeps or lowers every count passes. It reads the
// file's own checkout (the main one or a worktree): that checkout's Oxlint, settings and record. A file Oxlint does not read (not code,
// or set aside in .oxlintrc.json) passes. On untyped JavaScript a type-aware rule's count depends on which files Oxlint reads together,
// so there only the rules that need no types are held; knip and the rest wait for `npm run check`.
// Usage: the hook's JSON on stdin; or node tools/lint-hook.mjs <file> by hand.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { diagnosticsOf, isRecord, listOf, oxlintCounts, oxlintRule } from "./lint.mjs";

const CODE = /\.(?:[cm]?[jt]sx?)$/;
const UNTYPED = /\.(?:[cm]?js|jsx)$/;

/** Text read as JSON, as `unknown` until it is checked; null where the text holds none (Oxlint prints a line before its JSON when it
 * reads no file, so the JSON is read from the first `{` or `[`). @param {string} text @returns {unknown} */
const parse = (text) => {
  const at = text.search(/[[{]/);
  return at < 0 ? null : JSON.parse(text.slice(at));
};

/** The checkout a file belongs to: the nearest folder above it with the lint's settings and record, or null. @param {string} dir @returns {string | null} */
function rootOf(dir) {
  if (existsSync(join(dir, ".oxlintrc.json")) && existsSync(join(dir, "tools/lint-baseline.json"))) return dir;
  return dirname(dir) === dir ? null : rootOf(dirname(dir));
}

/** The file the hook was given: the first argument, or the tool's input on stdin. @returns {string | null} */
function fileOf() {
  if (process.argv.length > 2) return resolve(process.argv[2] ?? "");
  const input = parse(readFileSync(0, "utf8"));
  if (!isRecord(input) || !isRecord(input.tool_input) || typeof input.tool_input.file_path !== "string") return null;
  const path = input.tool_input.file_path;
  return isAbsolute(path) ? path : resolve(typeof input.cwd === "string" ? input.cwd : process.cwd(), path);
}

/** The new findings in one file, as lines to print: each rule whose count in the file is above its record. @param {string} file @returns {string[]} */
function newFindings(file) {
  const root = CODE.test(file) && existsSync(file) ? rootOf(dirname(file)) : null;
  const oxlint = root === null ? "" : join(root, "node_modules/.bin/oxlint");
  if (root === null || !existsSync(oxlint)) return [];
  const rel = relative(root, file);
  /** @param {string[]} args */
  const run = (args) => parse(spawnSync(oxlint, args, { cwd: root, encoding: "utf8", maxBuffer: 64 << 20 }).stdout);
  const report = run(["--format", "json", rel]);
  if (!isRecord(report) || report.number_of_files === 0) return [];
  const diagnostics = diagnosticsOf(report);
  const typeAware = new Set(
    UNTYPED.test(rel)
      ? listOf(run(["--rules", "--format", "json"])).flatMap((r) => (isRecord(r) && r.type_aware === true && typeof r.scope === "string" && typeof r.value === "string" ? [`${r.scope}(${r.value})`] : []))
      : [],
  );
  const saved = parse(readFileSync(join(root, "tools/lint-baseline.json"), "utf8"));
  const record = isRecord(saved) && isRecord(saved.oxlint) ? saved.oxlint : {};
  /** @param {string} rule */
  const recorded = (rule) => {
    const files = record[rule];
    const n = isRecord(files) ? files[rel] : 0;
    return typeof n === "number" ? n : 0;
  };
  return Object.entries(oxlintCounts(diagnostics))
    .map(([rule, files]) => ({ rule, was: recorded(rule), now: files[rel] ?? 0 }))
    .filter((r) => r.now > r.was && !typeAware.has(r.rule))
    .flatMap((r) => [
      `${rel}: ${r.rule}: ${r.now} findings, above the record of ${r.was}:`,
      ...diagnostics.filter((d) => oxlintRule(d) === r.rule).map((d) => `  ${rel}:${d.labels?.[0]?.span.line ?? "?"} ${d.message ?? ""}`),
    ]);
}

const file = fileOf();
const lines = file === null ? [] : newFindings(file);
if (lines.length > 0) {
  console.error(`${lines.join("\n")}\nFix the new findings in this file (guidelines/code.md, "The checks decide"); a file the record does not list is allowed none.`);
  process.exit(2);
}
