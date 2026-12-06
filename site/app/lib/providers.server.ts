// The data the indices page runs on (flows 28 to 30, 33),
// built at build time and served as /indices-bundle.json: the latest snapshot of every provider, the fund records, the
// exposure records, the saved fund lists (none yet), the rule records a securities run may read, P-01 and P-05, and the
// link-outs. Server-only.
import { parsePercent, type FeesSnapshot, type RuleRecord } from "@finance-tool/schema";
import { collectRuleIds, loadCma, loadFees, loadParameters, loadRules, pointedShipment, today } from "./data.server";
import { loadExposures, loadFunds } from "./instruments.server";
import { HOUSE_CLASSES, onlyWhatCanBeDoneFundByFund, shippedSnapshot, type IndicesBundle } from "./providers";
import { invest as investCopy } from "../copy";
import { loadFundLists, workbenchLinks } from "./variants.server";
import { loadFx, loadFxHistory } from "./fx.server";

/** Rules a securities run, the protection lines and the pages' quotes may read, by family prefix, plus every rule the shipped records cite. */
const families = ["BRK-", "ETF-", "TXS-", "TXF-", "TXI-", "TXG-", "REG-", "BANK-", "MF-", "CAT-3", "SW-"];


/**
 * The newest snapshot of each provider id among `from` (every record under data/fees/ when not given), by the record's
 * `snapshot` date. A file is named `<id>@<snapshot>.json` (providers.server.test.ts holds it), and files load in name order.
 */
export function latestSnapshots(from: readonly FeesSnapshot[] = loadFees()): readonly FeesSnapshot[] {
  const best = new Map<string, FeesSnapshot>();
  for (const s of from) {
    const prev = best.get(s.id);
    if (!prev || s.snapshot >= prev.snapshot) best.set(s.id, s);
  }
  return [...best.values()];
}

/** The newest snapshot of one provider among `from` (every record under data/fees/ when not given); undefined when it has none. */
export function latestOf(providerId: string, from: readonly FeesSnapshot[] = loadFees()): FeesSnapshot | undefined {
  return latestSnapshots(from.filter((s) => s.id === providerId))[0];
}

/** A provider's company id by the exact name the regulator's data gives (no guessing: a name that matches nothing has no link); and the count of companies per wrapper. */
export function companyLinks(snapshots: readonly FeesSnapshot[]): { readonly providerCompany: Readonly<Record<string, string>>; readonly wrapperCompanies: Readonly<Record<string, number>> } {
  const cma = loadCma();
  const byName = new Map(cma.companies.map((c) => [c.name.trim(), c.id]));
  const providerCompany: Record<string, string> = {};
  for (const s of snapshots) {
    const id = byName.get(s.provider.name_he.trim());
    if (id !== undefined && id !== "") providerCompany[s.id] = id;
  }
  const sets = new Map<string, Set<string>>();
  for (const t of cma.tracks) if (t.wrapperId) sets.set(t.wrapperId, (sets.get(t.wrapperId) ?? new Set()).add(t.companyId));
  return { providerCompany, wrapperCompanies: Object.fromEntries([...sets].map(([k, v]) => [k, v.size])) };
}

export function buildIndicesBundle(): IndicesBundle {
  const t = today();
  const parameters = loadParameters();
  const find = (id: string) => {
    const p = parameters.find((x) => (x as { readonly method_id?: string }).method_id === id);
    if (!p) throw new Error(`data/parameters/ holds no ${id} record`);
    return p;
  };
  const all = latestSnapshots().map(onlyWhatCanBeDoneFundByFund);
  const funds = loadFunds();
  // the page prices accounts at banks and brokers; a provident fund manager's price list stays in data/fees/ for the pages that read it.
  // Each ships what the page reads: of a house's distribution agreements, the site's own funds a report names (BRK-38)
  const siteFunds = new Set(funds.map((f) => f.identifiers.tase_number ?? f.id));
  const snapshots = all.filter((s) => HOUSE_CLASSES.includes(s.provider.class)).map((s) => shippedSnapshot(s, siteFunds, investCopy.agreements.searchTitle));
  const exposures = loadExposures();
  const fundLists = loadFundLists();
  const allRules = loadRules();
  const needed = collectRuleIds({ snapshots, funds, exposures }, ["rule_ids", "protection_rule_ids", "notice_rule_ids"]);
  const rules: readonly RuleRecord[] = Object.values(allRules).filter((r) => needed.has(r.id) || families.some((f) => r.id.startsWith(f)));
  const { providerCompany, wrapperCompanies } = companyLinks(all);
  const fx = loadFx();
  const fxHistory = loadFxHistory();
  const p02 = find("P-02");
  const a03 = (p02 as unknown as { readonly bounds: Readonly<Record<string, { readonly lo: { readonly value: number }; readonly hi: { readonly value: number } }>> }).bounds["A-03"];
  const lo = a03 ? parsePercent(a03.lo.value) : null;
  const hi = a03 ? parsePercent(a03.hi.value) : null;
  const dollarRange = lo?.ok === true && hi?.ok === true ? { lo: lo.value, hi: hi.value } : undefined;
  const shipment = pointedShipment(rules, allRules);
  const shipped = { pointed: Object.values(shipment.pointed), heads: shipment.heads };
  const bundle: IndicesBundle = { today: t, snapshots, funds, exposures, fundLists, rules, ...shipped, p01: find("P-01"), p02, p05: find("P-05"), p12: find("P-12"), links: workbenchLinks(), providerCompany, wrapperCompanies, ...(fx ? { fx } : {}), ...(fxHistory ? { fxHistory } : {}), ...(dollarRange ? { dollarRange } : {}) };
  console.log(`[indices] bundle: ${snapshots.length} snapshots, ${funds.length} funds, ${exposures.length} exposures, ${fundLists.length} fund lists, ${rules.length} rules, ${(JSON.stringify(bundle).length / 1024).toFixed(0)} KB`);
  return bundle;
}

let cached: IndicesBundle | null = null;
export function indicesBundle(): IndicesBundle {
  return (cached ??= buildIndicesBundle());
}
