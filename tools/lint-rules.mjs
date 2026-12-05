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

/** @typedef {{ type: string, name?: string, value?: unknown, computed?: boolean, parent?: EsNode, object?: EsNode, property?: EsNode, key?: EsNode, callee?: EsNode }} EsNode A syntax node, as much of it as these rules read. */
/** @typedef {{ report(found: { node: EsNode, message: string }): void }} RuleContext What these rules use of a rule's context. */

/** The names that reach the browser's storage: the two stores, and a store's calls. */
const STORAGE_NAMES = new Set(["localStorage", "sessionStorage"]);
const STORAGE_CALLS = new Set(["getItem", "setItem", "removeItem"]);

/** Whether a node is an identifier of one of `names`. @param {EsNode | undefined} node @param {Set<string>} names @returns {boolean} */
const named = (node, names) => node?.type === "Identifier" && names.has(node.name ?? "");

/** The browser's storage reached outside the edge (site/app/lib/edge.ts): storage can fail anywhere, so it goes through the edge's helpers,
 * which hand each failure on as a Result. A store named, as a global or a property, and a call of a store's method each count; a key of
 * that name in an object or a type written here does not. */
const storageAtEdge = {
  meta: { type: "problem", docs: { description: "the browser's storage outside the edge's helpers" } },
  create: (/** @type {RuleContext} */ context) => {
    const message = "Storage can fail anywhere: reach it through the edge's helpers (storeOf, readStorage, writeStorage, removeStorage), which return a Result.";
    return {
      Identifier(/** @type {EsNode} */ node) {
        if (!named(node, STORAGE_NAMES)) return;
        const up = node.parent;
        const isKey = (up?.type === "Property" && up.key === node && up.computed !== true) || up?.type === "TSPropertySignature";
        if (!isKey) context.report({ node, message });
      },
      CallExpression(/** @type {EsNode} */ node) {
        const callee = node.callee;
        if (callee?.type === "MemberExpression" && callee.computed !== true && named(callee.property, STORAGE_CALLS)) context.report({ node, message });
      },
    };
  },
};

/** Whether a node is the number 100 written in the code. @param {EsNode | undefined} node @returns {boolean} */
const isHundred = (node) => node?.type === "Literal" && node.value === 100;

/** A bare `/ 100` or `* 100`: a percent turned into a fraction, a fraction into a percent, or cents into dollars, with no name for the change.
 * The change goes through the function that names it (`fractionOf`, `percentOf`, `unitsOfCents`, packages/schema/src/brands.ts), whose
 * types say which unit goes in and which comes out. */
const percentScale = {
  meta: { type: "problem", docs: { description: "a bare / 100 or * 100" } },
  create: (/** @type {RuleContext} */ context) => {
    const message = "A bare / 100 or * 100 changes a unit without naming it: use fractionOf, percentOf or unitsOfCents (packages/schema/src/brands.ts).";
    return {
      BinaryExpression(/** @type {EsNode & { operator: string, left: EsNode, right: EsNode }} */ node) {
        if ((node.operator === "/" && isHundred(node.right)) || (node.operator === "*" && (isHundred(node.left) || isHundred(node.right)))) context.report({ node, message });
      },
      AssignmentExpression(/** @type {EsNode & { operator: string, right: EsNode }} */ node) {
        if ((node.operator === "/=" || node.operator === "*=") && isHundred(node.right)) context.report({ node, message });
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
 * A cast to a brand (`as Percent`, `<Percent>x`) or a type guard that says a value is one (`(n): n is Percent`), outside the brand's own
 * module: a brand is made only by its parser, so a value that has one has been checked. The option `brands` names each brand's module,
 * `{ "Percent": "packages/schema/src/brands.ts" }`; tests/lint-rules.test.ts holds the list to the brands those modules declare.
 */
const brandAssertion = {
  meta: { type: "problem", docs: { description: "a cast to a brand outside its module" }, schema: [{ type: "object" }] },
  create: (/** @type {RuleContext & { filename: string, options: { brands?: Record<string, string> }[] }} */ context) => {
    const homes = context.options[0]?.brands ?? {};
    const file = context.filename.replace(/\\/g, "/");
    const brands = new Set(Object.keys(homes).filter((b) => !file.endsWith(`/${homes[b] ?? ""}`) && file !== homes[b]));
    /** @param {EsNode} node @param {unknown} type */
    const check = (node, type) => {
      for (const b of brandsIn(type, brands, new Set()))
        context.report({ node, message: `${b} is made only by its parser in ${homes[b] ?? "its module"}: parse the value there, or use a conversion it names, never a cast.` });
    };
    return {
      TSAsExpression: (/** @type {EsNode & { typeAnnotation: unknown }} */ node) => check(node, node.typeAnnotation),
      TSTypeAssertion: (/** @type {EsNode & { typeAnnotation: unknown }} */ node) => check(node, node.typeAnnotation),
      TSTypePredicate: (/** @type {EsNode & { typeAnnotation: unknown }} */ node) => check(node, node.typeAnnotation),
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
  },
};
