// The project's own Oxlint rules (.oxlintrc.json `jsPlugins`), for what guidelines/code.md asks and Oxlint has no rule for. Each is a
// ratchet in tools/lint-baseline.json, as the built-in rules are; tests/lint-rules.test.ts plants the code each must catch.

/** Whether a node is a string written in the code: a quoted string, or a template with nothing put in it. */
const isWrittenString = (node) => (node.type === "Literal" && typeof node.value === "string") || (node.type === "TemplateLiteral" && node.expressions.length === 0);

/** `key in object` with a key that is not written in the code: a key from data is checked with `Object.hasOwn`, since `in` also finds
 * built-in names such as `toString`. A private name (`#x in this`) is the class's own. */
const inDynamicKey = {
  meta: { type: "problem", docs: { description: "`in` with a key from data; use Object.hasOwn" } },
  create: (context) => ({
    BinaryExpression(node) {
      if (node.operator !== "in" || node.left.type === "PrivateIdentifier" || isWrittenString(node.left)) return;
      context.report({ node, message: "`in` with a key that is not written here also finds built-in names such as `toString`: use Object.hasOwn(object, key)." });
    },
  }),
};

/** A parameter with a default value: no default argument makes a financial decision silently, the caller passes it (code.md, "Rust is
 * the model"). It counts at any depth of a parameter, a destructured option's default included. Turned on for the engine's code. */
const defaultParam = {
  meta: { type: "problem", docs: { description: "a default parameter in the engine" } },
  create: (context) => {
    const inParams = (node) => {
      for (let n = node, up = node.parent; up; n = up, up = up.parent) {
        if (/Function/.test(up.type)) return up.params.includes(n);
        if (!/Pattern|Property|RestElement/.test(up.type)) return false;
      }
      return false;
    };
    return {
      AssignmentPattern(node) {
        if (inParams(node)) context.report({ node, message: "A default parameter chooses for the caller: make it a parameter the caller passes." });
      },
    };
  },
};

/** `Number(x.value)`: a field's text read as a number, where an empty field quietly gives 0 (code.md, "No silent conversions"). The text
 * goes through a parser that returns a number or the reason it is not one. */
const numberOfValue = {
  meta: { type: "problem", docs: { description: "Number(x.value)" } },
  create: (context) => ({
    CallExpression(node) {
      const [arg] = node.arguments;
      if (node.callee.type !== "Identifier" || node.callee.name !== "Number" || node.arguments.length !== 1) return;
      if (arg.type !== "MemberExpression" || arg.computed || arg.property.type !== "Identifier" || arg.property.name !== "value") return;
      context.report({ node, message: "Number(x.value) gives 0 for an empty field: parse the text into a number or the reason it is not one." });
    },
  }),
};

/** A rule that reports every node of the given types with one message: the syntax rules of code.md's Rust model, each a ratchet. */
const every = (description, types, message, when = () => true) => ({
  meta: { type: "problem", docs: { description } },
  create: (context) => Object.fromEntries(types.map((t) => [t, (node) => when(node) && context.report({ node, message })])),
});

/** `let`: a value is bound once, as Rust's `let` without `mut` (code.md, "Data is read-only unless it must change"); a value that changes
 * is a new binding, or a function's result. A `let` that must stay carries a disable comment with its reason, as Rust's `mut` does. */
const noLet = every(
  "a `let` binding",
  ["VariableDeclaration"],
  "A `let` can be changed later: bind the value once with `const`, or compute it in a function.",
  (node) => node.kind === "let",
);

/** A class: data and functions, no objects (code.md, "Rust is the model"). The error boundary, which React has no other way to write, is
 * exempt in .oxlintrc.json. */
const noClasses = every("a class", ["ClassDeclaration", "ClassExpression"], "A class hides state behind methods: write plain read-only data and functions over it.");

/** `throw`: an expected failure is a value, as Rust's `Result` is; throwing is only for a broken promise (code.md, "Modules"). */
const noThrow = every("a `throw` statement", ["ThrowStatement"], "An expected failure is a value the caller handles: return it; a broken invariant goes through the one helper that panics.");

/** `try`: a failure that is expected comes back as a value, so only the edges that call what throws (storage, fetch, JSON) catch it. */
const noTry = every("a `try` statement", ["TryStatement"], "Only an edge that calls what throws (storage, fetch, JSON) catches: turn the failure into a value there.");

/** The text of a comment that silences rules, or null: Oxlint reads one only where the comment starts with its word, after spaces and, in a
 * block comment, a `*`. ESLint's words count too, since they read as one to a person. */
/** @param {SourceComment} comment @returns {string | null} */
const silencing = (comment) => {
  const text = comment.value.replace(/^[\s*]*/, "");
  return /^(?:oxlint|eslint)-disable(?:-next-line|-line)?\b/.test(text) ? text : null;
};

/** A comment as Oxlint gives it, and the context a rule over comments reads and reports through. @typedef {{ value: string, loc: unknown }}
 * SourceComment @typedef {{ sourceCode: { getAllComments: () => SourceComment[] }, report: (finding: { loc: unknown, message: string }) =>
 * void }} CommentContext */

/** The rules a silencing comment names, lower-cased as Oxlint reads them, before its reason. @param {string} text @returns {string[]} */
const silencedRules = (text) =>
  (text.replace(/^\S+/, "").split(/\s--\s/)[0] ?? "")
    .split(",")
    .map((rule) => rule.trim().toLowerCase())
    .filter((rule) => rule !== "");

/** Each rule a comment silences: each is an escape hatch, as Rust's `unsafe` block is, so their count is a ratchet. A finding for each
 * rule the comment names, its message starting with the rule, so tools/lint.mjs counts each silenced rule apart
 * (`finance(disable-comment:<rule>)`): a `mut`, a silenced finance/mutable-* rule, shows apart from an escape hatch from any other rule, and
 * a comment that names three rules counts three times. One that names no rule counts once, under `finance(disable-comment)`. */
const disableComment = {
  meta: { type: "problem", docs: { description: "a comment that silences a rule" } },
  /** @param {CommentContext} context */
  create: (context) => ({
    Program() {
      for (const comment of context.sourceCode.getAllComments()) {
        const text = silencing(comment);
        const rules = text === null ? [] : silencedRules(text);
        for (const rule of text !== null && rules.length === 0 ? ["every rule"] : rules)
          context.report({ loc: comment.loc, message: `${rule}: a comment that silences a rule is an unsafe block, and their count only goes down: fix the code instead.` });
      }
    },
  }),
};

/** A comment that silences a rule without the reason after ` -- `, which says what the compiler or the rule can't see. */
const disableReason = {
  meta: { type: "problem", docs: { description: "a silencing comment with no reason" } },
  /** @param {CommentContext} context */
  create: (context) => ({
    Program() {
      for (const comment of context.sourceCode.getAllComments()) {
        const text = silencing(comment);
        if (text !== null && !/\s--\s+\S/.test(text)) context.report({ loc: comment.loc, message: "A silenced rule carries its reason: write ` -- ` and what the rule can't see after the rules it names." });
      }
    },
  }),
};

// ---------------------------------------------------------------- Result, panic, edges and brands (Rust's Result, panic! and newtypes)

/**
 * @typedef {{ type: string, name?: string, value?: unknown, raw?: string, operator?: string, declare?: boolean, computed?: boolean, kind?: string,
 *   parent?: EsNode, object?: EsNode, property?: EsNode, key?: EsNode, callee?: EsNode, left?: EsNode, right?: EsNode, argument?: EsNode,
 *   init?: EsNode | null, id?: EsNode, arguments?: EsNode[], imported?: EsNode, local?: EsNode, source?: EsNode,
 *   typeAnnotation?: unknown }} EsNode A syntax node, as much of it as these rules read.
 */
/** @typedef {{ report(found: { node: EsNode, message: string }): void, filename: string, cwd: string, options: unknown[] }} RuleContext What these rules use of a rule's context. */

/** Whether a node is an identifier of one of `names`. @param {EsNode | undefined} node @param {ReadonlySet<string>} names @returns {boolean} */
const named = (node, names) => node?.type === "Identifier" && names.has(node.name ?? "");

/** The name a member reads: `x.name` or `x["name"]` with the name written; null for a key from data. @param {EsNode | undefined} node
 * @returns {string | null} */
const memberName = (node) => {
  if (node?.type !== "MemberExpression") return null;
  if (node.computed !== true) return node.property?.name ?? null;
  return node.property?.type === "Literal" && typeof node.property.value === "string" ? node.property.value : null;
};

/** The file's path from the repository's root, with `/`: what the overrides in .oxlintrc.json match. @param {RuleContext} context @returns {string} */
const fromRoot = (context) => {
  const file = context.filename.replace(/\\/g, "/");
  const root = `${context.cwd.replace(/\\/g, "/").replace(/\/$/, "")}/`;
  return file.startsWith(root) ? file.slice(root.length) : file;
};

/** The browser's stores: the two key-value stores, the database and the cache of responses. */
const STORE_NAMES = new Set(["localStorage", "sessionStorage", "indexedDB", "caches"]);
/** A key-value store's own calls; `clear` is left out, as Map and Set have one too: a store reached outside the edge is caught by its name. */
const STORE_CALLS = new Set(["getItem", "setItem", "removeItem", "key"]);

/**
 * The browser's storage reached outside the edge (site/app/lib/edge.ts): storage can fail anywhere, so it goes through the edge's `Store`,
 * whose every call returns a Result, and the browser's `Storage` never leaves the edge. Counted: a store named as a global, a property
 * (`w.localStorage`, `w["localStorage"]`) or a name taken out of an object (`const { localStorage } = window`); a store's call, written or
 * computed (`s.getItem(k)`, `s["key"](0)`); and `document.cookie`. Not counted: a key of that name written in an object or a type.
 */
const storageAtEdge = {
  meta: { type: "problem", docs: { description: "the browser's storage outside the edge's helpers" } },
  create: (/** @type {RuleContext} */ context) => {
    const message = "Storage can fail anywhere: reach it through the edge's Store (storeOf), whose every call returns a Result.";
    return {
      Identifier(/** @type {EsNode} */ node) {
        if (!named(node, STORE_NAMES)) return;
        const up = node.parent;
        const writtenKey = up?.type === "Property" && up.key === node && up.computed !== true && up.parent?.type === "ObjectExpression";
        if (!writtenKey && up?.type !== "TSPropertySignature") context.report({ node, message });
      },
      MemberExpression(/** @type {EsNode} */ node) {
        const name = memberName(node);
        const computedStore = node.computed === true && name !== null && STORE_NAMES.has(name);
        const cookie = name === "cookie" && named(node.object, new Set(["document"]));
        if (computedStore || cookie) context.report({ node, message });
      },
      CallExpression(/** @type {EsNode} */ node) {
        const name = memberName(node.callee);
        if (name !== null && STORE_CALLS.has(name)) context.report({ node, message });
      },
    };
  },
};

/** The number a scale is written as, where it is written whole in the code: a literal, its negation, `10 ** 2`, `Math.pow(10, 2)` or a
 * `const` the file sets to one of these; null for anything else. @param {EsNode | undefined} node @param {ReadonlyMap<string, number>} consts
 * @returns {number | null} */
function scaleOf(node, consts) {
  if (node?.type === "Literal" && typeof node.value === "number") return node.value;
  if (node?.type === "UnaryExpression" && node.operator === "-") {
    const n = scaleOf(node.argument, consts);
    return n === null ? null : -n;
  }
  if (node?.type === "BinaryExpression" && node.operator === "**") {
    const [b, e] = [scaleOf(node.left, consts), scaleOf(node.right, consts)];
    return b === null || e === null ? null : b ** e;
  }
  if (node?.type === "CallExpression" && memberName(node.callee) === "pow" && named(node.callee?.object, new Set(["Math"]))) {
    const [b, e] = [scaleOf(node.arguments?.at(0), consts), scaleOf(node.arguments?.at(1), consts)];
    return b === null || e === null ? null : b ** e;
  }
  if (node?.type === "Identifier") return consts.get(node.name ?? "") ?? null;
  return null;
}

/** Whether a number is a percent's scale: 100 or a hundredth, either sign. @param {number | null} n @returns {boolean} */
const isScale = (n) => n !== null && (Math.abs(n) === 100 || Math.abs(Math.abs(n) - 0.01) < 1e-15);

/**
 * A bare scale by 100: a percent turned into a fraction, a fraction into a percent, or cents into dollars, with no name for the change.
 * Counted: `x / 100`, `x * 100`, `100 * x`, `x * 0.01`, `0.01 * x`, `x / -100`, `x /= 100`, `x *= 0.01`, the scale written as `1e2`,
 * `1e-2`, `10 ** 2`, `Math.pow(10, 2)` or a `const` set to one, and `x / 10 / 10` or `x * 10 * 10`. The change goes through the function
 * that names it (`fractionOf`, `percentOf`, `unitsOfCents`, packages/schema/src/brands.ts), whose types say which unit goes in and out.
 */
const percentScale = {
  meta: { type: "problem", docs: { description: "a bare scale by 100" } },
  create: (/** @type {RuleContext} */ context) => {
    const message = "A bare scale by 100 changes a unit without naming it: use fractionOf, percentOf or unitsOfCents (packages/schema/src/brands.ts).";
    /** @type {Map<string, number>} */
    const consts = new Map();
    /** @type {{ node: EsNode, sides: (EsNode | undefined)[] }[]} */
    const seen = [];
    /** @param {EsNode | undefined} n @param {string} op */
    const byTen = (n, op) => n?.type === "BinaryExpression" && n.operator === op && scaleOf(n.right, consts) === 10;
    return {
      VariableDeclarator(/** @type {EsNode} */ node) {
        const n = node.parent?.kind === "const" ? scaleOf(node.init ?? undefined, consts) : null;
        if (node.id?.type === "Identifier" && n !== null) consts.set(node.id.name ?? "", n);
      },
      BinaryExpression(/** @type {EsNode} */ node) {
        if (node.operator === "/") seen.push({ node, sides: [node.right] });
        if (node.operator === "*") seen.push({ node, sides: [node.left, node.right] });
        if ((node.operator === "/" || node.operator === "*") && scaleOf(node.right, consts) === 10 && byTen(node.left, node.operator)) context.report({ node, message });
      },
      AssignmentExpression(/** @type {EsNode} */ node) {
        if (node.operator === "/=" || node.operator === "*=") seen.push({ node, sides: [node.right] });
      },
      "Program:exit"() {
        for (const { node, sides } of seen) if (sides.some((s) => isScale(scaleOf(s, consts)))) context.report({ node, message });
      },
    };
  },
};

/**
 * A function's overload signature, outside the brands' module: an overload promises a return type its body never shows, so it can hand
 * out a brand with no cast (`function f(n: number): Percent; function f(n: number): number { return n; }`). A declaration file's
 * functions are its only kind and are not counted.
 */
const overload = {
  meta: { type: "problem", docs: { description: "a function overload signature" } },
  create: (/** @type {RuleContext} */ context) => {
    const message = "An overload promises a type its body never shows, a cast in disguise: write one signature, or a function per case.";
    if (/\.d\.[cm]?ts$/.test(context.filename)) return {};
    return {
      TSDeclareFunction(/** @type {EsNode} */ node) {
        if (node.declare !== true) context.report({ node, message });
      },
      MethodDefinition(/** @type {EsNode & { value?: EsNode }} */ node) {
        if (node.value?.type === "TSEmptyBodyFunctionExpression") context.report({ node, message });
      },
    };
  },
};

/**
 * A zod brand set outside the brands' module (`.brand<…>()`, `z.$brand`, `z.core.$brand`): a brand set elsewhere is one nothing checks,
 * and zod's brand key is exported, so naming it makes a brand without a cast. A schema's field takes a brand through the module's
 * `percentField`.
 */
const brandAtHome = {
  meta: { type: "problem", docs: { description: "a zod brand outside the brands' module" } },
  create: (/** @type {RuleContext} */ context) => {
    const message = "A brand is set only in packages/schema/src/brands.ts (a schema field through percentField): parse the value there.";
    return {
      CallExpression(/** @type {EsNode} */ node) {
        if (memberName(node.callee) === "brand") context.report({ node, message });
      },
      Identifier(/** @type {EsNode} */ node) {
        if (node.name === "$brand") context.report({ node, message });
      },
    };
  },
};

/** Whether a value is a syntax node's object, its keys read as unknown. @param {unknown} v @returns {v is Record<string, unknown>} */
const isNode = (v) => typeof v === "object" && v !== null && !Array.isArray(v);

/** Each brand a type names, at any depth (`Percent`, `readonly Percent[]`, `{ rate: Percent }`), into `found`. @param {unknown} node
 * @param {ReadonlySet<string>} brands @param {Set<string>} found @returns {Set<string>} */
function brandsIn(node, brands, found) {
  if (Array.isArray(node)) {
    for (const n of node) brandsIn(n, brands, found);
    return found;
  }
  if (!isNode(node)) return found;
  const name = node.type === "TSTypeReference" && isNode(node.typeName) ? node.typeName : null;
  const right = name?.type === "TSQualifiedName" && isNode(name.right) ? name.right : name;
  if (typeof right?.name === "string" && brands.has(right.name)) found.add(right.name);
  for (const [key, value] of Object.entries(node)) if (key !== "parent") brandsIn(value, brands, found);
  return found;
}

/**
 * A cast to a brand (`as Percent`, `<Percent>x`) or a type guard that says a value is one (`(n): n is Percent`, `asserts n is Percent`),
 * outside the brand's own module: a brand is made only by its parser, so a value that has one has been checked. A brand counts under its
 * own name, under a name it is imported as (`import { type Percent as P }`), and under a type alias the file writes over it
 * (`type P = Percent`). The option `brands` names each brand's module from the repository's root,
 * `{ "Percent": "packages/schema/src/brands.ts" }`; tests/lint-rules.test.ts holds the list to the brands the modules declare.
 * What this syntax rule can't see: a cast through `typeof x`, `ReturnType<…>` or an indexed type, which the cast ratchets
 * (typescript/consistent-type-assertions, no-unsafe-type-assertion) count; and an array's covariance (`const ns: number[] = percents;
 * ns.push(NaN)`), which closes when stage 3's read-only arrays land.
 */
const brandAssertion = {
  meta: { type: "problem", docs: { description: "a cast to a brand outside its module" }, schema: [{ type: "object" }] },
  create: (/** @type {RuleContext} */ context) => {
    const option = context.options[0];
    const listed = isNode(option) && isNode(option.brands) ? option.brands : {};
    const here = fromRoot(context);
    /** @type {Map<string, string>} a local name of a brand, and the brand */
    const local = new Map(Object.entries(listed).flatMap(([brand, home]) => (home === here ? [] : [[brand, brand]])));
    /** @type {{ node: EsNode, type: unknown }[]} */
    const seen = [];
    return {
      ImportSpecifier(/** @type {EsNode} */ node) {
        const brand = local.get(node.imported?.name ?? "");
        if (brand !== undefined && node.local?.name !== undefined) local.set(node.local.name, brand);
      },
      TSTypeAliasDeclaration(/** @type {EsNode} */ node) {
        const brand = [...brandsIn(node.typeAnnotation, new Set(local.keys()), new Set())].at(0);
        if (brand !== undefined && node.id?.name !== undefined) local.set(node.id.name, local.get(brand) ?? brand);
      },
      TSAsExpression: (/** @type {EsNode} */ node) => void seen.push({ node, type: node.typeAnnotation }),
      TSTypeAssertion: (/** @type {EsNode} */ node) => void seen.push({ node, type: node.typeAnnotation }),
      TSTypePredicate: (/** @type {EsNode} */ node) => void seen.push({ node, type: node.typeAnnotation }),
      "Program:exit"() {
        const names = new Set(local.keys());
        for (const { node, type } of seen)
          for (const name of brandsIn(type, names, new Set())) {
            const brand = local.get(name) ?? name;
            context.report({ node, message: `${brand} is made only by its parser in ${String(listed[brand])}: parse the value there, or use a conversion it names, never a cast.` });
          }
      },
    };
  },
};

/** The modules a test or a script asserts with: `node:assert` throws on a broken check, outside the panic module. */
const ASSERT_MODULES = new Set(["assert", "node:assert", "assert/strict", "node:assert/strict"]);

/**
 * A throw or a catch written as a promise, outside the edge and panic modules: `.catch(…)`, a `.then` with a rejection handler,
 * `Promise.reject(…)`, a generator's `.throw(…)`, and `node:assert`. An expected failure is a value at the edge (`settled`, `fetchJson`)
 * and a broken promise goes through `unreachable` or `invariant`, as for the statement forms (finance/no-throw-statements,
 * finance/no-try-statements).
 */
const noRejection = {
  meta: { type: "problem", docs: { description: "a throw or a catch written as a promise" } },
  create: (/** @type {RuleContext} */ context) => {
    const message = "A rejection is a throw, and its handler a catch: turn the failure into a Result at an edge (settled), or panic through invariant.";
    return {
      CallExpression(/** @type {EsNode} */ node) {
        const name = memberName(node.callee);
        const args = node.arguments?.length ?? 0;
        const reject = name === "reject" && named(node.callee?.object, new Set(["Promise"]));
        if ((name === "catch" && args > 0) || (name === "then" && args > 1) || name === "throw" || reject) context.report({ node, message });
      },
      ImportDeclaration(/** @type {EsNode} */ node) {
        if (typeof node.source?.value === "string" && ASSERT_MODULES.has(node.source.value)) context.report({ node, message });
      },
    };
  },
};

// ---- Immutable by default, absence on purpose, a kind matched by a switch -------------------------------------------------------------
// Rust's `let` without `mut`, its lack of an implicit Option, and its `match`: each a ratchet in tools/lint-baseline.json. The rules here
// read their nodes through the types below, so their own code holds no value of type `any`.

/**
 * The parts of a syntax node the rules below read, as Oxlint gives them; each field is there only on the kinds of node that have it.
 * @typedef {object} SyntaxNode
 * @property {string} type
 * @property {SyntaxNode} parent
 * @property {boolean | string | null} [readonly]
 * @property {boolean | string | null} [optional]
 * @property {SyntaxNode} [typeAnnotation]
 * @property {unknown} [value] a literal's value, or a property's node
 * @property {boolean} [computed]
 * @property {SyntaxNode} [left]
 * @property {SyntaxNode} [right]
 * @property {SyntaxNode | null} [argument]
 * @property {SyntaxNode} [expression]
 * @property {SyntaxNode} [object]
 * @property {SyntaxNode} [property]
 * @property {SyntaxNode} [key]
 * @property {SyntaxNode} [callee]
 * @property {SyntaxNode[]} [arguments]
 * @property {SyntaxNode} [test]
 * @property {SyntaxNode} [consequent]
 * @property {SyntaxNode | null} [alternate]
 * @property {SyntaxNode | SyntaxNode[]} [body]
 * @property {SyntaxNode[]} [expressions]
 * @property {SyntaxNode | null} [declaration]
 * @property {SyntaxNode} [id]
 * @property {{ value: { cooked: string } }[]} [quasis]
 * @property {string} [operator]
 * @property {string} [kind]
 * @property {string} [name]
 * @property {SyntaxNode} [typeName]
 */

/** What a rule reads the source through and reports a finding through. @typedef {{ report: (finding: { node: SyntaxNode, message: string })
 * => void, sourceCode: { getText: (node: SyntaxNode) => string } }} SyntaxRuleContext */

/** A rule: what it is, and the function that gives its handler for each kind of node. @typedef {{ meta: { type: string, docs: { description:
 * string } }, create: (context: SyntaxRuleContext) => Record<string, (node: SyntaxNode) => void> }} Rule */

/** A node's list of nodes, or none where it has a single node or nothing there. @param {SyntaxNode | SyntaxNode[] | null | undefined} v
 * @returns {SyntaxNode[]} */
const nodesOf = (v) => (Array.isArray(v) ? v : []);

/** Whether a value is a syntax node, for a field that holds a node on some kinds and a plain value on others (`value`). @param {unknown} v
 * @returns {v is SyntaxNode} */
const isSyntaxNode = (v) => typeof v === "object" && v !== null && "type" in v && typeof v.type === "string";

/** The name a type reference is written with, or "" for a qualified one (`React.Ref`). @param {SyntaxNode} node @returns {string} */
const typeNameOf = (node) => (node.typeName?.type === "Identifier" ? (node.typeName.name ?? "") : "");

/** The utility types that keep each field's `readonly` as they found it, so `Readonly<Partial<…>>` is as read-only as `Readonly<…>`. */
const SHAPE_KEEPING = new Set(["Partial", "Required", "NonNullable"]);

/** Whether a type sits inside `readonly …` or `Readonly<…>`, through the utility types that keep `readonly`, which already makes an
 * array, a tuple or a record read-only. @param {SyntaxNode} node @returns {boolean} */
const readOnlyAround = (node) => {
  const up = node.parent;
  if (up.type === "TSTypeOperator") return up.operator === "readonly";
  if (up.type !== "TSTypeParameterInstantiation" || up.parent.type !== "TSTypeReference") return false;
  const name = typeNameOf(up.parent);
  return name === "Readonly" || (SHAPE_KEEPING.has(name) && readOnlyAround(up.parent));
};

/** The names of the type aliases a file declares at its top as a mapped type that takes `readonly` away (`{ -readonly [K in keyof T]: … }`):
 * each use of one is a changeable value. @param {SyntaxNode} program @returns {string[]} */
const looseningAliases = (program) =>
  nodesOf(program.body).flatMap((statement) => {
    const alias = statement.type === "ExportNamedDeclaration" ? statement.declaration : statement;
    const loosens = alias?.type === "TSTypeAliasDeclaration" && alias.typeAnnotation?.type === "TSMappedType" && alias.typeAnnotation.readonly === "-";
    return loosens && alias.id?.name !== undefined ? [alias.id.name] : [];
  });

/** A property of a type literal, an interface or a class that is not `readonly`, an index signature among them, a method in a type (which
 * can be replaced as a property can), a `Record<K, V>` and a mapped type with no `readonly` (outside `Readonly<…>`), and a mapped type that
 * takes `readonly` away (`-readonly`): data is read-only, as a Rust binding without `mut` is, and the compiler then rejects every change to
 * it. A field that really changes carries a silencing comment with its reason, which is the field's `mut`. A file-local alias that takes
 * `readonly` away is one `mut` for its declaration, and each use of it counts again, so one comment buys no more than one changeable type;
 * such an alias is never exported, since every file that imported it would get changeable types. A mapped type indexed at once
 * (`{ [K in X]: … }[X]`, the way to build a union) is no value anyone holds and stays. @type {Rule} */
const mutableField = {
  meta: { type: "problem", docs: { description: "a property that is not readonly" } },
  create: (context) => {
    /** @type {Set<string>} */
    const loosening = new Set();
    /** @param {SyntaxNode} node */
    const report = (node) => {
      if (node.readonly !== true) context.report({ node, message: "A field can be changed by whoever holds the value: write it `readonly`, and return a new value where the code changed it." });
    };
    return {
      Program: (node) => {
        for (const name of looseningAliases(node)) loosening.add(name);
      },
      TSPropertySignature: report,
      TSIndexSignature: report,
      PropertyDefinition: report,
      TSMethodSignature: (node) => {
        if (node.kind === "method") context.report({ node, message: "A method in a type can be replaced by whoever holds the value: write it as a `readonly` property that holds a function." });
      },
      TSMappedType: (node) => {
        if (node.readonly === "-") context.report({ node, message: "`-readonly` makes every field changeable: keep the fields read-only, and return a new value where the code changed one." });
        else if (node.readonly !== true && node.readonly !== "+" && node.parent.type !== "TSIndexedAccessType")
          context.report({ node, message: "A mapped type's fields can be changed by whoever holds the value: write `{ readonly [K in …]: … }`." });
      },
      TSTypeReference: (node) => {
        const name = typeNameOf(node);
        if (name === "Record" && !readOnlyAround(node)) context.report({ node, message: "A `Record` lets whoever holds it set any key: write `Readonly<Record<K, V>>`." });
        if (loosening.has(name)) context.report({ node, message: `\`${name}\` takes \`readonly\` away from every field, so each use of it is a changeable value and counts as one.` });
      },
      ExportNamedDeclaration: (node) => {
        const name = node.declaration?.type === "TSTypeAliasDeclaration" ? node.declaration.id?.name : undefined;
        if (name !== undefined && loosening.has(name)) context.report({ node, message: `\`${name}\` takes \`readonly\` away: keep it in its file, so each file that changes a value pays for its own \`mut\`.` });
      },
    };
  },
};

/** The names of the built-in collections whose methods change them, each with what to write instead: the type that reads it only, or,
 * for those that have none, where it belongs. */
const NO_READ_ONLY_TYPE = "has no read-only type: keep it inside the function or the module that fills it, with its `mut`";
const MUTABLE_COLLECTIONS = new Map([
  ["Array", "write ReadonlyArray<T> or readonly T[]"],
  ["Map", "write ReadonlyMap<K, V>"],
  ["Set", "write ReadonlySet<T>"],
  ...["WeakMap", "WeakSet", "Int8Array", "Uint8Array", "Uint8ClampedArray", "Int16Array", "Uint16Array", "Int32Array", "Uint32Array", "Float32Array", "Float64Array", "BigInt64Array", "BigUint64Array"].map((name) => [name, NO_READ_ONLY_TYPE]),
]);

/** Whether an array type is the rest of a read-only tuple (`readonly [A, ...B[]]`), which the tuple's `readonly` already covers.
 * @param {SyntaxNode} node @returns {boolean} */
const restOfReadOnlyTuple = (node) => {
  /** @param {SyntaxNode} n @param {boolean} rest @returns {boolean} */
  const up = (n, rest) => {
    if (n.type === "TSRestType" || n.type === "TSNamedTupleMember") return up(n.parent, rest || n.type === "TSRestType");
    return rest && n.type === "TSTupleType" && readOnlyAround(n);
  };
  return up(node.parent, false);
};

/** An array, a tuple or a built-in collection written as a type that can be changed: `T[]`, `[A, B]`, `Array<T>`, `Map<K, V>`, `Set<T>`,
 * a WeakMap, a WeakSet, a typed array. A function that is handed one may push into the caller's value; the read-only type makes the
 * compiler refuse it. A collection built in place and changed there carries a silencing comment with its reason, its `mut`. @type {Rule} */
const mutableArray = {
  meta: { type: "problem", docs: { description: "an array, tuple or collection type that can be changed" } },
  create: (context) => ({
    TSArrayType: (node) => {
      if (!readOnlyAround(node) && !restOfReadOnlyTuple(node)) context.report({ node, message: "An array type lets whoever holds it push, splice or sort in place: write `readonly T[]`." });
    },
    TSTupleType: (node) => {
      if (!readOnlyAround(node)) context.report({ node, message: "A tuple type lets whoever holds it change its items: write `readonly [A, B]`." });
    },
    TSTypeReference: (node) => {
      const name = typeNameOf(node);
      const instead = MUTABLE_COLLECTIONS.get(name);
      if (instead !== undefined && !readOnlyAround(node)) context.report({ node, message: `${name} can be changed by whoever holds it: ${instead}.` });
    },
  }),
};

/** Whether a node marked optional is not a `?: never` field, which is how one shape of a union says it has no such field.
 * @param {SyntaxNode} node @returns {boolean} */
const optionalByChoice = (node) => node.optional === true && node.typeAnnotation?.typeAnnotation?.type !== "TSNeverKeyword";

/** A property, a parameter, a mapped type's field or a tuple's item that may be left out (`?`, `Partial<T>`): absence is a choice written
 * on purpose, as Rust's `Option` is, so a value that may be missing is `T | null` or a union of shapes, and a reader can't take a forgotten
 * field or argument for one left out. A `?: never` field stays: it is how one shape of a union says it has no such field. Turned on for the
 * engine, the schema's own types and site/app/lib in .oxlintrc.json. @type {Rule} */
const optionalField = {
  meta: { type: "problem", docs: { description: "an optional property or parameter" } },
  create: (context) => {
    const field = "A `?` field may be left out by mistake: write `T | null` and set it on purpose, or make each case its own shape in a union.";
    /** @param {SyntaxNode} node */
    const report = (node) => {
      if (optionalByChoice(node)) context.report({ node, message: field });
    };
    /** @param {SyntaxNode} node */
    const parameter = (node) => {
      if (node.optional === true) context.report({ node, message: "An optional parameter may be left out by mistake: take `T | null`, and have every caller pass it." });
    };
    return {
      TSPropertySignature: report,
      TSMethodSignature: report,
      PropertyDefinition: report,
      Identifier: parameter,
      ObjectPattern: parameter,
      ArrayPattern: parameter,
      TSMappedType: (node) => {
        if (node.optional === true || node.optional === "+") context.report({ node, message: field });
      },
      TSOptionalType: (node) => context.report({ node, message: "An optional tuple item may be left out by mistake: write `T | null` and set it on purpose." }),
      TSTypeReference: (node) => {
        if (typeNameOf(node) === "Partial") context.report({ node, message: "`Partial<T>` makes every field one that may be left out: name the fields that may be missing, each `T | null`." });
      },
    };
  },
};

/** The fields that tag a union's members in this code, and the names a tag is bound to when it is taken out of its value; a field
 * destructured under another name (`{ kind: k }`) binds a tag too. A comparison of one with a written string is a branch on a kind. */
const TAG_FIELDS = new Set(["kind", "k", "code", "form", "state", "status", "on", "run", "source", "part", "basis", "found", "reading", "outcome", "verdict", "shape", "standing", "unit", "side", "type", "mode"]);
const TAG_NAMES = new Set(["kind", "form", "state", "status", "outcome", "basis", "verdict", "shape", "standing"]);

/** The values whose `code`, `type` or `source` is a plain string, not a union's tag: an error (`e.code === "ENOENT"`) and a DOM event.
 * Syntax alone can't tell a union from a string, so this short list of the names they go by is what keeps them out. */
const PLAIN_STRING_OWNERS = new Set(["e", "err", "error", "cause", "event", "ev"]);

/** The wrappers that leave an expression's value as it is: brackets, `?.`, `!`, `as` and `satisfies`. */
const SAME_VALUE = new Set(["ParenthesizedExpression", "ChainExpression", "TSNonNullExpression", "TSAsExpression", "TSSatisfiesExpression", "TSTypeAssertion"]);

/** An expression without the wrappers that leave its value as it is. @param {SyntaxNode} node @returns {SyntaxNode} */
const bare = (node) => (SAME_VALUE.has(node.type) && node.expression !== undefined ? bare(node.expression) : node);

/** The text of a string written in the code, or null: a quoted string, or a template with nothing put in it. @param {SyntaxNode}
 * node @returns {string | null} */
const writtenText = (node) => {
  if (node.type === "Literal") return typeof node.value === "string" ? node.value : null;
  if (node.type === "TemplateLiteral" && node.expressions?.length === 0) return node.quasis?.[0]?.value.cooked ?? null;
  return null;
};

/** Whether a node names a kind: a written string but the empty one (which tests for text, not for a kind), or a constant written in
 * capitals (`KIND_A`). @param {SyntaxNode} node @returns {boolean} */
const namesKind = (node) => {
  const n = bare(node);
  const text = writtenText(n);
  return (text !== null && text !== "") || (n.type === "Identifier" && /^[A-Z][A-Z0-9_]+$/.test(n.name ?? ""));
};

/** The name a member expression reads, written or computed with a written string, or null. @param {SyntaxNode} node @returns {string | null} */
const fieldOf = (node) => {
  if (node.property === undefined) return null;
  if (node.computed === true) return writtenText(node.property);
  return node.property.type === "Identifier" ? (node.property.name ?? null) : null;
};

/** The equality operators a branch on a kind compares with. */
const EQUALITY = new Set(["===", "!==", "==", "!="]);

/** The array methods that select items by a test, whose callback's result is a selection, not a branch: `list.filter((x) => x.kind === "a")`. */
const SELECTING = new Set(["filter", "find", "findIndex", "findLast", "findLastIndex", "some", "every"]);

/** A statement that leaves at once with no value: `throw`, `continue` or a bare `return;`, alone or alone in a block. A `return` with a
 * value is a result, so an `if` that gives one is the first arm of a branch, not a guard. @param {SyntaxNode} node @returns {boolean} */
const leaves = (node) => {
  if (node.type === "ThrowStatement" || node.type === "ContinueStatement") return true;
  if (node.type === "ReturnStatement") return (node.argument ?? null) === null;
  const body = node.type === "BlockStatement" ? nodesOf(node.body) : [];
  return body.length === 1 && body.every(leaves);
};

/** A comparison of a union's tag with a kind anywhere it is written: in an `if`, a `? :`, a `while`, a `switch (true)` case, a `&&` that
 * runs or renders something, a constant (`const isA = x.kind === "a"`), a type predicate's result, and `[…].includes(x.kind)`. A branch on
 * a kind is a `switch` on the tag, which `typescript/switch-exhaustiveness-check` holds to every member, as Rust's `match` is, so a new kind
 * fails to compile where it is not handled. A tag is a field in TAG_FIELDS (through `?.`, `!`, `as`, brackets), a binding in TAG_NAMES, or a
 * binding destructured from a tag field. Two forms choose no behaviour by kind and stay: the result of a callback handed to an array
 * method that selects items (`list.filter((x) => x.kind === "a")`); and a guard that leaves with no value unless the value is one kind or
 * one of a few (`if (x.kind !== "a") return;`, `continue` or `throw`, with no `else`: its tag tests joined by `||`, a run of them on one tag
 * joined by `&&`, or `!list.includes(x.kind)`), after which the code handles those kinds only. @type {Rule} */
const kindIf = {
  meta: { type: "problem", docs: { description: "a comparison of a union's tag with a kind outside a switch" } },
  create: (context) => {
    const message = "A branch on a kind is a `switch` on its tag, so the compiler shows every place a new kind must be handled.";
    /** @type {Set<string>} */
    const bound = new Set();
    /** @type {WeakSet<SyntaxNode>} */
    const guarded = new WeakSet();

    /** Whether an expression reads a tag. @param {SyntaxNode} node @returns {boolean} */
    const readsTag = (node) => {
      const n = bare(node);
      if (n.type === "Identifier") return TAG_NAMES.has(n.name ?? "") || bound.has(n.name ?? "");
      if (n.type !== "MemberExpression" || n.object === undefined) return false;
      const owner = bare(n.object);
      const field = fieldOf(n);
      return field !== null && TAG_FIELDS.has(field) && !(owner.type === "Identifier" && PLAIN_STRING_OWNERS.has(owner.name ?? ""));
    };

    /** The tag a node compares with a kind, or null: one side of `===`, `!==`, `==` or `!=`. @param {SyntaxNode} node @returns {SyntaxNode | null} */
    const comparedTag = (node) => {
      const { left, right, operator = "" } = node;
      if (node.type !== "BinaryExpression" || !EQUALITY.has(operator) || left === undefined || right === undefined) return null;
      if (readsTag(left) && namesKind(right)) return left;
      return readsTag(right) && namesKind(left) ? right : null;
    };

    /** Whether a node is `<list>.includes(<tag>)`. @param {SyntaxNode} node @returns {boolean} */
    const includesTag = (node) => {
      const callee = node.type === "CallExpression" && node.callee !== undefined ? bare(node.callee) : null;
      const first = nodesOf(node.arguments).at(0);
      return callee?.type === "MemberExpression" && fieldOf(callee) === "includes" && first !== undefined && readsTag(first);
    };

    /** The tag of each comparison in a run of tag inequalities joined by `&&` (`x.kind !== "a" && x.kind !== "b"`), or null where the run
     * holds anything else. @param {SyntaxNode} node @returns {string[] | null} */
    const inequalities = (node) => {
      const { left, right, operator = "" } = node;
      if (node.type === "LogicalExpression" && operator === "&&" && left !== undefined && right !== undefined) {
        const l = inequalities(left);
        const r = inequalities(right);
        return l === null || r === null ? null : [...l, ...r];
      }
      const tag = comparedTag(node);
      return tag !== null && operator.startsWith("!") ? [context.sourceCode.getText(bare(tag))] : null;
    };

    /** Whether a condition is tag inequalities alone joined by `&&`, all on one tag: true unless the value is one of those kinds.
     * @param {SyntaxNode} node @returns {boolean} */
    const onlyInequalitiesOfOne = (node) => {
      const tags = inequalities(node);
      return tags !== null && new Set(tags).size === 1;
    };

    /** Each comparison of a tag with a kind in a condition, reached through `&&`, `||`, `!` and brackets, with whether it is a guard's:
     * a `!==` reached through `||` or through a run of inequalities on one tag joined by `&&`, and `!list.includes(tag)`. @param {SyntaxNode}
     * node @param {boolean} guarding whether the way down to `node` keeps a guard @returns {SyntaxNode[]} the comparisons that are a guard's */
    const guardTests = (node, guarding) => {
      const n = bare(node);
      const { left, right, argument, operator = "" } = n;
      if (n.type === "LogicalExpression" && left !== undefined && right !== undefined) {
        const keeps = guarding && (operator === "||" || onlyInequalitiesOfOne(n));
        return [...guardTests(left, keeps), ...guardTests(right, keeps)];
      }
      if (n.type === "UnaryExpression" && operator === "!" && argument !== undefined && argument !== null) {
        const inner = bare(argument);
        return guarding && includesTag(inner) ? [inner] : [];
      }
      return guarding && operator.startsWith("!") && comparedTag(n) !== null ? [n] : [];
    };

    /** Whether a comparison's value is the result of a callback handed to an array method that selects items, through `&&`, `||`, `!`
     * and brackets. @param {SyntaxNode} node @returns {boolean} */
    const selects = (node) => {
      const up = node.parent;
      if (up.type === "LogicalExpression" || (up.type === "UnaryExpression" && up.operator === "!") || SAME_VALUE.has(up.type)) return selects(up);
      const returned = up.type === "ReturnStatement" && up.parent.type === "BlockStatement";
      const fn = returned ? up.parent.parent : up;
      if (fn.type !== "ArrowFunctionExpression" && fn.type !== "FunctionExpression") return false;
      if (!returned && fn.body !== node) return false;
      const call = fn.parent;
      const callee = call.type === "CallExpression" && call.callee !== undefined ? bare(call.callee) : null;
      return callee?.type === "MemberExpression" && SELECTING.has(fieldOf(callee) ?? "") && nodesOf(call.arguments).includes(fn);
    };

    /** @param {SyntaxNode} node */
    const check = (node) => {
      if (!guarded.has(node) && !selects(node)) context.report({ node, message });
    };

    return {
      Property: (node) => {
        const key = node.key === undefined ? null : node.key.type === "Identifier" && node.computed !== true ? (node.key.name ?? null) : writtenText(node.key);
        const value = isSyntaxNode(node.value) && node.value.type === "AssignmentPattern" ? node.value.left : node.value;
        if (node.parent.type === "ObjectPattern" && key !== null && TAG_FIELDS.has(key) && isSyntaxNode(value) && value.type === "Identifier") bound.add(value.name ?? "");
      },
      IfStatement: (node) => {
        const guard = (node.alternate ?? null) === null && node.consequent !== undefined && leaves(node.consequent);
        if (guard && node.test !== undefined) for (const t of guardTests(node.test, true)) guarded.add(t);
      },
      BinaryExpression: (node) => {
        if (comparedTag(node) !== null) check(node);
      },
      CallExpression: (node) => {
        if (includesTag(node)) check(node);
      },
    };
  },
};

export default {
  meta: { name: "finance" },
  rules: {
    "in-dynamic-key": inDynamicKey,
    "default-param": defaultParam,
    "number-of-value": numberOfValue,
    "no-let": noLet,
    "no-classes": noClasses,
    "no-throw-statements": noThrow,
    "no-try-statements": noTry,
    "disable-comment": disableComment,
    "disable-reason": disableReason,
    "storage-at-edge": storageAtEdge,
    "percent-scale": percentScale,
    "brand-assertion": brandAssertion,
    overload,
    "brand-at-home": brandAtHome,
    "no-rejection": noRejection,
    // immutable by default, absence on purpose, a kind matched by a switch
    "mutable-field": mutableField,
    "mutable-array": mutableArray,
    "optional-field": optionalField,
    "kind-if": kindIf,
  },
};
