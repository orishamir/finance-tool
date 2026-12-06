// An idea guide's page (lib/idea-guides.ts): one route file for every idea guide, each at its own address (routes.ts gives each its own
// route id); the guide is the one whose route pattern matched.
import type { MetaDescriptor } from "react-router";
import type { ReactElement } from "react";
import { useLoaderData } from "react-router";
import type { Route } from "./+types/guide-idea";
import { ideaGuide as copy } from "../copy";
import { pageMeta } from "../lib/page-meta";
import { gershayim } from "../components/kit";
import { ideaGuideIds, type IdeaGuideId } from "../lib/idea-guides";
import { ideaContent } from "../content/guide/ideas";
import { IdeaGuide } from "../components/guide/idea-guide";
import { keepDataOnSamePath } from "../lib/revalidate";

/**
 * The idea guide a route pattern is for (`guide/<id>`, routes.ts): its last part. Every pattern routes.ts gives this file is an idea
 * guide's, so one that is not is a broken route table, never a reader's address.
 */
function ideaOf(pattern: string): IdeaGuideId {
  const last = pattern.replace(/\/+$/, "").split("/").pop() ?? "";
  const id = ideaGuideIds.find((x) => x === last);
  if (!id) throw new Error(`guide-idea: the route pattern ${pattern} is not an idea guide's (routes.ts gives this file only lib/idea-guides.ts's ids)`);
  return id;
}

export const shouldRevalidate = keepDataOnSamePath;

// the pattern, not the request's address: the pre-rendered page's data file is fetched at /guide/<id>.data, whose last part is no id
export async function loader({ pattern }: Route.LoaderArgs) {
  const { ideaGuideData } = await import("../lib/idea-guide.server");
  return ideaGuideData(ideaOf(pattern));
}

export function meta({ loaderData: data, location }: Route.MetaArgs): readonly MetaDescriptor[] {
  const page = data ? copy.pages[data.id] : null;
  return page ? pageMeta({ title: gershayim(page.name), description: gershayim(page.lede), location }) : [];
}

export default function GuideIdea(): ReactElement {
  const data = useLoaderData<typeof loader>();
  return <IdeaGuide content={ideaContent[data.id]} data={data} />;
}
