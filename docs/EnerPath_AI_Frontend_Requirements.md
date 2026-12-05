# EnerPath AI — Frontend Requirements Specification

**From Land to Low Carbon**  
**Adaptive Renewable Energy Adoption & Regional Planning Platform for Johor**

| Document control | Value |
|---|---|
| Version | 1.0 — proposed frontend implementation baseline |
| Date | 5 December 2026 |
| Competition | Johor Innovation Challenge — Renewable Energy Adoption Pathway |
| Intended readers | Frontend developers, UI/UX designers, coding agents, QA testers, product owners |
| Scope | Interactive web prototype; production integrations are specified as interfaces, not delivered by this document |
| Language | English specification; concise Chinese explanations for major product decisions |
| Priority convention | P0 = required for a coherent interactive prototype; P1 = richer prototype interactions; P2 = production integration/extension |

> **Product thesis:** help a business choose, finance, adopt, monitor and continuously refine a renewable energy pathway, rather than give it a one-time solar recommendation. The primary pilot scenario is manufacturing SMEs in Johor, with Kulai–Sedenak as a proposed regional focus. Developers, landlords, service providers and IRDA analysts are additional stakeholders. No partnership, official eligibility determination, bank approval, live meter connection, or access to restricted government GIS is implied.

> **中文定位：** 一个可以在安装前做能源决策、安装后持续追踪及重新优化的 AI 能源助手。核心是政策、融资、采用障碍与实际表现的闭环；地图和可操作 3D 是交互界面，而不是孤立的展示动画。

## Contents

1. Product objectives and scope
2. Roles and permissions
3. Functional and technical architecture
4. Information architecture, routes and navigation
5. Shared UI design system
6. Detailed page and panel specifications
7. Functional requirements (FR)
8. Frontend calculation and reasoning contracts
9. Frontend state, data models and mock API contracts
10. Non-functional requirements (NFR)
11. Prototype fixtures and demo journeys
12. Validation, testing and acceptance criteria
13. Implementation sequence, definition of done and limitations

---

## 1. Product objectives and scope

### 1.1 Problem-to-feature traceability

| Business pain point | Required frontend capability | Measurable pilot outcome (not a claimed result) |
|---|---|---|
| Business does not know which option fits | Evidence-based assessment, diverse top pathways, trade-off comparison | Assessment-to-feasible-pathway conversion |
| Policies change and eligibility is confusing | Policy panel with dated clauses, version comparison, impact re-evaluation | Number of impacted assessments reviewed |
| Working capital cannot be committed upfront | Loan/PPA/leasing/cash purchase comparison, liquidity guardrail, cash flow stress testing | Financing readiness and financing arranged |
| Bank application is complicated | Document checklist, missing information, share/export financing pack, application tracking | Application completeness, time to financing submission |
| Factory or shop is rented | Lease and consent assessment, landlord proposal, tenant alternatives, split-benefit scenarios | Consent barriers resolved |
| Uncertain physical installation or future development | Clickable GIS, drag-and-drop 3D layout, zoning/shadow conflict overlays | Site feasibility review completion |
| Original plan may become unsuitable after installation | Baseline-vs-actual monitoring, weather-normalised diagnosis, expansion scenarios, human-reviewed revisions | Verified performance, number of accepted evidence-based revisions |
| Commercial confidentiality discourages sharing | Private workspace, explicit consent, aggregate-only regional data | Consent participation and privacy-control verification |
| Regional planners do not know which intervention may help | Adoption funnel, barrier map, counterfactual intervention scenarios | Potential readiness changes, later validated against pilot outcomes |

### 1.2 Primary user journeys

- **Existing Business:** map selection or bill upload → data enrichment → adaptive questions → assessment → top pathways → Energy Studio → financing and ownership resolution → adoption.
- **Future Development:** plot selection → proposed industry and site plan → low/base/high demand scenarios → proposed buildings and conflict detection → renewable-ready designs → investment planning.
- **Existing Installation:** register installed assets or open an adopted project → import actual energy records → compare against original baseline and weather-adjusted expectation → investigate deviations → test alternatives → approve or decline a revised plan.
- **Regional Analyst:** view consented aggregate statistics → inspect barriers by sufficiently large groups → compare hypothetical interventions → export regional summary.

Quick Site Scan is a lightweight entry within Existing Business, not a separate modelling engine. Industrial Park Assessment is a multi-site portfolio view available to authorised developers/operators; Future Development uses the same assessment engine. Existing installations may be imported even if the business did not originally adopt through EnerPath AI.

### 1.3 System boundaries

**Frontend prototype must demonstrate:** interactive screens, shared state, repeatable deterministic example calculations, scenario versioning, dynamic panel updates, map/3D interactions, human decisions, simulated workflow states, transparent data provenance, and realistic handling of missing data and failures.

**Not promised by frontend:** real OCR inference, official policy validation, autonomous financial advice, bank approval, legally binding signatures, electrical/structural engineering design, certified emissions, real-time device access, or actual governmental data transfer. Where a service is not connected, use a clearly marked mock adapter with representative fixtures. Do not create fake successful transactions or show an integration as live merely because a UI exists.

### 1.4 Product success criteria

A reviewer can follow a single project from its original state through a proposed installation, compare options and resolve constraints, then see an actual-performance scenario requiring review. Every key number is traceable to input/assumption/model version. Changing a parameter affects all dependent screens consistently. A regional analyst cannot inspect the underlying private company documents. A new-development project works without a TNB bill. The prototype can be demonstrated without a paid API or network dependency by using local fixtures and a schematic map fallback.

---

## 2. User roles and permissions

| Role | Workspace scope | Main capabilities | Explicit restrictions |
|---|---|---|---|
| Business Owner / Energy Manager | Own organisation and authorised sites | Assess, simulate, choose pathway, upload bills, invite reviewers, monitor, request approval | No other organisation data; no self-issued bank or government approval |
| Business Approver | Assigned organisation/project | Review proposal, approve/reject decision version, request changes | Cannot mark external approvals as verified without evidence |
| Developer / Industrial Park Operator | Authorised portfolio/plots | Future development, multi-building layout, conflict analysis, tenant coordination | No tenant financial data without explicit grant |
| Landlord | Specific shared proposal | View installation proposal, lease-related obligations, approve/decline or request changes | No raw bills or budgets by default; no access beyond grant |
| EPC / Renewable Energy Provider | Assigned RFQ/project | View shared technical scope, submit quotation or site verification | No competing confidential quotes or private enterprise documents by default |
| Finance Partner / Investor | Assigned finance request | View authorised finance pack, request information, record indicative offer or externally confirmed status | No unrelated site records; cannot bypass enterprise consent |
| Policy Administrator | Policy library and rule review | Review policy drafts, clauses, versions, test cases and publication history | No default access to business bills or contracts |
| IRDA Regional Analyst | Approved aggregate datasets | Map, funnel, barriers, intervention simulation, aggregate export | No raw records, exact private site data, or small-cell inference |

**Prototype roles:** use a labelled demo role switcher with independent access contexts; production role changes require authentication and server enforcement. Never represent role switching or client-side guards as production security.

| Action | Business | Approver | Developer | Landlord | EPC | Finance | Policy admin | IRDA |
|---|---|---|---|---|---|---|---|---|
| Edit own assessment | Yes | Read | Own portfolio | No | No | No | No | No |
| Edit scenario/layout | Yes | Read | Own portfolio | No | No | No | No | No |
| Approve internal decision | If authorised | Yes | If authorised | No | No | No | No | No |
| Respond to consent request | Request | Read | If property owner | Assigned | No | No | No | No |
| Submit quote / finance response | Request | Read | Request | No | Assigned quote | Assigned finance | No | No |
| Publish policy rule | No | No | No | No | No | No | Reviewer-authorised | No |
| View aggregate intervention | Own project only | Own project only | Own portfolio only | No | No | No | No | Yes |

---

## 3. System architecture

### 3.1 Functional architecture (IPO + adoption feedback)

```mermaid
flowchart TD
  A[Existing Business / Quick Scan] --> M1[M01 GIS and Site Selection]
  B[Future Development / Portfolio] --> M1
  M1 --> M2[M02 Onboarding and Documents]
  M2 --> M3[M03 Automated Data Agent]
  M3 --> D[Validated Business and Site Profile]
  D --> M4[M04 Energy Intelligence]
  D --> M5[M05 Policy and Conflict Intelligence]
  M4 --> M6[M06 Financial and Pathway Optimisation]
  M5 --> M6
  M6 --> M7[M07 Barrier Resolution]
  M7 --> M8[M08 Interactive Energy Studio]
  M8 --> H{Human decision review}
  H -->|Revise| M6
  H -->|Approve| M9[M09 Adoption and Financing]
  M9 -->|Implemented / imported| M10[M10 Adaptive Monitoring]
  M10 --> X[Diagnose and propose revision]
  X -->|Review evidence and simulate| M8
  M9 -->|Quote or finance change| M6
  M5 -->|Verified policy change| M6
  D --> M11[M11 Privacy and Consent Gateway]
  M9 --> M11
  M10 --> M11
  M11 -->|Permitted aggregate data| M12[M12 IRDA Regional Intelligence]
```

M11 is cross-cutting; the drawing only illustrates representative data paths. Human approval governs adoption and material revisions. Simulation is allowed without approval, but cannot change the installed/committed baseline.

### 3.2 Logical module ownership

| Module | Owns | Does not own |
|---|---|---|
| M01 GIS Intelligence | Site/plot selection, map layers, geospatial metadata | Official planning decisions |
| M02 Smart Onboarding | Forms, documents, upload/review UI | Claims that mocked OCR is real |
| M03 Automated Data Agent | Acquisition tasks, evidence, missing questions | Inventing ownership or private data |
| M04 Energy Intelligence | Demand profile, generation, energy balance | Policy approval or bank terms |
| M05 Policy & Conflict | Versioned eligibility, spatial checks, citations | Unreviewed legal rules as facts |
| M06 Financial & Pathway Optimisation | Candidate comparisons, financial model, constraints | Guarantee of ROI or financing |
| M07 Barrier Resolution | Blocker dependency graph, resolution options | Removing blockers without evidence |
| M08 Energy Studio | Scenario editing, 3D, timeline, comparison | Directly committing or purchasing assets |
| M09 Adoption & Financing | Requests, offers, decisions, implementation and reports | External approvals without evidence |
| M10 Adaptive Energy | Observations, anomalies, diagnosis, proposed revisions | Silent baseline overwrite or self-training |
| M11 Private Intelligence | Consent, data scope, audit and aggregation policy | Sharing raw data with regional views |
| M12 IRDA Intelligence | Aggregate regional views and intervention scenarios | Predicting guaranteed policy adoption outcomes |

### 3.3 Proposed frontend technical architecture

```mermaid
flowchart TD
  U[Browser: React + TypeScript] --> R[Router / role-aware layouts]
  R --> P[Feature pages and panels]
  P --> S[Project and scenario state]
  P --> Q[Query cache / service hooks]
  S --> C[Pure calculation and validation domain]
  P --> V[Visualisation adapters]
  V --> G[MapLibre / deck.gl]
  V --> T[React Three Fiber / Three.js]
  V --> E[ECharts]
  Q --> A[Typed service interfaces]
  A --> M[Mock adapters + local fixtures]
  A -. future .-> F[Authenticated backend API]
  F -. future .-> B[Private storage / database / policy engine]
  S --> L[Demo-only local persistence of non-sensitive state]
```

| Layer | Proposed technology | Responsibility |
|---|---|---|
| App shell | React, TypeScript, Vite, React Router | Routes, layouts, guards, error boundaries |
| UI | Tailwind CSS, accessible component primitives (e.g. shadcn/ui), Lucide icons | Consistent responsive components |
| Domain state | Zustand or equivalent typed store | Active project, drafts, scenario selection and UI preferences |
| Server-state abstraction | TanStack Query or equivalent | Queries, mutation status, cancellation, retries, cache invalidation |
| Forms | React Hook Form + Zod or equivalent | Validation, conditional fields, review forms |
| Regional GIS | MapLibre GL JS; optional deck.gl | Map layers, selection, extrusion, regional overlays |
| Local site 3D | Three.js + React Three Fiber + Drei | Geometry, camera, selection, transform, overlays |
| Geometry | Turf.js and small local geometry utilities | Polygon checks and map area estimates |
| Charts | Apache ECharts or accessible equivalent | Finance, monitoring, interval loads, adoption funnel |
| Prototype data | JSON/TypeScript fixtures + mock service adapter | Repeatable offline demonstration |
| Tests | Vitest, React Testing Library, Playwright | Domain, components, journeys |
| Future API boundary | Typed REST adapters to FastAPI or equivalent | Real OCR, resource models, policy, optimisation, auth, persistence |

Package names and stack are implementation recommendations, not a mandate to install a particular version. Pin compatible versions and document licenses. For the frontend-only phase, no paid cloud service or credentials should be required. Do not put backend private keys, privileged API keys, or bank credentials into client code.

### 3.4 Suggested repository structure

```text
src/
  app/                     # router, providers, layouts, error boundary
  components/
    ui/                    # buttons, inputs, cards, dialogs, tabs
    layout/                # app shell, breadcrumbs, project switcher
    evidence/              # provenance, clause link, data quality
    feedback/              # skeleton, toast, error, empty, stale
  features/
    auth/                  # demo roles / future auth boundary
    overview/
    gis/
    assessment/
    energy/
    policy/
    finance/
    blockers/
    studio/                # local 3D scene, panels, timeline
    adoption/
    monitoring/
    copilot/
    reports/
    privacy/
    regional/
    policy-admin/
  domain/
    energy/                # pure calculations, units, energy balance
    finance/               # cashflow, tariff, comparison
    policy/                # tri-state checks, versioned rules
    optimisation/          # candidate generation/ranking adapter
    geometry/              # layout validation, conflict analysis
    monitoring/            # residuals, trigger rules, diagnosis
    privacy/               # aggregate-only DTOs, consent rules
  services/
    contracts/             # service interfaces, schemas
    mock/                  # deterministic scenario services
    http/                  # future authenticated API adapter
  stores/                  # project, scenario, UI state
  fixtures/                # fictional sites, bills, policies, readings
  assets/                  # licensed local maps/icons/models
  i18n/                    # EN, BM dictionaries, optional ZH
  tests/                   # unit and integration helpers
public/
  demo/                    # non-sensitive example documents only
e2e/                       # Playwright flows
```

Avoid duplicated business calculations in page components. For example, the Energy Studio KPI, finance comparison and report preview must consume the same scenario result object, not separately calculate savings.

### 3.5 Data flow and recalculation contract

```mermaid
sequenceDiagram
  actor User
  participant UI as Energy Studio
  participant State as Scenario Store
  participant Engine as Assessment Adapter
  participant Panels as KPI / Policy / Finance / Blockers
  User->>UI: Change roof layout / ownership / budget
  UI->>State: Update draft + increment revision
  State->>Engine: Evaluate immutable input snapshot
  Engine-->>State: Result + evidence + revision ID
  State->>State: Reject stale responses
  State-->>Panels: Publish one consistent result
  Panels-->>User: Show changes and next action
  User->>UI: Save revision or discard
```

- During dragging, update preview geometry immediately; debounce expensive recalculation, evaluate on drag end, and mark interim results as preview.
- Until a new result arrives, show the last result with a visible “Recalculating — previous values” label. Never present old policy states as if they match new parameters.
- Evaluation failures keep the previous committed result, show retry, and prevent approval of the unevaluated draft.
- Save a scenario snapshot with input, result, assumption IDs, policy version, tariff version, calculation version and timestamp. Do not mutate saved snapshots in place.

---

## 4. Information architecture and route map

| Route | Screen | Main audience | Default |
|---|---|---|---|
| `/` | Landing / product introduction | Public | Entry |
| `/demo` | Guided demo and role selection | Reviewer | Demo launch |
| `/app` | Overview | Business/developer | Main landing after login |
| `/app/projects` | Project portfolio | Business/developer | Search/select/create |
| `/app/explore` | Explore Johor | Business/developer | GIS workspace |
| `/app/projects/:id/assessment` | Smart Assessment | Business/developer | Wizard |
| `/app/projects/:id/assessment/review` | Evidence Review & Energy Assessment | Business/developer | Data review |
| `/app/projects/:id/studio` | Energy Studio | Business/developer | Top pathways + 3D |
| `/app/projects/:id/studio/compare` | Scenario Comparison | Business/approver | Saved versions |
| `/app/projects/:id/policy` | Policy Centre | Business/developer | Eligibility and updates |
| `/app/projects/:id/finance` | Finance Hub | Business/finance authorised | Comparison |
| `/app/projects/:id/adoption` | Adoption Workspace | Business/approver | Milestones |
| `/app/projects/:id/monitor` | Energy Monitor | Business/developer | Actual vs predicted |
| `/app/projects/:id/monitor/review/:eventId` | Diagnosis & Revision Review | Business/approver | Human review |
| `/app/projects/:id/reports` | Report Centre | Business/approver | Report list |
| `/app/privacy` | Privacy & Settings | Business/developer | Consent and audit |
| `/shared/:shareId` | Scoped stakeholder proposal | Landlord/EPC/finance/approver | Read or respond |
| `/regional` | IRDA Regional Overview | IRDA | Aggregate dashboard |
| `/regional/map` | Regional Energy Map | IRDA | Aggregate map |
| `/regional/interventions` | Intervention Lab | IRDA | Scenario controls |
| `/regional/development` | Development Portfolio | IRDA/authorised developer (distinct scopes) | Planning |
| `/admin/policies` | Policy Administration | Policy admin | Review queue |
| `/admin/policies/:id` | Policy version review | Policy admin | Source and tests |

AI Copilot is a context-aware drawer accessible on authorised business pages; optional dedicated expanded conversation view. It is not required to navigate away from Studio or Monitor to ask a question. Routes are proposed and can be grouped; user-facing navigation should remain compact.

### 4.1 Shared shell

Desktop sidebar: Overview, Projects, Explore Johor, Assessment, Energy Studio, Policy Centre, Finance Hub, Adoption, Energy Monitor, Reports, Privacy. Regional and policy-admin workspaces use separate shells or permission-filtered navigation. Top bar: current organisation/project/site, mode, data freshness, notifications, language, user/demo role menu. A persistent Copilot trigger sits at bottom right without covering important controls.

Project-scoped routes without a selected project show a project picker rather than loading random demo data. Direct links must restore the project and scenario after refresh when authorised; invalid links show a friendly error. On mobile, replace the sidebar with a drawer, collapse panels into tabs or sheets, and provide an accessible 2D/text fallback for complex 3D.

---

## 5. UI design system and interaction standards

### 5.1 Visual direction

- Regional map and Energy Studio: professional dark GIS workspace, charcoal/slate surfaces, muted map background, cyan/green energy accents, amber warnings, strong contrast.
- Assessment, Finance, Adoption and Reports: clean enterprise forms, neutral surfaces, readable tables; dark/light support optional but consistent.
- Avoid marketing-style oversized cards on dense planning pages. Keep typography and status hierarchy clear. Use colour together with icons and text, never colour alone.
- Suggested tokens: `--surface`, `--surface-raised`, `--border`, `--text`, `--muted`, `--accent`, `--success`, `--warning`, `--danger`, `--info`. Use 4/8 px spacing rhythm and consistent focus styles.
- Locale: English default, Bahasa Melayu P1, optional Chinese P2. Use `en-MY` currency formatting, RM, localised dates and consistent kW/kWp/kWh/MWh units. Store timestamps in UTC; display Asia/Kuala_Lumpur where appropriate.

### 5.2 Reusable components

| Component | Required props/behaviour |
|---|---|
| `EvidenceBadge` | Verified / Estimated / Assumed / Missing; source/date/verification detail on click |
| `DataFreshness` | Observed date, last fetched date, stale threshold, source mode |
| `MetricCard` | Value, unit, period, source status, comparison delta, formula tooltip |
| `EligibilityStatus` | Eligible / Conditional / Insufficient evidence / Ineligible; icon, rule trace |
| `PathwayCard` | Objective, technology/scheme/financing/ procurement/incentives, metrics, blockers, select |
| `ScenarioSelector` | Original, current draft, saved versions; clear unsaved indicator |
| `AssumptionEditor` | Value, unit, source, original value, allowed range, reset |
| `ChangeExplanation` | Before/after input, affected metrics, relevant rule, remaining unknowns |
| `ApprovalDialog` | Exact version, assumptions, risks, required reviewer, decision reason |
| `DocumentViewer` | Safe preview, extracted fields, confidence/evidence, original vs corrected values |
| `BlockerCard` | Severity, blocking dependency, owner, required evidence, alternatives, action |
| `WorkflowTimeline` | Step status, owner, dependency, evidence, date, next action |
| `ChartWithTable` | Accessible chart plus data table and units |
| `MapLegend` | Layers, symbols, date/license, source availability |
| `SimulationBanner` | Mock/estimated/conditional label with limitations; not dismissible when necessary |
| `ConfirmShareDialog` | Recipient, exact fields/files, purpose, expiry, consent receipt |

### 5.3 Global UI states

Every data-backed screen must handle idle, loading, success, partial data, empty, stale, unauthorised, unavailable/offline and error. Use explicit actions (retry, upload evidence, choose manual fallback, change filter), not blank cards. Long processing has cancellable progress with step labels; no fake percentages if progress is indeterminate. Destructive actions require confirmation. Keyboard focus is restored after modal close. Reduced-motion users can disable 3D transitions and flow animation.

---

## 6. Detailed page and panel requirements

### 6.01 Landing, guided demo and authentication shell

**Purpose:** communicate the three core adoption barriers and start the correct workflow.

**Layout:** headline, short product explanation, Existing Business and Future Development entry cards, pilot context, three core value cards (policy, finance, continuous adaptation), demo and login actions. Demo page offers Existing SME, Future Development, Installed System and IRDA examples; reset clears only demo session data after confirmation.

**Interaction:** selection creates or loads a labelled sample project; Guided Tour stepper highlights real working controls, supports next/back/skip/restart and does not automatically approve a decision. Login/role menu clearly marks prototype mode and never asks for real bank credentials. Production auth is a future integration.

**Acceptance:** a first-time user reaches assessment or a seeded scenario in at most three navigation actions from the demo launcher; sample data cannot be mistaken for a live enterprise account.

### 6.02 Overview and project portfolio

**Layout:** top cards (annual demand, verified renewable contribution, estimated savings, adoption readiness); project list; current next action; recent events and data freshness; upcoming lease/policy/finance reminders; performance mini-chart for installed sites. Filter by mode, status, site and last updated. Display predicted and actual KPIs separately.

**Panels:**
- Project card: organisation, site label, assessment mode, lifecycle stage, last updated, owner, evidence count and blockers.
- Action inbox: approval requests, data missing, financing document request, policy review, anomaly review.
- Original vs current scenario summary: baseline version, selected scenario, committed version, draft status.
- Notification centre: event type, affected project, source, date, read/unread and deep link.

**Interaction:** open project; create project; archive non-active demo projects with confirmation; sort/filter; mark notifications read; select next action. Portfolio totals cannot sum incompatible units or duplicate projects; unknown values remain unknown.

### 6.03 Explore Johor — GIS workspace (M01)

**Desktop layout:** left search/filter panel (approx. 280 px), central full-height map, right selected-site panel (approx. 320 px), bottom legend and attribution. Collapsible panels and fullscreen map. On narrow screens, selection details become a bottom sheet.

**Map features:** base map, optional satellite only if licensed, 2D/3D toggle, pitch/rotate/zoom, compass, layer toggles, extent reset, search by location or project, select existing building, draw/edit site polygon, select or draw proposed plot, portfolio multi-select, measure area, clear selection, save site. Real and fictional geometry are visually distinct (e.g. solid vs dashed outlines).

| Layer | Content and behaviour |
|---|---|
| Existing buildings | Building footprints; tooltip footprint ID, estimated area, source date |
| Development plots | Verified developer-provided polygons where authorised; otherwise explicitly simulated plots |
| Proposed developments | Draft geometry, stage, estimated height, planned use |
| JS-SEZ / industrial zones | Licensed boundaries or schematic layer; no exact membership assertion without data |
| Solar resource | Yield/irradiance raster or sample grid; legend and source resolution |
| Land use / zoning | Available authorised layer; unknown when unavailable |
| Flood / environmental | Authorised hazard overlay; not a guarantee of safety |
| Adoption progress / barriers | Aggregate regional data only when role permits |

**Selected site panel:** site name, mode, coordinates or approximate location, footprint/plot area (m²), source, planning status, optional roof usable area, proposed height, resource estimate, related authority only when known, missing evidence, CTA “Start assessment” or “Open existing project”. Manual polygon selection is available if footprint service fails. Unknown height remains unknown; schematic 3D uses an explicit assumption.

**GIS safety:** do not scrape restricted maps or package unlicensed imagery. Local offline geometry fallback must be labelled schematic, not presented as a real cadastral map. Preserve attribution. GIS area is not certified roof area or ownership proof.

**Acceptance:** selecting a feature populates the correct project, switching layers does not reset unrelated state, and a future plot routes to Future Development without requiring a bill.

### 6.04 Smart Assessment — shared wizard (M02–M03)

**Stepper:** 1 Site & mode → 2 Documents → 3 Business operations → 4 Financial & ESG goals → 5 Automated enrichment → 6 Evidence review. Support save-and-resume, back navigation, conditional required fields, skip optional steps and clear progress labels.

| Step | Existing Business | Future Development |
|---|---|---|
| Site | Existing footprint/manual selection, ownership | Plot, proposed area, floor/roof assumptions, stage |
| Documents | TNB bill, meter CSV, lease, ESG letter, existing system | Masterplan/site plan, proposed use, optional concept documents |
| Operations | Industry, hours, shifts, seasonal pattern, MD if known | Planned industry, occupancy/commissioning date, low/base/high load |
| Finance | Budget, available cash, reserve, preference, lease tenure | Development budget, funding assumptions, staged construction |
| Goals | Renewable target, deadline, priority weights | Renewable-ready target, target operational date |
| Review | Actual vs estimated evidence | Projected vs assumed evidence |

**Document panel:** drag-drop/file browse; camera capture where permitted; file type/size validation; upload list with per-file status; cancel, retry, delete; safe preview; extracted fields table with original/corrected value, unit, source page, confidence/status, and user-confirmation control. Mock OCR displays “Demo extraction” and never invents results for arbitrary files. Allow manual entry if camera/OCR unavailable. Do not persist user-uploaded confidential files in browser localStorage.

**TNB fields:** account reference masked, billing period, tariff label/version if known, total import kWh, billed amount, maximum demand when applicable, tariff/energy/demand charges when available, taxes/fees, export credit and exported energy if available. Total bill alone is insufficient for time-of-use or demand analysis. Unknown historical fields must not be converted to zero.

**Adaptive questioning panel:** ranked missing questions with reason and affected pathways. Examples: ownership → consent/lease term if rented; account structure → GET eligibility review; operating hours → load estimate; feedstock only if relevant; funding type → documents after user opts in. User may select unknown; engine retains conditional alternatives. Show question completion and unresolved high-impact evidence rather than an arbitrary confidence percentage.

**Automated acquisition panel:** individual task cards (bill extraction, location matching, footprint, solar/weather data, zone layer, policy source, industry assumption). Status queued/running/complete/failed/not available/needs review. A task shows source, date, method and data status. Provide retry and manual override; overrides record reason and origin.

### 6.05 Evidence Review and Energy Assessment (M03–M04)

**Panels:** evidence table with filters by status and category; data coverage summary; conflict resolution between extracted and manually supplied values; actual and estimated demand chart; hourly/half-hourly profile with assumed profile banner; resource cards for solar/wind/biomass/biogas/hydro when relevant; potential installable area with bounds; current tariff and bill decomposition; candidate technology feasibility matrix; assessment readiness checklist.

**Interactions:** edit evidence fields; confirm extraction; resolve conflicting values; select low/base/high projected demand; view source; request missing input; re-run assessment; proceed to Studio even if some evidence is missing, provided conditional estimates are clearly labelled. Block hard commitment when critical evidence is absent, not exploratory simulation.

**Candidate outcomes:** viable for further assessment, conditional, insufficient evidence, or ruled out with reason. Include rooftop/ground/carport solar, other renewable technologies where inputs support them, energy storage as complementary technology, and green procurement as a contractual pathway. No arbitrary fabricated generation for unsupported technologies.

### 6.06 Energy Studio — flagship interactive page (M06–M08)

**Purpose:** a unified decision workspace, not a collection of disconnected calculators. Initial view is the original factory/site with no proposed assets. Existing installed assets remain visible and locked as installed state; a future-development site may begin as empty land or a user-supplied proposed building.

**Desktop wireframe (schematic):**

```text
┌─────────────────────────────────────────────────────────────────────────────────────┐
│ Project / Site ▾   Original | Draft | Saved ▾   Data status   Save  Compare  Brief  │
├─────────────────────────────────────────────────────────────────────────────────────┤
│ Capacity kWp │ Annual generation │ Self-use / RE share │ Net cost │ CO₂ │ Readiness│
├───────────────────┬───────────────────────────────────────┬─────────────────────────┤
│ PATHWAYS          │ 3D SITE VIEW                          │ DECISION PANELS          │
│ Original baseline │ Orbit / Pan / Zoom / Fit / Select      │ Policy | Finance         │
│ Top 1 Overall     │ Before/After | 2D/3D | Conflict        │ Blockers | Roadmap       │
│ Top 2 Low capital │                                       │                         │
│ Top 3 RE target   │      Factory / land / proposed assets  │ Eligibility + source     │
│ Other assessed ▾  │      Drag / resize / inspect equipment │ or cashflow comparison   │
│ Objectives ▾      │      Energy flow and shadow overlays    │ or next actions          │
│                   │      Selected object inspector          │                         │
├───────────────────┴───────────────────────────────────────┴─────────────────────────┤
│ Daily time 00:00–23:30  |  Lifecycle Year 0–25  |  Low / Base / High  |  Play / Pause│
│ Current vs simulated output / cumulative cashflow / milestones / why result changed  │
└─────────────────────────────────────────────────────────────────────────────────────┘
```

Suggested desktop split 22% / 50% / 28%, adjustable or collapsible. The viewport must remain visible while right panels scroll; the bottom timeline should not obscure the scene. Fullscreen studio available. Tablet/mobile: pathway drawer, viewport, panel tabs and stacked timeline; accessible capacity/geometry inputs provide alternatives to pointer dragging.

#### 6.06.1 Header and KPI row

- Project/site selector, assessment mode, active scenario/version, save status, last evaluation time, evidence status, reset draft, save as version, compare, export brief, open Copilot.
- KPI row: proposed DC capacity kWp, AC capacity kW if known, annual generation kWh/MWh, annual self-used generation, export/curtailment, renewable electricity contribution, annual gross avoided bill, annual net cash flow, estimated emissions impact and readiness conditions. Show selected period/year explicitly.
- Delta badges compare against the original baseline or a user-selected saved scenario; no percentage delta when denominator is zero. Distinguish total consumption from grid import reduction.

#### 6.06.2 Left panel — Pathways

- Original baseline card: current supply, existing installed capacity, baseline energy cost. Not counted in top three.
- Ranked pathway cards: Best Overall Fit, Lowest Upfront Capital, Highest Renewable Adoption (or other declared user objective). Each shows technology, policy mechanism, financing, procurement, incentives, cost/benefit, evidence status and blockers.
- Clicking a pathway creates or switches a draft scenario and renders the corresponding proposed assets. For procurement-only scenarios show certificate/contract flow, not a fictional direct physical solar connection.
- Expand “Other assessed pathways” with reason for exclusion, conditional alternatives and missing inputs. Return fewer than three if insufficient viable candidates; clearly separate exploratory conditional paths.
- Objective controls: budget, renewable target, time horizon, cost/risk preference, target date; apply and re-rank. Manual capacity editing does not silently change objective preference.

#### 6.06.3 Central 3D viewport — object model and interactions

| Interaction | Expected response |
|---|---|
| Select recommendation | Render appropriate proposed equipment with short optional transition; original assets remain distinct |
| Orbit / zoom / pan | Smooth camera, fit scene, reset viewpoint, top/isometric views |
| Select equipment | Outline selected object; inspector shows ID, type, capacity, cost estimate, orientation, source and validation |
| Drag equipment or layout block | Preview placement; snap to configured grid; validate on movement and commit on release |
| Resize installation polygon | Recompute usable layout/capacity; preserve boundary and setbacks |
| Rotate solar layout | Update orientation and yield assumption; show model limitation |
| Add/remove proposed assets | Recompute draft; destructive removal confirms if needed; installed assets not removed without separate planned decommission scenario |
| Undo/redo | Restore previous draft edits and recompute, not committed history |
| Toggle before/after | Compare same camera position; baseline versus draft |
| Toggle overlays | Roof zone, obstacles, shadows, land conflict, energy flow, evidence |
| Inspect invalid placement | Highlight offending object, reason, correction; reject hard-invalid commit |
| Switch to 2D | Same selected asset and scenario, editable numeric position/capacity controls |

3D scene entities: ground/plot, buildings, roof surfaces, obstacle polygons, solar panel groups, inverter, optional battery cabinet, carport or ground array, grid connection schematic, proposed development buildings. Use geometry from footprint extrusion when possible; no claim of engineering-grade reconstruction. Mark installed, proposed, conditional, invalid and removed states using both style and label. Use instancing for repeated panels and simple models for performance.

**Inspector:** object name/ID; installed/proposed status; quantity, module rating, DC capacity, inverter AC capacity; position, orientation and area; site constraints; energy contribution estimate; cost; source; delete or reset proposal action. Invalid drag snaps back or remains an explicitly invalid uncommittable draft. The drag model and capacity slider must not disagree.

#### 6.06.4 Right panel — Policy tab (M05)

Sections: overall screening status; policy cards with authority, version/effective dates, applicability and required evidence; rule trace (condition, actual value, expected value, result); programme compatibility; planning/ownership/technical constraints; policy change alert; source document and clause link; review disclaimer. Four statuses: Eligible under verified screening rules, Conditional, Insufficient Evidence, Ineligible. Separate readiness from official approval.

Switching Owned → Rented with no consent changes installation to conditional/blocked-for-commitment, updates overlay and blocker list, and recalculates available candidate ranking. A user can still explore the hypothetical layout. Switching back restores the valid scenario only after reevaluation. An expiry date beyond verified policy coverage excludes unconfirmed incentives from the base forecast and allows an explicitly labelled sensitivity case.

#### 6.06.5 Right panel — Finance tab (M06)

Show upfront cost, available working capital/reserve, financing gap, annual net benefit, monthly loan repayment, payback, NPV/IRR if mathematically valid, lifetime cost, contract term, conservative cash flow. Tabs or compact comparison for cash purchase, loan, PPA, lease, procurement and phased installation. Use cost categories and contract assumptions. Link “Open Finance Hub” to expanded view. No payback for procurement-only or zero-upfront model unless a defined comparable investment metric exists; show N/A with reason. Quote-based results are distinguishable from indicative assumptions.

#### 6.06.6 Right panel — Blockers tab (M07)

List blockers with severity, scope, dependency, evidence required, owner and next action. Provide “Resolve”, “Simulate if resolved” and “Explore alternative” actions. For consent, create proposal draft or simulate hypothetical consent without marking actual consent granted. For budget, test loan/PPA or smaller layout. For site conflict, locate geometry in viewport. For financing rejection, reopen alternatives. Show which blocker remains after an alternative is selected.

#### 6.06.7 Right panel — Roadmap tab (M09)

Display ordered milestones with dependency-aware states: assessment, site verification, property consent, RFQ, quotation review, financing arrangement, internal approval, regulatory requirements, contract, installation, commissioning, monitoring. Each milestone includes owner, due date if known, evidence, next action and reason if blocked. An approved internal decision does not imply external permissions. “Open Adoption Workspace” preserves project/scenario context.

#### 6.06.8 Additional expandable panels

- **Assumptions:** tariff components, yield, degradation, maintenance, discount rate, cost, self-consumption profile, demand growth, contract term; original/default/user override values; reset and apply.
- **Evidence / provenance:** source per metric, raw vs transformed value, date, model version, limitations, edit/verify action.
- **Change explanation:** exact changed inputs, delta in metrics, eligibility and blockers, reasons including uncertainty.
- **Conflict inspector:** conflict type, affected geometry, severity, estimated yield impact, recommended alternative, verification requirement.

#### 6.06.9 Bottom timeline — daily and lifecycle

Daily timeline: 00:00–23:30 at 30-minute intervals (or available dataset resolution). Display solar output, site demand, grid import/export, battery charge/discharge if modelled, and curtailment. Play/pause, speed optional, selected time label, current power units kW. Do not imply live sensor data when using a simulated profile. Sun/shadow calculations use date, latitude, longitude and geometry when available; otherwise clearly labelled illustrative shadows.

Lifecycle timeline: Year 0–25, markers for commissioning, loan completion, contract/lease expiry, maintenance, replacement and proposed expansion. Change year updates annual and cumulative financial/energy metrics and relevant asset status. For Future Development show draft construction stages driven by user-entered milestones. Conservative/Base/Optimistic controls adjust documented assumptions, not just colours. Forecast uncertainty bands or low/base/high ranges are scenarios unless a validated probabilistic model supports statistical intervals.

#### 6.06.10 Compare, save and commitment

- Compare up to three saved scenarios side-by-side with same evaluation horizon, consistent assumptions and clearly indicated differences; baseline optionally pinned.
- Save named immutable snapshot; duplicate to edit; restore to draft; compare by version. Record model/policy/tariff IDs and data provenance.
- “Choose preferred pathway” creates decision review draft. “Approve decision” only for authorised role after checklist and reason; no external application/contract is triggered automatically.
- Export one-page brief from exact version; include assumptions and unresolved blockers. Draft exports marked draft.

**Studio acceptance:** initial factory has no proposed panels; selecting solar visibly creates them; dragging or numeric resizing changes capacity and dependent metrics; a rental toggle affects policy and blockers; the selected year changes metrics consistently; saving a scenario preserves previous values; all actions work without external APIs in demo mode.

### 6.07 Policy Centre and conflict intelligence (M05)

**Layout:** top summary of eligible/conditional/unknown/ineligible checks; left policy catalogue filters (programme, authority, jurisdiction, technology, validity date); central policy cards or version table; right source/rule detail; separate impact and conflict tabs.

**Policy coverage design:** Solar ATAP, SELCO, legacy NEM, GET/Greenpath, CRESS, FiT, PPA/leasing commercial rules, GITA/GITE, green financing/GTFS, applicable tariff schedules, local authority and land planning. Regional development blueprints are contextual guidance, not necessarily binding law. Treat actual rates, thresholds, compatible schemes and validity as externally verified configuration, not hardcoded UI truths.

**Version flow:** detect or load new policy fixture → compare clause text and structured rules → show pending review → reviewer accepts/rejects after test → publish version → list affected scenarios → mark stale evaluation → user opens revised analysis. Existing signed arrangements require transition/contract review, not retroactive automatic changes. No unverified AI extraction can produce an official eligible status.

**Conflict view:** proposed building shadows existing solar, roof obstacles, out-of-bounds geometry, land use mismatch, known flood-risk intersection, insufficient data. Map and 3D highlight affected geometry. Distinguish hard geometric invalidity, preliminary risk and missing evidence. Compare alternative building height/position, before/after yield impact only if model supports it. No official approval claims.

**Policy admin:** review source link, title, authority, clause, version, validity, diff, rule expression, tests, reviewer notes and audit. Publish disabled until required review evidence/tests are present in demo workflow. Provide rollback by version (new record, not deleting history).

### 6.08 Finance Hub (M06, M09)

**Purpose:** answer whether the company can afford the pathway before it commits, not merely whether theoretical payback is attractive.

**Layout:** site/scenario header; top metrics (project CAPEX, available deployable cash, reserve, funding gap, annual net benefit, monthly debt service); financing model tabs; comparison table; 25-year cashflow chart; application readiness and quote panels.

| Panel | Fields and interactions |
|---|---|
| Working capital | Available liquid funds, required operating reserve, maximum cash commitment; editable units and source; warn if reserve breached |
| Financing comparison | Direct purchase, loan, PPA, leasing, staged installation, owner co-investment; same site and horizon; toggle eligible candidates |
| Loan simulator | Principal, down payment, rate type, annual interest, tenure, fees, grace period only if model supports it; repayment and monthly net cashflow |
| PPA / leasing | Upfront fees, agreed price/rent, escalator, minimum purchase, contract duration, O&M responsibility, end-of-term assumption |
| Tariff and credit | Tariff components, avoided energy rate, applicable export-credit rules, source date, credit caps and uncertainty |
| Tax incentives | Programme, eligible expenditure, taxable income assumptions, validity and evidence; scenario excluding unconfirmed incentive by default |
| Financial forecast | NPV, IRR (if defined), simple payback, cumulative cashflow, debt service, lifecycle cost, sensitivity chart |
| Stress test | Low irradiation, demand decrease/increase, rate increase, installation cost overrun, maintenance/replacement, contract expiry |
| Funding sources | Filterable illustrative or verified institution/programme directory; source and update date; no endorsement or confirmed offer implied |
| Financing readiness | Checklist of required evidence, missing fields, status, owner, deadline, export pack, request review |

**Loan workflow:** Not started → Draft → Missing documents → Ready for submission → Submitted (demo or external evidence) → Under review → Additional documents requested → Indicative offer → Approved/Declined (external evidence required) → Accepted/Withdrawn. Do not let an AI message set a loan to approved. For prototype, allow explicit demo-state transitions with fixture evidence and conspicuous simulated status. An accepted financing offer is different from funding disbursement.

**Bank documents:** configurable checklist for company registration, authorised signatory, relevant bank statements/financial statements, project quotation, technical proposal, projected cashflow, applicable scheme evidence and lender-specific requirements. Do not claim a universal mandatory checklist. Bank packs exclude raw sensitive documents unless explicitly selected for sharing. Show consent, recipient and status of each shared item.

**Quotation intelligence:** upload quote, extract capacity, equipment, price, taxes, maintenance, warranties, payment schedule, exclusions, estimated yield, contract duration and expiry. Compare only normalised units and comparable scope; missing values remain missing. View original excerpt, edit extracted values, tag quote as confirmed, choose for recalculation. For PPA, normalise energy purchase obligations; do not rank solely by headline rate. Flag inconsistent scope/capacity and require review. Real provider directories may be linked with source date; demo providers must be fictional.

**Acceptance:** reducing available cash or increasing reserve produces a funding gap; adjusting interest changes debt service and net cashflow; an indicative quote changes draft economics without changing committed baseline; declining financing generates alternatives; export uses the chosen scenario revision and verified/assumed labels.

### 6.09 Adoption Workspace (M07, M09)

**Layout:** header selected scenario and approval status; dependency-aware milestone board (list/kanban); action inbox; stakeholder cards; document/evidence drawer; activity log. Provide a compact readiness summary showing completed/required checks, not invented success probabilities.

| Workstream | Main actions and states |
|---|---|
| Internal approval | Request review → comments → approve/reject exact version → resubmit if revised |
| Property consent | Draft proposal → share with landlord → pending → requested changes → approved/declined with evidence |
| Site inspection | Request inspection → scheduled → report received → pass/conditional/fail; link findings to draft |
| RFQ | Draft scope → choose providers → preview data → share/export → await quote → compare |
| Financing | Open Finance Hub, checklist, requests, indicative offers, externally evidenced decision |
| Regulatory | Applicable requirements, authority, source, documents, status, dates; mark external approval only with evidence |
| Contract | Review commercial terms, signatures recorded from evidence; not an e-signature service |
| Installation | Planned, underway, completed, commissioned; asset data, dates and proof |
| Verification | Import actual readings and compare with approved baseline |

**Landlord proposal view:** property/project summary, planned equipment and installation zones, expected disruptions, roof access, lease term, ownership, maintenance/insurance responsibilities, end-of-lease removal/restoration, potential benefits and risks, requested consent and questions. Show which fields are explicitly shared. Landlord can approve/decline/request modification only in assigned proposal context. Approval must refer to exact scenario version; layout changes can invalidate earlier consent depending on scope. Do not disclose private working capital or full bills by default.

**RFQ view:** generated technical scope, site information, capacity range, expected energy profile, required warranties/service, commercial model preference, quote deadline, attachments, selected recipients. Preview redactions; send only through connected/authorised integration, otherwise download or simulate handoff. Track quote status separately from actual communication.

**Human review:** every material change after approval creates a new draft and a review request. Provide diff, rationale, data changes, financial impact, policy impact, remaining blockers, alternative of doing nothing, reviewer decision and audit record. Rejecting a revision keeps current approved/installed state intact. Approval of a proposal does not equal contract signature or installation.

### 6.10 Energy Monitor — continuous lifecycle (M10)

**Purpose:** retain value after adoption; distinguish changed conditions from genuine underperformance and model error.

**Layout:** installed project selector; observation time range; last data sync/status; metric row; predicted-vs-actual chart; weather/demand charts; diagnosis inbox; asset and contract timeline; candidate revision panel.

| Panel | Required detail |
|---|---|
| Data import | Manual bill entry, uploaded monthly bills, inverter export, meter CSV, optional future device adapter; source and timestamp |
| Baseline | Original approved version, expected production/cost, assumptions and approval date; immutable |
| Actual performance | Measured generation, grid import/export, site consumption when measured, actual bill, missing intervals |
| Weather-adjusted expectation | Model adjusted to observed irradiation/temperature where available; uncertainty and methodology |
| Deviation analysis | Actual vs original, actual vs weather-adjusted, absolute/percentage difference, sample coverage |
| Weather | Observed conditions vs forecast; source date; distinguish measured weather and regional estimates |
| Demand growth | Consumption, operating shift change, added machinery, expansion plans; low/base/high future demand |
| Asset performance | Capacity, commissioning date, inverter data, maintenance status, alarms if observed |
| Event feed | Policy/tariff update, finance/contract expiry, outage, anomaly, data stale, expansion request |
| Revision candidates | Maintain, wait for data, inspect/clean/repair, reschedule load, storage, expand, change procurement, other financing |

**Import validation:** detect duplicate periods, timezone, units, negative/impossible values, missing intervals and overlapping records; allow correction or exclusion with reason; no interpolation without explicit status. Imported bill data cannot prove PV generation unless generation measurement exists; distinguish grid import from total demand. Never label monthly upload as live monitoring.

**Trigger policy:** thresholds configurable per site and sampling cadence. Demo default: a sustained weather-adjusted residual outside an illustrative ±10% band for two comparable monthly periods creates a review event, not a confirmed fault; daily/interval monitoring uses separate configured thresholds. A single severe safety/asset alarm may warrant professional inspection immediately, if observed. Short-term weather changes alone do not trigger expansion. If data coverage inadequate, show insufficient evidence and recommend acquiring data.

**Diagnosis view:** original expectation; weather-adjusted expectation; actual; explanatory evidence; residual; possible causes ranked by evidence (weather, demand shift, curtailment, equipment, shading, data quality, model error); evidence still required; proposed next actions; no guaranteed weather recovery. Include an “Original model may be inaccurate” path with calibration request. Diagnostic confidence labels describe evidence quality, not fabricated probabilities.

**Revision review:** show current installed layout, proposed modifications, incremental CAPEX/benefit/risk, revised eligibility, financing and capacity constraints, alternatives including maintain/repair. Allow “Simulate worst case”, “Open in Studio”, “Request professional review”, “Accept for internal review”, “Decline”, “Snooze with reason”. Approved revisions become new decision snapshots; original baseline and observed records remain intact. Model updates require evaluation and release version, not automatic self-training on new observations.

**Acceptance:** example month original 25,000 kWh, actual 20,000, weather-adjusted 20,800 → original deviation −20%, weather-adjusted deviation approximately −3.85%; UI recommends investigation/observation rather than immediate expansion when evidence supports weather explanation. Adding sustained demand growth creates a different revision event and opens Studio with an incremental expansion draft. A declined revision preserves the original approved plan.

### 6.11 AI Copilot — contextual human assistance (M07, M10)

**UI:** persistent drawer, conversation list per project, current context chips (project, scenario, selected panel, data date), suggested questions, answer with source/evidence cards and actionable buttons, message loading/error, clear conversation action. A demo bot must identify itself as a scripted or mock assistant if no model is connected.

**Supported intents:** explain recommendation, why alternative excluded, interpret bill, explain policy clause, compare financing, diagnose lower generation, simulate prolonged poor weather, assess planned expansion, resolve consent barrier, identify missing evidence, generate draft checklist. Context includes current authorised evidence only; regional bot cannot inspect private documents. Source references open exact accessible evidence, never fabricated citations.

**Tool-action contract:** bot may propose a typed scenario patch, calculation, navigation or draft document. Show preview of inputs, effects and limitations; user explicitly applies material scenario changes. It must not approve consent/loan/contract, send private data, buy equipment or alter committed state. If unable to establish cause, say so and offer next diagnostic step. Supportive tone is evidence-grounded: acknowledge concern, explain plausible causes, offer monitor or worst-case scenario, avoid promises that conditions will improve.

### 6.12 Reports and sharing (M09, M11)

**Layout:** report types, selected scenario version, recipient/purpose, template preview, included fields, redaction controls, assumptions and limitations, generate/download, history. Reports include title, project alias/name as permitted, date, version, source references, inputs/assumptions, metrics and units, policy statuses, unresolved blockers, next steps and disclaimer. One-page brief should fit one printable page; detailed feasibility reports can paginate. Use print CSS or client PDF generation with consistent fonts and table handling.

| Template | Content |
|---|---|
| One-page decision brief | Baseline, recommended pathway, alternatives, annual/lifecycle financial indicators, blockers, next action |
| Technical feasibility | Layout view, proposed capacity, generation model, load evidence, site limitations |
| Landlord proposal | Property-specific installation and responsibility details only |
| RFQ | Comparable technical/commercial scope and selected attachments |
| Financing readiness pack | Project economics, financing gap, stress test, selected evidence/checklist |
| Compliance checklist | Programme, clause, version, applicability, documents, status |
| ESG transition plan | Projected renewable share and emissions method, not a certificate |
| Outcome verification | Actual observations vs approved baseline, deviations, methodology and limits |
| Regional summary | Aggregate metrics only, suppression and scenario labels |

**Sharing:** preview exact data scope, recipient, purpose, expiry; consent receipt; scoped share record; revoke access; audit. A static exported file cannot be recalled after download; disclose this. Prototype share URLs may be local simulated links, never claim secure external delivery without server enforcement. Downloaded reports must not contain hidden raw personal/business data not included in preview.

### 6.13 Private Energy Intelligence and settings (M11)

**Layout:** profile/organisation settings, language, units, notification preferences, data inventory, consent manager, data sharing history, audit, export/delete demo data. Explicitly separate “Private enterprise data” from “Regional aggregate contribution”.

**Privacy modes:** private-only by default; optional opt-in aggregate contribution; scoped stakeholder sharing independent of regional consent. Local computation can use demo data in memory; real sensitive processing requires appropriate isolated infrastructure. Do not claim browser-only computation if data is sent to an external service. Any connected LLM/processing destination must be disclosed and subject to authorisation.

**Aggregate preview:** show categories to be contributed, period, geography granularity, no exact company identifiers, sample suppression rule (prototype default minimum group size 5), rounding and limitations. Do not expose drill-downs that reveal a single company; prevent repeated filters/differencing in real deployment. On revoke, stop future contributions; explain treatment of previous released aggregates. P0 demo recalculates the aggregate fixture to demonstrate removal without claiming retroactive deletion of published exports.

**Audit:** actor role, action, object ID, scenario/version, timestamp, decision reason; no sensitive document contents in logs. Include consent granted/revoked, scenario approved/declined, document shared, policy version published and monitoring revision accepted. Prototype audit is illustrative; production integrity requires server-side append-only controls.

### 6.14 IRDA Regional Intelligence (M12)

**Purpose:** support regional planning and prioritisation, not replace IMAC or expose enterprise private data.

**Regional overview:** filter by sufficiently large approved geography, industry group, period and assessment type; KPI cards for assessed organisations, candidate capacity, feasible pathways, RFQ, financing arranged, signed projects, implemented/verified capacity; adoption funnel with denominators and time window; primary and overlapping barrier breakdown; data coverage and consent scope. Potential metrics and measured outcomes must be separate.

**Regional map:** aggregate zones or grid cells, building/plot layers where licensed, renewable potential overlay, barrier density, adoption stage, proposed development scenarios. Click a zone to view group counts, source date, suppressed data, estimated capacity range and action recommendations. No click-through to private site/company details. Avoid exact private coordinates.

**Intervention Lab:** controls for hypothetical financing assistance (budget, per-project support cap, eligible group), policy advisory (capacity and assumed effectiveness), landlord mediation (coverage), technical assistance (inspection capacity) and combination scenarios. Use the same constraint/blocker concepts as enterprise engine on permitted synthetic or aggregate-safe inputs. Count unique candidate beneficiaries, avoid double-counting overlapping barriers, distinguish one blocker resolved from fully decision-ready. Compare baseline vs intervention, cost, remaining blockers, assumptions, sensitivity and limitations. Save named intervention scenario and export aggregate brief. No claim of causal effect without validation.

**Future development portfolio:** select permitted project/plot, stage, planned industry, low/base/high demand, candidate capacity, layout conflict, projected commissioning, shared-energy opportunity screening. Show planned versus actual development and source. Open only authorised planning data. Integration concept with IRDA/IMAC is an interface/export proposal, not a working partnership.

**Acceptance:** switching a regional filter with fewer than five contributing organisations suppresses sensitive metrics; toggling multiple interventions cannot double-count a company; remaining blockers remain visible; all regional KPIs labelled synthetic in demo; no raw bills accessible via role or direct route.

---

## 7. Functional requirements (FR)

**Convention:** each requirement is independently testable; P0 means prototype baseline, P1 enhancement, P2 integration. “Shall” describes expected frontend behaviour, not a claim of existing implementation. The identifiers are stable for issue tracking and QA.

### 7.1 Application, GIS and onboarding (M01–M03)

| ID | Priority | Requirement | Acceptance condition |
|---|---|---|---|
| FR-001 | P0 | The application shall provide project-aware navigation and a labelled demo role switcher. | Selecting a role updates allowed routes and menus. |
| FR-002 | P0 | The application shall support Existing Business and Future Development modes with shared assessment state. | Future mode proceeds without bills. |
| FR-003 | P0 | Users shall create, select and resume a project. | Refresh restores safe demo project state. |
| FR-004 | P0 | The GIS page shall allow zoom, pan, feature selection and fit-to-site. | Selected building metadata updates correctly. |
| FR-005 | P0 | The GIS page shall toggle building, development, resource and zoning layers with legends. | Toggling does not clear project selection. |
| FR-006 | P0 | Users shall draw or edit a site polygon and calculate approximate area. | Invalid/self-intersecting geometry is rejected. |
| FR-007 | P0 | The map shall distinguish verified, estimated and simulated geography. | Fictional plots cannot appear as official parcels. |
| FR-008 | P0 | The map shall provide fallback geometry when a network service fails. | Offline demo remains navigable with banner. |
| FR-009 | P1 | Developers shall select multiple authorised sites. | Portfolio summary uses unique site IDs. |
| FR-010 | P0 | Assessment shall implement a stepper with conditional validation. | Required fields depend on mode. |
| FR-011 | P0 | Users shall upload or select demo bills and review extracted fields. | OCR result is marked mock or verified according to adapter. |
| FR-012 | P1 | Camera capture shall request permission and offer file/manual fallback. | Denied camera permission does not block assessment. |
| FR-013 | P0 | Document viewer shall show source, extracted value, correction and evidence status. | Edited fields retain original values. |
| FR-014 | P0 | Users shall enter operations, ownership, financial preferences and renewable target. | Inputs persist in draft and feed evaluation. |
| FR-015 | P0 | Future Development shall accept proposed area, industry, stage and load range. | Model creates projected demand with assumed labels. |
| FR-016 | P0 | Automated enrichment shall expose task statuses, source and failures. | Failed resource request offers retry/manual estimate. |
| FR-017 | P0 | Adaptive questioning shall prioritise missing high-impact inputs. | Rented site requests consent and lease details. |
| FR-018 | P0 | Users shall mark an answer unknown without fabricating it. | Conditional pathways are retained. |
| FR-019 | P0 | Conflicting input values shall require resolution or remain flagged. | Confirmed and unresolved values are distinguishable. |
| FR-020 | P0 | Every material input shall expose provenance and data quality. | Metric can open corresponding evidence. |

### 7.2 Energy, policy, finance and reasoning (M04–M07)

| ID | Priority | Requirement | Acceptance condition |
|---|---|---|---|
| FR-021 | P0 | Assessment shall show actual vs projected load and resource estimates. | Assumed hourly profile labelled explicitly. |
| FR-022 | P0 | Candidate screening shall distinguish technology, regulation, funding, procurement and incentives. | Pathway displays five dimensions or N/A. |
| FR-023 | P0 | System shall evaluate multiple relevant technologies or explain insufficient data. | Biomass without feedstock cannot receive fabricated yield. |
| FR-024 | P0 | Solar calculation shall support specific yield or PSH × performance ratio. | No double application of losses. |
| FR-025 | P0 | Energy balance shall distinguish generation, self-use, export, curtailment and grid import. | Balance reconciles per interval. |
| FR-026 | P0 | SELCO and export-enabled scenarios shall have separate export treatment. | SELCO receives no export credit. |
| FR-027 | P0 | Tariff inputs shall be configurable, versioned and evidence-labelled. | No universal residential rate hardcoded for factories. |
| FR-028 | P0 | Policy screening shall expose four eligibility states with rule trace. | Unknown evidence does not become false automatically. |
| FR-029 | P0 | Policy cards shall show authority, dates, version and source/verification. | Unreviewed rule cannot appear verified. |
| FR-030 | P0 | Policy compatibility checks shall identify conflicting combinations and unknowns. | Invalid combination excluded from committable candidates. |
| FR-031 | P0 | Policy impact flow shall compare old and new versions and mark stale results. | Opening affected project prompts reevaluation. |
| FR-032 | P1 | Policy admin shall review rule drafts and required tests before publication. | Publish disabled until review complete. |
| FR-033 | P0 | Spatial conflict checks shall detect out-of-bounds layouts and obstacles. | Invalid placement cannot be committed. |
| FR-034 | P1 | Proposed building/shadow, land-use and hazard conflicts shall be visualised where evidence exists. | Unknown layers display unavailable, not safe. |
| FR-035 | P0 | Ranking shall respect hard constraints and user objectives. | Infeasible pathways not ranked as ready. |
| FR-036 | P0 | Recommendations shall display up to three diverse paths and baseline. | Fewer than three allowed; other options explained. |
| FR-037 | P0 | Financial comparison shall include purchase, loan, PPA and procurement where applicable. | Same evaluation horizon and clearly stated assumptions. |
| FR-038 | P0 | Finance shall model deployable working capital and operating reserve. | Budget shortfall updates blocker. |
| FR-039 | P0 | Loan simulator shall calculate payment and cashflow from validated inputs. | Zero interest and invalid tenure handled. |
| FR-040 | P0 | Financial engine shall show CAPEX, OPEX, net cashflow, NPV and payback where defined. | Undefined metrics show N/A and reason. |
| FR-041 | P1 | IRR and detailed sensitivity shall be shown only when valid. | No fabricated IRR for no sign change. |
| FR-042 | P0 | Unconfirmed incentives shall not improve base-case returns. | Sensitivity can separately include hypothetical benefit. |
| FR-043 | P0 | Conservative/base/optimistic scenarios shall change documented model assumptions. | Result and explanation update together. |
| FR-044 | P0 | Blocker engine shall show reason, required evidence, owner and resolution actions. | Budget/consent/policy blockers linked to input. |
| FR-045 | P0 | Counterfactual simulation shall not mark real blocker resolved. | Hypothetical consent leaves actual status unchanged. |
| FR-046 | P0 | User changes shall trigger consistent recalculation and explanation. | All panels consume the same revision ID. |

### 7.3 Interactive Energy Studio (M08)

| ID | Priority | Requirement | Acceptance condition |
|---|---|---|---|
| FR-047 | P0 | Studio shall initially render baseline factory/plot with existing assets only. | Proposed assets absent before selection. |
| FR-048 | P0 | Clicking a pathway shall render its corresponding proposed equipment or procurement visual. | Solar/PPA layout and GET schematic differ correctly. |
| FR-049 | P0 | Viewport shall support orbit, zoom, pan, fit and reset. | Controls work without altering scenario. |
| FR-050 | P0 | Users shall select an asset and inspect its technical and financial metadata. | Selected asset ID matches inspector. |
| FR-051 | P0 | Users shall drag proposed layout within permitted geometry. | Invalid drag rejected/flagged, previous valid state recoverable. |
| FR-052 | P0 | Users shall resize or edit proposed capacity with accessible numeric controls. | Layout and capacity synchronise. |
| FR-053 | P1 | Users shall rotate/add/remove proposed equipment and undo/redo. | Undo restores last draft state and evaluation. |
| FR-054 | P0 | Before/after toggle shall preserve camera and compare correct versions. | Original geometry and proposed assets visibly distinct. |
| FR-055 | P0 | Studio shall expose daily energy-flow timeline. | Time changes power, grid balance and visual flow. |
| FR-056 | P0 | Studio shall expose 0–25-year lifecycle timeline. | Annual/cumulative metrics and milestone state change. |
| FR-057 | P1 | Development mode shall animate or step through planned building stages. | Stages follow user-entered dates, labelled projected. |
| FR-058 | P0 | Policy, Finance, Blockers and Roadmap tabs shall share active scenario. | Tab switches do not reset selected year or layout. |
| FR-059 | P0 | Ownership toggle shall update eligibility, visual status and alternatives. | Rented with no consent produces conditional installation. |
| FR-060 | P0 | Editable assumptions shall show units, provenance, original and override. | Reset restores default and triggers recalculation. |
| FR-061 | P0 | Each meaningful edit shall show why results changed. | Explanation names changed input and affected outputs. |
| FR-062 | P0 | Draft recalculation shall reject stale asynchronous responses. | Earlier response cannot overwrite newer result. |
| FR-063 | P0 | Saved scenarios shall be immutable snapshots. | Editing duplicate preserves original. |
| FR-064 | P0 | Scenario comparison shall show consistent horizon and differences. | Baseline and versions compared without cross-mixing assumptions. |
| FR-065 | P0 | Studio shall provide 2D/numeric fallback for inaccessible or failed 3D. | Core evaluation usable without WebGL. |
| FR-066 | P0 | Users shall export an exact-version brief or start decision review. | Draft and approved exports clearly distinguish status. |

### 7.4 Adoption and financing execution (M09)

| ID | Priority | Requirement | Acceptance condition |
|---|---|---|---|
| FR-067 | P0 | Adoption board shall display milestone dependencies and owners. | Blocked step identifies prerequisite. |
| FR-068 | P0 | Internal approval shall bind to exact scenario version. | Changed material input requires new review. |
| FR-069 | P0 | Landlord proposal shall be shareable in a restricted view. | No raw company financials by default. |
| FR-070 | P0 | Landlord shall approve, decline or request changes in assigned demo scope. | Response recorded with version and status. |
| FR-071 | P0 | Users shall generate RFQ with preview of shared information. | Export includes chosen technical scope only. |
| FR-072 | P1 | Provider directory shall distinguish verified directory data from fixtures. | No simulated provider represented as actual partner. |
| FR-073 | P0 | Quotation comparison shall normalise relevant fields and flag missing scope. | Lower headline price does not automatically mean preferred. |
| FR-074 | P0 | Selecting a quote shall recalculate draft economics. | Approved scenario remains unchanged. |
| FR-075 | P0 | Financing checklist shall track required evidence and status. | Missing documents visible with next action. |
| FR-076 | P0 | Loan workflow shall distinguish indicative offer, approval and disbursement. | AI cannot mark actual lender approval. |
| FR-077 | P0 | Declined financing shall expose alternative paths. | PPA/staged investment considered under constraints. |
| FR-078 | P0 | Application/contract actions shall require authorised human confirmation. | No automatic legal/financial commitments. |
| FR-079 | P1 | Installation milestones shall capture commissioning and asset evidence. | Monitor starts from actual or clearly simulated installed state. |
| FR-080 | P0 | Report centre shall export scenario-bound documents with limitations. | Export values reconcile with Studio. |

### 7.5 Adaptive monitoring and Copilot (M10)

| ID | Priority | Requirement | Acceptance condition |
|---|---|---|---|
| FR-081 | P0 | Monitor shall import actual or labelled demo energy records. | Source, dates and missing intervals displayed. |
| FR-082 | P0 | Original approved prediction shall remain immutable. | New observations do not overwrite baseline. |
| FR-083 | P0 | Monitor shall display original, actual and weather-adjusted expectations separately. | Chart legend and numerical values match. |
| FR-084 | P0 | Deviation shall be calculated with valid denominators and evidence coverage. | Missing/zero denominator yields N/A. |
| FR-085 | P0 | Diagnosis shall distinguish weather, load, equipment, data and model error possibilities. | Insufficient evidence is explicitly indicated. |
| FR-086 | P0 | Re-optimisation shall use configurable sustained-change triggers. | Single ordinary rainy period does not trigger automatic expansion. |
| FR-087 | P0 | User shall simulate increased demand and low-weather stress scenario. | Incremental requirements and alternatives recalculate. |
| FR-088 | P0 | Revision recommendation shall include maintain/repair alternatives. | No default upsell to extra panels. |
| FR-089 | P0 | Proposed revision shall open Studio without changing installed baseline. | New draft linked to diagnostic event. |
| FR-090 | P0 | Reviewer shall accept, modify, decline or request evidence for revision. | Decline preserves current plan and records reason. |
| FR-091 | P0 | Copilot shall expose project context and data timestamp. | Responses reference active authorised scenario. |
| FR-092 | P0 | Copilot shall propose typed actions with user review. | Applying a patch requires confirmation. |
| FR-093 | P0 | Copilot shall not guarantee recovery or diagnose fault without evidence. | Mock low-weather response includes limits and alternatives. |
| FR-094 | P1 | Users shall configure alert thresholds and snooze/review notifications. | Settings are versioned per project. |
| FR-095 | P2 | Real device/forecast adapters shall expose last sync and failure state. | No stale data presented as live. |

### 7.6 Privacy, regional intelligence and administration (M11–M12)

| ID | Priority | Requirement | Acceptance condition |
|---|---|---|---|
| FR-096 | P0 | Enterprise records shall default to private scope. | Regional role never receives raw fixture bill/finance DTO. |
| FR-097 | P0 | Consent screen shall preview categories, purpose and recipient. | Explicit opt-in required before mock aggregate contribution. |
| FR-098 | P0 | Users shall revoke regional sharing and scoped stakeholder grants. | Future demo access/contribution removed. |
| FR-099 | P0 | Share preview shall allow data minimisation and redact unrelated fields. | Shared view and exported data match preview. |
| FR-100 | P0 | Audit UI shall display decisions, changes and sharing actions. | Actor, timestamp and version present. |
| FR-101 | P0 | Regional dashboard shall show aggregate adoption funnel and barrier categories. | Denominators and synthetic data label visible. |
| FR-102 | P0 | Regional map shall restrict private detail and suppress small groups. | Group count <5 produces suppressed state in prototype. |
| FR-103 | P0 | Intervention Lab shall allow financing, policy and landlord assistance scenarios. | Controls update outcome using declared assumptions. |
| FR-104 | P0 | Intervention results shall count unique beneficiaries and unresolved blockers. | Overlapping eligible companies counted once. |
| FR-105 | P0 | Intervention output shall distinguish readiness improvement from adoption. | No simulated contract or installation claim. |
| FR-106 | P1 | Developers shall compare low/base/high future development scenarios. | Same shared assessment model used. |
| FR-107 | P1 | Regional export shall include only allowed aggregate fields. | Small-cell suppressed data absent from export. |
| FR-108 | P1 | User shall switch English/Bahasa Melayu without losing project state. | Visible labels, dates and numbers update. |
| FR-109 | P0 | Guided demo shall support reset and resume. | Replaying golden journey produces deterministic results. |
| FR-110 | P0 | Every module shall handle unavailable data and service errors. | Retry/fallback and truthful state labels visible. |

---

## 8. Frontend calculation and reasoning contracts

These formulas specify deterministic prototype behaviour and UI semantics. They are not substitutes for verified Malaysian tariffs, official policy clauses or professional engineering. Real API results must provide calculation version, input snapshot and evidence metadata.

### 8.1 Energy units and solar models

- `kW`: instantaneous power / AC demand; `kWp`: DC PV nameplate capacity; `kWh`: energy; `MWh = 1000 kWh`; `m²`: area. Never interchange kW and kWh or AC and DC capacity.
- DC capacity = panel count × module rating in watts / 1000. Layout approximation = usable area / assumed m² per kWp, bounded by actual geometry and applicable rules. Fractional estimated capacity is allowed in preliminary analysis; actual panel counts must be whole.
- Daily basic generation (kWh) = capacity (kWp) × PSH (h/day) × PR. Annual specific-yield method = capacity (kWp) × specific yield (kWh/kWp/year). Specific yield / 365 is daily unit yield, not necessarily raw PSH. Do not multiply by PR again if yield already includes the losses.
- For a no-storage interval with demand `L` and potential generation `G`, self-use = min(L,G); surplus = max(0,G−L); import = max(0,L−G). In zero-export scenario surplus is curtailed or separately used; in export-enabled scenario export follows applicable constraints. If using battery, account for charge/discharge efficiency, power limits, state of charge and no double-counting.
- Use measured interval loads if available; otherwise clearly labelled profile assumption. Monthly aggregate data cannot identify peak coincidence or prove MD savings. Maximum demand charges require applicable tariff and interval/MD evidence.
- On-site renewable share = eligible on-site renewable energy consumed / total site demand. Contractual procurement share tracked separately; combined claim only after checking scope, certificates and double-counting. Grid import reduction is not necessarily total electricity consumption reduction.

### 8.2 Tariff and savings model

Represent tariff as versioned components rather than one fixed rate: energy, time-of-use, demand/capacity/network charges, fixed charges, applicable fuel adjustment, taxes/levies and export credits as applicable. Example simplified gross benefit = self-used kWh × avoidable energy rate + eligible export credit. Export rate and actual eligible offset are different; apply credit caps, expiry/carryover and scheme restrictions only if verified. For SELCO demo, export credit is zero. For Solar ATAP demo, use editable hypothetical export rate unless official time-specific applicable rate is loaded. The residential rates in supplied examples are NOT defaults for all industrial users.

Use full bill recalculation where tariff data supports it; otherwise label “simplified energy-only estimate”, excluding unsupported charge savings. Separate avoided bill, export credit, PPA charges, O&M, debt service and net cashflow. No negative or impossible energy values; clamp only where physically justified and expose the rule.

### 8.3 Finance model

- Deployable capital = max(0, available cash − minimum operating reserve), capped by user-approved investment budget. Funding gap = max(0, upfront requirement − deployable capital).
- Loan repayment for monthly rate `r` and `n` months: `P*r/(1-(1+r)^(-n))`; if `r=0`, `P/n`; validate `P>=0`, `n>0`, `r>=0` for this prototype model. Fees/grace periods separate assumptions, not silently ignored when present.
- Year 0 cashflow includes equity CAPEX/fees; later cashflows use gross avoided cost + eligible credits − operating costs − financing payments − incremental procurement costs − replacement costs + separately validated tax effects. For loan, avoid subtracting full CAPEX and financed principal twice; specify equity or project cashflow basis.
- NPV = sum(CF_t/(1+d)^t); discount rate and nominal/real basis explicit. Simple payback = first non-negative cumulative cashflow after initial outlay (interpolation optional and labelled); no payback within horizon shows “Not reached”. IRR only where solution is meaningful; multiple/no roots flagged. DSCR uses documented definition and available cash available for debt service, not gross savings alone.
- Degradation and demand growth apply year-by-year; contract/lease/loan end dates affect cashflow. Do not extend PPA pricing beyond the assumed contract without renewal scenario. Unverified incentive not included in base case.

### 8.4 Eligibility and optimisation contract

Each rule result = `pass | fail | unknown | conditional | not_applicable`, with source reference, rule version, actual input, expected condition, explanation and required evidence. Aggregate applicable rule results into screening status: fail on mandatory verified rule → Ineligible; unresolved mandatory evidence → Insufficient Evidence or Conditional according to rule semantics; all verified applicable checks pass → Eligible under screening. Unverified rule cannot independently grant eligibility. A separate `commitmentReadiness` identifies technical, financial, consent and approval prerequisites.

Generate candidate combinations across technology × regulatory mechanism × ownership/financing × procurement × incentives. Filter confirmed hard failures. Conditional candidates are labelled and ranked separately from fully screened candidates. Rank using normalised objective components (cost, upfront capital, risk, renewable target, lead time) and declared weights. Prefer diverse non-dominated paths rather than near-identical duplicates. P0 may use deterministic enumeration/weighted scoring rather than claiming a real mathematical solver; document algorithm and tie-break (stable candidate ID). P2 optimisation adapter may use OR-Tools/Pyomo subject to problem formulation. No LLM-generated eligibility/ROI numbers override deterministic result.

### 8.5 Conflict detection and monitoring

- Geometry: proposed polygons must be inside permitted roof/land, outside known obstacles/setbacks, with no invalid overlap. Verified planning restrictions require authorised data. Unknown restrictions remain unresolved.
- Shading: use known geometry and sun position if implemented; simplified illustrative shadow overlay is not a validated annual yield loss. A numerical impact requires model and assumptions.
- Deviation = `(actual−expected)/expected` for comparable positive expected values. Show actual vs baseline and actual vs weather-adjusted separately; no claim of weather causation solely from correlation. Require coverage threshold and sufficient observation window. Compare like periods/units and account for commissioning/outages.
- Revision loop: Observe → Validate → Diagnose → Propose alternatives → Evaluate → Human review → Approve/decline → Verify after action. Preserve model versions and baseline. Recalibration is a reviewed model change with held-out validation, not a user-interface mutation.

---

## 9. State, data models and API adapter contract

### 9.1 State ownership

| State | Owner | Persistence |
|---|---|---|
| Session role/organisation | Auth/demo context | Safe demo session only; production server session |
| Active project/site/scenario | Project store/router | IDs and safe demo fixtures |
| Unsaved geometry/form edits | Draft store | In-memory; optionally safe demo snapshot |
| Evaluated scenario | Assessment query/store | Versioned result, immutable when saved |
| Camera, selected tab, filters | Local UI state | Optional non-sensitive preference |
| Uploaded private files | Document service | In-memory demo or secure future storage, not localStorage |
| Actual records/decisions/consent | Domain service | Mock repository in prototype; server persistence later |
| Regional metrics | Separate aggregate service | Aggregate DTO only; no raw project cache |

### 9.2 Representative TypeScript contracts

```ts
type DataQuality = 'VERIFIED' | 'ESTIMATED' | 'ASSUMED' | 'MISSING';
type DataOrigin = 'USER' | 'DOCUMENT' | 'PUBLIC_SOURCE' | 'MODEL' | 'DEMO';
type Screening = 'ELIGIBLE' | 'CONDITIONAL' | 'INSUFFICIENT_EVIDENCE' | 'INELIGIBLE';
type ProjectMode = 'EXISTING' | 'FUTURE';
type Role = 'BUSINESS' | 'APPROVER' | 'DEVELOPER' | 'LANDLORD' | 'PROVIDER' |
  'FINANCE' | 'POLICY_ADMIN' | 'REGIONAL';
interface EvidenceRef {
  id: string; quality: DataQuality; origin: DataOrigin; sourceLabel: string;
  sourceUrl?: string; sourceDocumentId?: string; clauseOrPage?: string;
  observedAt?: string; fetchedAt?: string; verifiedAt?: string; verifiedBy?: string;
  assumptions?: string[]; limitations?: string[];
}
interface Datum<T> { value: T | null; unit?: string; evidence: EvidenceRef; }
interface SiteProfile {
  id: string; mode: ProjectMode; name: string; organisationId: string;
  location: Datum<[number, number]>; footprintAreaM2: Datum<number>;
  roofUsableAreaM2: Datum<number>; buildingHeightM: Datum<number>;
  ownership: Datum<'OWNED'|'RENTED'|'UNKNOWN'>;
  consent: Datum<'GRANTED'|'PENDING'|'DECLINED'|'UNKNOWN'>;
  leaseEnd: Datum<string>; industry: Datum<string>;
  annualDemandKwh: Datum<number>; maxDemandKw: Datum<number>;
  intervalLoadId?: string; availableCashRm: Datum<number>;
  reserveRm: Datum<number>; budgetRm: Datum<number>; renewableTargetPct: Datum<number>;
}
interface Asset {
  id: string; kind: 'PV'|'BATTERY'|'INVERTER'|'CARPORT'|'BUILDING'|'OTHER';
  state: 'INSTALLED'|'PROPOSED'|'DECOMMISSION_PROPOSED';
  position: [number,number,number]; rotationDeg: number;
  quantity?: number; unitRatingW?: number; capacityKwp?: number;
  acCapacityKw?: number; batteryKwh?: number; geometryRef?: string;
  evidenceIds: string[];
}
interface ScenarioInput {
  projectId: string; siteId: string; scenarioId: string; revision: number;
  mode: ProjectMode; assets: Asset[]; objective: string;
  financingModel: 'CASH'|'LOAN'|'PPA'|'LEASE'|'PROCUREMENT'|'MIXED';
  schemeIds: string[]; procurementIds: string[]; incentiveIds: string[];
  assumptionSetId: string; overrides: Record<string, number|string|boolean>;
  policyVersionIds: string[]; tariffVersionId: string; horizonYears: number;
  evaluationDate: string; implementationDate?: string;
}
interface RuleCheck {
  ruleId: string; versionId: string; status: 'PASS'|'FAIL'|'UNKNOWN'|'CONDITIONAL'|'NA';
  actual?: string; expected?: string; explanation: string; evidenceIds: string[];
}
interface Blocker {
  id: string; category: string; severity: 'BLOCKING'|'REVIEW'|'INFO';
  status: 'OPEN'|'PENDING'|'RESOLVED'|'DECLINED'; ownerRole: Role;
  requiredEvidence: string[]; nextActions: string[]; affectedScenarioIds: string[];
}
interface ScenarioResult {
  projectId: string; scenarioId: string; revision: number; evaluatedAt: string;
  calculationVersion: string; screening: Screening; readyToCommit: boolean;
  capacityKwp: Datum<number>; annualGenerationKwh: Datum<number>;
  selfUseKwh: Datum<number>; exportKwh: Datum<number>; curtailmentKwh: Datum<number>;
  gridImportKwh: Datum<number>; renewableSharePct: Datum<number>;
  upfrontRm: Datum<number>; monthlyDebtRm: Datum<number>; annualNetRm: Datum<number>;
  npvRm: Datum<number>; paybackYears: Datum<number>; irRPercent: Datum<number>;
  annualCashflows: number[]; ruleChecks: RuleCheck[]; blockers: Blocker[];
  changeExplanation: string[]; limitations: string[];
}
interface ScenarioSnapshot {
  id: string; name: string; createdAt: string; parentId?: string;
  input: Readonly<ScenarioInput>; result: Readonly<ScenarioResult>;
  status: 'SAVED'|'IN_REVIEW'|'APPROVED'|'SUPERSEDED'|'DECLINED';
}
interface Observation {
  id: string; siteId: string; periodStart: string; periodEnd: string;
  generationKwh: Datum<number>; gridImportKwh: Datum<number>;
  demandKwh: Datum<number>; billRm: Datum<number>; coveragePct: number;
}
interface DiagnosisEvent {
  id: string; siteId: string; baselineSnapshotId: string; observationIds: string[];
  baselineKwh: number|null; adjustedKwh: number|null; actualKwh: number|null;
  candidateCauses: { label: string; evidenceIds: string[]; limitations: string[] }[];
  status: 'OPEN'|'INVESTIGATING'|'REVIEWED'|'CLOSED'; proposedSnapshotId?: string;
}
interface RegionalAggregate {
  zoneId: string; period: string; groupCount: number|null; suppressed: boolean;
  assessed: number|null; feasible: number|null; rfq: number|null;
  financingArranged: number|null; signed: number|null; implemented: number|null;
  potentialCapacityKwp: number|null; verifiedCapacityKwp: number|null;
  barrierCounts: Record<string,number|null>; synthetic: boolean;
}
```

Additional entities: `Project`, `DocumentRecord`, `ExtractedField`, `AcquisitionTask`, `PathwayCandidate`, `PolicyVersion`, `TariffVersion`, `AssumptionSet`, `Quote`, `FinanceApplication`, `Milestone`, `ApprovalRecord`, `ShareGrant`, `ConsentRecord`, `AuditEvent`, `ReportRecord`, `InterventionScenario`. Each has stable ID, organisation scope where relevant, lifecycle status, version and timestamps. Use discriminated unions for mode-specific required fields. Prefer integer cents for committed monetary values; simulation calculations may use decimal/floating arithmetic with consistent rounding at boundaries.

### 9.3 Typed service interfaces (mock first)

| Method / indicative endpoint | Input | Output | Frontend states |
|---|---|---|---|
| `GET /projects` | role/scope | project summaries | loading/empty/forbidden |
| `GET /sites?bbox=...` | bounds, layers | geometry + evidence | partial/offline |
| `POST /documents/extract` | selected file/demo ID | job + fields | queued/running/error/review |
| `POST /assessment/enrich` | site/profile | acquisition tasks + evidence | partial/missing |
| `POST /assessment/evaluate` | immutable input + revision | candidates + result | recalculating/stale/error |
| `POST /scenarios` | evaluated snapshot | version ID | save/error |
| `GET /policies` | jurisdiction/date | verified catalogue | stale/unknown |
| `POST /policy/impact` | version pair | impacted scenario IDs (authorised) | review required |
| `POST /quotes/compare` | quote IDs/scope | normalised comparison | missing/extraction review |
| `POST /finance/readiness` | scenario/doc checklist | status/blockers | draft/review |
| `POST /decisions` | version, reason, reviewer | decision record | forbidden/conflict |
| `POST /monitor/import` | records | accepted/rejected rows | validation/partial |
| `POST /monitor/diagnose` | observations + baseline | diagnosis event | insufficient data |
| `POST /copilot/message` | authorised context/question | answer/evidence/proposed action | streaming/error/mock |
| `POST /reports` | version, template, allowed scope | preview/file | generating/error |
| `POST /consent` | scope/purpose/choice | receipt | pending/revoked |
| `GET /regional/aggregates` | approved filters | aggregate-only DTOs | suppressed/empty |
| `POST /regional/interventions` | hypothetical controls | aggregate scenario result | validation/error |

Endpoints are illustrative; implement a typed `ServiceAdapter` with deterministic mock methods before backend exists. Mock delays configurable; no real external submission. Use common error contract (`code`, `message`, `fieldErrors`, `retryable`, `requestId`) and handle conflict/stale revisions explicitly. Production API authorization, validation, storage and auditing are backend responsibilities; frontend checks are UX, not security boundaries.

### 9.4 Cross-screen event handling

| Event | Required UI effect |
|---|---|
| `ASSESSMENT_INPUT_CHANGED` | Mark draft dirty; invalidate result; evaluate |
| `SCENARIO_EVALUATED` | Update all panels atomically for matching revision |
| `POLICY_VERSION_PUBLISHED` | Mark affected draft/saved assessments stale; preserve approved snapshots |
| `QUOTE_CONFIRMED` | Offer recalculation using quote; no automatic approval |
| `CONSENT_CHANGED` | Recheck real blockers and sharing scope |
| `FINANCE_DECLINED` | Create alternative-path action |
| `OBSERVATION_IMPORTED` | Validate coverage; update monitor; run trigger check |
| `DIAGNOSIS_CREATED` | Show review inbox event; no automatic equipment changes |
| `REVISION_APPROVED` | Create approved successor; installation stays unchanged until implementation evidence |
| `REGIONAL_CONSENT_REVOKED` | Recompute permitted demo aggregates; close revoked shared view |

---

## 10. Non-functional requirements (NFR)

Targets below are proposed acceptance targets for a frontend prototype measured on a documented test device, not verified performance results.

| ID | Category | Requirement / target | Verification |
|---|---|---|---|
| NFR-001 | Usability | Golden demo completes without dead-end pages or manual developer intervention. | E2E run and moderated test. |
| NFR-002 | Usability | Key user actions have meaningful labels, clear next step and feedback. | Heuristic review. |
| NFR-003 | Responsive | Support desktop 1440×900 and 1280×720; usable at 768 and 360 px widths. | Screenshot/interaction testing. |
| NFR-004 | Accessibility | Target WCAG 2.2 AA for core controls; keyboard, focus, labels, contrast and non-colour statuses. | axe/manual keyboard review. |
| NFR-005 | Accessibility | Provide numeric/2D alternative for drag-only or 3D operations. | Keyboard-only journey. |
| NFR-006 | Accessibility | Respect reduced-motion preference; animation can be paused. | Browser preference test. |
| NFR-007 | Performance | Main shell usable within 3 s on documented typical laptop with local demo build. | Performance trace, repeated runs. |
| NFR-008 | Performance | Local numeric interactions update within 150 ms where practical; heavier evaluation gives immediate pending feedback. | Performance trace. |
| NFR-009 | Performance | Target ≥30 FPS for representative 3D site on test laptop; degrade detail or use 2D if needed. | FPS profiling. |
| NFR-010 | Performance | Lazy-load regional map, 3D and large chart modules. | Bundle inspection. |
| NFR-011 | Reliability | Repeated evaluation of same fixture/input/version yields same output. | Deterministic unit tests. |
| NFR-012 | Reliability | Stale responses cannot overwrite newer scenario. | Delayed-response integration test. |
| NFR-013 | Reliability | Offline/mock mode supports golden journey without external paid services. | Network disabled test. |
| NFR-014 | Reliability | All data fetches handle timeout, partial data, retry and fallback. | Fault-injection tests. |
| NFR-015 | Data integrity | Units and numeric ranges validated before evaluation; unknown not silently zero. | Boundary tests. |
| NFR-016 | Data integrity | Saved/approved baselines immutable; edits are successor drafts. | State history tests. |
| NFR-017 | Explainability | Every material metric, policy status and ranking rationale has source or assumption trace. | UI evidence review. |
| NFR-018 | Transparency | Mock, simulated, estimated, stale and verified results visibly distinguished. | UI audit across pages. |
| NFR-019 | Security | No secrets, service-role keys or privileged credentials in client bundle. | Bundle and repository scan. |
| NFR-020 | Security | Treat uploaded/extracted content as untrusted; escape HTML; safe preview; no executable document content. | Security review/XSS cases. |
| NFR-021 | Security | Role/scope UI guards prevent accidental unauthorised navigation; server enforcement required in production. | Direct-route tests. |
| NFR-022 | Privacy | No confidential uploaded docs, raw bills or financial records in browser persistent storage/logs by default. | Storage/network/log review. |
| NFR-023 | Privacy | Regional UI consumes aggregate DTO only, with suppression and consent scope. | Role and export tests. |
| NFR-024 | Privacy | Sharing requires recipient, purpose, scope and explicit confirmation. | Consent tests. |
| NFR-025 | Maintainability | Typed contracts; calculations pure and centralised; feature boundaries clear. | Code review/typecheck. |
| NFR-026 | Maintainability | Policy/tariff/assumption data configurable by version, not scattered constants. | Source inspection. |
| NFR-027 | Testability | Core calculations and rules have unit tests; golden flows have E2E tests. | CI report. |
| NFR-028 | Compatibility | Core workflow supports current Chromium and Firefox; Safari smoke test where available. | Browser matrix. |
| NFR-029 | Localisation | English default, BM planned; consistent RM, local date display and SI energy units. | Locale review. |
| NFR-030 | Cost | Prototype runs using local fixtures and open-source tooling without mandatory paid API. | Clean setup/offline run. |
| NFR-031 | Legal/data | Preserve map/data attribution and licensing; do not claim official cadastral or engineering status. | Source register audit. |
| NFR-032 | Human oversight | No autonomous financing, consent, signing, equipment purchase or installation commitment. | Negative action tests. |
| NFR-033 | Observability | Errors carry request IDs; demo logs contain no raw sensitive fields. | Logging review. |
| NFR-034 | Export quality | One-page brief printable without clipped content, exact scenario and units. | PDF/print preview comparison. |
| NFR-035 | Recoverability | Demo reset and retry recover valid state; unsaved draft warning before destructive navigation. | Reset/reload tests. |
| NFR-036 | Model safety | Weather/demand forecasts and intervention simulations show uncertainty and do not promise outcomes. | Copy and scenario review. |

---

## 11. Prototype fixtures and demo journeys

### 11.1 Fixture data (all fictional unless explicitly linked to a verified source)

| Fixture | Values / expected purpose |
|---|---|
| Project A — Kulai Precision Components | Existing manufacturing SME; annual demand 1,200,000 kWh; example monthly import 100,000 kWh; illustrative bill RM50,000; MD 300 kW; assumed usable roof 1,800 m²; proposed PV 200 kWp; ownership toggle; renewable target 40% |
| Solar assumptions A | Specific yield 1,350 kWh/kWp/year; 85% self-consumption; RM3,000/kWp CAPEX; RM0.45/kWh avoidable energy; hypothetical RM0.27/kWh export credit; 1% CAPEX/year O&M; 0.5% annual degradation; assumptions editable |
| Loan A | 80% financing, 5% annual interest, 10-year tenure, no extra fees in simplified fixture; reserve control configurable |
| PPA A | RM0.35/kWh illustrative rate, zero initial cost in simplified fixture, term explicitly defined; compare contract constraints |
| Project B — Flagship F proposed plot | Fictional polygon in regional schematic; no existing bills; proposed factory area and low/base/high demand, construction milestones, adjacent building shading scenario |
| Project C — Installed PV | Original monthly expected 25,000 kWh; actual 20,000; weather-adjusted 20,800; separately seeded sustained anomaly and demand-growth event |
| Policy fixtures | Reviewed-for-demo simplified rules with `DEMO` provenance, source-link placeholders or verified links if available; hypothetical change of expiry/eligibility clearly marked |
| Quote fixtures | Fictional providers A/B/C; comparable 200 kWp scope, price/maintenance/warranty differences and one missing exclusion |
| Regional fixtures | Synthetic cohort with unique IDs only inside demo simulation engine; aggregate DTO for regional UI; overlapping barriers and small groups for privacy tests |

**Numerical smoke test:** 200 kWp × 1,350 = 270,000 kWh/year generation. 85% self-use = 229,500 kWh/year; potential surplus = 40,500 kWh/year. At assumed RM0.45 avoided rate, self-use gross benefit RM103,275/year. Hypothetical eligible export at RM0.27 yields up to RM10,935 before actual credit restrictions. Gross simplified combined benefit RM114,210; minus RM6,000 illustrative maintenance = RM108,210 before financing/tax. If credits are not verified, base case excludes them. These values are fixture checks, not real industrial tariff advice.

### 11.2 Golden demo A — Existing business to adoption

1. Open Explore Johor; select fictional Kulai site with schematic/verified map labels.
2. Start Existing Business; select demo TNB bill; review and confirm extracted fields.
3. Run enrichment; answer ownership and finance questions; view missing evidence.
4. Open Energy Studio: baseline factory with no proposed PV; select top pathway.
5. Drag/resize PV layout; observe capacity, cost, eligibility and explanations change.
6. Switch Owned → Rented without consent; verify grey/conditional equipment and blocker.
7. Test hypothetical consent, then restore actual status; compare PPA/GET alternatives.
8. Open Finance Hub; change cash reserve/loan rate; compare downside scenario.
9. Create landlord proposal and RFQ; preview sharing; choose fictional quote and reevaluate.
10. Request internal review and generate a versioned decision brief. Do not simulate real submission without explicit demo label.

### 11.3 Golden demo B — Ongoing refinement

1. Open installed project C and original approved snapshot.
2. Import/select demo actual readings; compare 25,000 / 20,000 / 20,800 kWh.
3. Ask Copilot why generation decreased; inspect evidence and remaining uncertainty.
4. Simulate low-weather sensitivity; compare maintain/inspect/expand; do not automatically expand.
5. Select sustained demand-growth event; open proposed expansion draft in Studio.
6. Compare original/current/expanded versions; show incremental cost and policy review.
7. Reject or approve internal revision; verify original snapshot and actual installed state remain intact until implementation evidence.

### 11.4 Golden demo C — Future development and IRDA

1. Select fictional proposed plot; choose Future Development; enter industry and area without bill.
2. Compare demand ranges; generate schematic building; simulate roof-ready design.
3. Move/add proposed adjacent building; inspect shading conflict and alternative placement.
4. Open regional demo role; inspect adoption funnel and aggregate barrier map.
5. Toggle financing assistance and landlord mediation; compare unique potential assisted groups and unresolved blockers.
6. Filter to a group below privacy threshold; verify suppression; export aggregate brief.

---

## 12. Testing, validation and acceptance

### 12.1 Domain and integration test matrix

| Test ID | Coverage | Expected |
|---|---|---|
| TC-01 | Mode routing / FR-002,015 | Future assessment never requires bill; existing quick scan permits estimates. |
| TC-02 | OCR / FR-011–013 | Demo extraction labels; user corrections preserve original; invalid file rejected. |
| TC-03 | GIS / FR-004–008 | Correct feature selected; polygon validation; offline fallback. |
| TC-04 | Solar / FR-024 | 200×1,350=270,000; PSH method applies PR once; specific yield no repeated loss. |
| TC-05 | Energy balance / FR-025–026 | Demand 100, generation 150 → self-use 100, surplus 50; SELCO no export credit. |
| TC-06 | Policy / FR-028–030 | Missing consent → conditional/unknown; confirmed verified failure → ineligible. |
| TC-07 | Version change / FR-031,042 | Unconfirmed expired incentive omitted; old snapshot remains unchanged. |
| TC-08 | Ranking / FR-035–036 | Hard-infeasible option not ready; only one viable candidate returns one. |
| TC-09 | Finance / FR-038–041 | Reserve reduces capital; zero-interest payment correct; undefined IRR/payback N/A. |
| TC-10 | Studio layout / FR-047–054 | Initial baseline; pathway adds equipment; drag out of roof rejected; before/after coherent. |
| TC-11 | Time / FR-055–057 | Daily power changes by interval; lifecycle degradation and contract milestones update. |
| TC-12 | Cross-panel / FR-058–062 | Ownership/size updates all panels; delayed old response rejected. |
| TC-13 | Scenario history / FR-063–068 | Saved baseline immutable; report exact version; changed draft needs approval. |
| TC-14 | Landlord / FR-069–070 | Limited proposal, decline keeps blocker, no private financial disclosure. |
| TC-15 | Quote / FR-073–074 | Missing scope flagged; confirmed quote changes only draft economics. |
| TC-16 | Loan / FR-075–078 | Missing evidence, decline recovery; no actual approval by AI. |
| TC-17 | Monitoring / FR-081–088 | −20% original / −3.85% adjusted; insufficient data and maintain alternative. |
| TC-18 | Review / FR-089–093 | Proposed revision not installed; user rejects; baseline preserved. |
| TC-19 | Privacy / FR-096–100 | No private data in regional DTO; scoped share and revocation tested. |
| TC-20 | Intervention / FR-101–107 | Unique beneficiaries, overlapping barriers, suppressed groups, no causal claim. |
| TC-21 | Accessibility / NFR-004–006 | Keyboard path through assessment and numeric studio; contrast; focus; motion controls. |
| TC-22 | Failure / NFR-013–014 | Disable network/WebGL; demo remains usable; clear degraded mode. |
| TC-23 | Export / NFR-034 | Brief fits page; values/units/version match; no hidden confidential data. |
| TC-24 | Security / NFR-019–024 | No secrets, escaped content, direct-route guard, scoped export. |
| TC-25 | Performance / NFR-007–010 | Record device/build/trace; compare targets; document misses. |

### 12.2 User acceptance testing (proposed; not completed)

Recruit 5–10 Johor business representatives if feasible, 2–3 installer/industrial park/finance stakeholders, and one regional planning reviewer or proxy. Obtain consent; use fictional or anonymised records unless specifically authorised. Do not present informal feedback as statistically representative.

| Task | Success observation |
|---|---|
| Start assessment and correct bill extraction | User understands what was extracted vs assumed, completes without coaching |
| Choose pathway and explain trade-off | User can state why one option fits and what remains unresolved |
| Switch ownership and resolve blocker | User notices consent dependency and identifies next action |
| Compare loan vs PPA | User identifies upfront requirement and monthly net impact; understands illustrative terms |
| Inspect unexpected generation decrease | User distinguishes weather-adjusted result from original forecast and avoids interpreting AI as guarantee |
| Open new-development project | User understands future demand is estimated and can modify assumptions |
| Share proposal | User recognises exactly what data recipient receives |
| Regional intervention | Reviewer understands potential readiness vs actual adoption and suppression |

Capture completion rate, time, errors, assistance required, 1–5 perceived clarity/confidence (clearly subjective), qualitative comments and improvement actions. For pilot impact measure assessment → feasible pathway → RFQ → finance arranged → contract → implemented → verified outcome, with actual denominators. Prototype demo metrics are not pilot outcomes.

### 12.3 Definition of done per page

- All P0 functions on the page work with seeded mock state; no dead buttons or fake successful transactions.
- Required validations, loading/empty/error/stale/partial states and role scope implemented.
- Values are sourced from shared domain result; no hardcoded conflicting KPI values.
- Evidence and mock labels visible; accessibility and responsive checks complete.
- At least one component/integration test per important interaction; golden path E2E passes.
- Known limitations, data sources, fixture IDs and future integration seams documented.

---

## 13. Implementation sequence, handoff and limitations

### 13.1 Suggested build order (not a reduction of product vision)

| Work package | Deliverables | Dependency |
|---|---|---|
| WP1 Foundation | Router, role shell, design tokens, typed contracts, fixtures, state and mock adapter | None |
| WP2 Input & GIS | Map selection, two modes, assessment wizard, document review, evidence | WP1 |
| WP3 Decision domain | Energy balance, policy screening, finance, candidates and blockers | WP1–2 |
| WP4 Studio | Baseline/proposed geometry, drag/resize, 4 tabs, timeline, versioned comparison | WP2–3 |
| WP5 Adoption | Landlord proposal, RFQ, quote comparison, financing readiness, approval and reports | WP3–4 |
| WP6 Adaptive loop | Actual import, weather-adjusted diagnosis, Copilot, revision review | WP3–5 |
| WP7 Regional/privacy | Consent, separate aggregate workspace, intervention and future planning | WP1, WP3, WP6 |
| WP8 QA | E2E, accessibility, responsive, errors, export, offline, guided tour | All |

P1/P2 indicate integration depth, not feature deletion. The prototype should provide coherent interactions for the entire core lifecycle rather than disconnected static pages. If a real backend is absent, fixture-driven logic must be clearly distinguished from connected operation.

### 13.2 Coding-agent instructions

1. Read this document before implementing features; preserve module and FR identifiers in issues/PR descriptions.
2. Start with shared contracts, fixtures and domain calculations; use one scenario result for every screen.
3. Implement deterministic mock adapters before attempting real services. Do not hardcode multiple inconsistent scenario copies.
4. Build the Studio with baseline assets and a separate proposed layer; commit only valid geometry edits.
5. Do not invent policy thresholds, banking products, partner relationships or real company data. Put uncertain values in editable, labelled assumptions.
6. Preserve historical versions and human decision boundaries. Never treat a simulation as an approved/installed state.
7. Use role-specific data adapters; regional views must not import private company fixture objects directly. Frontend permissions are not production security.
8. Implement accessible alternatives, responsive layouts and meaningful errors for every primary action.
9. Add tests with each domain feature; run typecheck, lint, unit and E2E checks before handoff.
10. Document supported mock/real integrations, data licences, model limitations, setup and demo reset. No secrets in git.

### 13.3 Proposed source register for later integration

| Source | Intended use | Verification / limitation |
|---|---|---|
| Johor Innovation Challenge official site — https://johorinnovationchallenge.biji-biji.com/ | Competition context | Confirm exact current problem/rubric against organiser briefing |
| IRDA — https://irda.com.my/ | Development context, IMAC and climate plan | No assumed partnership/API permission |
| IRDA GeoSpatial — https://imgis-irda.opendata.arcgis.com/ | GIS layers | Verify each layer licence, availability and date |
| GeoJohor — https://geoportal.johor.gov.my/ | Planning/zoning | Restricted datasets require authorisation |
| Microsoft Building Footprints — https://github.com/microsoft/GlobalMLBuildingFootprints | Building geometry | Check regional coverage, freshness and licence |
| Global Solar Atlas — https://globalsolaratlas.info/ | Specific yield/resource | Check dataset resolution and permitted use |
| PVGIS — https://re.jrc.ec.europa.eu/pvg_tools/en/ | PV modelling | Check local coverage and model assumptions |
| NASA POWER — https://power.larc.nasa.gov/ | Historical environmental data | Not automatically site-level live weather forecast |
| SEDA — https://www.seda.gov.my/ | Renewable programmes/provider directory | Verify exact clauses, validity, eligibility |
| ST — https://www.st.gov.my/ | Regulations and technical guidelines | Review applicable versions before executable use |
| TNB — https://www.tnb.com.my/ | Tariffs, GET, account context | Verify customer category and effective tariff; no assumed private API |
| MGTC — https://www.mgtc.gov.my/ | Green incentives/financing information | Confirm validity and applicable eligibility |
| TIME Solar / GetSolar | UX/calculator references supplied by project discussion | Not official tariff/policy source; do not copy proprietary designs or calculation claims |

No external data endpoints or policy rates were newly verified in preparing this frontend specification. The source register is a proposed integration checklist, not a claim that access or licences have been secured. Actual official rules must undergo clause-level review and test cases before production use.

### 13.4 Final deliverable checklist

- [ ] React/TypeScript frontend repository with reproducible local setup and environment example (no secrets).
- [ ] All 12 functional modules represented through the specified routes/panels and shared state.
- [ ] Existing Business, Future Development and adaptive installed-system flows.
- [ ] Interactive GIS and 3D site layout with validation, before/after and fallback.
- [ ] Policy-aware pathway comparison, financing stress test, consent and adoption workflows.
- [ ] Immutable scenarios, monitoring diagnosis, human-reviewed refinements.
- [ ] Private data scopes, aggregate regional dashboard and intervention simulator.
- [ ] Versioned reports, fixture documentation, guided demo, FR/NFR traceability and test evidence.

**Final product principle:** EnerPath AI helps Johor businesses select a suitable renewable energy pathway, understand and resolve policy/financing/site barriers, simulate the future, make a human-approved commitment, and continuously refine their energy strategy based on actual evidence — while enabling privacy-respecting regional planning.
