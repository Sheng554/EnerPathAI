import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Action, AuditTrail, human, rm, type Workspace } from './ui';
import { useShares } from '@/services/p04/shares';
import { nextLoanStates, transitionLoan } from './workflow';
import { Check, Clock3, X } from 'lucide-react';
export function LoanApplication({ w }: { w: Workspace }) {
  const f = w.c.finance;
  const offer = useShares(
    (s) => s.responses['DEMO-SHARE-FINANCE-A']?.financeOffer,
  );
  if (!f) return null;
  const stage = ['MISSING_DOCUMENTS', 'READY_FOR_SUBMISSION'].includes(w.o.loan) ? 0
    : ['SUBMITTED_DEMO', 'WITHDRAWN'].includes(w.o.loan) ? 1
      : ['UNDER_REVIEW_DEMO', 'ADDITIONAL_DOCUMENTS_REQUESTED'].includes(w.o.loan) ? 2 : 3;
  const declined = w.o.loan === 'DECLINED_DEMO';
  const approved = ['APPROVED_DEMO', 'ACCEPTED_DEMO'].includes(w.o.loan);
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
        <ol aria-label="Application status checkpoints" className="mb-6 grid grid-cols-4">
          {['Evidence', 'Submission', 'Lender review', 'Decision'].map(
            (t, i) => (
              <li className="relative min-w-0" key={t} aria-current={i === stage ? 'step' : undefined}>
                {i < 3 && <span aria-hidden="true" className={`absolute left-4 right-0 top-4 h-0.5 ${i < stage ? 'bg-success' : 'bg-border'}`} />}
                <span className={`relative z-10 grid h-8 w-8 place-items-center rounded-full border-4 border-surface ${i < stage || (i === stage && approved) ? 'bg-success text-white' : i === stage ? declined ? 'bg-danger text-white' : 'bg-warning-soft text-warning' : 'bg-surface-sunken text-subtle'}`}>
                  {i < stage || (i === stage && approved) ? <Check size={14} /> : i === stage && declined ? <X size={14} /> : i === stage ? <Clock3 size={14} /> : <span className="text-[11px]">{i + 1}</span>}
                </span>
                <p className="mt-2 pr-2 text-xs font-medium sm:text-sm">{t}</p>
                <span className="mt-1 block pr-2 text-[10px] text-muted">{i < stage ? 'Completed' : i === stage ? human(w.o.loan) : 'Upcoming'}</span>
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
