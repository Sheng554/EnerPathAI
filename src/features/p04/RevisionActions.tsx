import { IntegrationRequests } from './IntegrationRequests';
import { identityFor, requestRevision } from '@/services/p04/integration';
import { useState } from 'react';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Action, inputClass, type Workspace } from './ui';
import { revisionHandoff } from '@/domain/monitoring/revisions';
import { downloadJson } from './RfqInspection';
import { Button } from '@/components/ui/Button';
import { businessStatus } from './presentation';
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
        actions={<Badge tone="sim">{draft ? businessStatus(draft.status) : 'No draft'}</Badge>}
      />
      <CardBody>
        <label className="mb-4 block text-sm">
          Additional proposed capacity
          <select
            className={`${inputClass} mt-2`}
            value={extra}
            onChange={(e) => setExtra(Number(e.target.value) as 50 | 100)}
          >
            <option value={50}>50 kWp expansion</option>
            <option value={100}>100 kWp expansion</option>
          </select>
        </label>
        <Action
          label={
            draft ? 'Modify via successor draft' : 'Prepare Studio handoff'
          }
          disabled={w.role === 'APPROVER' && !draft}
          description={`Prepare a revision with ${extra} additional kWp. Design editing is unavailable for this installed system; financial and policy evaluation remain pending.`}
          onConfirm={(reason) =>
            w.command(
              w.role === 'APPROVER' ? 'REVISION_DECISION' : 'REVISION_DRAFTED',
              reason,
              (o) => requestRevision(
                  o,
                  identityFor(w.project.id, w.snapshotId),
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
              {200 + draft.additionalKwp} kWp proposed
            </strong>
            <dl className="mt-3 space-y-2 text-muted">
              <div>Installed: 200 kWp</div>
              <div>Design editing: unavailable for this installed system</div>
              <div>
                Financial and policy evaluation pending; comparison values are indicative only.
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
              Export revision draft
            </Button>
            <p className="mt-4 text-xs text-muted">
              The draft has not been applied to the design or installed system.
            </p>
          </div>
        )}
        <IntegrationRequests w={w} />
        <details className="mt-4">
          <summary className="cursor-pointer text-sm font-medium">
            Revision versions (
            {(w.o.revisionHistory?.length ?? 0) + (draft ? 1 : 0)})
          </summary>
          {[...(w.o.revisionHistory ?? []), ...(draft ? [draft] : [])].map(
            (r, index) => (
              <div
                key={r.id}
                className="mt-3 border-t border-border pt-3 text-sm"
              >
                <strong>
                  Revision {index + 1} · {businessStatus(r.status)}
                </strong>
                <p>
                  {200 + r.additionalKwp} kWp proposed
                </p>
                {r.decisions?.map((d, i) => (
                  <p key={i} className="mt-2 text-muted">
                    {d.actor} · {businessStatus(d.action)}: {d.reason}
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
