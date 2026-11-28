// The index page says each catch once in a view (design.md, Number states): a catch two or more figures of the receipt or of a list carry
// is said by one caution "?" at its head, and a plain difference or sum of figures in sight draws none. Rendered on the collected data with a
// CatchMark that records what each "?" opens: the modules are loaded afresh with it in place (the fast tests share their modules).
import { createElement, type ReactElement } from "react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { Catch } from "../provenance";

type Mark = { about: string; kind: string; parts: string[] };

/** The parts of a catch as the test tells them apart: each flag, each rule read and each statement alone, any other catch whole. */
function partsOf(c: Catch): string[] {
  if (c.kind === "flags") return c.codes.map((code) => `flag ${code}`);
  if (c.kind === "reading") return c.rules.map((r) => `reading ${r}`);
  if (c.kind === "statements") return c.statements.map((st) => `statement ${st.term} ${st.source.url}`);
  if (c.kind === "weak") return [`weak ${c.inputs.map(([k]) => k).join(" ")}`];
  return [`${c.kind} ${JSON.stringify(c)}`];
}

const INDICES = ["index-sp500", "index-msci-acwi"];
const VIEWS = ["receipt", "ticket", "lists"] as const;

describe("the index page says each catch once in a view", () => {
  const drawn: Record<string, Mark[]> = {};
  beforeAll(async () => {
    const marks: Mark[] = [];
    vi.resetModules();
    vi.doMock("../kit/help-mark", async (importOriginal) => {
      const real = await importOriginal<typeof import("../kit/help-mark")>();
      const { useUnseen } = await import("../kit/longest-case");
      const CatchMark: typeof real.CatchMark = (props) => {
        const item = props.item;
        if (!useUnseen()) marks.push({ about: props.about, kind: item.kind, parts: (item.kind === "catch" || item.kind === "list-catch" ? item.catches : []).flatMap(partsOf) });
        return real.CatchMark(props);
      };
      return { ...real, CatchMark };
    });
    const f = await import("./render-fixtures");
    const { PairReceipt } = await import("./receipt");
    const { PairLists } = await import("./lists");
    const { pickOfHeadline } = await import("./pair");
    const { buildInvest, indexById } = await import("../../lib/invest");
    const draw = (el: ReactElement) => {
      marks.length = 0;
      f.html(f.inHost(el));
      return [...marks];
    };
    for (const id of INDICES) {
      const index = indexById(f.bundle, id);
      if (!index) throw new Error(`${id}: no such index in the collected data`);
      const view = buildInvest({ bundle: f.bundle, index, plan: f.plan });
      const pick = pickOfHeadline(view);
      if (!pick) throw new Error(`${id}: the page has no pair of its own`);
      const at = { view, bundle: f.bundle, plan: f.plan, pick, chosen: false };
      drawn[`${id} receipt`] = draw(createElement(PairReceipt, at));
      drawn[`${id} ticket`] = draw(createElement(PairReceipt, { ...at, layout: "ticket" }));
      drawn[`${id} lists`] = draw(createElement(PairLists, { ...at, livePlan: f.plan, today: f.t, onPick: () => undefined, moved: null }));
    }
    vi.doUnmock("../kit/help-mark");
    vi.resetModules();
  }, 120_000);

  for (const id of INDICES)
    for (const v of VIEWS)
      it(`${id}, the ${v}: no part of a catch is said by two caution marks`, () => {
        const said = (drawn[`${id} ${v}`] ?? []).flatMap((m) => m.parts);
        expect(said.filter((part, i) => said.indexOf(part) !== i)).toEqual([]);
      });
  it("the accounts' list says its rows' shared catches by one mark in its head, not one on each row", () => {
    for (const id of INDICES) {
      const marks = drawn[`${id} lists`] ?? [];
      expect(marks.filter((m) => m.kind === "list-catch").length, id).toBe(1);
      expect(marks.filter((m) => m.kind === "catch").length, id).toBeLessThan(3);
    }
  });
});
