import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { num, type Workspace } from './ui';
import { ButtonLink } from '@/components/ui/Button';
import { demandGrowthEventId } from '@/domain/monitoring/diagnosis';
import { adoptionLifecycle } from './adoptionLifecycle';

export function MonitorEvidence({ w }: { w: Workspace }) {
  const installed = adoptionLifecycle(w);
  const assets = w.c.snapshots[0]?.input.assets.filter((asset) => asset.state === 'INSTALLED' && asset.kind === 'PV') ?? [];
  const weather = [...w.c.observations, ...(w.o.importedObservations ?? [])].find((record) => record.baselineKwh > 0 && record.weatherAdjustedKwh != null);
  return <div className="space-y-4">
    <Card className="rounded-xl">
      <CardHeader title="Installed system overview" actions={<Badge tone={installed.operational ? 'success' : 'info'}>{installed.phase}</Badge>} />
      <CardBody>
        <dl className="grid grid-cols-2 gap-5 lg:grid-cols-4">
          {Object.entries({ 'Installed capacity': `${num(installed.capacityKwp)} kWp DC`, 'Solar panels': installed.panelCount == null ? 'Not recorded' : num(installed.panelCount), 'Commissioned': installed.commissioningDate ?? 'Not recorded', 'Annual forecast': `${num(w.c.result?.annualGenerationKwh.value)} kWh` }).map(([label, value]) => <div key={label}><dt className="text-xs text-muted">{label}</dt><dd className="mt-1 text-sm font-semibold">{value}</dd></div>)}
        </dl>
        <p className="mt-4 text-xs text-muted">Annual generation is a forecast. Expansion proposals do not change the installed asset.</p>
      </CardBody>
    </Card>
    <details className="rounded-xl border border-border bg-surface p-4">
      <summary className="cursor-pointer text-sm font-semibold">Equipment and maintenance</summary>
      <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
        <div><dt className="text-xs text-muted">PV module rating</dt><dd className="mt-1">{assets.length ? assets.map((asset) => `${num(asset.quantity)} × ${num(asset.unitRatingW)} W`).join(', ') : 'Not supplied'}</dd></div>
        <div><dt className="text-xs text-muted">AC capacity</dt><dd className="mt-1">{assets.length && assets.every((asset) => asset.acCapacityKw != null) ? `${num(assets.reduce((sum, asset) => sum + asset.acCapacityKw!, 0))} kW` : 'Not supplied'}</dd></div>
        <div><dt className="text-xs text-muted">Equipment models and warranty</dt><dd className="mt-1">Not supplied</dd></div>
        <div><dt className="text-xs text-muted">Alarm and maintenance records</dt><dd className="mt-1">Not supplied</dd></div>
      </dl>
    </details>
    <details className="rounded-xl border border-border bg-surface p-4">
      <summary className="cursor-pointer text-sm font-semibold">Contract details</summary>
      <p className="mt-3 text-sm text-muted">{w.o.contract ? 'Contract evidence recorded. Confirm signed terms in the implementation history.' : 'Signed contract, service terms and maintenance coverage have not been supplied.'}</p>
      <ButtonLink size="sm" style={{ borderRadius: 8 }} className="mt-3" to={`${w.base}/adoption`}>View implementation history</ButtonLink>
    </details>
    <details className="rounded-xl border border-border bg-surface p-4">
      <summary className="cursor-pointer text-sm font-semibold">Performance assumptions</summary>
      <div className="mt-4 grid gap-5 md:grid-cols-2">
        <div><h3 className="text-sm font-semibold">Weather adjustment</h3><p className="mt-2 text-sm text-muted">{weather ? `${weather.periodStart.slice(0, 7)} · original ${num(weather.baselineKwh)} → adjusted ${num(weather.weatherAdjustedKwh)} kWh.` : 'No weather adjustment records supplied.'}</p><p className="mt-2 text-xs text-muted">Weather adjustment does not confirm a fault cause. New observations do not overwrite the approved forecast.</p></div>
        {w.c.expansions.length > 0 && !w.c.supplied && <div><h3 className="text-sm font-semibold">Demand growth</h3><p className="mt-2 text-sm text-muted">{num(w.c.expansions[0]?.annualDemandKwh)} kWh/year · 2028 planning case, +25% demand.</p><p className="mt-2 text-xs text-warning">Expansion budget and maximum demand remain unverified.</p><ButtonLink size="sm" style={{ borderRadius: 8 }} className="mt-3" to={`${w.base}/monitor/review/${demandGrowthEventId}`}>Review demand growth</ButtonLink></div>}
      </div>
    </details>
  </div>;
}
