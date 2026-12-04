# Golden scenarios: independent workings

Written 2026-10-22 as an independent check of `tests/golden/scenarios.md`, at the founder's request.

## How this was done

- Every formula was derived from the `il-finance` rule base (`.claude/skills/il-finance/references/`, all rules checked 2026-10-22). `docs/method.md` was used only for what each output means, the comparison basis (B1 to B3) and the default assumptions (A-nn).
- All arithmetic is in [`expected_calc.py`](expected_calc.py) (Python 3, standard library only). Run `python3 tests/golden/expected_calc.py` from the repository root. It rewrites the generated part of this file and the "Independent check" line under each scenario's "Expected" in `scenarios.md`. Full precision throughout; figures are rounded to two decimals for display only.
- No scenario input was changed. Where an input is missing, the scenario says so and the question is listed below. Where a rule is open, the number is not computed.
- Each step in the scenario sections names the rule it uses, linked to that rule's first source. The full list of rules is at the end.
- Where my formula differs from `docs/method.md`, I did not pick a side. Both versions are listed under "Differences" and, where both can be computed, the scenario gives both results. Those scenarios are marked "pending".

## Conventions: modelling choices no rule decides

These are not rules. The first four come from the scenario header and the method's stated defaults; the rest are my choices where the method is silent, each listed again under Questions if it matters.

| ID | Convention | Basis |
|---|---|---|
| C1 | Monthly grid: T = 12 × years. The "now" amount is invested at t = 0, the start of month 1. Monthly contributions are made at the start of months 1..T. Growth runs over the month; fees, coupons and distributions fall at month end; exit is at the end of month T. | A-05; scenario header |
| C2 | CPI index I_m = (1 + π)^(m/12), exchange-rate index X_m = (1 + f)^(m/12). A lot opened in month m uses I_m; the "now" lot uses I_0 = 1. | F-03/F-04 grid, named in the scenario header |
| C3 | Constant-real contributions C_m = C × I_m unless the scenario says nominal. | A-04 |
| C4 | Balance fees are φ/12 of the month-end balance. | scenario header (F-07) |
| C5 | Effective annual rates become monthly rates as (1 + r)^(1/12) − 1. A bank's published rate is annual nominal (BANK-50): a term under a year earns rate × days/365; a current account converts with the crediting period its bank prints (m = 4 for quarterly), else the method's convention (see D2, F-07). | [BANK-50](<https://www.boi.org.il/media/orgfwntb/447.pdf#page=2>), [BANK-13](<https://www.boi.org.il/media/orgfwntb/447.pdf>) |
| C6 | A fund's own annual costs δ (management, trustee, variable fee, fund-level withholding) come off the monthly return as δ/12. | [MF-16](<https://he.wikisource.org/wiki/חוק_השקעות_משותפות_בנאמנות>) (computed daily, deducted from fund assets); same approximation as method F-10 |
| C7 | Quarterly items (custody, distributions) fall at the end of months 3, 6, 9, 12 and so on. | tariff periods in the scenarios |
| C8 | Tax years follow the grid: months 1–12 are the first calendar year. This decides which fees are "same year" for TXS-06, which calendar year a kupat gemel lehashkaa deposit counts in, and the year the person turns 60. | Q2 |
| C9 | A custody, account or IRA manager fee, a fund's corporate-event charge or a year's surtax charged on a brokerage holding (and on a government bond's) is paid by selling units at the bid (NAV less the half-spread; a bond at its sale price), oldest lot first, with no commission counted, and those units take their cost with them. Each such sale is a sale for tax: its gain, the real gain with the fall's cap and a loss measured in nominal terms, is one base with the year's other such sales, the year's counted fees come off it, the tax is withheld at the sale and paid by selling more units, and in the exit's year the base joins the exit's. | Needed for B1 (equal outlay); method F-08 step 5; [TXS-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-05](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/SJCa7BPhZiMZ9l0U5Xe3n9TN+DoBVFvYjWC1z45JPDc=#page=3>), [TXS-19](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/aA+Qh3g77QNmRelSc3xeJ2fYurUQ637QU6g8aQkbVy0=#page=3>) |
| C10 | A commission is a percentage of the trade value, so cash = trade value + commission. | [BRK-16](<https://boi.org.il/media/w2lgmymp/159a.pdf>) |
| C11 | Cost basis = the price paid on the exchange (including the half-spread), plus the purchase commission where the computation of the tax counts it; the consideration is the sale value, less the sale commission where it counts that. Form 1325 puts transaction commissions into cost and proceeds for a person who reports the gain (TXS-06), so at a broker abroad both count (TXF-22); where an Israeli bank or TASE member withholds, only what the house's own documents say its computation counts does (Bank Hapoalim's sale commission and its custody and account fees, TXS-47), and none at the banks of these scenarios (TXS OQ12, G-20). FX fees are in neither: no rule puts them there (G-20). | [TXG-12](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-06](<https://www.gov.il/BlobFolder/service/reporting-and-payment-2025-annual-tax-report-for-individuals/he/Service_Pages_Income_tax_annual-report-2026_1325-2025.pdf>) |
| C12 | Consideration on a sale = gross sale value at the bid, less the sale's commission where the computation counts it (TXS-06, as C11). The exit year's custody and account fees are deducted from the gain once, where the computation counts them (TXS-06; at a house that withholds, only what its documents say, G-20). | [TXG-12](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-06](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/SJCa7BPhZiMZ9l0U5Xe3n9TN+DoBVFvYjWC1z45JPDc=#page=15>) |
| C13 | Default profile: under 60, salaried, Israeli resident. Passive income then starts at 31%, so the 25% and 15% ceilings bind. | [TXG-03](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>), [TXG-08](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>) |
| C14 | The tax basis of a provident deposit is what reaches the account after its deposit fee (method F-08 step 2: `A_m = D_m × (1 − φ_dep)`, the basis where there is no trade), as the engine has it. No rule in the base says whether a deposit fee is part of the principal that comes out untaxed (TXK-05, TXK-26); method F-44 leaves it out, a choice that can make the tax high, never low. Until 2026-11-07 `kgl_exit` indexed the whole deposit; no scenario had a deposit fee on that exit, so none moved. | method F-08; Q25 |

## Differences from docs/method.md: your decision needed

For each difference: what the method says, what the rule base says (with its source), which scenarios it touches, and both results where both can be computed.

**D1. National Insurance and health contributions on interest, dividends and gains (F-28). Decided 2026-10-22: health tax is outside what the site compares (product D14). F-28 now says so, and the expected results, which never included it, stand. Then checked in the founder's Chrome the same day: the Health Insurance Law charges health tax on the income National Insurance is charged on (s.2, new rule [TXG-34](<https://he.wikisource.org/wiki/חוק_ביטוח_בריאות_ממלכתי>)). So the exemptions in TXG-27 and TXG-28 cover it too, and zero is now a sourced figure. Exception: early study-fund withdrawal gains (G-27, Q24).** Kept for the record:
- Method F-28: zero on everything the engine models, citing TXG-27 and TXG-28.
- Rule base: National Insurance is exempt for special-rate interest and dividends ([TXG-27](<https://he.wikisource.org/w/index.php?title=%D7%97%D7%95%D7%A7_%D7%94%D7%91%D7%99%D7%98%D7%95%D7%97_%D7%94%D7%9C%D7%90%D7%95%D7%9E%D7%99&action=raw>), s.350(a)(6)), and capital gains are outside the NI base by inference ([TXG-28](<https://he.wikisource.org/w/index.php?title=%D7%97%D7%95%D7%A7_%D7%94%D7%91%D7%99%D7%98%D7%95%D7%97_%D7%94%D7%9C%D7%90%D7%95%D7%9E%D7%99&action=raw>)). Whether health-insurance contributions follow the same exemptions is open (TXG OQ2(a)). So is whether an employee's passive income gets the 25%-of-average-wage disregard (TXG OQ2(b), [TXG-26](<https://www.btl.gov.il/Insurance/Rates/Pages/%D7%9E%D7%99%20%D7%A9%D7%90%D7%99%D7%A0%D7%9D%20%D7%A2%D7%95%D7%91%D7%93%D7%99%D7%9D%20%D7%95%D7%91%D7%A2%D7%9C%D7%99%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%D7%A9%D7%9C%D7%90%20%D7%9E%D7%A2%D7%91%D7%95%D7%93%D7%94.aspx>)).
- Scenarios: every scenario with interest, dividends or gains.
- Results: the numbers here use zero, as the method does. Under D10 the health part of the "social contributions" dimension would show as blocked. No second number is possible, because the health rule is not in the rule base.

**D2. Bank rates quoted as nominal or effective (F-07, F-21, F-26, F-60). Read since 2026-11-14 as nominal (BANK-50); the new reading of S01 waits for the founder to accept it.**
- Method F-07, F-21 and F-26 read a bank's published rate as annual nominal: directive 447 s.5(א) "תוצג הריבית השנתית הנומינלית" ([BANK-50](<https://www.boi.org.il/media/orgfwntb/447.pdf#page=2>)), and the current-account row's "offered nominal annual rate" ([BANK-09](<https://www.boi.org.il/media/orgfwntb/447.pdf>)). The disclosure rules' Schedule A turns it into a term's interest with `m`, the times a year the product calculates interest, which is each product's term (BANK-50; open where unread, BANK OQ21).
- A deposit under a year pays `r × d/365` at maturity; a one-month term of the scenarios, which print no days, counts 365/12 days, the method's convention. A term over a year compounds only at an effective rate the record gives; otherwise it is not computed. A current account converts by the crediting its record prints, else by F-07's `(1 + r)^(1/12) − 1` as the method's convention.
- Scenarios: S01, S02, S04, S40, S47 and S41's own offer (the one-month ladders) now pay `r/12` a month; S05 (current account, A-25) keeps the convention, the scenario printing no crediting. The BoI average series behind A-21 (S41's "bank average", BANK-22) is not a bank's published rate: it is a weighted average of effective annual rates, compounded at each deposit's payment frequency (BANK-53: reporting directive 877 s.9, which the series' directive 823A s.8 cites for its rate), so S41's one-month deposit at it earns `(1 + r)^(1/12) − 1` a month (F-07): 112.84 a month in place of 114.79.
- Results: the ladders' values rose by about 0.1% (S01 real 86,024.80 → 86,120.54); in S40 the one-month ladder now ranks above the makam, a tie (gap 0.02%). Under the old reading D2 measured the gap at 0.29 NIS in S05 and about 2 NIS a month in S41.

**D3. Tax basis and fee deductions on securities (F-08, F-09). Decided 2026-10-22: the founder chose the rule-base version of all four parts.** `docs/method.md` F-08, F-09, F-12 and G-20 were corrected to match, and the expected results use it. Parts (a) and (b) and the purchase commission follow the rule base as it now stands (C11, C12): TXS-06 records that the Tax Authority's form 1325 puts transaction commissions into cost and proceeds and takes the same year's custody and account fees off the gain once, which is how the gain is computed where the person reports it (a broker abroad); where an Israeli bank or TASE member withholds, only the items the house's own documents say its computation counts are counted (TXS-47, TXS OQ12), and the banks of these scenarios count none, so their cost is the price paid, their consideration the sale value and no exit-year fee comes off (method F-08, F-09, G-20; S07). Kept for the record, the four parts were:
- (a) Fees taken from the holding. F-08 step 5 reduces B by custody and account fees but does not reduce P or K. F-09 then subtracts the exit year's fees from the gain again. Read as written, every fee from every year lowers the taxable gain, and the exit year's fees count twice. [TXS-06](<https://he.wikisource.org/wiki/תקנות_מס_הכנסה_(חישוב_רווח_הון_במכירת_נייר_ערך_הנסחר_בבורסה,_מילווה_המדינה_או_יחידה_בקרן_נאמנות)>) allows only management and custody fees paid in the same tax year, once. In my ledger a fee removes units together with their cost (C9), and the exit year's fees are deducted once.
- (b) Sale commission and FX fee at exit. F-09 sets R_T = B_T − fee_exit − fee_fx, so both reduce the gain. No rule allows deducting a sale commission. [TXG-12](<https://he.wikisource.org/w/index.php?title=%D7%A4%D7%A7%D7%95%D7%93%D7%AA_%D7%9E%D7%A1_%D7%94%D7%9B%D7%A0%D7%A1%D7%94&action=raw>) defines the gain as consideration minus cost, and TXS-06's deductible "expenses" are only management and custody fees. G-20 covers purchase commissions, not sale commissions. In my ledger the consideration is the gross sale value.
- (c) Half-spread. F-08 subtracts the half-spread like a fee, so the basis N_m excludes it. The cost of a security is the price paid ([TXG-12](<https://he.wikisource.org/w/index.php?title=%D7%A4%D7%A7%D7%95%D7%93%D7%AA_%D7%9E%D7%A1_%D7%94%D7%9B%D7%A0%D7%A1%D7%94&action=raw>)), and the ask price includes the half-spread ([ETF-06](<https://mayafiles.tase.co.il/rpdf/1727001-1728000/P1727829-00.pdf>)). In my ledger the basis includes it.
- (d) Commission base. F-08 charges fee_trade(D_m) on the whole cash amount. A commission is a percentage of the trade ([BRK-16](<https://boi.org.il/media/w2lgmymp/159a.pdf>)), so cash = trade + commission. This changes results by less than 0.1% of the commission.
- Scenarios: S06–S09, S14–S16, S33–S36, S38, S39, S43–S45, S47, S48.
- What the choice changed, before it was made: S34 real gain 36,635 by the rules vs 25,693 by the method (tax at the brackets 4,164 vs 2,632); S36 capital-gains tax 73,032 vs 62,063; S14 tax at exit 2,392 vs 1,616. Part (a) accounted for nearly all of it. The rules version gives more tax, because fees from earlier years no longer reduce the taxable gain.

**D4. Coupon frequency of a fixed-rate government bond (F-25). Closed 2026-10-22 as too small to matter (under 0.5% of the result): method F-25 citation corrected; frequency for fixed-rate series comes from data.**
- Method F-25: "Coupon c once a year (GOV-11)" for every government bond.
- Rule base: [GOV-11](<https://www.nevo.co.il/law_html/law01/999_564.htm>) covers CPI-linked bonds only. For fixed-rate shekel bonds the coupon frequency is not sourced ([GOV-13](<https://www.gov.il/BlobFolder/dynamiccollectorresultitem/annual-debt-report-2024/he/annual-debt-report_annual-debt-report-2024-accessible-version-he.pdf>), GOV OQ4).
- Scenarios: S08 and S35. Their numbers stand because the scenario fixes "paid yearly", but the method's citation is wrong and real series will need the frequency from data.

**D5. CPI-linked bond under deflation (F-25, S10). Decided 2026-10-22 by research in the founder's Chrome: a Supreme Court ruling (עע"מ 7486/14, new rule TXI-25) says interest is taxed in full even when linkage is negative, and the linkage loss is not offset. That supports the method's result. The one open piece, a sale loss offsetting the year's coupon, is worth at most about 410 NIS (0.4%), under the 0.5% line.** Kept for the record:
- Method: computes 25% tax on the reduced coupon and does not carry the real loss.
- Rule base: the TXI worked statement says "with deflation (negative linkage) do not compute (open question 6)". The Galil row also leaves "negative real yield and deflation" open ([TXI-14](<https://www.nevo.co.il/law_html/law01/999_564.htm>), [GOV-12](<https://www.nevo.co.il/law_html/law01/999_564.htm>)).
- Results: S10 gives the pre-tax ledger (the rule base's side) and the method's taxed result.

**D6. Accumulating foreign fund (F-65, S16). Decided 2026-10-22 by Chrome research: no Tax Authority statement exists; one secondary source (a personal-finance blog, recorded in TXF-11) agrees that tax falls only at sale. The value computes, labelled "secondary source", and stays listed, not ranked.** Kept for the record:
- Method F-65: computes the value under the TXF-11 reading and lists the variant without ranking it.
- Rule base: [TXF-11](<https://he.wikisource.org/wiki/%D7%A4%D7%A7%D7%95%D7%93%D7%AA_%D7%9E%D7%A1_%D7%94%D7%9B%D7%A0%D7%A1%D7%94>) treats accumulating-fund taxation as open until TXF OQ1 closes or you accept the reading. coverage.md F4 says the variant "stays blocked ... unless you accept the reading". Under D10 an open rule does not compute.
- Results: S16 gives the computed value and marks it "pending D6".

**D7. Child-savings deposit indexation (F-54, S31, S32). Decided 2026-10-22: the rule is clear and primary (CS-03, annual 1 January update), so method F-54 now uses it.** Kept for the record:
- Method F-54: indexes the deposit monthly, 58 × I_m.
- Rule base: the 58 NIS is updated once a year, on 1 January, by the CPI rise ([CS-03](<https://www.btl.gov.il/benefits/children/HisahoLayeled/Pages/default.aspx>); the parental addition the same way, [CS-04](<https://www.btl.gov.il/benefits/children/HisahoLayeled/Pages/HisahonKupot.aspx>)).
- Results: both are computed. At 18 the annual step gives 52,470.43 and the monthly index 53,018.76 (S31, boy).

**D8. Minimum fee-discount period (F-16, A-19, S22). Decided 2026-10-22 by research: the circular's scope (s.5(a)) excludes only sector and guaranteed-return funds, so it covers kupat gemel lehashkaa: 5 years. The bylaws' 2 years is the replaced 2012 rule (PF-13 note). S22's 24-month reversion is not allowed; the expected result keeps 0.5% for all 60 months.** Kept for the record:
- Method: takes the period from the provider record; S22 reverts the fee at month 24.
- Rule base: the CMA circular sets 5 years (primary) and the bylaws say 2 years (institution, [KGL-16](<https://www.as-invest.co.il/media/md1afb1l/אלטשולר-שחם-גמל-להשקעה-חיסכון-פלוס-תקנון-נקי-מרץ-2025.pdf>)). [PF-13](<https://www.gov.il/BlobFolder/dynamiccollectorresultitem/regulation-989/he/regulation_h_2017-9-15.pdf>) says "the site should show both and not compute with either".
- Results: S22 gives both.

**D9. Study-fund early withdrawal: the tax rate on gains (F-47, S24b). Decided 2026-10-22: no outside statement was found, but the rule base's primary rules settle it (TXH-11, TXH-13, TXG-03): 31%. F-47 now says so.** Kept for the record:
- Method F-47: gains taxed "at the marginal brackets". Its τ_m (F-31) comes from the personal-effort brackets on salary, which for a 144,000 salary is 20%.
- Rule base: the gains are interest income taxed at the ordinary s.121 rates ([TXH-13](<https://he.wikisource.org/wiki/צו_מס_הכנסה_(קביעת_סכומים_ששולמו_מקרן_השתלמות_כהכנסה)>), [TXH-11](<https://he.wikisource.org/wiki/תקנות_מס_הכנסה_(ניכוי_מסכומים_ששולמו_מקרן_השתלמות)>)). Income that is not from personal effort starts at 31% for someone under 60 ([TXG-03](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>)).
- Results: S24 gives both, 500.27 at 31% and 322.76 at 20%.

**D10. Child savings, bank route: tax (F-50, F-21, S32). Decided 2026-10-22 by research: a dated press guide (Tashkif, 25.9.2026, recorded in TXK-23) gives 15% of the nominal gain for an unlinked bank deposit and 25% of the real gain for the provident route and linked deposits. Computes, labelled "secondary source". This also unblocked S31's exit tax (G-17).** Kept for the record:
- Method: "derived": 15% of the interest, as F-21.
- Rule base: tax on the bank route is not sourced ([TXK-22](<https://he.wikisource.org/api/rest_v1/page/pdf/חוק_הביטוח_הלאומי>), TXK OQ1), and [TXK-20](<https://www.btl.gov.il/About/faq/SaveMoneyFAQ/Pages/tax.aspx>) gives no official rate. Under D10 it does not compute.
- Results: S32 gives the gross figure and the method's 15%.

**D11. Irish withholding on an Irish fund's distributions (F-20, S19). Closed 2026-10-22 as too small to matter (under 0.5% of the result): method kept; no effect while Irish withholding is 25% or less.**
- Method: uses 0% and flags it (G-05).
- Rule base: open on 2026-10-22 ([TXF-16](<https://he.wikisource.org/wiki/%D7%A4%D7%A7%D7%95%D7%93%D7%AA_%D7%9E%D7%A1_%D7%94%D7%9B%D7%A0%D7%A1%D7%94>)); answered since by TXF-28 (Ireland deducts no exit tax on units held in a recognised clearing system).
- Effect: because Israel's 25% is credited against foreign tax, any Irish rate up to 25% leaves the total at 25%. The open point only matters above 25%. S19 is not computed anyway (Q5).

**D12. Gain on an unlinked bond at 60 or over (F-42, S35). Closed 2026-10-22 as too small to matter (under 0.5% of the result): method kept; no effect in any scenario.**
- Method: "Fixed-rate items (15% unlinked interest, unlinked bonds) are not reduced."
- Rule base: the gain on an unlinked bond is taxed at a rate "not exceeding 15%", which is a maximum rate ([TXI-12](<https://he.wikisource.org/wiki/פקודת_מס_הכנסה>), [TXS-03](<https://he.wikisource.org/wiki/פקודת_מס_הכנסה>)). Whether the 60+ brackets reduce it is open ([TXG-08](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>), TXG OQ10). Coupon interest is a fixed 15% ([TXG-07](<https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf>); TXI OQ9 still noted).
- Effect: none in S35, where the gain is at most 0.

**D13. How the 25% cap combines with the 60+ brackets (F-42, S34). Closed 2026-10-22 as too small to matter (under 0.5% of the result): method F-42 rewritten to the slice-by-slice formula, which costs nothing and is what TXG-07 says; same numbers.**
- Method: min(25% × real, Brk(Y + real) − Brk(Y)).
- Rule base: the lower brackets apply first and 25% is only a ceiling ([TXG-07](<https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf>)). Read slice by slice, that is min(bracket rate, 25%) for each slice. The two formulas differ once Y + real reaches the 31% band.
- Effect: none in S34 (Y + real = 96,635); both give 4,164.12.

**D14. Wrong formula cited for the money-market fund exit, and the after-tax conversion in F-60. Closed 2026-10-22 as too small to matter (under 0.5% of the result): F-60 citation corrected to F-40; F-60 formula kept (about 0.3 NIS a month).**
- F-60, and the S11 and S13 headers, cite F-44 (the kupat gemel lehashkaa exit) for the money-market fund's exit tax. The fund rule is F-40, from [TXS-12](<https://he.wikisource.org/wiki/פקודת_מס_הכנסה>).
- F-60's (1 + r_net)^(1/12) − (1 + r_cc)^(1/12) applies tax to an annual rate. A one-month deposit is taxed at each monthly maturity, which gives 0.85 × the monthly rate. The two differ by about 0.3 NIS a month on 60,000 (S41).

**D15. Institution-strength figures used without a label. Closed 2026-10-22 as too small to matter (under 0.5% of the result): no change; affects labels only, not numbers.**
- The kupat gemel lehashkaa ceiling of 83,641 comes from institution sources only ([KGL-03](<https://media.harel-group.co.il/media/eh3fyryd/תקרות-הפקדה-בקופות-הגמל-ובקרנות-השתלמות-2026.pdf>)). So does the 2-year discount period (KGL-16). The 25%-of-real-gain withholding rests on institution and press sources ([TXK-07](<https://www.harel-group.co.il/long-term-savings/funding-saving/join/doclib/%d7%92%d7%9e%d7%9c%20%d7%9c%d7%94%d7%a9%d7%a7%d7%a2%d7%94.pdf>)).
- D10 has no policy for institution strength (coverage F1). Method §8 uses 83,641 without a label; F-44 labels the base "secondary".
- Scenarios: labels only, in S20–S22, S38 and S39.

**D16. Direct investment expenses (F-15, A-18). Closed 2026-10-22 as too small to matter (under 0.5% of the result): method F-15 kept (expenses added to the balance fee); about 3 NIS on 170,000.**
- Method: adds them to the balance fee charged on the member's balance.
- Rule base: they are deducted from the fund and show in returns ([PF-10](<https://he.wikisource.org/wiki/תקנות_הפיקוח_על_שירותים_פיננסיים_(קופות_גמל)_(הוצאות_ישירות_בשל_ביצוע_עסקאות)>)).
- Effect: second order. S20 shows both.

**D17. When the pension credit arrives (F-30). Closed 2026-10-22 as too small to matter (under 0.5% of the result): method kept (credit in the same month); timing only.**
- Method: assumes the s.45A credit arrives through payroll in the same month.
- Rule base: whether payroll grants it monthly is open ([TXP-02](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>), TXP OQ6).
- What I did: spread the annual credit evenly over the months. This affects timing only (S27, S30).

## Questions: missing or unclear rules, and missing inputs

**Closed 2026-10-23 by filling missing test inputs from neighbouring examples (the founder approved). Each scenario section marks its filled values:**
- Q5 (S17–S19): start rate 3.107 NIS/USD, the BoI representative rate of 22.10.2026 ([EDGE](<https://edge.boi.org.il/FusionEdgeServer/sdmx/v2/data/dataflow/BOI.STATISTICS/EXR/1.0/RER_USD_ILS?format=csv&lastNObservations=3&labels=name>)). IVV share price USD 776.56, NAV of 21.10.2026 ([iShares](<https://www.ishares.com/us/products/239726/ishares-core-sp-500-etf>)). Distributions quarterly.
- Q7 (S26): market and fees as S23.
- Q8 (S28): as S27.
- Q9 (S29) inputs: market and fees as S27.
- Q11 (S32): 3% kept after 18.
- Q14 (S41): π 3%, as S11.
- Q17:
  - S46: r_g 6%, π 2.5%.
  - S50: two brokers built from S44's bank A.

**Closed 2026-10-23 as technical choices Claude makes (the founder deferred these):**
- Q16: S44 and S45 assumptions kept as stated in Q16.
- Q18 (ii) and (iii): insurance charged on all deposits, as entered; salary constant.
- Q18 (i): the S27 title "credit cap not binding" is wrong (the cap binds). That is a text fix for the scenario author; the numbers already follow the rule.
- P-02 and P-06 in `data/parameters/`, with the reasons in `docs/parameters-rationale.md`.

**Closed 2026-10-22 as under the founder's 0.5% line (current choice kept):**
- Q1: paying each month a month later moves S14 by 0.23% and S39 by 0.28%.
- Q3: income assumed above the TXI-20 range, as in the founder's own profile.
- Q4: S12 uses the exit-date value V/I_12; V/I_14 is 0.49% lower.
- Q10: S31 boy vs girl differs by about 20 NIS; both stay shown.
- Q11: the S13 part only; the fund-level base question is a few shekels. The S32 rate after 18 stays open.
- Q15, Q19, Q20, Q21 and Q22: as assumed.
- Q23: the switching cost is 0 either way.

**Re-measured 2026-11-14 and over the 0.5% line, so open again (Q2).** The scenarios keep month 1 in January; a run on the site starts month 1 in its run date's month (F-01), so its tax years follow the calendar. The scenarios rerun with month 1 in October, the harness run date's month (2026-10-23), against the values above:
- The exit-year custody, the reason Q2 was first closed: S14's tax at exit +52.55 (2.2% of the tax), its real value −46.44 (0.03%); the same order in S08 to S10, S15, S16, S35, S38, S43, S45, S52, S53 and S55.
- F-119, since 2028 begins at grid month 16 rather than 25: S36's surtax 4,684.12 → 4,345.32 (−7.2%), its real value −487.90 (0.02%); S34's tax at the brackets −15.67; S25's income tax on the employer's excess −318.39 (4.5%); S27's real balance +729.14 (+0.41%), S30's +693.05 (+0.40%), S29's +1,257.83 (+0.15%).
- A first tax year of three months takes a whole year's caps, since the run holds no deposit made before its run date: S40's kupat gemel lehashkaa takes 41,379.38 more (+16%) and routes 36,598.05 less, the 83,641 ceiling applying to October to December alone; S29's year-1 deposit side covers three months (a gross deposit of 11,020.14 rather than 40,000); S27's month-1 gross deposit is 411.10 rather than 328.15, the year's credit spread over three months.

**Timing and profile (all scenarios)**
- Q1. Is the first monthly contribution made at the same moment as the "now" amount (my C1), or a month later? Is each one a separate order (A-28, "1 trade per contribution")?
- Q2. Do tax years follow the grid, with month 1 = January (C8)? The scenarios keep January, so their figures can be checked by hand; the site starts in the run date's month. What the choice moves is measured above.
- Q3. S03 and S05 give no income. I assumed income above 80,760, which makes the low-income deduction zero ([TXI-20](<https://he.wikisource.org/wiki/פקודת_מס_הכנסה>)). Whether that deduction applies to current-account interest is open (TXI OQ11).

**Missing inputs, by scenario**
- Q4. S12: the exit is at month 12 and the horizon is month 14. Should the real value be V/I_12 or V/I_14? Both are shown.
- Q5. S17–S19: I need the NIS/USD rate at the start and the ETF's share price. The broker's minimum is USD 2.5, plus USD 0.01 a share above 250 shares ([BRK-40](<https://www.inter-il.com/commission/>)), and the estate-tax flag tests USD 60,000 ([TXF-27](<https://www.irs.gov/individuals/international-taxpayers/some-nonresidents-with-us-assets-must-file-estate-tax-returns>)). Should distributions be quarterly (ETF-30)?
- Q6. S24(a): when B3 moves the horizon to month 72, do the 300/month contributions continue past month 48? **Decided 2026-10-23 as product D16:** contributions stop at the goal's horizon and the balance grows to the unlock date. Applied to S24 and S26.
- Q7. S26 has no r_g, π or fees. Also, the first lawful exit is month 84, not 72: the first payment is in December of year 1, and the clock runs from the end of that month ([TXH-09](<https://he.wikisource.org/wiki/פקודת_מס_הכנסה>), [KH-11](<https://as-invest.co.il/media/khpp32k5/אלטשולר-שחם-השתלמות-תקנון-מהדורת-שינויים-דצמבר-2024.pdf>)). Should the horizon be 7 years, or should it be listed under B3?
- Q8. S28 has no r_g, π, fees or employer rates. Are they "as S27"? Its text says "10,800/year already credited", but only 8,148 can be credited ([TXP-02](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>)).
- Q10. S31: the child's sex decides whether the grant comes at 12 or 13 ([CS-13](<https://www.btl.gov.il/benefits/children/HisahoLayeled/Pages/MeshihaHisahon.aspx>)). Both are shown, with doubling from month 1.
- Q11. S13: is the fund-level 15% charged on gross interest (used here) or on interest after fund fees? TXS-11 is derived and silent on this. S32: what is the bank rate after 18? The horizon runs to 21.
- Q13. S40 gives no terms for any wrapper: deposit term and rate type, current-account rate, bond coupon, makam and brokerage tariffs, KGL and ETF fees.
- Q14. S41: the daily money-market fund's after-tax return needs π. No makam commission is given, so the makam row is computed without one.
- Q15. S43: I assumed quarterly distributions. I ignored the bank's Israeli withholding on top of the US 25% and used final tax only (A-14), because what the bank withholds is open ([TXF-10](<https://he.wikisource.org/wiki/%D7%AA%D7%A7%D7%A0%D7%95%D7%AA_%D7%9E%D7%A1_%D7%94%D7%9B%D7%A0%D7%A1%D7%94_(%D7%A0%D7%99%D7%9B%D7%95%D7%99_%D7%9E%D7%A8%D7%99%D7%91%D7%99%D7%AA,_%D7%9E%D7%93%D7%99%D7%91%D7%99%D7%93%D7%A0%D7%93_%D7%95%D7%9E%D7%A8%D7%95%D7%95%D7%97%D7%99%D7%9D_%D7%9E%D7%A1%D7%95%D7%99%D7%9E%D7%99%D7%9D)>), TXF OQ3).
- Q16. S44 and S45 — I made these assumptions; confirm or change them:
  - The regulator average is a percentage with no minimum, ignoring the 100k–200k band, and replaces only the trade commission.
  - ∅ means no provider fees; the fund's costs and the spread stay.
  - "Year-1 cost" is the difference in liquidation value at month 12. Fees paid are shown as well.
  - Broker C's monthly fee is a deductible management fee under TXS-06.
- Q17. S46 has no r_g or π. S49 has no wrapper or fees. S50 has no inputs at all.
- Q18. S27 and S30:
  - (i) The 7% credit cap binds: the existing 7,200 leaves 948 of headroom a year. The title says "credit cap not binding". Should the title change, or the inputs?
  - (ii) Is the 1.5% insurance also charged on the employer line? Both are shown.
  - (iii) Does the salary stay at a nominal 10,000 for 30 years?
- Q19. S33: r_g and π are taken from S14, and the 250,000 is assumed to be all benefited money.
- Q20. S42: the 300 + 900 contributions are taken as constant nominal, as in S23, and the whole account is analysed.
- Q21. S16 and S33 give no custody minimum, so 0 is used.
- Q22. S07: 182.5 days to redemption are taken at the sale (half of 365).
- Q23. S38(b): 100,000 "now" exceeds the 83,641 ceiling ([KGL-02](<https://fs.knesset.gov.il//20/law/20_lsr_343169.pdf>)). The switching cost is 0 either way.

**Rules missing or unclear (each needs a rule-base update before it can compute)**
- Q9. S29: the rule base does not say how a beneficiary member's 40,000 is split between the s.45A(e) credit ([TXP-04](<https://he.wikisource.org/wiki/פקודת_מס_הכנסה>)) and the s.47(b1) deduction tiers ([TXP-06](<https://he.wikisource.org/wiki/פקודת_מס_הכנסה>)). It is also unclear how "the deposits that made the person a beneficiary member are not deducted again" and "+4% above 12%" work. TXP-06 points to worked examples in the 2025 guide (pp.60–62) that are not in the rule base. S29 also has no r_g, π or fees. **Rule part closed 2026-10-22:** the 2025 guide works this exact case (printed pp.61-62), now rule TXP-31; S29's deposit side is computed. Still missing: r_g, π and fees.
- Q24. National Insurance and health on employer study-fund money taxed as salary are not in the rule base. Nor is NI and health on study-fund gains withdrawn early: those gains are taxed at marginal rates, which is outside the TXG-27 exemption (method G-27). That covers S25 (the excess, at deposit) and S24(b) (early withdrawal). TXG-26 covers only income that is not from work, and [TXH-01](<https://he.wikisource.org/wiki/פקודת_מס_הכנסה>) mentions the exemption only within the ceiling. **Partly closed 2026-10-22:** employee salary rates added (TXG-35, NII page). The above-ceiling employer deposit is charged 12.17% as an inference; S25 uses it. Early-withdrawal gains stay unmodelled (G-27). **Sourced 2026-11-07:** National Insurance's circular 1473 puts the employer's deposit above the ceiling in the base (TXH-26, TXG-35), so S25's charge carries no label; only the month it falls in is the rule base's inference, which does not move S25.
- Q25. S56: is a kupat gemel lehashkaa deposit fee part of the principal that comes out untaxed (TXK-05: "only the deposited principal"; TXK-26: withholding type 87, "קרן כולל הפרשי הצמדה על הקרן")? The rule base does not say. The method and the engine take the principal as the deposit after its fee (C14). On S56 the other reading would raise the value with every fee by 300.00 (82,303.22 to 82,603.22) and lower the deposit fee's F-61 cost from 1,292.70 to 992.70: the tax on the indexed fees, 25% × 1,393.86 paid × the index from each deposit.

**Product decisions and site parameters**
- Q12. Product decisions and site parameters:
  - There is no `data/parameters/`, so P-01 (θ), P-02 (sensitivity bounds), P-03 (fee verdicts), P-04 (fit table) and P-06 (tolerance) are not set. **P-01 set 2026-10-22: 0.5%** (`data/parameters/tie-threshold.json`, rationale in `docs/parameters-rationale.md`); S39 and S44 now report ties. That blocks S39's ranking, ties and sensitivity, S42's verdicts, ties in S44 and S50, and S46's fit marks.
  - S39 and S47 also need a product decision not in product.md: how the hishtalmut "own money" wrapper takes a goal's money when the person already deposits the benefited 2.5% through work (S39), or when the money is a lump sum or above the benefited cap. An employee deposits only through the employer ([KH-02](<https://www.meitav.co.il/provident_pension/hishtalmut/>)); the cap is [TXH-08](<https://he.wikisource.org/wiki/פקודת_מס_הכנסה>). **Decided 2026-10-23 as product D15:** for an employee the study fund is listed, not ranked; for a self-employed person it is ranked up to 20,566 a year. S39 now ranks fully; S47's study-fund series stays out because the illustration has no self-employed income.

<!-- generated by expected_calc.py: start -->

## Status at a glance

| Status | Scenarios |
|---|---|
| computed — one expected result (subject to the conventions) | S01, S02, S03, S04, S05, S06, S07, S08, S09, S10, S11, S12, S13, S14, S15, S16, S17, S18, S19, S20, S21, S22, S23, S24, S25, S26, S27, S28, S29, S30, S31, S32, S33, S34, S35, S36, S37, S38, S41, S42, S43, S44, S45, S46, S47, S50, S51, S52, S53, S54, S55, S56, S57 |
| pending — two results, one per side of a difference you decide |  |
| partial — some outputs computed, the rest blocked |  |
| blocked — missing inputs or an unclear rule |  |

## Scenario workings

### S01 Unlinked bank deposit, one-month ladder

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | A one-month deposit's interest from the bank's annual nominal rate, paid once at maturity: g = 3.5% × 1/12 (Schedule A, interest at maturity: i × n/365; the month counted as 365/12 days is the method's convention, not BANK-50: the scenario prints no days) | [BANK-50](<https://www.boi.org.il/media/orgfwntb/447.pdf#page=2>) | g = 0.002917 |
| 2 | CPI path I_m = 1.03^(m/12) | scenario convention (F-03); no rule | I_36 = 1.092727 |
| 3 | Contributions: 50,000 at t = 0 (start of month 1) and C_m = 1,000 × I_m at the start of months 1..36 (constant real) | A-04 default; timing A-05 (Q1) | Σ paid = 87,690.80 |
| 4 | Each month the one-month deposit matures: interest = balance × g; 15% withheld; principal plus net interest rolls into a new deposit with the new contribution | [TXI-03](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXI-08](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/yC2TN9CtZzPO8Yj5JpRxmTO82n6LewtS3~kBf4O~zss=#page=7>), [TXI-07](<https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf>), [BANK-14](<https://www.boi.org.il/media/orgfwntb/447.pdf>) | see table |
| 5 | Low-income deduction from deposit interest: income 144,000.00 exceeds 69,840 by more than 10,920, so the deduction is max(0, 10,920 − (income − 69,840)) | [TXI-20](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | 0.00 |
| 6 | No fees on the deposit (scenario); the last deposit matures on the exit day | [TXI-07](<https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf>) | — |
| 7 | Real value = V_T / I_36 | output definition (method F-06) | see result |


| Year end | Paid in (nominal) | Balance (nominal) | Fees to date | Tax during to date | Balance / I_m (real) |
|---|---|---|---|---|---|
| 1 | 62,194.12 | 63,899.47 | 0.00 | 300.94 | 62,038.32 |
| 2 | 74,754.06 | 78,589.88 | 0.00 | 676.91 | 74,078.50 |
| 3 | 87,690.80 | 94,106.24 | 0.00 | 1,132.14 | 86,120.54 |

Result: V_T = 94,106.24; real V_T/I_T = 86,120.54; fees 0; interest 7,547.57; tax during (15% at each maturity) 1,132.14; tax at exit 0 (the month-36 deposit is taxed at its own maturity on the exit day).

**Expected (as written to scenarios.md):** Real V_T/I_T = 86,120.54; nominal V_T = 94,106.24; paid in 87,690.80; fees 0; interest 7,547.57; tax during 1,132.14 (15% at each monthly maturity); tax at exit 0; TXI-20 deduction 0. Subject to Q1.

### S02 Same deposit, contributions constant in nominal terms

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | A one-month deposit's interest from the bank's annual nominal rate, paid once at maturity: g = 3.5% × 1/12 (Schedule A, interest at maturity: i × n/365; the month counted as 365/12 days is the method's convention, not BANK-50: the scenario prints no days) | [BANK-50](<https://www.boi.org.il/media/orgfwntb/447.pdf#page=2>) | g = 0.002917 |
| 2 | CPI path I_m = 1.03^(m/12) | scenario convention (F-03); no rule | I_36 = 1.092727 |
| 3 | Contributions: 50,000 at t = 0 and C_m = 1,000 (constant nominal) at the start of months 1..36 | A-04 nominal branch | Σ paid = 86,000.00 |
| 4 | Each month the one-month deposit matures: interest = balance × g; 15% withheld; principal plus net interest rolls into a new deposit with the new contribution | [TXI-03](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXI-08](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/yC2TN9CtZzPO8Yj5JpRxmTO82n6LewtS3~kBf4O~zss=#page=7>), [TXI-07](<https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf>), [BANK-14](<https://www.boi.org.il/media/orgfwntb/447.pdf>) | see table |
| 5 | Low-income deduction from deposit interest: income 144,000.00 exceeds 69,840 by more than 10,920, so the deduction is max(0, 10,920 − (income − 69,840)) | [TXI-20](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | 0.00 |
| 6 | No fees on the deposit (scenario); the last deposit matures on the exit day | [TXI-07](<https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf>) | — |
| 7 | Real value = V_T / I_36 | output definition (method F-06) | see result |


| Year end | Paid in (nominal) | Balance (nominal) | Fees to date | Tax during to date | Balance / I_m (real) |
|---|---|---|---|---|---|
| 1 | 62,000.00 | 63,703.10 | 0.00 | 300.55 | 61,847.67 |
| 2 | 74,000.00 | 77,819.46 | 0.00 | 674.02 | 73,352.31 |
| 3 | 86,000.00 | 92,361.56 | 0.00 | 1,122.63 | 84,523.92 |

Result: V_T = 92,361.56; real 84,523.92; interest 7,484.19; tax during 1,122.63.

**Expected (as written to scenarios.md):** Real V_T/I_T = 84,523.92; nominal V_T = 92,361.56; paid in 86,000.00; fees 0; tax during 1,122.63; tax at exit 0. Subject to Q1.

### S03 CPI-linked one-year deposit

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | Principal and interest linked to CPI; quoted rate is the real rate (1.2%) | [BANK-26](<https://www.boi.org.il/media/orgfwntb/447.pdf>) | — |
| 2 | At each 12-month maturity: value = principal × I_end/I_start × 1.012 | [BANK-26](<https://www.boi.org.il/media/orgfwntb/447.pdf>); grid index F-03 | see table |
| 3 | Linkage = principal × (I_end/I_start − 1) is exempt | [TXI-05](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | see table |
| 4 | Taxable = "profit above the rise in the index" = value − principal − linkage; rate up to 25% (under 60, passive income starts at 31%, so 25% applies) | [TXI-05](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXI-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXG-08](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>) | see table |
| 5 | Bank withholds 25% on linked interest at maturity; net rolls into the next one-year deposit | [TXI-08](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/yC2TN9CtZzPO8Yj5JpRxmTO82n6LewtS3~kBf4O~zss=#page=7>), [TXI-07](<https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf>) | — |
| 6 | Low-income deduction not applied: the profile gives no income (Q3) | [TXI-20](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | — |

| Year | Principal at start | I_end/I_start | Linkage (exempt) | Real interest | Tax 25% | Rolled to next year |
|---|---|---|---|---|---|---|
| 1 | 100,000.00 | 1.030000 | 3,000.00 | 1,236.00 | 309.00 | 103,927.00 |
| 2 | 103,927.00 | 1.030000 | 3,117.81 | 1,284.54 | 321.13 | 108,008.21 |
| 3 | 108,008.21 | 1.030000 | 3,240.25 | 1,334.98 | 333.75 | 112,249.70 |

Result: V_T = 112,249.70; real V_T/I_36 = 102,724.37; fees 0; tax during 963.88; tax at exit 0 (third maturity is the exit day).

**Expected (as written to scenarios.md):** Real V_T/I_T = 102,724.37; nominal V_T = 112,249.70; fees 0; tax during 963.88 (25% of real interest at each maturity, linkage exempt); tax at exit 0; G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 963.88 off the run's tax, against θ × V of 561.25. Subject to Q3 (income not given; TXI-20 assumed not to apply).

### S04 Prime-linked monthly deposit

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | Rate = prime − 1.4% = 4.75% − 1.40% = 3.35%, constant (scenario) | [BANK-25](<https://www.boi.org.il/media/orgfwntb/447.pdf>) (prime as the anchor) | 3.35% |
| 2 | Read as the annual nominal rate, as in S01: g = 3.35% × 1/12 for a one-month deposit paid at maturity | [BANK-50](<https://www.boi.org.il/media/orgfwntb/447.pdf#page=2>) | g = 0.002792 |
| 3 | Tax bucket: prime is neither CPI nor an exchange rate, so the deposit is "not linked": 15% of all interest. This is the rule file's own reading, not a published statement | [TXI-04](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXI-03](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | 15% |
| 4 | Ledger as S01 (contributions constant real, monthly maturity, 15% withheld) | [TXI-08](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/yC2TN9CtZzPO8Yj5JpRxmTO82n6LewtS3~kBf4O~zss=#page=7>) | see below |

Result: V_T = 93,820.81; real 85,859.33; tax during 1,081.77.

**Expected (as written to scenarios.md):** Real V_T/I_T = 85,859.33; nominal V_T = 93,820.81; fees 0; tax during 1,081.77; tax at exit 0; label "tax bucket: Tax Authority reading, TXI-04" (strength: the rule file's own reading). Subject to Q1.

### S05 Current-account credit balance

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | Monthly credit rate from 0.5% a year, converted as an effective annual rate (method F-07; D2 closed: reading the 447 rate as r/12 changes V_T by 0.29 NIS) | [BANK-04](<https://boi.org.il/media/rvzi1ngd/151.pdf>), [BANK-13](<https://www.boi.org.il/media/orgfwntb/447.pdf>) | g = 0.000416 |
| 2 | Bank withholds 15% of current-account credit interest at monthly crediting | [TXI-08](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/yC2TN9CtZzPO8Yj5JpRxmTO82n6LewtS3~kBf4O~zss=#page=7>), [TXI-03](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | — |
| 3 | TXI-20 deduction: whether current-account interest is "deposit" interest is open (TXI OQ11), and income is not given (Q3); not applied | [TXI-20](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | 0 |

Result: V_T = 30,127.46; interest 149.95; tax during 22.49; real V_T/I_12 = 29,249.96.

**Expected (as written to scenarios.md):** Real V_T/I_T = 29,249.96; nominal V_T = 30,127.46; fees 0; tax during 22.49 (15% at monthly crediting); tax at exit 0. Subject to Q3.

### S06 Makam rolled yearly

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | Price per 100 face = 100 / (1 + y)^(N/365), N = 365 days | [GOV-06](<https://www.boi.org.il/media/ytal5ozx/makam.pdf>) | 96.246391 |
| 2 | Buy at issue: trade value V and commission c with V + c = cash, c = max(20, 0.1% × V) (commission is a % of the trade) | [BRK-16](<https://www.boi.org.il/media/mi2driua/159a.pdf>); tariff from the scenario | see table |
| 3 | No custody fee on makam at a bank | [BRK-17](<https://www.boi.org.il/media/mi2driua/159a.pdf>), [BANK-18](<https://www.boi.org.il/media/mi2driua/159a.pdf>) | 0 |
| 4 | At redemption the discount (face − price paid) is interest, taxed and withheld at 15%. Purchase commission is not deducted (no rule says either way; G-39) | [TXI-01](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXI-11](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXI-09](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/yC2TN9CtZzPO8Yj5JpRxmTO82n6LewtS3~kBf4O~zss=#page=5>) | see table |
| 5 | Net proceeds buy the next 365-day series; no sale commission at redemption (scenario) | [GOV-23](<https://www.boi.org.il/boi_files/hanpaka.pdf>) | see table |
| 6 | 15% used; the 2025 guide's 20% line conflicts (flag) | [TXI-11](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) (TXI OQ3) | flag |

| Series | Trade value | Commission | Face | Discount | Tax 15% | Cash at redemption |
|---|---|---|---|---|---|---|
| Series 1 bought at issue | 99,900.10 | 99.90 | 103,796.20 | 3,896.10 | 584.42 | 103,211.79 |
| Series 2 bought, redeemed | 103,108.68 | 103.11 | 107,129.92 | 4,021.24 | 603.19 | 106,526.73 |

Result: V_T = 106,526.73; real V_T/I_24 = 100,411.66; fees (commissions) 203.01; tax during 1,187.60 (the second series is taxed at redemption on the exit day); tax at exit 0 beyond that.

**Expected (as written to scenarios.md):** Real V_T/I_T = 100,411.66; nominal V_T = 106,526.73; fees: trade 203.01, custody 0; tax on the discount 1,187.60 (15% at each redemption; the month-24 one falls on the exit day); flag "makam rate conflict 15/20%, TXI OQ3"; G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 1,187.60 off the run's tax, against θ × V of 532.63.

### S07 Makam sold before redemption

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | Series 1 as S06 | [GOV-06](<https://www.boi.org.il/media/ytal5ozx/makam.pdf>), [TXI-11](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | see table |
| 2 | Sale price of series 2 after 6 months at the unchanged 3.9% yield: N_remaining/365 taken as 0.5 (grid) | [GOV-06](<https://www.boi.org.il/media/ytal5ozx/makam.pdf>); Q22 | price 98.105245 |
| 3 | Gross sale value; sell commission max(20, 0.1%) | [BRK-16](<https://www.boi.org.il/media/mi2driua/159a.pdf>) | gross 105,100.07, commission 105.10 |
| 4 | Sale before redemption: capital gain at up to 15%, whole gain treated as real; the cost is series 2's price paid and the consideration the sale price: the bank withholds, and no document of the bank confirms that its withholding counts a commission (G-20) | [TXI-12](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-03](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-06](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/SJCa7BPhZiMZ9l0U5Xe3n9TN+DoBVFvYjWC1z45JPDc=#page=15>), TXS OQ12; method G-20 (TXS OQ12) | gain 1,991.39, tax 298.71 |
| 5 | Interest/capital split of the sale price is open but both are 15% | [TXI-12](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) (TXI OQ3, OQ5) | no effect |

| Series | Trade value | Commissions | Face | Discount / gain | Tax 15% | Cash |
|---|---|---|---|---|---|---|
| Series 1 bought at issue | 99,900.10 | 99.90 | 103,796.20 | 3,896.10 | 584.42 | 103,211.79 |
| Series 2 bought, sold after 6 months | 103,108.68 | 208.21 | 107,129.92 | 1,991.39 | 298.71 | 104,696.26 |

Result: V_T = 104,696.26; real V_T/I_18 = 100,155.62; fees 308.11; tax 883.12.

**Expected (as written to scenarios.md):** Real V_T/I_T = 100,155.62; nominal V_T = 104,696.26; fees: trade 308.11, custody 0; tax during 584.42 (series 1 discount); tax at exit 298.71 (15% of the sale gain, no commission counted in the bank's withholding, G-20); the G-20 bound, 31.23, is below P-01's 0.5% of what is left, 523.48, alone, and a bound counts beside another only while it is itself below that, which G-23's is not, so no G-20; G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 883.12 off the run's tax, against θ × V of 523.48. Subject to Q22 (days to redemption at the sale).

### S08 Unlinked fixed-rate government bond

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | Buy at price 100: trade value V, commission max(30, 0.2% × V), V + c = 100,000 | [BRK-16](<https://www.boi.org.il/media/mi2driua/159a.pdf>) | V = 99,800.40 |
| 2 | Coupon 3.75% of face once a year (scenario input; the coupon frequency of fixed-rate bonds is not sourced, D4) | [GOV-13](<https://www.gov.il/BlobFolder/dynamiccollectorresultitem/annual-debt-report-2024/he/annual-debt-report_annual-debt-report-2024-accessible-version-he.pdf>) (GOV OQ4) | see table |
| 3 | Coupon on an unlinked bond: 15% of the nominal coupon, withheld | [TXI-15](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXI-03](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXI-09](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/yC2TN9CtZzPO8Yj5JpRxmTO82n6LewtS3~kBf4O~zss=#page=5>) | see table |
| 4 | Net coupons at months 12 and 24 bought back at 100 (new lots, commission min 30); the month-36 coupon is paid out | method F-25 convention; [BRK-16](<https://www.boi.org.il/media/mi2driua/159a.pdf>) | — |
| 5 | Custody 0.1% of market value per quarter, min 10, taken from the holding (units leave with their cost) | [BRK-16](<https://www.boi.org.il/media/mi2driua/159a.pdf>); convention C9 | Σ 1,235.31 |
| 6 | Exit: sold at 100 (A-27 = 0); gain on unlinked bond taxed at up to 15%, whole gain real; the bank's withholding counts no commission and no exit-year custody (TXS OQ12, method G-20) | [TXI-12](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-03](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-06](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/SJCa7BPhZiMZ9l0U5Xe3n9TN+DoBVFvYjWC1z45JPDc=#page=15>) | gain 0.00 → tax 0.00 |

| Year | Coupon | Tax 15% |
|---|---|---|
| 1 | 3,731.30 | 559.69 |
| 2 | 3,833.74 | 575.06 |
| 3 | 3,939.02 | 590.85 |

Result: V_T = 108,073.66; real V_T/I_36 = 98,902.71; fees: trade 469.47, custody 1,235.31; tax during 1,725.61; tax at exit 0.00.

**Expected (as written to scenarios.md):** Real V_T/I_T = 98,902.71; nominal V_T = 108,073.66; fees: trade 469.47, custody 1,235.31; tax during 1,725.61 (15% of coupons); tax at exit 0.00 (gain ≤ 0); G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 1,725.61 off the run's tax, against θ × V of 540.37. Subject to D4.

### S09 CPI-linked government bond

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | Principal and coupon linked to CPI up or down; coupon once a year | [GOV-11](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/yC2TN9CtZzPO8Yj5JpRxmWhyAjAO9sieYV7GsTkIsdY=#page=4>), [GOV-12](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/yC2TN9CtZzPO8Yj5JpRxmWhyAjAO9sieYV7GsTkIsdY=#page=5>) | — |
| 2 | Price = 100 × I_m (base index at purchase I_0; A-27 = 0) | [GOV-11](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/yC2TN9CtZzPO8Yj5JpRxmWhyAjAO9sieYV7GsTkIsdY=#page=4>); F-03 grid | — |
| 3 | Coupon = 1.9% × face × I_m; taxed at 25% as real interest on a fully linked asset (linkage of principal exempt) | [TXI-14](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/yC2TN9CtZzPO8Yj5JpRxmWhyAjAO9sieYV7GsTkIsdY=#page=5>), [TXI-05](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXI-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXI-09](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/yC2TN9CtZzPO8Yj5JpRxmTO82n6LewtS3~kBf4O~zss=#page=5>) | see table |
| 4 | Net coupons at months 12, 24 reinvested at 100 × I_m | [BRK-16](<https://www.boi.org.il/media/mi2driua/159a.pdf>) | — |
| 5 | Custody as S08 on market value | [BRK-16](<https://www.boi.org.il/media/mi2driua/159a.pdf>) | Σ 1,270.69 |
| 6 | Exit: real gain per lot = sale value − cost × I_36/I_buy; the bank's withholding counts no commission and no exit-year custody (TXS OQ12, method G-20); up to 25% | [TXI-14](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/yC2TN9CtZzPO8Yj5JpRxmWhyAjAO9sieYV7GsTkIsdY=#page=5>), [TXG-12](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-06](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/SJCa7BPhZiMZ9l0U5Xe3n9TN+DoBVFvYjWC1z45JPDc=#page=15>) | real gain 0.00 → tax 0.00 |

| Year | Indexed coupon | Tax 25% |
|---|---|---|
| 1 | 1,947.24 | 486.81 |
| 2 | 2,025.53 | 506.38 |
| 3 | 2,106.99 | 526.75 |

Result: V_T = 112,141.89; real 102,625.72; fees: trade 481.17, custody 1,270.69; tax during 1,519.94; tax at exit 0.00.  
Reading used in step 3: the whole indexed coupon is "profit above the rise in the index" (TXI-05 guide wording); the rule base does not split linkage on the coupon itself.

**Expected (as written to scenarios.md):** Real V_T/I_T = 102,625.72; nominal V_T = 112,141.89; fees: trade 481.17, custody 1,270.69; tax during 1,519.94 (25% of indexed coupons); tax at exit 0.00; G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 1,519.94 off the run's tax, against θ × V of 560.71.

### S10 CPI-linked bond under deflation

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | π = −1%: principal and coupon are reduced with the index, no floor | [GOV-12](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/yC2TN9CtZzPO8Yj5JpRxmWhyAjAO9sieYV7GsTkIsdY=#page=5>), [GOV-11](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/yC2TN9CtZzPO8Yj5JpRxmWhyAjAO9sieYV7GsTkIsdY=#page=4>) | I_36 = 0.970299 |
| 2 | The reduced coupon is still taxed in full at 25%; interest and linkage are separate incomes (Supreme Court, applied here by analogy from an FX-linked deposit) | [TXI-25](<https://supremedecisions.court.gov.il/Home/Download?path=HebrewVerdicts/14/860/074/l09&fileName=14074860_l09.txt&type=2>), [TXI-14](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/yC2TN9CtZzPO8Yj5JpRxmWhyAjAO9sieYV7GsTkIsdY=#page=5>) | tax during 1,403.43 |
| 3 | The negative linkage on the principal is not offset: a positive linkage would have been exempt | [TXI-25](<https://supremedecisions.court.gov.il/Home/Download?path=HebrewVerdicts/14/860/074/l09&fileName=14074860_l09.txt&type=2>), [TXI-05](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | no loss carried |
| 4 | Exit at indexed par: the CPI fell, so each lot's inflationary amount is 0 and its nominal loss counts only beyond the fall, which here takes it all, and the bank's withholding counts no commission and no exit-year custody (TXS OQ12, method G-20) → no loss and no exit tax | [TXS-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXI-12](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-17](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | gain 0.00, tax at exit 0.00 |
| 5 | Counted, as where the person reports the gain, the commissions would leave losses in nominal terms after the fall's cap, at the sales of units that paid custody (method F-08 step 5) and at the exit, each year's set against its coupon through the return (TXI-17 (a)): 0.40 of the tax of years 1 and 2 back, and in year 3 a loss of 447.95, the exit's and that year's custody sales'; the tax could be lower by up to 112.39, 115.83 in today's money, against P-01's 0.5% of what is left, 497.87 | [TXI-17](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>); method G-20, §13 | no flag |

| Year | Indexed coupon | Tax 25% |
|---|---|---|
| 1 | 1,871.62 | 467.90 |
| 2 | 1,871.24 | 467.81 |
| 3 | 1,870.86 | 467.71 |

Result: V_T = 99,574.19; real 102,622.17; fees: trade 456.34, custody 1,190.84.

**Expected (as written to scenarios.md):** Real V_T/I_T = 102,622.17; nominal V_T = 99,574.19; fees: trade 456.34, custody 1,190.84; tax during 1,403.43 (25% of the reduced coupons, TXI-25); tax at exit 0.00; no loss is left, so no G-07; the bound, 115.83 in today's money, is below P-01's 0.5% of what is left, so no G-20; G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 1,403.43 off the run's tax, against θ × V of 497.87. The run reads a year after 2027 at a falling CPI, and what a fall does to the s.120ב amounts is open (TXG OQ17, method F-119) between three readings (lowered, held, carried); the income in the scenario never reaches the amounts under any of them, so every reading gives these figures and the run carries the flag TXG-OQ17.

### S11 Daily money-market fund at a bank

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | Gross return of a daily money-market fund: the BoI rate, as the regulator describes these funds (proxy) | [MF-34](<https://boi.org.il/media/gcmk52bw/447a.pdf>) | g = 0.002669 |
| 2 | Fund fees (management 0.16% + trustee 0.02%) are deducted inside the price: δ/12 a month | [MF-16](<https://www.new.isa.gov.il/images/Fittings/isa/asset_library_pic/al_lobby/al_lobby-628ccfb552dac/Hashka01.pdf>), [MF-20](<https://www.new.isa.gov.il/images/Fittings/isa/asset_library_pic/al_lobby/al_lobby-64186b589b352/080217.pdf>) | δ = 0.18% |
| 3 | No commission at a bank under a distribution agreement; no custody on money-market funds at a bank | [MF-26](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/YeLGailVs4sAQNAXci5Zo3BCViCj7pr1tFrgiQP0KVw=#page=10>), [BRK-17](<https://www.boi.org.il/media/mi2driua/159a.pdf>) | 0 |
| 4 | Exempt fund: nothing while holding | [TXS-12](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-08](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | 0 |
| 5 | Exit: 25% of the real gain, lots FIFO, inflationary amount = cost × (I_T/I_buy − 1) | [TXS-12](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-09](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-06](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/SJCa7BPhZiMZ9l0U5Xe3n9TN+DoBVFvYjWC1z45JPDc=#page=15>), [TXG-12](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | real gain 146.29 → tax 36.57 |

| Year end | Paid in (nominal) | Balance (nominal) | Fees to date | Tax during to date | Balance / I_m (real) |
|---|---|---|---|---|---|
| 1 | 62,194.12 | 63,927.10 | 103.20 | 0.00 | 62,065.15 |
| 2 | 74,754.06 | 78,652.89 | 232.18 | 0.00 | 74,137.89 |

Result: V_T = 78,616.31; real 74,103.42; fund fees 232.18; tax at exit 36.57; lots with negative real gain: 0.

**Expected (as written to scenarios.md):** Real V_T/I_T = 74,103.42; nominal V_T = 78,616.31; paid in 74,754.06; fees: fund (δ) 232.18, trade 0, custody 0; tax during 0; tax at exit 36.57 (25% of real gain 146.29). Subject to Q1.

### S12 Renewable money-market fund, quarterly dates

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | Expected yield is net of fund fees, before tax: g = 1.0357^(1/12) − 1, δ = 0 | [MF-37](<https://boi.org.il/media/gcmk52bw/447a.pdf>) | g = 0.002927 |
| 2 | Liquidity only on fixed dates; 3-month dates → the last fixed date before month 14 is month 12 | [MF-35](<https://www.new.isa.gov.il/images/Fittings/isa/asset_library_pic/al_lobby/al_lobby-62bd445f910eb/MoneyMarketFund_Prospectus25.pdf>) | exit month 12 |
| 3 | Exempt fund: 25% of real gain at exit | [TXS-12](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-09](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | tax 142.50 |
| 4 | No bank commission | [MF-26](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/YeLGailVs4sAQNAXci5Zo3BCViCj7pr1tFrgiQP0KVw=#page=10>) | 0 |


**Expected (as written to scenarios.md):** Exit at month 12: nominal V = 103,427.50; real V/I_12 = 100,415.05 (V/I_14 = 99,921.57 if the 2 idle months are counted, Q4); fees 0 (inside the yield); tax at exit 142.50. Subject to Q4.

### S13 Taxable shekel money-market fund (derived)

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | Taxable fund: the fund pays tax at individual rates on its income; the holder pays nothing on sale or distributions; a loss cannot be offset | [TXS-11](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-24](<https://maya.tase.co.il/he/funds/mutual-funds>) | — |
| 2 | Fund-level rate on unlinked shekel interest: 15% of nominal interest (derived in the rule file, not stated by the Tax Authority) | [TXS-11](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-12](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | 15% × g each month |
| 3 | Monthly NAV growth = g − δ/12 − 0.15 × g (tax on gross interest; whether fees are deductible at fund level is not in the rule base, Q11) | as above | — |
| 4 | Holder exit tax 0 | [TXS-11](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | 0 |

| Year end | Paid in (nominal) | Balance (nominal) | Fees to date | Tax during to date | Balance / I_m (real) |
|---|---|---|---|---|---|
| 1 | 62,194.12 | 63,648.59 | 102.98 | 274.84 | 61,794.74 |
| 2 | 74,754.06 | 78,019.09 | 231.18 | 616.98 | 73,540.48 |

Result: V_T = 78,019.09; real 73,540.48; fund-level tax borne 616.98.

**Expected (as written to scenarios.md):** Real V_T/I_T = 73,540.48; nominal V_T = 78,019.09; fees: fund (δ) 231.18; fund-level tax borne 616.98 (inside the price); holder tax during 0, at exit 0; label "derived, TXS-12(b)"; loss not offsettable (TXS-11). Subject to Q11.

### S14 Israeli accumulating ETF on a foreign index, bank brokerage

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | Gross return of the exposure g = (1 + r_g)^(1/12) − 1 (A-01 entered) | method A-01 (input) | — |
| 2 | Fund costs inside the price, δ/12 a month: fixed 0.80% + variable 0.30% + trustee 0.0085% = 1.1085% (tracking difference 0) | [ETF-13](<https://api.justice.gov.il/reshumot/resolver?path=akn%2Fil%2FofficialGazette%2FgeneralSL%2F7646%2Fheb>), [ETF-14](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/MOnw27H4IBa9ZTkifP5j5xzxBdxgaU9CgjQ1742zkV4=#page=2>), [MF-16](<https://www.new.isa.gov.il/images/Fittings/isa/asset_library_pic/al_lobby/al_lobby-628ccfb552dac/Hashka01.pdf>) | — |
| 3 | Each contribution is one order: trade value V and commission c with V + c = cash, c = max(25, 0.3% × V) | [BRK-16](<https://www.boi.org.il/media/mi2driua/159a.pdf>) | — |
| 4 | Bought at the ask: NAV × (1 + half-spread 0.05%); the price paid is the cost basis. The bank withholds the tax, and no document of the bank confirms that its withholding counts a commission, so the gain counts none (G-20) | [ETF-06](<https://api.justice.gov.il/reshumot/resolver?path=akn%2Fil%2FofficialGazette%2FgeneralSL%2F7646%2Fheb#page=6>), [ETF-07](<https://www.new.isa.gov.il/images/Fittings/isa/asset_library_pic/al_lobby/al_lobby-62bd445f910eb/mutualfund091024.pdf>), [TXG-12](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-06](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/SJCa7BPhZiMZ9l0U5Xe3n9TN+DoBVFvYjWC1z45JPDc=#page=15>), TXS OQ12; method G-20 (TXS OQ12) | — |
| 5 | Custody 0.15% (min 15) of market value at each quarter end, taken from the holding by a sale of units at the bid, NAV less the half-spread, oldest first and with no commission counted: a sale for tax, its real gain (the fall's cap; a loss measured in nominal terms) one base with the year's other such sales, 25% of it withheld that year, and the tax itself paid by selling more units (method F-08 step 5); a year that ends in a loss leaves it unused | [BRK-16](<https://www.boi.org.il/media/mi2driua/159a.pdf>), [TXS-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-05](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/SJCa7BPhZiMZ9l0U5Xe3n9TN+DoBVFvYjWC1z45JPDc=#page=3>), [TXS-18](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>); convention C9 | — |
| 6 | Exit: sell at the bid, commission on the gross sale; consideration = gross sale value (no commission off it, as step 4) | [BRK-16](<https://www.boi.org.il/media/mi2driua/159a.pdf>), [TXG-12](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-06](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/SJCa7BPhZiMZ9l0U5Xe3n9TN+DoBVFvYjWC1z45JPDc=#page=15>) | — |
| 7 | Real gain per lot = sale value − cost × J_T/J_buy, index J = CPI (shekel fund, not a foreign-investment fund, TXS-14); FIFO; the exit year's custody and account fees deducted once where the gain counts them, and the banks here withhold and confirm none (TXS OQ12, method G-20) | [TXS-06](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/SJCa7BPhZiMZ9l0U5Xe3n9TN+DoBVFvYjWC1z45JPDc=#page=15>), [TXG-12](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | — |
| 8 | Tax 25% of the exit year's real gain, the sale's and its custody sales', withheld by the bank (under 60: 25% binds), less what those sales withheld | [TXS-13](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-09](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-05](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/SJCa7BPhZiMZ9l0U5Xe3n9TN+DoBVFvYjWC1z45JPDc=#page=3>), [TXG-08](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>) | — |

| Year end | Paid in (nominal) | Balance (nominal) | Fees to date | Tax during to date | Balance / I_m (real) |
|---|---|---|---|---|---|
| 1 | 44,323.77 | 45,309.58 | 966.94 | 0.77 | 44,204.47 |
| 2 | 69,255.64 | 72,375.64 | 2,313.81 | 4.13 | 68,888.17 |
| 3 | 94,810.81 | 101,212.99 | 4,140.02 | 11.97 | 93,986.33 |
| 4 | 121,004.85 | 131,910.04 | 6,476.67 | 26.33 | 119,503.99 |
| 5 | 147,853.75 | 164,559.14 | 9,356.40 | 49.40 | 145,446.30 |

Exit: gross sale 164,476.86, commission 493.43, spread 82.28, exit-year custody deducted 0.00, real gain 10,477.68, tax 2,619.42.  
Result: V_T = 161,364.01; real 142,622.28.

**Expected (as written to scenarios.md):** Real V_T/I_T = 142,622.28; nominal V_T = 161,364.01; paid in 147,853.75; fees: trade 2,053.25, spread 156.80, custody 2,766.75, fund (δ) 4,955.31; tax during 49.40 (withheld at the sales of units that paid custody); tax at exit 2,619.42 (real gain 10,477.68, the exit year's custody sales 92.27); G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 2,668.82 off the run's tax, against θ × V of 806.82. Subject to Q1, Q2.

### S15 Israeli open tracking fund, same index, no trading costs

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | Gross return of the exposure g = (1 + r_g)^(1/12) − 1 (A-01 entered) | method A-01 (input) | — |
| 2 | Fund costs inside the price, δ/12 a month: trustee 0.02% (manager 0%) | [ETF-13](<https://api.justice.gov.il/reshumot/resolver?path=akn%2Fil%2FofficialGazette%2FgeneralSL%2F7646%2Fheb>), [ETF-14](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/MOnw27H4IBa9ZTkifP5j5xzxBdxgaU9CgjQ1742zkV4=#page=2>), [MF-16](<https://www.new.isa.gov.il/images/Fittings/isa/asset_library_pic/al_lobby/al_lobby-628ccfb552dac/Hashka01.pdf>) | — |
| 3 | Each contribution is one order: trade value V and commission c with V + c = cash, c = max(10, 0.1% × V) (bank mutual-fund line; a distributor may charge only a transaction fee on tracking funds, MF-26) | [BRK-16](<https://www.boi.org.il/media/mi2driua/159a.pdf>) | — |
| 4 | Bought at the ask: NAV × (1 + half-spread 0 (no exchange trade)); the price paid is the cost basis. The bank withholds the tax, and no document of the bank confirms that its withholding counts a commission, so the gain counts none (G-20) | [ETF-06](<https://api.justice.gov.il/reshumot/resolver?path=akn%2Fil%2FofficialGazette%2FgeneralSL%2F7646%2Fheb#page=6>), [ETF-07](<https://www.new.isa.gov.il/images/Fittings/isa/asset_library_pic/al_lobby/al_lobby-62bd445f910eb/mutualfund091024.pdf>), [TXG-12](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-06](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/SJCa7BPhZiMZ9l0U5Xe3n9TN+DoBVFvYjWC1z45JPDc=#page=15>), TXS OQ12; method G-20 (TXS OQ12) | — |
| 5 | Custody 0.15% (min 15) of market value at each quarter end, taken from the holding by a sale of units at the bid, NAV less the half-spread, oldest first and with no commission counted: a sale for tax, its real gain (the fall's cap; a loss measured in nominal terms) one base with the year's other such sales, 25% of it withheld that year, and the tax itself paid by selling more units (method F-08 step 5); a year that ends in a loss leaves it unused | [BRK-16](<https://www.boi.org.il/media/mi2driua/159a.pdf>), [TXS-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-05](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/SJCa7BPhZiMZ9l0U5Xe3n9TN+DoBVFvYjWC1z45JPDc=#page=3>), [TXS-18](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>); convention C9 | — |
| 6 | Exit: sell at the bid, commission on the gross sale; consideration = gross sale value (no commission off it, as step 4) | [BRK-16](<https://www.boi.org.il/media/mi2driua/159a.pdf>), [TXG-12](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-06](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/SJCa7BPhZiMZ9l0U5Xe3n9TN+DoBVFvYjWC1z45JPDc=#page=15>) | — |
| 7 | Real gain per lot = sale value − cost × J_T/J_buy, index J = CPI; FIFO; the exit year's custody and account fees deducted once where the gain counts them, and the banks here withhold and confirm none (TXS OQ12, method G-20) | [TXS-06](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/SJCa7BPhZiMZ9l0U5Xe3n9TN+DoBVFvYjWC1z45JPDc=#page=15>), [TXG-12](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | — |
| 8 | Tax 25% of the exit year's real gain, the sale's and its custody sales', withheld by the bank (under 60: 25% binds), less what those sales withheld | [TXS-13](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-09](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-05](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/SJCa7BPhZiMZ9l0U5Xe3n9TN+DoBVFvYjWC1z45JPDc=#page=3>), [TXG-08](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>) | — |
| 9 | No distribution fee on tracking funds; order through the distributor | [MF-25](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/yC2TN9CtZzPO8Yj5JpRxmfLeg7C4UCrAfbCcchwXa2I=#page=3>), [MF-11](<https://www.new.isa.gov.il/images/Fittings/isa/asset_library_pic/al_lobby/al_lobby-628ccfb552dac/Hashka01.pdf>), [MF-26](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/YeLGailVs4sAQNAXci5Zo3BCViCj7pr1tFrgiQP0KVw=#page=10>) | — |

| Year end | Paid in (nominal) | Balance (nominal) | Fees to date | Tax during to date | Balance / I_m (real) |
|---|---|---|---|---|---|
| 1 | 44,323.77 | 45,930.39 | 363.34 | 1.22 | 44,810.14 |
| 2 | 69,255.64 | 73,888.82 | 875.51 | 6.41 | 70,328.44 |
| 3 | 94,810.81 | 103,975.32 | 1,569.42 | 18.43 | 96,551.42 |
| 4 | 121,004.85 | 136,316.49 | 2,458.78 | 40.40 | 123,496.01 |
| 5 | 147,853.75 | 171,045.79 | 3,558.11 | 75.70 | 151,179.55 |

Result: V_T = 166,863.37; real 147,482.90; tax 4,011.38.

**Expected (as written to scenarios.md):** Real V_T/I_T = 147,482.90; nominal V_T = 166,863.37; fees: trade 791.03, spread 0.00, custody 2,846.28, fund (δ) 91.85; tax during 75.70 (withheld at the sales of units that paid custody); tax at exit 4,011.38; G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 4,087.07 off the run's tax, against θ × V of 834.32. Subject to Q1, Q2.

### S16 TASE-registered foreign fund (קרן חוץ), FX index for tax

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | Gross return of the exposure g = (1 + r_g)^(1/12) − 1 (A-01 entered) | method A-01 (input) | — |
| 2 | Fund costs inside the price, δ/12 a month: fixed fee 0.07% + fund-level withholding drag 0.23% (A-11 = 1.5% × 15%, TXF-16) | [ETF-13](<https://api.justice.gov.il/reshumot/resolver?path=akn%2Fil%2FofficialGazette%2FgeneralSL%2F7646%2Fheb>), [ETF-14](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/MOnw27H4IBa9ZTkifP5j5xzxBdxgaU9CgjQ1742zkV4=#page=2>), [MF-16](<https://www.new.isa.gov.il/images/Fittings/isa/asset_library_pic/al_lobby/al_lobby-628ccfb552dac/Hashka01.pdf>) | — |
| 3 | Each contribution is one order: trade value V and commission c with V + c = cash, c = max(25, 0.3% × V) | [BRK-16](<https://www.boi.org.il/media/mi2driua/159a.pdf>) | — |
| 4 | Bought at the ask: NAV × (1 + half-spread 0 (not given; A-08 default)); the price paid is the cost basis. The bank withholds the tax, and no document of the bank confirms that its withholding counts a commission, so the gain counts none (G-20) | [ETF-06](<https://api.justice.gov.il/reshumot/resolver?path=akn%2Fil%2FofficialGazette%2FgeneralSL%2F7646%2Fheb#page=6>), [ETF-07](<https://www.new.isa.gov.il/images/Fittings/isa/asset_library_pic/al_lobby/al_lobby-62bd445f910eb/mutualfund091024.pdf>), [TXG-12](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-06](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/SJCa7BPhZiMZ9l0U5Xe3n9TN+DoBVFvYjWC1z45JPDc=#page=15>), TXS OQ12; method G-20 (TXS OQ12) | — |
| 5 | Custody 0.15% (no minimum given, Q21) of market value at each quarter end, taken from the holding by a sale of units at the bid, NAV less the half-spread, oldest first and with no commission counted: a sale for tax, its real gain (the fall's cap; a loss measured in nominal terms) one base with the year's other such sales, 25% of it withheld that year, and the tax itself paid by selling more units (method F-08 step 5); a year that ends in a loss leaves it unused | [BRK-16](<https://www.boi.org.il/media/mi2driua/159a.pdf>), [TXS-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-05](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/SJCa7BPhZiMZ9l0U5Xe3n9TN+DoBVFvYjWC1z45JPDc=#page=3>), [TXS-18](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>); convention C9 | — |
| 6 | Exit: sell at the bid, commission on the gross sale; consideration = gross sale value (no commission off it, as step 4) | [BRK-16](<https://www.boi.org.il/media/mi2driua/159a.pdf>), [TXG-12](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-06](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/SJCa7BPhZiMZ9l0U5Xe3n9TN+DoBVFvYjWC1z45JPDc=#page=15>) | — |
| 7 | Real gain per lot = sale value − cost × J_T/J_buy, index J = the exchange rate X_m = 1.01^(m/12): 90% test met (TXF-04); FIFO; the exit year's custody and account fees deducted once where the gain counts them, and the banks here withhold and confirm none (TXS OQ12, method G-20) | [TXS-06](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/SJCa7BPhZiMZ9l0U5Xe3n9TN+DoBVFvYjWC1z45JPDc=#page=15>), [TXG-12](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | — |
| 8 | Tax 25% of the exit year's real gain, the sale's and its custody sales', withheld by the bank (under 60: 25% binds), less what those sales withheld | [TXS-13](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-09](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-05](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/SJCa7BPhZiMZ9l0U5Xe3n9TN+DoBVFvYjWC1z45JPDc=#page=3>), [TXG-08](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>) | — |
| 9 | Fund-level foreign withholding is a cost inside the fund, not creditable | [TXF-16](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXF-06](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | — |
| 10 | Accumulating foreign fund: no Israeli rule taxes undistributed income of a non-controlling holder, so tax falls only at sale. No Tax Authority statement was found (Chrome search, 2026-10-22); one secondary source agreed (no longer cited since 2026-11-07); the law implies it → computes, labelled "reading" | [TXF-11](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) (TXF OQ1) | reading |

| Year end | Paid in (nominal) | Balance (nominal) | Fees to date | Tax during to date | Balance / I_m (real) |
|---|---|---|---|---|---|
| 1 | 100,000.00 | 104,732.66 | 1,223.11 | 4.37 | 102,178.21 |
| 2 | 100,000.00 | 110,011.08 | 2,193.73 | 16.12 | 104,710.13 |
| 3 | 100,000.00 | 115,548.03 | 3,213.25 | 35.81 | 107,297.83 |
| 4 | 100,000.00 | 121,355.99 | 4,284.05 | 64.03 | 109,942.54 |
| 5 | 100,000.00 | 127,448.03 | 5,408.64 | 101.38 | 112,645.48 |

Under the TXF-11 reading: real gain vs X 25,847.88, tax 6,461.97, V_T 120,603.71, real 106,596.11.

**Expected (as written to scenarios.md):** Real V_T/I_T = 106,596.11; nominal V_T = 120,603.71; fees: trade 681.45, spread 0.00, custody 3,416.80, fund (δ) 1,692.74; tax during 101.38 (withheld at the sales of units that paid custody); tax at exit 6,461.97 (25% of the real gain vs the exchange rate, 25,847.88, with the exit year's custody sales 149.39, less what they withheld); label "reading: tax only at sale, by implication from the law, not confirmed by the Tax Authority" (TXF-11; "secondary source" until 2026-11-07, when its secondary source stopped being cited); row "listed, not ranked"; G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 6,563.35 off the run's tax, against θ × V of 603.02. Subject to Q21.

### S17 US-domiciled distributing ETF at a foreign broker, with W-8BEN

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 0 | Filled-in inputs | — | **filled in:** start rate 3.107 NIS per USD (Bank of Israel representative rate, 22 Oct 2026, [EDGE](<https://edge.boi.org.il/FusionEdgeServer/sdmx/v2/data/dataflow/BOI.STATISTICS/EXR/1.0/RER_USD_ILS?format=csv&lastNObservations=3&labels=name>)); share price USD 776.56 ([iShares IVV, NAV 21 Oct 2026](<https://www.ishares.com/us/products/239726/ishares-core-sp-500-etf>)); distributions quarterly (ETF-30); no half-spread given (0) |
| 1 | Return 6% in USD; shekel weakens 1% a year → NIS return (1.06 × 1.01) − 1 | method A-01, A-03 | — |
| 2 | Each contribution converted at 0.2% and bought with one order; commission USD 2.5 a trade while an order is under 250 shares (it always is here: at most 91 shares) | [BRK-40](<https://www.inter-il.com/commission/>), [BRK-23](<https://www.leumi.co.il/leumi-hebrew/s3fs-public/newsite/generalpages/general%20terms/General_Terms_and_Conditions_acc.pdf>) | — |
| 3 | Distributions 1.3% a year, quarterly; foreign withholding credited up to the Israeli 25%; at a foreign broker the Israeli part is paid by advance (timing ignored) | [TXF-08](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXF-17](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXF-18](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXF-21](<https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf>) | — |
| 4 | Exit: sell, commission USD 2.5, convert at 0.2%; 25% of the real gain against the exchange rate, by advance; the person reports the gain (form 1325), so each order's commission is in its lot's cost and the sale's comes off the consideration, the conversion fee in neither | [TXF-03](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXF-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXF-22](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-06](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/SJCa7BPhZiMZ9l0U5Xe3n9TN+DoBVFvYjWC1z45JPDc=#page=15>) | — |
| 5 | US withholding 25% with W-8BEN; Israel 25% fully credited → nothing more | [TXF-12](<https://www.irs.gov/pub/irs-trty/israel.pdf#page=16>), [TXF-13](<https://www.irs.gov/forms-pubs/about-form-w-8-ben>) | — |

Result: V_T = 276,439.27; real 244,332.03; foreign tax on distributions 3,123.76, Israeli tax on distributions 0.00; tax at exit 10,620.72 (real gain 42,482.87).

**Expected (as written to scenarios.md):** Real V_T/I_T = 244,332.03; nominal V_T = 276,439.27; fees: trade 653.45, spread 0.00, custody 0.00, fund (δ) 281.95, FX 1,030.98; tax during: US 25% withheld, nothing more in Israel (foreign 3,123.76, Israeli 0.00); tax at exit 10,620.72; flag "US estate tax exposure above USD 60,000 (TXF-27)" from month 33; G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 7,036.40 off the run's tax, against θ × V of 1,382.20; timing note: advances by 30 April ignored. Filled in: start rate 3.107 NIS/USD (BoI, 22 Oct 2026), share price USD 776.56 (iShares, 21 Oct 2026).

### S18 Same ETF without a W-8BEN

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 0 | Filled-in inputs | — | **filled in:** start rate 3.107 NIS per USD (Bank of Israel representative rate, 22 Oct 2026, [EDGE](<https://edge.boi.org.il/FusionEdgeServer/sdmx/v2/data/dataflow/BOI.STATISTICS/EXR/1.0/RER_USD_ILS?format=csv&lastNObservations=3&labels=name>)); share price USD 776.56 ([iShares IVV, NAV 21 Oct 2026](<https://www.ishares.com/us/products/239726/ishares-core-sp-500-etf>)); distributions quarterly (ETF-30); no half-spread given (0) |
| 1 | Return 6% in USD; shekel weakens 1% a year → NIS return (1.06 × 1.01) − 1 | method A-01, A-03 | — |
| 2 | Each contribution converted at 0.2% and bought with one order; commission USD 2.5 a trade while an order is under 250 shares (it always is here: at most 90 shares) | [BRK-40](<https://www.inter-il.com/commission/>), [BRK-23](<https://www.leumi.co.il/leumi-hebrew/s3fs-public/newsite/generalpages/general%20terms/General_Terms_and_Conditions_acc.pdf>) | — |
| 3 | Distributions 1.3% a year, quarterly; foreign withholding credited up to the Israeli 25%; at a foreign broker the Israeli part is paid by advance (timing ignored) | [TXF-08](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXF-17](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXF-18](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXF-21](<https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf>) | — |
| 4 | Exit: sell, commission USD 2.5, convert at 0.2%; 25% of the real gain against the exchange rate, by advance; the person reports the gain (form 1325), so each order's commission is in its lot's cost and the sale's comes off the consideration, the conversion fee in neither | [TXF-03](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXF-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXF-22](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-06](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/SJCa7BPhZiMZ9l0U5Xe3n9TN+DoBVFvYjWC1z45JPDc=#page=15>) | — |
| 5 | Without W-8BEN the US withholds 30%; credit capped at the Israeli 25%, so 5% is lost | [TXF-13](<https://www.irs.gov/forms-pubs/about-form-w-8-ben>), [TXF-18](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | — |

Result: V_T = 275,744.73; real 243,718.17; foreign tax on distributions 3,743.19, Israeli tax on distributions 0.00; tax at exit 10,605.31 (real gain 42,421.24).

**Expected (as written to scenarios.md):** Real V_T/I_T = 243,718.17; nominal V_T = 275,744.73; fees: trade 653.45, spread 0.00, custody 0.00, fund (δ) 281.54, FX 1,029.56; tax during: US 30% withheld; the extra 5% is lost (foreign 3,743.19, Israeli 0.00); tax at exit 10,605.31; flag "US estate tax exposure above USD 60,000 (TXF-27)" from month 33; G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 7,036.40 off the run's tax, against θ × V of 1,378.72; timing note: advances by 30 April ignored. Filled in: start rate 3.107 NIS/USD (BoI, 22 Oct 2026), share price USD 776.56 (iShares, 21 Oct 2026).

### S19 Irish distributing ETF at a foreign broker

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 0 | Filled-in inputs | — | **filled in:** start rate 3.107 NIS per USD (Bank of Israel representative rate, 22 Oct 2026, [EDGE](<https://edge.boi.org.il/FusionEdgeServer/sdmx/v2/data/dataflow/BOI.STATISTICS/EXR/1.0/RER_USD_ILS?format=csv&lastNObservations=3&labels=name>)); share price USD 776.56 ([iShares IVV, NAV 21 Oct 2026](<https://www.ishares.com/us/products/239726/ishares-core-sp-500-etf>)); distributions quarterly (ETF-30); no half-spread given (0) |
| 1 | Return 6% in USD; shekel weakens 1% a year → NIS return (1.06 × 1.01) − 1 | method A-01, A-03 | — |
| 2 | Each contribution converted at 0.2% and bought with one order; commission USD 2.5 a trade while an order is under 250 shares (it always is here: at most 91 shares) | [BRK-40](<https://www.inter-il.com/commission/>), [BRK-23](<https://www.leumi.co.il/leumi-hebrew/s3fs-public/newsite/generalpages/general%20terms/General_Terms_and_Conditions_acc.pdf>) | — |
| 3 | Distributions 1.3% a year, quarterly; foreign withholding credited up to the Israeli 25%; at a foreign broker the Israeli part is paid by advance (timing ignored) | [TXF-08](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXF-17](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXF-18](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXF-21](<https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf>) | — |
| 4 | Exit: sell, commission USD 2.5, convert at 0.2%; 25% of the real gain against the exchange rate, by advance; the person reports the gain (form 1325), so each order's commission is in its lot's cost and the sale's comes off the consideration, the conversion fee in neither | [TXF-03](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXF-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXF-22](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-06](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/SJCa7BPhZiMZ9l0U5Xe3n9TN+DoBVFvYjWC1z45JPDc=#page=15>) | — |
| 5 | Irish fund: expense 0.07% + fund-level US withholding 0.23%; Irish withholding on its distributions open, 0 used; Israel 25% on distributions | [TXF-16](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | flag G-05 |

Result: V_T = 274,262.67; real 242,408.24; foreign tax on distributions 0.00, Israeli tax on distributions 3,103.69; tax at exit 9,913.61 (real gain 39,654.44).

**Expected (as written to scenarios.md):** Real V_T/I_T = 242,408.24; nominal V_T = 274,262.67; fees: trade 653.45, spread 0.00, custody 0.00, fund (δ) 2,802.40, FX 1,025.20; tax during: Irish withholding 0 (open, flagged); Israel 25% by advance (foreign 0.00, Israeli 3,103.69); tax at exit 9,913.61; no US estate exposure: an Irish fund is not US-situs (TXF-27); G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 9,267.19 off the run's tax, against θ × V of 1,371.31; timing note: advances by 30 April ignored. Filled in: start rate 3.107 NIS/USD (BoI, 22 Oct 2026), share price USD 776.56 (iShares, 21 Oct 2026).

### S20 Kupat gemel lehashkaa, list fees

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | Deposits: 20,000 at t = 0 and 2,000 × I_m monthly; no deduction or credit | [TXK-01](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Σ 147,853.75 |
| 2 | Annual ceiling 83,641 per person per calendar year, checked at deposit (figure is institution-strength) | [KGL-02](<https://fs.knesset.gov.il/20/law/20_lsr_343169.pdf>), [KGL-03](<https://fs.knesset.gov.il/20/law/20_lsr_343169.pdf>), [KGL-04](<https://www.gov.il/BlobFolder/dynamiccollectorresultitem/regulation-2829/he/regulation_hm_takanongemel.pdf>), [TXK-02](<https://fs.knesset.gov.il/20/law/20_lsr_343169.pdf>) | all years within |
| 3 | Deposit fee 0% (cap 4%); balance fee 0.8%/12 of the month-end balance (cap 1.05%) | [PF-03](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/oKtbynDaWVkpXLh269S3D5emiZ9xy8ix+3WluIi8DJg=#page=4>), [KGL-15](<https://www.meitav.co.il/media/iejme0rs/%D7%AA%D7%A7%D7%A0%D7%95%D7%9F-%D7%A7%D7%95%D7%A4%D7%AA-%D7%92%D7%9E%D7%9C-%D7%9C%D7%94%D7%A9%D7%A7%D7%A2%D7%94-172024.pdf>), [PF-02](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/oKtbynDaWVkpXLh269S3D5emiZ9xy8ix+3WluIi8DJg=#page=4>), [PF-09](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/bfvsjLN+leExZ3ArqQksAeOdRzFXelp1D6CGA3tNK3g=#page=4>) | — |
| 4 | Direct investment expenses 0.10% added to the balance fee, 0.10%/12 of the month-end balance (method F-15; D16 closed as immaterial) | [PF-10](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/dDKkjTfMz0H3iRxP7u8fpsFM+Hq~v6+ysOsYBj7v7sI=#page=2>) | — |
| 5 | No tax during | [TXK-03](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | 0 |
| 6 | Lump sum at exit: gains are interest income at up to 25%; managers withhold 25% of the real gain (deposits indexed from each deposit month); the real base is set by the law, primary, so no label | [TXK-05](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXK-06](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXK-07](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | real gain 12,096.99 |
| 7 | No National Insurance or health contributions on the deemed interest, which is taxed under s.125C | [TXK-27](<https://api.justice.gov.il/reshumot/resolver?path=akn%2Fil%2FofficialGazette%2FstatuteBook%2F2126%2Fheb#page=14>) | no flag |

| Calendar year | Deposits | Within 83,641 |
|---|---|---|
| 1 | 44,323.77 | yes |
| 2 | 24,931.87 | yes |
| 3 | 25,555.17 | yes |
| 4 | 26,194.04 | yes |
| 5 | 26,848.90 | yes |

| Year end | Paid in (nominal) | Balance (nominal) | Fees to date | Tax during to date | Balance / I_m (real) |
|---|---|---|---|---|---|
| 1 | 44,323.77 | 45,991.58 | 305.54 | 0.00 | 44,869.84 |
| 2 | 69,255.64 | 73,920.26 | 854.54 | 0.00 | 70,358.37 |
| 3 | 94,810.81 | 103,899.47 | 1,665.01 | 0.00 | 96,480.99 |
| 4 | 121,004.85 | 136,048.77 | 2,755.99 | 0.00 | 123,253.47 |
| 5 | 147,853.75 | 170,494.14 | 4,147.63 | 0.00 | 150,691.97 |

Result: B_T = 170,494.14; 25% real: tax 3,024.25, V 167,469.89, real 148,018.98.

**Expected (as written to scenarios.md):** Real V_T/I_T = 148,018.98 with 25% of the real gain (no label); nominal V_T = 167,469.89; gross balance 170,494.14; fees: balance 3,686.78, direct expenses 460.85, deposit 0; tax during 0; tax at exit 3,024.25; ceiling not reached in any year; no National Insurance on the gains (TXK-27); G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 3,024.25 off the run's tax, against θ × V of 837.35. Subject to D15, Q1.

### S21 Kupat gemel lehashkaa, ceiling breached

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | One ceiling per person per calendar year across all managers: 83,641 in 2026 (institution sources only) | [KGL-02](<https://fs.knesset.gov.il/20/law/20_lsr_343169.pdf>), [KGL-03](<https://fs.knesset.gov.il/20/law/20_lsr_343169.pdf>), [TXK-02](<https://fs.knesset.gov.il/20/law/20_lsr_343169.pdf>) | 83,641 |
| 2 | Checked at deposit, not at year end | [KGL-04](<https://www.gov.il/BlobFolder/dynamiccollectorresultitem/regulation-2829/he/regulation_hm_takanongemel.pdf>) | — |
| 3 | Accepted = min(90,000, 83,641); excess routed to the next goal (D12) | [KGL-02](<https://fs.knesset.gov.il/20/law/20_lsr_343169.pdf>); product D12 | accepted 83,641, routed 6,359.00 |
| 4 | The value of the accepted part over 1 year is not asked for, and no market inputs are given | — | — |
| 5 | For G-23 alone, the accepted part run for its year at S20's market and fees: the exit tax 533.20 on what is left, 87,331.61 | [TXG-36](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf#page=75>), [TXG-05](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>); method G-23, §13 | flag G-23 |


**Expected (as written to scenarios.md):** 83,641 accepted; 6,359.00 routed to the next goal; message shown. The 83,641 figure is institution-strength only (KGL-03; D15). Run for its year at S20's market and fees, G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 533.20 off the run's tax, against θ × V of 436.66.

### S22 Kupat gemel lehashkaa, fee discount expiring

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | As S20 with a 0.5% balance-fee discount; the scenario has it revert to 1.05% after 24 months | [KGL-16](<https://www.gov.il/BlobFolder/dynamiccollectorresultitem/regulation-989/he/regulation_h_2017-9-15.pdf>), [PF-02](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/oKtbynDaWVkpXLh269S3D5emiZ9xy8ix+3WluIi8DJg=#page=4>) | — |
| 2 | A discount must last at least 5 years; the CMA circular covers kupat gemel lehashkaa (its scope excludes only sector and guaranteed-return funds). The bylaws' 2 years is the replaced 2012 rule (checked 2026-10-22) | [PF-13](<https://www.gov.il/BlobFolder/dynamiccollectorresultitem/regulation-989/he/regulation_h_2017-9-15.pdf>), [KGL-16](<https://www.gov.il/BlobFolder/dynamiccollectorresultitem/regulation-989/he/regulation_h_2017-9-15.pdf>) | 5 years |
| 3 | So inside the 60-month horizon the fee stays 0.5%; no PF-14 trigger (withdrawal, transfer, deposits stopping) occurs | [PF-13](<https://www.gov.il/BlobFolder/dynamiccollectorresultitem/regulation-989/he/regulation_h_2017-9-15.pdf>), [PF-14](<https://www.gov.il/BlobFolder/dynamiccollectorresultitem/regulation-989/he/regulation_h_2017-9-15.pdf>) | B_T 172,014.71 |
| 3' | For reference, reverting at month 24 as the scenario states would give B_T 169,864.44; the rule does not allow it | [PF-13](<https://www.gov.il/BlobFolder/dynamiccollectorresultitem/regulation-989/he/regulation_h_2017-9-15.pdf>) | flag |
| 4 | Exit tax as S20 | [TXK-07](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | — |


**Expected (as written to scenarios.md):** Real V_T/I_T = 149,026.95 (25% real), nominal 168,610.32; balance fees 2,317.48; tax at exit 3,404.39; G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 3,404.39 off the run's tax, against θ × V of 843.05. The discount cannot revert inside 5 years (PF-13 covers kupat gemel lehashkaa), so the fee stays 0.5% for the whole 60 months; the scenario's 24-month reversion is not allowed by the rule (it would give real 147,601.56). Subject to D15.

### S23 Keren hishtalmut, employee, horizon past 6 years

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | Employee deposit 2.5% × 12,000 = 300 from net salary, no deduction or credit; benefited (≤ 2.5% of determining salary) | [TXH-04](<https://www.gov.il/BlobFolder/dynamiccollectorresultitem/review-15102025/he/reviews-and-publishes_review-15102025.pdf>), [TXH-08](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [KH-04](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | 300/month nominal |
| 2 | Employer 7.5% × 12,000 = 900 ≤ 7.5% × 15,712: not taxed at deposit | [TXH-01](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXH-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | 900/month |
| 3 | Balance fee 0.6% (cap 2%), no deposit fee; direct expenses 0.11% inside the return | [KH-22](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/oKtbynDaWVkpXLh269S3D5emiZ9xy8ix+3WluIi8DJg=#page=6>), [PF-06](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/oKtbynDaWVkpXLh269S3D5emiZ9xy8ix+3WluIi8DJg=#page=6>), [PF-10](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/dDKkjTfMz0H3iRxP7u8fpsFM+Hq~v6+ysOsYBj7v7sI=#page=2>) | — |
| 4 | No tax during | [TXH-18](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | 0 |
| 5 | Exit at month 84 > 6 years from the first payment date (clock from month 0 per the scenario): all exempt | [TXH-09](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [KH-11](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | tax 0 |

Own money:

| Year end | Paid in (nominal) | Balance (nominal) | Fees to date | Tax during to date | Balance / I_m (real) |
|---|---|---|---|---|---|
| 1 | 3,600.00 | 3,701.57 | 14.13 | 0.00 | 3,611.29 |
| 2 | 7,200.00 | 7,597.47 | 55.30 | 0.00 | 7,231.38 |
| 3 | 10,800.00 | 11,697.90 | 124.93 | 0.00 | 10,862.66 |
| 4 | 14,400.00 | 16,013.59 | 224.52 | 0.00 | 14,507.52 |
| 5 | 18,000.00 | 20,555.85 | 355.62 | 0.00 | 18,168.38 |
| 6 | 21,600.00 | 25,336.57 | 519.91 | 0.00 | 21,847.65 |
| 7 | 25,200.00 | 30,368.28 | 719.11 | 0.00 | 25,547.77 |

Employer line:

| Year end | Paid in (nominal) | Balance (nominal) | Fees to date | Tax during to date | Balance / I_m (real) |
|---|---|---|---|---|---|
| 1 | 10,800.00 | 11,104.72 | 42.40 | 0.00 | 10,833.87 |
| 2 | 21,600.00 | 22,792.41 | 165.91 | 0.00 | 21,694.14 |
| 3 | 32,400.00 | 35,093.69 | 374.80 | 0.00 | 32,587.98 |
| 4 | 43,200.00 | 48,040.77 | 673.55 | 0.00 | 43,522.57 |
| 5 | 54,000.00 | 61,667.55 | 1,066.86 | 0.00 | 54,505.13 |
| 6 | 64,800.00 | 76,009.72 | 1,559.72 | 0.00 | 65,542.94 |
| 7 | 75,600.00 | 91,104.83 | 2,157.34 | 0.00 | 76,643.32 |

**Expected (as written to scenarios.md):** Own money (ranked): real V_T/I_T = 25,547.77; nominal V_T = 30,368.28; paid in 25,200.00; fees: balance 607.70, direct 111.41; tax 0. Employer line "only available here" (900/month): real 76,643.32, nominal 91,104.83; both exempt at exit. Subject to Q1.

### S24 Keren hishtalmut, horizon 4 years (locked, listed not ranked)

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | Horizon 48 < 72 months: locked; listed, not ranked, valued at its first lawful exit date (month 72) | method B3; [TXH-09](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [KH-10](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | — |
| 2 | Value at month 72: contributions stop at the goal's horizon (month 48), the balance grows to month 72 (product D16) | [TXH-09](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | 17,739.10 (real 15,296.37) |
| 3 | Opt-in early withdrawal at month 48: own deposits are not taxed again; gains are taxed at ordinary s.121 rates (s.125C(d)(5)); the fund withholds 47% and the excess is refunded (A-14) | [TXH-13](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXH-15](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/qp4kOfn567Y9SVzCZ9fzttZlVRiBvp0mJWMdq5kP+yc=#page=2>), [TXI-06](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | gains 1,613.59 |
| 4 | Which schedule: the gains are interest income, not personal-effort income, so the s.121 schedule for passive income starts at 31% (salary 144,000 + gains stays below 301,200) | [TXG-03](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>), [TXH-11](<https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf>) | 31% → 500.21 |
| 5 | Withholding 47% at payment, refund through a return | [TXH-15](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/qp4kOfn567Y9SVzCZ9fzttZlVRiBvp0mJWMdq5kP+yc=#page=2>), [TXG-25](<https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf>) | withheld 758.39 |
| 6 | Employer line on early withdrawal: benefited employer deposits (43,200) are work income when received, stacked on salary 144,000 → 20% band; their gains at 31% | [TXH-13](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXH-01](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXG-02](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>), [TXG-03](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>) | tax on deposits 8,640.00, on gains 1,500.64 |


**Expected (as written to scenarios.md):** (a) Listed, not ranked, "locked until month 72": value at month 72 = 17,739.10 nominal, 15,296.37 real (deposits stop at month 48, product D16). Exempt then. (b) Opt-in at month 48: balance 16,013.59, gains 1,613.59; tax at 31% (income not from personal effort, TXG-03) = 500.21 → V = 15,513.38, real 14,054.35; 47% withheld (758.39), difference refunded (A-14). Employer line (b): balance 48,040.77, tax on deposits 8,640.00 + on gains 1,500.64 (31%). NI and health on early-withdrawal gains not modelled (G-27). Subject to Q1.

### S25 Keren hishtalmut, salary above the determining-salary cap

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | Determining salary capped at 15,712 a month | [TXH-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | — |
| 2 | Own deposit 2.5% × 20,000 = 500: benefited part 392.80 (2.5% of 15,712), excess 107.20 | [TXH-08](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | — |
| 3 | Gains on the excess own deposits: 25% of the real gain at withdrawal (two managers state this; institution) | [TXH-11](<https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf>) | tax 257.96 |
| 4 | Employer 7.5% × 20,000 = 1,500: benefited 1,178.40; excess 321.60 is salary when paid | [TXH-01](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXH-03](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | — |
| 5 | Income tax on the excess at the brackets of the year it is paid: salary 240,000 + 3,859.20 a year is in the 31% band through 2029; from 2030 the 20% band's top, 228,000 grown by 2.5% a year from 2028 (frozen to 2027), passes it | [TXG-02](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>), [TXH-03](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXG-09](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>), [TXG-06](<https://fs.knesset.gov.il/25/law/25_lsr_5396578.pdf>) | 7,100.93 over 84 months |
| 6 | Employee NI and health on the excess at the full salary rate 12.17% (salary is above 7,703 a month); National Insurance's circular 1473 puts the excess in the base, so no label since 2026-11-07 (that it falls in the month paid is the rule base's inference, which does not move this figure: salary plus excess stays inside the full-rate band) | [TXG-35](<https://www.btl.gov.il/Insurance/Rates/Pages/%D7%9C%D7%A2%D7%95%D7%91%D7%93%D7%99%D7%9D%20%D7%A9%D7%9B%D7%99%D7%A8%D7%99%D7%9D.aspx>), [TXH-26](<https://www.btl.gov.il/Insurance/HozrimBituah/Hozrim/%d7%94%d7%9b%d7%a0%d7%a1%d7%95%d7%aa%20%d7%a2%d7%95%d7%91%d7%93%20%d7%a9%d7%9b%d7%99%d7%a8%20%d7%94%d7%a4%d7%98%d7%95%d7%a8%d7%95%d7%aa%20%d7%9e%d7%aa%d7%a9%d7%9c%d7%95%d7%9d%20%d7%93%d7%9e%d7%99%20%d7%91%d7%99%d7%98%d7%95%d7%97%202019%20(004).pdf#page=3>), [TXH-01](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | 3,287.65 over 84 months |
| 7 | Gains on the employer excess: 25% of the real gain at withdrawal (institution) | [TXH-11](<https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf>) | tax 773.87 |
| 8 | Benefited parts exempt after 6 years | [TXH-09](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | 0 |


**Expected (as written to scenarios.md):** Own money (500/month): real V_T/I_T = 42,362.61, nominal 50,355.83; benefited 392.80/month exempt, excess 107.20/month taxed 25% of its real gain at exit (257.96, institution source). Employer line: gross 151,841.38; less tax on the excess at deposit 7,100.93 (31% to 2029, 20% after) and NI and health 3,287.65 (12.17%), and 25% real on the excess gains at exit 773.87: net 140,678.92 nominal (deposit-time taxes subtracted at face value, as F-52). Subject to Q1.

### S26 Self-employed keren hishtalmut

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 0 | Filled-in inputs | — | **filled in:** r_g 6%, π 2.5%, balance fee 0.6%, direct expenses 0.11% (as the employee study-fund example) |
| 1 | Deduction up to 4.5% of income (capped at 293,397): 9,000, worth its marginal tax (200,000 → 191,000, all in the 20% band) | [TXH-05](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXG-02](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>) | 1,800.00 a year |
| 2 | All 20,566 is benefited; gains exempt after 6 years | [TXH-08](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXH-09](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | — |
| 3 | First payment in December of year 1 → 6 years ends at month 84, after the 72-month horizon: locked at the horizon, listed with its value at month 84 | [TXH-09](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [KH-11](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | — |

| Point | Balance (nominal) | Real |
|---|---|---|
| horizon (month 72) | 141,371.97 | 121,904.61 |
| first lawful exit (month 84), deposits stopped at month 72 (product D16) | 148,793.78 | 125,175.03 |

**Expected (as written to scenarios.md):** Deduction 9,000.00 a year worth 1,800.00 at τ_m = 20%; net outlay 18,766.00 a year for 20,566 deposited. Balance at the 72-month horizon 141,371.97 (real 121,904.61), locked until month 84 (6 years from the first payment date); value at month 84, exempt, with deposits stopped at the horizon (product D16): 148,793.78 (real 125,175.03); listed, not ranked. Filled in: r_g 6%, π 2.5%, fees as the employee study-fund example.

### S27 Pension deposit by an employee

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | Credit 35% on employee deposits up to 7% of eligible income, eligible income capped at 116,400 a year | [TXP-01](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXP-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXP-27](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | cap 8,148.00 |
| 2 | Existing employee deposits 6% × 120,000 = 7,200.00 use the cap first | [TXP-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | headroom 948.00 |
| 3 | New deposits a year (≥ 3,638.88) exceed the headroom, so the credit cap binds: credit = 35% × 948.00 | [TXP-01](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXP-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | 331.80 a year |
| 3a | The credit is worth at most the year's tax before it (TXP OQ20): the tax at the brackets on 120,000, without credit points (G-23), is 13,435.20, above 35% of the whole cap, 2,851.80, so the cap on the credit does not bind | [TXP-01](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXG-02](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>) | no change |
| 4 | Equal net outlay: gross deposit D_m = 300 × I_m + credit/12 (credit spread evenly; whether payroll gives it monthly is open, TXP OQ6) | method F-30 (B1); [TXP-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | D_1 = 328.15 |
| 4a | From 2028 the cap 116,400 grows by π each year (frozen to 2027, then the CPI rise of each year before); from 2029 it passes the salary, so the cap is 7% × 120,000 = 8,400 and the credit 420.00 a year | [TXP-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXG-09](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>), [TXG-06](<https://fs.knesset.gov.il/25/law/25_lsr_5396578.pdf>) | year 3 (2028): 388.84; from year 4 (2029): 420.00 |
| 5 | Beneficiary-member test (16% of average wage = 26,436, employer money counted): year 1 total 26,170.68; year 4 with its own credit, 26,481.61, crosses it (year 5 with the year-1 credit: 26,470.64) — no effect: all salary is insured income, so the s.45A(e) cap is the one of step 4a in each year (8,148 through 2027, 8,310.96 in 2028, 8,400 from 2029) and the s.47(b1) tiers are 0 | [TXP-03](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXP-04](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXP-06](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | no change |
| 6 | Selected fund fees 1% of deposits + 0.22% of balance (caps 6%, 0.5%); insurance 1.5% of deposits (entered, A-17) | [PEN-23](<https://www.gov.il/BlobFolder/dynamiccollectorresultitem/notice-2024-097/he/Regulations_regarding_the_selection_of_%20a_provident_fund-updating%20_(pdf).pdf>), [PF-04](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/oKtbynDaWVkpXLh269S3D5emiZ9xy8ix+3WluIi8DJg=#page=5>), [PEN-15](<https://www.gov.il/BlobFolder/dynamiccollectorresultitem/regulation-1075/he/regulation_h_2016-3-4-appendixb.pdf>) | — |
| 7 | Employer 6.5% + 6% severance = 1,250 a month, within the 7.5% and severance ceilings: not taxed at deposit | [PEN-03](<https://www.gov.il/BlobFolder/guide/labor-wage/he/workers-rights_working-conditions_pension_Pension2016.pdf>), [TXP-10](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXP-11](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | — |
| 8 | No tax during; exit at 60 is an annuity whose value needs conversion factors: blocked | [TXP-13](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXP-14](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) (PEN OQ7) | blocked (G-03) |
| 9 | G-23: the same run with the tax that caps the credit less the 2¼ credit points every resident has; the points grow with prices from 2028 and the salary is held nominal, so from year 19 the tax left no longer covers both credits and the cap binds (TXP OQ20) | [TXG-36](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf#page=75>), [TXG-05](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>), [TXP-01](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>); method G-23, §13 | leaves 5,661.07 less, against θ × V of 1,598.26 |


**Expected (as written to scenarios.md):** Gross deposit D_m = 300 × I_m + 27.65 in 2026 and 2027 (credit 331.80 a year; the 7% cap binds — the scenario title says it does not, see Q18), + 32.40 in 2028 (credit 388.84) and + 35.00 from 2029 (credit 420.00); month-1 gross deposit 328.15. Gross balance at 60 (month 360): 319,652.75 nominal, 176,470.98 real; fees: deposit 1,600.15, insurance 2,400.22, balance 7,743.50. Flags "exit: annuity rules, blocked (G-03)", G-23 (the same run with the credit valued at the 2¼-point floor, TXG-36 at TXG-05's value, leaves 5,661.07 less, against θ × V of 1,598.26) and TXP-OQ20 (at the floor the credit's cap at the year's tax binds, as the points grow with prices and the salary is held nominal); listed, not ranked. Employer line (1,250/month, same fees and insurance): 957,985.61 nominal, 528,875.97 real (972,723.85 if insurance is not charged on employer money, Q18). Subject to Q1, Q18.

### S28 Pension deposit, credit cap binding

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 0 | Filled-in inputs | — | **filled in:** age 30, r_g 5%, π 2%, selected fund 1% of deposits + 0.22% of balance, insurance 1.5% of deposits, employer 6.5% + 6% severance (as the 300 NIS pension example) |
| 1 | Existing 6% × 180,000 = 10,800 already exceeds the 8,148 cap → no credit on new money; gross = net = 1,000 × I_m | [TXP-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | — |
| 2 | Fees and insurance as the pension example | [PEN-23](<https://www.gov.il/BlobFolder/dynamiccollectorresultitem/notice-2024-097/he/Regulations_regarding_the_selection_of_%20a_provident_fund-updating%20_(pdf).pdf>), [PEN-15](<https://www.gov.il/BlobFolder/dynamiccollectorresultitem/regulation-1075/he/regulation_h_2016-3-4-appendixb.pdf>) | — |
| 3 | Locked until 60 and the annuity exit is blocked: listed with its gross balance at the horizon | [TXP-14](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) (PEN OQ7) | G-03 |


**Expected (as written to scenarios.md):** No part of the extra deposit earns the credit (existing 10,800 > cap 8,148; the text "10,800/year already credited" should read 8,148); gross = net = 1,000 × I_m. Gross balance at the 10-year horizon: 164,004.04 nominal, 134,540.44 real; fees: deposit 1,328.16, insurance 1,992.24, balance 1,632.98; flag "exit: annuity rules, blocked"; listed, locked until 60. Employer line (1,875/month): 279,975.19 nominal, 229,677.17 real. Filled in: age 30, r_g 5%, π 2%, fees, insurance and employer rates as the 300 NIS pension example.

### S29 Beneficiary member, self-employed

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 0 | Filled-in inputs | — | **filled in:** r_g 5%, π 2%, fund fees 1% + 0.22%, insurance 1.5% (as the 300 NIS pension example); deposits 40,000/12 a month, constant nominal |
| 1 | Deposits 40,000 ≥ 26,436 → beneficiary member | [TXP-03](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | yes |
| 2 | First tier: 11% × min(240,000, 116,400) | [TXP-06](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXP-31](<https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf>) | 12,804.00 |
| 3 | Second tier on the base 40,000 − 26,436 with additional income 116,400.00: min(base, 7% × AI) + min(4% × AI, base − 12% × AI if positive) | [TXP-31](<https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf>) | 8,148.00 |
| 4 | Deduction worth its marginal tax: 240,000 → 219,048.00 | [TXG-02](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>) | 5,510.40 |
| 5 | Rest 19,048.00 to the s.45A(e) credit, cap 5% × min(240,000, 232,800) | [TXP-04](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | credited 11,640.00, credit 4,074.00 |
| 5b | The credit is worth at most the tax left after the deduction (TXP OQ20): the tax at the brackets on 219,048.00, without credit points (G-23), is 33,201.60, so the cap on the credit does not bind | [TXP-01](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXG-02](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>) | no change |
| 5a | From 2028 the caps, the floor and the brackets grow by π each year (frozen to 2027, then the CPI rise of each year before); the same net outlay 30,415.60 then buys gross deposits of 39,663.69 in 2028, 39,115.75 in 2035 and 39,895.60 in 2045 (F-30 solved each year) | [TXG-09](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>), [TXG-06](<https://fs.knesset.gov.il/25/law/25_lsr_5396578.pdf>), [TXP-06](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXP-04](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | — |
| 6 | Exit blocked (annuity), listed with the gross balance at the horizon | [TXP-14](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) (PEN OQ7) | G-03 |
| 7 | G-23: the same run with the deduction and the credit valued against each tax less the 2¼ credit points every resident has, the points grown with prices from 2028 as the brackets are | [TXG-36](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf#page=75>), [TXG-05](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>); method G-23, §13 | leaves 0.00 less, against θ × V of 6,366.95 |


**Expected (as written to scenarios.md):** Deposit side: deduction 20,952.00 (first tier 12,804.00, second tier 8,148.00) worth 5,510.40; credit 35% × 11,640.00 = 4,074.00; total relief 9,584.40 a year, so 40,000 deposited costs 30,415.60 net. Gross balance at 20 years: 1,273,390.37 nominal, 856,955.21 real; flag "exit: annuity rules, blocked"; 0.5% credit and age-50 enlargement blocked (G-13); no G-23: at its income the tax after the 2¼ credit points (TXG-36 at TXG-05's value) still covers the relief, so the run at that floor leaves the same. Filled in: r_g 5%, π 2%, fees and insurance as the 300 NIS pension example.

### S30 Provident fund for annuity vs pension, same money

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | Same tax category as a pension fund: same deposit-side credit as S27, year by year | [TXP-24](<https://fs.knesset.gov.il/16/law/16_lsr_299984.pdf>), [TXP-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | credit 331.80 a year in 2026 and 2027, 388.84 in 2028, 420.00 from 2029 |
| 2 | Fees 0.5% of balance, 0% of deposits (caps 1.05% / 4%); no pooled insurance | [PEN-22](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/oKtbynDaWVkpXLh269S3D5emiZ9xy8ix+3WluIi8DJg=#page=4>), [PEN-35](<https://api.justice.gov.il/reshumot/resolver?path=akn%2Fil%2FofficialGazette%2FgeneralSL%2F6349%2Fheb#page=2>) | — |
| 3 | Exit blocked as S27 | [TXP-14](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) (PEN OQ7) | G-03 |
| 4 | G-23 as S27 step 9: the credit at the floor of credit points, its cap binding from year 19 (TXP OQ20) | [TXG-36](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf#page=75>), [TXG-05](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>), [TXP-01](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>); method G-23, §13 | leaves 5,712.53 less, against θ × V of 1,562.95 |


**Expected (as written to scenarios.md):** Gross deposit as S27 (300 × I_m + 27.65 in 2026 and 2027, + 32.40 in 2028, + 35.00 from 2029). Gross balance at 60: 312,589.94 nominal, 172,571.80 real; balance fees 17,460.65; no deposit fee, no insurance. Employer line: 933,375.45 nominal, 515,289.41 real. Exit blocked (G-03), listed; flags G-03, G-23 (the same run with the credit valued at the 2¼-point floor, TXG-36 at TXG-05's value, leaves 5,712.53 less, against θ × V of 1,562.95) and TXP-OQ20 (at the floor the credit's cap at the year's tax binds, as the points grow with prices and the salary is held nominal). Subject to Q1, Q18.

### S31 Child savings, provident route, doubled

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | NII deposits 58 a month (2026), updated once a year on 1 January by the CPI rise: year k deposit = 58 × I_(12(k−1)) (D7 closed: the rule's annual step) | [CS-03](<https://www.btl.gov.il/benefits/children/HisahoLayeled/Pages/default.aspx>) | — |
| 2 | Parental addition of the same amount from birth (doubling) → 116 a month in 2026; deposits months 1..216 | [CS-04](<https://www.btl.gov.il/benefits/children/HisahoLayeled/Pages/HisahonKupot.aspx>) | — |
| 3 | Born 2026-01-01 (2017+ cohort): 291 at age 3, 291 at 13 (boy) or 12 (girl), 582 at 21 if nothing was withdrawn; each CPI-updated each 1 January | [CS-13](<https://www.btl.gov.il/benefits/children/HisahoLayeled/Pages/MeshihaHisahon.aspx>) | sex not given (Q10): both shown |
| 4 | Growth at r_g 6%; no management fees until 21 (NII pays); after 21 up to the legal cap of 1.05% of the balance (not reached here) | [CS-18](<https://fs.knesset.gov.il/20/law/20_lsr_316719.pdf>) | — |
| 5 | Deposits, addition and grants are not income: they are principal | [TXK-19](<https://fs.knesset.gov.il/20/law/20_lsr_316719.pdf#page=29>) | — |
| 6 | Tax at withdrawal, provident route: 25% of the real gain, withheld; the fund is a kupat gemel lehashkaa, so the Ordinance's lump-sum rule applies (s.125ג(ב); no label since 2026-11-07, when TXK-23's rate was re-sourced from a press guide to the law) | [TXK-20](<https://www.btl.gov.il/About/faq/SaveMoneyFAQ/Pages/tax.aspx>), [TXK-23](<https://fs.knesset.gov.il/25/law/25_lsr_4690532.pdf#page=2>), [TXK-07](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | see table |

| Case | Paid in by 18 | Balance at 18 | Real gain at 18 | Tax if withdrawn at 18 | Balance at 21 | Real gain at 21 | Tax if withdrawn at 21 |
|---|---|---|---|---|---|---|---|
| boy | 30,491.19 | 52,470.43 | 16,234.29 | 4,058.57 | 63,375.24 | 24,039.04 | 6,009.76 |
| girl | 30,483.81 | 52,490.19 | 16,254.04 | 4,063.51 | 63,398.77 | 24,062.57 | 6,015.64 |

Grants (nominal): month 36: 308.81, month 156: 376.44, month 252: 882.12

**Expected (as written to scenarios.md):** Gross balance at 18 = 52,470.43 (boy) / 52,490.19 (girl), real 36,737.67 / 36,751.50; at 21 = 63,375.24 / 63,398.77, real 41,813.45 / 41,828.98. Tax if withdrawn at 21: 6,009.76 / 6,015.64 (25% of the real gain, no label, TXK-23); at 18: 4,058.57 / 4,063.51. Grants: 308.81 at 3, 376.44 at 13 (boy) or 369.06 at 12 (girl), 882.12 at 21. Fees 0 until 21, then up to 1.05% of the balance (CS-18; see S54). Subject to Q10 (sex).

### S32 Child savings, bank route

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 0 | Filled-in inputs | — | **filled in:** 3% kept after 18 (same rate) |
| 1 | Deposits and grants as the provident child-savings example (boy; grant at 13 = month 156; 582 at 21) | [CS-03](<https://www.btl.gov.il/benefits/children/HisahoLayeled/Pages/default.aspx>), [CS-04](<https://www.btl.gov.il/benefits/children/HisahoLayeled/Pages/HisahonKupot.aspx>), [CS-13](<https://www.btl.gov.il/benefits/children/HisahoLayeled/Pages/MeshihaHisahon.aspx>) | — |
| 2 | Bank track: fixed unlinked 3%, compounded annually-effective | [CS-23](<https://data.gov.il/he/datasets/mof/savingsplaninterest>) (public rate data stale) | — |
| 3 | Tax at withdrawal on an unlinked bank deposit: 15% of the nominal gain, withheld (the rate the Ordinance sets on unlinked interest, s.125ג(ג)(1); applying it to child savings is the site reading, labelled) | [TXK-29](<https://mr.gov.il/ilgstorefront/he/p/attachment/005056BF19AF1EDA95B333678AA98121/%D7%9E%D7%A1%D7%9E%D7%9B%D7%99%20%D7%94%D7%9C%D7%99%D7%9A#page=7>), [TXK-20](<https://www.btl.gov.il/About/faq/SaveMoneyFAQ/Pages/tax.aspx>) | — |


**Expected (as written to scenarios.md):** At 18 (boy): 39,701.73 nominal, 27,797.54 real; interest 9,210.54; tax if withdrawn 1,381.58. At 21: 44,265.27 nominal, 29,205.15 real; interest 12,891.96; tax if withdrawn 1,933.79 (15% of the nominal gain, label "reading", TXK-29); net 42,331.47. Flag "rates data stale". Filled in: 3% after 18.

### S33 IRA hishtalmut with brokerage inside

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | An IRA is a provident fund in personal management; an IRA hishtalmut follows hishtalmut tax rules | [TXK-16](<https://fs.knesset.gov.il/16/law/16_lsr_299984.pdf>), [TXK-17](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | — |
| 2 | Two fee layers: manager balance fee 0.3% (cap 2%) plus the bank tariff inside the account | [IRA-17](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/oKtbynDaWVkpXLh269S3D5emiZ9xy8ix+3WluIi8DJg=#page=6>), [PF-06](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/oKtbynDaWVkpXLh269S3D5emiZ9xy8ix+3WluIi8DJg=#page=6>), [IRA-21](<https://www.meitav.co.il/media/r2djwzpw/26061426l-תוצאות-מכרז-לניהול-אישי-2026-לאומי.pdf>) | — |
| 3 | Holding the S14 ETF: δ = 1.1085%, half-spread 0.05%; buy and sell 0.1% min 15; custody 0.05% a quarter (no minimum given, Q21) | [ETF-13](<https://api.justice.gov.il/reshumot/resolver?path=akn%2Fil%2FofficialGazette%2FgeneralSL%2F7646%2Fheb>), [BRK-16](<https://www.boi.org.il/media/mi2driua/159a.pdf>) | — |
| 4 | r_g 6%, π 2.5% taken from S14 (not restated in S33, Q19) | — | — |
| 5 | No tax inside; exit after the 6-year clock: exempt (balance assumed all benefited, Q19) | [TXK-17](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXH-09](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | 0 |

| Year end | Paid in (nominal) | Balance (nominal) | Fees to date | Tax during to date | Balance / I_m (real) |
|---|---|---|---|---|---|
| 1 | 250,000.00 | 260,392.65 | 4,476.66 | 0.00 | 254,041.61 |
| 2 | 250,000.00 | 271,624.30 | 8,755.70 | 0.00 | 258,535.92 |
| 3 | 250,000.00 | 283,340.40 | 13,219.31 | 0.00 | 263,109.73 |
| 4 | 250,000.00 | 295,561.86 | 17,875.45 | 0.00 | 267,764.46 |
| 5 | 250,000.00 | 308,310.47 | 22,732.42 | 0.00 | 272,501.53 |

**Expected (as written to scenarios.md):** Real V_T/I_T = 272,092.92; nominal V_T = 307,848.16; fees: trade 557.91, spread 282.46, custody 2,795.46, fund (δ) 15,380.09, IRA manager 4,178.82; tax 0 (exempt). Subject to Q19, Q21.

### S34 Exit at age 60 with low other income

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | Ledger as S14 with 300,000 now, no monthly; the exit year's gain is the sale's real gain 38,791.88 and that year's custody sales' 218.67, which withheld 54.67 (method F-08 step 5) | as S14 | 39,010.55 |
| 2 | Person reaches 60 in the exit tax year: the 10/14/20/31% brackets apply to all taxable income | [TXG-04](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-23](<https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf>) | — |
| 3 | Real capital gain is taxed at a maximum rate of 25% as the top slice; lower brackets apply first | [TXG-07](<https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf>), [TXG-08](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>), [TXS-01](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | — |
| 4 | Tax = Σ over the slice from Y = 60,000 to Y + real of min(bracket rate, 25%), the brackets of the exit year 2030: the 2026 bounds × 1.025³ (frozen to 2027, then the CPI rise of each year before; π = 2.5%) | [TXG-07](<https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf>), [TXG-09](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>), [TXG-06](<https://fs.knesset.gov.il/25/law/25_lsr_5396578.pdf>) | 4,237.96 |
| 5 | Bank withholds 25% regardless; difference refunded through a return or form 0135 (A-14 on) | [TXS-23](<https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf>), [TXS-05](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/SJCa7BPhZiMZ9l0U5Xe3n9TN+DoBVFvYjWC1z45JPDc=#page=3>), [TXG-25](<https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf>) | withheld 9,752.64, refund 5,514.68 |
| 6 | Credit points come off the whole computed tax, special-rate income included; the person's points are not an input, so none are applied. What the tax on the other income of 60,000 leaves unused of the 2¼ points (TXG-36 at TXG-05's value) bounds how much lower the run's taxes could be (G-23), and so does counting every item the bank's withholding leaves out, the commissions and the custody, at the exit and at each earlier year's custody sales grown to the exit (G-20). A year's tax is lowered once, so G-20's part of each year comes off what the points can take off it | [TXG-05](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>), [TXG-36](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf#page=75>), [TXS-06](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/SJCa7BPhZiMZ9l0U5Xe3n9TN+DoBVFvYjWC1z45JPDc=#page=15>); method G-20, G-23, §13 | G-20 702.46, G-23 1,036.40; together 1,738.86, below P-01's 0.5% of what is left, 1,808.80: no flag |


**Expected (as written to scenarios.md):** Real gain 38,791.88, with the exit year's custody sales 39,010.55; tax at the brackets 4,237.96 (capped at 25% slice by slice, method F-42), 4,183.29 at the exit after the 54.67 those sales withheld; 25% withheld 9,752.64; refund 5,514.68; V_T after refund 361,760.16, real 319,743.27; fees: trade 1,998.44, spread 338.18, custody 10,024.88, fund (δ) 18,375.83; no G-20 and no G-23: their bounds, 702.46 and 1,036.40, are below P-01's 0.5% of what is left, 1,808.80, alone and together. Subject to Q2 (exit year = year 5, age 60 reached in it).

### S35 Exit at 60 holding an unlinked bond (fixed 15% unchanged)

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | Ledger as S08 with 300,000 for 60 months, π 2.5% | as S08 | — |
| 2 | Coupons: 15% on unlinked interest is a fixed rate, not reduced at 60 (statute wording "of 15%"; the guide's maximum-rate list omits these fields) | [TXI-03](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXG-07](<https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf>), [TXG-08](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>), [TXI-19](<https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf>) (TXI OQ9) | tax during 8,872.82 |
| 3 | Capital gain at sale: at par, so 0: the bank's withholding counts no commission and no custody (TXS OQ12, method G-20); no tax. (The rate for unlinked bond gains is worded "not exceeding 15%" — whether 60+ brackets reduce it is open, TXG OQ10 — no effect here) | [TXI-12](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-03](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | 0.00 |


**Expected (as written to scenarios.md):** Real V_T/I_T = 302,752.55; nominal V_T = 342,536.72; fees: trade 1,383.98, custody 6,358.59; tax during 8,872.82 (15% fixed on coupons, unchanged at 60); tax at exit 0 (gain 0.00); G-23 in its tax wording: the tax at the brackets on the other income of 60,000 leaves part of the 2¼ credit points (TXG-36 at TXG-05's value) unused, and what it leaves could take up to 3,666.54 off the run's tax, against θ × V of 1,712.68. Subject to D4, D12, Q2.

### S36 Surtax year

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | Ledger as S14 with 2,000,000 now, r_g 8%, π 2%, 36 months | as S14 | real gain 306,044.93 |
| 2 | Capital-gains tax 25% of the exit year's real gain, the sale's and that year's custody sales' (under 60), less the 408.69 those sales withheld | [TXS-13](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-09](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-05](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/SJCa7BPhZiMZ9l0U5Xe3n9TN+DoBVFvYjWC1z45JPDc=#page=3>) | 76,919.92, 76,511.23 at the exit |
| 3 | Surtax 3% on taxable income above the exit year's threshold, 721,560 × 1.02 = 735,991.20 in 2028 (frozen to 2027, then the 2027 CPI rise); taxable income excludes the inflationary amount: Z = 600,000 + real gain + the exit year's custody sales' gain 1,634.74 | [TXG-09](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>), [TXG-06](<https://fs.knesset.gov.il/25/law/25_lsr_5396578.pdf>) | 5,150.65 |
| 4 | Extra 2% on capital-source income above the same threshold, tested on capital income alone (real gain 306,044.93 < 735,991.20) | [TXG-10](<https://fs.knesset.gov.il/25/law/25_lsr_5396578.pdf>) | 0.00 |
| 5 | Settled through the annual return | [TXG-11](<https://fs.knesset.gov.il/25/law/25_lsr_5396578.pdf>) | — |


**Expected (as written to scenarios.md):** Real gain 306,044.93, with the exit year's custody sales 307,679.68; capital-gains tax 76,919.92, 76,511.23 at the exit after the 408.69 those sales withheld; surtax 3% 5,150.65 on 171,688.48 above 735,991.20; 2% capital-source surtax 0.00 (capital income below the threshold); V_T 2,294,828.16, real 2,162,467.83; fees: trade 13,132.98, spread 2,209.13, custody 39,652.42, fund (δ) 72,457.86.

### S37 Negative real gain

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | As S11 with BoI 1%: g = 1.01^(1/12) − 1, δ = 0.18% | [MF-34](<https://boi.org.il/media/gcmk52bw/447a.pdf>), [MF-16](<https://www.new.isa.gov.il/images/Fittings/isa/asset_library_pic/al_lobby/al_lobby-628ccfb552dac/Hashka01.pdf>) | g = 0.000830 |
| 2 | Real gain = gain − inflationary amount; tax 25% of real gain; a negative real gain gives no tax | [TXS-09](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXG-12](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | real -4,446.30 |
| 3 | The nominal gain is positive, so the CPI rise above it is exempt and no capital loss arises: a capital loss is measured in nominal terms only | [TXG-12](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | flag |


**Expected (as written to scenarios.md):** Real V_T/I_T = 95,808.94; nominal V_T = 101,643.70; nominal gain 1,643.70 (positive); real gain -4,446.30 (negative); tax 0; fees: fund 362.83; flag "real loss not carried, G-07".

### S38 Brokerage switch versus provident track switch

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | (a) Moving from fund A to fund B is a sale: tax on A's real gain at month 36 (the bank's withholding counts no year-3 custody, TXS OQ12, method G-20), commission and spread out, net proceeds buy B (same fees as S14) | [TXS-21](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-09](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-06](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/SJCa7BPhZiMZ9l0U5Xe3n9TN+DoBVFvYjWC1z45JPDc=#page=15>), [BRK-16](<https://www.boi.org.il/media/mi2driua/159a.pdf>) | tax at switch 1,815.78 |
| 2 | Cost of switching = V_T(no switch) − V_T(switch), real | method F-66 (output definition) | 770.43 |
| 3 | (b) A track switch inside a kupat gemel lehashkaa is not a withdrawal and not taxed; no fee in the regulation; a fee rise is permitted but not automatic | [TXK-04](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [PF-23](<https://api.justice.gov.il/reshumot/resolver?path=akn%2Fil%2FofficialGazette%2FgeneralSL%2F6332%2Fheb#page=9>), [PF-14](<https://www.gov.il/BlobFolder/dynamiccollectorresultitem/regulation-989/he/regulation_h_2017-9-15.pdf>) | cost 0 |
| 4 | (b) 100,000 now exceeds the 83,641 annual ceiling: only 83,641 is accepted and 16,359 routed (D12) — the switching cost is 0 either way | [KGL-02](<https://fs.knesset.gov.il/20/law/20_lsr_343169.pdf>), [KGL-03](<https://fs.knesset.gov.il/20/law/20_lsr_343169.pdf>) | note (Q23) |


**Expected (as written to scenarios.md):** (a) Brokerage: real V_T without switch 106,138.70, with switch 105,368.26; cost of switching 770.43 real (tax paid at the switch 1,815.78). (b) Kupat gemel lehashkaa: cost of switching 0 (TXK-04); note the ceiling accepts only 83,641 of the 100,000 now (Q23); with 83,641 the real value (25% real) is 93,606.46 either way.

### S41 Idle-cash preset

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 0 | Filled-in inputs | — | **filled in:** π 3% (as the daily money-market fund example) |
| 1 | Amount considered: 80,000 − 20,000 that must stay available = 60,000 | product D13 | 60,000 |
| 2 | Current account 0.5%, 15% withheld; deposits and makam 85% of the rate after tax; the own offer is the bank's annual nominal rate, a one-month deposit paying it × 1/12 at maturity (BANK-50); the bank average is the Bank of Israel's series (BANK-22), a weighted average of effective annual rates (BANK-53), so its month is (1 + 3.2%)^(1/12) − 1 = 0.002628 | [TXI-08](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/yC2TN9CtZzPO8Yj5JpRxmTO82n6LewtS3~kBf4O~zss=#page=7>), [TXI-03](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXI-11](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [BANK-50](<https://www.boi.org.il/media/orgfwntb/447.pdf#page=2>), [BANK-22](<https://www.boi.org.il/media/orgfwntb/447.pdf>), [BANK-53](<https://www.boi.org.il/media/v1ihj5r2/a823.pdf#page=1>) | — |
| 3 | Daily money-market fund: one-year return 3.065%, tax 25% of the part above inflation → 3.049% after tax | [MF-34](<https://boi.org.il/media/gcmk52bw/447a.pdf>), [TXS-12](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | — |
| 4 | Monthly cost = 60,000 × [(1 + r_alt after tax)^(1/12) − (1 + r_cc after tax)^(1/12)], where a one-month deposit's (1 + r_alt after tax)^(1/12) is its month after tax: 1 + 0.85 × r/12 at the own offer, 1 + 0.85 × ((1 + r)^(1/12) − 1) at the bank average | method F-60, F-07 | see table |
| 5 | Coverage line: every tier-1 wrapper and tier-2 instrument accounted for once; the preset runs only the cash options with a sourced or entered rate | method F-60, F-83, G-28; product D17 | see second table |

| Alternative | Monthly cost of leaving 60,000 in the current account |
|---|---|
| one-month deposit, bank average 3.2% ("average paid at this bank last month") | 112.84 |
| one-month deposit, own offer 3.6% ("entered by you") | 131.79 |
| makam 3.9% (no commission given) | 142.07 |
| daily money-market fund (BoI 3.25%, δ 0.18%), one-year hold | 129.13 |

| Candidate | Outcome | Reason |
|---|---|---|
| current account | baseline | where the money is now (F-60) |
| bank deposit, one month | compared | F-60 |
| makam | compared | F-60 |
| daily money-market fund | compared | F-60 |
| child savings, provident route | not eligible | takes the NII amounts and the parent's matching deposit only (method section 8; CS-02, CS-04, CS-16) |
| child savings, bank route | not eligible | takes the NII amounts and the parent's matching deposit only (method section 8; CS-02, CS-04, CS-16) |
| savings plan | not evaluated | not run by the idle-cash preset (G-28); see the full goal comparison |
| renewable money-market fund | not evaluated | not run by the idle-cash preset (G-28); see the full goal comparison |
| government bond | not evaluated | not run by the idle-cash preset (G-28); see the full goal comparison |
| brokerage account | not evaluated | not run by the idle-cash preset (G-28); see the full goal comparison |
| kupat gemel lehashkaa | not evaluated | not run by the idle-cash preset (G-28); see the full goal comparison |
| keren hishtalmut | not evaluated | not run by the idle-cash preset (G-28); see the full goal comparison |
| comprehensive pension fund | not evaluated | not run by the idle-cash preset (G-28); see the full goal comparison |
| general pension fund | not evaluated | not run by the idle-cash preset (G-28); see the full goal comparison |
| provident fund for annuity | not evaluated | not run by the idle-cash preset (G-28); see the full goal comparison |
| IRA in a study fund | not evaluated | not run by the idle-cash preset (G-28); see the full goal comparison |
| IRA in a provident fund | not evaluated | not run by the idle-cash preset (G-28); see the full goal comparison |
| savings policies | not evaluated | tier 2, open questions (G-24) |
| executive insurance | not evaluated | tier 2, open questions (G-24) |
| structured deposits | not evaluated | tier 2, open questions (G-24) |
| corporate bonds | not evaluated | tier 2, open questions (G-24) |
| managed and robo portfolios | not evaluated | tier 2, open questions (G-24) |
| foreign-currency deposits | not evaluated | tier 2, open questions (G-24) |
| REITs | not evaluated | tier 2, open questions (G-24) |
| gold via funds | not evaluated | tier 2, open questions (G-24) |
| Amendment 190 deposits | not evaluated | tier 2, open questions (G-24) |

Considered 26: baseline 1, compared 3, not eligible 2, not evaluated 20

**Expected (as written to scenarios.md):** Monthly cost of leaving 60,000 in the current account: one-month deposit, bank average 3.2% ("average paid at this bank last month") 112.84; one-month deposit, own offer 3.6% ("entered by you") 131.79; makam 3.9% (no commission given) 142.07; daily money-market fund (BoI 3.25%, δ 0.18%), one-year hold 129.13. BoI rate labelled as the source of the fund's return (proxy). Coverage line (F-83): considered 26; baseline 1; compared 3; not eligible 2; not evaluated 20; child savings (both routes) not eligible; savings plan, renewable money-market fund, government bond, brokerage account and the provident wrappers not evaluated (G-28); tier 2 not evaluated (G-24). Filled in: π 3% for the fund row.

### S42 Fee materiality on the founder's hishtalmut

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | Holding: 120,000 existing + 300 own + 900 employer a month (constant nominal, as S23), r_g 6%, π 2.5%, 120 months; exempt at exit (past 6 years) | [TXH-09](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXH-18](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | — |
| 2 | Balance fee 0.74% (cap 2%); direct expenses 0.11% inside the return | [KH-22](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/oKtbynDaWVkpXLh269S3D5emiZ9xy8ix+3WluIi8DJg=#page=6>), [PF-10](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/dDKkjTfMz0H3iRxP7u8fpsFM+Hq~v6+ysOsYBj7v7sI=#page=2>) | — |
| 3 | Real values with all fees, none, and each fee removed | method F-61 (output definition) | V(F) 300,266.26, V(∅) 320,931.05 |
| 4 | Regulator reference: Gemel-Net study-fund track averages 0.34–0.74 (units not confirmed) | [KH-23](<https://data.gov.il/he/datasets/cma/gemelnet>) | reference |
| 4a | Value of a reduction to 0.34%: held for PF-13's 60 months, then back to 0.74% (D86); for the whole horizon it would be 9,530.01 | [PF-13](<https://www.gov.il/BlobFolder/dynamiccollectorresultitem/regulation-989/he/regulation_h_2017-9-15.pdf>); method F-61 | 3,991.56 |


**Expected (as written to scenarios.md):** Real V_T/I_T with fees 300,266.26; total fee drag 20,664.79; cost of balance fee 0.74% = 17,901.59; cost of direct expenses 0.11% = 2,587.05; interaction remainder 176.15; value of cutting the balance fee to 0.34% for the five years of PF-13, then back to 0.74% (D86) = 3,991.56 (all real NIS over 10 years; for all ten years it would be 9,530.01). Subject to Q20.

### S43 Fee materiality on a brokerage plan

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | US-domiciled distributing ETF bought through an Israeli bank: USD return 6% with the shekel weakening 1% a year → NIS return (1.06 × 1.01) − 1 | method A-01, A-03 | — |
| 2 | Distributions 1.3% a year, paid quarterly (IVV pays quarterly); US 25% withheld with W-8BEN; Israel 25% with credit → nothing extra (final, A-14) | [ETF-30](<https://www.ishares.com/us/products/239726/ishares-core-sp-500-etf>), [TXF-12](<https://www.irs.gov/pub/irs-trty/israel.pdf#page=16>), [TXF-08](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXF-17](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXF-18](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXF-10](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/yC2TN9CtZzPO8Yj5JpRxmTO82n6LewtS3~kBf4O~zss=#page=7>) (TXF OQ3 on what the bank withholds) | — |
| 3 | Fee lines: trade 0.3% min 25; custody 0.15% a quarter; FX 0.25% each way; fund 0.03%; half-spread 0.02% | [BRK-16](<https://www.boi.org.il/media/mi2driua/159a.pdf>), [BRK-23](<https://www.leumi.co.il/leumi-hebrew/s3fs-public/newsite/generalpages/general%20terms/General_Terms_and_Conditions_acc.pdf>), [ETF-30](<https://www.ishares.com/us/products/239726/ishares-core-sp-500-etf>) | — |
| 4 | Exit: real gain against the exchange rate, 25% | [TXF-03](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXF-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | tax 10,361.79 |
| 5 | Cost of each fee = V(F without f) − V(F), real | method F-61 | see result |


**Expected (as written to scenarios.md):** Ranked real fee costs over 5 years: custody 5,549.15; trade 3,063.09; fx 1,211.65; fund 206.09; spread 75.76; interaction remainder 114.27; total drag 10,220.01; real V_T with all fees 235,843.49. Subject to Q15.

### S44 Provider workbench, 1 trade vs 10 trades a month

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | Instrument and market as S14 (r_g 6%, π 2.5%, δ 1.1085%, half-spread 0.05%); 10,000 now + 2,000 × I_m | as S14 | — |
| 2 | Three fee levels: list, regulator average, entered | product D4; [BRK-33](<https://fs.knesset.gov.il/20/law/20_lsr_382526.pdf>), [BRK-26](<https://edge.boi.org.il/FusionEdgeServer/sdmx/v2/data/dataflow/BOI.BankingSupervision/FEES_DASH/1.0/?format=csv&lastNObservations=1&labels=name>) | averages used as % with no minimum (Q16) |
| 3 | Custody per tariff on market value; broker C monthly fee 15 (deductible as a management fee, Q16) | [BRK-16](<https://www.boi.org.il/media/mi2driua/159a.pdf>), [BRK-24](<https://content.tase.co.il/media/q2mhob4u/274690.pdf>), [TXS-06](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/SJCa7BPhZiMZ9l0U5Xe3n9TN+DoBVFvYjWC1z45JPDc=#page=15>) | — |
| 4 | Horizon cost = V_T(∅) − V_T(F_p), real; ∅ = no provider fees, fund costs and spread kept (Q16) | method F-63 | see tables |
| 5 | Broker D: tariff missing → row "not comparable, data missing" | product 3.4 | — |
| 6 | Tie between the top two at each level: |V1 − V2| / max < θ, θ = 0.5% (site parameter P-01) | method F-80; data/parameters/tie-threshold.json | see result |


1 order(s) a month:

| Provider and level | Horizon cost (real) | Year-1 cost (liquidation value at 12, nominal) | Year-1 fees paid incl. exit commission | trade / custody / account (real, horizon) |
|---|---|---|---|---|
| C average | 1,074.99 | 232.79 | 228.64 | 191.59 / 0.00 / 882.76 |
| C list | 1,473.77 | 317.98 | 312.09 | 590.38 / 0.00 / 882.67 |
| B average | 2,383.51 | 259.11 | 255.76 | 513.99 / 1,862.37 / 0.00 |
| A average | 2,897.26 | 303.55 | 299.65 | 565.97 / 2,321.39 / 0.00 |
| A entered (S45) | 3,057.73 | 323.72 | 318.78 | 726.44 / 2,318.97 / 0.00 |
| B list | 3,985.34 | 610.64 | 600.06 | 2,115.83 / 1,841.04 / 0.00 |
| A list | 4,217.59 | 597.13 | 587.49 | 1,886.30 / 2,299.18 / 0.00 |

10 order(s) a month:

| Provider and level | Horizon cost (real) | Year-1 cost (liquidation value at 12, nominal) | Year-1 fees paid incl. exit commission | trade / custody / account (real, horizon) |
|---|---|---|---|---|
| C average | 1,074.99 | 232.79 | 228.64 | 191.59 / 0.00 / 882.76 |
| B average | 2,383.51 | 259.11 | 255.76 | 513.99 / 1,862.37 / 0.00 |
| A average | 2,897.26 | 303.55 | 299.65 | 565.97 / 2,321.39 / 0.00 |
| C list | 5,718.50 | 1,199.92 | 1,175.38 | 4,835.11 / 0.00 / 882.67 |
| A entered (S45) | 8,276.17 | 1,421.76 | 1,393.55 | 5,944.88 / 2,232.58 / 0.00 |
| A list | 17,237.19 | 3,336.74 | 3,268.91 | 14,905.90 / 2,083.64 / 0.00 |
| B list | 19,669.19 | 3,903.32 | 3,822.86 | 17,799.67 / 1,634.63 / 0.00 |

**Expected (as written to scenarios.md):** Horizon cost = real V_T(no provider fees) − real V_T(provider), cheapest first. 1 order(s)/month — list level: C 1,473.77 (year 1: 317.98), B 3,985.34 (year 1: 610.64), A 4,217.59 (year 1: 597.13); deciding fee type between C and B: custody (gap 2,511.57 by type: trade commission +1,525.45, custody +1,841.04, monthly account fee -882.67); gap 1.86% → not a tie (θ = 0.5%); average level: C 1,074.99 (year 1: 232.79), B 2,383.51 (year 1: 259.11), A 2,897.26 (year 1: 303.55); deciding fee type between C and B: custody (gap 1,308.52 by type: trade commission +322.40, custody +1,862.37, monthly account fee -882.76); gap 0.97% → not a tie (θ = 0.5%) | 10 order(s)/month — list level: C 5,718.50 (year 1: 1,199.92), A 17,237.19 (year 1: 3,336.74), B 19,669.19 (year 1: 3,903.32); deciding fee type between C and A: trade commission (gap 11,518.69 by type: trade commission +10,070.79, custody +2,083.64, monthly account fee -882.67); gap 8.82% → not a tie (θ = 0.5%); average level: C 1,074.99 (year 1: 232.79), B 2,383.51 (year 1: 259.11), A 2,897.26 (year 1: 303.55); deciding fee type between C and B: custody (gap 1,308.52 by type: trade commission +322.40, custody +1,862.37, monthly account fee -882.76); gap 0.97% → not a tie (θ = 0.5%). Broker D: "not comparable, data missing". G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take each row's whole exit tax off it, against θ × V: 1 order(s)/month — C average 2,376.27 against 765.22, B average 2,366.80 against 757.82, A average 2,361.07 against 754.91, C list 2,369.78 against 762.97, B list 2,340.95 against 748.76, A list 2,340.63 against 747.45 | 10 order(s)/month — C average 2,376.27 against 765.22, B average 2,366.80 against 757.82, A average 2,361.07 against 754.91, C list 2,298.73 against 738.96, A list 2,120.95 against 673.79, B list 2,076.74 against 660.04; G-23 is raised on each of them but A list at 10 order(s)/month, B list at 10 order(s)/month, where G-20 takes the exit tax off first and leaves the points nothing to take off (a year's tax is lowered once, method §13). G-20, the commissions and the custody the banks' withholding counts none of, counted at the exit and at each year's custody sales grown to the exit, is raised where its bound reaches θ × V: 1 order(s)/month — B list 770.55, A list 756.62 | 10 order(s)/month — C list 1,362.18, A list 2,123.45, B list 2,078.70. Subject to Q16.

### S45 Provider with "entered by you" fee

Status: computed.

See S44 tables, row "A entered (S45)".

**Expected (as written to scenarios.md):** Bank A with entered 0.1% min 10: horizon real cost 3,057.73 (1 order/month), 8,276.17 (10 orders/month); year-1 liquidation-value cost 323.72 / 1,421.76; label "entered by you"; 1 order/month: G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 2,355.94 off the run's tax, against θ × V of 754.01; 10 orders/month: G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 2,268.06 off the run's tax, against θ × V of 724.49; G-20, the commissions counted, takes 1,862.94 off it first, so G-20 is raised and G-23 is not (a year's tax is lowered once, method §13). Subject to Q16.

### S46 Holdings review: parental kupot gemel

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 0 | Filled-in inputs | — | **filled in:** r_g 6%, π 2.5% |
| 1 | Consolidation: annuity fund to annuity fund is a permitted transfer route; barred only in the reg. 4 cases | [PF-17](<https://fs.knesset.gov.il/16/law/16_lsr_299984.pdf>) | allowed |
| 2 | Fee cost over 15 years, real: V(no fee) − V(fee), gross (exit blocked for annuity funds) | method F-61; [PF-02](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/oKtbynDaWVkpXLh269S3D5emiZ9xy8ix+3WluIi8DJg=#page=4>) | see result |
| 3 | Child-savings default check | (CS OQ10) | blocked |


**Expected (as written to scenarios.md):** Consolidation: allowed (annuity fund to annuity fund, PF-17); barred only if a loan, attachment or started annuity applies. Fee cost over 15 years (real): 0.9% on 80,000 = 16,723.25; 0.6% on 40,000 = 5,698.23; moving the 80,000 into the 0.6% fund is worth 5,326.80. Child-savings default check blocked (CS OQ10). Filled in: r_g 6%, π 2.5%.

### S47 Illustrative timeline for guide pages

Status: computed.

**filled in:** pension row uses the 300 NIS pension example terms (salary 10,000, existing 6%, credit 331.80 a year, fees and insurance)

Real balance before exit tax at each year end (series); exit values below.

| Year | Deposit (3.5%) | Daily MMF | ETF (r_g 5%) | Kupat gemel lehashkaa (r_g 5%) | Pension, gross (exit blocked) |
|---|---|---|---|---|---|
| 1 | 16,141.88 | 16,148.23 | 15,828.48 | 16,277.27 | 16,285.48 |
| 2 | 22,344.94 | 22,360.64 | 21,767.49 | 22,681.25 | 22,992.02 |
| 3 | 28,609.77 | 28,637.91 | 27,782.63 | 29,214.49 | 29,874.39 |
| 4 | 34,937.00 | 34,980.71 | 33,874.37 | 35,879.61 | 36,937.47 |
| 5 | 41,327.25 | 41,389.71 | 40,043.21 | 42,679.27 | 44,186.30 |
| 6 | 47,781.15 | 47,865.63 | 46,289.64 | 49,616.18 | 51,626.05 |
| 7 | 54,299.32 | 54,409.15 | 52,614.16 | 56,693.11 | 59,261.99 |
| 8 | 60,882.42 | 61,020.97 | 59,017.29 | 63,912.89 | 67,099.59 |
| 9 | 67,531.08 | 67,701.82 | 65,499.54 | 71,278.40 | 75,144.42 |
| 10 | 74,245.96 | 74,452.41 | 72,061.43 | 78,792.58 | 83,402.21 |

Exit at year 10 (real): deposit 74,245.96; MMF 73,339.31; ETF 70,048.42; KGL 76,594.44 (25% real); pension: gross 83,402.21, exit blocked.

Rules as in the deposit, money-market, ETF, kupat gemel lehashkaa and pension examples ([TXI-03](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-12](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-13](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXK-07](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXP-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>)). The study fund is not shown: an employee cannot put this money in (product D15), and the illustration has no self-employed income.

**Expected (as written to scenarios.md):** Real value at year 10 after exit tax: deposit 74,245.96, daily MMF 73,339.31, ETF 70,048.42, kupat gemel lehashkaa 76,594.44; pension gross 83,402.21 (exit blocked); yearly series in workings.md. Study fund not shown (product D15). Filled in: pension terms from the 300 NIS pension example.

### S50 Tie

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 0 | Filled-in inputs | — | **filled in:** two brokers built from the broker-comparison example: bank A as listed (0.3% min 25, custody 0.15%/q min 15) and a bank A2 identical except 0.25% commission; 10,000 now + 2,000 a month, 5 years, ETF and market as that example |
| 1 | Tie when |V1 − V2| / max < θ (P-01 = 0.5%) | method F-80 | gap 0.05% → tie (θ = 0.5%) |


**Expected (as written to scenarios.md):** Bank A2 132,199.09 vs bank A 132,126.64 (real, after fees and tax): gap 0.05% → tie (θ = 0.5%) → declared tie; bank A2: G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 2,340.80 off the run's tax, against θ × V of 747.86; bank A: G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 2,340.63 off the run's tax, against θ × V of 747.45. Filled in: both providers constructed from the broker-comparison example.

### S51 Kupat gemel lehashkaa, lump sum at 60 with low other income

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | Ledger as S20 with 80,000 now (within the 83,641 ceiling), no monthly, 60 months | as S20; [KGL-03](<https://fs.knesset.gov.il/20/law/20_lsr_343169.pdf>) | gross 102,345.49 |
| 2 | Lump sum: gains are interest income at up to 25%, on the real gain | [TXK-05](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXK-06](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXK-07](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | real gain 11,832.84 |
| 3 | The person reaches 60 in the exit tax year: the reduced 10/14/20/31% brackets apply to all their taxable income; 25% is a maximum rate, so lower brackets apply first, and the gains are the top slice | [TXK-06](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXG-04](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXG-07](<https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf>) | — |
| 4 | Tax = Σ over the slice from Y = 60,000 to Y + real of min(bracket rate, 25%) | [TXG-07](<https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf>) | 1,183.28 |
| 5 | At the full rate it would be 25% of the real gain. The manager withholds 20% (reg. 3(א)) and the final tax is settled against it in the return (A-14 on): every part of this slice is below 20%, so the difference comes back | [TXK-26](<https://www.gov.il/BlobFolder/service/report126/he/Service_Pages_Income_tax_annual-report-2026_856-2017-2025.pdf>), [TXG-25](<https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf>) | full 2,958.21, relief 1,774.93 |
| 6 | Surtax: Y + real is far below the threshold | [TXG-09](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>) | 0 |


**Expected (as written to scenarios.md):** Gross balance 102,345.49; real gain 11,832.84; tax at the brackets 1,183.28 (method F-44 with F-42); at the full 25% it would be 2,958.21, so the relief is 1,774.93; V_T 101,162.21, real 89,412.65; fees: balance 3,638.76, direct expenses 454.85; flag TXK-26 (the manager withholds 20%; the final tax is settled in the return); G-23 in its tax wording: the tax at the brackets on the other income of 60,000 leaves part of the 2¼ credit points (TXG-36 at TXG-05's value) unused, and what it leaves could take up to 1,036.40 off the run's tax, against θ × V of 505.81.

### S52 TASE foreign fund when the shekel strengthens

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | As S16 (TASE foreign fund, 90% test met, so the exchange rate is the index) with the shekel strengthening: f = −3% a year, X_60 = 0.858734 | [TXF-04](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | — |
| 2 | (a) r_g 6% in shekels: each lot's inflationary amount would be negative; it is 0, so the real gain is the nominal gain (the bank's withholding counts no exit-year custody, TXS OQ12, method G-20) | [TXS-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXF-04](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | nominal gain 30,773.46, real gain 30,773.46 (without the rule 44,427.07) |
| 3 | (a) Tax 25% of that gain | [TXF-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-09](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | 7,693.37 |
| 4 | (b) r_g −1% in shekels: the sale ends in a nominal loss of 6,112.98, smaller than the part caused by the fall, 13,667.78; that part is not allowable, so no loss is left, and no tax | [TXS-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXF-04](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | real gain 0.00 (without the rule 7,554.80, which would have been taxed) |
| 5 | (b) Tax | [TXF-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | 0.00 |

(a) V_T 119,349.56, real 105,487.62; fees: trade 681.38, spread 0.00, custody 3,416.59, fund (δ) 1,692.64.  
(b) V_T 90,367.21, real 79,871.45; fees: trade 571.02, spread 0.00, custody 2,850.43, fund (δ) 1,428.32.

**Expected (as written to scenarios.md):** (a) r_g 6%: nominal gain 30,773.46; real gain 30,773.46 (the inflationary amount is 0, not negative; without the rule it would be 44,427.07); tax at exit 7,693.37; V_T 119,349.56, real 105,487.62; G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 7,113.91 off the run's tax, against θ × V of 596.75. (b) r_g −1%: real gain 0.00 (the nominal loss is smaller than the fall, so none of it is allowable; without the rule 7,554.80); tax at exit 0.00; V_T 90,367.21, real 79,871.45; no loss is left, so no G-07.

### S53 Israeli ETF and kupat gemel lehashkaa under CPI deflation

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | (a) As S14 (Israeli ETF, CPI index) with π = −1%: monthly 2,000 × I_m, so contributions fall with the index; I_60 = 0.950990 | method A-04; [TXS-14](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | — |
| 2 | (a) Each lot was bought at a higher CPI than at the sale: its inflationary amount is 0, so the real gain is the nominal gain (the bank's withholding counts no exit-year custody, TXS OQ12, method G-20) | [TXS-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXG-12](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-06](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/SJCa7BPhZiMZ9l0U5Xe3n9TN+DoBVFvYjWC1z45JPDc=#page=15>) | nominal 19,695.80, real 19,695.80 |
| 3 | (a) Tax 25% | [TXS-13](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-09](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | 4,923.95 |
| 4 | (b) As S20 (kupat gemel lehashkaa) with π = −1%: with a falling CPI there is no gain equal to linkage, so each deposit counts at its amount and the base is the nominal gain (reading of s.3(ה4)(3) with s.9(13)) | [TXK-05](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXK-07](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | real gain 21,663.90 = nominal 21,663.90 |
| 5 | (b) Tax 25% | [TXK-07](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | 5,415.98 |

(a) V_T 147,386.17, real 154,981.82; fees: trade 2,018.13, spread 145.47, custody 2,642.46, fund (δ) 4,737.69.  
(b) gross 158,649.68; V_T 153,233.70, real 161,130.71; fees: balance 3,527.77, direct 440.97.

**Expected (as written to scenarios.md):** (a) ETF: nominal gain 19,695.80; real gain 19,695.80 (inflationary amount 0); tax at exit 4,923.95; V_T 147,386.17, real 154,981.82; G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 5,020.33 off the run's tax, against θ × V of 736.93. (b) Kupat gemel lehashkaa: real gain 21,663.90, equal to the nominal gain; tax at exit 5,415.98; V_T 153,233.70, real 161,130.71; label "reading" on TXK-07; G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 5,415.98 off the run's tax, against θ × V of 766.17. The run reads a year after 2027 at a falling CPI, and what a fall does to the s.120ב amounts is open (TXG OQ17, method F-119) between three readings (lowered, held, carried); the income in the scenario never reaches the amounts under any of them, so every reading gives these figures and the run carries the flag TXG-OQ17; the deposits to the kupat gemel lehashkaa never reach its yearly ceiling, whose fall is open too (KGL OQ15, proposed), so (b) carries KGL-OQ15 as well.

### S54 Child savings, provident route, withdrawn at 25

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | As S31 (boy, doubled, r_g 6%, π 2%), withdrawn at 25 (month 300) | as S31 | — |
| 2 | No fees until 21 (NII pays); after 21 the fee comes out of the savings, within the general cap: up to 1.05% a year of the balance and 4% of deposits (no deposits after 18) | [CS-18](<https://fs.knesset.gov.il/20/law/20_lsr_316719.pdf>), [PF-02](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/oKtbynDaWVkpXLh269S3D5emiZ9xy8ix+3WluIi8DJg=#page=4>) | — |
| 3 | (a) The site's figure is the cap, an upper bound ("עד"): 1.05%/12 of the month-end balance, months 253 to 300 | [CS-18](<https://fs.knesset.gov.il/20/law/20_lsr_316719.pdf>) | fees 2,941.45 |
| 4 | (b) A rate the person enters from their manager's bylaw replaces the cap; here 0.23%, the rate two companies state | [CS-30](<https://media.harel-group.co.il/media/lved10ua/תקנון-הראל-חיסכון-לכל-ילד-אפריל-2026-_.pdf>) | fees 655.12 |
| 5 | Tax at withdrawal: 25% of the real gain (TXK-23, from the law) | [TXK-20](<https://www.btl.gov.il/About/faq/SaveMoneyFAQ/Pages/tax.aspx>), [TXK-23](<https://fs.knesset.gov.il/25/law/25_lsr_4690532.pdf#page=2>) | (a) 8,534.69, (b) 9,174.56 |

| Case | Balance at 25 | Fees after 21 | Real gain | Tax | Net | Net / I_300 |
|---|---|---|---|---|---|---|
| (a) cap | 76,717.55 | 2,941.45 | 34,138.78 | 8,534.69 | 68,182.86 | 41,559.56 |
| (b) entered 0.23% | 79,277.00 | 655.12 | 36,698.22 | 9,174.56 | 70,102.44 | 42,729.60 |

**Expected (as written to scenarios.md):** (a) At the legal cap (1.05% of the balance after 21, labelled "עד"): balance at 25 76,717.55; fees after 21 2,941.45; tax if withdrawn 8,534.69 (25% of the real gain 34,138.78); net 68,182.86, real 41,559.56; flag "fee after 21 at the cap". (b) With an entered 0.23%: balance 79,277.00; fees after 21 655.12; tax 9,174.56; net 70,102.44, real 42,729.60.

### S55 Daily money-market fund at a non-bank member

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | As S11 (daily money-market fund, BoI 3.25% as the proxy, δ 0.18%) at a TASE member that is not a bank | [MF-34](<https://boi.org.il/media/gcmk52bw/447a.pdf>), [MF-16](<https://www.new.isa.gov.il/images/Fittings/isa/asset_library_pic/al_lobby/al_lobby-628ccfb552dac/Hashka01.pdf>) | — |
| 2 | A bank may not charge custody on money-market units; that ban binds banks only, and the distribution-fee regulations leave out an investment marketer, so no rule limits a non-bank member's custody: its tariff line applies (scenario: 0.1% a quarter, no minimum; regulators report it is customarily waived, which is practice, not a term) | [BRK-17](<https://www.boi.org.il/media/mi2driua/159a.pdf>), [MF-26](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/YeLGailVs4sAQNAXci5Zo3BCViCj7pr1tFrgiQP0KVw=#page=10>), [MF-27](<https://www.boi.org.il/media/mi2driua/159a.pdf>) | custody 525.11 |
| 3 | Custody is paid by removing units oldest first; the member withholds, and no document of it confirms that its withholding counts the exit-year custody, so none is deducted from the gain | [TXS-06](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/SJCa7BPhZiMZ9l0U5Xe3n9TN+DoBVFvYjWC1z45JPDc=#page=15>), TXS OQ12; method G-20 | deducted 0.00 |
| 4 | Exit: 25% of the real gain | [TXS-12](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXS-09](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | real gain 145.61 → tax 36.40 |

| Year end | Paid in (nominal) | Balance (nominal) | Fees to date | Tax during to date | Balance / I_m (real) |
|---|---|---|---|---|---|
| 1 | 62,194.12 | 63,690.30 | 337.29 | 0.02 | 61,835.24 |
| 2 | 74,754.06 | 78,114.69 | 756.52 | 0.10 | 73,630.58 |

Result: V_T = 78,078.28; real 73,596.27.

**Expected (as written to scenarios.md):** Real V_T/I_T = 73,596.27; nominal V_T = 78,078.28; fees: fund (δ) 231.41, trade 0, custody 525.11; tax at exit 36.40 (25% of real gain 145.61).

### S56 Kupat gemel lehashkaa on the fee page, a discount that ends

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | P-05's example (data/parameters/illustrative-scenario.json): 10,000.00 now at the start of month 1 (index I_0 = 1), 500.00 × I_m at the start of months 1..120, constant real (A-04); r_g 7% effective, g = 0.005654 a month (F-07); π 2%, I_m = 1.02^(m/12) (F-03); exit at the end of month 120 (A-05); no deduction or credit | [TXK-01](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>); method F-03, F-05, A-04, A-05 | Σ deposits 76,407.90 |
| 2 | Every calendar year within the ceiling, checked at deposit | [KGL-02](<https://fs.knesset.gov.il/20/law/20_lsr_343169.pdf>), [KGL-03](<https://fs.knesset.gov.il/20/law/20_lsr_343169.pdf>), [KGL-04](<https://www.gov.il/BlobFolder/dynamiccollectorresultitem/regulation-2829/he/regulation_hm_takanongemel.pdf>) | largest year 16,064.80 of 83,641 |
| 3 | Harel's joining request (fund 8207, version 11/2025) prints 0.7% of the balance and 0% of deposits; its bylaws allow up to the legal maximum, so both are a discount (D83) that lasts PF-13's five years (Harel prints no period; the bylaws' two years is the replaced 2012 rule) and then reverts to the caps | [KGL-30](<https://www.as-invest.co.il/media/md1afb1l/אלטשולר-שחם-גמל-להשקעה-חיסכון-פלוס-תקנון-נקי-מרץ-2025.pdf>), [KGL-16](<https://www.gov.il/BlobFolder/dynamiccollectorresultitem/regulation-989/he/regulation_h_2017-9-15.pdf>), [PF-13](<https://www.gov.il/BlobFolder/dynamiccollectorresultitem/regulation-989/he/regulation_h_2017-9-15.pdf>), [PF-02](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/oKtbynDaWVkpXLh269S3D5emiZ9xy8ix+3WluIi8DJg=#page=4>); data/fees/harel@2026-11-07.json | balance 0.7% for months 1–60, 1.05% from 61; deposit 0% on the amount now and the deposits of months 1–60, 4% from 61 |
| 4 | Balance fee a twelfth of the annual rate on the month-end balance after growth (F-07, F-15); deposit fee on each deposit at its rate of the deposit's month (F-11, F-16); no direct expenses in the record; the discount is not ended early (A-19: no PF-14 trigger) | [PF-09](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/bfvsjLN+leExZ3ArqQksAeOdRzFXelp1D6CGA3tNK3g=#page=4>), [PF-03](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/oKtbynDaWVkpXLh269S3D5emiZ9xy8ix+3WluIi8DJg=#page=4>), [PF-14](<https://www.gov.il/BlobFolder/dynamiccollectorresultitem/regulation-989/he/regulation_h_2017-9-15.pdf>) | fees: balance 5,069.96, deposit 1,393.86 |
| 5 | No tax while invested | [TXK-03](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | 0 |
| 6 | Lump sum at exit: gains are interest income at up to 25%; the linkage on each deposit (indexed from its own month, I_T / I_j) is exempt, so 25% of the real gain | [TXK-05](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXK-06](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>), [TXK-07](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | with fees: gross 105,813.96, real gain 21,947.14, tax 5,486.79 |
| 7 | Surtax: other income 144,000 (P-05) plus the gain is far below the threshold; no National Insurance or health on the gains | [TXG-09](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>), [TXK-27](<https://api.justice.gov.il/reshumot/resolver?path=akn%2Fil%2FofficialGazette%2FstatuteBook%2F2126%2Fheb#page=14>) | 0 |
| 8 | Real values after exit tax, (B_T − tax) / I_T: with every fee V(F); with none V(∅); with no deposit fee; with no balance fee (a line removed in both its periods) | method F-06, F-61 | V(F) 82,303.22; V(∅) 87,525.89; no deposit fee 83,595.93; no balance fee 86,205.37 |
| 9 | F-61: cost of a line = V(F without it) − V(F); total = V(∅) − V(F); combined effect = total − Σ line costs | method F-61 | deposit 1,292.70; balance 3,902.15; total 5,222.66; combined 27.81 |
| 10 | The headline under the page's title, the fees' cost over 10 years in today's money, is the total, after exit tax; the chart's last point is before exit tax, and the note under it gives the difference | method F-61 (per month) | headline 5,222.66; chart end 6,563.55; note 1,340.89 |
| 10' | For reference, V(∅) with each deposit at the index of the month before (500 × I_(m−1), taxed from I_(m−1)), as an outside hand check had it: the method puts a deposit of month m at I_m (F-03, F-05), and Q1 closed this timing under the 0.5% line | method F-03, F-05; Q1 | 87,430.38 |


**Expected (as written to scenarios.md):** Real values after exit tax: with every fee 82,303.22, with none 87,525.89, with no deposit fee 83,595.93, with no balance fee 86,205.37. F-61: the deposit fee costs 1,292.70, the balance fee 3,902.15, total 5,222.66 (the headline under the title, after exit tax), combined effect 27.81; the chart ends at 6,563.55 before exit tax, 1,340.89 above the headline. Fees paid with every fee: balance 5,069.96, deposit 1,393.86; tax at exit 5,486.79 on a real gain of 21,947.14; ceiling not reached. With each deposit at the previous month's index the no-fee value would be 87,430.38; the method uses the deposit month's (F-03, F-05; Q1). The tax basis is each deposit after its fee (C14, Q25).

### S57 Unlinked government bond above the surtax threshold

Status: computed.

| Step | What | Rule | Value |
|---|---|---|---|
| 1 | As S08, with other income of 1,000,000 a year, above the surtax threshold in every year (721,560 through 2027, then indexed) | [TXG-09](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>), [TXG-06](<https://fs.knesset.gov.il/25/law/25_lsr_5396578.pdf>) | — |
| 2 | Surtax 3% on each year's coupons, the income above the threshold; the capital-source surtax is 0, since the capital income (the coupons) stays below its threshold | [TXG-09](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>), [TXG-10](<https://fs.knesset.gov.il/25/law/25_lsr_5396578.pdf>) | see table |
| 3 | The surtax is settled through the return, never withheld, and leaves the account at the year's close: units removed at 100, oldest first, as custody is; the year-3 surtax comes off the sale's cash | [TXG-11](<https://fs.knesset.gov.il/25/law/25_lsr_5396578.pdf>); method F-43 | Σ 344.74 |
| 4 | What the account is short of at the horizon, in nominal terms: the surtax 344.74, plus the coupons after their 15% the units it took would have paid, 10.87, less the custody and commissions those units would have paid, 1.83, each from the figures as printed; in today's money the gap is 323.76 | method F-43 | 353.78 less than S08 |
| 5 | Year 3 is 2028: the run reads the s.120ב amounts indexed past their freeze, and, as S08, leaves out credit points; neither raises a flag (methods G-36, G-23: G-23 is raised on the relief of deposits alone) | [TXG-06](<https://fs.knesset.gov.il/25/law/25_lsr_5396578.pdf>); method F-119 | no flag |

| Year | Coupon | Surtax 3% |
|---|---|---|
| 1 | 3,731.30 | 111.94 |
| 2 | 3,829.55 | 114.89 |
| 3 | 3,930.42 | 117.91 |

Result: V_T = 107,719.88; real 98,578.95; fees: trade 469.01, custody 1,233.94; tax during 2,068.43; tax at exit 0.00.

**Expected (as written to scenarios.md):** Real V_T/I_T = 98,578.95; nominal V_T = 107,719.88; fees: trade 469.01, custody 1,233.94; tax during 2,068.43 (15% of coupons, and the surtax 344.74, 3% of them, paid out of the account at each year's close); tax at exit 0.00; nominal V_T 353.78 less than S08 (the surtax 344.74, plus the coupons after tax the units it took would have paid, 10.87, less the custody and commissions those units would have paid, 1.83, each from the figures as printed), real 323.76 less; flags "settled through the return", G-21, from month 12.

## Rules cited

Strength is the one recorded on the rule's first source.

| Rule | Title | Checked | Strength |
|---|---|---|---|
| [BANK-04](<https://boi.org.il/media/rvzi1ngd/151.pdf>) | Interest is quoted as an annual rate; effective annual rate for unlinked shekel deposits | 2026-10-22 | primary |
| [BANK-13](<https://www.boi.org.il/media/orgfwntb/447.pdf>) | Directive 447: concentrated publication of deposit and credit-balance rates (since 1 April 2025) | 2026-10-25 | primary |
| [BANK-14](<https://www.boi.org.il/media/orgfwntb/447.pdf>) | Directive 447 Annex A: the standard deposit taxonomy | 2026-10-25 | primary |
| [BANK-18](<https://www.boi.org.il/media/mi2driua/159a.pdf>) | Makam and money-market funds at a bank: no custody fee, but buy, sell and redemption commissions on makam | 2026-11-06 | primary |
| [BANK-22](<https://www.boi.org.il/media/orgfwntb/447.pdf>) | BoI publishes actual deposit rates for comparison | 2026-10-25 | primary |
| [BANK-25](<https://www.boi.org.il/media/orgfwntb/447.pdf>) | Fixed vs variable rate: what the bank must show and state | 2026-10-25 | primary |
| [BANK-26](<https://www.boi.org.il/media/orgfwntb/447.pdf>) | CPI-linked vs unlinked deposits | 2026-10-26 | primary |
| [BANK-50](<https://www.boi.org.il/media/orgfwntb/447.pdf#page=2>) | From the published annual rate to a term's interest: Schedule A, with how often the product calculates interest | 2026-11-14 | primary |
| [BANK-53](<https://www.boi.org.il/media/v1ihj5r2/a823.pdf#page=1>) | The Bank of Israel's average deposit rates are weighted averages of effective annual rates | 2026-11-14 | primary |
| [BRK-16](<https://www.boi.org.il/media/mi2driua/159a.pdf>) | Banks: the full tariff fixes the securities fee types (part 4) | 2026-10-25 | primary |
| [BRK-17](<https://www.boi.org.il/media/mi2driua/159a.pdf>) | Banks may not charge a custody fee on makam or money-market funds | 2026-10-25 | primary |
| [BRK-23](<https://www.leumi.co.il/leumi-hebrew/s3fs-public/newsite/generalpages/general%20terms/General_Terms_and_Conditions_acc.pdf>) | Bank Leumi: foreign-currency conversion for foreign securities | 2026-10-25 | institution |
| [BRK-24](<https://content.tase.co.il/media/q2mhob4u/274690.pdf>) | Every TASE member reports its fees to TASE in the bank fee schedule's format, and states them in the client agreement | 2026-11-06 | primary (exchange rules, ISA-approved) |
| [BRK-26](<https://edge.boi.org.il/FusionEdgeServer/sdmx/v2/data/dataflow/BOI.BankingSupervision/FEES_DASH/1.0/?format=csv&lastNObservations=1&labels=name>) | Regulator averages exist for banks only | 2026-10-22 | primary |
| [BRK-33](<https://fs.knesset.gov.il/20/law/20_lsr_382526.pdf>) | TASE publishes average fees actually charged, per member, including non-bank brokers | 2026-10-26 | primary |
| [BRK-40](<https://www.inter-il.com/commission/>) | Interactive Israel's tariff (updated 23.09.2026): per-share US commission with a USD minimum, a percentage on European exchanges, shekel conversion at a small percentage with a 10 NIS minimum and none in the recurring plan, no custody, system or inactivity fee | 2026-10-25 | institution |
| [CS-02](<https://fs.knesset.gov.il/20/law/20_lsr_316719.pdf>) | Who is eligible, and when deposits start and stop | 2026-11-07 | primary |
| [CS-03](<https://www.btl.gov.il/benefits/children/HisahoLayeled/Pages/default.aspx>) | NII basic monthly deposit | 2026-10-25 | primary |
| [CS-04](<https://www.btl.gov.il/benefits/children/HisahoLayeled/Pages/HisahonKupot.aspx>) | Parental addition from the child allowance ("doubling") | 2026-10-25 | primary |
| [CS-13](<https://www.btl.gov.il/benefits/children/HisahoLayeled/Pages/MeshihaHisahon.aspx>) | Grants by birth cohort | 2026-10-25 | primary |
| [CS-16](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/8OfazOM9J2n~VjyzV5AWsITYS27PjZHrqw3iJWE0YJI=#page=7>) | If the money is not withdrawn | 2026-10-25 | primary |
| [CS-18](<https://fs.knesset.gov.il/20/law/20_lsr_316719.pdf>) | Management fees: who pays, until when, and the legal cap after 21 | 2026-11-07 | primary |
| [CS-23](<https://data.gov.il/he/datasets/mof/savingsplaninterest>) | Public data on bank rates: current in the CSV file (corrected 2026-10-23) | 2026-10-23 | primary |
| [CS-30](<https://media.harel-group.co.il/media/lved10ua/תקנון-הראל-חיסכון-לכל-ילד-אפריל-2026-_.pdf>) | Harel and Altshuler Shaham: after the last grant age, a fee from the balance only | 2026-10-25 | institution |
| [ETF-06](<https://api.justice.gov.il/reshumot/resolver?path=akn%2Fil%2FofficialGazette%2FgeneralSL%2F7646%2Fheb#page=6>) | ETF price on the exchange is not the NAV | 2026-11-07 | primary |
| [ETF-07](<https://www.new.isa.gov.il/images/Fittings/isa/asset_library_pic/al_lobby/al_lobby-62bd445f910eb/mutualfund091024.pdf>) | Managers must publish INAV, median spread, holdings and tracking data | 2026-10-22 | primary |
| [ETF-13](<https://api.justice.gov.il/reshumot/resolver?path=akn%2Fil%2FofficialGazette%2FgeneralSL%2F7646%2Fheb>) | Fee layers in an Israeli tracking fund or ETF | 2026-11-07 | primary |
| [ETF-14](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/MOnw27H4IBa9ZTkifP5j5xzxBdxgaU9CgjQ1742zkV4=#page=2>) | Variable management fee: definition, cap, timing | 2026-10-25 |  |
| [ETF-30](<https://www.ishares.com/us/products/239726/ishares-core-sp-500-etf>) | iShares: its US-domiciled S&P 500 ETF (IVV), distributing, with a CUSIP | 2026-10-25 |  |
| [GOV-06](<https://www.boi.org.il/media/ytal5ozx/makam.pdf>) | Makam yield and price convention | 2026-10-25 | primary |
| [GOV-11](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/yC2TN9CtZzPO8Yj5JpRxmWhyAjAO9sieYV7GsTkIsdY=#page=4>) | CPI-linked bond (אג"ח ממשלתית צמודה): coupon, linkage, redemption | 2026-11-15 | primary (read on the page images; the 2007 amendment, ק"ת 6597 file p.3, changes regs. 6 and 7 only) |
| [GOV-12](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/yC2TN9CtZzPO8Yj5JpRxmWhyAjAO9sieYV7GsTkIsdY=#page=5>) | CPI-linked bond in deflation: no floor in the regulation text | 2026-10-25 | primary |
| [GOV-13](<https://www.gov.il/BlobFolder/dynamiccollectorresultitem/annual-debt-report-2024/he/annual-debt-report_annual-debt-report-2024-accessible-version-he.pdf>) | Fixed-rate shekel bond (אג"ח ממשלתית) | 2026-10-25 | primary |
| [GOV-23](<https://www.boi.org.il/boi_files/hanpaka.pdf>) | Makam issue schedule: one new series a month, about a year each, twelve series outstanding | 2026-11-23 | primary |
| [IRA-17](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/oKtbynDaWVkpXLh269S3D5emiZ9xy8ix+3WluIi8DJg=#page=6>) | Management fee level: the agreed rate and Gemel-Net's averages | 2026-10-25 | primary |
| [IRA-21](<https://www.meitav.co.il/media/r2djwzpw/26061426l-תוצאות-מכרז-לניהול-אישי-2026-לאומי.pdf>) | Meitav: brokerage tariffs inside the IRA, effective 01.05.2026 | 2026-10-25 | institution |
| [KGL-02](<https://fs.knesset.gov.il/20/law/20_lsr_343169.pdf>) | Annual deposit ceiling: one ceiling per person across all managers, CPI-linked | 2026-10-25 | primary |
| [KGL-03](<https://fs.knesset.gov.il/20/law/20_lsr_343169.pdf>) | The 2026 ceiling figure: the law's NIS 70,000 indexed to the CPI | 2026-10-25 | primary |
| [KGL-04](<https://www.gov.il/BlobFolder/dynamiccollectorresultitem/regulation-2829/he/regulation_hm_takanongemel.pdf>) | The ceiling is checked when the money is deposited | 2026-10-25 | primary |
| [KGL-15](<https://www.meitav.co.il/media/iejme0rs/%D7%AA%D7%A7%D7%A0%D7%95%D7%9F-%D7%A7%D7%95%D7%A4%D7%AA-%D7%92%D7%9E%D7%9C-%D7%9C%D7%94%D7%A9%D7%A7%D7%A2%D7%94-172024.pdf>) | Meitav: its binding documents print no fee rate, so they allow up to the legal maximum; the 0.8% on its product page is advertising | 2026-11-07 | institution |
| [KGL-16](<https://www.gov.il/BlobFolder/dynamiccollectorresultitem/regulation-989/he/regulation_h_2017-9-15.pdf>) | Fee discounts: minimum duration and when they can end early | 2026-10-25 | primary |
| [KGL-30](<https://www.as-invest.co.il/media/md1afb1l/אלטשולר-שחם-גמל-להשקעה-חיסכון-פלוס-תקנון-נקי-מרץ-2025.pdf>) | Altshuler Shaham, Infinity, Harel, Meitav, Migdal, Clal, Analyst, Mor and Yalin Lapidot: a two-year discount and a raise without notice (bylaws out of date) | 2026-11-12 | institution |
| [KH-04](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Contribution rates: set by agreement, within the tax-benefited limits of 7.5% employer and 2.5% employee | 2026-10-25 | primary |
| [KH-10](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Withdrawal grounds; early withdrawal is allowed and taxed | 2026-10-25 | primary |
| [KH-11](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | First payment date starts the clock | 2026-10-25 | primary |
| [KH-22](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/oKtbynDaWVkpXLh269S3D5emiZ9xy8ix+3WluIi8DJg=#page=6>) | Fee cap: up to 2% a year of the balance, and no deposit fee | 2026-10-25 | primary |
| [KH-23](<https://data.gov.il/he/datasets/cma/gemelnet>) | Fees actually charged: the CMA's reported averages | 2026-10-22 | primary |
| [MF-11](<https://www.new.isa.gov.il/images/Fittings/isa/asset_library_pic/al_lobby/al_lobby-628ccfb552dac/Hashka01.pdf>) | Orders go through a distributor (a TASE member), in cash, through the clearing house; the distributor may not refuse | 2026-10-25 |  |
| [MF-16](<https://www.new.isa.gov.il/images/Fittings/isa/asset_library_pic/al_lobby/al_lobby-628ccfb552dac/Hashka01.pdf>) | Management fee (דמי ניהול / שכר מנהל הקרן): annual % of assets, inside the price, set by the prospectus | 2026-10-25 |  |
| [MF-20](<https://www.new.isa.gov.il/images/Fittings/isa/asset_library_pic/al_lobby/al_lobby-64186b589b352/080217.pdf>) | Trustee fee (שכר נאמן) | 2026-10-25 |  |
| [MF-25](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/yC2TN9CtZzPO8Yj5JpRxmfLeg7C4UCrAfbCcchwXa2I=#page=3>) | No distribution fee on listed units and some holdings | 2026-11-12 | primary (gazette, the text as enacted) |
| [MF-26](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/YeLGailVs4sAQNAXci5Zo3BCViCj7pr1tFrgiQP0KVw=#page=10>) | What a distributor that is not an investment marketer may charge the unit holder directly | 2026-10-25 |  |
| [MF-27](<https://www.boi.org.il/media/mi2driua/159a.pdf>) | Bank and broker commissions and custody on fund units: what the rules allow | 2026-10-25 | primary |
| [MF-34](<https://boi.org.il/media/gcmk52bw/447a.pdf>) | Daily money-market funds (קרנות כספיות יומיות) | 2026-10-25 |  |
| [MF-35](<https://www.new.isa.gov.il/images/Fittings/isa/asset_library_pic/al_lobby/al_lobby-62bd445f910eb/MoneyMarketFund_Prospectus25.pdf>) | Renewable (fixed-date) money-market funds (קרן כספית מתחדשת / קרנות כספיות מועדים קבועים) | 2026-12-02 |  |
| [MF-37](<https://boi.org.il/media/gcmk52bw/447a.pdf>) | The expected yield is net of fees, before tax, and not guaranteed | 2026-12-02 |  |
| [PEN-03](<https://www.gov.il/BlobFolder/guide/labor-wage/he/workers-rights_working-conditions_pension_Pension2016.pdf>) | Minimum contribution rates | 2026-10-26 | primary |
| [PEN-15](<https://www.gov.il/BlobFolder/dynamiccollectorresultitem/regulation-1075/he/regulation_h_2016-3-4-appendixb.pdf>) | Cost of insurance | 2026-10-25 | primary |
| [PEN-22](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/oKtbynDaWVkpXLh269S3D5emiZ9xy8ix+3WluIi8DJg=#page=4>) | Fee caps for a provident fund for annuity | 2026-10-25 | primary |
| [PEN-23](<https://www.gov.il/BlobFolder/dynamiccollectorresultitem/notice-2024-097/he/Regulations_regarding_the_selection_of_%20a_provident_fund-updating%20_(pdf).pdf>) | Selected (default) pension funds and their fees | 2026-10-25 | primary |
| [PEN-35](<https://api.justice.gov.il/reshumot/resolver?path=akn%2Fil%2FofficialGazette%2FgeneralSL%2F6349%2Fheb#page=2>) | Provident fund for annuity: insurance only if the manager buys a group policy; deposits up to fixed shares of the wage | 2026-11-07 | primary |
| [PF-02](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/oKtbynDaWVkpXLh269S3D5emiZ9xy8ix+3WluIi8DJg=#page=4>) | Cap for provident funds (regulation 2): 1.05% a year of balance and 4% of deposits | 2026-10-26 | primary |
| [PF-03](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/oKtbynDaWVkpXLh269S3D5emiZ9xy8ix+3WluIi8DJg=#page=4>) | Kupat gemel lehashkaa falls under the regulation-2 cap (4% of deposits, 1.05% of balance) | 2026-10-25 | primary |
| [PF-04](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/oKtbynDaWVkpXLh269S3D5emiZ9xy8ix+3WluIi8DJg=#page=5>) | Cap for a new comprehensive pension fund: 0.5% a year of balance and 6% of deposits | 2026-10-25 | primary |
| [PF-06](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/oKtbynDaWVkpXLh269S3D5emiZ9xy8ix+3WluIi8DJg=#page=6>) | Cap for keren hishtalmut and IRA (regulation 4): 2% a year of balance, no deposit-fee item | 2026-10-25 | primary |
| [PF-09](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/bfvsjLN+leExZ3ArqQksAeOdRzFXelp1D6CGA3tNK3g=#page=4>) | How the balance fee is collected and prorated | 2026-10-31 | primary |
| [PF-10](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/dDKkjTfMz0H3iRxP7u8fpsFM+Hq~v6+ysOsYBj7v7sI=#page=2>) | Direct investment-management expenses are charged on top of the management fee, from a closed list | 2026-10-25 | primary |
| [PF-13](<https://www.gov.il/BlobFolder/dynamiccollectorresultitem/regulation-989/he/regulation_h_2017-9-15.pdf>) | A fee discount must last a minimum period | 2026-10-25 | primary |
| [PF-14](<https://www.gov.il/BlobFolder/dynamiccollectorresultitem/regulation-989/he/regulation_h_2017-9-15.pdf>) | When a manager may raise the fee before the discount period ends | 2026-10-25 | primary |
| [PF-17](<https://fs.knesset.gov.il/16/law/16_lsr_299984.pdf>) | A member may transfer money between provident funds; which routes are allowed | 2026-10-25 | primary |
| [PF-23](<https://api.justice.gov.il/reshumot/resolver?path=akn%2Fil%2FofficialGazette%2FgeneralSL%2F6332%2Fheb#page=9>) | Track switching: within three business days; no fee or frequency limit in the regulation | 2026-11-07 | primary |
| [TXF-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Rate on the real capital gain | 2026-10-25 | primary |
| [TXF-03](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Real gain on a foreign-currency security is measured against the exchange rate (automatic) | 2026-10-25 | primary |
| [TXF-04](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Foreign fund registered on TASE ("קרן חוץ"): exchange rate or CPI as the index | 2026-10-25 | primary (the law's general test; whether a TASE-listed foreign fund's unit meets it is not stated) |
| [TXF-06](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | "קרן חוץ" on TASE: the foreign tax credit is open (a 2019 letter limits it to tax on the fund's distributions, read only in a copy) | 2026-10-25 | primary (the law's definition; whether it reaches tax inside a "קרן חוץ" is not stated) |
| [TXF-08](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Dividends from foreign companies and foreign funds: 25% | 2026-10-25 | primary |
| [TXF-10](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/yC2TN9CtZzPO8Yj5JpRxmTO82n6LewtS3~kBf4O~zss=#page=7>) | Israeli intermediary that receives a foreign dividend for an Israeli resident withholds 25% | 2026-11-07 | primary |
| [TXF-11](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | A non-controlling holder of a listed foreign fund is taxed on sale and distributions only (by implication; no deemed-distribution rule) | 2026-10-25 | primary |
| [TXF-12](<https://www.irs.gov/pub/irs-trty/israel.pdf#page=16>) | US withholding on US dividends paid to an Israeli resident: treaty cap 25% | 2026-10-25 | primary |
| [TXF-13](<https://www.irs.gov/forms-pubs/about-form-w-8-ben>) | W-8BEN: given to the withholding agent; otherwise 30% may apply | 2026-10-25 | primary |
| [TXF-16](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Tax suffered inside a foreign fund is a fund-level cost, not creditable in Israel | 2026-10-25 | primary |
| [TXF-17](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Foreign tax credit: what qualifies | 2026-10-25 | primary |
| [TXF-18](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Foreign tax credit cap: by income source ("basket"), not by country | 2026-10-25 | primary |
| [TXF-21](<https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf>) | Foreign dividends and interest not withheld in Israel: advance payment by 30 April; shortened route | 2026-10-25 | primary |
| [TXF-22](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Securities sold at a foreign broker (no Israeli withholding): semi-annual report and advance | 2026-10-26 | primary |
| [TXG-02](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>) | Income-tax brackets for 2026, personal-effort income | 2026-10-25 | primary |
| [TXG-03](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>) | Income that is not from personal effort starts at 31% | 2026-10-25 | primary |
| [TXG-04](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Age 60 and over: lower brackets on all taxable income | 2026-10-25 | primary |
| [TXG-05](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>) | Credit point value | 2026-10-22 | primary |
| [TXG-06](<https://fs.knesset.gov.il/25/law/25_lsr_5396578.pdf>) | Freeze of indexation for tax years 2025 to 2027, and indexation after | 2026-10-22 | primary |
| [TXG-07](<https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf>) | "Maximum rate" vs "fixed rate" on special-rate income; capital income as the top slice | 2026-10-25 | primary |
| [TXG-08](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>) | Who can pay less than 25% on capital income (Q16, general rule) | 2026-10-22 | primary (derived) |
| [TXG-09](<https://www.gov.il/BlobFolder/generalpage/income-tax-monthly-deductions-booklet/he/generalInformation_income-tax-monthly-deductions-booklet_monthly-deductions-booklet-2026.pdf>) | Surtax (מס נוסף, "מס יסף"), base 3% | 2026-10-25 | primary |
| [TXG-10](<https://fs.knesset.gov.il/25/law/25_lsr_5396578.pdf>) | Additional 2% surtax on capital-source income (closes Q11) | 2026-10-25 | primary |
| [TXG-11](<https://fs.knesset.gov.il/25/law/25_lsr_5396578.pdf>) | Surtax is settled through the annual return, not through advances | 2026-10-22 | primary |
| [TXG-12](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Capital gain, real gain and inflationary amount (definitions) | 2026-10-25 | primary |
| [TXG-25](<https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf>) | Refunds: six years back, and a short form for non-filers | 2026-10-22 | primary |
| [TXG-35](<https://www.btl.gov.il/Insurance/Rates/Pages/%D7%9C%D7%A2%D7%95%D7%91%D7%93%D7%99%D7%9D%20%D7%A9%D7%9B%D7%99%D7%A8%D7%99%D7%9D.aspx>) | National Insurance and health contributions on an employee's salary (2026) | 2026-10-25 | primary |
| [TXG-36](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf#page=75>) | Credit points every resident individual gets: two, a quarter for travel, and half more for a woman | 2026-12-03 | primary |
| [TXH-01](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Employer deposit within the limits is not taxed at deposit (employee) | 2026-10-25 | primary |
| [TXH-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Determining salary (`משכורת קובעת`): definition and update | 2026-10-25 | primary |
| [TXH-03](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Employer deposit above the limits is taxed as salary when paid | 2026-10-25 | primary |
| [TXH-04](<https://www.gov.il/BlobFolder/dynamiccollectorresultitem/review-15102025/he/reviews-and-publishes_review-15102025.pdf>) | Employee's own deposit: no deduction or credit | 2026-10-25 | primary |
| [TXH-05](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Self-employed deduction (s.17(5A)) | 2026-10-25 | primary |
| [TXH-08](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | What counts as a "benefited deposit" (`הפקדה מוטבת`) | 2026-10-25 | primary |
| [TXH-09](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Exempt withdrawal after 6 years | 2026-10-25 | primary |
| [TXH-11](<https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf>) | Gains on non-benefited deposits: interest income, up to 25% of the real gain | 2026-10-25 | primary |
| [TXH-13](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Early withdrawal by an employee: what is taxed and at what rate | 2026-10-25 | primary |
| [TXH-15](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/qp4kOfn567Y9SVzCZ9fzttZlVRiBvp0mJWMdq5kP+yc=#page=2>) | Withholding by the fund | 2026-11-07 | primary |
| [TXH-18](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Gains are not taxed while in the fund | 2026-10-25 | primary |
| [TXH-26](<https://www.btl.gov.il/Insurance/HozrimBituah/Hozrim/%d7%94%d7%9b%d7%a0%d7%a1%d7%95%d7%aa%20%d7%a2%d7%95%d7%91%d7%93%20%d7%a9%d7%9b%d7%99%d7%a8%20%d7%94%d7%a4%d7%98%d7%95%d7%a8%d7%95%d7%aa%20%d7%9e%d7%aa%d7%a9%d7%9c%d7%95%d7%9d%20%d7%93%d7%9e%d7%99%20%d7%91%d7%99%d7%98%d7%95%d7%97%202019%20(004).pdf#page=3>) | National Insurance and health contributions on study-fund deposits and withdrawals | 2026-11-06 | primary (library 6d37a3f2b7b08e2a) |
| [TXI-01](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | "Interest" includes the makam discount | 2026-10-25 | primary |
| [TXI-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Ceiling of 25% on interest, as the top slice | 2026-10-25 | primary |
| [TXI-03](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | 15% on interest from an asset that is not fully CPI-linked | 2026-10-25 | primary |
| [TXI-04](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | What counts as "linked": the index, partly linked, prime-linked, FX | 2026-10-25 | primary |
| [TXI-05](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Linkage on a fully linked asset is exempt, so only real interest is taxed | 2026-10-25 | primary |
| [TXI-06](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | When the reduced interest rates do not apply (marginal rates instead) | 2026-11-07 | primary |
| [TXI-07](<https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf>) | Timing: deposits and savings plans are taxed on withdrawal; tax is withheld when interest is paid | 2026-10-26 | primary |
| [TXI-08](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/yC2TN9CtZzPO8Yj5JpRxmTO82n6LewtS3~kBf4O~zss=#page=7>) | Bank withholding on deposit, savings-plan and current-account interest | 2026-11-07 | primary |
| [TXI-09](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/yC2TN9CtZzPO8Yj5JpRxmTO82n6LewtS3~kBf4O~zss=#page=5>) | Withholding by other payers (bond coupons, makam discount) | 2026-11-07 | primary |
| [TXI-11](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Makam held to redemption: the discount is interest at 15% | 2026-10-25 | primary |
| [TXI-12](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Selling an unlinked government bond or makam before maturity: capital gain up to 15%, all treated as real | 2026-10-25 | primary |
| [TXI-14](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/yC2TN9CtZzPO8Yj5JpRxmWhyAjAO9sieYV7GsTkIsdY=#page=5>) | CPI-linked government bond (Galil type): real interest and real gain, up to 25% | 2026-10-25 | primary |
| [TXI-15](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Unlinked government bonds (Shahar type, fixed; Gilon type, variable): the rate follows linkage, not the product name | 2026-10-25 | primary |
| [TXI-17](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Securities losses can offset interest on securities in the same year | 2026-10-25 | primary |
| [TXI-19](<https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf>) | Maximum rate vs fixed rate: people aged 60 or over can pay less than 25% on linked interest (tax open question Q16) | 2026-10-26 | primary |
| [TXI-20](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Low-income deduction from deposit and savings-plan interest (s.125D(b)), any age | 2026-10-25 | primary |
| [TXI-25](<https://supremedecisions.court.gov.il/Home/Download?path=HebrewVerdicts/14/860/074/l09&fileName=14074860_l09.txt&type=2>) | Negative linkage does not reduce the tax on interest; the linkage loss was not offset, and the Supreme Court left the offset question open | 2026-10-25 | primary (court ruling, read in Chrome 2026-10-25; paragraphs 22-24 and the concurrence read in a copy, to confirm here) |
| [TXK-01](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | No deduction or credit on deposits to a kupat gemel lehashkaa | 2026-10-25 | primary |
| [TXK-02](<https://fs.knesset.gov.il/20/law/20_lsr_343169.pdf>) | Annual deposit ceiling (tax-relevant limit; the product rule is in `kupat-gemel-lehashkaa.md`) | 2026-10-26 | primary (base, indexation) |
| [TXK-03](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | No tax on growth inside the fund | 2026-10-25 | primary |
| [TXK-04](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Track switches and transfers between kupot gemel lehashkaa, whole or part, are not taxed | 2026-10-25 | primary |
| [TXK-05](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Lump-sum withdrawal: gains are treated as interest income | 2026-10-25 | primary |
| [TXK-06](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Rate on that interest: up to 25%, as the top slice of income | 2026-10-25 | primary |
| [TXK-07](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Lump sum: the linkage part is exempt, the rest is taxed at up to 25% (the real gain); the manager withholds | 2026-10-25 | primary |
| [TXK-16](<https://fs.knesset.gov.il/16/law/16_lsr_299984.pdf>) | IRA: in law, a provident fund in personal management | 2026-10-25 | primary |
| [TXK-17](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | IRA: no IRA-specific tax rule; the wrapper's rules apply (Q13) | 2026-10-26 | primary |
| [TXK-19](<https://fs.knesset.gov.il/20/law/20_lsr_316719.pdf#page=29>) | Child savings: deposits, the parental addition and grants are not income | 2026-11-07 | primary |
| [TXK-20](<https://www.btl.gov.il/About/faq/SaveMoneyFAQ/Pages/tax.aspx>) | Child savings: gains are taxed on withdrawal; no Tax Authority rate found (Q4) | 2026-11-06 | primary (National Insurance's statement; not a tax authority) |
| [TXK-23](<https://fs.knesset.gov.il/25/law/25_lsr_4690532.pdf#page=2>) | Child savings, provident track: taxed as a lump sum from a kupat gemel lehashkaa, up to 25% of the real gain, withheld by the managing company | 2026-11-07 | primary |
| [TXK-26](<https://www.gov.il/BlobFolder/service/report126/he/Service_Pages_Income_tax_annual-report-2026_856-2017-2025.pdf>) | Withholding on gains withdrawn from a kupat gemel lehashkaa: 25%, by the Tax Authority's withholder file; reg. 3(א)'s text reads 20% | 2026-11-06 | primary |
| [TXK-27](<https://api.justice.gov.il/reshumot/resolver?path=akn%2Fil%2FofficialGazette%2FstatuteBook%2F2126%2Fheb#page=14>) | Lump sum from a kupat gemel lehashkaa: no National Insurance or health contributions on the gains | 2026-11-07 | primary |
| [TXK-29](<https://mr.gov.il/ilgstorefront/he/p/attachment/005056BF19AF1EDA95B333678AA98121/%D7%9E%D7%A1%D7%9E%D7%9B%D7%99%20%D7%94%D7%9C%D7%99%D7%9A#page=7>) | Child savings, bank track: the existing tax rules apply (Ministry of Finance); by them 15% on unlinked tracks, up to 25% of the real interest on the linked one (the site's reading) | 2026-11-06 | primary (the Ministry of Finance; not a tax authority) |
| [TXP-01](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Credit versus deduction: what each is worth | 2026-11-14 | primary |
| [TXP-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Employee's own deposit: s.45A credit and its ceiling (not a beneficiary member) | 2026-10-25 | primary |
| [TXP-03](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Beneficiary member (`עמית מוטב`): definition and test | 2026-10-25 | primary |
| [TXP-04](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Beneficiary member: s.45A(e) credit ceiling | 2026-10-25 | primary |
| [TXP-06](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | s.47(b1) deduction for a beneficiary member (the self-employed case) | 2026-10-25 | primary |
| [TXP-10](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Employer pension deposit (employer-contribution component): not taxed at deposit up to the ceiling | 2026-10-25 | primary |
| [TXP-11](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Employer severance deposit: not taxed at deposit up to the severance ceiling | 2026-10-25 | primary |
| [TXP-13](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Growth inside the fund: the fund's income is exempt; exceptions | 2026-10-25 | primary |
| [TXP-14](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Qualifying annuity (`קצבה מזכה`): partial exemption from retirement age | 2026-10-25 | primary |
| [TXP-24](<https://fs.knesset.gov.il/16/law/16_lsr_299984.pdf>) | Provident fund for annuity versus pension fund: one tax category | 2026-10-25 | primary |
| [TXP-27](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Which figures are frozen for 2025 to 2027 and which move with the average wage | 2026-10-25 | primary |
| [TXP-31](<https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf>) | Beneficiary member with income that is not work income: how one year's deposits split between deduction and credit | 2026-10-22 | primary (page image; downloaded and read, browser pass 3) |
| [TXS-01](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Capital gain on Israeli-listed shares: rate | 2026-10-25 | primary |
| [TXS-02](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Real vs nominal: the inflationary amount | 2026-10-25 | primary |
| [TXS-03](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Unlinked bonds and other unlinked debt: 15% of the whole gain | 2026-10-25 | primary |
| [TXS-05](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/SJCa7BPhZiMZ9l0U5Xe3n9TN+DoBVFvYjWC1z45JPDc=#page=3>) | Withholding by banks and TASE members on securities sales | 2026-11-07 | primary |
| [TXS-06](<https://free-justice.openapi.gov.il/free/moj/portal/rest/searchpredefinedapi/v1/SearchPredefinedApi/Documents/SJCa7BPhZiMZ9l0U5Xe3n9TN+DoBVFvYjWC1z45JPDc=#page=15>) | Which lot is sold, and which fees reduce the gain | 2026-11-07 | primary |
| [TXS-08](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Exempt fund: what the fund itself pays | 2026-10-25 | primary |
| [TXS-09](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Exempt fund: what the saver pays on sale or redemption | 2026-10-25 | primary |
| [TXS-11](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Taxable fund: the fund pays, the saver does not, and losses are lost | 2026-10-25 | primary |
| [TXS-12](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Money-market funds: what a saver pays, and on what base (closes Q15) | 2026-10-25 | primary |
| [TXS-13](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Israeli tracking funds and ETFs (קרנות מחקות, קרנות סל): tax status is set fund by fund | 2026-10-26 | primary |
| [TXS-14](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Currency component of a shekel fund that holds foreign assets | 2026-10-26 | primary |
| [TXS-17](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Loss offset in the same year | 2026-10-25 | primary |
| [TXS-18](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Carrying losses forward | 2026-10-25 | primary |
| [TXS-21](<https://www.gov.il/BlobFolder/legalinfo/law_pkudat_mas_hachnasa/he/LegalInformation_kesher_%D7%A4%D7%A7%D7%95%D7%93%D7%AA%20%D7%9E%D7%A1%20%D7%94%D7%9B%D7%A0%D7%A1%D7%94%20%5B%D7%A0%D7%95%D7%A1%D7%97%20%D7%97%D7%93%D7%A9%5D%20-%20%D7%9C%D7%90%20%D7%9E%D7%A8%D7%95%D7%91%D7%93.pdf>) | Switching between funds or securities is a sale | 2026-10-25 | primary |
| [TXS-23](<https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf>) | Age 60 and over | 2026-10-25 | primary |
| [TXS-24](<https://maya.tase.co.il/he/funds/mutual-funds>) | Most money-market funds are exempt, a few are taxable (a count over Maya's fund export) | 2026-10-25 | primary |

<!-- generated by expected_calc.py: end -->
