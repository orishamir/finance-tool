// What a deal's fee took on the plan is named by the fee's own name inside one sentence, in the shekels of the horizon as the popup shows it
// (`feeCost`, its sheet's title `receipt.nominal.about`) and in today's money among that figure's inputs (`feeCostAbout`): no fee's name
// doubles a word of either sentence (a name that opens with "עלות" beside "העלות של" would say the word twice).
import { describe, expect, it } from "vitest";
import { invest } from "../../copy";
import { feeNameOf } from "./part-words";
import { FEE_KIND_IDS } from "./shapes";

/** A word as Hebrew reads it, its one-letter prefix (ה, ו, ב, ל, מ, ש, כ) taken off a longer word: "העלות" and "עלות" are one word. */
const stem = (word: string) => (word.length > 3 && /^[הובלמשכ]/.test(word) ? word.slice(1) : word);
const words = (text: string) => text.split(/[\s,:.()]+/).filter(Boolean).map(stem);

describe("a deal fee's cost on the plan, by its name", () => {
  it("no fee kind's name repeats a word of the sentence around it, in either money", () => {
    const sentences = [invest.dealAccount.feeCostAbout, (fee: string) => invest.receipt.nominal.about(invest.dealAccount.feeCost(fee))];
    for (const sentence of sentences) {
      const around = new Set(words(sentence("")));
      for (const kind of FEE_KIND_IDS) {
        const name = feeNameOf(kind, "עמלה במילים שלכם");
        expect(sentence(name), kind).toContain(name);
        expect(words(name).filter((w) => around.has(w)), `${kind}: ${name}`).toEqual([]);
      }
    }
  });
});
