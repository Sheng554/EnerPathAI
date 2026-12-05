import { useState } from 'react';
import { Card, CardBody, CardHeader, PageHeader } from '@/components/ui/Card';
import { SegmentedControl } from '@/components/ui/Field';
import { MetricCard } from '@/components/evidence/MetricCard';
import { SimulationBanner } from '@/components/evidence/SimulationBanner';
import { Badge } from '@/components/ui/Badge';
import { getFixture } from '@/fixtures/loader';
import { fmt } from './shared';

interface FutureCase {
  demandKwh: number;
  declaredMdKwAssumed: number;
  capacityKwp: number;
  acCapacityKw: number;
  potentialGenerationKwh: number;
  selfUseKwh: number;
  surplusKwh: number;
  renewableSharePct: number;
  grossAvoidedRm: number;
  capitalRm: number;
  status: string;
}
type Level = 'LOW' | 'BASE' | 'HIGH';
const LEVELS: Level[] = ['LOW', 'BASE', 'HIGH'];

export default function DevelopmentPage() {
  const cases = (getFixture() as unknown as { futureDemandCases: FutureCase[] }).futureDemandCases;
  const [level, setLevel] = useState<Level>('BASE');
  const sel = cases[LEVELS.indexOf(level)];
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <PageHeader eyebrow="Future development" title="Development portfolio" description="Compare low / base / high demand cases for the authorised planned plot using the shared assessment model." />
      <SimulationBanner kind="demo" className="mb-4">
        Synthetic planning case for a fictional plot. Integration with IRDA/IMAC is an interface proposal, not a working partnership.
      </SimulationBanner>

      <Card className="mb-5">
        <CardHeader title="Planned plot — Site B (synthetic)" subtitle="Stage: planned · Industry: precision manufacturing · Commissioning: 2028 (assumed)" actions={<Badge tone="info">{sel.status.replace(/_/g, ' ').toLowerCase()}</Badge>} />
        <CardBody>
          <SegmentedControl label="Demand case" value={level} onChange={setLevel} options={LEVELS.map((l) => ({ value: l, label: l[0] + l.slice(1).toLowerCase() }))} />
        </CardBody>
      </Card>

      <section aria-label="Selected case" className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Annual demand" value={fmt(sel.demandKwh / 1000)} unit="MWh" period={`MD ${sel.declaredMdKwAssumed} kW assumed`} />
        <MetricCard label="Candidate capacity" value={fmt(sel.capacityKwp)} unit="kWp" period={`${sel.acCapacityKw} kW AC`} />
        <MetricCard label="Renewable share" value={sel.renewableSharePct.toFixed(1)} unit="%" period="Self-use / demand" />
        <MetricCard label="Gross avoided cost" value={`RM ${fmt(Math.round(sel.grossAvoidedRm))}`} period="per year, estimated" />
      </section>

      <Card>
        <CardHeader title="Low / base / high comparison" subtitle="Same roof layout; only demand changes." />
        <CardBody className="overflow-x-auto">
          <table className="w-full min-w-[32rem] text-[13px]">
            <thead>
              <tr className="border-b border-border text-left text-muted">
                <th className="py-2 pr-3 font-medium">Case</th>
                <th className="py-2 pr-3 text-right font-medium">Demand (MWh)</th>
                <th className="py-2 pr-3 text-right font-medium">Self-use (MWh)</th>
                <th className="py-2 pr-3 text-right font-medium">Surplus (MWh)</th>
                <th className="py-2 pr-3 text-right font-medium">RE share</th>
                <th className="py-2 text-right font-medium">Avoided (RM/yr)</th>
              </tr>
            </thead>
            <tbody>
              {cases.map((c, i) => (
                <tr key={i} aria-current={LEVELS[i] === level ? 'true' : undefined} className={LEVELS[i] === level ? 'bg-accent-soft' : 'border-b border-border'}>
                  <td className="py-2 pr-3 font-medium">{LEVELS[i]}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{fmt(c.demandKwh / 1000)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{fmt(c.selfUseKwh / 1000)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{fmt(c.surplusKwh / 1000)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{c.renewableSharePct.toFixed(1)}%</td>
                  <td className="py-2 text-right tabular-nums">{fmt(Math.round(c.grossAvoidedRm))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardBody>
      </Card>
    </div>
  );
}
