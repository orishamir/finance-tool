// The chart over time's two forms, as the server draws them: a product guide's (wide) has the assumptions' panel beside the chart, and a
// beginner guide's (narrow) has only the chips that open them in a sheet.
import { createElement, type ComponentProps } from "react";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { guide as guideCopy, values as valuesCopy } from "../../copy";
import { InputsProvider } from "../../lib/inputs";
import { loader } from "../../routes/guide";
import { ProvenanceProvider } from "../provenance";
import { Timeline } from "./Timeline";

const data = await loader({ params: { id: "bank-deposit" } } as Parameters<typeof loader>[0]);
if (data.kind !== "product" || !data.bundle || !data.initial) throw new Error("the bank deposit's guide is a product guide with a chart over time");
const { bundle, initial } = data;
const provenance = { data: { rules: {}, heads: data.heads, figures: data.figures, terms: data.termsById, dimensions: data.dimensionNames, today: data.today } } as ComponentProps<typeof ProvenanceProvider>;
const draw = (variant?: "wide" | "narrow") =>
  renderToString(createElement(MemoryRouter, null, createElement(InputsProvider, null, createElement(ProvenanceProvider, provenance, createElement(Timeline, { bundle, initial, wrapperName: data.name, ...(variant ? { variant } : {}) })))));
const panel = `aria-label="${valuesCopy.title}"`;

describe("the chart over time's forms", () => {
  it("on a product guide, sets the assumptions' panel beside the chart, the chips for a phone's width", () => {
    const html = draw();
    expect(html).toContain(panel);
    expect(html).toContain(guideCopy.chips.all);
  });

  it("in its narrow form, has no panel, only the chips", () => {
    const html = draw("narrow");
    expect(html).not.toContain(panel);
    expect(html).toContain(guideCopy.chips.all);
  });
});
