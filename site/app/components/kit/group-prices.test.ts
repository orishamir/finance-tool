// A house's group prices as sub-rows.
import { describe, expect, it } from "vitest";
import { groupBlocks, type GroupEntry } from "./group-prices";

const young = (who: string, priced = true): GroupEntry => ({ kind: "young", who_short_he: who, prices: [{ value: priced ? { exempt: true } : undefined }] }) as GroupEntry;

describe("a house's sub-rows", () => {
  it("never join a priced entry with one not priced, even on the same words (re-check F3)", () => {
    const e = (cheaper: string, priced: boolean) => ({ ...young("מגיל 14", priced), cheaper_he: cheaper, name_he: cheaper }) as GroupEntry;
    expect(groupBlocks([e("פטור מעמלת קנייה", true), e("פטור מעמלת קנייה", false)])).toHaveLength(2);
    expect(groupBlocks([e("פטור מעמלת קנייה", true), e("פטור מעמלת קנייה", true)])).toHaveLength(1);
  });
});
