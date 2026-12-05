import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Action, type Workspace } from './ui';
import { financingReady } from './adoptionRules';
export function CommitmentGates({ w }: { w: Workspace }) {
  const gates = [
    ['Internal version approval', w.o.review === 'APPROVED_DEMO'],
    [
      'Property evidence',
      w.o.adoptionContext?.propertyMode === 'RENTED'
        ? w.o.rentalConsent === 'APPROVED_DEMO' && !!w.o.leaseResolutionEvidence
        : w.o.landlord === 'OWNED_VERIFIED_DEMO',
    ],
    [
      'Technical inspection',
      w.o.adoptionContext?.pathway === 'PROCUREMENT' ||
        w.o.inspection === 'PASS_DEMO',
    ],
    ['Pathway funding / terms', financingReady(w.o)],
    ['Contract evidence', w.o.contract],
    ['Applicable permission evidence', w.o.regulatoryEvidence],
  ] as const;
  return (
    <Card>
      <CardHeader
        title="Commitment prerequisites"
        subtitle="Funding, contracts and permissions remain distinct decisions"
      />
      <CardBody>
        <ul className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {gates.map(([label, done]) => (
            <li
              key={label}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-3 text-sm"
            >
              <span>{label}</span>
              <Badge tone={done ? 'success' : 'warning'}>
                {done ? 'Recorded · demo' : 'Required'}
              </Badge>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          <Action
            label="Record contract evidence"
            disabled={w.role === 'APPROVER'}
            description={`${w.snapshotId}. Record a synthetic external contract reference. This action does not create a signature.`}
            onConfirm={(reason) =>
              w.command('CONTRACT_EVIDENCE_RECORDED', reason, (o) => ({
                ...o,
                contract: true,
              }))
            }
          />
          <Action
            label="Record permission evidence"
            disabled={w.role === 'APPROVER'}
            description={`${w.snapshotId}. Record a synthetic reference for applicable external approvals; no official approval is issued here.`}
            onConfirm={(reason) =>
              w.command('PERMISSION_EVIDENCE_RECORDED', reason, (o) => ({
                ...o,
                regulatoryEvidence: true,
              }))
            }
          />
        </div>
      </CardBody>
    </Card>
  );
}
