import { useState } from 'react';
import { SegmentedControl } from '@/components/ui/Field';
import { Chart } from './Chart';
import { rm, type Workspace } from './ui';
export function FundingVisual({ w }: { w: Workspace }) {
  const [view, setView] = useState<'funding' | 'monthly'>('funding'),
    f = w.c.finance!;
  const siteDemand = w.c.site.annualDemandKwh.value!,
    selfUse = w.c.result!.selfUseKwh.value!;
  const baseline = (siteDemand * 0.45 + 5000 * 12) / 12,
    avoided = (selfUse * 0.45) / 12,
    om = ((f.equityRm + f.requestedRm) * 0.01) / 12;
  return (
    <div>
      <div className="mb-5">
        <SegmentedControl
          label="Funding visual"
          value={view}
          onChange={setView}
          options={[
            { value: 'funding', label: 'Funding structure' },
            { value: 'monthly', label: 'Monthly cost' },
          ]}
        />
      </div>
      <div hidden={view !== 'funding'}>
        <figure>
          <figcaption className="text-sm font-medium">
            Proposed project CAPEX{' '}
            <span className="ml-2 font-normal text-muted">
              {rm(f.equityRm + f.requestedRm)}
            </span>
          </figcaption>
          <div
            className="mt-6 flex h-12 overflow-hidden rounded-sm"
            role="img"
            aria-label={`Requested funding: ${rm(f.equityRm)} equity and ${rm(f.requestedRm)} loan, not approved`}
          >
            <div
              className="flex items-center justify-center bg-accent text-sm text-accent-ink"
              style={{
                width: `${(f.equityRm / (f.equityRm + f.requestedRm)) * 100}%`,
              }}
            >
              20%
            </div>
            <div className="flex flex-1 items-center justify-center bg-accent-strong text-sm text-white">
              80%
            </div>
          </div>
          <dl className="mt-5 grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-muted">Equity commitment</dt>
              <dd className="mt-1 font-medium">{rm(f.equityRm)}</dd>
            </div>
            <div>
              <dt className="text-muted">Loan requested</dt>
              <dd className="mt-1 font-medium">{rm(f.requestedRm)}</dd>
            </div>
          </dl>
          <p className="mt-5 border-t border-border pt-4 text-xs text-muted">
            FIN-A · {w.c.version} · 05 Dec 2026. RM100,000 operating reserve
            remains outside project funding. Financing is requested, not
            approved.
          </p>
        </figure>
      </div>
      <div hidden={view !== 'monthly'}>
        <Chart
          title="Year 1 monthly average outflow"
          unit="MYR / month"
          categories={['Before solar', 'Solar + loan']}
          series={[
            {
              label: 'Energy bill',
              color: 'var(--color-subtle)',
              values: [baseline, baseline - avoided],
            },
            {
              label: 'Debt service',
              color: 'var(--color-accent-strong)',
              values: [0, f.monthlyPaymentRm],
            },
            { label: 'O&M', color: '#0f766e', values: [0, om] },
          ]}
          caption="Deterministic monthly averages from SNAP-A-001 / ASSUME-01: annual demand and self-use × RM0.45/kWh, RM5,000/month non-avoidable charge, 1% annual CAPEX O&M, canonical debt service. Base export credit and tax benefits are zero; actual bills vary."
        />
      </div>
    </div>
  );
}
