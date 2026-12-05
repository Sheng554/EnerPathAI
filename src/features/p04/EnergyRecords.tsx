import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Info } from 'lucide-react';
import type { Observation } from '@/services/p04/canonical';
import { num, date, type Workspace } from './ui';
import { ObservationImport } from './ObservationImport';

export function EnergyRecords({ w, records, onSelect }: { w: Workspace; records: Observation[]; onSelect: (index: number) => void }) {
  const minimum = w.o.alertSettings?.coverage ?? 90;
  const corrections = w.o.audit.filter((entry) => entry.action === 'OBSERVATION_IMPORTED');
  return <div className="space-y-4">
    <Card className="overflow-hidden rounded-xl">
      <CardHeader title="Monthly energy records" actions={<Badge tone="neutral">{records.length} periods</Badge>} />
      <CardBody className="px-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead className="bg-surface-sunken text-xs text-muted"><tr>
              <th className="px-4 py-3">Period</th><th className="px-4 py-3 text-right">Actual (kWh)</th><th className="px-4 py-3 text-right">Original (kWh)</th><th className="px-4 py-3 text-right">Adjusted (kWh)</th><th className="px-4 py-3 text-right">Coverage</th><th className="px-4 py-3">Validation</th><th className="px-4 py-3"><span className="sr-only">Details</span></th>
            </tr></thead>
            <tbody className="divide-y divide-border">{records.map((record, index) => {
              const comparable = record.actualKwh != null && record.weatherAdjustedKwh != null && record.weatherAdjustedKwh > 0 && record.coveragePct >= minimum && record.coveragePct <= 100;
              const corrected = !!w.o.observationCorrections?.[record.periodStart.slice(0, 7)];
              return <tr key={record.id} className="hover:bg-surface-sunken">
                <th scope="row" className="whitespace-nowrap px-4 py-3 font-medium">{record.periodStart.slice(0, 7)}{corrected && <span className="mt-1 block text-[11px] text-info">Corrected</span>}</th>
                <td className="px-4 py-3 text-right tabular-nums">{record.actualKwh == null ? 'Missing' : num(record.actualKwh)}</td><td className="px-4 py-3 text-right tabular-nums">{num(record.baselineKwh)}</td><td className="px-4 py-3 text-right tabular-nums">{num(record.weatherAdjustedKwh)}</td><td className="px-4 py-3 text-right tabular-nums">{record.coveragePct}%</td>
                <td className="px-4 py-3"><Badge tone={comparable ? 'success' : 'warning'}>{comparable ? 'Comparable' : 'Insufficient data'}</Badge></td>
                <td className="px-4 py-3"><Button size="sm" style={{ borderRadius: 8 }} aria-label={`Observation details ${record.periodStart.slice(0, 7)}`} title="Observation details" onClick={() => onSelect(index)}><Info size={15} aria-hidden="true" /></Button></td>
              </tr>;
            })}</tbody>
          </table>
        </div>
      </CardBody>
    </Card>
    <ObservationImport w={w} />
    <details className="rounded-xl border border-border bg-surface p-4">
      <summary className="cursor-pointer text-sm font-semibold">Correction history {corrections.length > 0 && `(${corrections.length})`}</summary>
      {corrections.length ? <ul className="mt-3 divide-y divide-border">{corrections.map((entry, index) => <li key={index} className="py-3 text-sm"><time className="text-xs text-muted">{date(entry.at)} MYT</time><p className="mt-1">{entry.reason}</p></li>)}</ul> : <p className="mt-3 text-sm text-muted">No corrections recorded.</p>}
    </details>
  </div>;
}
