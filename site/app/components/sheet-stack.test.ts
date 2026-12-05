// The open sheets show one at a time, and the one under the top is closed as a dialog so the browser's close request reaches the top one
// only; a window stays shown under the sheets opened from it (guidelines/design.md, "A sheet"). The dialogs are stand-ins the test drives
// by hand.
import { beforeEach, describe, expect, it, vi } from "vitest";

function fakeDialog(inside: readonly object[] = []) {
  return {
    open: false,
    isConnected: true,
    showModal() {
      this.open = true;
    },
    close() {
      this.open = false;
    },
    contains: (el: unknown) => inside.includes(el as object),
  };
}

/** Each stand-in opener's `focus`, kept apart from it to be asked whether it was called. */
const focuses = new Map<unknown, ReturnType<typeof vi.fn>>();
const opener = () => {
  const focus = vi.fn();
  const el = { isConnected: true, focus } as unknown as HTMLElement;
  focuses.set(el, focus);
  return el;
};
const sheet = (o: HTMLElement | null = opener(), inside: readonly object[] = []) => ({ dialog: fakeDialog(inside) as unknown as HTMLDialogElement, close: vi.fn(), opener: o });
const win = (o: HTMLElement | null = opener(), inside: readonly object[] = []) => ({ ...sheet(o, inside), kind: "window" as const, onCover: vi.fn() });

let stack: typeof import("./sheet-stack");

beforeEach(async () => {
  vi.resetModules();
  stack = await import("./sheet-stack");
});

describe("the open sheets", () => {
  it("show one at a time: a sheet opened over another closes it as a dialog, and it comes back with the focus on what opened the top one", () => {
    const a = sheet();
    const b = sheet();
    stack.pushSheet(a);
    a.dialog.showModal();
    stack.pushSheet(b);
    expect(a.dialog.open).toBe(false);
    expect(stack.isCovered(a)).toBe(true);
    expect(stack.coversOther(b)).toBe(true);
    expect(stack.coversOther(a)).toBe(false);
    stack.dropSheet(b);
    expect(a.dialog.open).toBe(true);
    expect(focuses.get(b.opener)).toHaveBeenCalled();
    expect(stack.isCovered(a)).toBe(false);
  });

  it("bring back a sheet they uncover only while it is still on the page", () => {
    const a = sheet();
    const b = sheet();
    stack.pushSheet(a);
    stack.pushSheet(b);
    (a.dialog as unknown as { isConnected: boolean }).isConnected = false;
    stack.dropSheet(b);
    expect(a.dialog.open).toBe(false);
  });

  it("pass a close request that reaches a sheet already leaving to the one under it", () => {
    const a = sheet();
    const b = sheet();
    stack.pushSheet(a);
    stack.pushSheet(b);
    stack.closeUnder(b);
    expect(a.close).toHaveBeenCalledOnce();
    stack.closeUnder(a);
    expect(b.close).not.toHaveBeenCalled();
  });

  it("closed under the top one, give the top one their opener in place of the one inside them, and the focus goes there at the end", () => {
    const chip = opener();
    const a = sheet(opener(), [chip]);
    const b = sheet(chip);
    stack.pushSheet(a);
    a.dialog.showModal();
    stack.pushSheet(b);
    stack.dropSheet(a);
    expect(a.dialog.open).toBe(false);
    expect(stack.coversOther(b)).toBe(false);
    stack.dropSheet(b);
    expect(focuses.get(chip)).not.toHaveBeenCalled();
    expect(focuses.get(a.opener)).toHaveBeenCalled();
  });
});

describe("a window the person works in", () => {
  it("stays open and shown under a sheet opened from it, told nothing to keep, with no back arrow on the sheet", () => {
    const mark = opener();
    const w = win(opener(), [mark]);
    const a = sheet(mark);
    stack.pushSheet(w);
    w.dialog.showModal();
    stack.pushSheet(a);
    a.dialog.showModal();
    expect(w.dialog.open).toBe(true);
    expect(w.onCover).not.toHaveBeenCalled();
    expect(stack.isCovered(w)).toBe(true);
    expect(stack.overWindow(a)).toBe(true);
    expect(stack.coversOther(a)).toBe(false);
  });

  it("is where closing the sheet returns: still open, the focus on the mark inside it that opened the sheet", () => {
    const mark = opener();
    const w = win(opener(), [mark]);
    const a = sheet(mark);
    stack.pushSheet(w);
    w.dialog.showModal();
    stack.pushSheet(a);
    a.dialog.showModal();
    a.dialog.close();
    stack.dropSheet(a);
    expect(w.dialog.open).toBe(true);
    expect(stack.isCovered(w)).toBe(false);
    expect(focuses.get(mark)).toHaveBeenCalled();
    expect(focuses.get(w.opener)).not.toHaveBeenCalled();
    expect(w.close).not.toHaveBeenCalled();
  });

  // A close request (Escape, the phone's Back) reaches the top modal dialog only: the browser sends it, and the window under the sheet is
  // not its target. What the stack decides is where a second request goes when it reaches a sheet already leaving (Sheet.tsx's cancel
  // handler calls `closeUnder`): the browser's own requests are sent by the layout check's window check (kit-input-check.mjs).
  it("is not closed by a second close request that reaches the sheet over it while that sheet leaves", () => {
    const mark = opener();
    const w = win(opener(), [mark]);
    const a = sheet(mark);
    stack.pushSheet(w);
    w.dialog.showModal();
    stack.pushSheet(a);
    a.dialog.showModal();
    stack.closeUnder(a);
    expect(w.close).not.toHaveBeenCalled();
    expect(w.dialog.open).toBe(true);
  });

  it("lets a second close request on a sheet that took another's place over it close that sheet, and stop there", () => {
    const w = win();
    const a = sheet();
    const b = sheet();
    stack.pushSheet(w);
    w.dialog.showModal();
    stack.pushSheet(a);
    a.dialog.showModal();
    stack.pushSheet(b);
    stack.closeUnder(b);
    expect(a.close).toHaveBeenCalledOnce();
    expect(w.close).not.toHaveBeenCalled();
  });

  it("closed under a sheet opened from it, hands that sheet its own opener, where the focus goes once the sheet closes", () => {
    const mark = opener();
    const w = win(opener(), [mark]);
    const a = sheet(mark);
    stack.pushSheet(w);
    w.dialog.showModal();
    stack.pushSheet(a);
    a.dialog.showModal();
    w.dialog.close();
    stack.dropSheet(w);
    expect(a.dialog.open).toBe(true);
    expect(stack.overWindow(a)).toBe(false);
    a.dialog.close();
    stack.dropSheet(a);
    expect(focuses.get(mark)).not.toHaveBeenCalled();
    expect(focuses.get(w.opener)).toHaveBeenCalled();
  });

  it("opened from another window (the index's form from the fund's panel), leaves that one open behind it and returns to it", () => {
    const line = opener();
    const fund = win(opener(), [line]);
    const form = win(line);
    stack.pushSheet(fund);
    fund.dialog.showModal();
    stack.pushSheet(form);
    form.dialog.showModal();
    expect(fund.dialog.open).toBe(true);
    expect(fund.onCover).not.toHaveBeenCalled();
    expect(stack.coversOther(form)).toBe(false);
    expect(stack.overWindow(form)).toBe(true);
    form.dialog.close();
    stack.dropSheet(form);
    expect(fund.dialog.open).toBe(true);
    expect(focuses.get(line)).toHaveBeenCalled();
  });

  it("keeps a sheet opened from a sheet over it one at a time: the second takes the first's place, with a back arrow to it, over the window still and dimming it", () => {
    const mark = opener();
    const w = win(opener(), [mark]);
    const a = sheet(mark);
    const b = sheet();
    stack.pushSheet(w);
    w.dialog.showModal();
    stack.pushSheet(a);
    a.dialog.showModal();
    stack.pushSheet(b);
    b.dialog.showModal();
    expect(a.dialog.open).toBe(false);
    expect(w.dialog.open).toBe(true);
    expect(stack.coversOther(b)).toBe(true);
    // the window still shows behind the second sheet: its backdrop dims it too
    expect(stack.overWindow(b)).toBe(true);
    expect(stack.windowUnder(b)).toBe(w.dialog);
    b.dialog.close();
    stack.dropSheet(b);
    expect(a.dialog.open).toBe(true);
    expect(stack.overWindow(a)).toBe(true);
    a.dialog.close();
    stack.dropSheet(a);
    expect(w.dialog.open).toBe(true);
    expect(focuses.get(mark)).toHaveBeenCalled();
  });

  it("is not the sheet over a part of it: only a sheet open over the part, not holding it, is", () => {
    const columns = {};
    const w = win(opener(), [columns]);
    stack.pushSheet(w);
    w.dialog.showModal();
    expect(stack.sheetOver(columns as Element)).toBeNull();
    const menu = sheet();
    stack.pushSheet(menu);
    menu.dialog.showModal();
    expect(stack.sheetOver(columns as Element)).toBe(menu.dialog);
    menu.dialog.close();
    stack.dropSheet(menu);
    expect(stack.sheetOver(columns as Element)).toBeNull();
    expect(stack.sheetOver(null)).toBeNull();
  });

  it("lets the keys pressed reach a part of it until a sheet opens over it", () => {
    const columns = {} as Element;
    expect(stack.keysReach(columns)).toBe(true);
    const w = win(opener(), [columns]);
    stack.pushSheet(w);
    w.dialog.showModal();
    expect(stack.keysReach(columns)).toBe(true);
    const menu = sheet();
    stack.pushSheet(menu);
    menu.dialog.showModal();
    expect(stack.keysReach(columns)).toBe(false);
    expect(stack.keysReach(null)).toBe(false);
    menu.dialog.close();
    stack.dropSheet(menu);
    expect(stack.keysReach(columns)).toBe(true);
  });
});
