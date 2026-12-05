import { mockPreferredScenario } from '@/services/p04/mockInputs';
import { beforeEach, describe, expect, it } from 'vitest';
import { sharedProposal, useShares } from '@/services/p04/shares';
import { useSession } from '@/stores/session';
import { resetDemo } from '@/stores/reset';
import { useJourneys, emptyProposalTerms } from '@/services/p04/journeys';
import { initialOverlay, useWorkflow } from '@/features/p04/workflow';
describe('P04 temporary P05 scope adapter', () => {
  beforeEach(() => resetDemo());
  it('stores indicative finance terms separately and never changes evaluated economics', () => {
    mockPreferredScenario();
    useWorkflow.setState({
      overlays: {
        'PROJ-A:SNAP-A-001': {
          ...initialOverlay('PROJ-A'),
          loan: 'UNDER_REVIEW_DEMO',
        },
      },
    });
    useSession.setState({ role: 'FINANCE' });
    const shares = useShares.getState();
    expect(() =>
      shares.respond(
        'DEMO-SHARE-FINANCE-A',
        'SNAP-A-001',
        'INDICATIVE_OFFER_DEMO',
        'unstructured',
      ),
    ).toThrow(/structured/);
    const offer = {
      amountRm: 470000,
      tenureMonths: 120,
      annualRatePct: 5,
      conditions:
        'Indicative only; independent credit and evidence review required',
    };
    shares.respond(
      'DEMO-SHARE-FINANCE-A',
      'SNAP-A-001',
      'INDICATIVE_OFFER_DEMO',
      'demo response',
      undefined,
      offer,
    );
    expect(
      useShares.getState().responses['DEMO-SHARE-FINANCE-A'].financeOffer,
    ).toEqual(offer);
    expect(useWorkflow.getState().overlays['PROJ-A:SNAP-A-001'].loan).toBe(
      'INDICATIVE_OFFER_DEMO',
    );
    expect(
      sharedProposal('DEMO-SHARE-FINANCE-A', 'FINANCE').fields[
        'Requested financing'
      ],
    ).toBe('480000 MYR');
  });
  it('rejects unknown, mismatched and revoked grants', () => {
    expect(() =>
      sharedProposal('DEMO-SHARE-LAND-A', 'LANDLORD', Date.parse('2028-01-01')),
    ).toThrow();
    expect(() => sharedProposal('bad', 'BUSINESS')).toThrow();
    expect(() => sharedProposal('DEMO-SHARE-LAND-A', 'FINANCE')).toThrow();
    useShares.getState().revoke('DEMO-SHARE-LAND-A');
    expect(() => sharedProposal('DEMO-SHARE-LAND-A', 'LANDLORD')).toThrow();
  });
  it('redacts confidential fields and records one exact-version landlord decision', () => {
    mockPreferredScenario('PROJ-A', 'P-PPA');
    const p = useJourneys
      .getState()
      .createProposal(emptyProposalTerms, 'demo proposal');
    useJourneys.getState().submitProposal(p.id, 'scope checked');
    const dto = sharedProposal(p.shareId, 'LANDLORD');
    expect(JSON.stringify(dto)).not.toMatch(
      /availableCash|bank statements|raw bills|220000/,
    );
    useSession.getState().setRole('LANDLORD');
    useShares
      .getState()
      .respond(
        dto.shareId,
        dto.version,
        'DECLINED_DEMO',
        'Demo lease gap unresolved',
      );
    expect(() =>
      useShares
        .getState()
        .respond(dto.shareId, dto.version, 'APPROVED_DEMO', 'duplicate'),
    ).toThrow();
  });
});
