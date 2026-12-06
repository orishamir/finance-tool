// The indices bundle as the browser fetches it: a server's error, a dropped connection or a body of another shape is a failure, never
// kept for the visit, so the next call fetches again; and the deal page's move reports that failure instead of swallowing it.
import { afterEach, describe, expect, it, vi } from "vitest";
import { checkedIndicesBundle } from "./providers";

/** The modules afresh, so each test starts from a visit that has fetched nothing yet. */
async function fresh() {
  vi.resetModules();
  return { ...(await import("./providers")), ...(await import("./deal-account/move-run")) };
}

/** The top level of a bundle, with empty lists: what the check reads. */
const bundle = { today: "2026-12-05", snapshots: [], funds: [], exposures: [], fundLists: [], rules: [], p01: {}, p02: {}, p05: {}, p12: {}, links: { maya: null }, providerCompany: {}, wrapperCompanies: {} };
const answering = (body: string, status = 200) => vi.fn(async () => new Response(body, { status }));

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the indices bundle's fetch", () => {
  it("a server that answers 503 with a JSON body rejects, and the next call fetches again and gets the bundle", async () => {
    const { loadIndicesBundle } = await fresh();
    vi.stubGlobal("fetch", answering(JSON.stringify({ error: "unavailable" }), 503));
    await expect(loadIndicesBundle()).rejects.toThrow(/503/);
    const ok = answering(JSON.stringify(bundle));
    vi.stubGlobal("fetch", ok);
    await expect(loadIndicesBundle()).resolves.toEqual(bundle);
    expect(ok).toHaveBeenCalledTimes(1);
  });

  it("a page of HTML in its place, or a bundle without its fund list, is not the bundle", () => {
    expect(checkedIndicesBundle("<!doctype html>")).toBeNull();
    const { funds: _funds, ...noFunds } = bundle;
    expect(checkedIndicesBundle(noFunds)).toBeNull();
    expect(checkedIndicesBundle({ ...bundle, rules: {} })).toBeNull();
    expect(checkedIndicesBundle(bundle)).toEqual(bundle);
  });
});

describe("the move's records on the deal page", () => {
  it("a dropped connection is reported as a failure, and a later fetch that comes hands the records over", async () => {
    const { fetchMoveRecords } = await fresh();
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))));
    const reported = vi.fn();
    vi.stubGlobal("reportError", reported);
    const loaded = vi.fn();
    fetchMoveRecords(loaded);
    await vi.waitFor(() => expect(reported).toHaveBeenCalledTimes(1));
    expect(loaded).not.toHaveBeenCalled();
    vi.stubGlobal("fetch", answering(JSON.stringify(bundle)));
    fetchMoveRecords(loaded);
    await vi.waitFor(() => expect(loaded).toHaveBeenCalledTimes(1));
  });
});
