# P04 fast-track adoption demo

This is an explicitly simulated lifecycle runner. It uses the current saved preferred scenario and the normal P04 business stores. It does not approve the initial internal review, edit the approved scenario, submit to outside organisations or generate historical exports.

## Competition walkthrough

1. As **Business Owner / Energy Manager**, evaluate and save a scenario in Energy Studio, then select it for internal review.
2. In Adoption Workspace, open **Internal review** and choose **Request review**.
3. Switch to **Business Approver**. Open the exact-version request in **Requests & reviews** and approve it manually.
4. Switch back to **Business Owner / Energy Manager** and open Adoption Workspace.
5. Select **Fast-track adoption**, read the confirmation and choose **Run demo workflow**.
6. Follow the live operation label. The workflow stops with a specific blocker if the supplied records cannot support an operation. Successful operations and their version-bound simulated receipts remain available.
7. After solar commissioning, choose **Energy Monitor**. There are no automatically invented generation readings.
8. If compatible data is available, separately select **Advance to operational review** and confirm. The supported future sample supplies weather-related, sustained underperformance and missing-data examples without switching to another project.
9. Review Performance Alerts, open diagnosis and inspect Outcome verification in Report Centre. A compatible demand-growth case can create a separate revision draft; installed capacity and the original approval remain unchanged.

## Guards and data

- Entry requires the mock service adapter, an editor role, an evaluated saved preferred version, and a recorded manual Business Approver decision. Set `VITE_DISABLE_DEMO_FAST_TRACK=true` to remove the demo actions. Replacing the mock adapter disables the runner.
- Full captured evaluation inputs must reproduce the approved capacity, pathway, upfront equity, debt service, annual benefit and NPV through the existing finance engine. An older Studio snapshot without captured inputs must be re-evaluated, saved and manually approved; unrelated canonical financial values are never substituted.
- Property, technical, RFQ, quotation, funding, contract, installation, commissioning and operational-readiness operations update the same stores used by manual workflows. Business receipts include project, scenario, snapshot, revision, pathway, actor and simulated provenance.
- Owned sites do not receive landlord approvals. Rented sites require supplied commercial terms, a scoped proposal, a simulated landlord response and independent lease coverage evidence. Existing unresolved terms pause the run.
- The approved financial terms are preserved. Changed supplier prices, maintenance scope, loan principal, tenor or interest rate require evaluation and human approval rather than automatic acceptance. Existing supplier choices are retained.
- Cash purchases require available funds and operating reserve; PPA uses its evaluated service terms. Procurement creates no RFQ, bank application or solar installation; property, solar technical and commissioning milestones are not applicable.
- Known property, technical and financing conditions are satisfied only by explicit simulated receipts for their respective business operations. Budget deficits, policy incompatibilities, spatial conflicts and unrecognised blockers are not silently cleared.
- Installation and commissioning are separate commands and evidence dates. The installed asset is an overlay bound to the exact saved version; the immutable approved snapshot remains unchanged.
- The future monitoring sample is compatible only with the supplied **200 kWp / 270,000 kWh annual forecast** baseline and matching recorded equipment/monthly forecast. Readings must be after commissioning and must not collide with existing records. A 150 kWp system stays a 150 kWp system and requires its own compatible readings.
- Expansion comparison is offered only when the compatible demand and economic assumptions also match the existing supported planning case. Expansion is a new review, not installed capacity.
- Finance and Outcome report availability follows real versioned local records. Original imported observations are included even before a correction is made. No report history entry is created until the user exports or captures a report through the existing workflow.
- Concurrent runs are rejected. Completion is idempotent; a paused run retains receipts and reuses matching requests. Demo reset cancels the in-flight run and clears the generated state through the existing reset registry.

## Verification and limits

The new service and UI tests cover entry/confirmation guards, manual approval, loan/cash/PPA execution, rented property and lease resolution, 150 kWp isolation, compatible operational observations, diagnoses, report availability, independent expansion drafts, changed quotations, missing captured inputs, duplicate execution and reset cancellation.

The frozen GET procurement example remains incomplete at the policy source/evidence level and correctly pauses. The successful procurement path is independently exercised using an explicitly labelled, fully evaluated **producer mock** through the typed integration port; it does not claim that the existing GET sample is eligible.

Only P04 components, monitoring domain code, services and existing integration consumers are changed. P01/P02/P03/P05 implementations, financial formulas and the frozen dataset are unchanged. Server authorisation, real submissions and final cross-member wiring remain integration responsibilities.

Relevant commands:

```bash
npx vitest run src/tests/p04-fast-track.test.ts src/tests/p04-fast-track-ui.test.tsx --maxWorkers=2 --minWorkers=1
npm run typecheck
npm run build
```
