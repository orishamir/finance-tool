// From a wrapper record (data-schema §3.3) and the illustrative scenario P-05 (data/parameters/) to the
// inputs of one run: docs/method.md §2.4. Every value is passed through as it is, converted only from
// percent to a fraction and from years to months. Anything missing or unexpected stops here with the
// field named; a run the method cannot evaluate yet stops here with its gap (F-83 "not evaluated").
import { securityRecord, parameterRecord, valueObject, productSchemaOf, assertNever, asPercent, fractionOf, type ValueObject, type ProductId, type ProductRecord } from "@finance-tool/schema";
import type { z } from "zod";
import type { BondInput } from "./ledgers/bond.ts";
import type { Profile } from "./ledgers/common.ts";
import type { DepositInput } from "./ledgers/deposit.ts";
import { cashRateIn, rateBasisOf, type RateBasis } from "./formulas/holding-tax.ts";
import type { MakamInput } from "./ledgers/makam.ts";
import type { PensionInput } from "./ledgers/pension.ts";
import type { ProvidentInput } from "./ledgers/provident.ts";
import { NotEvaluatedError, type Fund, type SecuritiesInput } from "./ledgers/securities.ts";
import { formulas, pending, runs } from "./registry.ts";
import { RecordInputError } from "./resolver.ts";
import type { RunContext, RunResult } from "./result.ts";

export { RecordInputError };

/** P-05 inputs (data-schema §3.2) and the unit each must carry. */
const p05Units = {
  amount_now: "nis",
  monthly_deposit: "nis_per_month",
  horizon_years: "years",
  "A-01": "pct_per_year",
  "A-02": "pct_per_year",
  cash_rate: ["pct_per_year", "pct_per_year_effective"],
  annual_income: "nis",
} as const satisfies Readonly<Record<string, ValueObject["unit"] | readonly ValueObject["unit"][]>>;

export type P05Input = keyof typeof p05Units;

/** The only P-05 input a record may leave out: it is read by runs that need an income (TXH-05), not by every run. */
const p05Optional: readonly P05Input[] = ["annual_income"];

/**
 * What the run needs that neither the wrapper record nor P-05 holds: the provider's fees and the
 * instrument's own terms, as the ledger takes them (rates as fractions). They come from `data/fees/`,
 * `data/funds/` and `data/terms/`, or are entered by the person.
 */
export interface InstrumentTerms {
  /** Provident family: F-11 deposit fee, F-15 balance fee, A-18 direct expenses, A-19 discount. */
  readonly fees?: ProvidentInput["fees"];
  /** Keren hishtalmut: A-12 employment, salary and the start of the 6-year clock. */
  readonly hishtalmut?: ProvidentInput["hishtalmut"];
  /** Pension and provident fund for annuity: A-12 employment, income, existing deposits, employer rates. */
  readonly pension?: PensionInput["pension"];
  /** Pension: A-17 insurance cost as a share of each deposit, entered by the person (F-53, G-12). Not for a provident fund for annuity (PEN-35). */
  readonly insurance?: PensionInput["insurance"];
  /** Deposits and current accounts: A-15 term, A-16 linkage, the current account's balance ceiling (F-26) and the exit points: the first and the interval after it (F-41). */
  readonly deposit?: Pick<DepositInput["deposit"], "termMonths" | "linkage" | "balanceCeiling" | "exitFirstMonth" | "exitEveryMonths" | "termDays" | "interestCalc" | "interestPaidOut" | "planEnd">;
  /** Funds: the fund's kind and drag (A-06 to A-11). */
  readonly fund?: Fund;
  /** Tariff lines (F-12 to F-17). */
  readonly tariff?: SecuritiesInput["tariff"];
  readonly broker?: SecuritiesInput["broker"];
  /** F-09, G-20: who computes the tax on a sale at the tariff's house, from its record (data-schema 3.6, `gain_tax`). */
  readonly gainTax?: SecuritiesInput["gainTax"];
  /** F-14: whether the account's member is a bank, where the custody ban on makam and money-market units binds (BRK-17). */
  readonly memberKind?: SecuritiesInput["memberKind"];
  /** A-03 and the currency the return is quoted in; A-03 for the index's currency of a fund bought in another (F-65) and for a foreign-investment fund's principal currency (F-04). */
  readonly currency?: Pick<SecuritiesInput["market"], "returnIn" | "fxChange" | "indexFxChange" | "principalFxChange">;
  /** IRA hishtalmut (F-51): the manager's balance fee and the start of the 6-year clock. */
  readonly ira?: Omit<NonNullable<SecuritiesInput["wrapper"]>, "kind">;
  readonly makam?: Omit<MakamInput["makam"], "yield">;
  readonly bond?: Omit<BondInput["bond"], "coupon">;
}

export interface RunInputOptions {
  /** Values the person entered, each replacing its P-05 counterpart (F-67). */
  readonly entered?: Partial<Readonly<Record<P05Input, ValueObject>>>;
  /** A-12 to A-14, as entered. */
  readonly profile?: Profile;
  /** Take P-05's illustrative `annual_income` as the profile's income when the profile has none. Only the guide page's illustrative run sets it; a comparison never invents an income for the person. */
  readonly scenarioIncome?: boolean;
  /** The calendar month of the grid's month 1 (`Goal.firstMonth`): a run on the site gives its run date's (`calendarMonthOf`). */
  readonly firstMonth?: number;
}

export type RunPlan =
  | { readonly run: "runProvident"; readonly input: ProvidentInput }
  | { readonly run: "runPension"; readonly input: PensionInput }
  | { readonly run: "runDeposit"; readonly input: DepositInput }
  | { readonly run: "runSecurities"; readonly input: SecuritiesInput }
  | { readonly run: "runMakam"; readonly input: MakamInput }
  | { readonly run: "runBond"; readonly input: BondInput };

type Family = "provident" | "pension" | "deposit" | "securities" | "makam" | "bond";

/** The run each product uses (a wrapper, or a security run in the account that holds it: D6), and the instrument terms it takes. */
const runOf: Partial<Readonly<Record<ProductId, Family>>> = {
  "kupat-gemel-lehashkaa": "provident",
  "keren-hishtalmut": "provident",
  "pension-comprehensive": "pension",
  "pension-general": "pension",
  "provident-for-annuity": "pension",
  "bank-deposit": "deposit",
  "savings-plan": "deposit",
  "current-account": "deposit",
  "money-market-fund-daily": "securities",
  "money-market-fund-renewable": "securities",
  "brokerage-account": "securities",
  "ira-hishtalmut": "securities",
  makam: "makam",
  "government-bond": "bond",
};

const notRun: Partial<Readonly<Record<ProductId, string>>> = {
  "child-savings-provident": "its run, on the NII amounts (F-54), is not built",
  "child-savings-bank": "its run, on the NII amounts (F-54), is not built",
  "ira-provident": "exit F-49 is blocked (G-03) and F-48 is not built yet",
};

const termKeys: Readonly<Record<Family, { readonly required: readonly (keyof InstrumentTerms)[]; readonly optional: readonly (keyof InstrumentTerms)[] }>> = {
  provident: { required: ["fees"], optional: [] },
  pension: { required: ["fees", "pension"], optional: ["insurance"] },
  deposit: { required: ["deposit"], optional: [] },
  securities: { required: ["fund", "tariff"], optional: ["broker", "currency", "memberKind", "gainTax"] },
  makam: { required: ["tariff"], optional: ["makam", "memberKind", "gainTax"] },
  bond: { required: ["bond", "tariff"], optional: ["gainTax"] },
};

/** Fields of each nested term; any other field (a rate, a yield) would override P-05, so it is an error. */
const nestedKeys: Partial<Readonly<Record<keyof InstrumentTerms, readonly string[]>>> = {
  fees: ["deposit", "balance", "direct", "discount", "depositDiscount"],
  hishtalmut: ["employment", "monthlySalary", "clockStartMonth", "earlyWithdrawal", "employerMonthly", "money", "salaryFollowsPrices"],
  pension: ["employment", "monthlySalary", "annualIncome", "existingEmployeeRate", "employer"],
  insurance: ["rate"],
  deposit: ["termMonths", "linkage", "balanceCeiling", "exitFirstMonth", "exitEveryMonths", "termDays", "interestCalc", "interestPaidOut", "planEnd"],
  currency: ["returnIn", "fxChange", "indexFxChange", "principalFxChange"],
  ira: ["managerFee", "clockStartMonth"],
  gainTax: ["by", "counts", "read"],
  makam: ["termMonths"],
  bond: ["linkage", "couponEveryMonths"],
};

/** Tariff lines each run reads; a line the run would ignore is an error, not a silent drop. */
const tariffKeys: Partial<Readonly<Record<Family, readonly string[]>>> = { makam: ["buy", "sell", "redeem", "custody", "monthlyFee"], bond: ["buy", "sell", "custody", "monthlyFee"] };

/**
 * Fund kinds a wrapper can hold. The engine runs a taxable money-market fund with a daily fund's liquidity
 * (no fixed dates, F-23), so it sits under the daily wrapper; whether each fund TXS-24 names is a daily or a
 * renewable fund is not in the rule base, and its fund record must say.
 */
const fundsHeldAsSecurities: readonly Fund["kind"][] = ["israeli-fund", "tase-foreign-fund", "foreign-fund"];
const fundKinds: Partial<Readonly<Record<ProductId, readonly Fund["kind"][]>>> = {
  "money-market-fund-daily": ["money-market-daily", "money-market-taxable"],
  "money-market-fund-renewable": ["money-market-renewable"],
  "brokerage-account": fundsHeldAsSecurities,
  "ira-hishtalmut": fundsHeldAsSecurities,
};

/** Instrument terms a wrapper needs beyond its run's own. */
const extraTerms: Partial<Readonly<Record<ProductId, keyof InstrumentTerms>>> = { "keren-hishtalmut": "hishtalmut", "ira-hishtalmut": "ira" };

const depositKind = {
  "bank-deposit": "deposit",
  "savings-plan": "savings-plan",
  "current-account": "current-account",
} as const;

/**
 * Builds the inputs of the run for one wrapper. `record` and `parameters` are as read from
 * `data/instruments/wrappers/` and `data/parameters/`; they are checked here, so the caller need not.
 */
export function runInputs(
  record: unknown,
  parameters: readonly unknown[],
  instrument: InstrumentTerms,
  options: RunInputOptions = {},
): RunPlan {
  const w = parse(productSchemaOf(record), record, `${productSchemaOf(record) === securityRecord ? "security" : "wrapper"} record`);
  checkFormulas(w);
  const family = runOf[w.id];
  if (!family) throw new RecordInputError(`${w.id} has no run yet: ${notRun[w.id]}`);
  checkTerms(w.id, family, instrument);

  const p05 = scenario(parameters, options.entered ?? {});
  const months = 12 * p05.horizon_years;
  if (!Number.isInteger(months)) throw new RecordInputError(`P-05 horizon_years: ${p05.horizon_years} years is not a whole number of months`);
  const goal = { amountNow: p05.amount_now, monthly: p05.monthly_deposit, months, ...(options.firstMonth ? { firstMonth: options.firstMonth } : {}) };
  const inflation = fractionOf(asPercent(p05["A-02"]));
  // P-05's cash rate is the default for a cash-like product; a comparison replaces it per candidate with the
  // product's sourced or entered rate (A-20 to A-25, `withCashRate`). Its unit says how it is quoted: a bank's own rate is nominal
  // (BANK-50), the Bank of Israel's averages effective (A-21, BANK-53). Each run takes it in the form its formula reads (F-60, `cashRateIn`).
  const cashRate = fractionOf(asPercent(p05.cash_rate));
  const rateBasis = p05.cash_rate_basis;
  // P-05's income is a default for the illustrative run only: the caller's own income (the person's entered income) wins.
  const own: Profile = options.profile ?? {};
  const profile: Profile = { ...own, ...(options.scenarioIncome && own.annualIncome === undefined && p05.annual_income !== undefined ? { annualIncome: p05.annual_income } : {}) };
  const t = instrument;

  switch (family) {
    case "provident": {
      const input: ProvidentInput = {
        wrapper: w.id as ProvidentInput["wrapper"],
        goal,
        market: { grossReturn: fractionOf(asPercent(p05["A-01"])), inflation },
        fees: t.fees!,
        profile,
        ...(t.hishtalmut ? { hishtalmut: t.hishtalmut } : {}),
      };
      return { run: "runProvident", input };
    }
    case "pension": {
      // The pension's net outlay is P-05's monthly deposit (F-30 finds the gross deposit); A-17 is entered.
      const input: PensionInput = {
        wrapper: w.id as PensionInput["wrapper"],
        goal,
        market: { grossReturn: fractionOf(asPercent(p05["A-01"])), inflation },
        fees: t.fees!,
        insurance: t.insurance ?? { rate: 0 },
        pension: t.pension!,
        profile,
      };
      return { run: "runPension", input };
    }
    case "deposit": {
      const kind = depositKind[w.id as keyof typeof depositKind];
      // F-21 reads the basis itself
      return { run: "runDeposit", input: { goal, market: { inflation }, deposit: { kind, rate: cashRate, ...(rateBasis ? { rateBasis } : {}), ...t.deposit! }, profile } };
    }
    case "securities": {
      // F-23 G-30: which series a monthly deposit into a renewable fund buys is not set.
      if (t.fund!.kind === "money-market-renewable" && goal.monthly > 0) throw new NotEvaluatedError("G-30");
      // a money-market fund's return is an effective annual rate (F-23, F-07)
      const grossReturn = fundsHeldAsSecurities.includes(t.fund!.kind) ? fractionOf(asPercent(p05["A-01"])) : cashRateIn(cashRate, rateBasis, { kind: "effective" });
      const input: SecuritiesInput = {
        goal,
        market: { grossReturn, inflation, ...t.currency },
        fund: t.fund!,
        tariff: t.tariff!,
        profile,
        ...(t.broker ? { broker: t.broker } : {}),
        ...(t.memberKind ? { memberKind: t.memberKind } : {}),
        ...(t.gainTax ? { gainTax: t.gainTax } : {}),
        ...(t.ira ? { wrapper: { kind: "ira-hishtalmut", ...t.ira } } : {}),
      };
      return { run: "runSecurities", input };
    }
    case "makam":
      // the yield to redemption is an effective annual rate (F-24)
      return { run: "runMakam", input: { goal, market: { inflation }, makam: { yield: cashRateIn(cashRate, rateBasis, { kind: "effective" }), ...t.makam }, tariff: t.tariff!, ...(t.memberKind ? { memberKind: t.memberKind } : {}), ...(t.gainTax ? { gainTax: t.gainTax } : {}), profile } };
    case "bond":
      // the coupon is paid every `couponEveryMonths` months at its share of the annual coupon (F-25)
      return { run: "runBond", input: { goal, market: { inflation }, bond: { coupon: cashRateIn(cashRate, rateBasis, { kind: "coupon", perYear: 12 / t.bond!.couponEveryMonths }), ...t.bond! }, tariff: t.tariff!, ...(t.gainTax ? { gainTax: t.gainTax } : {}), profile } };
    default:
      return assertNever(family);
  }
}

/** Runs a plan from `runInputs` with the ledger it names. */
export function runPlanned(plan: RunPlan, ctx: RunContext): RunResult {
  switch (plan.run) {
    case "runProvident":
      return runs.runProvident(plan.input, ctx);
    case "runPension":
      return runs.runPension(plan.input, ctx);
    case "runDeposit":
      return runs.runDeposit(plan.input, ctx);
    case "runSecurities":
      return runs.runSecurities(plan.input, ctx);
    case "runMakam":
      return runs.runMakam(plan.input, ctx);
    case "runBond":
      return runs.runBond(plan.input, ctx);
    default:
      return assertNever(plan);
  }
}

function parse<T extends z.ZodType>(schema: T, value: unknown, what: string): z.infer<T> {
  const r = schema.safeParse(value);
  if (r.success) return r.data;
  const issues = r.error.issues.map((i) => `${i.path.join(".") || "(top)"}: ${i.message}`);
  throw new RecordInputError(`${what}: ${issues.join("; ")}`);
}

/** Each formula the record names must be one the engine computes; a pending one stops with its release. */
function checkFormulas(w: ProductRecord) {
  for (const [field, id] of [
    ["deposit_side_tax", w.deposit_side_tax.formula],
    ["tax_during", w.tax_during.formula],
    ["tax_at_exit", w.tax_at_exit.formula],
  ] as const) {
    if (id in formulas) continue;
    const later = pending[id];
    throw new RecordInputError(
      later ? `${w.id} ${field}: ${id} is not computed yet (${later})` : `${w.id} ${field}: ${id} is not a formula of the engine`,
    );
  }
}

function checkTerms(id: ProductId, family: Family, t: InstrumentTerms) {
  const { required, optional } = termKeys[family];
  const extra = extraTerms[id];
  const needed = extra ? [...required, extra] : required;
  const allowed = new Set<string>([...needed, ...optional]);
  for (const key of Object.keys(t) as (keyof InstrumentTerms)[]) {
    if (!allowed.has(key)) throw new RecordInputError(`instrument.${key} is not an input of the ${family} run for ${id}`);
    const fields = nestedKeys[key];
    for (const field of fields && t[key] ? Object.keys(t[key]) : []) {
      if (!fields!.includes(field)) throw new RecordInputError(`instrument.${key}.${field} is not a field of ${key}`);
    }
  }
  for (const key of needed) {
    if (t[key] === undefined) throw new RecordInputError(`instrument.${key} is missing: the ${family} run for ${id} needs it`);
  }
  const lines = tariffKeys[family];
  for (const key of lines ? Object.keys(t.tariff!) : []) {
    if (!lines!.includes(key)) throw new RecordInputError(`instrument.tariff.${key} is not read by the ${family} run for ${id}`);
  }
  // A-17: a pension fund needs the insurance cost, entered; a provident fund for annuity has none (PEN-35).
  if (family === "pension") {
    if (id === "provident-for-annuity" && t.insurance) throw new RecordInputError(`instrument.insurance is not an input for ${id}: it has no pooled insurance (PEN-35)`);
    if (id !== "provident-for-annuity" && !t.insurance) throw new RecordInputError(`instrument.insurance is missing: ${id} needs the insurance cost A-17 (entered by the person, G-12)`);
  }
  const kinds = fundKinds[id];
  if (kinds && !kinds.includes(t.fund!.kind)) throw new RecordInputError(`instrument.fund.kind "${t.fund!.kind}" is not a fund of ${id}`);
}

/** P-05's seven inputs (the seventh optional) as numbers in their units, each replaced by the person's entered value when there is one. */
function scenario(parameters: readonly unknown[], entered: Partial<Readonly<Record<string, ValueObject>>>): Readonly<Record<Exclude<P05Input, "annual_income">, number>> & { readonly annual_income?: number; readonly cash_rate_basis?: RateBasis } {
  const found = parameters.filter((p) => (p as { method_id?: unknown })?.method_id === "P-05");
  if (found.length !== 1) throw new RecordInputError(`data/parameters/ holds ${found.length} records for P-05; the run needs exactly one`);
  const p = parse(parameterRecord, found[0], "P-05");
  const inputs = (p as { inputs?: unknown }).inputs;
  if (typeof inputs !== "object" || inputs === null) throw new RecordInputError("P-05 inputs is missing");

  const keys = Object.keys(p05Units) as P05Input[];
  for (const key of Object.keys(inputs)) {
    if (!(key in p05Units)) throw new RecordInputError(`P-05 inputs.${key} is not a P-05 input (${keys.join(", ")})`);
  }
  for (const key of Object.keys(entered)) {
    if (!(key in p05Units)) throw new RecordInputError(`entered ${key} has no P-05 counterpart to replace`);
  }

  // oxlint-disable-next-line finance/mutable-field -- the scenario's inputs, set one by one as each is read and checked
  const out = {} as Record<P05Input, number> & { cash_rate_basis?: RateBasis };
  for (const key of keys) {
    const own = entered[key];
    const where = own ? `entered ${key}` : `P-05 inputs.${key}`;
    const raw = own ?? (inputs as Readonly<Record<string, unknown>>)[key];
    if (raw === undefined && p05Optional.includes(key)) continue;
    if (raw === undefined) throw new RecordInputError(`${where} is missing`);
    const v = parse(valueObject, raw, where);
    if (own && v.state !== "entered") throw new RecordInputError(`${where}: a value the person entered has state "entered", not "${v.state}"`);
    const units: readonly string[] = typeof p05Units[key] === "string" ? [p05Units[key]] : p05Units[key];
    if (!units.includes(v.unit)) throw new RecordInputError(`${where}: unit is ${v.unit}, expected ${units.join(" or ")}`);
    if (typeof v.value !== "number" || !Number.isFinite(v.value)) throw new RecordInputError(`${where}: value ${JSON.stringify(v.value)} is not a number`);
    out[key] = v.value;
    if (key === "cash_rate" && rateBasisOf(v.unit) === "effective") out.cash_rate_basis = "effective";
  }
  return out;
}
