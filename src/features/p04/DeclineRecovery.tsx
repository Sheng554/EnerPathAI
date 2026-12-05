import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { ButtonLink } from '@/components/ui/Button';
import { Action, rm, type Workspace } from './ui';
import { identityFor, requestEvaluation } from '@/services/p04/integration';
export function DeclineRecovery({ w }: { w: Workspace }) {
  if (w.o.loan !== 'DECLINED_DEMO') return null;
  return (
    <Card>
      <CardHeader
        title="Financing declined — review another route"
        subtitle="The financing blocker remains open. Your saved plan is unchanged."
      />
      <CardBody>
        {!w.c.alternatives.length && <p className="mb-4 text-sm text-muted">Alternative evaluations are not yet available for this saved scenario. Review another pathway in Energy Studio.</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          {w.c.alternatives
            .filter((a) => ['P-PPA', 'P-LOAN-150'].includes(a.scenarioId))
            .map((a) => (
              <div
                className="rounded-md border border-border p-4"
                key={a.scenarioId}
              >
                <h3 className="text-sm font-semibold">
                  {a.scenarioId === 'P-PPA'
                    ? 'Solar PPA'
                    : 'Phased 150 kWp loan'}
                </h3>
                <p className="my-3 text-sm text-muted">
                  Upfront {rm(a.upfrontRm.value)} · Year 1 net{' '}
                  {rm(a.annualNetRm.value)}
                </p>
                <Action
                  label="Create alternative draft"
                  disabled={w.role === 'APPROVER'}
                  description="Create an alternative draft. Funding, permissions and technical evidence require a new evaluation and review."
                  onConfirm={(reason) =>
                    w.command('ALTERNATIVE_DRAFTED', reason, (o) => ({
                      ...requestEvaluation(o, identityFor(w.project.id, w.snapshotId), { kind: 'ALTERNATIVE_PATHWAY', scenarioId: a.scenarioId }, reason),
                      quoteDraft: a.scenarioId,
                      review: 'PENDING',
                    }))
                  }
                />
              </div>
            ))}
        </div>
        {w.o.quoteDraft && (
          <p role="status" className="mt-4 text-sm">
            The alternative draft is awaiting design review and financial evaluation. The saved plan remains unchanged.
          </p>
        )}
        <div className="mt-4">
          <ButtonLink size="sm" to={`${w.base}/adoption`}>
            Resolve adoption blockers
          </ButtonLink>
        </div>
      </CardBody>
    </Card>
  );
}
