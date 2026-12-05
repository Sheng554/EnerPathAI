import { services } from '@/services';
import { fastTrackDemoEnabled } from './demoEnvironment';
export { fastTrackDemoEnabled } from './demoEnvironment';
import { advanceOperationalDemo, operationalDemoBlocker } from './operationalDemo';
import { reportReadiness } from './reportReadiness';
import { calculateFinance } from '@/domain/finance/calculations';
import { readSavedEvaluationInput } from '@/features/studio/snapshots';
import { useSession } from '@/stores/session';
import type { Role } from '@/contracts/domain';
import { currentResetGeneration, registerReset } from '@/stores/reset';
import { completeMilestone, initialOverlay, transitionLoan, useWorkflow, workflowKey, type Overlay, type LoanState } from '@/features/p04/workflow';
import { isMilestoneCurrent, milestoneBlockers } from '@/features/p04/adoptionRules';
import { getP04Context } from './canonical';
import { externalInput, requirePreferred } from './inputs';
import { identityFor } from './integration';
import type { P04Identity } from './contracts';
import type { DemoBusinessRecord, DemoFastTrackRun } from './demoLifecycleTypes';
import { recordCommissioning, recordInstallation, setDocument } from './commands';
import { useJourneys, type ProposalTerms } from './journeys';
import { useShares } from './shares';
import { matchSuppliers } from './suppliers';
import { resolveProcurementPlan } from './procurementPlan';

const active = new Set<string>();
registerReset('p04:fast-track', () => active.clear());
const stateFor = (source: P04Identity) => useWorkflow.getState().overlays[workflowKey(source.projectId, source.snapshotId)] ?? initialOverlay(source.projectId, source.snapshotId);
const equalAmount = (a: number | null | undefined, b: number | null | undefined) => a != null && b != null && Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) < 0.02;
const addDays = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
const supportedCondition = (id: string, source: P04Identity) => {
  if (id === 'BL-SITE') return 'TECHNICAL';
  if (id === 'BL-LOAN') return 'FINANCE';
  return ['PROPERTY', 'PROPERTY-TERM', 'FINANCE', 'PPA-CONTRACT', 'TECHNICAL'].find((code) => id === `BL-P02-${code}-${source.projectId}-${source.scenarioId}`);
};

export function fastTrackBlocker(source: P04Identity): string | null {
  if (!fastTrackDemoEnabled()) return 'Fast-track is available only with the simulation adapter.';
  if (!['BUSINESS', 'DEVELOPER'].includes(useSession.getState().role)) return 'Switch to Business Owner or Developer to run the demo.';
  try {
    requirePreferred(source.projectId, source.snapshotId);
    const actual = identityFor(source.projectId, source.snapshotId);
    if (actual.scenarioId !== source.scenarioId || actual.revision !== source.revision) return 'Select the matching saved evaluation.';
    const o = stateFor(source);
    const latestDecision = o.audit.find((entry) => (entry.action === 'INTERNAL_DECISION' || entry.action === 'STAKEHOLDER_RESPONSE' && entry.actor === 'APPROVER') && entry.snapshotId === source.snapshotId);
    if (o.review !== 'APPROVED_DEMO' || latestDecision?.actor !== 'APPROVER' || o.approvalHistory?.at(-1)?.decision !== 'APPROVED_DEMO') return 'Complete internal approval manually as Business Approver first.';
    if (o.adoptionContext?.version !== source.snapshotId || o.adoptionContext.scenarioId !== source.scenarioId) return 'A matching version-specific adoption workflow is required.';
    if (o.quoteDraft || o.financeTermsRequireEvaluation) return 'Changed quotation or financing terms need evaluation and fresh internal approval.';
    if (o.loan === 'ADDITIONAL_DOCUMENTS_REQUESTED') return 'Resolve the lender-specific additional evidence request before fast-tracking.';
    if (o.demoFastTrack?.status === 'COMPLETED') return 'This approved version has already been fast-tracked.';
    if (active.has(workflowKey(source.projectId, source.snapshotId))) return 'Fast-track is already running.';
    const c = getP04Context(source.projectId, 'BUSINESS', source.snapshotId);
    if (c.snapshots[0].input.assets.some((asset) => asset.state === 'INSTALLED') || o.installationEvidence && !o.demoFastTrack) return 'Existing installed history is preserved. Use its normal monitoring workflow.';
    return null;
  } catch (error) { return error instanceof Error ? error.message : 'Select a valid evaluated and saved preferred scenario.'; }
}

/** Explicitly simulated actors use the normal recipient guards; the visible role is always restored. */
function asActor<T>(role: Role, operation: () => T): T {
  const previous = useSession.getState().role;
  useSession.getState().setRole(role);
  try { return operation(); } finally { useSession.getState().setRole(previous); }
}

export async function runAdoptionFastTrack(source: P04Identity, confirmed: boolean, options: { includeOperationalMonitoring?: boolean } = {}): Promise<DemoFastTrackRun> {
  if (!confirmed) throw new Error('Confirm the simulated lifecycle before starting.');
  requirePreferred(source.projectId, source.snapshotId);
  const existing = stateFor(source).demoFastTrack;
  if (existing?.status === 'COMPLETED') return existing;
  const blocked = fastTrackBlocker(source);
  if (blocked) throw new Error(blocked);
  const key = workflowKey(source.projectId, source.snapshotId), generation = currentResetGeneration();
  const actor = useSession.getState().role;
  active.add(key);
  const run: DemoFastTrackRun = { id: existing?.id ?? `DEMO-FAST-${source.projectId}-${source.snapshotId}`, source: { ...source }, status: 'RUNNING', step: 'Checking approved inputs', completed: existing?.completed ?? [], startedAt: existing?.startedAt ?? new Date().toISOString(), includeOperationalMonitoring: options.includeOperationalMonitoring === true };
  const reason = 'Demo fast-track: simulated evidence for the unchanged approved version; no external confirmation.';
  const check = () => {
    if (currentResetGeneration() !== generation) throw new Error('Demo reset cancelled the running workflow.');
    if (useSession.getState().role !== actor) throw new Error('Role changed. Return to the original business role before continuing.');
    requirePreferred(source.projectId, source.snapshotId);
    const current = stateFor(source);
    if (current.review !== 'APPROVED_DEMO' || current.quoteDraft || current.financeTermsRequireEvaluation) throw new Error('The approved version changed. A new evaluation and manual approval are required.');
  };
  const update = (action: string, change: (o: Overlay) => Overlay) => { check(); useWorkflow.getState().update(source.projectId, source.snapshotId, action, reason, change); };
  const status = (change: Partial<DemoFastTrackRun>) => update('DEMO_FAST_TRACK_PROGRESS', (o) => ({ ...o, demoFastTrack: { ...(o.demoFastTrack ?? run), ...change } }));
  const record = (operation: string, details: DemoBusinessRecord['details'], change: (o: Overlay) => Overlay = (o) => o) => {
    update(`DEMO_${operation}`, (o) => {
      const next = change(o), id = `${run.id}:${operation}`;
      const receipt: DemoBusinessRecord = { ...source, id, operation, simulated: true, pathway: o.adoptionContext!.pathway, actor: useSession.getState().role, at: new Date().toISOString(), details };
      return { ...next, demoBusinessRecords: [...(next.demoBusinessRecords ?? []).filter((entry) => entry.id !== id), receipt] };
    });
  };
  async function step(id: string, label: string, operation: () => void | Promise<void>) {
    status({ step: label });
    await new Promise((resolve) => setTimeout(resolve, 0));
    check();
    await operation();
    status({ completed: [...new Set([...(stateFor(source).demoFastTrack?.completed ?? []), id])] });
  }
  try {
    status({ status: 'RUNNING', blocker: undefined, includeOperationalMonitoring: run.includeOperationalMonitoring });
    const c = getP04Context(source.projectId, 'BUSINESS', source.snapshotId), saved = c.snapshots[0];
    const o = stateFor(source), pathway = o.adoptionContext!.pathway, solar = pathway !== 'PROCUREMENT';
    if (['INELIGIBLE', 'INSUFFICIENT_EVIDENCE'].includes(saved.result.screening)) throw new Error('The saved evaluation has unresolved eligibility or evidence requirements. Resolve and save a supported evaluation first.');
    const unsupported = (o.externalBlockers ?? []).filter((id) => !supportedCondition(id, source));
    if (unsupported.length) throw new Error(`External conditions need human resolution: ${unsupported.join(', ')}.`);
    const supplied = externalInput(source.projectId, source.snapshotId);
    const assessment = supplied?.assessment ?? readSavedEvaluationInput(source.snapshotId)?.scenarioInput ?? (!c.supplied ? await services.getScenarioDraft(source.projectId, source.scenarioId) : null);
    check();
    if (!assessment) throw new Error('Exact saved financial inputs are missing. Evaluate and save a new version in Energy Studio, then approve it manually.');
    const input = assessment.financeInput, finance = calculateFinance(input);
    if (solar && assessment.policyInput.ownership !== c.site.ownership.value) throw new Error('The saved ownership what-if differs from the recorded property context. Resolve the property evidence before implementation.');
    const models = { LOAN: 'LOAN', PURCHASE: 'CASH', PPA: 'PPA', PROCUREMENT: 'PROCUREMENT' } as const;
    if (input.financingModel !== models[pathway] || input.energy.generation.capacityKwp !== saved.result.capacityKwp.value) throw new Error('Captured pathway or capacity differs from the approved evaluation.');
    for (const [approved, computed] of [[saved.result.upfrontRm.value, finance.upfrontRm], [saved.result.monthlyDebtRm.value, finance.monthlyDebtRm], [saved.result.annualNetRm.value, finance.yearOneNetBenefitRm], [saved.result.npvRm.value, finance.npvRm]]) {
      if (!equalAmount(approved, computed)) throw new Error('Captured finance inputs no longer reproduce the approved results. Re-evaluate and obtain manual approval.');
    }
    const capacity = saved.result.capacityKwp.value, forecast = saved.result.annualGenerationKwh.value;
    if (solar && (capacity == null || capacity <= 0 || forecast == null || forecast <= 0 || finance.systemCapexRm == null)) throw new Error('A complete evaluated solar system configuration is required.');
    const capex = finance.systemCapexRm ?? 0, annualOm = capex * input.assumptions.annualOmFraction;
    const pv = saved.input.assets.filter((asset) => asset.kind === 'PV' && asset.state === 'PROPOSED');
    const panels = pv.length ? pv.reduce((sum, asset) => sum + (asset.quantity ?? 0), 0) : saved.studioCapture?.edit.layout?.panelCount ?? assessment.layoutDraft?.panels.length;
    const moduleW = assessment.layoutDraft?.moduleW ?? (pv.length && pv.every((asset) => asset.unitRatingW === pv[0].unitRatingW) ? pv[0].unitRatingW ?? undefined : undefined);
    if (solar && (pv.some((asset) => asset.quantity != null && asset.unitRatingW != null && asset.capacityKwp != null && !equalAmount(asset.quantity * asset.unitRatingW / 1000, asset.capacityKwp)) || panels != null && moduleW != null && !equalAmount(panels * moduleW / 1000, capacity))) throw new Error('The saved panel configuration is inconsistent with the approved capacity. Correct and re-evaluate the design first.');
    const startDate = saved.input.implementationDate ?? c.asOf;
    const installDate = addDays(startDate, 14), commissioningDate = addDays(startDate, 21);

    await step('property', 'Property rights and consent', () => {
      if (!solar) { record('PROPERTY_NOT_APPLICABLE', { reason: 'Electricity procurement does not install equipment on the roof.' }); return; }
      if (o.adoptionContext!.propertyMode === 'OWNED') {
        record('PROPERTY_VERIFICATION', { tenure: 'OWNED', evidence: 'Simulated ownership verification; no landlord consent created.' }, (next) => ({ ...next, landlord: 'OWNED_VERIFIED_DEMO' }));
        return;
      }
      if (!c.landlord) throw new Error('Rented property requires supplied lease and contract terms. No commercial dates will be invented.');
      if (!Number.isFinite(Date.parse(c.landlord.leaseEnd)) || !Number.isFinite(Date.parse(c.landlord.ppaTermEnd))) throw new Error('Valid lease and contract end dates are required.');
      const leaseCoverEnd = c.landlord.leaseEnd < c.landlord.ppaTermEnd ? c.landlord.ppaTermEnd : c.landlord.leaseEnd;
      let proposal = useJourneys.getState().proposals.filter((entry) => entry.projectId === source.projectId && entry.scenarioVersion === source.snapshotId).at(-1);
      if (proposal && (!equalAmount(proposal.capacityKwp, capacity) || ['DECLINED_DEMO', 'CHANGES_REQUESTED'].includes(proposal.status))) throw new Error('The current landlord proposal needs a revised scope and human review.');
      if (!proposal) {
        const terms: ProposalTerms = { layoutEvidence: `SIMULATED layout assessment: ${capacity} kWp; approved version ${source.snapshotId}`, roofAccess: 'SIMULATED agreed roof access for the approved system', maintenance: 'SIMULATED access and maintenance responsibilities recorded', insurance: 'SIMULATED insurance responsibilities recorded', ownership: 'SIMULATED ownership follows the approved funding pathway', endOfLease: `SIMULATED proposed lease coverage through ${leaseCoverEnd}; original agreement and solar contract dates remain unchanged`, supportingEvidence: `${run.id}: simulated property documents` };
        proposal = useJourneys.getState().createProposal(terms, reason, undefined, source);
      }
      if (Object.values(proposal.terms).some((value) => /MISSING|UNAGREED/i.test(value))) throw new Error('Landlord responsibilities contain unresolved terms. Revise the proposal first.');
      if (c.landlord.leaseEnd < c.landlord.ppaTermEnd && !proposal.terms.endOfLease.includes(c.landlord.ppaTermEnd) && !stateFor(source).leaseResolutionEvidence) throw new Error('The lease gap needs an explicit extension or removal agreement before consent can resolve implementation conditions.');
      if (proposal.status === 'DRAFT') useJourneys.getState().submitProposal(proposal.id, reason);
      if (proposal.status !== 'APPROVED_DEMO') asActor('LANDLORD', () => useShares.getState().respond(proposal!.shareId, proposal!.id, 'APPROVED_DEMO', reason));
      record('LANDLORD_CONSENT', { proposalId: proposal.id, shareId: proposal.shareId, capacityKwp: capacity! });
      record('LEASE_RESOLUTION', { proposalId: proposal.id, leaseEnd: c.landlord.leaseEnd, contractEnd: c.landlord.ppaTermEnd, simulatedCoverageThrough: leaseCoverEnd }, (next) => ({ ...next, leaseResolutionEvidence: next.leaseResolutionEvidence ?? `${run.id}: independently recorded simulated lease coverage through ${leaseCoverEnd}, agreed in ${proposal!.id}` }));
    });

    await step('technical', 'Technical assessment', () => {
      if (!solar) { record('TECHNICAL_NOT_APPLICABLE', { reason: 'No solar installation proposed.' }); return; }
      const inspections = ['NOT_STARTED', 'REQUESTED', 'SCHEDULED', 'REPORT_RECEIVED', 'PASS_DEMO'];
      const current = inspections.indexOf(stateFor(source).inspection);
      if (current < 0) throw new Error('The existing technical assessment requires human resolution.');
      for (const inspection of inspections.slice(current + 1)) update('INSPECTION_CHANGED', (next) => ({ ...next, inspection }));
      if (stateFor(source).inspection !== 'PASS_DEMO') throw new Error('The existing technical assessment requires human resolution.');
      record('TECHNICAL_ASSESSMENT', { capacityKwp: capacity!, panelCount: panels ?? null, moduleW: moduleW ?? null, acCapacityKw: input.energy.inverterCapacityKwac, engineeringReport: 'Simulated site and electrical review for the approved configuration' });
    });

    if (solar) {
      let rfqId = '';
      await step('rfq', 'Create and submit supplier RFQ', () => {
        const plan = resolveProcurementPlan(source.projectId, source.snapshotId, actor);
        const confirmed = stateFor(source).supplierConfirmation;
        if (confirmed && confirmed.snapshotId !== source.snapshotId) throw new Error('The selected supplier belongs to a different approved version.');
        const candidates = matchSuppliers(plan);
        const selectedSupplier = confirmed?.supplierId ?? useJourneys.getState().supplierShortlists[plan.key]?.[0];
        const supplier = selectedSupplier ? candidates.find((entry) => entry.supplier.id === selectedSupplier)?.supplier : candidates[0]?.supplier;
        if (!supplier) throw new Error('No compatible supplier is available for the approved location and pathway.');
        if (!useJourneys.getState().supplierShortlists[plan.key]?.includes(supplier.id)) useJourneys.getState().saveSupplierShortlist(plan.key, supplier.id);
        const existingRfq = useJourneys.getState().rfqs.find((entry) => entry.projectId === source.projectId && entry.scenarioVersion === source.snapshotId && entry.supplierId === supplier.id);
        const rfq = existingRfq ?? useJourneys.getState().createRfq(source.projectId, source.snapshotId, supplier.id, addDays(startDate, 10), 'SIMULATED warranty review; no manufacturer warranty is represented as verified', reason);
        if (!equalAmount(rfq.capacityKwp, capacity)) throw new Error('The existing RFQ differs from the approved capacity.');
        rfqId = rfq.id;
        record('RFQ_SUBMISSION', { rfqId, supplierId: supplier.id, route: plan.route, capacityKwp: capacity! }, (next) => ({ ...next, rfq: 'PREPARED_DEMO', rfqRecordId: rfq.id }));
      });
      await step('quotation', 'Simulated supplier response', () => {
        const rfq = useJourneys.getState().rfqs.find((entry) => entry.id === rfqId)!;
        let quote = useJourneys.getState().quotations.find((entry) => entry.rfqId === rfq.id);
        if (!quote) {
          if (useShares.getState().responses[rfq.shareId]) throw new Error('The supplier requested more information. Resolve the response before continuing.');
          asActor('PROVIDER', () => useShares.getState().respond(rfq.shareId, rfq.id, 'QUOTE_SCOPE_RECEIVED', reason, {
            simulation: { runId: run.id, snapshotId: source.snapshotId },
            capexRm: pathway === 'PPA' ? null : capex,
            annualOmRm: pathway === 'PPA' ? 0 : annualOm,
            includedOmYears: pathway === 'PPA' ? input.assumptions.ppaTermYears : 0,
            equipment: `SIMULATED response: approved ${capacity} kWp, ${panels ?? 'unrecorded'} panels; equipment models remain unverified`, maintenance: pathway === 'PPA' ? 'SIMULATED service included in the unchanged approved PPA rate' : 'SIMULATED annual maintenance at the approved evaluated cost', warranty: 'SIMULATED review record; manufacturer warranty not verified', exclusions: 'No change to the approved scope; unsupported extra works excluded', missingScope: 'Equipment models and external certification remain unverified simulation records', payment: 'SIMULATED unchanged approved financial pathway',
            ...(pathway === 'PPA' ? { ppaRateRmPerKwh: input.assumptions.ppaRateRmPerKwh, ppaTermYears: input.assumptions.ppaTermYears } : {}),
          }));
          quote = useJourneys.getState().quotations.find((entry) => entry.rfqId === rfq.id);
        }
        if (!quote || quote.scenarioVersion !== source.snapshotId || quote.projectId !== source.projectId || !equalAmount(quote.capacityKwp, capacity)) throw new Error('A matching version-specific quotation is required.');
        if (stateFor(source).supplierConfirmation && stateFor(source).supplierConfirmation!.quoteId !== quote.id) throw new Error('A different quotation is already selected. Review it manually rather than replacing it.');
        if (pathway === 'PPA' ? !equalAmount(quote.ppaRateRmPerKwh, input.assumptions.ppaRateRmPerKwh) || quote.ppaTermYears !== input.assumptions.ppaTermYears : !equalAmount(quote.capexRm, capex) || !equalAmount(quote.annualOmRm, annualOm) || quote.includedOmYears !== 0) throw new Error('Quotation changes approved pricing or maintenance. Evaluate a new scenario and obtain manual approval.');
        record('SUPPLIER_CONFIRMATION', { quoteId: quote.id, supplierId: rfq.supplierId ?? rfq.providerId, unchangedApprovedTerms: true }, (next) => ({ ...next, supplierConfirmation: { quoteId: quote!.id, supplierId: rfq.supplierId ?? rfq.providerId, snapshotId: source.snapshotId, capexRm: capex, annualOmRm: pathway === 'PPA' ? 0 : annualOm, ...(pathway === 'PPA' ? { ppaRateRmPerKwh: quote!.ppaRateRmPerKwh!, ppaTermYears: quote!.ppaTermYears! } : {}), simulated: true } }));
      });
    }

    await step('funding', 'Funding preparation and decision', () => {
      if (pathway === 'LOAN') {
        const financeContext = getP04Context(source.projectId, 'BUSINESS', source.snapshotId), f = financeContext.finance, terms = financeContext.loanTerms;
        if (!f || !terms || !equalAmount(f.requestedRm, finance.loanPrincipalRm) || !equalAmount(terms.amountRm, finance.loanPrincipalRm) || !equalAmount(f.monthlyPaymentRm, finance.monthlyDebtRm) || terms.tenureMonths !== input.assumptions.loanMonths || !equalAmount(terms.annualRatePct, input.assumptions.loanAnnualRate * 100)) throw new Error('Complete evaluated loan inputs and unchanged terms are required before financing submission.');
        if (finance.budgetFeasible !== true) throw new Error('Equity and operating reserve conditions are not satisfied.');
        if (['DECLINED_DEMO', 'WITHDRAWN'].includes(stateFor(source).loan)) throw new Error('The existing financing decision requires a new application or human review.');
        if (['MISSING_DOCUMENTS', 'ADDITIONAL_DOCUMENTS_REQUESTED', 'READY_FOR_SUBMISSION'].includes(stateFor(source).loan)) for (const document of f.documents) {
          if (!stateFor(source).documents.includes(document.name)) record(`DOCUMENT_${document.name}`, { name: document.name, reference: `${run.id}:${document.name}`, verification: 'Simulated supporting reference; no genuine document generated' }, (next) => setDocument(next, document.name, true, f.documents.map((entry) => entry.name)));
        }
        const transition = (next: LoanState) => update('FINANCE_STATE_CHANGED', (overlay) => transitionLoan(overlay, next, f.documents.map((entry) => entry.name)));
        if (stateFor(source).loan === 'MISSING_DOCUMENTS' || stateFor(source).loan === 'ADDITIONAL_DOCUMENTS_REQUESTED') transition('READY_FOR_SUBMISSION');
        if (stateFor(source).loan === 'READY_FOR_SUBMISSION') transition('SUBMITTED_DEMO');
        const shareId = `P04-FINANCE-${source.projectId}-${source.snapshotId}`;
        if (stateFor(source).loan === 'SUBMITTED_DEMO') asActor('FINANCE', () => useShares.getState().respond(shareId, source.snapshotId, 'UNDER_REVIEW_DEMO', reason));
        if (stateFor(source).loan === 'UNDER_REVIEW_DEMO') asActor('FINANCE', () => useShares.getState().respond(shareId, source.snapshotId, 'INDICATIVE_OFFER_DEMO', reason, undefined, { ...terms, conditions: `${terms.conditions}; SIMULATED offer at unchanged evaluated terms` }));
        if (stateFor(source).loan === 'INDICATIVE_OFFER_DEMO') transition('APPROVED_DEMO');
        if (stateFor(source).loan === 'APPROVED_DEMO') transition('ACCEPTED_DEMO');
        if (stateFor(source).loan !== 'ACCEPTED_DEMO') throw new Error('Accepted unchanged financing terms are required.');
        record('FINANCE_ACCEPTANCE', { applicationId: f.id, shareId, principalRm: f.requestedRm, monthlyDebtRm: f.monthlyPaymentRm, tenureMonths: terms.tenureMonths, annualRatePct: terms.annualRatePct, disbursementConfirmed: false });
      } else if (pathway === 'PURCHASE') {
        if (finance.budgetFeasible !== true || input.financingCashRm == null || input.operatingReserveRm == null || input.financingCashRm - capex < input.operatingReserveRm) throw new Error('Available purchase funds must cover approved CAPEX while preserving the operating reserve.');
        record('PURCHASE_FUNDING', { capexRm: capex, reserveRm: input.operatingReserveRm, bankLoanCreated: false }, (next) => ({ ...next, purchaseFundingEvidence: `${run.id}: simulated funds and reserve verification` }));
      } else {
        const key = pathway === 'PPA' ? 'ppaEvidence' : 'procurementEvidence';
        record('PATHWAY_TERMS', { pathway, bankLoanCreated: false, termYears: pathway === 'PPA' ? input.assumptions.ppaTermYears : input.assumptions.procurementTermYears, rateRmPerKwh: pathway === 'PPA' ? input.assumptions.ppaRateRmPerKwh : input.assumptions.procurementPremiumRmPerKwh }, (next) => ({ ...next, [key]: `${run.id}: SIMULATED service, maintenance, ownership and contract terms match the approved evaluation` }));
      }
    });

    await step('contract', 'Contract and applicable permissions', () => {
      record('CONTRACT', { scope: 'SIMULATED agreed contract for the approved pathway', signatureVerifiedExternally: false }, (next) => ({ ...next, contract: true }));
      record('APPLICABLE_PERMISSIONS', { scope: solar ? 'SIMULATED engineering, metering and applicable utility permission records' : 'SIMULATED supply activation and certificate allocation records', officialApprovalIssued: false }, (next) => {
        const supported = next.externalBlockers ?? [];
        for (const id of supported) {
          const condition = supportedCondition(id, source);
          if (!condition || condition === 'TECHNICAL' && next.inspection !== 'PASS_DEMO' || condition === 'FINANCE' && next.loan !== 'ACCEPTED_DEMO' || condition === 'PROPERTY' && !(next.landlord === 'OWNED_VERIFIED_DEMO' || next.rentalConsent === 'APPROVED_DEMO') || condition === 'PROPERTY-TERM' && !next.leaseResolutionEvidence || condition === 'PPA-CONTRACT' && !next.ppaEvidence) throw new Error(`Required condition remains unresolved: ${id}`);
        }
        return { ...next, regulatoryEvidence: true, externalBlockers: [] };
      });
      const missing = milestoneBlockers(stateFor(source), 'MILE-06');
      if (missing.length) throw new Error(missing.join('; '));
    });
    if (solar) {
      await step('installation', 'Installation completion evidence', () => {
        if (stateFor(source).installationEvidence) return;
        record('INSTALLATION', { capacityKwp: capacity!, date: installDate, panelCount: panels ?? null }, (next) => recordInstallation(next, { assetId: `DEMO-ASSET-${source.projectId}-${source.snapshotId}`, capacityKwp: capacity!, date: installDate, proof: `${run.id}: SIMULATED installation evidence`, ...(panels ? { panelCount: panels } : {}), ...(moduleW ? { moduleW } : {}), ...(input.energy.inverterCapacityKwac == null ? {} : { acCapacityKw: input.energy.inverterCapacityKwac }), annualForecastKwh: forecast! }));
      });
      await step('commissioning', 'Commissioning evidence', () => {
        if (!stateFor(source).commissioningEvidence) record('COMMISSIONING', { date: commissioningDate, observationsCreated: 0 }, (next) => recordCommissioning(next, commissioningDate, `${run.id}: SIMULATED metering and commissioning evidence`));
      });
    } else {
      await step('activation', 'Activate electricity procurement', () => record('PROCUREMENT_ACTIVATION', { solarInstalled: false, commissioningCreated: false, annualSupplyKwh: input.assumptions.procurementAnnualKwh }, (next) => ({ ...next, procurementActivationEvidence: `${run.id}: SIMULATED supply and certificate activation evidence` })));
    }
    await step('readiness', 'Operational readiness', () => {
      if (!isMilestoneCurrent(stateFor(source), 'MILE-07')) throw new Error('Complete the applicable commissioning or activation requirements first.');
      record('OPERATIONAL_READINESS', { observationsCreated: 0, originalForecastKwh: forecast ?? null }, (next) => isMilestoneCurrent(next, 'MILE-08') ? next : completeMilestone(next, 'MILE-08', reason));
    });
    const monitoring: Pick<DemoFastTrackRun, 'operationalOutcome' | 'operationalNotice'> = { operationalOutcome: run.includeOperationalMonitoring ? 'NOT_APPLICABLE' : 'NOT_REQUESTED' };
    if (run.includeOperationalMonitoring && solar) await step('monitoring', 'Advance to compatible future monitoring period', () => {
      if (stateFor(source).demoOperationalReview) { monitoring.operationalOutcome = 'INCLUDED'; return; }
      const issue = operationalDemoBlocker(source);
      if (issue) { monitoring.operationalOutcome = 'INCOMPATIBLE'; monitoring.operationalNotice = issue; return; }
      advanceOperationalDemo(source, true);
      monitoring.operationalOutcome = 'INCLUDED';
    });
    status({ status: 'COMPLETED', step: monitoring.operationalOutcome === 'INCLUDED' ? 'Commissioned · operational demonstration loaded' : solar ? 'Commissioned · ready for monitoring records' : 'Procurement activated · installation not applicable', ...monitoring, reportSummary: reportReadiness(source), completedAt: new Date().toISOString() });
    return stateFor(source).demoFastTrack!;
  } catch (error) {
    if (currentResetGeneration() !== generation) throw error;
    const blocker = error instanceof Error ? error.message : 'Human review is required before continuing.';
    // Preserve partial receipts and all original approvals; do not roll other workflows back.
    asActor(actor, () => useWorkflow.getState().update(source.projectId, source.snapshotId, 'DEMO_FAST_TRACK_BLOCKED', reason, (o) => ({ ...o, demoFastTrack: { ...(o.demoFastTrack ?? run), status: 'BLOCKED', blocker } })));
    return stateFor(source).demoFastTrack!;
  } finally { if (currentResetGeneration() === generation) active.delete(key); }
}
