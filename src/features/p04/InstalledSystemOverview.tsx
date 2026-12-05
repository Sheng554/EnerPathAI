import { Activity, CalendarDays, PanelsTopLeft, CheckCircle2 } from 'lucide-react';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { ButtonLink } from '@/components/ui/Button';
import { adoptionLifecycle, adoptionMilestone } from './adoptionLifecycle';
import { num, type Workspace } from './ui';

export function InstalledSystemOverview({ w }: { w: Workspace }) {
  const lifecycle = adoptionLifecycle(w);
  const recorded = w.c.roadmap.filter((milestone) => adoptionMilestone(w, milestone.id).recorded).length;
  const fields = [
    { label: 'Installed capacity', value: `${num(lifecycle.capacityKwp)} kWp DC`, Icon: Activity },
    { label: 'Solar panels', value: lifecycle.panelCount == null ? 'Not recorded' : num(lifecycle.panelCount), Icon: PanelsTopLeft },
    { label: 'Commissioning date', value: lifecycle.commissioningDate ?? 'Pending', Icon: CalendarDays },
    { label: 'Implementation progress', value: `${recorded} / ${w.c.roadmap.length} stages evidenced`, Icon: CheckCircle2 },
  ];
  return <Card role="region" aria-label="Installed system overview" style={{ borderRadius: 12 }}>
    <CardHeader title="Installed system" />
    <CardBody>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-5">
        {fields.map(({ label, value, Icon }) => <div key={label}><dt className="flex items-center gap-1.5 text-xs text-muted"><Icon size={13} aria-hidden="true" />{label}</dt><dd className="mt-1 text-sm font-semibold tabular-nums">{value}</dd></div>)}
      </dl>
      <div className="mt-4 border-t border-border pt-3 text-xs text-muted"><p>{lifecycle.installationStatus}</p><p className="mt-1">{lifecycle.commissioningStatus}</p>{lifecycle.canonicalInstalled && recorded < w.c.roadmap.length && <p className="mt-2">Earlier approval and implementation records are incomplete.</p>}</div>
      <div className="mt-4 flex flex-wrap gap-2">
        <ButtonLink size="sm" style={{ borderRadius: 8 }} to={`${w.base}/monitor${w.o.demoFastTrack ? '?snapshot=' + encodeURIComponent(w.snapshotId) : ''}`}>Energy Monitor</ButtonLink>
        <ButtonLink size="sm" style={{ borderRadius: 8 }} to={`${w.base}/reports?template=MONITOR&snapshot=${w.snapshotId}`}>Outcome report</ButtonLink>
      </div>
    </CardBody>
  </Card>;
}
