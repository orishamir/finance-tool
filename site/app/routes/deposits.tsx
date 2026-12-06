// "פיקדונות בכל הבנקים" (D92): every bank's standard shekel deposits side by side, by term, amount and kind of rate, with a chart of the
// highest rate in each term over the list and a grid of the banks by the eight terms (F-108). Its place on the site (the menu item, the tab beside the companies and the tracks) is `DEPOSITS_PLACE`.
import type { MetaDescriptor } from "react-router";
import type { ReactElement } from "react";
import { useLoaderData } from "react-router";
import { depositBrowser as copy } from "../copy";
import { pageMeta, type MetaPlace } from "../lib/page-meta";
import { DepositBrowser } from "../components/deposits/browser";
import { HELP_TERMS, KIND_TERMS } from "../lib/deposit-browser";
import { CompanyTabs, DEPOSITS_PLACE } from "../components/decoder/company-tabs";
import { Ruled } from "../components/provenance";
import { PageShell } from "../components/shell";
import { PageHead } from "../components/kit";
import { keepDataOnSamePath } from "../lib/revalidate";

export const shouldRevalidate = keepDataOnSamePath;

export async function loader() {
  const { buildDepositBrowser, depositBrowserRuleIds } = await import("../lib/deposit-browser.server");
  const { loadRules, termsFor, namedShipment } = await import("../lib/data.server");
  const data = buildDepositBrowser();
  const all = loadRules();
  // the rules the figures, the labels and the line's words open, and the cards behind the "?" of the column heads and of the kind of rate,
  // in their deposit sense, with the rules they cite
  const terms = termsFor([...Object.values(HELP_TERMS), ...KIND_TERMS], "bank-deposit");
  const wanted = new Set(depositBrowserRuleIds(data));
  for (const term of Object.values(terms)) for (const id of term.ruleIds) wanted.add(id);
  // of each, what the first view shows: its head; its card comes from its own file when it opens
  return { data, ...namedShipment({ named: wanted, figured: [] }, all), terms };
}

export function meta({ location }: MetaPlace): readonly MetaDescriptor[] {
  return pageMeta({ title: copy.title, description: `${copy.lead.before} ${copy.lead.stated}${copy.lead.after}`, location });
}

export default function Deposits(): ReactElement {
  const { data, heads, figures, terms } = useLoaderData<typeof loader>();
  return (
    <PageShell current={DEPOSITS_PLACE.menu} data={{ rules: {}, heads, figures, terms, dimensions: {}, today: data.today }}>
      <div className="flex flex-col gap-5 lg:gap-6">
        <PageHead tabs={DEPOSITS_PLACE.tab && <CompanyTabs current="deposits" />} title={copy.title} lede={<>{copy.lead.before} <Ruled id={["BANK-13", "BANK-50"]}>{copy.lead.stated}</Ruled>{copy.lead.after}</>} />
        <DepositBrowser data={data} />
      </div>
    </PageShell>
  );
}
