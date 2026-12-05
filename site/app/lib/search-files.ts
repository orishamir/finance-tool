// The search's two files (architecture 3.5), as the browser fetches them: their schemas, which the build's entries and the fetched JSON
// both answer to, and where each fetch stands in this visit. The matching itself is lib/search, a script of its own fetched when a search
// opens; this module is small and goes with the page, so the field can say a file failed before that script is in.
import { z } from "zod";

/** `section` (a part of a guide) and `compare` (a page that compares one product across providers) are found only through a product named in the query. */
const searchKind = z.enum(["product", "track", "term", "guide", "bank", "company", "notcovered", "rule", "companyRule", "parameter", "document", "section", "compare"]);
export type SearchKind = z.infer<typeof searchKind>;

/** A number a rule carries: value, unit, the figure's Hebrew name and its key in the record. */
const searchFig = z.object({
  n: z.number(),
  u: z.string(),
  f: z.string().optional(),
  k: z.string().optional(),
  /** The value's dates in force, as the record writes them: a figure that starts later than today, or has ended, is not the one in force now. */
  from: z.string().optional(),
  to: z.string().optional(),
});
export type SearchFig = z.infer<typeof searchFig>;

const searchEntry = z.object({
  kind: searchKind,
  name: z.string(),
  line: z.string(),
  href: z.string(),
  norm: z.string(),
  /** Numbers the entry is also known by (fund, security and company numbers), matched from the first digit. */
  ids: z.array(z.string()).optional(),
  /** The record's id (rules and parameters: `TXG-02`, `P-03`; terms: `term:<record id>`), the key of its text in the texts file. */
  key: z.string().optional(),
  /** Extra normalised words that may match but are not shown (figure names, topic, source title). */
  alt: z.string().optional(),
  /** The numeric figures of a rule (values of `figures` only, never dates). */
  figs: z.array(searchFig).optional(),
  /** Strength rank of a rule: 0 primary, 1 mirror, 2 institution, 3 secondary, 4 open. */
  st: z.number().optional(),
  /** Hook for the rule-uses score (higher first inside the rules group); absent today. */
  rank: z.number().optional(),
  /** A section or a comparison page: the address of the guide it belongs to. A section's `key` holds the topics it answers, by spaces. */
  of: z.string().optional(),
});
export type SearchEntry = z.infer<typeof searchEntry>;

/** The texts file: raw Hebrew by record key. */
const searchTexts = z.record(z.string(), z.string());
export type SearchTexts = z.infer<typeof searchTexts>;

/** Where the fetch of one of the site's files stands: on its way (or not asked for yet), in and parsed, or failed. */
export type FileLoad<T> = { readonly kind: "loading" } | { readonly kind: "ready"; readonly value: T } | { readonly kind: "failed" };

/** A file's value once it is in. */
export const readyValue = <T>(load: FileLoad<T>): T | null => (load.kind === "ready" ? load.value : null);

/** One file's fetch in this visit: where it stands, a way to follow it, and a way to start it (again, after a failure). */
export interface FileFetch<T> {
  now: () => FileLoad<T>;
  watch: (listener: () => void) => () => void;
  /** Starts the fetch unless the file is in or on its way. A failure is not kept: the next call fetches again. */
  start: () => Promise<FileLoad<T>>;
}

const LOADING = { kind: "loading" } as const;

/**
 * A file of the site's own, fetched once and kept for the visit. A dropped connection, a server's error and a body that does not match the
 * schema (a tab older than the files a deploy put in its place) are all a failure, which the search says, with its retry, rather than
 * answering "nothing found" from an empty list.
 */
function fileFetch<T>(file: string, schema: z.ZodType<T>): FileFetch<T> {
  let state: FileLoad<T> = LOADING;
  let pending: Promise<FileLoad<T>> | null = null;
  const listeners = new Set<() => void>();
  const set = (next: FileLoad<T>): FileLoad<T> => {
    state = next;
    for (const l of listeners) l();
    return next;
  };
  const read = async (): Promise<FileLoad<T>> => {
    let body: unknown;
    try {
      const r = await fetch(`${import.meta.env.BASE_URL}${file}`);
      if (!r.ok) return { kind: "failed" };
      body = await r.json();
    } catch {
      // the connection dropped, or the body was cut short
      return { kind: "failed" };
    }
    const parsed = schema.safeParse(body);
    return parsed.success ? { kind: "ready", value: parsed.data } : { kind: "failed" };
  };
  return {
    now: () => state,
    watch: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    start: () => {
      if (state.kind === "ready") return Promise.resolve(state);
      if (pending) return pending;
      if (state.kind === "failed") set(LOADING);
      pending = read().then((next) => {
        pending = null;
        return set(next);
      });
      return pending;
    },
  };
}

/** The index of every name the search finds (routes/search-index.ts). */
export const searchIndexFile = fileFetch("search-index.json", z.array(searchEntry));
/** The second file (rule texts, term meanings, parameter rationales, routes/search-texts.ts): it only re-ranks and answers questions. */
export const searchTextsFile = fileFetch("search-texts.json", searchTexts);
