import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { resetDemo } from '@/stores/reset';
import { mockAdapter } from '@/services';
import { useSession } from '@/stores/session';
import { useWorkflow, workflowKey } from '@/features/p04/workflow';
import { fastTrackBlocker, runAdoptionFastTrack } from '@/services/p04/demoFastTrack';
import { advanceOperationalDemo, operationalDemoBlocker, operationalContext } from '@/services/p04/operationalDemo';
import { useJourneys } from '@/services/p04/journeys';
import { sharedProposal, useShares } from '@/services/p04/shares';
import { getP04Context } from '@/services/p04/canonical';
import { preferredScenario } from '@/services/p04/inputs';
import { currentObservations, classifyObservation, demandGrowthEventId } from '@/domain/monitoring/diagnosis';
import { createRevision } from '@/domain/monitoring/revisions';
import { reportSources } from '@/services/p04/reports';
import { reportAvailability } from '@/services/p04/reportAvailability';
import { isMilestoneCurrent } from '@/features/p04/adoptionRules';
import { fastTrackSource, manuallyApprove } from './p04-fast-track.helpers';
import type { P04Identity } from '@/services/p04/contracts';
import { p04Integration, identityFor } from '@/services/p04/integration';
import { resolveProcurementPlan } from '@/services/p04/procurementPlan';
import { matchSuppliers } from '@/services/p04/suppliers';
import { useReportHistory } from '@/features/p04/reportHistory';

const overlay = (source: P04Identity) => useWorkflow.getState().overlays[workflowKey(source.projectId, source.snapshotId)];
const availability = (source: P04Identity, template: 'MONITOR' | 'FINANCE' | 'RFQ') => reportAvailability(template, { projectId: source.projectId, role: 'BUSINESS', source: reportSources(source.projectId, 'BUSINESS').find((record) => record.id === source.snapshotId), sourceId: source.snapshotId, context: getP04Context(source.projectId, 'BUSINESS', source.snapshotId), workflow: overlay(source), proposals: useJourneys.getState().proposals, rfqs: useJourneys.getState().rfqs });

beforeEach(() => { resetDemo(); mockAdapter.setLatency(0); vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-06T00:00:00Z')); });
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });

describe('Guarded adoption fast-track', () => {
  it('requires a saved explicit preference, confirmation and a manual approver decision', async () => {
    const { source } = await fastTrackSource({ selected: false });
    expect(fastTrackBlocker(source)).toMatch(/preferred/);
    await expect(runAdoptionFastTrack(source, false)).rejects.toThrow(/Confirm/);
    const { source: selected } = await fastTrackSource();
    expect(fastTrackBlocker(selected)).toMatch(/manually/);
    expect(overlay(selected).review).not.toBe('APPROVED_DEMO');
    manuallyApprove(selected);
    expect(fastTrackBlocker(selected)).toBeNull();
    useSession.getState().setRole('APPROVER');
    expect(fastTrackBlocker(selected)).toMatch(/Business Owner/);
  });

  it('creates consistent loan, supplier, installation and separate commissioning records without operating history', async () => {
    const { source, input } = await fastTrackSource(); manuallyApprove(source);
    const savedBefore = JSON.stringify(getP04Context(source.projectId, 'BUSINESS', source.snapshotId).snapshots[0]);
    const result = await runAdoptionFastTrack(source, true);
    expect(result.blocker).toBeUndefined();
    expect(result.status).toBe('COMPLETED');
    const o = overlay(source);
    expect(o.review).toBe('APPROVED_DEMO');
    expect(o.approvalHistory).toHaveLength(1);
    expect(o.loan).toBe('ACCEPTED_DEMO');
    expect(o.documents).toHaveLength(7);
    expect(o.installationEvidence).toMatchObject({ capacityKwp: input.saved.result.capacityKwp.value, panelCount: 400 });
    expect(o.commissioningEvidence!.date > o.installationEvidence!.date).toBe(true);
    for (const id of ['MILE-02', 'MILE-03', 'MILE-04', 'MILE-05', 'MILE-06', 'MILE-07', 'MILE-08']) expect(isMilestoneCurrent(o, id), id).toBe(true);
    expect(o.demoBusinessRecords!.every((record) => record.snapshotId === source.snapshotId && record.projectId === source.projectId && record.scenarioId === source.scenarioId && record.simulated)).toBe(true);
    expect(useJourneys.getState().rfqs).toHaveLength(1);
    expect(useJourneys.getState().quotations).toHaveLength(1);
    expect(o.supplierConfirmation!.quoteId).toBe(useJourneys.getState().quotations[0].id);
    const rfq = useJourneys.getState().rfqs[0];
    expect(sharedProposal(rfq.shareId, 'PROVIDER').version).toBe(rfq.id);
    expect(useShares.getState().responses[rfq.shareId].decision).toBe('QUOTE_SCOPE_RECEIVED');
    expect(useShares.getState().responses[`P04-FINANCE-${source.projectId}-${source.snapshotId}`].financeOffer!.amountRm).toBe(getP04Context(source.projectId, 'BUSINESS', source.snapshotId).finance!.requestedRm);
    expect(currentObservations(getP04Context(source.projectId, 'BUSINESS', source.snapshotId), o)).toEqual([]);
    expect(availability(source, 'MONITOR').state).toBe('Pending');
    expect(availability(source, 'FINANCE').state).toBe('Ready');
    expect(availability(source, 'RFQ').state).toBe('Ready');
    expect(preferredScenario(source.projectId)!.snapshotId).toBe(source.snapshotId);
    expect(JSON.stringify(getP04Context(source.projectId, 'BUSINESS', source.snapshotId).snapshots[0])).toBe(savedBefore);
    expect(useSession.getState().role).toBe('BUSINESS');
    expect(useReportHistory.getState().records).toEqual([]);
  });

  it('installs the approved 150 kWp design and rejects incompatible 200 kWp observations', async () => {
    const { source } = await fastTrackSource({ capacity: 150 }); manuallyApprove(source);
    const result = await runAdoptionFastTrack(source, true);
    expect(result.blocker).toBeUndefined(); expect(result.status).toBe('COMPLETED');
    expect(overlay(source).installationEvidence).toMatchObject({ capacityKwp: 150, panelCount: 300 });
    expect(useJourneys.getState().quotations[0].capacityKwp).toBe(150);
    expect(operationalDemoBlocker(source)).toMatch(/No compatible/);
    expect(() => advanceOperationalDemo(source, true)).toThrow(/No compatible/);
    expect(overlay(source).importedObservations).toBeUndefined();
  });

  it('loads a separate future scenario, derives diagnosis, unlocks outcome reporting and preserves the installed baseline', async () => {
    const { source } = await fastTrackSource(); manuallyApprove(source);
    expect(() => advanceOperationalDemo(source, true)).toThrow(/commissioning/);
    expect((await runAdoptionFastTrack(source, true)).status).toBe('COMPLETED');
    const installed = structuredClone(overlay(source).installationEvidence);
    expect(() => advanceOperationalDemo(source, false)).toThrow(/Confirm/);
    expect(operationalDemoBlocker(source)).toBeNull();
    expect(operationalDemoBlocker({ ...source, scenarioId: 'UNRELATED' })).toMatch(/exact approved version/);
    const imported = advanceOperationalDemo(source, true);
    const o = overlay(source), c = operationalContext(getP04Context(source.projectId, 'BUSINESS', source.snapshotId), o);
    expect(imported).toHaveLength(4);
    expect(imported.every((record) => record.siteId === c.site.id && record.periodStart > o.commissioningEvidence!.date)).toBe(true);
    expect(imported.map((record) => classifyObservation(record, imported, o).kind)).toEqual(['WEATHER_RELATED', 'PERFORMANCE_REVIEW', 'PERSISTENT_UNDERPERFORMANCE', 'INSUFFICIENT_OBSERVATIONS']);
    expect(availability(source, 'MONITOR').state).toBe('Ready');
    expect(availability(source, 'MONITOR').report!.observations).toHaveLength(4);
    expect(c.project.id).toBe('PROJ-A'); expect(c.expansions).toHaveLength(3);
    const revised = createRevision(o, source.projectId, source.snapshotId, demandGrowthEventId, 50, 'BUSINESS', 'Review future expansion separately');
    expect(revised.revisionDraft).toMatchObject({ projectId: source.projectId, parentId: source.snapshotId, status: 'DRAFT', additionalKwp: 50 });
    expect(revised.installationEvidence).toEqual(installed);
    expect(() => advanceOperationalDemo(source, true)).toThrow(/already/);
  });

  it.each(['CASH', 'PPA'] as const)('applies %s funding without inventing a loan', async (model) => {
    const { source } = await fastTrackSource({ model }); manuallyApprove(source);
    const result = await runAdoptionFastTrack(source, true);
    expect(result.blocker).toBeUndefined(); expect(result.status).toBe('COMPLETED');
    expect(overlay(source).loan).toBe('MISSING_DOCUMENTS');
    expect(overlay(source).documents).toEqual([]);
    expect(Object.values(useShares.getState().responses).some((response) => response.role === 'FINANCE')).toBe(false);
    expect(overlay(source).installationEvidence!.capacityKwp).toBe(200);
  });

  it('uses landlord submission and response records and independently records lease resolution for rented property', async () => {
    const { source } = await fastTrackSource({ model: 'PPA', rented: true }); manuallyApprove(source);
    const result = await runAdoptionFastTrack(source, true);
    expect(result.blocker).toBeUndefined(); expect(result.status).toBe('COMPLETED');
    const proposal = useJourneys.getState().proposals[0];
    expect(proposal).toMatchObject({ projectId: source.projectId, scenarioId: source.scenarioId, scenarioVersion: source.snapshotId, status: 'APPROVED_DEMO', capacityKwp: 200 });
    expect(proposal.history.map((event) => event.status)).toEqual(['DRAFT', 'SUBMITTED_DEMO', 'PENDING', 'APPROVED_DEMO']);
    expect(overlay(source).leaseResolutionEvidence).toBeTruthy();
    expect(overlay(source).demoBusinessRecords!.find((record) => record.operation === 'LEASE_RESOLUTION')).toBeTruthy();
  });

  it('stops the incompletely sourced procurement sample without creating a loan or fictional installed asset', async () => {
    const { source } = await fastTrackSource({ model: 'PROCUREMENT' }); manuallyApprove(source);
    const result = await runAdoptionFastTrack(source, true);
    expect(result.status).toBe('BLOCKED'); expect(result.blocker).toMatch(/eligibility or evidence/);
    const o = overlay(source);
    expect(o.procurementActivationEvidence).toBeUndefined();
    for (const id of ['MILE-03', 'MILE-04']) expect(o.milestoneRecords!.filter((record) => record.id === id).at(-1)!.status).toBe('NOT_APPLICABLE');
    expect(o.installationEvidence).toBeUndefined(); expect(o.commissioningEvidence).toBeUndefined();
    expect(useJourneys.getState().rfqs).toEqual([]); expect(useJourneys.getState().proposals).toEqual([]);
    expect(availability(source, 'FINANCE').state).toBe('Not applicable');
  });

  it('stops on unsupported policy conditions without silently clearing them', async () => {
    const { source } = await fastTrackSource(); manuallyApprove(source);
    useWorkflow.getState().update(source.projectId, source.snapshotId, 'POLICY_CONDITION', 'Verified unresolved zoning conflict', (o) => ({ ...o, externalBlockers: [...(o.externalBlockers ?? []), 'UNRESOLVED-ZONING'] }));
    const result = await runAdoptionFastTrack(source, true);
    expect(result.status).toBe('BLOCKED'); expect(result.blocker).toMatch(/UNRESOLVED-ZONING/);
    expect(overlay(source).externalBlockers).toContain('UNRESOLVED-ZONING');
    expect(overlay(source).installationEvidence).toBeUndefined(); expect(overlay(source).review).toBe('APPROVED_DEMO');
  });

  it('supports a fully evaluated producer mock for procurement without installing solar equipment', async () => {
    const { input } = await fastTrackSource({ model: 'PROCUREMENT', selected: false });
    // Independent integration-port mock: complete source review is not available in the frozen GET sample.
    const supplied = structuredClone(input);
    supplied.saved.id += '-SUPPORTED-PRODUCER-MOCK';
    supplied.saved.result = { ...supplied.saved.result, screening: 'ELIGIBLE', readyToCommit: true, blockers: [], ruleChecks: [], calculationVersion: 'MOCK-VERIFIED-PROCUREMENT-PRODUCER' };
    supplied.policyBlockers = [];
    p04Integration.provideInput(supplied);
    const source = identityFor(supplied.project.id, supplied.saved.id);
    p04Integration.selectPreferred(source, 'Explicit mock producer selection'); manuallyApprove(source);
    const result = await runAdoptionFastTrack(source, true);
    expect(result.blocker).toBeUndefined(); expect(result.status).toBe('COMPLETED');
    const o = overlay(source);
    expect(o.procurementActivationEvidence).toBeTruthy();
    for (const id of ['MILE-03', 'MILE-04', 'MILE-07']) expect(o.milestoneRecords!.filter((record) => record.id === id).at(-1)!.status).toBe('NOT_APPLICABLE');
    expect(o.installationEvidence).toBeUndefined(); expect(o.commissioningEvidence).toBeUndefined();
    expect(useJourneys.getState().rfqs).toEqual([]); expect(o.loan).toBe('MISSING_DOCUMENTS');
  });

  it('preserves a changed existing quotation and stops for financial evaluation rather than overwriting its price', async () => {
    const { source } = await fastTrackSource(); manuallyApprove(source);
    const plan = resolveProcurementPlan(source.projectId, source.snapshotId, 'BUSINESS');
    const supplier = matchSuppliers(plan)[0].supplier;
    const rfq = useJourneys.getState().createRfq(source.projectId, source.snapshotId, supplier.id, '2027-02-01', 'Supplier warranty review', 'Manual RFQ for approved scope');
    const f = getP04Context(source.projectId, 'BUSINESS', source.snapshotId).finance!;
    useSession.getState().setRole('PROVIDER');
    useShares.getState().respond(rfq.shareId, rfq.id, 'QUOTE_SCOPE_RECEIVED', 'Supplier changes equipment pricing', { capexRm: f.requestedRm! + f.equityRm! + 1000, annualOmRm: 6000, includedOmYears: 0, equipment: 'Specified approved equipment scope', maintenance: 'Paid annual maintenance', warranty: 'Unverified supplier terms', exclusions: 'Additional work excluded', missingScope: 'No technical scope changes', payment: 'Supplier payment schedule' });
    useSession.getState().setRole('BUSINESS');
    const before = JSON.stringify(useJourneys.getState().quotations);
    const result = await runAdoptionFastTrack(source, true);
    expect(result.status).toBe('BLOCKED'); expect(result.blocker).toMatch(/Quotation changes/);
    expect(JSON.stringify(useJourneys.getState().quotations)).toBe(before);
    expect(overlay(source).review).toBe('APPROVED_DEMO'); expect(overlay(source).installationEvidence).toBeUndefined();
  });

  it('requires complete saved inputs and never substitutes unrelated canonical finance values', async () => {
    const { input } = await fastTrackSource({ selected: false });
    const missing = structuredClone(input); missing.saved.id += '-NO-INPUT'; delete missing.assessment; delete missing.evaluatedLoanTerms;
    p04Integration.provideInput(missing);
    const source = identityFor(missing.project.id, missing.saved.id);
    p04Integration.selectPreferred(source, 'Select old saved version with missing inputs'); manuallyApprove(source);
    const result = await runAdoptionFastTrack(source, true);
    expect(result.status).toBe('BLOCKED'); expect(result.blocker).toMatch(/Exact saved financial inputs/);
    expect(overlay(source).installationEvidence).toBeUndefined(); expect(useJourneys.getState().quotations).toEqual([]);
    const inconsistent = structuredClone(input); inconsistent.saved.id += '-INCONSISTENT-EQUIPMENT'; inconsistent.saved.input.assets[0].quantity = 300;
    p04Integration.provideInput(inconsistent);
    const mismatched = identityFor(inconsistent.project.id, inconsistent.saved.id);
    p04Integration.selectPreferred(mismatched, 'Select a producer record with inconsistent equipment metadata'); manuallyApprove(mismatched);
    const invalid = await runAdoptionFastTrack(mismatched, true);
    expect(invalid.status).toBe('BLOCKED'); expect(invalid.blocker).toMatch(/panel configuration/);
    expect(overlay(mismatched).installationEvidence).toBeUndefined();
  });

  it('disables the feature when the simulation flag is disabled and rejects changed financing terms', async () => {
    const { source } = await fastTrackSource(); manuallyApprove(source);
    vi.stubEnv('VITE_DISABLE_DEMO_FAST_TRACK', 'true');
    expect(fastTrackBlocker(source)).toMatch(/simulation adapter/);
    await expect(runAdoptionFastTrack(source, true)).rejects.toThrow(/simulation adapter/);
    vi.unstubAllEnvs();
    useWorkflow.getState().update(source.projectId, source.snapshotId, 'FINANCING_CHANGED', 'Offer terms require a new evaluation', (o) => ({ ...o, financeTermsRequireEvaluation: true }));
    expect(fastTrackBlocker(source)).toMatch(/Changed quotation or financing/);
    expect(overlay(source).installationEvidence).toBeUndefined();
  });

  it('does not bypass a lender-specific additional evidence request', async () => {
    const { source } = await fastTrackSource(); manuallyApprove(source);
    useWorkflow.getState().update(source.projectId, source.snapshotId, 'DOCUMENT_REQUEST', 'Lender requests an additional specialist document', (o) => ({ ...o, loan: 'ADDITIONAL_DOCUMENTS_REQUESTED' }));
    expect(fastTrackBlocker(source)).toMatch(/lender-specific additional evidence/);
    await expect(runAdoptionFastTrack(source, true)).rejects.toThrow(/lender-specific additional evidence/);
    expect(overlay(source).documents).toEqual([]); expect(useJourneys.getState().rfqs).toEqual([]);
  });

  it('rejects concurrency and repeated completion without duplicating business records', async () => {
    const { source } = await fastTrackSource(); manuallyApprove(source);
    const first = runAdoptionFastTrack(source, true);
    await expect(runAdoptionFastTrack(source, true)).rejects.toThrow(/already running/);
    expect((await first).status).toBe('COMPLETED');
    const before = JSON.stringify({ journeys: useJourneys.getState(), records: overlay(source) });
    await runAdoptionFastTrack(source, true);
    expect(JSON.stringify({ journeys: useJourneys.getState(), records: overlay(source) })).toBe(before);
    expect(useJourneys.getState().proposals).toEqual([]);
  });

  it('cancels on demo reset without resurrecting workflows or generated records', async () => {
    const { source } = await fastTrackSource(); manuallyApprove(source);
    const running = runAdoptionFastTrack(source, true);
    resetDemo();
    await expect(running).rejects.toThrow(/reset/);
    expect(useWorkflow.getState().overlays).toEqual({});
    expect(useJourneys.getState().rfqs).toEqual([]);
    expect(useShares.getState().responses).toEqual({});
  });
});
