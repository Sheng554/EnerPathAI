# P04 Adoption entry fix

## Observed root cause

P03 VersionsPanel saves immutable evaluated StudioSnapshot records. Its Choose as preferred action calls the persisted snapshot store's startReview(snapshotId), creating a DecisionReviewDraft with DRAFT status. Continue to internal review in Adoption passes only the project route, with no snapshot parameter.

P04 previously subscribed only to its own input/preferred registry. Neither native snapshots nor native review drafts populated that registry. Consequently the valid selection was absent from P04 and the empty-state guard rejected entry. The guard did not require internal approval; the missing producer/consumer bridge caused the reported behaviour.

## Change and ownership

P04Scope subscribes read-only to P03's exported snapshot store. The new studioEntry boundary resolves the latest appended review for the project, or an exact requested historical snapshot. It checks saved identity, project/scenario/revision and calculation version, then validates and freezes the input through the existing P04 interface. The original evaluated result and captured Studio assumptions/layout are retained unchanged; no evaluation is recalculated.

Only captured fields are projected. Missing asset geometry, commissioning history, finance packs and other full evaluation inputs are not borrowed from fixture snapshots. For legacy saves without a pathway object, only the exact project's configured scenario financing model is used. Unknown scenarios require their saved pathway/context. The existing input projection accepts absent uncaptured metadata; reports explicitly identify unavailable references.

The exact-version workflow is initialised with pending/review-required internal approval, never approved or installed. A consumed review ID makes repeat entry idempotent. Existing rejected/changed/approved states and historical overlays are retained. Loading historical records does not replace a newer preferred pointer. An approver can receive the selected review for reading; this grants no business-editor or approval shortcut. Unknown snapshot queries no longer fall back to a different canonical snapshot.

P03, P02, other teammate modules and canonical datasets are unchanged.

## Modified files

- `src/services/p04/studioEntry.ts`: native review resolver and ingestion boundary.
- `src/features/p04/Scope.tsx`: read-only P03 store subscription at the P04 route boundary.
- `src/features/p04/AdoptionPage.tsx`: saved-but-unselected guidance.
- `src/features/p04/workflow.ts`: consumed review marker and review-ingestion action.
- `src/services/p04/canonical.ts`: captured-input projection and exact requested-version lookup.
- `src/services/p04/studioInput.ts`: uncaptured nullable metadata compatibility.
- `src/services/p04/reports.ts`: unavailable reference labels.
- `src/tests/p04-studio-entry.test.ts`, `src/tests/p04-preferred-ui.test.tsx`: regression coverage.
- `docs/p04-integration-handoff.md`, this report: updated integration contract and findings.

## Verification

- TypeScript check passed.
- Targeted regression coverage: native save without selection; native startReview selection; pending-approval roadmap; repeat navigation; project/scenario/revision mismatch; missing saved record; internal approval milestone; rejected/changed status retention; separate version history; store rehydration; approver entry; existing integration contracts.
- 11 checks passed across p04-studio-entry, p04-preferred-ui and p04-integration-contracts on 2026-12-05. UI coverage renders the real application routes and uses the actual P03 save/startReview interfaces.
- Local Adoption route HTTP response: 200. No manual browser/viewport verification was performed for this fix.

## Remaining integration dependencies

The existing native state is sufficient for entry on projects with registered P04 project/site context. New user-created projects still require their real project/site payload through P04Input (or the typed studioEntryInput context argument). P03 native saves do not include a full evaluated finance application pack, evaluated monthly cost breakdown, complete asset geometry or expansion parent identity. Those remain integration-engineer responsibilities through existing typed ports. P04 does not substitute fixture financing, invent technical evidence or promote proposal capacity into an installed asset. Remote authenticated persistence remains outside this local compatibility fix.
