// Each fold on /documents of a company with no page here opens its entries as that company's page would (`pageCompanies`): a record two
// such companies share (TXF-49, BlackRock's and Invesco's) shows under each only that company's part. The fold's rows are replaced by a
// probe that says which companies the data they read stands for.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { ProvenanceProvider, useProvenanceData, type ProvenanceData } from "../provenance";

vi.mock("../company/docs", () => ({
  Entries: ({ ids }: { ids: readonly string[] }) => createElement("p", { "data-probe": ids.join(",") }, (useProvenanceData()?.pageCompanies ?? []).join(",")),
}));

const { NoPageCompanyTerms } = await import("./company-terms");

describe("a fold of a company with no page here", () => {
  it("opens its entries as that company's page would, a shared record under each company its own", () => {
    const data = { rules: {}, terms: {}, dimensions: {}, today: "2026-11-30" } as ProvenanceData;
    const companies = [
      { id: "blackrock", name: "BlackRock", ids: ["X-1"] },
      { id: "invesco", name: "Invesco", ids: ["X-1"] },
    ];
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ProvenanceProvider, { data } as never, createElement(NoPageCompanyTerms, { companies, none: [] }))));
    const probes = [...html.matchAll(/<p data-probe="([^"]*)">([^<]*)<\/p>/g)].map((m) => [m[1], m[2]]);
    expect(probes).toEqual([
      ["X-1", "blackrock"],
      ["X-1", "invesco"],
    ]);
  });
});
