import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { compareSources, tsOracle, type Spot } from "../tools/same-behavior.ts";

/** Each case's two versions live only here: a checker for each reads its version at a path under tests/ that is not on disk. */
const before = new Map<string, string>();
const after = new Map<string, string>();
const reading = (files: ReadonlyMap<string, string>) => ({ readFile: (p: string) => files.get(p), fileExists: (p: string) => (files.has(p) ? true : undefined) });
const oracles = { before: tsOracle(reading(before)), after: tsOracle(reading(after)) };
afterAll(() => {
  oracles.before.close();
  oracles.after.close();
});

let seq = 0;
/** The spots of one before/after pair, as the tool classifies them. */
async function spots(old: string, neu: string, ext: "ts" | "tsx" = "ts"): Promise<readonly Spot[]> {
  seq += 1;
  const path = `tests/same-behavior-cases/case-${seq}.${ext}`;
  const abs = join(process.cwd(), path);
  before.set(abs, old);
  after.set(abs, neu);
  return compareSources({ path, abs }, old, neu, oracles);
}

const classes = (s: readonly Spot[]): string[] => s.map((x) => x.class);
const proven = (s: readonly Spot[]): boolean => s.length > 0 && s.every((x) => x.class !== "unproven");

describe("same-behavior passes a cleanup that keeps what the code does", () => {
  it("a field made readonly is type-only", async () => {
    const s = await spots("type T = { a: number };\nexport const f = (t: T): number => t.a;\n", "type T = { readonly a: number };\nexport const f = (t: T): number => t.a;\n");
    expect(classes(s)).toEqual(["type-only"]);
  });

  it("a return type added is type-only, and so is an `import type` esbuild drops", async () => {
    const s = await spots(
      "export function f(x: number) {\n  return x + 1;\n}\n",
      'import type { Percent } from "@finance-tool/schema";\nexport function f(x: number): number {\n  return x + 1;\n}\nexport type P = Percent;\n',
    );
    expect(classes(s)).toEqual(["type-only"]);
  });

  it("`if (s)` written out as `s !== null && s !== \"\"` for a string or null is equivalent", async () => {
    const s = await spots(
      'export function f(s: string | null): number {\n  if (s) return 1;\n  return 0;\n}\n',
      'export function f(s: string | null): number {\n  if (s !== null && s !== "") return 1;\n  return 0;\n}\n',
    );
    expect(classes(s)).toEqual(["equivalent"]);
    expect(s[0]?.line).toBe(2);
  });

  it("`if (n)` written out with undefined, 0 and NaN for a number or undefined is equivalent", async () => {
    const s = await spots(
      "export function f(n: number | undefined): number {\n  if (n) return 1;\n  return 0;\n}\n",
      "export function f(n: number | undefined): number {\n  if (n !== undefined && n !== 0 && !Number.isNaN(n)) return 1;\n  return 0;\n}\n",
    );
    expect(classes(s)).toEqual(["equivalent"]);
  });

  it("`!!x` as `x !== null` for an object or null is equivalent", async () => {
    const s = await spots("export const f = (x: object | null): boolean => !!x;\n", "export const f = (x: object | null): boolean => x !== null;\n");
    expect(classes(s)).toEqual(["equivalent"]);
  });

  it("`+s` as `Number(s)` is equivalent", async () => {
    const s = await spots("export const f = (s: string): number => +s;\n", "export const f = (s: string): number => Number(s);\n");
    expect(classes(s)).toEqual(["equivalent"]);
  });

  it("a number in a template slot as `String(n)` is equivalent", async () => {
    const s = await spots("export const f = (n: number): string => `${n} שנים`;\n", "export const f = (n: number): string => `${String(n)} שנים`;\n");
    expect(classes(s)).toEqual(["equivalent"]);
  });

  it("sorting the fresh array of `a.map(f)` with toSorted is a copying sort", async () => {
    const s = await spots(
      "export const f = (a: readonly number[]): number[] => a.map((x) => x * 2).sort((x, y) => x - y);\n",
      "export const f = (a: readonly number[]): number[] => a.map((x) => x * 2).toSorted((x, y) => x - y);\n",
    );
    expect(classes(s)).toEqual(["copying sort"]);
  });

  it("`x!.y` as `defined(x, \"why\").y`, with its import, is a named stop", async () => {
    const s = await spots(
      'import { invariant } from "@finance-tool/schema";\nexport const f = (x: { y: number } | null): number => {\n  invariant(true, "a");\n  return x!.y;\n};\n',
      'import { defined, invariant } from "@finance-tool/schema";\nexport const f = (x: { y: number } | null): number => {\n  invariant(true, "a");\n  return defined(x, "the row is there").y;\n};\n',
    );
    expect(proven(s)).toBe(true);
    expect(classes(s)).toContain("named stop");
  });

  it("a named stop with the import added whole passes too", async () => {
    const s = await spots(
      "export const f = (x: { y: number } | null): number => x!.y;\n",
      'import { defined } from "@finance-tool/schema";\nexport const f = (x: { y: number } | null): number => defined(x, "the row is there").y;\n',
    );
    expect(proven(s)).toBe(true);
  });

  it("`children=` written as a JSX child is type-only", async () => {
    const s = await spots(
      "export const F = ({ c }: { c: string }) => <X a={1} children={c} />;\nconst X = (p: { a: number; children: string }) => <b>{p.children}</b>;\n",
      "export const F = ({ c }: { c: string }) => (\n  <X a={1}>\n    {c}\n  </X>\n);\nconst X = (p: { a: number; children: string }) => <b>{p.children}</b>;\n",
      "tsx",
    );
    expect(classes(s)).toEqual(["type-only"]);
  });

  it("`children=` written as a child beside another change still pairs up as the same element", async () => {
    const s = await spots(
      "export const F = ({ c, s }: { c: string; s: string | null }) => (s ? <X children={c} /> : null);\nconst X = (p: { children: string }) => <b>{p.children}</b>;\n",
      'export const F = ({ c, s }: { c: string; s: string | null }) => (s !== null && s !== "" ? <X>{c}</X> : null);\nconst X = (p: { children: string }) => <b>{p.children}</b>;\n',
      "tsx",
    );
    expect(classes(s)).toEqual(["equivalent"]);
  });

  it("a key of the item's own id added inside `.map` is a key added", async () => {
    const s = await spots(
      "export const L = ({ items }: { items: readonly { id: string; name: string }[] }) => <ul>{items.map((item) => <li>{item.name}</li>)}</ul>;\n",
      "export const L = ({ items }: { items: readonly { id: string; name: string }[] }) => <ul>{items.map((item) => <li key={item.id}>{item.name}</li>)}</ul>;\n",
      "tsx",
    );
    expect(classes(s)).toEqual(["key added"]);
  });

  it("a fragment given a key as `<Fragment key>`, with React's Fragment imported, is a key added", async () => {
    const s = await spots(
      "export const L = ({ items }: { items: readonly { id: string }[] }) => <dl>{items.map((item) => <><dt>{item.id}</dt><dd /></>)}</dl>;\n",
      'import { Fragment } from "react";\nexport const L = ({ items }: { items: readonly { id: string }[] }) => <dl>{items.map((item) => <Fragment key={item.id}><dt>{item.id}</dt><dd /></Fragment>)}</dl>;\n',
      "tsx",
    );
    expect(proven(s)).toBe(true);
    expect(classes(s)).toContain("key added");
  });

  it("`{s && <X/>}` as `{s !== null && <X/>}` in a tag, for an object or null, is equivalent: null and false both render nothing", async () => {
    const s = await spots(
      "export const F = ({ s }: { s: { a: number } | null }) => <div>{s && <b>{s.a}</b>}</div>;\n",
      "export const F = ({ s }: { s: { a: number } | null }) => <div>{s !== null && <b>{s.a}</b>}</div>;\n",
      "tsx",
    );
    expect(classes(s)).toEqual(["equivalent"]);
  });
  it("a condition whose `&&` chain grew links for each nullable string is equivalent as a whole", async () => {
    const s = await spots(
      "export const f = (s: { url: string; title?: string; checked?: string } | null): boolean => (s?.url && s.title && s.checked ? true : false);\n",
      'export const f = (s: { url: string; title?: string; checked?: string } | null): boolean => (s?.url && s.title !== undefined && s.title !== "" && s.checked !== undefined && s.checked !== "" ? true : false);\n',
    );
    expect(classes(s)).toEqual(["equivalent"]);
  });

  it("a call written out in a condition (`if (m.get(k))` as `m.get(k) !== undefined`) is equivalent for an object or undefined", async () => {
    const s = await spots(
      "export const f = (m: ReadonlyMap<string, { a: number }>, k: string): number => (m.get(k) ? 1 : 0);\n",
      "export const f = (m: ReadonlyMap<string, { a: number }>, k: string): number => (m.get(k) !== undefined ? 1 : 0);\n",
    );
    expect(classes(s)).toEqual(["equivalent"]);
  });

  it("a member at a key read twice (`WHERE[w] !== undefined && WHERE[w] !== \"\"`) is equivalent", async () => {
    const s = await spots(
      "const WHERE: Readonly<Record<string, string>> = {};\nexport const f = (w: string): boolean => (WHERE[w] ? true : false);\n",
      'const WHERE: Readonly<Record<string, string>> = {};\nexport const f = (w: string): boolean => (WHERE[w] !== undefined && WHERE[w] !== "" ? true : false);\n',
    );
    expect(classes(s)).toEqual(["equivalent"]);
  });

  it("the predicate of an array's `some` is read for its truthiness alone", async () => {
    const s = await spots(
      "export const f = (xs: readonly { flag?: boolean }[]): boolean => xs.some((x) => x.flag);\n",
      "export const f = (xs: readonly { flag?: boolean }[]): boolean => xs.some((x) => x.flag === true);\n",
    );
    expect(classes(s)).toEqual(["equivalent"]);
  });

  it("an array's copying sort whose filter callback was also written out is a copying sort and an equivalent", async () => {
    const s = await spots(
      "export const f = (rs: readonly { id: string; d?: readonly string[] }[]): string[] => rs.filter((r) => r.d?.includes(\"a\")).map((r) => r.id).sort();\n",
      "export const f = (rs: readonly { id: string; d?: readonly string[] }[]): string[] => rs.filter((r) => r.d?.includes(\"a\") === true).map((r) => r.id).toSorted();\n",
    );
    expect(classes(s).toSorted()).toEqual(["copying sort", "equivalent"]);
  });
  it("a test on a choice between a name and a constant (`(x ?? \"\") === \"\"`) is equivalent: a choice builds no new value", async () => {
    const s = await spots('export const f = (x: string | undefined): boolean => !x;\n', 'export const f = (x: string | undefined): boolean => (x ?? "") === "";\n');
    expect(classes(s)).toEqual(["equivalent"]);
  });
});

describe("same-behavior refuses the mistakes a model makes", () => {
  it("`if (n)` as `n !== undefined` misses 0 and NaN", async () => {
    const s = await spots(
      "export function f(n: number | undefined): number {\n  if (n) return 1;\n  return 0;\n}\n",
      "export function f(n: number | undefined): number {\n  if (n !== undefined) return 1;\n  return 0;\n}\n",
    );
    expect(classes(s)).toEqual(["unproven"]);
    expect(s[0]?.why).toMatch(/n = (0|-0|NaN)/);
  });

  it("`if (s)` as `s !== null` misses the empty string", async () => {
    const s = await spots(
      "export function f(s: string | null): number {\n  if (s) return 1;\n  return 0;\n}\n",
      "export function f(s: string | null): number {\n  if (s !== null) return 1;\n  return 0;\n}\n",
    );
    expect(classes(s)).toEqual(["unproven"]);
    expect(s[0]?.why).toContain('s = ""');
  });

  it("`{n && <X/>}` as `{n !== 0 && <X/>}` stops rendering the 0", async () => {
    const s = await spots(
      "export const F = ({ n }: { n: number }) => <p>{n && <b>many</b>}</p>;\n",
      "export const F = ({ n }: { n: number }) => <p>{n !== 0 && <b>many</b>}</p>;\n",
      "tsx",
    );
    expect(classes(s)).toEqual(["unproven"]);
    expect(s[0]?.why).toMatch(/n = (0|-0|NaN)/);
  });

  it("`{n && <X/>}` as `{n !== 0 && !Number.isNaN(n) && <X/>}` still stops rendering the 0", async () => {
    const s = await spots(
      "export const F = ({ n }: { n: number }) => <p>{n && <b>many</b>}</p>;\n",
      "export const F = ({ n }: { n: number }) => <p>{n !== 0 && !Number.isNaN(n) && <b>many</b>}</p>;\n",
      "tsx",
    );
    expect(classes(s)).toEqual(["unproven"]);
    expect(s[0]?.why).toContain("before 0, after false");
  });

  it("`x || d` as `x ?? d` keeps the empty string", async () => {
    const s = await spots('export const f = (x: string | undefined): string => x || "none";\n', 'export const f = (x: string | undefined): string => x ?? "none";\n');
    expect(classes(s)).toEqual(["unproven"]);
    expect(s[0]?.why).toContain('x = ""');
  });

  it("sorting a parameter with toSorted stops sorting the caller's array", async () => {
    const s = await spots(
      "export const f = (arr: number[]): number[] => arr.sort((a, b) => a - b);\n",
      "export const f = (arr: number[]): number[] => arr.toSorted((a, b) => a - b);\n",
    );
    expect(classes(s)).toEqual(["unproven"]);
    expect(s[0]?.why).toContain("held elsewhere");
  });

  it("a leaf swapped (`a.b` as `a.c`) reads another name", async () => {
    const s = await spots(
      "export const f = (a: { b: string; c: string }): boolean => a.b !== \"\";\n",
      "export const f = (a: { b: string; c: string }): boolean => a.c !== \"\";\n",
    );
    expect(classes(s)).toEqual(["unproven"]);
    expect(s[0]?.why).toContain("reads other names");
  });

  it("a key that is the map's index is not the item's id", async () => {
    const s = await spots(
      "export const L = ({ items }: { items: readonly string[] }) => <ul>{items.map((item, i) => <li>{item}</li>)}</ul>;\n",
      "export const L = ({ items }: { items: readonly string[] }) => <ul>{items.map((item, i) => <li key={i}>{item}</li>)}</ul>;\n",
      "tsx",
    );
    expect(classes(s)).toEqual(["unproven"]);
    expect(s[0]?.why).toContain("index");
  });

  it("a statement removed", async () => {
    const s = await spots(
      "export function f(xs: number[]): number {\n  xs.push(1);\n  return xs.length;\n}\n",
      "export function f(xs: number[]): number {\n  return xs.length;\n}\n",
    );
    expect(classes(s)).toEqual(["unproven"]);
    expect(s[0]?.why).toContain("removed");
  });

  it("a named stop whose `defined` comes from elsewhere", async () => {
    const s = await spots(
      "export const f = (x: { y: number } | null): number => x!.y;\n",
      'import { defined } from "./elsewhere";\nexport const f = (x: { y: number } | null): number => defined(x, "the row is there").y;\n',
    );
    expect(proven(s)).toBe(false);
  });

  it("a relational rewrite that breaks between integers (`n > 2` as `n >= 3`)", async () => {
    const s = await spots("export const f = (n: number): boolean => n > 2;\n", "export const f = (n: number): boolean => n >= 3;\n");
    expect(classes(s)).toEqual(["unproven"]);
  });

  it("`String(x)` for a value that may be an object with its own conversion is not `\"\" + x`", async () => {
    const s = await spots('export const f = (x: unknown): string => "" + x;\n', "export const f = (x: unknown): string => String(x);\n");
    expect(classes(s)).toEqual(["unproven"]);
  });

  it("a call moved after a name it ran before is not proven: it may change what the name reads", async () => {
    const s = await spots(
      "export const f = (x: boolean, g: () => boolean): boolean => (x && g() ? true : false);\n",
      "export const f = (x: boolean, g: () => boolean): boolean => (g() && x ? true : false);\n",
    );
    expect(s.length).toBeGreaterThan(0);
    expect(s.every((x) => x.class === "unproven")).toBe(true);
  });

  it("the callback of a `some` that is not an array's reads the value itself", async () => {
    const s = await spots(
      "type Bag = { some: (f: (x: string | null) => unknown) => unknown };\nexport const f = (b: Bag): unknown => b.some((x) => x);\n",
      "type Bag = { some: (f: (x: string | null) => unknown) => unknown };\nexport const f = (b: Bag): unknown => b.some((x) => x !== null);\n",
    );
    expect(classes(s)).toEqual(["unproven"]);
  });

  it("a member at a key whose object may be undefined is not read as free", async () => {
    const s = await spots(
      "export const f = (m: Readonly<Record<string, string>> | undefined, w: string): boolean => (m?.[w] ? true : false);\n",
      'export const f = (m: Readonly<Record<string, string>> | undefined, w: string): boolean => (m?.[w] !== undefined && m?.[w] !== "" ? true : false);\n',
    );
    expect(classes(s)).toEqual(["unproven"]);
  });

  it("the left of `??` read as a condition still decides by nullishness (`x ?? d` as `(x || false) ?? d`)", async () => {
    const s = await spots(
      "export const f = (x: string | null, d: boolean): number => (x ?? d ? 1 : 0);\n",
      "export const f = (x: string | null, d: boolean): number => ((x || false) ?? d ? 1 : 0);\n",
    );
    expect(classes(s)).toEqual(["unproven"]);
  });

  it("a name narrowed differently in each branch is tried on the values of every branch (`k === \"a\" ? d !== \"\" : d !== 0` as `… : true`)", async () => {
    // the new version reads d only where it is a string; the old one also where it is a number, and differs there at 0
    const s = await spots(
      'type U = { k: "a"; d: string } | { k: "b"; d: number };\nexport const f = (u: U): boolean => {\n  const { k, d } = u;\n  return k === "a" ? d !== "" : d !== 0;\n};\n',
      'type U = { k: "a"; d: string } | { k: "b"; d: number };\nexport const f = (u: U): boolean => {\n  const { k, d } = u;\n  return k === "a" ? d !== "" : true;\n};\n',
    );
    expect(classes(s)).toEqual(["unproven"]);
  });

  it("an index read is tried as undefined where the project types it as always there (`arr[0]` with no noUncheckedIndexedAccess)", async () => {
    const s = await spots("export const f = (arr: string[]): boolean => (arr[0] ? true : false);\n", 'export const f = (arr: string[]): boolean => (arr[0] !== "" ? true : false);\n');
    expect(classes(s)).toEqual(["unproven"]);
    expect(s[0]?.why).toContain("undefined");
  });

  it("a changed fixed text of a template compared with a name (the template can never equal the values tried)", async () => {
    const s = await spots(
      "export const f = (fileName: string, file: { list: string; snapshot: string }): number => {\n  if (fileName !== `${file.list}@${file.snapshot}.json`) return 1;\n  return 0;\n};\n",
      "export const f = (fileName: string, file: { list: string; snapshot: string }): number => {\n  if (fileName !== `${file.list}@${file.snapshot}.jreadonly son`) return 1;\n  return 0;\n};\n",
    );
    expect(classes(s)).toEqual(["unproven"]);
  });

  it("a string built with `+` compared with a name", async () => {
    const s = await spots(
      'export const f = (s: string, a: string): boolean => (s !== a + "@" + ".json" ? true : false);\n',
      'export const f = (s: string, a: string): boolean => (s !== a + "@" + ".jsn" ? true : false);\n',
    );
    expect(classes(s)).toEqual(["unproven"]);
  });

  it("a changed string in a template with no slot", async () => {
    const s = await spots("export const f = (s: string): boolean => (s === `abc` ? true : false);\n", "export const f = (s: string): boolean => (s === `abd` ? true : false);\n");
    expect(classes(s)).toEqual(["unproven"]);
    const alone = await spots("export const f = (): string => `abc`;\n", "export const f = (): string => `abd`;\n");
    expect(classes(alone)).toEqual(["unproven"]);
  });

  it("an equality of two names that may be objects, which the values tried never make the same object", async () => {
    const s = await spots(
      "export const f = (a: { x: number }, b: { x: number }): number => (a === b ? 1 : 2);\n",
      "export const f = (a: { x: number }, b: { x: number }): number => (a === b ? 3 : 2);\n",
    );
    expect(classes(s)).toEqual(["unproven"]);
    const is = await spots(
      "export const f = (a: object, b: object): number => (Object.is(a, b) ? 1 : 2);\n",
      "export const f = (a: object, b: object): number => (Object.is(a, b) ? 3 : 2);\n",
    );
    expect(classes(is)).toEqual(["unproven"]);
  });

  it("a test on a sum that is 0 only at a constant's negative (`a + 3`)", async () => {
    const s = await spots(
      "export const f = (a: number): number => (a + 3 ? 1 : 0);\n",
      "export const f = (a: number): number => (a + 3 ? 1 : Number.isNaN(a) ? 0 : 2);\n",
    );
    expect(classes(s)).toEqual(["unproven"]);
  });

  it("an order on a value built from several parts (`a - 3 > 5` as `a - 3 >= 5`)", async () => {
    const s = await spots("export const f = (a: number): boolean => (a - 3 > 5 ? true : false);\n", "export const f = (a: number): boolean => (a - 3 >= 5 ? true : false);\n");
    expect(classes(s)).toEqual(["unproven"]);
  });

  it("a test on a negated name compared with a constant (`-a === 3`)", async () => {
    const s = await spots("export const f = (a: number): number => (-a === 3 ? 1 : 2);\n", "export const f = (a: number): number => (-a === 3 ? 4 : 2);\n");
    expect(classes(s)).toEqual(["unproven"]);
  });

  it("an equality of a choice between objects with another object", async () => {
    const s = await spots(
      "export const f = (a: object | null, b: object, c: object): number => ((a ?? b) === c ? 1 : 2);\n",
      "export const f = (a: object | null, b: object, c: object): number => ((a ?? b) === c ? 3 : 2);\n",
    );
    expect(classes(s)).toEqual(["unproven"]);
  });
});
