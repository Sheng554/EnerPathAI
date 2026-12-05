import { useSearchParams } from 'react-router-dom';
import { Tabs } from '@/components/ui/Tabs';
import { Button } from '@/components/ui/Button';
import { Wallet, Landmark, ShieldCheck, Banknote } from 'lucide-react';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { MetricCard } from '@/components/evidence/MetricCard';
import { ButtonLink } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/feedback/States';
import { useP04, Header, rm, ContextLinks } from './ui';
import { FundingVisual } from './FundingVisual';
import { QuoteDraft } from './QuoteDraft';
import { Quotes } from './Quotes';
import { DeclineRecovery } from './DeclineRecovery';
import { LoanApplication } from './LoanApplication';
import { EvidenceChecklist } from './EvidenceChecklist';
import { useJourneys } from '@/services/p04/journeys';

export default function FinancePage({
  showHeader = true,
}: {
  showHeader?: boolean;
}) {
  const w = useP04(),
    f = w.c.finance,
    r = w.c.result;
  const [params, setParams] = useSearchParams();
  const receivedQuotes = useJourneys((s) => s.quotations).filter(
    (q) => q.projectId === w.project.id,
  );
  const rawTab = params.get('tab');
  const tab: 'overview' | 'application' | 'quotations' =
    rawTab === 'application' || rawTab === 'quotations' ? rawTab : 'overview';
  const setTab = (value: 'overview' | 'application' | 'quotations') =>
    setParams((previous) => {
      previous.set('tab', value);
      return previous;
    });
  return (
    <div>
      {showHeader ? (
        <Header
          w={w}
          title="Finance Hub"
          description=""
          actions={
            <ButtonLink to={`${w.base}/studio`}>
              View scenario in Studio
            </ButtonLink>
          }
        />
      ) : (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <span>
            {w.project.id} · {w.snapshotId} · Synthetic evidence {w.c.asOf}
          </span>
          <ButtonLink size="sm" to={`${w.base}/studio`}>
            View scenario in Studio
          </ButtonLink>
        </div>
      )}
      {!f ? (
        <EmptyState
          title="No loan execution pack for this scenario"
          body={
            w.project.mode === 'FUTURE'
              ? 'Future development uses proposed demand; no existing TNB bill is required. A lender-specific document pack has not been supplied.'
              : 'This installed lifecycle has no new loan application. Open the original project for the pre-installation funding pack.'
          }
          action={<ContextLinks w={w} />}
        />
      ) : (
        <div className="space-y-5">
          <Tabs
            label="Finance workspace"
            value={tab}
            onChange={setTab}
            tabs={[
              { value: 'overview', label: 'Overview' },
              {
                value: 'application',
                label: 'Application',
                count: f.documents.length - w.o.documents.length,
              },
              {
                value: 'quotations',
                label: 'Quotations',
                count: w.c.quotes.length + receivedQuotes.length,
              },
            ]}
          />
          <div hidden={tab !== 'overview'} className="space-y-5">
            <div className="p04-metrics grid sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard
                label="Requested financing"
                value={rm(f.requestedRm)}
                icon={<Landmark size={16} />}
                footnote="Indicative · not approved"
              />
              <MetricCard
                label="Equity commitment"
                value={rm(f.equityRm)}
                icon={<Wallet size={16} />}
                footnote="From deployable working capital"
              />
              <MetricCard
                label="Monthly debt service"
                value={rm(f.monthlyPaymentRm)}
                icon={<Banknote size={16} />}
                footnote="Canonical 120-month loan"
              />
              <MetricCard
                label="Cash after equity"
                value={rm(f.liquidityAfterEquityRm)}
                icon={<ShieldCheck size={16} />}
                footnote={`Reserve guardrail ${rm(f.minOperatingReserveRm)}`}
              />
            </div>
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
              <Card>
                <CardHeader
                  title="Your funding structure"
                  subtitle="200 kWp DC · selected loan pathway"
                  actions={<Badge tone="warning">Conditional</Badge>}
                />
                <CardBody>
                  <FundingVisual w={w} />
                  <div className="mt-5 grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
                    <p className="text-sm text-muted">
                      Cash-purchase funding gap
                      <br />
                      <strong className="text-ink">
                        {rm(f.cashPurchaseFundingGapRm)}
                      </strong>
                    </p>
                    <p className="text-sm text-muted">
                      Year 1 net equity cash flow
                      <br />
                      <strong className="text-ink">
                        {rm(r?.annualNetRm.value)}
                      </strong>
                    </p>
                  </div>
                </CardBody>
              </Card>
              <Card>
                <CardHeader
                  title="Funding readiness"
                  subtitle="Evidence completeness, not approval probability"
                />
                <CardBody>
                  <div className="flex items-baseline justify-between">
                    <strong className="text-4xl font-semibold tracking-tight">
                      {w.o.documents.length}
                      <span className="text-lg font-normal text-muted">
                        {' '}
                        / {f.documents.length}
                      </span>
                    </strong>
                    <Badge tone="sim">Demo evidence</Badge>
                  </div>
                  <progress
                    className="my-5 h-2 w-full accent-accent-strong"
                    max={f.documents.length}
                    value={w.o.documents.length}
                  />
                  <p className="text-sm leading-relaxed text-muted">
                    Complete the evidence checklist before a simulated
                    submission. Indicative financing and supplier scope need
                    human review.
                  </p>
                  <div className="mt-5">
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => setTab('application')}
                    >
                      Complete application evidence
                    </Button>
                  </div>
                </CardBody>
              </Card>
            </div>
          </div>
          <div hidden={tab !== 'application'} className="space-y-5">
            <EvidenceChecklist w={w} />
            <LoanApplication w={w} />
          </div>
          <div hidden={tab !== 'quotations'} className="space-y-5">
            <Quotes w={w} />
            <QuoteDraft w={w} />
          </div>
          <DeclineRecovery w={w} />
        </div>
      )}
    </div>
  );
}
