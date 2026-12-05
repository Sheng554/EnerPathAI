import { useState } from 'react';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Action, inputClass, type Workspace } from './ui';
import { createRevision, revisionHandoff } from '@/domain/monitoring/revisions';
import { downloadJson } from './RfqInspection';
import { Button } from '@/components/ui/Button';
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
            <option value={50}>50 kWp · canonical incremental case</option>
            <option value={100}>100 kWp · new demo draft</option>
          </select>
        </label>
        <Action
          label={
            draft ? 'Modify via successor draft' : 'Prepare Studio handoff'
          }
          disabled={w.role === 'APPROVER' && !draft}
          description={`${eventId} · parent ${w.snapshotId} · ${extra} additional kWp. Installed capacity remains 200 kWp. The Project C editing adapter is not connected.`}
          onConfirm={(reason) =>
            w.command(
              w.role === 'APPROVER' ? 'REVISION_DECISION' : 'REVISION_DRAFTED',
              reason,
              (o) =>
                createRevision(
                  o,
                  w.project.id,
                  w.snapshotId,
                  eventId,
                  extra,
                  w.role,
                  reason,
                  draft?.id,
                ),
            )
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
              <div>
                Version: {draft.version ?? 'Legacy — create a successor'}
              </div>
              <div>Previous revision: {draft.predecessorId ?? 'None'}</div>
              <div>Installed: 200 kWp</div>
              <div>Studio handoff: pending P03 Project C support</div>
              <div>
                Evaluation: canonical incremental comparison only; new detailed
                finance/policy evaluation pending P02
              </div>
            </dl>
            <Button
              size="sm"
              className="mt-4"
              disabled={!draft.version}
              onClick={() =>
                downloadJson(
                  `EnerPath-${draft.id}-handoff.json`,
                  revisionHandoff(draft),
                )
              }
            >
              Export typed draft preview
            </Button>
            <p className="mt-4 text-xs text-muted">
              The typed handoff is preserved in the P04 overlay. No proposal is
              inserted into the actual Studio or installed asset register.
            </p>
          </div>
        )}
        <details className="mt-4">
          <summary className="cursor-pointer text-sm font-medium">
            Revision versions (
            {(w.o.revisionHistory?.length ?? 0) + (draft ? 1 : 0)})
          </summary>
          {[...(w.o.revisionHistory ?? []), ...(draft ? [draft] : [])].map(
            (r) => (
              <div
                key={r.id}
                className="mt-3 border-t border-border pt-3 text-sm"
              >
                <strong>
                  {r.id} · {r.status}
                </strong>
                <p>
                  {200 + r.additionalKwp} kWp proposed · {r.parentId}
                </p>
                {r.decisions?.map((d, i) => (
                  <p key={i} className="mt-2 text-muted">
                    {d.actor} · {d.action}: {d.reason}
                  </p>
                ))}
              </div>
            ),
          )}
        </details>
      </CardBody>
    </Card>
  );
}
