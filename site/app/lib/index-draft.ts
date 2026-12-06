// The form of an index the person adds (D44) as a draft and the one parse that makes it an index: a name not taken, the currency of the
// table its years are read from, and its gross total return in each of the four years asked (index-years.ts `yearsAsked`), every fund on
// it measured against them (method F-92 (a), F-133 (c)).
import { invest as copy } from "../copy";
import { customIdOf, type CustomIndex } from "./invest";
import { returnPct, yearsAsked, type CalendarYear, type IndexYears, type YearsCurrency } from "./index-years";
import { entered, numberOf } from "./value";

/** The form as typed: a year's return null where it is not typed. */
export interface IndexDraft {
  readonly name: string;
  readonly currency: YearsCurrency | null;
  readonly years: readonly { readonly year: CalendarYear; readonly gross: number | null }[];
}

/** What a save still needs: a name, one no other added index has, the table's currency and the four years. */
export type IndexError = "name-empty" | "name-taken" | "currency-none" | "years-none";

/** The index a draft saves, or what it still needs. */
export type IndexParse = { readonly kind: "complete"; readonly index: CustomIndex } | { readonly kind: "missing"; readonly missing: readonly IndexError[] };

/**
 * A saved index's draft, or a new one's on `today`: its years those it holds, or, where it holds none (one saved before the form asked
 * them, or a new one), the four years asked on `today`, untyped.
 */
export function indexDraftOf(index: CustomIndex | null, today: string): IndexDraft {
  const saved = index?.years ?? null;
  const years = saved ? saved.rows.map((r) => ({ year: r.year, gross: numberOf(r.gross) })) : yearsAsked(today).map((year) => ({ year, gross: null }));
  return { name: index?.name ?? "", currency: saved?.currency ?? null, years };
}

const norm = (s: string): string => s.trim().replace(/\s+/g, " ");

/**
 * The one way a draft becomes an index. An edit keeps the index's id (it is in the address) and the day it was added, and a year whose
 * return is unchanged keeps the day it was typed on. `customs`: the indices the person added, whose ids a new name may not take.
 */
export function parseIndex(d: IndexDraft, ctx: { readonly saved: CustomIndex | null; readonly customs: readonly CustomIndex[]; readonly today: string }): IndexParse {
  const name = norm(d.name);
  const id = ctx.saved?.id ?? customIdOf(name);
  const missing: IndexError[] = [];
  if (name === "") missing.push("name-empty");
  else if (ctx.customs.some((x) => x.id === customIdOf(name) && x.id !== ctx.saved?.id)) missing.push("name-taken");
  if (d.currency === null) missing.push("currency-none");
  const rows = d.years.map((y) => ({ year: y.year, gross: y.gross === null ? null : returnPct(y.gross) }));
  if (rows.some((r) => r.gross === null)) missing.push("years-none");
  if (missing.length > 0 || d.currency === null) return { kind: "missing", missing };
  const before = ctx.saved?.years ?? null;
  const years: IndexYears = {
    currency: d.currency,
    rows: rows.flatMap((r) => {
      if (r.gross === null) return [];
      const kept = before?.rows.find((b) => b.year === r.year && b.gross.value === r.gross && before.currency === d.currency)?.gross;
      return [{ year: r.year, gross: kept ?? entered(r.gross, "pct", ctx.today, copy.customEntries.fields.yearIndex(r.year)) }];
    }),
  };
  return { kind: "complete", index: { id, name, added: ctx.saved?.added ?? ctx.today, years } };
}
