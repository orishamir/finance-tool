/**
 * The browser's edges, where the site meets what throws by design: the device's storage, the clipboard and a fetched file. Storage can
 * fail anywhere (private mode, a full disk, Safari with storage blocked, where reading `window.localStorage` itself throws): each helper
 * hands the failure on as a `Result`, which the caller reads as "not saved" and keeps working. .oxlintrc.json lets `try` stand only in the
 * edge modules, this one and the schema's (`parseJson`, `parseUrl`, `decodeComponent`, `settled`).
 */
import { err, ok, settled, thrown, type Result, type Thrown } from "@finance-tool/schema";
import type { z } from "zod";

/** The browser's two stores: the device's (`localStorage`) and the tab's (`sessionStorage`). */
type StoreName = "local" | "session";

/** What a store is built over: the browser's, or one a test hands in (which may have no `clear`). */
type RawStore = Pick<Storage, "getItem" | "setItem" | "removeItem"> & Partial<Pick<Storage, "clear">>;

/**
 * A store as the site uses it: each call returns a `Result`, the store's refusal as plain data, and the browser's `Storage` itself never
 * leaves this module (finance/storage-at-edge fails a store named anywhere else).
 */
export interface Store {
  /** The text kept under `key`, null where none is kept, or why it could not be read. */
  readonly get: (key: string) => Result<string | null, Thrown>;
  /** Keeps `text` under `key`, or says why the store refused it (a full disk, private mode). */
  readonly set: (key: string, text: string) => Result<null, Thrown>;
  /** Removes `key`, or says why it could not. */
  readonly remove: (key: string) => Result<null, Thrown>;
  /** Removes every key, or says why it could not. */
  readonly clear: () => Result<null, Thrown>;
}

/** A call on the store, its throw turned into the error it means. */
function attempt<T>(call: () => T): Result<T, Thrown> {
  try {
    return ok(call());
  } catch (e) {
    return err(thrown(e));
  }
}

/** A store over `raw`, each call a `Result`: the browser's store (`storeOf`), or a test's own. */
export const storeOver = (raw: RawStore): Store => ({
  get: (key) => attempt(() => raw.getItem(key)),
  set: (key, text) => attempt(() => (raw.setItem(key, text), null)),
  remove: (key) => attempt(() => (raw.removeItem(key), null)),
  clear: () => {
    const wipe = raw.clear;
    return wipe === undefined ? err({ name: "NoClear", message: "this store has no clear" }) : attempt(() => (wipe.call(raw), null));
  },
});

/** The browser's store of that name, or why there is none: no window (the build's render), or a browser that keeps nothing. */
export function storeOf(name: StoreName): Result<Store, Thrown> {
  if (typeof window === "undefined") return err({ name: "NoWindow", message: "the page is being built" });
  // reading `window.localStorage` itself throws in a browser that keeps nothing (Safari with storage blocked)
  const raw = attempt((): RawStore => (name === "local" ? window.localStorage : window.sessionStorage));
  return raw.ok ? ok(storeOver(raw.value)) : raw;
}

/**
 * A call the browser allows only in a tap's own turn (the clipboard, the share sheet), started at once, in the handler's own call stack as
 * Safari asks, with a throw before it settles and its rejection each turned into the error it means.
 */
function startNow<T>(start: () => Promise<T>): Promise<Result<T, Thrown>> {
  try {
    return start().then(
      (value) => ok(value),
      (e: unknown) => err(thrown(e)),
    );
  } catch (e) {
    return Promise.resolve(err(thrown(e)));
  }
}

/** Puts `text` on the clipboard, or says why not: no permission, or a page not served securely, where the clipboard is missing. */
export const writeClipboard = (text: string): Promise<Result<void, Thrown>> => startNow(() => navigator.clipboard.writeText(text));

/** What the person copied, as text, or says why not: no permission (the browser asks once; Safari shows its own "Paste" button), or none. */
export const readClipboard = (): Promise<Result<string, Thrown>> => startNow(() => navigator.clipboard.readText());

/** Opens the share sheet with `data`, or says why not; a sheet the person closed is an `AbortError`. */
export const shareData = (data: ShareData): Promise<Result<void, Thrown>> => startNow(() => navigator.share(data));

/**
 * Why a fetched file was not read, as plain data: the connection dropped, or the body was cut short or is not JSON (`network`), the
 * server answered with an error (`status`), or the file is not the shape its schema says (`shape`, with the schema's words for each issue).
 */
export type FetchFailure =
  | { readonly kind: "network"; readonly why: Thrown }
  | { readonly kind: "status"; readonly status: number }
  | { readonly kind: "shape"; readonly issues: readonly string[] };

/** A file fetched and read as JSON, checked by its schema: its value, or why it was not read. */
export async function fetchJson<T>(url: string, schema: z.ZodType<T>): Promise<Result<T, FetchFailure>> {
  const response = await settled(() => fetch(url));
  if (!response.ok) return err({ kind: "network", why: response.error });
  if (!response.value.ok) return err({ kind: "status", status: response.value.status });
  const body = await settled((): Promise<unknown> => response.value.json());
  if (!body.ok) return err({ kind: "network", why: body.error });
  const parsed = schema.safeParse(body.value);
  return parsed.success ? ok(parsed.data) : err({ kind: "shape", issues: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) });
}
