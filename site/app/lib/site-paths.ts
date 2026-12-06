// The site's own addresses, each kind built here and nowhere else, so an address changes in one place. It imports nothing, so any file,
// server or browser, can use it; the pre-rendered list (paths.server.ts) is built from the same functions, so a link and the page it
// opens always agree.
//
// A path segment is an id as the data holds it, written as it is: the data's ids are lowercase ASCII, digits and hyphens (the schemas'
// id patterns) or the regulator's company and fund numbers, which encoding leaves as they are. A query value goes through
// encodeURIComponent. A hash is written as given (without its `#`): a caller whose hash may hold any character encodes it first.

/** What follows a path: the query string as given (with its `?`, or empty) and the hash. */
const tail = (search: string, hash: string | undefined): string => `${search}${hash !== undefined && hash !== "" ? `#${hash}` : ""}`;

/**
 * Products whose guide became part of another guide (D123): the general pension fund is explained in the pension fund's guide, the
 * government bond in the bond guide (an idea guide), and the renewable money-market fund in the money-market fund's guide. Such a product
 * has no guide page of its own, and every link to its guide opens the guide it is part of; its other pages (companies, tracks, fees,
 * rules) stay.
 */
export const guideFolds: Readonly<Record<string, string>> = { "pension-general": "pension-comprehensive", "government-bond": "bond", "money-market-fund-renewable": "money-market-fund-daily" };

/**
 * A folded product (guideFolds) explained in a section of its own on the guide it is part of: that section's anchor, where its old
 * address and every link to its guide land. A product explained across the guide, with no section of its own, is not listed.
 */
export const guideFoldSections: Readonly<Record<string, string>> = { "money-market-fund-renewable": "renewable" };

/** The addresses a folded product's guide had, `/guide/<id>` for each id in guideFolds: each opens the guide the product is part of. */
export const foldedGuidePaths = (): readonly string[] => Object.keys(guideFolds).map((id) => `/guide/${id}`);

/** The guide list, `/guide`, at one of its groups (`#<group id>`). */
export const guideListPath = ({ hash }: { readonly hash?: string } = {}): string => `/guide${tail("", hash)}`;

/**
 * A guide page, `/guide/<id>`: a product's id, or a guide of its own (`limited-bond-fund`, `mutual-funds`); a folded product's opens the
 * guide it is part of, at the product's own section where it has one (guideFoldSections) and the caller names no other place.
 */
export const guidePath = (id: string, { hash }: { readonly hash?: string } = {}): string => `/guide/${guideFolds[id] ?? id}${tail("", hash ?? guideFoldSections[id])}`;

/** An exposure's own page, `/exposure/<id>` (an exposure folded into a security's guide has none: `exposureHref` picks). */
export const exposurePath = (id: string): string => `/exposure/${id}`;

/** A company's page, `/companies/<id>`, opened at one of its products (`?product=`) and at an element on it. */
export const companyPath = (id: string, { product, hash }: { readonly product?: string; readonly hash?: string } = {}): string =>
  `/companies/${id}${tail(product !== undefined && product !== "" ? `?product=${encodeURIComponent(product)}` : "", hash)}`;

/** A track's page, `/companies/<company>/<fund>`: the managing company's number and the track's fund number. */
export const trackPath = (companyId: string, fundId: string | number): string => `${companyPath(companyId)}/${fundId}`;

/** The track browser on one product, `/tracks/<product>`, with the query the page keeps (with its `?`, or empty). */
export const trackBrowserPath = (productId: string, { search = "" }: { readonly search?: string } = {}): string => `/tracks/${productId}${search}`;

/**
 * The rules page, `/rules`: filtered to one product (`?product=`), or with a query string already written by the rules page's own
 * filters (with its `?`, or empty), and at one record (`#<rule id>`).
 */
export const rulesPath = ({ product, search, hash }: { readonly product?: string; readonly search?: string; readonly hash?: string } = {}): string =>
  `/rules${tail(product !== undefined && product !== "" ? `?product=${encodeURIComponent(product)}` : (search ?? ""), hash)}`;

/** The documents page, `/documents`, at one card or group (`#<key>`). */
export const documentsPath = ({ hash }: { readonly hash?: string } = {}): string => `/documents${tail("", hash)}`;

/** The parameters page, `/parameters`, whose cards are anchored by their parameter's method id. */
export const parametersPath = "/parameters";

/** The companies page, `/companies`, with only the companies that offer one product lit (`?product=`, lib/company-focus.ts). */
export const companiesPath = ({ product }: { readonly product?: string } = {}): string => `/companies${product !== undefined && product !== "" ? `?product=${encodeURIComponent(product)}` : ""}`;

/** The deal page (the fee page, D112), `/deal`. */
export const DEAL_PATH = "/deal";

/**
 * The deal page opened on a new deal of one product (`?wrapper=`) or of one track (`?track=`, its fund number), or on one whole deal already
 * encoded, in the fragment (`#d=`, never sent to the server; lib/fee-deal/link.ts encodes a deal and builds its path, `encodedDealPath`).
 */
export const dealPagePath = (of: { readonly wrapper: string } | { readonly track: string | number } | { readonly deal: string }): string =>
  "wrapper" in of ? `${DEAL_PATH}?wrapper=${encodeURIComponent(of.wrapper)}` : "track" in of ? `${DEAL_PATH}?track=${encodeURIComponent(String(of.track))}` : `${DEAL_PATH}#d=${encodeURIComponent(of.deal)}`;

/**
 * An address of the site written whole, for a person to copy and open elsewhere (a link to a deal): `origin` and `base` are where the site
 * is served (the page's origin and the basename, with its last slash), `path` one of the paths above.
 */
export const siteAddress = (origin: string, base: string, path: string): string => `${origin}${base.replace(/\/+$/, "")}${path}`;

// ---------------------------------------------------------------- the index page

/** The index page (/indices, with no redirect from /invest): `/indices/<x>` for the exposure `index-<x>`, a custom index at `/indices?custom=<id>`. */
export const INDICES_PATH = "/indices";
export const indexPath = (exposureId: string): string => `${INDICES_PATH}/${exposureId.replace(/^index-/, "")}`;
export const customIndexPath = (id: string): string => `${INDICES_PATH}?custom=${encodeURIComponent(id)}`;
export const exposureIdOfSlug = (slug: string): string => `index-${slug}`;
/** The index page with one fund picked, at the account where it leaves the most (pair-pick.ts `pickAt`). */
export const fundOnIndexPath = (exposureId: string, fundId: string): string => `${indexPath(exposureId)}?fund=${encodeURIComponent(fundId)}`;
/** The index page with one house picked, for a house's own page. */
export const housePath = (houseId: string, exposureId = "index-sp500"): string => `${indexPath(exposureId)}?house=${encodeURIComponent(houseId)}`;
/** A house's page opens the index page with a new deal filled from its price list, in the popup that edits a deal on the page (`own`). */
export const ownAccountPath = (houseId: string, exposureId = "index-sp500"): string => `${indexPath(exposureId)}?house=${encodeURIComponent(houseId)}&own=${encodeURIComponent(houseId)}`;
/** A house's own page, opened at its securities account: who its price is for, its fees and where they stand, its offers (D57 amended). */
export const brokeragePagePath = (houseId: string): string => companyPath(houseId, { product: "brokerage" });
