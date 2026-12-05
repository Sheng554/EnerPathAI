# EnerPath AI five frontend packages analysis

Review date: 5 December 2026. Sources: [the five supplied package specifications](packages/README.md), compared with the [combined specification](EnerPath_AI_Frontend_Requirements.md).

The split preserves the original functional scope and makes ownership clearer. All 110 functional requirements have exactly one primary owner; no primary requirement is missing, duplicated across owners, or changed in text or priority. The packages support isolated fixture-based development, but remain parts of one application with shared routes, state, domain calculations, and access rules. Independent implementation needs agreed contracts before integration.

This review publishes the source documents and analyzes their allocation. It does not implement the frontend or execute their coding-agent directives. The repository remains at the requirements and analysis stage.

## Coverage against the original specification

| Package | Primary FRs | P0 | P1 | P2 | Linked FR rows | Assigned test IDs |
|---|---:|---:|---:|---:|---:|---|
| P01 Foundation, GIS and onboarding | 23 | 20 | 3 | 0 | 6 | TC-01–03, TC-21–25 |
| P02 Decision engine, policy and finance | 26 | 23 | 3 | 0 | 12 | TC-04–09, TC-21–25 |
| P03 Interactive Energy Studio | 20 | 18 | 2 | 0 | 15 | TC-10–13, TC-21–25 |
| P04 Adoption, financing and monitoring | 29 | 25 | 3 | 1 | 13 | TC-13–18, TC-21–25 |
| P05 Privacy and regional intelligence | 12 | 10 | 2 | 0 | 16 | TC-19–25 |
| Total | 110 | 96 | 13 | 1 | 62 | All 25 original IDs represented |

Linked rows are dependencies, not additional functional scope. Each charter's owned FR list matches its section 7.A table. All primary and linked FR rows match the original rows, including acceptance conditions and priorities.

In every package, the shared blocks comprising sections 1–5 and 8–11 match the combined specification after trimming boundary whitespace and normalizing line endings. This preserves the original architecture, calculations, data contracts, all 36 NFRs, fixtures, and golden journeys. It also carries forward the open design questions in the [original analysis](requirements-analysis.md), including interval energy balance, complete immutable snapshots, financial assumptions, and explicit lifecycle states.

The union of assigned test IDs covers TC-01–25. TC-13 intentionally appears in P03 and P04 because scenario history crosses into decisions. TC-21–25 are common quality checks repeated in all five packages. Coverage here means documentary allocation; no application tests have been implemented or passed.

## Package assessment

| Package | What the split clarifies | Main integration concern |
|---|---|---|
| P01 | Owns application foundation, evidence forms, project selection, GIS, onboarding, localisation scaffolding, and reset. P02 supplies energy results on review. | Broad ownership of `stores/` and `components/` could conflict with feature state. Define public state interfaces and a reset registry rather than letting each package create an application store. |
| P02 | Owns deterministic calculations, policy rules, ranking, blockers, spatial checks, and Finance Hub modelling. | It is the shared decision engine for several views. Its contracts must support both isolated fixtures and integrated revision requests without duplicated per-screen calculations. |
| P03 | Owns Studio rendering, interaction, draft edits, comparison, and snapshot UI. P02 supplies domain results and P04 supplies review/report handoffs. | Validating geometry, accepting evaluated revisions, persisting snapshots, and requesting approval cross three owners. Assign one mutation path and one snapshot repository. |
| P04 | Owns quote normalization, finance workflows, stakeholder responses, approvals, reports, monitoring, and Copilot. | This has the most primary FRs, but counts alone do not establish effort. It depends on P02 economics, P03 revision editing, and P05 sharing. Quotes, decisions, reports, and installed state must bind to the same immutable version. |
| P05 | Owns consent, scopes, redaction, audit UI, aggregate services, interventions, and regional planning. | Privacy rules are needed by P01 and P04 before their pages integrate. Supply a policy interface early; keep the regional simulation cohort behind its own adapter. |

## Shared routes and boundaries

The charters explicitly assign the following composition boundaries. They should become component and adapter interfaces before route implementation.

| Surface | Route or rendering owner | Contributing owner | Contract to settle |
|---|---|---|---|
| Assessment review | P01 route and evidence forms | P02 load, resource, and candidate results | Validated input revision, evidence edits, evaluation status, and result freshness |
| Finance Hub | P02 shell and modelling panels | P04 funding/readiness, quote, and loan workflow | Quote selection changes a draft; workflow state cannot write financial results or external approval |
| Energy Studio | P03 rendering and interactions | P02 policy/finance/blockers; P04 roadmap and review/report handoffs | Common project/scenario/revision IDs, domain validation response, exact snapshot handoff |
| Scoped stakeholder view | P05 scope validation, redaction, and shell | P04 proposal/response content | Recipient grant, allowed fields/actions, expiry, revocation, snapshot version, and forbidden state |
| Business reports | P04 templates and generation | P05 sharing controls and permitted scope | Authorized report input projection; private data excluded before rendering/export |
| Regional export | P05 | P02 reusable domain concepts where appropriate | Aggregate-only DTO, suppression, unique-beneficiary assumptions, and export provenance |
| App shell and demo reset | P01 | P05 access policy; all feature owners' reset handlers | One session context and deterministic reset of drafts, observations, decisions, grants, and caches |

Each route should be registered once. Contributor modules should expose content and actions through typed interfaces; they should not create competing layouts or navigate around the owning shell.

## Remaining integration risks

1. **Standalone stubs may diverge.** All five charters permit independent fixtures or stubs. Use one versioned contract module, fixture IDs, error shape, event payload definitions, and shared assumption versions. Each isolated harness should use the same adapter interface that the integrated application uses.
2. **Shared sections can drift.** The source repeats the same core contracts in five files. Preserve these supplied files as reference snapshots; maintain approved implementation decisions in one shared contract source and record which baseline they refine. Do not silently update only one copy of a policy or formula.
3. **State and service ownership need more precision.** The broad source paths do not assign sole maintainers for all snapshot, evidence, assumption, event, and audit repositories. Proposed allocation: P01 maintains session/project context; P02 maintains evaluation and domain versions; P03 exposes draft-edit commands; P04 maintains decision/observation workflows; P05 maintains grants/consent. Agree ownership of snapshot persistence explicitly before work begins.
4. **P03 and P04 both touch snapshot history.** Define a frozen calculation snapshot separately from decision records and installed assets. A quote, consent change, or Copilot patch creates a draft evaluation; an accepted internal revision still needs implementation evidence before changing installed state.
5. **Access controls must apply below the shell.** P05 owns the share shell, but P04 produces content and exports, and P01 owns navigation. Adapters should return only authorized fields and actions. Apply identical scope checks on reload, mutation, export, and revocation; client-only demo scoping remains a UX simulation.
6. **Reset, stale results, and revocation cross owners.** A global reset must cancel pending requests and invalidate caches. Result matching needs a session/reset generation as well as project, scenario, and revision, so an old response cannot repopulate a reset demo. Revocation must invalidate shared content and permitted aggregate contributions.
7. **Geometry validation has two representations.** P03 previews local edits while P02 owns spatial rules; P01 supplies map geometry. Agree coordinate order, metric transforms, tolerances, obstacles, and capacity rounding. Use authoritative domain validation at commit and retain the last valid layout.
8. **Priorities and prose still need reconciliation.** Regional export FR-107 and policy administration FR-032 remain P1 even though related charters and journeys discuss them. The P03 charter mentions six decision panels; the inherited Studio design has four primary tabs and additional expandable panels. Agree the exact initial acceptance list without treating broader charter language as an implicit priority change.
9. **Independent completion does not prove a working journey.** Shared test IDs describe coverage, not which owner assembles and runs integrated journeys. Nominate an integration maintainer, define fixture setup/teardown, and run original golden journeys A–C after package composition.

## Proposed integration sequence

| Stage | Concrete result | Exit condition |
|---|---|---|
| Contract baseline | Shared types, lifecycle/approval model, fixture registry, event payloads, scope rules, error cases, coordinate contract, and versioning | Every package can consume the same fixture and adapter schema; unresolved modelling decisions are explicit |
| Foundation and isolated harnesses | P01 shell and project context; P02 domain harness; P03 Studio fixture harness; P04 workflow harness; P05 privacy/regional harness | Each harness runs without live integrations and clearly labels simulated data |
| Assessment and Studio composition | P01 input/evidence feeds P02 evaluation and P03 layout/compare | One edit updates all dependent metrics for one matching revision; invalid geometry and stale responses cannot commit |
| Adoption and sharing composition | P04 quote, finance, decision, and report workflows run under P05 scopes | Exact-version approval; preview/export equality; revoke/decline preserve correct blockers and history |
| Monitoring and regional composition | P04 diagnosis opens a P03 draft evaluated by P02; P05 receives only permitted aggregate input | Installed baseline preserved; regional suppression and overlapping-beneficiary counting correct |
| Whole-application validation | Original golden journeys A–C with errors, offline assets, keyboard alternatives, responsive layouts, and printable exports | Record applicable TC/NFR results against the integrated build; isolated harness success alone is insufficient |

The sequence describes implementation dependencies, not a request to launch separate agents or build all packages as part of this documentation update.

## Verification of this documentation delivery

Archive inspection found five Markdown files and no additional members. Extraction accepted only the expected plain filenames. Each extracted file's bytes were compared with its ZIP member; SHA256 hashes and the archive hash are recorded in the [source manifest](packages/source-manifest.json).

Structural checks compared primary ownership, charter lists, linked requirements, priorities, shared baseline blocks, and assigned test IDs. Source files retain their original formatting, including Markdown hard-break spaces. New navigation links resolve locally. There is no frontend build or runtime test suite in this repository yet.
