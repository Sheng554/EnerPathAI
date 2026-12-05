# P04 integration handoff

## Guarded lifecycle demo runner — 6 December 2026

See [Fast-track demo walkthrough and integration limits](p04-fast-track-demo.md). Internal approval remains manual; the confirmed runner generates version-bound simulated business records through the normal P04 stores and guards. A separate, compatible operational progression loads future observations without switching projects or modifying the installed baseline. Incomplete source data pauses the runner instead of completing unsupported steps.

## Role-specific request workspaces — 6 December 2026

- Landlord, provider and finance previously shared the same landlord-only home URL. `/shared` now provides separate role-aware queues, review checklists, request journeys and read-only examples. Existing business, policy and regional pages remain available to their existing roles; Business Approver gains a review inbox.
- Submitted landlord proposals and RFQs link to their existing recipient forms. Internal review requests and financing applications are discovered from exact-version workflow records; selecting a role never creates a request or approval.
- Finance partners can start a submitted application review before giving an indicative response. Starting review does not consume the single decision response for that request. Existing preferred-version, request-state, grant, expiry and response guards remain enforced.
- Wrong-role routes return to the role's workspace. Revoked or mismatched shared links return to the inbox without exposing protected proposal fields. No server authorisation or live external confirmation is claimed.
- No test suites were run for this change.

## Financing preparation entry fix — 6 December 2026

- Root cause: the P03 decision-review bridge supplied a saved scenario without a finance application pack. Finance treated the missing pack as an installed lifecycle and hid all three execution tabs.
- P04 now projects a version-specific preparation pack for saved loan scenarios without installed assets. Its documents start missing; no lender, approval or inherited evidence is fabricated. Canonical data and P03 modules are unchanged.
- Where available, exact saved evaluation inputs are captured through the existing P03 read interface and persisted in the P04 input. Earlier saved versions without those inputs still expose document preparation and quotations; unknown financing amounts remain unknown and require a complete saved evaluation before application progression.
- Both UI controls and the workflow command boundary prevent application progression without evaluated principal, equity and debt service. Preferred-version, document and existing approval guards remain in place.
- Finance header context follows the requested/preferred snapshot rather than silently displaying the canonical scenario.
- Verification: TypeScript and production build passed; the Application page rendered in the local production preview. No test suites were run. A complete browser walkthrough of a newly selected Studio version was not performed.

## Scope and ownership

Member 4 owns financing execution, adoption conditions, local stakeholder response handling, monitoring/diagnosis, revision proposals, report projections and contextual Copilot. This delivery runs independently against compatible local adapters. It does **not** connect or rewrite the other members' stores.

| Owner | Required integration responsibility |
| --- | --- |
| P01 | Authorised project/site/assessment context, shell routing and project selection. Register user-created projects before navigating to their P04 routes. |
| P02 | Financial/policy evaluation, calculation versions, loan/quotation/alternative economics and blockers. Return actual evaluated results; P04 does not calculate substitutes. |
| P03 | Immutable saved scenario/design versions, explicit preferred selection and installed asset/design publication. Map `StudioSnapshot` through the P04 boundary. Saving alone is not adoption or approval. |
| P04 | Version-keyed workflows, local guards, request/response validation, dependent status updates, monitoring records, versioned report capture and output projections. |
| P05 | Server-authorised sharing grants, redaction, expiry/revocation, recipient access and external delivery. P04's existing grant store remains a simulation adapter. |
| Integration engineer | Wire the ports below to P01/P02/P03/P05; map P03 design inputs and P02 finance packs; persist/transport server records; map events; promote installed context only after confirmed installation **and** commissioning. |

**P03 compatibility:** P04Scope now reads the existing persisted P03 snapshots and decision review drafts, without modifying Studio. A valid native review draft represents the user's explicit selection and opens its exact-version Adoption workflow with approval still pending. Saving alone does not select or approve. The newest appended project review is used when the existing Studio link has no snapshot parameter; historical version URLs never replace a newer active preference. Canonical PROJ-C installed history remains available without invented approvals. See `p04-adoption-entry-fix.md` for validation and remaining dependencies.

## Lifecycle

```mermaid
flowchart TD
  A[Assessment / design input] --> B[P02 evaluated result]
  B --> C[P03 immutable saved scenario]
  C --> D{Explicit preferred selection?}
  D -- No --> E[Adoption empty state]
  D -- Yes --> F[P04 workflow keyed by project + snapshot]
  F --> G[Human internal approval]
  F --> H[Property rights / landlord response]
  F --> I[RFQ / supplier quotation / inspection]
  F --> J[Applicable financing / purchase / service terms]
  G --> K[Contract and applicable policy permissions]
  H --> K
  I --> K
  J --> K
  K --> L[Installation eligible]
  L --> M[Human installation evidence]
  M --> N[Commissioning pending]
  N --> O[Human commissioning evidence]
  O --> P[Monitoring ready: own project, empty until records exist]
  P --> Q[Approved monthly expectations + generation records]
  Q --> R[Corrections / charts / KPIs / diagnosis]
  R --> S{Demand-growth context?}
  S -- Yes --> T[Versioned expansion request]
  T --> U[Conditional human review + P02/P03 evaluated saved return]
  U --> C
  F --> V[Captured report versions / current Copilot context]
```

Evaluated, saved, preferred, approved, installed and operational are separate states. A preferred selection records no bank/utility approval. Milestones 02–07 derive automatically from their confirmed business conditions through `synchroniseMilestones`. Historical receipts remain intact when invalidated. Stage 08 still requires explicit monitoring/verification confirmation; data availability alone does not certify performance. Installation never switches Project A to C.

## Runtime and state

- Entry: `src/services/p04/integration.ts`, `p04Integration` / `createMockP04Adapter()`.
- Contracts: `src/services/p04/contracts.ts`.
- Shared P03 mapper: `src/services/p04/studioInput.ts`, `inputFromStudioSnapshot()` accepts the existing P03 `StudioSnapshot` and P02 `ScenarioResult`; it copies data without calculating.
- Inputs: `src/services/p04/inputs.ts`, immutable validated input cache and explicit preferred pointers. Local persistence key `enerpath:p04:inputs:v1`; reset is registered with the team's existing reset mechanism.
- Business state: existing `useWorkflow.overlays[projectId + ':' + snapshotId]`; no competing global workflow store.
- Existing integrations retained: `ServiceAdapter.evaluateScenario`, P02 evaluation hook, `useJourneys`, `useShares`, `useReportHistory` and the shared event bus.
- P04 routes accept `?snapshot=<saved-id>` for exact-version context. Project/role/source changes remount local forms; ordinary Monitor tab changes retain valid chart/import/settings state.
- Saved inputs and original observations are immutable. Corrections, responses and request histories are separate overlays. Returning to a previously preferred version restores its original workflow; historical versions have read-only detail drawers and links under Scenario workflow history.

## Common identity and errors

Every request/return uses `P04Identity`:

```ts
{ projectId: string, scenarioId: string, snapshotId: string, revision: number }
```

`revision` is a positive integer. Snapshot, project, site, scenario and result identities must agree. `contractVersion` is `P04-1`. All interface payloads are typed; transport implementations must additionally validate untrusted JSON on the server. Local adapters throw `Error` with a business message before committing invalid state. The current confirmation dialog exposes these errors. A real transport should map them to the existing `ServiceError` contract (`code`, `message`, `fieldErrors`, `retryable`, `requestId`).

An `evidenceVersion` is an opaque equality token. Echo it exactly; do not parse it or treat it as cryptographic authorisation. Changed relevant evidence marks pending requests `STALE`. Unknown requests, wrong source/revision, duplicate returns, stale evidence, unsaved results and fabricated installed assets are rejected. `UNSUPPORTED` returns contain a note and **no** saved result. They keep unresolved business conditions unresolved.

## Inputs

| Contract / producer → consumer | Required fields and validation | Local adapter / remaining work |
| --- | --- | --- |
| `P04Input`: P01/P02/P03 → P04 | `project`, `site`, `saved`, `policyBlockers`, `observations`, `contractVersion`. `saved` carries immutable input/result, matching scenario/revision, saved status, calculation version, policy/tariff/assumption references. Project/site IDs agree; metrics are finite or explicit `null`. Optional `assessment` reuses `ScenarioDraftInput`; optional `finance`, `evaluatedLoanTerms`, supplier/landlord context, evaluated alternatives and P02-produced `monthlyCosts` must describe the same scenario. | `provideInput(input)` validates, freezes and retains the input. It does not select, approve or install it. P02/P03 must supply real evaluation/design results. External monthly cost charts stay unavailable until `monthlyCosts` is supplied; canonical tariff/O&M assumptions are never applied to an unknown external result. |
| Preferred selection: P03 → P04 | Exact `P04Identity` plus nonempty human selection reason. Existing evaluated saved context and Business/Developer role required. | `selectPreferred(source, reason)` initialises or resumes only this workflow, preserving all other versions. Native P03 decision review drafts are consumed by the P04 compatibility boundary; other producers use this explicit port. |
| Policy blockers: P02 → P04 | Existing `Blocker[]`; ID, severity/status, owner, required evidence/actions and affected scenarios. Unresolved blocking items in the supplied input/result gate installation. | Consumed by `initialOverlay.externalBlockers` and `milestoneBlockers`. A material new evaluation uses a new saved version; do not silently edit historical blockers. |
| `P04SharingContext`: P05 → P04 | `shareId`, `role`, exact `source`, `expiresAt`, `revoked`, allowlisted `fields`. | `validateSharingContext()` checks local role/expiry/revocation/identity shape and refuses confidential fields. Actual authentication, signatures, redaction and access enforcement remain P05/server responsibilities. Existing `sharedProposal()` continues to supply safe mock DTOs. |
| `P04ObservationBatch`: monitoring provider → P04 | Exact `source`, `sourceLabel`, `records: Observation[]`. Each record needs unique ID/month, matching site, valid dates after commissioning, positive approved baseline, adjusted expectation or `null`, generation or `null`, coverage 0–100. | `receiveObservations(batch, reason)` requires commissioning, appends immutable original records, rejects duplicates/cross-site/pre-commissioning records. Initial/new monthly expectations come from the producer, never inferred by P04. |

### Example: P02 result / P03 save / explicit preference

```ts
import { inputFromStudioSnapshot } from '@/services/p04/studioInput';
import { p04Integration, identityFor } from '@/services/p04/integration';

// studioSnapshot: existing P03 StudioSnapshot with P02 evaluated result.
// scenarioInput: matching saved input, including real assets and version refs.
// Expansion returns also carry origin: {requestId, source: originalIdentity}.
const input = inputFromStudioSnapshot(studioSnapshot, {
  contractVersion: 'P04-1', project, site,
  input: scenarioInput,
  assessment: evaluatedScenarioDraftInput,
  policyBlockers, observations: [],
  // Include finance/evaluatedLoanTerms only when an applicable pack is supplied.
});
p04Integration.provideInput(input);        // evaluated + saved, no adoption
p04Integration.selectPreferred(
  identityFor(project.id, studioSnapshot.id),
  'Business owner selected this saved version',
);                                      // preferred, still not approved
```

`src/services/p04/mockInputs.ts::mockPreferredScenario()` is an **explicit** demo/test producer for canonical loan/PPA/purchase/procurement cases. It is never called on application startup. Tests confirm that `provideInput` alone leaves preference and workflow activation unset.

## Outputs

Every `P04Request` has `id`, `contractVersion`, exact `source`, `evidenceVersion`, `detail`, `status`, `reason`, `createdAt` and optional `resultSnapshotId`. Status is `PENDING_EXTERNAL | EVALUATED | UNSUPPORTED | STALE`.

| `detail.kind`: producer → consumer | Required detail / behavior | Source function and mock behavior |
| --- | --- | --- |
| `QUOTE_EVALUATION`: P04 → P02/P03 | `quoteId`, `capexRm`, `annualOmRm`, `includedOmYears`, `confirmedAssumptions: string[]`. Missing O&M remains `null`. Quote B's explicit 1% assumption is recorded. Returned CAPEX must match the quotation. | `QuotationEvaluation`, `selectReceivedQuote`, `requestEvaluation`. Creates retained request/draft; original approved source is unchanged. No unsupported savings are invented. |
| `FINANCING_TERMS`: P04 → P02 | `offer: FinanceOffer` with positive amount, integer tenure, nonnegative annual rate and conditions. New terms block acceptance under old economics. | `useShares.respond` retains offer + request. Returned `evaluatedLoanTerms` must match. New evaluated scenario needs separate preference before its own approval and funding workflow. |
| `ALTERNATIVE_PATHWAY`: P04 → P02/P03 | `scenarioId`. Remains an evaluation request, never auto-approved. | `DeclineRecovery` reveals supported options only after decline; `requestEvaluation` persists the request. |
| `EXPANSION_REVISION`: P04 → P03/P02 | Existing `RevisionHandoff`: project, draft ID/version, parent snapshot, event/evidence version, proposed extra/total capacity and original installed capacity. | `RevisionActions` / `revisionHandoff`. Only demand-growth context permits expansion. Current conditional human review is required before an evaluated return can open the separate adoption version. |
| `STAKEHOLDER_SHARING`: P04 → P05 | `recipient`, `purpose`, allowlisted `fields`, `expiresAt`. Carries the same project/scenario/version source. | Request-only transport contract. P05 must authorise/create/deliver a real grant; evaluation-return API rejects sharing requests. Existing local grant UI remains simulated. |
| `P04AdoptionStatus`: P04 → P01/P03/report consumers | Exact `source`, internal review, financing readiness, milestone current/blocker lists and installed `{capacityKwp, commissioningDate, assetIds}`. Unknown values remain `null`. | `adoptionStatus(projectId, snapshotId)` derives current business state. Root PROJ-C remains 200 kWp; a separate expansion version reports changed capacity only after its own installation and commissioning. No P01/P03 asset store is automatically overwritten. |

### Example request / return

```ts
const request = p04Integration.request(
  { projectId: 'PROJ-A', scenarioId: 'P-LOAN', snapshotId: 'SNAP-A-001', revision: 1 },
  { kind: 'ALTERNATIVE_PATHWAY', scenarioId: 'P-PPA' },
  'Review funding after lender decline',
);
// request.status === 'PENDING_EXTERNAL'; nothing external is sent by the mock.

p04Integration.receiveEvaluation({
  contractVersion: 'P04-1', requestId: request.id,
  source: request.source, evidenceVersion: request.evidenceVersion,
  status: 'EVALUATED',
  saved: evaluatedSavedInputFromP02AndP03,  // new immutable saved ID
  note: 'Evaluated design and policy result supplied by the producer',
});
// The source saved snapshot and historical approval records are retained.
// A replacement draft may mark the active adoption condition review-required.
// No child adoption workflow is created yet. The returned version is not preferred.
// Explicit selectPreferred(...) is still required for adoption.
```

An unsupported response is `{contractVersion:'P04-1', requestId, source, evidenceVersion, status:'UNSUPPORTED', note:'No compatible evaluation available'}` with **no** `saved` field. Duplicate/stale returns never replace a captured result.

## Business functions and affected pages

| Successful action | Guarded function / state | Automatic downstream views |
| --- | --- | --- |
| Add/remove/attach document | `commands.setDocument`, required-name membership, editable application state | Checklist, missing count, FundingReadiness, LoanApplication and Copilot all read the same overlay. |
| Submit/review/approve/accept loan | `transitionLoan`, preferred version check, current evidence, changed-term guard | Financing condition and derived milestone 05; installation gate remains blocked by other prerequisites. |
| Landlord request / response | `useJourneys.createProposal/submitProposal`, `useShares.respond`, version-scoped subscription | Exact property workflow updates. Request Changes permits successor proposal; lease gap and permissions remain independent. |
| RFQ / supplier response | `useJourneys.createRfq`, `useShares.respond` | Exact request response status and received quote list update immediately. Quotation selection requests evaluation. |
| Human approval and prerequisites | `useWorkflow.update`, `reconcileMilestones`, `synchroniseMilestones` | Current stage receipts/eligibility update without duplicate manual status entry. Material changes retain prior receipts as review-required. |
| Installation / commissioning | `commands.recordInstallation/recordCommissioning` | Installation enables commissioning, valid commissioning enables own-project monitoring and automatic stage 07. No fabricated generation. |
| Observation batch / correction | `receiveObservations`, `commands.applyObservationImport`, `currentObservations` | Charts, KPI totals/coverage, derived alert classifications, event-specific actions and report projections react immediately. Original values remain unchanged. |
| Diagnosis next action | `diagnosisChoices`, `recordDiagnosisAction` | Persisted per-event action, reason/date/evidence version; no longer a no-op audit-only command. Wrong actions for weather/missing data are refused. |
| Revision create/decline/modify | `createRevision`, `decideRevision`, retained requests/history | Final decisions never overwrite predecessors; new evaluated version has independent approval/installation state. |
| Report capture | `reportSources`, `makeReport`, `useReportHistory.record/historicalReport` | Exact selected source overlay is used. Captured HTML/JSON stays unchanged after later corrections/decisions. Null cash flows stay unknown, not zero. |
| Copilot draft action | `applyCopilotRevision` → same `createRevision` command | Current project, route, saved source and evidence guards are reused; the same retained expansion evaluation request is created; no direct approval, signature or external delivery. |

## Events and replacement

P04 reuses the existing `AppEvent` bus rather than expanding unrelated shared stores. Consumers subscribe with `stores/events.subscribe`.

| Event | Payload / expected consumer |
| --- | --- |
| `P04_WORKFLOW_CHANGED` | Project/scenario/snapshot/revision/action after a workflow or stakeholder response. P01/P03 refresh read-only status; do not infer approval from a save. |
| `FINANCE_DECLINED` | Exact source; P04 shows alternatives and keeps financing unresolved. |
| `QUOTE_CONFIRMED` | Exact source and action; integration transport exports the retained quotation request to P02/P03. |
| `OBSERVATION_IMPORTED` | Exact source; actions distinguish corrections and received original batches. Monitoring, reports and Copilot refresh from state. |
| `REVISION_APPROVED` | Conditional revision review only; installed asset is unchanged. Integrator still needs evaluated saved successor and separate adoption gates. |
| P03 preferred selection | P04 consumes native P03 saved decision review drafts; other transports call `selectPreferred(exactIdentity, humanReason)`. Evaluation and save events alone never activate adoption. |
| `DEMO_RESET` | Existing reset clears P04 overlays/input cache/mock shares/history as well as the team's registered modules. |

Replace `createMockP04Adapter` transport calls with authenticated service calls implementing `P04IntegrationAdapter`. Persist request IDs and reject replay server-side. Validate responses before handing them to P04, and return evaluated results only after P02 evaluation and P03 immutable save. Keep P04 business commands/identity checks. Replace the sharing adapter with P05 authorisation; do not use localStorage/role switches as production security.

## Remaining external dependencies

1. Full evaluated-input/design publication and P01 project/site registration for custom projects. Native P03 saved decision reviews are now consumed for registered context; uncaptured fields remain unavailable.
2. P02 quote/offer/alternative/expansion evaluation and real policy blocker updates. Local tests supply compatible mock results; pending requests are not claimed as live integrations. External inputs never borrow the canonical alternative, weather-stress or commercial records implicitly.
3. Applicable lender document packs, provider directory/RFQ scope and landlord commercial context for additional projects; absent packs remain unavailable rather than copied from Project A.
4. P05 server grants, recipient authentication, audit persistence and delivery. No emails/messages are sent by P04.
5. Authorised monthly baselines/device ingestion and independent commissioning verification. A commissioned project without records displays a useful empty monitoring state.
6. Promotion of the newly commissioned expansion's installed context into P01/P03 asset records. Parent asset/history remains immutable in P04.

## Verification

`p04-internal-integration.test.ts` covers readiness/financing, landlord version isolation/resubmission, RFQ→quote request, installation→commissioning→own monitoring, corrections→diagnosis/report history, stale/replay rejection and separately commissioned expansion capacity.

`p04-integration-contracts.test.ts` consumes existing P02 result/P03 snapshot types and rejects malformed/unsaved/cross-context/mutated inputs, unsupported-result fabrication and invalid sharing contexts. `p04-preferred-ui.test.tsx` verifies sidebar access, clean initial empty state and explicit preferred activation without approval. Existing P04 tests now provide explicit preferred mock input where a formal workflow is exercised.

Final commands: `npm run typecheck`, `npm test`, `npm run build`. Actual delivery counts/hashes are recorded in the delivery message; do not treat an earlier progress document's historical test count as the current result.

Browser verification limitation: the Windows browser tool stopped because it could not identify the active Chrome URL confidently. Lifecycle page transitions were verified by the P04 UI integration tests; this delivery does not claim an additional manual browser pass.

Delivery verification (2026-12-05 MYT): `npm run typecheck` passed; the full suite passed 309/309 tests across 55 files; `npm run build` passed. The final RFQ, landlord, Copilot and adapter follow-up checks also passed. Canonical fixture files and P01/P02/P03/P05 modules were not changed. Implementation commit: `2db8b98`; lifecycle/contract tests: `d7c8b0a`; pre-change audit: `79eef2c`.
