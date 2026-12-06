// The value object and the shared vocabularies: docs/data-schema.md §1 and §2.
import { z } from "zod";

export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD");

/**
 * The calendar date in Israel, `YYYY-MM-DD`, whatever the machine's clock zone: `toISOString().slice(0, 10)` is the UTC date, a day behind
 * Israel's for two or three hours after midnight, and GitHub's runners keep UTC. The run date of the pipeline, the data check and the site
 * build. The same function for the tools is tools/israel-date.mjs.
 */
export function israelToday(now: Date = new Date()): string {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Jerusalem", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now).map((p) => [p.type, p.value]));
  return `${String(parts.year)}-${String(parts.month)}-${String(parts.day)}`;
}

/** data-schema §2, units. */
export const unit = z.enum([
  "nis",
  /** An amount in agorot, as TASE quotes a unit's price (ETF-92): the unit price a person types for a fund bought in Tel Aviv (F-109). */
  "agorot",
  "nis_millions",
  "usd",
  "eur",
  /** An amount in pounds sterling, as a British government page prints it (data/abroad/, D114); never converted. */
  "gbp",
  "pct",
  "pct_per_year",
  /**
   * An annual rate quoted as effective, compounded at each payment, where `pct_per_year` on a bank's rate is nominal (BANK-50): the Bank
   * of Israel's averages of deposit rates paid (BANK-53: reporting directives 823A s.8, 823 s.8 and 877 s.9). Accepted only in P-05's `cash_rate` (`EFFECTIVE_RATE_PATHS`).
   */
  "pct_per_year_effective",
  "pct_of_deposit",
  "pct_of_trade",
  "pct_of_balance_per_period",
  /**
   * A difference between two percents, in percentage points (3.3 is the gap between 10% and 6.7%): not a percent of anything, so never read
   * as a share (`PERCENT_UNITS` leaves it out) and written with its words, never with "%" (MKT-10's gap between two average returns).
   */
  "percentage_points",
  "nis_per_month",
  "nis_per_trade",
  "nis_per_transfer",
  "usd_per_share",
  /** A sum for each unit traded in shekels, euros or pounds: a price per unit the person types on the fee page (F-12); no price list prints one. */
  "nis_per_share",
  "eur_per_share",
  "gbp_per_share",
  "usd_per_trade",
  "gbp_per_trade",
  "trade_ccy_per_trade",
  /** A dollar amount for each corporate event, as One Zero prints its custodian's cost abroad (D67, F-103). */
  "usd_per_event",
  "nis_per_usd",
  /** Agorot for each dollar converted: a conversion's price per dollar as the person types it on the fee page (F-13); a price list's is `nis_per_usd`. */
  "agorot_per_usd",
  "fx_per_eur",
  "months",
  "years",
  "days",
  "business_days",
  "index_points",
  "count",
  "boolean",
  "text",
]);

/**
 * F-109: the units a fund's unit price (`share_price`) may be in, each with the currency it is an amount of (ISO 4217, "ILS" for the
 * shekel) and what one of the unit is in that currency.
 */
export const unitPriceUnits = {
  nis: { code: "ILS", scale: 1 },
  agorot: { code: "ILS", scale: 0.01 },
  usd: { code: "USD", scale: 1 },
  eur: { code: "EUR", scale: 1 },
} as const satisfies Partial<Readonly<Record<z.infer<typeof unit>, { readonly code: string; readonly scale: number }>>>;
export type UnitPriceUnit = keyof typeof unitPriceUnits;
export const isUnitPriceUnit = (u: unknown): u is UnitPriceUnit => typeof u === "string" && Object.hasOwn(unitPriceUnits, u);

/**
 * data-schema §2: where a value in `pct_per_year_effective` may stand, by collection and path: P-05's `cash_rate` (a run's cash rate), the
 * one place a rate may be either kind. Each run reads the unit there (F-60); the validator fails it anywhere else. A deposit record's
 * `rate_offered` is a directive 447 rate, nominal (BANK-50).
 */
export const EFFECTIVE_RATE_PATHS: readonly { readonly collection: string; readonly path: string }[] = [{ collection: "parameters", path: "inputs.cash_rate" }];

/** data-schema §2, security types for tariff lines and for a snapshot's `availability.applies_to` (`all` is every one). */
export const instrumentClass = z.enum([
  "tase_shares_bonds",
  "tase_bonds",
  "makam",
  "foreign_securities",
  "mutual_fund_units",
  "money_market_units",
  "etf_units",
  "tase_foreign_fund_units",
  "all",
]);

/**
 * data-schema §1, strength vocabulary (il-finance README plus entered). A copy of an official text is never a source (CLAUDE.md).
 * `research`: a published study of how the world behaves, the source that owns that kind of claim (guidelines/research.md).
 */
export const strength = z.enum(["primary", "research", "institution", "secondary", "open", "entered"]);

/** D7: the three number states. */
export const numberState = z.enum(["sourced", "computed", "entered"]);

/** data-schema §1, update_rule. "frozen YYYY-YYYY" carries its own years. */
export const updateRule = z.union([
  z.enum([
    "fixed in law",
    // binding text below a law: regulations, a regulator's circulars and directives, the exchange's rules (an exchange's own index rules among them)
    "fixed in regulation",
    // fixed by the document the value cites, which binds no one at large: a tax ruling, a report, an index provider's own methodology
    // (S&P, MSCI); it changes when that document is replaced
    "fixed in document",
    "cpi-linked 1 jan",
    "average-wage-linked",
    "provider-set",
    "market",
    "founder",
    // set anew for each year by the authority that publishes it, with no rule the site follows (a yearly ceiling abroad: the US IRA limit)
    "set yearly",
  ]),
  z.string().regex(/^frozen \d{4}-\d{4}$/, 'update_rule "frozen" must name its years, e.g. "frozen 2025-2027"'),
]);

/**
 * The words a link to a cited web page opens at. Never written in a record under data/: the site
 * attaches it when it reads the record, from data/sources/fragments.json (the validator fails a record file that carries one). Declared
 * on the places that can carry it so a record the site checks again after reading keeps it.
 */
export const textFragment = z.strictObject({
  prefix: z.string().min(1).optional(),
  start: z.string().min(1),
  end: z.string().min(1).optional(),
  suffix: z.string().min(1).optional(),
});

export const source = z.object({
  url: z.string().min(1),
  title: z.string().min(1),
  publisher: z.string().min(1),
  /** The publisher's Hebrew name, as the source line shows it; the record's own name wins over any name the site finds by host. */
  publisher_he: z.string().min(1).optional(),
  strength,
  /**
   * The machine address a collector read (an API's JSON, a CSV, an XML feed, a spreadsheet file), where `url` is the page a reader opens
   * to see the same figures. Absent when the collector read the page itself.
   */
  fetched_from: z.string().url().optional(),
  /**
   * What a fund's own document is, where a page names the document by what it is rather than by its full title ("הדוח של הקרן"): the
   * fund's annual report, its manager's prospectus, the prospectus's Israeli annex, a factsheet, a key information document, or a page of
   * the manager's or a bank's site. The data check requires it on a fund record's fee, foreign-investment-fund and tax-ruling sources
   * (data-schema §4 item 24).
   */
  document: z.enum(["annual-report", "prospectus", "prospectus-annex", "factsheet", "key-information", "web-page"]).optional(),
});

/** What a fund's own document is (`source.document`). */
export type FundDocument = NonNullable<z.infer<typeof source>["document"]>;

/**
 * Where in the document a value stands, beside its source's link and name. `page` is the file's own page of a PDF (the library's count,
 * not the number printed on the sheet); `quote` is the document's own words, at most 240 characters. A web page has only `quote`. Both
 * optional: no page means not yet confirmed. `locator` is the place as the record writes it ("s.3(ה4)(3)", "p.10"), `locator_he` its
 * Hebrew form where it translates fully, so the source's title names the document alone.
 */
export const citedPlace = {
  page: z.number().int().positive().optional(),
  quote: z.string().min(1).max(240).optional(),
  fragment: textFragment.optional(),
  locator: z.string().min(1).optional(),
  locator_he: z.string().min(1).optional(),
};

/**
 * How a computed value's sheet shows its working, by kind: `difference`, the input `from` less the input `less`; `sum`, the inputs `parts`
 * added up, in order; `formula`, one line of math docs/method.md draws for an entry (`line`, its place among the entry's $`…`$ lines,
 * from 0), with the symbol of that line each input stands for (`symbols`, input key to the symbol's TeX as the line writes it; several
 * inputs that stand for one symbol are the terms of a sum over it) and the symbol every other input that holds a number stands for
 * (`terms`, the terms of a sum over it: a company's tracks, named once however many; one that reported no number adds nothing and is
 * listed beside the line). Presentation only: the engine never reads it. A computed value without it
 * shows its formula's name and its inputs.
 */
export const working = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("difference"), from: z.string(), less: z.string() }),
  z.strictObject({ kind: z.literal("sum"), parts: z.array(z.string()).min(1) }),
  z.strictObject({ kind: z.literal("formula"), entry: z.string().regex(/^F-\d{2,3}$/), line: z.number().int().min(0), symbols: z.record(z.string(), z.string()), terms: z.string().optional() }),
]);

export type Working = z.infer<typeof working>;

export const computedFrom = z.object({
  formula: z.string().regex(/^[FA]-\d{2,3}$/),
  inputs: z.record(z.string(), z.unknown()),
  working: working.optional(),
});

/**
 * data-schema §1: why a sourced value is empty, one word per state, so a page names each state in words of its own. `too-young`: the
 * product or track is younger than the period the figure covers (a yield's window, a fee's calendar year). `none-by-rule`: a rule named
 * in `rule_ids` states that the product has no such charge or figure, so empty means none; the schema fails it without that rule, since
 * no rule found is not a rule saying none. `not-reported`: the source has a place for the figure and states that the body reporting to it
 * gave none. `not-collected`: the site has not read the figure from its source. `not-applicable`: the figure does not exist for the
 * product by its nature, with no rule involved, though the record's shape has a place for it. `unknown`: the source leaves it empty and
 * nothing read says why. A rule's own figure for a fee it bars stays a 0 value (data-schema §3.1); `none-by-rule` is for a source's own
 * empty field, which keeps its null.
 */
export const emptyBecause = z.enum(["too-young", "none-by-rule", "not-reported", "not-collected", "not-applicable", "unknown"]);

export type EmptyBecause = z.infer<typeof emptyBecause>;

/** data-schema §1: a number never appears bare. */
export const valueObject = z
  .object({
    value: z.union([z.number(), z.string(), z.boolean(), z.null()]),
    unit,
    source,
    checked: isoDate,
    effective_from: isoDate.nullable(),
    effective_to: isoDate.nullable(),
    tax_year: z.number().int().nullable().optional(),
    /** data-schema "Dates and money": money is in NIS unless this says otherwise (an ISO 4217 code, `USD`), so a run reading an amount in another currency names it. */
    currency: z.string().regex(/^[A-Z]{3}$/).optional(),
    update_rule: updateRule,
    rule_ids: z.array(z.string()).optional(),
    state: numberState,
    computed_from: computedFrom.optional(),
    notes: z.string().optional(),
    /** A note in plain Hebrew that the value's sheet shows, what is true of this one value beyond its name and its rules; `notes` stays the working text. */
    notes_he: z.string().min(1).optional(),
    /** Why a sourced value is empty (`emptyBecause`); only on a sourced value whose `value` is null. */
    empty_because: emptyBecause.optional(),
    /**
     * Site parameters only (`data/parameters/`, data-schema §3.2): the reader's own short line for this one number, in plain
     * Hebrew. The number's sheet shows it first; the parameter file's general `rationale_he` waits behind "more". It never
     * carries working history (who chose the value, test scenarios, audit ids); that stays in docs/parameters-rationale.md.
     */
    rationale_he: z.string().min(1).optional(),
  })
  .refine((v) => v.value !== null || (v.notes ?? "").trim() !== "", {
    message: "value is null, so notes must say why",
    path: ["notes"],
  })
  .refine((v) => v.state !== "computed" || v.computed_from !== undefined, {
    message: "a computed value must carry computed_from",
    path: ["computed_from"],
  })
  .refine((v) => v.empty_because === undefined || (v.value === null && v.state === "sourced"), {
    message: "empty_because says why a sourced value is empty: only on a sourced value whose value is null",
    path: ["empty_because"],
  })
  .refine((v) => v.empty_because !== "none-by-rule" || (v.rule_ids ?? []).length > 0, {
    message: "empty_because none-by-rule says a rule states there is none: rule_ids must name that rule",
    path: ["rule_ids"],
  });

export type ValueObject = z.infer<typeof valueObject>;

/** data-schema §2, fee bases (`fee.base`). */
export const feeBase = z.enum([
  "deposit",
  "balance",
  "trade",
  "custody",
  "fx",
  "exit",
  "fixed_period",
  /** A charge for each corporate event of a security held abroad, such as a fund's dividend (D67, F-103). */
  "corporate_event",
  "distribution_handling",
  "spread",
  "creation_redemption",
  "transfer_out",
  "load",
  "redemption_deduction",
  "variable_management",
  "trustee",
  "direct_expenses",
  "insurance_premium",
]);

export type FeeBase = z.infer<typeof feeBase>;

/**
 * data-schema §2, wrapper IDs (`data/instruments/wrappers/`): the containers whose rules apply to whatever they hold (D6).
 * Makam, government bonds and the money-market funds are securities held in a wrapper, not wrappers (`securityId`).
 */
export const wrapperId = z.enum([
  "current-account",
  "bank-deposit",
  "savings-plan",
  "brokerage-account",
  "kupat-gemel-lehashkaa",
  "keren-hishtalmut",
  "pension-comprehensive",
  "pension-general",
  "provident-for-annuity",
  "child-savings-provident",
  "child-savings-bank",
  "ira-hishtalmut",
  "ira-provident",
]);

export type WrapperId = z.infer<typeof wrapperId>;

/**
 * data-schema §2, security IDs (`data/instruments/securities/`): what a person buys inside a wrapper and that carries rules of its own,
 * a security held directly or a fund (D6). Each is held in a securities account (`held_in`).
 */
export const securityId = z.enum(["makam", "government-bond", "money-market-fund-daily", "money-market-fund-renewable"]);

export type SecurityId = z.infer<typeof securityId>;

/**
 * data-schema §2, product IDs: what a person chooses between, a wrapper or a security held in one (D6). A guide page, a comparison
 * option and a term's `wrapper_ids` are named by product id; the wrapper a security sits in is its record's `held_in`.
 */
export const productId = z.union([wrapperId, securityId]);

export type ProductId = z.infer<typeof productId>;

/** Every product id, wrappers first: a comparison's candidate set (F-83). */
export const productIds: readonly ProductId[] = [...wrapperId.options, ...securityId.options];

/** Whether a product id names a security (true) or a wrapper (false). */
export const isSecurityId = (id: string): id is SecurityId => (securityId.options as readonly string[]).includes(id);
