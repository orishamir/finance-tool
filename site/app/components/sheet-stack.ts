// The open sheets (guidelines/design.md, "A sheet"). Each open sheet is a layer of one of two kinds:
// - A sheet: one is shown at a time. A sheet opened while another is open (a term or a rule tapped inside it, a question it asks) takes its
//   place: the one under it is closed as a dialog, so the browser's close request (Escape, the phone's Back) goes to the top sheet only, and
//   it is kept as it was (its scroll too) until the top one closes. It then comes back as a modal dialog, with the focus on what opened the
//   top one.
// - A window: a large dialog the person works in (the deal editor). A sheet opened from it opens on top and leaves it open: the browser keeps
//   it shown under the top modal dialog, dimmed by that dialog's backdrop and inert, with its scroll, its state and its focus point as they
//   were. The close request goes to the top modal dialog only, so Escape, Back and the X close the sheet alone, and the focus goes back to
//   what opened it inside the window.
// Which kind a layer is, its owner says (`kind`); the stack never guesses it from the page.

/** What an open layer is: a sheet, shown one at a time, or a window, which stays shown under the sheets opened from it. */
export type LayerKind = "sheet" | "window";

/** An open sheet as the stack knows it. */
export interface StackedSheet {
  readonly dialog: HTMLDialogElement;
  /** A sheet unless its owner says it is a window. */
  readonly kind?: LayerKind;
  /** Closes it as its X does (its owner's `onClose`). */
  readonly close: () => void;
  /** What had the focus, or what the sheet opened from, when it opened: it gets the focus back when the sheet closes. */
  opener: HTMLElement | null;
  /** Where the focus goes when the sheet closes and its opener has left the page (a row deleted from inside the sheet). */
  readonly focusAfter?: () => HTMLElement | null;
  /** Another sheet is about to cover it: what it must keep while hidden (its scroll) is read now. A window is never hidden, so never told. */
  readonly onCover?: () => void;
  /** It shows again, uncovered: what it kept is put back. */
  readonly onUncover?: () => void;
}

const layers: StackedSheet[] = [];
const watchers = new Set<() => void>();

const emit = (): void => {
  for (const w of watchers) w();
};

/** Watches the stack: what `isCovered`, `coversOther` and `overWindow` say may have changed. */
export function watchSheets(onChange: () => void): () => void {
  watchers.add(onChange);
  return () => watchers.delete(onChange);
}

/** Whether a sheet is open, shown or covered. */
export const anySheet = (): boolean => layers.length > 0;

const at = (s: StackedSheet | null): number => (s === null ? -1 : layers.indexOf(s));
const isWindow = (s: StackedSheet | undefined): boolean => s?.kind === "window";

/** Whether `s` is open under another layer: a sheet hidden until that one closes, a window shown dimmed and inert behind it. */
export const isCovered = (s: StackedSheet | null): boolean => {
  const i = at(s);
  return i >= 0 && i < layers.length - 1;
};

/** Whether `s` is open over a sheet it took the place of, so its back arrow goes back to that one. Over a window, its X is the way back. */
export const coversOther = (s: StackedSheet | null): boolean => {
  const i = at(s);
  return i > 0 && !isWindow(layers[i - 1]);
};

/**
 * The nearest window under `s`, anywhere below it (a sheet that took another's place over a window is still over it): it shows behind `s`,
 * so `s`'s backdrop dims it whatever its own look leaves undimmed, and a card beside its anchor is placed within it.
 */
export const windowUnder = (s: StackedSheet | null): HTMLDialogElement | null => {
  const i = at(s);
  for (let j = i - 1; j >= 0; j--) if (isWindow(layers[j])) return layers[j]?.dialog ?? null;
  return null;
};

/** Whether `s` is open over a window, anywhere below it. */
export const overWindow = (s: StackedSheet | null): boolean => windowUnder(s) !== null;

/**
 * The sheet open over `el`, a part of the page or of a window: the top layer, when it does not hold `el`. A window that holds `el` is not
 * over it, so a change made from a sheet's menu waits for that sheet to close, never for the window around the part it changes.
 */
export function sheetOver(el: Element | null): HTMLDialogElement | null {
  const top = layers.at(-1);
  return top && el && !top.dialog.contains(el) ? top.dialog : null;
}

/**
 * Whether the keys pressed on the page reach `el`, a part of the page or of a window: no sheet is open over it (a window that holds it is
 * not over it). Where `el` is not on the page, any open sheet stops them.
 */
export const keysReach = (el: Element | null): boolean => (el ? sheetOver(el) === null : !anySheet());

/**
 * A layer opens. A sheet shown until now is read for what it keeps and closed as a dialog, so it gets no close request while covered; a
 * window stays open under it.
 */
export function pushSheet(s: StackedSheet): void {
  const under = layers.at(-1);
  if (under && !isWindow(under) && under.dialog.open) {
    under.onCover?.();
    under.dialog.close();
  }
  layers.push(s);
  emit();
}

/**
 * A close request reached `s` while it is already leaving (a second Escape or Back during its closing animation): it is meant for the sheet
 * under it, which closes too. A window under it stays: it closes only by its own X, or by a close request when it is the top layer itself,
 * so a quick second request never loses what was typed in it.
 */
export function closeUnder(s: StackedSheet): void {
  const under = layers[at(s) - 1];
  if (under && !isWindow(under)) under.close();
}

/**
 * A layer has closed (its X, Escape or the phone's Back, its backdrop, its owner) or left the page: it leaves the stack. Where it was on
 * top, the layer under it shows as it was (a sheet comes back as a modal dialog; a window never left), and what opened it gets the focus.
 * Where it was covered, the layer over it takes its opener in place of one inside it.
 */
export function dropSheet(s: StackedSheet): void {
  const i = at(s);
  if (i < 0) return;
  layers.splice(i, 1);
  const above = layers[i];
  if (above) {
    if (above.opener && s.dialog.contains(above.opener)) above.opener = s.opener;
  } else {
    const under = layers.at(-1);
    if (under && under.dialog.isConnected && !under.dialog.open) {
      under.dialog.showModal();
      under.onUncover?.();
    }
    if (s.opener?.isConnected === true) s.opener.focus({ preventScroll: true });
    else s.focusAfter?.()?.focus({ preventScroll: true });
  }
  emit();
}
