// The search's two files as the browser fetches them: a failed fetch is a failure the search says, with its retry, never an empty
// index that answers "not on the site yet"; and a failure is not kept, so the retry fetches again.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { search as copy } from "../copy";
import { searchIndexFile, searchTextsFile, type FileLoad, type SearchEntry, type SearchTexts } from "../lib/search-files";
import { SearchAnswer } from "./search";
import * as results from "./search-results";

const entry: SearchEntry = { kind: "company", name: "מגדל", line: "חברה מנהלת", href: "/companies/migdal", norm: "מגדל" };
const answering = (body: unknown, status = 200) => vi.fn(async () => new Response(JSON.stringify(body), { status }));

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the search's files", () => {
  it("an index that answers 500 is failed, not empty, and the retry fetches it again and finds its names", async () => {
    vi.stubGlobal("fetch", answering({ error: "busy" }, 500));
    expect((await searchIndexFile.start()).kind).toBe("failed");
    expect(searchIndexFile.now().kind).toBe("failed");
    const ok = answering([entry]);
    vi.stubGlobal("fetch", ok);
    const again = await searchIndexFile.start();
    expect(ok).toHaveBeenCalledTimes(1);
    expect(again).toEqual({ kind: "ready", value: [entry] });
  });

  it("a texts file that does not match its shape, or a dropped connection, is failed, and the retry fetches it again", async () => {
    vi.stubGlobal("fetch", answering({ "TXG-02": 25 }));
    expect((await searchTextsFile.start()).kind).toBe("failed");
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))));
    expect((await searchTextsFile.start()).kind).toBe("failed");
    vi.stubGlobal("fetch", answering({ "TXG-02": "מס רווח הון" }));
    expect(await searchTextsFile.start()).toEqual({ kind: "ready", value: { "TXG-02": "מס רווח הון" } });
  });
});

/** What a search for "קרן ברקת" shows under its field, with the index and the texts as given. */
function answer(index: FileLoad<SearchEntry[]>, texts: FileLoad<SearchTexts>): string {
  const text = "קרן ברקת";
  const found = results.findHits(index.kind === "ready" ? index.value : null, null, text);
  return renderToStaticMarkup(createElement(MemoryRouter, null, createElement(SearchAnswer, { text, setText: () => undefined, index, texts, retry: () => undefined, results, found })));
}

describe("what a search shows when its files fail", () => {
  it("an index that failed says the search did not load, with a retry, and never 'not on the site yet'", () => {
    const html = answer({ kind: "failed" }, { kind: "loading" });
    expect(html).toContain(copy.failed);
    expect(html).toContain(copy.retry);
    expect(html).not.toContain(copy.empty.title);
  });

  it("an index that is in and finds nothing says the name is not on the site yet", () => {
    const html = answer({ kind: "ready", value: [entry] }, { kind: "ready", value: {} });
    expect(html).toContain(copy.empty.title);
    expect(html).not.toContain(copy.failed);
  });

  it("texts that failed say so above the names the index found, with a retry", () => {
    const html = answer({ kind: "ready", value: [entry] }, { kind: "failed" });
    expect(html).toContain(copy.textsFailed);
    expect(html).toContain(copy.retry);
  });
});
