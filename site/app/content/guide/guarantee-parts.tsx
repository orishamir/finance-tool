// The state's guaranteed return on a comprehensive pension fund (PEN-18, which funds: PEN-69), in the words both guides that state it
// share, the pension fund's and the track guide's, so the two never say it differently: the share of assets it covers (70% of those
// standing against people entitled to a pension before 2004, 30% of the fund's other assets, s.34ב and s.34ג(ב)), the target, and that a
// return above the target on the covered part goes to the state's fund, so that part has a floor but not its gain.
import type { ReactElement } from "react";
import type { ReactNode } from "react";
import type { SiteValue } from "../../lib/value";
import { Num, Ruled, Term } from "../../components/provenance";

/**
 * "המדינה מבטיחה השלמת תשואה על חלק מהנכסים של הקרן: …", from the guarantee to the end of its sentences, inside the paragraph of the
 * guide that says it. `annuity` is the word "לקצבה" as the guide writes it: a `<Term>` where it is the term's first use on the page,
 * plain where the page opened it before (the content decides which use is the first, and the first-use check reads it there).
 */
export function StateGuarantee({ figure, annuity }: { readonly figure: (ruleId: string, name: string) => SiteValue; readonly annuity: ReactNode }): ReactElement {
  return (
    <>
      <Ruled id={["PEN-18", "PEN-69"]}>המדינה מבטיחה</Ruled> <Term id="השלמת תשואה">השלמת תשואה</Term> על חלק מהנכסים של הקרן: <Num value={figure("PEN-18", "guaranteed_share_existing_entitled")} /> מהנכסים שעומדים מול ההתחייבויות למי שכבר היה זכאי {annuity} מקרן כזו לפני <bdi>2004</bdi>, ו־<Num value={figure("PEN-18", "guaranteed_share")} /> משאר הנכסים. היעד הוא <Num value={figure("PEN-18", "target_return")} /> בשנה מעל עליית המדד, ותשואה מעל היעד על החלק הזה עוברת לקרן של המדינה.
    </>
  );
}
