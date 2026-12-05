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

- Final `npm test`: **99/99 passing**, 15 test files. Original baseline: 77 tests.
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
- **External systems:** no banking, IoT, real document upload/storage, paid AI or regulatory approval. File selection validates metadata; monitor CSV is synthetic input. Canonical reports preserve saved readings; corrections remain a workflow overlay rather than rewriting saved snapshots.
- Reports for PPA and future projects use explicitly named local projections of canonical data. Landlord reports exclude finance/cashflow details. Historical finance exports retain the exact checklist/loan state captured at export.

## Code map and commits

- `src/features/p04/`: pages, scoped CSS, drawers, forms, charts, Copilot, exports and workflow overlay.
- `src/services/p04/`: canonical read adapter, share DTOs and report-source/template adapter.
- `src/domain/monitoring/{p04,import}.ts`: coverage, sustained deviation and CSV validation rules.
- `src/tests/p04-*`: adapter, domain, role, workflow, export consistency and integrated route journeys.
- Implementation commits run from `f9ff424` through `297b9e6`; inspect with `git log --reverse --oneline 7909845..HEAD`. Each functional slice has its own commit. Subsequent refinement commits include the final scoped reference styling, evidence drawers, thresholds, export-history consistency and accessibility fixes.
- Branch: `feature/p04-adoption-monitoring`. Main is not merged or modified.

See [p04-handoff.md](p04-handoff.md) for the runnable demo walkthrough and reset behavior.
