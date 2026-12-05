import type { ReportDTO } from '@/services/p04/reports';
import { Chart } from './Chart';
export function ReportCharts({ dto }: { dto: ReportDTO }) {
  if (dto.cashflows)
    return (
      <div className="mt-5 border-t border-border pt-4">
        <Chart
          title="Annual equity cash flow"
          unit="MYR"
          categories={dto.cashflows.map((_, i) => `${i}`)}
          series={[
            {
              label: 'Net equity cash flow',
              color: 'var(--color-accent-strong)',
              values: dto.cashflows,
            },
          ]}
          caption={`${dto.sourceId} · Year 0–25; year 13 replacement included. Original snapshot values, not interpolated endpoints.`}
        />
      </div>
    );
  if (dto.observations)
    return (
      <div className="mt-5 border-t border-border pt-4">
        <Chart
          title="Approved vs recorded generation"
          unit="kWh"
          kind="line"
          categories={dto.observations.map((o) => o.period)}
          series={[
            {
              label: 'Original',
              values: dto.observations.map((o) => o.baseline),
              color: 'var(--color-subtle)',
              dash: true,
            },
            {
              label: 'Adjusted',
              values: dto.observations.map((o) => o.adjusted),
              color: 'var(--color-info)',
            },
            {
              label: 'Actual · demo',
              values: dto.observations.map((o) => o.actual),
              color: '#0f766e',
            },
          ]}
          caption={`${dto.sourceId} · Canonical future observations; June is incomplete. Coverage ${dto.observations.map((o) => o.coverage + '%').join(', ')}.`}
        />
      </div>
    );
  return null;
}
