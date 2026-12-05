# P04 implementation progress

## Verified baseline — 2026-12-05 MYT

- Workspace: `C:/Users/SCSM11/Documents/Hackathon/ATOX x APU/EnerPathAI`, the open VS Code EnerPathAI folder.
- Remote: `https://github.com/Sheng554/EnerPathAI`; branch `feature/p04-adoption-monitoring`, base `7909845` from fetched origin/main. Initially clean.
- Existing architecture: React 18, TypeScript, Vite 5, Tailwind 4, Zustand; lazy router, ProjectScope, RoleGuard, shared service adapter/event bus/reset registry.
- Existing tokens: white surfaces, canvas #f3f5f5, lime #7cf04a, Inter/system font, compact 6px cards. Reuse Card/PageHeader/Button/Dialog/Badge and accessible chart conventions. Desktop reference inspected at 1440px; initial mobile reference also observed.
- Baseline `npm test`: 77/77 passing, existing Router future warnings and assessment act warnings. `npm ci` completed; pinned dependencies have pre-existing advisories. No lint script exists.
- Canonical SHA-256 matches Downloads JSON: f7898c154ed22cf49d0d1e837e83aee601b0eafb82c94fff8b38cc7f7f2ab391. Fixture remains frozen.
- P02 Finance route is still an IntegrationPlaceholder on origin/main. P04 will provide a removable workflow host, consume canonical calculated results, and not implement a second finance engine.
- P05 Shared route is still an IntegrationPlaceholder. P04 will supply explicit demo grants/allowlisted recipient DTOs behind that seam; production grants remain P05-owned.
- P03 Studio currently supports Project A only. C revision handoff must show an explicit pending integration preview rather than claim to edit C in Studio.
- Shared AppEvent has a minimal typed P04 extension for quote confirmation, finance decline, observation import, revision approval and workflow changes. Existing event payloads remain intact.
- Commands execute through the provided command runner in the exact VS Code repository. Windows computer-use skill prohibits typing commands through terminal UI; the repository and files are the same.

## Delivery status

P04 frontend demo implemented in the existing teammate repository. No separate application or new dependency was introduced. The canonical fixture remains immutable. Backend integrations remain the explicit seams below.

| Area | Delivered |
| --- | --- |
| Foundation | Scoped canonical adapter, versioned persisted overlay, role/project/snapshot guards, audit and reset integration |
| Finance | Overview/Application/Quotations tabs, capital and monthly-cost charts, 7-document checklist, evidence drawers, simulated loan lifecycle, decline recovery, quote comparison and draft sensitivity |
| Adoption | Eight milestones, focused drawers, internal review, owned/leased property evidence, RFQ/inspection, separate contract/regulatory/finance gates, commissioning evidence |
| Shared recipients | Allowlisted demo grants, expiry/revocation/version guards, scoped landlord/provider/finance/approver responses |
| Monitoring | Original/weather-adjusted/observed generation, residual chart, missing-data gaps, observation table, corrections import, versioned thresholds, diagnosis and snooze history |
| Review | Event-specific evidence, weather/demand separation, expansion comparison, draft revision, human review and guarded successor metadata |
| Copilot | Contextual drawer, deterministic evidence-linked answers and confirmed draft action; explicitly a mock |
| Reports | Eight business templates, explicit source selection, charts, scoped HTML/JSON/print export, immutable export history metadata and deep links |
| Refinement | Teammate shell and green tokens retained; scoped reference-inspired typography, fine borders, metric bands, underline tabs, progressive disclosure and mobile layouts |

## Validation — 2026-12-05 MYT

- Initial delivery `npm test`: **99/99 passing**, 15 test files. Original baseline: 77 tests. See the refinement validation below for the current result.
- Final `npm run build`: passed, including TypeScript compilation. `npm run typecheck` also passed during integration.
- `git diff --check`: passed. Existing line-ending conversion notices are harmless.
- Canonical SHA-256 remains the value above; no fixture or package dependency changes.
- Browser review covered desktop Finance/Adoption/Monitor/Reports and review interactions, mobile Adoption, and Reports at 1024px/390px during refinement. Final Finance styling was additionally inspected in native Chrome. Browser access later became unavailable; native Chrome provided the final visual fallback.
- JSON export was downloaded and inspected: correct Project C snapshot, explicit null June observation, no fabricated reading. Integrated tests exercise application transitions, retained RFQ drawer fields and event-specific review navigation.
- Existing React Router future warnings, assessment test `act` warnings and Vite large-chunk warnings remain. There is no lint script.

## Integration boundaries

- **P01:** existing project selection, role/session, navigation, shared controls, reset registry and shell reused. Minimal shared edits: router, navigation permissions, AppShell Copilot trigger, AppEvent union.
- **P02:** Finance is a removable execution-workflow host. Canonical evaluated results are consumed; no second financial engine or real lender service is implemented. Monthly cost uses visibly stated assumptions.
- **P03:** Project A Studio remains owned by P03. Project C revision has an explicit pending adapter preview; approved internal successor metadata does not install equipment or produce a new evaluated financial snapshot. Installed capacity stays 200 kWp.
- **P05:** `/shared/:shareId` uses local demo grants and recipient DTO allowlists. Production authentication, issuance, delivery and authorization require P05/server enforcement. No messages are sent.
- **External systems:** no banking, IoT, real document upload/storage, paid AI or regulatory approval. File selection validates metadata; monitor CSV is synthetic input. Reports now offer canonical or corrected observations explicitly; corrections do not rewrite saved snapshots.
- Reports for PPA and future projects use explicitly named local projections of canonical data. Landlord reports exclude finance/cashflow details. Historical finance exports retain the exact checklist/loan state captured at export.

## Code map and commits

- `src/features/p04/`: pages, scoped CSS, drawers, forms, charts, Copilot, exports and workflow overlay.
- `src/services/p04/`: canonical read adapter, share DTOs and report-source/template adapter.
- `src/domain/monitoring/{p04,import}.ts`: coverage, sustained deviation and CSV validation rules.
- `src/tests/p04-*`: adapter, domain, role, workflow, export consistency and integrated route journeys.
- Implementation commits run from `f9ff424` through `297b9e6`; inspect with `git log --reverse --oneline 7909845..HEAD`. Each functional slice has its own commit. Subsequent refinement commits include the final scoped reference styling, evidence drawers, thresholds, export-history consistency and accessibility fixes.
- Branch: `feature/p04-adoption-monitoring`. Main is not merged or modified.

See [p04-handoff.md](p04-handoff.md) for the runnable demo walkthrough and reset behavior.

## Business-journey refinement — 2026-12-05 MYT

The two supplied review documents were checked against original P04 FR/TC requirements, the overall workflow contract, Blueprint and frozen data. This is an incremental change on the same branch, preserving the teammate shell, controls and styling.

| Review phase / FR | Implemented behavior | Evidence |
| --- | --- | --- |
| Landlord — FR-069/070, TC-14 | Business creates a scoped proposal, previews exact fields, confirms submission; DRAFT → SUBMITTED_DEMO → PENDING → recipient decision. Changes/decline/approved revisions produce explicit successors. Previous terms and responses remain. Only the P-PPA rental consent blocker changes; lease, engineering and regulatory conditions remain separate. | `p04-landlord-journey`, `p04-cross-role` |
| RFQ/quotes — FR-071–074, TC-15 | Persisted versioned RFQ includes actual recipient, scenario and deadline. The shared provider sees that RFQ and submits structured equipment, CAPEX, O&M, warranty, exclusions, unknowns and payment terms. Received quotes appear in Finance, and selection creates a separate pending evaluation draft. | `p04-rfq-journey`, `p04-cross-role` |
| Adoption — FR-067/068/077/079, TC-13 | Loan, purchase, rented PPA and procurement use different funding/contract evidence. Irrelevant bank/installation steps are marked NOT_APPLICABLE. Completion receipts bind version and evidence; changes invalidate affected completions, retaining history. Installation checks live prerequisites and receipts. Project C remains a labelled seeded installation. | `p04-adoption`, `p04-adoption-pathways` |
| Monitor — FR-081–088/094, TC-17 | Null, non-finite, negative or invalid denominators give N/A. One shared classifier distinguishes weather-related, isolated/sustained performance, missing readings and demand growth. Correction/threshold overlays drive classification. Expansion lives in the dedicated 2028 demand-growth review; missing data prioritises readings, performance prioritises inspection. | `p04-monitor`, `p04-diagnosis`, `p04-cross-role` |
| Revision — FR-089/090/092, TC-18 | Central typed creation/decision functions; monotonically versioned successors, immutable decision history, strict reviewer/status/evidence guards, explicit modify action and downloadable P02/P03 handoff preview. Evidence changes require re-evaluation. Final versions cannot be silently replaced. | `p04-revision`, `p04-copilot-context` |
| Copilot — FR-091–093 | Route, scenario/source, diagnosis and selected observation context resolve centrally. Replies use corrected readings and current thresholds. Confirmation checks captured route/evidence again and uses the same revision function as Review. Non-demand reviews link to demand growth rather than default to expansion. | `p04-copilot`, `p04-copilot-context` |
| Reports — FR-080, TC-13/23 | Landlord/RFQ reports use the selected actual workflow record. Monitor reports explicitly select original/corrected observations. ESG includes canonical emissions estimate, provisional factor, renewable target and gap. Export history captures an allowlisted synthetic DTO and verifies its fingerprint; an unavailable legacy reconstruction is rejected rather than substituted. | `p04-reports` |
| Indicative finance response — FR-076/078 | Amount, tenure, rate and conditions are structured separately from the response reason and visible in Application. Terms do not change evaluated economics or imply disbursement. | `p04-shares` |

### Current verification

- `npm test`: **114/114 passed**, 21 files (15 additional tests since the 99-test delivery).
- Final `npm run typecheck`: passed. Final `npm run build`: passed (2,317 modules; Vite build 13.65 seconds), after the indicative-finance slice and presentation fixes.
- Browser/native Chrome: inspected Finance quotations, Adoption roadmap/property drawers, actual proposal creation and confirmation, actionable shared landlord preview, Monitor classifications, demand-growth review and confirmed revision draft, Copilot, proposal-bound Report Centre, and actual generated A4 print preview. The property report rendered as one page; printing was cancelled. Nested-drawer layering was discovered visually, fixed and rechecked.
- Cross-role UI tests execute business → landlord changes → business successor → landlord response, and business RFQ → provider structured quote → Finance draft selection. Additional tests cover stale milestones, invalid denominators, demand review routing, final revision protection, stale Copilot confirmation and immutable historical reports.
- Canonical hash is unchanged: `f7898c154ed22cf49d0d1e837e83aee601b0eafb82c94fff8b38cc7f7f2ab391`. No dependency, shared design-token, P03 Studio or assessment code changes in this refinement.
- Existing Router/assessment warnings and Vite >500 kB chunk warnings remain; no lint script exists.

### Refinement commits

| Commit | Change |
| --- | --- |
| `84acbc8` | Versioned landlord proposal/consent lifecycle |
| `407b482` | Actual RFQs, structured provider quotes, evaluation drafts |
| `2d2b878` | Pathway prerequisites and stale milestone invalidation |
| `00e3369` | Valid evidence classification and demand-growth review |
| `3f9619b` | Central revision successors and decision history |
| `5a27084` | Contextual Copilot and stale confirmation protection |
| `8e5496d` | Exact workflow report sources and corrected export history |
| `e944b6b` | Cross-role UI integration and evidence boundary checks |
| `1a22699` | Structured indicative finance terms |
| `0b6e589` | Nested drawer stacking/focus, accurate displayed Copilot context and readable P04 formatting |

Release notes are committed afterward. Inspect `git log --oneline a612253..HEAD` for the complete sequence.

### Remaining integration limitations

- **P02:** the existing `EvaluateRequest`/mock adapter was inspected. Edited hashes explicitly return UNSUPPORTED. Arbitrary supplier/loan edits therefore remain pending P02; canonical Quote B sensitivity stays labelled with its explicit assumption. No edited quote is shown with fabricated recalculated economics.
- **P03:** Project C Studio remains unsupported in this branch. The typed `P04-REVISION-1` JSON preview preserves project, parent snapshot, event, evidence, draft revision and proposed capacity. Conditional internal approval is not a completed evaluated scenario or an installation.
- **P05:** dynamic local demo grants now bind actual proposals/RFQs. Authentication, real grant issuance/delivery/recipient identity and server redaction remain P05 responsibilities. Old seeded landlord/provider links are read-only examples.
- **Monitoring:** no live device/weather service and no new Project A readings are fabricated. Project C remains 200 kWp. Procurement monitoring requires its own future adapter.
- **Persistence:** only synthetic workflow records and allowlisted report DTOs are stored locally, with existing demo reset. No uploaded file bytes or real private records are stored. A historical export from the older metadata-only implementation is shown only if it can be reconstructed with the exact fingerprint.

## Main integration — P02 merge 4642835, 2026-12-05 MYT

- Merged latest `origin/main` into the existing P04 feature branch. The conflicting file was `src/app/router.tsx` (page imports, shared Finance route, policy/admin routes and P04 placeholders).
- Kept P02 Policy Centre, Policy Admin list/detail, assessment decision panel, calculators, shared service changes and Studio evaluation updates. Their implementation files remain identical to `origin/main`; no ours/theirs wholesale replacement was used.
- Added a P04-owned `FinanceWorkspace.tsx` composition wrapper: the default `/finance` opens the unchanged P02 Financial modelling page; Financing execution opens the unchanged P04 workflow. Existing P04 `?tab=overview/application/quotations` links select execution automatically. Both areas are lazy-loaded and retained after first use; P04 CSS is scoped to its own content.
- Added a route integration test that edits P02 capacity to 150 kWp, observes RM450,000 CAPEX, switches to saved P04 financing at RM480,000 requested principal, then returns to the same model input and retained Application tab. This is source separation, not a claim that P04 workflow approvals now bind arbitrary edited P02 models.
- Full merged regression: **228 tests passed in 41 files**, including all incoming P02 tests, enterprise/Studio tests and P04 cross-role journeys. `npm run typecheck` passed; `npm run build` passed (2,343 modules, Vite build 12.09 seconds). Existing non-failing Router/assessment/Three.js and large-chunk warnings remain.
- Frozen fixture remains unchanged. Main itself is not pushed or merged by this task; only `feature/p04-adoption-monitoring` is updated.
- The earlier P02-absent statements describe the pre-merge delivery. P02 now supplies a real typed evaluation engine; wiring every P04 quotation/revision/report overlay to new evaluated saved snapshots remains a separate integration task, with pending states retained explicitly.
