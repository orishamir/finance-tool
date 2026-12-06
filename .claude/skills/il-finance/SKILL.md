---
name: il-finance
description: Sourced rule base for Israeli saving and investing - tax rules, ceilings, fee caps, product terms, transfer rules, regulators and protection - each rule with its source link, checked date and strength. Use it whenever work in this project needs an Israeli financial or tax fact rather than recalling one, for example capital-gains or interest tax rates, section 45A/47 pension credits, keren hishtalmut or kupat gemel lehashkaa ceilings and exemptions, money-market fund or ETF taxation, management-fee caps, child savings, IRA, makam and government bonds, bank deposit types, switching providers, or decoding a bank or fund product name. Also use it when writing data files, docs/method.md, test cases, guide pages or reviewing the calculation engine. Not for UI, RTL or Hebrew copy, code structure, or finance outside Israel.
argument-hint: <question or rule id, e.g. "hishtalmut ceiling" or "TXS-12">
---

# il-finance

The project's rule base (`docs/product.md` 3.8). 1351 rules in 31 topic files under `references/` (counted on 2026-12-06 as the `### <PREFIX>-<NN>` rule headings in every file but `README.md` and `coverage.md`; 855 at the first count; 60 records split off in the 2026-10-25 scope pass, below), researched 2026-10-22 from official sources first (four TA-125 index rules, seven CMA fee-field rules, CAT-35 to CAT-41, and six index rules from the providers' own documents, ETF-37 to ETF-42, added 2026-10-23; 14 rules from the release-3 research pass of 2026-10-23: the uniform statement format PF-33 to PF-38, the CMA fee averages PF-39, the bank annual report BANK-32, transfer seniority SW-39 and SW-40, child-savings defaults and statement CS-26 and CS-27, TASE and ISA terms BRK-37 and MF-55; 8 rules from the release-5 tier-2 graduation pass of 2026-10-24: the savings-policy fee cap and statement INS-25 and INS-26, the Amendment 190 payslip instruction TXA-27, insurer tax statements TXA-28, VAT on portfolio fees TX2-17, partial linkage and structured deposits TX2-18, the olim FX-deposit orders TX2-19, REIT withholding practice TX2-20). Nine rules from the release-4 research pass of 2026-10-24 in the founder's Chrome: the Maya list counts and TASE's republishing terms CAT-42 and CAT-43, the foreign-funds list ETF-32, One Zero's tariff and TASE's data services BRK-38 and BRK-39, and the official switching sources SW-41 to SW-44 (the transfer circular on gov.il, the clearing-house channel and price cap, directive 448 version 4). One published-record entry of 2026-10-24: MKT-01, the S&P 500's lowest and highest annual total return over 1-, 5-, 10- and 20-year windows, 1950–2025, quoted from one J.P. Morgan Asset Management slide under D22 (a past record, never a forecast; in `etfs-and-index-funds.md`). The 2026-10-25 scope pass (D30; `8dd1f013:research/knowledge/2026-10-25-scope/`, applied in `applied.md` there) gave about 180 records a `- Scope:` line (general, institution or unsettled), re-sourced company-backed general rules to the law, regulator or exchange text, and split every record that joined a general rule with a company's term: the general part kept its id, the company part took the next free id (KH-27 to KH-32, KGL-25 to KGL-30, PF-40, SW-45 to SW-55, PEN-37 to PEN-44, CS-28 to CS-30, IRA-29, BANK-33, BANK-34, BRK-46 to BRK-50, MF-56, ETF-55 to ETF-66, TXS-25, TX2-21, TXK-26, TXA-29). Six records of 2026-11-07 hold the policy of every name in the CMA's list of investment tracks but its religious-law tracks, which the site leaves out (D113), CAT-47 to CAT-52 (CAT-22 points to each). Three records of 2026-11-15: the Bank of Israel average deposit rate as an effective rate, BANK-53, and the guaranteed-yield provident funds outside the tracks circular, CAT-53 and CAT-54. One record of 2026-11-14: the nine guaranteed-yield tracks, each closed to new members by its company's own text, CAT-55. Fourteen records of 2026-11-15: how bonds behave, BND-01 to BND-14, the mechanics and risks from Israeli official texts and, where those are silent, foreign regulators' investor pages. One record of 2026-11-15: two of Kesem's bond ETFs whose fund agreements set no end, MF-72. Five records of 2026-11-15 from official texts: the CMA's rules for a general pension fund and its actuarial balancing, PEN-64 and PEN-65; a provident fund for annuity's insurance, only through a group policy its manager may buy, PEN-66; who is a bank "לקוח" for the fee caps, BANK-54; and the Galil CPI-linked government bond, GOV-25. One record of 2026-11-15: the two routes by which an employer may give the s.45A credit through payroll, TXP-34. Five records of 2026-11-26: how TASE quotes a fund's unit (in agorot, ETF-92), and where a foreign fund lists: a US ETF on a US exchange (SEC rule 6c-11, ETF-93; s.7(d), ETF-94), an Irish UCITS ETF on any regulated market or trading facility, the law fixing no place (ETF-95), iShares' and Vanguard's Irish funds primarily on European exchanges by their own prospectuses (ETF-96). Three records of 2026-11-27: US law does not forbid a US fund to keep its income, paying out 90% being the condition for its own tax regime (26 USC 852, TXF-50), what VOO and IVV say of their payouts (TXF-51), and Roundhill's XDIV, a US S&P 500 ETF that seeks to pay nothing out (TXF-52). Two records of 2026-11-30 from the track guide's finance review: a pension fund member's fee from the balance is one monthly rate on the whole balance, not a rate per track, with a track move able to end a discount (PEN-73), and when money in a personal severance fund may move between investment tracks under reg. 33ב, with the employer's approval unless he has no right to it (PEN-74). One record of 2026-12-01: the Bank of Israel rate, who sets it under the Bank of Israel Law and what the Bank says it is the basis of, BND-16. Five records of 2026-12-02 for the makam guide: the Bank of Israel as the government's banker under the Bank of Israel Law (s.4(4), s.48), GOV-33; makam as the Bank's monetary tool for injecting or absorbing liquidity, GOV-34; how much it sells, GOV-35; what becomes of the money paid for makam, GOV-36; and makam beside the banks' monetary deposits, GOV-37. CLAUDE.md forbids stating a financial or tax rule from memory, so look the rule up here instead.

## How to use it

1. Find the topic in the index below. Read only the files you need; they are long.
2. Find the rule by its ID (for example `TXS-12`). Each rule has the rule itself, conditions, figures with tax year, source link, checked date, strength, dimensions, and how likely it is to change.
3. When you use a rule, cite its ID, link and checked date.
4. If the rule you need sits under a file's **Open questions**, or is not in any file, say the rule is missing and stop. Do not guess or approximate. `references/coverage.md` lists the known gaps and contradictions. An answered question is deleted once its answer is in a rule (founder, 2026-11-08); its number is never reused, so a new question takes a number above any the file has used (git history has the old ones).
5. Respect strength (D10):
   - `primary`: computes.
   - `secondary`: computes, labelled "secondary source".
   - `open`: does not compute.
   - `institution` (a provider's own bylaw, prospectus or tariff): computes, labelled "institution source", and never closes a tax question for graduation (D23, 2026-10-24; coverage.md F1).
   - `research` (a published study of how the world behaves, `docs/data-schema.md` §1): labelled "מחקר", with the level of its evidence; a past record, never a forecast, so it enters no ranking, projection or sensitivity run (D9).
6. Respect scope (D30, `references/README.md` "The Scope line"): a product context (a guide page, the questions page, "שווה לדעת", a product's rules, the comparison) uses only `general` rules. An `institution` rule is that company's term: show it only on that company's page or in a sentence that names the company. An `unsettled` rule rests only on company documents: show it only as those companies'. A record with no Scope line was not reviewed in the scope pass.
7. Figures change: check each rule's tax year and "Likely to change" line. Annotations marked "browser pass" record later updates.

## Index

| File | Covers |
|---|---|
| **Tax** | |
| `tax-general.md` (TXG) | Brackets, surtax, filing duty, withholding vs self-reporting, NII and health on passive income, age-60 rates |
| `tax-interest-deposits-bonds.md` (TXI) | Interest on deposits, savings plans, current accounts; makam and government bonds |
| `tax-securities-israeli.md` (TXS) | Capital gains, dividends, losses; Israeli funds incl. money-market funds and each fund's tax status |
| `tax-securities-foreign.md` (TXF) | Foreign securities and foreign-domiciled funds, withholding, credit, US estate tax |
| `tax-pension-gemel-lekitzba.md` (TXP) | 45A/47, employer deposits, annuity exemption, form 161 and 161ד |
| `tax-hishtalmut.md` (TXH) | Study fund tax |
| `tax-gemel-lehashkaa-ira-child.md` (TXK) | Investment provident fund (incl. the age-60 question), IRA, child savings |
| `tax-insurance-and-amendment-190.md` (TXA) | Savings policies, executive insurance, Amendment 190 |
| `tax-tier2-other.md` (TX2) | FX and structured deposits, corporate bonds, REITs, gold funds, managed portfolios |
| **Products and wrappers** | |
| `bank-current-account-deposits.md` (BANK) | Current account, deposit types, savings plans, directives 447/447A, deposit abbreviations |
| `mutual-funds-and-money-market-funds.md` (MF) | Israeli mutual and money-market funds, fees, exposure codes |
| `etfs-and-index-funds.md` (ETF, MKT) | Israeli ETFs, foreign funds on TASE, foreign-domiciled ETFs; the index definitions; published and research records on how markets behaved (MKT-01 to MKT-27) |
| `brokerage-account.md` (BRK) | Brokers, fee types, client-asset protection, TASE members and average fees |
| `government-bonds-and-makam.md` (GOV) | Makam and government bond series |
| `bond-behaviour.md` (BND) | How bonds behave: price against rates, yield to maturity, duration, the yield curve, the risks apart, nominal against real, ladders, bond funds, the investment horizon |
| `kupat-gemel-lehashkaa.md` (KGL) | Investment provident fund, ceiling |
| `keren-hishtalmut.md` (KH) | Study fund |
| `pension-and-gemel-lekitzba.md` (PEN) | Pension funds, mandatory pension, default funds, provident fund for annuity |
| `child-savings.md` (CS) | Chisachon lekol yeled |
| `ira-self-directed.md` (IRA) | Self-directed provident and study funds |
| **Cross-cutting** | |
| `provident-family-common.md` (PF) | Fee caps, transfers, statements, clearing house, lost accounts |
| `regulators-and-protection.md` (REG) | Regulators, registers, what is protected if an institution fails |
| `tracks-catalogue-and-decoder.md` (CAT) | CMA fund catalogue, track names and what each standard name may hold (the CMA list of tracks), Maya fund list, the Meitav case |
| `bank-product-names.md` (BPN) | Per-bank deposit and savings-plan names |
| `switching-and-transfers.md` (SW) | Switching playbook per wrapper |
| **Tier 2** | |
| `savings-policies-and-executive-insurance.md` (INS), `corporate-bonds.md` (CORP), `managed-and-robo-portfolios.md` (MGD), `fx-and-structured-deposits.md` (FXD), `reits-and-gold-funds.md` (RG), `single-shares.md` (SHR) | Tier-2 instruments, each with a graduation status |
| **About the base** | |
| `README.md` | Conventions, file template, dimension vocabulary |
| `coverage.md` | What product.md still lacks, founder decisions F1-F8, contradictions, corrections |

## Keeping it current

This folder is the only copy (the 2026-10-22 research snapshot it came from was deleted from `research/knowledge/` on 2026-10-28; git history has it). Only the file's owner (the tax-specialist for the `tax-*` files, the domain-specialist for the rest) or the lead edits it; everyone else reports (`references/README.md`, "Who edits these files"). When adding or changing a rule, follow `references/README.md`: a link and checked date on every rule, strength, tax year on every figure, and anything unsourced goes under Open questions.
