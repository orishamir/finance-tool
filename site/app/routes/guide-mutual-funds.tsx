// The guide page on funds of every kind (D55): prose only, no product id and no comparison option. It explains what a fund is
// under the law and the kinds the money-market guides and the indices page build on.
import type { MetaDescriptor } from "react-router";
import type { ReactElement } from "react";
import { useLoaderData } from "react-router";
import { invest, limitedBondFund, mutualFunds as copy } from "../copy";
import { pageMeta, type MetaPlace } from "../lib/page-meta";
import { Cost, Kinds, Safety, Tax, Trade, What, termIds } from "../content/guide/mutual-funds";
import { RelatedProducts } from "../components/guide/sections";
import { ProseGuide } from "../components/guide/prose-guide";
import { guidePath, INDICES_PATH } from "../lib/site-paths";
import { keepDataOnSamePath } from "../lib/revalidate";

/** The guides this page leads on to: the money-market funds, the limited-period bond fund and the account the units are held in. */
const relatedIds = ["money-market-fund-daily", "money-market-fund-renewable", "brokerage-account"];

export const shouldRevalidate = keepDataOnSamePath;

export async function loader() {
  const [{ proseGuideData }, { loadProducts }] = await Promise.all([import("../lib/prose-guide.server"), import("../lib/data.server")]);
  const products = loadProducts();
  // the daily money-market fund's first name is the kind's ("קרן כספית"); its second says which of the two it is
  const nameOf = (id: string): string => {
    const names = products.find((p) => p.id === id)?.names.he ?? [id];
    return (id === "money-market-fund-daily" ? names[1] : names[0]) ?? id;
  };
  const related = relatedIds.map((id) => ({ href: guidePath(id), label: nameOf(id) }));
  return { ...proseGuideData({ content: "mutual-funds", termIds, product: "brokerage-account" }), related };
}

export function meta({ location }: MetaPlace): readonly MetaDescriptor[] {
  return pageMeta({ title: copy.title, description: copy.lede, location });
}

export default function GuideMutualFunds(): ReactElement {
  const data = useLoaderData<typeof loader>();
  const related = [...data.related.slice(0, 2), { href: "/guide/limited-bond-fund", label: limitedBondFund.title }, ...data.related.slice(2), { href: INDICES_PATH, label: invest.nav }];
  return (
    <ProseGuide copy={copy} data={data} body={(figure) => ({ what: <What />, kinds: <Kinds figure={figure} />, trade: <Trade figure={figure} />, cost: <Cost figure={figure} />, safety: <Safety figure={figure} />, tax: <Tax figure={figure} /> })}>
      <RelatedProducts items={related} />
    </ProseGuide>
  );
}
