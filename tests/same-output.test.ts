import { describe, expect, it } from "vitest";
import { firstDifference, masked } from "../tools/same-output.ts";

describe("same-output compares built pages with what any code change moves masked", () => {
  it("masks hashed asset names and the policy's script hashes, and nothing else", () => {
    const a = `<link rel="modulepreload" href="/finance-tool/assets/entry.client-aNpHFIm8.js"/><meta content="script-src 'self' 'sha256-b9xsC5yGGg9UwGVYBjAHv7CSGQashucmetli6PBHOzQ='"/><script>import "/finance-tool/assets/manifest-a9c0d627.js";</script><p>שלום</p>`;
    const b = `<link rel="modulepreload" href="/finance-tool/assets/entry.client-Zx81_-qQ.js"/><meta content="script-src 'self' 'sha256-MjfO8Eqlm8vLROf5r2tuuOBYZWfA3S71IfmgS1FWlEY='"/><script>import "/finance-tool/assets/manifest-0f1e2d3c.js";</script><p>שלום</p>`;
    expect(masked(a)).toBe(masked(b));
    expect(masked(a)).toContain("entry.client-HASH.js");
    expect(masked(a.replace("שלום", "שלום רב"))).not.toBe(masked(b));
    const font = "/finance-tool/assets/heebo-hebrew-wght-normal-BPH8bhzJ.woff2";
    expect(masked(font)).toBe("/finance-tool/assets/heebo-hebrew-wght-normal-HASH.woff2");
  });

  it("finds the first differing tag of a page written on one line", () => {
    const d = firstDifference("<p>a</p><p>b</p><p>c</p>", "<p>a</p><p>x</p><p>c</p>", /(?<=>)/);
    expect(d).toEqual({ line: 4, before: "b</p>", after: "x</p>" });
    expect(firstDifference("<p>a</p>", "<p>a</p>", /(?<=>)/)).toBeNull();
  });
});
