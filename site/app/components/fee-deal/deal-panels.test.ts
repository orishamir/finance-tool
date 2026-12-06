// /deal's parts under the bar: the columns with their menus and the toolbox at the foot of a phone's screen fail together, inside one
// boundary (`DealPanel`), so a deal that breaks both shows one notice, not one in the columns' place and a second at the end of the page.
// The editor's columns and toolbox stand in as marks, and each boundary as a box, so the drawing shows which boundary holds which part.
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { feesData } from "../../lib/fees.server";

let Deal: typeof import("./page").Deal;

beforeAll(async () => {
  vi.resetModules();
  vi.doMock("./editor", async (importOriginal) => {
    const real = await importOriginal<typeof import("./editor")>();
    const useDealEditor: typeof real.useDealEditor = (input) => ({ ...real.useDealEditor(input), columns: () => createElement("i", { "data-part": "columns" }), footSheet: createElement("i", { "data-part": "foot" }) });
    return { ...real, useDealEditor };
  });
  vi.doMock("../tool-boundary", () => ({ ToolBoundary: ({ children }: { readonly children: ReactNode }) => createElement("section", { "data-boundary": "" }, children) }));
  Deal = (await import("./page")).Deal;
});

afterAll(() => {
  vi.doUnmock("./editor");
  vi.doUnmock("../tool-boundary");
  vi.resetModules();
});

/** The boundaries around each part of `html`, innermost last, by their order in the drawing. */
function boundariesOf(html: string): Record<string, readonly number[]> {
  const out: Record<string, number[]> = {};
  const open: number[] = [];
  let n = 0;
  for (const m of html.matchAll(/<section data-boundary="">|<\/section>|<i data-part="(\w+)">/g)) {
    if (m[0].startsWith("<section")) open.push(n++);
    else if (m[0] === "</section>") open.pop();
    else if (m[1] !== undefined) out[m[1]] = [...open];
  }
  return out;
}

describe("a deal that breaks under the bar", () => {
  it("has its columns and its toolbox in one boundary, so it shows one notice", () => {
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(Deal, { data: feesData(), today: "2026-12-05", saved: [], writable: true, address: null })));
    const { columns, foot } = boundariesOf(html);
    expect(columns).toBeDefined();
    expect(foot).toBeDefined();
    expect(columns?.at(-1)).toBe(foot?.at(-1));
  });
});
