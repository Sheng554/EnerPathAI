import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { ButtonLink } from '@/components/ui/Button';
import { Action, human, type Workspace } from './ui';
export function PathwayFunding({ w }: { w: Workspace }) {
  const pathway = w.o.adoptionContext?.pathway ?? 'LOAN';
  if (pathway === 'LOAN')
    return (
      <>
        <p className="mb-4 text-sm">Application: {human(w.o.loan)}</p>
        <ButtonLink to={w.base + '/finance'}>Open Finance Hub</ButtonLink>
      </>
    );
  const key =
    pathway === 'PURCHASE'
      ? 'purchaseFundingEvidence'
      : pathway === 'PPA'
        ? 'ppaEvidence'
        : 'procurementEvidence';
  return (
    <Card>
      <CardHeader title={`${pathway.toLowerCase()} funding evidence`} />
      <CardBody>
        <p className="mb-4 text-sm text-muted">
          Bank loan: not applicable.{' '}
          {pathway === 'PURCHASE'
            ? 'Verify available purchase funds and the operating reserve.'
            : pathway === 'PPA'
              ? 'Verify PPA service, maintenance, asset ownership, end terms and contract.'
              : 'Verify supply and certificate terms and the procurement contract.'}
        </p>
        <Action
          label="Record pathway funding / terms evidence"
          disabled={w.role === 'APPROVER'}
          description="Record the supporting funding or contract document. This does not sign a contract or verify external terms."
          onConfirm={(reason) =>
            w.command('PATHWAY_FUNDING_RECORDED', reason, (o) => ({
              ...o,
              [key]: reason,
            }))
          }
        />
      </CardBody>
    </Card>
  );
}
