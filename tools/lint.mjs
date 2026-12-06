// npm run lint: Oxlint with its type-aware and React rules (.oxlintrc.json) and knip (knip.jsonc) over the whole repository, after the
// typecheck in npm run check (guidelines/code.md, "The checks decide"). Most rules have findings older than the check, so each is a
// ratchet held file by file: tools/lint-baseline.json records how many findings each Oxlint rule and each kind of knip finding has in each
// file, and a file it does not list is allowed none. The check fails when the counts differ from it in either way:
// - a file's count for a rule rose above its record: fix the new findings. Code moved to another file, or a renamed file, meets the rules
//   there, since the new place starts at zero;
// - a file's count fell below its record: run `node tools/lint.mjs --lower` and commit the record, so the findings fixed can't come back.
// `--lower` sets each count to the lower of its record and what the run found: it never raises a count, whatever the run found.
// `--accept <rule>` records the counts of a rule the record does not have yet, for a rule just turned on or renamed, and refuses a rule it
// has. The check also fails on a comment that silences a rule other than the one way allowed. tools/lint-hook.mjs holds one file
// to the same record as an agent edits it.
// The record itself is held too: a count in it above the base's record fails the check, unless a commit since the base says why in a line
// `Baseline-raise: <file> <rule> <reason>`. The base is the first parent on main or a detached checkout (CI's pull-request merge), the
// merge-base with origin/main on a branch, or LINT_BASE when it is set (CI's push names the commit main was at). It holds every rule the
// base records, and every count of silencing comments (`finance(disable-comment:<rule>)`, one per rule a comment silences, so a raise says
// what it buys) even where the base had none; a rule new to the record enters through `--accept`. Commit the raise with its line, then run
// the check: it reads the reasons from the commits.
// Usage: node tools/lint.mjs [--lower | --accept <rule>]
import { spawn, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/** @typedef {{ code?: string, message?: string, filename: string, labels?: { span: { line: number } }[] }} Diagnostic One finding in Oxlint's JSON report. */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BASELINE = join(ROOT, "tools/lint-baseline.json");

/**
 * The rule an Oxlint finding counts under. A silencing comment counts under the rule it silences, which its message starts with
 * (`finance(disable-comment:finance/mutable-field)`, tools/lint-rules.mjs). A finding with no rule code is one of three things, told apart by what Oxlint gives: a
 * disable comment that silences nothing (Oxlint's words for it are the only mark it has), a file that does not parse (it points at a
 * place in the file), or a failure of the tool itself (it points nowhere).
 * @param {Diagnostic} d
 * @returns {string}
 */
export function oxlintRule(d) {
  if (d.code === "finance(disable-comment)") {
    const silenced = /^([^\s:]+):/.exec(d.message ?? "")?.[1];
    return silenced === undefined ? d.code : `finance(disable-comment:${silenced})`;
  }
  if (d.code !== undefined && d.code !== "") return d.code;
  if (/^Unused (?:oxlint|eslint)-disable directive/.test(d.message ?? "")) return "unused-disable-directive";
  return (d.labels?.length ?? 0) > 0 ? "parse-error" : "tool-failure";
}

/** @param {unknown} v @returns {v is Record<string, unknown>} */
export const isRecord = (v) => typeof v === "object" && v !== null && !Array.isArray(v);

/** @param {unknown} v @returns {unknown[]} */
export const listOf = (v) => (Array.isArray(v) ? v : []);

/** The findings of Oxlint's JSON report, read as `unknown` and checked: a finding without a file name is left out. @param {unknown} report
 * @returns {Diagnostic[]} */
export function diagnosticsOf(report) {
  return listOf(isRecord(report) ? report.diagnostics : null).flatMap((v) => {
    if (!isRecord(v) || typeof v.filename !== "string") return [];
    const lines = listOf(v.labels).map((l) => (isRecord(l) && isRecord(l.span) && typeof l.span.line === "number" ? l.span.line : 0));
    return [
      {
        filename: v.filename,
        ...(typeof v.code === "string" ? { code: v.code } : {}),
        ...(typeof v.message === "string" ? { message: v.message } : {}),
        labels: lines.map((line) => ({ span: { line } })),
      },
    ];
  });
}

/** Oxlint's findings as `{ rule: { file: count } }`. @param {Diagnostic[]} diagnostics @returns {Record<string, Record<string, number>>} */
export function oxlintCounts(diagnostics) {
  /** @type {Record<string, Record<string, number>>} */
  const out = {};
  for (const d of diagnostics) {
    const files = (out[oxlintRule(d)] ??= {});
    files[d.filename] = (files[d.filename] ?? 0) + 1;
  }
  return out;
}

/** The lists knip's JSON reporter gives a file, one per kind of finding; a row's other keys (`file`, `owners`) are not findings. */
const KNIP_KINDS = new Set([
  "binaries",
  "catalog",
  "catalogReferences",
  "cycles",
  "dependencies",
  "devDependencies",
  "duplicates",
  "enumMembers",
  "exports",
  "files",
  "namespaceMembers",
  "nsExports",
  "nsTypes",
  "optionalPeerDependencies",
  "subpaths",
  "types",
  "unlisted",
  "unresolved",
]);

/** knip's findings as `{ kind: { file: count } }`. */
export function knipCounts(issues) {
  const out = {};
  for (const issue of issues)
    for (const [kind, found] of Object.entries(issue)) {
      if (!KNIP_KINDS.has(kind) || !Array.isArray(found) || !found.length) continue;
      out[kind] ??= {};
      out[kind][issue.file] = (out[kind][issue.file] ?? 0) + found.length;
    }
  return out;
}

/** @typedef {Record<string, Record<string, Record<string, number>>>} Counts `{ tool: { rule: { file: count } } }` */

/** @param {Record<string, number> | undefined} files */
const total = (files) => Object.values(files ?? {}).reduce((a, b) => a + b, 0);

/**
 * How the counts differ from the record, file by file: `rose`, each file whose count for a rule is above its record (a file or a rule the
 * record lacks has a record of 0), and `fell`, each one below it. Each entry is `{ tool, rule, file, was, now }`; `baseline` and `current`
 * are `Counts`.
 * @param {Counts} baseline
 * @param {Counts} current
 */
export function compare(baseline, current) {
  /** @type {{ tool: string, rule: string, file: string, was: number, now: number }[]} */
  const rose = [];
  /** @type {typeof rose} */
  const fell = [];
  /** @type {(...objects: (object | undefined)[]) => string[]} */
  const keys = (...objects) => [...new Set(objects.flatMap((o) => Object.keys(o ?? {})))];
  for (const tool of keys(baseline, current)) {
    const was = baseline[tool] ?? {};
    const now = current[tool] ?? {};
    for (const rule of keys(was, now))
      for (const file of keys(was[rule], now[rule])) {
        const entry = { tool, rule, file, was: was[rule]?.[file] ?? 0, now: now[rule]?.[file] ?? 0 };
        if (entry.now > entry.was) rose.push(entry);
        else if (entry.now < entry.was) fell.push(entry);
      }
  }
  return { rose, fell };
}

/** Whether the check fails: on any count that differs from its record, or a comment that silences a rule other than the one way allowed
 * (`directives`, the problems `directiveProblems` found).
 * @param {ReturnType<typeof compare>} result
 * @param {string[]} directives
 */
export function fails({ rose, fell }, directives = []) {
  return rose.length + fell.length + directives.length > 0;
}

/** `Counts` with its keys sorted, so the record's diff shows only what changed. @param {Counts} counts @returns {Counts} */
export function sorted(counts) {
  const by = (o, f) => Object.fromEntries(Object.keys(o).toSorted().map((k) => [k, f(o[k])]));
  return by(counts, (rules) => by(rules, (files) => by(files, (n) => n)));
}

/** The record with each count set to the lower of its record and the current count: a count found above its record keeps the record, a
 * file whose count reached 0 leaves it, and a rule all of whose files reached 0 stays as `{}`, so it stays at zero and `--accept` refuses
 * it; nothing the record lacks is added. @param {Counts} baseline @param {Counts} current @returns {Counts} */
export function lowered(baseline, current) {
  /** @type {Counts} */
  const out = {};
  for (const [tool, rules] of Object.entries(baseline))
    for (const [rule, files] of Object.entries(rules)) {
      const kept = ((out[tool] ??= {})[rule] ??= {});
      for (const [file, was] of Object.entries(files)) {
        const n = Math.min(was, current[tool]?.[rule]?.[file] ?? 0);
        if (n > 0) kept[file] = n;
      }
    }
  return sorted(out);
}

/**
 * The record with a rule it does not have yet added at its current counts, and every other rule as it was; or, as `error`, why not: the
 * record has the rule, at any count, zero (`{}`) included (its counts are lowered with `lowered`, never raised). A rule turned on with no
 * finding is recorded as Oxlint's at `{}` when `configured` names it, so from then on any finding of it fails; a name no finding has and
 * the settings do not name is refused as a typo.
 * @param {Counts} baseline
 * @param {Counts} current
 * @param {string} rule
 * @param {ReadonlySet<string>} configured the Oxlint rules .oxlintrc.json turns on, as the lint prints them (`finance(no-let)`)
 * @returns {{ kind: "record", record: Counts } | { kind: "error", error: string }}
 */
export function accept(baseline, current, rule, configured) {
  if (Object.values(baseline).some((rules) => Object.hasOwn(rules, rule))) return { kind: "error", error: `the record already holds ${rule}: its counts only go down (--lower)` };
  const tools = Object.keys(current).filter((t) => Object.hasOwn(current[t] ?? {}, rule));
  if (!tools.length && configured.has(rule)) return { kind: "record", record: sorted({ ...baseline, oxlint: { ...baseline.oxlint, [rule]: {} } }) };
  if (!tools.length) return { kind: "error", error: `no finding of a rule or kind named ${rule}, and .oxlintrc.json turns on no rule by that name` };
  const out = structuredClone(baseline);
  for (const tool of tools) (out[tool] ??= {})[rule] = current[tool]?.[rule] ?? {};
  return { kind: "record", record: sorted(out) };
}

/**
 * The rules a comment may never silence, whose findings are always fixed: a dependency list and the rules of hooks. Oxlint takes a rule
 * under its plugin's name, its package's name, in any case or bare, so a rule is known by the last part of its name, lower-cased.
 */
const NEVER_SILENCED = new Set(["exhaustive-deps", "rules-of-hooks"]);
const neverSilenced = (rule) => NEVER_SILENCED.has((rule.split("/").at(-1) ?? "").toLowerCase());

/** Whether a rule is one a `mut` silences: finance/mutable-field or finance/mutable-array, under any spelling Oxlint takes. A `mut`
 * comment silences those alone, so the count of `mut`s is the count of changeable values and buys nothing else. @param {string} rule
 * @returns {boolean} */
const isMut = (rule) => (rule.split("/").at(-1) ?? "").toLowerCase().startsWith("mutable-");

/** A rule's name: a letter or `@`, then letters, digits, `_`, `-`, `/` and `@`. */
const RULE = String.raw`[A-Za-z@][\w@/-]*`;

/**
 * Each comment in a source file that silences a rule other than the one way allowed. The one way allowed is a comment alone on its line
 * (in JSX, inside its braces) that silences the next line: `oxlint-disable-next-line <rule>[, <rule>…] -- <reason>`. Anything else is
 * a problem: an ESLint comment (no ESLint runs here, and Oxlint is set not to read them), an Oxlint comment for a block, a whole file or
 * the line it ends, one after code on its line, one without its rules or its reason, one that silences a rule never silenced, a `mut`
 * (finance/mutable-*) that silences another rule with it, and one in
 * a block comment that spans lines. A silencing word counts where Oxlint could read it as one: just after the `//` or `/*` that opens a
 * comment, or at the start of a later line of a block comment (after spaces and a `*`). A block comment is open from a `/*` to the next
 * `*\/`, read over the whole text, with no regard to strings: a word in a string is then at worst read as a comment, never missed.
 */
export function directiveProblems(text) {
  const out = [];
  const listed = new RegExp(String.raw`^\s+(${RULE}(?:\s*,\s*${RULE})*)\s+--\s+\S`);
  for (const m of text.matchAll(/(?:eslint|oxlint)-(?:disable|enable)(?:-next-line|-line)?\b/g)) {
    const kind = m[0];
    const lineStart = text.lastIndexOf("\n", m.index) + 1;
    const lineEnd = text.indexOf("\n", m.index) < 0 ? text.length : text.indexOf("\n", m.index);
    const before = text.slice(lineStart, m.index);
    const opener = /(\/\/|\/\*)\s*$/.exec(before);
    const inBlock = text.lastIndexOf("/*", m.index) > text.lastIndexOf("*/", m.index);
    const laterLine = !opener && inBlock && /^[\s*]*$/.test(before);
    if (!opener && !laterLine) continue;
    const rest = text.slice(m.index + kind.length, lineEnd);
    const at = `line ${text.slice(0, m.index).split("\n").length}: ${kind}`;
    const rules = listed.exec(rest)?.[1]?.split(/\s*,\s*/);
    if (kind.startsWith("eslint")) out.push(`${at}: an ESLint comment; write the Oxlint one, on its own line, with its reason`);
    else if (kind !== "oxlint-disable-next-line") out.push(`${at}: silences more than the next line; write oxlint-disable-next-line on the line before, with its reason`);
    else if (laterLine || (opener?.[1] === "/*" && !rest.includes("*/")))
      out.push(`${at}: in a block comment that spans lines; write it in a comment on one line, alone on the line before`);
    else if (!/^\s*\{?\s*$/.test(before.slice(0, opener?.index))) out.push(`${at}: follows code on its line; put it alone on the line before`);
    else if (!rules) out.push(`${at}: names no rule or gives no reason after " -- "`);
    else {
      for (const r of rules.filter(neverSilenced)) out.push(`${at}: silences ${r}, which is never silenced; fix the code`);
      const muts = rules.filter(isMut);
      if (muts.length > 0 && muts.length < rules.length) out.push(`${at}: silences ${muts.join(", ")}, a \`mut\`, with other rules; a \`mut\` comment silences finance/mutable-* rules only`);
    }
  }
  return out;
}

/** The trailer that says why a commit raises a count in the record: `Baseline-raise: <file> <rule> <reason>`. */
const RAISE = /^Baseline-raise:\s+(\S+)\s+(\S+)\s+\S/;

/** Each `<file> <rule>` the commit messages give a reason to raise. @param {string} messages @returns {Set<string>} */
export function raiseReasons(messages) {
  return new Set(
    messages.split("\n").flatMap((line) => {
      const m = RAISE.exec(line.trim());
      return m ? [`${m[1]} ${m[2]}`] : [];
    }),
  );
}

/** A record read from JSON, as `Counts`: what is not a count is left out, and a rule with no file stays. @param {unknown} v @returns {Counts} */
export function countsOf(v) {
  /** @type {Counts} */
  const out = {};
  for (const [tool, rules] of Object.entries(isRecord(v) ? v : {}))
    for (const [rule, files] of Object.entries(isRecord(rules) ? rules : {})) {
      const kept = ((out[tool] ??= {})[rule] ??= {});
      for (const [file, n] of Object.entries(isRecord(files) ? files : {})) if (typeof n === "number") kept[file] = n;
    }
  return out;
}

/** Whether the record holds a rule's counts against the base's record: a rule the base records, and every count of silencing comments.
 * @param {Counts} base @param {string} tool @param {string} rule @returns {boolean} */
const heldAgainstBase = (base, tool, rule) => Object.hasOwn(base[tool] ?? {}, rule) || rule.startsWith("finance(disable-comment");

/**
 * Each count the record raised above the base's record with no reason given (`reasons`, from `raiseReasons`): `{ tool, rule, file, was,
 * now }`. A file or a rule the base lacks has a base of 0, for the rules held against it.
 * @param {Counts} base
 * @param {Counts} record
 * @param {Set<string>} reasons
 */
export function unexplainedRaises(base, record, reasons) {
  return compare(base, record).rose.filter((r) => heldAgainstBase(base, r.tool, r.rule) && !reasons.has(`${r.file} ${r.rule}`));
}

/** git's output, or null where it failed. @param {string[]} args @returns {string | null} */
function git(args) {
  const r = spawnSync("git", args, { cwd: ROOT, encoding: "utf8", maxBuffer: 64 << 20 });
  return r.status === 0 ? r.stdout : null;
}

/** The commit the record is held against: LINT_BASE, the first parent on main or a detached checkout, or the merge-base with origin/main. */
function baseCommit() {
  const given = process.env.LINT_BASE ?? "";
  if (given !== "" && !/^0+$/.test(given)) return given;
  const branch = git(["rev-parse", "--abbrev-ref", "HEAD"])?.trim();
  if (branch === "main" || branch === "HEAD") return "HEAD^1";
  return (git(["merge-base", "HEAD", "origin/main"]) ?? git(["merge-base", "HEAD", "main"]))?.trim() ?? "";
}

/** The source files the directive scan reads: those in git or not ignored by it, outside research/ and data/ and the vendored code. */
function sourceFiles() {
  const r = spawnSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { cwd: ROOT, encoding: "utf8", maxBuffer: 64 << 20 });
  return r.stdout
    .split("\n")
    .filter((f) => /\.(?:[cm]?[jt]sx?)$/.test(f) && !/^(?:research|data)\//.test(f) && !f.startsWith("site/scripts/chart-check/vendor/"));
}

/** A program's JSON output, from a run beside the others; exits with its words when it printed none. */
function runJson(name, args) {
  return new Promise((done, fail) => {
    const child = spawn(join(ROOT, "node_modules/.bin", name), args, { cwd: ROOT });
    const out = [];
    const err = [];
    child.stdout.on("data", (b) => out.push(b));
    child.stderr.on("data", (b) => err.push(b));
    child.on("error", fail);
    child.on("close", (status) => {
      const text = Buffer.concat(out).toString("utf8");
      try {
        done(JSON.parse(text));
      } catch (e) {
        console.error(`${name} did not report (exit ${status}):\n${Buffer.concat(err).toString("utf8") || text}`);
        fail(new Error(`${name} printed no JSON`, { cause: e }));
      }
    });
  });
}

/** The Oxlint rules .oxlintrc.json turns on, at the top or in an override, named as the lint prints them: `finance/no-let` is
 * `finance(no-let)`, `typescript/no-explicit-any` `typescript(no-explicit-any)`. */
function configuredRules() {
  /** @param {string} text @returns {unknown} */
  const parse = (text) => JSON.parse(text);
  const config = parse(readFileSync(join(ROOT, ".oxlintrc.json"), "utf8").replace(/^\s*\/\/.*$/gm, ""));
  /** @param {unknown} block @returns {[string, unknown][]} */
  const rulesOf = (block) => (isRecord(block) && isRecord(block.rules) ? Object.entries(block.rules) : []);
  const named = [...rulesOf(config), ...listOf(isRecord(config) ? config.overrides : null).flatMap(rulesOf)];
  const on = named.filter(([, level]) => (Array.isArray(level) ? level[0] : level) !== "off").map(([name]) => name.replace(/^([\w-]+)\/(.+)$/, "$1($2)"));
  return new Set(on);
}

const write = (record) => writeFileSync(BASELINE, `${JSON.stringify(record, null, 1)}\n`);

async function main() {
  const args = process.argv.slice(2);
  const lower = args.includes("--lower");
  const acceptAt = args.indexOf("--accept");
  const accepted = acceptAt >= 0 ? args[acceptAt + 1] : undefined;
  if (acceptAt >= 0 && !accepted) {
    console.error("Usage: node tools/lint.mjs --accept <rule>, with the rule's name as the lint prints it.");
    process.exit(2);
  }
  const [ox, knip] = await Promise.all([
    runJson("oxlint", ["--format", "json"]),
    runJson("knip", ["--reporter", "json", "--no-progress", "--no-exit-code", "--no-config-hints"]),
  ]);
  const diagnostics = diagnosticsOf(ox);
  const current = sorted({ oxlint: oxlintCounts(diagnostics), knip: knipCounts(knip.issues) });
  const baseline = JSON.parse(readFileSync(BASELINE, "utf8"));

  if (accepted) {
    const next = accept(baseline, current, accepted, configuredRules());
    if (next.kind === "error") {
      console.error(next.error);
      process.exit(1);
    }
    write(next.record);
    for (const t of Object.keys(current).filter((t) => Object.hasOwn(current[t], accepted))) console.log(`${t} ${accepted}: recorded ${total(current[t][accepted])} findings.`);
    console.log("tools/lint-baseline.json holds this rule's counts as they are and every other rule's as they were; commit it.");
    return;
  }

  const result = compare(baseline, current);
  const base = baseCommit();
  const baseRecord = base === "" ? null : git(["show", `${base}:tools/lint-baseline.json`]);
  const raises = baseRecord === null ? [] : unexplainedRaises(countsOf(JSON.parse(baseRecord)), countsOf(baseline), raiseReasons(git(["log", "--format=%B", `${base}..HEAD`]) ?? ""));
  const directives = sourceFiles().flatMap((f) => directiveProblems(readFileSync(join(ROOT, f), "utf8")).map((p) => `${f} ${p}`));

  const findings = (tool, rule, file) =>
    tool === "oxlint"
      ? diagnostics.filter((d) => oxlintRule(d) === rule && d.filename === file).map((d) => `    ${file}:${d.labels?.[0]?.span.line ?? "?"} ${d.message}`)
      : (knip.issues.find((i) => i.file === file)?.[rule] ?? []).map((x) => `    ${file}:${x.line ?? "?"} ${x.name ?? ""}`);

  for (const r of result.rose) {
    console.log(`${r.file}: ${r.tool} ${r.rule}: ${r.now} findings, above the record of ${r.was}:`);
    for (const line of findings(r.tool, r.rule, r.file)) console.log(line);
  }
  if (!lower) for (const f of result.fell) console.log(`${f.file}: ${f.tool} ${f.rule}: ${f.now} findings, below the record of ${f.was}`);
  for (const p of directives) console.log(`silencing comment: ${p}`);
  if (baseRecord === null) console.log(`The base's record can't be read (base: ${base || "none found"}): fetch the history, so the record is held against it.`);
  for (const r of raises) console.log(`tools/lint-baseline.json raises ${r.file} ${r.rule} from ${r.was} to ${r.now} with no reason: fix the findings, or commit the raise with a line "Baseline-raise: ${r.file} ${r.rule} <reason>".`);

  if (lower) {
    write(lowered(baseline, current));
    console.log(`\ntools/lint-baseline.json: ${result.fell.length} counts lowered; commit it.`);
    if (result.rose.length) console.log(`${result.rose.length} counts above their record stay at the record: fix the findings above.`);
    if (result.rose.length || directives.length) process.exit(1);
    return;
  }
  const sum = (tool) => Object.values(current[tool]).reduce((a, files) => a + total(files), 0);
  console.log(`\noxlint: ${sum("oxlint")} findings over ${Object.keys(current.oxlint).length} rules; knip: ${sum("knip")} over ${Object.keys(current.knip).length} kinds.`);
  if (result.rose.length) console.log('A file\'s count rose: fix the new findings above (guidelines/code.md, "The checks decide"). Code moved to a new file meets the rules there.');
  if (result.fell.length) console.log("A file's count fell: run `node tools/lint.mjs --lower` and commit tools/lint-baseline.json.");
  if (fails(result, directives) || raises.length > 0 || baseRecord === null) process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await main();
