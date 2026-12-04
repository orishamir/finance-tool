# Golden scenarios: inputs only

Written 2026-10-22 by the financial modeler. Each scenario fixes every input the engine needs and names the formulas in `docs/method.md` it exercises. The founder adds the expected results from his own spreadsheet in the "Expected" block of each scenario. **2026-10-23:** the founder asked Claude to settle this; the independent check (`expected_calc.py`, its lines under each "Expected" block) stands as the expected result until a spreadsheet replaces it. Tolerance is P-06.

How to read a scenario:

- **Profile** gives the taxpayer inputs (A-12, A-13). Unless stated: Israeli resident, not a substantial shareholder, under 60 at exit, salaried, no other capital income, refund claimed (A-14 on).
- **Goal** gives the outlay and horizon. Unless stated: contributions on the first of the month, constant in real terms (A-04), exit on the last day of the last month (A-05).
- **Market** gives `r_g` (A-01), `π` (A-02), `f` (A-03). These are test values, not forecasts; where the site would source a default the scenario says "sourced in production".
- **Instrument and wrapper** give the fee lines, drag and rule figures. Rule figures are the 2026 values recorded in `il-finance` on 2026-10-22; if a figure changes, the scenario's tax year keeps it fixed. A later tax year of a scenario reads the same figures, moved as the method moves them: the amounts s.120ב freezes from 2028 by the scenario's π (F-119), the ones linked to the CPI every 1 January from 2027 (F-120).
- **Expected** is left for the founder: real liquidation value `V_T/I_T`, nominal `V_T`, fees by type, tax during, tax at exit, and any flags.

Conventions shared by all scenarios: run date 2026-10-23, month 1 in January (Q2), so grid year `k` is tax year 2025 + `k`; every rule figure read for 2026, and for a later year as F-119 and F-120 move it; the engine's month-grid CPI convention (F-03); balance fees as a monthly twelfth (F-07).

---

## Part A: the ledger on single instruments

### S01 Unlinked bank deposit, one-month ladder
Exercises F-01 to F-09, F-21, F-41.
- Profile: salary 12,000/month; age 22.
- Goal: 50,000 now; 1,000/month; horizon 3 years.
- Market: deposit rate 3.5% annual nominal, as a bank publishes it (A-21, sourced in production; BANK-50); π = 3%; no FX. A one-month term pays 3.5% × 1/12 at maturity, the month counted as 365/12 days by the method's convention.
- Instrument: one-month unlinked deposit (A-15 = 1, A-16 = unlinked fixed), auto-renewing; no fees; tax 15% withheld at each maturity (TXI-03, TXI-08).
- Expected: _(founder)_
  - Independent check, 2026-10-22 (steps in [workings.md](workings.md), section S01): Real V_T/I_T = 86,120.54; nominal V_T = 94,106.24; paid in 87,690.80; fees 0; interest 7,547.57; tax during 1,132.14 (15% at each monthly maturity); tax at exit 0; TXI-20 deduction 0. Subject to Q1.

### S02 Same deposit, contributions constant in nominal terms
Exercises A-04 nominal branch of F-05.
- As S01 with A-04 = constant nominal.
- Expected: _(founder)_
  - Independent check, 2026-10-22 (steps in [workings.md](workings.md), section S02): Real V_T/I_T = 84,523.92; nominal V_T = 92,361.56; paid in 86,000.00; fees 0; tax during 1,122.63; tax at exit 0. Subject to Q1.

### S03 CPI-linked one-year deposit
Exercises F-21 linked branch (TXI-05, TXI-02), F-03.
- Goal: 100,000 now; no monthly; horizon 3 years.
- Market: real rate 1.2% a year plus CPI linkage on principal and interest (BANK-26); π = 3%.
- Instrument: one-year fully linked deposit (A-15 = 12), three rolls; tax 25% on real interest at each maturity, linkage exempt.
- Expected: _(founder)_
  - Independent check, 2026-12-03 (steps in [workings.md](workings.md), section S03): Real V_T/I_T = 102,724.37; nominal V_T = 112,249.70; fees 0; tax during 963.88 (25% of real interest at each maturity, linkage exempt); tax at exit 0; G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 963.88 off the run's tax, against θ × V of 561.25. Subject to Q3 (income not given; TXI-20 assumed not to apply).

### S04 Prime-linked monthly deposit (15% bucket by reading)
Exercises F-21 partly-linked branch and its "reading" label (TXI-04).
- As S01 but rate = prime 4.75% minus 1.4% (BANK-25), monthly reset; prime constant over the horizon.
- Expected: _(founder)_ plus the label "tax bucket: Tax Authority reading, TXI-04".
  - Independent check, 2026-10-22 (steps in [workings.md](workings.md), section S04): Real V_T/I_T = 85,859.33; nominal V_T = 93,820.81; fees 0; tax during 1,081.77; tax at exit 0; label "tax bucket: Tax Authority reading, TXI-04" (strength: the rule file's own reading). Subject to Q1.

### S05 Current-account credit balance
Exercises F-26, F-60 input side.
- Goal: 30,000 held; no contributions; horizon 1 year.
- Market: credit interest 0.5% a year (A-25); π = 3%.
- Tax 15% at monthly crediting.
- Expected: _(founder)_
  - Independent check, 2026-10-22 (steps in [workings.md](workings.md), section S05): Real V_T/I_T = 29,249.96; nominal V_T = 30,127.46; fees 0; tax during 22.49 (15% at monthly crediting); tax at exit 0. Subject to Q3.

### S06 Makam rolled yearly
Exercises F-24 (GOV-06 price, TXI-11 15%), F-12 trade commission on makam, no custody (BRK-17), G-09 flag.
- Goal: 100,000 now; no monthly; horizon 2 years.
- Market: makam yield 3.9% (A-22); π = 3%.
- Wrapper: bank brokerage; buy commission on makam 0.1% min 20 NIS per order; sell commission not charged at redemption; custody 0 on makam.
- Instrument: two consecutive 365-day series bought at issue and held to redemption.
- Expected: _(founder)_ with the flag "makam rate conflict 15/20%, TXI OQ3".
  - Independent check, 2026-12-03 (steps in [workings.md](workings.md), section S06): Real V_T/I_T = 100,411.66; nominal V_T = 106,526.73; fees: trade 203.01, custody 0; tax on the discount 1,187.60 (15% at each redemption; the month-24 one falls on the exit day); flag "makam rate conflict 15/20%, TXI OQ3"; G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 1,187.60 off the run's tax, against θ × V of 532.63.

### S07 Makam sold before redemption
Exercises F-24 sale branch (TXI-12, 15% on whole gain) and F-12 sell order.
- As S06 but horizon 18 months: the second series is sold after 6 months at the price implied by the unchanged 3.9% yield; sell commission 0.1% min 20.
- Expected: _(founder)_
  - Independent check, 2026-12-03 (steps in [workings.md](workings.md), section S07): Real V_T/I_T = 100,155.62; nominal V_T = 104,696.26; fees: trade 308.11, custody 0; tax during 584.42 (series 1 discount); tax at exit 298.71 (15% of the sale gain, no commission counted in the bank's withholding, G-20); the G-20 bound, 31.23, is below P-01's 0.5% of what is left, 523.48, alone, and a bound counts beside another only while it is itself below that, which G-23's is not, so no G-20; G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 883.12 off the run's tax, against θ × V of 523.48. Subject to Q22 (days to redemption at the sale).

### S08 Unlinked fixed-rate government bond
Exercises F-25 unlinked (TXI-15, TXI-12), coupon reinvestment lots, A-27.
- Goal: 100,000 now; horizon 3 years.
- Market: bond coupon 3.75% paid yearly (A-23); price 100 at purchase; A-27 = 0 (sold at par at exit); π = 3%.
- Wrapper: bank brokerage; buy and sell 0.2% min 30 NIS; custody 0.1% a quarter min 10 NIS on bonds.
- Expected: _(founder)_
  - Independent check, 2026-12-03 (steps in [workings.md](workings.md), section S08): Real V_T/I_T = 98,902.71; nominal V_T = 108,073.66; fees: trade 469.47, custody 1,235.31; tax during 1,725.61 (15% of coupons); tax at exit 0.00 (gain ≤ 0); G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 1,725.61 off the run's tax, against θ × V of 540.37. Subject to D4.

### S09 CPI-linked government bond
Exercises F-25 linked (TXI-14, GOV-11, GOV-12), F-03.
- As S08 but coupon 1.9% real, principal and coupon scale with CPI; tax 25% on real coupon and on real gain at exit.
- Expected: _(founder)_
  - Independent check, 2026-12-03 (steps in [workings.md](workings.md), section S09): Real V_T/I_T = 102,625.72; nominal V_T = 112,141.89; fees: trade 481.17, custody 1,270.69; tax during 1,519.94 (25% of indexed coupons); tax at exit 0.00; G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 1,519.94 off the run's tax, against θ × V of 560.71.

### S10 CPI-linked bond under deflation (no floor)
Exercises GOV-12 both directions and G-07 (no loss).
- As S09 with π = −1% for the whole horizon.
- Expected: _(founder)_ no allowable loss and no G-07: under deflation the whole nominal loss is the fall, which TXS-02 disallows; the deflation treatment, first expected as an open flag, is TXI-25 since 2026-10-31.
  - Independent check, 2026-12-03 (steps in [workings.md](workings.md), section S10): Real V_T/I_T = 102,622.17; nominal V_T = 99,574.19; fees: trade 456.34, custody 1,190.84; tax during 1,403.43 (25% of the reduced coupons, TXI-25); tax at exit 0.00; no loss is left, so no G-07; the bound, 115.83 in today's money, is below P-01's 0.5% of what is left, so no G-20; G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 1,403.43 off the run's tax, against θ × V of 497.87. The run reads a year after 2027 at a falling CPI, and what a fall does to the s.120ב amounts is open (TXG OQ17, method F-119) between three readings (lowered, held, carried); the income in the scenario never reaches the amounts under any of them, so every reading gives these figures and the run carries the flag TXG-OQ17.

### S11 Daily money-market fund at a bank
Exercises F-23 daily branch (A-20 proxy, MF-34), F-10 drag, F-12 zero commission at a bank (MF-26), BRK-17 no custody, F-44 exit 25% real (TXS-12), FIFO lots (TXS-06).
- Goal: 50,000 now; 1,000/month; horizon 2 years.
- Market: BoI rate 3.25% (A-20); fund fees: management 0.16% + trustee 0.02% (δ = 0.18%); π = 3%.
- Expected: _(founder)_
  - Independent check, 2026-10-22 (steps in [workings.md](workings.md), section S11): Real V_T/I_T = 74,103.42; nominal V_T = 78,616.31; paid in 74,754.06; fees: fund (δ) 232.18, trade 0, custody 0; tax during 0; tax at exit 36.57 (25% of real gain 146.29). Subject to Q1.

### S12 Renewable money-market fund, quarterly dates
Exercises F-23 renewable branch (A-24 net of fees, MF-37), exit at the last fixed date before the horizon (MF-35).
- Goal: 100,000 now; no monthly; horizon 14 months.
- Market: expected yield 3.57% net of fund fees (MF-37 example figure, test value); π = 3%.
- Instrument: 3-month fixed dates; the exit is at month 12.
- Expected: _(founder)_
  - Independent check, 2026-10-22 (steps in [workings.md](workings.md), section S12): Exit at month 12: nominal V = 103,427.50; real V/I_12 = 100,415.05 (V/I_14 = 99,921.57 if the 2 idle months are counted, Q4); fees 0 (inside the yield); tax at exit 142.50. Subject to Q4.

### S13 Taxable shekel money-market fund (derived)
Exercises F-20 taxable-fund case (TXS-11, TXS-12 (b)), the holder's 0% at exit.
- As S11 with the fund taxable (TXS-26 example 5137559); fund-level tax 15% of nominal interest modelled as extra δ; no tax to the holder at exit; loss not offsettable (noted).
- Expected: _(founder)_ with the label "derived, TXS-12(b)".
  - Independent check, 2026-10-22 (steps in [workings.md](workings.md), section S13): Real V_T/I_T = 73,540.48; nominal V_T = 78,019.09; fees: fund (δ) 231.18; fund-level tax borne 616.98 (inside the price); holder tax during 0, at exit 0; label "derived, TXS-12(b)"; loss not offsettable (TXS-11). Subject to Q11.

### S14 Israeli accumulating ETF on a foreign index, bank brokerage
Exercises F-10 with fixed + variable + trustee fees (ETF-13, ETF-14), F-13 half-spread, F-12, F-14 custody, F-40 real basis on CPI (TXS-13, TXS-14 shekel fund), F-09 same-year fee deduction (TXS-06).
- Goal: 20,000 now; 2,000/month; horizon 5 years.
- Market: r_g 6%; π = 2.5%; f = 0 (the fund is in shekels; FX inside the tracking asset is part of r_g, ETF-10).
- Fund: fixed 0.80%, variable 0.30%, trustee 0.0085% (ETF-13 IBI example), tracking difference 0, half-spread 0.05%.
- Tariff: buy/sell 0.3% min 25 NIS; custody 0.15% a quarter min 15 NIS.
- Expected: _(founder)_
  - Independent check, 2026-12-03 (steps in [workings.md](workings.md), section S14): Real V_T/I_T = 142,622.28; nominal V_T = 161,364.01; paid in 147,853.75; fees: trade 2,053.25, spread 156.80, custody 2,766.75, fund (δ) 4,955.31; tax during 49.40 (withheld at the sales of units that paid custody); tax at exit 2,619.42 (real gain 10,477.68, the exit year's custody sales 92.27); G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 2,668.82 off the run's tax, against θ × V of 806.82. Subject to Q1, Q2.

### S15 Israeli open tracking fund, same index, no trading costs
Exercises F-10 with the low-fee open fund (ETF-13 Yalin example: manager 0%, trustee 0.02%), order through the distributor (MF-10, MF-11), distribution-fee-free (MF-25).
- As S14 with δ = 0.02%, no spread, buy/sell per the bank's mutual-fund line (0.1% min 10 NIS), custody as S14.
- Expected: _(founder)_
  - Independent check, 2026-12-03 (steps in [workings.md](workings.md), section S15): Real V_T/I_T = 147,482.90; nominal V_T = 166,863.37; fees: trade 791.03, spread 0.00, custody 2,846.28, fund (δ) 91.85; tax during 75.70 (withheld at the sales of units that paid custody); tax at exit 4,011.38; G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 4,087.07 off the run's tax, against θ × V of 834.32. Subject to Q1, Q2.

### S16 TASE-registered foreign fund (קרן חוץ), FX index for tax
Exercises F-04, F-40 with X as the index (TXF-04 90% test), F-20 foreign distributions withheld by the Israeli member (TXF-05), A-11 fund-level drag (TXF-16), G-05 flag.
- Goal: 100,000 now; no monthly; horizon 5 years.
- Market: r_g 6% in shekel terms; π = 2.5%; f = +1% a year (shekel weakens).
- Fund: Irish UCITS on S&P 500, accumulating (ETF-27), fixed fee 0.07%, 90% test met; fund-level withholding drag 0.23% (A-11 computed from a 1.5% dividend yield × 15%).
- Tariff: TASE foreign-fund units traded in shekels; buy/sell 0.3% min 25; custody 0.15%/quarter.
- Expected: _(founder)_ with the dimension "tax-during: blocked (TXF OQ1, F4)" and the row "listed, not ranked".
  - Independent check, 2026-12-03 (steps in [workings.md](workings.md), section S16): Real V_T/I_T = 106,596.11; nominal V_T = 120,603.71; fees: trade 681.45, spread 0.00, custody 3,416.80, fund (δ) 1,692.74; tax during 101.38 (withheld at the sales of units that paid custody); tax at exit 6,461.97 (25% of the real gain vs the exchange rate, 25,847.88, with the exit year's custody sales 149.39, less what they withheld); label "reading: tax only at sale, by implication from the law, not confirmed by the Tax Authority" (TXF-11; "secondary source" until 2026-11-07, when its secondary source stopped being cited); row "listed, not ranked"; G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 6,563.35 off the run's tax, against θ × V of 603.02. Subject to Q21.

### S17 US-domiciled distributing ETF at a foreign broker, with W-8BEN
Exercises F-13 FX fee on contributions and exit, F-20 foreign branch (TXF-08, TXF-12, TXF-18 credit), F-22 timing note (TXF-21, TXF-22), F-40 with X index (TXF-03), F-17 fixed fees, TXF-27 estate note.
- Goal: 100,000 now; 2,000/month; horizon 5 years.
- Market: r_g 6% in USD; π = 2.5%; f = +1% a year; distribution yield 1.3% (A-10).
- Fund: expense ratio 0.03% (ETF-30); US withholding 25% on distributions (W-8BEN on file); Israel 25% with credit → 0 extra.
- Broker: no custody; trade USD 2.5 minimum per order (BRK-40), FX conversion 0.2% each way; no Israeli withholding; advances by 30 April ignored in timing.
- Expected: _(founder)_ with the flag "US estate tax exposure above USD 60,000 (TXF-27)".
  - Independent check, 2026-12-03 (steps in [workings.md](workings.md), section S17): Real V_T/I_T = 244,332.03; nominal V_T = 276,439.27; fees: trade 653.45, spread 0.00, custody 0.00, fund (δ) 281.95, FX 1,030.98; tax during: US 25% withheld, nothing more in Israel (foreign 3,123.76, Israeli 0.00); tax at exit 10,620.72; flag "US estate tax exposure above USD 60,000 (TXF-27)" from month 33; G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 7,036.40 off the run's tax, against θ × V of 1,382.20; timing note: advances by 30 April ignored. Filled in: start rate 3.107 NIS/USD (BoI, 22 Oct 2026), share price USD 776.56 (iShares, 21 Oct 2026).

### S18 Same ETF without a W-8BEN
Exercises the 30% branch of F-20 (TXF-13) and the lost 5%.
- As S17 with US withholding 30%.
- Expected: _(founder)_
  - Independent check, 2026-12-03 (steps in [workings.md](workings.md), section S18): Real V_T/I_T = 243,718.17; nominal V_T = 275,744.73; fees: trade 653.45, spread 0.00, custody 0.00, fund (δ) 281.54, FX 1,029.56; tax during: US 30% withheld; the extra 5% is lost (foreign 3,743.19, Israeli 0.00); tax at exit 10,605.31; flag "US estate tax exposure above USD 60,000 (TXF-27)" from month 33; G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 7,036.40 off the run's tax, against θ × V of 1,378.72; timing note: advances by 30 April ignored. Filled in: start rate 3.107 NIS/USD (BoI, 22 Oct 2026), share price USD 776.56 (iShares, 21 Oct 2026).

### S19 Irish distributing ETF at a foreign broker
Exercises F-20 with unknown Irish withholding (G-05).
- As S17 but Irish-domiciled distributing class, expense 0.07%, A-11 drag 0.23%, Irish withholding 0 with flag.
- Expected: _(founder)_
  - Independent check, 2026-12-03 (steps in [workings.md](workings.md), section S19): Real V_T/I_T = 242,408.24; nominal V_T = 274,262.67; fees: trade 653.45, spread 0.00, custody 0.00, fund (δ) 2,802.40, FX 1,025.20; tax during: Irish withholding 0 (open, flagged); Israel 25% by advance (foreign 0.00, Israeli 3,103.69); tax at exit 9,913.61; no US estate exposure: an Irish fund is not US-situs (TXF-27); G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 9,267.19 off the run's tax, against θ × V of 1,371.31; timing note: advances by 30 April ignored. Filled in: start rate 3.107 NIS/USD (BoI, 22 Oct 2026), share price USD 776.56 (iShares, 21 Oct 2026).

---

## Part B: provident-family wrappers

### S20 Kupat gemel lehashkaa, list fees
Exercises F-11 deposit fee, F-15 balance fee, A-18 direct expenses, F-27, F-44 (25% real), ceiling check (F-05, KGL-03).
- Goal: 20,000 now; 2,000/month; horizon 5 years.
- Market: r_g 6%; π = 2.5%.
- Fees: deposit 0%, balance 0.8% (an entered example rate, as a member would type the fee of an own agreement; not a collected price: KGL-15, rewritten 2026-11-07, records Meitav's 0.8% as its product page's advertising and its binding documents as allowing up to the legal maximum, D56), direct expenses 0.10%. The figures do not change.
- Expected: _(founder)_: value with 25% real (the 15%-of-nominal alternative was removed 2026-11-06, D73; the base is the law's, so no label since 2026-10-25).
  - Independent check, 2026-12-03 (steps in [workings.md](workings.md), section S20): Real V_T/I_T = 148,018.98 with 25% of the real gain (no label); nominal V_T = 167,469.89; gross balance 170,494.14; fees: balance 3,686.78, direct expenses 460.85, deposit 0; tax during 0; tax at exit 3,024.25; ceiling not reached in any year; no National Insurance on the gains (TXK-27); G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 3,024.25 off the run's tax, against θ × V of 837.35. Subject to D15, Q1.

### S21 Kupat gemel lehashkaa, ceiling breached
Exercises F-05 ceiling routing (KGL-02, KGL-04).
- Goal: 90,000 now; 0/month; horizon 1 year; a second goal exists in the person's order.
- Expected: _(founder)_: 83,641 accepted, 6,359 routed to the next goal, message shown.
  - Independent check, 2026-12-03 (steps in [workings.md](workings.md), section S21): 83,641 accepted; 6,359.00 routed to the next goal; message shown. The 83,641 figure is institution-strength only (KGL-03; D15). Run for its year at S20's market and fees, G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 533.20 off the run's tax, against θ × V of 436.66.

### S22 Kupat gemel lehashkaa, fee discount expiring
Exercises F-16 (A-19) with a 2-year discount reverting to 1.05% (KGL-16, PF-13 conflict flagged, G-15).
- As S20 with balance fee 0.5% for 24 months then 1.05%.
- Expected: _(founder)_
  - Independent check, 2026-12-03 (steps in [workings.md](workings.md), section S22): Real V_T/I_T = 149,026.95 (25% real), nominal 168,610.32; balance fees 2,317.48; tax at exit 3,404.39; G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 3,404.39 off the run's tax, against θ × V of 843.05. The discount cannot revert inside 5 years (PF-13 covers kupat gemel lehashkaa), so the fee stays 0.5% for the whole 60 months; the scenario's 24-month reversion is not allowed by the rule (it would give real 147,601.56). Subject to D15.

### S23 Keren hishtalmut, employee, horizon past 6 years
Exercises F-33, F-46 (TXH-09, TXH-08 cap), F-52 employer line (TXH-01, KH-04), F-15 within the 2% cap (KH-22), B2.
- Profile: salary 12,000; employer 7.5%, employee 2.5% (KH-04); fund opened at month 0.
- Goal: own contribution = 2.5% × 12,000 = 300/month, constant nominal (payroll); horizon 7 years.
- Market: r_g 6%; π = 2.5%.
- Fees: balance 0.6%, direct expenses 0.11% (PF-10 example).
- Expected: _(founder)_: ranked value (own money), the "only available here" employer line (900/month), both exempt at exit.
  - Independent check, 2026-10-22 (steps in [workings.md](workings.md), section S23): Own money (ranked): real V_T/I_T = 25,547.77; nominal V_T = 30,368.28; paid in 25,200.00; fees: balance 607.70, direct 111.41; tax 0. Employer line "only available here" (900/month): real 76,643.32, nominal 91,104.83; both exempt at exit. Subject to Q1.

### S24 Keren hishtalmut, horizon 4 years (locked, listed not ranked)
Exercises B3, F-47 when the person opts in (TXH-13, TXH-15 47% withholding, refund A-14).
- As S23 with horizon 4 years. Two runs: (a) default, listed with value at the 6-year exit date; (b) opt-in early withdrawal at month 48.
- Expected: _(founder)_ for both.
  - Independent check, 2026-10-22 (steps in [workings.md](workings.md), section S24): (a) Listed, not ranked, "locked until month 72": value at month 72 = 17,739.10 nominal, 15,296.37 real (deposits stop at month 48, product D16). Exempt then. (b) Opt-in at month 48: balance 16,013.59, gains 1,613.59; tax at 31% (income not from personal effort, TXG-03) = 500.21 → V = 15,513.38, real 14,054.35; 47% withheld (758.39), difference refunded (A-14). Employer line (b): balance 48,040.77, tax on deposits 8,640.00 + on gains 1,500.64 (31%). NI and health on early-withdrawal gains not modelled (G-27). Subject to Q1.

### S25 Keren hishtalmut, salary above the determining-salary cap
Exercises TXH-02 cap (15,712), TXH-03 employer excess taxed at τ_m (TXG-02), G-04 flag.
- Profile: salary 20,000; employer 7.5%, employee 2.5%.
- Goal: horizon 7 years; other inputs as S23.
- Expected: _(founder)_: employer line net of tax on the excess; own deposit capped at the benefited amount, excess flagged.
  - Independent check, 2026-11-14 (steps in [workings.md](workings.md), section S25): Own money (500/month): real V_T/I_T = 42,362.61, nominal 50,355.83; benefited 392.80/month exempt, excess 107.20/month taxed 25% of its real gain at exit (257.96, institution source). Employer line: gross 151,841.38; less tax on the excess at deposit 7,100.93 (31% to 2029, 20% after) and NI and health 3,287.65 (12.17%), and 25% real on the excess gains at exit 773.87: net 140,678.92 nominal (deposit-time taxes subtracted at face value, as F-52). Subject to Q1.

### S26 Self-employed keren hishtalmut
Exercises F-46 self-employed limb (TXH-05 deduction at τ_m, TXH-08 20,566 benefited), F-30 equal net outlay with a deduction.
- Profile: self-employed, business income 200,000/year; marginal rate from TXG-02.
- Goal: 20,566/year deposited in December; horizon 6 years.
- Expected: _(founder)_
  - Independent check, 2026-10-22 (steps in [workings.md](workings.md), section S26): Deduction 9,000.00 a year worth 1,800.00 at τ_m = 20%; net outlay 18,766.00 a year for 20,566 deposited. Balance at the 72-month horizon 141,371.97 (real 121,904.61), locked until month 84 (6 years from the first payment date); value at month 84, exempt, with deposits stopped at the horizon (product D16): 148,793.78 (real 125,175.03); listed, not ranked. Filled in: r_g 6%, π 2.5%, fees as the employee study-fund example.

### S27 Pension deposit by an employee, credit cap not binding
Exercises F-30, F-31 (TXP-01, TXP-02 35% credit, floor), B2 employer line (PEN-03, PEN-04, TXP-10), F-53 insurance (A-17), F-15 selected-fund fees (PEN-23), F-49 blocked, B3 listing.
- Profile: age 30; salary 10,000; existing employee 6%, employer 6.5% + 6% severance, all in the selected fund at 0.22% balance / 1% deposits (PEN-23); A-17 insurance 1.5% of deposits (entered).
- Goal: extra own deposit 300/month net outlay; horizon 30 years (exit at 60).
- Market: r_g 5%; π = 2%.
- Expected: _(founder)_: gross deposit per month from F-30, gross balance at 60, the "exit: annuity rules, blocked (G-03)" flag, employer line value.
  - Independent check, 2026-12-03 (steps in [workings.md](workings.md), section S27): Gross deposit D_m = 300 × I_m + 27.65 in 2026 and 2027 (credit 331.80 a year; the 7% cap binds — the scenario title says it does not, see Q18), + 32.40 in 2028 (credit 388.84) and + 35.00 from 2029 (credit 420.00); month-1 gross deposit 328.15. Gross balance at 60 (month 360): 319,652.75 nominal, 176,470.98 real; fees: deposit 1,600.15, insurance 2,400.22, balance 7,743.50. Flags "exit: annuity rules, blocked (G-03)", G-23 (the same run with the credit valued at the 2¼-point floor, TXG-36 at TXG-05's value, leaves 5,661.07 less, against θ × V of 1,598.26) and TXP-OQ20 (at the floor the credit's cap at the year's tax binds, as the points grow with prices and the salary is held nominal); listed, not ranked. Employer line (1,250/month, same fees and insurance): 957,985.61 nominal, 528,875.97 real (972,723.85 if insurance is not charged on employer money, Q18). Subject to Q1, Q18.

### S28 Pension deposit, credit cap binding
Exercises F-31 cap (7% of 116,400 = 8,148/year) and the existing-deposit interaction.
- Profile: salary 15,000; existing employee 6% (10,800/year already credited).
- Goal: extra 1,000/month net outlay; horizon 10 years.
- Expected: _(founder)_: only the part within the cap earns the credit.
  - Independent check, 2026-10-22 (steps in [workings.md](workings.md), section S28): No part of the extra deposit earns the credit (existing 10,800 > cap 8,148; the text "10,800/year already credited" should read 8,148); gross = net = 1,000 × I_m. Gross balance at the 10-year horizon: 164,004.04 nominal, 134,540.44 real; fees: deposit 1,328.16, insurance 1,992.24, balance 1,632.98; flag "exit: annuity rules, blocked"; listed, locked until 60. Employer line (1,875/month): 279,975.19 nominal, 229,677.17 real. Filled in: age 30, r_g 5%, π 2%, fees, insurance and employer rates as the 300 NIS pension example.

### S29 Beneficiary member, self-employed
Exercises F-32 (TXP-03 16% test, TXP-04 credit, TXP-06 deduction tiers), G-13 flag.
- Profile: self-employed, income 240,000/year, no employer deposits; deposits 40,000/year.
- Goal: horizon 20 years.
- Expected: _(founder)_
  - Independent check, 2026-12-03 (steps in [workings.md](workings.md), section S29): Deposit side: deduction 20,952.00 (first tier 12,804.00, second tier 8,148.00) worth 5,510.40; credit 35% × 11,640.00 = 4,074.00; total relief 9,584.40 a year, so 40,000 deposited costs 30,415.60 net. Gross balance at 20 years: 1,273,390.37 nominal, 856,955.21 real; flag "exit: annuity rules, blocked"; 0.5% credit and age-50 enlargement blocked (G-13); no G-23: at its income the tax after the 2¼ credit points (TXG-36 at TXG-05's value) still covers the relief, so the run at that floor leaves the same. Filled in: r_g 5%, π 2%, fees and insurance as the 300 NIS pension example.

### S30 Provident fund for annuity vs pension, same money
Exercises PEN-22 vs PEN-21 caps, F-53 zero insurance (PEN-35), F-49 blocked for both.
- As S27, run in `provident-for-annuity` with fees 0.5% balance, 0% deposits, no insurance.
- Expected: _(founder)_
  - Independent check, 2026-12-03 (steps in [workings.md](workings.md), section S30): Gross deposit as S27 (300 × I_m + 27.65 in 2026 and 2027, + 32.40 in 2028, + 35.00 from 2029). Gross balance at 60: 312,589.94 nominal, 172,571.80 real; balance fees 17,460.65; no deposit fee, no insurance. Employer line: 933,375.45 nominal, 515,289.41 real. Exit blocked (G-03), listed; flags G-03, G-23 (the same run with the credit valued at the 2¼-point floor, TXG-36 at TXG-05's value, leaves 5,712.53 less, against θ × V of 1,562.95) and TXP-OQ20 (at the floor the credit's cap at the year's tax binds, as the points grow with prices and the salary is held nominal). Subject to Q1, Q18.

### S31 Child savings, provident route, doubled
Exercises F-54 (CS-03, CS-04, CS-13 cohort, CS-18 fees) and F-50 (up to 25% of the real gain, TXK-23).
- Child born 2026-01-01; doubling on from birth; increased-risk track r_g 6%; π = 2%; horizon to age 21.
- Expected: _(founder)_: gross balance at 18 and 21, grants, fees from 21, the tax if withdrawn (F-50).
  - Independent check, 2026-10-22 (steps in [workings.md](workings.md), section S31): Gross balance at 18 = 52,470.43 (boy) / 52,490.19 (girl), real 36,737.67 / 36,751.50; at 21 = 63,375.24 / 63,398.77, real 41,813.45 / 41,828.98. Tax if withdrawn at 21: 6,009.76 / 6,015.64 (25% of the real gain, no label, TXK-23); at 18: 4,058.57 / 4,063.51. Grants: 308.81 at 3, 376.44 at 13 (boy) or 369.06 at 12 (girl), 882.12 at 21. Fees 0 until 21, then up to 1.05% of the balance (CS-18; see S54). Subject to Q10 (sex).

### S32 Child savings, bank route
Exercises CS-10 tracks, F-21 as a savings plan (derived label), CS-23 stale data flag.
- As S31 at a bank: fixed unlinked 3% to 18, entered (A-26); no exit stations.
- Expected: _(founder)_ with "derived" and "rates data stale" flags.
  - Independent check, 2026-10-22 (steps in [workings.md](workings.md), section S32): At 18 (boy): 39,701.73 nominal, 27,797.54 real; interest 9,210.54; tax if withdrawn 1,381.58. At 21: 44,265.27 nominal, 29,205.15 real; interest 12,891.96; tax if withdrawn 1,933.79 (15% of the nominal gain, label "reading", TXK-29); net 42,331.47. Flag "rates data stale". Filled in: 3% after 18.

### S33 IRA hishtalmut with brokerage inside
Exercises F-51, two fee layers (PF-06 manager fee + IRA-21 bank tariff), F-46.
- Profile: existing hishtalmut balance 250,000 moved to an IRA at month 0 (clock already past 6 years).
- Goal: no contributions; horizon 5 years; holding an Israeli ETF as S14.
- Fees: manager 0.3% balance; bank annex buy/sell 0.1% min 15, custody 0.05%/quarter.
- Expected: _(founder)_
  - Independent check, 2026-10-22 (steps in [workings.md](workings.md), section S33): Real V_T/I_T = 272,092.92; nominal V_T = 307,848.16; fees: trade 557.91, spread 282.46, custody 2,795.46, fund (δ) 15,380.09, IRA manager 4,178.82; tax 0 (exempt). Subject to Q19, Q21.

### S56 Kupat gemel lehashkaa on the fee page, a discount that ends
Exercises F-11 and F-15 with F-16 on both lines (A-19, PF-13, D83), F-44, F-61 (the fee page, /deal, from the guide: `buildFees` on `kupat-gemel-lehashkaa`). Added 2026-11-07; the site's own path is pinned in `site/app/lib/fees-golden-harel.test.ts`.
- Profile: other income 144,000 a year (P-05); age not given (under 60).
- Goal: P-05's example (`data/parameters/illustrative-scenario.json`): 10,000 now; 500/month, constant real; horizon 10 years.
- Market: r_g 7%; π = 2% (P-05).
- Fees: Harel's binding documents (`data/fees/harel@2026-11-07.json`): balance 0.7% and deposit 0% for 60 months (PF-13; Harel prints no period), then the caps of PF-02, 1.05% and 4%; no direct expenses in the record.
- Expected: _(founder)_: the real values after exit tax with every fee, with none and with each line removed in both its periods; F-61's deposit-fee cost, balance-fee cost, total and combined effect; the headline under the page's title.
  - Independent check, 2026-10-22 (steps in [workings.md](workings.md), section S56): Real values after exit tax: with every fee 82,303.22, with none 87,525.89, with no deposit fee 83,595.93, with no balance fee 86,205.37. F-61: the deposit fee costs 1,292.70, the balance fee 3,902.15, total 5,222.66 (the headline under the title, after exit tax), combined effect 27.81; the chart ends at 6,563.55 before exit tax, 1,340.89 above the headline. Fees paid with every fee: balance 5,069.96, deposit 1,393.86; tax at exit 5,486.79 on a real gain of 21,947.14; ceiling not reached. With each deposit at the previous month's index the no-fee value would be 87,430.38; the method uses the deposit month's (F-03, F-05; Q1). The tax basis is each deposit after its fee (C14, Q25).

---

## Part C: exit-year tax features

### S34 Exit at age 60 with low other income
Exercises F-42 (TXG-04, TXG-08, TXI-19, TXS-23), A-13, A-14.
- Profile: age 55 at start; other income in exit year 60,000.
- Goal: 300,000 now in an Israeli ETF as S14 (no monthly); horizon 5 years.
- Market: r_g 6%; π = 2.5%.
- Expected: _(founder)_: tax at the brackets on the real gain, capped at 25%, and the refund amount versus the 25% withheld.
  - Independent check, 2026-12-03 (steps in [workings.md](workings.md), section S34): Real gain 38,791.88, with the exit year's custody sales 39,010.55; tax at the brackets 4,237.96 (capped at 25% slice by slice, method F-42), 4,183.29 at the exit after the 54.67 those sales withheld; 25% withheld 9,752.64; refund 5,514.68; V_T after refund 361,760.16, real 319,743.27; fees: trade 1,998.44, spread 338.18, custody 10,024.88, fund (δ) 18,375.83; no G-20 and no G-23: their bounds, 702.46 and 1,036.40, are below P-01's 0.5% of what is left, 1,808.80, alone and together. Subject to Q2 (exit year = year 5, age 60 reached in it).

### S35 Exit at 60 holding an unlinked bond (fixed 15% unchanged)
Exercises F-42 fixed-rate branch (TXG-08 (c)).
- As S34 in the S08 bond.
- Expected: _(founder)_
  - Independent check, 2026-12-03 (steps in [workings.md](workings.md), section S35): Real V_T/I_T = 302,752.55; nominal V_T = 342,536.72; fees: trade 1,383.98, custody 6,358.59; tax during 8,872.82 (15% fixed on coupons, unchanged at 60); tax at exit 0 (gain 0.00); G-23 in its tax wording: the tax at the brackets on the other income of 60,000 leaves part of the 2¼ credit points (TXG-36 at TXG-05's value) unused, and what it leaves could take up to 3,666.54 off the run's tax, against θ × V of 1,712.68. Subject to D4, D12, Q2.

### S36 Surtax year
Exercises F-43 (TXG-09, TXG-10).
- Profile: salary 50,000/month (600,000/year).
- Goal: 2,000,000 now in an Israeli ETF as S14; horizon 3 years.
- Market: r_g 8%; π = 2%.
- Expected: _(founder)_: 3% on the slice above the exit year's threshold (2028: 721,560 grown by the 2027 rise, F-119) and 2% on the capital-source slice.
  - Independent check, 2026-12-03 (steps in [workings.md](workings.md), section S36): Real gain 306,044.93, with the exit year's custody sales 307,679.68; capital-gains tax 76,919.92, 76,511.23 at the exit after the 408.69 those sales withheld; surtax 3% 5,150.65 on 171,688.48 above 735,991.20; 2% capital-source surtax 0.00 (capital income below the threshold); V_T 2,294,828.16, real 2,162,467.83; fees: trade 13,132.98, spread 2,209.13, custody 39,652.42, fund (δ) 72,457.86.

### S37 Negative real gain
Exercises F-40 `max(0, real)`, G-07.
- Goal: 100,000 now in the S11 money-market fund; horizon 2 years.
- Market: BoI rate 1%; δ 0.18%; π = 3%.
- Expected: _(founder)_: tax 0, nominal gain positive, real gain negative, flag.
  - Independent check, 2026-10-22 (steps in [workings.md](workings.md), section S37): Real V_T/I_T = 95,808.94; nominal V_T = 101,643.70; nominal gain 1,643.70 (positive); real gain -4,446.30 (negative); tax 0; fees: fund 362.83; flag "real loss not carried, G-07".

### S38 Brokerage switch versus provident track switch
Exercises F-66 (TXS-21 vs TXK-04).
- Two runs, each 100,000 now, horizon 6 years, r_g 6%, π 2.5%: (a) brokerage, switch funds at month 36 (same fees as S14); (b) kupat gemel lehashkaa, track switch at month 36 (fees as S20).
- Expected: _(founder)_: cost of switching in each.
  - Independent check, 2026-12-03 (steps in [workings.md](workings.md), section S38): (a) Brokerage: real V_T without switch 106,138.70, with switch 105,368.26; cost of switching 770.43 real (tax paid at the switch 1,815.78). (b) Kupat gemel lehashkaa: cost of switching 0 (TXK-04); note the ceiling accepts only 83,641 of the 100,000 now (Q23); with 83,641 the real value (25% real) is 93,606.46 either way.

---

## Part D: capability outputs

### S41 Idle-cash preset
Exercises F-60 with the three labels (A-21 "average paid at this bank", A-26 "entered by you", A-20). Also the coverage line (F-83, G-28).
- Inputs: balance 80,000; must stay available 20,000; bank average one-month deposit 3.2%; own offer 3.6%; BoI 3.25%; daily fund δ 0.18%; makam 3.9%; current-account interest 0.5%.
- Expected: _(founder)_: monthly cost of leaving 60,000 where it is, per alternative.
  - Independent check, 2026-10-22 (steps in [workings.md](workings.md), section S41): Monthly cost of leaving 60,000 in the current account: one-month deposit, bank average 3.2% ("average paid at this bank last month") 112.84; one-month deposit, own offer 3.6% ("entered by you") 131.79; makam 3.9% (no commission given) 142.07; daily money-market fund (BoI 3.25%, δ 0.18%), one-year hold 129.13. BoI rate labelled as the source of the fund's return (proxy). Coverage line (F-83): considered 26; baseline 1; compared 3; not eligible 2; not evaluated 20; child savings (both routes) not eligible; savings plan, renewable money-market fund, government bond, brokerage account and the provident wrappers not evaluated (G-28); tier 2 not evaluated (G-24). Filled in: π 3% for the fund row.
  - Note, 2026-11-14 (method): the bank average is run as an effective annual rate (A-21, F-21, BANK-53), so its month is 1.032^(1/12) − 1 and the row costs 112.84, where 3.2%/12 a month gave 114.79. The other rows are unchanged. The revised row, like the whole of S41, waits for the founder's acceptance.

### S42 Fee materiality on the founder's hishtalmut
Exercises F-61, regulator reference (KH-23 averages), caps (KH-22).
- Holding: balance 120,000; own 300/month; employer 900/month; balance fee 0.74%; direct expenses 0.11%; horizon 10 years; r_g 6%; π 2.5%.
- Reduction tested: fee to 0.34%.
- Expected: _(founder)_: cost of each fee line, interaction remainder, value of the reduction.
  - Independent check, 2026-10-22 (steps in [workings.md](workings.md), section S42): Real V_T/I_T with fees 300,266.26; total fee drag 20,664.79; cost of balance fee 0.74% = 17,901.59; cost of direct expenses 0.11% = 2,587.05; interaction remainder 176.15; value of cutting the balance fee to 0.34% for the five years of PF-13, then back to 0.74% (D86) = 3,991.56 (all real NIS over 10 years; for all ten years it would be 9,530.01). Subject to Q20.
  - Note, 2026-10-24 (engine): the test in `packages/engine/test/golden/r3.test.ts` runs the scenario's balance and deposits through the run inputs (`existingBalance: 120_000`; `goal.monthly: 1_200`, of which `hishtalmut.employerMonthly: 900` is the employer's line, leaving the 300 own), so the deposits are inputs of the case and no rule figure is lifted for them; the ceilings and the reference come from the rule records and the thresholds from the P-03 record passed in.

### S43 Fee materiality on a brokerage plan
Exercises F-61 across trade, custody, spread, fund fees and FX.
- Holding as S17 but at a bank: buy/sell 0.3% min 25, custody 0.15%/quarter, FX 0.25% each way, fund 0.03%, half-spread 0.02%.
- Expected: _(founder)_: ranked fee costs over 5 years.
  - Independent check, 2026-12-03 (steps in [workings.md](workings.md), section S43): Ranked real fee costs over 5 years: custody 5,549.15; trade 3,063.09; fx 1,211.65; fund 206.09; spread 75.76; interaction remainder 114.27; total drag 10,220.01; real V_T with all fees 235,843.49. Subject to Q15.

### S44 Provider workbench, 1 trade vs 10 trades a month
Exercises F-63, A-28, D4 three levels, "not comparable" row, F-80 ties.
- Goal: 10,000 now; 2,000/month; horizon 5 years; Israeli ETF as S14.
- Providers: bank A (list 0.3% min 25; regulator average 0.21% band 100k–200k; custody 0.15%/q min 15); bank B (list 0.25% min 30; average 0.19%; custody 0.12%/q min 20); broker C (list 0.08% min 8; TASE average 0.07%; monthly fee 15 NIS; custody 0); broker D tariff missing.
- Two runs: 1 order per month; 10 orders per month of 200 each.
- Expected: _(founder)_: year-1 cost, horizon cost, deciding fee type, ties, the missing row.
  - Independent check, 2026-12-03 (steps in [workings.md](workings.md), section S44): Horizon cost = real V_T(no provider fees) − real V_T(provider), cheapest first. 1 order(s)/month — list level: C 1,473.77 (year 1: 317.98), B 3,985.34 (year 1: 610.64), A 4,217.59 (year 1: 597.13); deciding fee type between C and B: custody (gap 2,511.57 by type: trade commission +1,525.45, custody +1,841.04, monthly account fee -882.67); gap 1.86% → not a tie (θ = 0.5%); average level: C 1,074.99 (year 1: 232.79), B 2,383.51 (year 1: 259.11), A 2,897.26 (year 1: 303.55); deciding fee type between C and B: custody (gap 1,308.52 by type: trade commission +322.40, custody +1,862.37, monthly account fee -882.76); gap 0.97% → not a tie (θ = 0.5%) | 10 order(s)/month — list level: C 5,718.50 (year 1: 1,199.92), A 17,237.19 (year 1: 3,336.74), B 19,669.19 (year 1: 3,903.32); deciding fee type between C and A: trade commission (gap 11,518.69 by type: trade commission +10,070.79, custody +2,083.64, monthly account fee -882.67); gap 8.82% → not a tie (θ = 0.5%); average level: C 1,074.99 (year 1: 232.79), B 2,383.51 (year 1: 259.11), A 2,897.26 (year 1: 303.55); deciding fee type between C and B: custody (gap 1,308.52 by type: trade commission +322.40, custody +1,862.37, monthly account fee -882.76); gap 0.97% → not a tie (θ = 0.5%). Broker D: "not comparable, data missing". G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take each row's whole exit tax off it, against θ × V: 1 order(s)/month — C average 2,376.27 against 765.22, B average 2,366.80 against 757.82, A average 2,361.07 against 754.91, C list 2,369.78 against 762.97, B list 2,340.95 against 748.76, A list 2,340.63 against 747.45 | 10 order(s)/month — C average 2,376.27 against 765.22, B average 2,366.80 against 757.82, A average 2,361.07 against 754.91, C list 2,298.73 against 738.96, A list 2,120.95 against 673.79, B list 2,076.74 against 660.04; G-23 is raised on each of them but A list at 10 order(s)/month, B list at 10 order(s)/month, where G-20 takes the exit tax off first and leaves the points nothing to take off (a year's tax is lowered once, method §13). G-20, the commissions and the custody the banks' withholding counts none of, counted at the exit and at each year's custody sales grown to the exit, is raised where its bound reaches θ × V: 1 order(s)/month — B list 770.55, A list 756.62 | 10 order(s)/month — C list 1,362.18, A list 2,123.45, B list 2,078.70. Subject to Q16.
  - Note, 2026-10-24 (engine and site): the scenario's four providers are fixtures with one line per fee base at each level, so the engine ranks them. On the site's own snapshots two providers (One Zero, Psagot) carry more than one line for the same base at the same level and channel; the engine refuses to choose between them and throws `RecordInputError` by design (`providers/workbench.ts`), and the workbench page lists each of the two as not comparable with the reason "ambiguous lines" and the competing lines named, beside the "data missing" row this scenario tests. Resolved later on 2026-10-24: `buildTariff` prefers the standard (unbanded) line over a plan line unless a plan is asked for by `band`, and Psagot's bonds line now applies to bonds only (`tase_bonds`), so both providers rank; the engine still throws for a genuine ambiguity (method F-63).

### S45 Provider with "entered by you" fee
Exercises D4 entered level in F-63.
- As S44 bank A with an entered buy/sell fee of 0.1% min 10.
- Expected: _(founder)_
  - Independent check, 2026-12-03 (steps in [workings.md](workings.md), section S45): Bank A with entered 0.1% min 10: horizon real cost 3,057.73 (1 order/month), 8,276.17 (10 orders/month); year-1 liquidation-value cost 323.72 / 1,421.76; label "entered by you"; 1 order/month: G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 2,355.94 off the run's tax, against θ × V of 754.01; 10 orders/month: G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 2,268.06 off the run's tax, against θ × V of 724.49; G-20, the commissions counted, takes 1,862.94 off it first, so G-20 is raised and G-23 is not (a year's tax is lowered once, method §13). Subject to Q16.

### S46 Holdings review: parental kupot gemel
Exercises F-72 (PF-17, PF-18), hand-off to F-61.
- Holdings: two provident funds for annuity at different managers, balances 80,000 and 40,000, fees 0.9%/0% and 0.6%/0%; a child-savings plan; horizon 15 years.
- Expected: _(founder)_: consolidation answer with rule IDs, the fee figures, the child-savings default check flagged (CS OQ10).
  - Independent check, 2026-10-22 (steps in [workings.md](workings.md), section S46): Consolidation: allowed (annuity fund to annuity fund, PF-17); barred only if a loan, attachment or started annuity applies. Fee cost over 15 years (real): 0.9% on 80,000 = 16,723.25; 0.6% on 40,000 = 5,698.23; moving the 80,000 into the 0.6% fund is worth 5,326.80. Child-savings default check blocked (CS OQ10). Filled in: r_g 6%, π 2.5%.

### S47 Illustrative timeline for guide pages
Exercises F-67 with P-05.
- P-05 test values: 10,000 now; 500/month; 10 years; r_g 5%; π 2%; each tier-1 wrapper with its list fees from S01, S11, S14, S20, S23, S27.
- Expected: _(founder)_: the series per wrapper.
  - Independent check, 2026-12-03 (steps in [workings.md](workings.md), section S47): Real value at year 10 after exit tax: deposit 74,245.96, daily MMF 73,339.31, ETF 70,048.42, kupat gemel lehashkaa 76,594.44; pension gross 83,402.21 (exit blocked); yearly series in workings.md. Study fund not shown (product D15). Filled in: pension terms from the 300 NIS pension example.

### S50 Tie
Exercises F-80 tie with P-01.
- Two brokerage providers whose horizon costs differ by less than the founder's θ.
- Expected: _(founder)_: declared tie.
  - Independent check, 2026-12-03 (steps in [workings.md](workings.md), section S50): Bank A2 132,199.09 vs bank A 132,126.64 (real, after fees and tax): gap 0.05% → tie (θ = 0.5%) → declared tie; bank A2: G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 2,340.80 off the run's tax, against θ × V of 747.86; bank A: G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 2,340.63 off the run's tax, against θ × V of 747.45. Filled in: both providers constructed from the broker-comparison example.

---

## Part E: follow-ups (2026-10-26)

Added 2026-10-26 with the follow-ups brief (`8dd1f013:research/specs/2026-10-26-followups/brief.md`): the falling index (TXS-02, TXF-03), the relief from 60 on a kupat gemel lehashkaa lump sum (TXK-06), the child-savings fee after 21 at the legal cap (CS-18), and money-market custody at a non-bank member (F-14). The independent check computes them in `expected_calc.py` like the rest.

### S51 Kupat gemel lehashkaa, lump sum at 60 with low other income
Exercises F-44 with F-42 (TXK-06, TXG-04, TXG-07; the withholding and its settlement, TXK-26), A-13, A-14.
- Profile: age 55 at start; other income in the exit year 60,000.
- Goal: 80,000 now (within the yearly ceiling); no monthly; horizon 5 years.
- Market: r_g 6%; π = 2.5%. Fees as S20: balance 0.8%, direct expenses 0.1%, no deposit fee.
- Expected: _(founder)_: tax at the brackets on the real gain, each slice capped at 25%, against the full 25%.
  - Independent check, 2026-12-03 (steps in [workings.md](workings.md), section S51): Gross balance 102,345.49; real gain 11,832.84; tax at the brackets 1,183.28 (method F-44 with F-42); at the full 25% it would be 2,958.21, so the relief is 1,774.93; V_T 101,162.21, real 89,412.65; fees: balance 3,638.76, direct expenses 454.85; flag TXK-26 (the manager withholds 20%; the final tax is settled in the return); G-23 in its tax wording: the tax at the brackets on the other income of 60,000 leaves part of the 2¼ credit points (TXG-36 at TXG-05's value) unused, and what it leaves could take up to 1,036.40 off the run's tax, against θ × V of 505.81.

### S52 TASE foreign fund when the shekel strengthens
Exercises F-09 and F-40 with a falling index (TXS-02, TXF-04: a TASE foreign fund takes the exchange rate under TXF-04, not TXF-03), G-07.
- As S16 with f = −3% for the whole horizon; (a) r_g 6%, (b) r_g −1% (a nominal loss smaller than the currency's fall).
- Expected: _(founder)_: (a) the real gain no larger than the nominal gain; (b) no tax and no allowable loss.
  - Independent check, 2026-12-03 (steps in [workings.md](workings.md), section S52): (a) r_g 6%: nominal gain 30,773.46; real gain 30,773.46 (the inflationary amount is 0, not negative; without the rule it would be 44,427.07); tax at exit 7,693.37; V_T 119,349.56, real 105,487.62; G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 7,113.91 off the run's tax, against θ × V of 596.75. (b) r_g −1%: real gain 0.00 (the nominal loss is smaller than the fall, so none of it is allowable; without the rule 7,554.80); tax at exit 0.00; V_T 90,367.21, real 79,871.45; no loss is left, so no G-07.

### S53 Israeli ETF and kupat gemel lehashkaa under CPI deflation
Exercises F-09 and F-40 (TXS-02), F-44 (TXK-05, TXK-07) with π < 0.
- (a) As S14 with π = −1%. (b) As S20 with π = −1%.
- Expected: _(founder)_: in both, the taxable gain equals the nominal gain; (b) labelled a reading.
  - Independent check, 2026-12-03 (steps in [workings.md](workings.md), section S53): (a) ETF: nominal gain 19,695.80; real gain 19,695.80 (inflationary amount 0); tax at exit 4,923.95; V_T 147,386.17, real 154,981.82; G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 5,020.33 off the run's tax, against θ × V of 736.93. (b) Kupat gemel lehashkaa: real gain 21,663.90, equal to the nominal gain; tax at exit 5,415.98; V_T 153,233.70, real 161,130.71; label "reading" on TXK-07; G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05's value) it leaves unused could take up to 5,415.98 off the run's tax, against θ × V of 766.17. The run reads a year after 2027 at a falling CPI, and what a fall does to the s.120ב amounts is open (TXG OQ17, method F-119) between three readings (lowered, held, carried); the income in the scenario never reaches the amounts under any of them, so every reading gives these figures and the run carries the flag TXG-OQ17; the deposits to the kupat gemel lehashkaa never reach its yearly ceiling, whose fall is open too (KGL OQ15, proposed), so (b) carries KGL-OQ15 as well.

### S54 Child savings, provident route, withdrawn at 25
Exercises F-54 after 21 (CS-18, CS-30), F-50.
- As S31 (boy) with the withdrawal at 25 (month 300); (a) the fee after 21 at the legal cap, labelled "עד"; (b) a rate the person enters, 0.23%.
- Expected: _(founder)_: fees after 21, tax if withdrawn and the net value in each case.
  - Independent check, 2026-10-22 (steps in [workings.md](workings.md), section S54): (a) At the legal cap (1.05% of the balance after 21, labelled "עד"): balance at 25 76,717.55; fees after 21 2,941.45; tax if withdrawn 8,534.69 (25% of the real gain 34,138.78); net 68,182.86, real 41,559.56; flag "fee after 21 at the cap". (b) With an entered 0.23%: balance 79,277.00; fees after 21 655.12; tax 9,174.56; net 70,102.44, real 42,729.60.

### S55 Daily money-market fund at a non-bank member
Exercises F-14 at a non-bank member (BRK-17, MF-26), F-23, F-09.
- As S11 at a TASE member that is not a bank, whose tariff charges custody of 0.1% a quarter with no minimum on money-market units.
- Expected: _(founder)_: the custody paid and its effect on the value.
  - Independent check, 2026-12-03 (steps in [workings.md](workings.md), section S55): Real V_T/I_T = 73,596.27; nominal V_T = 78,078.28; fees: fund (δ) 231.41, trade 0, custody 525.11; tax at exit 36.40 (25% of real gain 145.61).


### S57 Unlinked government bond above the surtax threshold
Exercises F-43 during the run (TXG-09, TXG-10, TXG-11): the surtax on a year's coupons, paid out of the account at the year's close, and G-21. Added 2026-12-03, proposed by Claude; the Expected line waits for the founder.
- As S08 (100,000 now, 3 years, coupon 3.75% a year, π = 3%, the bank's tariff), with other income of 1,000,000 a year.
- Expected: _(proposed, not yet the founder's)_: the surtax is 3% of each year's coupons and leaves the account at each year's close, so the run leaves less than S08, in nominal terms by that surtax plus the coupons after tax the units it took would have paid, less the custody and commissions those units would have paid, and less in today's money too; the run carries G-21 from the first year's close.
  - Independent check, 2026-12-03 (steps in [workings.md](workings.md), section S57): Real V_T/I_T = 98,578.95; nominal V_T = 107,719.88; fees: trade 469.01, custody 1,233.94; tax during 2,068.43 (15% of coupons, and the surtax 344.74, 3% of them, paid out of the account at each year's close); tax at exit 0.00; nominal V_T 353.78 less than S08 (the surtax 344.74, plus the coupons after tax the units it took would have paid, 10.87, less the custody and commissions those units would have paid, 1.83, each from the figures as printed), real 323.76 less; flags "settled through the return", G-21, from month 12.

---

## Coverage matrix

| Formula | Scenarios |
|---|---|
| F-01 to F-09 | all |
| F-10 | S11, S13, S14, S15, S16, S17 |
| F-11 | S20, S27, S56 |
| F-12 | S06, S07, S08, S14, S15, S16, S17, S33, S44 |
| F-13 | S14, S16, S17, S43 |
| F-14 | S08, S14, S33, S44, S55 |
| F-15 | S20, S22, S23, S27, S33, S42, S56 |
| F-16 | S22, S56 |
| F-17 | S17, S44 |
| F-20 | S13, S16, S17, S18, S19 |
| F-21 | S01, S02, S03, S04, S32 |
| F-22 | S32 |
| F-23 | S11, S12, S41, S55 |
| F-24 | S06, S07, S41 |
| F-25 | S08, S09, S10, S35 |
| F-26 | S05, S41 |
| F-27 | S20, S23, S27, S33, S56 |
| F-28 | all (zero), flag in S20 |
| F-30 to F-32 | S26, S27, S28, S29 |
| F-33 | S20, S23 |
| F-40 | S14 to S19, S34, S36, S37, S52, S53 |
| F-41 | S01 to S05 |
| F-42 | S34, S35, S51 |
| F-43 | S36 |
| F-44 | S11, S20, S37, S51, S53, S56 |
| F-45 | guide text only (blocked) |
| F-46 | S23, S25, S26, S33 |
| F-47 | S24 |
| F-48, F-49 | S27, S30 (blocked, listed) |
| F-50 | S31, S32, S54 |
| F-51 | S33 |
| F-52 | S23, S25, S27 |
| F-53 | S27, S30 |
| F-54 | S31, S54 |
| F-60 | S41 |
| F-61 | S42, S43; on a discount that ends, S56 |
| F-62 | none: not built |
| F-63 | S44, S45 |
| F-64 | needs CMA field confirmation first (product.md dependency 4) |
| F-65 | S16, S17, S19 |
| F-66 | S38 |
| F-67 | S47 |
| F-70 | none: not built |
| F-72 | S46 |
| F-71 | none: not built |
| F-80 | S44, S50 (ties) |
| F-81 | none: not built |
| F-82 | none: not built |
| F-83 | S44 (the coverage line of the providers workbench); the candidate sets are not built |
| Eligibility and ceilings (section 8) | S21, S24 |
| Gaps G-01 to G-30 | flags appear in S06, S10, S16, S19, S20, S24, S25, S27, S31, S32, S37, S46; G-23 in S03, S06, S07, S08, S09, S10, S14, S15, S16, S17, S18, S19, S20, S21, S22, S27, S30, S35, S44, S45, S50, S51, S52, S53; G-24 and G-28 in S41's coverage line |

Formulas with no scenario: F-62, F-70, F-71, F-81, F-82 and F-83's wrapper and fund-variant candidate sets, none of which is built. Formulas that cannot produce a number (F-45, F-48, F-49, F-50) are covered by scenarios that check the blocked output.
