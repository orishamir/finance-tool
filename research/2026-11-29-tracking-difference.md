# What predicts an index fund's cost: the fee, the dividend tax, or its past gap (research, 29.11.2026)

Kept for the site's future "how to decide" pages. Nothing here is shown on the site yet. To cite any of it there, `guidelines/research.md` first asks for a kind for research sources in `docs/data-schema.md`, the schema and the check.

## Summary

- **The fee predicts best.** Among index funds on the same index, a fund's expense ratio is the strongest and most stable predictor of how far it will trail its index. The part of its past gap beyond the fee persists only weakly, about a quarter of it into the next period; the rest is noise. Choosing the cheapest fund beat a random choice; choosing by past gap did worse than choosing by fee. Evidence: single peer-reviewed studies, mostly US funds on US indexes; no umbrella review or meta-analysis was found.
- **For a fund holding foreign shares, the dividend tax weighs about as much as the fee.** European index funds and ETFs trailed their benchmarks by 0.5 to 1.5 points a year, and dividend withholding explained that at least as well as fees. Unlike the past gap, this cost is structural: the tax rules give it.
- **What it decided (founder, 29.11.2026):** a fund the person types is priced on its TER plus the dividend tax inside it from the rules (method F-107); the form does not ask for yearly returns.

## Findings

### Does a fund's past gap predict its future gap?

- **Elton, Gruber, Busse, "Are investors rational? Choices among index funds", Journal of Finance 59 (2004) 261–288.** 52 US S&P 500 index funds, 1996–2001. Working paper of October 2002 read; the published numbers may differ. [PDF](https://archive.nyu.edu/bitstream/2451/26489/2/02-45.pdf), library bfd2c94c92d25108.
  - Over 3-year windows the past gap predicts the next one (slope 0.777, R² 0.845), past expenses nearly as well (slope −0.999, R² 0.768) (Table 2, PDF p.30). Over 1-year windows expenses predict better than the past gap (R² 0.772 against 0.700; both together 0.798, with weight 0.284 on the past gap beyond fees) (Table 3, PDF p.31).
  - "lagged expenses have a higher association with future differential return (and alpha) than lagged values of either of these variables" (p.8).
  - The gap beyond fees regresses toward the mean: "the best estimate of future management skill is a fraction of its prior value" (p.11); it is "predictable in the long run, but only weakly predictable in the short run" (p.12).
- **Elton, Gruber, de Souza, "Passive mutual funds and ETFs: performance and comparison", Journal of Banking and Finance 106 (2019) 265–275.** 174 US passive ETFs and 396 index funds, each sharing its index with another fund, 1994–2016, foreign and bond indexes tracked from the US among them. [PDF](https://pages.stern.nyu.edu/~mgruber/pdfs/fbf19.pdf) (PDF page = printed page − 264), library 8d661d8eed9d95c8.
  - Choosing on past return after expenses gave results "not nearly as strong as those using either expense or expense adjusted by the predictable part of management performance … return not explained by the significant variables … has a large random component" (PDF p.9, printed p.273).
  - Adding the predictable structural parts to expenses improved the choice only slightly, not significantly (p.9).
- **Where they disagree:** over three-year windows the 2004 study finds the past gap the best single predictor; the 2019 study, choosing on one year across many indexes, finds it weaker than expenses. Both agree that over one year expenses predict better.

### How big are the parts?

- **The fee.** In the 2019 study, expenses lift the explained share of the gap from 35% to 73% for index funds; 1% more in fees means about 1.04% less return a year (1.26% for ETFs) (PDF p.6). "If we wish to explain returns with one variable, it is clearly expense ratios" (p.6). Before fees the average gap is about zero.
- **The dividend tax.** Blitz, Huij, Swinkels, "The performance of European index funds and exchange-traded funds", European Financial Management 18(4) (2012) 649–662, abstract read ([record](https://repub.eur.nl/pub/37685), library 67a1a6c9a7fb7819): "European index funds and exchange-traded funds underperform their benchmarks by 50 to 150 basis points per annum. The explanatory power of dividend withholding taxes as a determinant of this underperformance is at least on par with fund expenses." Blitz and Huij, Emerging Markets Review 13(2) (2012) 149–158, accepted manuscript ([PDF](https://repub.eur.nl/pub/32021/SSRN-id1757740.pdf), library 60bd227809d2f5c0): for emerging-markets ETFs, "Expenses contribute 62 basis points … while the estimated impact of dividend taxation is 29 basis points" (PDF p.16). Both measure against indexes netted at the highest non-treaty rates, as MSCI's and S&P's net indexes are (ETF-49, ETF-126).
- **Securities lending** (2019 study, US): 1% more lending income adds about 0.92% to an ETF's return; across the 90% range of lending, about 0.24% a year (PDF p.5).
- **Replication** (swap or physical): no peer-reviewed size found. Blitz and Huij found no significant difference between full and sampled replication; Broby and Spence 2020 (abstract only, library 1808bc302d547c1d) find the replication method a significant secondary factor after the TER.
- **Fund size:** not significant in the 2019 study.
- **A structural example:** SPY trailed the S&P 500 in every year 1993–1998, 0.18% of its 0.28% shortfall being its fee and the rest the dividends it held uninvested (Elton, Gruber, Comer, Li, Journal of Business 75 (2002); working paper, library 9d660a212e28a2f7).

### Is choosing by fee alone worse?

- 2019 study, US retail index funds: picking the lowest-fee fund earned 0.38% a year over a random pick, beat 82% of rivals and was the best 53% of the time; among ETFs it helped about 0.05% a year (p.8).
- Not tested anywhere found: choosing by TER alone among UCITS funds whose dividend tax differs by country. The European study suggests TER alone misses a cost of similar size (inference, not a finding).

## Not settled

- No persistence study of UCITS or Israeli funds' gaps.
- No peer-reviewed measure of the dividend-tax difference between Irish, Luxembourg and US funds.
- No research on Israeli tracking funds at all (their variable fee is tied to the tracking gap itself).
- Swap against physical: mixed, no sizes.

## For a future "how to decide" page (inference)

- "Look at the fee first" has research behind it, with the level said: single peer-reviewed studies, mostly US.
- "For a fund holding foreign shares, the tax inside it can matter as much as the fee" has one peer-reviewed European study behind it.
- "A fund that beat its index last year will again" does not.

## Leads (not cited)

Morningstar (2013, European ETFs: TER explained R² 0.505 of the gap); interactive investor on Irish against Luxembourg MSCI World ETFs; CXO Advisory's summary of Blitz, Huij, Swinkels; Quantpedia's pointer to Zheng 2021 (SSRN 3962470, no lasting advantage for swap ETFs); Fidelity's learning centre; Benefits Canada on Blocher and Whaley. Sites that refused scripted fetches are in `research/library/tried.jsonl` (29.11.2026).
