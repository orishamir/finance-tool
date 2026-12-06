// The period a yearly amount in guide prose is for, after the amount: "(הסכומים של 2026)", "(הסכומים לשנים 2025 עד 2027)" for an amount
// frozen to a year's end, "(הסכום מ־01.04.2026 עד 31.03.2027)" for one valid between two dates. A ceiling or a grant that changes never
// reads as always true; an amount not tied to a period shows nothing.
import type { ReactElement } from "react";
import { guideYear as copy } from "../../copy";
import { figurePeriod, type SiteValue } from "../../lib/value";

export function YearOf({ v, plural = false }: { readonly v: SiteValue | null; readonly plural?: boolean }): ReactElement | null {
  const p = v ? figurePeriod(v) : null;
  if (!p) return null;
  const what = plural ? copy.many : copy.one;
  return (
    <>
      {" "}
      ({what}{" "}
      {p.kind === "year" ? (
        <>
          {copy.of} <bdi dir="ltr">{p.year}</bdi>
        </>
      ) : p.kind === "years" ? (
        <>
          {copy.years} <bdi dir="ltr">{p.from}</bdi> {copy.to} <bdi dir="ltr">{p.to}</bdi>
        </>
      ) : (
        <>
          {copy.from}
          <bdi dir="ltr">{p.from}</bdi> {copy.to} <bdi dir="ltr">{p.to}</bdi>
        </>
      )}
      )
    </>
  );
}
