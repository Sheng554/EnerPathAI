import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Action, AuditTrail, human, rm, type Workspace } from './ui';
import { useShares } from '@/services/p04/shares';
import { nextLoanStates, transitionLoan } from './workflow';
export function LoanApplication({ w }: { w: Workspace }) {
  const f = w.c.finance;
  const offer = useShares(
    (s) => s.responses['DEMO-SHARE-FINANCE-A']?.financeOffer,
  );
  if (!f) return null;
  return (
    <Card>
      <CardHeader
        title="Application journey"
        subtitle={f.lenderDisplay}
        actions={
          <Badge tone={w.o.loan === 'DECLINED_DEMO' ? 'danger' : 'sim'}>
            {human(w.o.loan)}
          </Badge>
        }
      />
      <CardBody>
        <ol className="mb-6 grid gap-3 sm:grid-cols-4">
          {['Evidence', 'Submission', 'Lender review', 'Decision'].map(
            (t, i) => (
              <li className="border-t-2 border-accent-strong pt-3" key={t}>
                <span className="text-xs text-muted">Step {i + 1}</span>
                <p className="mt-1 text-sm font-medium">{t}</p>
              </li>
            ),
          )}
        </ol>
        <p className="mb-4 text-sm text-muted">
          Explicit demo simulation. An accepted offer does not mean funds are
          disbursed.
        </p>
        <div className="flex flex-wrap gap-2">
          {nextLoanStates(w.o).map((next) => (
            <Action
              key={next}
              label={human(next)}
              disabled={w.role === 'APPROVER'}
              description={`${w.project.id} · ${w.snapshotId} · FIN-A. Simulate ${human(w.o.loan)} → ${human(next)}. No application leaves this browser.`}
              onConfirm={(reason) =>
                w.command('FINANCE_STATE_CHANGED', reason, (o) =>
                  transitionLoan(o, next, f.documents.length),
                )
              }
            />
          ))}
        </div>
        {offer && (
          <details className="mt-4">
            <summary className="cursor-pointer text-sm font-medium">
              Finance partner indicative response
            </summary>
            <dl className="mt-3 space-y-2 text-sm">
              <div>Amount: {rm(offer.amountRm)}</div>
              <div>Tenure: {offer.tenureMonths ?? 'N/A'} months</div>
              <div>Annual rate: {offer.annualRatePct ?? 'N/A'}%</div>
              <div>Conditions: {offer.conditions}</div>
            </dl>
            <p className="mt-3 text-xs text-muted">
              Indicative only. Existing evaluated loan economics remain
              unchanged; changed terms need P02 evaluation.
            </p>
          </details>
        )}
        <details className="mt-6 border-t border-border pt-4">
          <summary className="cursor-pointer text-sm font-medium">
            Application activity
          </summary>
          <AuditTrail w={w} />
        </details>
      </CardBody>
    </Card>
  );
}
