# P04 demo handoff

## Run and open

Use the existing EnerPathAI repository: `npm ci`, then `npm run dev -- --host 127.0.0.1`. The development preview normally runs at `http://127.0.0.1:5173`.

Use the business-owner role for the project workflows. All records are synthetic; state changes are browser-local demonstrations.

1. Open `/app/projects/PROJ-A/finance`. Following the P02 main merge, Financial modelling is the default and preserves the P02 simulator. Select Financing execution (or use `?workspace=workflow&tab=overview`) for P04. Its saved-version Overview shows RM480,000 requested financing, RM120,000 equity, RM5,091.14 monthly debt service and RM100,000 remaining liquidity. Switch the funding chart to Monthly cost to inspect the stated assumptions. The two areas retain their mounted inputs when switching; model drafts do not overwrite saved execution records.
2. Open Application. The canonical checklist begins at 3/7. Open missing-document details, validate a file's metadata if desired, and confirm received evidence with a reason. With all seven present, move through ready/submitted/review and inspect the audit. A simulated decline reveals recovery options without replacing the saved scenario.
3. Open Quotations. Compare the three provider scopes. Missing provider values remain N/A. Review a quote or create an explicitly assumed draft sensitivity; no lender or provider is contacted.
4. Open `/app/projects/PROJ-A/adoption`. Select a milestone to open its side drawer. Enter an RFQ field, close and reopen: it is retained within the same project/role context. Review approvals, consent, inspections, contract/regulatory evidence and commissioning separately. Blockers enforce prerequisite evidence.
5. Open Property confirmation → Alternate rental/PPA proposal. Create proposed terms (missing/unagreed evidence remains explicit), save a draft, inspect Exact shared scope, then confirm demo submission. Open the generated landlord link with the Landlord role, request changes, return as Business and create/submit a successor. A valid current-version approval resolves rental consent only; the 2031 lease/2036 PPA conflict, technical and regulatory evidence remain separate. The default owned-property case is unchanged.
6. Open `/app/projects/PROJ-C/monitor`. Compare original, adjusted and observed generation, then residuals. June remains a data gap, with 60% coverage, rather than a zero-generation point. Observation rows open focused details. Assets includes alert settings; import validates mapped synthetic CSV and requires explicit correction confirmation.
7. Open a diagnosis: weather prompts observation, insufficient data prompts complete/correct readings, persistent underperformance prompts inspection. Use **Review demand growth** for the separate 2028 maintain/+50/+100 kWp comparison. The 40% target remains unmet where canonical data says so. Create a versioned revision, request review as Business, then accept/decline/request evidence as Approver. Modify creates a successor and preserves the previous decision. Export the typed Studio handoff preview; installed capacity remains 200 kWp.
8. Open Copilot from the shell. Ask about finance evidence, underperformance or expansion. Evidence links navigate to existing pages; any permitted draft action requires confirmation. Answers are deterministic mock responses.
9. Open `/app/projects/PROJ-C/reports` or the Project A reports route. Select one template and compatible source. Property consent and RFQ also select an actual workflow record; create it in Adoption first. Monitoring offers original canonical or current corrected observations. Export HTML/JSON or open print preview. History reopens the captured report content, preserving prior corrections and workflow state. No export sends data to a recipient.

For RFQ: open Technical assessment and RFQ, choose a fictional supplier, valid deadline and requested warranty/service scope, then confirm **Submit & export scoped RFQ**. The generated provider link shows this exact request. As Provider, enter structured CAPEX/equipment/O&M/warranty/exclusions/missing scope/payment conditions and submit. As Business, open Finance → Quotations → Received demo quotations; selecting one creates a pending P02 evaluation draft and invalidates affected prior completions. Canonical quotes remain intact.

The Adoption pathway accordion supports labelled canonical loan/purchase/PPA/procurement projections for conditional review. Each has its own funding and contract conditions; loan evidence is not required for every pathway. Completed milestones carry versioned receipts, and material changes require renewed review. This does not create a new calculated financial snapshot.

## Recipient demos

The demo grants expire on 2027-01-05 at 23:59:59 MYT. Select the matching role in the existing demo account controls and open the exact grant:

| Role | Route |
| --- | --- |
| Landlord | Generated `/shared/DEMO-SHARE-LAND-A-rN` after proposal submission |
| Provider | Generated `/shared/DEMO-SHARE-RFQ-PROJ-A-N` after RFQ submission |
| Finance partner | `/shared/DEMO-SHARE-FINANCE-A` |
| Internal approver | `/shared/DEMO-SHARE-APPROVER-A` |

Wrong roles, expired/revoked grants and duplicate or stale responses are rejected. These local guards demonstrate intended behavior; production access enforcement belongs to P05 and the server.

The original `/shared/DEMO-SHARE-LAND-A` and `/shared/DEMO-SHARE-PROVIDER-A` are read-only seeded examples. Respond using the generated current-version links. Finance partner responses require a current review-stage application; indicative amount, tenure, rate and conditions are recorded separately and do not reprice the canonical loan. Internal approval grants must match the requested scenario version.

## State and verification

Workflow overlays, proposal/RFQ/quote versions, recipient responses and allowlisted synthetic report snapshots persist in versioned browser storage. Copilot messages and open form drafts are session-local. Project/role changes remount forms to prevent cross-context leakage. Use the existing demo reset to restore canonical starting conditions; the JSON fixture is never modified.

Run `npm test`, `npm run typecheck` and `npm run build`. Current regression suite: 114 tests passed. See [p04-progress.md](p04-progress.md) for release checks, ownership seams and remaining integration limits.
