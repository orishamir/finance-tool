// The short names of the track browser (D54): the names are the regulator's, September 2026 (data/cma/), so each case is a real company.
import { describe, expect, it } from "vitest";
import { buildProductView } from "./track-browser";
import { buildTrackBrowser } from "./track-browser.server";
import { kindLabel, kindWordSet, nameAddsToKind, nameSaysKind, normName, shortTrackNames, siteTrackName } from "./track-names";
import { loadCma } from "./data.server";
import { defined } from "@finance-tool/schema";

const data = buildTrackBrowser();
const shortOf = (productId: string, company: string, fundName: string) => {
  const view = defined(buildProductView(data, productId), "buildProductView(data, productId) is there");
  return view.tracks.find((x) => x.companyName === company && x.fullName === fundName)?.short;
};

describe("short names, from the real tracks", () => {
  it("Harel in the investment funds loses the company and the product, and keeps the track's own words", () => {
    expect(shortOf("kupat-gemel-lehashkaa", "הראל", 'הראל גמל להשקעה אשראי ואג"ח')).toBe('אשראי ואג"ח');
    expect(shortOf("kupat-gemel-lehashkaa", "הראל", "הראל גמל להשקעה מניות סחיר")).toBe("מניות סחיר");
  });

  it("a leading dash or the word מסלול goes, and a dash glued to one side is the same dash", () => {
    expect(shortOf("kupat-gemel-lehashkaa", "הראל", 'הראל גמל להשקעה מסלול סחיר- אג"ח עם מניות (עד 25% מניות)')).toBe('סחיר - אג"ח עם מניות (עד 25% מניות)');
    expect(shortOf("provident-for-annuity", "הראל", "הראל גמל- משולב סחיר")).toBe("גמל - משולב סחיר");
    expect(shortOf("provident-for-annuity", "הראל", "הראל גמל - עוקב מדדים גמיש")).toBe("גמל - עוקב מדדים גמיש");
  });

  it("a cut stops before a word of a kind's name, with its Hebrew prefix letter too (Analyst, child savings)", () => {
    expect(shortOf("child-savings-provident", "אנליסט", "אנליסט מסלולית - קופת גמל להשקעה לחיסכון ארוך טווח לילד - מסלול לחוסכים המעדיפים סיכון מועט")).toBe("לחוסכים המעדיפים סיכון מועט");
    expect(shortOf("child-savings-provident", "הפניקס", "הפניקס חיסכון לילד - חוסכים המעדיפים סיכון מוגבר")).toBe("חוסכים המעדיפים סיכון מוגבר");
  });

  it("Mor in the study funds loses the whole product name, and keeps what follows it", () => {
    expect(shortOf("keren-hishtalmut", "מור", "מור קרן השתלמות לשכירים ולעצמאים - כללי")).toBe("כללי");
    expect(shortOf("keren-hishtalmut", "מור", "מור קרן השתלמות לשכירים ולעצמאים - אשראי ואג\"ח")).toBe("אשראי ואג\"ח");
  });

  it("a track that does not begin like the others keeps its name, and the others still lose the company's (Infinity, comprehensive pension)", () => {
    expect(shortOf("pension-comprehensive", "אינפיניטי", "מסלול בסיסי למקבלי קצבה")).toBe("בסיסי למקבלי קצבה");
    expect(shortOf("pension-comprehensive", "אינפיניטי", "אינפיניטי מקיפה עוקב מדדי מניות")).toBe("מקיפה עוקב מדדי מניות");
  });

  it("the regulator's garbled S&P is written right in the full name and the short name", () => {
    expect(shortOf("pension-comprehensive", "אינפיניטי", "אינפיניטי מקיפה עוקב מדד S&P 500")).toBe("מקיפה עוקב מדד S&P 500");
  });

  it("every name, kind and type of the regulator's files reaches every page written S&P (loadCma: the track, company and tracks pages)", () => {
    const tracks = loadCma().tracks;
    const garbled = /(?<![A-Za-z])(?:S1;P|s1;p|s&p|s&P|S&p)(?![A-Za-z])/;
    expect(tracks.filter((x) => garbled.test(x.name) || garbled.test(x.specialization) || garbled.test(x.subSpecialization)).map((x) => x.fundId)).toEqual([]);
    // the 12 pension S&P 500 tracks the file writes "S1;P 500" are among them
    expect(tracks.filter((x) => x.dataset === "pensia-net" && /S&P ?500/.test(x.name)).length).toBeGreaterThanOrEqual(12);
    expect(siteTrackName("עוקב מדד S1;P 500")).toBe("עוקב מדד S&P 500");
    expect(siteTrackName("AT&T")).toBe("AT&T");
  });

  it("the regulator's lower-case s&p is written S&P in the kinds and the short names, and only as its own word", () => {
    expect(kindLabel("עוקב מדד s&p 500")).toBe("עוקב מדד S&P 500");
    expect(kindLabel("מניות s&p500")).toBe("מניות S&P500");
    expect(kindLabel("AT&T")).toBe("AT&T");
    const gemel = defined(buildProductView(data, "kupat-gemel-lehashkaa"), "buildProductView(data, \"kupat-gemel-lehashkaa\") is there");
    expect(gemel.tracks.filter((x) => /s&p/.test(x.short) || /s&p/.test(x.sub))).toEqual([]);
  });

  it("a company with one track loses only its own name", () => {
    // every company offers one self-directed study fund (IRA-03)
    const view = defined(buildProductView(data, "ira-hishtalmut"), "buildProductView(data, \"ira-hishtalmut\") is there");
    const one = defined(view.companies.find((c) => c.tracks.length === 1), "view.companies.find((c) => c.tracks.length === 1) is there");
    expect(defined(one.tracks[0], "one.tracks[0] is there").short).toBe(defined(one.tracks[0], "one.tracks[0] is there").fullName.replace(new RegExp(`^${one.name}\\s*`), ""));
    expect(defined(one.tracks[0], "one.tracks[0] is there").short).not.toBe("");
  });

  it("the full name stays whole on every track", () => {
    for (const p of data.products) {
      const view = defined(buildProductView(data, p.id), "buildProductView(data, p.id) is there");
      for (const x of view.tracks) expect(x.fullName.length).toBeGreaterThan(0);
      expect(view.tracks.every((x) => x.short.length > 0)).toBe(true);
    }
  });
});

describe("the pieces", () => {
  it("normName ignores spaces, quotes, dashes, brackets and case", () => {
    expect(normName('אג"ח - סחיר (עד 25%)')).toBe(normName("אג״ח סחיר עד 25%"));
    expect(normName("S&P 500")).toBe("s&p500");
  });

  it("kindLabel drops the product the child-savings kinds repeat", () => {
    expect(kindLabel("חיסכון לילד -חוסכים המעדיפים סיכון גבוה")).toBe("חוסכים המעדיפים סיכון גבוה");
    expect(kindLabel("כללי")).toBe("כללי");
  });

  it("the kind shows as a chip only where the short name does not say it, and the name under a kind only where it says more", () => {
    expect(nameSaysKind("אשראי ואג\"ח עם מניות (עד 25% מניות)", 'אשראי ואג"ח')).toBe(true);
    expect(nameSaysKind("יותר מסלול ד'", "כללי")).toBe(false);
    expect(nameSaysKind("כללי", "")).toBe(false);
    expect(nameAddsToKind("מניות", "מניות")).toBe(false);
    expect(nameAddsToKind("מניות סחיר", "מניות")).toBe(true);
  });

  it("a name that would be left empty stays whole", () => {
    const m = shortTrackNames("הראל", [{ key: 1, name: "הראל" }], kindWordSet([]));
    expect(m.get(1)).toBe("הראל");
  });
});
