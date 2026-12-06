/**
 * The one door a panic goes through, as Rust's `unreachable!` and `assert!` are: a broken promise of the code, which no caller can handle,
 * never an expected failure (that is a `Result`, ./result.ts). This module is the only one .oxlintrc.json lets throw; each panic names the
 * promise that broke. It lives in the schema, the one package the engine and the site both import.
 */

/** A value the types say can't exist: only an unchecked cast lets one through. Throws with `why` and the value named. */
export function unreachable(x: never, why: string): never {
  throw new Error(`${why}: ${JSON.stringify(x)}`);
}

/** A promise the code makes and the types can't hold: throws with `why` where `cond` is false, and lets the compiler read it as true after. */
export function invariant(cond: boolean, why: string): asserts cond {
  if (!cond) throw new Error(why);
}

/**
 * A value the code promises is there, as Rust's `expect` is: returns `x` where it is neither null nor undefined, and otherwise throws with
 * `why`, the promise that broke. It stands where `x!` would tell the compiler the same thing and check nothing.
 */
export function defined<T>(x: T | null | undefined, why: string): T {
  if (x === null || x === undefined) throw new Error(`${why}: ${String(x)}`);
  return x;
}

/**
 * The end of a `switch` over a union's kind (guidelines/code.md, "Types"): `default: return assertNever(x)` compiles only while every
 * member has its own case, so a new kind fails to compile wherever it isn't handled. It is `unreachable`, with the one reason a switch's
 * end has.
 */
export const assertNever = (x: never): never => unreachable(x, "a case no branch handles");
