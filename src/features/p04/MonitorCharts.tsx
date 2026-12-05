import { useState } from 'react';
import { Tabs } from '@/components/ui/Tabs';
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
    <div className="space-y-3">
      <Tabs
        label="Performance chart"
        value={view}
        onChange={setView}
        tabs={[
          { value: 'generation', label: 'Generation' },
          { value: 'residual', label: 'Adjusted deviation' },
        ]}
      />
      <div hidden={view !== 'generation'}>
        <Card>
          <CardHeader
            title="Generation: expectation and evidence"
            subtitle="Original forecast, weather-adjusted model and recorded actuals"
          />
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
                  label: 'Actual · simulated',
                  color: '#0f766e',
                  values: records.map((r) => r.actualKwh),
                },
              ]}
              caption="Source: canonical monitoring records, March–June 2027 simulated future; baseline SNAP-C-001. June has no valid generation reading: N/A, with no interpolation."
            />
          </CardBody>
        </Card>
      </div>
      <div hidden={view !== 'residual'}>
        <Card>
          <CardHeader
            title="Residual after weather adjustment"
            subtitle="A sustained deviation raises a review event, not a confirmed fault"
          />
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
              caption={`(Actual − adjusted) / adjusted × 100. Requires positive denominator, at least ${coverage}% coverage and two consecutive months below ${threshold}%. Coverage: ${records.map((r) => r.coveragePct + '%').join(', ')}. Thresholds are prototype assumptions.`}
            />
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
