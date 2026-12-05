// Every face of the kit's `Button` held off (`disabled`) looks held off: the filled and bordered faces dimmed, the text faces in the muted
// ink (button.tsx `OFF`). Read from the variant list in button.tsx itself, so a face added there without an off look fails here.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Button } from "./button";

const source = readFileSync(join(import.meta.dirname, "button.tsx"), "utf8");
const union = source.match(/variant\?: ([^;]+);/)?.[1] ?? "";
const variants = [...union.matchAll(/"([a-z]+)"/g)].map((m) => m[1] ?? "");
const sizes = ["sm", "compact", "mark", undefined] as const;
type Variant = NonNullable<Parameters<typeof Button>[0]["variant"]>;
const isVariant = (v: string): v is Variant => variants.includes(v);

describe("a Button held off looks held off, whatever its face", () => {
  it("reads every face from button.tsx", () => {
    expect(variants.length).toBeGreaterThan(10);
  });
  for (const v of variants.filter(isVariant))
    for (const size of sizes)
      it(`${v}${size ? ` ${size}` : ""}`, () => {
        const html = renderToStaticMarkup(createElement(Button, { variant: v, disabled: true, children: "x", ...(size ? { size } : {}) }));
        expect(html).toMatch(/disabled:opacity-50|disabled:text-muted-foreground/);
        // no hover that only an acting button should have
        expect(html).not.toMatch(/(?<![a-z:-])hover:(bg|brightness|text)/);
      });
});
