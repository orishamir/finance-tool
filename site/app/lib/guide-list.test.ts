// The guide list (D123) and the pages it leaves out: a page is on the site with links to it (guidelines/project.md), so every guide and
// exposure page the build pre-renders is reached from /guide, or from a guide page /guide reaches, through the links those pages' data
// draw ("כדאי להכיר גם", the securities a wrapper holds, the exposures it can hold, the accounts a security is held in).
import { describe, expect, it } from "vitest";
import { brands, guideIndex } from "../copy";
import { guideList, indexChipOrder } from "./guide-list";
import { prerenderPaths } from "./paths.server";
import { foldedGuidePaths, guideFoldSections, guideFolds, guidePath } from "./site-paths";
import { loadProducts } from "./data.server";
import { loadExposures } from "./instruments.server";
import { loader as listLoader } from "../routes/guide-index";
import { loader as guideLoader } from "../routes/guide";

const entries = guideList.flatMap((g) => (g.kind === "cards" ? g.entries : []));
const paths = new Set(prerenderPaths());

describe("the guide list", () => {
  it("names each entry once, and each group once", () => {
    expect(new Set(entries.map((e) => e.key)).size).toBe(entries.length);
    expect(new Set(guideList.map((g) => g.id)).size).toBe(guideList.length);
  });

  it("leads every live entry to a page the build pre-renders", () => {
    for (const e of entries) if (e.page !== null) expect(paths.has(e.page), `${e.key} → ${e.page}`).toBe(true);
  });

  it("gives every entry, written or not, a name and a line", () => {
    for (const e of entries) {
      expect(guideIndex.entries[e.key].name.length).toBeGreaterThan(0);
      expect(guideIndex.entries[e.key].line.length).toBeGreaterThan(0);
    }
  });

  it("shows every equity index the records hold as a chip to its own page, named without the word the heading says", async () => {
    const { indices } = await listLoader();
    expect(indices.map((i) => i.id).sort()).toEqual(loadExposures().filter((e) => e.kind === "equity_index").map((e) => e.id).sort());
    for (const i of indices) {
      expect(paths.has(i.href), i.href).toBe(true);
      expect(i.label.startsWith(brands.funds.indexWord), i.label).toBe(false);
    }
  });

  it("shows the indices it names in its own order, each one the records hold", async () => {
    const { indices } = await listLoader();
    const ids = new Set(loadExposures().map((e) => e.id));
    for (const id of indexChipOrder) expect(ids.has(id), id).toBe(true);
    expect(indices.slice(0, indexChipOrder.length).map((i) => i.id)).toEqual([...indexChipOrder]);
  });
});

describe("every guide and exposure page is reached from /guide", () => {
  it("through the list, then the links of each guide page it reaches", async () => {
    const products = new Set<string>(loadProducts().map((p) => p.id));
    const { indices } = await listLoader();
    const reached = new Set<string>([...entries.map((e) => e.page), ...indices.map((i) => i.href)]);
    const queue = [...reached];
    for (let path = queue.shift(); path !== undefined; path = queue.shift()) {
      const id = path.replace(/^\/guide\//, "");
      if (path === id || !products.has(id)) continue;
      const d = await guideLoader({ params: { id } } as never);
      // a beginner guide (D122) links its related guides and the exposures its words name; a product guide also its securities and accounts
      const out = d.kind === "beginner" ? [...d.related.map((x) => x.href), ...d.exposures.map((x) => x.href)] : [...d.related.map((x) => x.href), ...d.securities.map((x) => x.href), ...d.exposures.map((x) => x.href), ...(d.heldIn?.accounts.map((a) => guidePath(a.id)) ?? [])];
      for (const to of out)
        if (!reached.has(to)) {
          reached.add(to);
          queue.push(to);
        }
    }
    // a folded guide's old address is a redirect to the guide it is part of, not a page of its own
    const redirects = new Set(foldedGuidePaths());
    const unreached = [...paths].filter((p) => /^\/(guide|exposure)\//.test(p) && !reached.has(p) && !redirects.has(p));
    expect(unreached).toEqual([]);
  }, 120_000);
});

describe("a folded guide's old address (guideFolds, D123)", () => {
  it("is pre-rendered, so a saved link opens the guide it is part of on the built site instead of the host's 404", () => {
    const folded = Object.keys(guideFolds);
    expect(folded.length).toBeGreaterThan(0);
    for (const id of folded) expect(paths.has(`/guide/${id}`), id).toBe(true);
  });

  it("throws a permanent redirect to that guide, at the product's own section where it has one, which the build writes as a page that leads on at once", async () => {
    for (const [id, into] of Object.entries(guideFolds)) {
      const moved: unknown = await guideLoader({ params: { id } } as never).catch((r: unknown) => r);
      if (!(moved instanceof Response)) throw new Error(`${id}: the loader returned instead of throwing a redirect`);
      expect(moved.status, id).toBe(301);
      const section = guideFoldSections[id];
      expect(moved.headers.get("Location"), id).toBe(`/guide/${into}${section ? `#${section}` : ""}`);
      expect(paths.has(`/guide/${into}`), into).toBe(true);
    }
  });
});

describe("a guide's related chips", () => {
  it("give two products whose guides are one (guideFolds, D123) one chip, and never the page itself", async () => {
    const d = await guideLoader({ params: { id: "provident-for-annuity" } } as never);
    const hrefs = d.related.map((x) => x.href);
    expect(hrefs).toContain(guidePath("pension-comprehensive"));
    expect(new Set(hrefs).size).toBe(hrefs.length);
    expect(hrefs).not.toContain(guidePath("provident-for-annuity"));
  });
});
