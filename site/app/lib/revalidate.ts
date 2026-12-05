import type { ShouldRevalidateFunctionArgs } from "react-router";

/**
 * A page's `shouldRevalidate`. Its loader runs only at build (react-router.config.ts: no server, every address pre-rendered), so its data
 * depends on the path alone: a change of the query on the same page (a filter, an order, a typed amount, all kept in the address) keeps
 * the data on screen instead of fetching the page's `.data` file again. With ssr off React Router already does this; the export holds the
 * rule should a server run the loaders. routes/revalidate.test.ts holds the root and every page with a loader to it.
 */
export function keepDataOnSamePath({ currentUrl, nextUrl, defaultShouldRevalidate }: ShouldRevalidateFunctionArgs): boolean {
  return currentUrl.pathname === nextUrl.pathname ? false : defaultShouldRevalidate;
}
