// The lint rules that hold code.md's "Rust is the model" (.oxlintrc.json, and the project's own in tools/lint-rules.mjs): each catches the
// code planted here, and leaves alone what the guideline allows. Oxlint runs with the repository's own settings over a small project of
// planted files laid out as the repository is, so each rule's file scope (the engine, the tests, the error boundary) is read as it is.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
// @ts-expect-error: a plain node script without types
import { accept, compare, fails, lowered, oxlintCounts } from "../tools/lint.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** Each planted file, by its place in the repository; a line ending in `// <rule> …` is one each rule named must catch, at that line, once
 * for each time the rule is named. */
const PLANTED: Record<string, string> = {
  "site/app/planted.ts": `
export function planted(a: number, b: string, list: number[], box: { n: number }, field: { readonly value: string }, data: Record<string, number>, key: string, flag: string | null): unknown { // finance(mutable-array) finance(mutable-field) finance(mutable-field)
  const same = a == 1; // eslint(eqeqeq)
  const nullish = flag == null;
  const sum = a + b; // typescript(restrict-plus-operands)
  const nan = isNaN(a) ? NaN : 0; // unicorn(prefer-number-properties) unicorn(prefer-number-properties)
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
  "site/app/classes.ts": `export class Planted {} // finance(no-classes)
export const Other = class {}; // finance(no-classes)
`,
  // the rest of the Rust model: no \`let\`, \`throw\` or \`try\`, no value of type \`any\` used, no unchecked \`as\`, explicit result types, no
  // condition the types decide, and a silencing comment counted and carrying its reason (spelled in pieces, so this file's own scan of
  // silencing comments does not read them as this file's)
  "site/app/rust.ts": `
export function loose(text: string, wide: string | number) { // typescript(explicit-function-return-type) typescript(explicit-module-boundary-types)
  let count = 0; // finance(no-let)
  count += 1;
  const data = JSON.parse(text); // typescript(no-unsafe-assignment)
  const n = data.count; // typescript(no-unsafe-member-access) typescript(no-unsafe-assignment)
  takes(Number(n));
  data.run(); // typescript(no-unsafe-member-access) typescript(no-unsafe-call)
  takes(data); // typescript(no-unsafe-argument)
  const narrow = wide as string; // typescript(no-unsafe-type-assertion) typescript(consistent-type-assertions)
  const opt = text ?? "none"; // typescript(no-unnecessary-condition)
  if (count > 1) throw "bad"; // typescript(only-throw-error) finance(no-throw-statements)
  try { // finance(no-try-statements)
    takes(1);
  } catch (e) {
    throw new Error("takes failed", { cause: e }); // finance(no-throw-statements)
  }
  ${"/"}/ @ts-ignore // typescript(ban-ts-comment)
  takes(2);
  ${"/"}/ @ts-expect-error
  takes(3);
  ${"/"}/ @ts-expect-error: the planted line below is checked by no compiler
  takes(4);
  ${"/"}/ oxlint-disable-next-line finance/no-let // finance(disable-comment) finance(disable-reason)
  let unsilenced = 1;
  ${"/"}/ oxlint-disable-next-line finance/no-let -- a counter the line below changes // finance(disable-comment)
  let silenced = 1;
  unsilenced += silenced++;
  return { narrow, opt, unsilenced };
}
const helper = () => 1; // typescript(explicit-function-return-type)
function takes(x: number): number {
  return x + helper();
}
export function unsafeReturn(text: string): number {
  return JSON.parse(text); // typescript(no-unsafe-return)
}
`,
  // React has no way but a class to catch a render's error
  "site/app/components/tool-boundary.tsx": `export class ToolBoundary {}
`,
  // a test builds odd values on purpose: the ratchets leave it alone
  "site/app/planted.test.ts": `export const odd = (b: string, list: number[], flag: string | null) => (flag ? (b as unknown) : list.sort()); // typescript(require-array-sort-compare)
export const caught = (p: Promise<number>): Promise<number> => p.catch(() => 0);
export const scaled = (p: number): number => p / 100;
`,
  // what "The checks decide" leaves to Oxlint: promises, a kind's every member, React's rules, `any`, `!`, `undefined` in a template
  "site/app/checks.tsx": `
import { useEffect, useState, type JSX } from "react";
type Kind = { readonly kind: "a" } | { readonly kind: "b" };
async function load(): Promise<number> {
  return 1;
}
export function kinds(k: Kind, list: readonly number[], u: number | undefined, loose: any): string { // typescript(no-explicit-any) typescript(explicit-module-boundary-types)
  void load();
  load(); // typescript(no-floating-promises)
  switch (k.kind) { // typescript(switch-exhaustiveness-check)
    case "a":
      return \`\${u}\`; // typescript(restrict-template-expressions)
  }
  return String(list[0]!) + String(loose); // typescript(no-non-null-assertion)
}
export function plain(n: number): string {
  switch (n) { // typescript(switch-exhaustiveness-check)
    case 1:
      return "one";
  }
  return "other";
}
export function plainWithDefault(n: number): string {
  switch (n) {
    case 1:
      return "one";
    default:
      return "other";
  }
}
export function Hooked({ on, n }: { readonly on: boolean; readonly n: number }): JSX.Element {
  if (on) useState(0); // react-hooks(rules-of-hooks)
  const [m, setM] = useState(0);
  useEffect(() => {
    setM(n); // react(set-state-in-effect) react(no-deriving-state-in-effects)
  }, [n]);
  function Inner(): JSX.Element { // react(no-unstable-nested-components)
    return <b>{m}</b>;
  }
  return <Inner />; // react(static-components)
}
`,
  // a panic goes through the one module that throws; a throw anywhere else is counted, in the schema as in the site
  "packages/schema/src/panic.ts": `export function invariant(cond: boolean, why: string): asserts cond {
  if (!cond) throw new Error(why);
}
export const broken = (why: string): Promise<never> => Promise.reject(new Error(why));
`,
  "packages/schema/src/elsewhere.ts": `export function check(cond: boolean): void {
  if (!cond) throw new Error("broken"); // finance(no-throw-statements)
}
export function parsed(text: string): unknown {
  try { // finance(no-try-statements)
    const v: unknown = JSON.parse(text);
    return v;
  } catch {
    return null;
  }
}
`,
  // the browser's storage only through the edge's helpers: a store named, as a global, a property written or computed, or a name taken out
  // of an object; a store's call, written or computed; `document.cookie`. Not a key of that name written in an object or a type, nor a
  // `clear` that a Map has too
  "site/app/storage.ts": `export function kept(store: { readonly getItem: (key: string) => string | null; readonly key: (i: number) => string | null }): readonly (string | null)[] {
  const one = store.getItem("k"); // finance(storage-at-edge)
  const two = store["getItem"]("k"); // finance(storage-at-edge)
  const three = store.key(0); // finance(storage-at-edge)
  return [one, two, three];
}
export const where = { localStorage: 1 };
export type Where = { readonly sessionStorage: number };
export const stores = (w: { readonly localStorage: object }): object => w.localStorage; // finance(storage-at-edge)
export const computed = (w: { readonly localStorage: object }): object => w["localStorage"]; // finance(storage-at-edge)
export function taken(w: { readonly sessionStorage: object }): object {
  const { sessionStorage: s } = w; // finance(storage-at-edge)
  return s;
}
export const tab = (): object => sessionStorage; // finance(storage-at-edge)
declare const sessionStorage: object; // finance(storage-at-edge)
export const opened = (): object => indexedDB; // finance(storage-at-edge)
declare const indexedDB: object; // finance(storage-at-edge)
export const cached = (): object => caches; // finance(storage-at-edge)
declare const caches: object; // finance(storage-at-edge)
export const cookie = (document: { readonly cookie: string }): string => document.cookie; // finance(storage-at-edge)
export const emptied = (m: Map<string, number>): void => m.clear(); // finance(mutable-array)
`,
  // a unit changes only through the function that names the change: no bare scale by 100, in any spelling, but in the brands' module
  "site/app/units.ts": `const HUNDRED = 100;
const HUNDREDTH = 0.01;
const TEN = 10;
export const fraction = (p: number): number => p / 100; // finance(percent-scale)
export const percent = (f: number): number => 100 * f; // finance(percent-scale)
export const hundredth = (p: number): number => p * 0.01; // finance(percent-scale)
export const before = (p: number): number => 0.01 * p; // finance(percent-scale)
export const negative = (p: number): number => p / -100; // finance(percent-scale)
export const written = (p: number): number => p * 1e-2; // finance(percent-scale)
export const raised = (p: number): number => p / 10 ** 2; // finance(percent-scale)
export const powered = (p: number): number => p / Math.pow(10, 2); // finance(percent-scale)
export const byName = (p: number): number => p / HUNDRED; // finance(percent-scale)
export const bySmallName = (p: number): number => p * HUNDREDTH; // finance(percent-scale)
export const tenTimesTen = (p: number): number => p / 10 / 10; // finance(percent-scale)
export const tenByName = (p: number): number => p * TEN * TEN; // finance(percent-scale)
export const thousandths = (x: number): number => x / 1000;
export const tenth = (x: number): number => x / 10;
export const added = (x: number): number => x + 100;
export function scaled(x: number): number {
  const box = { v: x };
  box.v *= 100; // finance(percent-scale)
  box.v *= 0.01; // finance(percent-scale)
  box.v /= HUNDRED; // finance(percent-scale)
  return box.v;
}
`,
  // a brand is made only in its own module, matched from the repository's root: a cast to one, or a guard that says a value is one, anywhere
  // else is caught, under its own name, an imported name or an alias; an overload, or a zod brand, outside the brands' module is caught too
  "packages/schema/src/brands.ts": `import { z } from "zod";
declare const percentBrand: unique symbol;
export type Percent = number & { readonly [percentBrand]: true };
export const parsePercent = (n: number): Percent | null => (Number.isFinite(n) ? (n as Percent) : null);
export const fractionOf = (p: Percent): number => p / 100;
export const isPercent = (n: number): n is Percent => Number.isFinite(n);
export function same(p: Percent): Percent;
export function same(p: number): number;
export function same(p: number): number {
  return p;
}
export const field = z.number().brand<"Field">();
`,
  "site/app/forged.ts": `import type { Percent, Percent as P } from "../../packages/schema/src/brands";
type Q = P;
export const forged = (n: number): Percent => n as Percent; // finance(brand-assertion) typescript(consistent-type-assertions) typescript(no-unsafe-type-assertion)
export const guarded = (n: number): n is Percent => Number.isFinite(n); // finance(brand-assertion)
export const inside = (n: number): { readonly rate: Percent } => ({ rate: n }) as { readonly rate: Percent }; // finance(brand-assertion) typescript(consistent-type-assertions) typescript(no-unsafe-type-assertion)
export const renamed = (n: number): P => n as P; // finance(brand-assertion) typescript(consistent-type-assertions) typescript(no-unsafe-type-assertion)
export const aliased = (n: number): Q => n as Q; // finance(brand-assertion) typescript(consistent-type-assertions) typescript(no-unsafe-type-assertion)
export const plain = (n: unknown): number => (typeof n === "number" ? n : 0);
`,
  // a file whose path ends as the brands' module does is not it
  "site/app/vendor/packages/schema/src/brands.ts": `import type { Percent } from "../../../../../../packages/schema/src/brands";
export const forged = (n: number): Percent => n as Percent; // finance(brand-assertion) typescript(consistent-type-assertions) typescript(no-unsafe-type-assertion)
`,
  "site/app/overloads.ts": `import type { Percent } from "../../packages/schema/src/brands";
export function forge(n: number): Percent; // finance(overload)
export function forge(n: number): number {
  return n;
}
export const holder = {
  run(n: number): number {
    return n;
  },
};
export declare function ambient(n: number): number;
`,
  "site/app/methods.ts": `export const Made = class { // finance(no-classes)
  twice(n: number): number; // finance(overload)
  twice(n: string): string; // finance(overload)
  twice(n: number | string): number | string {
    return n;
  }
};
`,
  // a declaration file's functions have no body: their overloads are not counted
  "site/app/ambient.d.ts": `export declare function described(n: number): number;
export declare function described(n: string): string;
`,
  "site/app/branded.ts": `import { z } from "zod";
export const tagged = z.number().brand<"Rate">(); // finance(brand-at-home)
export type Tag = z.core.$brand<"Rate">; // finance(brand-at-home)
export const brand = { name: "Rate" };
`,
  // a throw or a catch written as a promise, outside the edge and panic modules
  "site/app/rejections.ts": `import "node:assert"; // finance(no-rejection)
export const caught = (p: Promise<number>): Promise<number> => p.catch(() => 0); // finance(no-rejection)
export const handled = (p: Promise<number>): Promise<number> => p.then((n) => n, () => 0); // finance(no-rejection)
export const refused = (): Promise<never> => Promise.reject(new Error("no")); // finance(no-rejection)
export const thrownIn = (g: Generator<number, void, number>): IteratorResult<number, void> => g.throw(new Error("no")); // finance(no-rejection)
export const kept = (p: Promise<number>): Promise<number> => p.then((n) => n + 1);
`,
  // an expected failure is caught only at an edge (storage, fetch, JSON, the address), the schema's and the site's
  "packages/schema/src/edge.ts": `export function parsed(text: string): unknown {
  try {
    const v: unknown = JSON.parse(text);
    return v;
  } catch {
    return null;
  }
}
`,
  "site/app/lib/edge.ts": `export function read(store: { readonly getItem: (key: string) => string | null }, key: string): string | null {
  try {
    return store.getItem(key);
  } catch {
    return null;
  }
}
export const settled = (p: Promise<number>): Promise<number | null> => p.catch(() => null);
`,
  "packages/engine/src/planted.ts": `export function rate(base: number, years = 1): number { // finance(default-param)
  return base * years;
}
export const options = ({ fee = 0 }: { readonly fee?: number }): number => fee; // finance(default-param) finance(optional-field)
`,
  // immutable by default: a field, an array, a tuple, a Map and a Set are read-only, unless a silencing comment with its reason marks the
  // one that changes, as Rust's \`mut\` does
  "site/app/immutable.ts": `
export type Box = {
  n: number; // finance(mutable-field)
  readonly m: number;
  readonly list: string[]; // finance(mutable-array)
  readonly pair: [number, string]; // finance(mutable-array)
  readonly generic: Array<number>; // finance(mutable-array)
  readonly byId: Map<string, number>; // finance(mutable-array)
  readonly seen: Set<string>; // finance(mutable-array)
  readonly fixed: readonly string[];
  readonly fixedPair: readonly [number, string];
  readonly wrapped: Readonly<string[]>;
  readonly read: ReadonlyArray<number>;
  readonly readMap: ReadonlyMap<string, number>;
  readonly readSet: ReadonlySet<string>;
  readonly wrappedGeneric: Readonly<Array<number>>;
  readonly rest: readonly [number, ...string[]];
  readonly namedRest: readonly [first: number, ...others: string[]];
  readonly openRest: [number, ...string[]]; // finance(mutable-array) finance(mutable-array)
  readonly weak: WeakMap<object, number>; // finance(mutable-array)
  readonly bytes: Uint8Array; // finance(mutable-array)
  readonly record: Record<string, number>; // finance(mutable-field)
  readonly readRecord: Readonly<Record<string, number>>;
  readonly partRecord: Readonly<Partial<Record<string, number>>>;
  readonly loosePart: Partial<Record<string, number>>; // finance(mutable-field)
  [key: string]: unknown; // finance(mutable-field)
};
export interface Row {
  id: string; // finance(mutable-field)
  readonly [key: string]: unknown;
}
export type Loose<T> = { -readonly [K in keyof T]: T[K] }; // finance(mutable-field) finance(mutable-field)
export type Kept<T> = { readonly [K in keyof T]: T[K] };
export type Mapped<T> = { [K in keyof T]: T[K] }; // finance(mutable-field)
export type OneOf<T> = { [K in keyof T]: { readonly key: K } }[keyof T];
export interface Api {
  readonly get: () => number;
  set(n: number): void; // finance(mutable-field)
  readonly size: number;
}
export class Counter { count = 0; readonly fixed = 1; } // finance(no-classes) finance(mutable-field)
type Draft<T> = { -readonly [K in keyof T]: T[K] }; // finance(mutable-field)
export const drafts = (box: Draft<Box>, row: Draft<Row>): number => box.m + row.id.length; // finance(mutable-field) finance(mutable-field)
export type Tally = {
  ${"/"}/ oxlint-disable-next-line finance/mutable-field -- a running total a hot loop adds to in place // finance(disable-comment)
  sum: number;
};
export const count = (xs: number[]): number => xs.length; // finance(mutable-array)
`,
  // absence on purpose: a \`?\` field fails in the engine, the schema and the site's logic, and stays in the site's components
  "site/app/lib/absent.ts": `export type Profile = { readonly salary?: number; readonly income: number | null }; // finance(optional-field)
export type Either = { readonly a: number; readonly b?: never } | { readonly a?: never; readonly b: string };
export const pick = (a: number, b?: number): number => a + (b ?? 0); // finance(optional-field)
export type Call = (x?: number) => number; // finance(optional-field)
export type Some = Partial<Profile>; // finance(optional-field)
export type Maybe<T> = { readonly [K in keyof T]?: T[K] }; // finance(optional-field)
export type Required2<T> = { readonly [K in keyof T]-?: T[K] };
export type Pair = readonly [number, string?]; // finance(optional-field)
`,
  // a link's option, where leaving it out means the same as never having it
  "site/app/lib/site-paths.ts": `export const listPath = ({ hash }: { readonly hash?: string }): string => \`/list\${hash ?? ""}\`;
`,
  "packages/schema/src/absent.ts": `export interface Dated { readonly at?: string; at2?(): string } // finance(optional-field) finance(optional-field) finance(mutable-field)
export class Dot { readonly y?: number } // finance(no-classes) finance(optional-field)
`,
  "site/app/components/props.ts": `export type Props = { readonly label?: string };
`,
  // a branch on a kind is a switch on its tag; a callback that selects one kind and a guard that leaves unless the value is one kind stay
  "site/app/kinds.ts": `
type Shape = { readonly kind: "a"; readonly n: number } | { readonly kind: "b" } | { readonly kind: "c" };
type Outcome = { readonly code: "ok" } | { readonly code: "blocked"; readonly why: string };
type Held = { readonly outcome: Outcome; readonly name: string };
const KIND_A = "a";
export function ifOnKind(s: Shape): number {
  if (s.kind === "a") return s.n; // finance(kind-if)
  return 0;
}
export const ternaryOnKind = (s: Shape): number => (s.kind === "b" ? 1 : 2); // finance(kind-if)
export const byUnit = (u: { readonly unit: "a" | "b" }): number => (u.unit === "a" ? 1 : 2); // finance(kind-if)
export function deepTag(h: Held, n: number): number {
  if (h.outcome.code === "blocked" && n > 1) return 0; // finance(kind-if)
  return 1;
}
export function boundTag({ kind }: Shape): number {
  if (kind === "c") return 3; // finance(kind-if)
  return 4;
}
export function renamedTag({ kind: k }: Shape): number {
  if (k === "c") return 3; // finance(kind-if)
  return 4;
}
export function reversed(s: Shape): number {
  if ("a" === s.kind) return 4; // finance(kind-if)
  return 5;
}
export function guardWithElse(s: Shape): number {
  if (s.kind !== "a") { // finance(kind-if)
    return 6;
  } else {
    return s.n;
  }
}
export function guardThatWorks(s: Shape, log: (x: string) => void): number {
  if (s.kind !== "a") { // finance(kind-if)
    log("not a");
    return 7;
  }
  return s.n;
}
export function guardInAnd(h: Held, n: number): number {
  if (h.outcome.code !== "ok" && n > 1) return 8; // finance(kind-if)
  return 9;
}
export function valueGuard(s: Shape): number {
  if (s.kind !== "a" && s.kind !== "b") return 12; // finance(kind-if) finance(kind-if)
  return 13;
}
export function twoTags(s: Shape, t: Shape): void {
  if (s.kind !== "a" && t.kind !== "b") return; // finance(kind-if) finance(kind-if)
}
export function elsewhere(s: Shape, list: readonly Shape[], go: () => void): readonly boolean[] {
  const isA = s.kind === "a"; // finance(kind-if)
  const cast = (s.kind as string) === "b"; // finance(kind-if) typescript(consistent-type-assertions)
  const constant = s.kind === KIND_A; // finance(kind-if)
  const among = ["a", "b"].includes(s.kind); // finance(kind-if)
  if (s.kind === "c") go(); // finance(kind-if)
  while (s.kind === "b") go(); // finance(kind-if)
  const mapped = list.map((x) => x.kind === "a"); // finance(kind-if)
  return [isA, cast, constant, among, ...mapped];
}
export function inTrue(s: Shape, go: () => void): void {
  switch (true) { // typescript(switch-exhaustiveness-check)
    case s.kind === "c": // finance(kind-if)
      go();
      break;
    default:
      break;
  }
}
export const isOnA = (s: Shape): s is Extract<Shape, { readonly kind: "a" }> => s.kind === "a"; // finance(kind-if)
export function allowed(s: Shape, list: readonly Shape[], h: Held, name: string, e: { readonly code: string }, take: (n: number) => void): void {
  const as = list.filter((x) => x.kind === "a");
  const some = list.some((x) => x.kind === "c" && as.length > 0);
  const typed = list.filter((x): x is Extract<Shape, { readonly kind: "a" }> => x.kind === "a");
  take(as.length + typed.length + (some ? 1 : 0) + (e.code === "ENOENT" ? 1 : 0));
  for (const x of list) {
    if (x.kind !== "a") continue;
    take(x.n);
  }
  if (name === "") return;
  if (h.name !== "x" || h.outcome.code !== "ok") return;
  if (s.kind !== "a" && s.kind !== "b") return;
  if (!["a", "b"].includes(s.kind)) return;
  if (s.kind !== "a") throw new Error("only kind a reaches here"); // finance(no-throw-statements)
  take(s.n);
}
export function matched(s: Shape): number {
  switch (s.kind) {
    case "a":
      return s.n;
    case "b":
    case "c":
      return 0;
  }
}
`,
  // a kind rendered under \`&&\` is a branch on it too
  "site/app/kinds-view.tsx": `import type { JSX } from "react";
type Shape = { readonly kind: "a" } | { readonly kind: "b" };
export function View({ s }: { readonly s: Shape }): JSX.Element {
  return <p>{s.kind === "a" && <b>a</b>}</p>; // finance(kind-if)
}
`,
  // the project's own scripts are JavaScript, with no union types to switch on: kind-if is off there
  "tools/kinds.mjs": `/** @param {{ readonly kind: string }} s @returns {number} */
export const kindOf = (s) => (s.kind === "a" ? 1 : 2);
`,
};

type Diagnostic = { code?: string; message: string; filename: string; labels?: { span: { line: number } }[] };
/** What Oxlint reports, and its rule codes as `file:line rule`. */
let diagnostics: Diagnostic[] = [];
let found: string[] = [];
let dir = "";

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "lint-rules-"));
  const config = JSON.parse(readFileSync(join(ROOT, ".oxlintrc.json"), "utf8").replace(/^\s*\/\/.*$/gm, "")) as { jsPlugins: string[]; ignorePatterns?: string[]; $schema?: string };
  const { ignorePatterns: _ignored, $schema: _schema, ...rest } = config;
  writeFileSync(join(dir, ".oxlintrc.json"), JSON.stringify({ ...rest, jsPlugins: config.jsPlugins.map((p) => join(ROOT, p)), ignorePatterns: ["node_modules/**"] }));
  writeFileSync(join(dir, "tsconfig.json"), JSON.stringify({ extends: join(ROOT, "tsconfig.base.json"), include: ["**/*"], exclude: ["node_modules"] }));
  // React's types, for the planted components
  symlinkSync(join(ROOT, "node_modules"), join(dir, "node_modules"));
  for (const [file, text] of Object.entries(PLANTED)) {
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    writeFileSync(join(dir, file), text.trimStart());
  }
  const r = spawnSync(join(ROOT, "node_modules/.bin/oxlint"), ["--format", "json"], { cwd: dir, encoding: "utf8", maxBuffer: 64 << 20 });
  diagnostics = (JSON.parse(r.stdout) as { diagnostics: Diagnostic[] }).diagnostics;
  found = diagnostics.map((d) => `${d.filename}:${d.labels?.[0]?.span.line ?? 0} ${d.code ?? d.message}`);
}, 60_000);

afterAll(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
});

/** Each rule a planted line must raise, as `file:line rule`, once per mark: a line marked twice with a rule raises it twice. */
const marked = (file: string, text: string): string[] =>
  text
    .trimStart()
    .split("\n")
    .flatMap((line, i) => (/\/\/ (.+)$/.exec(line)?.[1] ?? "").split(" ").filter((rule) => /^[\w-]+\([\w-]+\)$/.test(rule)).map((rule) => `${file}:${i + 1} ${rule}`));

/** The lines of rust.ts whose comment can't carry a mark, found by their text. */
const rustLine = (ends: string): number => (PLANTED["site/app/rust.ts"] ?? "").trimStart().split("\n").findIndex((line) => line.endsWith(ends)) + 1;

/** What each planted file must raise, and nothing more: every mark on its lines, and in rust.ts what two comments raise that can't carry
 * a mark: a `@ts-expect-error` with no reason (any words after it would be its reason), and the silencing comment with no reason, whose
 * every word after its rule Oxlint reads as one more rule it silences, unused: the `//` and the line's two marks. An unmarked line is one
 * that must raise nothing. */
const expected: Record<string, string[]> = Object.fromEntries(
  Object.entries(PLANTED).map(([file, text]) => [
    file,
    [
      ...marked(file, text),
      ...(file === "site/app/rust.ts"
        ? [
            `${file}:${rustLine("@ts-expect-error")} typescript(ban-ts-comment)`,
            ...["//", "finance(disable-comment)", "finance(disable-reason)"].map((word) => `${file}:${rustLine("finance(disable-reason)")} Unused oxlint-disable directive (no problems were reported from ${word}).`),
          ]
        : []),
    ].toSorted(),
  ]),
);

describe("the lint rules of code.md's Rust model", () => {
  it.each(Object.keys(PLANTED))("raise on %s exactly the findings its lines are marked with, each as many times", (file) => {
    expect(found.filter((f) => f.startsWith(`${file}:`)).toSorted()).toEqual(expected[file]);
  });

  it("raise nothing on a file that was not planted", () => {
    expect(found.filter((f) => !Object.keys(PLANTED).some((file) => f.startsWith(`${file}:`)))).toEqual([]);
  });
});

describe("the ratchet, file by file, over Oxlint's findings on the planted files", () => {
  type Counts = Record<string, Record<string, Record<string, number>>>;
  type Entry = { rule: string; file: string; was: number; now: number };
  const counts = (): Counts => ({ oxlint: oxlintCounts(diagnostics) });

  it("passes the findings as they are", () => {
    expect(fails(compare(counts(), counts()))).toBe(false);
  });

  it("fails one finding more in a file the record holds, and one in a file the record does not hold", () => {
    const record = counts();
    const lets = record.oxlint?.["finance(no-let)"] ?? {};
    // the record as it stood before the planted rust.ts gained one `let` and classes.ts was written
    lets["site/app/rust.ts"] = (lets["site/app/rust.ts"] ?? 0) - 1;
    for (const files of Object.values(record.oxlint ?? {})) delete files["site/app/classes.ts"];
    const result = compare(record, counts()) as { rose: Entry[]; fell: Entry[] };
    expect(result.rose.map((r) => `${r.file} ${r.rule} ${r.was}->${r.now}`).toSorted()).toEqual([
      "site/app/classes.ts finance(no-classes) 0->2",
      "site/app/rust.ts finance(no-let) 0->1",
    ]);
    expect(fails(result)).toBe(true);
  });
});

describe("the record's two writers, --lower and --accept (tools/lint.mjs)", () => {
  type Counts = Record<string, Record<string, Record<string, number>>>;
  const on = new Set(["finance(brand-assertion)", "finance(no-let)"]);

  it("--lower keeps a rule whose every count reached zero, as {}, so it stays at zero", () => {
    const record: Counts = { oxlint: { "finance(no-let)": { "a.ts": 2 }, "finance(no-classes)": { "b.ts": 1 } } };
    const now: Counts = { oxlint: { "finance(no-let)": { "a.ts": 1 } } };
    expect(lowered(record, now)).toEqual({ oxlint: { "finance(no-classes)": {}, "finance(no-let)": { "a.ts": 1 } } });
  });

  it("--accept refuses a rule the record holds, at zero too, and records a rule just turned on with no finding at {}", () => {
    const record: Counts = { oxlint: { "finance(brand-assertion)": {} } };
    const findings: Counts = { oxlint: { "finance(brand-assertion)": { "site/app/fx.ts": 3 } } };
    expect((accept(record, findings, "finance(brand-assertion)", on) as { kind: string }).kind).toBe("error");
    expect(accept({ oxlint: {} }, { oxlint: {} }, "finance(no-let)", on)).toEqual({ kind: "record", record: { oxlint: { "finance(no-let)": {} } } });
    expect((accept({ oxlint: {} }, { oxlint: {} }, "finance(no-lett)", on) as { kind: string }).kind).toBe("error");
  });
});

describe("the hook that lints each file an agent edits (tools/lint-hook.mjs)", () => {
  /** The hook run by hand on one planted file, against a record that allows rust.ts one `let` fewer than it has: its exit code. */
  const hook = (file: string): number | null => {
    const record: Record<string, Record<string, Record<string, number>>> = { oxlint: oxlintCounts(diagnostics) };
    const lets = record.oxlint["finance(no-let)"] ?? {};
    lets["site/app/rust.ts"] = (lets["site/app/rust.ts"] ?? 0) - 1;
    mkdirSync(join(dir, "tools"), { recursive: true });
    writeFileSync(join(dir, "tools/lint-baseline.json"), JSON.stringify(record));
    return spawnSync(process.execPath, [join(ROOT, "tools/lint-hook.mjs"), join(dir, file)], { encoding: "utf8" }).status;
  };

  it("blocks an edit that leaves a file with a finding more than its record, and passes one that keeps its counts, and a file that is not code", () => {
    expect(hook("site/app/rust.ts")).toBe(2);
    expect(hook("site/app/planted.ts")).toBe(0);
    expect(hook("tsconfig.json")).toBe(0);
  }, 30_000);
});

describe("the brands finance/brand-assertion holds (.oxlintrc.json)", () => {
  /**
   * The types a source text brands: a type exported over a `unique symbol` declared in the text (its alias written on one line or many),
   * and a type exported as what a zod schema with a brand gives (`const isin = z.string().brand<"Isin">()`, then
   * `export type Isin = z.infer<typeof isin>`).
   */
  const brandsOf = (text: string): string[] => {
    const symbols = [...text.matchAll(/declare const (\w+): unique symbol/g)].map((m) => m[1] ?? "");
    const schemas = [...text.matchAll(/(?:const|let|var) (\w+)\s*(?::[^=]*)?=[^;]*?\.brand\s*<[^>]*>\s*\(\s*\)/g)].map((m) => m[1] ?? "");
    return [...text.matchAll(/^export type (\w+)(?:<[^=]*>)?\s*=([^;]*);/gm)]
      .filter(([, , body = ""]) => symbols.some((s) => body.includes(`typeof ${s}`) || body.includes(`[${s}]`)) || schemas.some((s) => new RegExp(`z\\.(?:infer|output|input)<\\s*typeof ${s}\\s*>`).test(body)))
      .map(([, name = ""]) => name);
  };

  /** Every type a source file brands, by the module that declares it. */
  const declared = (): Record<string, string> => {
    const files = spawnSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "packages", "site/app"], { cwd: ROOT, encoding: "utf8" }).stdout.split("\n");
    const out: Record<string, string> = {};
    for (const file of files.filter((f) => /^(?:packages\/[^/]+\/src|site\/app)\/.*\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f)))
      for (const name of brandsOf(readFileSync(join(ROOT, file), "utf8"))) out[name] = file;
    return out;
  };

  it("finds a brand whose type is written on many lines, and one a zod schema sets by a name, and not a type over neither", () => {
    const text = `declare const rateBrand: unique symbol;
export type Rate = number &
  z.core.$brand<typeof rateBrand>;
const isin = z.string().regex(/^IL/).brand<"Isin">();
export type Isin = z.infer<typeof isin>;
export type Plain = z.infer<typeof other>;
export type Count = number;
`;
    expect(brandsOf(text)).toEqual(["Rate", "Isin"]);
  });

  it("names every brand a module declares, each to the module that declares it, and no other", () => {
    const config = JSON.parse(readFileSync(join(ROOT, ".oxlintrc.json"), "utf8").replace(/^\s*\/\/.*$/gm, "")) as { rules: Record<string, unknown> };
    const [, options] = config.rules["finance/brand-assertion"] as [string, { brands: Record<string, string> }];
    expect(options.brands).toEqual(declared());
  });
});
