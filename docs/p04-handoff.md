# P04 demo handoff

## Run and open

Use the existing EnerPathAI repository: `npm ci`, then `npm run dev -- --host 127.0.0.1`. The development preview normally runs at `http://127.0.0.1:5173`.

Use the business-owner role for the project workflows. All records are synthetic; state changes are browser-local demonstrations.

1. Open `/app/projects/PROJ-A/finance`. Overview shows RM480,000 requested financing, RM120,000 equity, RM5,091.14 monthly debt service and RM100,000 remaining liquidity. Switch the funding chart to Monthly cost to inspect the stated assumptions.
2. Open Application. The canonical checklist begins at 3/7. Open missing-document details, validate a file's metadata if desired, and confirm received evidence with a reason. With all seven present, move through ready/submitted/review and inspect the audit. A simulated decline reveals recovery options without replacing the saved scenario.
3. Open Quotations. Compare the three provider scopes. Missing provider values remain N/A. Review a quote or create an explicitly assumed draft sensitivity; no lender or provider is contacted.
4. Open `/app/projects/PROJ-A/adoption`. Select a milestone to open its side drawer. Enter an RFQ field, close and reopen: it is retained within the same project/role context. Review approvals, consent, inspections, contract/regulatory evidence and commissioning separately. Blockers enforce prerequisite evidence.
5. The alternate leased-property case shows the 2031 lease/2036 PPA mismatch. Its landlord response does not resolve the separate owned-property case automatically.
6. Open `/app/projects/PROJ-C/monitor`. Compare original, adjusted and observed generation, then residuals. June remains a data gap, with 60% coverage, rather than a zero-generation point. Observation rows open focused details. Assets includes alert settings; import validates mapped synthetic CSV and requires explicit correction confirmation.
7. Open a diagnosis to enter its matching review route. Separate weather-adjusted performance from future demand. Compare maintain/+50/+100 kWp options; the 40% target remains unmet where the canonical result says so. Creating a revision draft preserves the installed baseline. Studio/finance recalculation is an explicit integration handoff.
8. Open Copilot from the shell. Ask about finance evidence, underperformance or expansion. Evidence links navigate to existing pages; any permitted draft action requires confirmation. Answers are deterministic mock responses.
9. Open `/app/projects/PROJ-C/reports` or the Project A reports route. Select one template and a compatible saved source, inspect the chart and evidence, then export HTML or JSON or use the print dialog. No export sends data to a recipient. History reopens the captured source and finance state.

## Recipient demos

The demo grants expire on 2027-01-05 at 23:59:59 MYT. Select the matching role in the existing demo account controls and open the exact grant:

| Role | Route |
| --- | --- |
| Landlord | `/shared/DEMO-SHARE-LAND-A` |
| Provider | `/shared/DEMO-SHARE-PROVIDER-A` |
| Finance partner | `/shared/DEMO-SHARE-FINANCE-A` |
| Internal approver | `/shared/DEMO-SHARE-APPROVER-A` |

Wrong roles, expired/revoked grants and duplicate or stale responses are rejected. These local guards demonstrate intended behavior; production access enforcement belongs to P05 and the server.

## State and verification

Workflow overlays, recipient responses and report metadata persist in versioned browser storage. Copilot messages and open form drafts are session-local. Project/role changes remount forms to prevent cross-context leakage. Use the existing demo reset to restore canonical starting conditions; the JSON fixture is never modified.

Run `npm test` and `npm run build`. Final validation: 99 tests passed and production build passed. See [p04-progress.md](p04-progress.md) for ownership seams, scope and known integration limits.
