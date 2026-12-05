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
const silencing = (comment) => {
  const text = comment.value.replace(/^[\s*]*/, "");
  return /^(?:oxlint|eslint)-disable(?:-next-line|-line)?\b/.test(text) ? text : null;
};

/** Each comment that silences a rule: each is an escape hatch, as Rust's `unsafe` block is, so their count is a ratchet. */
const disableComment = {
  meta: { type: "problem", docs: { description: "a comment that silences a rule" } },
  create: (context) => ({
    Program() {
      for (const comment of context.sourceCode.getAllComments())
        if (silencing(comment) !== null) context.report({ loc: comment.loc, message: "A comment that silences a rule is an unsafe block, and their count only goes down: fix the code instead." });
    },
  }),
};

/** A comment that silences a rule without the reason after ` -- `, which says what the compiler or the rule can't see. */
const disableReason = {
  meta: { type: "problem", docs: { description: "a silencing comment with no reason" } },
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
  },
};
