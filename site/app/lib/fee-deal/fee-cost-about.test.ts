// What a deal's fee took on the plan is named by the fee's own name inside one sentence (`feeCostAbout`): no fee's name doubles a word of
// that sentence (a name that opens with "עלות" beside "העלות של" would say the word twice).
import { describe, expect, it } from "vitest";
import { invest } from "../../copy";
import { feeNameOf } from "./part-words";
import { FEE_KIND_IDS } from "./shapes";

/** A word as Hebrew reads it, its one-letter prefix (ה, ו, ב, ל, מ, ש, כ) taken off a longer word: "העלות" and "עלות" are one word. */
const stem = (word: string) => (word.length > 3 && /^[הובלמשכ]/.test(word) ? word.slice(1) : word);
const words = (text: string) => text.split(/[\s,:.()]+/).filter(Boolean).map(stem);

describe("a deal fee's cost on the plan, by its name", () => {
  it("no fee kind's name repeats a word of the sentence around it", () => {
    const around = new Set(words(invest.dealAccount.feeCostAbout("")));
    for (const kind of FEE_KIND_IDS) {
      const name = feeNameOf(kind, "עמלה במילים שלכם");
      expect(invest.dealAccount.feeCostAbout(name), kind).toContain(name);
      expect(words(name).filter((w) => around.has(w)), `${kind}: ${name}`).toEqual([]);
    }
  });
});
