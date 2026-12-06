// Screen 1: a guide page (design-spec 2): a beginner guide where the guide's content is of that shape (D122), else the product guide's sections.
import { defined } from "@finance-tool/schema";
import type { MetaDescriptor } from "react-router";
import type { ReactElement } from "react";
import { Fragment, type ReactNode } from "react";
import type { ProductRecord, RuleRecord } from "@finance-tool/schema";
import { companiesPath, dealPagePath, guideFolds, guidePath, rulesPath, trackBrowserPath } from "../lib/site-paths";
import { redirect, useLoaderData } from "react-router";
import type { Route } from "./+types/guide";
import { formulaNames, guideBlocks as blocks, guide as copy, guideIndex, pagePreview, scopeWords } from "../copy";
import { pageMeta } from "../lib/page-meta";
import { feeRowKind } from "../lib/guide-fees";
import { ExposureLinks, FeeTable, GuideSection, InstitutionChips, RelatedProducts, RuleRows, GuideFrame, GuideHeader, TaxSteps, useCurrentSection, type FeeRow, type GlanceItem, type RuleRowItem, type TaxStep } from "../components/guide/sections";
import { IdRef, Num, ReadingTag, Ruled, StrengthLabel, VariesByCompany } from "../components/provenance";
import { PageShell } from "../components/shell";
import { WorthKnowing, worthRows } from "../components/guide/worth-knowing";
import { Timeline } from "../components/timeline/Timeline";
import { hasSignatureVisual, SignatureFrame, signatureTitle } from "../components/guide-signature";
import { accountWorthRow } from "../components/guide-signature/current-account";
import { cashRateRangeOf, lumpSumIds } from "../lib/guide-signature";
import { gershayim, Sentence, TextLink, When } from "../components/kit";
import { fmt } from "../lib/format";
import { trackProductIds } from "../lib/track-browser";
import { omitsSection, sectionTitle, withdrawalRules } from "../lib/guide-nav";
import { useInputs } from "../lib/inputs";
import { exitRateLines, exitStepMark, type ExitRate } from "../lib/exit-step";
import { abroadWords, beginnerContent, guideContent, productContent } from "../content/guide";
import { BeginnerGuide, type BeginnerGuideData } from "../components/guide/beginner-guide";
import { GuideAbroad } from "../components/guide/abroad";
import { abroadView } from "../lib/abroad";
import { feeYear, ruleFigure, type SiteValue } from "../lib/value";
import { generalOnly, isGeneral } from "../lib/scope";
import { productOffered } from "../lib/fee-deal/offers/offer";
import { keepDataOnSamePath } from "../lib/revalidate";

const providentIds = ["kupat-gemel-lehashkaa", "pension-comprehensive", "pension-general", "provident-for-annuity", "child-savings-provident", "ira-provident", "ira-hishtalmut"];
const isProvidentFamily = (id: string): boolean => providentIds.includes(id);

export const shouldRevalidate = keepDataOnSamePath;

export async function loader({ params }: Route.LoaderArgs) {
  // a product whose guide is part of another's (D123) has no page of its own
  // a permanent redirect: the pre-rendered page of its address sends the reader on at once (a temporary one waits two seconds)
  if (guideFolds[params.id] !== undefined && guideFolds[params.id] !== "") throw redirect(guidePath(params.id), 301);
  const { buildGuidePage } = await import("../lib/guide.server");
  const content = guideContent[params.id];
  const data = buildGuidePage(params.id, content ? [...content.termIds] : [], content?.relatedIds);
  if (!data) throw new Response("Not found", { status: 404 });
  const { flagSlotRecords, loadAbroad, loadPinnedRules, loadProducts, loadRules, namedShipment } = await import("../lib/data.server");
  const allRules = loadRules();
  // the fee page takes a deal of every product its picker offers: one whose record lists a fee base the page can price (method §10.6)
  const feePage = loadProducts().some((p) => p.id === params.id && p.fee_bases_allowed.length > 0 && productOffered({ id: p.id, bases: p.fee_bases_allowed, regulator: String(p.regulator.value) }));
  // the note on other countries (D114), where the guide has a record and words for it
  const abroadRecord = abroadWords(params.id) ? loadAbroad(params.id) : null;
  const abroad = abroadRecord ? abroadView(abroadRecord) : null;
  if (content?.kind === "beginner") {
    // a beginner guide draws its words, its chart and its cards (D122): the product's record and its tables stay on the server, and the
    // chart over time's run ships only where the guide has no signature visual
    const deeper: BeginnerGuideData["deeper"] = { companies: companiesPath({ product: params.id }), rules: rulesPath({ product: params.id }), ...(trackProductIds.includes(params.id) ? { tracks: trackBrowserPath(params.id) } : {}), ...(feePage ? { fees: dealPagePath({ wrapper: params.id }) } : {}) };
    // a guide with no signature visual keeps the chart over time it has as a product guide (D122), with the same run and the same lock
    const exit = data.record.lawful_exit;
    const rateRange = cashRateRangeOf(params.id);
    const timeline: BeginnerGuideData["timeline"] =
      !hasSignatureVisual(params.id, data.signature) && data.bundle && data.initial
        ? { bundle: data.bundle, initial: data.initial, lock: { years: exit.years ?? null, age: exit.kind === "at_age" ? (exit.age ?? null) : null }, cash: rateRange ? { id: params.id, rateRange, common: null } : null, lumpSum: lumpSumIds.includes(params.id) }
        : null;
    const linked = content.exposureIds ?? [];
    const exposures = data.exposures.filter((e) => linked.includes(e.id)).map((e) => ({ id: e.id, href: e.href }));
    const beginner: BeginnerGuideData = { id: params.id, name: content.titles.name ?? data.name, lede: content.titles.lede ?? data.lede, signature: data.signature, timeline, reportedFee: data.feeRange ? { low: data.feeRange.low, high: data.feeRange.high } : null, deeper, related: data.related, exposures, abroad, today: data.today };
    // of its rules, what the first view shows: each one's head, and the figures its words and the run flags' words read
    const figured = [...data.wordRuleIds, ...Object.keys(flagSlotRecords(allRules))];
    return { kind: "beginner" as const, ...beginner, ...namedShipment({ named: [...Object.keys(data.rules), ...figured], figured }, allRules), termsById: data.termsById, dimensionNames: data.dimensionNames };
  }
  // the pinned facts of this wrapper (P-09 guide_blocks), as their cards show them
  const worthIds = loadPinnedRules().guide_blocks?.[params.id] ?? [];
  const worth = worthRows(worthIds, allRules, data.today);
  const { rules, wordRuleIds: _words, ...page } = data;
  // of the page's rules, the pinned facts' and the withdrawal rows' among them, what the first view shows: each one's head and figures,
  // with the figures the run flags' words read (the page's sections read figures of rules beyond its words'); a rule's card comes from
  // its own file when it opens
  const shownIds = [...Object.keys(rules), ...worthIds, ...withdrawalRules(params.id), ...Object.keys(flagSlotRecords(allRules))];
  const shown = namedShipment({ named: shownIds, figured: shownIds }, allRules);
  return { kind: "product" as const, ...page, ...shown, worth, payoutOnlyAt: payoutOnlyAt(data.record, allRules), feePage, abroad };
}

/**
 * D30: a payout time that is one company's own (its rule is that company's record, sourced from its document) is shown named, never as
 * the product's: the company that publishes the document, read from the rule's sources, which the page does not ship. Null otherwise.
 */
function payoutOnlyAt(record: ProductRecord, all: Readonly<Record<string, RuleRecord>>): string | null {
  const days = record.lawful_exit.payout_business_days;
  const dayRule = days?.rule_ids?.[0] ? all[days.rule_ids[0]] : undefined;
  if (!days || days.source.strength !== "institution" || dayRule?.strength !== "institution") return null;
  return dayRule.sources?.find((s) => s.url === days.source.url)?.publisher_he ?? null;
}

export function meta({ loaderData: data, location }: Route.MetaArgs): readonly MetaDescriptor[] {
  const name = data?.name ? gershayim(data.name) : guideIndex.title;
  return pageMeta({ title: name, description: data?.lede ?? pagePreview.guide(name), location });
}

type LoaderData = Awaited<ReturnType<typeof loader>>;

/** The page by the kind of content its guide has: a beginner guide (D122), or the product guide's sections. */
export default function GuidePage(): ReactElement {
  const data = useLoaderData<typeof loader>();
  if (data.kind === "beginner") {
    const content = beginnerContent(data.id);
    if (!content) throw new Error(`guide ${data.id}: the loader built a beginner page, but its content is not of the beginner shape`);
    const provenance = { rules: {}, heads: data.heads, figures: data.figures, terms: data.termsById, dimensions: data.dimensionNames, today: data.today, rulesOf: { name: data.name, href: rulesPath({ product: data.id }) } };
    return <BeginnerGuide content={content} data={data} provenance={provenance} />;
  }
  return <ProductGuide data={data} />;
}

function ProductGuide({ data }: { readonly data: Extract<LoaderData, { readonly kind: "product" }> }): ReactElement {
  const { record, heads, figures, today } = data;
  const content = productContent(record.id);
  const current = useCurrentSection(copy.sections.map((s) => s.id));
  const { state: inputsState } = useInputs();
  const title = (id: string): string => sectionTitle(record.id, id);
  const omitted = (id: string): boolean => omitsSection(record.id, id);
  const figure = (ruleId: string, name: string): SiteValue | null => (figures[ruleId] ? ruleFigure(figures[ruleId], name, today) : null);
  // a guide is a product context (D30): every list of rules on it holds general rules only; a company's own term is on its page
  const gen = (ids: readonly string[]): readonly string[] => generalOnly(ids, heads);
  // words of a row, a cell or a step that state the general rules behind them open those rules (D116); a figure opens its own from its sheet
  const stated = (words: ReactNode, ids: readonly string[]): ReactElement => <Ruled id={gen(ids)}>{words}</Ruled>;
  const strengthOfRules = (ids: readonly string[]): "institution" | "secondary" | null => (ids.map((id) => heads[id]?.strength).some((s) => s === "institution") ? "institution" : ids.map((id) => heads[id]?.strength).some((s) => s === "secondary") ? "secondary" : null);
  const weakTag = (ids: readonly string[]): ReactElement | undefined => {
    const s = strengthOfRules(ids);
    return s ? <StrengthLabel strength={s} /> : undefined;
  };

  const cp = { figure, breakTerms: data.breakTerms, exampleFund: data.exampleFund };

  // ---- money in and out
  const exit = record.lawful_exit;
  const exitCopy = blocks.exit as Readonly<Record<string, string | { readonly before: string; readonly after: string }>>;
  const lockUp = exit.kind === "after_years" || exit.kind === "at_age" || exit.kind === "at_child_age";
  const exitRules = (...vs: readonly (SiteValue | undefined)[]) => [...new Set(vs.flatMap((v) => v?.rule_ids ?? []))];
  // the rules the record's sentence cites join the fact's own, so its detail is read in their cards
  const exitTextRules = exit.kind === "any_time" ? [] : data.exitTextRules.filter((id) => isGeneral(heads[id]));
  // a value with a figure: the figure opens the rules behind it; a value in words: the words state the fact's rules and those of the record's sentence
  const exitValue = (): ReactNode => {
    const years = exit.years;
    const age = exit.age;
    const term = exit.term_months;
    const days = exit.payout_business_days;
    const other = stated(exitCopy.otherKind as string, exitTextRules);
    switch (exit.kind) {
      case "any_time":
        return stated(blocks.exit.anyTime, exitRules(days));
      case "trading_day":
        return stated(exitCopy.tradingDay as string, [...exitRules(days), ...exitTextRules]);
      case "at_maturity":
        return term ? <>{(exitCopy.atMaturityTerm as { readonly before: string }).before} <Num value={term} display={fmt.months(term.value as number)} /></> : stated(exitCopy.atMaturity as string, exitTextRules);
      case "after_years":
        return years ? <>{(exitCopy.afterYears as { readonly before: string }).before} <Num value={years} display={fmt.years(years.value as number)} /></> : other;
      case "at_age":
        return age ? <>{(exitCopy.atAge as { readonly before: string }).before} <Num value={age} /></> : other;
      case "at_child_age":
        return age ? <>{(exitCopy.atChildAge as { readonly before: string }).before} <Num value={age} /></> : other;
      default:
        return other;
    }
  };
  const exitItem = (): RuleRowItem => ({
    id: "withdraw",
    label: exit.kind === "at_age" ? blocks.exit.labelAtAge : lockUp ? blocks.exit.labelFree : blocks.exit.labelWithdraw,
    value: exitValue(),
  });
  const inout: RuleRowItem[] = [];
  if (lockUp && !(content?.omitFreeRow === true)) inout.push(exitItem());
  if (record.ceiling) {
    const amount = record.ceiling.amount as SiteValue;
    inout.push({
      id: "ceiling",
      label: record.ceiling.per.includes("total") ? blocks.ceiling.labelTotal : blocks.exit.labelCeiling,
      value: (
        <>
          <Num value={amount} /> {blocks.ceiling.per[record.ceiling.per] ?? <bdi dir="ltr">{record.ceiling.per}</bdi>}
        </>
      ),
      lead: amount.tax_year !== null && amount.tax_year !== undefined && amount.tax_year !== 0 && !Number.isNaN(amount.tax_year) ? (
        <span>
          {blocks.ceiling.taxYear} <bdi dir="ltr">{amount.tax_year}</bdi>
        </span>
      ) : undefined,
    });
  }
  if (!lockUp) inout.push(exitItem());
  if (exit.payout_business_days) {
    const days = exit.payout_business_days as SiteValue;
    // D30: a payout time that is one company's own is shown named, never as the product's (`payoutOnlyAt`)
    const onlyAt = data.payoutOnlyAt;
    inout.push({
      id: "days",
      label: blocks.exit.labelDays,
      value: (
        <>
          {blocks.exit.upTo} <Num value={days} /> {blocks.exit.businessDays}
        </>
      ),
      lead: onlyAt !== null && onlyAt !== "" ? <span>{blocks.exit.onlyAt.before} {onlyAt}{blocks.exit.onlyAt.after}</span> : undefined,
    });
  }
  // the same three rows on every guide they apply to
  // when the days start counting means something only beside how many days there are
  if (exit.payout_business_days && withdrawalRules(record.id).includes("PF-46")) inout.push({ id: "days-count", label: blocks.withdrawal.daysCount.label, value: <>{stated(blocks.withdrawal.daysCount.value, ["PF-46"])}{blocks.withdrawal.daysCount.after}</> });
  const messageCeiling = withdrawalRules(record.id).includes("PF-45") ? figure("PF-45", "digital_message_ceiling") : null;
  if (messageCeiling) inout.push({ id: "unlawful", label: blocks.withdrawal.unlawful.label, value: <>{blocks.withdrawal.unlawful.before} <Num value={messageCeiling} display={fmt.nisWhole(Number(messageCeiling.value))} />{blocks.withdrawal.unlawful.after}</> });
  const lowOne = withdrawalRules(record.id).includes("TXP-18") ? figure("TXP-18", "low_income_one") : null;
  const lowDouble = lowOne ? figure("TXP-18", "low_income_double") : null;
  if (lowOne && lowDouble) inout.push({ id: "low-income", label: blocks.withdrawal.lowIncome.label, value: <>{blocks.withdrawal.lowIncome.before} <Num value={lowOne} /> {blocks.withdrawal.lowIncome.one} <Num value={lowDouble} /> {blocks.withdrawal.lowIncome.after} {blocks.withdrawal.lowIncome.wageBefore}{lowOne.effective_from !== null && lowOne.effective_from !== "" ? <> <When iso={lowOne.effective_from.slice(0, 7)} lead={blocks.withdrawal.lowIncome.wageFrom} /></> : null}{blocks.withdrawal.lowIncome.wageAfter}</> });
  if (content?.switchLine && record.switch_is_tax_event.value === false) {
    inout.push({ id: "switch", label: blocks.exit.labelSwitch, value: typeof content.switchLine === "function" ? content.switchLine(cp) : content.switchLine });
  }
  inout.push(...(content?.inoutRows?.(cp) ?? []));

  // where each company sets a fee, the record's company_terms name the companies' own terms under the checklist dimension of that fee
  const feeDimension: Readonly<Record<string, string>> = { balance: "fee-management-balance", deposit: "fee-deposit", trade: "fee-trade", custody: "fee-custody", fx: "fee-fx", fixed_period: "fee-account", exit: "fee-exit" };
  const feeVaries = (base: string): ReactElement | undefined => {
    const ids = record.company_terms?.[feeDimension[base] ?? ""] ?? [];
    return ids.length > 0 ? <VariesByCompany ids={ids} lead={scopeWords.variesExamples} size="xs" /> : undefined;
  };

  // ---- what each company sets for itself (D30): the fee table says it for its own fees; the rest, with the general rules on the same property, sit under "who offers it" (D49)
  const companyTerms = (): readonly RuleRowItem[] =>
    Object.entries(record.company_terms ?? {})
      .filter(([dim, ids]) => ids.length > 0 && !(content?.omitCompanyTerms?.includes(dim) === true) && !(!omitted("cost") && fees.some((f) => feeDimension[f.id] === dim)))
      .map(([dim, ids]) => ({ id: dim, label: data.dimensionNames[dim] ?? feeCopy[Object.keys(feeDimension).find((b) => feeDimension[b] === dim) ?? ""]?.name ?? dim, value: <VariesByCompany ids={ids} lead={scopeWords.variesExamples} size="xs" /> }));

  // F-105: on a provident guide with several managers' lists collected, each fee says how many write only the cap (under the cap), and the
  // note under the table says once, for both fees, the lowest rates the others write, what kind they are and how long a discount lasts
  // (the same paragraph under each fee read as copy-pasted; D83)
  // the same count on both fees is said once, in the note (the line under each fee read as repeated)
  const sameCount = !!data.listRange?.balance && !!data.listRange?.deposit && data.listRange.balance.atCap.value === data.listRange.deposit.atCap.value && data.listRange.balance.managers.value === data.listRange.deposit.managers.value;
  const listRangeLine = (base: string): ReactNode => {
    const r = data.listRange?.[base as "balance" | "deposit"];
    if (!r || sameCount) return undefined;
    return (
      <>
        {copy.listRange.before} <Num value={r.atCap} /> {copy.listRange.of} <Num value={r.managers} /> {copy.listRange.managers}
      </>
    );
  };
  // `last`: the note ends the fee table's line; before the members' averages, their sentence says where each company's are
  const listRangeNote = (last = true): ReactNode => {
    const n = copy.listRange.note;
    const both = data.listRange?.balance;
    const lows = (["balance", "deposit"] as const).flatMap((base) => {
      const r = data.listRange?.[base];
      return r && r.atCap.value !== r.managers.value ? [{ base, r }] : [];
    });
    const discount = lows.find((l) => l.r.lowKind === "discount")?.r.discountYears;
    // one kind for every low is said once, at the end; different kinds each after its own rate
    const oneKind = lows.every((l) => l.r.lowKind === lows[0]?.r.lowKind) ? n.kind[lows[0]?.r.lowKind ?? "plain"] : null;
    return (
      <>
        {sameCount && both && (
          <>
            {n.atCapBoth.before} <Num value={both.atCap} /> {n.atCapBoth.of} <Num value={both.managers} /> {n.atCapBoth.after}{" "}
          </>
        )}
        {n.agreement}
        {lows.length > 0 && (
          <>
            {" "}
            {n.others}{" "}
            {lows.map(({ base, r }, i) => (
              <span key={base}>
                {i > 0 && " "}
                <Num value={r.low} prefix={i > 0 ? n.and : undefined} /> {n[base]}
                {oneKind === null && n.kind[r.lowKind] !== undefined && n.kind[r.lowKind] !== "" ? ` ${String(n.kind[r.lowKind])}` : ""}
              </span>
            ))}
            {oneKind !== null && oneKind !== undefined && oneKind !== "" ? `, ${oneKind}.` : "."}
            {discount && (
              <>
                {" "}
                {n.discountFor} <Num value={discount} display={typeof discount.value === "number" ? fmt.years(discount.value) : undefined} /> {n.discountFrom.before} {stated(n.discountFrom.except, ["PF-14"])}{n.discountFrom.after}{" "}
                {n.lumpSum.before} <IdRef id="PF OQ18" end={n.lumpSum.after} /> {n.discountEnd}
              </>
            )}
          </>
        )}
        {last && <> {copy.feeNote}</>}
      </>
    );
  };

  // ---- fees: every base the record allows, in a fixed order; the cap is the record's figure, else the provider's own tariff. A base the
  // record does not allow but caps at 0 is a fee the law bars (a study fund's fee from deposits, KH-22): its row says no one charges it, from
  // that cap, so a reader comparing products sees the ban; it is not a fee the product has.
  const provident = isProvidentFamily(record.id);
  const feeCopy = blocks.fees;
  const fees: FeeRow[] = [];
  const feeOrder = ["balance", "deposit", "variable_management", "trustee", "trade", "spread", "custody", "fx", "fixed_period", "distribution_handling", "creation_redemption", "load", "redemption_deduction", "transfer_out", "insurance_premium", "exit"];
  for (const base of feeOrder) {
    const cap = record.fee_caps[base as keyof typeof record.fee_caps] as SiteValue | undefined;
    const kind = feeRowKind(record, base);
    if (!kind) continue;
    // a fund's own fee is the manager's percentage inside the unit price (MF-16), not a provident fund's fee on savings (glossary)
    const c = base === "balance" && (record as { readonly held_as?: string }).held_as === "fund_units" ? feeCopy.balanceFund : feeCopy[base];
    if (!c) continue;
    // whom the cap binds and the case it holds in (the record's `binds` and `caveat`, data-schema 3.3): the cell names the bank it binds,
    // and the line under it says what holds elsewhere
    const { binds, caveat } = (cap ?? {}) as { readonly binds?: string; readonly caveat?: string };
    const openTransfer = caveat === "closing_account" ? figure("SW-33", "same_client_transfer_cap") : null;
    const capNote = [
      caveat === "closing_account" ? (
        <span key="c">
          {feeCopy.caveat.closing_account}
          {openTransfer && (
            <>
              {" "}
              {feeCopy.openTransfer.before} <Num value={openTransfer} /> {feeCopy.openTransfer.after}
            </>
          )}
        </span>
      ) : caveat !== undefined && caveat !== "" ? (
        <span key="c">{feeCopy.caveat[caveat]}</span>
      ) : null,
      binds !== undefined && binds !== "" ? <span key="b">{feeCopy.bindsOthers[binds]}</span> : null,
      feeCopy.capNote[record.id]?.[base] ? <span key="n">{feeCopy.capNote[record.id][base]}</span> : null,
    ].filter(Boolean);
    const capCore =
      cap && cap.value === null ? (
        <Num value={cap} display={feeCopy.noCap} />
      ) : cap && cap.value === 0 ? (
        <Num value={cap} display={feeCopy.zeroCap} />
      ) : cap ? (
        <>
          {feeCopy.upTo} <Num value={cap} /> {c.after ?? feeCopy.unitAfter[cap.unit] ?? ""}
        </>
      ) : (
        feeCopy.tariffSet
      );
    fees.push({
      id: base,
      name: c.name,
      base: c.base,
      cap: binds !== undefined && binds !== "" ? (
        <span>
          {feeCopy.bindsLead[binds]} {capCore}
        </span>
      ) : (
        capCore
      ),
      ...(capNote.length > 0 ? { capNote: <>{capNote.flatMap((n, i) => (i ? [" ", n] : [n]))}</> } : {}),
      // the cap's figure opens its rules; how long a discount lasts and when it can end earlier is the note under the table's (D83)
      kind,
      // a barred fee has no company's rate and no range of the managers' documents
      ...(kind === "allowed" ? { varies: feeVaries(base), range: listRangeLine(base) } : {}),
      // a provident product's figure is a cap of the management-fee regulations (PF-02 to PF-06); "no cap" and the provider's own tariff are not caps
      regsCap: provident && !!cap && cap.value !== null,
    });
  }
  if (record.fee_bases_allowed.includes("direct_expenses")) fees.push({ id: "direct", name: blocks.fees.direct_expenses.name, base: blocks.fees.direct_expenses.base, cap: stated(blocks.fees.direct_expenses.cap, ["PF-10"]) });
  // "no exit fee" is the law's (PF-01); the payout-time rule no longer lends it its rules or its strength tag
  if (provident && !record.fee_bases_allowed.includes("exit")) fees.push({ id: "exit", name: blocks.fees.exit.name, base: blocks.fees.exit.base, cap: stated(blocks.fees.exit.cap, ["PF-01"]), tag: weakTag(["PF-01"]) });


  // ---- tax steps
  const stepCopy = (formula: string) => blocks.taxSteps[formula];
  const pendingLine = (formula: string): ReactNode =>
    data.pendingFormulas[formula] !== undefined ? (
      <>
        {blocks.notComputed.text}
        {data.pendingFormulas[formula] && (
          <>
            {" · "}
            {blocks.notComputed.releaseBefore} <bdi dir="ltr">{data.pendingFormulas[formula]}</bdi>
          </>
        )}
      </>
    ) : null;
  // a formula with no sentence of its own shows its Hebrew name, the code after it; the name states the step's rules
  const formulaHeadline = (formula: string, ids: readonly string[]): ReactNode => (
    <>
      {stated(formulaNames[formula] ?? formulaNames._other, ids)} <bdi dir="ltr" className="text-xs text-muted-foreground">{formula}</bdi>
    </>
  );
  // a step's headline is the words that state the rules its record cites for it (D116)
  const plainStep = (id: string, when: string, step: { readonly formula: string; readonly rule_ids: readonly string[] }): TaxStep => ({
    id,
    when,
    headline: stepCopy(step.formula)?.headline ? stated(defined(stepCopy(step.formula), "stepCopy(step.formula) is there").headline, step.rule_ids) : formulaHeadline(step.formula, step.rule_ids),
    // a line that says moving is not taxed shows only where the record knows it (child savings' bank route does not, TXK OQ1)
    text: pendingLine(step.formula) ?? (record.switch_is_tax_event?.value !== false ? stepCopy(step.formula)?.textSwitchOpen : undefined) ?? stepCopy(step.formula)?.text ?? "",
  });
  // the exit formula's rates: only a rate the record itself cites, never another rule's number
  const citedExit = new Set(record.tax_at_exit.rule_ids);
  const rateLines = exitRateLines(record.tax_at_exit.formula)
    .map((group) => group.find((c) => citedExit.has(c.rule) && figure(c.rule, c.figure)))
    .filter((c): c is ExitRate => Boolean(c))
    .map((c) => ({ ...c, value: defined(figure(c.rule, c.figure), "figure(c.rule, c.figure) is there") }));
  const exitStepCopy = stepCopy(record.tax_at_exit.formula);
  const exitFormula = record.tax_at_exit.formula;
  const exitFigure = exitFormula === "F-44" ? figure("TXK-06", "rate") : exitFormula === "F-46" ? figure("TXH-09", "lock_years") : null;
  // the step's mark: a cited rule's own strength, or a rate the step shows whose source is weaker than its rule; else a rate that is
  // the site's reading (the child-savings bank route's rates are the Ordinance's, but no official text says they reach it, TXK-29)
  const exitMark = exitStepMark(strengthOfRules(record.tax_at_exit.rule_ids), rateLines);
  // the exit rules a figure in the step opens from its sheet; the headline's words state the rest
  const exitShown = new Set([...(exitFigure?.rule_ids ?? []), ...rateLines.flatMap((r) => r.value.rule_ids ?? [])]);
  const exitRest = record.tax_at_exit.rule_ids.filter((id) => !exitShown.has(id));
  // a self-directed study fund is taxed as a study fund (TXK-17), so its deposit row depends on employment: an employee's own deposit has no
  // deduction (TXH-04) and the employer's within the limits is not income at deposit (TXH-01, TXH-03); the self-employed deduct up to a
  // ceiling (TXH-05)
  const hd = copy.hishtalmutDeposit;
  const deductionPct = figure("TXH-05", "deduction_pct");
  const deductionCeiling = figure("TXH-05", "income_ceiling");
  const selfText = (
    <>
      {hd.selfEmployed.before} {deductionPct ? <Num value={deductionPct} /> : null} {hd.selfEmployed.middle} {deductionCeiling ? <Num value={deductionCeiling} display={fmt.nisWhole(Number(deductionCeiling.value))} /> : null} {hd.selfEmployed.after}
    </>
  );
  const hishtalmutDeposit = (employment: "employee" | "self-employed" | null): TaxStep => {
    const own = { id: "deposit", when: copy.taxSteps.deposit };
    if (employment === "employee") return { ...own, headline: stated(hd.employee.headline, ["TXH-04", "TXH-01", "TXH-03"]), text: hd.employee.text };
    if (employment === "self-employed") return { ...own, headline: stated(hd.selfEmployed.headline, ["TXH-05"]), text: selfText };
    return {
      ...own,
      headline: stated(hd.unknown.headline, ["TXH-04", "TXH-01", "TXH-03", "TXH-05"]),
      text: (
        <span className="flex flex-col gap-1">
          <span>
            {hd.unknown.employee} {hd.employeeShort}
          </span>
          <span>
            {hd.unknown.selfEmployed} {selfText}
          </span>
        </span>
      ),
    };
  };
  const byEmployment = record.id === "ira-hishtalmut" && record.deposit_side_tax.formula === "F-33" && ["TXH-04", "TXH-01", "TXH-03", "TXH-05"].every((r) => heads[r]);
  const steps: readonly TaxStep[] = [
    byEmployment ? hishtalmutDeposit(inputsState.employment) : plainStep("deposit", copy.taxSteps.deposit, record.deposit_side_tax),
    plainStep("during", copy.taxSteps.during, record.tax_during),
    {
      id: "exit",
      when: copy.taxSteps.exit,
      headline:
        exitStepCopy && exitFigure && "before" in exitStepCopy ? (
          <>
            {exitStepCopy.before} <Num value={exitFigure} /> {stated(exitStepCopy.after, exitRest)}
          </>
        ) : exitStepCopy?.headline ? (
          stated(exitStepCopy.headline, exitRest)
        ) : (
          formulaHeadline(exitFormula, exitRest)
        ),
      text: pendingLine(exitFormula) ?? exitStepCopy?.text ?? "",
      tag: exitMark === "reading" ? <ReadingTag /> : exitMark ? <StrengthLabel strength={exitMark} /> : undefined,
      alt:
        rateLines.length > 0 ? (
          <span className="flex flex-col gap-0.5">
            {rateLines.map((r) => {
              const c = defined((blocks.exitRates as Readonly<Record<string, { readonly before: string; readonly after: string }>>)[r.copyKey], "(blocks.exitRates as Readonly<Record<string, { rea is there");
              return (
                <span key={r.rule + r.figure}>
                  {c.before} <Num value={r.value} /> {c.after}
                </span>
              );
            })}
          </span>
        ) : undefined,
    },
  ];

  const regulatorName = blocks.regulatorNames[String(record.regulator.value)] ?? String(record.regulator.value);
  const provenance = { rules: {}, heads, figures, terms: data.termsById, dimensions: data.dimensionNames, today, rulesOf: { name: data.name, href: rulesPath({ product: record.id }) } }; // the rules page's product filter: the old `#<file>` anchor stopped existing when groups became `<shelf>-<file>`
  const signature = hasSignatureVisual(record.id, data.signature) ? data.signature : null;
  // the current account starts from the rate most of the collected banks publish (F-85), and says how many do
  const common = record.id === "current-account" && signature?.facts.commonCount && signature.facts.bankCount ? { count: signature.facts.commonCount, of: signature.facts.bankCount } : null;
  const rateRange = cashRateRangeOf(record.id);
  const cash = rateRange ? { id: record.id, rateRange, common } : null;
  // a fact the site computes from the collected records, listed with the pinned rules
  const worthFacts = signature && record.id === "current-account" ? [accountWorthRow(signature)].filter((r) => r !== null) : [];
  const abroad = data.abroad && content?.abroad ? <GuideAbroad view={data.abroad} words={content.abroad} cp={cp} /> : null;
  const timelineNode =
    data.bundle && data.initial ? (
      <Timeline bundle={data.bundle} initial={data.initial} wrapperName={data.name} ageMarker={{ ruleId: "TXG-04", figure: "age" }} lock={{ years: record.lawful_exit.years ?? null, age: record.lawful_exit.kind === "at_age" ? (record.lawful_exit.age ?? null) : null }} employment={byEmployment} cash={cash} lumpSum={lumpSumIds.includes(record.id) ? { note: content?.lumpNote ?? null } : null} />
    ) : null;

  // the header's card: when the money is free, the deposit ceiling, the tax on the way out and the first fee, each as its section states it
  const glance: GlanceItem[] = [];
  if (!omitted("inout")) for (const id of ["withdraw", "ceiling"]) for (const it of inout.filter((x) => x.id === id)) glance.push({ id, label: it.label, value: it.value });
  const exitStep = steps.find((x) => x.id === "exit");
  if (!omitted("tax") && exitStep) glance.push({ id: "tax", label: <>{title("tax")}, {exitStep.when}</>, value: exitStep.headline });
  if (!omitted("cost") && fees[0]) glance.push({ id: "cost", label: fees[0].name, value: fees[0].cap });

  const links = (
    <>
      <RelatedProducts items={data.related} />
      <RelatedProducts items={data.securities} label={copy.securitiesRow} />
      <ExposureLinks items={data.exposures} />
    </>
  );

  return (
    <PageShell current="guide" data={provenance}>
      <GuideFrame
        sections={copy.sections.filter((x) => !omitted(x.id) && ((x.id as string) !== "worth" || data.worth.length > 0 || worthFacts.length > 0 || Boolean(abroad)) && ((x.id as string) !== "different" || Boolean(signature))).map((x) => ({ ...x, title: title(x.id) }))} current={current}>
        <GuideHeader title={gershayim(data.name)} lede={data.lede && gershayim(data.lede)} glance={glance}>
          {data.heldIn && (
            <div className="flex flex-col gap-1 max-w-measure">
              <Sentence
                tone="muted"
                t={data.heldIn.accounts.length > 1 ? copy.heldIn.many : copy.heldIn.one}
                vars={{
                  held: stated(copy.heldInWords, data.heldIn.ruleIds),
                  accounts: data.heldIn.accounts.map((a, i, all) => (
                    <Fragment key={a.id}>
                      {i === 0 ? null : i === all.length - 1 ? ` ${copy.heldInOr} ` : ", "}
                      <TextLink to={guidePath(a.id)}>{a.name}</TextLink>
                    </Fragment>
                  )),
                }}
              />
            </div>
          )}
        </GuideHeader>

        <GuideSection id="what" title={title("what")}>
          {content?.what(cp)}
          {/* D29: a page with a visual folds the timeline under it; without one it stays here */}
          {!signature && timelineNode && <div data-wide>{timelineNode}</div>}
          {omitted("use") && links}
        </GuideSection>

        {/* who it is for sits directly under what it is */}
        {!omitted("use") && (
          <GuideSection id="use" title={title("use")}>
            {content?.use?.(cp)}
            {links}
          </GuideSection>
        )}

        {signature && (
          <GuideSection id="different" title={copy.sectionTitles[record.id]?.different ?? signatureTitle(record.id)}>
            <SignatureFrame id={record.id} data={signature} today={today} timeline={timelineNode} />
          </GuideSection>
        )}

        <WorthKnowing rows={data.worth} facts={worthFacts} abroad={abroad} />

        {!omitted("who") && (
          <GuideSection id="who" title={title("who")}>
            {content?.who?.(cp) ?? (
              <p className="max-w-measure">
                {regulatorName}. {copy.whoLine}
              </p>
            )}
            {companyTerms().length > 0 && <RuleRows items={companyTerms()} />}
            <InstitutionChips companies={data.companies} allHref="/companies" tracks={trackProductIds.includes(record.id) ? { href: trackBrowserPath(record.id), name: data.name } : undefined} />
          </GuideSection>
        )}

        {!omitted("inout") && (
          <GuideSection id="inout" title={title("inout")}>
            <RuleRows items={inout} />
          </GuideSection>
        )}

        {!omitted("cost") && (
          <GuideSection id="cost" title={title("cost")}>
            <FeeTable
              fees={fees}
              feePage={data.feePage}
              note={
                data.feeRange ? (
                  <>
                    {/* the documents' rates first, where they were collected, then what members paid on average (F-105, F-64) */}
                    {data.listRange && <>{listRangeNote(false)} </>}
                    {copy.feeRange.caps}<Num value={data.feeRange.tracks} /> {copy.feeRange.of} <Num value={data.feeRange.of} /> {copy.feeRange.tracks}
                    {/* the regulator's averages are a calendar year's: the year is said, as the fee table's own rows say it */}
                    {feeYear(data.feeRange.low) ? <> {copy.feeRange.inYear} <bdi>{feeYear(data.feeRange.low)}</bdi></> : null} {copy.feeRange.average} <Num value={data.feeRange.low} /> {copy.feeRange.to} <Num value={data.feeRange.high} /> {copy.feeRange.reported}
                  </>
                ) : data.listRange ? (
                  listRangeNote()
                ) : provident ? (
                  copy.feeNote
                ) : (
                  copy.feeNoteOther
                )
              }
            />
            {content?.cost?.(cp)}
          </GuideSection>
        )}

        {!omitted("tax") && (
          <GuideSection id="tax" title={title("tax")}>
            <TaxSteps steps={steps} />
            {content?.afterTax?.(cp)}
          </GuideSection>
        )}

        <GuideSection id="risk" title={title("risk")}>
          {content?.risks(cp) ?? (
            <>
              <p className="max-w-measure">
                <bdi dir="ltr">{stated(record.protection.text, record.protection.rule_ids)}</bdi>
              </p>
            </>
          )}
        </GuideSection>

      </GuideFrame>
    </PageShell>
  );
}


