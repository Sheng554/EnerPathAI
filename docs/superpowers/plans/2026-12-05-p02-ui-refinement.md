# P02 UI refinement implementation plan

Goal: make policy and investment decisions readable without changing the deterministic engines.
Baseline: origin/main 309a796. Branch: feat/p02-ui-ux-refinement.

- [x] Policy: compact searchable register, independent focus, authoritative per-programme checks, evidence and isolated what-if disclosure. Test focus versus selection and source/check semantics; commit and push.
- [x] Finance: grouped controls, active/baseline context, dynamic Top 3 and on-demand alternatives, signed lifecycle chart/data, affordability and cashflow bridge. Preserve hooks, exact inputs and P04 composition. Test interactions; commit and push.
- [x] Run full suite (304/55), typecheck and build; review scoped diff. Latest main 9c849c3 integrated.
- [x] Run canonical audit and document its inherited checksum failure; do not alter frozen data.
- [x] Document actual browser capability (disabled), preserved P04 boundary and remaining visual verification.
- [ ] Browser visual acceptance and canonical owner reconciliation remain external merge gates.

Design: use existing shared cards, tabs, fields, green/neutral tokens. Coordinated responsive grids; detail panels are disclosed on demand, not a fixed-height dashboard. No engine, fixture, P04 shell, Studio, Admin or global styling changes.
Browser baseline: local browser connector disabled in Work settings; supplied screenshots are the available visual baseline. Do not claim viewport measurements or screenshots without actual browser access.


## Final decision UX refinement follow-up

User-authorised design: targeted Assessment token aliases; policy conclusion/conflict resolution above the workspace, editorial programme guides, grouped evidence checks and priority action checklist; Finance Data year explorer, evaluated milestones, and a secondary full-width grouped table with exact CSV export. Preserve the existing evaluation hooks, rules, snapshots and P04 composition.

- [x] Assessment scoped colour adjustment; run existing assessment/UI tests; commit/push.
- [x] Policy decision presentation and rule visuals; test conflict/source/unknown/isolated exploration; commit/push.
- [x] Finance evaluated-data explorer, milestones and grouped table/CSV; test exact annual values and edits; commit/push.
- [x] Responsive/localisation polish, independent review and full verification on latest main 24a42cd: 334 tests/62 files, typecheck/build pass. Handoff records the inherited checksum audit failure.
- [ ] Real browser visual acceptance and canonical checksum owner reconciliation remain open; no unsupported acceptance claims.
