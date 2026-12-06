import type { MetaDescriptor } from "react-router";
import type { ReactElement } from "react";
import { isRouteErrorResponse, Links, Meta, Outlet, Scripts, useLocation, useNavigationType, useRouteError } from "react-router";
import { useEffect, useRef, type ReactNode } from "react";
import "./app.css";
import interLatin from "../../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url";
import heeboHebrew from "../../node_modules/@fontsource-variable/heebo/files/heebo-hebrew-wght-normal.woff2?url";
import { InputsProvider } from "./lib/inputs";
import NotFound from "./routes/not-found";
import { PageShell } from "./components/shell";
import { Button } from "./components/kit";
import { pagePreview, site, system } from "./copy";
import { pageMeta, type MetaPlace } from "./lib/page-meta";
import { useIsoLayoutEffect } from "./lib/hooks";
import { hashId } from "./lib/address-hash";
import { storeOf } from "./lib/edge";
import { andThen, parseJson } from "@finance-tool/schema";
import { z } from "zod";
import { keepDataOnSamePath } from "./lib/revalidate";

/** The root's data is built once, the same for every page: a change of the query keeps it (lib/revalidate.ts). */
export const shouldRevalidate = keepDataOnSamePath;

/**
 * What every page's provenance sheet needs to know: which parameters each formula uses, which parameter card each id belongs to,
 * the Hebrew name of each source host, the open questions' status and Hebrew lines from data/open-questions.json, and
 * where each company's terms are listed (a rule card that names a company links there, D30), and per record that is not general the
 * companies whose own document it cites (only those list it). PageShell reads it.
 */
export async function loader() {
  const { rootData } = await import("./lib/root.server");
  return rootData();
}

/**
 * The head of a page no route answers for (the fallback the build writes as 404.html): the site's own card. Each route's `meta` replaces
 * it. An address a route matches but finds nothing at (`/guide/nonexistent`, `/companies/999999999`) ends at this route's boundary, whose
 * head is this: the not-found page's title, as its heading says.
 */
export function meta({ location, error }: MetaPlace & { readonly error?: unknown }): readonly MetaDescriptor[] {
  if (isNotFound(error)) return pageMeta({ title: system.notFound.title, description: pagePreview.notFound, location });
  return pageMeta({ title: null, description: site.tagline, location });
}

export function links() {
  return [
    { rel: "icon", type: "image/svg+xml", href: `${import.meta.env.BASE_URL}favicon.svg` },
    // the two fonts every page uses, fetched with the HTML instead of after the CSS
    { rel: "preload", as: "font", type: "font/woff2", href: heeboHebrew, crossOrigin: "anonymous" as const },
    { rel: "preload", as: "font", type: "font/woff2", href: interLatin, crossOrigin: "anonymous" as const },
  ];
}

const SCROLL_KEY = "mekor.scroll";
/** What the tab keeps under SCROLL_KEY: a position by entry key. Anything else is unreadable, and the positions start empty. */
const keptPositions = z.record(z.string(), z.number());
const positions: Record<string, number> = {};
// private mode, or text that is not JSON: positions then live only until reload
const keptText = andThen(storeOf("session"), (s) => s.get(SCROLL_KEY));
const keptJson = keptText.ok ? parseJson(keptText.value ?? "{}") : null;
const kept = keptJson?.ok === true ? keptPositions.safeParse(keptJson.value) : null;
if (kept?.success === true) Object.assign(positions, kept.data);
const persist = (): void => {
  const keys = Object.keys(positions);
  for (const k of keys.slice(0, Math.max(0, keys.length - 60))) delete positions[k];
  // as above: a tab that keeps nothing keeps the positions until reload
  andThen(storeOf("session"), (s) => s.set(SCROLL_KEY, JSON.stringify(positions)));
};

/**
 * The key a scroll position is kept under: the history entry and its address. Every page loaded fresh in a tab (a typed
 * address, a bookmark, a reload) has the entry key "default", so the key alone brought one page's position to another
 * page (found by tools/jump-check.mjs: a guide page typed after scrolling another opened 2, 900 px down).
 */
const entryKey = (l: { readonly key: string; readonly pathname: string; readonly search: string }): string => `${l.key}:${l.pathname}${l.search}`;

/**
 * Scroll position per history entry. Back and forward bring the page to where it was, waiting for
 * the page to be tall enough and turning off the smooth scrolling meanwhile (it made the jump arrive after the check);
 * a new page opens at the top, or at its `#` target. Replaces the router's ScrollRestoration. A change of the query on the
 * same page (a filter or a switch that keeps its state in the address, passing `preventScrollReset`) keeps the place, so
 * pressing such a control never moves the page under the pointer (tools/jump-check.mjs).
 */
function RestoreScroll(): null {
  const location = useLocation();
  const type = useNavigationType();
  const lastPath = useRef<string | null>(null);
  useEffect(() => {
    window.history.scrollRestoration = "manual";
    const save = (): void => persist();
    window.addEventListener("pagehide", save);
    return () => window.removeEventListener("pagehide", save);
  }, []);
  // the entry the window's scroll belongs to, set at the commit that shows it: a listener tied to its own entry and removed with the
  // passive effects would still hear the scroll the next page's restoring makes, and keep that page's place as its own (a page left at
  // its top then came back by Forward at the place of the page Back had restored)
  const current = useRef("");
  useEffect(() => {
    const on = (): void => {
      if (current.current) positions[current.current] = window.scrollY;
    };
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => persist, [location.key]);
  useIsoLayoutEffect(() => {
    current.current = entryKey(location);
    const samePage = lastPath.current === location.pathname;
    lastPath.current = location.pathname;
    if (type !== "POP" && samePage && !location.hash) return;
    const html = document.documentElement;
    const target = type === "POP" ? positions[entryKey(location)] : undefined;
    // with scrollRestoration manual the browser leaves the window where the page before stood, so an entry with no position kept
    // (never scrolled) or a kept 0 is brought to its top here, Back and Forward included, at once rather than by the page's smooth
    // scrolling, which would show the old page's place sliding away
    if (target === undefined || target <= 0) {
      const el = target === undefined && location.hash ? document.getElementById(hashId(location.hash)) : null;
      if (el) el.scrollIntoView();
      else window.scrollTo({ top: 0, behavior: "instant" });
      return;
    }
    html.style.scrollBehavior = "auto";
    let frame = 0;
    const started = performance.now();
    const stop = (): void => {
      window.cancelAnimationFrame(frame);
      html.style.scrollBehavior = "";
      window.removeEventListener("wheel", stop);
      window.removeEventListener("touchstart", stop);
      window.removeEventListener("keydown", stop);
    };
    const tick = (): void => {
      window.scrollTo(0, target);
      const reached = Math.abs(window.scrollY - target) < 2;
      if (reached || performance.now() - started > 1500) return stop();
      frame = window.requestAnimationFrame(tick);
    };
    window.addEventListener("wheel", stop, { passive: true });
    window.addEventListener("touchstart", stop, { passive: true });
    window.addEventListener("keydown", stop);
    tick();
    return stop;
  }, [location.key]);
  return null;
}

export function Layout({ children }: { readonly children: ReactNode }): ReactElement {
  return (
    <html lang="he" dir="rtl">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="color-scheme" content="dark" />
        <meta name="robots" content="noindex" />
        {/* Zod tests whether it may compile code with Function(""), which the Content Security Policy refuses and reports
            on every page; this turns that test off before any schema is built (route modules build theirs as they load). */}
        <script dangerouslySetInnerHTML={{ __html: "globalThis.__zod_globalConfig = { jitless: true };" }} />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <RestoreScroll />
        <Scripts />
      </body>
    </html>
  );
}

export default function App(): ReactElement {
  return (
    <InputsProvider>
      <Outlet />
    </InputsProvider>
  );
}

/** A route's `.data` file is missing: GitHub Pages answers it with 404.html, and the router reports a decode or
 * "no result" error instead of a 404 response. That is an unknown address, not a failure. */
function isMissingData(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return /No result found for routeId|Unable to decode turbo-stream/.test(error.message);
}

/** An error that means the address names nothing: a loader's 404, or a missing `.data` file. */
function isNotFound(error: unknown): boolean {
  return (isRouteErrorResponse(error) && error.status === 404) || isMissingData(error);
}

export function ErrorBoundary(): ReactElement {
  const error = useRouteError();
  if (isNotFound(error)) return <NotFound />;
  return (
    <PageShell current="other" data={{ rules: {}, terms: {}, dimensions: {}, today: "" }}>
      <div className="mx-auto w-full max-w-measure flex flex-col gap-4 pt-10">
        <h1 className="text-2xl font-semibold">{system.wentWrong.title}</h1>
        <p>{system.wentWrong.line}</p>
        <div className="flex flex-wrap gap-x-6">
          <a href={import.meta.env.BASE_URL} className="text-link min-h-target inline-flex items-center hover:underline">
            {system.wentWrong.home}
          </a>
          <Button variant="quiet" flush onClick={() => window.location.reload()}>
            {system.wentWrong.reload}
          </Button>
        </div>
      </div>
    </PageShell>
  );
}
