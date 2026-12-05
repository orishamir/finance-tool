// A list of names after its lead (`NameList`): the list sets the colon after the lead, so no lead it is given ends with one of its own.
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { invest as copy } from "../../copy";
import { NameList } from "./name-list";

const leads = { incomplete: copy.customEntries.incomplete.lead, indexChanged: copy.customEntries.indexChanged.lead };

describe("a name list's lead", () => {
  it.each(Object.entries(leads))("%s: one colon before the names", (_, lead) => {
    const html = renderToString(createElement(NameList, { lead, items: [{ name: "Xtrackers", id: "f", onOpen: () => undefined }] }));
    expect(html).not.toMatch(/:\s*:/);
    expect(lead.trimEnd().endsWith(":")).toBe(false);
  });
});
