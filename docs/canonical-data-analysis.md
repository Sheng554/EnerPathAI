# EnerPath AI canonical mock data analysis

Review date: 5 December 2026. Sources: the supplied [canonical Markdown](canonical-data/EnerPath_AI_Canonical_Mock_Data.md) and [JSON](canonical-data/EnerPath_AI_Canonical_Mock_Data.json), compared with the existing [requirements analysis](requirements-analysis.md) and [five-package allocation](five-package-analysis.md).

The canonical dataset supplies a substantially stronger shared demonstration baseline. Its JSON checksum matches the companion Markdown, and 4,494 automated consistency checks passed across energy, finance, cross-view values, observations, identifiers, regional aggregates, and intervention results. Several integration semantics still need clarification, particularly scenario lookup for the installed project, blocker completeness, and recommendation eligibility. These findings are separate from the unchanged source files.

This delivery adds reference data, analysis, and a reproducible audit. It does not implement a frontend, move fixtures into an application, execute embedded coding-agent instructions, or verify the supplied external-source claims.

## Inventory and provenance

| Entity | Count or version |
|---|---|
| Fixture version | ENERPATH-FIXTURE-1.0.0 |
| Projects and site profiles | 3 each: A existing, B future, C simulated installed history of A |
| Synthetic historical bills | 12 |
| Scenario inputs, results, and financial results | 15 each, with aligned scenario IDs |
| Financial timelines | 25 years per scenario, plus year-zero cashflow |
| Monthly scenario collections | 15, with 12 records each |
| Saved snapshots | 2, including a separate nested C-ORIGINAL result |
| Observation records and diagnosis events | 4 each |
| Future demand, shading, and expansion cases | 3 each |
| Synthetic regional cohort | 20 unique businesses |
| Regional aggregate rows | 4, including a suppressed small group |
| Intervention cases | 6 |
| Policy version records | 10 |
| Supplied external source records | 22 |

The file separates the fictional operating entity from a real public industry reference. UI adapters should preserve that distinction: synthetic bills, financing, ownership, and site geometry must not become statements about a named real company. The supplied source register describes prior checking; this review checks internal consistency rather than repeating that external verification.

The new Markdown says it supersedes earlier illustrative export-credit horizons and unaligned monitoring values for the canonical demo. Retain the older requirements as historical references and use the canonical version when defining current demo expectations. Its M1–M5 package labels correspond to P01–P05 in the package analysis; they must not be confused with the original twelve functional modules M01–M12.

## Earlier gaps addressed by the dataset

| Earlier design question | Canonical contribution | Remaining implementation responsibility |
|---|---|---|
| Annual self-use versus interval balance | Four synthetic time blocks per month reproduce 85% self-use and recalculate for capacity, demand, and weather changes. | Label block averages as modelled; they do not establish measured peaks, demand-charge savings, or validated battery dispatch. |
| Potential versus deliverable generation | Separate potential, delivered generation, self-use, export, curtailment, and grid import fields. | Keep field meanings consistent across charts and scenario adapters, especially SELCO and the PPA end of term. |
| Lifecycle finance assumptions | Discount rate, degradation, replacement timing, loan payments, contract terms, GET renewal assumption, and cashflow basis are explicit. | Implement arbitrary supported edits with pure functions; a frozen result is not a recalculation. |
| Renewable-target accounting | Physical onsite share is distinct from conditional procurement claims, and the solar-only target gap is explicit. | Preserve pending certificate/compatibility labels; contractual procurement must not change physical imports or location-based emissions. |
| Geometry and coordinate semantics | Local axes, metric dimensions, panel pitch, layout grid, map coordinate order, and drag examples are specified. | Validate physical panel bounds, collisions, transforms, and accessible controls; schematic shading factors are not a geometric yield solver. |
| Monitoring alignment | March, April, May, and June observations align with named baseline periods, include coverage, and distinguish adjusted expectation. | Preserve missing values and simulate the sustained-change review without altering installed assets. |
| Unique regional beneficiaries | Engine-only cohort includes overlapping barriers, stable funding order, aggregate outputs, suppression, and revocation example. | Regional views consume aggregate projections only; bundling the whole file into a browser provides no confidentiality. |

## Executed verification

The [standard-library audit script](../scripts/audit_canonical_mock_data.py) produces the [recorded report](canonical-data/audit-results.json). It uses the specified absolute tolerance of 0.01 for numeric comparisons.

| Check group | Assertions | What passed |
|---|---:|---|
| Source | 2 | Declared JSON checksum and fixture version |
| Bills | 4 | Annual imports, annual amount, mean maximum demand, and November maximum demand |
| Identity | 39 | Core scenario alignment, unique scenario counts, Top3 references, revision/project alignment, and diagnosis references |
| Energy | 2,266 | Yield sum, collection lengths, and independently recomputed annual four-block balances for all 15 scenario timelines |
| Cross-view | 180 | Monthly-to-annual sums, financial/result metrics, and cashflow-array equality |
| Finance | 1,906 | NPV from cashflows, non-null IRR residuals, net benefit, cumulative cashflows, avoided energy costs, and no-credit conditions |
| Monitoring | 8 | Original and weather-adjusted percentages, including null handling |
| Regional | 53 | Cumulative funnels, capacity totals, barrier counts, suppression, and consent-revocation recomputation |
| Interventions | 36 | Stable funding allocation, unique touched/newly feasible counts, capacity, and remaining barriers |
| Total | 4,494 | No failed assertions in the selected checks |

These are assertion counts within one fixture audit, not 4,494 independent frontend tests. The script does not validate every JSON field, every Markdown table cell, policy applicability, external URLs, all geometry, or all financial formula components. It checks NPV and IRR against supplied cashflows; it does not establish the suitability of those cashflows for a real investment. A separate source-byte comparison confirms both copied files match their supplied originals.

The original smoke-test values remain consistent: 270,000 kWh potential generation, 229,500 kWh self-use, 40,500 kWh surplus, and 970,500 kWh imports. The loan result remains RM36,181.26 first-year net benefit after modelled maintenance and debt, with a supplied 25-year NPV of RM611,626.00. The renewable share remains 19.125%, below the 40% physical target. The canonical hybrid reaches a conditional 40% year-one combined claim with procurement, subject to the stated evidence limitations.

## Integration findings requiring decisions

| Finding | Concrete evidence | Proposed resolution |
|---|---|---|
| Installed scenario needs snapshot-aware lookup | PROJ-C selects C-ORIGINAL, which is present inside SNAP-C-001 but absent from the 15 flat input/result/financial collections and monthlyByScenario. | Resolve the installed project through its snapshot. Document an explicit adapter strategy for monthly baseline data rather than assuming every selected scenario is in each flat collection. |
| Installed snapshot retains earlier pending state | SNAP-C-001 is labelled APPROVED and simulated, but its nested result remains CONDITIONAL with readyToCommit=false and open loan/site blockers whose affectedScenarioIds name A's pathways. | Keep simulated historical approval separate from current readiness. Define which blockers are historical, resolved by simulated evidence, or still relevant, and bind them to C's scenario context. Do not turn synthetic approval into real approval. |
| Several variants have incomplete blocker lists | P-LOAN-CREDIT, P-SELCO-LOAN, P-LOAN-150, weather variants, and P-QUOTE-B have no blockers despite pending rule checks or loan assumptions. Budget-blocked variants may expose only BL-BUDGET. | Derive blockers from current prerequisites for each scenario, and preserve draft-only status. An empty array must not mean all consent, engineering, scope, and financing evidence exists. |
| Top3 lane eligibility is implicit | The text selects P-LOAN by highest NPV in the primary onsite lane, but P-LOAN-BEST and P-QUOTE-B have higher supplied NPVs. These are sensitivity/incomplete-quote variants, not comparable confirmed offers. | Add an explicit candidate kind and ranking eligibility mask. Exclude sensitivities, incomplete quotations, baselines, and budget failures before applying lane rules. Preserve the declared canonical Top3 until that algorithm is specified. |
| Representative schemas still need an adapter | Original contracts use structured Datum fields and snapshot references; this payload adds scalar finance detail, nested snapshots, policy records with descriptive rule strings, and fields such as roi25Pct. | Validate the external fixture shape at load time and map it into application contracts. Avoid blind casting the entire JSON to one original interface. Keep raw source records separate from operational domain entities. |
| Snapshots do not freeze every dependency | Saved inputs reference ASSUME-01, tariffs, policy versions, and geometry; those objects live elsewhere in the fixture. | Treat the whole fixture version as immutable and pin dependency hashes or embed exact dependency versions in future saved revisions. A shallow Readonly type does not freeze runtime arrays or services. |
| Regional source isolation needs deliberate packaging | The same JSON contains bills, finance, public references, and the engine-only cohort alongside aggregates. | Keep the file as a reference fixture. Expose narrow adapters and projections to features; regional UI must not directly import the full payload. Only synthetic data belongs in a client-only demo. |
| Consent field scopes need explicit interpretation | consent.allowedFields lists contribution categories such as stage and capacityKwp, while regional output uses funnel counts and potentialCapacityKwp. | Define contribution-input schema separately from regional-output schema; do not use one field list as a direct whitelist for both. |
| Canonical versioning needs a change policy | The dataset freezes values at 1.0.0 but the implementation is expected to support editable drafts and policy what-ifs. | Keep source fixtures unchanged, create evaluated successors, and record calculation/assumption versions. A corrected future fixture should receive a new version and migration notes. |

## Proposed handoff

P01 should own the fixture loader, version check, public project context, and reset boundary. P02 should own deterministic computation and the candidate eligibility mask. P03 should consume evaluated results and validate draft geometry through the shared domain contract. P04 should resolve installed snapshots, workflow history, observations, and exact-version reports. P05 should expose only permitted aggregate and sharing projections. These refine the existing package boundaries; they do not create new implementation scope for this delivery.

Before a frontend integration is called complete, add runtime schema validation, settle the findings above, and run the original golden journeys against the canonical version. Demonstrate a supported edit with a new matching evaluation revision, an unsupported edit with an explicit unavailable state, a declined revision that preserves installed state, and revoked sharing that invalidates future access. External policy and geography claims need their own verification if later used as operational facts.
