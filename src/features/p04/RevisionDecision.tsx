import { useState } from 'react';
import type { Role } from '@/contracts/domain';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Action, AuditTrail, type Workspace } from './ui';
import type { Overlay } from './workflow';
import { evidenceVersion } from './RevisionActions';
export function decideRevision(
  o: Overlay,
  eventId: string,
  role: Role,
  decision:
    | 'REQUESTED'
    | 'APPROVED_INTERNAL_DEMO'
    | 'DECLINED'
    | 'EVIDENCE_REQUESTED',
  reviewed = false,
): Overlay {
  const draft = o.revisionDraft;
  if (!draft || draft.eventId !== eventId)
    throw new Error('Prepare a matching event draft first.');
  if (draft.evidenceVersion !== evidenceVersion(o.observationCorrections))
    throw new Error(
      'Observation evidence changed. Prepare and review a new draft.',
    );
  if (['APPROVED_INTERNAL_DEMO', 'DECLINED'].includes(draft.status))
    throw new Error(
      'This draft has a final decision. Prepare a successor to change it.',
    );
  if (decision === 'APPROVED_INTERNAL_DEMO') {
    if (role !== 'APPROVER' || draft.status !== 'REQUESTED' || !reviewed)
      throw new Error(
        'Assigned approver, current request and explicit condition review required.',
      );
    const snapshot = {
      id: `DEMO-DECISION-${draft.id}-${(o.decisionSnapshots?.length ?? 0) + 1}`,
      parentId: draft.parentId,
      eventId,
      additionalKwp: draft.additionalKwp,
      proposedTotalKwp: 200 + draft.additionalKwp,
      installedKwp: 200 as const,
      createdAt: new Date().toISOString(),
      status: 'APPROVED_INTERNAL_DEMO' as const,
    };
    return {
      ...o,
      revisionDraft: { ...draft, status: decision },
      decisionSnapshots: [...(o.decisionSnapshots ?? []), snapshot],
    };
  }
  return { ...o, revisionDraft: { ...draft, status: decision } };
}
export function RevisionDecision({
  w,
  eventId,
}: {
  w: Workspace;
  eventId: string;
}) {
  const [reviewed, setReviewed] = useState(false);
  return (
    <Card>
      <CardHeader
        title="Human revision decision"
        subtitle="Internal permission to continue evaluation; installation remains separate"
      />
      <CardBody>
        <p className="mb-4 text-sm text-muted">
          Detailed P02 evaluation and P03 editing remain pending. Approving this
          fixed incremental case records a conditional internal successor only.
        </p>
        <label className="mb-4 flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={reviewed}
            onChange={(e) => setReviewed(e.target.checked)}
          />
          <span>
            I reviewed the synthetic technical, utility, policy, finance and
            contract conditions; unresolved external evidence remains required.
          </span>
        </label>
        <div className="flex flex-wrap gap-2">
          {(
            [
              'REQUESTED',
              'APPROVED_INTERNAL_DEMO',
              'DECLINED',
              'EVIDENCE_REQUESTED',
            ] as const
          ).map((decision) => (
            <Action
              key={decision}
              label={
                decision === 'REQUESTED'
                  ? 'Request internal review'
                  : decision === 'APPROVED_INTERNAL_DEMO'
                    ? 'Approve conditional successor'
                    : decision === 'DECLINED'
                      ? 'Decline draft'
                      : 'Request evidence'
              }
              disabled={
                !w.o.revisionDraft ||
                (decision === 'APPROVED_INTERNAL_DEMO' &&
                  (w.role !== 'APPROVER' || !reviewed))
              }
              description={`${w.snapshotId} · ${w.o.revisionDraft?.id ?? 'No draft'} · ${eventId}. ${decision}. Installed capacity remains 200 kWp.`}
              onConfirm={(reason) =>
                w.command('REVISION_DECISION', reason, (o) =>
                  decideRevision(o, eventId, w.role, decision, reviewed),
                )
              }
            />
          ))}
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          {[
            'Maintain and observe',
            'Request repair / inspection',
            'Request model calibration',
          ].map((label) => (
            <Action
              label={label}
              key={label}
              description={`${eventId} · ${w.snapshotId}. Record this next action without changing any equipment.`}
              onConfirm={(reason) => w.command(label, reason, (o) => o)}
            />
          ))}
        </div>
        <details className="mt-5 border-t border-border pt-4">
          <summary className="cursor-pointer text-sm font-medium">
            Review history
          </summary>
          <AuditTrail w={w} />
        </details>
      </CardBody>
    </Card>
  );
}
