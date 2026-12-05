import { beforeEach, describe, expect, it } from 'vitest';
import { sharedProposal, useShares } from '@/services/p04/shares';
import { useSession } from '@/stores/session';
import { resetDemo } from '@/stores/reset';
describe('P04 temporary P05 scope adapter', () => {
  beforeEach(() => resetDemo());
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
    const dto = sharedProposal('DEMO-SHARE-LAND-A', 'LANDLORD');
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
