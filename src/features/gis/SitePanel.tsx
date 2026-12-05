/**
 * Right-hand contextual detail panel (FR-005/006): building info, assessment
 * status, canonical/truthful energy data, available recommendations, verified
 * district & OSM industrial park attribution, and direct module actions.
 */
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Box,
  Building2,
  CircleAlert,
  ClipboardCheck,
  Compass,
  Gauge,
  LandPlot,
  LocateFixed,
  MapPin,
  ScrollText,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { GOLDEN_INPUT_HASH, type MapFeature } from '@/services/contracts/ServiceAdapter';
import type { DrawnSite, OsmBuildingSelection } from '@/stores/gis';
import { JOHOR_INDUSTRIAL_PARKS, type JohorIndustrialParkFeature, type JohorRegionFeature } from './johorData';
import { useAsync } from '@/hooks/useAsync';
import { services } from '@/services';
import { useAssessment } from '@/stores/assessment';
import { useSession } from '@/stores/session';
import { useProjects } from '@/stores/projects';
import { useProjectList } from '@/features/projects/useProjectList';
import { isEdited } from '@/features/assessment/EvidenceReviewPage';
import { useFormat, useT } from '@/i18n';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EvidenceBadge } from '@/components/evidence/EvidenceBadge';
import { datumInfo, simulatedGeometryInfo } from '@/components/evidence/evidenceInfo';
import { ErrorState, LoadingBlock } from '@/components/feedback/States';

function Row({ label, value, badge }: { label: string; value: string; badge?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5 text-[13px]">
      <span className="text-muted">{label}</span>
      <span className="flex items-center gap-1.5 text-right font-medium text-ink">
        {value}
        {badge}
      </span>
    </div>
  );
}

export function SitePanel({
  feature,
  drawn,
  osmBuilding,
  region,
  onClose,
  onOpenBuilding,
  onCreateFromDrawn,
  onCreateFromOsm,
  onRemoveDrawn,
  onZoomToRegion,
  onExploreParkBuildings,
  onSelectRegion,
}: {
  feature: MapFeature | null;
  drawn: DrawnSite | null;
  osmBuilding: OsmBuildingSelection | null;
  region: JohorRegionFeature | null;
  onClose: () => void;
  onOpenBuilding: (siteId: string) => void;
  onCreateFromDrawn: (d: DrawnSite) => void;
  onCreateFromOsm: (b: OsmBuildingSelection) => void;
  onRemoveDrawn: (id: string) => void;
  onZoomToRegion?: (r: JohorRegionFeature) => void;
  onExploreParkBuildings?: (p: JohorIndustrialParkFeature) => void;
  onSelectRegion?: (r: JohorRegionFeature) => void;
}) {
  const t = useT();
  const f = useFormat();
  const navigate = useNavigate();
  const role = useSession((s) => s.role);
  const setActive = useProjects((s) => s.setActive);
  const { projects } = useProjectList();

  const projectId = feature?.projectId ?? null;
  const project = projectId ? projects.find((p) => p.id === projectId) ?? null : null;
  const draft = useAssessment((s) => (projectId ? s.drafts[projectId] : undefined));
  const edited = draft ? isEdited(draft) : false;

  const isCanonicalSite = Boolean(feature?.siteId && !project?.isUserCreated);
  const siteId = isCanonicalSite ? feature!.siteId! : null;
  const site = useAsync((_s) => services.getSite(siteId!, { role }), [siteId, role], !!siteId);

  const canEvalFixture = Boolean(projectId && project && !project.isUserCreated && project.selectedScenarioId && !edited);
  const evalRes = useAsync(
    (signal) =>
      services.evaluateScenario(
        { projectId: projectId!, scenarioId: project!.selectedScenarioId, revision: 1, inputHash: GOLDEN_INPUT_HASH },
        signal,
      ),
    [projectId, project?.selectedScenarioId, edited],
    canEvalFixture,
  );
  const pathways = useAsync((_s) => services.getPathways(projectId!), [projectId], Boolean(projectId && !project?.isUserCreated));

  if (region?.kind === 'district') {
    const parks = JOHOR_INDUSTRIAL_PARKS.filter((p) => p.district === region.name);
    const areaKm2 = Math.round(region.areaM2 / 1_000_000);
    return (
      <PanelShell title={`${region.name} District`} eyebrow="Johor administrative boundary" icon={<Compass size={16} />} onClose={onClose}>
        <div className="mb-3 flex flex-wrap gap-1.5">
          <Badge tone="success">Verified · DOSM</Badge>
          {region.name === 'Kulai' && <Badge tone="accent">Pilot corridor</Badge>}
        </div>

        <Row label="DOSM code" value={region.code} />
        <Row
          label="Approx. area"
          value={`${f.number(areaKm2)} km²`}
          badge={
            <EvidenceBadge
              compact
              evidence={{
                quality: 'VERIFIED',
                origin: 'PUBLIC_SOURCE',
                sourceLabel: region.sourceName,
                sourceUrl: region.sourceUrl,
                date: region.updatedAt,
                limitations: ['Planar projection estimate from official DOSM polygon geometry.'],
              }}
            />
          }
        />
        <Row label="Energy suitability" value="Not assessed at district scale" />

        {region.jsSezNote && (
          <div className="mt-3 rounded-xl border border-[#f6dd98] bg-warning-soft p-3 text-xs text-ink">
            <div className="font-semibold text-warning">JS-SEZ boundary limitation</div>
            <p className="mt-1 leading-relaxed">{region.jsSezNote}</p>
          </div>
        )}

        {parks.length > 0 && (
          <div className="mt-3 border-t border-border pt-3">
            <div className="mb-1.5 text-xs font-semibold text-ink">Mapped OSM industrial parks ({parks.length})</div>
            <ul className="space-y-1">
              {parks.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => onSelectRegion?.(p)}
                    className="flex w-full items-center justify-between rounded-lg bg-surface-sunken px-2.5 py-1.5 text-left text-xs text-ink hover:bg-accent-soft"
                  >
                    <span className="truncate font-medium">{p.name}</span>
                    {p.pilot && <span className="ml-2 shrink-0 text-[10px] font-semibold text-accent-strong">Pilot</span>}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-3 rounded-xl border border-border bg-surface-sunken p-3 text-xs">
          <div className="font-semibold text-ink">Source attribution</div>
          <p className="mt-1 text-muted">
            <a href={region.sourceUrl} target="_blank" rel="noreferrer noopener" className="text-accent-strong underline">
              {region.sourceName}
            </a>{' '}
            (CC BY 4.0 · updated {region.updatedAt}).
          </p>
        </div>

        <div className="mt-4 flex flex-col gap-2">
          <Button variant="primary" icon={<LocateFixed size={15} />} onClick={() => onZoomToRegion?.(region)}>
            Zoom to district boundary
          </Button>
        </div>
      </PanelShell>
    );
  }

  if (region?.kind === 'park') {
    const areaHa = region.areaM2 / 10_000;
    return (
      <PanelShell title={region.name} eyebrow="Industrial park polygon" icon={<LandPlot size={16} />} onClose={onClose}>
        <div className="mb-3 flex flex-wrap gap-1.5">
          <Badge tone="info">OpenStreetMap · landuse=industrial</Badge>
          {region.pilot && <Badge tone="accent">Pilot area</Badge>}
          <Badge tone="neutral">Not assessed</Badge>
        </div>

        <Row label="District" value={region.district} />
        <Row
          label="Approx. zone area"
          value={`~${f.number(areaHa, 1)} ha (${f.number(region.areaM2)} m²)`}
          badge={
            <EvidenceBadge
              compact
              evidence={{
                quality: 'ESTIMATED',
                origin: 'PUBLIC_SOURCE',
                sourceLabel: `${region.sourceName} (${region.osmRef})`,
                sourceUrl: region.sourceUrl,
                date: region.updatedAt,
                limitations: ['Community-mapped OSM industrial landuse polygon; not an official gazetted title or JS-SEZ boundary.'],
              }}
            />
          }
        />
        <Row label="Energy results" value="Not assessed" />

        <div className="mt-3 rounded-xl border border-border bg-surface-sunken p-3 text-xs">
          <div className="font-semibold text-ink">Source attribution</div>
          <p className="mt-1 text-muted">
            Boundary ©{' '}
            <a href={region.sourceUrl} target="_blank" rel="noreferrer noopener" className="text-accent-strong underline">
              OpenStreetMap ({region.osmRef})
            </a>{' '}
            (ODbL · {region.updatedAt}).
          </p>
          <p className="mt-1 text-[11px] text-subtle">
            Public industrial park boundary only — not an official cadastral parcel or gazetted planning approval.
          </p>
        </div>

        <div className="mt-4 flex flex-col gap-2">
          <Button variant="primary" icon={<Building2 size={15} />} onClick={() => onExploreParkBuildings?.(region)}>
            Explore buildings here
          </Button>
          <Button variant="secondary" icon={<LocateFixed size={15} />} onClick={() => onZoomToRegion?.(region)}>
            Fit park boundary
          </Button>
        </div>
      </PanelShell>
    );
  }

  if (osmBuilding) {
    const osmUrl = `https://www.openstreetmap.org/#map=18/${osmBuilding.anchor[1].toFixed(5)}/${osmBuilding.anchor[0].toFixed(5)}`;
    const heightStr =
      osmBuilding.estimatedHeightM == null
        ? t('common.unknown')
        : `~${f.number(osmBuilding.estimatedHeightM, Number.isInteger(osmBuilding.estimatedHeightM) ? 0 : 1)} m`;
    return (
      <PanelShell
        title={osmBuilding.name ?? `Building #${String(osmBuilding.osmId)}`}
        eyebrow="OSM building footprint"
        icon={<Building2 size={16} />}
        onClose={onClose}
      >
        <div className="mb-3 flex flex-wrap gap-1.5">
          <Badge tone="info">OpenStreetMap · OpenFreeMap</Badge>
          <Badge tone="neutral">Not assessed</Badge>
        </div>

        <Row
          label="Approx. footprint area"
          value={osmBuilding.areaM2 == null ? t('common.unknown') : `~${f.number(osmBuilding.areaM2)} m²`}
          badge={
            <EvidenceBadge
              compact
              evidence={{
                quality: 'ESTIMATED',
                origin: 'PUBLIC_SOURCE',
                sourceLabel: 'Planar approximation from OpenFreeMap / OpenStreetMap building footprint',
                sourceUrl: osmUrl,
                date: '2026-11-22',
                limitations: [
                  'Approximate planar area from vector tile geometry; may be clipped at tile boundaries.',
                  'Not an official land boundary, cadastral parcel, or certified roof survey.',
                ],
              }}
            />
          }
        />
        <Row
          label="Estimated height"
          value={heightStr}
          badge={
            <EvidenceBadge
              compact
              evidence={
                osmBuilding.estimatedHeightM == null
                  ? {
                      quality: 'MISSING',
                      origin: 'PUBLIC_SOURCE',
                      sourceLabel: 'No height reported in OpenFreeMap building tile',
                    }
                  : {
                      quality: 'ESTIMATED',
                      origin: 'PUBLIC_SOURCE',
                      sourceLabel: 'OpenFreeMap render_height (OSM tags or tile default)',
                      date: '2026-11-22',
                      limitations: ['Tile-derived height estimate or default; not a measured building height.'],
                    }
              }
            />
          }
        />
        <Row label="Energy results" value="Not assessed" />

        <div className="mt-3 rounded-xl border border-border bg-surface-sunken p-3 text-xs">
          <div className="font-semibold text-ink">Source attribution</div>
          <p className="mt-1 text-muted">
            Building geometry ©{' '}
            <a href={osmUrl} target="_blank" rel="noreferrer noopener" className="text-accent-strong underline">
              OpenStreetMap contributors
            </a>{' '}
            via{' '}
            <a href="https://openfreemap.org" target="_blank" rel="noreferrer noopener" className="text-accent-strong underline">
              OpenFreeMap
            </a>
            .
          </p>
          <p className="mt-1 text-[11px] text-subtle">
            Footprint area and height are approximate public estimates. Not a cadastral parcel boundary, roof survey, or energy assessment.
          </p>
        </div>

        <div className="mt-4 flex flex-col gap-2">
          <Button variant="primary" icon={<ArrowRight size={15} />} onClick={() => onCreateFromOsm(osmBuilding)}>
            Create account project from building
          </Button>
        </div>
      </PanelShell>
    );
  }

  if (drawn) {
    return (
      <PanelShell title={drawn.label} eyebrow="User-drawn site" icon={<MapPin size={16} />} onClose={onClose}>
        <Row label="Area (planar estimate)" value={`${f.number(drawn.areaM2)} m²`} badge={<EvidenceBadge compact evidence={{ quality: 'ESTIMATED', origin: 'USER', sourceLabel: 'Drawn on map by user', limitations: ['Planar approximation; not a cadastral survey.'] }} />} />
        <Row label="Vertices" value={String(drawn.ring.length - 1)} />
        <p className="mt-2 text-xs text-muted">Ownership, zoning and flood status are unknown until you provide documents or an authorised GIS source.</p>
        <div className="mt-4 flex flex-col gap-2">
          <Button variant="primary" icon={<ArrowRight size={15} />} onClick={() => onCreateFromDrawn(drawn)}>
            Create project from this site
          </Button>
          <Button variant="ghost" icon={<Trash2 size={15} />} onClick={() => onRemoveDrawn(drawn.id)}>
            Remove drawn site
          </Button>
        </div>
      </PanelShell>
    );
  }

  if (!feature) {
    return (
      <PanelShell title={t('explore.selected')} eyebrow="Explore" icon={<MapPin size={16} />}>
        <p className="text-[13px] text-muted">{t('explore.noSelection')}.</p>
        <ul className="mt-3 space-y-1.5 text-xs text-subtle">
          <li>• Click the highlighted amber site for this account, any grey OSM building, or a Johor region.</li>
          <li>• Use the pencil tool to draw your own site boundary.</li>
          <li>• Hold the multi-select tool to compare several sites.</li>
        </ul>
      </PanelShell>
    );
  }

  const isFuture = feature.mode === 'FUTURE' || feature.layer === 'development-plots' || feature.layer === 'proposed-developments';
  const isInstalled = project?.status === 'SIMULATED_INSTALLED';
  const Icon = isFuture ? LandPlot : Building2;
  const evalScenario = evalRes.data?.source === 'FIXTURE' ? evalRes.data.result : null;
  const topPathway = pathways.data?.[0] ?? null;

  const assessmentStatusText = draft
    ? `In progress (${draft.completedSteps.length}/6 steps)`
    : isInstalled
      ? 'Installed (simulated)'
      : project?.isUserCreated
        ? 'Draft (not yet started)'
        : 'Seeded (canonical demo)';

  const openModule = (subRoute: string) => {
    if (!projectId) return;
    setActive(projectId);
    navigate(`/app/projects/${projectId}/${subRoute}`);
  };

  return (
    <PanelShell
      title={feature.name}
      eyebrow={isFuture ? 'Account development plot' : isInstalled ? 'Account installed building' : 'Account project building'}
      icon={<Icon size={16} />}
      onClose={onClose}
    >
      <div className="mb-3 flex flex-wrap gap-1.5">
        <Badge tone="sim">Geometry {feature.geometryStatus.toLowerCase()}</Badge>
        <Badge tone={isFuture ? 'info' : 'accent'}>{t(isFuture ? 'mode.FUTURE' : 'mode.EXISTING')}</Badge>
      </div>

      <Row label="Footprint / plot area" value={feature.areaM2 == null ? t('common.unknown') : `${f.number(feature.areaM2)} m²`} badge={<EvidenceBadge compact evidence={simulatedGeometryInfo(feature.sourceLabel)} />} />
      {feature.heightM != null && <Row label="Estimated height" value={`${f.number(feature.heightM)} m`} badge={<EvidenceBadge compact evidence={simulatedGeometryInfo(feature.sourceLabel)} />} />}
      <Row label="Assessment status" value={assessmentStatusText} />

      {/* Energy data (canonical fixture or honest recalculation / unassessed state) */}
      <div className="mt-3 border-t border-border pt-2.5">
        <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-subtle">Energy &amp; sizing</div>
        {edited ? (
          <p className="rounded-lg bg-warning-soft px-2.5 py-2 text-xs text-warning">Inputs edited — open Assessment / Evidence Review for recalculation.</p>
        ) : evalScenario ? (
          <>
            <Row
              label="Indicative capacity"
              value={evalScenario.capacityKwp.value == null ? t('common.unknown') : `${f.number(evalScenario.capacityKwp.value)} kWp`}
              badge={<EvidenceBadge compact evidence={datumInfo(evalScenario.capacityKwp)} />}
            />
            <Row
              label="Est. generation"
              value={evalScenario.annualGenerationKwh.value == null ? t('common.unknown') : `${f.number(evalScenario.annualGenerationKwh.value)} kWh/yr`}
              badge={<EvidenceBadge compact evidence={datumInfo(evalScenario.annualGenerationKwh)} />}
            />
            <Row
              label="25-yr NPV (screening)"
              value={evalScenario.npvRm.value == null ? t('common.unknown') : f.rm(evalScenario.npvRm.value, 0)}
              badge={<EvidenceBadge compact evidence={datumInfo(evalScenario.npvRm)} />}
            />
          </>
        ) : (
          <Row label="Energy data" value="Not evaluated yet" />
        )}
      </div>

      {/* Recommendations */}
      <div className="mt-3 rounded-xl border border-border bg-surface-sunken p-3 text-xs">
        <div className="font-semibold text-ink">Available recommendation</div>
        {topPathway ? (
          <>
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="font-medium text-ink">#{topPathway.rank} {topPathway.id} — {topPathway.label}</span>
              <Badge tone="warning">{topPathway.screening}</Badge>
            </div>
            <p className="mt-1 text-muted">{topPathway.reason}</p>
          </>
        ) : isFuture ? (
          <p className="mt-1 text-muted">Solar-ready future baseline (P-FUTURE, 300 kWp). Complete Future Assessment to review load cases without an electricity bill.</p>
        ) : isInstalled ? (
          <p className="mt-1 text-muted">System marked installed (simulated). Review predicted vs weather-adjusted performance in Energy Monitor.</p>
        ) : (
          <p className="mt-1 text-muted">Complete Smart Assessment to evaluate solar sizing, tariffs and financing pathways.</p>
        )}
      </div>

      {siteId && site.status === 'loading' && <LoadingBlock rows={2} />}
      {siteId && site.status === 'error' && <ErrorState error={site.error} onRetry={site.reload} />}
      {site.status === 'success' && (
        <>
          <div className="mt-3 border-t border-border pt-3">
            <Row label="Roof usable area" value={site.data.site.roofUsableAreaM2.value == null ? t('common.unknown') : `${f.number(site.data.site.roofUsableAreaM2.value)} m²`} badge={<EvidenceBadge compact evidence={datumInfo(site.data.site.roofUsableAreaM2)} />} />
            <Row label="Industry" value={site.data.site.industry.value ?? t('common.unknown')} badge={<EvidenceBadge compact evidence={datumInfo(site.data.site.industry)} />} />
            <Row label="Ownership" value={site.data.site.ownership.value ?? t('common.unknown')} badge={<EvidenceBadge compact evidence={datumInfo(site.data.site.ownership)} />} />
          </div>

          {site.data.missingEvidence.length > 0 && (
            <div className="mt-3 rounded-xl border border-[#f6dd98] bg-warning-soft p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-warning">
                <CircleAlert size={14} /> Missing evidence ({site.data.missingEvidence.length})
              </div>
              <ul className="mt-1.5 space-y-1 text-xs text-ink">
                {site.data.missingEvidence.slice(0, 3).map((m) => (
                  <li key={m}>• {m}</li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}

      {/* Contextual module actions */}
      <div className="mt-4 flex flex-col gap-2 border-t border-border pt-3">
        {projectId && (
          <Button
            variant="primary"
            icon={isInstalled ? <Gauge size={15} /> : <ClipboardCheck size={15} />}
            onClick={() => openModule(isInstalled ? 'monitor' : isFuture ? 'assessment?mode=FUTURE' : 'assessment')}
          >
            {isInstalled ? 'Open Energy Monitor' : isFuture ? 'Open Future Assessment' : 'Open Smart Assessment'}
          </Button>
        )}
        {projectId && (
          <div className="grid grid-cols-2 gap-1.5">
            <Button size="sm" variant="secondary" icon={<Box size={14} />} onClick={() => openModule('studio')}>
              Energy Studio
            </Button>
            <Button size="sm" variant="secondary" onClick={() => openModule('assessment/review')}>
              Evidence Review
            </Button>
            {role !== 'APPROVER' && (
              <Button size="sm" variant="ghost" icon={<ScrollText size={14} />} onClick={() => openModule('policy')}>
                Policy Centre
              </Button>
            )}
            <Button size="sm" variant="ghost" icon={<Wallet size={14} />} onClick={() => openModule('finance')}>
              Finance Hub
            </Button>
          </div>
        )}
        {siteId && (
          <Button size="sm" variant="dark" icon={<Box size={14} />} onClick={() => onOpenBuilding(siteId)}>
            {t('explore.buildingView')} (3D)
          </Button>
        )}
      </div>
    </PanelShell>
  );
}

function PanelShell({ title, eyebrow, icon, onClose, children }: { title: string; eyebrow: string; icon: React.ReactNode; onClose?: () => void; children: React.ReactNode }) {
  return (
    <section aria-label="Selected site" className="flex max-h-full flex-col overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface shadow-pop xl:rounded-none xl:border-0 xl:shadow-none">
      <header className="flex items-start gap-2.5 border-b border-border px-4 py-3">
        <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent-strong">{icon}</span>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-medium uppercase tracking-wide text-subtle">{eyebrow}</div>
          <h2 className="truncate text-sm font-semibold text-ink">{title}</h2>
        </div>
        {onClose && (
          <button type="button" aria-label="Close panel" onClick={onClose} className="rounded-md p-1 text-subtle hover:bg-surface-sunken hover:text-ink">
            <X size={16} />
          </button>
        )}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">{children}</div>
    </section>
  );
}
