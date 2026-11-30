// A bank's products show as the page shows them at every bank: a savings plan or a deposit in the table however many the bank has (One
// Zero's one savings plan was a card of its own), a current account as its card; and a table of plans that all share a term says it.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { buildInstitution } from "../../lib/institutions.server";
import { loadDepositTerms } from "../../lib/instruments.server";
import { companyPage as w } from "../../copy";
import { ProvenanceProvider } from "../provenance";
import { bankView } from "../decoder/institutions/page";
import { BankTable } from "./bank-views";

const data = { rules: {}, terms: {}, dimensions: {}, today: "2026-11-30" };
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const pages = [...new Set(loadDepositTerms().map((d) => d.bank))].flatMap((id) => buildInstitution(id) ?? []);

describe("a bank's products", () => {
  it("show a current account as a card and every deposit or savings plan in the table, however many", () => {
    const groups = pages.flatMap((p) => p.groups.map((g) => ({ id: p.id, g })));
    expect(groups.some(({ g }) => g.products.length === 1 && !g.products[0]?.currentAccount)).toBe(true);
    for (const { id, g } of groups) expect(bankView(g), `${id} ${g.wrapperId}`).toBe(g.products.every((x) => x.currentAccount) ? "card" : "table");
  });

  it("say a term every plan in the table shares, in the words of a table of one where it has one row", () => {
    const one = pages.find((p) => p.id === "one-zero")!.groups.find((g) => g.wrapperId === "savings-plan")!;
    expect(one.products).toHaveLength(1);
    const html = renderToStaticMarkup(
      createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data, children: createElement(BankTable, { kind: "savings", products: one.products, known: new Set<string>(), asOf: one.asOf }) })),
    );
    expect(text(html)).toContain(`${w.deposits.say.term} 12 חודשים`);
    expect(text(html)).toContain(w.deposits.sharedPlan);
    expect(text(html)).not.toContain(w.deposits.sharedPlans);
    expect(text(html)).not.toContain(w.deposits.say.unlinked.plans);
  });
});
