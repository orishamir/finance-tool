/**
 * The browser's edges, where the site meets what throws by design: the device's storage, the clipboard and a fetched file. Storage can
 * fail anywhere (private mode, a full disk, Safari with storage blocked, where reading `window.localStorage` itself throws): each helper
 * hands the failure on as a `Result`, which the caller reads as "not saved" and keeps working. .oxlintrc.json lets `try` stand only in the
 * edge modules, this one and the schema's (`parseJson`, `parseUrl`, `decodeComponent`, `settled`).
 */
import { err, ok, settled, type Result } from "@finance-tool/schema";
import type { z } from "zod";

/** What was thrown, as an Error: JavaScript lets anything be thrown, and a caller reads one shape. */
const failure = (thrown: unknown): Error => (thrown instanceof Error ? thrown : new Error(String(thrown)));

/** The browser's two stores: the device's (`localStorage`) and the tab's (`sessionStorage`). */
type StoreName = "local" | "session";

/** What the helpers use of a store: a test hands in its own. */
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** The browser's store of that name, or why there is none: no window (the build's render), or a browser that keeps nothing. */
export function storeOf(name: StoreName): Result<Storage, Error> {
  try {
    if (typeof window === "undefined") return err(new Error("no window: the page is being built"));
    return ok(name === "local" ? window.localStorage : window.sessionStorage);
  } catch (e) {
    return err(failure(e));
  }
}

/** The text a store keeps under `key`, null where it keeps none, or why it could not be read. */
export function readStorage(store: Store, key: string): Result<string | null, Error> {
  try {
    return ok(store.getItem(key));
  } catch (e) {
    return err(failure(e));
  }
}

/** Keeps `text` under `key`, or says why the store refused it (a full disk, private mode). */
export function writeStorage(store: Store, key: string, text: string): Result<null, Error> {
  try {
    store.setItem(key, text);
    return ok(null);
  } catch (e) {
    return err(failure(e));
  }
}

/** Removes `key` from the store, or says why it could not. */
export function removeStorage(store: Store, key: string): Result<null, Error> {
  try {
    store.removeItem(key);
    return ok(null);
  } catch (e) {
    return err(failure(e));
  }
}

/** Puts `text` on the clipboard, or says why not: no permission, or a page not served securely, where the clipboard is missing. */
export const writeClipboard = (text: string): Promise<Result<void, Error>> => settled(() => navigator.clipboard.writeText(text));

/**
 * Why a fetched file was not read: the connection dropped, or the body was cut short or is not JSON (`network`), the server answered with an error
 * (`status`), or the file is not the shape its schema says (`shape`).
 */
export type FetchFailure = { readonly kind: "network"; readonly cause: Error } | { readonly kind: "status"; readonly status: number } | { readonly kind: "shape"; readonly cause: z.ZodError };

/** A file fetched and read as JSON, checked by its schema: its value, or why it was not read. */
export async function fetchJson<T>(url: string, schema: z.ZodType<T>): Promise<Result<T, FetchFailure>> {
  const response = await settled(() => fetch(url));
  if (!response.ok) return err({ kind: "network", cause: response.error });
  if (!response.value.ok) return err({ kind: "status", status: response.value.status });
  const body = await settled((): Promise<unknown> => response.value.json());
  if (!body.ok) return err({ kind: "network", cause: body.error });
  const parsed = schema.safeParse(body.value);
  return parsed.success ? ok(parsed.data) : err({ kind: "shape", cause: parsed.error });
}
