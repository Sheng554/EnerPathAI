import { mockPreferredScenario } from '@/services/p04/mockInputs';
import { beforeEach, describe, expect, it } from 'vitest';
import { useSession } from '@/stores/session';
import {
  useJourneys,
  emptyProposalTerms,
  rentalConsent,
} from '@/services/p04/journeys';
import { sharedProposal, useShares } from '@/services/p04/shares';
import { initialOverlay } from '@/features/p04/workflow';
describe('FR-069/070 landlord proposal lifecycle', () => {
  beforeEach(() => {
    useSession.setState({ role: 'BUSINESS' });
    useJourneys.setState({ proposals: [], rfqs: [], quotations: [] });
    useShares.setState({ responses: {}, revoked: [] });
  });
  it('creates, submits, requests changes, resubmits and resolves only rental consent', () => {
    mockPreferredScenario('PROJ-A', 'P-PPA');
    const j = () => useJourneys.getState();
    const p = j().createProposal(emptyProposalTerms, 'prepare');
    expect(p.status).toBe('DRAFT');
    expect(() => sharedProposal(p.shareId, 'LANDLORD')).toThrow();
    j().submitProposal(p.id, 'scope checked');
    expect(j().proposals[0].history.map((h) => h.status)).toEqual([
      'DRAFT',
      'SUBMITTED_DEMO',
      'PENDING',
    ]);
    expect(JSON.stringify(sharedProposal(p.shareId, 'LANDLORD'))).not.toMatch(
      /availableCash|cashflows|bank statements/,
    );
    useSession.setState({ role: 'LANDLORD' });
    useShares
      .getState()
      .respond(p.shareId, p.id, 'CHANGES_REQUESTED', 'Specify removal terms');
    expect(rentalConsent(j().proposals).consentBlocker).toBe('OPEN');
    useSession.setState({ role: 'BUSINESS' });
    const successor = j().createProposal(
      {
        ...emptyProposalTerms,
        endOfLease: 'Proposed removal plan; agreement pending',
      },
      'revised',
      p.id,
    );
    j().submitProposal(successor.id, 'reviewed');
    useSession.setState({ role: 'LANDLORD' });
    expect(() =>
      useShares.getState().respond(p.shareId, p.id, 'APPROVED_DEMO', 'stale'),
    ).toThrow();
    useShares
      .getState()
      .respond(
        successor.shareId,
        successor.id,
        'APPROVED_DEMO',
        'consent only',
      );
    expect(rentalConsent(j().proposals)).toMatchObject({
      consentBlocker: 'RESOLVED_DEMO',
      leaseCondition: 'OPEN',
      technicalCondition: 'OPEN',
      regulatoryCondition: 'OPEN',
    });
    expect(j().proposals[0].status).toBe('CHANGES_REQUESTED');
    expect(initialOverlay('PROJ-A').landlord).toBe('PENDING');
    expect(() =>
      useShares
        .getState()
        .respond(successor.shareId, successor.id, 'DECLINED_DEMO', 'duplicate'),
    ).toThrow();
  });
});
