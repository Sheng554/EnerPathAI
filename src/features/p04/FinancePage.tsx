import { useSearchParams } from 'react-router-dom';
import { Tabs } from '@/components/ui/Tabs';
import { Wallet, Landmark, ShieldCheck, Banknote, Boxes, LayoutGrid, ClipboardCheck, ReceiptText, Info } from 'lucide-react';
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
import { FundingReadiness } from './FundingReadiness';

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
            <ButtonLink size="sm" style={{ borderRadius: 8 }} icon={<Boxes size={14} aria-hidden="true" />} to={`${w.base}/studio`}>
              Energy Studio
            </ButtonLink>
          }
        />
      ) : null}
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
            equalWidth
            className="p04-finance-tabs"
            tabs={[
              { value: 'overview', label: <><LayoutGrid size={19} aria-hidden="true" /><span>Overview</span></> },
              {
                value: 'application',
                label: <><ClipboardCheck size={19} aria-hidden="true" /><span>Application</span></>,
                count: f.documents.length - w.o.documents.length,
              },
              {
                value: 'quotations',
                label: <><ReceiptText size={19} aria-hidden="true" /><span>Quotations</span></>,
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
              />
              <MetricCard
                label="Cash after equity"
                value={rm(f.liquidityAfterEquityRm)}
                icon={<ShieldCheck size={16} />}
              />
            </div>
            <div className="grid items-stretch gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
              <Card>
                <CardHeader
                  className="p04-funding-header"
                  title="Your funding structure"
                  subtitle="200 kWp DC · selected loan pathway"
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
            <Quotes w={w} />
            <QuoteDraft w={w} />
          </div>
          <DeclineRecovery w={w} />
          <details className="border-t border-border pt-3 text-xs text-muted">
            <summary className="flex w-fit cursor-pointer items-center gap-2"><Info size={14} />Source & assumptions</summary>
            <p className="mt-2">{w.project.id} · {w.snapshotId} · Synthetic evidence {w.c.asOf}</p>
            <p className="mt-2">Execution records use the displayed saved version. Edited financial models require a saved, evaluated version before adoption approval.</p>
            <p className="mt-2">FIN-A · {w.c.version} · 05 Dec 2026. RM100,000 operating reserve remains outside project funding. Financing is requested, not approved.</p>
            <p className="mt-2">Monthly averages from SNAP-A-001 / ASSUME-01: annual demand and self-use × RM0.45/kWh, RM5,000/month non-avoidable charge, 1% annual CAPEX O&M, canonical debt service. Base export credit and tax benefits are zero; actual bills vary.</p>
            <dl className="mt-3 grid gap-2 sm:grid-cols-2">
              <div><dt className="font-medium text-ink">Requested financing</dt><dd>Indicative · not approved</dd></div>
              <div><dt className="font-medium text-ink">Equity commitment</dt><dd>From deployable working capital</dd></div>
              <div><dt className="font-medium text-ink">Monthly debt service</dt><dd>Canonical 120-month loan</dd></div>
              <div><dt className="font-medium text-ink">Cash after equity</dt><dd>Reserve guardrail {rm(f.minOperatingReserveRm)}</dd></div>
            </dl>
          </details>
        </div>
      )}
    </div>
  );
}
