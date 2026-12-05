import { useState } from 'react';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Tabs } from '@/components/ui/Tabs';
import { Badge } from '@/components/ui/Badge';
import { Chart } from './Chart';
import { rm, num, type Workspace } from './ui';
export function ExpansionComparison({ w }: { w: Workspace }) {
  const [metric, setMetric] = useState<'share' | 'cost' | 'benefit'>('share');
  const definitions = {
      share: {
        title: 'On-site renewable contribution',
        unit: '%',
        field: 'renewableSharePct' as const,
      },
      cost: {
        title: 'Additional capital required',
        unit: 'MYR',
        field: 'incrementalCapexRm' as const,
      },
      benefit: {
        title: 'Incremental annual net benefit',
        unit: 'MYR / yr',
        field: 'incrementalAnnualNetRm' as const,
      },
    },
    d = definitions[metric];
  return (
    <Card>
      <CardHeader
        title="Demand growth: compare alternatives"
        subtitle="2028 planning scenario · 1,500,000 kWh/year (+25%)"
        actions={<Badge tone="warning">200 kWp remains installed</Badge>}
      />
      <CardBody>
        <Tabs
          label="Expansion comparison metric"
          value={metric}
          onChange={setMetric}
          tabs={[
            { value: 'share', label: 'Renewable share' },
            { value: 'cost', label: 'Investment' },
            { value: 'benefit', label: 'Annual benefit' },
          ]}
        />
        <div className="mt-4">
          <Chart
            title={d.title}
            unit={d.unit}
            categories={w.c.expansions.map((e) =>
              e.newKwp === 0 ? 'Maintain' : `+${e.newKwp} kWp`,
            )}
            series={[
              {
                label: d.title,
                color: 'var(--color-accent-strong)',
                values: w.c.expansions.map((e) => e[d.field]),
              },
            ]}
            caption="Canonical expansionCases · 2028 demand scenario. Incremental net benefit excludes financing, export credits and tax. Payback is incremental simple payback, not lifecycle NPV."
          />
        </div>
        <details className="mt-4 border-t border-border pt-4">
          <summary className="cursor-pointer text-sm font-medium">
            Detailed comparison and remaining constraints
          </summary>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[550px] text-left text-sm">
              <thead>
                <tr>
                  {[
                    'Option',
                    'Proposed total',
                    'Extra CAPEX',
                    'Extra net / yr',
                    'Payback',
                  ].map((h) => (
                    <th className="p-2" key={h}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {w.c.expansions.map((e) => (
                  <tr key={e.newKwp} className="border-t border-border">
                    <td className="p-2">
                      {e.newKwp ? `+${e.newKwp} kWp` : 'Maintain'}
                    </td>
                    <td className="p-2">{e.nameplateKwp} kWp</td>
                    <td className="p-2">{rm(e.incrementalCapexRm)}</td>
                    <td className="p-2">{rm(e.incrementalAnnualNetRm)}</td>
                    <td className="p-2">
                      {num(e.simpleIncrementalPaybackYears, 2)}
                      {e.simpleIncrementalPaybackYears ? ' years' : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-sm text-muted">
            The 40% target is unmet in all three fixed cases. Expansion budget,
            maximum demand, site/utility constraints and contract terms need
            review. Existing scheme dates do not restart.
          </p>
        </details>
        <p className="mt-4 text-sm text-muted">
          Maintain, repair/inspection, load scheduling and procurement remain
          alternatives. Costs for unsupported alternatives require further
          study.
        </p>
      </CardBody>
    </Card>
  );
}
