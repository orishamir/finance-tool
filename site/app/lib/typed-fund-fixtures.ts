// What the tests give a typed fund: a draft as a test builds it (`draftOf`), checked for the answers its record needs (`asAnswered`), the
// fund those answers make (`fundFromDraft`, through `fundOfAnswers`, as the panel's save does once `parseFund` finds nothing missing), and
// what the panel needs for a price: a fund bought on an exchange is bought in whole units and has no price without its unit price (F-109,
// `customFundGaps`).
import { expect } from "vitest";
import { draftPriceUnit, fundDraftOf, fundOfAnswers, isIncomplete, type BuyAt, type CountryAnswer, type CustomFund, type FundDraft, type FundMeasure, type FundTracking, type IndexVersion, type SavedFund } from "./custom-entries";
import { yearsAsked, type IndexYears } from "./index-years";
import type { CustomIndex } from "./invest";
import { entered } from "./value";

/** A draft with the least unit price its unit takes, one cent or one agora, where it is bought on an exchange, which buys nearly as by amount. A unit price the draft already has is kept. */
export function withCent<D extends Pick<FundDraft, "buyAt" | "unitPrice">>(d: D): D {
  if (d.unitPrice) return d;
  const unit = draftPriceUnit(d);
  return unit ? { ...d, unitPrice: { value: unit === "agorot" ? 1 : 0.01, unit } } : d;
}

/** A saved fund's draft, or a new one with the place answers `start`, on a collected index unless `years` are an added index's. */
export function draftOf(f: SavedFund | null, start: { readonly buyAt: BuyAt | null; readonly country: CountryAnswer | null } = { buyAt: null, country: null }, israeliIndex = false, years: IndexYears | null = null): FundDraft {
  return fundDraftOf(f, { start, israeliIndex, years });
}

/** A draft the test gives the answers its record needs on a collected index; one that lacks any is the test's own mistake. */
export function asAnswered(d: FundDraft): FundDraft {
  if (!fundOfAnswers(d, { id: "custom-fund-check", indexId: "index-check", on: { kind: "answers" }, today: "2026-01-01", before: null })) return expect.unreachable(`the test's draft lacks an answer its record needs: ${JSON.stringify({ buyAt: d.buyAt, country: d.country, fixed: d.fixed, payout: d.payout, tracking: d.tracking })}`);
  return d;
}

/** The fund a draft's answers make, on a collected index, or on an added one whose years are `years`. */
export function fundFromDraft(d: FundDraft, id: string, indexId: string, today: string, before: SavedFund | null = null, years: IndexYears | null = null): CustomFund {
  // on an added index, years typed in its table's currency and a fund launched in 2000, unless the test's draft says otherwise
  const f = fundOfAnswers(years ? { ...d, yearsCurrency: d.yearsCurrency ?? years.currency, launched: d.launched === "" ? "2000" : d.launched } : d, { id, indexId, on: years ? { kind: "years", index: years } : { kind: "answers" }, today, before });
  if (!f) return expect.unreachable(`the test's draft makes no fund: ${JSON.stringify({ buyAt: d.buyAt, country: d.country, fixed: d.fixed, payout: d.payout, tracking: d.tracking, years: d.years })}`);
  return f;
}

/** An index the person added's years, the latest first, gross returns as a factsheet prints them, typed on `today`. */
export function indexYearsOf(today: string, gross: readonly number[], currency: IndexYears["currency"] = "EUR"): IndexYears {
  const asked = yearsAsked(today);
  return { currency, rows: asked.map((year, i) => ({ year, gross: entered(gross[i] ?? 0, "pct", today) })) };
}

/** The gross returns of the tests' added indices, 2022 to 2025 as asked on a day in 2026, the latest first. */
export const INDEX_GROSS = [20, 9, 16, -9.5] as const;

/** An index the person added with its four years (`INDEX_GROSS`). */
export const addedIndex = (id: string, name: string, today: string): CustomIndex => ({ id, name, added: today, years: indexYearsOf(today, INDEX_GROSS) });

/** A draft's years on an added index: the fund's return each year the index's less `lag` points. */
export const yearsLagging = (index: IndexYears, lag: number): FundDraft["years"] => index.rows.map((r) => ({ year: r.year, fund: (typeof r.gross.value === "number" ? r.gross.value : 0) - lag }));

/** A saved fund's answers on a collected index (`FundMeasure`'s `answers`); a fund measured otherwise is the test's own mistake. */
export function answersOf(f: SavedFund | undefined): { readonly tracking: FundTracking | null; readonly indexVersion?: IndexVersion; readonly gap?: Extract<FundMeasure, { readonly kind: "answers" }>["gap"] } {
  if (!f) return { tracking: null };
  if (isIncomplete(f)) return { tracking: f.tracking, ...(f.indexVersion ? { indexVersion: f.indexVersion } : {}), ...(f.gap ? { gap: f.gap } : {}) };
  if (f.measure.kind !== "answers") return expect.unreachable(`the test's fund ${f.id} is measured by its years, not by answers`);
  return f.measure;
}
