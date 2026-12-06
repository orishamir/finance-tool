// The component gallery (/kit): every component of the kit in its states. For builders and for reviewing the look; not in the menu, the
// search or the sitemap, and marked noindex.
import type { ReactElement } from "react";
import { useLoaderData } from "react-router";
import { kit as copy } from "../copy";
import { pageMeta, type MetaPlace } from "../lib/page-meta";
import { statementExamples } from "../lib/labels";
import { KitGallery } from "../components/kit/gallery";
import { FEE_WORDS_HELP } from "../components/kit";
import { PageShell } from "../components/shell";
import { keepDataOnSamePath } from "../lib/revalidate";

export const shouldRevalidate = keepDataOnSamePath;

export async function loader() {
  const { today, namedShipment } = await import("../lib/data.server");
  const { loadFunds } = await import("../lib/instruments.server");
  // the gallery's demos of a fund list's fee words (FeeWordsNote) state real rules: their heads, so each card opens by its own file
  const { heads } = namedShipment({ named: FEE_WORDS_HELP.rules, figured: [] });
  return { today: today(), statements: statementExamples(loadFunds()), heads };
}

export function meta({ location }: MetaPlace) {
  return [...pageMeta({ title: copy.gallery.title, description: copy.gallery.lede, location }), { name: "robots", content: "noindex" }];
}

export default function Kit(): ReactElement {
  const { today, statements, heads } = useLoaderData<typeof loader>();
  return (
    <PageShell current="other" data={{ rules: {}, heads, terms: {}, dimensions: {}, today }}>
      <KitGallery today={today} statements={statements} />
    </PageShell>
  );
}
