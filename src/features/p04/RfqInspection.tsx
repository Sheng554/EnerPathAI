import { useState } from 'react';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Action, inputClass, human, num, type Workspace } from './ui';
import { Button, ButtonLink } from '@/components/ui/Button';
import { useJourneys, rfqFields } from '@/services/p04/journeys';
import { businessName } from './presentation';
import { publicSupplier } from '@/services/p04/suppliers';
import { supplierPlan, supplierQuotationQuery } from './supplierPlan';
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
  const plan = supplierPlan(w);
  const rfqs = useJourneys((s) => s.rfqs).filter(
    (r) => r.projectId === w.project.id && r.scenarioVersion === plan.version,
  );
  const shortlisted = useJourneys((s) => s.supplierShortlists[plan.key]);
  const [excluded, setExcluded] = useState<string[]>([]);
  const [provider, setProvider] = useState('QUOTE-A'),
    [deadline, setDeadline] = useState(''),
    [warranty, setWarranty] = useState('');
  const names = (shortlisted ?? []).flatMap((id) => {
    const supplier = publicSupplier(id);
    return supplier ? [{ id, name: supplier.name }] : [];
  });
  const ids = names.length ? names.map(({ id }) => id).filter((id) => !excluded.includes(id)) : w.c.quotes.some((quote) => quote.id === provider) ? [provider] : [];
  const snapshot = w.c.snapshots.find((entry) => entry.id === plan.version);
  return (
    <Card>
      <CardHeader
        title="Technical scope & RFQ"
        actions={<Badge tone="sim">{human(w.o.rfq)}</Badge>}
      />
      <CardBody>
        {names.length > 0 && <fieldset className="mb-4 rounded-md border border-border p-3">
          <legend className="px-1 text-sm font-semibold">Suppliers from your shortlist</legend>
          <div className="grid gap-2 sm:grid-cols-2">{names.map(({ id, name }) => (
            <label key={id} className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={!excluded.includes(id)} onChange={(event) => {
                setExcluded(event.target.checked ? excluded.filter((key) => key !== id) : [...excluded, id]);
              }} />{name}
            </label>
          ))}</div>
          <ButtonLink size="sm" variant="ghost" className="mt-2" to={w.base + '/finance' + supplierQuotationQuery}>Edit shortlist</ButtonLink>
        </fieldset>}
        <div className="grid gap-4 sm:grid-cols-3">
          {names.length === 0 && <label className="text-sm">
            Demo provider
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
          </label>}
          <label className="text-sm">
            Requested quote deadline
            <input
              className={`${inputClass} mt-2`}
              type="date"
              min={w.c.asOf}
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
            {plan.saved ? <>{w.project.siteLabel} · {num(plan.capacity)} kWp DC ·{' '}
              {num(snapshot?.result.annualGenerationKwh.value)} kWh/year modelled. {ids.length} recipient{ids.length === 1 ? '' : 's'}. Financial documents and budgets are excluded.</>
              : 'A matching saved solar plan is required before preparing these quotation requests.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Action
            label="Submit & export scoped RFQ"
            disabled={
              w.role === 'APPROVER' ||
              !w.preferred ||
              !plan.saved || !deadline || deadline < w.c.asOf ||
              !warranty.trim() ||
              !ids.length
            }
            description="Prepare a simulated quotation request containing only the previewed scope. No external delivery takes place."
            onConfirm={(reason) => {
              const created = useJourneys
                .getState()
                .createRfqs(
                  w.project.id,
                  plan.version,
                  ids,
                  deadline,
                  warranty,
                  reason,
                );
              w.command('RFQ_PREPARED', reason, (o) => ({
                ...o,
                rfq: 'PREPARED_DEMO',
                rfqRecordId: created.at(-1)?.id,
              }));
              if (created.length === 1) downloadJson(`EnerPath-${created[0].id}.json`, rfqFields(created[0]));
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
                {businessName(r.recipient)} · Request due {r.deadline}
              </p>
              <ButtonLink size="sm" to={`/shared/${r.shareId}`}>
                Open provider scope
              </ButtonLink>
              <Button size="sm" variant="ghost" onClick={() => downloadJson(`EnerPath-${r.id}.json`, rfqFields(r))}>Download request</Button>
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
