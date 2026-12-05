import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Action, AuditTrail, human, rm, type Workspace } from './ui';
import { resolveGrant, useShares } from '@/services/p04/shares';
import { nextLoanStates, transitionLoan } from './workflow';
import { Check, ClipboardCheck, Send, ScanSearch, Flag, LockKeyhole, Info, ArrowUpRight } from 'lucide-react';
import { Button, ButtonLink } from '@/components/ui/Button';
import { documentReadiness } from '@/services/p04/commands';
export function LoanApplication({ w }: { w: Workspace }) {
  const f = w.c.finance;
  const offer = useShares(
    (s) => Object.entries(s.responses).find(([id, response]) => response.role === 'FINANCE' && response.version === w.snapshotId && resolveGrant(id)?.projectId === w.project.id)?.[1].financeOffer,
  );
  if (!f) return null;
  const stage = ['MISSING_DOCUMENTS', 'ADDITIONAL_DOCUMENTS_REQUESTED'].includes(w.o.loan) ? 0
    : ['READY_FOR_SUBMISSION', 'WITHDRAWN'].includes(w.o.loan) ? 1
      : ['SUBMITTED_DEMO', 'UNDER_REVIEW_DEMO'].includes(w.o.loan) ? 2 : 3;
  const declined = w.o.loan === 'DECLINED_DEMO';
  const approved = ['APPROVED_DEMO', 'ACCEPTED_DEMO'].includes(w.o.loan);
  const readiness = documentReadiness(w.o, f.documents.map((d) => d.name));
  const missing = readiness.missing.length;
  const financingEvaluated = f.requestedRm != null && f.requestedRm > 0 && f.equityRm != null && f.monthlyPaymentRm != null;
  const documentStage = ['MISSING_DOCUMENTS', 'ADDITIONAL_DOCUMENTS_REQUESTED'].includes(w.o.loan);
  const withdrawn = w.o.loan === 'WITHDRAWN';
  const messages: Record<typeof w.o.loan, string> = {
    MISSING_DOCUMENTS: missing ? 'Complete the remaining required documents before submission.' : 'All required documents are prepared. Mark the application ready for submission.',
    READY_FOR_SUBMISSION: 'Review the prepared documents, then record the application submission.',
    SUBMITTED_DEMO: 'Submission recorded. Continue to lender review when the review starts.',
    UNDER_REVIEW_DEMO: 'Review lender feedback and record the next response.',
    ADDITIONAL_DOCUMENTS_REQUESTED: 'Add the documents requested by the lender before resubmitting.',
    INDICATIVE_OFFER_DEMO: 'Review the indicative terms and conditions before recording a decision.',
    APPROVED_DEMO: 'Approval recorded in simulation. Review the terms before accepting the offer.',
    ACCEPTED_DEMO: 'Offer accepted in simulation. Disbursement must be confirmed separately.',
    DECLINED_DEMO: 'Review alternative funding routes and address the financing blocker.',
    WITHDRAWN: 'This application has been withdrawn. The saved plan remains available.',
  };
  const continueChecklist = () => {
    const checklist = document.getElementById('evidence-checklist');
    checklist?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    checklist?.querySelector<HTMLButtonElement>('button[aria-label="Add supporting document"]:not(:disabled)')?.focus({ preventScroll: true });
  };
  const icons = [ClipboardCheck, Send, ScanSearch, Flag];
  return (
    <Card style={{ borderRadius: 12 }}>
      <CardHeader
        title="Application journey"
        className="p04-journey-header flex-wrap items-center"
        actions={
          <Badge className="rounded-full" tone={declined ? 'danger' : approved ? 'success' : 'neutral'}>
            {human(w.o.loan)}
          </Badge>
        }
      />
      <CardBody>
        {!w.preferred && <p className="mb-4 text-sm text-warning">Select this saved scenario as preferred before submitting an application.</p>}
        {!financingEvaluated && <p className="mb-4 text-sm text-warning">Documents can be prepared now. Save an evaluation with complete financing amounts in Energy Studio before submission.</p>}
        {w.o.financeTermsRequireEvaluation && <p className="mb-4 text-sm text-warning">Changed offer terms require a new financial evaluation before acceptance.</p>}
        <ol aria-label="Application status checkpoints" className="mb-5 grid grid-cols-4 rounded-xl bg-surface-sunken px-2 py-5 sm:px-4">
          {['Evidence', 'Submission', 'Lender review', 'Decision'].map(
            (t, i) => {
              const completed = !withdrawn && (i < stage || (i === stage && approved));
              const current = i === stage;
              const locked = i > stage && (missing > 0 || withdrawn || declined);
              const Icon = completed ? Check : locked ? LockKeyhole : icons[i];
              const state = completed ? 'Completed' : current ? withdrawn ? 'Withdrawn' : declined ? 'Declined' : w.o.loan === 'SUBMITTED_DEMO' ? 'Awaiting review' : 'In progress' : locked ? 'Locked' : 'Upcoming';
              return <li className="relative min-w-0 text-center" key={t} aria-current={current ? 'step' : undefined}>
                {i < 3 && <span aria-hidden="true" className={`absolute -right-1/2 left-1/2 top-5 h-0.5 ${completed ? 'bg-success/40' : 'bg-border'}`} />}
                <span className={`relative z-10 mx-auto grid h-10 w-10 place-items-center rounded-full border-4 border-surface-sunken ${completed ? 'bg-success-soft text-success' : current ? declined ? 'bg-danger-soft text-danger' : 'bg-accent-strong text-white' : 'bg-surface text-subtle'}`}>
                  <Icon size={17} aria-hidden="true" />
                </span>
                <p className={`mt-2 min-h-8 px-1 text-xs sm:min-h-0 sm:text-sm ${current ? 'font-semibold text-ink' : 'font-medium text-muted'}`}>{t}{i === 3 && <span tabIndex={0} aria-label="An accepted offer does not confirm disbursement." title="An accepted offer does not confirm disbursement." className="ml-1 inline-flex align-middle text-subtle"><Info size={11} /></span>}</p>
                <span className="mt-1 block px-1 text-[10px] leading-4 text-muted">{state}</span>
              </li>;
            },
          )}
        </ol>
        <section aria-label="Current action" className="rounded-xl border border-border bg-surface px-4 py-4">
          <h3 className="text-sm font-semibold">Current action</h3>
          <p className="mb-3 mt-1 text-[13px] leading-5 text-muted">{messages[w.o.loan]}</p>
          <div className="flex flex-wrap gap-2">
          {documentStage && missing > 0 && <Button size="sm" variant="primary" icon={<ArrowUpRight size={15} />} style={{ borderRadius: 8 }} onClick={continueChecklist}>Continue checklist</Button>}
          {nextLoanStates(w.o).map((next, index) => (
            <Action
              key={next}
              label={human(next)}
              variant={index === 0 && !(documentStage && missing > 0) ? 'primary' : 'secondary'}
              disabled={w.role === 'APPROVER' || !w.preferred || (['READY_FOR_SUBMISSION', 'SUBMITTED_DEMO'].includes(next) && (!readiness.ready || !financingEvaluated)) || (['APPROVED_DEMO', 'ACCEPTED_DEMO'].includes(next) && !!w.o.financeTermsRequireEvaluation)}
              description={`Record ${human(next)} for this application. This is a simulated status change; no application is sent to a lender.`}
              onConfirm={(reason) =>
                w.command('FINANCE_STATE_CHANGED', reason, (o) =>
                  transitionLoan(o, next, f.documents.map((d) => d.name)),
                )
              }
            />
          ))}
          {!nextLoanStates(w.o).length && <ButtonLink size="sm" to={w.base + '/adoption'} style={{ borderRadius: 8 }}>Review adoption plan</ButtonLink>}
          </div>
        </section>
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
              unchanged; changed terms require a new financial evaluation.
            </p>
          </details>
        )}
        <details className="mt-4 rounded-lg border border-border bg-surface-sunken px-4 py-3">
          <summary className="cursor-pointer text-[13px] font-medium">
            Application activity
          </summary>
          <AuditTrail w={w} />
        </details>
      </CardBody>
    </Card>
  );
}
