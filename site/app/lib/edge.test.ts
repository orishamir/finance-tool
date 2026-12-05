// The browser's edges (lib/edge.ts): each failure of the device's storage, the clipboard or a fetch comes back as a value the caller reads,
// never as a throw, against a fake browser whose every call can fail.
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { fetchJson, readStorage, removeStorage, storeOf, writeStorage, writeClipboard } from "./edge";

/** A store whose every call throws, as Safari's does with storage blocked, or a full disk does on a write. */
const refusing = {
  getItem: (): string | null => {
    throw new Error("SecurityError");
  },
  setItem: (): void => {
    throw new Error("QuotaExceededError");
  },
  removeItem: (): void => {
    throw new Error("SecurityError");
  },
};

afterEach(() => vi.unstubAllGlobals());

describe("the device's storage", () => {
  it("reads, writes and removes a key on a store that keeps it", () => {
    const items = new Map<string, string>();
    const store = { getItem: (k: string) => items.get(k) ?? null, setItem: (k: string, v: string) => void items.set(k, v), removeItem: (k: string) => void items.delete(k) };
    expect(readStorage(store, "a")).toEqual({ ok: true, value: null });
    expect(writeStorage(store, "a", "1")).toEqual({ ok: true, value: null });
    expect(readStorage(store, "a")).toEqual({ ok: true, value: "1" });
    expect(removeStorage(store, "a").ok).toBe(true);
    expect(items.size).toBe(0);
  });

  it("hands each refusal back as an error, with the browser's words, and never throws", () => {
    const read = readStorage(refusing, "a");
    const wrote = writeStorage(refusing, "a", "1");
    const removed = removeStorage(refusing, "a");
    expect(read.ok || wrote.ok || removed.ok).toBe(false);
    expect(!read.ok && read.error.message).toBe("SecurityError");
    expect(!wrote.ok && wrote.error.message).toBe("QuotaExceededError");
  });

  it("has no store while the page is built, and none where reading `window.localStorage` itself throws", () => {
    expect(storeOf("local").ok).toBe(false);
    vi.stubGlobal("window", {
      get localStorage(): Storage {
        throw new Error("SecurityError");
      },
    });
    expect(storeOf("local").ok).toBe(false);
  });
});

describe("the clipboard", () => {
  it("says the text was not copied where the clipboard refuses it or the page has none", async () => {
    vi.stubGlobal("navigator", { clipboard: { writeText: () => Promise.reject(new Error("NotAllowedError")) } });
    expect((await writeClipboard("x")).ok).toBe(false);
    vi.stubGlobal("navigator", {});
    expect((await writeClipboard("x")).ok).toBe(false);
    vi.stubGlobal("navigator", { clipboard: { writeText: () => Promise.resolve() } });
    expect((await writeClipboard("x")).ok).toBe(true);
  });
});

describe("a fetched file", () => {
  const schema = z.object({ n: z.number() });
  const answer = (status: number, body: string) => () => Promise.resolve(new Response(body, { status }));

  it("is its value where the server sends the file its schema reads", async () => {
    vi.stubGlobal("fetch", answer(200, '{"n":3}'));
    expect(await fetchJson("/f.json", schema)).toEqual({ ok: true, value: { n: 3 } });
  });

  it("says why it was not read: the connection, the server's answer, a body that is not JSON, or the wrong shape", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("Failed to fetch")));
    const dropped = await fetchJson("/f.json", schema);
    expect(!dropped.ok && dropped.error.kind).toBe("network");
    vi.stubGlobal("fetch", answer(404, "not here"));
    const missing = await fetchJson("/f.json", schema);
    expect(!missing.ok && missing.error).toEqual({ kind: "status", status: 404 });
    vi.stubGlobal("fetch", answer(200, '{"n":'));
    const cut = await fetchJson("/f.json", schema);
    expect(!cut.ok && cut.error.kind).toBe("network");
    vi.stubGlobal("fetch", answer(200, '{"n":"3"}'));
    const wrong = await fetchJson("/f.json", schema);
    expect(!wrong.ok && wrong.error.kind).toBe("shape");
  });
});
