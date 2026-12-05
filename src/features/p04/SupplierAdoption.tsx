import { ArrowRight, CheckCircle2, Circle, ClipboardList } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { useJourneys } from '@/services/p04/journeys';
import { type Workspace } from './ui';
import { quotationComparisonQuery, supplierPlan, supplierQuotationQuery } from './supplierPlan';

export function SupplierAdoption({ w, openRequests }: { w: Workspace; openRequests: () => void }) {
  const plan = supplierPlan(w);
  const shortlisted = useJourneys((s) => s.supplierShortlists[plan.key]?.length ?? 0);
  const requests = useJourneys((s) => s.rfqs);
  const responses = useJourneys((s) => s.quotations);
  if (plan.nonSolar || plan.installed) return null;
  const activeRequests = requests.filter((request) => request.projectId === w.project.id && request.scenarioId === plan.scenario && request.scenarioVersion === plan.version);
  const recipientIds = new Set(activeRequests.map((request) => request.providerId));
  const responseCount = new Set(responses.filter((quote) => activeRequests.some((request) => request.id === quote.rfqId))
    .map((quote) => quote.provider)).size;
  const confirmed = w.o.supplierConfirmation?.snapshotId === plan.version;
  const reviewed = plan.saved && Boolean(confirmed || w.o.quoteDraft || w.o.quoteEvaluations?.some((entry) =>
    responses.some((quote) => quote.id === entry.quoteId && activeRequests.some((request) => request.id === quote.rfqId)),
  ));
  const loan = w.o.adoptionContext?.pathway === 'LOAN' || plan.scenario === 'P-LOAN';
  const steps = [
    { title: 'Shortlist suppliers', detail: shortlisted ? shortlisted + ' selected' : 'Review local project references', done: shortlisted > 0 },
    { title: 'Prepare scoped RFQs', detail: recipientIds.size ? recipientIds.size + ' requested in demo' : 'Confirm recipient and technical scope', done: recipientIds.size > 0 },
    { title: 'Review quotations', detail: confirmed ? 'Supplier confirmed · approved terms unchanged' : reviewed ? 'Quote evaluation draft started' : responseCount ? responseCount + ' received' : 'Awaiting comparable offers', done: reviewed },
    { title: plan.route === 'ppa' ? 'Review PPA terms' : 'Confirm funding route', detail: plan.route === 'ppa' ? 'Review price and contract term' : loan ? 'Prepare bank documents' : 'Confirm funds and purchase terms', done: w.o.milestones.includes('MILE-05') },
  ];
  return (
    <Card data-tour="procurement">
      <CardHeader title={<span className="flex items-center gap-2"><ClipboardList size={17} className="text-accent-strong" aria-hidden="true" />Solar procurement</span>}
        subtitle="Track supplier selection, quotations and funding for this plan."
        actions={<Badge tone={plan.saved ? 'info' : 'neutral'}>{plan.saved ? 'Saved plan' : 'Planning reference'}</Badge>} />
      <CardBody className="space-y-4">
        <ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {steps.map(({ title, detail, done }) => {
            const Icon = done ? CheckCircle2 : Circle;
            return <li key={title} className="flex gap-2 rounded-lg border border-border bg-surface-sunken px-3 py-3">
              <Icon size={17} className={done ? 'shrink-0 text-accent-strong' : 'shrink-0 text-muted'} aria-hidden="true" />
              <div><p className="text-sm font-semibold">{title}</p><p className="mt-1 text-xs text-muted">{detail}</p></div>
            </li>;
          })}
        </ol>
        <div className="flex flex-wrap gap-2">
          <ButtonLink size="sm" variant={shortlisted ? 'secondary' : 'primary'} to={w.base + '/finance' + supplierQuotationQuery}>Browse solar suppliers</ButtonLink>
          {shortlisted > 0 && plan.saved && plan.canEdit && <Button size="sm" variant="primary" onClick={openRequests}>Prepare scoped RFQs</Button>}
          {recipientIds.size > 0 && <ButtonLink size="sm" to={w.base + '/finance' + quotationComparisonQuery} icon={<ArrowRight size={14} aria-hidden="true" />}>Review quotations</ButtonLink>}
          {reviewed && loan && w.c.finance && <ButtonLink size="sm" to={w.base + '/finance?workspace=workflow&tab=application'}>Open financing application</ButtonLink>}
        </div>
      </CardBody>
    </Card>
  );
}
