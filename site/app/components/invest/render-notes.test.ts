// Where the index page says each note (design.md, "Say a catch only where it earns it"): in the part it concerns, once, as a line where it
// holds for the whole view, and one mark per figure. Rendered on the collected data with a CatchMark that records what each mark opens:
// the modules are loaded afresh with it in place (the fast tests share their modules).
import { createElement, type ReactElement } from "react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { Catch } from "../provenance";
import type { WorkbenchInputs } from "../../lib/providers";

type Mark = { about: string; list: boolean; parts: string[] };

/** The parts of a catch as the test tells them apart: each flag, each rule read and each statement alone, any other catch by its kind and words. */
function partsOf(c: Catch): string[] {
  if (c.kind === "flags") return c.codes.map((code) => `flag ${code}`);
  if (c.kind === "reading") return c.rules.map((r) => `reading ${r}`);
  if (c.kind === "statements") return c.statements.map((st) => `statement ${st.term}`);
  if (c.kind === "caveat") return [`caveat ${c.text}`];
  return [c.kind];
}

/** A "?" or "!" as drawn: what it explains and the text it opens. */
type Help = { about: string; text: string; note: boolean };
type Drawn = { marks: Mark[]; helps: Help[]; html: string };
const drawn: Record<string, Drawn> = {};
let words: typeof import("../../copy");

/** The states the page is read in: an Irish fund bought abroad at Interactive Brokers, and a TA-125 fund at Leumi. */
const STATES = { world: ["index-msci-world", "interactive-brokers", "ie00b4l5y983"], leumi: ["index-ta125", "leumi", "1148808"] } as const;

beforeAll(async () => {
  const marks: Mark[] = [];
  const helps: Help[] = [];
  vi.resetModules();
  vi.doMock("../kit/help-mark", async (importOriginal) => {
    const real = await importOriginal<typeof import("../kit/help-mark")>();
    const { useUnseen } = await import("../kit/longest-case");
    const CatchMark: typeof real.CatchMark = (props) => {
      const item = props.item;
      if (!useUnseen()) marks.push({ about: props.about, list: item.kind === "list-catch", parts: (item.kind === "catch" || item.kind === "list-catch" ? item.catches : []).flatMap(partsOf) });
      return real.CatchMark(props);
    };
    const HelpMark: typeof real.HelpMark = (props) => {
      if (!useUnseen()) helps.push({ about: props.about, text: props.text ?? "", note: !!props.note });
      return real.HelpMark(props);
    };
    return { ...real, CatchMark, HelpMark };
  });
  words = await import("../../copy");
  const f = await import("./render-fixtures");
  const { entered } = await import("../../lib/value");
  const { CatchesSaid } = await import("../provenance");
  const { PLAN_SAYS, PlanKnobs } = await import("./knobs");
  const { PairReceipt } = await import("./receipt");
  const { PairLists } = await import("./lists");
  const { buildInvest, indexById } = await import("../../lib/invest");
  const { planFormData } = await import("../../lib/entered-plan.server");
  // the page's plan: every bank's row counts its current account (D64), and an income is entered
  const plan: WorkbenchInputs = { ...f.plan, amountNow: 10000, monthly: 500, income: 144000, currentAccounts: true, values: { ...f.plan.values, amount: entered(10000, "nis", f.t), monthly: entered(500, "nis_per_month", f.t), income: entered(144000, "nis", f.t) } };
  const draw = (el: ReactElement): Drawn => {
    marks.length = 0;
    helps.length = 0;
    const html = f.html(f.inHost(createElement(CatchesSaid, { catches: PLAN_SAYS }, el)));
    return { marks: [...marks], helps: [...helps], html };
  };
  const form = planFormData().form;
  drawn.plan = draw(createElement(PlanKnobs, { bundle: f.bundle, ranges: form.knobs, bounds: form.bounds, heading: null, taxUse: null }));
  for (const [name, [idx, house, fund]] of Object.entries(STATES)) {
    const index = indexById(f.bundle, idx);
    if (!index) throw new Error(`${idx}: no such index in the collected data`);
    const view = buildInvest({ bundle: f.bundle, index, plan });
    const at = { view, bundle: f.bundle, plan, pick: { house, fund }, chosen: true };
    drawn[`${name} paper`] = draw(createElement(PairReceipt, at));
    drawn[`${name} ticket`] = draw(createElement(PairReceipt, { ...at, layout: "ticket" }));
    drawn[`${name} lists`] = draw(createElement(PairLists, { ...at, livePlan: plan, today: f.t, onPick: () => undefined, moved: null }));
  }
  vi.doUnmock("../kit/help-mark");
  vi.resetModules();
}, 120_000);

const said = (k: string) => (drawn[k]?.marks ?? []).flatMap((m) => m.parts);
const VIEWS = Object.keys(STATES).flatMap((s) => ["paper", "ticket", "lists"].map((v) => `${s} ${v}`));

describe("the plan's card says what every figure rests on, and no figure says it again", () => {
  it("the monthly deposit's tile says under its number that it rises with prices", () => {
    expect(drawn.plan?.html).toContain(words.invest.plan.knobs.monthlyCaption);
  });
  it("the tax row's \"?\" says the credit points the tax leaves out", () => {
    const tax = (drawn.plan?.helps ?? []).find((h) => h.about === words.invest.plan.knobs.tax.about);
    expect(tax?.text).toContain(words.invest.plan.knobs.tax.creditPoints);
  });
  it("no figure of the receipt or the lists carries the credit points or the deposits' rise with prices", () => {
    for (const k of VIEWS) {
      expect(said(k), k).not.toContain("flag G-23");
      expect(said(k).filter((p) => p.startsWith("caveat ")), k).toEqual([]);
    }
  });
});
