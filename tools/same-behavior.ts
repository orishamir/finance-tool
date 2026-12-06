// Whether a diff kept what the code does, spot by spot, so a large lint cleanup can land without a person reading every line. Sound, not
// complete: it may refuse a correct change, and it must never pass a wrong one. Each changed spot of each changed code file gets a class:
// - type-only: esbuild erases the types and compiles the JSX of both versions the same way, and the outputs are identical (the whole file);
//   failing that, the two syntax trees with their types erased are identical (a JSX child written as `children=` counts as that child);
// - named stop: `E` became `defined(E, "<why>")` (packages/schema/src/panic.ts), with the import of `defined` it needs;
// - key added: a JSX element gained one `key`, which is not the list's index (a fragment may become `<Fragment key>`);
// - copying sort: `R.sort(f)` became `R.toSorted(f)` or `[...R].sort(f)`, where `R` is an array made right there, so no one else sees it sorted;
// - equivalent: an expression of names, member chains, constants, operators and a few pure globals, rewritten from the very same names,
//   gives the same result for every value its names can hold, read by what the code around it does with the result (a condition reads
//   only truthiness, a template slot only the text, a JSX child of a tag only what renders, an array's `some` or `filter` only the
//   truthiness of its callback's result). The values are classes drawn from each name's type, which the TypeScript checker gives at every
//   place either version reads it, and every combination is run in a `node:vm` context. One part the tool does not look into (a call, a
//   member at a computed key whose object may be missing) may stand in it, the very same on both sides, where it runs first, once and
//   always, so both versions run it in the same state. Where the smallest differing pair is not the same on its own (an `&&` chain that
//   grew a link pairs up out of step), the nearest expression around it that is the same as a whole proves it;
// - unproven: anything else, with the reason. The builder reverts it.
// What it trusts: the checker's types (a cast that lies, lies to it too), property reads that run no code (no getters), arrays without
// holes, and the global String, Number, Boolean, Object and Array not shadowed (it checks they resolve to the standard library's).
// Usage: npx tsx tools/same-behavior.ts <base-ref> [<head-ref> | --worktree] [--json]   (this machine's Node has no type stripping)
//   --worktree (the default) compares the checkout as it is on disk, staged or not, with <base-ref>. Exits 0 only when every spot is proven.
/// <reference types="node" />
/// <reference lib="esnext" />
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join, posix, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import { transform, type Loader } from "esbuild";
import { parseSync } from "oxc-parser";
import { getTokenAtPosition } from "typescript/unstable/ast";
import { API, TypeFlags, type Checker, type Project, type Type } from "typescript/unstable/sync";
import { settled } from "../packages/schema/src/edge.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CODE_FILE = /\.(?:[cm]?[jt]sx?)$/;
/** The most value combinations one expression is run on; past it the spot is unproven rather than slow. */
const CASE_CAP = 50_000;

// ─── The classes ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

export type SpotClass = "type-only" | "equivalent" | "copying sort" | "named stop" | "key added" | "unproven";
export const CLASSES: readonly SpotClass[] = ["type-only", "equivalent", "copying sort", "named stop", "key added", "unproven"];
/** One changed spot: its file, its line in the new version, its class, and what was proven or why it could not be. */
export type Spot = { readonly file: string; readonly line: number; readonly class: SpotClass; readonly why: string };

// ─── Syntax trees with their types erased ───────────────────────────────────────────────────────────────────────────────────────────

type Scalar = string | number | boolean | null;
type Field = Node | Scalar | readonly Field[];
/** A syntax node with its types erased: `kids` holds each field that means something when the code runs; positions are kept beside. */
type Node = { readonly type: string; readonly start: number; readonly end: number; readonly kids: Readonly<Record<string, Field>> };
/** Where a node sits: its parent and the parent's field that holds it. */
type Up = { readonly parent: Node; readonly key: string };
type Tree = { readonly root: Node; readonly text: string; readonly up: (n: Node) => Up | null };

const isRecord = (v: unknown): v is Readonly<Record<string, unknown>> => typeof v === "object" && v !== null && !Array.isArray(v);
const isList = (v: unknown): v is readonly unknown[] => Array.isArray(v);
const isNode = (f: Field | undefined): f is Node => typeof f === "object" && f !== null && !isList(f);
const isFields = (f: Field | undefined): f is readonly Field[] => Array.isArray(f);
/** A node whose type is known to be `T`. */
type Kind<T extends string> = Node & { readonly type: T };
const is = <T extends string>(n: Node | null, type: T): n is Kind<T> => n !== null && n.type === type;
const kid = (n: Node, key: string): Node | null => {
  const f = n.kids[key];
  return isNode(f) ? f : null;
};
const list = (n: Node, key: string): readonly (Node | null)[] => {
  const f = n.kids[key];
  return isList(f) ? f.map((x) => (isNode(x) ? x : null)) : [];
};
const nodes = (n: Node, key: string): readonly Node[] => list(n, key).filter((x): x is Node => x !== null);
const text = (n: Node, key: string): string | null => {
  const f = n.kids[key];
  return typeof f === "string" ? f : null;
};
const flag = (n: Node, key: string): boolean => n.kids[key] === true;
const nameOf = (n: Node | null): string | null => (is(n, "Identifier") || is(n, "JSXIdentifier") ? text(n, "name") : null);
const str = (v: unknown): string => (typeof v === "string" ? v : "");
const num = (v: unknown): number => (typeof v === "number" ? v : 0);

/** Wrappers that only tell the compiler something: the value is their expression's. */
const TS_WRAPPERS = new Set(["TSAsExpression", "TSSatisfiesExpression", "TSNonNullExpression", "TSTypeAssertion", "TSInstantiationExpression", "ParenthesizedExpression"]);
/** Statements and members that exist only for the compiler. */
const TS_ONLY = new Set([
  "TSTypeAliasDeclaration",
  "TSInterfaceDeclaration",
  "TSDeclareFunction",
  "TSIndexSignature",
  "TSAbstractMethodDefinition",
  "TSAbstractPropertyDefinition",
  "TSAbstractAccessorProperty",
]);
/** Fields that hold types, positions or the compiler's flags: none changes what runs. `optional` is kept where it means `?.`. */
const TYPE_KEYS = new Set([
  "typeAnnotation",
  "returnType",
  "typeParameters",
  "typeArguments",
  "superTypeArguments",
  "superTypeParameters",
  "implements",
  "definite",
  "declare",
  "accessibility",
  "override",
  "readonly",
  "abstract",
  "importKind",
  "exportKind",
  "hashbang",
  "closingElement",
  "selfClosing",
  "range",
  "loc",
  "start",
  "end",
  "type",
]);

/** Whether a raw node in a list is there only for the compiler: a type declaration, a `declare`, an `import type` or `export type`, an
 * overload's signature, a `this` parameter. */
function erased(v: unknown): boolean {
  if (!isRecord(v)) return false;
  const t = str(v.type);
  if (TS_ONLY.has(t) || v.declare === true || v.importKind === "type" || v.exportKind === "type") return true;
  if (isRecord(v.value) && str(v.value.type) === "TSEmptyBodyFunctionExpression") return true;
  if (t === "Identifier" && v.name === "this") return true;
  return (t === "ExportNamedDeclaration" || t === "ExportDefaultDeclaration") && isRecord(v.declaration) && erased(v.declaration);
}

/** A literal's kind and value, as fields: a regular expression by its source, a bigint by its digits. */
function literalKids(v: Readonly<Record<string, unknown>>): Readonly<Record<string, Field>> {
  if (isRecord(v.regex)) return { lit: "regexp", value: `/${str(v.regex.pattern)}/${str(v.regex.flags)}` };
  if (typeof v.bigint === "string") return { lit: "bigint", value: v.bigint };
  const x = v.value;
  if (typeof x === "string") return { lit: "string", value: x };
  if (typeof x === "number") return { lit: "number", value: x };
  if (typeof x === "boolean") return { lit: "boolean", value: x };
  return { lit: "null", value: null };
}

/** A tree builder: makes nodes and records each child's parent. */
type Builder = { readonly mk: (type: string, start: number, end: number, kids: Readonly<Record<string, Field>>) => Node; readonly up: (n: Node) => Up | null };

function builder(): Builder {
  const ups = new WeakMap<Node, Up>();
  const adopt = (parent: Node, key: string, f: Field): void => {
    if (isNode(f)) ups.set(f, { parent, key });
    else if (isList(f)) for (const x of f) adopt(parent, key, x);
  };
  return {
    mk: (type, start, end, kids) => {
      const n: Node = { type, start, end, kids };
      for (const [key, f] of Object.entries(kids)) adopt(n, key, f);
      return n;
    },
    up: (n) => ups.get(n) ?? null,
  };
}

/** A JSX child that renders nothing and that the compiler drops: a line break with indentation, or `{}` holding only a comment. */
const silentChild = (f: Field): boolean =>
  isNode(f) &&
  ((is(f, "JSXText") && /^[ \t\r\n]*$/.test(text(f, "value") ?? "") && (text(f, "value") ?? "").includes("\n")) ||
    (is(f, "JSXExpressionContainer") && is(kid(f, "expression"), "JSXEmptyExpression")));

/** The raw tree from oxc, with its types erased, as `Node`s. A JSX element's one child is written as its `children` attribute after the
 * others, which is what the compiler makes of both: `<X a={1}>{c}</X>` and `<X a={1} children={c}/>` are one call. A fragment is an
 * element with the fragment's name. */
function erase(raw: unknown, b: Builder): Field {
  if (isList(raw)) return raw.filter((x) => !erased(x)).map((x) => erase(x, b));
  if (isRecord(raw) && typeof raw.type === "string") return eraseNode(raw, raw.type, b);
  if (typeof raw === "string" || typeof raw === "number" || typeof raw === "boolean") return raw;
  if (typeof raw === "bigint") return String(raw);
  return null;
}

function eraseNode(v: Readonly<Record<string, unknown>>, type: string, b: Builder): Field {
  if (TS_WRAPPERS.has(type)) return erase(v.expression, b);
  const start = num(v.start);
  const end = num(v.end);
  switch (type) {
    case "Literal":
      return b.mk(type, start, end, literalKids(v));
    case "TemplateElement": {
      const value = isRecord(v.value) ? v.value : {};
      return b.mk(type, start, end, { raw: str(value.raw), cooked: typeof value.cooked === "string" ? value.cooked : null, tail: v.tail === true });
    }
    case "JSXText":
      return b.mk(type, start, end, { value: str(v.value) });
    case "JSXElement":
    case "JSXFragment": {
      const opening = isRecord(v.openingElement) ? v.openingElement : {};
      const name = type === "JSXFragment" ? b.mk("JSXFragmentName", start, start, {}) : erase(opening.name, b);
      const attributes = erase(opening.attributes ?? [], b);
      const children = erase(v.children ?? [], b);
      const spoken = isList(children) ? children.filter((c) => !silentChild(c)) : [];
      const only = spoken.length === 1 ? spoken[0] : undefined;
      const moved = isNode(only) && (is(only, "JSXExpressionContainer") || is(only, "JSXElement"));
      const childAttr = (c: Node): Node =>
        b.mk("JSXAttribute", c.start, c.end, {
          name: b.mk("JSXIdentifier", c.start, c.start, { name: "children" }),
          value: is(c, "JSXExpressionContainer") ? c : b.mk("JSXExpressionContainer", c.start, c.end, { expression: c }),
        });
      const attrs = isList(attributes) ? attributes : [];
      return b.mk("JSXElement", start, end, {
        openingElement: b.mk("JSXOpeningElement", num(opening.start), num(opening.end), { name, attributes: moved ? [...attrs, childAttr(only)] : attrs }),
        children: moved ? [] : spoken,
      });
    }
    default: {
      const keep = (key: string): boolean => !TYPE_KEYS.has(key) && (key !== "optional" || type === "MemberExpression" || type === "CallExpression");
      return b.mk(type, start, end, Object.fromEntries(Object.entries(v).flatMap(([key, x]) => (keep(key) ? [[key, erase(x, b)]] : []))));
    }
  }
}

/** A file's text parsed by oxc, its types erased; or why it does not parse. */
function treeOf(path: string, source: string): Tree | string {
  const parsed = parseSync(path, source, { preserveParens: false, sourceType: "module" });
  const first = parsed.errors.at(0);
  if (first !== undefined) return `does not parse: ${first.message}`;
  const b = builder();
  const program: unknown = parsed.program;
  const root = erase(program, b);
  return isNode(root) ? { root, text: source, up: b.up } : "does not parse";
}

const hashes = new WeakMap<Node, string>();
/** A digest of a field's structure, positions aside: two fields are the same code exactly when their digests are equal. */
function hashOf(f: Field | undefined): string {
  if (f === undefined) return "undefined";
  if (isList(f)) return `[${f.map(hashOf).join(",")}]`;
  if (!isNode(f)) return JSON.stringify(f);
  const known = hashes.get(f);
  if (known !== undefined) return known;
  const body = `${f.type}{${Object.entries(f.kids)
    .map(([k, x]) => `${k}:${hashOf(x)}`)
    .join(";")}}`;
  const h = createHash("sha1").update(body).digest("hex");
  hashes.set(f, h);
  return h;
}
const same = (a: Field | undefined, b: Field | undefined): boolean => hashOf(a) === hashOf(b);

// ─── The types at a spot ────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** A class of values a name can hold. `object` stands for any object, function or array; `array` only for an array. */
type ValueClass = "string" | "number" | "bigint" | "boolean" | "symbol" | "null" | "undefined" | "object" | "array";
type Literal = string | number | boolean | bigint;
/** What a name can hold: anything (`all`), or the classes and literal values its type allows. */
type Domain = { readonly all: boolean; readonly classes: ReadonlySet<ValueClass>; readonly literals: readonly Literal[] };

const ALL: Domain = { all: true, classes: new Set(), literals: [] };
const classes = (...cs: readonly ValueClass[]): Domain => ({ all: false, classes: new Set(cs), literals: [] });
const literal = (x: Literal): Domain => ({ all: false, classes: new Set(), literals: [x] });
const union = (ds: readonly Domain[]): Domain =>
  ds.some((d) => d.all) ? ALL : { all: false, classes: new Set(ds.flatMap((d) => [...d.classes])), literals: ds.flatMap((d) => d.literals) };

/** What the code knows about the new version, from the TypeScript checker. */
export type Oracle = {
  /** What the expression at [start, end) of a file can hold there. */
  readonly domainAt: (file: string, start: number, end: number) => Domain;
  /** Whether the expression at [start, end) is an array or a tuple there. */
  readonly isArrayAt: (file: string, start: number, end: number) => boolean;
  /** Whether the name at `start` is the standard library's global of that name. */
  readonly isGlobalAt: (file: string, start: number) => boolean;
  /** Whether the file's project types a read through an index (`a[k]`, a record's member) as possibly undefined. */
  readonly indexChecked: (file: string) => boolean;
  readonly close: () => void;
};

/** How the checker reads a file other than as it is on disk: its text, or null where it does not exist; undefined reads the disk. */
export type Overlay = { readonly readFile: (path: string) => string | null | undefined; readonly fileExists: (path: string) => boolean | undefined };

/** A file opened in the checker: its project, whether the project lets null and undefined into every type, and how it reads a type. */
type Opened = { readonly project: Project; readonly loose: boolean; readonly indexChecked: boolean; readonly domainOf: (t: Type) => Domain };

const LIB_FILE = /\/lib\/lib\.[\w.]+\.d\.ts$/;

/** The TypeScript checker (the native compiler's API), started on first use. With an overlay, files read as the overlay says. */
export function tsOracle(overlay: Overlay | null): Oracle {
  const started = new Map<"api", API>();
  const opened = new Map<string, Opened | null>();
  const api = (): API => {
    const made = started.get("api") ?? new API({ cwd: ROOT, ...(overlay === null ? {} : { fs: { readFile: overlay.readFile, fileExists: overlay.fileExists } }) });
    started.set("api", made);
    return made;
  };
  const open = (file: string): Opened | null => {
    const known = opened.get(file);
    if (known !== undefined) return known;
    const project = api().updateSnapshot({ openFiles: [file] }).getDefaultProjectForFile(file);
    const o = project?.compilerOptions;
    const loose = (o: NonNullable<typeof project>["compilerOptions"]): boolean => o.strictNullChecks === false || (o.strict !== true && o.strictNullChecks !== true);
    const made =
      project === undefined || o === undefined ? null : { project, loose: loose(o), indexChecked: o.noUncheckedIndexedAccess === true, domainOf: typeReader(project.checker) };
    opened.set(file, made);
    return made;
  };
  const typeAt = (file: string, start: number, end: number): { readonly t: Type; readonly o: Opened } | null => {
    if (start < 0 || end < start) return null;
    const o = open(file);
    const sf = o?.project.program.getSourceFile(file);
    if (o === null || sf === undefined) return null;
    const climb = (n: ReturnType<typeof getTokenAtPosition> | undefined): ReturnType<typeof getTokenAtPosition> | null =>
      n === undefined ? null : n.end === end ? n : n.end > end ? null : climb(n.parent);
    const node = climb(getTokenAtPosition(sf, start));
    const t = node === null ? undefined : o.project.checker.getTypeAtLocation(node);
    return t === undefined ? null : { t, o };
  };
  return {
    domainAt: (file, start, end) => {
      const found = typeAt(file, start, end);
      if (found === null) return ALL;
      const d = found.o.domainOf(found.t);
      return found.o.loose ? union([d, classes("null", "undefined")]) : d;
    },
    isArrayAt: (file, start, end) => {
      const found = typeAt(file, start, end);
      if (found === null) return false;
      const d = found.o.domainOf(found.t);
      return !d.all && !found.o.loose && d.literals.length === 0 && [...d.classes].every((c) => c === "array");
    },
    isGlobalAt: (file, start) => {
      const symbol = start < 0 ? undefined : open(file)?.project.checker.getSymbolAtPosition(file, start);
      return symbol !== undefined && symbol.declarations.length > 0 && symbol.declarations.every((d) => LIB_FILE.test(d.path));
    },
    indexChecked: (file) => open(file)?.indexChecked === true,
    close: () => started.get("api")?.close(),
  };
}

const has = (t: Type, f: number): boolean => (t.flags & f) !== 0;

/** How one project's checker reads a type as the values it allows, each type read once. */
function typeReader(c: Checker): (t: Type) => Domain {
  const memo = new Map<number, Domain>();
  const domainOf = (t: Type, depth: number): Domain => {
    const known = memo.get(t.id);
    if (known !== undefined) return known;
    const d = depth > 8 ? ALL : readType(t, c, (x) => domainOf(x, depth + 1));
    memo.set(t.id, d);
    return d;
  };
  return (t) => domainOf(t, 0);
}

/** The values a type allows, as classes and literals, `sub` reading the types inside it. Where the type says too little (a type
 * parameter with no bound, `any`), anything. */
function readType(t: Type, c: Checker, sub: (x: Type) => Domain): Domain {
  if (has(t, TypeFlags.Any | TypeFlags.Unknown | TypeFlags.Never) || t.isErrorType()) return ALL;
  if (t.isUnionType()) return union(t.getTypes().map(sub));
  if (t.isIntersectionType()) {
    // a value of `number & Brand` is a number: the first member that allows primitives alone bounds them all
    const parts = t.getTypes().map(sub);
    return parts.find((p) => !p.all && !p.classes.has("object") && !p.classes.has("array")) ?? union(parts);
  }
  if (t.isStringLiteralType() || t.isNumberLiteralType() || t.isBooleanLiteralType()) return literal(t.value);
  if (t.isBigIntLiteralType()) return typeof t.value === "bigint" ? literal(t.value) : classes("bigint");
  if (has(t, TypeFlags.Undefined | TypeFlags.Void)) return classes("undefined");
  if (has(t, TypeFlags.Null)) return classes("null");
  if (has(t, TypeFlags.String | TypeFlags.TemplateLiteral | TypeFlags.StringMapping)) return classes("string");
  if (has(t, TypeFlags.Number)) return classes("number");
  if (has(t, TypeFlags.BigInt)) return classes("bigint");
  if (has(t, TypeFlags.Boolean)) return union([literal(true), literal(false)]);
  if (has(t, TypeFlags.ESSymbol | TypeFlags.UniqueESSymbol)) return classes("symbol");
  if (has(t, TypeFlags.Enum)) return classes("number", "string");
  if (has(t, TypeFlags.NonPrimitive)) return classes("object");
  if (has(t, TypeFlags.Index)) return classes("string", "number", "symbol");
  if (t.isObjectType()) {
    if (c.isArrayType(t) || c.isTupleType(t)) return classes("array");
    // an object type a primitive also fits (`{}`, `{ length: number }`) holds that primitive too
    const fits: readonly (readonly [ValueClass, Type])[] = [
      ["string", c.getStringType()],
      ["number", c.getNumberType()],
      ["boolean", c.getBooleanType()],
      ["bigint", c.getBigIntType()],
      ["symbol", c.getESSymbolType()],
    ];
    return union([classes("object"), ...fits.filter(([, p]) => c.isTypeAssignableTo(p, t)).map(([k]) => (k === "boolean" ? union([literal(true), literal(false)]) : classes(k)))]);
  }
  const bound = c.getBaseConstraintOfType(t);
  return bound === undefined || bound.id === t.id ? ALL : sub(bound);
}

// ─── Expressions: what may be proven, and their names ───────────────────────────────────────────────────────────────────────────────

/** A name or a member chain read in an expression (`a`, `a.b`, `a?.b["c"]`), by its text with `?.` read as `.`; `keys` from the root.
 * A member at a key read from a name (`map[k]`) is a root of its own, whose object (`guard`) must hold neither null nor undefined, so
 * reading it never throws and its value can be taken as free. */
type Path = {
  readonly text: string;
  readonly start: number;
  readonly end: number;
  readonly root: string;
  readonly keys: readonly string[];
  readonly guard: { readonly start: number; readonly end: number } | null;
  readonly node: Node;
};
/** What an expression is made of: the names it reads (each chain with its prefixes), its constants, the global functions it calls, and
 * the parts it can't look into (`opaque`: a call, a member of a computed value, an operator outside the lists below). */
type Scan = {
  readonly paths: readonly Path[];
  readonly constants: readonly Literal[];
  readonly globals: readonly Node[];
  readonly opaque: readonly Node[];
  /** Each pair of free values an equality compares with each other (`a === b`), which the run makes equal only where both are primitives. */
  readonly compared: readonly (readonly [Node, Node])[];
  /** The fixed text of each template, which a cleanup never changes. */
  readonly quasis: readonly string[];
};

const CONSTANTS = new Set(["undefined", "NaN", "Infinity"]);
const PURE_CALLS = new Set(["String", "Number", "Boolean", "Number.isNaN", "Number.isFinite", "Array.isArray", "Object.is"]);
const EQUALITY = new Set(["===", "!==", "==", "!="]);
const ORDER_OR_SUM = new Set(["<", ">", "<=", ">=", "+", "-"]);
const UNARY = new Set(["!", "-", "+", "typeof"]);
const LOGICAL = new Set(["&&", "||", "??"]);

/** The paths of a name or a member chain, the shortest first; null where the node is not one. */
function chainOf(n: Node): readonly Path[] | null {
  switch (n.type) {
    case "Identifier": {
      const name = nameOf(n) ?? "";
      return CONSTANTS.has(name) ? null : [{ text: name, start: n.start, end: n.end, root: name, keys: [], guard: null, node: n }];
    }
    case "ChainExpression": {
      const inner = kid(n, "expression");
      return inner === null ? null : chainOf(inner);
    }
    case "MemberExpression": {
      const object = kid(n, "object");
      const property = kid(n, "property");
      const above = object === null ? null : chainOf(object);
      const last = above?.at(-1);
      if (above === null || last === undefined || property === null || object === null) return null;
      const key = flag(n, "computed") ? literalKey(property) : nameOf(property);
      if (key === null) {
        const read = flag(n, "computed") ? chainOf(property)?.at(-1) : undefined;
        if (read === undefined) return null;
        const atom = `${last.text}[${read.text}]`;
        return [{ text: atom, start: n.start, end: n.end, root: atom, keys: [], guard: { start: object.start, end: object.end }, node: n }];
      }
      const written = flag(n, "computed") ? `${last.text}[${JSON.stringify(key)}]` : `${last.text}.${key}`;
      return [...above, { text: written, start: n.start, end: n.end, root: last.root, keys: [...last.keys, key], guard: last.guard, node: n }];
    }
    default:
      return null;
  }
}

/** The key of `a[<literal>]`: a string or a number written there; null for anything else. */
function literalKey(n: Node): string | null {
  if (!is(n, "Literal")) return null;
  const v = n.kids.value;
  return typeof v === "string" || typeof v === "number" ? String(v) : null;
}

/** A constant written in the code: a literal other than a regular expression, or `-<number>`. */
function constantOf(n: Node): Literal | null | undefined {
  if (is(n, "UnaryExpression") && text(n, "operator") === "-") {
    const arg = kid(n, "argument");
    const v = arg === null ? undefined : constantOf(arg);
    return typeof v === "number" ? -v : undefined;
  }
  if (is(n, "Identifier")) return nameOf(n) === "NaN" ? Number.NaN : nameOf(n) === "Infinity" ? Number.POSITIVE_INFINITY : undefined;
  if (!is(n, "Literal")) return undefined;
  const v = n.kids.value;
  switch (text(n, "lit")) {
    case "string":
      return typeof v === "string" ? v : undefined;
    case "number":
      return typeof v === "number" ? v : undefined;
    case "boolean":
      return typeof v === "boolean" ? v : undefined;
    case "bigint":
      return typeof v === "string" ? BigInt(v) : undefined;
    case "null":
      return null;
    case null:
    default:
      return undefined;
  }
}

const merge = (scans: readonly Scan[]): Scan => ({
  paths: scans.flatMap((x) => x.paths),
  constants: scans.flatMap((x) => x.constants),
  globals: scans.flatMap((x) => x.globals),
  opaque: scans.flatMap((x) => x.opaque),
  compared: scans.flatMap((x) => x.compared),
  quasis: scans.flatMap((x) => x.quasis),
});
const EMPTY: Scan = { paths: [], constants: [], globals: [], opaque: [], compared: [], quasis: [] };

/** A constant written in the code (`undefined`, `NaN` and `Infinity` among them), or a template with no slot. */
const isConstant = (x: Node): boolean =>
  constantOf(x) !== undefined || (is(x, "Identifier") && CONSTANTS.has(nameOf(x) ?? "")) || (is(x, "TemplateLiteral") && nodes(x, "expressions").length === 0);

/**
 * What a test may take as an operand, so that the classes of values reach both of its outcomes: a constant; a free value (a name, a
 * member chain, or an opaque part), whose classes hold every constant the expressions write and each side of each; a choice between
 * operands (`a ?? ""`, `a || b`, `c ? a : "x"`), whose values are theirs; or `typeof` of one, whose few results the classes all reach.
 * Anything built from several parts (`${a}.json`, `a + ".json"`, `a - 3`, `-a`) is not one: no class of values is built to equal a
 * constant or another free value, so a test on it may never come out the other way. `nodes` holds the free values an operand may be.
 */
type Operand = { readonly role: "constant" | "typeof" } | { readonly role: "free"; readonly nodes: readonly Node[] } | null;

function operandOf(x: Node | null): Operand {
  if (x === null) return null;
  if (isConstant(x)) return { role: "constant" };
  if (chainOf(x) !== null) return { role: "free", nodes: [x] };
  const choice = (parts: readonly (Node | null)[]): Operand => {
    const operands = parts.map(operandOf);
    if (operands.some((o) => o === null || roleOf(o) === "typeof")) return null;
    const frees = operands.flatMap((o) => freeNodes(o));
    return frees.length === 0 ? { role: "constant" } : { role: "free", nodes: frees };
  };
  if (is(x, "LogicalExpression") && LOGICAL.has(text(x, "operator") ?? "")) return choice([kid(x, "left"), kid(x, "right")]);
  if (is(x, "ConditionalExpression")) return choice([kid(x, "consequent"), kid(x, "alternate")]);
  if (is(x, "UnaryExpression") && text(x, "operator") === "typeof") {
    const arg = operandOf(kid(x, "argument"));
    return arg === null ? null : { role: "typeof" };
  }
  const inner = scan(x);
  return inner.paths.length === 0 && inner.opaque.length === 1 && inner.opaque[0] === x ? { role: "free", nodes: [x] } : null;
}

/** The free values an operand may be. */
function freeNodes(o: Operand): readonly Node[] {
  if (o === null) return [];
  switch (o.role) {
    case "free":
      return o.nodes;
    case "constant":
    case "typeof":
      return [];
    default:
      return [];
  }
}

/** The free values two operands compare with each other: each free value one may be against each the other may be. */
const freePair = (a: Operand, b: Operand): readonly (readonly [Node, Node])[] => freeNodes(a).flatMap((x) => freeNodes(b).map((y) => [x, y] as const));

const roleOf = (o: Operand): string => (o === null ? "built" : o.role);

/** What an expression is made of: names, member chains, constants, the operators in UNARY, EQUALITY, ORDER_OR_SUM and LOGICAL, `?:`, a
 * template, and the calls in PURE_CALLS; anything else is an opaque part, a value the tool does not look into. Every test inside the
 * expression has operands the classes of values can make come out both ways (`Operand`): an equality compares constants and free
 * values, an order or a sum (`<`, `+`) a free value with a constant, a sign (`-a`) and a conversion (`Number(a)`) a free value; any
 * other is an opaque part as a whole, which then must be the very same on both sides. */
function scan(n: Node): Scan {
  const all = (xs: readonly (Node | null)[]): Scan => merge(xs.map((x) => (x === null ? EMPTY : scan(x))));
  const opaque: Scan = { ...EMPTY, opaque: [n] };
  const simple = (o: Operand): boolean => roleOf(o) === "free" || roleOf(o) === "constant";
  switch (n.type) {
    case "Identifier":
    case "MemberExpression":
    case "ChainExpression": {
      if (is(n, "Identifier") && CONSTANTS.has(nameOf(n) ?? "")) return { ...EMPTY, constants: [constantOf(n) ?? 0] };
      const paths = chainOf(n);
      return paths === null ? opaque : { ...EMPTY, paths };
    }
    case "Literal": {
      const v = constantOf(n);
      return v === undefined ? opaque : { ...EMPTY, constants: v === null ? [] : [v] };
    }
    case "CallExpression": {
      const callee = kid(n, "callee");
      const written = callee === null ? null : (chainOf(callee)?.at(-1)?.text ?? null);
      const args = list(n, "arguments");
      if (flag(n, "optional") || callee === null || written === null || !PURE_CALLS.has(written) || args.some((a) => is(a, "SpreadElement"))) return opaque;
      const operands = args.map(operandOf);
      const compares = written === "Object.is";
      if (compares ? args.length !== 2 || operands.some((o) => o === null) : !operands.every(simple)) return opaque;
      const inner = all(args);
      const root = is(callee, "Identifier") ? callee : kid(callee, "object");
      const pair = compares ? freePair(operands[0] ?? null, operands[1] ?? null) : [];
      return { ...inner, globals: root === null ? inner.globals : [...inner.globals, root], compared: [...inner.compared, ...pair] };
    }
    case "UnaryExpression": {
      const op = text(n, "operator") ?? "";
      if (!UNARY.has(op)) return opaque;
      const c = constantOf(n);
      if (c !== undefined && c !== null) return { ...EMPTY, constants: [c] };
      return (op === "-" || op === "+") && roleOf(operandOf(kid(n, "argument"))) !== "free" ? opaque : all([kid(n, "argument")]);
    }
    case "BinaryExpression": {
      const op = text(n, "operator") ?? "";
      const left = kid(n, "left");
      const right = kid(n, "right");
      const a = operandOf(left);
      const b = operandOf(right);
      if (EQUALITY.has(op)) {
        if (a === null || b === null) return opaque;
        const inner = all([left, right]);
        return { ...inner, compared: [...inner.compared, ...freePair(a, b)] };
      }
      const oneEach = (roleOf(a) === "constant" && simple(b)) || (simple(a) && roleOf(b) === "constant");
      return ORDER_OR_SUM.has(op) && oneEach ? all([left, right]) : opaque;
    }
    case "LogicalExpression":
      return LOGICAL.has(text(n, "operator") ?? "") ? all([kid(n, "left"), kid(n, "right")]) : opaque;
    case "ConditionalExpression":
      return all([kid(n, "test"), kid(n, "consequent"), kid(n, "alternate")]);
    case "TemplateLiteral": {
      const quasis = nodes(n, "quasis").map((q) => text(q, "cooked") ?? "");
      const inner = all(list(n, "expressions"));
      return { ...inner, constants: [...inner.constants, ...quasis], quasis: [...inner.quasis, ...nodes(n, "quasis").map((q) => text(q, "raw") ?? "")] };
    }
    default:
      return opaque;
  }
}

/** The expression as JavaScript, each root name renamed by `names` and each opaque part by `parts` (by its digest), with brackets around
 * every operation. */
function js(n: Node, names: ReadonlyMap<string, string>, parts: ReadonlyMap<string, string>): string {
  const go = (x: Node | null): string => (x === null ? "undefined" : js(x, names, parts));
  const part = parts.get(hashOf(n));
  if (part !== undefined) return part;
  switch (n.type) {
    case "Identifier": {
      const name = nameOf(n) ?? "";
      return names.get(name) ?? name;
    }
    case "Literal": {
      const v = n.kids.value;
      return text(n, "lit") === "bigint" ? `${str(v)}n` : JSON.stringify(v);
    }
    case "MemberExpression": {
      const atom = chainOf(n);
      const only = atom !== null && atom.length === 1 ? atom.at(0) : undefined;
      const param = only === undefined ? undefined : names.get(only.root);
      if (param !== undefined) return param;
      const property = kid(n, "property");
      const dot = flag(n, "optional") ? "?." : ".";
      const key = property === null ? "" : flag(n, "computed") ? `${flag(n, "optional") ? "?." : ""}[${go(property)}]` : `${dot}${nameOf(property) ?? ""}`;
      return `${go(kid(n, "object"))}${key}`;
    }
    case "ChainExpression":
      return `(${go(kid(n, "expression"))})`;
    case "CallExpression":
      return `${go(kid(n, "callee"))}(${list(n, "arguments").map(go).join(", ")})`;
    case "UnaryExpression":
      return `(${text(n, "operator") ?? ""} ${go(kid(n, "argument"))})`;
    case "BinaryExpression":
    case "LogicalExpression":
      return `(${go(kid(n, "left"))} ${text(n, "operator") ?? ""} ${go(kid(n, "right"))})`;
    case "ConditionalExpression":
      return `(${go(kid(n, "test"))} ? ${go(kid(n, "consequent"))} : ${go(kid(n, "alternate"))})`;
    case "TemplateLiteral": {
      const quasis = nodes(n, "quasis");
      const exprs = list(n, "expressions");
      return `\`${quasis.map((q, i) => `${text(q, "raw") ?? ""}${i < exprs.length ? `\${${go(exprs[i] ?? null)}}` : ""}`).join("")}\``;
    }
    default:
      return "undefined";
  }
}

// ─── Where a value goes: what the code around an expression reads of it ─────────────────────────────────────────────────────────────

/**
 * What the code around an expression reads of its value, which is what the old and the new value must agree on:
 * - bool: only its truthiness (a condition, the operand of `!`, a side of `&&` or `||` that is itself read as a condition);
 * - text: only its text (a template's slot);
 * - render: only what React renders of it, a child of a tag or a fragment (null, undefined, true and false all render nothing);
 * - none: nothing (an expression statement);
 * - same: the value itself, by `Object.is`;
 * - and, or, nullish: the left side of `&&`, `||` or `??`, whose truthiness or nullishness must agree, and whose own value, where it
 *   becomes the result, is read as `then`.
 */
type Reading = { readonly reads: "bool" | "text" | "render" | "none" | "same" } | { readonly reads: "and" | "or" | "nullish"; readonly then: Reading };
/** Where a node sits: in an expression's place, read as `reading`; a part of a bigger expression (`lift`); the callee of a call, whose
 * `this` the change might move (`call`); or a place written to (`write`). */
type Place = { readonly place: "read"; readonly reading: Reading } | { readonly place: "lift" | "call" | "write" };

const READ_SAME: Place = { place: "read", reading: { reads: "same" } };
const read = (reading: Reading): Place => ({ place: "read", reading });
const BOOL: Reading = { reads: "bool" };

/** A JSX element's tag is the page's own (`div`), whose children React only renders; a component reads its `children` as a value. */
function rendersChildren(element: Node): boolean {
  const name = kid(kid(element, "openingElement") ?? element, "name");
  if (is(name, "JSXFragmentName")) return true;
  const written = nameOf(name);
  return written !== null && /^[a-z]/.test(written);
}

const PREDICATES = new Set(["some", "every", "filter", "find", "findIndex", "findLast", "findLastIndex"]);

/** Whether a function is the first argument of an array's `some`, `every`, `filter` or `find…`, which read only the truthiness of what it
 * returns. `isArray` says whether an expression is an array where it stands. */
function isPredicate(fn: Node, t: Tree, isArray: (x: Node) => boolean): boolean {
  const up = t.up(fn);
  if (up === null || up.key !== "arguments" || !is(up.parent, "CallExpression") || list(up.parent, "arguments").at(0) !== fn) return false;
  const callee = kid(up.parent, "callee");
  const object = callee === null ? null : kid(callee, "object");
  return is(callee, "MemberExpression") && !flag(callee, "computed") && PREDICATES.has(nameOf(kid(callee, "property")) ?? "") && object !== null && isArray(object);
}

const FUNCTIONS = new Set(["ArrowFunctionExpression", "FunctionExpression", "FunctionDeclaration"]);

/** The function a node is in, or null at the top of the file. */
function functionAround(n: Node, t: Tree): Node | null {
  const up = t.up(n);
  if (up === null) return null;
  return FUNCTIONS.has(up.parent.type) ? up.parent : functionAround(up.parent, t);
}

/** How the code around a node reads its value. */
function placeOf(n: Node, t: Tree, isArray: (x: Node) => boolean): Place {
  const up = t.up(n);
  if (up === null) return { place: "lift" };
  const { parent: p, key } = up;
  const inherited = (): Reading => {
    const outer = placeOf(p, t, isArray);
    return outer.place === "read" ? outer.reading : { reads: "same" };
  };
  switch (p.type) {
    case "IfStatement":
    case "WhileStatement":
    case "DoWhileStatement":
      return key === "test" ? read(BOOL) : { place: "lift" };
    case "ForStatement":
      return key === "test" ? read(BOOL) : key === "update" || key === "init" ? read({ reads: "none" }) : { place: "lift" };
    case "ConditionalExpression":
      return key === "test" ? read(BOOL) : read(inherited());
    case "UnaryExpression": {
      switch (text(p, "operator")) {
        case "!":
          return read(BOOL);
        case "delete":
          return { place: "write" };
        case "void":
          return read({ reads: "none" });
        case null:
        default:
          return READ_SAME;
      }
    }
    case "LogicalExpression": {
      const outer = inherited();
      const op = text(p, "operator");
      // the left of `??` decides by nullishness, whatever reads the result; the left of `&&` or `||` read as a condition, by truthiness
      if (key === "right" || (outer.reads === "bool" && op !== "??")) return read(outer);
      switch (op) {
        case "&&":
          return read({ reads: "and", then: outer });
        case "||":
          return read({ reads: "or", then: outer });
        case null:
        default:
          return read({ reads: "nullish", then: outer });
      }
    }
    case "ChainExpression":
      return read(inherited());
    case "SequenceExpression": {
      const last = nodes(p, "expressions").at(-1);
      return last === n ? read(inherited()) : read({ reads: "none" });
    }
    case "TemplateLiteral":
      if (key !== "expressions") return { place: "lift" };
      return is(t.up(p)?.parent ?? null, "TaggedTemplateExpression") ? READ_SAME : read({ reads: "text" });
    case "JSXExpressionContainer": {
      const holder = t.up(p);
      if (holder === null) return READ_SAME;
      if (is(holder.parent, "JSXElement")) return rendersChildren(holder.parent) ? read({ reads: "render" }) : READ_SAME;
      if (is(holder.parent, "JSXAttribute")) {
        const element = t.up(t.up(holder.parent)?.parent ?? holder.parent)?.parent ?? null;
        const isChildren = nameOf(kid(holder.parent, "name")) === "children";
        return isChildren && element !== null && rendersChildren(element) ? read({ reads: "render" }) : READ_SAME;
      }
      return READ_SAME;
    }
    case "ExpressionStatement":
      return read({ reads: "none" });
    case "CallExpression":
    case "NewExpression":
      return key === "callee" ? { place: "call" } : READ_SAME;
    case "TaggedTemplateExpression":
      return key === "tag" ? { place: "call" } : { place: "lift" };
    case "MemberExpression": {
      if (key === "property" && !flag(p, "computed")) return { place: "lift" };
      const holder = t.up(p);
      return holder !== null && holder.key === "callee" && key === "object" ? { place: "call" } : READ_SAME;
    }
    case "AssignmentExpression":
    case "AssignmentPattern":
    case "ForInStatement":
    case "ForOfStatement":
      return key === "right" ? READ_SAME : { place: "write" };
    case "UpdateExpression":
      return { place: "write" };
    case "VariableDeclarator":
      return key === "init" ? READ_SAME : { place: "lift" };
    case "Property": {
      if (!is(t.up(p)?.parent ?? null, "ObjectExpression")) return { place: "write" };
      return key === "value" || flag(p, "computed") ? READ_SAME : { place: "lift" };
    }
    case "ArrowFunctionExpression":
      if (key !== "body" || is(n, "BlockStatement")) return { place: "lift" };
      return isPredicate(p, t, isArray) ? read(BOOL) : READ_SAME;
    case "ReturnStatement": {
      const fn = functionAround(p, t);
      return fn !== null && isPredicate(fn, t, isArray) ? read(BOOL) : READ_SAME;
    }
    case "ArrayExpression":
    case "SpreadElement":
    case "ThrowStatement":
    case "AwaitExpression":
    case "YieldExpression":
    case "BinaryExpression":
    case "SwitchStatement":
    case "SwitchCase":
    case "ExportDefaultDeclaration":
    case "JSXSpreadAttribute":
    case "PropertyDefinition":
    case "ImportExpression":
      return READ_SAME;
    default:
      return { place: "lift" };
  }
}

/** A `Reading` as data the harness reads. */
type Encoded = readonly [string] | readonly [string, Encoded];
function encode(r: Reading): Encoded {
  switch (r.reads) {
    case "and":
    case "or":
    case "nullish":
      return [r.reads, encode(r.then)];
    case "bool":
    case "text":
    case "render":
    case "none":
    case "same":
      return [r.reads];
  }
}
function describeReading(r: Reading): string {
  switch (r.reads) {
    case "and":
    case "or":
    case "nullish":
      return `${r.reads}-left, then ${describeReading(r.then)}`;
    case "bool":
    case "text":
    case "render":
    case "none":
    case "same":
      return r.reads;
  }
}

// ─── Running both versions on every class of value ──────────────────────────────────────────────────────────────────────────────────

/** The values a name of each class is tried with: each side of every boundary the expressions draw with their constants. */
type Pools = { readonly strings: readonly string[]; readonly numbers: readonly number[]; readonly lengths: readonly number[]; readonly bigints: readonly bigint[] };

function poolsOf(constants: readonly Literal[]): Pools {
  const strings = constants.filter((c): c is string => typeof c === "string");
  const numbers = constants.filter((c): c is number => typeof c === "number");
  const fromStrings = strings.map((s) => (s.trim() === "" ? Number.NaN : Number(s))).filter((x) => Number.isFinite(x));
  // a constant and its negative: `a + 3` is 0 at -3, `a - 3` at 3
  const finite = [...numbers, ...fromStrings].filter((x) => Number.isFinite(x));
  const marks = [...new Set([0, 1, -1, ...finite, ...finite.map((x) => -x)])].toSorted((a, b) => a - b);
  const between = marks.slice(1).map((x, i) => ((marks[i] ?? x) + x) / 2);
  const near = marks.flatMap((x) => [x - 1, x, x + 1]);
  const numberPool = [...new Set([0, 1, -1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, ...near, ...between])];
  const stringPool = [...new Set(["", "a", "0", "1", "-1", " ", "NaN", "Infinity", ...strings, ...strings.map((s) => `${s}a`), ...numberPool.map(String)])];
  const bigints = [...new Set([0n, 1n, -1n, ...constants.filter((c): c is bigint => typeof c === "bigint")])];
  return {
    strings: stringPool,
    numbers: [-0, ...numberPool],
    lengths: [...new Set([0, 1, 2, ...near.filter((x) => Number.isInteger(x) && x >= 0)])],
    bigints,
  };
}

/** A name's values as a tree: each member read of it (`a.b`) is a child, whose values an object of `a` holds. */
type ValueTree = { readonly domain: Domain; readonly members: ReadonlyMap<string, ValueTree> };
type ObjectKind = "plain" | "exotic" | "function" | "array";

const objectKinds = (d: Domain): readonly ObjectKind[] =>
  d.all || d.classes.has("object") ? ["plain", "exotic", "function", "array"] : d.classes.has("array") ? ["array"] : [];

const primitives = (d: Domain, p: Pools): readonly unknown[] => {
  const of = (c: ValueClass): readonly unknown[] => {
    switch (c) {
      case "string":
        return p.strings;
      case "number":
        return p.numbers;
      case "bigint":
        return p.bigints;
      case "boolean":
        return [true, false];
      case "symbol":
        return [Symbol("a symbol")];
      case "null":
        return [null];
      case "undefined":
        return [undefined];
      case "object":
      case "array":
        return [];
      default:
        return [];
    }
  };
  const cs: readonly ValueClass[] = d.all ? ["string", "number", "bigint", "boolean", "symbol", "null", "undefined"] : [...d.classes];
  return [...new Set([...cs.flatMap(of), ...d.literals])];
};

/** How many values a tree stands for, without making them. */
function countOf(v: ValueTree, p: Pools, asLength: boolean): number {
  if (asLength) return p.lengths.length;
  return objectKinds(v.domain).reduce((n, like) => n + [...v.members].reduce((m, [key, child]) => m * countOf(child, p, like === "array" && key === "length"), 1), primitives(v.domain, p).length);
}

/** Every combination of a list of value lists, the first varying slowest. */
const product = (lists: readonly (readonly unknown[])[]): readonly (readonly unknown[])[] =>
  lists.reduce<readonly (readonly unknown[])[]>((acc, xs) => acc.flatMap((head) => xs.map((x) => [...head, x])), [[]]);

/** An object of one kind holding the given members: a plain object, one whose conversion to a primitive differs by hint (as a Date's does),
 * a function and an array (its length first, so the other members stay). */
function objectOf(kind: ObjectKind, members: readonly (readonly [string, unknown])[]): unknown {
  const put = (target: object): object => {
    for (const [key, value] of members) Object.defineProperty(target, key, { value, enumerable: true, configurable: true, writable: true });
    return target;
  };
  switch (kind) {
    case "plain":
      return put({});
    case "exotic":
      return put({ [Symbol.toPrimitive]: (hint: string): string | number => (hint === "number" ? 42 : hint === "string" ? "s" : "d") });
    case "function":
      return put(() => undefined);
    case "array": {
      // the length set first and on its own: an array's length can't be redefined as a plain property
      const length = members.find(([key]) => key === "length")?.[1];
      const array = Object.assign([], { length: typeof length === "number" ? length : 0 });
      for (const [key, value] of members) if (key !== "length") Object.defineProperty(array, key, { value, enumerable: true, configurable: true, writable: true });
      return array;
    }
    default:
      return put({});
  }
}

function valuesOf(v: ValueTree, p: Pools, asLength: boolean): readonly unknown[] {
  if (asLength) return p.lengths;
  const keys = [...v.members.keys()];
  const objects = objectKinds(v.domain).flatMap((like) =>
    product([...v.members].map(([key, child]) => valuesOf(child, p, like === "array" && key === "length"))).map((vals) =>
      objectOf(
        like,
        keys.map((key, i) => [key, vals[i]]),
      ),
    ),
  );
  return [...primitives(v.domain, p), ...objects];
}

/** A value as a reader would write it, members and all. */
function show(v: unknown): string {
  switch (typeof v) {
    case "string":
      return JSON.stringify(v);
    case "number":
      return Object.is(v, -0) ? "-0" : String(v);
    case "bigint":
      return `${String(v)}n`;
    case "symbol":
      return "a symbol";
    case "undefined":
      return "undefined";
    case "boolean":
      return String(v);
    case "function":
    case "object": {
      if (v === null) return "null";
      const kind = typeof v === "function" ? "a function" : Array.isArray(v) ? "an array" : Object.hasOwn(v, Symbol.toPrimitive) ? "an object that converts by hint" : "an object";
      const members = Object.entries(v).map(([k, x]) => `${k}: ${show(x)}`);
      return members.length === 0 ? kind : `${kind} {${members.join(", ")}}`;
    }
    default:
      return "a value";
  }
}

/** The harness run in a fresh `node:vm` context: both versions on every combination, each result read as `reading` reads it, and both
 * must throw the same error where one throws. It returns the first combination where they differ, with both results, or null. */
function harness(oldJs: string, newJs: string, params: readonly string[], reading: Reading): string {
  return `"use strict";
(() => {
  const run = (f, args) => { try { return { t: false, v: f(...args) }; } catch (e) { return { t: true, v: String(e && e.name) + ": " + String(e && e.message) }; } };
  const asText = (v) => { try { return "=" + \`\${v}\`; } catch (e) { return "throws"; } };
  const nothing = (v) => v === null || v === undefined || v === true || v === false;
  const agree = (c, a, b) => {
    switch (c[0]) {
      case "bool": return !a === !b;
      case "text": return asText(a) === asText(b);
      case "render": return Object.is(a, b) || (nothing(a) && nothing(b));
      case "none": return true;
      case "same": return Object.is(a, b);
      case "and": return !a === !b && (!!a || agree(c[1], a, b));
      case "or": return !a === !b && (!a || agree(c[1], a, b));
      case "nullish": return (a == null) === (b == null) && (a == null || agree(c[1], a, b));
    }
    return false;
  };
  const before = (${params.join(", ")}) => ${oldJs};
  const after = (${params.join(", ")}) => ${newJs};
  const reading = ${JSON.stringify(encode(reading))};
  for (let i = 0; i < cases.length; i += 1) {
    const a = run(before, cases[i]);
    const b = run(after, cases[i]);
    const fine = a.t || b.t ? a.t === b.t && a.v === b.v : agree(reading, a.v, b.v);
    if (!fine) return [i, a.t, a.v, b.t, b.v];
  }
  return null;
})();`;
}

/** A combination's result as words: what was returned, or what was thrown. */
const outcome = (threw: unknown, v: unknown): string => (threw === true ? `throws ${str(v)}` : show(v));

/** One version of an expression for the run: its tree, what it is made of, the opaque part it holds, and its checker. */
type Side = { readonly node: Node; readonly scanned: Scan; readonly part: Node | null; readonly tree: Tree; readonly oracle: Oracle };

/** Whether two expressions agree on every combination of their names' values, as `reading` reads them: null where they do, or the first
 * combination where they don't. A name's values are those its type allows at every place either version reads it, all together: a
 * place narrowed by a test before it (the branch of a `?:`, the right of `&&`) holds fewer, and a value one place can meet is tried
 * everywhere. A name holds one value through a whole run, since reading it changes nothing. */
function sameOnAll(old: Side, neu: Side, file: string, reading: Reading): string | null {
  // a member read where the project lets an index read pass as always there may be undefined all the same
  const at = (side: Side, p: Path): Domain => {
    const d = side.oracle.domainAt(file, p.start, p.end);
    return p.keys.length > 0 || p.guard !== null ? (side.oracle.indexChecked(file) ? d : union([d, classes("undefined")])) : d;
  };
  const domainOf = (text: string): Domain =>
    union([...old.scanned.paths.filter((p) => p.text === text).map((p) => at(old, p)), ...neu.scanned.paths.filter((p) => p.text === text).map((p) => at(neu, p))]);
  const reads = [...new Map(neu.scanned.paths.map((p) => [p.text, p])).values()];
  const tree = (root: string, keys: readonly string[]): ValueTree => {
    const here = reads.find((p) => p.root === root && p.keys.length === keys.length && p.keys.every((k, i) => k === keys[i]));
    const childKeys = [...new Set(reads.filter((p) => p.root === root && p.keys.length === keys.length + 1 && keys.every((k, i) => p.keys[i] === k)).map((p) => p.keys.at(-1) ?? ""))];
    return { domain: here === undefined ? ALL : domainOf(here.text), members: new Map(childKeys.map((k) => [k, tree(root, [...keys, k])])) };
  };
  const named = [...new Set(reads.map((p) => p.root))];
  const partTrees: readonly ValueTree[] =
    old.part === null || neu.part === null
      ? []
      : [{ domain: union([old.oracle.domainAt(file, old.part.start, old.part.end), neu.oracle.domainAt(file, neu.part.start, neu.part.end)]), members: new Map<string, ValueTree>() }];
  const roots = neu.part === null ? named : [...named, excerpt(neu.tree, neu.part)];
  const trees = [...named.map((r) => tree(r, [])), ...partTrees];
  const constants = [...old.scanned.constants, ...neu.scanned.constants];
  const pools = poolsOf([...constants, ...trees.flatMap(function literalsOf(v: ValueTree): readonly Literal[] { return [...v.domain.literals, ...[...v.members.values()].flatMap(literalsOf)]; })]);
  const count = trees.reduce((n, v) => n * countOf(v, pools, false), 1);
  if (count > CASE_CAP) return `too many cases to try (${String(count)} over ${String(CASE_CAP)})`;
  const cases = product(trees.map((v) => valuesOf(v, pools, false)));
  const names = new Map(named.map((r, i) => [r, `v${String(i)}`]));
  const parts = new Map(neu.part === null ? [] : [[hashOf(neu.part), "p0"]]);
  const params = [...names.values(), ...parts.values()];
  const result: unknown = runInNewContext(harness(js(old.node, names, parts), js(neu.node, names, parts), params, reading), { cases });
  if (!isList(result)) return null;
  const [index, oldThrew, oldValue, newThrew, newValue] = result;
  const values = cases[num(index)] ?? [];
  const where = roots.map((r, i) => `${r} = ${show(values[i])}`).join(", ");
  return `differs when ${where === "" ? "nothing varies" : where}: before ${outcome(oldThrew, oldValue)}, after ${outcome(newThrew, newValue)} (read as ${describeReading(reading)})`;
}

// ─── The intended changes ───────────────────────────────────────────────────────────────────────────────────────────────────────────

type Verdict = { readonly class: SpotClass; readonly why: string };
/** A file being compared: its path, where the checkers read it, both versions' trees, and a checker for each version. */
type FileCtx = { readonly path: string; readonly abs: string; readonly before: Tree; readonly after: Tree; readonly oracle: Oracle; readonly oracleBefore: Oracle };

const PANIC_FILES = new Set(["packages/schema/src/panic.ts", "packages/schema/src/index.ts", "packages/schema/src/panic", "packages/schema/src/index"]);

/** Whether an import's source is the panic module, or the schema package that re-exports it, from this file. */
function isPanicSource(source: string, path: string): boolean {
  if (source === "@finance-tool/schema") return true;
  return source.startsWith(".") && PANIC_FILES.has(posix.normalize(posix.join(posix.dirname(path), source)));
}

/** The helper an added import may bring, and the class it belongs with: `defined` from the panic module, `Fragment` from React. */
function allowedSpecifier(spec: Node, source: string, path: string): Verdict | null {
  if (!is(spec, "ImportSpecifier")) return null;
  const imported = nameOf(kid(spec, "imported"));
  if (imported !== nameOf(kid(spec, "local"))) return null;
  if (imported === "defined" && isPanicSource(source, path)) return { class: "named stop", why: "imports defined from the panic module" };
  if (imported === "Fragment" && source === "react") return { class: "key added", why: "imports Fragment from React" };
  return null;
}

/** An import declaration added whole, which brings only allowed helpers. */
function addedImport(n: Node, path: string): Verdict | null {
  if (!is(n, "ImportDeclaration")) return null;
  const source = text(kid(n, "source") ?? n, "value") ?? "";
  const verdicts = nodes(n, "specifiers").map((s) => allowedSpecifier(s, source, path));
  const first = verdicts.at(0);
  return first !== undefined && first !== null && verdicts.every((v) => v !== null && v.class === first.class) ? first : null;
}

const KEY_INDEX_AT: Readonly<Record<string, number>> = { map: 1, flatMap: 1, filter: 1, forEach: 1, some: 1, every: 1, find: 1, findIndex: 1, findLast: 1, findLastIndex: 1, reduce: 2, reduceRight: 2, from: 1 };

/** The names of the index parameters of the list callbacks around a node (`items.map((item, i) => …)` gives `i`). */
function indexNames(n: Node, t: Tree): readonly string[] {
  const up = t.up(n);
  if (up === null) return [];
  const outer = indexNames(up.parent, t);
  if (!(is(n, "ArrowFunctionExpression") || is(n, "FunctionExpression")) || up.key !== "arguments" || !is(up.parent, "CallExpression")) return outer;
  const callee = kid(up.parent, "callee");
  const method = callee !== null && is(callee, "MemberExpression") ? nameOf(kid(callee, "property")) : null;
  const at = method !== null && Object.hasOwn(KEY_INDEX_AT, method) ? KEY_INDEX_AT[method] : undefined;
  const param = at === undefined ? undefined : nodes(n, "params")[at];
  const name = param === undefined ? null : nameOf(param);
  return name === null ? outer : [...outer, name];
}

/** Every name a node reads, member names aside. */
function namesRead(n: Node): readonly string[] {
  if (is(n, "Identifier")) return [nameOf(n) ?? ""];
  return Object.entries(n.kids).flatMap(([key, f]) => {
    if (is(n, "MemberExpression") && key === "property" && !flag(n, "computed")) return [];
    const xs: readonly Field[] = isFields(f) ? f : [f];
    return xs.filter(isNode).flatMap(namesRead);
  });
}

/** A JSX element that gained one `key` and nothing else; a fragment may become `<Fragment key>`. */
function keyAdded(o: Node, n: Node, f: FileCtx): Verdict | null {
  if (!is(o, "JSXOpeningElement") || !is(n, "JSXOpeningElement")) return null;
  const isKey = (a: Node): boolean => is(a, "JSXAttribute") && nameOf(kid(a, "name")) === "key";
  const keys = nodes(n, "attributes").filter(isKey);
  const key = keys.at(0);
  if (keys.length !== 1 || key === undefined || nodes(o, "attributes").some(isKey)) return null;
  if (!same(nodes(o, "attributes"), nodes(n, "attributes").filter((a) => a !== key))) return null;
  const oldName = kid(o, "name");
  const newName = kid(n, "name");
  const fragment =
    is(oldName, "JSXFragmentName") &&
    (nameOf(newName) === "Fragment" || (is(newName, "JSXMemberExpression") && nameOf(kid(newName, "object")) === "React" && nameOf(kid(newName, "property")) === "Fragment"));
  if (!same(oldName, newName) && !fragment) return null;
  const value = kid(key, "value");
  const expression = value === null ? null : is(value, "JSXExpressionContainer") ? kid(value, "expression") : value;
  const element = f.after.up(n)?.parent ?? n;
  const indexes = indexNames(element, f.after);
  const usesIndex = expression !== null && namesRead(expression).some((name) => indexes.includes(name));
  if (usesIndex) return { class: "unproven", why: "the key is the list's index: a key is the item's own id" };
  return { class: "key added", why: fragment ? "a fragment became <Fragment key>" : "one key added" };
}

/** `E` became `defined(E, "<why>")`. */
function namedStop(o: Node, n: Node): Verdict | null {
  if (!is(n, "CallExpression") || flag(n, "optional") || nameOf(kid(n, "callee")) !== "defined") return null;
  const args = list(n, "arguments");
  const value = args.at(0);
  const why = args.at(1);
  if (args.length !== 2 || value === undefined || value === null || why === undefined || why === null) return null;
  if (!is(why, "Literal") || text(why, "lit") !== "string" || !same(value, o)) return null;
  return { class: "named stop", why: `defined(…, ${JSON.stringify(why.kids.value)})` };
}

const COPYING = new Set(["map", "filter", "slice", "concat", "flatMap", "toSorted", "toReversed", "toSpliced", "with"]);

/** Whether an expression makes a new array that nothing else holds: an array literal, `Object.keys/values/entries`, `Array.from/of`, or
 * a copying method of an array. Not `new Array(n)` or `[a, , b]`, whose holes `sort` keeps and `toSorted` fills with undefined. The
 * copying methods keep the holes of an array that has them, which no array the code builds from data or literals does. */
function fresh(r: Node, f: FileCtx): boolean {
  switch (r.type) {
    case "ArrayExpression":
      return list(r, "elements").every((e) => e !== null);
    case "CallExpression": {
      const callee = kid(r, "callee");
      if (flag(r, "optional") || callee === null || !is(callee, "MemberExpression") || flag(callee, "computed") || flag(callee, "optional")) return false;
      const object = kid(callee, "object");
      const method = nameOf(kid(callee, "property")) ?? "";
      if (object === null) return false;
      const global = nameOf(object);
      if ((global === "Object" && ["keys", "values", "entries"].includes(method)) || (global === "Array" && ["from", "of"].includes(method))) return f.oracle.isGlobalAt(f.abs, object.start);
      return COPYING.has(method) && (fresh(object, f) || f.oracle.isArrayAt(f.abs, object.start, object.end));
    }
    default:
      return false;
  }
}

/** An intended change, and the parts inside it that may differ too and are compared on their own. */
type Match = { readonly verdict: Verdict; readonly inner: readonly (readonly [Node, Node])[] };

/** `R.sort(f)` became `R.toSorted(f)` or `[...R].sort(f)`. `R` and `f` may hold other changes, compared on their own, as long as `R` is
 * the same call or literal; `R` as the new version writes it must make a new array right there. */
function copyingSort(o: Node, n: Node, f: FileCtx): Match | null {
  const parts = (call: Node): { readonly object: Node; readonly method: string } | null => {
    const callee = kid(call, "callee");
    const object = callee === null ? null : kid(callee, "object");
    if (!is(call, "CallExpression") || flag(call, "optional") || callee === null || !is(callee, "MemberExpression") || flag(callee, "computed") || flag(callee, "optional") || object === null) return null;
    return { object, method: nameOf(kid(callee, "property")) ?? "" };
  };
  const before = parts(o);
  const after = parts(n);
  const argsOld = list(o, "arguments");
  const argsNew = list(n, "arguments");
  if (before === null || after === null || before.method !== "sort" || argsOld.length !== argsNew.length) return null;
  const spread = is(after.object, "ArrayExpression") ? list(after.object, "elements") : [];
  const only = spread.length === 1 ? spread.at(0) : null;
  const copied = after.method === "toSorted" ? after.object : after.method === "sort" && only !== null && only !== undefined && is(only, "SpreadElement") ? kid(only, "argument") : null;
  if (copied === null) return null;
  const method = (x: Node): string | null => {
    const callee = kid(x, "callee");
    return is(x, "CallExpression") && callee !== null ? nameOf(kid(callee, "property")) : null;
  };
  const sameShape = same(copied, before.object) || (is(copied, "CallExpression") && is(before.object, "CallExpression") && method(copied) !== null && method(copied) === method(before.object));
  if (!sameShape) return null;
  const inner = [[before.object, copied] as const, ...argsOld.flatMap((a, i) => {
    const b = argsNew.at(i);
    return a !== null && b !== null && b !== undefined ? [[a, b] as const] : [];
  })];
  if (!fresh(copied, f)) return { verdict: { class: "unproven", why: "the array sorted may be held elsewhere, which sees it sorted today: it must be made right there (map, filter, slice, Object.keys …)" }, inner };
  return { verdict: { class: "copying sort", why: "sorts a new array no one else holds" }, inner };
}

/** An import that gained only allowed helpers. */
function importGrew(o: Node, n: Node, f: FileCtx): Verdict | null {
  if (!is(o, "ImportDeclaration") || !is(n, "ImportDeclaration") || !same(kid(o, "source"), kid(n, "source"))) return null;
  const source = text(kid(n, "source") ?? n, "value") ?? "";
  const old = nodes(o, "specifiers");
  const extra = nodes(n, "specifiers").filter((s) => !old.some((x) => same(x, s)));
  const kept = nodes(n, "specifiers").filter((s) => !extra.includes(s));
  const verdicts = extra.map((s) => allowedSpecifier(s, source, f.path));
  const first = verdicts.at(0);
  if (first === undefined || first === null || !verdicts.every((v) => v !== null) || !same(old, kept)) return null;
  return first;
}

function intended(o: Node, n: Node, f: FileCtx): Match | null {
  const whole = namedStop(o, n) ?? keyAdded(o, n, f) ?? importGrew(o, n, f);
  return whole === null ? copyingSort(o, n, f) : { verdict: whole, inner: [] };
}

// ─── The structural diff ────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** A minimal pair of differing nodes, at the same place in both versions, with the intended change it is, if it is one. */
type Pair = { readonly before: Node; readonly after: Node; readonly verdict: Verdict | null; readonly at?: Node };

function diff(o: Node, n: Node, f: FileCtx): readonly Pair[] {
  if (same(o, n)) return [];
  const match = intended(o, n, f);
  if (match !== null) return [{ before: o, after: n, verdict: match.verdict }, ...match.inner.flatMap(([a, b]) => diff(a, b, f))];
  const keys = [...new Set([...Object.keys(o.kids), ...Object.keys(n.kids)])];
  const whole: readonly Pair[] = [{ before: o, after: n, verdict: null }];
  if (o.type !== n.type) return whole;
  const shapes = keys.map((k) => [o.kids[k], n.kids[k]] as const);
  if (shapes.some(([a, b]) => !(isNode(a) && isNode(b)) && !(isList(a) && isList(b)) && !same(a, b))) return whole;
  return keys.flatMap((k) => {
    const a = o.kids[k];
    const b = n.kids[k];
    if (isNode(a) && isNode(b)) return diff(a, b, f);
    if (isList(a) && isList(b)) return diffList(o, n, a, b, f);
    return [];
  });
}

/** Two lists of the same field: an import added whole to the program is taken out first, then the items pair up by place. */
function diffList(o: Node, n: Node, a: readonly Field[], b: readonly Field[], f: FileCtx): readonly Pair[] {
  const added = is(n, "Program") ? b.filter((x): x is Node => isNode(x) && !a.some((y) => same(y, x)) && addedImport(x, f.path) !== null) : [];
  const rest = b.filter((x) => !(isNode(x) && added.includes(x)));
  if (rest.length !== a.length) {
    const first = rest.findIndex((y, i) => !same(a[i], y));
    const at = rest.at(first < 0 ? -1 : first);
    const why = `items added to or removed from ${n.type}: a statement or an argument added, removed or moved`;
    return [{ before: o, after: n, verdict: { class: "unproven", why }, ...(isNode(at) ? { at } : {}) }];
  }
  const imports = added.map((x): Pair => ({ before: o, after: x, verdict: addedImport(x, f.path) }));
  return [
    ...imports,
    ...a.flatMap((x, i) => {
      const y = rest[i];
      if (isNode(x) && isNode(y)) return diff(x, y, f);
      return same(x, y) ? [] : [{ before: o, after: n, verdict: null }];
    }),
  ];
}

// ─── Classifying a pair ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Two expressions at the same place in both versions, and how the code around them reads their value. */
type Lifted = { readonly before: Node; readonly after: Node; readonly reading: Reading };

const arrayIn = (f: FileCtx): ((x: Node) => boolean) => (x) => f.oracle.isArrayAt(f.abs, x.start, x.end);

/** The smallest expressions around a pair that stand in an expression's place, both versions in step, and how their value is read. */
function lift(o: Node, n: Node, f: FileCtx): Lifted | string {
  const place = placeOf(n, f.after, arrayIn(f));
  const upOld = f.before.up(o);
  const upNew = f.after.up(n);
  switch (place.place) {
    case "read":
      return { before: o, after: n, reading: place.reading };
    case "write":
      return "changes a place that is written to";
    case "lift":
    case "call": {
      if (upOld === null || upNew === null || /Statement|Declaration|Program/.test(upNew.parent.type)) return `changes ${n.type} in ${upNew?.parent.type ?? "the file"}: a statement or a declaration, not an expression`;
      return lift(upOld.parent, upNew.parent, f);
    }
    default:
      return "an unknown place";
  }
}

/** The expressions one step out, where they too stand in an expression's place; null at a statement. */
function outward(x: Lifted, f: FileCtx): Lifted | null {
  const upOld = f.before.up(x.before);
  const upNew = f.after.up(x.after);
  if (upOld === null || upNew === null) return null;
  const place = placeOf(upNew.parent, f.after, arrayIn(f));
  return place.place === "read" ? { before: upOld.parent, after: upNew.parent, reading: place.reading } : null;
}

const lineOf = (source: string, at: number): number => source.slice(0, at).split("\n").length;
const excerpt = (t: Tree, n: Node): string => {
  const written = t.text.slice(n.start, n.end).replace(/\s+/g, " ");
  return written.length > 60 ? `${written.slice(0, 57)}…` : written;
};

/** Whether an opaque part runs first, once and always: before every name the expression reads, and on no branch (the right of `&&`,
 * `||`, `??`, a side of `?:`), so it runs in the same state in both versions and leaves the same state to the rest. */
function runsFirst(part: Node, scanned: Scan, root: Node, t: Tree): boolean {
  const unconditional = (n: Node): boolean => {
    if (n === root) return true;
    const up = t.up(n);
    if (up === null) return false;
    const branch = (is(up.parent, "LogicalExpression") && up.key === "right") || (is(up.parent, "ConditionalExpression") && up.key !== "test");
    return !branch && unconditional(up.parent);
  };
  return unconditional(part) && scanned.paths.every((p) => p.start > part.start);
}

/** Whether two expressions are the same on every value their names can hold, read as the code around them reads it: null where they
 * are, or why not. */
function prove(x: Lifted, f: FileCtx): string | null {
  const { before, after, reading } = x;
  // a member at a key whose object may be null or undefined may throw: it is then an opaque part, not a free name
  const nullable = (paths: readonly Path[], oracle: Oracle): readonly string[] =>
    paths
      .filter((p) => p.guard !== null && p.keys.length === 0)
      .filter((p) => {
        const guard = p.guard ?? p;
        const d = oracle.domainAt(f.abs, guard.start, guard.end);
        return d.all || d.classes.has("null") || d.classes.has("undefined");
      })
      .map((p) => p.root);
  const unsafe = new Set([...nullable(scan(before).paths, f.oracleBefore), ...nullable(scan(after).paths, f.oracle)]);
  const asParts = (sc: Scan): Scan => {
    const atoms = sc.paths.filter((p) => unsafe.has(p.root));
    if (atoms.some((p) => p.keys.length > 0)) return { ...sc, opaque: [...sc.opaque, ...atoms.map((p) => p.node)] };
    return { ...sc, paths: sc.paths.filter((p) => !unsafe.has(p.root)), opaque: [...sc.opaque, ...atoms.map((p) => p.node)] };
  };
  const scanOld = asParts(scan(before));
  const scanNew = asParts(scan(after));
  const partOld = scanOld.opaque.at(0);
  const partNew = scanNew.opaque.at(0);
  if (scanOld.opaque.length > 1 || scanNew.opaque.length > 1 || (partOld === undefined) !== (partNew === undefined)) {
    const parts = [...scanOld.opaque.map((p) => excerpt(f.before, p)), ...scanNew.opaque.map((p) => excerpt(f.after, p))];
    return `holds parts this tool does not look into (${[...new Set(parts)].join("; ")}): at most one, the very same on both sides`;
  }
  if (partOld !== undefined && partNew !== undefined) {
    if (!same(partOld, partNew)) return `holds a part this tool does not look into that differs: before ${excerpt(f.before, partOld)}, after ${excerpt(f.after, partNew)}`;
    if (!runsFirst(partOld, scanOld, before, f.before) || !runsFirst(partNew, scanNew, after, f.after))
      return `holds ${excerpt(f.after, partNew)}, which this tool does not look into, where it may not run first, once and always on both sides`;
  }
  const fixedOld = scanOld.quasis.toSorted();
  const fixedNew = scanNew.quasis.toSorted();
  if (fixedOld.length !== fixedNew.length || fixedOld.some((q, i) => q !== fixedNew[i])) {
    const changed = [...fixedOld.filter((q) => !fixedNew.includes(q)), ...fixedNew.filter((q) => !fixedOld.includes(q))];
    return `changes the fixed text of a template (${changed.map((q) => JSON.stringify(q)).join(", ")}): a cleanup keeps it as it is`;
  }
  const mayBeObject = (oracle: Oracle, x: Node): boolean => {
    const d = oracle.domainAt(f.abs, x.start, x.end);
    return d.all || d.classes.has("object") || d.classes.has("array");
  };
  const objects = [
    ...scanOld.compared.filter(([a, b]) => mayBeObject(f.oracleBefore, a) || mayBeObject(f.oracleBefore, b)).map(([a, b]) => `${excerpt(f.before, a)} and ${excerpt(f.before, b)}`),
    ...scanNew.compared.filter(([a, b]) => mayBeObject(f.oracle, a) || mayBeObject(f.oracle, b)).map(([a, b]) => `${excerpt(f.after, a)} and ${excerpt(f.after, b)}`),
  ];
  const firstObjects = objects.at(0);
  if (firstObjects !== undefined) return `compares ${firstObjects}, which may be objects (or anything): the values tried never make two objects the same one`;
  const namesOld = new Set(scanOld.paths.map((p) => p.text));
  const namesNew = new Set(scanNew.paths.map((p) => p.text));
  if (namesOld.size !== namesNew.size || [...namesOld].some((n) => !namesNew.has(n))) {
    const listed = (names: ReadonlySet<string>): string => [...names].join(", ");
    return `reads other names: before {${listed(namesOld)}}, after {${listed(namesNew)}}; a rewritten condition reads the very same names`;
  }
  const shadowed = [...scanOld.globals.filter((g) => !f.oracleBefore.isGlobalAt(f.abs, g.start)), ...scanNew.globals.filter((g) => !f.oracle.isGlobalAt(f.abs, g.start))].at(0);
  if (shadowed !== undefined) return `${nameOf(shadowed) ?? "a global"} is not the standard library's here`;
  return sameOnAll(
    { node: before, scanned: scanOld, part: partOld ?? null, tree: f.before, oracle: f.oracleBefore },
    { node: after, scanned: scanNew, part: partNew ?? null, tree: f.after, oracle: f.oracle },
    f.abs,
    reading,
  );
}

/** A pair's spot, the node it stands for, and the expression proven the same as a whole, which covers every pair inside it. */
type Classified = { readonly spot: Spot; readonly anchor: Node; readonly cover: Node | null };

/** A pair's class: its intended change; or an equivalent expression, the pair itself or, failing that, the nearest expression around it
 * that is the same as a whole (a condition whose `&&` chain grew a link pairs up out of step); or unproven with the reason. */
function classify(pair: Pair, f: FileCtx): Classified {
  const spot = (verdict: Verdict, at: Node): Spot => ({ file: f.path, line: lineOf(f.after.text, at.start), class: verdict.class, why: verdict.why });
  if (pair.verdict !== null) return { spot: spot(pair.verdict, pair.at ?? pair.after), anchor: pair.after, cover: null };
  const lifted = lift(pair.before, pair.after, f);
  if (typeof lifted === "string") return { spot: spot({ class: "unproven", why: lifted }, pair.after), anchor: pair.after, cover: null };
  const proven = (x: Lifted): Classified => ({ spot: spot({ class: "equivalent", why: `the same for every value (read as ${describeReading(x.reading)})` }, x.after), anchor: x.after, cover: x.after });
  const failure = prove(lifted, f);
  if (failure === null) return proven(lifted);
  const climb = (x: Lifted): Lifted | null => {
    const next = outward(x, f);
    return next === null ? null : prove(next, f) === null ? next : climb(next);
  };
  const around = climb(lifted);
  return around === null ? { spot: spot({ class: "unproven", why: failure }, lifted.after), anchor: lifted.after, cover: null } : proven(around);
}

/** The spots left once each pair inside an expression proven the same as a whole is counted with it, once. */
function covered(results: readonly Classified[], t: Tree): readonly Spot[] {
  const covers = results.flatMap((r) => (r.cover === null ? [] : [r.cover]));
  const inside = (n: Node, c: Node): boolean => {
    const up = t.up(n);
    return up !== null && (up.parent === c || inside(up.parent, c));
  };
  return results
    .filter((r, i) => {
      const generic = r.spot.class === "equivalent" || r.spot.class === "unproven";
      if (!generic) return true;
      if (r.cover !== null) return results.findIndex((x) => x.cover === r.cover) === i && !covers.some((c) => inside(r.anchor, c));
      return !covers.some((c) => c === r.anchor || inside(r.anchor, c));
    })
    .map((r) => r.spot);
}

/** A helper the named stops or the keys rely on that is not the panic module's or React's here: another binding of the same name. */
function shadowedHelper(t: Tree, name: string): boolean {
  const bindings = (n: Node): number => {
    const own = Object.entries(n.kids).reduce((count, [key, f]) => {
      const xs: readonly Field[] = isFields(f) ? f : [f];
      return count + xs.filter(isNode).reduce((c, x) => c + (nameOf(x) === name && !["callee", "imported", "local", "name", "property"].includes(key) ? 1 : 0) + bindings(x), 0);
    }, 0);
    return own;
  };
  return bindings(t.root) > 0;
}

/** Whether the new version imports a helper from where the classes require. */
function imports(t: Tree, name: string, path: string): boolean {
  return nodes(t.root, "body").some((s) => {
    const source = is(s, "ImportDeclaration") ? (text(kid(s, "source") ?? s, "value") ?? "") : null;
    return source !== null && nodes(s, "specifiers").some((spec) => allowedSpecifier(spec, source, path) !== null && nameOf(kid(spec, "local")) === name);
  });
}

// ─── A file ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

const LOADERS: Readonly<Record<string, Loader>> = { ".ts": "ts", ".mts": "ts", ".cts": "ts", ".tsx": "tsx", ".jsx": "jsx", ".js": "js", ".mjs": "js", ".cjs": "js" };

/** The code that runs: types erased and JSX compiled by esbuild, imports kept as written (`verbatimModuleSyntax`, as the project builds). */
async function erasedOutput(path: string, source: string): Promise<string | null> {
  const ext = /\.[cm]?[jt]sx?$/.exec(path)?.[0] ?? ".ts";
  const loader = Object.hasOwn(LOADERS, ext) ? LOADERS[ext] : "ts";
  const out = await settled(() =>
    transform(source, { loader, jsx: "automatic", format: "esm", target: "esnext", legalComments: "none", tsconfigRaw: { compilerOptions: { verbatimModuleSyntax: true } } }),
  );
  return out.ok ? out.value.code : null;
}

const firstChangedLine = (a: string, b: string): number => {
  const x = a.split("\n");
  const y = b.split("\n");
  const at = x.findIndex((line, i) => line !== y[i]);
  return (at < 0 ? Math.min(x.length, y.length) : at) + 1;
};

/** Each changed spot of one file, `abs` being where the checker reads its new version. */
export async function compareSources(
  file: { readonly path: string; readonly abs: string },
  before: string,
  after: string,
  oracles: { readonly before: Oracle; readonly after: Oracle },
): Promise<readonly Spot[]> {
  if (before === after) return [];
  const whole = (c: SpotClass, why: string): readonly Spot[] => [{ file: file.path, line: firstChangedLine(before, after), class: c, why }];
  const [a, b] = await Promise.all([erasedOutput(file.path, before), erasedOutput(file.path, after)]);
  if (a === null || b === null) return whole("unproven", "does not compile");
  if (a === b) return whole("type-only", "the same code once types are erased");
  const old = treeOf(file.path, before);
  const neu = treeOf(file.path, after);
  if (typeof old === "string") return whole("unproven", old);
  if (typeof neu === "string") return whole("unproven", neu);
  const f: FileCtx = { path: file.path, abs: file.abs, before: old, after: neu, oracle: oracles.after, oracleBefore: oracles.before };
  const pairs = diff(old.root, neu.root, f);
  if (pairs.length === 0) return whole("type-only", "the same syntax once types are erased");
  const spots = covered(
    pairs.map((p) => classify(p, f)),
    neu,
  );
  const helperMissing = (c: SpotClass, name: string): boolean => spots.some((s) => s.class === c) && (!imports(neu, name, file.path) || shadowedHelper(neu, name));
  const stopsBroken = helperMissing("named stop", "defined");
  const fragmentUsed = spots.some((s) => s.class === "key added" && s.why.startsWith("a fragment"));
  const fragmentBroken = fragmentUsed && nameUsedOutsideReact(neu) && helperMissing("key added", "Fragment");
  return spots.map((s) => {
    if (stopsBroken && s.class === "named stop") return { ...s, class: "unproven", why: "defined is not imported from the panic module, or another binding has its name" };
    if (fragmentBroken && s.class === "key added" && s.why.startsWith("a fragment")) return { ...s, class: "unproven", why: "Fragment is not React's here" };
    return s;
  });
}

/** Whether a fragment became the bare name `<Fragment>`, which must then be React's (`<React.Fragment>` needs no import of its own). */
function nameUsedOutsideReact(t: Tree): boolean {
  return t.text.includes("<Fragment");
}

// ─── Git and the command ────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** A git command's output in the checkout, or null where it fails. */
function git(args: readonly string[]): string | null {
  const r = spawnSync("git", args, { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 30 });
  return r.status === 0 ? r.stdout : null;
}

const zList = (out: string | null): readonly string[] => (out ?? "").split("\0").filter((x) => x !== "");

/** The changed code files between the base and the head (or the checkout on disk), each with its status letter. */
function changedFiles(base: string, head: string | null): readonly { readonly letter: string; readonly path: string }[] {
  const out = zList(git(["diff", "--name-status", "-z", "--no-renames", base, ...(head === null ? [] : [head])]));
  const pairs = out.flatMap((x, i) => (i % 2 === 0 ? [{ letter: x, path: out[i + 1] ?? "" }] : []));
  const untracked = head === null ? zList(git(["ls-files", "--others", "--exclude-standard", "-z"])).map((path) => ({ letter: "A", path })) : [];
  return [...pairs, ...untracked].filter((x) => CODE_FILE.test(x.path));
}

/** How the checker reads the head commit's files from a checkout that may hold another version: each file the checkout changed from the
 * head reads as the head has it, or as absent where the head lacks it. */
function headOverlay(head: string): Overlay {
  const differing = new Set([...zList(git(["diff", "--name-only", "-z", head])), ...zList(git(["ls-files", "--others", "--exclude-standard", "-z"]))]);
  const cache = new Map<string, string | null>();
  const atHead = (abs: string): string | null | undefined => {
    if (!abs.startsWith(`${ROOT}/`)) return undefined;
    const path = abs.slice(ROOT.length + 1);
    if (!differing.has(path)) return undefined;
    const known = cache.get(path);
    if (known !== undefined) return known;
    const content = git(["show", `${head}:${path}`]);
    cache.set(path, content);
    return content;
  };
  return {
    readFile: atHead,
    fileExists: (abs) => {
      const content = atHead(abs);
      return content === undefined ? undefined : content !== null;
    },
  };
}

const RANK: Readonly<Record<SpotClass, number>> = { unproven: 0, "named stop": 1, "key added": 2, "copying sort": 3, equivalent: 4, "type-only": 5 };

async function main(argv: readonly string[]): Promise<number> {
  const json = argv.includes("--json");
  const positional = argv.filter((a) => a !== "--json");
  const base = positional.at(0);
  const second = positional.at(1);
  const head = second === undefined || second === "--worktree" ? null : second;
  if (base === undefined || git(["rev-parse", "--verify", "--quiet", `${base}^{commit}`]) === null || (head !== null && git(["rev-parse", "--verify", "--quiet", `${head}^{commit}`]) === null)) {
    process.stderr.write("usage: npx tsx tools/same-behavior.ts <base-ref> [<head-ref> | --worktree] [--json]\n");
    return 2;
  }
  const oracles = { before: tsOracle(headOverlay(base)), after: tsOracle(head === null ? null : headOverlay(head)) };
  const spots = (
    await Promise.all(
      changedFiles(base, head).map(async ({ letter, path }): Promise<readonly Spot[]> => {
        if (letter !== "M") return [{ file: path, line: 1, class: "unproven", why: letter === "A" ? "a new file" : "a file removed" }];
        const before = git(["show", `${base}:${path}`]) ?? "";
        const after = head === null ? readFileSync(join(ROOT, path), "utf8") : (git(["show", `${head}:${path}`]) ?? "");
        return compareSources({ path, abs: join(ROOT, path) }, before, after, oracles);
      }),
    )
  ).flat();
  oracles.before.close();
  oracles.after.close();
  const counts = Object.fromEntries(CLASSES.map((c) => [c, spots.filter((s) => s.class === c).length]));
  const proven = spots.every((s) => s.class !== "unproven");
  if (json) process.stdout.write(`${JSON.stringify({ proven, counts, spots }, null, 2)}\n`);
  else {
    const sorted = spots.toSorted((a, b) => RANK[a.class] - RANK[b.class] || a.file.localeCompare(b.file) || a.line - b.line);
    for (const s of sorted) process.stdout.write(`${s.file}:${String(s.line)}  ${s.class}  ${s.why}\n`);
    process.stdout.write(`\n${CLASSES.map((c) => `${c} ${String(counts[c] ?? 0)}`).join(" · ")}\n${proven ? "every spot is proven" : "unproven spots: revert them"}\n`);
  }
  return proven ? 0 : 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = await main(process.argv.slice(2));
