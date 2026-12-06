import { mkdtempSync, mkdirSync, readFileSync, existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { cmaPeriodFile, isReligiousLaw, type CmaPeriodFile, defined } from "@finance-tool/schema";
import { describe, expect, it } from "vitest";
import {
  DATASETS,
  assetName,
  decodeWindows1255,
  diffFiles,
  gzipRaw,
  inceptionDate,
  normalise,
  balanceFeeOnly,
  buildFees,
  buildHoldings,
  buildYields,
  youngerThan,
  listPeriods,
  readCmaFile,
  EXCLUDED_COMPANIES,
  closedTrack,
  endsInGeneral,
  TRACK_READINGS,
  joiningOpen,
  closedToJoiners,
  KEPT_COLUMNS,
  feeYear,
  renormaliseFees,
  outsideCircular,
  parseCsv,
  parentFundsUrl,
  NAMED_GUARANTEED_YIELD_FUNDS,
  parseParentFunds,
  readsParentFunds,
  unreadTrack,
  refreshCma,
  releaseTag,
  sanityCheck,
  sha256Hex,
  type Downloaded,
} from "../src/adapters/cma.ts";
import { readRuleBaseIds } from "../src/references.ts";

const gemel = defined(DATASETS[0], "DATASETS[0] is there");
const pensia = defined(DATASETS[1], "DATASETS[1] is there");
const fixture = readFileSync(fileURLToPath(new URL("./fixtures/gemelnet-sample.cp1255.csv", import.meta.url)));
const ctx = { config: gemel, runDate: "2026-10-23", sha256: "a".repeat(64), lastModified: "2026-10-23T04:00:20Z" };

function good(): CmaPeriodFile {
  const r = normalise(decodeWindows1255(fixture), ctx);
  expect(r.problems).toEqual([]);
  return defined(r.file, "r.file is there");
}
const clone = (f: CmaPeriodFile): CmaPeriodFile => JSON.parse(JSON.stringify(f));

describe("decode and parse", () => {
  it("the fixture is Windows-1255, not UTF-8, and decodes to Hebrew without replacement characters", () => {
    expect(() => new TextDecoder("utf-8", { fatal: true }).decode(fixture)).toThrow();
    const text = decodeWindows1255(fixture);
    expect(text).toContain("מיטב גמל לבני 50 עד 60");
    expect(text).not.toContain("�");
  });

  it("parses quotes, doubled quotes, embedded newlines and CRLF", () => {
    expect(parseCsv('a,b\r\n"x ""y""","l1\nl2"\r\n"",z\n')).toEqual([
      ["a", "b"],
      ['x "y"', "l1\nl2"],
      ["", "z"],
    ]);
  });

  it("converts inception dates", () => {
    expect(inceptionDate("1994-11-14T00:00:00")).toBe("1994-11-14");
    expect(inceptionDate("")).toBeNull();
    expect(inceptionDate("14/11/1994")).toBeUndefined();
  });
});

describe("normalise", () => {
  const file = good();

  it("keeps only the latest REPORT_PERIOD and sorts by fund id", () => {
    expect(file.report_period).toBe("2026-09");
    expect(file.funds.map((f) => f.fund_id)).toEqual([103, 117, 229, 7635, 15995]);
  });

  it("writes the shape the hand-made snapshot has", () => {
    const f = defined(file.funds[0], "file.funds[0] is there");
    expect(f).toEqual({
      fund_id: 103,
      names: { cma: ["מיטב גמל לבני 50 עד 60"] },
      managing_corporation: { name: 'מיטב גמל ופנסיה בע"מ', legal_id: "512065202" },
      controlling_corporation: 'מיטב דש השקעות בע"מ',
      fund_classification: "תגמולים ואישית לפיצויים",
      target_population: "כלל האוכלוסיה",
      specialization: "מדרגות",
      sub_specialization: "50-60",
      inception_date: "1970-01-01",
      raw_fields: expect.objectContaining({ AVG_ANNUAL_MANAGEMENT_FEE: "0.53", AVG_DEPOSIT_FEE: "0.05", TOTAL_ASSETS: "25706.14", STOCK_MARKET_EXPOSURE: "12378.07" }),
      fees: expect.objectContaining({
        avg_annual_management_fee: expect.objectContaining({
          value: 0.53,
          unit: "pct_per_year",
          checked: "2026-10-23",
          effective_from: "2025-01-01",
          effective_to: "2025-12-31",
          tax_year: null,
          update_rule: "market",
          state: "sourced",
          rule_ids: ["CAT-36", "CAT-37"],
          source: expect.objectContaining({ strength: "primary", title: expect.stringContaining("AVG_ANNUAL_MANAGEMENT_FEE") }),
        }),
        avg_deposit_fee: expect.objectContaining({ value: 0.05, unit: "pct_of_deposit" }),
      }),
      holdings: {
        total_assets: expect.objectContaining({ value: 25706.14, unit: "nis_millions", state: "sourced", effective_to: "2026-09-30", rule_ids: [] }),
        stock_market_exposure: expect.objectContaining({ value: 12378.07, unit: "nis_millions", source: expect.objectContaining({ title: expect.stringContaining("STOCK_MARKET_EXPOSURE") }) }),
        foreign_currency_exposure: expect.objectContaining({ value: 5156.92, unit: "nis_millions", rule_ids: ["CAT-44"], notes: expect.stringContaining("OQ4") }),
      },
      yields: {
        avg_annual_yield_3y: expect.objectContaining({ value: 13.16, unit: "pct_per_year", state: "sourced", rule_ids: ["CAT-04", "CAT-05"] }),
        avg_annual_yield_5y: expect.objectContaining({ value: 8.19, unit: "pct_per_year", state: "sourced", rule_ids: ["CAT-04", "CAT-05"] }),
      },
    });
    expect(file.checked).toBe("2026-10-23");
    expect(file.raw).toEqual({ archive_key: "cma/gemelnet/2026-10-23.csv.gz", sha256: "a".repeat(64) });
    expect(file.source.url).toBe("https://data.gov.il/he/datasets/cma/gemelnet");
    expect(file.source.title).toContain("a30dcbea-a1d2-482c-ae29-8f781f5025fb");
    expect(file.source.title).toContain("rows with REPORT_PERIOD 202609");
    expect(cmaPeriodFile.safeParse(file).success).toBe(true);
  });

  it("keeps text exactly as received (trailing spaces, newlines in names) and empty fees as empty strings", () => {
    expect(defined(file.funds.find((f) => f.fund_id === 229), "file.funds.find((f) => f.fund_id === 229) is there").managing_corporation.name.endsWith(" ")).toBe(true);
    expect(defined(file.funds.find((f) => f.fund_id === 7635), "file.funds.find((f) => f.fund_id === 7635) is there").names.cma[0]).toContain("\n");
    expect(defined(file.funds.find((f) => f.fund_id === 15995), "file.funds.find((f) => f.fund_id === 15995) is there").raw_fields).toMatchObject({
      AVG_ANNUAL_MANAGEMENT_FEE: "",
      AVG_DEPOSIT_FEE: "",
      SHARPE_RATIO: "",
    });
  });

  it("pensia-net has no target/specialization columns: they become empty strings", () => {
    const csv =
      'FUND_ID,FUND_NAME,FUND_CLASSIFICATION,CONTROLLING_CORPORATION,MANAGING_CORPORATION,REPORT_PERIOD,INCEPTION_DATE,AVG_ANNUAL_MANAGEMENT_FEE,AVG_DEPOSIT_FEE,MANAGING_CORPORATION_LEGAL_ID\n' +
      '"1589","קרן","קרנות חדשות","בקרה","מנהלת","202609","2015-12-31T00:00:00","0.11","1.25","512065202"\n';
    const r = normalise(csv, { ...ctx, config: pensia });
    expect(r.problems).toEqual([]);
    expect(defined(r.file, "r.file is there").dataset).toBe("pensia-net");
    expect(defined(r.file, "r.file is there").funds[0]).toMatchObject({ target_population: "", specialization: "", sub_specialization: "" });
    // a file without the amount columns writes no holdings and keeps only the columns it has
    expect(r.file!.funds[0]!.holdings).toBeUndefined();
    expect(Object.keys(r.file!.funds[0]!.raw_fields)).toEqual(["AVG_ANNUAL_MANAGEMENT_FEE", "AVG_DEPOSIT_FEE"]);
  });

  it("leaves out a track closed to joiners, and keeps one for whoever starts an annuity", () => {
    expect(closedTrack("עובדי סקטור מסויים", "מור מנורה מבטחים מסלול מניות")).toBe(true);
    expect(closedTrack("עובדי מפעל/גוף מסויים", "קרן השתלמות לעובדי בנק ישראל")).toBe(true);
    expect(closedTrack("", "הראל פנסיה - מקבלי קצבה קיימים")).toBe(true);
    expect(closedTrack("", "כלל פנסיה קצבה לזכאים קיימים")).toBe(true);
    expect(closedTrack("", "הראל פנסיה - בסיסי למקבלי קצבה")).toBe(false);
    expect(closedTrack("כלל האוכלוסיה", "מיטב השתלמות כללי")).toBe(false);
  });

  it("leaves out the eight pension general tracks CAT-19 closes, by id, and nothing else whose name ends in כללי", () => {
    const pension = [...TRACK_READINGS["pensia-net"].readings];
    expect(pension.filter(([, r]) => r.reading === "closed")).toHaveLength(8);
    for (const [id, r] of pension) expect(closedTrack("", r.name, "pensia-net", id), r.name).toBe(true);
    // a name alone is not enough: another track ending in the word is kept by this rule
    expect(closedTrack("", "קרן חדשה פנסיה - כללי", "pensia-net", 99999)).toBe(false);
    for (const name of ["מיטב פנסיה כללית לבני 50 ומטה", "הראל פנסיה כללית מניות"]) expect(closedTrack("", name, "pensia-net", 1)).toBe(false);
    // a Pension-Net id is read in Pension-Net only
    expect(closedTrack("כלל האוכלוסיה", "כלל פנסיה כללי", "gemelnet", 2002)).toBe(false);
  });

  it("keeps the general tracks of provident funds for annuity CAT-19 does not reach, and closes none of them while one is unread", () => {
    const gemel = [...TRACK_READINGS.gemelnet.readings];
    // no Gemel-Net general track is read as closed by the circular: 119, 260 and 263 may be in guaranteed-yield funds the exclusion takes
    // whole, which CAT OQ36 (b) holds, and stay
    expect(gemel.filter(([, r]) => r.reading === "closed")).toEqual([]);
    expect(gemel.filter(([, r]) => r.reading === "unsettled").map(([id, r]) => [id, r.reading === "unsettled" && [r.mayBe, r.openQuestion]])).toEqual([
      [119, ["guaranteed-yield", "CAT-OQ36"]],
      [260, ["guaranteed-yield", "CAT-OQ36"]],
      [263, ["guaranteed-yield", "CAT-OQ36"]],
    ]);
    for (const [id, r] of gemel) expect(closedTrack("כלל האוכלוסיה", r.name, "gemelnet", id), r.name).toBe(false);
    // the circular's "קופת גמל" leaves out sick-pay and self-directed funds and names the Leumi employees' funds, so their general tracks
    // are not closed by it
    expect(gemel.filter(([, r]) => r.reading === "outside").map(([id, r]) => [id, r.reading === "outside" && r.fund])).toEqual([
      [229, "leumi-employees"],
      [857, "sick-pay"],
      [872, "sick-pay"],
      [1008, "sick-pay"],
      [1161, "sick-pay"],
      [1486, "self-directed"],
      [1514, "self-directed"],
      [1541, "self-directed"],
      [2023, "self-directed"],
      [2098, "self-directed"],
      [8888, "self-directed"],
      [14938, "self-directed"],
      [15367, "self-directed"],
    ]);
    // every track the circular's readings name is a general track of a provident fund for annuity in the stored file's terms
    const general = defined(TRACK_READINGS.gemelnet.families.find((f) => f.id === "general"), "TRACK_READINGS.gemelnet.families.find((f) => f.id === \"general\") is there");
    const track = (fundId: number, name: string, classification: string) => ({ fundId, name, classification, specialization: "כללי", parentFund: null });
    for (const [id, r] of gemel) if (r.reading !== "company-closed") expect(general.holds(track(id, r.name, "תגמולים ואישית לפיצויים"), [])).toBe(true);
    expect(general.holds(track(880, "מיטב השתלמות כללי", "קרנות השתלמות"), [])).toBe(false);
    // a study fund's general track is open; a Gemel-Net id is read in Gemel-Net only
    expect(closedTrack("כלל האוכלוסיה", "מיטב השתלמות כללי", "gemelnet", 880)).toBe(false);
    expect(closedTrack("", "מיטב בטחון", "pensia-net", 923)).toBe(false);
  });

  it("reads the nine guaranteed-yield tracks (CAT-55) and 923 (CAT-54) as closed on their companies' terms: kept in the data, with the closure on them", () => {
    const gemel = [...TRACK_READINGS.gemelnet.readings];
    expect(gemel.filter(([, r]) => r.reading === "company-closed").map(([id, r]) => [id, r.reading === "company-closed" && r.rules]).sort(([a], [b]) => Number(a) - Number(b))).toEqual([
      [120, ["CAT-55"]],
      [528, ["CAT-55"]],
      [529, ["CAT-55"]],
      [530, ["CAT-55"]],
      [531, ["CAT-55"]],
      [532, ["CAT-55"]],
      [533, ["CAT-55"]],
      [536, ["CAT-55"]],
      [539, ["CAT-55"]],
      [923, ["CAT-54"]],
    ]);
    // not the circular's closure, so a refresh keeps them; each carries its company's closure
    for (const [id, r] of gemel.filter(([, r]) => r.reading === "company-closed")) {
      expect(closedTrack("כלל האוכלוסיה", r.name, "gemelnet", id), r.name).toBe(false);
      expect(closedToJoiners("gemelnet", id)).toEqual({ by: "company-terms", rule_ids: id === 923 ? ["CAT-54"] : ["CAT-55"] });
    }
    expect(closedToJoiners("gemelnet", 119)).toBeUndefined();
    expect(closedToJoiners("pensia-net", 923)).toBeUndefined();
    // the stored file keeps all ten, each with its closure, and no other track carries one
    const cmaDir = fileURLToPath(new URL("../../../data/cma", import.meta.url));
    for (const dataset of ["gemelnet", "pensia-net"] as const) {
      for (const period of listPeriods(cmaDir, dataset)) {
        for (const f of readCmaFile(cmaDir, dataset, period).funds) expect(f.closed_to_joiners, `${dataset} ${f.fund_id}`).toEqual(closedToJoiners(dataset, f.fund_id));
      }
    }
    const stored = readCmaFile(cmaDir, "gemelnet", "2026-09").funds.filter((f) => f.closed_to_joiners).map((f) => f.fund_id);
    expect(stored).toEqual([120, 528, 529, 530, 531, 532, 533, 536, 539, 923]);
  });

  it("stamps the open question on 119, 260 and 263, whose joining their reading leaves open, and on no other track", () => {
    for (const id of [119, 260, 263]) expect(joiningOpen("gemelnet", id)).toEqual({ open_question: "CAT-OQ36" });
    expect(joiningOpen("gemelnet", 923)).toBeUndefined();
    expect(joiningOpen("pensia-net", 119)).toBeUndefined();
    const cmaDir = fileURLToPath(new URL("../../../data/cma", import.meta.url));
    for (const dataset of ["gemelnet", "pensia-net"] as const) {
      for (const period of listPeriods(cmaDir, dataset)) {
        for (const f of readCmaFile(cmaDir, dataset, period).funds) expect(f.joining_open, `${dataset} ${f.fund_id}`).toEqual(joiningOpen(dataset, f.fund_id));
      }
    }
  });

  it("stamps the fund's place outside the circular on each track read outside it or unsettled, and on no other track", () => {
    expect(outsideCircular("gemelnet", 857)).toEqual({ reading: "outside", fund: "sick-pay", rule_ids: ["CAT-19"] });
    expect(outsideCircular("gemelnet", 1486)).toEqual({ reading: "outside", fund: "self-directed", rule_ids: ["CAT-19"] });
    for (const id of [119, 260, 263]) expect(outsideCircular("gemelnet", id)).toEqual({ reading: "maybe", fund: "guaranteed-yield", open_question: "CAT-OQ36" });
    expect(outsideCircular("gemelnet", 923)).toBeUndefined();
    expect(outsideCircular("pensia-net", 2002)).toBeUndefined();
    const cmaDir = fileURLToPath(new URL("../../../data/cma", import.meta.url));
    for (const dataset of ["gemelnet", "pensia-net"] as const) {
      for (const period of listPeriods(cmaDir, dataset)) {
        for (const f of readCmaFile(cmaDir, dataset, period).funds) expect(f.outside_circular, `${dataset} ${f.fund_id}`).toEqual(outsideCircular(dataset, f.fund_id));
      }
    }
  });

  it("rests each reading on rules and open questions the rule base holds", () => {
    const base = readRuleBaseIds(fileURLToPath(new URL("../../../.claude/skills/il-finance/references", import.meta.url)));
    for (const dataset of Object.keys(TRACK_READINGS) as (keyof typeof TRACK_READINGS)[]) {
      for (const [id, r] of TRACK_READINGS[dataset].readings) {
        if (r.reading === "unsettled") expect(base.openQuestions.has(r.openQuestion), `${id} ${r.openQuestion}`).toBe(true);
        else {
          expect(r.rules.length, `${id}`).toBeGreaterThan(0);
          for (const rule of r.rules) expect(base.rules.has(rule), `${id} ${rule}`).toBe(true);
        }
      }
    }
    for (const id of [119, 260, 263]) expect(TRACK_READINGS.gemelnet.readings.get(id)).toMatchObject({ reading: "unsettled", openQuestion: "CAT-OQ36" });
    expect(TRACK_READINGS.gemelnet.readings.get(1486)).toMatchObject({ reading: "outside", rules: ["CAT-19"] });
    expect(TRACK_READINGS["pensia-net"].readings.get(2002)).toMatchObject({ reading: "closed", rules: ["CAT-19"] });
  });

  it("reports a general track of a provident fund for annuity with no reading, so it is not dropped or kept silently", () => {
    const head = "FUND_ID,FUND_NAME,FUND_CLASSIFICATION,CONTROLLING_CORPORATION,MANAGING_CORPORATION,REPORT_PERIOD,INCEPTION_DATE,TARGET_POPULATION,SPECIALIZATION,SUB_SPECIALIZATION,AVG_ANNUAL_MANAGEMENT_FEE,AVG_DEPOSIT_FEE,MANAGING_CORPORATION_LEGAL_ID\n";
    const row = (id: number, name: string, classification: string, spec: string) =>
      `"${id}","${name}","${classification}","בקרה","מנהלת","202609","2015-12-31T00:00:00","כלל האוכלוסיה","${spec}","${spec}","0.5","0.1","512065202"\n`;
    const csv = head + row(99999, "גמל חדשה כללי", "תגמולים ואישית לפיצויים", "כללי") + row(923, "מיטב בטחון", "תגמולים ואישית לפיצויים", "כללי") + row(1486, "מיטב גמל בניהול אישי", "תגמולים ואישית לפיצויים", "כללי") + row(99998, "השתלמות חדשה כללי", "קרנות השתלמות", "כללי");
    const r = normalise(csv, ctx);
    const said = r.problems.join(" ");
    expect(said).toContain("fund 99999");
    expect(said).toContain("no reading in TRACK_READINGS");
    // a company-closed track and a listed self-directed one are kept without a report, and a study fund is not read
    for (const id of [923, 1486, 99998]) expect(said).not.toContain(`fund ${id}`);
    expect(r.file?.funds.find((f) => f.fund_id === 923)?.closed_to_joiners).toEqual({ by: "company-terms", rule_ids: ["CAT-54"] });
    expect(r.file?.funds.map((f) => f.fund_id).sort((a, b) => a - b)).toEqual([923, 1486, 99998, 99999]);
  });

  it("reports a guaranteed-yield track with no reading, in any classification, so it is not kept silently", () => {
    const head = "FUND_ID,FUND_NAME,FUND_CLASSIFICATION,CONTROLLING_CORPORATION,MANAGING_CORPORATION,REPORT_PERIOD,INCEPTION_DATE,TARGET_POPULATION,SPECIALIZATION,SUB_SPECIALIZATION,AVG_ANNUAL_MANAGEMENT_FEE,AVG_DEPOSIT_FEE,MANAGING_CORPORATION_LEGAL_ID\n";
    const row = (id: number, name: string, classification: string, spec: string) =>
      `"${id}","${name}","${classification}","בקרה","מנהלת","202609","2015-12-31T00:00:00","כלל האוכלוסיה","${spec}","${spec}","0.5","0.1","512065202"\n`;
    const csv = head + row(99997, "גמל חדשה מבטיחת תשואה", "תגמולים ואישית לפיצויים", "מבטיח תשואה") + row(99996, "השתלמות מבטיחת תשואה", "קרנות השתלמות", "מבטיח תשואה") + row(530, "מנורה מבטחים יותר מסלול א'", "תגמולים ואישית לפיצויים", "מבטיח תשואה");
    const said = normalise(csv, ctx).problems.join(" ");
    expect(said).toContain('fund 99997: "גמל חדשה מבטיחת תשואה" is a guaranteed-yield track with no reading in TRACK_READINGS');
    expect(said).toContain("fund 99996");
    // a track read on its company's terms (CAT-55) is kept without a report
    expect(said).not.toContain("fund 530");
  });

  it("reports a track of a guaranteed-yield fund with no reading by its parent fund, whatever its specialization (CAT-53)", () => {
    const head = "FUND_ID,FUND_NAME,FUND_CLASSIFICATION,CONTROLLING_CORPORATION,MANAGING_CORPORATION,REPORT_PERIOD,INCEPTION_DATE,TARGET_POPULATION,SPECIALIZATION,SUB_SPECIALIZATION,AVG_ANNUAL_MANAGEMENT_FEE,AVG_DEPOSIT_FEE,MANAGING_CORPORATION_LEGAL_ID\n";
    const row = (id: number, name: string, classification: string, spec: string) =>
      `"${id}","${name}","${classification}","בקרה","מנהלת","202609","2015-12-31T00:00:00","כלל האוכלוסיה","${spec}","${spec}","0.5","0.1","512065202"\n`;
    // a new equity track whose parent is 119, the fund of the guaranteed tracks 530 to 532, in a study fund's classification; 119 itself is
    // read (CAT-OQ36), and an equity track of another fund is in no family
    const csv =
      head +
      row(119, "מנורה מבטחים יותר מסלול ד'", "תגמולים ואישית לפיצויים", "כללי") +
      row(530, "מנורה מבטחים יותר מסלול א'", "תגמולים ואישית לפיצויים", "מבטיח תשואה") +
      row(99995, "מנורה מבטחים יותר מסלול מניות", "קרנות השתלמות", "מניות") +
      row(99994, "גמל אחרת מניות", "תגמולים ואישית לפיצויים", "מניות");
    const parents = new Map<number, number | null>([[119, null], [530, 119], [99995, 119], [99994, null]]);
    const said = normalise(csv, { ...ctx, parents }).problems.join(" ");
    expect(said).toContain('fund 99995: "מנורה מבטחים יותר מסלול מניות" is a guaranteed-yield track with no reading in TRACK_READINGS');
    for (const id of [119, 530, 99994]) expect(said).not.toContain(`fund ${id}:`);
    // with no parents read every track is its own fund, so only a guaranteed-yield specialization is held
    expect(normalise(csv, ctx).problems.join(" ")).not.toContain("fund 99995");
    expect(unreadTrack(TRACK_READINGS.gemelnet, { fundId: 99995, name: "x", classification: "קרנות השתלמות", specialization: "מניות", parentFund: 120 }, [{ fundId: 529, name: "y", classification: "", specialization: "מבטיח תשואה", parentFund: 120 }])).toContain("guaranteed-yield");
  });

  it("reports a track of a fund the fee regulations name by its number (CAT-53), whatever its specialization, and asks what CAT-53 to CAT-55 and CAT OQ36 (b) settle", () => {
    const head = "FUND_ID,FUND_NAME,FUND_CLASSIFICATION,CONTROLLING_CORPORATION,MANAGING_CORPORATION,REPORT_PERIOD,INCEPTION_DATE,TARGET_POPULATION,SPECIALIZATION,SUB_SPECIALIZATION,AVG_ANNUAL_MANAGEMENT_FEE,AVG_DEPOSIT_FEE,MANAGING_CORPORATION_LEGAL_ID\n";
    const row = (id: number, name: string, spec: string) =>
      `"${id}","${name}","תגמולים ואישית לפיצויים","בקרה","מנהלת","202609","2015-12-31T00:00:00","כלל האוכלוסיה","${spec}","${spec}","0.5","0.1","512065202"\n`;
    // a new equity track under 123 (Excellence Gemula's fund, the parent of 528), with no guaranteed-yield track of that fund in the file
    const csv = head + row(99993, "גמולה מסלול מניות", "מניות") + row(99992, "גמל אחרת מניות", "מניות");
    const parents = new Map<number, number | null>([[99993, 123], [99992, null]]);
    const said = normalise(csv, { ...ctx, parents }).problems.join(" ");
    expect(said).toContain('fund 99993: "גמולה מסלול מניות" is a guaranteed-yield track with no reading in TRACK_READINGS');
    for (const id of ["CAT-53", "CAT-54", "CAT-55", "CAT OQ36 (b)"]) expect(said).toContain(id);
    expect(said).not.toContain("fund 99992");
    expect([...NAMED_GUARANTEED_YIELD_FUNDS].sort((a, b) => a - b)).toEqual([119, 120, 123, 260, 263]);
  });

  it("reads each track's parent fund from Gemel-Net's XML, a fund of its own as null, and a refresh that cannot read them says so", async () => {
    const xml = "<ROWSET><Row><ID>119</ID><SHM_KUPA>א</SHM_KUPA><MISPAR_KUPA_AV>0</MISPAR_KUPA_AV></Row><Row>\n <ID>530</ID>\n <MISPAR_KUPA_AV>119</MISPAR_KUPA_AV>\n</Row></ROWSET>";
    expect(parseParentFunds(xml)).toEqual(new Map([[119, null], [530, 119]]));
    expect(parentFundsUrl("202609", [119, 530])).toBe("https://gemelnet.cma.gov.il/tsuot/ui/tsuotHodXML.aspx?miTkfDivuach=202609&adTkfDivuach=202609&kupot=119,530&Dochot=1&sug=1");
    expect(readsParentFunds("gemelnet")).toBe(true);
    expect(readsParentFunds("pensia-net")).toBe(false);
    const dataDir = mkdtempSync(join(tmpdir(), "cma-parents-"));
    const base = { dataDir, runDate: "2026-10-23", dryRun: true, archive: false, force: false, datasets: [gemel], fetchRaw: async (): Promise<Downloaded> => ({ bytes: fixture, lastModified: null }), log: () => {} };
    const failed = await refreshCma({ ...base, fetchParents: async () => { throw new Error("HTTP 403"); } });
    expect(defined(failed[0], "failed[0] is there").status).toBe("sanity-failed");
    expect(defined(failed[0], "failed[0] is there").reasons.join(" ")).toContain("parent funds not read (HTTP 403)");
    const partial = await refreshCma({ ...base, fetchParents: async () => new Map() });
    expect(defined(partial[0], "partial[0] is there").reasons.join(" ")).toContain("gave no parent fund");
  });

  it("reports a Pension-Net name ending in כללי with no reading, so it is not dropped or kept silently", () => {
    const head = "FUND_ID,FUND_NAME,FUND_CLASSIFICATION,CONTROLLING_CORPORATION,MANAGING_CORPORATION,REPORT_PERIOD,INCEPTION_DATE,AVG_ANNUAL_MANAGEMENT_FEE,AVG_DEPOSIT_FEE,MANAGING_CORPORATION_LEGAL_ID\n";
    const row = (id: number, name: string) => `"${id}","${name}","קרנות חדשות","בקרה","מנהלת","202609","2015-12-31T00:00:00","0.11","1.25","512065202"\n`;
    const r = normalise(head + row(99999, "קרן חדשה פנסיה - כללי") + row(2002, "כלל פנסיה כללי"), { ...ctx, config: pensia });
    expect(r.problems.join(" ")).toContain("fund 99999");
    expect(r.problems.join(" ")).toContain("no reading in TRACK_READINGS");
    // a listed track is left out without a report
    expect(r.problems.join(" ")).not.toContain("fund 2002");
    expect(endsInGeneral("מיטב פנסיה כללית לבני 50 ומטה")).toBe(false);
  });

  it("reports a population it does not know, in place of treating the track as open", () => {
    const csv = decodeWindows1255(fixture).replaceAll("כלל האוכלוסיה", "אוכלוסיה חדשה");
    expect(normalise(csv, ctx).problems.join(" ")).toContain("unknown TARGET_POPULATION");
  });

  it("leaves out a company on the excluded list, in a refresh and in the stored files", () => {
    const table = parseCsv(decodeWindows1255(fixture));
    const col = defined(table[0], "table[0] is there").indexOf("MANAGING_CORPORATION_LEGAL_ID");
    const fundId = defined(good().funds[0], "good().funds[0] is there").fund_id;
    const [excludedId] = EXCLUDED_COMPANIES.keys();
    for (const r of table) if (r[0] === String(fundId)) r[col] = defined(excludedId, "excludedId is there");
    const csv = table.map((r) => r.map((c) => `"${c.replaceAll('"', '""')}"`).join(",")).join("\n");
    const refreshed = defined(normalise(csv, ctx).file, "normalise(csv, ctx).file is there");
    expect(refreshed.funds.map((f) => f.fund_id)).toEqual(good().funds.map((f) => f.fund_id).filter((id) => id !== fundId));

    const cmaDir = fileURLToPath(new URL("../../../data/cma", import.meta.url));
    for (const dataset of ["gemelnet", "pensia-net"] as const) {
      for (const period of listPeriods(cmaDir, dataset)) {
        const left = readCmaFile(cmaDir, dataset, period).funds.filter((f) => EXCLUDED_COMPANIES.has(f.managing_corporation.legal_id.trim()) || closedTrack(f.target_population, defined(f.names.cma[0], "f.names.cma[0] is there"), dataset, f.fund_id));
        expect(left.map((f) => f.fund_id)).toEqual([]);
      }
    }
  });

  it("leaves out a Halacha or Sharia track, by its classification or its name, in a refresh and in the stored files", () => {
    const table = parseCsv(decodeWindows1255(fixture));
    const [head] = table;
    const [nameCol, specCol, subCol] = ["FUND_NAME", "SPECIALIZATION", "SUB_SPECIALIZATION"].map((c) => defined(head, "head is there").indexOf(c));
    const [byClass, byName] = good().funds.map((f) => f.fund_id);
    for (const r of table) {
      if (r[0] === String(byClass)) [r[defined(specCol, "specCol is there")], r[defined(subCol, "subCol is there")]] = ["הלכתי", "הלכה יהודית"];
      if (r[0] === String(byName)) r[defined(nameCol, "nameCol is there")] = "הפניקס פנסיה משלימה- שריעה";
    }
    const csv = table.map((r) => r.map((c) => `"${c.replaceAll('"', '""')}"`).join(",")).join("\n");
    expect(defined(normalise(csv, ctx).file, "normalise(csv, ctx).file is there").funds.map((f) => f.fund_id)).toEqual(good().funds.map((f) => f.fund_id).filter((id) => id !== byClass && id !== byName));

    const cmaDir = fileURLToPath(new URL("../../../data/cma", import.meta.url));
    for (const dataset of ["gemelnet", "pensia-net"] as const) {
      for (const period of listPeriods(cmaDir, dataset)) {
        const left = readCmaFile(cmaDir, dataset, period).funds.filter((f) => isReligiousLaw(...f.names.cma, f.specialization, f.sub_specialization));
        expect(left.map((f) => f.fund_id)).toEqual([]);
      }
    }
  });

  it("keeps every further numeric column as received, for later use", () => {
    const raw = defined(good().funds.find((f) => f.fund_id === 103), "good().funds.find((f) => f.fund_id === 103) is there").raw_fields;
    for (const c of KEPT_COLUMNS.filter((c) => c !== "MONTHLY_DEPOSITS")) expect(raw).toHaveProperty(c);
    expect(raw.SHARPE_RATIO).toBe("1.09");
  });
});

describe("holdings (F-87 inputs)", () => {
  const base = { dataset: "gemelnet" as const, report_period: "2026-09", checked: "2026-10-23", source: good().source };

  it("an empty amount is null with a note, not zero; zero stays zero", () => {
    const h = defined(buildHoldings(base, { raw_fields: { TOTAL_ASSETS: "0", STOCK_MARKET_EXPOSURE: "" } }), "buildHoldings(base, { raw_fields: { TOTAL_ASSETS: \"0\", STOCK_MARKET... is there");
    expect(h.total_assets.value).toBe(0);
    expect(h.stock_market_exposure.value).toBeNull();
    expect(h.stock_market_exposure.notes).toBe("הסיבה לא ידועה.");
  });

  it("says the exposure unit is not in the dictionary, and that the definition is silent on holdings through funds", () => {
    const h = defined(buildHoldings(base, { raw_fields: { TOTAL_ASSETS: "10", STOCK_MARKET_EXPOSURE: "5" } }), "buildHoldings(base, { raw_fields: { TOTAL_ASSETS: \"10\", STOCK_MARKE... is there");
    expect(h.stock_market_exposure.notes).toContain("OQ4");
    expect(h.stock_market_exposure.notes).toContain("דרך קרן");
    expect(buildHoldings(base, { raw_fields: { AVG_DEPOSIT_FEE: "0" } })).toBeUndefined();
    // a file without the currency column has no currency value, and still has the other two
    expect(h.foreign_currency_exposure).toBeUndefined();
    expect(buildHoldings(base, { raw_fields: { TOTAL_ASSETS: "10", STOCK_MARKET_EXPOSURE: "5", FOREIGN_CURRENCY_EXPOSURE: "2" } })!.foreign_currency_exposure!.value).toBe(2);
  });
});

describe("yields (the track browser's past returns, CAT-04, CAT-05)", () => {
  const base = { dataset: "gemelnet" as const, report_period: "2026-09", checked: "2026-10-23", source: good().source };

  it("reads the two average annual yields as sourced percents per year, nominal and before fees", () => {
    const y = defined(buildYields(base, { raw_fields: { AVG_ANNUAL_YIELD_TRAILING_3YRS: "13.16", AVG_ANNUAL_YIELD_TRAILING_5YRS: "8.19" }, inception_date: "1970-01-01" }), "buildYields(base, { raw_fields: { AVG_ANNUAL_YIELD_TRAILING_3YRS: \"... is there");
    expect(y.avg_annual_yield_3y.value).toBe(13.16);
    expect(y.avg_annual_yield_5y.value).toBe(8.19);
    expect(y.avg_annual_yield_3y.unit).toBe("pct_per_year");
    expect(y.avg_annual_yield_3y.state).toBe("sourced");
    expect(y.avg_annual_yield_3y.rule_ids).toEqual(["CAT-04", "CAT-05"]);
    expect(y.avg_annual_yield_3y.source.title).toContain("AVG_ANNUAL_YIELD_TRAILING_3YRS");
    expect(y.avg_annual_yield_5y.source.title).toContain("202609");
    expect(y.avg_annual_yield_3y.notes).toBeUndefined();
    expect([y.avg_annual_yield_3y.effective_from, y.avg_annual_yield_3y.effective_to]).toEqual(["2026-09-01", "2026-09-30"]);
  });

  it("an empty yield is null, and says when the track is younger than the window", () => {
    const y = defined(buildYields(base, { raw_fields: { AVG_ANNUAL_YIELD_TRAILING_3YRS: "", AVG_ANNUAL_YIELD_TRAILING_5YRS: "" }, inception_date: "2022-05-01" }), "buildYields(base, { raw_fields: { AVG_ANNUAL_YIELD_TRAILING_3YRS: \"... is there");
    expect(y.avg_annual_yield_3y.value).toBeNull();
    expect(y.avg_annual_yield_3y.notes).toBe("הסיבה לא ידועה.");
    expect(y.avg_annual_yield_5y.notes).toContain("עברו 5 שנים מלאות");
    // a negative return is a return, kept as reported
    expect(defined(buildYields(base, { raw_fields: { AVG_ANNUAL_YIELD_TRAILING_3YRS: "-1.5" }, inception_date: null }), "buildYields(base, { raw_fields: { AVG_ANNUAL_YIELD_TRAILING_3YRS: \"... is there").avg_annual_yield_3y.value).toBe(-1.5);
  });

  it("a file without the columns has no yields", () => {
    expect(buildYields(base, { raw_fields: { AVG_DEPOSIT_FEE: "0" }, inception_date: null })).toBeUndefined();
  });

  it("youngerThan: opened after the window's first day", () => {
    expect(youngerThan("2023-09-30", "2026-09", 3)).toBe(false);
    expect(youngerThan("2023-10-01", "2026-09", 3)).toBe(true);
    expect(youngerThan(null, "2026-09", 3)).toBe(false);
  });

  it("the stored files carry the yields of every track that reports them", () => {
    const cmaDir = fileURLToPath(new URL("../../../data/cma", import.meta.url));
    const gemel = readCmaFile(cmaDir, "gemelnet", "2026-09");
    const t = defined(gemel.funds.find((x) => x.fund_id === 103), "gemel.funds.find((x) => x.fund_id === 103) is there");
    expect(defined(t.yields, "t.yields is there").avg_annual_yield_3y.value).toBe(13.16);
    expect(defined(t.yields, "t.yields is there").avg_annual_yield_5y.value).toBe(8.19);
  });
});

describe("fees", () => {
  const file = good();
  const f = (id: number) => defined(file.funds.find((x) => x.fund_id === id), "file.funds.find((x) => x.fund_id === id) is there");

  it("derives the calendar year of the average from the report period (CAT-36)", () => {
    expect(feeYear("2026-09")).toBe(2025);
    const v = f(103).fees.avg_annual_management_fee;
    expect([v.effective_from, v.effective_to]).toEqual(["2025-01-01", "2025-12-31"]);
    expect(v.notes).toBeUndefined();
    expect(feeYear("2027-01")).toBe(2026);
  });

  it("an empty fee is null with a reason, not zero, and the file still validates", () => {
    const v = f(15995).fees;
    expect(v.avg_annual_management_fee.value).toBeNull();
    expect(v.avg_annual_management_fee.notes).toContain("הממוצע הוא של שנת 2025.");
    expect(v.avg_deposit_fee.value).toBeNull();
    expect(cmaPeriodFile.safeParse(file).success).toBe(true);
  });

  it("zero stays zero; a negative value is kept as reported with a note", () => {
    const base = { dataset: "gemelnet" as const, report_period: "2026-09", checked: "2026-10-23", source: file.source };
    const zero = buildFees(base, { raw_fields: { AVG_ANNUAL_MANAGEMENT_FEE: "0", AVG_DEPOSIT_FEE: "0.00" }, inception_date: "2000-01-01" });
    expect(zero.avg_annual_management_fee.value).toBe(0);
    expect(zero.avg_deposit_fee.value).toBe(0);
    const neg = buildFees(base, { raw_fields: { AVG_ANNUAL_MANAGEMENT_FEE: "0.5", AVG_DEPOSIT_FEE: "-0.21" }, inception_date: "2000-01-01" });
    expect(neg.avg_deposit_fee.value).toBe(-0.21);
    expect(neg.avg_deposit_fee.notes).toContain("שלילי");
  });

  it("an empty fee of an old track says the reason is unknown; of a track whose start date is after the fee's year, says so", () => {
    const base = { dataset: "gemelnet" as const, report_period: "2026-09", checked: "2026-10-23", source: file.source };
    const raw = { AVG_ANNUAL_MANAGEMENT_FEE: "", AVG_DEPOSIT_FEE: "" };
    expect(buildFees(base, { raw_fields: raw, inception_date: "2010-01-01" }).avg_annual_management_fee.notes).toBe("הסיבה לא ידועה.");
    expect(buildFees(base, { raw_fields: raw, inception_date: "2026-03-01" }).avg_annual_management_fee.notes).toContain("01.03.2026, אחרי סוף השנה.");
  });

  it("an empty deposit fee of a balance-only type (study fund, central, other-purpose, IRA) gives PF-06 as the reason", () => {
    const base = { dataset: "gemelnet" as const, report_period: "2026-09", checked: "2026-10-23", source: file.source };
    const raw = { AVG_ANNUAL_MANAGEMENT_FEE: "0.5", AVG_DEPOSIT_FEE: "" };
    const of = (fund_classification: string, name: string) =>
      buildFees(base, { raw_fields: raw, inception_date: "2010-01-01", fund_classification, names: { cma: [name] } }).avg_deposit_fee;
    for (const v of [of("קרנות השתלמות", "קרן"), of("מרכזית לפיצויים", "קופה"), of("מטרה אחרת", "קופה"), of("תגמולים ואישית לפיצויים", "גמל בניהול אישי IRA")]) {
      expect(v.value).toBeNull();
      expect(v.rule_ids).toContain("PF-06");
      expect(v.notes).toMatch(/^אין דמי ניהול מהפקדה/);
      expect(v.notes).not.toContain("לא דווח");
    }
    // a tagmulim fund may charge a deposit fee: an empty one stays unknown, and "אישית לפיצויים" is not an IRA
    const tagmulim = of("תגמולים ואישית לפיצויים", "קופת גמל אישית לפיצויים");
    expect(tagmulim.rule_ids).not.toContain("PF-06");
    expect(tagmulim.notes).toContain("הסיבה לא ידועה");
    // the balance fee of a study fund is not touched
    expect(buildFees(base, { raw_fields: { AVG_ANNUAL_MANAGEMENT_FEE: "", AVG_DEPOSIT_FEE: "" }, inception_date: "2010-01-01", fund_classification: "קרנות השתלמות" }).avg_annual_management_fee.rule_ids).not.toContain("PF-06");
  });

  it("the stored gemelnet file marks exactly the 15 IRA funds of IRA-03 by name", () => {
    const stored = readCmaFile(fileURLToPath(new URL("../../../data/cma", import.meta.url)), "gemelnet", "2026-09");
    const ira = stored.funds.filter((f) => f.fund_classification !== "קרנות השתלמות" && f.fund_classification !== "מרכזית לפיצויים" && f.fund_classification !== "מטרה אחרת" && balanceFeeOnly(f));
    const iraStudy = stored.funds.filter((f) => f.fund_classification === "קרנות השתלמות" && /בניהול אישי|\bIRA\b/i.test(f.names.cma.join(" ")));
    expect(ira.length + iraStudy.length).toBe(15);
  });

  it("pension fees carry CAT-39, the rule that the pair is the whole fund's", () => {
    const csv =
      'FUND_ID,FUND_NAME,FUND_CLASSIFICATION,CONTROLLING_CORPORATION,MANAGING_CORPORATION,REPORT_PERIOD,INCEPTION_DATE,AVG_ANNUAL_MANAGEMENT_FEE,AVG_DEPOSIT_FEE,MANAGING_CORPORATION_LEGAL_ID\n' +
      '"1589","קרן","קרנות חדשות","בקרה","מנהלת","202609","2015-12-31T00:00:00","0.11","1.25","512065202"\n';
    const p = normalise(csv, { ...ctx, config: pensia }).file!.funds[0]!.fees;
    expect(p.avg_deposit_fee.rule_ids).toContain("CAT-39");
    expect(p.avg_deposit_fee.rule_ids).toEqual(["CAT-35", "CAT-36", "CAT-37", "CAT-39"]);
    expect(p.avg_deposit_fee.source.title).toContain("פנסיה נט");
  });

  it("renormaliseFees rebuilds fees from raw_fields and touches nothing else", () => {
    const stripped = clone(file);
    for (const x of stripped.funds) {
      (x as { fees: unknown }).fees = null;
      delete x.holdings;
    }
    expect(renormaliseFees(stripped)).toEqual(file);
  });
});

describe("where each value comes from, and why an empty one is empty", () => {
  const file = good();
  const values = file.funds.flatMap((f) => [...Object.values(f.fees), ...Object.values(f.holdings ?? {}), ...Object.values(f.yields ?? {})]);
  const base = { dataset: "gemelnet" as const, report_period: "2026-09", checked: "2026-10-23", source: file.source };

  it("names the regulator in Hebrew, opens the dataset's page, and keeps the CSV it read as fetched_from", () => {
    expect(values.length).toBeGreaterThan(0);
    for (const v of values) {
      expect(v.source.publisher_he).toBe("רשות שוק ההון, ביטוח וחיסכון");
      expect(v.source.url).toBe("https://data.gov.il/he/datasets/cma/gemelnet");
      expect(v.source.fetched_from).toBe("https://data.gov.il/dataset/5265b154-c2e2-4f3d-a22e-fba593240d9a/resource/a30dcbea-a1d2-482c-ae29-8f781f5025fb/download/file.csv");
    }
    expect(file.source).toEqual(expect.objectContaining({ publisher_he: "רשות שוק ההון, ביטוח וחיסכון", fetched_from: values[0]?.source.fetched_from }));
    // a Pension-Net value points at its own CSV
    const p = buildFees({ ...base, dataset: "pensia-net" }, { raw_fields: { AVG_ANNUAL_MANAGEMENT_FEE: "0.1", AVG_DEPOSIT_FEE: "1" }, inception_date: null }).avg_deposit_fee;
    expect(p.source.fetched_from).toContain("6d47d6b5-cb08-488b-b333-f1e717b1e1bd");
  });

  it("says why every empty value is empty, and nothing on a number", () => {
    for (const v of values) expect(v.empty_because === undefined).toBe(v.value !== null);
    const raw = { AVG_ANNUAL_MANAGEMENT_FEE: "", AVG_DEPOSIT_FEE: "" };
    expect(buildFees(base, { raw_fields: raw, inception_date: "2010-01-01" }).avg_annual_management_fee.empty_because).toBe("unknown");
    expect(buildFees(base, { raw_fields: raw, inception_date: "2025-03-01" }).avg_annual_management_fee.empty_because).toBe("too-young");
    const study = buildFees(base, { raw_fields: { AVG_ANNUAL_MANAGEMENT_FEE: "0.5", AVG_DEPOSIT_FEE: "" }, inception_date: "2010-01-01", fund_classification: "קרנות השתלמות" }).avg_deposit_fee;
    expect([study.empty_because, study.rule_ids]).toEqual(["none-by-rule", ["PF-06"]]);
    expect(buildHoldings(base, { raw_fields: { TOTAL_ASSETS: "", STOCK_MARKET_EXPOSURE: "1" } })?.total_assets.empty_because).toBe("unknown");
    const y = buildYields(base, { raw_fields: { AVG_ANNUAL_YIELD_TRAILING_3YRS: "", AVG_ANNUAL_YIELD_TRAILING_5YRS: "" }, inception_date: "2022-05-01" });
    expect([y?.avg_annual_yield_3y.empty_because, y?.avg_annual_yield_5y.empty_because]).toEqual(["unknown", "too-young"]);
  });

  it("renormaliseFees gives a stored file written before these fields its publisher and the CSV it read", () => {
    const old = clone(file);
    delete old.source.publisher_he;
    delete old.source.fetched_from;
    for (const x of old.funds) for (const v of Object.values(x.fees)) {
      delete v.source.publisher_he;
      delete v.source.fetched_from;
      delete v.empty_because;
    }
    expect(renormaliseFees(old)).toEqual(file);
  });
});

describe("sanity checks", () => {
  const header = defined(decodeWindows1255(fixture).split("\r\n")[0], "split gives a first piece");
  const text = decodeWindows1255(fixture);

  it("reports a missing required column and writes no file", () => {
    const r = normalise(text.replace("AVG_DEPOSIT_FEE", "AVG_DEPOSIT_FEES"), ctx);
    expect(r.file).toBeNull();
    expect(r.problems[0]).toMatch(/required column.*AVG_DEPOSIT_FEE/);
    expect(header).toContain("AVG_DEPOSIT_FEE");
  });

  it("reports replacement characters in a text field", () => {
    const r = normalise(text.replaceAll("מדרגות", "מד\uFFFDגות"), ctx);
    expect(r.problems.join()).toMatch(/failed to decode.*SPECIALIZATION/);
  });

  it("flags a row count under 80% of the previous period", () => {
    const prev = clone(good());
    for (let i = 0; i < 20; i++) prev.funds.push({ ...defined(prev.funds[0], "prev.funds[0] is there"), fund_id: 1000 + i });
    const reasons = sanityCheck(good(), prev);
    expect(reasons.join()).toMatch(/row count 5 is below 80%/);
  });

  it("flags more than 20% of fund ids disappearing even if the count is fine", () => {
    const prev = clone(good());
    const next = clone(good());
    next.funds = next.funds.slice(0, 3).concat(prev.funds.slice(0, 0));
    // 2 of 5 ids gone (40%), 3 rows left (60%): both checks fire
    const reasons = sanityCheck(next, prev);
    expect(reasons.some((r) => /disappeared/.test(r))).toBe(true);
    // swap two ids for new ones: count stays 5, 40% of ids vanish
    const swapped = clone(good());
    defined(swapped.funds[0], "swapped.funds[0] is there").fund_id = 9001;
    defined(swapped.funds[1], "swapped.funds[1] is there").fund_id = 9002;
    const r2 = sanityCheck(swapped, prev);
    expect(r2).toHaveLength(1);
    expect(r2[0]).toMatch(/2 of 5 fund ids \(40%\) disappeared/);
  });

  it("allows up to 20% to disappear, and a period that goes backwards fails", () => {
    const prev = clone(good());
    const next = clone(good());
    next.funds = next.funds.slice(0, 4);
    expect(sanityCheck(next, prev)).toEqual([]);
    const older = clone(good());
    older.report_period = "2026-08";
    expect(sanityCheck(older, prev)[0]).toMatch(/older than the stored/);
  });

  it("passes with no previous file", () => {
    expect(sanityCheck(good(), null)).toEqual([]);
  });
});

describe("diff", () => {
  it("is empty for identical data even when checked and the raw hash differ", () => {
    const next = clone(good());
    next.checked = "2026-11-01";
    next.raw.sha256 = "b".repeat(64);
    expect(diffFiles(good(), next).isEmpty).toBe(true);
  });

  it("finds added, removed and changed funds and a new period", () => {
    const next = clone(good());
    next.report_period = "2026-10";
    next.funds = next.funds.filter((f) => f.fund_id !== 117);
    next.funds.push({ ...defined(clone(good()).funds[0], "clone(good()).funds[0] is there"), fund_id: 20000 });
    defined(next.funds.find((f) => f.fund_id === 103), "next.funds.find((f) => f.fund_id === 103) is there").raw_fields.AVG_ANNUAL_MANAGEMENT_FEE = "0.60";
    const d = diffFiles(good(), next);
    expect(d.periodChanged).toBe(true);
    expect(d.added).toEqual([20000]);
    expect(d.removed).toEqual([117]);
    expect(d.changed).toEqual([{ fund_id: 103, fields: ["raw_fields.AVG_ANNUAL_MANAGEMENT_FEE"] }]);
  });

  it("a file written before the amount columns were kept differs from one with them, so the refresh writes it", () => {
    const old = clone(good());
    for (const f of old.funds) {
      f.raw_fields = { AVG_ANNUAL_MANAGEMENT_FEE: defined(f.raw_fields.AVG_ANNUAL_MANAGEMENT_FEE, "f.raw_fields.AVG_ANNUAL_MANAGEMENT_FEE is there"), AVG_DEPOSIT_FEE: defined(f.raw_fields.AVG_DEPOSIT_FEE, "f.raw_fields.AVG_DEPOSIT_FEE is there") };
      delete f.holdings;
    }
    const d = diffFiles(old, good());
    expect(d.isEmpty).toBe(false);
    expect(defined(d.changed[0], "d.changed[0] is there").fields).toContain("raw_fields.STOCK_MARKET_EXPOSURE");
  });
});

describe("archive naming", () => {
  it("asset name replaces slashes, tag is by report period", () => {
    expect(assetName("cma/gemelnet/2026-10-23.csv.gz")).toBe("cma--gemelnet--2026-10-23.csv.gz");
    expect(releaseTag("2026-09")).toBe("raw-cma-2026-09");
  });
  it("gzip round-trips and is deterministic", () => {
    expect(gunzipSync(gzipRaw(fixture)).equals(fixture)).toBe(true);
    expect(gzipRaw(fixture).equals(gzipRaw(fixture))).toBe(true);
    expect(sha256Hex(fixture)).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("refreshCma end to end with an injected download", () => {
  function setup(csvFor: (c: typeof gemel) => Uint8Array) {
    const dataDir = mkdtempSync(join(tmpdir(), "cma-refresh-"));
    mkdirSync(join(dataDir, "cma"));
    const uploads: { tag: string; assetName: string }[] = [];
    const run = (over: Partial<Parameters<typeof refreshCma>[0]> = {}) =>
      refreshCma({
        dataDir,
        runDate: "2026-10-23",
        dryRun: false,
        archive: true,
        force: false,
        datasets: [gemel],
        fetchRaw: async (c): Promise<Downloaded> => ({ bytes: csvFor(c), lastModified: "2026-10-23T04:00:20Z" }),
        // every track its own fund, as Gemel-Net's XML gives the fixture's tracks
        fetchParents: async (_period, ids) => new Map(ids.map((id) => [id, null])),
        archiveRaw: ({ tag, assetName }) => (uploads.push({ tag, assetName }), "uploaded"),
        log: () => {},
        ...over,
      });
    return { dataDir, run, uploads };
  }

  it("dry run writes nothing; the real run writes the file and archives; a repeat changes nothing", async () => {
    const { dataDir, run, uploads } = setup(() => fixture);
    const dry = await run({ dryRun: true });
    expect(defined(dry[0], "dry[0] is there").status).toBe("new-period");
    expect(readdirSync(join(dataDir, "cma"))).toEqual([]);

    const first = await run();
    expect(first[0]).toMatchObject({ status: "new-period", written: true });
    expect(readdirSync(join(dataDir, "cma"))).toEqual(["gemelnet@2026-09.json"]);
    const written = JSON.parse(readFileSync(join(dataDir, "cma", "gemelnet@2026-09.json"), "utf8"));
    expect(cmaPeriodFile.safeParse(written).success).toBe(true);
    expect(written.raw.sha256).toBe(sha256Hex(fixture));
    expect(uploads).toEqual([{ tag: "raw-cma-2026-09", assetName: "cma--gemelnet--2026-10-23.csv.gz" }]);

    const again = await run({ runDate: "2026-10-24" });
    expect(again[0]).toMatchObject({ status: "unchanged", written: false });
    expect(uploads).toHaveLength(1);
  });

  it("--no-archive skips the upload but records the key and hash", async () => {
    const { dataDir, run, uploads } = setup(() => fixture);
    await run({ archive: false });
    expect(uploads).toEqual([]);
    const written = JSON.parse(readFileSync(join(dataDir, "cma", "gemelnet@2026-09.json"), "utf8"));
    expect(written.raw.archive_key).toBe("cma/gemelnet/2026-10-23.csv.gz");
  });

  it("same period with a changed fee rewrites the file", async () => {
    let bytes: Uint8Array = fixture;
    const { dataDir, run } = setup(() => bytes);
    await run();
    // Patch the ASCII fee of the 202609 row in the original cp1255 bytes.
    const patched = Buffer.from(fixture);
    const at = patched.indexOf(Buffer.from('"0.53","0.05"'), patched.indexOf(Buffer.from('"202609"')));
    expect(at).toBeGreaterThan(0);
    patched.write('"0.54","0.05"', at, "latin1");
    bytes = patched;
    const r = await run({ runDate: "2026-10-25" });
    expect(r[0]).toMatchObject({ status: "updated", written: true });
    expect(JSON.parse(readFileSync(join(dataDir, "cma", "gemelnet@2026-09.json"), "utf8")).checked).toBe("2026-10-25");
  });

  it("sanity failure writes nothing, unless --force; the schema must still pass", async () => {
    let bytes: Uint8Array = fixture;
    const { dataDir, run } = setup(() => bytes);
    await run();
    const before = readFileSync(join(dataDir, "cma", "gemelnet@2026-09.json"), "utf8");
    // a download with only two of the five funds of the period: 3 ids gone (60%)
    const lines = decodeWindows1255(fixture).split("\r\n");
    const header = defined(lines[0], "lines[0] is there");
    const small = [header, ...lines.slice(1).filter((l) => l.startsWith('"103"') && l.includes('"202609"'))].join("\r\n") + "\r\n";
    bytes = new TextEncoder().encode(small);
    const r = await run({ runDate: "2026-10-26" });
    expect(defined(r[0], "r[0] is there").status).toBe("sanity-failed");
    expect(defined(r[0], "r[0] is there").reasons.join()).toMatch(/row count|disappeared/);
    expect(readFileSync(join(dataDir, "cma", "gemelnet@2026-09.json"), "utf8")).toBe(before);
    expect(existsSync(join(dataDir, "cma", "gemelnet@2026-10.json"))).toBe(false);

    const forced = await run({ runDate: "2026-10-26", force: true });
    expect(forced[0]).toMatchObject({ status: "updated", written: true });
    expect(defined(forced[0], "forced[0] is there").reasons.length).toBeGreaterThan(0);
  });

  it("a missing column is a sanity failure even with --force", async () => {
    const bad = new TextEncoder().encode(decodeWindows1255(fixture).replace("REPORT_PERIOD", "REPORT_PER"));
    const { run } = setup(() => bad);
    const r = await run({ force: true });
    expect(defined(r[0], "r[0] is there").status).toBe("sanity-failed");
    expect(defined(r[0], "r[0] is there").written).toBe(false);
  });
});
