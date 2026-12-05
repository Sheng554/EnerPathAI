# P04 lifecycle audit

Scope: `feature/p04-adoption-monitoring`, Member 4 only. This audit traces business commands rather than toast messages. Canonical JSON, P01/P02/P03/P05 engines and shared global stores remain owned by their original members.

| Workflow | Existing path and storage | Finding / disposition |
| --- | --- | --- |
| Documents → readiness | EvidenceChecklist / DocumentDetails → useWorkflow.update → Overlay.documents → FundingReadiness / LoanApplication | Reactive shared overlay works; strengthen required-name validation and shared readiness selector. |
| Finance decision → adoption | transitionLoan / useShares.respond → Overlay.loan → financingReady / milestoneBlockers | Existing transition edges and explicit acceptance work; changed external terms need an evaluation request before acceptance. |
| Alternative / quotation | DeclineRecovery / QuotationEvaluation → quoteDraft / quoteEvaluations | Received quote request works; alternative and unsupported sample quotes need typed, retained requests. |
| Landlord consent | useJourneys → useShares.respond → proposal subscriber → rentalConsent | Versioned response/resubmission works; restrict propagation to matching proposal scenario version. |
| Supplier response | useShares.respond → journeys.quotations → Quotes subscription | Works; retain scoped DTO and immutable original quote. Add explicit RFQ response state/event. |
| Adoption / installation | completeMilestone / reconcileMilestones / Commissioning | Dependencies and invalidation work; extract reusable evidence commands to guard non-UI adapters. |
| Commissioning → monitor | commissioningEvidence / MILE-07 / MILE-08 → MonitorPage | Gap: page allows PROJ-C only; commissioned projects need their own empty monitoring workspace. |
| Observations → diagnosis | parseObservations → corrections → currentObservations → classifyObservation | Canonical corrections work; no new-project records adapter; audit actions must become event-specific state. |
| Revision | createRevision / decideRevision / revisionHandoff | Preserves installed baseline and predecessor history. Conditional approval is not evaluated adoption eligibility. Prepare separate versioned activation gate, never reuse parent approvals. |
| Reports | reportSources / makeReport / useReportHistory | Captured reports remain immutable. Selected source must use matching overlay, not default snapshot workflow. |
| Copilot | answerQuestion / applyCopilotRevision → createRevision | Uses current evidence and guarded revision command; retain exact-context checks. |
| Integration | canonical projection / shared ServiceAdapter / journey DTOs / revisionHandoff | Reuse these types; add isolated P04 port contracts, validation and replaceable mock adapter. Do not claim missing external engines connected. |

## Verification strategy

Use existing P04 regressions plus focused lifecycle/adapter integration tests. Cover state, invalidation, identity, stale returns, no-op/replay rejection and immutable historical data. Latest user instructions explicitly request tests, typecheck and build for this lifecycle task. Push only the feature branch.

## Delivery reference

`docs/p04-integration-handoff.md` is the final integration guide, including producer/consumer contracts, example payloads, events, mock replacement and responsibilities. Findings above are the pre-change audit; the final guide records delivered behavior and remaining dependencies.
