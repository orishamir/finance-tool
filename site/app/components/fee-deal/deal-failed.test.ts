// /deal where a saved deal cannot be drawn: the part that throws says so in its place, inside a boundary of its own (`DealPanel`), with a
// button that sets the deal aside and opens a new deal. Without it the page opens the same saved deal on every reload and fails on it
// again. The server renderer does not catch errors at a boundary, as the browser does: `drawn` stands in for it, as in read-failed.test.ts.
import { Component, createElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { feeDeal } from "../../copy";
import { typed, type FeeDeal } from "../../lib/fee-deal/model";
import type { AddressDeal } from "../../lib/fee-deal/link";
import { asideAddress, DealPanel } from "./page";
import { useOpenedDeal } from "./use-deal-document";

const page = (el: ReactNode) => renderToStaticMarkup(createElement(MemoryRouter, null, el));

type Boundary = (new (props: object) => Component<object, object>) & { readonly getDerivedStateFromError: (e: unknown) => object };
const isBoundary = (t: unknown): t is Boundary => typeof t === "function" && "getDerivedStateFromError" in t;

/** An element drawn as the browser draws it: a boundary whose children throw as its notice, anything else as it is. */
function drawn(el: ReactElement): string {
  const { type, props } = el as ReactElement<{ children?: ReactNode }>;
  if (isBoundary(type)) {
    try {
      return page(props.children);
    } catch (e) {
      const b = new type(props);
      b.state = { ...b.state, ...type.getDerivedStateFromError(e) };
      return page(b.render());
    }
  }
  return page(el);
}

/** A part of the deal that cannot draw the saved deal on screen. */
function Throws(): ReactNode {
  throw new Error("a saved deal the editor cannot draw");
}

const saved: FeeDeal = { id: "deal-saved", name: "החשבון שלי", kind: "brokerage-account", fees: [{ id: "fee-t", kind: "trade", stages: [{ price: { form: "action", rate: typed(0.1) } }] }] };

/** The id of the deal the page opens with, from `address`, with `saved` the one deal the device keeps. */
function openedId(address: AddressDeal | null): string {
  function Probe() {
    return useOpenedDeal(address, [saved], "2026-12-05").id;
  }
  return page(createElement(Probe));
}

describe("a saved deal that cannot be drawn", () => {
  it("says so in the part's place, with a button that opens a new deal, and the deal stays saved", () => {
    let setAside = 0;
    const el = DealPanel({ onSetAside: () => setAside++, children: createElement(Throws) });
    const shown = drawn(el);
    expect(shown).toContain(feeDeal.dealFailed.title);
    expect(shown).toContain(feeDeal.dealFailed.line);
    expect(shown).toContain(feeDeal.dealFailed.reset);
    (el.props as { onReset?: () => void }).onReset?.();
    expect(setAside).toBe(1);
  });

  it("set aside, the page opens a new deal; without it, the saved deal that failed opens again", () => {
    expect(openedId(null)).toBe(saved.id);
    expect(openedId(asideAddress())).not.toBe(saved.id);
  });

  it("draws a part that draws, and says nothing", () => {
    const shown = drawn(DealPanel({ onSetAside: () => undefined, children: "העסקה" }));
    expect(shown).toBe("העסקה");
  });
});
