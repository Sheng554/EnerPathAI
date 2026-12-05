import { Chart } from './Chart';
import { rm, num, type Workspace } from './ui';
export function FundingVisual({ w }: { w: Workspace }) {
  const f = w.c.finance!;
  if (f.requestedRm == null || f.equityRm == null) return <div className="rounded-lg border border-border bg-surface-sunken p-4"><h3 className="text-sm font-semibold">Funding details pending</h3><p className="mt-1 text-sm text-muted">Prepare application documents below. Open Energy Studio to evaluate and save the full financing inputs before submission.</p></div>;
  const siteDemand = w.c.site.annualDemandKwh.value!,
    selfUse = w.c.result!.selfUseKwh.value!;
  const baseline = (siteDemand * 0.45 + 5000 * 12) / 12,
    avoided = (selfUse * 0.45) / 12,
    om = ((f.equityRm + f.requestedRm) * 0.01) / 12;
  const costs = w.c.supplied ? w.c.monthlyCosts : { beforeSolarRm: baseline, afterSolarRm: baseline - avoided, monthlyDebtRm: f.monthlyPaymentRm, monthlyOmRm: om, assumptions: ['Year 1 averages: RM0.45/kWh, RM5,000/month fixed charges and annual O&M at 1% of CAPEX. Export credit and tax benefits excluded.'] };
  return (
    <div>
      <div>
        <figure className="rounded-lg border border-border bg-surface p-3">
          <figcaption className="flex flex-wrap items-center justify-between gap-2 text-[13px] font-semibold">
            Project CAPEX{' '}
            <span className="text-xl font-semibold tracking-tight text-[#344d78]">
              {rm(f.equityRm + f.requestedRm)}
            </span>
          </figcaption>
          <div
            className="mt-3 flex h-8 overflow-hidden rounded-lg"
            role="img"
            aria-label={`Requested funding: ${rm(f.equityRm)} equity and ${rm(f.requestedRm)} loan, not approved`}
          >
            <div
              className="flex items-center justify-center text-xs font-semibold text-[#142e50]"
              style={{
                width: `${(f.equityRm / (f.equityRm + f.requestedRm)) * 100}%`,
                background: '#8199bd',
              }}
            >
              {num(f.equityRm / (f.equityRm + f.requestedRm) * 100)}%
            </div>
            <div className="flex flex-1 items-center justify-center bg-[#344d78] text-xs font-medium text-white">
              {num(f.requestedRm / (f.equityRm + f.requestedRm) * 100)}%
            </div>
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-4 text-[13px]">
            <div>
              <dt className="flex items-center gap-2 text-muted"><span className="h-2 w-2 rounded-sm bg-[#8199bd]" />Equity commitment</dt>
              <dd className="mt-1 font-medium">{rm(f.equityRm)}</dd>
            </div>
            <div>
              <dt className="flex items-center gap-2 text-muted"><span className="h-2 w-2 rounded-sm bg-[#344d78]" />Loan requested</dt>
              <dd className="mt-1 font-medium">{rm(f.requestedRm)}</dd>
            </div>
          </dl>
        </figure>
      </div>
      <div className="p04-monthly-chart mt-4 rounded-lg border border-border bg-[#fafbfd] p-3">
        {costs ? <Chart
          title="Monthly cost"
          unit="MYR / month"
          compact
          categories={['Before solar', 'Solar + loan']}
          series={[
            {
              label: 'Energy bill',
              color: '#728db5',
              values: [costs.beforeSolarRm, costs.afterSolarRm],
            },
            {
              label: 'Debt service',
              color: '#dca763',
              values: [0, costs.monthlyDebtRm],
            },
            { label: 'O&M', color: '#aa8eaf', values: [0, costs.monthlyOmRm] },
          ]}
          caption={costs.assumptions.join(' ')}
        /> : <p className="text-sm text-muted">Monthly cost comparison requires evaluated cost records.</p>}
      </div>
    </div>
  );
}
