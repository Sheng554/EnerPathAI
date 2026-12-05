import { useState } from 'react';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Drawer } from './Drawer';
import { Badge } from '@/components/ui/Badge';
import type { Quote } from '@/services/p04/canonical';
import { rm, type Workspace } from './ui';
import { Chart } from './Chart';
export function Quotes({ w }: { w: Workspace }) {
  const [selected, setSelected] = useState<Quote | null>(null);
  return (
    <Card>
      <CardHeader
        title="Supplier quotations"
        subtitle="Compare the same 200 kWp scope, including maintenance"
      />
      <CardBody>
        <Chart
          title="10-year nominal CAPEX + O&M"
          unit="MYR"
          categories={w.c.quotes.map((q) => q.id)}
          series={[
            {
              label: 'Comparable cost',
              color: 'var(--color-accent-strong)',
              values: w.c.quotes.map((q) => q.tenYearNominalCapexPlusOmRm),
            },
          ]}
          caption="Canonical QUOTE-A/B/C · 05 Dec 2026. Quote B is excluded from cost ranking because O&M is missing. Costs are nominal, not discounted."
        />
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead className="bg-surface-sunken text-muted">
              <tr>
                {[
                  'Provider',
                  'CAPEX',
                  'Annual O&M',
                  'Included O&M',
                  'Warranty',
                  'Review',
                ].map((h) => (
                  <th className="p-3 font-medium" key={h}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {w.c.quotes.map((q) => (
                <tr className="border-t border-border" key={q.id}>
                  <td className="p-3">
                    {q.provider}
                    <p className="mt-1 text-xs text-muted">
                      {q.capacityKwp} kWp DC · {q.id}
                    </p>
                  </td>
                  <td className="p-3">{rm(q.capexRm)}</td>
                  <td className="p-3">{rm(q.annualOmAfterIncludedRm)}</td>
                  <td className="p-3">{q.includedOmYears} years</td>
                  <td className="p-3">{q.workmanshipYears} years</td>
                  <td className="p-3">
                    <Button size="sm" onClick={() => setSelected(q)}>
                      Details
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Drawer
          open={!!selected}
          onClose={() => setSelected(null)}
          title={selected?.provider ?? 'Quotation'}
        >
          <Badge tone="warning">{selected?.status}</Badge>
          <dl className="mt-4 space-y-3 text-sm">
            {[
              'Tax treatment',
              'Equipment model',
              'Exclusions',
              'Delivery schedule',
              'Payment schedule',
              'Expiry date',
              'Yield guarantee',
            ].map((field) => (
              <div
                key={field}
                className="flex justify-between gap-4 border-b border-border pb-2"
              >
                <dt>{field}</dt>
                <dd className="text-muted">Not supplied</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-sm text-muted">
            Missing scope requires provider confirmation before commitment.
          </p>
        </Drawer>
      </CardBody>
    </Card>
  );
}
