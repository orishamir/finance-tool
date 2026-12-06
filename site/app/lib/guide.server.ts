// Builds the data of one guide page at build time (design-spec 2): the wrapper record, its rule figures,
// the engine bundle and its first run on P-05, the terms and the companies that offer it.
import { breakCount, listFeeRange, oneYearDeposits, pending as pendingFormulaReleases, tieThreshold, type P05Input } from "@finance-tool/engine";
import { exposurePath, guidePath } from "./site-paths";
import { defined, companyTermRule, isSecurity, type DepositTerms, type ExposureRecord, type RuleRecord, type ProductRecord } from "@finance-tool/schema";
import { buildHishtalmutTerms, exposureFolds, loadExposures, loadFunds } from "./instruments.server";
import { minDiscountMonths, pricedLine, providentLists, providentTerms } from "./provident-lists.server";
import { shortName } from "./providers";
import { guideBlocks, guideSignature, ideaGuide, r4catalogue, signatureFacts } from "../copy";
import { isIdeaGuideId } from "./idea-guides";
import { collectRuleIds, loadChecklistRows, loadCma, loadCmaFees, loadFees, loadParameters, loadRules, loadTerms, loadProducts, today, type TermRow } from "./data.server";
import { runTimeline, type Bundle, type Timeline } from "./engine";
import { guideInstrumentBundle, familyOf, rulesTouched } from "./guide-signature-bundle.server";
import { breakFact, breakInput, buildSignatureData } from "./guide-signature.server";
import { loadDepositTerms } from "./instruments.server";
import { loadInstitutionRegistry } from "./institutions.server";
import { addTermRules, valueRuleIds } from "./page-rules.server";
import { depositName, exitNameWords, exitPointsOf, exitWords } from "./deposit-kind";
import { lumpSumEntered, lumpSumIds, signatureRuleIds, type BreakTerms, type SignatureData } from "./guide-signature";
import { cmaFeeValue, computed, ownBy, ruleFigure, staleCma, type SiteValue } from "./value";
import { scanRuleIds } from "./scan-rule-ids.server";
import { heCollator } from "./format";

export interface GuidePageData {
  readonly record: ProductRecord;
  readonly name: string;
  readonly lede: string | null;
  readonly bundle: Bundle | null;
  readonly initial: Timeline | null;
  /** Rule records the page cites anywhere: the loader ships what its first view shows of them (`namedShipment`). */
  readonly rules: Record<string, RuleRecord>;
  /** The rules the guide's content file names (`scanRuleIds`): its words read figures of these only. */
  readonly wordRuleIds: readonly string[];
  readonly termsById: Record<string, TermRow>;
  readonly dimensionNames: Record<string, string>;
  readonly companies: readonly { readonly id: string; readonly name: string }[];
  /** The exposures whose record lists this wrapper among those that can hold them, each with its page (D6). */
  readonly exposures: readonly { readonly id: string; readonly name: string; readonly href: string }[];
  /** Rule ids the record's exit sentence cites that have a Hebrew text, in the order the sentence names them. */
  readonly exitTextRules: readonly string[];
  /** The data of this page's "what makes it different" visual (D29), or null when the wrapper has none and its timeline stays open. */
  readonly signature: SignatureData | null;
  /** The record's formulas the engine does not compute yet, with the release number that brings each. */
  readonly pendingFormulas: Record<string, string>;
  readonly related: readonly { readonly href: string; readonly label: string }[];
  /** What the regulator reports is charged on the tracks (F-64), on a guide whose cap alone would read as the price. Null elsewhere. */
  /** `tracks`: the tracks that reported a balance fee; `of`: all the wrapper's tracks open to the public, self-directed ones left out (F-64). */
  readonly feeRange: { readonly low: SiteValue; readonly high: SiteValue; readonly tracks: SiteValue; readonly of: SiteValue } | null;
  /** What the collected deposits say about breaking them (F-104), on the bank-deposit guide. Null elsewhere. */
  readonly breakTerms: BreakTerms | null;
  /** The name of the fund P-05 names for this wrapper's example (the securities account's), from its record; null where P-05 names none. */
  readonly exampleFund: string | null;
  /**
   * The managers' list fees for each base, over every collected manager (F-105), on a provident wrapper with more than one list collected:
   * the lowest and the highest, how many managers, and how many of them print the legal cap. Null elsewhere.
   */
  readonly listRange: Partial<Record<"balance" | "deposit", ListRange>> | null;
  /**
   * A security's wrappers (D6): every wrapper its record's `held_in` names, the first being the account its run and its page sit in, with
   * the rules that say it is held in them. Null for a wrapper.
   */
  readonly heldIn: { readonly accounts: readonly { readonly id: string; readonly name: string }[]; readonly ruleIds: readonly string[] } | null;
  /** On a wrapper's page, the securities whose record names it in `held_in` (D6), each with its own page. */
  readonly securities: readonly { readonly href: string; readonly label: string }[];
  readonly today: string;
}

export interface ListRange {
  readonly low: SiteValue;
  readonly managers: SiteValue;
  /** How many of them print the legal cap of the record's `fee_caps` for this base. */
  readonly atCap: SiteValue;
  /**
   * What the lowest printed rate is, as the run prices it (A-19, D83, D56): a discount for PF-13's period at one manager at least, an offer
   * (conditional on a document not published) at every manager that prints it, or a plain rate that holds for the whole run at one at
   * least. The page says "during the discount" only for a discount.
   */
  readonly lowKind: "discount" | "offer" | "plain";
  /** The shortest a discount may last (PF-13), said under the table when a lowest rate is a discount. */
  readonly discountYears?: SiteValue;
}

/**
 * F-105: a provident wrapper's list fees over every collected manager, for each base, so the page never shows one company's list as the
 * product's price (former ground rule 2). Each figure is computed over the managers' own figures, which its sheet lists.
 */
function managersFeeRange(record: ProductRecord, t: string): GuidePageData["listRange"] {
  const lists = providentLists(record.id, loadFees());
  if (lists.length < 2) return null;
  const out: NonNullable<GuidePageData["listRange"]> = {};
  const allRules = loadRules();
  const pf13 = allRules["PF-13"];
  const discountYears = pf13 ? ruleFigure(pf13, "min_discount_years", t) : null;
  const minMonths = minDiscountMonths(allRules);
  const about = guideBlocks.listRange.about;
  for (const base of ["balance", "deposit"] as const) {
    const cap = record.fee_caps[base] as SiteValue | undefined;
    const inputs = Object.fromEntries(lists.map((l) => [shortName(l.snap.id, l.snap.provider.name_he), ownBy({ ...l[base] }, shortName(l.snap.id, l.snap.provider.name_he))]));
    const range = listFeeRange(lists.map((l) => l[base].value as number), typeof cap?.value === "number" ? cap.value : null);
    if (!range) continue;
    const unit = defined(lists[0], "lists[0] is there")[base].unit;
    // the lowest rate's kind among the managers that print it: a plain rate at any of them is plain; else a discount at any is a discount
    const kinds = lists.filter((l) => l[base].value === range.lo).map((l) => pricedLine(l.lines[base], minMonths));
    const lowKind = kinds.some((k) => !k.discounted && !k.offer) ? "plain" : kinds.some((k) => k.discounted) ? "discount" : "offer";
    out[base] = {
      lowKind,
      low: computed(range.lo, unit, "F-105", inputs, { today: t, about: about.low }),
      managers: computed(range.count, "count", "F-105", inputs, { today: t, about: about.managers }),
      atCap: computed(range.atCap, "count", "F-105", { ...inputs, ...(cap ? { [about.capInput]: cap } : {}) }, { today: t, about: about.atCap }),
      ...(discountYears ? { discountYears } : {}),
    };
  }
  return out;
}

/** A deposit's exit-point column as an input of F-104's count: the bank's own term about its own product (D31), in words. */
function exitInput(r: DepositTerms, name: string): SiteValue {
  const value = exitWords(exitPointsOf(r.exit_points));
  // the record's source and date, but not the break column's rules, and its conditions only on a deposit with exits, where they say how the
  // money comes out at them (Hapoalim Sprint, Mizrahi-Tefahot 287); on one with none they are about something else, such as where it is
  // opened (Discount 0122's "אין" carried "פותחים רק בסניף או בטלבנק")
  const when = r.exit_points.exists ? r.conditions_he ?? "" : "";
  return ownBy({ ...breakFact(r), value, rule_ids: [], notes: when }, name);
}

/**
 * The sheet's name of each deposit: the bank, the deposit's name in its table, and, where the name repeats at the bank, its code or else
 * its kind (rate, linkage, exit points), so that every deposit counted stands on its own line (six of Discount's one-year rows
 * share "פקדון לשנה", three of Hapoalim's "פיקדון לשנה").
 */
export function depositSheetNames(records: readonly DepositTerms[]): ReadonlyMap<string, string> {
  const words = r4catalogue.depositKind;
  const base = (r: DepositTerms): string => `${shortName(r.bank, r.bank)} · ${depositName(r)}`;
  const count = new Map<string, number>();
  for (const r of records) count.set(base(r), (count.get(base(r)) ?? 0) + 1);
  const out = new Map<string, string>();
  const used = new Set<string>();
  for (const r of records) {
    let key = base(r);
    if ((count.get(key) ?? 0) > 1) {
      const code = /-(\d{3,4})$/.exec(r.id)?.[1];
      const exits = r.exit_points.exists ? exitNameWords(exitPointsOf(r.exit_points)) : null;
      const kind = [words[r.rate_type], r.linkage === "none" ? null : words[r.linkage], exits].filter(Boolean).join(", ");
      key = `${key} · ${code ?? kind}`;
    }
    // a name still taken gets a number, replacing the last one tried ("x (3)", never "x (2) (3)")
    const stem = key;
    for (let n = 2; used.has(key); n++) key = `${stem} (${n})`;
    used.add(key);
    out.set(r.id, key);
  }
  return out;
}

/** F-104 over every collected one-year deposit record, counted over the banks; null when none was collected. */
export function depositBreakTerms(t: string): BreakTerms | null {
  const all = loadDepositTerms();
  const result = breakCount(all);
  if (!result) return null;
  // the records F-104 counted, each on a sheet line
  const records = oneYearDeposits(all);
  // each deposit's own column, on a line of its own named by its bank, its name in the bank's table and, where that repeats, its code
  const sheet = depositSheetNames(records);
  const inputsOf = (list: typeof records, input: (r: DepositTerms, name: string) => SiteValue) =>
    Object.fromEntries(list.map((r) => [defined(sheet.get(r.id), "sheet.get(r.id) is there"), input(r, shortName(r.bank, r.bank))]));
  const breaks = inputsOf(records, breakInput);
  const about = guideSignature.deposit.breakAbout;
  const make = (value: number, words: string, inputs = breaks): SiteValue => computed(value, "count", "F-104", inputs, { today: t, about: words });
  // the bank's full name (not "דיסקונט", which also reads as Mercantile Discount)
  const registry = new Map(loadInstitutionRegistry().map((i) => [i.id, i.name_he]));
  const nameOf = (id: string): string => registry.get(id) ?? shortName(id, id);
  return {
    deposits: make(result.deposits, about.deposits),
    banks: make(result.banks, about.banks),
    lockedBanks: make(result.lockedBanks, about.lockedBanks),
    // the banks none of whose deposits can be broken (the break column) that have a deposit with exit points (the exit column): both columns,
    // each deposit's exits on a line of its own beside its break term
    lockedBanksWithExits: make(result.lockedBanksWithExits, about.lockedBanksWithExits, { ...breaks, ...Object.fromEntries(records.map((r) => [`${defined(sheet.get(r.id), "sheet.get(r.id) is there")} · ${guideSignature.deposit.exitsInput}`, exitInput(r, shortName(r.bank, r.bank))])) }),
    breakable: result.breakable.map((b) => {
      const mine = records.filter((r) => r.bank === b.bank);
      const own = inputsOf(mine, breakInput);
      const rules = [...new Set(mine.flatMap((r) => r.break.rule_ids))];
      return { id: b.bank, name: nameOf(b.bank), deposits: make(b.deposits, about.bankDeposits, own), withPenalty: make(b.withPenalty, about.withPenalty, own), free: make(b.free, about.free, own), rules };
    }),
  };
}

/** Every rule id a prose module names, found in its source (a name is kept only when a rule record has that id). */


/** The lowest and highest fee the regulator reports on the wrapper's tracks, without self-directed tracks, which have a guide of their own (F-64). */
function reportedFeeRange(id: string, t: string): GuidePageData["feeRange"] {
  const fees = loadCmaFees();
  const open = loadCma().tracks.filter((x) => x.wrapperId === id && !x.selfDirected);
  const reported = open
    .flatMap((x) => {
      const f = fees.get(x.fundId)?.balance;
      return f && typeof f.value === "number" ? [cmaFeeValue(f, t)] : [];
    })
    .toSorted((a, b) => (a.value as number) - (b.value as number));
  if (reported.length < 2) return null;
  // the count rests on the regulator's monthly file the fees come from: its month, with the file's link and the day it was read
  const cma = loadCma();
  const file = cma.files.find((f) => f.source.url === defined(reported[0], "reported[0] is there").source.url);
  const report: SiteValue = file ? { ...cma.periodValue, value: file.period, source: file.source, checked: file.checked, effective_from: null, stale: staleCma(file.period, t) } : cma.periodValue;
  return {
    low: defined(reported[0], "reported[0] is there"),
    high: defined(reported.at(-1), "reported.at(-1) is there"),
    tracks: computed(reported.length, "count", "F-64", { [signatureFacts.cmaFile]: report }, { today: t, about: signatureFacts.trackCount }),
    of: computed(open.length, "count", "F-64", { [signatureFacts.cmaFile]: report }, { today: t, about: signatureFacts.trackCountAll }),
  };
}

/** A link's page, without its in-page place (`#…`). */
const pageOf = (href: string): string => href.split("#", 1)[0] ?? href;

export function buildGuidePage(id: string, extraTermIds: readonly string[] = [], relatedIds?: readonly string[]): GuidePageData | null {
  const record = loadProducts().find((w) => w.id === id);
  if (!record) return null;
  const allRules = loadRules();
  const parameters = loadParameters();
  const p05 = parameters.find((p) => p.method_id === "P-05");
  if (!p05) throw new Error("data/parameters/ holds no P-05 record");
  const t = today();

  // ---- the engine bundle: provident from the provider's list fees (method §2.4; the illustrative run uses S47's list
  // fees); every other family from the instrument records P-05's `instruments` map names (method §2.4 "Instrument terms")
  let bundle: Bundle | null = null;
  const family = familyOf(record.id);
  const recordFormulas = [record.deposit_side_tax.formula, record.tax_during.formula, record.tax_at_exit.formula];
  const pendingFormulas: Record<string, string> = {};
  for (const f of recordFormulas) if (pendingFormulaReleases[f] !== undefined && pendingFormulaReleases[f] !== "") pendingFormulas[f] = /^R(\d+)/.exec(pendingFormulaReleases[f])?.[1] ?? "";
  if (family === "provident") {
    // The fees of the run: the provider's list fees, or, when none covers the wrapper and P-05 names a `track`, the regulator's average
    // actually charged on that track (method §2.4). The comparison's own function, so a list fee carries its company (D31) here too.
    const r = providentTerms(id, loadFees(), p05.instruments?.[id], allRules, t);
    const feeValues: Record<string, SiteValue> = { ...r.feeValues };
    let missing: string[] = [...r.missing];
    const fees = r.terms?.fees ?? null;
    if (fees) {
      const h = id === "keren-hishtalmut" ? buildHishtalmutTerms(id, p05.instruments?.[id], p05) : null;
      if (h !== null && "missing" in h) missing = h.missing;
      else if (h !== null) Object.assign(feeValues, h.feeValues);
      const terms: Bundle["terms"] = h !== null && !("missing" in h) ? { fees, hishtalmut: h.hishtalmut } : { fees };
      if (missing.length === 0) {
        const draft: Bundle = { record, p05, terms, feeValues, rules: Object.values(allRules), runDate: t, tieThreshold: tieThreshold(parameters) };
        const probe = runTimeline(draft, { entered: {}, age: null });
        if (probe.kind === "failed") {
          console.log(`[guide] ${id}: no timeline: the run stops (${probe.message})`);
        } else {
          const touched = rulesTouched(draft);
          // F-80: with several managers' lists collected the terms block names the pick and how many were compared
          const lists = r.pick ? providentLists(id, loadFees()) : [];
          const inputs = Object.fromEntries(lists.map((l) => [shortName(l.snap.id, l.snap.provider.name_he), ownBy({ ...l.balance }, shortName(l.snap.id, l.snap.provider.name_he))]));
          const nameOf = (pid: string): string => { const l = lists.find((x) => x.snap.id === pid); return l ? shortName(l.snap.id, l.snap.provider.name_he) : pid; };
          const tied = r.pick?.tied ? { names: r.pick.tied.map(nameOf) } : undefined;
          const pick = r.pick ? { kind: "manager" as const, id: r.pick.id, count: computed(r.pick.count, "count", "F-80", inputs, { today: t, about: guideBlocks.terms.pick.managerCount }), ...(tied ? { tied } : {}) } : undefined;
          bundle = { ...draft, rules: Object.values(allRules).filter((r) => touched.has(r.id)), ...(pick ? { pick } : {}) };
        }
      }
    }
    for (const m of missing) console.log(`[guide] ${id}: no timeline: ${m}`);
  } else if (family) {
    const r = guideInstrumentBundle(record, family, p05, allRules, t);
    bundle = r.bundle;
  } else console.log(`[guide] ${id}: no timeline: no run for this wrapper`);
  const signature = buildSignatureData(id, bundle);
  const initial = bundle ? runTimeline(bundle, { entered: lumpSumIds.includes(id) ? { ...lumpSumEntered } : {}, age: null }) : null;
  if (initial?.kind === "failed") console.log(`[guide] ${id}: the first run stops (${initial.message})`);

  // ---- rules the page cites: the record's, the run's, the content's
  const cited = collectRuleIds(record);
  // the rules the exit sentence names: their Hebrew texts stand in for its English wording
  const exitTextRules = [...new Set(record.lawful_exit.text?.match(/\b[A-Z0-9]{2,6}-[A-Z0-9]{1,5}\b/g) ?? [])].filter((r) => Boolean(allRules[r]?.text_he));
  exitTextRules.forEach((r) => cited.add(r));
  // the companies' own terms the record names where a property is each company's (D30): their records give the guide's "תלוי בחברה" links
  for (const refs of Object.values(record.company_terms ?? {})) refs.forEach((r) => cited.add(companyTermRule(r)));
  // rules the prose module cites (<Ruled>, figure(...), and any chip still there): found in its source so the cards are not empty
  const wordRuleIds = scanRuleIds(`site/app/content/guide/${id}.tsx`, allRules);
  wordRuleIds.forEach((r) => cited.add(r));
  bundle?.rules.forEach((r) => cited.add(r.id));
  // the rules the visual cites and the ones the runs it shows read
  if (signature) signatureRuleIds(signature).forEach((r) => cited.add(r));
  // the managers' range under the fee table (F-105): a lowest rate that is a discount says its period and when it can end earlier (D83)
  const listRange = family === "provident" ? managersFeeRange(record, t) : null;
  if (Object.values(listRange ?? {}).some((r) => r.lowKind === "discount")) ["PF-13", "PF-14"].forEach((r) => cited.add(r));
  const rules: Record<string, RuleRecord> = {};
  for (const rid of cited) if (allRules[rid]) rules[rid] = defined(allRules[rid], "allRules[rid] is there");

  const dimensionNames = Object.fromEntries(loadChecklistRows().map((r) => [r.id, r.name]));
  const all = loadTerms();
  const onPage = (row: TermRow) => row.wrapperIds.includes(id);
  // A word can carry another sense in another product; the page's own sense wins, then the strongest.
  const termsById: Record<string, TermRow> = {};
  for (const row of [...all].toSorted((a, b) => Number(onPage(b)) - Number(onPage(a)))) if (!termsById[row.he]) termsById[row.he] = row;
  const lede = termsById[defined(record.names.he[0], "record.names.he[0] is there")]?.explanation ?? null;
  for (const key of Object.keys(termsById)) if (!onPage(defined(termsById[key], "termsById[key] is there")) && !extraTermIds.includes(key)) delete termsById[key];
  addTermRules(rules, termsById, allRules);

  const cma = loadCma();
  const seen = new Map<string, string>();
  // a self-directed fund is its own product (IRA-03): it names its company on the self-directed guide, not on its regulator type's
  for (const track of cma.tracks) if ((track.selfDirected ?? track.wrapperId) === id && !seen.has(track.companyId)) seen.set(track.companyId, track.companyName);
  const companies = [...seen.entries()].map(([cid, name]) => ({ id: cid, name })).toSorted((a, b) => heCollator.compare(a.name, b.name));
  const folds = exposureFolds();
  const exposuresHeld = loadExposures()
    .filter((e) => (e.wrapper_ids ?? []).includes(record.id))
    .map((e) => ({ id: e.id, name: e.names.he[0] ?? e.id, href: folds[e.id] !== undefined && folds[e.id] !== "" ? guidePath(defined(folds[e.id], "folds[e.id] is there")) : exposurePath(e.id) }));

  const wrappers = loadProducts();
  // a related guide is a product's, named as its record, or an idea guide (no record behind it), named as the guide list names it
  const related = (relatedIds ?? record.transfer_routes.map((r) => r.to))
    .filter((to, i, a) => to !== id && a.indexOf(to) === i)
    .flatMap((to) => {
      if (isIdeaGuideId(to)) return [{ href: guidePath(to), label: ideaGuide.pages[to].name }];
      const w = wrappers.find((x) => x.id === to);
      return w ? [{ href: guidePath(w.id), label: defined(w.names.he[0], "w.names.he[0] is there") }] : [];
    })
    // two products whose guides are one (guideFolds, D123) give one chip, to that guide, not two; a folded product's chip may carry its
    // section (guideFoldSections), so the page is compared without it
    .filter((r, i, a) => pageOf(r.href) !== pageOf(guidePath(id)) && a.findIndex((x) => pageOf(x.href) === pageOf(r.href)) === i);
  // the record's rules for where it is held speak of every wrapper it names, so the sentence that opens them names them all
  const accounts = isSecurity(record) ? record.held_in.wrapper_ids.map((wid) => wrappers.find((w) => w.id === wid)).filter((w): w is ProductRecord => Boolean(w)).map((w) => ({ id: w.id, name: defined(w.names.he[0], "w.names.he[0] is there") })) : [];
  const heldIn = accounts.length > 0 ? { accounts, ruleIds: isSecurity(record) ? record.held_in.rule_ids : [] } : null;
  const securities = wrappers.filter((w) => isSecurity(w) && w.held_in.wrapper_ids.includes(record.id as never)).map((w) => ({ href: guidePath(w.id), label: defined(w.names.he[0], "w.names.he[0] is there") }));
  // an exposure that is this page, or a security the row above already links, is not linked twice
  const exposures = exposuresHeld.filter((e) => e.href !== guidePath(record.id) && !securities.some((x) => x.href === e.href));

  // what members paid on average, by track (F-64): on the study fund and the provident fund for investing, beside the documents' rates
  const feeRange = id === "keren-hishtalmut" || id === "kupat-gemel-lehashkaa" ? reportedFeeRange(id, t) : null;
  const breakTerms = id === "bank-deposit" ? depositBreakTerms(t) : null;
  const exampleFundId = p05.instruments?.[id]?.fund;
  const exampleFund = exampleFundId === undefined ? null : (loadFunds().find((f) => f.id === String(exampleFundId))?.names.he[0] ?? null);
  // the break rules of each bank the prose links to (its records' own), so each link opens
  for (const r of breakTerms?.breakable.flatMap((b) => b.rules) ?? []) if (allRules[r]) rules[r] = defined(allRules[r], "allRules[r] is there");
  // the rules the figures of the fee range, the managers' range, the break terms, the visual's facts and each run's fees name, so every
  // chip in their sheets opens
  const runFees = [bundle, ...Object.values(signature?.bundles ?? {})].map((b) => b?.feeValues);
  for (const r of valueRuleIds([feeRange, listRange, breakTerms, signature?.facts, runFees])) {
    const rec = allRules[r];
    if (rec) rules[r] = rec;
  }

  return { record, name: defined(record.names.he[0], "record.names.he[0] is there"), lede, bundle, initial, rules, wordRuleIds, heldIn, securities, termsById, dimensionNames, companies, exposures, exitTextRules, signature, pendingFormulas, related, feeRange, listRange, breakTerms, exampleFund, today: t };
}

export { familyOf };

export type { P05Input };

// ---------------------------------------------------------------- exposure pages (flows 6.6)

export interface BlockGroup { readonly kind: "tax" | "annuity" | "other"; readonly ids: readonly string[] }

/** A product's exit blockers by what they leave open, so the tag says it: a tax question (TX…), the annuity's conversion factors
 *  (PEN OQ7, PEN OQ19), or anything else not computed yet. */
export function blockGroups(ids: readonly string[]): readonly BlockGroup[] {
  const kindOf = (q: string): "annuity" | "other" | "tax" => (/^TX/.test(q) ? "tax" : /^PEN[ -]OQ(7|19)$/.test(q) ? "annuity" : "other");
  return (["annuity", "tax", "other"] as const).map((kind) => ({ kind, ids: ids.filter((q) => kindOf(q) === kind) })).filter((g) => g.ids.length > 0);
}

export interface ExposurePageData {
  readonly record: ExposureRecord;
  readonly name: string;
  readonly lede: string | null;
  /** Rule records the page cites anywhere: the loader ships what its first view shows of them (`namedShipment`). */
  readonly rules: Record<string, RuleRecord>;
  /** The rules the exposure's content file names (`scanRuleIds`): its words read figures of these only. */
  readonly wordRuleIds: readonly string[];
  readonly termsById: Record<string, TermRow>;
  /**
   * Wrappers that can hold this exposure. `blockedBy` are the wrapper's own exit-tax blockers (its record's
   * `tax_at_exit.blocked_by`): only these make the card say the tax is unclear. `openQuestions` are the open
   * questions the wrapper and the exposure both carry and the wrapper does not list as exit-tax blockers: some are tax questions that
   * do not block the run (TXI-OQ14, TXI-OQ3), others are not tax questions (BANK-OQ8), so the card shows them in a neutral tag.
   */
  readonly holders: readonly { readonly id: string; readonly name: string; readonly blockedBy: readonly string[]; /** `blockedBy` by what it leaves open, for the tag (`blockGroups`). */ readonly blocks: readonly BlockGroup[]; readonly openQuestions: readonly string[] }[];
  readonly dimensionNames: Record<string, string>;
  readonly today: string;
}

export function buildExposurePage(id: string, extraTermIds: readonly string[] = []): ExposurePageData | null {
  const record = loadExposures().find((e) => e.id === id);
  if (!record) return null;
  const allRules = loadRules();
  const wrappers = loadProducts();
  const t = today();

  const cited = new Set<string>([...(record.rule_ids ?? []), ...(record.open_questions ?? [])]);
  const wordRuleIds = scanRuleIds(`site/app/content/exposure/${id}.tsx`, allRules);
  wordRuleIds.forEach((r) => cited.add(r));
  const holders = (record.wrapper_ids ?? [])
    .map((wid) => wrappers.find((w) => w.id === wid))
    .filter((w): w is ProductRecord => Boolean(w))
    .map((w) => {
      const blockedBy = [...new Set(w.tax_at_exit.blocked_by)];
      const openQuestions = (record.open_questions ?? []).filter((q) => w.open_questions.includes(q) && !blockedBy.includes(q));
      [...blockedBy, ...openQuestions].forEach((q) => cited.add(q));
      return { id: w.id, name: defined(w.names.he[0], "w.names.he[0] is there"), blockedBy, blocks: blockGroups(blockedBy), openQuestions };
    });
  const rules: Record<string, RuleRecord> = {};
  for (const rid of cited) if (allRules[rid]) rules[rid] = defined(allRules[rid], "allRules[rid] is there");

  const all = loadTerms();
  const onPage = (row: TermRow) => row.exposureIds.includes(id);
  const termsById: Record<string, TermRow> = {};
  for (const row of [...all].toSorted((a, b) => Number(onPage(b)) - Number(onPage(a)))) if (!termsById[row.he]) termsById[row.he] = row;
  for (const key of Object.keys(termsById)) if (!onPage(defined(termsById[key], "termsById[key] is there")) && !extraTermIds.includes(key)) delete termsById[key];
  addTermRules(rules, termsById, allRules);
  const name = record.names.he[0] ?? record.id;
  // the exposure record's own one-line description, else the glossary line (F: one_line_he)
  const lede = record.one_line_he ?? termsById[name]?.explanation ?? all.find((r) => r.he === name)?.explanation ?? null;
  return { record, name, lede, rules, wordRuleIds, termsById, holders, dimensionNames: Object.fromEntries(loadChecklistRows().map((r) => [r.id, r.name])), today: t };
}
