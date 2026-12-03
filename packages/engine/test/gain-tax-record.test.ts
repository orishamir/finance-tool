// F-09, G-20: a house's record says who computes the tax on a sale there and what that computation counts beside the price (`gain_tax`,
// data-schema 3.6); the run reads it as a GainTax (`gainTaxOfRecord`) and counts each item with the rules its record names (`gainCounted`).
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ALL_COUNTED, gainCounted, WITHHELD_NOTHING_CONFIRMED } from "../src/ledgers/common.ts";
import { gainTaxOfRecord } from "../src/providers/workbench.ts";

const dir = new URL("../../../data/fees/", import.meta.url);
/** A house's latest record. */
const latest = (id: string) => {
  const name = readdirSync(dir).filter((f) => f.startsWith(`${id}@`)).sort().at(-1);
  if (name === undefined) throw new Error(`no record of ${id} in data/fees`);
  return JSON.parse(readFileSync(new URL(name, dir), "utf8"));
};

describe("a house's record as the run counts its gain", () => {
  it("Bank Hapoalim withholds and counts the sale commission and the custody and account fees, each on TXS-47, not the purchase commission", () => {
    const g = gainTaxOfRecord(latest("hapoalim"));
    expect(g).toEqual({ by: "withholder", counts: { sale: ["TXS-47"], custody: ["TXS-47"], account: ["TXS-47"] }, read: true });
    const c = gainCounted(g);
    expect([c.purchase, c.sale, c.custody, c.account]).toEqual([false, true, true, true]);
    expect(c.rules).toEqual({ sale: ["TXS-47"], custody: ["TXS-47"], account: ["TXS-47"] });
  });

  it("a withholder whose documents confirm no item (Discount, searched in TXS-47) counts none", () => {
    const record = latest("discount");
    expect(record.gain_tax.searched_in).toEqual(["TXS-47"]);
    const g = gainTaxOfRecord(record);
    // its documents were read, so an item they do not name was not found there
    expect(g).toEqual({ by: "withholder", counts: {}, read: true });
    expect(gainCounted(g).read).toBe(true);
    const c = gainCounted(g);
    expect([c.purchase, c.sale, c.custody, c.account]).toEqual([false, false, false, false]);
  });

  it("a person who reports the tax (Interactive Brokers) counts every item", () => {
    const g = gainTaxOfRecord(latest("interactive-brokers"));
    expect(g).toEqual({ by: "self" });
    const c = gainCounted(g);
    expect([c.purchase, c.sale, c.custody, c.account]).toEqual([ALL_COUNTED.purchase, ALL_COUNTED.sale, ALL_COUNTED.custody, ALL_COUNTED.account]);
    expect([c.purchase, c.sale, c.custody, c.account]).toEqual([true, true, true, true]);
  });

  it("a record with no gain_tax (an account the person typed) is read by its class: a foreign broker is the person's, any other a withholder counting none", () => {
    expect(gainTaxOfRecord({ provider: { class: "foreign_broker" } })).toEqual({ by: "self" });
    expect(gainTaxOfRecord({ provider: { class: "bank" } })).toEqual(WITHHELD_NOTHING_CONFIRMED);
    // not read: the words of G-20 say the site did not check
    expect(gainCounted(WITHHELD_NOTHING_CONFIRMED).read).toBe(false);
    expect(gainTaxOfRecord({ provider: { class: "broker" } })).toEqual(WITHHELD_NOTHING_CONFIRMED);
  });
});
