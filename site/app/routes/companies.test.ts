// The companies page as the build draws it, over fixed data: the age its loader reads for a child-savings fee reaches the pane in focus,
// whose fee line then carries the track page's caution "?".
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createStaticHandler, createStaticRouter, Outlet, StaticRouterProvider, type RouteObject } from "react-router";
import { describe, expect, it } from "vitest";
import { help, trackBrowser } from "../copy";
import { InputsProvider } from "../lib/inputs";
import type { FocusData } from "../lib/company-focus";
import { CHILD_SAVINGS } from "../lib/track-browser";
import type { SiteValue } from "../lib/value";
import Companies from "./companies";

const focus: FocusData = {
  kinds: [{ id: CHILD_SAVINGS, name: "חיסכון לכל ילד", type: "savings", unit: "tracks" }],
  companies: [{ id: "house", name: "בית השקעות", short: "בית", group: "houses", match: "בית השקעות", line: null, products: [{ id: CHILD_SAVINGS, count: 4, fees: { low: 0.2, high: 0.5 }, href: "/companies/house" }], sections: [], terms: 0 }],
};
const age: SiteValue = { value: 21, unit: "years", source: { url: "https://example.org", title: "t", publisher: "p", strength: "primary" }, checked: "2026-10-25", effective_from: null, effective_to: null, update_rule: "fixed in law", state: "sourced" };

/** The page drawn with its loader's data fixed, the age as given. */
async function draw(childAge: SiteValue | null): Promise<string> {
  const loader = () => ({ focus, today: "2026-12-03", childAge, heads: {}, figures: {}, dimensions: {} });
  const routes: RouteObject[] = [{ id: "root", path: "/", Component: () => createElement(InputsProvider, null, createElement(Outlet)), children: [{ id: "companies", path: "companies", loader, Component: Companies as never }] }];
  const handler = createStaticHandler(routes);
  const context = await handler.query(new Request("http://localhost/companies"));
  if (context instanceof Response) throw new Error("/companies answers with a redirect");
  return renderToStaticMarkup(createElement(StaticRouterProvider, { router: createStaticRouter(handler.dataRoutes, context), context }));
}

describe("the companies page's child-savings fee", () => {
  const caution = `aria-label="${help.catchLabel.replace("{about}", trackBrowser.childFee.about)}"`;
  it("carries the caution \"?\" with the age the loader read", async () => {
    expect(await draw(age)).toContain(caution);
  });
  it("carries none without the age", async () => {
    expect(await draw(null)).not.toContain(caution);
  });
});
