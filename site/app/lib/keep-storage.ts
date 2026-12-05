// The site asks the browser once to keep its storage (`navigator.storage.persist()`), after the person's first saved edit or export:
// only then is there something of theirs to keep, and a browser that asks the person (Firefox shows a prompt) asks about something they
// just did. That it has asked is kept on the device, so the question is never put again on a later visit; where the device keeps nothing,
// it is asked once per load. The browser's answer changes nothing on the page: the export file stays the backup.

import { andThen } from "@finance-tool/schema";
import { readStorage, storeOf, writeStorage } from "./edge";

/** The device's note that the site has asked; a flag outside the saved state, never exported. */
const ASKED_KEY = "mekor.v2.storage-asked";
let askedThisLoad = false;

function askedBefore(): boolean {
  const read = andThen(storeOf("local"), (s) => readStorage(s, ASKED_KEY));
  return read.ok && read.value !== null;
}

function noteAsked(): void {
  const wrote = andThen(storeOf("local"), (s) => writeStorage(s, ASKED_KEY, "1"));
  // the device keeps nothing: asked again on the next load, where there is a saved edit or an export again
  if (!wrote.ok) console.error(wrote.error);
}

/** Asks the browser to keep the site's storage, unless the site has asked before on this device or the browser has no such call. */
export function askToKeepStorage(): void {
  if (askedThisLoad || typeof navigator === "undefined" || typeof navigator.storage?.persist !== "function") return;
  askedThisLoad = true;
  if (askedBefore()) return;
  noteAsked();
  // refused, or the browser would not say: nothing changes
  navigator.storage
    .persisted()
    .then((kept) => kept || navigator.storage.persist())
    .catch((e: unknown) => console.error(e));
}
