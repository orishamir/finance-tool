// The title a rule shows in lists and on cards (F4): the record's Hebrew title, else the first sentence of its Hebrew text with its
// figure slots written as the page shows them, else the English title.
import type { RuleRecord } from "@finance-tool/schema";
import { slotsAsText, type SlotSource } from "./figure-slots";
import { defined } from "@finance-tool/schema";

export interface ShownTitle {
  readonly text: string;
  /** True when only the English title is left, so the page isolates it as left to right text. */
  readonly english: boolean;
}

/** The first sentence of a Hebrew text: up to the first full stop, question or exclamation mark followed by a space (so "0.8" stays whole). */
export function firstSentence(text: string): string {
  const t = text.trim();
  const m = /^(.+?[.!?])(?:\s|$)/su.exec(t);
  return (m ? defined(m[1], "m[1] is there") : t).replace(/[.]$/, "");
}

export function ruleTitle(rule: Pick<RuleRecord, "title" | "title_he" | "text_he">, slots: SlotSource): ShownTitle {
  if (rule.title_he !== undefined && rule.title_he !== "") return { text: rule.title_he, english: false };
  if (rule.text_he !== undefined && rule.text_he !== "") return { text: firstSentence(slotsAsText(rule.text_he, slots)), english: false };
  return { text: rule.title, english: true };
}
