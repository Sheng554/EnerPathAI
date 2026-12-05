/**
 * Compact summary of the factory selected on the enterprise map, with the
 * factory-bound "Open Studio" action. States are truthful: a factory without
 * a supported model says so instead of borrowing another factory's model.
 */
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Box, Building2, ClipboardCheck, History, LandPlot, ScanEye, X } from 'lucide-react';
import type { SiteDesign } from '@/features/gis/useSiteDesign';
import { MonthlyEnergyChart } from '@/features/gis/MonthlyEnergyChart';
import { SOLAR_LABEL, STATE_LABEL, type Factory } from '@/domain/enterprise/factories';
import { useProjects } from '@/stores/projects';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

const STUDIO_LABEL: Record<Factory['studio'], string> = {
  INTERACTIVE: 'Interactive 3D Studio',
  PREVIEW: '3D preview only (read-only)',
  UNAVAILABLE: 'No building model',
};

export function FactorySummary({ factory, onClose, design, onZoomRoof }: { factory: Factory; onClose: () => void; design?: SiteDesign | null; onZoomRoof?: () => void }) {
  const navigate = useNavigate();
  const setActive = useProjects((s) => s.setActive);
  const Icon = factory.state === 'PLANNED' ? LandPlot : Building2;
  const go = (to: string, projectId: string | null) => {
    if (projectId) setActive(projectId);
    navigate(to);
  };

  return (
    <section aria-label="Selected factory" className="flex max-h-full flex-col overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface shadow-pop">
      <header className="flex items-start gap-2.5 border-b border-border px-4 py-3">
        <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent-strong">
          <Icon size={16} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-medium uppercase tracking-wide text-subtle">{factory.code}</div>
          <h2 className="text-sm font-semibold leading-snug text-ink">{factory.name}</h2>
        </div>
        <button type="button" aria-label="Close factory summary" onClick={onClose} className="rounded-md p-1 text-subtle hover:bg-surface-sunken hover:text-ink">
          <X size={16} />
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3 text-[13px]">
        <div className="flex flex-wrap gap-1.5">
          <Badge tone={factory.state === 'PLANNED' ? 'info' : 'accent'}>{STATE_LABEL[factory.state]}</Badge>
          <Badge>{SOLAR_LABEL[factory.solar]}</Badge>
          <Badge tone="sim">{factory.provenance === 'USER_DRAFT' ? 'Your draft' : factory.provenance === 'SYNTHETIC_DEMO' ? 'Demo record' : 'Demo data'}</Badge>
        </div>
        <dl className="mt-3 divide-y divide-border">
          <Item k="Lifecycle" v={factory.lifecycle} />
          <Item k="Studio" v={STUDIO_LABEL[factory.studio]} />
          <Item k="Location" v={factory.locationLabel} />
          {factory.projectId && <Item k="Record" v={`${factory.projectId}${factory.historyProjectIds.length ? ` · history ${factory.historyProjectIds.join(', ')}` : ''}`} />}
        </dl>
        <p className="mt-2 text-[11.5px] leading-snug text-subtle">{factory.provenanceNote}</p>
        {factory.studio !== 'INTERACTIVE' && <p className="mt-2 rounded-lg bg-surface-sunken px-2.5 py-2 text-[12px] text-muted">{factory.studioNote}</p>}

        {design && <SiteDesignSection design={design} onZoomRoof={onZoomRoof} />}

        <div className="mt-4 flex flex-col gap-2">
          <Button
            variant={factory.studio === 'INTERACTIVE' ? 'primary' : 'secondary'}
            icon={<Box size={15} />}
            onClick={() => go(`/app/factories/${factory.id}/studio`, factory.projectId)}
          >
            Open Studio{factory.studio === 'INTERACTIVE' ? '' : factory.studio === 'PREVIEW' ? ' (preview)' : ' (unavailable)'}
          </Button>
          {factory.projectId && (
            <Button variant="ghost" icon={<ClipboardCheck size={15} />} onClick={() => go(`/app/projects/${factory.projectId}/assessment`, factory.projectId)}>
              Assessment
            </Button>
          )}
          {factory.historyProjectIds.map((h) => (
            <Button key={h} variant="ghost" icon={<History size={15} />} onClick={() => go(`/app/projects/${h}/monitor`, h)}>
              Monitoring history (simulated)
              <ArrowRight size={14} />
            </Button>
          ))}
        </div>
      </div>
    </section>
  );
}

function Item({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3 py-1.5">
      <dt className="shrink-0 text-muted">{k}</dt>
      <dd className="text-right font-medium text-ink">{v}</dd>
    </div>
  );
}

function SiteDesignSection({ design, onZoomRoof }: { design: SiteDesign; onZoomRoof?: () => void }) {
  const k = design.kpis;
  return (
    <section aria-label="Site design" className="mt-3 rounded-lg border border-border p-2.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[12px] font-semibold uppercase tracking-wide text-subtle">Site design</h3>
        {onZoomRoof && (
          <button type="button" onClick={onZoomRoof} className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11.5px] font-medium text-accent-strong hover:bg-accent-soft">
            <ScanEye size={13} /> Zoom to roof
          </button>
        )}
      </div>
      {k ? (
        <>
          <dl className="mt-1.5 grid grid-cols-2 gap-1.5">
            <Stat k="Size" v={`${k.kwp.toLocaleString(undefined, { maximumFractionDigits: 1 })} kWp`} sub={`${k.panels} panels`} />
            <Stat k="Production" v={`${Math.round(k.annualKwh / 1000).toLocaleString()} MWh/yr`} sub="Assumed yield" />
            <Stat k="Demand offset" v={`${(k.offset * 100).toFixed(1)}%`} sub="of synthetic demand" />
            <Stat k="Solar access" v={design.access == null ? '—' : `${(design.access * 100).toFixed(1)}%`} sub="Modelled, geometric" />
          </dl>
          {design.panelSource && <p className="mt-1.5 text-[11px] text-subtle">Panels: {design.panelSource}</p>}
          {k.panels > 0 ? <MonthlyEnergyChart data={k.monthly} /> : <p className="mt-2 text-[12px] text-muted">No panels in this design yet.</p>}
          <p className="mt-2 text-[11px] leading-snug text-subtle">
            {design.geo?.resource.label} Solar access is a geometric sun-path model (parapet, rooftop plant{design.model?.neighbour ? ', proposed neighbour block' : ''}); no weather, diffuse light or LIDAR.
          </p>
        </>
      ) : (
        <p className="mt-1.5 text-[12px] text-muted">3D model only. This factory has no engineering roof geometry, so no panel layout, production or solar access is computed.</p>
      )}
    </section>
  );
}

function Stat({ k, v, sub }: { k: string; v: string; sub: string }) {
  return (
    <div className="rounded-md bg-surface-sunken px-2 py-1.5">
      <dt className="text-[10.5px] text-subtle">{k}</dt>
      <dd className="text-[13.5px] font-semibold tabular-nums text-ink">{v}</dd>
      <dd className="text-[10px] text-subtle">{sub}</dd>
    </div>
  );
}
