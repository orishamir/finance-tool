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
 * The end of a `switch` over a union's kind (guidelines/code.md, "Types"): `default: return assertNever(x)` compiles only while every
 * member has its own case, so a new kind fails to compile wherever it isn't handled. It is `unreachable`, with the one reason a switch's
 * end has.
 */
export const assertNever = (x: never): never => unreachable(x, "a case no branch handles");
