// CMA adapter: gemelnet and pensia-net monthly datasets (data.gov.il).
// docs/architecture.md section 3.3: fetch -> archive -> normalise -> validate -> diff -> write.
// The pure functions (parseCsv, decodeWindows1255, normalise, sanityCheck, diffFiles)
// do no I/O; fetch, archive and write are at the bottom.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { cmaPeriodFile, isReligiousLaw, type CmaPeriodFile, type EmptyBecause, type FundOutsideCircular, defined } from "@finance-tool/schema";

export type CmaDataset = CmaPeriodFile["dataset"];
export type CmaFund = CmaPeriodFile["funds"][number];

export interface DatasetConfig {
  readonly dataset: CmaDataset;
  /** Hebrew title prefix used in source.title, as the hand-made snapshots wrote it. */
  readonly heTitle: string;
  readonly datasetUuid: string;
  readonly resourceId: string;
}

export const DATASETS: readonly DatasetConfig[] = [
  {
    dataset: "gemelnet",
    heTitle: "גמל נט",
    datasetUuid: "5265b154-c2e2-4f3d-a22e-fba593240d9a",
    resourceId: "a30dcbea-a1d2-482c-ae29-8f781f5025fb",
  },
  {
    dataset: "pensia-net",
    heTitle: "פנסיה נט",
    datasetUuid: "3a1ca8fa-738b-4890-b52f-e8f7ce1e6145",
    resourceId: "6d47d6b5-cb08-488b-b333-f1e717b1e1bd",
  },
];

/**
 * The dataset page. data.gov.il's new portal addresses a dataset as /he/datasets/<organization>/<name>; the old
 * /dataset/<name> now ends on a "page not found" (found). Both datasets belong to the CMA (the `organization.name`
 * of the portal's package_show answer).
 */
export const datasetPageUrl = (c: DatasetConfig): string => `https://data.gov.il/he/datasets/cma/${c.dataset}`;

/** The configuration of `dataset`; a dataset outside DATASETS is a broken invariant, since CmaDataset names only those. */
function datasetConfig(dataset: CmaDataset): DatasetConfig {
  const config = DATASETS.find((d) => d.dataset === dataset);
  if (!config) throw new Error(`cma: no configuration for the dataset ${dataset}`);
  return config;
}

export const downloadUrl = (c: DatasetConfig): string =>
  `https://data.gov.il/dataset/${c.datasetUuid}/resource/${c.resourceId}/download/file.csv`;

/**
 * The body that publishes both datasets, as data.gov.il's package_show names their organization (`cma`). data.gov.il is a portal that
 * serves many publishers, so its host names none of them.
 */
export const PUBLISHER_HE = "רשות שוק ההון, ביטוח וחיסכון";

/**
 * The source of one value of a period file: the dataset's page and publisher as the file names them, the regulator's Hebrew name, and the
 * CSV the refresh read as `fetched_from` (the page is where a reader sees the same figures; the CSV is the machine address).
 */
const valueSource = (file: Pick<CmaPeriodFile, "dataset" | "source">, title: string): CmaFund["fees"]["avg_deposit_fee"]["source"] => ({
  url: file.source.url,
  title,
  publisher: file.source.publisher,
  publisher_he: PUBLISHER_HE,
  strength: "primary",
  fetched_from: downloadUrl(datasetConfig(file.dataset)),
});

export const USER_AGENT =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

// Pipeline configuration (not site parameters): the sanity thresholds.
export const SANITY = { minRowRatio: 0.8, maxDisappearedFundRatio: 0.2 } as const;


/**
 * What the readings make of a track's joining, with what each rests on:
 * - `closed`: the investment-tracks circular closes a general track to members who were not in it on its start date (s.3(ד)), by the
 *   rules named. `closedTrack` leaves it out of the data.
 * - `outside`: the circular does not close the general track, its fund being of a kind s.2 leaves out, by the rules named. Kept, with
 *   the fund's kind and the rules on it (`outside_circular`, `outsideCircular`).
 * - `unsettled`: the general track may be in such a fund, and the open question named (as the rule base writes it, "CAT-OQ36") holds
 *   whether it is. Kept until it is read, with the question on it (`joining_open`, `joiningOpen`), which the site shows beside it, and
 *   the kind it may be with the same question (`outside_circular`).
 * - `company-closed`: the track's managing company's own terms (its bylaws or its own pages) close it to new members, by the rules named,
 *   whatever the circular makes of it. A closure of another kind than the circular's, and of any track, a guaranteed-yield track as
 *   well as a general one: the data keeps the track with the reading on it (`closed_to_joiners`, `closedToJoiners`), and the site leaves
 *   it out (D51).
 */
export type TrackReading =
  | { readonly name: string; readonly reading: "closed"; readonly rules: readonly string[] }
  | { readonly name: string; readonly reading: "outside"; readonly fund: FundOutsideCircular; readonly rules: readonly string[] }
  | { readonly name: string; readonly reading: "unsettled"; readonly mayBe: FundOutsideCircular; readonly openQuestion: string }
  | { readonly name: string; readonly reading: "company-closed"; readonly rules: readonly string[] };

/** What a refresh knows of a regulator row to say which family it is in: its columns, and the fund it belongs to. */
export interface TrackRow {
  readonly fundId: number;
  readonly name: string;
  readonly classification: string;
  readonly specialization: string;
  /**
   * The track's parent fund as Gemel-Net's monthly XML gives it (`MISPAR_KUPA_AV`, `fetchParentFunds`): null for a track that is its own
   * fund (the XML's 0), and where the refresh read no parents.
   */
  readonly parentFund: number | null;
}

/** The fund a track belongs to: its parent fund, or the track itself where it is its own fund. */
export const fundOf = (row: TrackRow): number => row.parentFund ?? row.fundId;

/**
 * A family of tracks every member of which needs a reading before a refresh keeps or drops it: the rows it holds, and what a reading of a
 * member must settle. The general tracks (CAT-19 may close them) and the tracks of the guaranteed-yield funds (their companies close the
 * guaranteed ones, CAT-55, and a general one may be outside the circular with its fund, CAT-53) are the two.
 */
export interface TrackFamily {
  readonly id: "general" | "guaranteed-yield";
  /** Whether the family holds `row`, every row of the file beside it. */
  readonly holds: (row: TrackRow, rows: readonly TrackRow[]) => boolean;
  /** What the refresh asks of a member with no reading. */
  readonly ask: string;
  /** The family is known by parent fund, so a refresh reads each track's parent (`fetchParentFunds`) before it checks the family. */
  readonly byParentFund?: boolean;
}

/** A dataset's track readings: the families whose every track needs a reading, and the reading of each track read, by fund id. */
export interface TrackReadings {
  readonly families: readonly TrackFamily[];
  readonly readings: ReadonlyMap<number, TrackReading>;
}

/** What a refresh reports of a track of a family that has no reading, or null where it has one or is in no such family. */
export function unreadTrack(readings: TrackReadings, row: TrackRow, rows: readonly TrackRow[] = [row]): string | null {
  if (readings.readings.has(row.fundId)) return null;
  const family = readings.families.find((f) => f.holds(row, rows));
  return family ? `fund ${row.fundId}: "${row.name}" is a ${family.id} track with no reading in TRACK_READINGS; ${family.ask}` : null;
}

/** What a refresh reports of every track of the file that a family holds and no reading covers (`unreadTrack`). */
export const unreadTracks = (readings: TrackReadings, rows: readonly TrackRow[]): readonly string[] =>
  rows.flatMap((row) => {
    const said = unreadTrack(readings, row, rows);
    return said !== null && said !== "" ? [said] : [];
  });

/** Whether a dataset's families need each track's parent fund (`TrackFamily.byParentFund`). */
export const readsParentFunds = (dataset: CmaDataset): boolean => TRACK_READINGS[dataset].families.some((f) => f.byParentFund === true);

/** Gemel-Net's monthly XML for the tracks `ids` in the report period `period` (YYYYMM): it gives each track's parent fund. */
export const parentFundsUrl = (period: string, ids: readonly number[]): string =>
  `https://gemelnet.cma.gov.il/tsuot/ui/tsuotHodXML.aspx?miTkfDivuach=${period}&adTkfDivuach=${period}&kupot=${ids.join(",")}&Dochot=1&sug=1`;

/** Each track's parent fund in a Gemel-Net monthly XML (`<ID>`, `<MISPAR_KUPA_AV>`): null for a track that is its own fund (0). */
export function parseParentFunds(xml: string): ReadonlyMap<number, number | null> {
  const parents = new Map<number, number | null>();
  for (const [, row] of xml.matchAll(/<Row>([\s\S]*?)<\/Row>/g)) {
    const id = /<ID>\s*(\d+)\s*<\/ID>/.exec(defined(row, "row is there"))?.[1];
    const parent = /<MISPAR_KUPA_AV>\s*(\d+)\s*<\/MISPAR_KUPA_AV>/.exec(defined(row, "row is there"))?.[1];
    if (id === undefined || parent === undefined) continue;
    parents.set(Number(id), Number(parent) === 0 ? null : Number(parent));
  }
  return parents;
}

/** Tracks a request to Gemel-Net's XML names at a time: the library read the month's 764 in 13 parts. */
const PARENT_FUNDS_CHUNK = 60;

/** Reads the parent fund of each of the tracks `ids` in `period` from Gemel-Net's monthly XML; a track the XML does not return is absent. */
export async function fetchParentFunds(period: string, ids: readonly number[]): Promise<ReadonlyMap<number, number | null>> {
  const parents = new Map<number, number | null>();
  for (let i = 0; i < ids.length; i += PARENT_FUNDS_CHUNK) {
    const res = await fetch(parentFundsUrl(period, ids.slice(i, i + PARENT_FUNDS_CHUNK)), { headers: { "User-Agent": USER_AGENT, Accept: "text/xml,*/*" }, redirect: "follow" });
    if (!res.ok) throw new Error(`gemelnet parent funds: HTTP ${res.status}`);
    for (const [id, parent] of parseParentFunds(await res.text())) parents.set(id, parent);
  }
  return parents;
}

const closed = (name: string, rules: readonly string[]): TrackReading => ({ name, reading: "closed", rules });
const outside = (name: string, fund: FundOutsideCircular, rules: readonly string[]): TrackReading => ({ name, reading: "outside", fund, rules });
const unsettled = (name: string, mayBe: FundOutsideCircular, openQuestion: string): TrackReading => ({ name, reading: "unsettled", mayBe, openQuestion });
const companyClosed = (name: string, rules: readonly string[]): TrackReading => ({ name, reading: "company-closed", rules });

/** CAT-19: the circular closes a general track (s.3(ד)), and its s.2 list of the funds it leaves out. */
const CIRCULAR = ["CAT-19"] as const;
/**
 * CAT-OQ36 (b): whether the circular's exclusion of a guaranteed-yield fund the fee regulations name takes the fund whole, its general
 * track included (CAT-53 reads it so; Menora's pages read it track by track).
 */
const WHOLE_FUND = "CAT-OQ36";
/** CAT-55: each company's own text closes every one of the nine guaranteed-yield tracks in the CMA's data to new members. */
const GUARANTEED_TRACK_CLOSED = ["CAT-55"] as const;
/** CAT-54: Meitav's own page lists its general track 923 among the tracks not open to joining. */
const MEITAV_GENERAL_CLOSED = ["CAT-54"] as const;

/** Gemel-Net's classification for a provident fund for annuity, which has none of its own (PEN). */
export const GEMEL_ANNUITY_CLASSIFICATION = "תגמולים ואישית לפיצויים";

/** A Pension-Net name whose last word is "כללי" ("פנסיה כללית", the general fund itself, is not). */
export const endsInGeneral = (name: string): boolean => /(?:^|[\s-])כללי\s*$/.test(name);

/** Gemel-Net's specialization for a guaranteed-yield track ("מבטיח תשואה"). */
export const GUARANTEED_YIELD_SPECIALIZATION = "מבטיח תשואה";

/** A guaranteed-yield track: Gemel-Net's specialization "מבטיח תשואה". */
const isGuaranteedYield = (row: TrackRow): boolean => row.specialization.trim() === GUARANTEED_YIELD_SPECIALIZATION;

/**
 * The guaranteed-yield funds the management-fee regulations name, by their Gemel-Net fund number (CAT-53): "מנורה מבטחים יתר" 119,
 * "אקסלנס גמולה" 123, "מנורה מבטחים אמיר" 260 and "בר קרן גמולים" 263; and 120 for "ישיר ביטחון", which CAT-53's evidence points to and no
 * official text read names (CAT OQ36 (a)).
 */
export const NAMED_GUARANTEED_YIELD_FUNDS: ReadonlySet<number> = new Set([119, 120, 123, 260, 263]);

/**
 * A track of a guaranteed-yield fund: a guaranteed-yield track; any track whose fund (its parent fund, or itself) is one the regulations name
 * (`NAMED_GUARANTEED_YIELD_FUNDS`, CAT-53); or any track of the fund a guaranteed-yield track belongs to by its parent fund (119 is the
 * parent of 530 to 532, 120 of 529 and 923). Where the refresh read no parents, each track is its own fund.
 */
const inGuaranteedYieldFund = (row: TrackRow, rows: readonly TrackRow[]): boolean =>
  isGuaranteedYield(row) || NAMED_GUARANTEED_YIELD_FUNDS.has(fundOf(row)) || rows.some((other) => isGuaranteedYield(other) && fundOf(other) === fundOf(row));

const ASK_CIRCULAR = "say whether CAT-19 closes it to joiners";
const ASK_COMPANY =
  "say whether its company's own terms close it to new members (CAT-55 for the nine guaranteed-yield tracks, CAT-54 for the funds' general tracks), and whether the regulations' exclusion of its fund (CAT-53) takes the fund whole, the question CAT OQ36 (b) holds open";

/**
 * The track readings of each dataset, each read in the regulator's 202609 file. Every track of a family has one (`TrackFamily`):
 * - the general tracks. Pension-Net has no specialization column, so a name ending in "כללי" marks a candidate; that is not enough by
 *   itself, since an age or specialised track can carry the word, and each listed one was checked to be a general track in the circular's
 *   sense. In Gemel-Net the circular's general tracks are those of provident funds for annuity: classification "תגמולים ואישית לפיצויים",
 *   specialization "כללי"; the study funds and the provident funds for investing it does not cover.
 * - the tracks of Gemel-Net's guaranteed-yield funds: the guaranteed-yield tracks, specialization "מבטיח תשואה", which their companies
 *   close (CAT-55); every track of a fund the regulations name (CAT-53, by fund number); and every other track of a fund a guaranteed-yield
 *   track belongs to by its parent fund, in any classification.
 * A refresh reports a track of a family with no reading (`unreadTracks`), so none is dropped or kept without one. `closedTrack` leaves out
 * the circular's closed ones; an unsettled one stays until it is read; a company-closed one stays in the data with its reading
 * (`closedToJoiners`).
 */
export const TRACK_READINGS: Readonly<Record<CmaDataset, TrackReadings>> = {
  "pensia-net": {
    families: [{ id: "general", holds: (r) => endsInGeneral(r.name), ask: ASK_CIRCULAR }],
    readings: new Map([
      [2002, closed("כלל פנסיה כללי", CIRCULAR)],
      [2009, closed("מנורה מבטחים פנסיה - כללי", CIRCULAR)],
      [2102, closed("מגדל מקפת אישית כללי", CIRCULAR)],
      [2145, closed("מגדל מקפת משלימה כללי", CIRCULAR)],
      [2164, closed("הראל פנסיה כללית - כללי", CIRCULAR)],
      [2172, closed("הראל פנסיה - גילעד כללי", CIRCULAR)],
      [2176, closed("כלל פנסיה משלימה - כללי", CIRCULAR)],
      [2177, closed("הראל פנסיה - מנוף כללי", CIRCULAR)],
    ]),
  },
  gemelnet: {
    families: [
      { id: "general", holds: (r) => r.classification.trim() === GEMEL_ANNUITY_CLASSIFICATION && r.specialization.trim() === "כללי", ask: ASK_CIRCULAR },
      { id: "guaranteed-yield", holds: inGuaranteedYieldFund, ask: ASK_COMPANY, byParentFund: true },
    ],
    readings: new Map([
      // the general track of a guaranteed-yield fund the fee regulations name: Gemel-Net puts 119 in the fund of 530 to 532 ("מנורה
      // מבטחים יתר"), 260 in that of 533 and 536 ("מנורה מבטחים אמיר") and 263 in that of 539 ("בר קרן גמולים"); their companies keep
      // them open (CAT-54)
      [119, unsettled("מנורה מבטחים יותר מסלול ד'", "guaranteed-yield", WHOLE_FUND)],
      [260, unsettled("מנורה מבטחים אמיר כללי", "guaranteed-yield", WHOLE_FUND)],
      [263, unsettled("בר קרן גמולים קופת גמל לתגמולים ופיצויים בניהול כלל גמל בע\"מ", "guaranteed-yield", WHOLE_FUND)],
      // in Meitav's fund 120 beside 529, closed on Meitav's own page whichever fund it is
      [923, companyClosed("מיטב בטחון", MEITAV_GENERAL_CLOSED)],
      // the nine guaranteed-yield tracks (Gemel-Net's status "מבטיחת תשואה", specialization "מבטיח תשואה")
      [120, companyClosed("מיטב ביטחון מבטיח תשואה 4.5%", GUARANTEED_TRACK_CLOSED)],
      [528, companyClosed("הפניקס גמולה מבטיחת תשואה", GUARANTEED_TRACK_CLOSED)],
      [529, companyClosed("מיטב ביטחון מבטיח תשואה 5.5%", GUARANTEED_TRACK_CLOSED)],
      [530, companyClosed("מנורה מבטחים יותר מסלול א'", GUARANTEED_TRACK_CLOSED)],
      [531, companyClosed("מנורה מבטחים יותר מסלול ב'", GUARANTEED_TRACK_CLOSED)],
      [532, companyClosed("מנורה מבטחים יותר מסלול ג'", GUARANTEED_TRACK_CLOSED)],
      [533, companyClosed("מנורה מבטחים אמיר מדד ידוע", GUARANTEED_TRACK_CLOSED)],
      [536, companyClosed("מנורה מבטחים אמיר מדד בגין", GUARANTEED_TRACK_CLOSED)],
      [539, companyClosed("בר קרן גמולים א' - מבטיח תשואה בשיעור 5.5 אחוז לשנה", GUARANTEED_TRACK_CLOSED)],
      // named by the circular's definition; its company is also one EXCLUDED_COMPANIES leaves out (520005497)
      [229, outside("קופת התגמולים של עובדי בנק לאומי", "leumi-employees", CIRCULAR)],
      [857, outside("הראל - דקל קופת גמל לדמי מחלה", "sick-pay", CIRCULAR)],
      [872, outside("אלטשולר שחם מרפא קופה מרכזית לדמי מחלה", "sick-pay", CIRCULAR)],
      [1008, outside("הפניקס קופה לתשלום דמי מחלה", "sick-pay", CIRCULAR)],
      [1161, outside("מקפת דמי מחלה", "sick-pay", CIRCULAR)],
      [1486, outside("מיטב גמל בניהול אישי", "self-directed", CIRCULAR)],
      [1514, outside("סלייס גמל בניהול אישי", "self-directed", CIRCULAR)],
      [1541, outside("גלובל נט גמל IRA", "self-directed", CIRCULAR)],
      [2023, outside("הפניקס גמל בניהול אישי", "self-directed", CIRCULAR)],
      [2098, outside("גלובל נט גמל בניהול אישי", "self-directed", CIRCULAR)],
      [8888, outside("מגדל לתגמולים בניהול אישי IRA", "self-directed", CIRCULAR)],
      [14938, outside("אקטיון גמל  IRA", "self-directed", CIRCULAR)],
      [15367, outside("מנורה מבטחים גמל בניהול אישי IRA", "self-directed", CIRCULAR)],
    ]),
  },
};

/**
 * A track closed to joiners, left out with those companies: the regulator marks it as for workers of
 * one sector or body, or its name says it is for those already entitled to an annuity on a past date (the regulator's list
 * of investment tracks), or it is a general track CAT-19 closes (`TRACK_READINGS`, `closed`).
 */
export const closedTrack = (population: string, name: string, dataset?: CmaDataset, fundId?: number): boolean =>
  population.trim().startsWith("עובדי ") ||
  /קצבה קיימים|זכאים קיימים/.test(name) ||
  (dataset !== undefined && fundId !== undefined && TRACK_READINGS[dataset].readings.get(fundId)?.reading === "closed");

/** What a stored track carries when its reading leaves its joining open (`unsettled`): `joining_open`, with the reading's open question; else nothing. */
export const joiningOpen = (dataset: CmaDataset, fundId: number): CmaFund["joining_open"] => {
  const r = TRACK_READINGS[dataset].readings.get(fundId);
  return r?.reading === "unsettled" ? { open_question: r.openQuestion } : undefined;
};

/**
 * What a stored track carries when its reading puts its fund outside the circular (`outside`) or leaves open whether it is (`unsettled`):
 * `outside_circular`, with the fund's kind and the rules or the open question; else nothing.
 */
export const outsideCircular = (dataset: CmaDataset, fundId: number): CmaFund["outside_circular"] => {
  const r = TRACK_READINGS[dataset].readings.get(fundId);
  if (r?.reading === "outside") return { reading: "outside", fund: r.fund, rule_ids: [...r.rules] };
  if (r?.reading === "unsettled") return { reading: "maybe", fund: r.mayBe, open_question: r.openQuestion };
  return undefined;
};

/** What a stored track carries when its company's own terms close it (`company-closed`): `closed_to_joiners`, with the reading's rules; else nothing. */
export const closedToJoiners = (dataset: CmaDataset, fundId: number): CmaFund["closed_to_joiners"] => {
  const r = TRACK_READINGS[dataset].readings.get(fundId);
  return r?.reading === "company-closed" ? { by: "company-terms", rule_ids: [...r.rules] } : undefined;
};

/**
 * Managing companies left out of the data, by legal id (43 companies): their funds serve one
 * profession, employer or municipality, or are otherwise not relevant to the site's readers. A refresh skips their rows, and they
 * are not to be collected or researched. docs/product.md D51.
 */
export const EXCLUDED_COMPANIES: ReadonlyMap<string, string> = new Map([
  ["510930654", "יחד רופאים"],
  ["570002618", "תגמולים של עובדים בעירית ת\"א-יפו"],
  ["570005959", "קופת\"ג של עובדי עירית חיפה"],
  ["570014928", "קופת תגמולים של עובדי התעשיה האוירית"],
  ["520030198", "ק.ה.ר, קרן השתלמות לרוקחים"],
  ["512362914", "מחוג, מינהל גמל לעובדי חברת חשמל"],
  ["510960586", "חברת הגמל לעובדי האוניברסיטה העברית"],
  ["520027954", "קרן השתלמות לאקדמאים במדעי החברה והרוח"],
  ["520031824", "רום, קרן ההשתלמות לעובדי הרשויות המקומיות"],
  ["520028861", "קרן השתלמות למשפטנים"],
  ["520005497", "קופות התגמולים והפיצויים של עובדי בנק לאומי"],
  ["520030743", "קרן השתלמות לשופטים"],
  ["513452003", "קופות גמל של העובדים בעיריית תל אביב יפו"],
  ["510930670", "יהב פ.ר.ח."],
  ["520042615", "מחר"],
  ["520030941", "ק.ל.ע., קרן השתלמות לעובדים סוציאליים"],
  ["570009852", "קרן מקפת מרכז לפנסיה ותגמולים"],
  ["511033060", "קרן החסכון לצבא הקבע"],
  ["520042581", "עמ\"י, קופות גמל ענפיות"],
  ["520027251", "קרנות השתלמות למורים ולגננות"],
  ["520024985", "עגור"],
  ["520028390", "קרנות השתלמות למורים תיכוניים, מורי סמינרים ומפקחים"],
  ["512711409", "גל, קופות גמל לעובדי הוראה"],
  ["520032269", "קרן ההשתלמות לעובדי המדינה"],
  ["510806870", "רעות"],
  ["520027715", "מנורה מבטחים והסתדרות המהנדסים"],
  ["510927536", "יהב אחים ואחיות"],
  ["520028556", "קרן ההשתלמות להנדסאים וטכנאים"],
  ["512008335", "קו הבריאות"],
  ["520030990", "קרן ההשתלמות לפקידים, עובדי המנהל והשירותים"],
  ["520030693", "שיבולת"],
  ["510773922", "ארם גמולים"],
  ["570011767", "קופת תגמולים של עובדי אל על"],
  ["520042607", "הנדסאים וטכנאים, קופות גמל"],
  ["510142789", "חברת ב'ת למ'ד דל'ת"],
  ["520034968", "קרן השתלמות של עובדי חברת החשמל"],
  ["570009449", "עוצ\"מ, אגודה שיתופית"],
  ["520029620", "קרן השתלמות לביוכימאים ומקרוביולוגים"],
  ["520042573", "עו\"ס"],
  ["570007476", "קרן ביטוח ופנסיה לפועלים חקלאים"],
  ["520031659", "עוצ\"מ, קופות גמל והשתלמות"],
  ["510694821", "לאומי קמ\"פ"],
  ["570005850", "קרן הביטוח והפנסיה של פועלי בנין"],
]);

export const REQUIRED_COLUMNS = [
  "FUND_ID",
  "FUND_NAME",
  "FUND_CLASSIFICATION",
  "CONTROLLING_CORPORATION",
  "MANAGING_CORPORATION",
  "REPORT_PERIOD",
  "INCEPTION_DATE",
  "AVG_ANNUAL_MANAGEMENT_FEE",
  "AVG_DEPOSIT_FEE",
  "MANAGING_CORPORATION_LEGAL_ID",
] as const;

/** Columns only gemelnet carries; pensia-net has none of them and the snapshot stores "" (hand collection). */
export const GEMEL_ONLY_COLUMNS = ["TARGET_POPULATION", "SPECIALIZATION", "SUB_SPECIALIZATION"] as const;

/**
 * Amount columns kept when the file has them (D34, the company page's exposure rings, F-87 and F-88). Not required: a file
 * without them still writes, and its funds carry no `holdings`. NIS millions at the period end (CAT-03, research note).
 */
export const HOLDINGS_COLUMNS = ["TOTAL_ASSETS", "STOCK_MARKET_EXPOSURE", "FOREIGN_CURRENCY_EXPOSURE"] as const;

/**
 * Further columns kept as received in `raw_fields`, for later use: no page reads them and none has a value
 * object yet; a page that shows one first gives it a value object as `buildHoldings` does. Past returns among them are history,
 * never a ranking key (product.md section 2). Pension-net names its monthly deposits MONTHLY_DEPOSITS.
 */
export const KEPT_COLUMNS = [
  "FOREIGN_EXPOSURE",
  "LIQUID_ASSETS_PERCENT",
  "DEPOSITS",
  "MONTHLY_DEPOSITS",
  "WITHDRAWLS",
  "INTERNAL_TRANSFERS",
  "NET_MONTHLY_DEPOSITS",
  "MONTHLY_YIELD",
  "YEAR_TO_DATE_YIELD",
  "YIELD_TRAILING_3_YRS",
  "YIELD_TRAILING_5_YRS",
  "AVG_ANNUAL_YIELD_TRAILING_3YRS",
  "AVG_ANNUAL_YIELD_TRAILING_5YRS",
  "STANDARD_DEVIATION",
  "ALPHA",
  "SHARPE_RATIO",
] as const;

/** Text columns checked for replacement characters (decode failure). */
const TEXT_COLUMNS = [
  "FUND_NAME",
  "FUND_CLASSIFICATION",
  "CONTROLLING_CORPORATION",
  "MANAGING_CORPORATION",
  "TARGET_POPULATION",
  "SPECIALIZATION",
  "SUB_SPECIALIZATION",
] as const;

// ---------- pure: decode and parse ----------

export function decodeWindows1255(bytes: Uint8Array): string {
  return new TextDecoder("windows-1255").decode(bytes);
}

/** RFC 4180 CSV: quoted fields, "" escapes, CRLF or LF. Returns rows of cells. */
export function parseCsv(text: string): readonly string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  let i = 0;
  if (text.charCodeAt(0) === 0xfeff) i = 1;
  for (; i < text.length; i++) {
    const ch = defined(text[i], "text[i] is there");
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      if (!(row.length === 1 && row[0] === "")) rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

export const sha256Hex = (bytes: Uint8Array): string => createHash("sha256").update(bytes).digest("hex");
/** gzip with the header mtime left at 0, so the same bytes always give the same archive. */
export const gzipRaw = (bytes: Uint8Array): Buffer => gzipSync(bytes, { level: 9 });

// ---------- pure: normalise ----------

export interface NormaliseContext {
  readonly config: DatasetConfig;
  readonly runDate: string; // YYYY-MM-DD
  readonly sha256: string;
  /** Value of the HTTP Last-Modified header as ISO 8601, when the server sent one. */
  readonly lastModified?: string | null;
  /** Each track's parent fund (`fetchParentFunds`), for a family known by parent fund; absent, every track is its own fund. */
  readonly parents?: ReadonlyMap<number, number | null>;
}

export interface NormaliseResult {
  /** The latest REPORT_PERIOD in the CSV as YYYYMM, or null when it could not be read. */
  readonly period: string | null;
  /** Number of CSV rows of that period. */
  readonly rowCount: number;
  readonly file: CmaPeriodFile | null;
  /** Failures that make the run a "sanity failed". */
  readonly problems: readonly string[];
}

const FEE_FIELDS = [
  {
    key: "avg_annual_management_fee",
    raw: "AVG_ANNUAL_MANAGEMENT_FEE",
    heName: "שיעור דמי ניהול ממוצעת שנתי – נכסים",
    unit: "pct_per_year",
  },
  { key: "avg_deposit_fee", raw: "AVG_DEPOSIT_FEE", heName: "שיעור דמי ניהול ממוצעת- הפקדות", unit: "pct_of_deposit" },
] as const;

/** The calendar year a fee average of a report period belongs to: the year before (CAT-36). */
export const feeYear = (reportPeriod: string): number => Number(reportPeriod.slice(0, 4)) - 1;

/** The product types whose fee regulation (reg. 4) has no deposit-fee item (PF-06), as the data's FUND_CLASSIFICATION names them. */
const BALANCE_ONLY_CLASSIFICATIONS = new Set(["קרנות השתלמות", "מרכזית לפיצויים", "מטרה אחרת"]);
/** An IRA fund is reported as a fund of its own whose name says so (IRA-03, IRA-04): 15 funds in 202609, all matched by this. */
const IRA_NAME = /בניהול אישי|\bIRA\b/i;

/**
 * Whether the fund is of a type that may charge a fee from the balance only, so an empty deposit-fee average is the rule, not a
 * gap (PF-06: study funds, IRA funds, central funds and other-purpose funds). Sick-pay funds the data files under tagmulim are
 * left out: only their names say what they are, and PF-06's record does not name them.
 */
export function balanceFeeOnly(fund: Partial<Pick<CmaFund, "fund_classification" | "names">>): boolean {
  if (fund.fund_classification !== undefined && fund.fund_classification !== "" && BALANCE_ONLY_CLASSIFICATIONS.has(fund.fund_classification)) return true;
  return (fund.names?.cma ?? []).some((n) => IRA_NAME.test(n));
}

/** The note of an empty value whose reason the file does not give. */
const REASON_UNKNOWN = "הסיבה לא ידועה.";

/**
 * The thirteen tracks opened in 2024 that the tracks catalogue's open question 22 names (CAT OQ22): under CAT-36 they should carry a
 * 2025 fee average from 202601, and the file still has none, for no reason the rule base knows. Gemel-Net fund numbers, as OQ22 lists them.
 */
export const OQ22_TRACKS: ReadonlySet<number> = new Set([15424, 15425, 15426, 15427, 15428, 15429, 15430, 15431, 15376, 15377, 15444, 15472, 15482]);

/** A date of the file ("2024-09-09") as the site writes one ("09.09.2024", design-system 2.7). */
const heDate = (iso: string): string => iso.slice(0, 10).split("-").reverse().join(".");

/**
 * The start date the file gives a track, said as that field and no more (CAT OQ6: which date INCEPTION_DATE means is not known, so
 * never "opened on").
 */
const startDate = (inception: string): string => `תאריך ההקמה של המסלול בנתוני רשות שוק ההון הוא ${heDate(inception)}`;

/**
 * CMA fee fields to value objects (data-schema 3.13). The rules and note follow the value's state:
 * - a number: CAT-36 and CAT-37 (the year and what the average is), CAT-35 on the deposit fee (a share of the deposits), CAT-39 on
 *   Pension-Net (the fund's pair on every track); no note, but a negative value says it is as reported (CAT-40);
 * - empty on Gemel-Net, the track's start date after 1 January of the fee's calendar year: CAT-36, and a note setting the file's start
 *   date against that year;
 * - empty, a deposit fee of a type whose regulation has none (`balanceFeeOnly`): PF-06 alone, and a note saying so;
 * - empty for any other reason: no rule, and a note that the reason is unknown, naming CAT OQ22 on the tracks it lists.
 * An empty value says why in `empty_because`: `none-by-rule` with PF-06, `too-young` with CAT-36, else `unknown`. Every value's source is
 * `valueSource`. Pure.
 */
export function buildFees(
  file: Pick<CmaPeriodFile, "dataset" | "report_period" | "checked" | "source">,
  fund: Pick<CmaFund, "raw_fields" | "inception_date"> & Partial<Pick<CmaFund, "fund_classification" | "names" | "fund_id">>,
): CmaFund["fees"] {
  const config = datasetConfig(file.dataset);
  const year = feeYear(file.report_period);
  const pension = file.dataset === "pensia-net";
  const make = (f: (typeof FEE_FIELDS)[number]) => {
    const rawText = (fund.raw_fields[f.raw] ?? "").trim();
    const n = rawText === "" ? null : Number(rawText);
    const value = n !== null && Number.isFinite(n) ? n : null;
    let notes: string | undefined;
    let ruleIds: string[];
    let emptyBecause: EmptyBecause | undefined;
    if (value === null && f.key === "avg_deposit_fee" && file.dataset === "gemelnet" && balanceFeeOnly(fund)) {
      // the rule is in rule_ids, which the sheet shows as a chip; an id inside the Hebrew sentence broke across lines
      notes = "אין דמי ניהול מהפקדה בסוג הקופה הזה: התקנות מתירות דמי ניהול מהיתרה בלבד, ולכן השדה ריק גם בנתוני רשות שוק ההון.";
      ruleIds = ["PF-06"];
      emptyBecause = "none-by-rule";
    } else if (value === null) {
      // the fee is the average of one calendar year (CAT-36), so the start date is set against that year, never against the reading date;
      // a Pension-Net fee is the fund's pair on every track (CAT-39), so a pension track's start date explains nothing
      if (!pension && fund.inception_date !== null && fund.inception_date !== "" && fund.inception_date > `${year}-01-01`) {
        const after = fund.inception_date > `${year}-12-31` ? "סוף" : "תחילת";
        notes = `הממוצע הוא של שנת ${year}. ${startDate(fund.inception_date)}, אחרי ${after} השנה.`;
        ruleIds = ["CAT-36"];
        emptyBecause = "too-young";
      } else {
        notes = file.dataset === "gemelnet" && fund.fund_id !== undefined && OQ22_TRACKS.has(fund.fund_id) ? "הסיבה לא ידועה (CAT OQ22)." : REASON_UNKNOWN;
        ruleIds = [];
        emptyBecause = "unknown";
      }
    } else {
      ruleIds = [...(f.key === "avg_deposit_fee" ? ["CAT-35"] : []), "CAT-36", "CAT-37", ...(pension ? ["CAT-39"] : [])];
      if (value < 0) notes = "ערך שלילי, כפי שדווח.";
    }
    return {
      value,
      unit: f.unit,
      source: valueSource(file, `${config.heTitle}, resource 2024-today, field ${f.raw} ("${f.heName}"), REPORT_PERIOD ${file.report_period.replace("-", "")}`),
      checked: file.checked,
      effective_from: `${year}-01-01`,
      effective_to: `${year}-12-31`,
      tax_year: null,
      update_rule: "market" as const,
      rule_ids: ruleIds,
      state: "sourced" as const,
      ...(notes === undefined ? {} : { notes }),
      ...(emptyBecause === undefined ? {} : { empty_because: emptyBecause }),
    };
  };
  return { avg_annual_management_fee: make(FEE_FIELDS[0]), avg_deposit_fee: make(FEE_FIELDS[1]) };
}

const HOLDINGS_FIELDS = [
  { key: "total_assets", raw: "TOTAL_ASSETS", heName: "סך נכסים" },
  { key: "stock_market_exposure", raw: "STOCK_MARKET_EXPOSURE", heName: "חשיפה לשוק המניות" },
  { key: "foreign_currency_exposure", raw: "FOREIGN_CURRENCY_EXPOSURE", heName: "חשיפה למט\"ח" },
] as const;

/** The last day of a report period, "2026-09" -> "2026-09-30". */
const periodEnd = (period: string): string => {
  const [y, m] = period.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
};

/**
 * What the note of an exposure amount adds to CAT-44's card: the unit, written as the site writes amounts (copy.ts `nisMillions`), which
 * the dictionary does not state and which is inferred by comparing the amount with the track's total assets (CAT-44, CAT OQ4), and that
 * the circular's definition does not say whether a holding through a fund counts by what the fund holds (CAT-44's look-through).
 */
const EXPOSURE_NOTE =
  "היחידה של הסכום היא מיליון ₪: מילון השדות של הרשות לא כותב אותה, והיא נלמדת מהשוואה לסך הנכסים של המסלול (CAT OQ4). ההגדרה של החשיפה בחוזר הדיווח של רשות שוק ההון לא אומרת אם השקעה דרך קרן נאמנות, קרן סל או קרן בחו״ל נספרת לפי מה שהקרן מחזיקה.";

/**
 * CMA amount fields to value objects, in NIS millions at the period end (CAT-03 for the unit of TOTAL_ASSETS; the units of
 * STOCK_MARKET_EXPOSURE and FOREIGN_CURRENCY_EXPOSURE are read the same way, inferred: the dictionary does not state them, CAT-44, CAT OQ4).
 * A total is a number with no rule and no note: its about line says what it is. An exposure that is a number names CAT-44, which
 * defines it, with `EXPOSURE_NOTE`. An empty field names no rule, its note says the reason is unknown, and its `empty_because` is `unknown`.
 * Undefined when the file has none of the columns. Pure.
 */
export function buildHoldings(
  file: Pick<CmaPeriodFile, "dataset" | "report_period" | "checked" | "source">,
  fund: Pick<CmaFund, "raw_fields">,
): CmaFund["holdings"] | undefined {
  if (!HOLDINGS_FIELDS.some((f) => Object.hasOwn(fund.raw_fields, f.raw))) return undefined;
  const config = datasetConfig(file.dataset);
  const make = (f: (typeof HOLDINGS_FIELDS)[number]) => {
    const rawText = (fund.raw_fields[f.raw] ?? "").trim();
    const n = rawText === "" ? null : Number(rawText);
    const value = n !== null && Number.isFinite(n) ? n : null;
    const exposure = f.key !== "total_assets";
    const notes = value === null ? REASON_UNKNOWN : exposure ? EXPOSURE_NOTE : undefined;
    return {
      value,
      unit: "nis_millions" as const,
      source: valueSource(file, `${config.heTitle}, resource 2024-today, field ${f.raw} ("${f.heName}"), REPORT_PERIOD ${file.report_period.replace("-", "")}`),
      checked: file.checked,
      effective_from: `${file.report_period}-01`,
      effective_to: periodEnd(file.report_period),
      tax_year: null,
      update_rule: "market" as const,
      rule_ids: value !== null && exposure ? ["CAT-44"] : [],
      state: "sourced" as const,
      ...(notes === undefined ? {} : { notes }),
      ...(value === null ? { empty_because: "unknown" as const } : {}),
    };
  };
  return {
    total_assets: make(HOLDINGS_FIELDS[0]),
    stock_market_exposure: make(HOLDINGS_FIELDS[1]),
    ...(Object.hasOwn(fund.raw_fields, HOLDINGS_FIELDS[2].raw) ? { foreign_currency_exposure: make(HOLDINGS_FIELDS[2]) } : {}),
  };
}

const YIELD_FIELDS = [
  { key: "avg_annual_yield_3y", raw: "AVG_ANNUAL_YIELD_TRAILING_3YRS", heName: "תשואה שנתית ממוצעת 3 שנים אחרונות", years: 3 },
  { key: "avg_annual_yield_5y", raw: "AVG_ANNUAL_YIELD_TRAILING_5YRS", heName: "תשואה שנתית ממוצעת 5 שנים אחרונות", years: 5 },
] as const;

/** Whether a track opened less than `years` full years before the end of the report period (it cannot have a figure for the window). */
export const youngerThan = (inception: string | null | undefined, period: string, years: number): boolean => {
  if (inception === undefined || inception === null || inception === "") return false;
  const [y, m] = period.split("-").map(Number) as [number, number];
  return inception > periodEnd(`${y - years}-${String(m).padStart(2, "0")}`);
};

/**
 * CMA average annual yields (3 and 5 years) to value objects, in percent per year (CAT-04, CAT-05). The regulator states they are
 * nominal and gross: before management fees, and not net of tax. That the window ends at the report month and that the figure is a
 * geometric annualisation are read from the data, not stated by the regulator (CAT-05). A number names CAT-04 and CAT-05 with no note;
 * an empty field of a track younger than the window names CAT-05 (null then), with the file's start date, and is `too-young`; any other
 * empty field names no rule, its note says the reason is unknown, and it is `unknown`. Undefined when the file has neither column. Pure.
 */
export function buildYields(
  file: Pick<CmaPeriodFile, "dataset" | "report_period" | "checked" | "source">,
  fund: Pick<CmaFund, "raw_fields" | "inception_date">,
): CmaFund["yields"] | undefined {
  if (!YIELD_FIELDS.some((f) => Object.hasOwn(fund.raw_fields, f.raw))) return undefined;
  const config = datasetConfig(file.dataset);
  const make = (f: (typeof YIELD_FIELDS)[number]) => {
    const rawText = (fund.raw_fields[f.raw] ?? "").trim();
    const n = rawText === "" ? null : Number(rawText);
    const value = n !== null && Number.isFinite(n) ? n : null;
    const young = value === null && fund.inception_date !== null && fund.inception_date !== "" && youngerThan(fund.inception_date, file.report_period, f.years);
    // the window ends at the report month (CAT-05, CAT-41), so the years are counted to the period's end, never to the reading date
    const notes =
      value !== null
        ? undefined
        : young && fund.inception_date !== null && fund.inception_date !== ""
          ? `${startDate(fund.inception_date)}. מאז ועד ${heDate(periodEnd(file.report_period))}, סוף תקופת הדיווח, לא עברו ${f.years} שנים מלאות.`
          : REASON_UNKNOWN;
    return {
      value,
      unit: "pct_per_year" as const,
      source: valueSource(file, `${config.heTitle}, resource 2024-today, field ${f.raw} ("${f.heName}"), REPORT_PERIOD ${file.report_period.replace("-", "")}`),
      checked: file.checked,
      effective_from: `${file.report_period}-01`,
      effective_to: periodEnd(file.report_period),
      tax_year: null,
      update_rule: "market" as const,
      rule_ids: value !== null ? ["CAT-04", "CAT-05"] : young ? ["CAT-05"] : [],
      state: "sourced" as const,
      ...(notes === undefined ? {} : { notes }),
      ...(value === null ? { empty_because: young ? ("too-young" as const) : ("unknown" as const) } : {}),
    };
  };
  return { avg_annual_yield_3y: make(YIELD_FIELDS[0]), avg_annual_yield_5y: make(YIELD_FIELDS[1]) };
}

/**
 * Attach a fund's derived fields: its value objects (fees, and holdings and yields when its raw fields have them), its company's closure
 * where a reading has one, the open question where a reading leaves its joining open, and its fund's place outside the circular where a
 * reading puts it there or leaves it open.
 */
const derive = (file: Pick<CmaPeriodFile, "dataset" | "report_period" | "checked" | "source">, f: CmaFund): CmaFund => {
  const next: CmaFund = { ...f, fees: buildFees(file, f) };
  const closure = closedToJoiners(file.dataset, f.fund_id);
  if (closure) next.closed_to_joiners = closure;
  else delete next.closed_to_joiners;
  const open = joiningOpen(file.dataset, f.fund_id);
  if (open) next.joining_open = open;
  else delete next.joining_open;
  const outside = outsideCircular(file.dataset, f.fund_id);
  if (outside) next.outside_circular = outside;
  else delete next.outside_circular;
  const holdings = buildHoldings(file, f);
  if (holdings) next.holdings = holdings;
  else delete next.holdings;
  const yields = buildYields(file, f);
  if (yields) next.yields = yields;
  else delete next.yields;
  return next;
};

/**
 * Rebuild `fees`, `holdings` and `yields` of every fund from the stored raw_fields, and `closed_to_joiners`, `joining_open` and
 * `outside_circular` from the readings, and give the file's source the publisher's Hebrew name and the CSV it was read from; nothing else changes.
 */
export function renormaliseFees(file: CmaPeriodFile): CmaPeriodFile {
  const config = datasetConfig(file.dataset);
  const next = { ...file, source: { ...file.source, publisher_he: PUBLISHER_HE, fetched_from: downloadUrl(config) } };
  return { ...next, funds: file.funds.map((f) => derive(next, f)) };
}

export const archiveKey = (dataset: CmaDataset, runDate: string): string => `cma/${dataset}/${runDate}.csv.gz`;
export const periodDashed = (yyyymm: string): string => `${yyyymm.slice(0, 4)}-${yyyymm.slice(4, 6)}`;

/** CSV INCEPTION_DATE "1994-11-14T00:00:00" -> "1994-11-14"; empty -> null. */
export function inceptionDate(raw: string): string | null | undefined {
  const t = raw.trim();
  if (t === "") return null;
  const m = /^(\d{4}-\d{2}-\d{2})(?:T00:00:00)?$/.exec(t);
  return m ? defined(m[1], "the pattern has a group 1 that takes part in every match") : undefined;
}

/** The latest REPORT_PERIOD of a regulator CSV (YYYYMM) and the FUND_IDs of its rows, for what a refresh reads beside it; null where unreadable. */
export function latestFundIds(csvText: string): { readonly period: string; readonly ids: readonly number[] } | null {
  const [header = [], ...body] = parseCsv(csvText);
  const at = (name: string): number => header.indexOf(name);
  const [period, id] = [at("REPORT_PERIOD"), at("FUND_ID")];
  if (period < 0 || id < 0) return null;
  const periods = body.map((r) => (r[period] ?? "").trim()).filter((p) => /^\d{6}$/.test(p));
  if (periods.length === 0) return null;
  const latest = periods.reduce((a, b) => (a > b ? a : b));
  const ids = body.filter((r) => (r[period] ?? "").trim() === latest).map((r) => Number((r[id] ?? "").trim())).filter((n) => Number.isInteger(n) && n > 0);
  return { period: latest, ids: [...new Set(ids)] };
}

export function normalise(csvText: string, ctx: NormaliseContext): NormaliseResult {
  const problems: string[] = [];
  const table = parseCsv(csvText);
  const header = table[0] ?? [];
  const required: readonly string[] =
    ctx.config.dataset === "gemelnet" ? [...REQUIRED_COLUMNS, ...GEMEL_ONLY_COLUMNS] : REQUIRED_COLUMNS;
  const missing = required.filter((c) => !header.includes(c));
  if (missing.length > 0) {
    problems.push(`required column(s) missing: ${missing.join(", ")}`);
    return { period: null, rowCount: 0, file: null, problems };
  }
  const col = Object.fromEntries(header.map((h, i) => [h, i])) as Readonly<Record<string, number>>;
  const get = (r: readonly string[], name: string): string => (Object.hasOwn(col, name) ? (r[defined(col[name], "col[name] is there")] ?? "") : "");

  const body = table.slice(1).filter((r) => r.length === header.length);
  const ragged = table.length - 1 - body.length;
  if (ragged > 0) problems.push(`${ragged} row(s) with the wrong number of columns`);
  const periods = body.map((r) => get(r, "REPORT_PERIOD").trim()).filter((p) => /^\d{6}$/.test(p));
  if (periods.length === 0) {
    problems.push("no row has a readable REPORT_PERIOD");
    return { period: null, rowCount: 0, file: null, problems };
  }
  const period = periods.reduce((a, b) => (a > b ? a : b));
  const rows = body.filter((r) => get(r, "REPORT_PERIOD").trim() === period);

  const bad = new Set<string>();
  for (const r of rows) {
    for (const c of TEXT_COLUMNS) {
      if (get(r, c).includes("�")) bad.add(c);
    }
  }
  if (bad.size > 0) problems.push(`text failed to decode (replacement characters) in: ${[...bad].join(", ")}`);

  const seen = new Set<number>();
  const funds: CmaFund[] = [];
  const trackRows: TrackRow[] = [];
  for (const r of rows) {
    if (EXCLUDED_COMPANIES.has(get(r, "MANAGING_CORPORATION_LEGAL_ID").trim()) || closedTrack(get(r, "TARGET_POPULATION"), get(r, "FUND_NAME"), ctx.config.dataset, Number(get(r, "FUND_ID").trim()))) continue;
    // a Halacha or Sharia track: the regulator classes it "הלכתי" in gemelnet; pensia-net has no classification, so its name says it
    if (isReligiousLaw(get(r, "FUND_NAME"), get(r, "SPECIALIZATION"), get(r, "SUB_SPECIALIZATION"))) continue;
    const population = get(r, "TARGET_POPULATION").trim();
    if (population !== "" && population !== "כלל האוכלוסיה") problems.push(`fund ${get(r, "FUND_ID")}: unknown TARGET_POPULATION "${population}"; say whether it is closed to joiners`);
    const fundId = Number(get(r, "FUND_ID").trim());
    trackRows.push({ fundId, name: get(r, "FUND_NAME"), classification: get(r, "FUND_CLASSIFICATION"), specialization: get(r, "SPECIALIZATION"), parentFund: ctx.parents?.get(fundId) ?? null });
    const id = Number(get(r, "FUND_ID").trim());
    if (!Number.isInteger(id) || id <= 0) {
      problems.push(`unreadable FUND_ID "${get(r, "FUND_ID")}"`);
      continue;
    }
    if (seen.has(id)) {
      problems.push(`fund id ${id} appears twice in period ${period}`);
      continue;
    }
    seen.add(id);
    const inc = inceptionDate(get(r, "INCEPTION_DATE"));
    if (inc === undefined) {
      problems.push(`fund ${id}: unreadable INCEPTION_DATE "${get(r, "INCEPTION_DATE")}"`);
      continue;
    }
    funds.push({
      fund_id: id,
      names: { cma: [get(r, "FUND_NAME")] },
      managing_corporation: {
        name: get(r, "MANAGING_CORPORATION"),
        legal_id: get(r, "MANAGING_CORPORATION_LEGAL_ID"),
      },
      controlling_corporation: get(r, "CONTROLLING_CORPORATION"),
      fund_classification: get(r, "FUND_CLASSIFICATION"),
      target_population: get(r, "TARGET_POPULATION"),
      specialization: get(r, "SPECIALIZATION"),
      sub_specialization: get(r, "SUB_SPECIALIZATION"),
      inception_date: inc,
      // Text and fee fields are kept exactly as received, untrimmed, as the hand-made snapshots do (strings); `fees` is derived from them.
      raw_fields: {
        AVG_ANNUAL_MANAGEMENT_FEE: get(r, "AVG_ANNUAL_MANAGEMENT_FEE"),
        AVG_DEPOSIT_FEE: get(r, "AVG_DEPOSIT_FEE"),
        ...Object.fromEntries([...HOLDINGS_COLUMNS, ...KEPT_COLUMNS].filter((c) => Object.hasOwn(col, c)).map((c) => [c, get(r, c)])),
      },
      fees: null as unknown as CmaFund["fees"], // filled below, once the file-level fields exist
    });
  }
  problems.push(...unreadTracks(TRACK_READINGS[ctx.config.dataset], trackRows));
  funds.sort((a, b) => a.fund_id - b.fund_id);

  const { config } = ctx;
  const url = downloadUrl(config);
  const lastModified = ctx.lastModified ?? "";
  const lm = lastModified !== "" ? `; resource last_modified ${lastModified}` : "";
  const candidate = {
    dataset: config.dataset,
    report_period: periodDashed(period),
    source: {
      url: datasetPageUrl(config),
      title: `${config.heTitle}, resource 2024-today (id ${config.resourceId}), CSV downloaded from ${url} (Windows-1255)${lm}; rows with REPORT_PERIOD ${period}`,
      publisher: "Capital Market, Insurance and Savings Authority (data.gov.il)",
      publisher_he: PUBLISHER_HE,
      strength: "primary",
      fetched_from: url,
    },
    checked: ctx.runDate,
    raw: { archive_key: archiveKey(config.dataset, ctx.runDate), sha256: ctx.sha256 },
    funds,
  };
  candidate.funds = candidate.funds.map((f) => derive(candidate as CmaPeriodFile, f));
  const parsed = cmaPeriodFile.safeParse(candidate);
  if (!parsed.success) {
    const first = parsed.error.issues.slice(0, 5).map((i) => `${i.path.join(".")}: ${i.message}`);
    problems.push(`schema validation failed (${parsed.error.issues.length} issue(s)): ${first.join("; ")}`);
    return { period, rowCount: rows.length, file: null, problems };
  }
  return { period, rowCount: rows.length, file: parsed.data, problems };
}

// ---------- pure: sanity ----------

/** Reasons the new file must not be written ("sanity failed"); empty when it is fine. */
export function sanityCheck(next: CmaPeriodFile, previous: CmaPeriodFile | null): readonly string[] {
  const reasons: string[] = [];
  if (!previous) return reasons;
  if (next.report_period < previous.report_period) {
    reasons.push(`latest period ${next.report_period} is older than the stored ${previous.report_period}`);
    return reasons;
  }
  if (next.funds.length < SANITY.minRowRatio * previous.funds.length) {
    reasons.push(
      `row count ${next.funds.length} is below ${SANITY.minRowRatio * 100}% of the previous period's ${previous.funds.length} (${previous.report_period})`,
    );
  }
  const nextIds = new Set(next.funds.map((f) => f.fund_id));
  const gone = previous.funds.filter((f) => !nextIds.has(f.fund_id)).length;
  if (previous.funds.length > 0 && gone / previous.funds.length > SANITY.maxDisappearedFundRatio) {
    reasons.push(
      `${gone} of ${previous.funds.length} fund ids (${Math.round((gone / previous.funds.length) * 100)}%) disappeared; the limit is ${SANITY.maxDisappearedFundRatio * 100}%`,
    );
  }
  return reasons;
}

// ---------- pure: diff ----------

/** Fields compared for a fund that exists in both files: [path, getter]. */
const FIELDS: readonly [string, (f: CmaFund) => unknown][] = [
  ["names.cma", (f) => f.names.cma],
  ["managing_corporation.name", (f) => f.managing_corporation.name],
  ["managing_corporation.legal_id", (f) => f.managing_corporation.legal_id],
  ["controlling_corporation", (f) => f.controlling_corporation],
  ["fund_classification", (f) => f.fund_classification],
  ["target_population", (f) => f.target_population],
  ["specialization", (f) => f.specialization],
  ["sub_specialization", (f) => f.sub_specialization],
  ["inception_date", (f) => f.inception_date],
  ...["AVG_ANNUAL_MANAGEMENT_FEE", "AVG_DEPOSIT_FEE", ...HOLDINGS_COLUMNS, ...KEPT_COLUMNS].map(
    (k): [string, (f: CmaFund) => unknown] => [`raw_fields.${k}`, (f) => f.raw_fields[k] ?? null],
  ),
  ...["avg_annual_management_fee", "avg_deposit_fee"].map(
    (k): [string, (f: CmaFund) => unknown] => [
      `fees.${k}`,
      (f) => f.fees[k as "avg_deposit_fee"].value,
    ],
  ),
];

export interface CmaDiff {
  readonly added: readonly number[];
  readonly removed: readonly number[];
  readonly changed: { readonly fund_id: number; readonly fields: readonly string[] }[];
  readonly periodChanged: boolean;
  /** Anything differs in the data part (funds, period); metadata (checked, raw, source) is ignored. */
  readonly isEmpty: boolean;
}

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

export function diffFiles(previous: CmaPeriodFile | null, next: CmaPeriodFile): CmaDiff {
  const prevById = new Map((previous?.funds ?? []).map((f) => [f.fund_id, f]));
  const nextById = new Map(next.funds.map((f) => [f.fund_id, f]));
  const added = next.funds.filter((f) => !prevById.has(f.fund_id)).map((f) => f.fund_id);
  const removed = (previous?.funds ?? []).filter((f) => !nextById.has(f.fund_id)).map((f) => f.fund_id);
  const changed: CmaDiff["changed"] = [];
  for (const f of next.funds) {
    const p = prevById.get(f.fund_id);
    if (!p) continue;
    const fields = FIELDS.filter(([, get]) => !same(get(p), get(f))).map(([path]) => path);
    if (fields.length > 0) changed.push({ fund_id: f.fund_id, fields });
  }
  const periodChanged = !previous || previous.report_period !== next.report_period;
  return {
    added,
    removed,
    changed,
    periodChanged,
    isEmpty: !periodChanged && added.length === 0 && removed.length === 0 && changed.length === 0,
  };
}

// ---------- store: read the current files ----------

const FILE_RE = /^(gemelnet|pensia-net)@(\d{4}-\d{2})\.json$/;

export function listPeriods(cmaDir: string, dataset: CmaDataset): readonly string[] {
  if (!existsSync(cmaDir)) return [];
  return readdirSync(cmaDir)
    .map((n) => FILE_RE.exec(n))
    .filter((m): m is RegExpExecArray => m !== null && m[1] === dataset)
    .map((m) => defined(m[2], "the pattern has a group 2 that takes part in every match"))
    .toSorted();
}

export function readCmaFile(cmaDir: string, dataset: CmaDataset, period: string): CmaPeriodFile {
  return cmaPeriodFile.parse(JSON.parse(readFileSync(join(cmaDir, `${dataset}@${period}.json`), "utf8")));
}

/** The file to compare with: the same period if it exists, else the latest older one, else null. */
export function currentBaseline(cmaDir: string, dataset: CmaDataset, period: string): CmaPeriodFile | null {
  const periods = listPeriods(cmaDir, dataset);
  const pick = periods.includes(period) ? period : [...periods].reverse().find((p) => p < period);
  const latest = periods.at(-1);
  const chosen = pick ?? latest;
  return chosen !== undefined && chosen !== "" ? readCmaFile(cmaDir, dataset, chosen) : null;
}

export const serialise = (file: CmaPeriodFile): string => JSON.stringify(file, null, 2) + "\n";

// ---------- I/O: fetch, archive, write ----------

export interface Downloaded {
  readonly bytes: Uint8Array;
  readonly lastModified: string | null;
}

export async function fetchRaw(config: DatasetConfig): Promise<Downloaded> {
  const res = await fetch(downloadUrl(config), {
    headers: { "User-Agent": USER_AGENT, Accept: "text/csv,*/*" },
    redirect: "follow",
  });
  if (!res.ok) throw new Error(`${config.dataset}: download failed, HTTP ${res.status}`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.length < 1000) throw new Error(`${config.dataset}: download is only ${bytes.length} bytes`);
  const lm = res.headers.get("last-modified");
  const d = lm !== null && lm !== "" ? new Date(lm) : null;
  return { bytes, lastModified: d && !Number.isNaN(d.getTime()) ? d.toISOString().replace(/\.\d+Z$/, "Z") : null };
}

export const assetName = (key: string): string => key.replaceAll("/", "--");
export const releaseTag = (periodDashedValue: string): string => `raw-cma-${periodDashedValue}`;

export type Archive = (args: { readonly tag: string; readonly assetName: string; readonly gz: Buffer }) => string;

/** Uploads through the gh CLI (GITHUB_TOKEN in CI, the user's login locally). Returns a note. */
export const ghArchive: Archive = ({ tag, assetName: name, gz }) => {
  try {
    execFileSync("gh", ["--version"], { stdio: "ignore" });
  } catch {
    return "gh is not available: raw file not archived (archive key and sha256 are still recorded)";
  }
  const dir = mkdtempSync(join(tmpdir(), "cma-raw-"));
  try {
    const file = join(dir, name);
    writeFileSync(file, gz);
    let exists = true;
    try {
      execFileSync("gh", ["release", "view", tag], { stdio: "ignore" });
    } catch {
      exists = false;
    }
    if (!exists) {
      execFileSync(
        "gh",
        [
          "release",
          "create",
          tag,
          "--title",
          `Raw CMA downloads ${tag.replace("raw-cma-", "")}`,
          "--notes",
          "Raw gzipped CSV downloads from data.gov.il (docs/architecture.md section 3.3). Evidence for data/cma/.",
          "--latest=false",
        ],
        { stdio: "inherit" },
      );
    }
    execFileSync("gh", ["release", "upload", tag, file, "--clobber"], { stdio: "inherit" });
    return `archived as asset ${name} of release ${tag}`;
  } catch (e) {
    return `archive upload failed: ${(e as Error).message}`;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

export interface RefreshOptions {
  readonly dataDir: string;
  readonly runDate: string;
  readonly dryRun: boolean;
  /** Skip the upload; the archive key and sha256 are still recorded. */
  readonly archive: boolean;
  /** Write even when the sanity check failed (used to prepare the pull request for review). Schema must still pass. */
  readonly force: boolean;
  readonly datasets?: readonly DatasetConfig[];
  readonly fetchRaw?: (c: DatasetConfig) => Promise<Downloaded>;
  /** Reads each track's parent fund for a dataset whose families need it (`readsParentFunds`); default `fetchParentFunds`. */
  readonly fetchParents?: (period: string, ids: readonly number[]) => Promise<ReadonlyMap<number, number | null>>;
  readonly archiveRaw?: Archive;
  readonly log?: (line: string) => void;
}

export type DatasetStatus = "new-period" | "updated" | "unchanged" | "sanity-failed" | "error";

export interface DatasetReport {
  readonly dataset: CmaDataset;
  status: DatasetStatus;
  period: string | null;
  reasons: string[];
  diff: CmaDiff | null;
  written: boolean;
  note?: string;
}

export async function refreshCma(opts: RefreshOptions): Promise<readonly DatasetReport[]> {
  const log = opts.log ?? ((l: string) => console.log(l));
  const cmaDir = join(opts.dataDir, "cma");
  const reports: DatasetReport[] = [];
  for (const config of opts.datasets ?? DATASETS) {
    const report: DatasetReport = {
      dataset: config.dataset,
      status: "error",
      period: null,
      reasons: [],
      diff: null,
      written: false,
    };
    reports.push(report);
    try {
      const dl = await (opts.fetchRaw ?? fetchRaw)(config);
      const sha = sha256Hex(dl.bytes);
      const text = decodeWindows1255(dl.bytes);
      // A family known by parent fund (the guaranteed-yield funds) is checked only once each track's parent is read; a parent not read is
      // a reason, so no track of such a fund is kept without a reading unseen.
      const parentProblems: string[] = [];
      let parents: ReadonlyMap<number, number | null> | undefined;
      const latest = readsParentFunds(config.dataset) ? latestFundIds(text) : null;
      if (latest) {
        try {
          parents = await (opts.fetchParents ?? fetchParentFunds)(latest.period, latest.ids);
          const missing = latest.ids.filter((id) => !defined(parents, "parents is there").has(id));
          if (missing.length > 0) parentProblems.push(`Gemel-Net's XML gave no parent fund for ${missing.length} track(s) (${missing.slice(0, 10).join(", ")}): each is read as its own fund for the guaranteed-yield family`);
        } catch (e) {
          parentProblems.push(`parent funds not read (${(e as Error).message}): the guaranteed-yield family holds only the tracks whose specialization says so`);
        }
      }
      const res = normalise(text, { config, runDate: opts.runDate, sha256: sha, lastModified: dl.lastModified, ...(parents ? { parents } : {}) });
      report.period = res.period !== null && res.period !== "" ? periodDashed(res.period) : null;
      const reasons = [...parentProblems, ...res.problems];
      let previous: CmaPeriodFile | null = null;
      if (res.file) {
        previous = currentBaseline(cmaDir, config.dataset, res.file.report_period);
        reasons.push(...sanityCheck(res.file, previous));
      }
      report.reasons = reasons;
      if (!res.file || (reasons.length > 0 && !opts.force)) {
        report.status = "sanity-failed";
        log(`${config.dataset}: sanity failed, nothing written`);
        for (const r of reasons) log(`  - ${r}`);
        continue;
      }
      if (reasons.length > 0) log(`${config.dataset}: sanity failed, written anyway because of --force`);
      const diff = diffFiles(previous, res.file);
      report.diff = diff;
      if (diff.isEmpty) {
        report.status = "unchanged";
        log(`${config.dataset}: period ${res.file.report_period}, ${res.file.funds.length} funds, nothing changed`);
        continue;
      }
      report.status = diff.periodChanged ? "new-period" : "updated";
      log(
        `${config.dataset}: ${diff.periodChanged ? "NEW period " + res.file.report_period : "values changed within period " + res.file.report_period}: ` +
          `${diff.added.length} fund(s) added, ${diff.removed.length} removed, ${diff.changed.length} changed`,
      );
      for (const c of diff.changed.slice(0, 10)) log(`  fund ${c.fund_id}: ${c.fields.join(", ")}`);
      if (diff.changed.length > 10) log(`  ... and ${diff.changed.length - 10} more changed fund(s)`);
      if (opts.dryRun) {
        log(`  dry run: nothing written, nothing archived`);
        continue;
      }
      if (opts.archive) {
        report.note = (opts.archiveRaw ?? ghArchive)({
          tag: releaseTag(res.file.report_period),
          assetName: assetName(res.file.raw.archive_key),
          gz: gzipRaw(dl.bytes),
        });
      } else report.note = "archive skipped (--no-archive); archive key and sha256 recorded";
      log(`  ${report.note}`);
      mkdirSync(cmaDir, { recursive: true });
      writeFileSync(join(cmaDir, `${config.dataset}@${res.file.report_period}.json`), serialise(res.file));
      report.written = true;
      log(`  wrote data/cma/${config.dataset}@${res.file.report_period}.json`);
    } catch (e) {
      report.status = "error";
      report.reasons.push((e as Error).message);
      log(`${config.dataset}: error: ${(e as Error).message}`);
    }
  }
  return reports;
}
