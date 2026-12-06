// A page's loader runs only at build (react-router.config.ts: no server, every address pre-rendered), so its data depends on the path
// alone. A change of the query on the same page (a filter tapped, an amount typed into the deposits page) must keep the data on screen
// rather than fetch the page's whole `.data` file again: every page with a loader says so in its `shouldRevalidate`, and so does the root,
// whose loader every page shares. With ssr off, React Router already skips a reload when only the query changes (it wraps each server
// loader's shouldRevalidate to compare path params; a network log of the built deposits page showed no `.data` fetch on a tap, before and
// after). These exports hold the same rule should a server ever run the loaders.
import { createMemoryRouter, type ShouldRevalidateFunctionArgs } from "react-router";
import { describe, expect, it } from "vitest";
import routes from "../routes";

type Entry = { readonly file: string; readonly children?: readonly Entry[] };
const files = (entries: readonly Entry[]): readonly string[] => entries.flatMap((e) => [e.file, ...files(e.children ?? [])]);
type RouteModule = { readonly loader?: unknown; readonly shouldRevalidate?: (args: ShouldRevalidateFunctionArgs) => boolean };
const modules = import.meta.glob<RouteModule>(["./*.tsx", "../root.tsx"]);
/** The root and the page routes (a resource route, `.ts`, has no page to keep). */
const pages = ["root.tsx", ...new Set(files(routes))].filter((f) => f.endsWith(".tsx"));
/** A file's module, by its name in routes.ts (the root's is beside it). */
function moduleOf(file: string): () => Promise<RouteModule> {
  const load = modules[file === "root.tsx" ? "../root.tsx" : file.replace(/^routes\//, "./")];
  if (load === undefined) throw new Error(`${file} is in routes.ts but not in routes/`);
  return load;
}

/** The arguments React Router passes when only the query changes on one address. */
function queryOnly(path: string): ShouldRevalidateFunctionArgs {
  const currentUrl = new URL(`http://localhost${path}?term=12`);
  const nextUrl = new URL(`http://localhost${path}?term=12&amount=150000`);
  return { currentUrl, nextUrl, currentParams: {}, nextParams: {}, formMethod: undefined, formAction: undefined, formEncType: undefined, formData: undefined, json: undefined, text: undefined, actionStatus: undefined, actionResult: undefined, defaultShouldRevalidate: true };
}

describe("a page keeps its loaded data while only the query changes", () => {
  it.each(pages)("%s", async (file) => {
    const mod = await moduleOf(file)();
    if (mod.loader === undefined) return;
    expect(mod.shouldRevalidate, `${file} has a loader and no shouldRevalidate`).toBeTypeOf("function");
    expect(mod.shouldRevalidate?.(queryOnly("/deposits"))).toBe(false);
  }, 60_000);
});

describe("a filter tapped on the deposits page", () => {
  it("runs no loader, the root's or the page's, so the browser fetches no data file", async () => {
    const [root, deposits] = await Promise.all([moduleOf("root.tsx")(), moduleOf("routes/deposits.tsx")()]);
    const ran: string[] = [];
    const loader = (id: string) => () => {
      ran.push(id);
      return null;
    };
    const router = createMemoryRouter(
      [{ id: "root", path: "/", loader: loader("root"), ...(root.shouldRevalidate ? { shouldRevalidate: root.shouldRevalidate } : {}), children: [{ id: "deposits", path: "deposits", loader: loader("deposits"), ...(deposits.shouldRevalidate ? { shouldRevalidate: deposits.shouldRevalidate } : {}) }] }],
      { initialEntries: ["/deposits"] },
    );
    await router.navigate("/deposits");
    ran.length = 0;
    await router.navigate("/deposits?term=12&amount=150000");
    expect(router.state.location.search).toBe("?term=12&amount=150000");
    expect(ran).toEqual([]);
    router.dispose();
  });
});
