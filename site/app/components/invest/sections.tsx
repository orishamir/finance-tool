// A house on the index page: its name as a link to its page, and its record by id.
import type { InvestView, ProviderInfo } from "../../lib/invest";
import { brokeragePagePath } from "../../lib/site-paths";
import { TextLink } from "../kit";
import type { ReactElement } from "react";

export const providerName = (view: InvestView, id: string): ProviderInfo | undefined => view.providers.find((p) => p.id === id);

/** The house's name as a link to its page; `short` writes the short name (the rows of a list), the full name otherwise; `muted` in the muted ink (a step of the stairs that is not the account's). */
export function ProviderLink({ p, short, muted }: { readonly p: ProviderInfo; readonly short?: boolean; readonly muted?: boolean }): ReactElement {
  const name = short === true ? p.short : p.name;
  return p.hasPage ? (
    // on this page a house is a securities account: its name opens its company page at that account
    <TextLink to={brokeragePagePath(p.id)} tone={muted === true ? "muted" : "link"}>
      {name}
    </TextLink>
  ) : (
    <span className={muted === true ? "text-muted-foreground" : undefined}>{name}</span>
  );
}
