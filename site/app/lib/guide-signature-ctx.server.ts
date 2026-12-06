// What every builder of a guide page's "what makes it different" visual reads (guide-signature.server.ts, guide-signature-g2.server.ts).
import type { DepositTerms, FundRecord, ParameterRecord, ProductRecord, RuleRecord } from "@finance-tool/schema";
import type { Bundle } from "./engine";
import type { SignatureData } from "./guide-signature";
import { ruleFigure, type SiteValue } from "./value";

export interface SignatureCtx {
  readonly p05: ParameterRecord;
  readonly allRules: Record<string, RuleRecord>;
  readonly wrappers: readonly ProductRecord[];
  readonly deposits: readonly DepositTerms[];
  readonly funds: readonly FundRecord[];
  readonly t: string;
  /** The page's own bundle, when it has one (already built by the page). */
  readonly own: Bundle | null;
  readonly id: string;
}

export const emptyData = (id: string): SignatureData => ({ id, bundles: {}, facts: {}, gaps: [], ruleIds: [] });

export const figureOf = (c: SignatureCtx, rule: string, name: string): SiteValue | undefined => {
  const r = c.allRules[rule];
  return r ? (ruleFigure(r, name, c.t) ?? undefined) : undefined;
};

export const withRules = (d: SignatureData, ...ids: string[]): SignatureData => ({ ...d, ruleIds: [...new Set([...d.ruleIds, ...ids])] });
