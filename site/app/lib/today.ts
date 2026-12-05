// The calendar date on the person's own clock (B13). `toISOString().slice(0, 10)` is the UTC date, which is
// yesterday's for three hours after local midnight in Israel; every date the device stamps (the export file name, "created
// on", "saved on", the choice note, a holding's statement day) comes from here instead.
import { isoDateOn, type IsoDate } from "@finance-tool/schema";

/** `YYYY-MM-DD` on the local calendar for `now` (default: this moment), as a calendar date. */
export function todayLocal(now: Date = new Date()): IsoDate {
  return isoDateOn(now);
}
