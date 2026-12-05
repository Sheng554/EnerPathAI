import { useState } from 'react';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Action, inputClass, human, num, type Workspace } from './ui';
import { ButtonLink } from '@/components/ui/Button';
import { useJourneys, rfqFields } from '@/services/p04/journeys';
import { businessName } from './presentation';
export function downloadJson(name: string, data: unknown) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  const revoke = URL.revokeObjectURL.bind(URL);
  setTimeout(() => revoke(url), 1000);
}
export function RfqInspection({ w }: { w: Workspace }) {
  const rfqs = useJourneys((s) => s.rfqs).filter(
    (r) => r.projectId === w.project.id && r.scenarioVersion === w.snapshotId,
  );
  const [provider, setProvider] = useState('QUOTE-A'),
    [deadline, setDeadline] = useState(''),
    [warranty, setWarranty] = useState('');
  const dto = {
    projectId: w.project.id,
    snapshotId: w.snapshotId,
    capacityKwp: w.c.result?.capacityKwp.value,
    generationKwh: w.c.result?.annualGenerationKwh.value,
    site: w.project.siteLabel,
    provider,
    deadline: deadline || null,
    requestedWarranty: warranty || null,
    simulation: true,
  };
  return (
    <Card>
      <CardHeader
        title="Technical scope & RFQ"
        actions={<Badge tone="sim">{human(w.o.rfq)}</Badge>}
      />
      <CardBody>
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="text-sm">
            Provider
            <select
              className={`${inputClass} mt-2`}
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
            >
              {w.c.quotes.map((q) => (
                <option key={q.id} value={q.id}>
                  {businessName(q.provider)}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Requested quote deadline
            <input
              className={`${inputClass} mt-2`}
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
            />
          </label>
          <label className="text-sm">
            Warranty / service requirement
            <input
              className={`${inputClass} mt-2`}
              value={warranty}
              onChange={(e) => setWarranty(e.target.value)}
              placeholder="Specify for provider review"
            />
          </label>
        </div>
        <div className="my-4 rounded-md border border-border bg-surface-sunken p-4 text-sm">
          <strong>Recipient preview</strong>
          <p className="mt-2 text-muted">
            {w.project.siteLabel} · {num(dto.capacityKwp)} kWp DC ·{' '}
            {num(dto.generationKwh)} kWh/year modelled. Financial documents and
            budgets are excluded.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Action
            label="Submit & export scoped RFQ"
            disabled={
              w.role === 'APPROVER' ||
              !w.preferred ||
              !deadline ||
              !warranty.trim() ||
              !w.c.quotes.length
            }
            description="Prepare a simulated quotation request containing only the previewed scope. No external delivery takes place."
            onConfirm={(reason) => {
              const rfq = useJourneys
                .getState()
                .createRfq(
                  w.project.id,
                  w.snapshotId,
                  provider,
                  deadline,
                  warranty,
                  reason,
                );
              w.command('RFQ_PREPARED', reason, (o) => ({
                ...o,
                rfq: 'PREPARED_DEMO',
                rfqRecordId: rfq.id,
              }));
              downloadJson(`EnerPath-${rfq.id}.json`, rfqFields(rfq));
            }}
          />
          {[
            'REQUESTED',
            'SCHEDULED',
            'REPORT_RECEIVED',
            'PASS_DEMO',
            'CONDITIONAL_DEMO',
            'FAIL_DEMO',
          ].map((s, i, all) => (
            <Action
              key={s}
              label={human(s)}
              disabled={
                w.role === 'APPROVER' ||
                (i === 0
                  ? w.o.inspection !== 'NOT_STARTED'
                  : i > 2
                    ? w.o.inspection !== 'REPORT_RECEIVED'
                    : w.o.inspection !== all[i - 1])
              }
              description={`Record ${human(s)} with a supporting inspection document. This does not certify structural or utility approval.`}
              onConfirm={(reason) =>
                w.command('INSPECTION_CHANGED', reason, (o) => ({
                  ...o,
                  inspection: s,
                }))
              }
            />
          ))}
        </div>
        <details className="mt-4">
          <summary className="cursor-pointer text-sm font-medium">
            Submitted requests ({rfqs.length})
          </summary>
          {rfqs.map((r) => (
            <div
              key={r.id}
              className="mt-3 border-t border-border pt-3 text-sm"
            >
              <p className="mb-2">
                Request due {r.deadline}
              </p>
              <ButtonLink size="sm" to={`/shared/${r.shareId}`}>
                Open provider scope
              </ButtonLink>
            </div>
          ))}
        </details>
        <p className="mt-4 text-xs text-muted">
          Inspection: {human(w.o.inspection)}. Real structural, electrical,
          utility and policy checks still require qualified review.
        </p>
      </CardBody>
    </Card>
  );
}
