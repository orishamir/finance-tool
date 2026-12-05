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

// ---- Immutable by default, absence on purpose, a kind matched by a switch -------------------------------------------------------------
// Rust's `let` without `mut`, its lack of an implicit Option, and its `match`: each a ratchet in tools/lint-baseline.json. The rules here
// read their nodes through the types below, so their own code holds no value of type `any`.

/**
 * The parts of a syntax node the rules below read, as Oxlint gives them; each field is there only on the kinds of node that have it.
 * @typedef {object} SyntaxNode
 * @property {string} type
 * @property {SyntaxNode} parent
 * @property {boolean | string} [readonly]
 * @property {boolean} [optional]
 * @property {SyntaxNode} [typeAnnotation]
 * @property {unknown} [value]
 * @property {boolean} [computed]
 * @property {SyntaxNode} [left]
 * @property {SyntaxNode} [right]
 * @property {SyntaxNode} [argument]
 * @property {SyntaxNode} [expression]
 * @property {SyntaxNode} [property]
 * @property {SyntaxNode} [test]
 * @property {SyntaxNode} [consequent]
 * @property {SyntaxNode | null} [alternate]
 * @property {SyntaxNode[]} [body]
 * @property {SyntaxNode[]} [expressions]
 * @property {{ value: { cooked: string } }[]} [quasis]
 * @property {string} [operator]
 * @property {string} [name]
 * @property {SyntaxNode} [typeName]
 */

/** What a rule reports a finding through. @typedef {{ report: (finding: { node: SyntaxNode, message: string }) => void }} RuleContext */

/** A rule: what it is, and the function that gives its handler for each kind of node. @typedef {{ meta: { type: string, docs: { description:
 * string } }, create: (context: RuleContext) => Record<string, (node: SyntaxNode) => void> }} Rule */

/** A property of a type literal or an interface that is not `readonly`, an index signature among them, and a mapped type that takes
 * `readonly` away (`-readonly`): data is read-only, as a Rust binding without `mut` is, and the compiler then rejects every change to it. A
 * field that really changes carries a silencing comment with its reason, which is the field's `mut`. @type {Rule} */
const mutableField = {
  meta: { type: "problem", docs: { description: "a property that is not readonly" } },
  create: (context) => {
    /** @param {SyntaxNode} node */
    const report = (node) => {
      if (node.readonly !== true) context.report({ node, message: "A field can be changed by whoever holds the value: write it `readonly`, and return a new value where the code changed it." });
    };
    return {
      TSPropertySignature: report,
      TSIndexSignature: report,
      TSMappedType: (node) => {
        if (node.readonly === "-") context.report({ node, message: "`-readonly` makes every field changeable: keep the fields read-only, and return a new value where the code changed one." });
      },
    };
  },
};

/** The names of the built-in collections whose methods change them, each with the type that reads it only. */
const MUTABLE_COLLECTIONS = new Map([
  ["Array", "ReadonlyArray<T> or readonly T[]"],
  ["Map", "ReadonlyMap<K, V>"],
  ["Set", "ReadonlySet<T>"],
]);

/** The name a type reference is written with, or "" for a qualified one (`React.Ref`). @param {SyntaxNode} node @returns {string} */
const typeNameOf = (node) => (node.typeName?.type === "Identifier" ? (node.typeName.name ?? "") : "");

/** Whether a type sits inside `readonly …` or `Readonly<…>`, which already makes an array or a tuple read-only. @param {SyntaxNode} node
 * @returns {boolean} */
const readOnlyAround = (node) =>
  (node.parent.type === "TSTypeOperator" && node.parent.operator === "readonly") ||
  (node.parent.type === "TSTypeParameterInstantiation" && node.parent.parent.type === "TSTypeReference" && typeNameOf(node.parent.parent) === "Readonly");

/** An array, a tuple, a Map or a Set written as a type that can be changed: `T[]`, `[A, B]`, `Array<T>`, `Map<K, V>`, `Set<T>`. A
 * function that is handed one may push into the caller's value; the read-only type makes the compiler refuse it. A collection built in
 * place and changed there carries a silencing comment with its reason, its `mut`. @type {Rule} */
const mutableArray = {
  meta: { type: "problem", docs: { description: "an array, tuple, Map or Set type that can be changed" } },
  create: (context) => {
    /** @param {SyntaxNode} node @param {string} message */
    const report = (node, message) => {
      if (!readOnlyAround(node)) context.report({ node, message });
    };
    return {
      TSArrayType: (node) => report(node, "An array type lets whoever holds it push, splice or sort in place: write `readonly T[]`."),
      TSTupleType: (node) => report(node, "A tuple type lets whoever holds it change its items: write `readonly [A, B]`."),
      TSTypeReference: (node) => {
        const name = typeNameOf(node);
        const instead = MUTABLE_COLLECTIONS.get(name);
        if (instead !== undefined) context.report({ node, message: `${name} can be changed by whoever holds it: write ${instead}.` });
      },
    };
  },
};

/** A property marked `?`: absence is a choice written on purpose, as Rust's `Option` is, so a value that may be missing is `T | null`
 * or a union of shapes, and a reader can't take a forgotten field for one left out. A `?: never` field stays: it is how one shape of a
 * union says it has no such field. Turned on for the engine, the schema's own types and site/app/lib in .oxlintrc.json. @type {Rule} */
const optionalField = {
  meta: { type: "problem", docs: { description: "an optional property" } },
  create: (context) => {
    /** @param {SyntaxNode} node */
    const report = (node) => {
      if (node.optional === true && node.typeAnnotation?.typeAnnotation?.type !== "TSNeverKeyword") context.report({ node, message: "A `?` field may be left out by mistake: write `T | null` and set it on purpose, or make each case its own shape in a union." });
    };
    return { TSPropertySignature: report, TSMethodSignature: report };
  },
};

/** The fields that tag a union's members in this code, and the names a tag is bound to when it is taken out of its value. A comparison
 * of one with a written string is a branch on a kind. */
const TAG_FIELDS = new Set(["kind", "k", "code", "form", "state", "status", "on", "run", "source", "part", "basis", "found", "reading", "outcome", "verdict", "shape", "standing"]);
const TAG_NAMES = new Set(["kind", "form", "state", "status", "outcome", "basis", "verdict", "shape", "standing"]);

/** The text of a string written in the code, or null: a quoted string, or a template with nothing put in it. @param {SyntaxNode}
 * node @returns {string | null} */
const writtenText = (node) => {
  if (node.type === "Literal") return typeof node.value === "string" ? node.value : null;
  if (node.type === "TemplateLiteral" && node.expressions?.length === 0) return node.quasis?.[0]?.value.cooked ?? null;
  return null;
};

/** Whether a node is a written string that could name a kind: any but the empty one, which tests for text, not for a kind.
 * @param {SyntaxNode} node @returns {boolean} */
const isWrittenTag = (node) => {
  const text = writtenText(node);
  return text !== null && text !== "";
};

/** Whether an expression reads a tag: `x.kind`, `x?.kind`, `x["kind"]` or a binding named `kind`. @param {SyntaxNode} node @returns {boolean} */
const readsTag = (node) => {
  const n = (node.type === "ChainExpression" || node.type === "TSNonNullExpression" ? node.expression : node) ?? node;
  if (n.type === "Identifier") return TAG_NAMES.has(n.name ?? "");
  if (n.type !== "MemberExpression" || n.property === undefined) return false;
  const field = n.computed === true ? writtenText(n.property) : n.property.type === "Identifier" ? (n.property.name ?? null) : null;
  return field !== null && TAG_FIELDS.has(field);
};

/** A comparison of a tag with a written string, and whether it is a guard's. @typedef {{ node: SyntaxNode, guard: boolean }} TagTest */

/** Whether a node compares a tag with a written string. @param {SyntaxNode} node @returns {boolean} */
const isTagTest = (node) => {
  const { left, right, operator = "" } = node;
  if (node.type !== "BinaryExpression" || !["===", "!==", "==", "!="].includes(operator) || left === undefined || right === undefined) return false;
  return (readsTag(left) && isWrittenTag(right)) || (readsTag(right) && isWrittenTag(left));
};

/** Whether a condition is tag inequalities alone joined by `&&` (`x.kind !== "a" && x.kind !== "b"`): true unless the value is one of
 * those kinds. @param {SyntaxNode} node @returns {boolean} */
const onlyTagInequalities = (node) => {
  const { left, right, operator = "" } = node;
  if (node.type === "LogicalExpression" && operator === "&&" && left !== undefined && right !== undefined) return onlyTagInequalities(left) && onlyTagInequalities(right);
  return isTagTest(node) && operator.startsWith("!");
};

/** Each comparison of a tag with a written string in a condition, reached through `&&`, `||`, `!` and brackets, with whether it is a
 * guard's: a `!==` reached through `||`, or through a run of tag inequalities joined by `&&`. A comparison inside a call or a function in
 * the condition (`list.some((x) => x.kind === "a")`) is not this branch's. @param {SyntaxNode} node @param {boolean} guarding whether the
 * way down to `node` keeps a guard @returns {TagTest[]} */
const tagTests = (node, guarding) => {
  const { left, right, argument, operator = "" } = node;
  if (node.type === "LogicalExpression" && left !== undefined && right !== undefined) {
    const keeps = guarding && (operator === "||" || onlyTagInequalities(node));
    return [...tagTests(left, keeps), ...tagTests(right, keeps)];
  }
  if (node.type === "UnaryExpression" && operator === "!" && argument !== undefined) return tagTests(argument, false);
  return isTagTest(node) ? [{ node, guard: guarding && operator.startsWith("!") }] : [];
};

/** A statement that leaves at once: `return`, `throw` or `continue`, alone or alone in a block. @param {SyntaxNode} node @returns {boolean} */
const leaves = (node) => {
  if (["ReturnStatement", "ThrowStatement", "ContinueStatement"].includes(node.type)) return true;
  const body = node.type === "BlockStatement" ? (node.body ?? []) : [];
  return body.length === 1 && body.every(leaves);
};

/** An `if` or a `? :` whose condition compares a tag with a written string: a branch on a kind is a `switch` on the tag, which
 * `typescript/switch-exhaustiveness-check` holds to every member, as Rust's `match` is, so a new kind fails to compile where it is not
 * handled. Two forms choose no behaviour by kind and stay: a callback that selects one kind (`list.filter((x) => x.kind === "a")`), which is
 * not a condition here; and a guard that leaves unless the value is one kind or one of a few (`if (x.kind !== "a") return`, `continue` or
 * `throw`, with no `else`: its tag tests joined by `||`, or a run of them on one value joined by `&&`), after which the code handles those
 * kinds only. @type {Rule} */
const kindIf = {
  meta: { type: "problem", docs: { description: "an if or a ternary on a union's tag" } },
  create: (context) => {
    const message = "A branch on a kind is a `switch` on its tag, so the compiler shows every place a new kind must be handled.";
    return {
      IfStatement: (node) => {
        const guard = node.alternate === null && node.consequent !== undefined && leaves(node.consequent);
        if (node.test !== undefined) for (const t of tagTests(node.test, true)) if (!(guard && t.guard)) context.report({ node: t.node, message });
      },
      ConditionalExpression: (node) => {
        if (node.test !== undefined) for (const t of tagTests(node.test, true)) context.report({ node: t.node, message });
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
    // immutable by default, absence on purpose, a kind matched by a switch
    "mutable-field": mutableField,
    "mutable-array": mutableArray,
    "optional-field": optionalField,
    "kind-if": kindIf,
  },
};
