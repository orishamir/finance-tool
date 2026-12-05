/**
 * The edges where the code meets what throws by design: text read as JSON or as an address, an address's escapes, and a promise that may
 * reject. Each hands its failure on as a `Result` (./result.ts), so the code behind it never catches; .oxlintrc.json lets `try` stand
 * only in the edge modules, this one and the site's (site/app/lib/edge.ts). It lives in the schema, so the engine, the site and the
 * pipeline share one of each.
 */
import { err, ok, type Result } from "./result.ts";

/** What was thrown, as an Error: JavaScript lets anything be thrown, and a caller reads one shape. */
const failure = (thrown: unknown): Error => (thrown instanceof Error ? thrown : new Error(String(thrown)));

/** Text read as JSON: the value, `unknown` until a schema parses it, or the parser's error. */
export function parseJson(text: string): Result<unknown, Error> {
  try {
    const value: unknown = JSON.parse(text);
    return ok(value);
  } catch (e) {
    return err(failure(e));
  }
}

/** Text read as an absolute address, or why it is not one. */
export function parseUrl(text: string): Result<URL, Error> {
  try {
    return ok(new URL(text));
  } catch (e) {
    return err(failure(e));
  }
}

/** An address's part with its escapes read (`decodeURIComponent`), or why it is not one: a lone `%` or a broken sequence. */
export function decodeComponent(text: string): Result<string, Error> {
  try {
    return ok(decodeURIComponent(text));
  } catch (e) {
    return err(failure(e));
  }
}

/** A whole address with its escapes read (`decodeURI`), or why it is not one. */
export function decodeAddress(text: string): Result<string, Error> {
  try {
    return ok(decodeURI(text));
  } catch (e) {
    return err(failure(e));
  }
}

/** A promise's outcome as a `Result`: what it resolved to, or what it rejected with. A step that throws before it settles is its rejection. */
export const settled = <T>(start: () => Promise<T>): Promise<Result<T, Error>> =>
  Promise.resolve()
    .then(start)
    .then(
      (value) => ok(value),
      (e: unknown) => err(failure(e)),
    );
