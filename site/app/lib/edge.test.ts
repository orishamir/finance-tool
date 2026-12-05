// The browser's edges (lib/edge.ts): each failure of the device's storage, the clipboard, the share sheet or a fetch comes back as a value
// the caller reads, plain data a copy keeps whole, never as a throw, against a fake browser whose every call can fail.
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { fetchJson, shareData, storeOf, storeOver, writeClipboard } from "./edge";

/** A store whose every call throws, as Safari's does with storage blocked, or a full disk does on a write. */
const refusing = storeOver({
  getItem: (): string | null => {
    throw new DOMException("blocked", "SecurityError");
  },
  setItem: (): void => {
    throw new DOMException("full", "QuotaExceededError");
  },
  removeItem: (): void => {
    throw new DOMException("blocked", "SecurityError");
  },
  clear: (): void => {
    throw new DOMException("blocked", "SecurityError");
  },
});

afterEach(() => vi.unstubAllGlobals());

describe("the device's storage", () => {
  it("reads, writes, removes and clears keys on a store that keeps them", () => {
    const items = new Map<string, string>();
    const store = storeOver({ getItem: (k) => items.get(k) ?? null, setItem: (k, v) => void items.set(k, v), removeItem: (k) => void items.delete(k), clear: () => items.clear() });
    expect(store.get("a")).toEqual({ ok: true, value: null });
    expect(store.set("a", "1")).toEqual({ ok: true, value: null });
    expect(store.get("a")).toEqual({ ok: true, value: "1" });
    expect(store.remove("a").ok).toBe(true);
    store.set("b", "2");
    expect(store.clear().ok).toBe(true);
    expect(items.size).toBe(0);
  });

  it("hands each refusal back as plain data with the browser's name for it, and never throws", () => {
    expect(refusing.get("a")).toEqual({ ok: false, error: { name: "SecurityError", message: "blocked" } });
    expect(refusing.set("a", "1")).toEqual({ ok: false, error: { name: "QuotaExceededError", message: "full" } });
    expect(refusing.remove("a").ok).toBe(false);
    expect(refusing.clear().ok).toBe(false);
    // a refusal crosses to a worker whole, its name and words kept
    expect(structuredClone(refusing.set("a", "1"))).toEqual(refusing.set("a", "1"));
  });

  it("has no store while the page is built, and none where reading `window.localStorage` itself throws", () => {
    expect(storeOf("local").ok).toBe(false);
    vi.stubGlobal("window", {
      get localStorage(): Storage {
        throw new DOMException("blocked", "SecurityError");
      },
    });
    expect(storeOf("local")).toEqual({ ok: false, error: { name: "SecurityError", message: "blocked" } });
  });
});

describe("the clipboard and the share sheet", () => {
  it("say the text was not copied where the clipboard refuses it or the page has none", async () => {
    vi.stubGlobal("navigator", { clipboard: { writeText: () => Promise.reject(new DOMException("denied", "NotAllowedError")) } });
    expect(await writeClipboard("x")).toEqual({ ok: false, error: { name: "NotAllowedError", message: "denied" } });
    vi.stubGlobal("navigator", {});
    expect((await writeClipboard("x")).ok).toBe(false);
    vi.stubGlobal("navigator", { clipboard: { writeText: () => Promise.resolve() } });
    expect((await writeClipboard("x")).ok).toBe(true);
  });

  it("start the call in the tap's own turn, before the handler returns, as Safari asks", () => {
    const writeText = vi.fn(() => Promise.resolve());
    const share = vi.fn(() => Promise.resolve());
    vi.stubGlobal("navigator", { clipboard: { writeText }, share });
    void writeClipboard("x");
    expect(writeText).toHaveBeenCalledWith("x");
    void shareData({ title: "t" });
    expect(share).toHaveBeenCalledWith({ title: "t" });
  });

  it("names a share sheet the person closed an AbortError", async () => {
    vi.stubGlobal("navigator", { share: () => Promise.reject(new DOMException("closed", "AbortError")) });
    const r = await shareData({ title: "t" });
    expect(!r.ok && r.error.name).toBe("AbortError");
  });
});

describe("a fetched file", () => {
  const schema = z.object({ n: z.number() });
  const answer = (status: number, body: string) => () => Promise.resolve(new Response(body, { status }));

  it("is its value where the server sends the file its schema reads", async () => {
    vi.stubGlobal("fetch", answer(200, '{"n":3}'));
    expect(await fetchJson("/f.json", schema)).toEqual({ ok: true, value: { n: 3 } });
  });

  it("says why it was not read, as plain data: the connection, the server's answer, a body that is not JSON, or the wrong shape", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("Failed to fetch")));
    expect(await fetchJson("/f.json", schema)).toEqual({ ok: false, error: { kind: "network", why: { name: "TypeError", message: "Failed to fetch" } } });
    vi.stubGlobal("fetch", answer(404, "not here"));
    expect(await fetchJson("/f.json", schema)).toEqual({ ok: false, error: { kind: "status", status: 404 } });
    vi.stubGlobal("fetch", answer(200, '{"n":'));
    const cut = await fetchJson("/f.json", schema);
    expect(!cut.ok && cut.error.kind).toBe("network");
    vi.stubGlobal("fetch", answer(200, '{"n":"3"}'));
    const wrong = await fetchJson("/f.json", schema);
    expect(!wrong.ok && wrong.error.kind === "shape" && wrong.error.issues).toEqual(["n: Invalid input: expected number, received string"]);
    // the failure crosses to a worker whole: a copy reads the same
    expect(structuredClone(wrong)).toEqual(wrong);
  });
});
