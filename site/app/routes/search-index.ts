// The search index (architecture 3.5): built at build time over wrapper names, the regulator's fund names
// and the glossary terms, and served as a static file the search sheet fetches once.
import { defined } from "@finance-tool/schema";
import type { SearchEntry } from "../lib/search-files";
import { companyPath, documentsPath, guideFolds, guidePath, rulesPath, trackBrowserPath, trackPath } from "../lib/site-paths";

/** Each page's own list of the terms its content ships, by page id. */
type ShippedTerms = Readonly<Record<string, { readonly termIds: readonly string[] } | undefined>>;

/**
 * The page a term's search row opens: of the term's own guide pages, given in the guide's order, the first whose content ships the term,
 * then the first of its exposure pages that does; null when none ships it. It stays out of lib/search, whose code ships to the browser.
 */
function termPage(he: string, guides: readonly string[], exposures: readonly string[], guideContent: ShippedTerms, exposureContent: ShippedTerms): { readonly guide: string; readonly exposure?: undefined } | { readonly guide?: undefined; readonly exposure: string } | null {
  const guide = guides.find((id) => guideContent[id]?.termIds.includes(he));
  if (guide !== undefined && guide !== "") return { guide };
  const exposure = exposures.find((id) => exposureContent[id]?.termIds.includes(he));
  return exposure !== undefined && exposure !== "" ? { exposure } : null;
}

export async function loader(): Promise<Response> {
  const { loadCma, loadProducts, loadRules, loadParameters, readDirFiles, today } = await import("../lib/data.server");
  const { termRecord } = await import("@finance-tool/schema");
  const { exposureHref, loadCatalog, loadExposures } = await import("../lib/instruments.server");
  const { normalize, ruleFigs, shownEntry, termKey } = await import("../lib/search");
  const { gershayim } = await import("../lib/format");
  const { limitedBondFund, mutualFunds, search, searchMore, sourceBlock, parametersPage, topicName } = await import("../copy");
  const entries: SearchEntry[] = [];
  const wrappers = loadProducts();
  const exposures = loadExposures();
  // a guide's row says which page it opens: "עמוד המדריך" under the page's own name, "עמוד המדריך על <name>" under another
  // a guide is titled as its page is: a beginner guide named for more than its record (D123) by that name; a product folded into another's
  // guide (guideFolds) has no title of its own, and its names lead to that guide
  const { beginnerContent } = await import("../content/guide");
  const { ideaGuideIds, isIdeaGuideId } = await import("../lib/idea-guides");
  const { ideaGuide } = await import("../copy");
  const titles = new Map<string, string>([...wrappers.filter((w) => !(guideFolds[w.id] !== undefined && guideFolds[w.id] !== "")).map((w) => [guidePath(w.id), beginnerContent(w.id)?.titles.name ?? defined(w.names.he[0], "w.names.he[0] is there")] as const), ["/guide/limited-bond-fund", limitedBondFund.title], ["/guide/mutual-funds", mutualFunds.title], ...ideaGuideIds.map((id) => [guidePath(id), ideaGuide.pages[id].name] as const)]);
  for (const e of exposures) if (!titles.has(exposureHref(e.id))) titles.set(exposureHref(e.id), defined(e.names.he[0], "e.names.he[0] is there"));
  const guideRow = (name: string, href: string): SearchEntry => {
    const title = titles.get(href) ?? name;
    return { kind: "guide", name, line: name === title ? search.guideLine : `${search.guideAbout} ${gershayim(title)}`, href, norm: normalize(name) };
  };
  for (const w of wrappers) for (const name of [...w.names.he, ...w.names.app, ...w.names.statement]) entries.push(guideRow(name, guidePath(w.id)));
  for (const name of limitedBondFund.searchNames) entries.push(guideRow(name, "/guide/limited-bond-fund"));
  for (const name of mutualFunds.searchNames) entries.push(guideRow(name, "/guide/mutual-funds"));
  for (const id of ideaGuideIds) entries.push(guideRow(ideaGuide.pages[id].name, guidePath(id)));
  // the parts of each guide a question can lead to (tax, cost, money in and out, who offers it, risks), found only through a product's
  // name in the question (lib/search.ts `leadRows`), and the page that compares the product across providers
  const { inGuideOrder, sectionTitle, topicSection } = await import("../lib/guide-nav");
  const { sectionTopicWords } = await import("../lib/search-aliases");
  const proseSections: Readonly<Record<string, readonly { readonly id: string; readonly title: string }[]>> = { "limited-bond-fund": limitedBondFund.sections, "mutual-funds": mutualFunds.sections };
  // a beginner guide (D122) has no section per topic: its detail is on the pages it links to
  for (const [href, title] of titles) {
    if (!href.startsWith("/guide/")) continue;
    const id = href.slice("/guide/".length);
    if (beginnerContent(id) || isIdeaGuideId(id)) continue;
    // one row for one section, with every topic that leads to it ("מי מציע, ובכמה" answers both who offers it and what it costs)
    const topics = new Map<string, readonly string[]>();
    for (const { topic } of sectionTopicWords) {
      const section = topicSection(id, topic);
      if (section !== null && section !== "") topics.set(section, [...(topics.get(section) ?? []), topic]);
    }
    for (const [section, keys] of topics) {
      const heading = proseSections[id] ? defined(proseSections[id].find((x) => x.id === section), "proseSections[id].find((x) => x.id === section) is there").title : sectionTitle(id, section);
      const name = gershayim(`${title} · ${heading}`);
      entries.push({ kind: "section", name, line: search.sectionLine, href: `${href}#${section}`, norm: normalize(name), key: keys.join(" "), of: href });
    }
  }
  const { trackProductIds } = await import("../lib/track-browser");
  const { depositBrowser, trackBrowser } = await import("../copy");
  for (const id of trackProductIds) {
    // the tracks of a product are named by its record, also where its guide is another's (guideFolds)
    const name = gershayim(`${trackBrowser.guideLink.before}${wrappers.find((w) => w.id === id)?.names.he[0] ?? id}${trackBrowser.guideLink.after}`);
    entries.push({ kind: "compare", name, line: search.tracksLine, href: trackBrowserPath(id), norm: normalize(name), of: guidePath(id) });
  }
  entries.push({ kind: "compare", name: depositBrowser.search.names[0], line: depositBrowser.search.line, href: "/deposits", norm: normalize(depositBrowser.search.names[0]), of: "/guide/bank-deposit" });
  // the fund and track numbers are searchable, and the row says which number it is
  const idLine = (n: number | string): string => `${search.fundWord} ${n}`;
  const cma = loadCma();
  for (const t of cma.tracks) entries.push({ kind: "track", name: t.name, line: `${t.companyName} · ${t.classification} · ${idLine(t.fundId)}`, href: trackPath(t.companyId, t.fundId), norm: normalize(t.name), ids: [String(t.fundId)] });
  // the managing companies are results, by name and by company number
  for (const c of cma.companies) entries.push({ kind: "company", name: c.name, line: search.groups.company, href: companyPath(c.id), norm: normalize(c.name), ids: [c.id] });
  // D33: a brand is a result by the name the site shows and by its fund managers' names; each leads to the brand's one page
  const { loadBrands } = await import("../lib/brands.server");
  const { brands: brandWords } = await import("../copy");
  for (const b of loadBrands()) for (const name of [b.name, ...b.fundManagers]) entries.push({ kind: "company", name, line: brandWords.searchLine, href: companyPath(b.page), norm: normalize(name) });
  for (const e of exposures) for (const name of [...e.names.he, ...e.names.en]) entries.push(guideRow(name, exposureHref(e.id)));
  // every name the catalogue records: the track when it names one, else the company page, else the product's guide page
  for (const c of loadCatalog()) {
    const first = cma.tracks.find((t) => c.maps_to.track_ids.includes(t.fundId));
    const wrapper = wrappers.find((w) => w.id === c.maps_to.wrapper_id);
    const href = first ? (c.maps_to.track_ids.length === 1 ? trackPath(first.companyId, first.fundId) : companyPath(first.companyId)) : wrapper ? guidePath(wrapper.id) : "/guide";
    const line = [first?.companyName, wrapper?.names.he[0]].filter(Boolean).join(" · ");
    // the number is the entry's own only when the entry is one track; a company page is not found by its tracks' numbers
    const ids = c.maps_to.track_ids.length === 1 ? c.maps_to.track_ids.map(String) : [];
    for (const name of c.names.he) entries.push({ kind: "product", name, line, href, norm: normalize(name), ...(ids.length > 0 ? { ids } : {}) });
  }
  // the funds the site holds a record of, by name and by TASE number: an index fund on its index's page,
  // any other on its holding's page (the funds page is gone)
  const { loadFunds } = await import("../lib/instruments.server");
  const { indexPath } = await import("../lib/site-paths");
  for (const f of loadFunds()) {
    const exposure = exposures.find((e) => e.id === f.exposure_id);
    const num = f.identifiers.tase_number;
    const ids = [num, f.identifiers.isin].filter((x): x is string => Boolean(x)).map((x) => x.toLowerCase());
    const line = [exposure?.names.he[0], num !== null && num !== "" ? `${search.securityWord} ${num}` : ""].filter(Boolean).join(" · ");
    for (const name of [...f.names.he, ...f.names.en]) entries.push({ kind: "track", name, line, href: exposure?.kind === "equity_index" ? indexPath(exposure.id) : exposureHref(f.exposure_id), norm: normalize(name), ids });
  }
  // what the site does not cover yet is a result too, pointing at the page that says so
  const { graduationStatuses } = await import("../lib/graduation.server");
  const { loadNotCovered } = await import("../lib/data.server");
  const notCovered = loadNotCovered();
  for (const s of graduationStatuses()) {
    const row = notCovered.find((r) => r.he === s.name);
    for (const name of [s.name, ...(row?.variants ?? [])]) entries.push({ kind: "notcovered", name, line: search.notCoveredLine, href: `/not-covered#${s.id}`, norm: normalize(name) });
  }
  // a term's row opens its card on a page that ships it (the page content's own list of terms): the first such page in the guide's
  // order, then an exposure page that ships it, and only when none does the first page of its products; each row is keyed by its record,
  // since several records share a name, and is found by its name, its other names and its search strings
  const { guideContent } = await import("../content/guide");
  const { ideaContent } = await import("../content/guide/ideas");
  const { exposureContent } = await import("../content/exposure");
  // a product's guide and an idea guide each ship their terms; an idea guide a term names comes after the products' guides; a product
  // whose guide is part of another (guideFolds) ships what that guide ships
  const own: ShippedTerms = { ...guideContent, ...ideaContent };
  const shipping: ShippedTerms = { ...own, ...Object.fromEntries(Object.entries(guideFolds).map(([from, into]) => [from, own[into]])) };
  for (const { record: term } of readDirFiles("data/terms", termRecord)) {
    const ownGuides = [...inGuideOrder(wrappers.map((w) => w.id).filter((id) => term.wrapper_ids.some((w) => w === id))), ...(term.guide_ids ?? [])];
    const ownExposures = (term.exposure_ids ?? []).filter((id) => exposures.some((e) => e.id === id));
    const marked = termPage(term.he, ownGuides, ownExposures, shipping, exposureContent);
    const first = marked ? marked.guide : ownGuides[0];
    // the guide the row opens, where the term's product's guide is part of another
    const guide = first === undefined ? undefined : (guideFolds[first] ?? first);
    const exposure = marked ? marked.exposure : guide !== undefined && guide !== "" ? undefined : ownExposures[0];
    if (!(guide !== undefined && guide !== "") && !(exposure !== undefined && exposure !== "")) continue;
    const page = guide !== undefined && guide !== "" ? (isIdeaGuideId(guide) ? ideaGuide.pages[guide].name : wrappers.find((w) => w.id === guide)!.names.he[0]!) : exposures.find((e) => e.id === exposure)!.names.he[0]!;
    // the term's card opens on its page (TermFromAddress): the pages' terms list is gone
    const hash = `term=${encodeURIComponent(term.he)}`;
    const href = guide !== undefined && guide !== "" ? guidePath(guide, { hash }) : `${exposureHref(defined(exposure, "exposure is there"))}#${hash}`;
    for (const name of new Set([term.he, ...(term.also_called ?? term.variants), ...(term.search ?? [])])) entries.push({ kind: "term", name, line: `${search.termLine} ${page}`, href, norm: normalize(name), key: termKey(term.id) });
  }
  // knowledge layer (synthesis 3.6): rules by title, id and figures; parameters by name and id; documents by title. The id is the row's key,
  // which a typed code finds (lib/search.ts `idForms`); the row's line never prints it: the words carry the rule (D101)
  const { ruleTitle } = await import("../lib/rule-title");
  // a study ranks with the law: it owns a claim of how the world behaves (guidelines/research.md)
  const strengthRank: Readonly<Record<string, number>> = { primary: 0, research: 0, entered: 1, institution: 2, secondary: 3, open: 4 };
  // D30 (spec 2026-10-25-rules-scope §4): two groups; a company's term (or an unsettled one) names its company and leads to where it is listed
  const { companyLinks, ownDocuments } = await import("../lib/institutions.server");
  const { companyTermsHref, joinNames, listedCompanies, ownDocCompanies } = await import("../lib/scope");
  const { scopeWords } = await import("../copy");
  const links = companyLinks();
  const ownDocs = ownDocuments();
  const allRules = loadRules();
  const slots = { rules: allRules, today: today() };
  for (const rule of Object.values(allRules)) {
    const title = ruleTitle(rule, slots).text;
    const topic = topicName(rule.il_finance_file);
    if (rule.scope !== "general") {
      // the row names the companies whose sections list it; a not-rule, which none lists, says "לא נכלל ככלל",
      // after the companies whose documents it was read from, if any, and leads to that section of /companies; every company it
      // names still finds it
      const listed = listedCompanies(rule, ownDocs);
      const own = ownDocCompanies(rule, ownDocs);
      const who = listed.length > 0 ? joinNames(listed.map((c) => c.name_he)) : [joinNames(own.map((c) => c.name_he)), scopeWords.notRule.tag].filter(Boolean).join(" · ");
      const named = joinNames((rule.scope_institutions ?? []).map((c) => c.name_he));
      const firstSourceHe = (rule as { readonly sources?: readonly { readonly title_he?: string }[] }).sources?.[0]?.title_he;
      const altC = normalize([...Object.values(rule.figure_names_he ?? {}), topic, named, firstSourceHe ?? ""].join(" "));
      const figsC = ruleFigs(rule.figures, rule.figure_names_he);
      entries.push({
        kind: "companyRule",
        name: title,
        line: [who, topic].filter(Boolean).join(" · "),
        href: companyTermsHref(rule, links, ownDocs),
        norm: normalize(title),
        key: rule.id,
        st: strengthRank[rule.strength] ?? 3,
        ...(altC ? { alt: altC } : {}),
        ...(figsC.length > 0 ? { figs: figsC } : {}),
      });
      continue;
    }
    const weak = sourceBlock.weak[rule.strength];
    // W1 adds sources[]; the first source's Hebrew title is one more word the rule can be found by
    const firstSource = (rule as { readonly sources?: readonly { readonly title_he?: string }[] }).sources?.[0]?.title_he;
    const alt = normalize([...Object.values(rule.figure_names_he ?? {}), topic, firstSource ?? ""].join(" "));
    const figs = ruleFigs(rule.figures, rule.figure_names_he);
    entries.push({
      kind: "rule",
      name: title,
      line: [topic, weak].filter(Boolean).join(" · "),
      href: rulesPath({ hash: rule.id }),
      norm: normalize(title),
      key: rule.id,
      st: strengthRank[rule.strength] ?? 3,
      ...(alt ? { alt } : {}),
      ...(figs.length > 0 ? { figs } : {}),
    });
  }
  for (const p of loadParameters()) {
    const name = parametersPage.names[p.method_id];
    if (!(name !== undefined && name !== "")) continue;
    const labels = Object.entries(parametersPage.fields)
      .filter(([k]) => k.startsWith(`${p.method_id}.`))
      .map(([, v]) => v.replace(/\{[^}]*\}:?\s*/g, ""));
    entries.push({ kind: "parameter", name, line: searchMore.parameterLine, href: `/parameters#${p.method_id}`, norm: normalize(name), key: p.method_id, ...(labels.length > 0 ? { alt: normalize(labels.join(" ")) } : {}) });
  }
  const { loadDocuments } = await import("../lib/documents.server");
  for (const d of loadDocuments().filter((x) => x.featured)) entries.push({ kind: "document", name: d.title, line: [searchMore.documentLine, d.publisher].filter(Boolean).join(" · "), href: documentsPath({ hash: d.key }), norm: normalize(d.title) });
  // release 4: bank and broker names and every name a deposit record carries (447, app, ad, abbreviation)
  const { institutionSearchEntries } = await import("../lib/institutions.server");
  const { r4catalogue } = await import("../copy");
  for (const e of institutionSearchEntries({ bank: r4catalogue.classWord.bank, broker: r4catalogue.classWord.broker })) {
    entries.push({ kind: "bank", name: e.name, line: e.line, href: e.href, norm: normalize(e.extra !== undefined && e.extra !== "" ? `${e.name} ${e.extra}` : e.name), ...(e.extra !== undefined && e.extra !== "" && /^\d+$/.test(e.extra) ? { ids: [e.extra] } : {}) });
  }
  // the deposits page (D92): found by what it is, among the bank results
  for (const name of depositBrowser.search.names) entries.push({ kind: "bank", name, line: depositBrowser.search.line, href: "/deposits", norm: normalize(name) });
  return Response.json(entries.map(shownEntry));
}
