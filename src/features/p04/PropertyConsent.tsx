import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { ButtonLink } from '@/components/ui/Button';
import { Action, type Workspace } from './ui';
import { Chart } from './Chart';
import { useShares } from '@/services/p04/shares';
export function PropertyConsent({ w }: { w: Workspace }) {
  const l = w.c.landlord;
  const response = useShares((s) => s.responses['DEMO-SHARE-LAND-A']);
  return (
    <Card>
      <CardHeader
        title="Property rights & consent"
        subtitle={`Current site ownership: ${w.c.site.ownership.value} · ${w.snapshotId}`}
      />
      <CardBody>
        <Action
          label="Record owned-site evidence"
          disabled={
            w.role === 'APPROVER' || w.c.site.ownership.value !== 'OWNED'
          }
          description={`${w.snapshotId}. Record synthetic ownership evidence. Applicable installation permissions remain unresolved.`}
          onConfirm={(reason) =>
            w.command('PROPERTY_EVIDENCE_RECORDED', reason, (o) => ({
              ...o,
              landlord: 'OWNED_VERIFIED_DEMO',
            }))
          }
        />
        {l && (
          <details className="mt-5">
            <summary className="cursor-pointer text-sm font-medium">
              Alternate rental / PPA proposal · LAND-A
            </summary>
            <div className="mt-4 space-y-4">
              <p className="text-sm text-muted">
                Rental proposal response: {response?.decision ?? 'Pending'}.{' '}
                {response?.decision === 'DECLINED_DEMO'
                  ? 'Consent blocker remains open.'
                  : ''}{' '}
                {response?.reason}
              </p>
              <Badge tone="warning">
                Separate P-PPA tenant scenario · {l.termGapYears}-year term gap
              </Badge>
              <Chart
                title="Contract term from 2027"
                unit="years"
                categories={['Lease', 'PPA']}
                series={[
                  {
                    label: 'Term duration',
                    color: 'var(--color-accent-strong)',
                    values: [l.leaseYearsFrom2027, l.ppaYears],
                  },
                ]}
                caption={`LAND-A · Lease ends ${l.leaseEnd}; PPA ends ${l.ppaTermEnd}. Renewal or removal terms require agreement before signing.`}
              />
              <ul className="grid gap-2 text-sm text-muted sm:grid-cols-2">
                {l.required.map((r) => (
                  <li key={r}>• {r}</li>
                ))}
              </ul>
              <p className="text-sm text-muted">
                Shared scope: site schematic, capacity, dates and
                responsibilities. Raw bills, bank statements and working capital
                are excluded.
              </p>
              <ButtonLink size="sm" to="/shared/DEMO-SHARE-LAND-A">
                Preview assigned landlord proposal
              </ButtonLink>
              <p className="text-xs text-muted">
                This preview is a local demo. The recipient role must match
                before responding. Rental responses do not change the default
                owned-site pathway.
              </p>
            </div>
          </details>
        )}
      </CardBody>
    </Card>
  );
}
