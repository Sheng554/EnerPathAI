import { IntegrationRequests } from './IntegrationRequests';
import { useEffect } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Tabs } from '@/components/ui/Tabs';
import { Wallet, Landmark, ShieldCheck, Banknote, Boxes, LayoutGrid, ClipboardCheck, ReceiptText } from 'lucide-react';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { MetricCard } from '@/components/evidence/MetricCard';
import { ButtonLink } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/feedback/States';
import { useP04, Header, rm, num, ContextLinks } from './ui';
import { FundingVisual } from './FundingVisual';
import { Quotes } from './Quotes';
import { DeclineRecovery } from './DeclineRecovery';
import { LoanApplication } from './LoanApplication';
import { EvidenceChecklist } from './EvidenceChecklist';
import { useJourneys } from '@/services/p04/journeys';
import { FundingReadiness } from './FundingReadiness';
import { documentReadiness } from '@/services/p04/commands';
import { SolarSuppliers } from './SolarSuppliers';

export default function FinancePage({
  showHeader = true,
}: {
  showHeader?: boolean;
}) {
  const w = useP04(),
    f = w.c.finance,
    r = w.c.result;
  const [params, setParams] = useSearchParams();
  const { hash } = useLocation();
  const receivedQuotes = useJourneys((s) => s.quotations).filter(
    (q) => q.projectId === w.project.id && q.scenarioVersion === w.snapshotId,
  );
  const rawTab = params.get('tab');
  const tab: 'overview' | 'application' | 'quotations' =
    rawTab === 'application' || rawTab === 'quotations' ? rawTab : 'overview';
  useEffect(() => {
    if (tab !== 'quotations' || !['#solar-suppliers', '#quotation-comparison'].includes(hash)) return;
    const frame = requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView?.({ block: 'start' }));
    return () => cancelAnimationFrame(frame);
  }, [hash, tab]);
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
            <ButtonLink size="sm" style={{ borderRadius: 8 }} icon={<Boxes size={14} aria-hidden="true" />} to={`${w.base}/studio`}>
              Energy Studio
            </ButtonLink>
          }
        />
      ) : null}
      {!f && tab === 'quotations' ? <SolarSuppliers w={w} /> : !f ? (
        <EmptyState
          title={w.c.snapshots[0]?.input.assets.some((asset) => asset.state === 'INSTALLED') ? 'No new financing application' : 'Financing preparation not available'}
          body={
            w.project.mode === 'FUTURE'
              ? 'Future development uses proposed demand; no existing TNB bill is required. A lender-specific document pack has not been supplied.'
              : w.c.snapshots[0]?.input.assets.some((asset) => asset.state === 'INSTALLED')
                ? 'This installed system has no new loan application. Select the original planning project to review its financing.'
                : 'Evaluate and save a loan-funded scenario in Energy Studio, then select it for internal review. Other funding routes can continue with supplier quotations.'
          }
          action={<div className="flex flex-wrap gap-2"><ContextLinks w={w} />{w.project.mode === 'FUTURE' && <ButtonLink to={w.base + '/finance?workspace=workflow&tab=quotations'}>Browse solar suppliers</ButtonLink>}</div>}
        />
      ) : (
        <div className="space-y-5">
              <Tabs
            label="Finance workspace"
            value={tab}
            onChange={setTab}
            equalWidth
            className="p04-finance-tabs"
            tabs={[
              { value: 'overview', label: <><LayoutGrid size={19} aria-hidden="true" /><span>Overview</span></> },
              {
                value: 'application',
                label: <><ClipboardCheck size={19} aria-hidden="true" /><span>Application</span></>,
                count: documentReadiness(w.o, f.documents.map((document) => document.name)).missing.length,
              },
              {
                value: 'quotations',
                label: <><ReceiptText size={19} aria-hidden="true" /><span>Quotations</span></>,
                count: w.c.quotes.length + receivedQuotes.length,
              },
            ]}
          />
          <IntegrationRequests w={w} />
          <div hidden={tab !== 'overview'} className="space-y-5">
            <div className="p04-metrics grid sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard
                label="Requested financing"
                value={rm(f.requestedRm)}
                icon={<Landmark size={16} />}
              />
              <MetricCard
                label="Equity commitment"
                value={rm(f.equityRm)}
                icon={<Wallet size={16} />}
              />
              <MetricCard
                label="Monthly debt service"
                value={rm(f.monthlyPaymentRm)}
                icon={<Banknote size={16} />}
                formula={w.c.loanTerms?.tenureMonths ? `${w.c.loanTerms.tenureMonths}-month loan; indicative debt service` : 'Indicative debt service'}
              />
              <MetricCard
                label="Cash after equity"
                value={rm(f.liquidityAfterEquityRm)}
                icon={<ShieldCheck size={16} />}
                formula={`Minimum operating reserve: ${rm(f.minOperatingReserveRm)}`}
              />
            </div>
            <div className="grid items-stretch gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
              <Card>
                <CardHeader
                  className="p04-funding-header"
                  title="Your funding structure"
                  subtitle={`${num(r?.capacityKwp.value)} kWp DC · selected loan pathway`}
                  actions={<Badge tone="warning">Conditional</Badge>}
                />
                <CardBody>
                  <FundingVisual w={w} />
                  <div className="mt-3 grid gap-3 rounded-lg bg-surface-sunken p-3 sm:grid-cols-2">
                    <p className="text-xs leading-5 text-muted">
                      Cash-purchase funding gap
                      <br />
                      <strong className="text-sm text-ink">
                        {rm(f.cashPurchaseFundingGapRm)}
                      </strong>
                    </p>
                    <p className="text-xs leading-5 text-muted">
                      Year 1 net equity cash flow
                      <br />
                      <strong className="text-sm text-ink">
                        {rm(r?.annualNetRm.value)}
                      </strong>
                    </p>
                  </div>
                </CardBody>
              </Card>
              <FundingReadiness w={w} onOpen={() => setTab('application')} />
            </div>
          </div>
          <div hidden={tab !== 'application'} className="space-y-5">
            <EvidenceChecklist w={w} />
            <LoanApplication w={w} />
          </div>
          <div hidden={tab !== 'quotations'} className="space-y-5">
            <SolarSuppliers key={w.project.id} w={w} />
            <Quotes w={w} />
          </div>
          <DeclineRecovery w={w} />

        </div>
      )}
    </div>
  );
}
