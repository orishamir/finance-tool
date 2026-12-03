import { describe, expect, it } from "vitest";
import { CAPS_FROM_AGE, addressId, capsFromAge, companyEntryHref, currentAddress, currentEntry, splitDocGroups } from "./company-page";
import type { RuleFigures } from "./rule-card-file";
import { loadRules, loadWrappers } from "./data.server";

const bank = { key: "bank-current-account-deposits.md", title: "עובר ושב ופיקדונות", ids: ["BANK-33", "BANK-38"], about: { "BANK-38": ["savings-plan"] } };

describe("splitDocGroups", () => {
  it("puts an entry a product record names under that product alone, and the rest under each product of the group", () => {
    const { byProduct, rest } = splitDocGroups([bank], ["bank-deposit", "savings-plan", "current-account"]);
    expect(byProduct["bank-deposit"]?.[0]?.ids).toEqual(["BANK-33"]);
    expect(byProduct["savings-plan"]?.[0]?.ids).toEqual(["BANK-33", "BANK-38"]);
    expect(byProduct["current-account"]?.[0]?.ids).toEqual(["BANK-33"]);
    expect(rest).toEqual([]);
  });
  it("keeps a named entry under each product when the page lacks the product its record names", () => {
    const { byProduct } = splitDocGroups([bank], ["bank-deposit"]);
    expect(byProduct["bank-deposit"]?.[0]?.ids).toEqual(["BANK-33", "BANK-38"]);
  });
  it("leaves a group about none of the page's products to the overview", () => {
    const { byProduct, rest } = splitDocGroups([{ key: "switching-and-transfers.md", title: "מעבר", ids: ["SW-37"] }], ["bank-deposit"]);
    expect(byProduct).toEqual({});
    expect(rest.map((g) => g.key)).toEqual(["switching-and-transfers.md"]);
  });
});

describe("addressId", () => {
  it("gives the regulator's two Hebrew-named types a Latin address, and reads the old one", () => {
    expect(addressId("מרכזית לפיצויים")).toBe("central-severance");
    expect(addressId("keren-hishtalmut")).toBe("keren-hishtalmut");
    expect(currentAddress("מרכזית לפיצויים")).toBe("central-severance");
    expect(currentAddress("central-severance")).toBe("central-severance");
  });
});

describe("a company page's products and their caps", () => {
  it("puts the self-directed fund's documents under its two products", () => {
    const { byProduct } = splitDocGroups([{ key: "ira-self-directed.md", title: "ניהול אישי", ids: ["IRA-29"] }], ["ira-provident", "ira-hishtalmut", "provident-for-annuity"]);
    expect(byProduct["ira-provident"]?.[0]?.ids).toEqual(["IRA-29"]);
    expect(byProduct["ira-hishtalmut"]?.[0]?.ids).toEqual(["IRA-29"]);
    expect(byProduct["provident-for-annuity"]).toBeUndefined();
  });

  it("says a child-savings fund's caps bind after 21, the age to which the National Insurance Institute pays its fees (CS-18)", () => {
    const rules = loadRules();
    expect(Object.keys(CAPS_FROM_AGE)).toEqual(["child-savings-provident"]);
    for (const [product, at] of Object.entries(CAPS_FROM_AGE)) {
      expect(loadWrappers().some((w) => w.id === product && w.fee_caps)).toBe(true);
      const figure = rules[at.rule]?.figures?.[at.figure] as { unit?: string } | undefined;
      expect(figure?.unit).toBe("years");
    }
    expect((rules["CS-18"]?.figures?.nii_pays_until_age as { value?: unknown } | undefined)?.value).toBe(21);
  });
});

describe("an entry's address on a company page", () => {
  it("an entry moved to a new record when its record split lands on the new one, which the page lists, on that page only", async () => {
    const { companyTermGroups, registryIdsOfPage } = await import("./institutions.server");
    const rules = loadRules();
    for (const [page, old, now] of [["altshuler-shaham", "KH-09", "KH-34"], ["harel", "KH-13", "KH-35"], ["altshuler-shaham", "KH-25", "KH-36"], ["meitav", "KH-33", "KH-37"]] as const) {
      expect(currentEntry(page, old)).toBe(now);
      const listed = companyTermGroups(registryIdsOfPage(page), rules, (f) => f).flatMap((g) => g.ids);
      expect(listed).toContain(now);
      expect(listed).not.toContain(old);
    }
    expect(currentEntry("harel", "KH-09")).toBe("KH-09");
    expect(currentEntry("altshuler-shaham", "KH-13")).toBe("KH-13");
  });
  it("a company link leads to the entry on the company's own page, or to its group when it has none", () => {
    expect(companyEntryHref({ href: "/companies/harel", hasPage: true }, "KH-09")).toBe("/companies/harel#KH-09");
    expect(companyEntryHref({ href: "/companies#terms-x", hasPage: false }, "KH-09")).toBe("/companies#terms-x");
  });
});

describe("capsFromAge", () => {
  const age = { value: 21, unit: "years", source: { url: "https://example.org", title: "t", publisher: "p", strength: "primary" }, checked: "2026-10-25", effective_from: null, effective_to: null, update_rule: "fixed in law", state: "sourced" } as const;
  const rule = (figures: Record<string, typeof age>) => ({ id: "CS-18", checked: "2026-10-25", recheck_date: null, figures, figure_names_he: { nii_pays_until_age: "הגיל" } }) as unknown as RuleFigures;
  it("reads the age from its rule's figure, with the rule's id and the figure's name", () => {
    const got = capsFromAge({ "CS-18": rule({ nii_pays_until_age: age }) }, "child-savings-provident", "2026-12-03");
    expect(got?.rule).toBe("CS-18");
    expect(got?.age).toMatchObject({ value: 21, unit: "years", about: "הגיל" });
  });
  it("is null for a product whose caps bind from the start, and where the rule or its figure is missing", () => {
    expect(capsFromAge({ "CS-18": rule({ nii_pays_until_age: age }) }, "keren-hishtalmut", "2026-12-03")).toBeNull();
    expect(capsFromAge({}, "child-savings-provident", "2026-12-03")).toBeNull();
    expect(capsFromAge({ "CS-18": rule({ other: age }) }, "child-savings-provident", "2026-12-03")).toBeNull();
  });
});
