// A page's loader runs only at build (react-router.config.ts: no server, every address pre-rendered), so its data depends on the path
// alone. A change of the query on the same page (a filter tapped, an amount typed into the deposits page) must keep the data on screen
// rather than fetch the page's whole `.data` file again: every page with a loader says so in its `shouldRevalidate`.
import type { ShouldRevalidateFunctionArgs } from "react-router";
import { describe, expect, it } from "vitest";
import routes from "../routes";

type Entry = { file: string; children?: readonly Entry[] };
const files = (entries: readonly Entry[]): string[] => entries.flatMap((e) => [e.file, ...files(e.children ?? [])]);
type RouteModule = { loader?: unknown; shouldRevalidate?: (args: ShouldRevalidateFunctionArgs) => boolean };
const modules = import.meta.glob<RouteModule>("./*.tsx");
/** The page routes (a resource route, `.ts`, has no page to keep). */
const pages = [...new Set(files(routes))].filter((f) => f.endsWith(".tsx"));

/** The arguments React Router passes when only the query changes on one address. */
function queryOnly(path: string): ShouldRevalidateFunctionArgs {
  const currentUrl = new URL(`http://localhost${path}?term=12`);
  const nextUrl = new URL(`http://localhost${path}?term=12&amount=150000`);
  return { currentUrl, nextUrl, currentParams: {}, nextParams: {}, formMethod: undefined, formAction: undefined, formEncType: undefined, formData: undefined, json: undefined, text: undefined, actionStatus: undefined, actionResult: undefined, defaultShouldRevalidate: true };
}

describe("a page keeps its loaded data while only the query changes", () => {
  it.each(pages)("%s", async (file) => {
    const load = modules[file.replace(/^routes\//, "./")];
    if (load === undefined) throw new Error(`${file} is in routes.ts but not in routes/`);
    const mod = await load();
    if (mod.loader === undefined) return;
    expect(mod.shouldRevalidate, `${file} has a loader and no shouldRevalidate`).toBeTypeOf("function");
    expect(mod.shouldRevalidate?.(queryOnly("/deposits"))).toBe(false);
  }, 60_000);
});
