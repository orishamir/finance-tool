// A small store for one value kept on this device under its own localStorage key (release 4 workbench: offers, variant
// assumptions). It reads after hydration (the pre-rendered page and the first client render see the empty value), writes
// on every change, tells the page when the device refuses a write, and follows other tabs and the Back button, except while its last
// write failed (the page then holds a value the device does not, as the saved state does, lib/state.ts `rereadState`). Browser only.
// TODO(state v3): the keys of this store belong inside `mekor.v3.state` (design-spec 16.5); merge when lib/state.ts is free.
import { andThen, ok, parseJson, type Result } from "@finance-tool/schema";
import { useSyncExternalStore } from "react";
import { storeOf } from "./edge";
import { askToKeepStorage } from "./keep-storage";

export interface DeviceSnapshot<T> {
  readonly value: T;
  /** The saved value has been read from the device (false on the pre-rendered page and before the first read). */
  readonly ready: boolean;
  /** The device lets the page write (private mode and a full disk do not). */
  readonly writable: boolean;
}

export interface DeviceStore<T> {
  use(): DeviceSnapshot<T>;
  /** Replaces the value (browser only). */
  set(next: T): void;
  /** Applies a change to the current value. */
  update(fn: (v: T) => T): void;
  /** For tests: forget everything the store read. */
  reset(): void;
}

/** A stored text read as JSON, or the text itself where it is not JSON, so a store that keeps what it cannot read keeps it as it was. */
function jsonOr(raw: string): unknown {
  const v = parseJson(raw);
  return v.ok ? v.value : raw;
}

/** What a store keeps and how it reads a missing key. */
export interface DeviceStoreOptions {
  /**
   * `made`: the value is something the person made on the site (their own rates, their fee deals), so a write of it asks the browser,
   * once per device, to keep the site's storage (`askToKeepStorage`); `kept`: a place or a preference the page remembers for them (the
   * last index, a list's focus, the value mode), which asks nothing.
   */
  readonly holds: "made" | "kept";
  /**
   * A missing key is read through `parse(null)` rather than taken as `empty`, for a store whose parse keeps state of its own that a
   * removed key must clear (the deal store's entries it could not open).
   */
  readonly parsesMissing?: true;
}

/**
 * A store of one value under `key`. `parse` reads the stored JSON (or the text, where it is not JSON) as the value, or refuses it, which
 * reads as `empty`; a parser that keeps what it can of any input (the deals, the own rates) never refuses.
 */
export function deviceStore<T>(key: string, empty: T, parse: (raw: unknown) => Result<T, string>, serialize: (v: T) => unknown, { holds, parsesMissing }: DeviceStoreOptions): DeviceStore<T> {
  const none: DeviceSnapshot<T> = { value: empty, ready: false, writable: true };
  let current = none;
  let loaded = false;
  const listeners = new Set<() => void>();
  const emit = (next: DeviceSnapshot<T>): void => {
    current = next;
    listeners.forEach((l) => l());
  };
  const read = (): DeviceSnapshot<T> => {
    const raw = andThen(storeOf("local"), (s) => s.get(key));
    if (!raw.ok) return { value: empty, ready: true, writable: false };
    const value = raw.value !== null && raw.value !== "" ? parse(jsonOr(raw.value)) : parsesMissing ? parse(null) : ok(empty);
    return { value: value.ok ? value.value : empty, ready: true, writable: true };
  };
  // another tab wrote the value, or the Back button brought the page back from the browser's page cache after another tab may have:
  // read it again, but not while the last write failed, since the page then holds a value the device does not
  const reread = (): void => {
    if (current.writable) emit(read());
  };
  const ensure = (): void => {
    if (loaded || typeof window === "undefined") return;
    loaded = true;
    current = read();
    window.addEventListener("storage", (e) => {
      if (e.key === key) reread();
    });
    window.addEventListener("pageshow", (e) => {
      if (e.persisted) reread();
    });
  };
  const subscribe = (l: () => void) => {
    ensure();
    listeners.add(l);
    queueMicrotask(l);
    return () => void listeners.delete(l);
  };
  const set = (next: T): void => {
    ensure();
    const writable = andThen(storeOf("local"), (s) => s.set(key, JSON.stringify(serialize(next)))).ok;
    emit({ value: next, ready: true, writable });
    if (writable && holds === "made") askToKeepStorage();
  };
  return {
    use: () => useSyncExternalStore(subscribe, () => current, () => none),
    set,
    update: (fn) => {
      ensure();
      set(fn(current.value));
    },
    reset: () => {
      loaded = false;
      current = none;
    },
  };
}
