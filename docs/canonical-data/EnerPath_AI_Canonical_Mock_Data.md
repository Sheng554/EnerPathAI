# EnerPath AI — Canonical Mock Data, Calculation Baseline & Expected Results

**Version:** ENERPATH-FIXTURE-1.0.0 | **Frozen on:** 5 December 2026 (MYT) | **Purpose:** shared frontend prototype fixtures for all five members.

> **Single source of truth.** All five work packages import the same immutable fixtures. Do not invent a company name, rate, rooftop capacity, policy status, ROI, chart values or regional counts independently. Every calculation and status in this file is a demo result, not an investment recommendation, engineering approval, actual corporate record, regulatory approval or bank offer. Public place/company facts are separated from synthetic business inputs. English technical specification; use alongside each independent member requirement.

This file extends the original `EnerPath_AI_Frontend_Requirements.md` §§8–12 and the five independent requirements. It preserves the original 200 kWp / 1,350 yield / 85% self-use / RM0.45 avoidable rate smoke test. It supersedes old illustrative 25-year export-credit assumptions, arbitrary dashboard numbers and earlier unaligned monthly monitoring values only for the canonical demo. Do not change original FR IDs. Original user-supplied solar screenshots, Time Solar and GetSolar are references, not industrial tariff evidence.

## 1. What every member imports (no waiting for other members)

| Work package | Inputs from shared JSON | Output to demonstrate independently |
|---|---|---|
| M1 Foundation/GIS/OCR | publicReferences, sites, siteContext, projects, bills, ocr, geometry, geometryFuture, sources | Selected site, extraction confirmation, evidence review, assessment data |
| M2 Decision/Policy/Finance | assumptions, energyA*, policyVersions, ruleChecks, financialResults, scenarioResults, top3, otherCandidates | Deterministic candidate results, rule outcomes, policy checks, comparison and recomputation |
| M3 Hi3D Energy Studio | sites, geometry, geometryFuture, scenarioInputs, scenarioResults, financialResults, monthlyByScenario, futureDemandCases, shadingCases | 3D layouts, timeline, policy/finance/roadmap panels, interactive changes |
| M4 Adoption/Monitoring | scenarioSnapshots, financeApplication, landlordProposal, quotes, roadmap, monitoring, expansionCases, expansionReview, reportTemplates | Simulated loan/RFQ/landlord workflow, diagnosis, refinement, human review |
| M5 Privacy/IRDA | regionalAggregates, interventionCases, consent, regionalConsentRevocation, publicReferences | Aggregate-only dashboard and intervention lab; engine-only cohort accessible only inside mock service |

**Implementation:** put the companion JSON at `src/fixtures/enerpath.v1.json`; for each member use the same file and version before developing. Treat `financialResults[].id` = `scenarioResults[].scenarioId` = `scenarioInputs[].scenarioId`. Top3 stores IDs, not separate numeric values. All panels read the same result object, and all reports export its saved snapshot. The JSON contains detailed year 1–25 results, full monthly data, and scenarios; the Markdown contains the shared inputs, all main results, and deterministic algorithms; Appendix A adds compact full-horizon cashflow tables. Never copy the 1.2 MWp or RM1.52M numbers from the earlier image mockup. Those were decorative and conflict with the canonical 200 kWp scenario.

- `projectId` is a workflow ID; `siteId` is a physical/schematic location ID; `scenarioId` is a model ID. `PROJ-C` is a *simulated future history of A*, not a second real factory.
- Common date format ISO-8601, timezone Asia/Kuala_Lumpur; currency MYR; energy kWh, demand kWac, nameplate kWp DC. Coordinates always `[longitude, latitude]`. Use `null` for unavailable, not zero. Monetary UI round to 2 decimals, charts may abbreviate; never round input before computation. Accept ±0.01 RM or ±0.01 kWh for arithmetic tests and ±0.01 percentage points for percentages. IDs and expected state exact.
- Import `financialResults` for initial fixture output; implement local pure calculation functions for edited inputs. If an arbitrary edit has not been implemented, disable Evaluate or show unsupported; never present stale fixture results as newly calculated. M1 integration only has to connect the same typed adapters later.
- Data origin `PUBLIC_SOURCE`, `DOCUMENT`, `USER`, `MODEL`, `DEMO`; quality `VERIFIED`, `ESTIMATED`, `ASSUMED`, `MISSING`. VERIFIED applies to the public fact checked, not synthetic bills. All dashboard outputs carry a persistent Demo label. Real GIS can be used only as context, never pretend synthetic polygons are actual parcels.

## 2. Real geography & company reference (verified vs simulated)

IRDA lists i-Park Indahpura in its industrial parks page; developer AME independently identifies it as in Iskandar Malaysia, Indahpura, Kulai. IRDA's area page includes Kulai Municipal Council. This gives the primary demo a defensible IRDA location. Do not confuse IRDA's historical flagship nomenclature with the current JS-SEZ flagship nomenclature. The primary park is verified as in Iskandar Malaysia; precise current JS-SEZ flagship boundary is not independently verified. Eco Business Park 9 is publicly described by its developer as within the Kulai–Sedenak Flagship F, IBTEC. IRDA also lists Sedenak Industrial Park as a strategic project: https://irda.com.my/strategic-projects-programmes/. No exact cadastral polygon, developer-authorised masterplan, or point-in-polygon against official IRDA boundaries was obtained.

| Field | Project A: existing | Project B: future |
| --- | --- | --- |
| Map label | i-Park@Indahpura, Bandar Indahpura, Kulai, Johor | Eco Business Park 9 / IBTEC, Sedenak, Johor |
| Map anchor (lat, lon) | 1.63656, 103.60736 (OSM-derived park centre) | 1.675083, 103.444806 (community-reported project marker) |
| MapLibre coordinates | [103.60736, 1.63656] | [103.444806, 1.675083] |
| Coordinate status | ESTIMATED; park centre, not factory | ESTIMATED; not official cadastral coordinate |
| Authority context | IRDA / Kulai area; local jurisdiction verify at plot level | IRDA regional planning context; Kulai–Sedenak; exact PBT/plot verify |
| Actual business reference | Beyonics — public precision engineering/manufacturing site | EcoWorld — public developer, not a partner |
| Public location | 93, 95, 96, 97 & 98 Jalan iPark 1/10, Kawasan Perindustrian iPark, 81000 Bandar Indahpura, Kulai | Sedenak, Kulai–Sedenak, Johor |
| DEMO operating entity | Kulai Precision Components (fictional SME) | Future precision components tenant (fictional) |
| Site polygon | Synthetic 64 × 50 m building; not actual property | Synthetic 120 × 100 m plot; not actual EBP9 plan |
| Public sources | S-IRDA / S-AME / S-BEY / S-MAP-A | S-EBP9 / S-MAP-B |

**Company naming rule:** show real Beyonics only in a clearly labelled “Public industry reference” card; do not label simulated RM50,000 bill, ownership, financial condition, ESG requirement or loan as Beyonics data. Do not claim Beyonics is an SME or a participant. It is a real manufacturing reference; the actual demo tenant is fictional. Use a public park address and generic schematic plant in Hi3D. For future development, use a fictional plot ID `PLOT-B-DEMO-01`, no existing TNB account or bill, and a schematic masterplan. No consent/endorsement/partnership from IRDA, EcoWorld or Beyonics is asserted.

Map launch: center `[103.53, 1.65]`, zoom 11; park A zoom 15–16; park B zoom 14–15; no surveyed building coordinates. Offline fallback: a two-marker schematic map. OSM attribution when using OSM data/tiles. For legal boundaries or zoning mark `MISSING` until authorised data is obtained. Source URLs in §13.

## 3. Shared project profiles & OCR data

| Attribute | A Existing | B Future | C Monitoring |
| --- | --- | --- | --- |
| Project/site | PROJ-A / SITE-A | PROJ-B / SITE-B | PROJ-C / SITE-C |
| Annual demand | 1,200,000 kWh | 1,800,000 kWh base; 1.2–2.4 GWh range | A baseline; growth to 1,500,000 kWh |
| MD | 300 kW average of 12 monthly records | 450 kW assumed (not declared/approved) | 300 kW original; growth re-assessment required |
| Roof | 1,800 m² usable, 3,200 m² footprint | 3,000 m² usable, 4,800 m² footprint | Same as A |
| Ownership | OWNED (demo default); toggle RENTED | UNKNOWN | OWNED demo |
| Consent | GRANTED in owned scenario only; no proof | UNKNOWN | Simulated original installation |
| Cash / reserve / investment budget | 220,000 / 100,000 / 120,000 MYR | 350,000 / 150,000 / 200,000 MYR | New expansion budget unknown; require review |
| Target | 40% renewable electricity | 40% target | 40% original |
| Installation | Baseline 0; proposed 200 kWp | No building/energy equipment yet; 300 kWp proposed | Simulated 200 kWp installed 2027-01-01 |
| Timeline | Assessment 2026-12-05; year 1 2027 | Planning 2026; simulated year 1 2029 | Simulated future observations 2027–2028 |

### 3.1 Original bill (mock OCR)

Use a clearly watermarked “SYNTHETIC DEMO BILL — NOT ISSUED BY TNB” file or mock document viewer; no actual account number, actual bill image, logo impersonation or payment reference. The TNB tariff label is illustrative non-domestic medium voltage general. RM0.45/kWh and RM5,000 other monthly charges are an intentionally frozen simplified model, NOT the official RP4 energy or MD tariff. This keeps original requirement smoke-test totals and avoids falsely deriving real industrial savings. Production must use validated tariff line items, AFA, taxes and levies, MD, capacity/network and billing-period data. No MD savings included. Data supplied below are synthetic; real bill not available.

| Bill ID | Billing period | Grid import kWh | MD kW | Energy RM (model) | Other charges RM | Current RM |
| --- | --- | --- | --- | --- | --- | --- |
| BILL-A-01 | 2025-12 | 100,000 | 290 | 45,000 | 5,000 | 50,000 |
| BILL-A-02 | 2026-01 | 100,000 | 295 | 45,000 | 5,000 | 50,000 |
| BILL-A-03 | 2026-02 | 100,000 | 300 | 45,000 | 5,000 | 50,000 |
| BILL-A-04 | 2026-03 | 100,000 | 305 | 45,000 | 5,000 | 50,000 |
| BILL-A-05 | 2026-04 | 100,000 | 310 | 45,000 | 5,000 | 50,000 |
| BILL-A-06 | 2026-05 | 100,000 | 300 | 45,000 | 5,000 | 50,000 |
| BILL-A-07 | 2026-06 | 100,000 | 295 | 45,000 | 5,000 | 50,000 |
| BILL-A-08 | 2026-07 | 100,000 | 305 | 45,000 | 5,000 | 50,000 |
| BILL-A-09 | 2026-08 | 100,000 | 300 | 45,000 | 5,000 | 50,000 |
| BILL-A-10 | 2026-09 | 100,000 | 290 | 45,000 | 5,000 | 50,000 |
| BILL-A-11 | 2026-10 | 100,000 | 300 | 45,000 | 5,000 | 50,000 |
| BILL-A-12 | 2026-11 | 100,000 | 310 | 45,000 | 5,000 | 50,000 |

Annual imports 1,200,000 kWh; total bill RM600,000; average MD 300 kW; November 2026 example RM50,000 and MD 310 kW. OCR review uses BILL-A-12, not the 300 kW 12-month average as the monthly maximum. OCR confidence null (no OCR inference). User can correct extracted data before evaluation. `Quick Scan` uses assumptions; `Existing` loads these bills; `Future` must not require a bill. Separate actual monitoring records are simulated future records.
### 3.2 Data enrichment & missing evidence

| Field | Status | Source / next action |
|---|---|---|
| IRDA park name / address | VERIFIED public context | IRDA/AME developer; company address verified separately |
| Site coordinate | ESTIMATED | Park-centre/map report; not exact roof |
| Building/roof area and height | ASSUMED | Schematic geometry, not satellite extraction |
| Monthly bill, cash, budget, target | ASSUMED | Demo bills and editable scenario |
| TNB account and multi-tenant status | ASSUMED | Confirm account, owner, tenancy and current contracts |
| PVOUT / weather data | ASSUMED | PVGIS location call unsuccessful; no live readings |
| Engineering/land-use/flood approval | MISSING | Professional review and authorised GIS |
| Bank offer and investor quote | MISSING | Indicative synthetic terms only |
| Tax/ESG certificate | MISSING | No claimed entitlement or verified certificate |

Adaptive question order: existing vs future → account/direct account and existing solar arrangement → ownership and permission → available cash/reserve → implementation date → operating pattern / missing interval data → project target → technical study / quote. If sector is palm oil, ask waste tonnage/wastewater; do not invent them for manufacturing case.

## 4. Energy model (deterministic algorithm, not LLM-generated numbers)

Solar specific yield = 1,350 kWh/kWp/year, assumed for demo, not extracted Kulai PVGIS/Atlas. `1350 / 365 = 3.69863 kWh/kWp/day` is equivalent daily unit production, not raw PSH. To match Basic PSH method, use illustrative 4.5 h/day × PR `1350/(365×4.5)` = 0.8219178; then ×365. The user's 3.4-hour residential heuristic is an alternative assumption, not a default industrial raw PSH. No double application of PR. Global Solar Atlas and PVGIS are intended resource integrations; query failed in this session. `200 kWp = 400 × 500 W`; inverter rating 180 kWac. The two ratings are separate. Fixed model-specific yield contains losses; no extra clipping/shading loss unless explicitly changed as sensitivity.

### 4.1 Monthly generation and energy balance

Every month has 100,000 kWh demand. Use seasonal yield vector below (sum=1,350) and four synthetic time blocks, uniformly representative per billing month. No real load curve or MD coincidence assumed. For month with yield Y and demand multiplier s:

```text
load = [20000*s, 200*Y*0.35*s, 20000*s, (60000-200*Y*0.35)*s]
PV potential = capacityKwp * Y * weatherFactor * (1-0.005)^(year-1)
PV blocks = potential * [0.25, 0.50, 0.25, 0]
blocks = [06:00–10:00, 10:00–14:00, 14:00–18:00, 18:00–06:00]
selfUse = sum(min(load[i], PV[i]))
surplus = potential - selfUse
import = demand - selfUse
ATAP: export = surplus (conditional), curtailment = 0
SELCO: export = 0, curtailment = surplus
actualModelGeneration = potential - curtailment
```

This block model reproduces the original 85% self-use at 200 kWp and recalculates self-use when capacity, weather or demand changes. It is not measured hourly data. For time slider use block average kW = block kWh / (days × block hours); use nearest block and smooth *animation* only, not a fake continuous measured power series. For January, March, and all other months the precise block arrays are included in JSON. No claims about demand-charge reduction or real weather. BESS is an unsupported computed pathway until a valid dispatch model is implemented.

| Month | Yield kWh/kWp | Potential kWh | Self-use kWh | Surplus kWh | Grid import kWh | ATAP hypothetical credit RM |
| --- | --- | --- | --- | --- | --- | --- |
| Jan | 115 | 23,000 | 19,550 | 3,450 | 80,450 | 931.50 |
| Feb | 110 | 22,000 | 18,700 | 3,300 | 81,300 | 891.00 |
| Mar | 125 | 25,000 | 21,250 | 3,750 | 78,750 | 1,012.50 |
| Apr | 118 | 23,600 | 20,060 | 3,540 | 79,940 | 955.80 |
| May | 115 | 23,000 | 19,550 | 3,450 | 80,450 | 931.50 |
| Jun | 105 | 21,000 | 17,850 | 3,150 | 82,150 | 850.50 |
| Jul | 112 | 22,400 | 19,040 | 3,360 | 80,960 | 907.20 |
| Aug | 118 | 23,600 | 20,060 | 3,540 | 79,940 | 955.80 |
| Sep | 112 | 22,400 | 19,040 | 3,360 | 80,960 | 907.20 |
| Oct | 112 | 22,400 | 19,040 | 3,360 | 80,960 | 907.20 |
| Nov | 102 | 20,400 | 17,340 | 3,060 | 82,660 | 826.20 |
| Dec | 106 | 21,200 | 18,020 | 3,180 | 81,980 | 858.60 |

**Annual totals:** potential 270,000; self-used 229,500; surplus 40,500; grid import 970,500 kWh. Site renewable share = 19.125%; target gap = 250,500 kWh (40% of 1,200,000 − 229,500). Grid import reduction = 19.125%; total electricity demand is unchanged. For SELCO, delivered PV is 229,500 kWh after 40,500 kWh curtailment. For hypothetical ATAP, delivered PV is 270,000 kWh including 40,500 export. Use both “potential” and “delivered” fields to avoid confusing the UI. Estimated on-site avoided grid emissions 169.83 tCO2e/year (= 229,500 × 0.740 / 1,000), baseline location-based 888 tCO2e/year and after physical solar 718.17 tCO2e/year. 2024 provisional Peninsular grid factor source S-GEF, not certified actual reduction. GET does not reduce physical imports, and contractual claims depend on mREC allocation and accounting; do not subtract GET from location-based grid emissions or count exported energy as on-site consumption.
### 4.2 Bill & ATAP settlement

`baselineBill = importBefore*0.45 + 5000` per month. `avoided = selfUse*0.45`. Under ATAP, only a verified applicable export arrangement allows credits. In a hypothetical credit scenario, `MAQ = kWac × 5 × billingDays`; `quantity = min(monthlyExport, MAQ, monthlyGridImport)`; `credit = min(quantity × hypotheticalSMP, eligibleEnergyCharge)` where eligible charge is simplified here as post-solar grid import × 0.45; no AFA offset, no carry-forward or cash payout. Actual eligible tariff components are not loaded. Base case credits = 0 (pending verified SMP/contract); sensitivity uses RM0.27/kWh. ATAP non-domestic credit is based on Average SMP, not a fixed residential rate. Official max operation term 10 years; year 11 onwards self-consumption only if then-applicable rules complied with. Model years 11–25 assume compliant zero-export operation; technical conversion not approved and additional conversion cost excluded.

| Metric | Base ATAP no-credit | Hypothetical credit | SELCO zero export |
|---|---:|---:|---:|
| Annual avoided retail | 103,275.00 | 103,275.00 | 103,275.00 |
| Export kWh | 40,500 (conditional) | 40,500 (conditional) | 0 |
| Curtailment kWh | 0 | 0 | 40,500 |
| Export credit RM | 0 | 10,935.00 | 0 |
| Energy bill after RM/year | 496,725.00 | 485,790.00 | 496,725.00 |
| Monthly mean energy bill RM | 41,393.75 | 40,482.50 | 41,393.75 |
| Gross energy benefit RM/year | 103,275.00 | 114,210.00 | 103,275.00 |
| O&M RM/year | 6,000 | 6,000 | 6,000 |
| Project operating benefit before debt/tax | 97,275.00 | 108,210.00 | 97,275.00 |

**User-provided reference bill regression (not the industrial fixture):** 1,377 kWh imported; 1,212 kWh exported; 1,212 × RM0.2703 = RM327.6036 → RM327.60; RM672.33 + RM23.00 + RM9.79 − RM327.60 = RM377.52. It validates arithmetic and UX separation of imports/exports, not authenticity, actual tariff or SMP. Time Solar calculator is explicitly residential; GetSolar reference is for interface/commercial concept, not a source for our industrial assumptions.

## 5. Policy rule register (versioned source-backed checks)

Policy record must include version, source URL, date, applicable evidence, actual/expected, evaluation status. `ELIGIBLE` only denotes reviewed screening, never approval. `CONDITIONAL`, `INSUFFICIENT_EVIDENCE`, `INELIGIBLE` are distinct. A budget rejection is not legal ineligibility. Source-backed rule extracts are partial, not a production legal rule pack. For any incomplete rule, show `UNKNOWN` and require evidence.

| Rule | Checked source / scope | Fixture expected |
| --- | --- | --- |
| ATAP-EXISTING | S-ATAP §6.1; existing consumer, existing scheme exceptions/termination, exclusions including multi-tenant consumer and certain generators | A assumed direct single consumer passes preliminary check; B lacks existing account so planning only; tenant-no-direct variant fails |
| ATAP-AC | S-ATAP §8.3–8.5; inverter AC ≤ mean 12-month MD / declared MD if short history; cap 1,000 kWac and approved network constraint | 180 ≤ 300 and 1,000 → numeric pass; unknown network study → not ready |
| ATAP-TERM | S-ATAP §4; up to 10 years then compliant self-consumption | 2027–2036 scenario years 1–10; years 11–25 credit/export = 0 |
| ATAP-CREDIT | S-ATAP §2.1, 3.6, 14; monthly cap, Average SMP non-domestic, no rollover/cash, no AFA offset | Base 0; sensitivity 10,935; verify applicable tariff and SMP |
| ATAP-TYPE | S-ATAP §7; rooftop and qualifying same-premise carpark/walkway installations | Rooftop only in A; ground-mount must not be assumed ATAP |
| SELCO-ZERO | S-SELCO §3.4; grid-connected zero export | Export 0; curtail surplus |
| SELCO-AC | S-SELCO §3.4(a), §3.6, §5.7; no blanket non-domestic capacity cap subject to requirements; >72 kWac connection study; >1 MWac BESS rule subject to exceptions | 180 kWac needs study; no >1 MW BESS trigger; other technical requirements unknown |
| PROPERTY | S-SELCO §3.2 + contractual/legal review | Owned assumed; rented consent pending → blocked; lease term and investor agreement must be checked |
| PPA / LEASE | SEDA ATAP PPA/leasing page; registered investor and commercial review | PPA model uses SELCO zero-export assumed contract; terms unverified; alternative ATAP+PPA needs scheme compatibility and export rights |
| GET/Greenpath | S-GET; direct account vs qualifying non-direct non-domestic tenant | P-GET pending quota/contract/mREC; non-direct tenant Greenpath potential but not eligible by default |
| CRESS | S-CRESS 17 Nov 2026 guideline publication; detailed qualification not extracted | INSUFFICIENT_EVIDENCE; no prices or qualification fabricated |
| NEM / FiT | SEDA legacy/FiT programme information; review current contract and quota | No active legacy programme in A; no fresh NEM assumed |
| GITA / GITE | S-GITA; relevant MGTC/MIDA route and qualified expenditure/tax conditions | No tax benefit in base or sensitivity; pending review; no future extension assumed |
| GTFS / green loan | MGTC/BNM/bank review; product eligibility and underwriting required | No guarantee or tax subsidy; fictional commercial loan terms only |
| PBT / zoning | IRDA/GeoJohor and relevant PBT, authority and site verification | UNKNOWN; no proof of permission |
| DEMO policy change | Hypothetical network constraint 150 kWac, not actual change in law | 180 > 150 → fail scenario constraint; max 166.5 kWp at 0.9 AC ratio and 500 W modules; saved plan remains unchanged |

### 5.1 Candidate statuses and reason panel

ATAP or SELCO numerical pass does not imply technical approval. Default A: all suggested pathways have `readyToCommit=false`. Policy Panel displays a checked pass row and missing/conditional rows; never show a blanket green Approved. Rented toggle with direct TNB account and pending consent: proposed panels greyed, technical/financial projections remain visible as conditional, consent blocker OPEN. If lease ends 2031-12-31 but PPA runs 2027–2036, 5-year term gap → require renewal/termination arrangements before signing. Non-direct account/multi-tenant variant: ATAP INELIGIBLE on demo facts; GET Greenpath INSUFFICIENT_EVIDENCE. An owner not consenting does not mean all renters are universally ineligible. No automatic approvals.

### 5.2 Policy change scenario

User selects `DEMO-POLICY-CHANGE`, a fictional network cap 150 kWac (not a published government policy). New cap = floor(150/0.9 × 2)/2 = 166.5 kWp = 333 panels, modeled AC 149.85 kW. Existing 200 kWp draft marked stale; no overwrite of original snapshot. Calculated revised equity RM99,900.00; first-year net benefit RM37,243.84; 25-year NPV RM600,233.70. These are hypothetical credit-excluded values. Re-run scenario, compare result, require review. In addition test year 11 ATAP expiry and GITA unverified expiry separately. New policy version remains DRAFT until human verification; no automatic change in actual equipment or signed contracts.

## 6. Finance, ROI, ranking and expected results

**Not a bank quote.** Initial available cash RM220,000, reserve RM100,000, approved equity budget RM120,000 → deployable cash RM120,000. 200 kWp × RM3,000/kWp = RM600,000 installation. Cash purchase funding gap RM480,000. Loan: 80% = RM480,000 principal, 20% equity RM120,000, 5% annual nominal interest, 120 monthly payments. Interest rate is a demo assumption. O&M 1% of initial system capex per year; replacement RM300/kWp at year 13 (RM60,000 at 200 kWp); 0.5% PV degradation/year; 6% discount rate; constant tariffs and demand unless What-If. Tax/MD savings = 0; fees/grace period/insurance and taxes excluded; no verified incentives. PPA: 10-year assumed RM0.35/kWh on self-used delivered PV, no upfront, investor O&M, return to grid in year 11 with no assumed transfer or removal fee. GET: illustrative RM0.18/kWh premium, original three-year commitment, explicit hypothetical repeated renewal for 25-year comparison. No REC proof, no real renewal certainty. For hybrid, fixed 250,500 kWh annual subscription; year-one target 40%, later degradation/demand changes can cause target gap or surplus. Do not call GET a bill-saving investment; NPV negative is valid.

```text
deployable = min(budget,max(0,cash-reserve))
loan monthly = principal*(annualRate/12)/(1-(1+annualRate/12)^(-months))
CF0 = -equity (cash purchase uses full capex)
CFt = avoided + eligibleCredit - O&M - debt - PPA - procurementPremium - replacement
NPV = sum(CFt/(1+0.06)^t), t=0..25
Payback = first year cumulative reaches zero, linear interpolation within year.
IRR = conventional single sign-change solution only; null for zero upfront or ambiguous flows.
ROI25 = (sum of CF0..25 / upfront equity)*100 when upfront >0; equity basis, not project ROI.
Project-only DSCR proxy = (avoided + credit - O&M - premium)/annual debt service;
not actual enterprise lender DSCR (requires full company cashflows).
```

### 6.1 Year-one Top 3 (canonical cards)

| ID & reason | Technology / scheme / finance | Potential / actual delivered kWh | On-site / conditional combined % | Upfront RM | Net benefit RM/yr | NPV RM (25yr) | Screening |
| --- | --- | --- | --- | --- | --- | --- | --- |
| P-LOAN — Best lifecycle value within cash limit | ATAP / LOAN | 270,000 / 270,000 | 19.12 / 19.12 | 120,000.00 | 36,181.26 | 611,626.00 | CONDITIONAL |
| P-PPA — Lowest upfront with positive year-one operating benefit | SELCO / PPA | 270,000 / 229,500 | 19.12 / 19.12 | 0.00 | 22,950.00 | 166,940.80 | CONDITIONAL |
| P-GET — No-installation route / 40% contractual target | GET / PROCUREMENT | 0 / 0 | 0.00 / 40.00 | 0.00 | -86,400.00 | -1,104,481.97 | INSUFFICIENT_EVIDENCE |

Ranking uses deterministic candidate enumeration and diversity lanes rather than pretending to run a trained optimiser: filter confirmed hard budget/geometry/policy failures; keep unverified candidates separate with labels; lane 1 maximize 25-year NPV among remaining evaluated non-hybrid on-site options, tie by ID (ATAP and SELCO tie with no credits); lane 2 minimize upfront then maximize year-one net benefit among remaining candidates with zero upfront; lane 3 select no-installation option with target-oriented procurement (40% conditional claim), then lower premium and ID. This is an explicit objective choice, not a global ranking of unlike solutions. Hybrid is retained under Other options with unresolved compatibility; can become target-focused after validation. When site rights fail, do not present blocked on-site pathways as commit-ready; if only GET/Greenpath remains, return fewer than 3. For arbitrary weights/inputs implement normalised scores and deterministic IDs or use explicit lane selection; no unexplained AI score.
### 6.2 Full calculated comparison (Year 1; 25-year NPV and payback)
| Scenario | DC kWp | Upfront RM | Monthly debt RM | Year 1 net RM | 25yr NPV RM | Equity payback yr | IRR % | Cumulative yr25 RM |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| P-BASE | 0 | 0.00 | 0.00 | 0.00 | 0.00 | — | — | 0.00 |
| P-LOAN | 200 | 120,000.00 | 5,091.14 | 36,181.26 | 611,626.00 | 3.35 | 32.03 | 1,553,211.68 |
| P-LOAN-CREDIT | 200 | 120,000.00 | 5,091.14 | 47,116.26 | 686,780.92 | 2.57 | 39.53 | 1,654,468.83 |
| P-CASH | 200 | 600,000.00 | 0.00 | 97,275.00 | 581,281.23 | 6.22 | 15.22 | 1,684,149.05 |
| P-PPA | 200 | 0.00 | 0.00 | 22,950.00 | 166,940.80 | — | — | 226,502.65 |
| P-GET | 0 | 0.00 | 0.00 | -86,400.00 | -1,104,481.97 | — | — | -2,160,000.00 |
| P-HYBRID | 200 | 120,000.00 | 5,091.14 | -8,908.74 | 35,224.48 | 15.82 | — | 425,961.68 |
| P-SELCO-LOAN | 200 | 120,000.00 | 5,091.14 | 36,181.26 | 611,626.00 | 3.35 | 32.03 | 1,553,211.68 |
| P-LOAN-150 | 150 | 90,000.00 | 3,818.36 | 37,767.20 | 591,217.47 | 2.39 | 42.61 | 1,418,630.01 |
| P-LOAN-250 | 250 | 150,000.00 | 6,363.93 | 34,595.33 | 628,629.45 | 4.42 | 26.24 | 1,675,733.35 |
| P-LOAN-300 | 300 | 180,000.00 | 7,636.72 | 33,009.39 | 645,632.90 | 5.63 | 22.67 | 1,798,255.02 |
| P-LOAN-WORST | 200 | 120,000.00 | 5,091.14 | 24,031.26 | 463,126.11 | 5.10 | 24.07 | 1,267,006.87 |
| P-LOAN-BEST | 200 | 120,000.00 | 5,091.14 | 42,256.26 | 685,875.95 | 2.86 | 36.39 | 1,696,314.09 |
| P-QUOTE-B | 200 | 110,000.00 | 4,666.88 | 41,772.41 | 665,488.95 | 2.65 | 38.86 | 1,626,623.13 |
| P-FUTURE | 300 | 180,000.00 | 7,636.72 | 54,271.89 | 917,439.01 | 3.35 | 32.03 | 2,329,817.52 |

P-BASE is comparison baseline, not a recommendation. P-CASH/P-LOAN-250/P-LOAN-300 are hypothetical budget-blocked alternatives; P-LOAN-150 fits budget but less lifetime NPV. P-QUOTE-B assumes missing maintenance = 1% of quoted CAPEX only as sensitivity; do not present as complete offer. P-FUTURE is engineering/financing planning only, using year-index projections, not future tariff promise. IRR null when no upfront or non-conventional multiple sign changes. Year 13 replacement included. For PPA the modelled benefit ends after term; for GET renewals are hypothetical. These conditions must appear in UI or details.
**Golden loan values:** monthly payment RM5,091.14; annual debt RM61,093.74; monthly average net RM3,015.11; proxy DSCR 1.59x; equity payback 3.35 years; operating project payback if full cash 6.22 years. Do not confuse equity payback and project payback. GET-only 480,000 kWh/year × 0.18 = RM86,400 annual extra cost; zero on-site generation and zero physical grid import reduction. PPA self-use × (0.45−0.35) = RM22,950 year-one benefit. PPA no-upfront IRR/payback N/A, not 0 years.
### 6.3 Lifecycle timeline (full year 1–25 arrays in JSON)
| Year | Loan potential kWh | Loan self-used kWh | Loan credit-base export kWh | Loan net RM | Loan cumulative RM | Credit sensitivity cumulative RM | PPA cumulative RM | GET cumulative RM |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 270,000 | 229,500 | 40,500 | 36,181.26 | -83,818.74 | -72,883.74 | 22,950.00 | -86,400.00 |
| 5 | 264,640 | 226,820 | 37,820 | 34,975.35 | 57,883.97 | 110,745.56 | 114,078.37 | -432,000.00 |
| 10 | 258,090 | 223,545 | 34,545 | 33,501.56 | 228,324.55 | 329,581.70 | 226,502.65 | -864,000.00 |
| 11 | 256,800 | 222,900 | 0 | 94,304.94 | 322,629.49 | 423,886.64 | 226,502.65 | -950,400.00 |
| 13 | 254,238 | 221,619 | 0 | 33,728.59 | 450,374.11 | 551,631.26 | 226,502.65 | -1,123,200.00 |
| 15 | 251,702 | 220,351 | 0 | 93,157.98 | 636,974.66 | 738,231.81 | 226,502.65 | -1,296,000.00 |
| 25 | 239,396 | 214,198 | 0 | 90,389.20 | 1,553,211.68 | 1,654,468.83 | 226,502.65 | -2,160,000.00 |

All displayed charts use year-index arrays. Year 0 loan -120,000; cash -600,000; PPA/GET 0. At year 10 loan final payments and modeled ATAP term end, year 11 loan payments and export credits zero; year 13 replacement; year 25 end. “Conservative” generation multiplier 0.8, “Expected” 1.0, “Optimistic” 1.1 with same load profile and recomputed self-consumption. This is a sensitivity, not a weather forecast. For different tariff or rate edits, recalculate from formula rather than hardcode a chart.

## 7. Hi3D Studio: geometry and interactions (M3)

No dependency on M2 implementation. Load `GEOM-A` and `P-BASE` first. Build a neutral factory in Hi3D or schematic Three.js fallback. Hi3D model format/export capabilities have not been verified; ensure dimensions are calibrated to metres, local axes x east/y up/z south. Any GLB/GLTF visual asset is illustrative; interaction uses separate deterministic geometry not visual mesh bounding guess. Do not generate actual company model without verified plans/permission.

| Geometry | A | B |
|---|---|---|
| Building | 64×50×10 m | 80×60×12 m |
| Usable rectangle x,z | [2,2,62,32] = 1,800 m² | [2,2,77,42] = 3,000 m² |
| Panels | 500 W each, 1.1×2.0 m, pitch 1.2×2.5 m | same |
| Grid | 50 cols × 12 rows = 600 slots = 300 kWp | 62 cols × 16 rows = 992 slots (496 kWp geometric only) |
| Proposed default | 400 panels, 200 kWp DC, 180 kWac | 600 panels, 300 kWp DC, 270 kWac |
| Drag | x/z movement and snapping; reject panel outside safe roof or overlapping | same; proposed building is not existing |
| Obstacles | demo [5,35,12,42] outside permitted roof | synthetic neighbour, no validated actual shading |

Panel i uses `column=i%50`, `row=floor(i/50)`, `x=2+(col+0.5)*1.2`, `z=2+(row+0.5)*2.5`, `y=10.15`. Use physical half-width/length, setbacks and collision checks. `validCenter=[2.6,10.15,3.25]` when slot free; `invalidCenter=[63.8,10.15,3.25]` rejected. For B replace 50 with 62 and roofY with 12.15. `P-BASE` no PV; P-LOAN/P-PPA adds 400; GET no equipment, show procurement/certificate indicator, not dedicated wire; conditional consent greys proposed panels. Before/after must never change installed state. Capacity slider 150→200→250→300 kWp uses 300/400/500/600 panels; retain budget blockers. Undo/redo only drafts. Time slider updates modeled block kW, year timeline from canonical values. Explain change (e.g. more panels generate more but midday export/curtailment and funding gap increase). Right panels policy/finance/blockers/roadmap/evidence/assumptions all use same revision. For unimplemented battery/wind/biogas display “further study required”, not invented results.

### 7.1 Daily energy flow example (March, Year 1, 31 days)

| Block | Load kW mean | PV potential kW mean | Self-use kW mean | Grid import kW mean | Export kW mean (ATAP) |
| --- | --- | --- | --- | --- | --- |
| 06–10 | 161.29 | 50.40 | 50.40 | 110.89 | 0.00 |
| 10–14 | 70.56 | 100.81 | 70.56 | 0.00 | 30.24 |
| 14–18 | 161.29 | 50.40 | 50.40 | 110.89 | 0.00 |
| 18–06 | 137.77 | 0.00 | 0.00 | 137.77 | 0.00 |

March potential 25,000 kWh; self-use 21,250; surplus 3,750; imports 78,750. SELCO export arrow disappears and curtailed energy is indicated. 4-block means are visual/demo not peak demand. For GET only show contract procurement, not a physical solar flow.
## 8. Future development and conflict detection
| Demand scenario | Annual demand kWh | Assumed MD kW | PV potential kWh | Self use kWh | Surplus kWh | Onsite share % | Gross avoided RM |
| --- | --- | --- | --- | --- | --- | --- | --- |
| LOW | 1,200,000 | 300 | 405,000 | 297,000 | 108,000 | 24.75 | 133,650.00 |
| BASE | 1,800,000 | 450 | 405,000 | 344,250 | 60,750 | 19.12 | 154,912.50 |
| HIGH | 2,400,000 | 600 | 405,000 | 391,500 | 13,500 | 16.31 | 176,175.00 |

B proposed investment RM900,000, modeled 80% loan RM720,000, equity RM180,000 ≤ deployable RM200,000. Construction timeline demo only: 2026 planning, 2027–2028 construction, 2029 simulated commissioning. Actual planning approval/land title/MD/account not verified; no current ATAP application; no claim future policy stays unchanged. Future dashboard default base 1.8 GWh. Shadow conflict scenario: assume 20% of PV affected with 25% output reduction → 5% loss overall; relocated building 1% residual assumed loss, not actual ray tracing. No real flood/zoning layer obtained; mark “unknown” rather than showing safe land or flood risk as fact.
| Conflict state | Yield factor | Potential kWh | Lost kWh vs baseline | Self-use kWh | Avoided RM |
| --- | --- | --- | --- | --- | --- |
| UNOBSTRUCTED | 1 | 405,000 | 0 | 344,250 | 154,912.50 |
| PROPOSED_TALL_BUILDING | 0.95 | 384,750 | 20,250 | 334,125 | 150,356.25 |
| RELOCATED_BUILDING | 0.99 | 400,950 | 4,050 | 342,225 | 154,001.25 |

User can click neighbour, change height/location and choose fixed scenario. For arbitrary movement, recompute geometric overlap/ray model if implemented; otherwise display schematic shadow with no numerical claim. PBT and flood conflict tests may use explicitly fictional test overlays only.
## 9. Adoption, loan and supplier fixtures (M4)

Default loan `FIN-A` = MISSING_DOCUMENTS (not applied). Requested RM480k; documents 3/7 received, 4 missing: financial statements, bank statements, board authorisation and site/technical evidence. Checklist may simulate upload/approval, but external status must say DEMO; user approval required before any submission. Finance decline → compare PPA or smaller system; do not mark PPA contract accepted. Share Finance pack only to chosen lender, with consent; no actual lender connected. Bank loan application may need other real underwriting information, so checklist not exhaustive. Real reference directories (SEDA RPVSP/RPVI) may be linked, but all provider prices below are fictitious.

| Quote | CAPEX RM | Included O&M yrs | Annual O&M after included RM | Warranty years | 10yr capex+O&M RM | Status |
| --- | --- | --- | --- | --- | --- | --- |
| QUOTE-A | 600,000.00 | 0 | 6,000.00 | 5 | 660,000.00 | INDICATIVE |
| QUOTE-B | 550,000.00 | 0 | — | 2 | — | MISSING_SCOPE |
| QUOTE-C | 630,000.00 | 5 | 6,300.00 | 5 | 661,500.00 | INDICATIVE |

Quote B missing O&M: cannot call cheapest total lifecycle option. If user explicitly models assumed 1% O&M, sensitivity P-QUOTE-B recalculates loan and returns separate draft. A 600,000 + 60,000 = 660,000; C 630,000 + 5×6,300 = 661,500 nominal ten-year comparison, no financing or warranty monetisation. User confirmation required for actual quote scope.
Landlord proposal LAND-A: default alternate tenant has lease end 2031-12-31, assumed PPA term ends 2036-12-31. Show 5-year gap, need written permission, access, insurance, roof responsibility and removal/extension terms. Share limited proposal, not bank data. No direct TNB account variant routes to GET Greenpath investigation. Status sequence DRAFT → REQUESTED_DEMO → PENDING → GRANTED_DEMO / DECLINED_DEMO; never claim genuine consent.

Roadmap: assessment complete (demo) → internal review → property rights → technical study and RFQ → financing arrangement → required approvals/installation → commissioning, official programme and meter/permission → monitor & verify. Actual ATAP application sequence must follow SEDA's current workflow; do not imply export permission before actual approvals/metering. For each stage support missing/review/declined; cannot sign without authorised evidence. Reports: decision brief, RFQ, landlord proposal, financing readiness pack, projected ESG plan, performance comparison and aggregate-only regional brief. Include project ID, scenario ID/revision, calculation version, policy version, date and assumption disclaimer.

## 10. Monitoring and continuous refinement

C is a future simulation of A installed 200 kWp on 2027-01-01. Original `SNAP-C-001` is immutable; do not reset historical forecast to match actual. Observations below are fabricated future demo periods, not observed weather/production. Use 90% data coverage gate and residual below −10% for two consecutive periods as prototype trigger (not a regulatory/engineering standard). For missing data do not compute percentage. Cause suggestions are hypotheses, not proof. No autonomous hardware, contract or finance changes.

| Observation | Period | Original kWh | Weather-adjusted kWh | Actual kWh | Original deviation % | Adjusted deviation % | Coverage | Action |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| OBS-RAIN | 2027-03 | 25,000 | 20,800 | 20,000 | -20.00 | -3.85 | 100 | MAINTAIN_AND_OBSERVE |
| OBS-FAULT-1 | 2027-04 | 23,600 | 23,000 | 18,000 | -23.73 | -21.74 | 98 | INSPECT_IF_PERSISTENT |
| OBS-FAULT-2 | 2027-05 | 23,000 | 22,500 | 17,000 | -26.09 | -24.44 | 99 | INSPECT_DEVICE_AND_VALIDATE_MODEL |
| OBS-MISSING | 2027-06 | 21,000 | — | — | — | — | 60 | REQUEST_MORE_DATA |

March: 20,000 vs 25,000 = −20%; adjusted 20,800 gives −3.84615%; weather factor 0.832 simulated. Explain possible lower irradiance, no evidence of persistent residual yet. Do not promise future weather improvement. April/May residuals <−10% twice → inspect inverter/soiling/shading/meter and model error, request professional inspection, not automatically add PV. June insufficient data → request more readings. A poor single month is not sufficient justification for CAPEX. Conservative persistent yield −20% gives P-LOAN-WORST net and NPV; preserve original plan. Bot can ask “Would you like to compare a prolonged low-sun scenario?” and opens saved What-If draft only.
### 10.1 Demand growth and re-optimisation (2028 scenario)
| Additional kWp | Installed / proposed total kWp | Potential kWh | Self-use kWh | Grid import kWh | Renewable share % | Incremental CAPEX RM | Incremental net RM/yr | Incremental simple payback yrs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | 200 / 200 | 268,650 | 252,450 | 1,247,550 | 16.83 | 0.00 | 0.00 | — |
| 50 | 200 / 250 | 336,150 | 286,200 | 1,213,800 | 19.08 | 150,000.00 | 13,687.50 | 10.96 |
| 100 | 200 / 300 | 403,650 | 319,950 | 1,180,050 | 21.33 | 300,000.00 | 27,375.00 | 10.96 |

Demand increases 25% to 1,500,000 kWh. Existing 200 kWp degraded 0.5% → equivalent 199 kWp yield; added PV starts at full new yield. Current site MD after expansion unknown; technical checks required; existing ATAP term not restarted automatically. Incremental benefit = new vs maintain avoided cost minus new O&M, excluding finance/export/tax. Added 50 kWp increases renewable share from 16.83% to 19.08% but incremental payback ~10.96 years; 100 kWp similarly ~10.96 years; no automatic recommendation to spend. Compare maintain, operational scheduling, procurement, repair if evidence and expansion; ask human review. `REV-C-002` proposes 50 kWp, actual installed 200 kWp remains unchanged even after internal approval until installation evidence. Model calibration needs held-out validation, version and approval; collecting new data does not guarantee improved algorithm.
## 11. IRDA privacy and government intervention (M5)

Dataset is **20 synthetic businesses**, not survey results, not actual IRDA figures. Ten model entries each in Kulai/Indahpura and Sedenak planning contexts; 20 different anonymous identifiers in simulation service only. A/C snapshots are not counted twice; regional demo cohort independent of the individual demo. Consent defaults private for A; synthetic regional cohort separately has synthetic opt-in. Use `regionalAggregates` for IRDA pages, never import `sites`, `bills`, `financeApplication` or `regionalEngineOnlySyntheticCohort` into regional views. Mock UI isolation is not actual security: JSON bundled to browser is inspectable; do not include real sensitive data. Production needs RLS/server authorization, purpose-specific consent, aggregate-only DTO, suppression and anti-differencing. Raw documents/financials not transmitted to IRDA. No claim of government access or live IMAC integration.

| Group | Assessed | Feasible+ | RFQ+ | Finance+ | Signed+ | Implemented | Candidate kWp | Demo installed kWp | Finance / landlord / policy / technical |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ALL | 20 | 8 | 6 | 4 | 3 | 2 | 4,000 | 200 | 5/4/4/2 |
| ZONE-KULAI | 10 | 5 | 4 | 3 | 2 | 1 | 2,000 | 100 | 2/2/1/1 |
| ZONE-SEDENAK | 10 | 3 | 2 | 1 | 1 | 1 | 2,000 | 100 | 3/2/3/1 |
| SMALL_TEST | — | — | — | — | — | — | — | — | —/—/—/— |

Funnel is cumulative: e.g. IMPLEMENTED counts in earlier stages. Baseline 8/20 modeled feasible; two implemented demo 200 kWp, 4 MWp total candidate capacity, not actual installations. Barrier counts overlap, not exclusive; 5/20 financing, 4/20 landlord, 4/20 policy, 2/20 technical. Small-group fixture count 3 (<5) suppresses all metrics and export. Show “insufficient group size”, not zero. Real deployments need complementary suppression/differencing protection beyond this mock.
### 11.1 Government intervention simulator — deterministic cohort, not causal prediction
| Funding RM | Landlord mediation | Policy advisory | Unique touched | New feasible | New feasible total | Additional candidate kWp |
| --- | --- | --- | --- | --- | --- | --- |
| 0 | False | False | 0 | 0 | 8 | 0 |
| 50,000 | False | False | 2 | 1 | 9 | 100 |
| 100,000 | False | False | 4 | 2 | 10 | 350 |
| 100,000 | True | False | 7 | 5 | 13 | 900 |
| 100,000 | True | True | 9 | 9 | 17 | 1,800 |
| 0 | True | True | 7 | 5 | 13 | 1,150 |

Algorithm: allocate hypothetical RM25,000 per financing-blocked synthetic business in stable ID order up to budget. Mediation removes LANDLORD only in this what-if; advisory removes POLICY only. TECHNICAL remains. Count unique touched once; count newly feasible only if all prior blockers cleared; no signed/installed increment. Additional capacity = sum of newly feasible candidate kWp. Scenario is optimistic hypothetical resolution, not estimated causal policy impact. No administration cost for non-finance interventions in demo, disclose. Revoking REG-01 recalculates only synthetic aggregate to 19 assessed, 7 feasible, 1 implemented and 100 kWp demo installed. Previous exported reports not automatically erased. In actual system no raw individual IDs in output and filters cannot expose small group differences.
## 12. Mock adapters, acceptance and merge protocol

Use one versioned fixture, shared types from original §9.2. Each independent member can clone repo, copy same JSON, use their own local mock adapter and build without waiting for other pages. Avoid duplicate local storage keys and duplicated financial maths. Recommended `src/contracts`, `src/fixtures`, `src/services/mock`, `src/domain`, `src/features/<member>`. M1 owns integration and schema version; M2 owns final calculation semantics. All members can use identical expected results now. On integration import common service instead of recreating independent data.

| Method | Fixture return / behaviour |
|---|---|
| listProjects / getSite | projects, sites, siteContext; scoped role |
| extractDocument | ocr, selected bill; simulated delay, review required |
| enrichAssessment | site profile + source/evidence missing states |
| evaluateScenario | scenarioResults by ID + financialResults + rule checks, calculate edits via domain; echo revision |
| getPathways | top3 + otherCandidates; no forced 3 when ineligible |
| saveScenario | immutable snapshot; create next revision; no mutation |
| listPolicies / compareVersions | policyVersions + demoEvents; pending review |
| compareQuotes | quotes + optional P-QUOTE-B sensitivity |
| getFinanceReadiness / getRoadmap | financeApplication / landlordProposal / roadmap |
| importObservations / diagnose | monitoring; coverage and threshold, no fabricated causes |
| proposeRevision | expansionCases + expansionReview; human review before implementation |
| getRegionalAggregates | aggregate-only DTO; suppressed nulls |
| simulateIntervention | interventionCases or deterministic recomputation; unique beneficiaries |
| updateConsent | consent and mock aggregate recompute; no real data transfer |

### 12.1 Golden assertions for five independent agents

| Test | Expected result |
|---|---|
| M1 locations | Real park A from IRDA/AME, B developer context; markers labelled approximate; no real parcel claims |
| M1 OCR | 12 bills 1.2M kWh/RM600k, mean MD 300; November MD 310; future no bill |
| M2 solar | 200 × 1,350 = 270,000; 229,500 self-use, 40,500 surplus, 970,500 grid import |
| M2 tariffs | Base gross 103,275; hypothetical credit 10,935; SELCO curtails 40,500 and credits 0 |
| M2 finance | Loan principal 480k, equity 120k, exact monthly payment below; PPA zero upfront / positive net; GET negative benefit |
| M2 policy | AC 180 <= MD 300, network unknown; no approved status; year11 credit=0; multi-tenant no-direct ATAP blocked |
| M3 model | original 0 panels; select P-LOAN 400; 150/250/300 → 300/500/600; invalid drag rejected; rented pending greys proposed model |
| M3 timeline | year1,5,10,11,13,25 values match exact arrays; no stale panel on rapid edits; daily energy balance |
| M4 landlord/loan | 5-year lease gap; decline loan leads to alternative draft; no real approval |
| M4 monitoring | March −20% vs −3.846%; 2 sustained residual alerts; missing data null; actual installed 200 after proposal |
| M4 quotes | B missing O&M, A and C normalized 660,000/661,500 over 10 years |
| M5 region | 20 assessed/8 feasible/6 RFQ/4 financed/3 signed/2 implemented; 4 MWp candidate, 200 kWp synthetic installed |
| M5 intervention | funding 100k + mediation + advisory → 9 newly feasible, 17 total, 1.8 MWp additional; no double count |
| M5 privacy | 3-member segment suppressed; no raw bills or named company in regional DTO |
| All | snapshot immutable; only fixture version 1.0.0; currency, units, policy labels consistent; reports reference exact scenario revision |

No claim that these are executed frontend tests. Python generation checked core arithmetic, energy balances, expiry credit, funding and intervention invariants; members must implement and run actual unit/E2E tests. For local decimal display use Intl.NumberFormat('en-MY'), no inconsistent “saving” fields (distinguish energy bill savings, net operating benefit, equity cashflow). All members use original requirement TC IDs in their respective work packages.

## 13. Source register and evidence limitations

| ID | Source (checked 5 Dec 2026 unless noted) | Use and limitations |
| --- | --- | --- |
| S-IRDA | [official](https://irda.com.my/invest-work/) | i-Park Indahpura is listed; use park as regional anchor |
| S-IRDA-AREA | [official](https://irda.com.my/about-im/) | Kulai Municipal Council part of Iskandar Malaysia |
| S-AME | [developer](https://ame-elite.com/ame-flagship-project/ipark-indahpura/) | Existing park in Kulai, Iskandar Malaysia |
| S-BEY | [company](https://www.beyonics.com/contact/) | Public address only; no confidential records or affiliation |
| S-EBP9 | [developer](https://industrialplatform.ecoworld.my/locations/eco-business-park-9/) | Sedenak / Flagship F per public search result; full page unavailable in research tool |
| S-MAP-A | [secondary](https://mapcarta.com/W1073599516) | OSM-derived park center, approximate |
| S-MAP-B | [community](https://www.waze.com/discuss/t/request-to-add-new-location-eco-business-park-9-johor/413350) | Reported EBP9 pin; not verified site boundary |
| S-ATAP | [official](https://www.seda.gov.my/reportal/wp-content/uploads/2025/12/GUIDELINES-FOR-SOLAR-ACCELERATED.pdf) | Sections 2.1, 3.6, 4, 6, 8, 14; screen inspected for key sections |
| S-SELCO | [official](https://www.st.gov.my/sites/default/files/2026-07/Guidelines-for-Solar-Photovoltaic-for-Self-Consumption-In-Peninsular-Malaysia.pdf) | June 2026, 3.2,3.4,3.6,5.7; inspected page 11 |
| S-GET | [official](https://www.tnb.com.my/get) | GET and Greenpath eligibility concepts; actual premium not loaded |
| S-CRESS | [official](https://www.st.gov.my/resources/guidelines-corporate-renewable-energy-supply-scheme-cress) | 17 Nov 2026 publication listing; detailed rule review pending |
| S-GITA | [official](https://www.mgtc.gov.my/what-we-do/green-investment-tax-allowance-gita-asset-2024/) | No tax benefits in base |
| S-TARIFF | [official](https://myenergystats.st.gov.my/en/dashboard) | RP4 tariff effective July 2025; mock 0.45 is not official industrial tariff |
| S-SMP | [official](https://www.singlebuyer.com.my/market/market-data/system-marginal-price) | Source for period-specific SMP; 0.27 is hypothetical |
| S-GEF | [official](https://myenergystats.st.gov.my/documents/d/guest/grid-emission-factor-gef-in-malaysia-2022-2024-provisional-) | 2024 Peninsular 0.740 kg CO2e/kWh provisional, publication 23 Feb 2026 |
| S-GSA | [resource](https://globalsolaratlas.info/) | PVOUT method; local site value not extracted |
| S-PVGIS | [resource](https://re.jrc.ec.europa.eu/api/v5_3/PVcalc?lat=1.63656&lon=103.60736&peakpower=1&loss=14&angle=10&aspect=0&outputformat=json) | Query attempted, no result; keep assumed yield |
| S-TIME | [commercial](https://www.time-solar.com/solar-savings-calculator/) | Residential calculator; reference UX only |
| S-GETSOLAR | [commercial](https://getsolar.ai/en-my) | Product UX reference only, not industrial tariff/model source |
| S-IMAC | [official](https://irda.com.my/iskandar-malaysia-analytic-centre-imac/) | Potential future integration, no partnership |
| S-COMP | [competition](https://johorinnovationchallenge.biji-biji.com/) | Competition context; no official endorsement |

Source materials directly inspected: original overall requirements sections 8–12, the five local requirement files (shared contract basis), user's five WhatsApp screenshots (residential bill example, ATAP vs SELCO, private computation, conflict detector). The screenshots do not establish actual industrial rates or actual company data. Key ATAP and SELCO rule pages were inspected against official published documents. Remaining production-rule completeness and live site-specific yield, SMP, tariff breakdown, real company documents, verified official plot geometry, approved financing, detailed CRESS/GITA/GTFS conditions and actual device readings are unavailable or not fully verified. These stay missing/unverified rather than fabricated. Use the official source for updates, never silently replace the frozen demo numbers.

## 14. Copy-paste instruction for every Coding Agent

> Read `EnerPath_AI_Canonical_Mock_Data.md` and your assigned member requirement. Copy the exact companion JSON to `src/fixtures/enerpath.v1.json` without changes. If only Markdown is available, reconstruct the fixture from the declared tables and deterministic formulas; do not create new values. For direct integration use the JSON companion. Do not create alternative company names, sites, KPIs, policies, sample rates or date ranges. Use the IDs and version in this file. Build the assigned screens with typed local mock adapter, using precomputed values for golden scenarios and pure deterministic functions for changed parameters. Use source labels and DEMO badges, guard unknown policy/approval fields, and avoid any claim of real bank submission, actual company data or production privacy. Save new revisions separately, do not overwrite original snapshot. Add unit tests for the golden assertions and document unsupported edits. Do not block development waiting for another member's API.

## Appendix A — Complete compact calculated cashflow series

All scenario IDs use the same year-index `0..25`. Values below are RM, displayed to cents. Year 0 is the initial equity outlay. JSON companion preserves full precision, every monthly energy block, and detailed annual metrics for all scenarios; use it directly for coding. The Markdown includes all required golden outcomes and rules.

| Year | P-BASE | P-LOAN | P-LOAN-CREDIT | P-CASH | P-PPA | P-GET | P-HYBRID |
|---|---:|---:|---:|---:|---:|---:|---:|
| 0 | 0.00 | -120,000.00 | -120,000.00 | -600,000.00 | 0.00 | 0.00 | -120,000.00 |
| 1 | 0.00 | 36,181.26 | 47,116.26 | 97,275.00 | 22,950.00 | -86,400.00 | -8,908.74 |
| 2 | 0.00 | 35,877.51 | 46,630.26 | 96,971.25 | 22,882.50 | -86,400.00 | -9,212.49 |
| 3 | 0.00 | 35,575.28 | 46,146.69 | 96,669.02 | 22,815.34 | -86,400.00 | -9,514.72 |
| 4 | 0.00 | 35,274.56 | 45,665.54 | 96,368.30 | 22,748.51 | -86,400.00 | -9,815.44 |
| 5 | 0.00 | 34,975.35 | 45,186.79 | 96,069.08 | 22,682.02 | -86,400.00 | -10,114.65 |
| 6 | 0.00 | 34,677.62 | 44,710.44 | 95,771.36 | 22,615.86 | -86,400.00 | -10,412.38 |
| 7 | 0.00 | 34,381.39 | 44,236.47 | 95,475.13 | 22,550.03 | -86,400.00 | -10,708.61 |
| 8 | 0.00 | 34,086.64 | 43,764.87 | 95,180.38 | 22,484.53 | -86,400.00 | -11,003.36 |
| 9 | 0.00 | 33,793.37 | 43,295.63 | 94,887.10 | 22,419.36 | -86,400.00 | -11,296.63 |
| 10 | 0.00 | 33,501.56 | 42,828.73 | 94,595.29 | 22,354.51 | -86,400.00 | -11,588.44 |
| 11 | 0.00 | 94,304.94 | 94,304.94 | 94,304.94 | 0.00 | -86,400.00 | 49,214.94 |
| 12 | 0.00 | 94,016.04 | 94,016.04 | 94,016.04 | 0.00 | -86,400.00 | 48,926.04 |
| 13 | 0.00 | 33,728.59 | 33,728.59 | 33,728.59 | 0.00 | -86,400.00 | -11,361.41 |
| 14 | 0.00 | 93,442.57 | 93,442.57 | 93,442.57 | 0.00 | -86,400.00 | 48,352.57 |
| 15 | 0.00 | 93,157.98 | 93,157.98 | 93,157.98 | 0.00 | -86,400.00 | 48,067.98 |
| 16 | 0.00 | 92,874.81 | 92,874.81 | 92,874.81 | 0.00 | -86,400.00 | 47,784.81 |
| 17 | 0.00 | 92,593.07 | 92,593.07 | 92,593.07 | 0.00 | -86,400.00 | 47,503.07 |
| 18 | 0.00 | 92,312.73 | 92,312.73 | 92,312.73 | 0.00 | -86,400.00 | 47,222.73 |
| 19 | 0.00 | 92,033.79 | 92,033.79 | 92,033.79 | 0.00 | -86,400.00 | 46,943.79 |
| 20 | 0.00 | 91,756.24 | 91,756.24 | 91,756.24 | 0.00 | -86,400.00 | 46,666.24 |
| 21 | 0.00 | 91,480.09 | 91,480.09 | 91,480.09 | 0.00 | -86,400.00 | 46,390.09 |
| 22 | 0.00 | 91,205.31 | 91,205.31 | 91,205.31 | 0.00 | -86,400.00 | 46,115.31 |
| 23 | 0.00 | 90,931.91 | 90,931.91 | 90,931.91 | 0.00 | -86,400.00 | 45,841.91 |
| 24 | 0.00 | 90,659.88 | 90,659.88 | 90,659.88 | 0.00 | -86,400.00 | 45,569.88 |
| 25 | 0.00 | 90,389.20 | 90,389.20 | 90,389.20 | 0.00 | -86,400.00 | 45,299.20 |

| Year | P-SELCO-LOAN | P-LOAN-150 | P-LOAN-250 | P-LOAN-300 | P-LOAN-WORST | P-LOAN-BEST | P-QUOTE-B | P-FUTURE |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 0 | -120,000.00 | -90,000.00 | -150,000.00 | -180,000.00 | -120,000.00 | -120,000.00 | -110,000.00 | -180,000.00 |
| 1 | 36,181.26 | 37,767.20 | 34,595.33 | 33,009.39 | 24,031.26 | 42,256.26 | 41,772.41 | 54,271.89 |
| 2 | 35,877.51 | 37,539.38 | 34,215.64 | 32,553.77 | 23,788.26 | 41,922.14 | 41,468.66 | 53,816.27 |
| 3 | 35,575.28 | 37,312.71 | 33,837.85 | 32,100.42 | 23,546.48 | 41,589.68 | 41,166.43 | 53,362.92 |
| 4 | 35,274.56 | 37,087.17 | 33,461.95 | 31,649.34 | 23,305.90 | 41,258.89 | 40,865.71 | 52,911.84 |
| 5 | 34,975.35 | 36,862.76 | 33,087.93 | 31,200.52 | 23,066.53 | 40,929.75 | 40,566.49 | 52,463.02 |
| 6 | 34,677.62 | 36,639.47 | 32,715.78 | 30,753.94 | 22,828.35 | 40,602.26 | 40,268.77 | 52,016.44 |
| 7 | 34,381.39 | 36,417.29 | 32,345.49 | 30,309.59 | 22,591.37 | 40,276.41 | 39,972.54 | 51,572.09 |
| 8 | 34,086.64 | 36,196.23 | 31,977.05 | 29,867.46 | 22,355.57 | 39,952.18 | 39,677.79 | 51,129.96 |
| 9 | 33,793.37 | 35,976.27 | 31,610.46 | 29,427.55 | 22,120.95 | 39,629.58 | 39,384.51 | 50,690.05 |
| 10 | 33,501.56 | 35,757.42 | 31,245.69 | 28,989.83 | 21,887.50 | 39,308.58 | 39,092.70 | 50,252.33 |
| 11 | 94,304.94 | 81,359.96 | 107,249.93 | 120,194.91 | 82,748.95 | 100,082.93 | 94,804.94 | 141,457.41 |
| 12 | 94,016.04 | 81,143.28 | 106,888.80 | 119,761.56 | 82,517.83 | 99,765.14 | 94,516.04 | 141,024.06 |
| 13 | 33,728.59 | 35,927.69 | 31,529.48 | 29,330.38 | 22,287.87 | 39,448.94 | 34,228.59 | 50,592.88 |
| 14 | 93,442.57 | 80,713.18 | 106,171.96 | 118,901.35 | 82,059.05 | 99,134.32 | 93,942.57 | 140,163.85 |
| 15 | 93,157.98 | 80,449.47 | 105,816.22 | 118,474.47 | 81,831.38 | 98,821.28 | 93,657.98 | 139,736.97 |
| 16 | 92,874.81 | 80,024.72 | 105,462.27 | 118,049.72 | 81,604.85 | 98,509.80 | 93,374.81 | 139,312.22 |
| 17 | 92,593.07 | 79,602.10 | 105,110.08 | 117,627.10 | 81,379.45 | 98,199.87 | 93,093.07 | 138,889.60 |
| 18 | 92,312.73 | 79,181.59 | 104,759.66 | 117,206.59 | 81,155.18 | 97,891.50 | 92,812.73 | 138,469.09 |
| 19 | 92,033.79 | 78,763.18 | 104,410.98 | 116,788.18 | 80,932.03 | 97,584.67 | 92,533.79 | 138,050.68 |
| 20 | 91,756.24 | 78,346.86 | 104,064.05 | 116,371.86 | 80,709.99 | 97,279.37 | 92,256.24 | 137,634.36 |
| 21 | 91,480.09 | 77,932.63 | 103,718.86 | 115,957.63 | 80,489.07 | 96,975.60 | 91,980.09 | 137,220.13 |
| 22 | 91,205.31 | 77,520.47 | 103,375.39 | 115,545.47 | 80,269.25 | 96,673.34 | 91,705.31 | 136,807.97 |
| 23 | 90,931.91 | 77,110.36 | 103,033.64 | 115,135.36 | 80,050.53 | 96,372.60 | 91,431.91 | 136,397.86 |
| 24 | 90,659.88 | 76,702.31 | 102,693.59 | 114,727.31 | 79,832.90 | 96,073.36 | 91,159.88 | 135,989.81 |
| 25 | 90,389.20 | 76,296.30 | 102,355.25 | 114,321.30 | 79,616.36 | 95,775.62 | 90,889.20 | 135,583.80 |

## Appendix B — Regional engine-only test cohort (synthetic)

For M5 mock service tests only, never expose raw cohort IDs to regional UI. All rows synthetic and consented in this test.

| Anonymous ID | Zone | Stage | Candidate kWp | Barriers |
|---|---|---|---:|---|
| REG-01 | ZONE-KULAI | IMPLEMENTED | 100 | None |
| REG-02 | ZONE-KULAI | SIGNED | 150 | None |
| REG-03 | ZONE-KULAI | FINANCED | 200 | None |
| REG-04 | ZONE-KULAI | RFQ | 250 | None |
| REG-05 | ZONE-KULAI | FEASIBLE | 300 | None |
| REG-06 | ZONE-KULAI | ASSESSED | 100 | FINANCE |
| REG-07 | ZONE-KULAI | ASSESSED | 150 | LANDLORD |
| REG-08 | ZONE-KULAI | ASSESSED | 200 | FINANCE, LANDLORD |
| REG-09 | ZONE-KULAI | ASSESSED | 250 | POLICY |
| REG-10 | ZONE-KULAI | ASSESSED | 300 | TECHNICAL |
| REG-11 | ZONE-SEDENAK | IMPLEMENTED | 100 | None |
| REG-12 | ZONE-SEDENAK | RFQ | 150 | None |
| REG-13 | ZONE-SEDENAK | FEASIBLE | 200 | None |
| REG-14 | ZONE-SEDENAK | ASSESSED | 250 | FINANCE |
| REG-15 | ZONE-SEDENAK | ASSESSED | 300 | POLICY, LANDLORD |
| REG-16 | ZONE-SEDENAK | ASSESSED | 100 | FINANCE, POLICY |
| REG-17 | ZONE-SEDENAK | ASSESSED | 150 | FINANCE |
| REG-18 | ZONE-SEDENAK | ASSESSED | 200 | LANDLORD |
| REG-19 | ZONE-SEDENAK | ASSESSED | 250 | POLICY |
| REG-20 | ZONE-SEDENAK | ASSESSED | 300 | TECHNICAL |

## Appendix C — Machine-readable companion contract

`EnerPath_AI_Canonical_Mock_Data.json` is the authoritative typed fixture payload. Import exactly this file (no manual re-keying). It includes public references, three projects and site profiles, 12 bills, geometry, all 15 scenario results and all 25-year timelines, 12-month energy blocks for every scenario, future demand cases, rule checks, financing, quotes, consent, monitoring, review and regional intervention results. JSON `scenarioSnapshots`, `scenarioInputs`, `scenarioResults`, `observationRecords`, `diagnosisEvents`, and `regionalAggregates` follow the original representative contracts, with optional extension fields. This is an offline mock dataset; production integration needs typed validation and access enforcement.

SHA-256 of JSON companion: `f7898c154ed22cf49d0d1e837e83aee601b0eafb82c94fff8b38cc7f7f2ab391`
