// The company page's parts (components/company/): which of the company's document entries belong to which of its products, and which part of
// the page an address's `#id` lands in. Pure.
import type { RuleFigures } from "./rule-card-file";
import { ruleFigure, type SiteValue } from "./value";

export interface DocGroup {
  readonly key: string;
  readonly title: string;
  readonly ids: readonly string[];
  /** The products a product record names an entry under, by entry (`CompanyTermGroup.about`). */
  readonly about?: Record<string, readonly string[]>;
}

/**
 * The products a group of document entries is about, by the rule base's file the group stands for. A group about several products (a bank's
 * "עובר ושב ופיקדונות") is shown under each of them that the page has; a group about none of the page's products (switching between
 * companies, tax) stays in the overview's "עוד במסמכים".
 */
const DOC_PRODUCTS: Record<string, readonly string[]> = {
  "bank-current-account-deposits.md": ["bank-deposit", "savings-plan", "current-account"],
  "brokerage-account.md": ["brokerage"],
  "kupat-gemel-lehashkaa.md": ["kupat-gemel-lehashkaa"],
  "keren-hishtalmut.md": ["keren-hishtalmut"],
  "pension-and-gemel-lekitzba.md": ["pension-comprehensive", "pension-general", "provident-for-annuity"],
  "child-savings.md": ["child-savings-provident"],
  "ira-self-directed.md": ["ira-provident", "ira-hishtalmut"],
  "etfs-and-index-funds.md": ["funds-etf", "funds-tracking"],
  "mutual-funds-and-money-market-funds.md": ["funds-money-market", "funds-other"],
};

/**
 * The age from which a product's legal fee caps bind what its member pays, where they bind only from an age: the rule and its figure. A
 * child-savings fund's fees are paid by the National Insurance Institute until the child is 21, and come from the savings, within the
 * general provident caps, after that (CS-18).
 */
export const CAPS_FROM_AGE: Readonly<Record<string, { readonly rule: string; readonly figure: string }>> = {
  "child-savings-provident": { rule: "CS-18", figure: "nii_pays_until_age" },
};

/**
 * The age from which a product's legal fee caps bind (`CAPS_FROM_AGE`), as its rule's figure (`ruleFigure`), with that rule's id; null
 * where the caps bind from the start, or the rule holds no such figure. A child-savings fee's words and caution "?" read the same age.
 */
export function capsFromAge(rules: Readonly<Record<string, RuleFigures>>, productId: string, today: string): { readonly rule: string; readonly age: SiteValue } | null {
  const at = CAPS_FROM_AGE[productId];
  const rule = at ? rules[at.rule] : undefined;
  const age = at && rule ? ruleFigure(rule, at.figure, today) : null;
  return at && age ? { rule: at.rule, age } : null;
}

/**
 * The groups by product (only the page's products), and those that belong to none of them. An entry a product record names stands only
 * under the products whose records name it (BANK-38, the savings plans'); an entry no record names stands under each of its group's.
 */
export function splitDocGroups(groups: readonly DocGroup[], products: readonly string[]): { readonly byProduct: Record<string, readonly DocGroup[]>; readonly rest: readonly DocGroup[] } {
  const have = new Set(products);
  const byProduct: Record<string, DocGroup[]> = {};
  const rest: DocGroup[] = [];
  for (const g of groups) {
    const to = (DOC_PRODUCTS[g.key] ?? []).filter((p) => have.has(p));
    if (to.length === 0) rest.push(g);
    for (const p of to) {
      const ids = g.ids.filter((id) => {
        const named = (g.about?.[id] ?? []).filter((x) => to.includes(x));
        return named.length === 0 || named.includes(p);
      });
      if (ids.length) (byProduct[p] ??= []).push({ ...g, ids });
    }
  }
  return { byProduct, rest };
}

/** The ids of the entries in some groups (each is an element id on the page, a link's `#id`). */
export const entryIds = (groups: readonly DocGroup[] | undefined): readonly string[] => (groups ?? []).flatMap((g) => g.ids);

/**
 * The part of the page that holds an element an address names: the first part listing it, else null (the id is in every part, or none).
 * `parts` maps a part's id ("" for the overview) to the ids it holds.
 */
export function partOf(hash: string, parts: readonly { readonly id: string; readonly anchors: readonly string[] }[]): string | null {
  if (!hash) return null;
  return parts.find((p) => p.anchors.includes(hash))?.id ?? null;
}

/**
 * A product's id in a company page's address (`?product=`). The regulator's two types the site has no product page for are named by their
 * Hebrew type; their address is a Latin word, as every other product's is. The Hebrew one still opens the product (`fromAddress`).
 */
const ADDRESS: Record<string, string> = { "מרכזית לפיצויים": "central-severance", "מטרה אחרת": "other-purpose" };
export const addressId = (id: string): string => ADDRESS[id] ?? id;
/** An address's product as the page names it now: an old Hebrew address becomes its Latin word. */
export const currentAddress = (asked: string): string => ADDRESS[asked] ?? asked;

/**
 * Entries a company page once listed under a record that now holds another company's term only, by page: the record split in two, and
 * this company's part is the new record. An old address (`/companies/altshuler-shaham#KH-09`) lands on the part it named.
 */
const MOVED_ENTRY: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  "altshuler-shaham": { "KH-09": "KH-34", "KH-25": "KH-36" },
  harel: { "KH-13": "KH-35" },
  meitav: { "KH-33": "KH-37" },
};

/** The entry an address's `#id` names on a company page now: a moved entry's new record, else the id as it is. */
export const currentEntry = (page: string, id: string): string => MOVED_ENTRY[page]?.[id] ?? id;

/**
 * Where a company link to one of its entries leads: the entry's anchor on the company's own page (the page opens the part that holds it),
 * or the company's group on /documents when it has no page here.
 */
export function companyEntryHref(company: { readonly href: string; readonly hasPage: boolean }, entry: string): string {
  return company.hasPage ? `${company.href}#${entry}` : company.href;
}
