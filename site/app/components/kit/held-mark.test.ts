// `HeldMark` holds a heading's "?" to its last word, and an English term in brackets at its end whole with it, so the term never breaks
// across lines ("(Currency" / "hedged)", 390 px).
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HeldMark } from "./help-mark";

const held = (words: string) => renderToStaticMarkup(createElement(HeldMark, { words, mark: "?" })).match(/<span class="whitespace-nowrap">(.*?)<\/span>/)?.[1];

describe("a heading's mark and what it is held to", () => {
  it("the last word, in plain words", () => {
    expect(held("שם המדד")).toBe("המדד ?");
  });
  it("a bracketed English term at the end, whole", () => {
    expect(held("האם הקרן מנוטרלת את שער המטבע? (Currency hedged)")).toBe("(Currency hedged) ?");
    expect(held("מה הקרן עושה עם הדיבידנדים? (Distribution policy)")).toBe("(Distribution policy) ?");
  });
});
