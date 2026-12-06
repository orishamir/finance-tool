// The companies page (/companies): every company at once beside one company in focus. What the loader ships for each company, and the
// pure logic of the page's filters: which companies a type, a product and a search match, the counts the chips, the group heads and the
// status line say, and the page's address. Nothing here reads files; lib/company-focus.server.ts builds the data at build.
import type { DateSpan } from "./date-span";
import { companyFocus as w } from "../copy";
import { countPhrase, fmt } from "./format";
import { normalize } from "./normalize";
import type { SiteValue } from "./value";
import { defined } from "@finance-tool/schema";

/** The four kinds of product the page filters by, the designer's grouping. */
export const productTypes = ["savings", "funds", "trade", "bank"] as const;
export type ProductType = (typeof productTypes)[number];
export type TypeChoice = ProductType | "all";

/** The three groups of the list, in their order. */
export const companyGroups = ["houses", "managers", "banks"] as const;
export type CompanyGroup = (typeof companyGroups)[number];

/** How a product's count is said: the tracks of a provident product, a brand's funds, a bank's deposits or savings plans, or "יש" for
 *  what has no count (a securities account, a current account). */
export type CountUnit = "tracks" | "funds" | "deposits" | "plans" | "has";

/** One product the page can filter by: its id is the company page's own id for it (its `?product=`), so the arrow opens it there. */
export interface FocusProductKind {
  readonly id: string;
  readonly name: string;
  readonly type: ProductType;
  readonly unit: CountUnit;
}

/** One product of one company, with what its row's quiet line says. The figures here are plain numbers, so the page draws at once;
 *  their sourced values (with what each was computed from) come from /company-figures.json once the page is open (`FocusFigures`). */
export interface FocusProduct {
  readonly id: string;
  /** The number of tracks, funds, deposits or plans; null for a product said with "יש". */
  readonly count: number | null;
  /** A provident product: the company's assets in it, NIS millions (F-99), and the range of its tracks' fees from savings (F-100). */
  readonly assets?: number | null;
  readonly fees?: { readonly low: number; readonly high: number } | null;
  /** A securities account: the names of its price list's groups of fees. */
  readonly tariffGroups?: string[];
  /** Deposits and savings plans: the oldest and the newest "נכון ליום" of the bank's records of them, ISO. */
  readonly asOf?: DateSpan<string> | null;
  /** Where the arrow opens the product on the company's page. */
  readonly href: string;
}

/** The one line under a company's name in the pane. `at`: the day the price list was collected, ISO. */
export type FocusLine = { readonly kind: "tariff"; readonly at: string } | { readonly kind: "class"; readonly text: string };

/** The sourced values behind a company's figures, by company id: its line's date and each product's figures. */
export type FocusFigures = Record<string, { line?: SiteValue; readonly products: Record<string, { readonly assets?: SiteValue | null; readonly fees?: { readonly low: SiteValue; readonly high: SiteValue } | null; readonly asOf?: DateSpan<SiteValue> | null }> }>;

export interface FocusCompany {
  /** The address of its page, `/companies/<id>`. */
  readonly id: string;
  readonly name: string;
  /** Its name in the list, one short word or two that fit the narrow column (copy `companyFocus.shortNames`, else `shortName`). */
  readonly short: string;
  readonly group: CompanyGroup;
  /** Every name the search finds it by (its legal companies' too). */
  readonly match: string;
  readonly line: FocusLine | null;
  readonly products: FocusProduct[];
  /** The further sections its page has, each landing on its fixed id. */
  readonly sections: readonly { readonly id: string; readonly title: string }[];
  /** The number of entries under its page's "מה כתוב במסמכים". */
  readonly terms: number;
}

export interface FocusData {
  readonly kinds: readonly FocusProductKind[];
  readonly companies: readonly FocusCompany[];
}

// ---------------------------------------------------------------- the filters

export interface FocusState {
  type: TypeChoice;
  /** A product of the type, or null: the type alone. */
  product: string | null;
  q: string;
  /** The company in focus. */
  focus: string;
}

/** A type with a single product behaves as if that product was chosen. */
export function chooseType(kinds: readonly FocusProductKind[], type: TypeChoice): Pick<FocusState, "type" | "product"> {
  if (type === "all") return { type, product: null };
  const of = kinds.filter((k) => k.type === type);
  return { type, product: of.length === 1 ? defined(of[0], "of[0] is there").id : null };
}

/** Choosing a product: its type lights up with it. The chosen product chosen again goes back to the type alone, or to everything when
 *  the type has that one product (a choice that would change nothing is not one). */
export function chooseProduct(kinds: readonly FocusProductKind[], s: Pick<FocusState, "type" | "product">, id: string): Pick<FocusState, "type" | "product"> {
  const kind = kinds.find((k) => k.id === id);
  if (!kind) return s;
  if (s.product === id) {
    const single = kinds.filter((k) => k.type === kind.type).length === 1;
    return single ? { type: "all", product: null } : { type: kind.type, product: null };
  }
  return { type: kind.type, product: id };
}

/** A product row in the pane: choosing it chooses it as the filter; choosing it again returns to everything. */
export function toggleFromPane(kinds: readonly FocusProductKind[], s: Pick<FocusState, "type" | "product">, id: string): Pick<FocusState, "type" | "product"> {
  if (s.product === id) return { type: "all", product: null };
  return chooseProduct(kinds, { type: "all", product: null }, id);
}

const has = (c: FocusCompany, id: string): boolean => c.products.some((p) => p.id === id);
const hasType = (kinds: readonly FocusProductKind[], c: FocusCompany, type: ProductType): boolean => c.products.some((p) => kinds.find((k) => k.id === p.id)?.type === type);

/** The company offers what the type and product ask for. */
export function offers(kinds: readonly FocusProductKind[], c: FocusCompany, s: Pick<FocusState, "type" | "product">): boolean {
  if (s.product !== null && s.product !== "") return has(c, s.product);
  if (s.type === "all") return true;
  return hasType(kinds, c, s.type);
}

/** The company's name has the search's words. */
export function nameMatches(c: FocusCompany, q: string): boolean {
  const nq = normalize(q.trim());
  return !nq || normalize(`${c.short} ${c.name} ${c.match}`).includes(nq);
}

/** Whether a company is shown at full strength: it offers what is chosen and its name matches the search. */
export function matches(kinds: readonly FocusProductKind[], c: FocusCompany, s: Omit<FocusState, "focus">): boolean {
  return offers(kinds, c, s) && nameMatches(c, s.q);
}

/** The number of companies each type chip would show (the search left aside: the chips count companies). */
export function typeCounts(kinds: readonly FocusProductKind[], companies: readonly FocusCompany[]): Record<TypeChoice, number> {
  const out = { all: companies.length } as Record<TypeChoice, number>;
  for (const t of productTypes) out[t] = companies.filter((c) => hasType(kinds, c, t)).length;
  return out;
}

/** The company the search brings into focus: the one company it matches, else none. */
export function searchFocus(kinds: readonly FocusProductKind[], companies: readonly FocusCompany[], s: Omit<FocusState, "focus">): string | null {
  if (!s.q.trim()) return null;
  const hit = companies.filter((c) => matches(kinds, c, s));
  return hit.length === 1 ? defined(hit[0], "hit[0] is there").id : null;
}

// ---------------------------------------------------------------- the words

/** A product's count with its unit: "16 מסלולים", "קרן אחת", "שני פיקדונות", "יש". */
export function countWords(unit: CountUnit, n: number | null): string {
  if (unit === "has" || n === null) return w.has;
  return countPhrase(n, w.units[unit]);
}

/** The short count beside a name in the list while a product is chosen: the number, or ✓ for a product said with "יש". */
export function countMark(p: FocusProduct | undefined): string {
  if (!p) return "";
  return p.count === null ? "✓" : fmt.number(p.count);
}

// ---------------------------------------------------------------- the address

/** The page's address holds the company in focus and the filter, so a link or the back button returns to the same view. */
export function stateToSearch(s: FocusState, first: string): string {
  const p = new URLSearchParams();
  if (s.focus && s.focus !== first) p.set("company", s.focus);
  if (s.type !== "all") p.set("type", s.type);
  if (s.product !== null && s.product !== "") p.set("product", s.product);
  if (s.q.trim()) p.set("q", s.q);
  const out = p.toString();
  return out ? `?${out}` : "";
}

/** The state an address asks for, each part checked against the data (an unknown company, type or product is left out). */
export function searchToState(search: string, data: FocusData): Partial<FocusState> {
  const p = new URLSearchParams(search);
  const out: Partial<FocusState> = {};
  const company = p.get("company");
  if (company !== null && company !== "" && data.companies.some((c) => c.id === company)) out.focus = company;
  const product = p.get("product");
  const kind = product !== null && product !== "" ? data.kinds.find((k) => k.id === product) : undefined;
  if (kind) {
    out.type = kind.type;
    out.product = kind.id;
  } else {
    const type = p.get("type");
    if (type !== null && type !== "" && (productTypes as readonly string[]).includes(type)) Object.assign(out, chooseType(data.kinds, type as ProductType));
  }
  const q = p.get("q");
  if (q !== null && q !== "") out.q = q;
  return out;
}
