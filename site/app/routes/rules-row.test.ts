// A rule's row on the rules page: each number pill names its figure where the name fits the chip, and shows the number alone where the
// rule's card names it.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import type { LightRule } from "../lib/rules-filter";
import { RuleRow } from "./rules";

const rule: LightRule = {
  id: "KGL-02",
  title: "תקרת ההפקדה",
  shelf: "costs",
  file: "kupat-gemel-lehashkaa.md",
  strength: "primary",
  score: 1,
  products: [],
  lead: "משפט ראשון.",
  pills: [
    { name: "תקרת הבסיס בחוק", text: "70,000 ₪", word: null },
    { name: null, text: "6", word: "שנים" },
  ],
  authority: "רשות",
  sources: 1,
};

/** The row's one button, its words as the reader sees them. */
const words = (html: string) => {
  const button = /<button[^>]*>([\s\S]*?)<\/button>/.exec(html)?.[1] ?? "";
  return button.replace(/<[^>]+>/g, " ").replace(/[⁦-⁩‎‏]/g, "").replace(/\s+/g, " ");
};

describe("a rule's row", () => {
  const out = words(renderToStaticMarkup(createElement(MemoryRouter, null, createElement(RuleRow, { r: rule, selected: false, onOpen: () => undefined }))));
  it("names a figure before its number where the pill carries its name", () => {
    expect(out).toContain("תקרת הבסיס בחוק 70,000 ₪");
  });
  it("shows the number and its unit alone where the pill carries no name", () => {
    // the first pill's number, then the second's with no name between them
    expect(out).toContain("70,000 ₪ 6 שנים");
  });
});
