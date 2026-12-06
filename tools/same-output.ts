/// <reference types="node" />
/// <reference lib="esnext" />
// Whether two versions of the code build the same site: every prerendered page of the site build (site/build/client, each .html) and the
// pipeline's validate output must be identical. It is the second oracle of a cleanup, beside tools/same-behavior.ts, and independent of
// it: a cleanup that keeps what the code does leaves every page and the validate output as they were.
// A page is compared byte for byte once what changes from one build to the next is masked: a hashed asset's name (`assets/x-AbC123xy.js`,
// the build's `manifest-<id>.js` among them), the Content Security Policy's hashes of the inline scripts, which name those assets, and the
// ids a page makes while it is prerendered (`masked`). The validate output is compared as text, with the checkout's own path masked.
// A commit is built in a worktree of its own (.claude/worktrees/same-output-<commit>), its node_modules linked to the main checkout's as
// tools/mkwt.sh links them, and removed after; its pages and validate output are kept in .claude/worktrees/same-output/<commit>, so a
// commit is built once. --worktree builds the checkout this file is in, which must be a worktree, never the main checkout. Each build
// waits for 9 GB of free memory and runs under the machine's lock for heavy commands (FINANCE_HEAVY_LOCK, by default
// ~/.cache/finance-tool-heavy.lock).
// Run it bare, not inside `flock`: it takes the heavy lock itself, for each build only. Inside `flock` on the same lock, the build's own
// `flock` would wait for its parent forever, so where an ancestor process is `flock` on that lock it builds without taking it again.
// Usage (this machine's Node has no type stripping, so through tsx):
//   npx tsx tools/same-output.ts <base-ref> [<head-ref> | --worktree]   build both sides and compare them
//   npx tsx tools/same-output.ts compare <tree-a> <tree-b>              compare two trees built before
//   npx tsx tools/same-output.ts build <ref | --worktree> <out-dir>     build one tree
// QUICK=1 builds without the company pages, as `QUICK=1 npm run build` does; a quick tree is kept apart from a full one.
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { freemem, homedir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const LOCK = process.env.FINANCE_HEAVY_LOCK ?? join(homedir(), ".cache/finance-tool-heavy.lock");
const MIN_FREE = 9 * 1024 ** 3;
const QUICK = process.env.QUICK === "1";

/** A command's outcome: whether it exited 0, and what it printed. */
type Run = { readonly ok: boolean; readonly out: string };

function run(command: string, args: readonly string[], cwd: string): Run {
  const r = spawnSync(command, args, { cwd, encoding: "utf8", maxBuffer: 1 << 30, env: process.env });
  return { ok: r.status === 0, out: `${r.stdout}${r.stderr}` };
}

const git = (args: readonly string[], cwd: string = ROOT): string | null => {
  const r = run("git", args, cwd);
  return r.ok ? r.out.trim() : null;
};

/** The main checkout, whose node_modules every worktree links to. */
const MAIN = resolve(ROOT, dirname(git(["rev-parse", "--path-format=absolute", "--git-common-dir"]) ?? join(ROOT, ".git")));
const STORE = join(MAIN, ".claude/worktrees/same-output");

/** Waits until the machine has the free memory a build needs, another builder's run perhaps holding it now, saying so every five minutes. */
function waitForMemory(waited = 0): void {
  if (freemem() >= MIN_FREE) return;
  if (waited % 300 === 0) process.stderr.write(`waiting for ${String(MIN_FREE / 1024 ** 3)} GB of free memory (${(freemem() / 1024 ** 3).toFixed(1)} GB now)\n`);
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 15_000);
  waitForMemory(waited + 15);
}

/** Whether a process at or above `pid` is `flock` holding the heavy lock: the caller wrapped this run in it, and a second `flock` on the
 * same file would wait for it forever. */
function lockHeldAbove(pid: number): boolean {
  if (pid <= 1) return false;
  const line = run("ps", ["-o", "ppid=,args=", "-p", String(pid)], ROOT).out.trim();
  const parent = Number.parseInt(line, 10);
  const args = line.replace(/^\d+\s+/, "");
  if (/(?:^|\/)flock\s/.test(args) && args.includes(LOCK)) return true;
  return Number.isInteger(parent) && parent !== pid && lockHeldAbove(parent);
}

/** A worktree of the commit, with node_modules linked as tools/mkwt.sh links them; null where git refuses. */
function worktreeOf(sha: string): string | null {
  const wt = join(MAIN, ".claude/worktrees", `same-output-${sha.slice(0, 12)}`);
  if (existsSync(wt)) run("git", ["worktree", "remove", "--force", wt], MAIN);
  if (git(["worktree", "add", "--detach", wt, sha], MAIN) === null) return null;
  mkdirSync(join(wt, "node_modules/@finance-tool"), { recursive: true });
  for (const name of readdirSync(join(MAIN, "node_modules"))) if (name !== "@finance-tool") symlinkSync(join(MAIN, "node_modules", name), join(wt, "node_modules", name));
  for (const p of ["engine", "schema", "pipeline"]) symlinkSync(`../../packages/${p}`, join(wt, "node_modules/@finance-tool", p));
  for (const dir of ["site", "packages/pipeline"]) if (existsSync(join(MAIN, dir, "node_modules"))) symlinkSync(join(MAIN, dir, "node_modules"), join(wt, dir, "node_modules"));
  return wt;
}

const walk = (dir: string): readonly string[] => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));

/** Builds the site and runs validate in a checkout, keeping every page and the validate output in `out`; or why it could not. */
function buildIn(checkout: string, out: string): string | null {
  waitForMemory();
  const built = lockHeldAbove(process.ppid) ? run("npm", ["run", "build"], checkout) : run("flock", [LOCK, "npm", "run", "build"], checkout);
  if (!built.ok) return `the build failed in ${checkout}:\n${built.out.slice(-3000)}`;
  const validated = run("npm", ["run", "-s", "validate"], checkout);
  const client = join(checkout, "site/build/client");
  rmSync(out, { recursive: true, force: true });
  for (const page of walk(client).filter((f) => f.endsWith(".html"))) {
    const to = join(out, "client", relative(client, page));
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(page, to);
  }
  writeFileSync(join(out, "validate.txt"), `${validated.ok ? "" : "validate failed\n"}${validated.out.replaceAll(checkout, "<checkout>")}`);
  writeFileSync(join(out, "done"), "");
  return null;
}

/** The built tree of a commit, from the store or built now; or of the checkout on disk (`--worktree`). Its directory, or why not. */
function treeOf(ref: string): { readonly dir: string } | { readonly failed: string } {
  if (ref === "--worktree") {
    if (ROOT === MAIN) return { failed: "--worktree builds the checkout it runs in, and this is the main checkout: run it from your worktree" };
    const out = join(STORE, `worktree-${basename(ROOT)}${QUICK ? "-quick" : ""}`);
    const failed = buildIn(ROOT, out);
    return failed === null ? { dir: out } : { failed };
  }
  const sha = git(["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]);
  if (sha === null) return { failed: `${ref} is not a commit` };
  const out = join(STORE, `${sha}${QUICK ? "-quick" : ""}`);
  if (existsSync(join(out, "done"))) return { dir: out };
  const wt = worktreeOf(sha);
  if (wt === null) return { failed: `git could not make a worktree of ${sha}` };
  const failed = buildIn(wt, out);
  run("git", ["worktree", "remove", "--force", wt], MAIN);
  return failed === null ? { dir: out } : { failed };
}

/** A page with what changes from one build to the next masked: hashed asset names, the policy's script hashes, and the ids the company
 * pages make while they are prerendered (site/app/lib/ids.ts `newId`: the clock, a count of the ids made so far, and a random part),
 * which differ on every build of the same code. */
export const masked = (html: string): string =>
  html
    .replace(/(assets\/[\w./-]*?)-[A-Za-z0-9_-]{8}\.([a-z0-9]+)\b/g, "$1-HASH.$2")
    .replace(/'sha256-[A-Za-z0-9+/]+={0,2}'/g, "'sha256-HASH'")
    .replace(/\b(custom-fund|deal|fee|case)-[0-9a-z]{8}-[0-9a-z]+-[0-9a-z]{1,2}\b/g, "$1-ID");

/** Where two texts first differ, cut into lines: a page at each tag's end, since a prerendered page is one long line. */
export function firstDifference(a: string, b: string, cut: RegExp): { readonly line: number; readonly before: string; readonly after: string } | null {
  if (a === b) return null;
  const x = a.split(cut);
  const y = b.split(cut);
  const at = x.findIndex((line, i) => line !== y[i]);
  const i = at < 0 ? Math.min(x.length, y.length) : at;
  const clip = (s: string | undefined): string => (s === undefined ? "(nothing)" : s.length > 300 ? `${s.slice(0, 297)}…` : s);
  return { line: i + 1, before: clip(x[i]), after: clip(y[i]) };
}

const TAG_END = /(?<=>)/;

/** How two built trees differ: each page only in one, each page whose masked text differs with its first differing line, and the
 * validate output. Empty where they are the same. */
export function compareTrees(a: string, b: string): readonly string[] {
  const pagesOf = (dir: string): readonly string[] => (existsSync(join(dir, "client")) ? walk(join(dir, "client")).map((f) => relative(join(dir, "client"), f)) : []);
  const pa = pagesOf(a);
  const pb = new Set(pagesOf(b));
  const only = [...pa.filter((p) => !pb.has(p)).map((p) => `only before: ${p}`), ...[...pb].filter((p) => !pa.includes(p)).map((p) => `only after: ${p}`)];
  const pages = pa
    .filter((p) => pb.has(p))
    .flatMap((p) => {
      const d = firstDifference(masked(readFileSync(join(a, "client", p), "utf8")), masked(readFileSync(join(b, "client", p), "utf8")), TAG_END);
      return d === null ? [] : [`differs: ${p}, from tag ${String(d.line)}\n  before: ${d.before}\n  after:  ${d.after}`];
    });
  const text = (dir: string): string => (existsSync(join(dir, "validate.txt")) ? readFileSync(join(dir, "validate.txt"), "utf8") : "(no validate output)");
  const v = firstDifference(text(a), text(b), /\n/);
  return [...only, ...pages, ...(v === null ? [] : [`differs: the validate output, from line ${String(v.line)}\n  before: ${v.before}\n  after:  ${v.after}`])];
}

function report(a: string, b: string): number {
  const differences = compareTrees(a, b);
  const count = existsSync(join(a, "client")) ? walk(join(a, "client")).length : 0;
  for (const d of differences) process.stdout.write(`${d}\n`);
  process.stdout.write(differences.length === 0 ? `${String(count)} pages and the validate output are the same\n` : `${String(differences.length)} differences over ${String(count)} pages and the validate output\n`);
  return differences.length === 0 ? 0 : 1;
}

function main(argv: readonly string[]): number {
  const [first, second, third] = [argv.at(0), argv.at(1), argv.at(2)];
  const fail = (why: string): number => {
    process.stderr.write(`${why}\n`);
    return 2;
  };
  if (first === "compare" && second !== undefined && third !== undefined) return report(second, third);
  if (first === "build" && second !== undefined && third !== undefined) {
    const out = resolve(third);
    const built = second === "--worktree" ? (ROOT === MAIN ? "run --worktree from your worktree" : buildIn(ROOT, out)) : null;
    if (second === "--worktree") return built === null ? 0 : fail(built);
    const tree = treeOf(second);
    if ("failed" in tree) return fail(tree.failed);
    mkdirSync(out, { recursive: true });
    for (const f of walk(tree.dir)) {
      const to = join(out, relative(tree.dir, f));
      mkdirSync(dirname(to), { recursive: true });
      copyFileSync(f, to);
    }
    return 0;
  }
  if (first === undefined)
    return fail(
      "usage: npx tsx tools/same-output.ts <base-ref> [<head-ref> | --worktree] | compare <tree-a> <tree-b> | build <ref | --worktree> <out-dir>\nrun it bare, not inside flock: it takes the heavy lock itself for each build",
    );
  const before = treeOf(first);
  if ("failed" in before) return fail(before.failed);
  const after = treeOf(second ?? "--worktree");
  if ("failed" in after) return fail(after.failed);
  return report(before.dir, after.dir);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
