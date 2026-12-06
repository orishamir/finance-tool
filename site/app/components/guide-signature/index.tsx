// The "what makes it different" block of a guide page (D29): the frame (title, the one question, the visual, the nearest alternative,
// the old illustrative timeline folded below) and the registry from wrapper id to its visual. A wrapper not in the registry has no
// block and keeps its timeline open where it was (bank deposit, money-market fund with a renewable term, investment provident fund,
// brokerage account, child savings, IRA study fund, IRA provident). A beginner guide (D122) shows its visual alone, as its one chart
// (`SignatureCard`), with no alternative and no timeline.
// Builder G2 adds its visuals to `signatureRegistry` (and its data builders to `builders` in lib/guide-signature.server.ts).
import type { ComponentType, ReactNode, ReactElement } from "react";
import { guidePath } from "../../lib/site-paths";
import { guideSignature as copy } from "../../copy";
import type { SignatureData } from "../../lib/guide-signature";
import { Card, Disclosure, TextLink } from "../kit";
import { CurrentAccountVisual } from "./current-account";
import { GovernmentBondVisual } from "./government-bond";
import { KerenHishtalmutVisual } from "./keren-hishtalmut";
import { PensionVisual } from "./pension";
import { SigQuestion, type VisualProps } from "./kit";
import { MakamVisual } from "./makam";
import { MoneyMarketDailyVisual } from "./money-market-daily";
import { SavingsPlanVisual } from "./savings-plan";
import { ToolBoundary } from "../tool-boundary";
import { useInputs } from "../../lib/inputs";
import { defined } from "@finance-tool/schema";

export const signatureRegistry: Readonly<Record<string, ComponentType<VisualProps>>> = {
  "current-account": CurrentAccountVisual,
  "savings-plan": SavingsPlanVisual,
  "money-market-fund-daily": MoneyMarketDailyVisual,
  makam: MakamVisual,
  "government-bond": GovernmentBondVisual,
  "keren-hishtalmut": KerenHishtalmutVisual,
  "pension-comprehensive": PensionVisual,
  "provident-for-annuity": PensionVisual,
};

export const hasSignatureVisual = (id: string, data: SignatureData | null): data is SignatureData => Boolean(data) && id in signatureRegistry && id in copy.pages;

/** Title of the section, "מה מייחד …". */
export const signatureTitle = (id: string): string => `${copy.titleBefore} ${defined(copy.pages[id], "id is inside copy.pages").name}`;

/**
 * A guide's visual in its card, with its own error boundary: the same card on a product guide and a beginner guide. The question is the
 * card's title, which the visual draws with the catches its figures share (`SigView`); the boundary keeps it above its notice.
 */
export function SignatureCard({ id, data, today }: { readonly id: string; readonly data: SignatureData; readonly today: string }): ReactElement {
  const Visual = signatureRegistry[id];
  const page = copy.pages[id];
  if (!Visual || !page) throw new Error(`guide ${id} has no visual in signatureRegistry or no words in guideSignature.pages`);
  // a visual reads the guide's fields kept on the device: other fields try it again, and its notice offers to put them back
  const { state, resetAll } = useInputs();
  return (
    <Card data-wide className="flex flex-col gap-4">
      <ToolBoundary resetKey={JSON.stringify(state)} onReset={resetAll} head={<SigQuestion question={page.question} />}>
        <Visual data={data} today={today} question={page.question} />
      </ToolBoundary>
    </Card>
  );
}

export function SignatureFrame({ id, data, today, timeline }: { readonly id: string; readonly data: SignatureData; readonly today: string; readonly timeline: ReactNode }): ReactElement {
  const page = defined(copy.pages[id], "id is inside copy.pages");
  return (
    <>
      {/* the question is the card's title: outside the card it read as a second heading under the section's on a phone */}
      <SignatureCard id={id} data={data} today={today} />
      {page.altId ? (
        <p className="text-sm max-w-measure">
          {copy.altBefore} <span className="font-medium">{page.alt}</span>. {page.altLine}{" "}
          <TextLink to={guidePath(page.altId)}>
            {copy.altLinkBefore} {page.alt}
          </TextLink>
        </p>
      ) : (
        // a product the visual sets against nothing outside pensions (pension saving is required of the salaried and the self-employed, PEN-01, PEN-07): only the page's own line
        page.altLine && <p className="text-sm max-w-measure">{page.altLine}</p>
      )}
      {timeline && (
        <Card data-wide pad="none" className="px-4 py-1 md:px-6">
          <Disclosure label={<span className="font-medium">{copy.timeline.summary}</span>} openLabel={<span className="font-medium">{copy.timeline.hide}</span>} summaryClassName="justify-between">
            <div className="flex flex-col gap-4 pb-4">
              <p className="text-sm text-muted-foreground max-w-measure">{copy.timeline.lead}</p>
              {timeline}
            </div>
          </Disclosure>
        </Card>
      )}
    </>
  );
}
