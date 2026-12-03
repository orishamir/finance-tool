// A company's pages as the build draws them: a bank's overview says a current account that pays no interest pays none, with no condition
// to qualify for; a self-directed (IRA) track links to its own product's list of tracks; a child-savings fee in a company's overview is
// labelled as its track page labels it.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createStaticHandler, createStaticRouter, Outlet, StaticRouterProvider, type RouteObject } from "react-router";
import { describe, expect, it } from "vitest";
import { InputsProvider } from "../lib/inputs";
import { loadCma } from "../lib/data.server";
import { loadDepositTerms } from "../lib/instruments.server";
import { trackBrowserPath, trackPath } from "../lib/site-paths";
import { companyPage, help, track as trackWords, trackBrowser } from "../copy";
import { companyPath } from "../lib/site-paths";
import { CHILD_SAVINGS } from "../components/tracks/list";
import CompanyPage, { loader as companyLoader } from "./company";
import TrackPage, { loader as trackLoader } from "./track";

const shell = () => createElement(InputsProvider, null, createElement(Outlet));
const routes: RouteObject[] = [
  {
    id: "root",
    path: "/",
    Component: shell,
    children: [
      { id: "company", path: "companies/:id", loader: companyLoader as never, Component: CompanyPage as never },
      { id: "track", path: "companies/:id/:fund", loader: trackLoader as never, Component: TrackPage as never },
    ],
  },
];
const handler = createStaticHandler(routes);

/** A page as the build draws it. */
async function draw(path: string): Promise<string> {
  const context = await handler.query(new Request(`http://localhost${path}`));
  if (context instanceof Response) throw new Error(`${path} answers with a redirect`);
  return renderToStaticMarkup(createElement(StaticRouterProvider, { router: createStaticRouter(handler.dataRoutes, context), context }));
}

/** The words a reader sees, the marks that keep a figure's direction taken out. */
const words = (html: string) =>
  html
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/[⁦-⁩‎‏]/g, "")
    .replace(/\s+/g, " ");

describe("a bank's overview of its current account", () => {
  const fact = companyPage.overviewFact;
  // the banks whose current-account records all print a rate of 0, none of them in doubt
  const byBank = new Map<string, ReturnType<typeof loadDepositTerms>>();
  for (const d of loadDepositTerms()) if (d.wrapper_id === "current-account") byBank.set(d.bank, [...(byBank.get(d.bank) ?? []), d]);
  const none = [...byBank].filter(([, ds]) => ds.every((d) => d.rate_offered.value === 0 && !d.doubt_he)).map(([bank]) => bank);
  it("says the bank pays no interest, with no condition to qualify for, where every record prints 0 (Hapoalim, Massad, Mizrahi-Tefahot)", async () => {
    expect(none).toEqual(expect.arrayContaining(["hapoalim", "massad", "mizrahi-tefahot"]));
    for (const bank of none) {
      const text = words(await draw(`/companies/${bank}`));
      expect(text, bank).toContain(`${fact.current(false)} ${fact.noInterest}`);
      expect(text, bank).not.toContain(fact.current(true));
    }
  });
  it("keeps a rate above 0 as its figure", async () => {
    const paying = [...byBank].find(([, ds]) => ds.some((d) => typeof d.rate_offered.value === "number" && d.rate_offered.value > 0))?.[0];
    expect(paying).toBeTruthy();
    expect(words(await draw(`/companies/${paying ?? ""}`))).not.toContain(fact.noInterest);
  });
});

describe("a self-directed track's page", () => {
  it("links to its own product's list of tracks, not the ordinary product's", async () => {
    const one = new Map<string, { t: ReturnType<typeof loadCma>["tracks"][number]; ordinary: string }>();
    for (const t of loadCma().tracks) if (t.selfDirected && t.wrapperId && !one.has(t.selfDirected)) one.set(t.selfDirected, { t, ordinary: t.wrapperId });
    expect([...one.keys()].sort((a, b) => a.localeCompare(b))).toEqual(["ira-hishtalmut", "ira-provident"]);
    for (const [own, { t, ordinary }] of one) {
      const html = await draw(trackPath(t.companyId, t.fundId));
      expect(html, t.name).toContain(`href="${trackBrowserPath(own)}"`);
      expect(html, t.name).not.toContain(`href="${trackBrowserPath(ordinary)}"`);
    }
  });
});

describe("a child-savings fee in a company's overview", () => {
  it("says it is over the whole track, with the track page's caution \"?\", and no other product's fee does", async () => {
    const t = loadCma().tracks.find((x) => x.wrapperId === CHILD_SAVINGS);
    expect(t).toBeTruthy();
    const html = await draw(companyPath(t?.companyId ?? ""));
    const caution = `aria-label="${help.catchLabel.replace("{about}", trackBrowser.childFee.about)}"`;
    const said = words(html).match(new RegExp(`[\\d.]+% ${trackWords.feeOver21}`, "g")) ?? [];
    expect(said.length).toBeGreaterThan(0);
    // after the fee, once for each drawing of the overview's row, each with its "?", and after no other fee
    expect(html.split(caution).length - 1).toBe(said.length);
    expect(words(html).split(trackWords.feeOver21).length - 1).toBe(said.length);
  });
});
