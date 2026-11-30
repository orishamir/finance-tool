// The fund panel's preview while the page's worker has not yet answered for the draft as it stands: the row of the last answer stays, drawn
// whole from the draft it answered, never that answer under the newer draft's name. Rendered with the worker's hook answering for an older
// draft: the modules are loaded afresh with it in place (the fast tests share their modules).
import { createElement } from "react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { FundDraft } from "../../lib/custom-entries";

describe("the fund preview before the answer for the draft as it stands comes", () => {
  const drawn: { older: string; newerHeld: string; newer: string; olderName: string; newerName: string } = { older: "", newerHeld: "", newer: "", olderName: "קרן ישנה", newerName: "קרן חדשה" };
  beforeAll(async () => {
    vi.resetModules();
    // what the hook answers in place of the worker: the answer to an older request, while one is set
    let held: unknown = null;
    vi.doMock("../../lib/invest-run", async (importOriginal) => {
      const real = await importOriginal<typeof import("../../lib/invest-run")>();
      return { ...real, useFundWayRun: (asked: Parameters<typeof real.useFundWayRun>[0]) => (held as ReturnType<typeof real.useFundWayRun>) ?? real.useFundWayRun(asked) };
    });
    const f = await import("./render-fixtures");
    const { FundPreview } = await import("./custom-entries");
    const { fundDraftOf, fundFromDraft } = await import("../../lib/custom-entries");
    const { indexById } = await import("../../lib/invest");
    const { work } = await import("../../lib/invest-work");
    const sp500 = indexById(f.bundle, "index-sp500");
    if (!sp500) throw new Error("no S&P 500");
    const world = { wb: f.bundle, bundle: f.bundle, index: sp500, plan: f.plan, view: work.view(f.bundle, { index: sp500, plan: f.plan, yourBroker: null }), customs: [], pair: { kind: "headline" as const }, today: f.t };
    const draftOf = (name: string, fixed: number): FundDraft => ({ ...fundDraftOf(null, { buyAt: "tase", country: "US" }), buyAt: "tase", name, fixed, variable: 0, trustee: 0, payout: "accumulating", hedged: false, tracking: "physical" });
    const older = draftOf(drawn.olderName, 0.05);
    const newer = draftOf(drawn.newerName, 0.6);
    const draw = (draft: FundDraft) => f.shown(f.html(createElement(FundPreview, { draft, index: sp500, world, editing: null, today: f.t })));
    drawn.older = draw(older);
    drawn.newer = draw(newer);
    // the request the preview made for the older draft, and the worker's answer to it
    if (!older.buyAt) throw new Error("the older draft has no place");
    const fund = fundFromDraft({ ...older, buyAt: older.buyAt, hedged: false }, "custom-fund-preview", sp500.id, f.t, sp500.exposure?.currency ?? null);
    const ask = { index: sp500, plan: f.plan, yourBroker: null, fund, customs: [], editing: null, address: null, today: f.t };
    held = { asked: { bundle: f.bundle, ask, draft: older, world }, answer: work.way(f.bundle, ask) };
    drawn.newerHeld = draw(newer);
    vi.doUnmock("../../lib/invest-run");
    vi.resetModules();
  }, 120_000);

  it("the two drafts' rows differ", () => {
    expect(drawn.older).toContain(drawn.olderName);
    expect(drawn.newer).toContain(drawn.newerName);
    expect(drawn.newer).not.toBe(drawn.older);
  });

  it("the row of the older draft's answer stays whole until the newer draft's answer comes", () => {
    expect(drawn.newerHeld).toBe(drawn.older);
  });
});
