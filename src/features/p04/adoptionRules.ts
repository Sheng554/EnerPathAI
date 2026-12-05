import type { Overlay } from './workflow';
export type Pathway = 'LOAN' | 'PURCHASE' | 'PPA' | 'PROCUREMENT';
export const adoptionVersion = (o: Overlay, fallback = 'SNAP-A-001') =>
  o.adoptionContext?.version ?? fallback;
export const fundingApplicable = (o: Overlay) =>
  (o.adoptionContext?.pathway ?? 'LOAN') === 'LOAN';
export function financingReady(o: Overlay) {
  switch (o.adoptionContext?.pathway ?? 'LOAN') {
    case 'LOAN':
      return o.loan === 'ACCEPTED_DEMO' && !o.quoteDraft && !o.financeTermsRequireEvaluation;
    case 'PURCHASE':
      return !!o.purchaseFundingEvidence;
    case 'PPA':
      return o.contract && !!o.ppaEvidence;
    case 'PROCUREMENT':
      return o.contract && !!o.procurementEvidence;
  }
}
export function milestoneBlockers(o: Overlay, id: string): string[] {
  const pathway = o.adoptionContext?.pathway ?? 'LOAN';
  const property =
    o.adoptionContext?.propertyMode === 'RENTED'
      ? o.rentalConsent === 'APPROVED_DEMO'
      : o.landlord === 'OWNED_VERIFIED_DEMO';
  const v = adoptionVersion(o);
  const base: Record<string, [boolean, string][]> = {
    'MILE-02': [
      [
        o.review === 'APPROVED_DEMO' && !o.quoteDraft,
        'Current scenario internal approval / evaluated draft',
      ],
    ],
    'MILE-03': pathway === 'PROCUREMENT' ? [] : [
      [
        property,
        'Property ownership evidence or current rented-scenario landlord consent',
      ],
      [
        o.adoptionContext?.propertyMode !== 'RENTED' ||
          !!o.leaseResolutionEvidence,
        'Lease/PPA term conflict evidence',
      ],
    ],
    'MILE-04':
      pathway === 'PROCUREMENT'
        ? []
        : [
            [o.rfq === 'PREPARED_DEMO', 'Submitted technical RFQ'],
            [o.inspection === 'PASS_DEMO', 'Passed site inspection'],
          ],
    'MILE-05': [
      [
        financingReady(o),
        pathway === 'LOAN'
          ? 'Accepted current-version loan'
          : pathway === 'PURCHASE'
            ? 'Purchase funding and reserve evidence'
            : pathway === 'PPA'
              ? 'PPA service / ownership terms and contract evidence'
              : 'Procurement supply / certificate terms and contract evidence',
      ],
    ],
    'MILE-06': [
      [!o.externalBlockers?.length, 'Unresolved policy blockers require external review'],
      [o.contract, 'Contract reference'],
      [o.regulatoryEvidence === true, 'Applicable permission evidence'],
    ],
    'MILE-07':
      pathway === 'PROCUREMENT'
        ? [
            [
              !!o.procurementActivationEvidence,
              'Supply activation / certificate evidence',
            ],
          ]
        : [
            [!!o.installationEvidence, 'Installation / asset proof'],
            [!!o.commissioningEvidence, 'Commissioning proof'],
          ],
    'MILE-08': [],
  };
  if (!base[id]) return ['Unknown milestone'];
  const dependencies =
    id === 'MILE-06'
      ? ['MILE-02', 'MILE-03', 'MILE-04', 'MILE-05']
      : id === 'MILE-07'
        ? ['MILE-06']
        : id === 'MILE-08'
          ? ['MILE-07']
          : [];
  const missing = base[id].filter(([ok]) => !ok).map(([, label]) => label);
  for (const dependency of dependencies) {
    const receipt = o.milestoneRecords
      ?.filter((r) => r.id === dependency)
      .at(-1);
    if (
      !o.milestones.includes(dependency) ||
      !receipt ||
      receipt.version !== v ||
      receipt.status === 'REVIEW_REQUIRED' ||
      milestoneBlockers(o, dependency).length
    )
      missing.push(
        `${dependency}: current-version prerequisites / completion receipt required`,
      );
  }
  return missing;
}
export function isMilestoneCurrent(o: Overlay, id: string) {
  const receipt = o.milestoneRecords?.filter((r) => r.id === id).at(-1);
  return (
    o.milestones.includes(id) &&
    !!receipt &&
    receipt.version === adoptionVersion(o) &&
    receipt.status !== 'REVIEW_REQUIRED' &&
    milestoneBlockers(o, id).length === 0
  );
}
export function reconcileMilestones(
  previous: Overlay,
  next: Overlay,
  snapshotId: string,
  reason: string,
): Overlay {
  const changed = (keys: (keyof Overlay)[]) =>
    keys.some(
      (key) => JSON.stringify(previous[key]) !== JSON.stringify(next[key]),
    );
  const affected = new Set<string>();
  const invalidate = (ids: string[]) => ids.forEach((id) => affected.add(id));
  if (changed(['adoptionContext', 'quoteDraft'])) {
    next = { ...next, review: 'REVIEW_REQUIRED' };
    invalidate(['MILE-02', 'MILE-04', 'MILE-06', 'MILE-07', 'MILE-08']);
  }
  if (changed(['adoptionContext', 'quoteDraft']))
    invalidate([
      'MILE-02',
      'MILE-03',
      'MILE-04',
      'MILE-05',
      'MILE-06',
      'MILE-07',
      'MILE-08',
    ]);
  if (changed(['review']))
    invalidate(['MILE-02', 'MILE-06', 'MILE-07', 'MILE-08']);
  if (changed(['landlord', 'rentalConsent', 'leaseResolutionEvidence']))
    invalidate(['MILE-03', 'MILE-06', 'MILE-07', 'MILE-08']);
  if (changed(['rfq', 'inspection']))
    invalidate(['MILE-04', 'MILE-06', 'MILE-07', 'MILE-08']);
  if (
    changed([
      'loan',
      'documents',
      'purchaseFundingEvidence',
      'ppaEvidence',
      'procurementEvidence',
    ])
  )
    invalidate(['MILE-05', 'MILE-06', 'MILE-07', 'MILE-08']);
  if (changed(['contract', 'regulatoryEvidence']))
    invalidate(['MILE-06', 'MILE-07', 'MILE-08']);
  if (
    changed([
      'installationEvidence',
      'commissioningEvidence',
      'procurementActivationEvidence',
    ])
  )
    invalidate(['MILE-07', 'MILE-08']);
  if (changed(['installationEvidence']))
    next = { ...next, commissioningEvidence: undefined };
  // A same-version RFQ is implementation evidence, not a change to the approved design.
  if (changed(['rfqRecordId'])) invalidate(['MILE-04', 'MILE-06', 'MILE-07', 'MILE-08']);
  const completed = previous.milestones.filter((id) => affected.has(id));
  if (
    previous.review !== next.review &&
    ['APPROVED_DEMO', 'DECLINED_DEMO', 'CHANGES_REQUESTED'].includes(
      next.review,
    )
  )
    next = {
      ...next,
      approvalHistory: [
        ...(previous.approvalHistory ?? []),
        {
          version: adoptionVersion(next, snapshotId),
          decision: next.review,
          reason,
          at: new Date().toISOString(),
        },
      ],
    };
  if (!completed.length) return next;
  return {
    ...next,
    milestones: next.milestones.filter((id) => !affected.has(id)),
    milestoneRecords: [
      ...(next.milestoneRecords ?? []),
      ...completed.map((id) => ({
        id,
        version: adoptionVersion(previous, snapshotId),
        status: 'REVIEW_REQUIRED' as const,
        evidence: reason,
        at: new Date().toISOString(),
      })),
    ],
  };
}
