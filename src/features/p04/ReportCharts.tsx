import type { ReportDTO } from '@/services/p04/reports';
import { Chart } from './Chart';
export function ReportCharts({ dto }: { dto: ReportDTO }) {
  if (dto.cashflows)
    return (
      <div className="mt-5 border-t border-border pt-4">
        <Chart
          compact
          title="Annual equity cash flow"
          unit="MYR"
          categories={dto.cashflows.map((_, i) => `${i}`)}
          series={[
            {
              label: 'Net equity cash flow',
              color: '#477d64',
              values: dto.cashflows,
            },
          ]}
          caption="Years 0–25; replacement in year 13 is included."
        />
      </div>
    );
  if (dto.observations)
    return (
      <div className="mt-5 border-t border-border pt-4">
        <Chart
          compact
          title="Expected vs recorded generation"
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
              label: 'Recorded generation',
              values: dto.observations.map((o) => o.actual),
              color: '#0f766e',
            },
          ]}
          caption={`Missing readings remain unknown. Coverage: ${dto.observations.map((o) => o.coverage + '%').join(', ')}.`}
        />
      </div>
    );
  return null;
}
