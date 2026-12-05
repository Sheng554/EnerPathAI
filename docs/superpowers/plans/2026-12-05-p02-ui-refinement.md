# P02 UI refinement implementation plan

Goal: make policy and investment decisions readable without changing the deterministic engines.
Baseline: origin/main 309a796. Branch: feat/p02-ui-ux-refinement.

- [ ] Policy: compact searchable register, independent focus, authoritative per-programme checks, evidence and isolated what-if disclosure. Test focus versus selection and source/check semantics; commit and push.
- [ ] Finance: grouped controls, active/baseline context, dynamic Top 3 and on-demand alternatives, signed lifecycle chart/data, affordability and cashflow bridge. Preserve hooks, exact inputs and P04 composition. Test interactions; commit and push.
- [ ] Verify full suite, typecheck, build, canonical audit/checksum; review scoped diff. Document actual browser capability and remaining visual verification; commit and push.

Design: use existing shared cards, tabs, fields, green/neutral tokens. Coordinated responsive grids; detail panels are disclosed on demand, not a fixed-height dashboard. No engine, fixture, P04 shell, Studio, Admin or global styling changes.
Browser baseline: local browser connector disabled in Work settings; supplied screenshots are the available visual baseline. Do not claim viewport measurements or screenshots without actual browser access.
