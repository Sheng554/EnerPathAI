/**
 * Explore Johor (FR-004–FR-009) — image-1 style: full-bleed dark map with
 * floating white panels. Foundation for P02–P05: other packages add layers
 * through MapFeature and reuse MapView / SchematicMap / BuildingView.
 */
import { lazy, Suspense, useCallback, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Box,
  Crosshair,
  Eraser,
  Expand,
  Layers,
  LocateFixed,
  MousePointerClick,
  PencilLine,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Search,
  SquareStack,
  WifiOff,
  X,
} from 'lucide-react';
import type { LonLat } from '@/domain/geometry/polygon';
import { validatePolygon } from '@/domain/geometry/polygon';
import { summarisePortfolio } from '@/domain/portfolio/summary';
import type { MapFeature } from '@/services/contracts/ServiceAdapter';
import { services } from '@/services';
import { useAsync } from '@/hooks/useAsync';
import { useGis, type DrawnSite, type LayerId } from '@/stores/gis';
import { useSession } from '@/stores/session';
import { useProjects } from '@/stores/projects';
import { useFormat, useT } from '@/i18n';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { SegmentedControl, TextInput } from '@/components/ui/Field';
import { ErrorState, Skeleton } from '@/components/feedback/States';
import { cn } from '@/components/ui/cn';
import { SchematicMap } from './SchematicMap';
import { SitePanel } from './SitePanel';
import { MAP_COLORS } from './mapStyle';
import type { FlyTarget } from './MapView';

const MapView = lazy(() => import('./MapView'));
const BuildingView = lazy(() => import('./BuildingView'));

export const LAYER_META: { id: LayerId; label: string; color: string; note?: string; disabled?: boolean }[] = [
  { id: 'existing-buildings', label: 'Existing buildings', color: MAP_COLORS.existing },
  { id: 'development-plots', label: 'Development plots', color: MAP_COLORS.plot },
  { id: 'proposed-developments', label: 'Proposed developments', color: MAP_COLORS.proposed },
  { id: 'zones', label: 'Industrial zones (schematic)', color: MAP_COLORS.zone },
  { id: 'solar-resource', label: 'Solar resource (assumed)', color: MAP_COLORS.solar },
  { id: 'osm-buildings', label: 'OSM building context', color: '#5b6b62', note: 'Live map only' },
  { id: 'land-use', label: 'Land use', color: '#8aa', note: 'No authorised source', disabled: true },
  { id: 'flood', label: 'Flood risk', color: '#5af', note: 'No authorised source', disabled: true },
];

export default function ExplorePage() {
  const t = useT();
  const f = useFormat();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const role = useSession((s) => s.role);
  const forceOffline = useSession((s) => s.forceOfflineMap);
  const setForceOffline = useSession((s) => s.setForceOfflineMap);
  const gis = useGis();
  const createProject = useProjects((s) => s.createProject);

  const features = useAsync((_s) => services.getMapFeatures({ role }), [role]);
  const defaults = useAsync((_s) => services.getMapDefaults(), []);
  const [unavailable, setUnavailable] = useState<string | null>(null);
  const offline = forceOffline || !!unavailable;

  const [query, setQuery] = useState('');
  const [drawing, setDrawing] = useState(false);
  const [draft, setDraft] = useState<LonLat[]>([]);
  const [drawError, setDrawError] = useState<string | null>(null);
  const [flyTo, setFlyTo] = useState<FlyTarget | null>(null);
  const [focus, setFocus] = useState<LonLat | null>(null);
  const [createFrom, setCreateFrom] = useState<DrawnSite | null>(null);
  const [layersOpen, setLayersOpen] = useState(true);
  const [panelOpen, setPanelOpen] = useState(true);
  const [toolsOpen, setToolsOpen] = useState(false);
  const tourActive = useSession((s) => s.tourActive);
  const showPanel = panelOpen || tourActive;
  const buildingSite = params.get('building');

  const all = features.data ?? [];
  const byId = useMemo(() => new Map(all.map((x) => [x.id, x])), [all]);
  const selected = gis.selectedFeatureId ? byId.get(gis.selectedFeatureId) ?? null : null;
  const selectedDrawn = gis.selectedFeatureId ? gis.drawnSites.find((d) => d.id === gis.selectedFeatureId) ?? null : null;
  const d = defaults.data;

  const fly = useCallback(
    (center: LonLat, zoom: number, pitch = gis.view3d ? 55 : 0) => {
      setFlyTo({ center, zoom, pitch, bearing: gis.view3d ? -20 : 0, nonce: Date.now() });
      setFocus(zoom >= 14 ? center : null);
    },
    [gis.view3d],
  );

  const focusFeature = (feat: MapFeature) => {
    gis.select(feat.id);
    if (d) fly(feat.anchor, feat.layer === 'existing-buildings' ? d.siteAZoom : d.siteBZoom);
  };

  const onFeatureClick = (id: string | null) => {
    if (drawing) return;
    if (!id) return gis.multiSelectMode ? undefined : gis.select(null);
    if (gis.multiSelectMode) return gis.toggleMulti(id);
    gis.select(id);
  };

  const finishDrawing = () => {
    const ring = [...draft];
    const v = validatePolygon(ring);
    if (!v.valid) {
      setDrawError(v.message);
      return;
    }
    const n = gis.drawnSites.length + 1;
    const closed = [...ring, ring[0]];
    gis.addDrawnSite({ id: `DRAWN-${String(n).padStart(2, '0')}`, ring: closed, areaM2: Math.round(v.areaM2), label: `Drawn site ${n}` });
    setDraft([]);
    setDrawing(false);
    setDrawError(null);
  };

  const callouts = useMemo(
    () =>
      all
        .filter((x) => x.id === 'FEAT-BUILDING-A' || x.id === 'FEAT-PLOT-B')
        .map((x) => ({
          id: x.id,
          anchor: x.anchor,
          title: x.id === 'FEAT-BUILDING-A' ? 'Existing factory' : 'Future development plot',
          subtitle: x.areaM2 ? `${f.number(x.areaM2)} m² · simulated` : 'simulated',
        })),
    [all, f],
  );

  const results = query.trim()
    ? all.filter((x) => `${x.name} ${x.projectId ?? ''} ${x.siteId ?? ''}`.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 6)
    : [];

  const multi = useMemo(() => {
    const picks = gis.multiSelectIds.map((id) => byId.get(id) ?? gis.drawnSites.find((x) => x.id === id)).filter(Boolean) as (MapFeature | DrawnSite)[];
    return summarisePortfolio(
      picks.map((p) => ('layer' in p ? { siteId: p.siteId ?? p.id, areaM2: p.areaM2, annualDemandKwh: null } : { siteId: p.id, areaM2: p.areaM2, annualDemandKwh: null })),
    );
  }, [gis.multiSelectIds, byId, gis.drawnSites]);

  const openBuilding = (siteId: string) => setParams((p) => (p.set('building', siteId), p));
  const closeBuilding = () => setParams((p) => (p.delete('building'), p));

  return (
    <div className="relative h-full min-h-[560px] w-full overflow-hidden bg-map" data-tour="map">
      {/* Map canvas */}
      {features.status === 'error' ? (
        <div className="absolute inset-0 grid place-items-center p-6">
          <div className="w-full max-w-md">
            <ErrorState error={features.error} onRetry={features.reload} />
          </div>
        </div>
      ) : !d || features.status === 'loading' ? (
        <div className="absolute inset-0 grid place-items-center text-sm text-[#87938b]">{t('common.loading')}</div>
      ) : offline ? (
        <SchematicMap
          features={all}
          drawnSites={gis.drawnSites}
          layers={gis.layers}
          selectedId={gis.selectedFeatureId}
          multiIds={gis.multiSelectIds}
          focus={focus}
          drawing={drawing}
          draftRing={draft}
          onFeatureClick={onFeatureClick}
          onMapClick={(p) => setDraft((r) => [...r, p])}
          onMapDoubleClick={finishDrawing}
        />
      ) : (
        <Suspense fallback={<div className="absolute inset-0 grid place-items-center text-sm text-[#87938b]">{t('common.loading')}</div>}>
          <MapView
            center={d.center}
            zoom={d.zoom}
            features={all}
            drawnSites={gis.drawnSites}
            layers={gis.layers}
            selectedId={gis.selectedFeatureId}
            multiIds={gis.multiSelectIds}
            view3d={gis.view3d}
            drawing={drawing}
            draftRing={draft}
            flyTo={flyTo}
            callouts={callouts}
            onFeatureClick={onFeatureClick}
            onMapClick={(p) => setDraft((r) => [...r, p])}
            onMapDoubleClick={finishDrawing}
            onUnavailable={setUnavailable}
          />
        </Suspense>
      )}

      {/* Left panel: search + layers */}
      {!showPanel && (
        <button type="button" aria-label="Show map panel" onClick={() => setPanelOpen(true)} className="absolute left-3 top-3 z-10 flex h-9 items-center gap-2 rounded-md border border-border bg-surface px-3 text-[13px] text-ink shadow-pop">
          <PanelLeftOpen size={16} /> Explore Johor
        </button>
      )}
      <aside aria-label="Map panel" className={cn('pointer-events-none absolute left-3 top-3 bottom-14 z-10 flex w-[288px] max-w-[calc(100%-24px)] flex-col gap-2 max-md:top-28 max-md:bottom-[45%] xl:left-0 xl:top-0 xl:bottom-0 xl:gap-0 xl:border-r xl:border-border xl:bg-surface', !showPanel && 'hidden')}>
        <div className="pointer-events-auto rounded-[var(--radius-card)] border border-border bg-surface p-3 shadow-pop xl:rounded-none xl:border-0 xl:border-b xl:shadow-none">
          <div className="mb-2 flex items-center justify-between">
            <div>
              <h1 className="text-[15px] font-semibold text-ink">{t('explore.title')}</h1>
            </div>
            <button type="button" aria-label="Hide map panel" onClick={() => setPanelOpen(false)} className="grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-surface-sunken" disabled={tourActive}>
              <PanelLeftClose size={16} />
            </button>
          </div>
          <label className="relative block">
            <span className="sr-only">{t('explore.search')}</span>
            <Search size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-subtle" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('explore.search')}
              className="h-9 w-full rounded-md border border-border bg-surface-sunken pl-8 pr-3 text-[13px] outline-none focus:border-accent-strong"
            />
          </label>
          {results.length > 0 && (
            <ul className="mt-2 max-h-48 overflow-y-auto" role="listbox" aria-label="Search results">
              {results.map((r) => (
                <li key={r.id}>
                  <button type="button" className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] hover:bg-surface-sunken" onClick={() => (focusFeature(r), setQuery(''))}>
                    <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: LAYER_META.find((l) => l.id === r.layer)?.color ?? MAP_COLORS.regional }} />
                    <span className="min-w-0 flex-1 truncate">{r.name}</span>
                    {r.projectId && <span className="text-[11px] text-subtle">{r.projectId}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {query.trim() && results.length === 0 && <p className="mt-2 text-xs text-subtle">No matching demo site. Draw your own boundary instead.</p>}
        </div>

        <div className="pointer-events-auto flex min-h-0 flex-col overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface shadow-pop xl:rounded-none xl:border-0 xl:shadow-none" data-tour="layers">
          <button type="button" className="flex items-center gap-2 px-3 py-2.5 text-left" aria-expanded={layersOpen} onClick={() => setLayersOpen((v) => !v)}>
            <Layers size={15} className="text-accent-strong" />
            <span className="flex-1 text-[13px] font-semibold text-ink">{t('explore.layers')}</span>
            <span className="text-xs text-subtle">{layersOpen ? 'Hide' : 'Show'}</span>
          </button>
          {layersOpen && (
            <ul className="min-h-0 overflow-y-auto border-t border-border px-2 py-1.5">
              {LAYER_META.filter((l) => role !== 'REGIONAL' || ['zones', 'solar-resource'].includes(l.id)).map((l) => (
                <li key={l.id}>
                  <label className={cn('flex items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-[13px]', l.disabled ? 'opacity-50' : 'cursor-pointer hover:bg-surface-sunken')}>
                    <input type="checkbox" className="h-4 w-4 accent-[#2c7a14]" checked={!l.disabled && gis.layers[l.id]} disabled={l.disabled} onChange={() => gis.toggleLayer(l.id)} />
                    <span className="h-3 w-3 shrink-0 rounded-[3px] border border-black/10" style={{ background: l.color }} />
                    <span className="min-w-0 flex-1 truncate text-ink">{l.label}</span>
                    {l.note && <span className="text-[10px] text-subtle">{l.note}</span>}
                  </label>
                </li>
              ))}
              {role === 'REGIONAL' && (
                <li>
                  <label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-[13px] hover:bg-surface-sunken">
                    <input type="checkbox" className="h-4 w-4 accent-[#2c7a14]" checked={gis.layers['regional-aggregate']} onChange={() => gis.toggleLayer('regional-aggregate')} />
                    <span className="h-3 w-3 rounded-[3px]" style={{ background: MAP_COLORS.regional }} />
                    <span className="flex-1 text-ink">Regional aggregates (k ≥ 5)</span>
                  </label>
                </li>
              )}
            </ul>
          )}
          <div className="border-t border-border px-3 py-2 text-[11px] leading-snug text-subtle">
            Dashed outlines = simulated geometry. Toggling layers keeps your selection.
          </div>
        </div>
      </aside>

      {/* Toolbar */}
      <button type="button" aria-expanded={toolsOpen} aria-controls="map-tools" onClick={() => setToolsOpen((v) => !v)} className="absolute right-3 top-3 z-20 flex h-9 items-center gap-2 rounded-md border border-border bg-surface px-3 text-[13px] font-medium text-ink shadow-pop">
        <Layers size={15} /> Map options
      </button>
      <div id="map-tools" className={cn('absolute right-3 top-14 z-20 flex max-w-[calc(100%-24px)] flex-wrap items-center gap-1 rounded-md border border-border bg-surface p-1 shadow-pop', !toolsOpen && 'hidden')} role="toolbar" aria-label="Map tools">
        <SegmentedControl
          label="View"
          size="sm"
          value={gis.view3d ? '3d' : '2d'}
          options={[
            { value: '2d', label: '2D' },
            { value: '3d', label: '3D' },
          ]}
          onChange={(v) => {
            gis.setView3d(v === '3d');
            if (d) setFlyTo({ center: flyTo?.center ?? d.center, zoom: flyTo?.zoom ?? d.zoom, pitch: v === '3d' ? 55 : 0, bearing: v === '3d' ? -20 : 0, nonce: Date.now() });
          }}
        />
        <ToolButton label="Fit to selected site" disabled={!selected} onClick={() => selected && focusFeature(selected)} icon={<LocateFixed size={16} />} />
        <ToolButton label="Reset extent" onClick={() => d && fly(d.center, d.zoom, 0)} icon={<RotateCcw size={16} />} />
        <ToolButton
          label={drawing ? 'Cancel drawing' : 'Draw site boundary'}
          active={drawing}
          onClick={() => {
            setDrawing((v) => !v);
            setDraft([]);
            setDrawError(null);
          }}
          icon={<PencilLine size={16} />}
        />
        <ToolButton label="Multi-select sites" active={gis.multiSelectMode} onClick={() => gis.setMultiSelectMode(!gis.multiSelectMode)} icon={<SquareStack size={16} />} />
        <ToolButton label="Clear selection" onClick={() => gis.clearSelection()} icon={<Eraser size={16} />} />
        <ToolButton
          label="Fullscreen"
          onClick={() => {
            const el = document.querySelector('[data-tour="map"]');
            if (document.fullscreenElement) void document.exitFullscreen?.();
            else void (el as HTMLElement | null)?.requestFullscreen?.();
          }}
          icon={<Expand size={16} />}
        />
      </div>

      {/* Drawing helper */}
      {drawing && (
        <div className="absolute left-1/2 top-16 z-10 w-[min(440px,calc(100%-24px))] -translate-x-1/2 rounded-xl bg-surface p-3 text-[13px] shadow-pop" role="status">
          <div className="flex items-center gap-2 font-medium text-ink">
            <Crosshair size={15} className="text-accent-strong" /> Click to add points · double-click or Finish to close
          </div>
          <div className="mt-1 text-xs text-muted">{draft.length} point{draft.length === 1 ? '' : 's'} placed</div>
          {drawError && (
            <p role="alert" className="mt-2 rounded-lg bg-danger-soft px-2 py-1.5 text-xs text-danger">
              {drawError}
            </p>
          )}
          <div className="mt-2 flex gap-2">
            <Button size="sm" variant="primary" disabled={draft.length < 3} onClick={finishDrawing}>
              Finish
            </Button>
            <Button size="sm" variant="ghost" disabled={!draft.length} onClick={() => setDraft((r) => r.slice(0, -1))}>
              Undo point
            </Button>
          </div>
        </div>
      )}

      {/* Right panel */}
      {(selected || selectedDrawn || gis.multiSelectMode) && (
      <div className="absolute right-3 top-28 bottom-14 z-10 w-[332px] max-w-[calc(100%-24px)] max-md:inset-x-3 max-md:top-auto max-md:bottom-28 max-md:h-[35%] max-md:w-auto">
        {gis.multiSelectMode ? (
          <section aria-label="Portfolio selection" className="rounded-[var(--radius-card)] bg-surface p-4 shadow-pop">
            <div className="flex items-center gap-2">
              <MousePointerClick size={16} className="text-accent-strong" />
              <h2 className="text-sm font-semibold text-ink">Portfolio selection</h2>
            </div>
            <p className="mt-1 text-xs text-muted">Click buildings, plots or drawn sites to compare. Duplicate sites are counted once.</p>
            <dl className="mt-3 grid grid-cols-2 gap-2 text-[13px]">
              <div className="rounded-lg bg-surface-sunken p-2.5">
                <dt className="text-xs text-subtle">Unique sites</dt>
                <dd className="text-lg font-semibold text-ink">{multi.uniqueSiteCount}</dd>
              </div>
              <div className="rounded-lg bg-surface-sunken p-2.5">
                <dt className="text-xs text-subtle">Total area</dt>
                <dd className="text-lg font-semibold text-ink">{multi.totalAreaM2 == null ? (multi.uniqueSiteCount ? t('common.unknown') : '—') : `${f.number(multi.totalAreaM2)} m²`}</dd>
              </div>
            </dl>
            {multi.unknownAreaCount > 0 && <p className="mt-2 text-xs text-warning">{multi.unknownAreaCount} site(s) have unknown area — total not computed.</p>}
            <p className="mt-2 text-[11px] text-subtle">Annual demand is not shown here: it requires assessment evidence per site.</p>
            <Button className="mt-3 w-full" size="sm" variant="secondary" icon={<X size={14} />} onClick={() => gis.setMultiSelectMode(false)}>
              Exit multi-select
            </Button>
          </section>
        ) : (
          <SitePanel
            feature={selected}
            drawn={selectedDrawn}
            onClose={() => gis.select(null)}
            onOpenBuilding={openBuilding}
            onCreateFromDrawn={setCreateFrom}
            onRemoveDrawn={gis.removeDrawnSite}
          />
        )}
      </div>
      )}

      {/* Bottom bar: offline + legend */}
      <div className={cn('absolute inset-x-3 bottom-3 z-10 flex flex-wrap items-center gap-2 max-md:bottom-2', showPanel && 'xl:left-[300px]', (selected || selectedDrawn || gis.multiSelectMode) && 'xl:right-[344px]')}>
        {offline ? (
          <div role="status" className="flex items-center gap-2 rounded-md bg-surface px-3 py-1.5 text-xs text-ink shadow-pop">
            <WifiOff size={14} className="shrink-0 text-warning" />
            <span className="hidden md:inline">{t('explore.offline')}</span>
            <span className="md:hidden">Offline schematic map</span>
            {forceOffline && (
              <button type="button" className="shrink-0 font-medium text-accent-strong underline" onClick={() => setForceOffline(false)}>
                Use live map
              </button>
            )}
            {unavailable && !forceOffline && (
              <button type="button" className="shrink-0 font-medium text-accent-strong underline" onClick={() => setUnavailable(null)}>
                Retry live map
              </button>
            )}
          </div>
        ) : (
          <button type="button" className="rounded-md bg-surface/90 px-3 py-1.5 text-xs text-muted shadow-pop hover:text-ink" onClick={() => setForceOffline(true)}>
            Simulate offline map
          </button>
        )}
        <span className="rounded-md bg-black/60 px-3 py-1.5 text-[11px] text-[#c8d3cb]">Demo geometry is synthetic · not cadastral · not an engineering approval</span>
      </div>

      {/* Create-from-drawn dialog */}
      <CreateProjectDialog
        site={createFrom}
        onClose={() => setCreateFrom(null)}
        onCreate={(name, mode) => {
          if (!createFrom) return;
          const p = createProject({ name, mode, siteLabel: createFrom.label, polygon: createFrom.ring, areaM2: createFrom.areaM2 });
          setCreateFrom(null);
          navigate(`/app/projects/${p.id}/assessment`);
        }}
      />

      {/* Building view (image-2 style) */}
      {buildingSite && (
        <Suspense
          fallback={
            <div className="absolute inset-0 z-30 grid place-items-center bg-canvas/95">
              <Skeleton className="h-64 w-[min(720px,90%)]" />
            </div>
          }
        >
          <BuildingView siteId={buildingSite} onClose={closeBuilding} />
        </Suspense>
      )}
    </div>
  );
}

function ToolButton({ label, icon, onClick, active, disabled }: { label: string; icon: React.ReactNode; onClick: () => void; active?: boolean; disabled?: boolean }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'grid h-9 w-9 place-items-center rounded-sm text-ink transition-colors disabled:opacity-40',
        active ? 'bg-accent text-accent-ink' : 'hover:bg-surface-sunken',
      )}
    >
      {icon}
    </button>
  );
}

function CreateProjectDialog({ site, onClose, onCreate }: { site: DrawnSite | null; onClose: () => void; onCreate: (name: string, mode: 'EXISTING' | 'FUTURE') => void }) {
  const [name, setName] = useState('');
  const [mode, setMode] = useState<'EXISTING' | 'FUTURE'>('FUTURE');
  const f = useFormat();
  return (
    <Dialog
      open={!!site}
      onClose={onClose}
      title="Create project from drawn site"
      description={site ? `${site.label} · ${f.number(site.areaM2)} m² (planar estimate)` : undefined}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" icon={<Box size={15} />} onClick={() => onCreate(name, mode)}>
            Create and start assessment
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <TextInput label="Project name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Kulai warehouse rooftop" />
        <SegmentedControl
          label="Project mode"
          value={mode}
          options={[
            { value: 'EXISTING', label: 'Existing building' },
            { value: 'FUTURE', label: 'Future development' },
          ]}
          onChange={setMode}
        />
        <p className="text-xs text-muted">No data is invented: the new project starts with every field unknown.</p>
      </div>
    </Dialog>
  );
}
