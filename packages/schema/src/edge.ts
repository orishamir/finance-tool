/**
 * The edges where the code meets what throws by design: text read as JSON or as an address, an address's escapes, and a promise that may
 * reject. Each hands its failure on as a `Result` (./result.ts), so the code behind it never catches; .oxlintrc.json lets `try` stand
 * only in the edge modules, this one and the site's (site/app/lib/edge.ts). It lives in the schema, so the engine, the site and the
 * pipeline share one of each.
 */
import { err, ok, type Result } from "./result.ts";

/** What a call threw, as plain data that a copy keeps whole: its name (`SyntaxError`, `QuotaExceededError`, `AbortError`) and its words. */
export type Thrown = { readonly name: string; readonly message: string };

/** What was thrown, read as `Thrown`: JavaScript lets anything be thrown, an Error or not. */
export const thrown = (e: unknown): Thrown => (e instanceof Error ? { name: e.name, message: e.message } : { name: "thrown", message: String(e) });

/** Text read as JSON: the value, `unknown` until a schema parses it, or the parser's error. */
export function parseJson(text: string): Result<unknown, Thrown> {
  try {
    const value: unknown = JSON.parse(text);
    return ok(value);
  } catch (e) {
    return err(thrown(e));
  }
}

/** Text read as an absolute address, or why it is not one. */
export function parseUrl(text: string): Result<URL, Thrown> {
  try {
    return ok(new URL(text));
  } catch (e) {
    return err(thrown(e));
  }
}

/** An address's part with its escapes read (`decodeURIComponent`), or why it is not one: a lone `%` or a broken sequence. */
export function decodeComponent(text: string): Result<string, Thrown> {
  try {
    return ok(decodeURIComponent(text));
  } catch (e) {
    return err(thrown(e));
  }
}

/** A whole address with its escapes read (`decodeURI`), or why it is not one. */
export function decodeAddress(text: string): Result<string, Thrown> {
  try {
    return ok(decodeURI(text));
  } catch (e) {
    return err(thrown(e));
  }
}

/**
 * A promise's outcome as a `Result`: what it resolved to, or what it rejected with. `start` runs on the next microtask, so a step that
 * throws before its promise settles is its rejection too. A call the browser allows only in a tap's own turn (the clipboard, the share
 * sheet) goes through the site's edge instead, which starts it at once (site/app/lib/edge.ts).
 */
export const settled = <T>(start: () => Promise<T>): Promise<Result<T, Thrown>> =>
  Promise.resolve()
    .then(start)
    .then(
      (value) => ok(value),
      (e: unknown) => err(thrown(e)),
    );
