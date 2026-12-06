import { describe, expect, it } from "vitest";
import { firstSentence, openPart, rowPills, rowSource, spanWords } from "./rule-row";
import { loadRules } from "./data.server";
import type { RuleRecord } from "@finance-tool/schema";
import { defined } from "@finance-tool/schema";

const all = loadRules();

describe("firstSentence", () => {
  it("stops at the first sentence end, keeping a decimal point and a section's dot", () => {
    expect(firstSentence("המס הוא 2.5% בשנה. ועוד משפט.")).toBe("המס הוא 2.5% בשנה.");
    expect(firstSentence("לפי סעיף 9(16א). המשך")).toBe("לפי סעיף 9(16א).");
  });
  it("drops a closing semicolon or colon, and cuts a long sentence at a word with an ellipsis", () => {
    expect(firstSentence("שלושה מקרים: א, ב")).toBe("שלושה מקרים");
    const long = firstSentence(`${"מילה ".repeat(60)}סוף.`);
    expect(long.endsWith("…")).toBe(true);
    expect(long.length).toBeLessThanOrEqual(161);
  });
  it("is empty for no text", () => {
    expect(firstSentence(undefined)).toBe("");
  });
});

describe("rowPills", () => {
  it("leaves out a figure the record keeps for another rule (TXH-09 stores TXH-10's three years)", () => {
    const r = defined(all["TXH-09"], "all[\"TXH-09\"] is there");
    expect(rowPills(r, "2026-11-28")).toEqual([{ name: expect.any(String), text: "6", word: "שנים" }]);
  });
  it("never shows a word, a yes or no, or a count as a pill; one or two years or months are said in words", () => {
    for (const r of Object.values(all)) for (const p of rowPills(r, "2026-11-28")) expect(p.text).toMatch(/\d|^(שנה|שנתיים|חודש|חודשיים)$/);
  });
  it("says a year as a year, never \"1 שנים\" (ETF-38's wait after removal)", () => {
    expect(rowPills(defined(all["ETF-38"], "all[\"ETF-38\"] is there"), "2026-11-28")).toContainEqual(expect.objectContaining({ text: "שנה", word: null }));
    expect(spanWords(1, "years")).toBe("שנה");
    expect(spanWords(2, "months")).toBe("חודשיים");
    expect(spanWords(3, "years")).toBeNull();
    expect(spanWords(1, "days")).toBeNull();
  });
  it("names a figure in its pill where its name fits a chip, up to four words, and leaves a longer name to the rule's card", () => {
    const figure = (value: number) => ({ value, unit: "nis", source: { url: "https://example.org", title: "t", publisher: "p", strength: "primary" }, checked: "2026-10-25", effective_from: null, effective_to: null, update_rule: "fixed in law", state: "sourced" });
    const rule = { id: "X-01", checked: "2026-10-25", recheck_date: null, figures: { base: figure(70000), four: figure(5), long: figure(200000), bare: figure(9) }, figure_names_he: { base: "תקרת הבסיס בחוק", four: "סכום אחד שני שלישי", long: "הון עצמי מינימלי של חברה בעלת רישיון" } } as unknown as RuleRecord;
    expect(rowPills(rule, "2026-11-28").map((p) => p.name)).toEqual(["תקרת הבסיס בחוק", "סכום אחד שני שלישי", null, null]);
  });
});

describe("openPart", () => {
  it("marks a rule whose text goes on, past the sentence the row shows, to an open question (TXS-14), and not an open rule, a settled one or one that leads with its question (TX2-14)", () => {
    expect(openPart(defined(all["TXS-14"], "all[\"TXS-14\"] is there"))).toBe(true);
    expect(openPart(defined(all["TX2-14"], "all[\"TX2-14\"] is there"))).toBe(false);
    expect(openPart(defined(all["TXF-04"], "all[\"TXF-04\"] is there"))).toBe(false);
    expect(openPart({ strength: "primary", text_he: "זו שאלה פתוחה. ועוד משפט." })).toBe(false);
    expect(openPart({ strength: "primary", text_he: "הכלל קבוע. אם הוא חל גם על קרן סל, זו שאלה פתוחה." })).toBe(true);
  });
});

describe("rowSource", () => {
  it("names the first source's publisher in Hebrew and counts the sources", () => {
    const s = rowSource(defined(all["TXH-09"], "all[\"TXH-09\"] is there"), {});
    expect(s.authority).toBe("רשות המסים");
    expect(s.count).toBeGreaterThan(0);
  });
});
