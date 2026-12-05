import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSession } from '@/stores/session';
import { resetDemo } from '@/stores/reset';
import { services } from '@/services';
import { GOLDEN_INPUT_HASH } from '@/services/contracts/ServiceAdapter';
import { useSnapshots } from '@/features/studio/snapshots';
import { initialOverlay, useWorkflow, workflowKey } from '@/features/p04/workflow';
import { useJourneys, type QuotationInput } from '@/services/p04/journeys';
import { sharedProposal, useShares } from '@/services/p04/shares';
import { comparableQuoteCost, evaluateSelectedSupplierQuote, selectReceivedQuote } from '@/services/p04/quoteEvaluation';
import { resolveProcurementPlan } from '@/services/p04/procurementPlan';
import { matchSuppliers } from '@/services/p04/suppliers';
import { mockPreferredScenario } from '@/services/p04/mockInputs';
import { supplyP04Input } from '@/services/p04/inputs';
import { studioEntryInput } from '@/services/p04/studioEntry';
import { p04Integration, identityFor } from '@/services/p04/integration';

const quotation: QuotationInput = {
  capexRm: 612000, equipment: '200 kWp equipment schedule', maintenance: 'Paid annual O&M',
  annualOmRm: 6000, includedOmYears: 0, warranty: 'Five years', exclusions: 'None recorded',
  missingScope: 'None recorded', payment: 'Staged',
};

beforeEach(() => {
  resetDemo();
  useSession.getState().setRole('BUSINESS');
});

describe('assessment-to-procurement data contract', () => {
  it('matches without quotes and waits for capacity or valid geography', () => {
    const plan = resolveProcurementPlan('PROJ-A', 'SNAP-A-001', 'BUSINESS');
    expect(useJourneys.getState().quotations).toEqual([]);
    expect(matchSuppliers(plan).some(({ supplier, closest }) => supplier.id === 'solana-tec' && closest === 214.63)).toBe(true);
    expect(matchSuppliers({ ...plan, capacity: null })).toEqual([]);
    expect(matchSuppliers({ ...plan, siteArea: 'Kuantan, Pahang' })).toEqual([]);
  });

  it('keeps supplier ID separate from quote ID through an exact-version loan recalculation', async () => {
    mockPreferredScenario();
    const makeRequest = useJourneys.getState().createRfqs;
    expect(() => makeRequest('PROJ-A', 'SNAP-A-001', ['solana-tec'], '2027-02-30', 'O&M', 'Review')).toThrow();
    expect(useJourneys.getState().rfqs).toHaveLength(0);
    const [one, two] = makeRequest('PROJ-A', 'SNAP-A-001', ['solana-tec', 'pekat-solar'], '2027-01-03', 'O&M', 'Review');
    expect(one.supplierId).toBe('solana-tec');
    expect(JSON.stringify(sharedProposal(one.shareId, 'PROVIDER'))).not.toContain(two.recipient);
    useSession.getState().setRole('PROVIDER');
    expect(() => useShares.getState().respond(one.shareId, two.id, 'QUOTE_SCOPE_RECEIVED', 'Submitted', quotation)).toThrow();
    useShares.getState().respond(one.shareId, one.id, 'QUOTE_SCOPE_RECEIVED', 'Submitted', quotation);
    const [response] = useJourneys.getState().quotations;
    expect(response).toMatchObject({ supplierId: 'solana-tec', rfqId: one.id, scenarioRevision: 1, route: 'purchase' });
    expect(response.id).not.toBe(response.supplierId);

    useSession.getState().setRole('BUSINESS');
    const saved = { ...initialOverlay('PROJ-A'), review: 'APPROVED_DEMO' };
    const draft = selectReceivedQuote(saved, response, 'SNAP-A-001');
    expect(selectReceivedQuote(draft, response, 'SNAP-A-001')).toBe(draft);
    const result = await evaluateSelectedSupplierQuote('PROJ-A', 'SNAP-A-001', draft);
    expect(result?.evaluation.finance.systemCapexRm).toBe(612000);
    expect(result?.financing).toMatchObject({ route: 'bank_loan', status: 'REVIEW_REQUIRED' });
    expect(result?.financing.estimatedLoanPrincipalRm).toBeGreaterThan(0);
    expect(saved.review).toBe('APPROVED_DEMO');
    expect(draft.review).toBe('REVIEW_REQUIRED');
    useWorkflow.getState().update('PROJ-A', 'SNAP-A-001', 'QUOTE_CONFIRMED', 'Use received quote', (previous) =>
      selectReceivedQuote(previous, response, 'SNAP-A-001'));
    await vi.waitFor(() => {
      const overlay = useWorkflow.getState().overlays[workflowKey('PROJ-A', 'SNAP-A-001')];
      expect(overlay.quoteEvaluations?.[0]).toMatchObject({
        status: 'EVALUATED',
        financing: { route: 'bank_loan', status: 'REVIEW_REQUIRED' },
      });
      expect(overlay.loan).toBe('MISSING_DOCUMENTS');
    });
  });

  it('uses a saved Studio PPA version and keeps PPA out of the bank-loan flow', async () => {
    const base = await services.evaluateScenario({ projectId: 'PROJ-A', scenarioId: 'P-PPA', revision: 2, inputHash: GOLDEN_INPUT_HASH });
    const snapshot = useSnapshots.getState().save({
      projectId: 'PROJ-A', scenarioId: 'P-PPA', revision: 2, name: 'Saved PPA',
      result: base.result!, pathway: { id: 'PPA', kind: 'ROOFTOP_PPA', label: 'PPA', canonicalPanels: 400 },
      edit: { layout: null, overrides: {}, tenure: 'RECORDED' }, assumptions: {}, horizonYears: 20,
      policyVersionIds: [], tariffVersionId: null, calculationVersion: base.result!.calculationVersion,
    });
    supplyP04Input(studioEntryInput(snapshot));
    p04Integration.selectPreferred(identityFor('PROJ-A', snapshot.id), 'Saved Studio PPA chosen for procurement');
    const { createRfqs } = useJourneys.getState();
    expect(() => createRfqs('PROJ-A', snapshot.id, ['solana-tec'], '2027-01-03', 'O&M', 'Review')).toThrow();
    const [rfq] = createRfqs('PROJ-A', snapshot.id, ['pekat-solar'], '2027-01-03', 'O&M', 'Review');
    expect(rfq).toMatchObject({ scenarioVersion: snapshot.id, scenarioRevision: 2, route: 'ppa' });
    useSession.getState().setRole('PROVIDER');
    useShares.getState().respond(rfq.shareId, rfq.id, 'QUOTE_SCOPE_RECEIVED', 'Submitted', {
      ...quotation, capexRm: null, annualOmRm: null, includedOmYears: null, ppaRateRmPerKwh: 0.31, ppaTermYears: 15,
    });
    useSession.getState().setRole('BUSINESS');
    const [response] = useJourneys.getState().quotations;
    expect(comparableQuoteCost(response)).toBeNull();
    expect(() => selectReceivedQuote(initialOverlay('PROJ-A'), { ...response, ppaRateRmPerKwh: null }, snapshot.id)).toThrow();
    const draft = selectReceivedQuote(initialOverlay('PROJ-A'), response, snapshot.id);
    await expect(evaluateSelectedSupplierQuote('PROJ-A', snapshot.id, draft)).rejects.toThrow(/Exact saved evaluation inputs/);
    const result = await evaluateSelectedSupplierQuote('PROJ-A', snapshot.id, draft, { snapshotId: snapshot.id, evaluation: base.evaluation! });
    expect(result?.evaluation.scenarioInput.financeInput.assumptions.ppaRateRmPerKwh).toBe(0.31);
    expect(result?.financing).toMatchObject({ route: 'ppa', estimatedLoanPrincipalRm: null });
  });
});
