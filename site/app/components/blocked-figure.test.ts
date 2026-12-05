// A blocked figure has no number to show by mistake (guidelines/code.md, "In what a page shows"): an open value (no rule covers it, D7)
// says it is open, with the lock, whatever text its caller hands `Num` to write.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { numbers, strength } from "../copy";
import { computed, type SiteValue } from "../lib/value";
import { Num, ProvenanceProvider } from "./provenance";

const today = "2026-12-03";
const data = { rules: {}, terms: {}, dimensions: {}, today };
/** A value no rule covers: no number, its source the open question. */
const open: SiteValue = { value: null, unit: "nis", source: { url: "https://example.org/open", title: "x", publisher: "x", strength: "open" }, checked: today, effective_from: null, effective_to: null, update_rule: "market", state: "sourced" };
/** The figure as drawn, without the provider's closed sheet after it. */
const drawn = (props: Parameters<typeof Num>[0]) => renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data } as never, createElement(Num, props)))).split("<dialog")[0] ?? "";

describe("a blocked figure", () => {
  it("says it is open, not the amount its caller wrote for it (a tax at exit no rule covers, handed `display` 12,345 ₪)", () => {
    const out = drawn({ value: open, display: "12,345 ₪" });
    expect(out).toContain(strength.open.label);
    expect(out).not.toContain("12,345");
  });

  it("says it is open, not what its caller's formatter writes", () => {
    const out = drawn({ value: open, display: () => "12,345 ₪" });
    expect(out).toContain(strength.open.label);
    expect(out).not.toContain("12,345");
  });

  it("says it is open where its caller hands no text", () => {
    expect(drawn({ value: open })).toContain(strength.open.label);
  });

  it("says it is open where a calculation an open rule stopped has no number (a makam's tax at a sale, TXI-12 open), not that it is unknown", () => {
    const tax = computed(null, "nis", "F-40", {}, { today, about: "tax", blockedBy: "TXI-12" });
    const out = drawn({ value: tax });
    expect(out).toContain(strength.open.label);
    expect(out).not.toContain(numbers.unknown);
  });
});
