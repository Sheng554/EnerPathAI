import { useState } from 'react';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Action, AuditTrail, type Workspace } from './ui';
import { decideRevision } from '@/domain/monitoring/revisions';
export { decideRevision } from '@/domain/monitoring/revisions';
export function RevisionDecision({
  w,
  eventId,
}: {
  w: Workspace;
  eventId: string;
}) {
  const [reviewedId, setReviewedId] = useState<string | null>(null),
    d = w.o.revisionDraft;
  const reviewed = !!d && reviewedId === d.id;
  if (!d || d.eventId !== eventId) return null;
  const choices = d.status === 'DRAFT' && w.role !== 'APPROVER' ? ['REQUESTED'] as const : d.status === 'REQUESTED' && w.role === 'APPROVER' ? ['APPROVED_INTERNAL_DEMO', 'DECLINED', 'EVIDENCE_REQUESTED'] as const : [];
  return (
    <Card>
      <CardHeader
        title="Human revision decision"
        subtitle="Conditional internal decision; installation remains separate"
      />
      <CardBody>
        <p className="mb-4 text-sm text-muted">
          Financial evaluation and design review are pending. This decision authorises further evaluation only.{' '}
          {d?.requiresReevaluation
            ? 'Evidence changed: create and review a successor.'
            : ''}
        </p>
        <label className="mb-4 flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={reviewed}
            onChange={(e) =>
              setReviewedId(e.target.checked ? (d?.id ?? null) : null)
            }
          />
          <span>
            I reviewed the technical, utility, policy, finance and
            contract conditions; external evidence remains required.
          </span>
        </label>
        <div className="flex flex-wrap gap-2">
          {choices.map((decision) => (
            <Action
              key={decision}
              label={
                {
                  REQUESTED: 'Request internal review',
                  APPROVED_INTERNAL_DEMO: 'Approve conditional successor',
                  DECLINED: 'Decline draft',
                  EVIDENCE_REQUESTED: 'Request evidence',
                }[decision]
              }
              disabled={
                !d ||
                d.eventId !== eventId ||
                !!d.requiresReevaluation ||
                (decision === 'REQUESTED'
                  ? w.role === 'APPROVER' || d.status !== 'DRAFT'
                  : w.role !== 'APPROVER' ||
                    d.status !== 'REQUESTED' ||
                    (decision === 'APPROVED_INTERNAL_DEMO' && !reviewed))
              }
              description="Record a simulated internal decision for this revision. Installed capacity remains 200 kWp."
              onConfirm={(reason) =>
                w.command('REVISION_DECISION', reason, (o) =>
                  decideRevision(
                    o,
                    eventId,
                    w.role,
                    decision,
                    reviewed,
                    reason,
                  ),
                )
              }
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
