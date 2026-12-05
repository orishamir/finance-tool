/**
 * An outcome the caller must look at, as Rust's `Result` is (guidelines/code.md, "Expected failures are values"): the value, or the error
 * that stood in its way. It is plain read-only data, never a class, so it crosses `structuredClone` and `postMessage` to the worker whole,
 * and the compiler reads `value` only behind `ok === true`. It lives in the schema, the one package the engine and the site both import.
 */
export type Result<T, E> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: E };

/** The value, as a `Result` that holds it. */
export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });

/** The error, as a `Result` that holds it. */
export const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

/** The value through `f`, or the error as it was. */
export const mapResult = <T, U, E>(r: Result<T, E>, f: (value: T) => U): Result<U, E> => (r.ok ? ok(f(r.value)) : r);

/** The next step's `Result` on the value, or the error as it was: steps that each may fail, one after another. */
export const andThen = <T, U, E, F>(r: Result<T, E>, f: (value: T) => Result<U, F>): Result<U, E | F> => (r.ok ? f(r.value) : r);
