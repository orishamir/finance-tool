import { describe, expect, it } from "vitest";
import { decodeAddress, decodeComponent, parseJson, parseUrl, settled } from "../src/index.ts";

describe("the edges that read text (packages/schema/src/edge.ts)", () => {
  it("read JSON, or say why not, without throwing", () => {
    expect(parseJson('{"a":[1,null]}')).toEqual({ ok: true, value: { a: [1, null] } });
    const broken = parseJson('{"a":');
    expect(broken.ok).toBe(false);
    expect(!broken.ok && broken.error.name).toBe("SyntaxError");
    // the failure is plain data: a copy to the worker reads the same
    expect(structuredClone(broken)).toEqual(broken);
  });

  it("read an absolute address, and refuse a relative one or none", () => {
    const u = parseUrl("https://www.gov.il/he/x");
    expect(u.ok && u.value.host).toBe("www.gov.il");
    expect(parseUrl("/he/x").ok).toBe(false);
    expect(parseUrl("").ok).toBe(false);
  });

  it("read an address's escapes, and refuse a stray % or bytes that are not UTF-8", () => {
    expect(decodeComponent("%D7%90")).toEqual({ ok: true, value: "א" });
    expect(decodeComponent("%").ok).toBe(false);
    expect(decodeComponent("%E0").ok).toBe(false);
    expect(decodeAddress("/a%20b/")).toEqual({ ok: true, value: "/a b/" });
    expect(decodeAddress("/a%/").ok).toBe(false);
  });

  it("settle a promise into its value or its rejection, a throw before it settles included", async () => {
    expect(await settled(() => Promise.resolve(2))).toEqual({ ok: true, value: 2 });
    const rejected = await settled(() => Promise.reject(new Error("no")));
    expect(!rejected.ok && rejected.error.message).toBe("no");
    const thrown = await settled((): Promise<number> => {
      throw new TypeError("not a function");
    });
    expect(!thrown.ok && thrown.error).toEqual({ name: "TypeError", message: "not a function" });
    const odd = await settled(() => Promise.reject("words"));
    expect(!odd.ok && odd.error).toEqual({ name: "thrown", message: "words" });
  });
});
