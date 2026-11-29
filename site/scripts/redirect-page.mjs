// A redirect page of the build: React Router pre-renders a path whose loader throws a redirect (a folded guide's old address, guideFolds
// in app/lib/site-paths.ts) as a page of its own, with no script, that sends the browser on by a <meta http-equiv="refresh">. It is an
// address, not a page: the checks over the built pages read it as a redirect (link-preview-check) or leave it out of the pages they open
// (the layout, chart, policy and hit checks), and check the page it leads to as that page.
import { readFileSync } from "node:fs";

const REFRESH = /<meta\s+http-equiv="refresh"\s+content="(\d+);url=([^"]*)"\s*\/?>/i;

/** Where a redirect page sends the browser and after how many seconds, or null for any other page (one with a script, or no refresh). */
export function redirectOf(html) {
  if (/<script\b/i.test(html)) return null;
  const m = html.match(REFRESH);
  if (!m) return null;
  return { delay: Number(m[1]), to: m[2].replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&") };
}

/** Whether a built file (a page's index.html) is a redirect page. */
export const isRedirectPage = (file) => redirectOf(readFileSync(file, "utf8")) !== null;
