// Smoke: each G1 visual renders on the server with its page data, inside the providers the guide page gives.
import { createElement, type ComponentProps, type ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { guideSignature as sigCopy } from "../../copy";
import { sheetRules, type SiteValue } from "../../lib/value";
import { buildGuidePage } from "../../lib/guide.server";
import { InputsProvider } from "../../lib/inputs";
import { ProvenanceProvider } from "../provenance";
import { WorthKnowing, worthRows } from "../guide/worth-knowing";
import { accountWorthRow } from "./current-account";
import { typedShareLimits } from "./keren-hishtalmut";
import { SignatureFrame, signatureRegistry } from "./index";
import { fact } from "../../lib/guide-signature";
import { studyYears, waitFigures } from "../../lib/guide-signature-g2";
import { p05Number } from "../../lib/engine";
import { fmt } from "../../lib/format";
import { defined } from "@finance-tool/schema";

const inProviders = (p: NonNullable<ReturnType<typeof buildGuidePage>>, child: ReactNode) =>
  createElement(MemoryRouter, null, createElement(InputsProvider, { children: createElement(ProvenanceProvider, { data: { rules: p.rules, terms: {}, dimensions: {}, today: p.today }, children: child }) }));

describe("signature visuals render", () => {
  for (const id of Object.keys(signatureRegistry)) {
    it(id, () => {
      const p = defined(buildGuidePage(id), "buildGuidePage gives a value for these arguments");
      const html = renderToString(inProviders(p, createElement(SignatureFrame, { id, data: defined(p.signature, "p.signature is set here"), today: p.today, timeline: null })));
      expect(html.length).toBeGreaterThan(500);
      expect(html).toContain("num");
    });
  }
});

describe("current account page", () => {
  const p = defined(buildGuidePage("current-account"), "buildGuidePage gives a value for these arguments");
  const html = renderToString(inProviders(p, createElement(SignatureFrame, { id: "current-account", data: defined(p.signature, "p.signature is set here"), today: p.today, timeline: null })));
  const text = html.replace(/<[^>]+>/g, " ").replace(/&nbsp;|\s+/g, " ");

  it("leads with the loss: idle money is worth less in today's money, and the most common rate is nothing", () => {
    expect(text).toContain("בעו״ש שווים");
    expect(text).toContain("8,203");
    expect(text).toContain("1,797");
    // 4 of the 8 banks print 0%: half, so "most" is not said (F-85 is the most common rate)
    expect(text).toContain("הריבית הנפוצה ביותר על עו״ש היא אפס");
    expect(text).toContain("הריבית הנפוצה ביותר בעו״ש היא");
    expect(text).not.toContain("רוב הבנקים");
  });

  it("no longer names Leumi or the conditions switch", () => {
    expect(text).not.toContain("לפי הפרסום של לאומי");
    expect(text).not.toContain("בנקים אחרים עוד לא נאספו");
    expect(html).not.toContain("sig-account-cond");
  });

  it("holds the folded table: closed by default, a row for each paying bank and one for those that pay nothing, and no bank picker (removed, founder 2026-11-08)", () => {
    expect(html).toMatch(/<details[^>]*id="current-account-banks"/);
    expect(html).not.toMatch(/<details[^>]*id="current-account-banks"[^>]*\sopen/);
    for (const name of ["דיסקונט", "הבינלאומי", "לאומי", "יהב"]) expect(text).toContain(name);
    expect(text).toContain("לא משלמים ריבית");
    expect(text).toContain("הפועלים, מזרחי טפחות ומסד");
    expect(text).toContain("״לא מוצעת ריבית על יתרת זכות״");
    expect(text).toMatch(/מרכנתיל\s+כתב בפרסום ריבית/);
    expect(html).not.toMatch(/class="sec-chip/);
  });

  it("tints First International's and Mercantile's own rates: the doubt is the figure's, said in its sheet, with no chip or note on the page (founder, 2026-11-08)", () => {
    expect(html.match(/class="[^"]*\bnum-doubt\b/g)).toHaveLength(2);
    expect(html.match(/aria-label="[^"]*יש ספק/g)).toHaveLength(2);
    expect(text).not.toContain("יש ספק");
    expect(text).not.toContain("לא בטוח שהבנק לא משלם");
    expect(text).toContain("עד 31.12.2026");
  });

  it("says how many banks pay nothing inside the banks' table, not under the headline (founder, 2026-11-08)", () => {
    const fold = html.slice(html.search(/<details[^>]*id="current-account-banks"/));
    expect(fold.replace(/<[^>]+>/g, " ").replace(/&nbsp;|\s+/g, " ")).toMatch(/הריבית הנפוצה ביותר בעו״ש היא/);
    expect(html.slice(0, html.search(/<details[^>]*id="current-account-banks"/)).replace(/<[^>]+>/g, " ")).not.toMatch(/הריבית הנפוצה ביותר בעו״ש היא/);
  });
});

describe("the worth-knowing row of the current account", () => {
  const p = defined(buildGuidePage("current-account"), "buildGuidePage gives a value for these arguments");
  const row = accountWorthRow(p.signature!)!;
  it("is a computed fact beside the rule rows, not a rule", () => {
    expect(row.kind).toBe("fact");
    const html = renderToString(inProviders(p, createElement(WorthKnowing, { rows: worthRows([], p.rules, p.today), facts: [row] })));
    const text = html.replace(/<[^>]+>/g, " ").replace(/&nbsp;|\s+/g, " ");
    expect(text).toContain("שווה לדעת");
    expect(text).toContain("מתוך");
    expect(text).toContain("הבנקים שנאספו משלמים ריבית על יתרה בעו״ש");
    expect(text).toContain("כולם בתנאים ועל יתרה של עד");
    expect(text).toContain("הכי הרבה:");
    expect(text).toContain("אצל דיסקונט");
    expect(html).toContain('href="#current-account-banks"');
    // every figure goes through the provenance component: a sourced one a button (`num`), a calculated one plain text (`num-plain`)
    expect(defined(html.match(/class="num(?:-plain)?[ "]/g), "html.match gives a value for these arguments").length).toBeGreaterThanOrEqual(4);
  });
  it("is absent for a page with no bank records", () => {
    expect(accountWorthRow({ ...defined(p.signature, "p.signature is set here"), banks: [] })).toBeNull();
  });
});

describe("the pension visuals", () => {
  const textOf = (id: string) => {
    const p = defined(buildGuidePage(id), "buildGuidePage gives a value for these arguments");
    const html = renderToString(inProviders(p, createElement(SignatureFrame, { id, data: defined(p.signature, "p.signature is set here"), today: p.today, timeline: null })));
    return html.replace(/<[^>]+>/g, " ").replace(/&nbsp;|\s+/g, " ");
  };
  it("says what the balance assumes: the net outlay flat in shekels, so the gross deposit can grow from 2028, and no insurance until it is entered", () => {
    const text = textOf("provident-for-annuity");
    expect(text).toContain("מה שיוצא מהכיס שלכם, אחרי הזיכוי, באותו סכום בשקלים בכל השנים");
    expect(text).toContain("ולכן ההפקדה עצמה יכולה לגדול");
    expect(text).not.toContain("בשתי הדרכים");
    // a provident fund for annuity has no insurance, so the line does not say it is left out
    expect(text).not.toContain("בלי דמי ביטוח");
  });
  it("names the two payroll routes (TXP-34), says whether the Director's notice exists today is open (TXP OQ6), and says the credit is otherwise computed in the annual return (TXP-02)", () => {
    for (const id of ["pension-comprehensive", "provident-for-annuity"]) {
      const text = textOf(id);
      expect(text, id).toContain("רק בשתי דרכים");
      expect(text, id).toContain("רשות המסים הורתה לו לבקשתכם");
      expect(text, id).toContain("מנהל רשות המסים הודיע למעסיקים");
      expect(text, id).toContain("אם יש היום הודעה כזו על הפקדות לפנסיה, האתר לא מצא בכללים שקרא");
      // the rule mark ends after "בדוח השנתי", and the tag between it and the comma reads as a space here
      expect(text, id).toContain("בלי אחת מהשתיים, הזיכוי מחושב בדוח השנתי");
      expect(text, id).toContain("בדוח השנתי , לפי הטופס השנתי מהמעסיק");
      expect(text, id).not.toContain("אם הוא מגיע כבר עם המשכורת");
    }
  });
});

describe("study fund page", () => {
  const p = defined(buildGuidePage("keren-hishtalmut"), "buildGuidePage gives a value for these arguments");
  const d = defined(p.signature, "p.signature is set here");
  const html = renderToString(inProviders(p, createElement(SignatureFrame, { id: "keren-hishtalmut", data: d, today: p.today, timeline: null })));
  // the sentences' words, without the caution "?" a calculated figure with a catch carries after it
  const text = html.replace(/<button[^>]*data-catch[^>]*>[\s\S]*?<\/button>/g, "").replace(/<[^>]+>/g, " ").replace(/&nbsp;|\s+/g, " ");

  it("a share the reader typed keeps the limit it is measured against within the figure's reach (TXH-01, TXH-08); a default share is that limit", () => {
    const employerPct = fact(d, "employerPct");
    const ownPct = fact(d, "ownPct");
    // a limit's figure opens the rule it is from (`ruleFigure`)
    const reached = (inputs: Record<string, SiteValue>) => Object.values(inputs).flatMap((v) => v.rule_ids ?? []);
    const typedBoth = typedShareLimits({ employee: true, employerTyped: true, ownTyped: true, employerPct, ownPct });
    expect(reached(typedBoth.employer)).toContain("TXH-01");
    expect(reached(typedBoth.own)).toContain("TXH-08");
    // at its default the share's own input is the limit's figure, so it is not listed twice; a self-employed person types no share
    expect(typedShareLimits({ employee: true, employerTyped: false, ownTyped: false, employerPct, ownPct })).toEqual({ employer: {}, own: {} });
    expect(typedShareLimits({ employee: false, employerTyped: true, ownTyped: true, employerPct, ownPct })).toEqual({ employer: {}, own: {} });
  });

  it("counts what waiting adds above the deposits of the years between, which are paid either way (F-96)", () => {
    const income = p05Number(defined(d.bundles["keren-hishtalmut"], "keren-hishtalmut is inside d.bundles").p05, "annual_income") / 12;
    const plan = { employment: "employee" as const, income, ownMonthly: (income * Number(defined(fact(d, "ownPct"), "fact gives a value for these arguments").value)) / 100, employerMonthly: (income * Number(defined(fact(d, "employerPct"), "fact gives a value for these arguments").value)) / 100, returnPct: p05Number(defined(d.bundles["keren-hishtalmut"], "keren-hishtalmut is inside d.bundles").p05, "A-01"), feePct: null };
    const years = studyYears(d, plan, 12);
    const lock = Number(defined(fact(d, "lockYears"), "fact gives a value for these arguments").value);
    const at = (y: number) => years[y - 1]!.slice!;
    const more = Math.round(waitFigures(at(lock - 1), at(lock)).more);
    expect(more).toBeLessThan(Math.round(at(lock).net - at(lock - 1).net));
    expect(text).toContain(`${fmt.nisWhole(more)} מעבר להפקדות שבינתיים`);
    // the tax saved is its own figure, not a part of what waiting adds, which can be smaller than it or below zero
    expect(text).not.toContain("מתוכם");
    expect(text).toContain("מס הכנסה במשיכה שלא משלמים:");
    // the multiple is of everything deposited, the employer's money too, not of the person's own deposits alone
    expect(text).toContain("ממה שהופקד, מכם ומהמעסיק");
  });
});

describe("each figure of a visual lists only the rules that changed it (method §13)", () => {
  // every figure a visual hands to `Num`, kept by a `Num` that records its value: the visuals are loaded afresh with it in place (the fast
  // tests share their modules, so a mock declared for the file alone would not reach a module another file already loaded)
  let all: { id: string; figures: { about: string; ids: string[] }[] }[] = [];
  const figuresOf = (id: string) => {
    const visual = all.find((x) => x.id === id);
    if (!visual) throw new Error(`no visual drawn for ${id}`);
    return visual.figures;
  };
  beforeAll(async () => {
    const shown: SiteValue[] = [];
    vi.resetModules();
    vi.doMock("../provenance", async (importOriginal) => {
      const real = await importOriginal<typeof import("../provenance")>();
      const Num: typeof real.Num = (props) => {
        shown.push(props.value);
        return real.Num(props);
      };
      return { ...real, Num };
    });
    const prov = await import("../provenance");
    const frame = await import("./index");
    const { InputsProvider: Inputs } = await import("../../lib/inputs");
    const { buildGuidePage: build } = await import("../../lib/guide.server");
    // the visuals as the page first draws them: no age entered, and the example income, far below the surtax's threshold
    all = Object.keys(frame.signatureRegistry).map((id) => {
      shown.length = 0;
      const p = build(id);
      if (!p?.signature) throw new Error(`${id}: no guide page with a signature`);
      const page = createElement(frame.SignatureFrame, { id, data: p.signature, today: p.today, timeline: null });
      // the provider's children come as createElement's own argument, so its props are given without them
      const provProps = { data: { rules: p.rules, terms: {}, dimensions: {}, today: p.today } } as ComponentProps<typeof prov.ProvenanceProvider>;
      renderToString(createElement(MemoryRouter, null, createElement(Inputs, null, createElement(prov.ProvenanceProvider, provProps, page))));
      return { id, figures: shown.filter((v) => v.state === "computed").map((v) => ({ about: v.about ?? "", ids: sheetRules(v).map((r) => r.id) })) };
    });
    vi.doUnmock("../provenance");
    vi.resetModules();
    // it builds and draws every guide's visual once: about 3 s here, and past the 10 s a hook gets by default on GitHub's slower machines
  }, 60_000);

  it("no figure names the rules from 60 with no age, nor the surtax where it is 0", () => {
    for (const { id, figures: fs } of all) {
      expect(fs.length, id).toBeGreaterThan(0);
      for (const f of fs) {
        expect(f.ids.filter((r) => ["TXG-04", "TXG-07", "TXS-23"].includes(r)), `${id}: ${f.about}`).toEqual([]);
        expect(f.ids.filter((r) => ["TXG-09", "TXG-10"].includes(r)), `${id}: ${f.about}`).toEqual([]);
      }
    }
  });
  it("a makam fee names no tax rule", () => {
    const fees = figuresOf("makam").filter((f) => f.about === sigCopy.makam.about.fees || f.about === sigCopy.makam.about.custody);
    expect(fees.length).toBeGreaterThan(0);
    for (const f of fees) expect(f.ids.filter((r) => r.startsWith("TX")), f.about).toEqual([]);
  });
  it("a pension deposit names only the minimum rates and the average wage", () => {
    const deposits: string[] = [sigCopy.pension.about.you, sigCopy.pension.about.employer, sigCopy.pension.about.severance, sigCopy.pension.about.total];
    for (const id of ["pension-comprehensive", "provident-for-annuity"]) {
      const fs = all.find((x) => x.id === id)?.figures.filter((f) => deposits.includes(f.about)) ?? [];
      expect(fs.length, id).toBeGreaterThan(0);
      for (const f of fs) expect(f.ids.filter((r) => r !== "PEN-03" && r !== "PEN-04"), `${id}: ${f.about}`).toEqual([]);
    }
  });
  it("the current account's headline at 0% names no tax rule: no interest, no tax", () => {
    const head = figuresOf("current-account").filter((f) => f.about === sigCopy.account.about.account);
    expect(head.length).toBeGreaterThan(0);
    for (const f of head) expect(f.ids.filter((r) => r.startsWith("TX")), f.about).toEqual([]);
  });
});

describe("a view says each catch once (design.md, Number states)", () => {
  // every caution "?" a visual draws where the reader sees it (not in the unseen copies that only hold a block's height), with the parts of
  // the catches it opens: the visuals are loaded afresh with a CatchMark that records them, as the figures' test above does with Num
  type Mark = { readonly about: string; readonly kind: string; readonly parts: readonly string[] };
  const partsOf = (c: Record<string, unknown>): readonly string[] => {
    if (c.kind === "flags") return (c.codes as string[]).map((code) => `flag ${code}`);
    if (c.kind === "reading") return (c.rules as string[]).map((r) => `reading ${r}`);
    if (c.kind === "statements") return (c.statements as { term: string; source: { url: string } }[]).map((st) => `statement ${st.term} ${st.source.url}`);
    if (c.kind === "weak") return [`weak ${(c.inputs as [string][]).map(([k]) => k).join(" ")}`];
    return [`${c.kind as string} ${JSON.stringify(c)}`];
  };
  let all: Record<string, Mark[]> = {};
  const marksOf = (id: string) => {
    const marks = all[id];
    if (!marks) throw new Error(`no visual drawn for ${id}`);
    return marks;
  };
  beforeAll(async () => {
    const marks: Mark[] = [];
    vi.resetModules();
    vi.doMock("../kit/help-mark", async (importOriginal) => {
      const real = await importOriginal<typeof import("../kit/help-mark")>();
      const { useUnseen } = await import("../kit/longest-case");
      const CatchMark: typeof real.CatchMark = (props) => {
        const item = props.item as { kind: string; catches?: Record<string, unknown>[] };
        if (!useUnseen()) marks.push({ about: props.about, kind: item.kind, parts: (item.catches ?? []).flatMap(partsOf) });
        return real.CatchMark(props);
      };
      return { ...real, CatchMark };
    });
    const prov = await import("../provenance");
    const frame = await import("./index");
    const { InputsProvider: Inputs } = await import("../../lib/inputs");
    const { buildGuidePage: build } = await import("../../lib/guide.server");
    all = Object.fromEntries(
      Object.keys(frame.signatureRegistry).map((id) => {
        marks.length = 0;
        const p = build(id);
        if (!p?.signature) throw new Error(`${id}: no guide page with a signature`);
        const page = createElement(frame.SignatureFrame, { id, data: p.signature, today: p.today, timeline: null });
        const provProps = { data: { rules: p.rules, terms: {}, dimensions: {}, today: p.today } } as ComponentProps<typeof prov.ProvenanceProvider>;
        renderToString(createElement(MemoryRouter, null, createElement(Inputs, null, createElement(prov.ProvenanceProvider, provProps, page))));
        return [id, [...marks]];
      }),
    );
    vi.doUnmock("../kit/help-mark");
    vi.resetModules();
  }, 60_000);

  it("no part of a catch is said by two caution marks of one view", () => {
    for (const id of Object.keys(all)) {
      const said = marksOf(id).flatMap((m) => m.parts);
      expect(said.filter((part, i) => said.indexOf(part) !== i), id).toEqual([]);
    }
  });
  it("the study fund's view says its figures' shared flags by one mark at its head, and none of its figures carries one of its own", () => {
    const marks = marksOf("keren-hishtalmut");
    expect(marks.map((m) => m.kind)).toEqual(["list-catch"]);
    expect(marks[0]?.parts).toEqual(expect.arrayContaining(["flag G-14", "flag G-27"]));
  });
  it("a catch only one figure carries stays on it: the provident fund's balance keeps its own flags, and at the default salary neither the relief's G-23 nor its cap marks anything", () => {
    const marks = marksOf("provident-for-annuity");
    const head = marks.find((m) => m.kind === "list-catch");
    const balance = marks.find((m) => m.about === sigCopy.pension.about.balance);
    // P-05's 144,000 a year: its tax less the 6,534 of the credit points every resident has still covers the relief, so no G-23 (method G-23)
    expect(head).toBeUndefined();
    expect(balance?.parts).not.toContain("flag G-23");
    expect(balance?.parts).toContain("flag G-03");
    expect(balance?.parts).not.toContain("flag PEN-OQ7");
    expect(balance?.parts).not.toContain("flag TXP-OQ20");
  });
  it("a multiple and a difference of figures in sight draw no caution mark: the study fund's multiple, the pension's deposit after the relief", () => {
    expect(marksOf("keren-hishtalmut").map((m) => m.about)).not.toContain(sigCopy.hishtalmut.story.about.times);
    for (const id of ["pension-comprehensive", "provident-for-annuity"]) expect(marksOf(id).map((m) => m.about), id).not.toContain(sigCopy.pension.about.net);
  });
});
