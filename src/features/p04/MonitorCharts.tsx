import { useState } from 'react';
import type { Observation } from '@/services/p04/canonical';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Chart } from './Chart';
import { deviation } from '@/domain/monitoring/p04';
export function MonitorCharts({
  records,
  onSelect,
  threshold = -10,
  coverage = 90,
}: {
  records: Observation[];
  onSelect?: (index: number) => void;
  threshold?: number;
  coverage?: number;
}) {
  const [view, setView] = useState<'generation' | 'residual'>('generation');
  const categories = records.map((r) => r.periodStart.slice(0, 7));
  return (
    <Card className="min-w-0 rounded-xl">
      <CardHeader title="Energy Performance" className="flex-wrap items-center" actions={
        <label className="text-xs text-muted">
          <span className="sr-only">Chart view</span>
          <select aria-label="Chart view" className="rounded-lg border border-border bg-surface px-3 py-2 text-xs font-medium text-ink" value={view} onChange={(e) => setView(e.target.value as typeof view)}>
            <option value="generation">Generation</option>
            <option value="residual">Adjusted deviation</option>
          </select>
        </label>
      } />
      <div hidden={view !== 'generation'}>
          <CardBody>
            <Chart
              title="Monthly generation"
              unit="kWh"
              kind="line"
              onSelect={onSelect}
              categories={categories}
              series={[
                {
                  label: 'Original baseline',
                  color: 'var(--color-subtle)',
                  values: records.map((r) => r.baselineKwh),
                  dash: true,
                },
                {
                  label: 'Weather-adjusted',
                  color: 'var(--color-info)',
                  values: records.map((r) => r.weatherAdjustedKwh),
                },
                {
                  label: 'Recorded generation',
                  color: '#0f766e',
                  values: records.map((r) => r.actualKwh),
                },
              ]}
              caption={records.some((r) => r.actualKwh == null) ? 'Missing readings are not interpolated.' : ''}
            />
          </CardBody>
      </div>
      <div hidden={view !== 'residual'}>
          <CardBody>
            <Chart
              title="Weather-adjusted deviation"
              unit="%"
              threshold={threshold}
              categories={categories}
              series={[
                {
                  label: 'Actual minus adjusted / adjusted',
                  color: 'var(--color-warning)',
                  values: records.map((r) =>
                    deviation(r.actualKwh, r.weatherAdjustedKwh),
                  ),
                },
              ]}
              caption={`(Actual − adjusted) / adjusted × 100. Requires positive denominator, at least ${coverage}% coverage and two consecutive months below ${threshold}%. Coverage: ${records.map((r) => r.coveragePct + '%').join(', ')}. Thresholds require professional review.`}
            />
          </CardBody>
      </div>
    </Card>
  );
}
