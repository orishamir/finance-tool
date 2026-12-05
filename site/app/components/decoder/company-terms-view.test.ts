// Each fold on /documents of a company with no page here opens its entries as that company's page would (`pageCompanies`): a record two
// such companies share (TXF-49, BlackRock's and Invesco's) shows under each only that company's part. The fold's rows are replaced by a
// probe that says which companies the data they read stands for. Modules are shared across test files (vitest `isolate: false`), so the
// probe is mocked on a fresh module graph, and the provider is read from the same graph as the fold.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterAll, describe, expect, it, vi } from "vitest";

afterAll(() => {
  vi.doUnmock("../company/docs");
  vi.resetModules();
});

describe("a fold of a company with no page here", () => {
  it("opens its entries as that company's page would, a shared record under each company its own", async () => {
    vi.resetModules();
    const prov = await import("../provenance");
    vi.doMock("../company/docs", () => ({
      Entries: ({ ids }: { readonly ids: readonly string[] }) => createElement("p", { "data-probe": ids.join(",") }, (prov.useProvenanceData()?.pageCompanies ?? []).join(",")),
    }));
    const { NoPageCompanyTerms } = await import("./company-terms");
    const data = { rules: {}, terms: {}, dimensions: {}, today: "2026-11-30" } as import("../provenance").ProvenanceData;
    const companies = [
      { id: "blackrock", name: "BlackRock", ids: ["X-1"] },
      { id: "invesco", name: "Invesco", ids: ["X-1"] },
    ];
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(prov.ProvenanceProvider, { data } as never, createElement(NoPageCompanyTerms, { companies, none: [] }))));
    const probes = [...html.matchAll(/<p data-probe="([^"]*)">([^<]*)<\/p>/g)].map((m) => [m[1], m[2]]);
    expect(probes).toEqual([
      ["X-1", "blackrock"],
      ["X-1", "invesco"],
    ]);
  });
});
