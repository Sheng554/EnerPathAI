import { useState } from 'react';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Action, inputClass, type Workspace } from './ui';
export const evidenceVersion = (corrections: unknown) =>
  JSON.stringify(corrections ?? {});
export function RevisionActions({
  w,
  eventId,
}: {
  w: Workspace;
  eventId: string;
}) {
  const [extra, setExtra] = useState<50 | 100>(50),
    draft = w.o.revisionDraft;
  return (
    <Card>
      <CardHeader
        title="Revision draft"
        subtitle="A draft changes the proposed plan only"
        actions={<Badge tone="sim">{draft?.status ?? 'No local draft'}</Badge>}
      />
      <CardBody>
        <label className="mb-4 block text-sm">
          Additional proposed capacity
          <select
            className={`${inputClass} mt-2`}
            value={extra}
            onChange={(e) => setExtra(Number(e.target.value) as 50 | 100)}
          >
            <option value={50}>50 kWp · REV-C-002</option>
            <option value={100}>100 kWp · new demo draft</option>
          </select>
        </label>
        <Action
          label="Prepare Studio handoff"
          disabled={w.role === 'APPROVER'}
          description={`${eventId} · parent ${w.snapshotId} · ${extra} additional kWp. Installed capacity remains 200 kWp. The Project C editing adapter is not connected.`}
          onConfirm={(reason) =>
            w.command('REVISION_DRAFTED', reason, (o) => ({
              ...o,
              revisionDraft: {
                id: extra === 50 ? 'REV-C-002' : 'DEMO-REV-C-100',
                parentId: w.snapshotId,
                eventId,
                additionalKwp: extra,
                evidenceVersion: evidenceVersion(o.observationCorrections),
                status: 'DRAFT',
              },
            }))
          }
        />
        {draft && (
          <div className="mt-5 rounded-md border border-border bg-surface-sunken p-4 text-sm">
            <strong>
              {draft.id} · {200 + draft.additionalKwp} kWp proposed
            </strong>
            <dl className="mt-3 space-y-2 text-muted">
              <div>Parent: {draft.parentId}</div>
              <div>Event: {draft.eventId}</div>
              <div>Installed: 200 kWp</div>
              <div>Studio handoff: pending P03 Project C support</div>
              <div>
                Evaluation: canonical incremental comparison only; new detailed
                finance/policy evaluation pending P02
              </div>
            </dl>
            <p className="mt-4 text-xs text-muted">
              The typed handoff is preserved in the P04 overlay. No proposal is
              inserted into the actual Studio or installed asset register.
            </p>
          </div>
        )}
      </CardBody>
    </Card>
  );
}
