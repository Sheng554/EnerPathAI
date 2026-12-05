import { mockPreferredScenario } from '@/services/p04/mockInputs';
import { beforeEach, describe, expect, it } from 'vitest';
import { useSession } from '@/stores/session';
import { useJourneys, type QuotationInput } from '@/services/p04/journeys';
import { sharedProposal, useShares } from '@/services/p04/shares';
import {
  selectReceivedQuote,
  comparableQuoteCost,
} from '@/services/p04/quoteEvaluation';
import { initialOverlay } from '@/features/p04/workflow';
import { getP04Context } from '@/services/p04/canonical';
describe('FR-071–074 connected RFQ and quotation journey', () => {
  beforeEach(() => {
    useSession.setState({ role: 'BUSINESS' });
    useJourneys.setState({ proposals: [], rfqs: [], quotations: [] });
    useShares.setState({ responses: {}, revoked: [] });
  });
  it('gives provider exact submitted scope and preserves structured quote in a separate draft', () => {
    mockPreferredScenario();
    const r = useJourneys
      .getState()
      .createRfq(
        'PROJ-A',
        'SNAP-A-001',
        'QUOTE-C',
        '2026-12-30',
        '10-year requested service',
        'confirmed scope',
      );
    const dto = sharedProposal(r.shareId, 'PROVIDER');
    expect(dto.fields).toMatchObject({
      'RFQ ID': r.id,
      Recipient: r.recipient,
      Deadline: '2026-12-30',
      'Warranty requested': '10-year requested service',
    });
    expect(JSON.stringify(dto)).not.toMatch(/cashflows|budget|quotes/);
    const quote: QuotationInput = {
      capexRm: 625000,
      equipment: 'Proposed module/inverter list',
      annualOmRm: null,
      includedOmYears: 0,
      maintenance: 'Pending scope',
      warranty: '5-year workmanship',
      exclusions: 'Grid works',
      missingScope: 'O&M rate',
      payment: 'Staged; proposed',
    };
    useSession.setState({ role: 'PROVIDER' });
    useShares
      .getState()
      .respond(r.shareId, r.id, 'QUOTE_SCOPE_RECEIVED', 'indicative', quote);
    const q = useJourneys.getState().quotations[0];
    expect(q).toMatchObject({ ...quote, rfqId: r.id, provider: r.recipient });
    expect(comparableQuoteCost(q)).toBeNull();
    const approved = { ...initialOverlay('PROJ-A'), review: 'APPROVED_DEMO' };
    const draft = selectReceivedQuote(approved, q, 'SNAP-A-001');
    expect(draft.quoteEvaluations?.[0].status).toBe('PENDING_P02');
    expect(draft.review).toBe('REVIEW_REQUIRED');
    expect(approved.review).toBe('APPROVED_DEMO');
    expect(getP04Context('PROJ-A', 'BUSINESS').quotes).toHaveLength(3);
    expect(() => selectReceivedQuote(approved, q, 'wrong')).toThrow();
  });
});
