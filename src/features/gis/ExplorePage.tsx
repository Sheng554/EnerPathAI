/**
 * Explore Johor (FR-004–FR-009): full-bleed dark GIS map with floating white
 * panels, real 2D/3D OSM building footprints, amber/orange highlighting for
 * selected or assessed sites, and regional overview navigation.
 */
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Box,
  Crosshair,
  Eraser,
  Expand,
  Globe,
  Layers,
  LocateFixed,
  MousePointerClick,
  PencilLine,
  PanelLeftClose,
  PanelLeftOpen,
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
import { useGis, type DrawnSite, type LayerId, type OsmBuildingSelection } from '@/stores/gis';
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
import { DEFAULT_BEARING_3D, DEFAULT_PITCH_3D, INDUSTRIAL_VIEW, MAP_COLORS } from './mapStyle';
import type { FlyTarget } from './MapView';

const MapView = lazy(() => import('./MapView'));
const BuildingView = lazy(() => import('./BuildingView'));

interface CreateSiteDraft {
  label: string;
  areaM2: number | null;
  ring: LonLat[];
  defaultMode: 'EXISTING' | 'FUTURE';
  subtitle: string;
}

export const LAYER_META: { id: LayerId; label: string; color: string; note?: string; disabled?: boolean }[] = [
  { id: 'osm-buildings', label: 'OSM buildings (2D / 3D)', color: MAP_COLORS.osmBuildingMid, note: 'Live map only' },
  { id: 'existing-buildings', label: 'Assessed demo site (simulated)', color: MAP_COLORS.existing },
  { id: 'development-plots', label: 'Development plots', color: MAP_COLORS.plot },
  { id: 'proposed-developments', label: 'Proposed developments', color: MAP_COLORS.proposed },
  { id: 'zones', label: 'Industrial zones (schematic)', color: MAP_COLORS.zone },
  { id: 'solar-resource', label: 'Solar resource (assumed)', color: MAP_COLORS.solar },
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
  const [viewScope, setViewScope] = useState<'industrial' | 'sedenak' | 'regional'>('industrial');
  const [createFrom, setCreateFrom] = useState<CreateSiteDraft | null>(null);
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
    (center: LonLat, zoom: number, pitch = gis.view3d ? DEFAULT_PITCH_3D : 0, bearing = gis.view3d ? DEFAULT_BEARING_3D : 0) => {
      setFlyTo({ center, zoom, pitch, bearing, nonce: Date.now() });
      setFocus(zoom >= 14 ? center : null);
    },
    [gis.view3d],
  );

  const goIndustrial = useCallback(() => {
    setViewScope('industrial');
    fly(INDUSTRIAL_VIEW.center, INDUSTRIAL_VIEW.zoom);
  }, [fly]);

  const goSedenak = useCallback(() => {
    setViewScope('sedenak');
    const sedenak = byId.get('FEAT-PLOT-B')?.anchor ?? ([103.444806, 1.675083] as LonLat);
    fly(sedenak, d?.siteBZoom ?? 15);
  }, [byId, d?.siteBZoom, fly]);

  const goRegional = useCallback(() => {
    if (!d) return;
    setViewScope('regional');
    fly(d.center, d.zoom, 0, 0);
  }, [d, fly]);

  const focusFeature = (feat: MapFeature) => {
    gis.select(feat.id);
    if (d) {
      setViewScope(feat.siteId === 'SITE-B' ? 'sedenak' : 'industrial');
      fly(feat.anchor, feat.layer === 'existing-buildings' ? d.siteAZoom : d.siteBZoom);
    }
  };

  const focusSelected = () => {
    if (selected) {
      focusFeature(selected);
    } else if (gis.selectedOsm) {
      fly(gis.selectedOsm.anchor, 16);
    }
  };

  const onFeatureClick = (id: string | null) => {
    if (drawing) return;
    if (!id) return gis.multiSelectMode ? undefined : gis.select(null);
    if (gis.multiSelectMode) return gis.toggleMulti(id);
    gis.select(id);
  };

  const onOsmBuildingClick = (building: OsmBuildingSelection) => {
    if (drawing) return;
    if (gis.multiSelectMode) return gis.toggleMultiOsm(building);
    gis.selectOsm(building);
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

  const results = query.trim()
    ? all.filter((x) => `${x.name} ${x.projectId ?? ''} ${x.siteId ?? ''}`.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 6)
    : [];

  const multiOsmIds = useMemo(
    () => Object.values(gis.multiOsmBuildings).map((b) => b.osmId),
    [gis.multiOsmBuildings],
  );

  const multi = useMemo(() => {
    const picks = gis.multiSelectIds
      .map((id) => byId.get(id) ?? gis.drawnSites.find((x) => x.id === id) ?? gis.multiOsmBuildings[id])
      .filter(Boolean) as (MapFeature | DrawnSite | OsmBuildingSelection)[];
    return summarisePortfolio(
      picks.map((p) => {
        if ('layer' in p) return { siteId: p.siteId ?? p.id, areaM2: p.areaM2, annualDemandKwh: null };
        return { siteId: p.id, areaM2: p.areaM2, annualDemandKwh: null };
      }),
    );
  }, [gis.multiSelectIds, byId, gis.drawnSites, gis.multiOsmBuildings]);

  const openBuilding = (siteId: string) => setParams((p) => (p.set('building', siteId), p));
  const closeBuilding = () => setParams((p) => (p.delete('building'), p));
  const hasRightPanel = Boolean(selected || selectedDrawn || gis.selectedOsm || gis.multiSelectMode);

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
            center={INDUSTRIAL_VIEW.center}
            zoom={INDUSTRIAL_VIEW.zoom}
            pitch={gis.view3d ? INDUSTRIAL_VIEW.pitch : 0}
            bearing={gis.view3d ? INDUSTRIAL_VIEW.bearing : 0}
            features={all}
            drawnSites={gis.drawnSites}
            layers={gis.layers}
            selectedId={gis.selectedFeatureId}
            selectedOsm={gis.selectedOsm}
            multiIds={gis.multiSelectIds}
            multiOsmIds={multiOsmIds}
            view3d={gis.view3d}
            drawing={drawing}
            draftRing={draft}
            flyTo={flyTo}
            onFeatureClick={onFeatureClick}
            onOsmBuildingClick={onOsmBuildingClick}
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
          {query.trim() && results.length === 0 && <p className="mt-2 text-xs text-subtle">No matching demo site. Click any grey OSM building or draw your own boundary.</p>}
        </div>

        <div className="pointer-events-auto flex min-h-0 flex-col overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface shadow-pop xl:rounded-none xl:border-0 xl:shadow-none" data-tour="layers">
          <button type="button" className="flex items-center gap-2 px-3 py-2.5 text-left" aria-expanded={layersOpen} onClick={() => setLayersOpen((v) => !v)}>
            <Layers size={15} className="text-accent-strong" />
            <span className="flex-1 text-[13px] font-semibold text-ink">{t('explore.layers')}</span>
            <span className="text-xs text-subtle">{layersOpen ? 'Hide' : 'Show'}</span>
          </button>
          {layersOpen && (
            <ul className="min-h-0 overflow-y-auto border-t border-border px-2 py-1.5">
              {LAYER_META.filter((l) => role !== 'REGIONAL' || ['zones', 'solar-resource', 'osm-buildings'].includes(l.id)).map((l) => (
                <li key={l.id}>
                  <label className={cn('flex items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-[13px]', l.disabled ? 'opacity-50' : 'cursor-pointer hover:bg-surface-sunken')}>
                    <input type="checkbox" className="h-4 w-4 accent-[#d97706]" checked={!l.disabled && gis.layers[l.id]} disabled={l.disabled} onChange={() => gis.toggleLayer(l.id)} />
                    <span className="h-3 w-3 shrink-0 rounded-[3px] border border-black/15" style={{ background: l.color }} />
                    <span className="min-w-0 flex-1 truncate text-ink">{l.label}</span>
                    {l.note && <span className="text-[10px] text-subtle">{l.note}</span>}
                  </label>
                </li>
              ))}
              {role === 'REGIONAL' && (
                <li>
                  <label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-[13px] hover:bg-surface-sunken">
                    <input type="checkbox" className="h-4 w-4 accent-[#d97706]" checked={gis.layers['regional-aggregate']} onChange={() => gis.toggleLayer('regional-aggregate')} />
                    <span className="h-3 w-3 rounded-[3px]" style={{ background: MAP_COLORS.regional }} />
                    <span className="flex-1 text-ink">Regional aggregates (k ≥ 5)</span>
                  </label>
                </li>
              )}
            </ul>
          )}
          <div className="border-t border-border px-3 py-2 text-[11px] leading-snug text-subtle">
            Grey footprints = public OSM buildings. Dashed outlines = simulated geometry.
          </div>
        </div>
      </aside>

      {/* Top-right view navigation + Map options */}
      <div className="absolute right-3 top-3 z-20 flex flex-wrap items-center justify-end gap-2">
        <div className="flex items-center rounded-md border border-border bg-surface p-0.5 text-[12px] shadow-pop" role="group" aria-label="Extent navigation">
          <button
            type="button"
            onClick={goIndustrial}
            aria-pressed={viewScope === 'industrial'}
            className={cn('rounded px-2.5 py-1 font-medium transition-colors', viewScope === 'industrial' ? 'bg-ink text-white' : 'text-muted hover:text-ink')}
          >
            Indahpura
          </button>
          {role !== 'REGIONAL' && (
            <button
              type="button"
              onClick={goSedenak}
              aria-pressed={viewScope === 'sedenak'}
              className={cn('rounded px-2.5 py-1 font-medium transition-colors', viewScope === 'sedenak' ? 'bg-ink text-white' : 'text-muted hover:text-ink')}
            >
              Sedenak
            </button>
          )}
          <button
            type="button"
            onClick={goRegional}
            aria-pressed={viewScope === 'regional'}
            className={cn('flex items-center gap-1 rounded px-2.5 py-1 font-medium transition-colors', viewScope === 'regional' ? 'bg-ink text-white' : 'text-muted hover:text-ink')}
          >
            <Globe size={13} /> Regional
          </button>
        </div>

        <button type="button" aria-expanded={toolsOpen} aria-controls="map-tools" onClick={() => setToolsOpen((v) => !v)} className="flex h-9 items-center gap-2 rounded-md border border-border bg-surface px-3 text-[13px] font-medium text-ink shadow-pop">
          <Layers size={15} /> Map options
        </button>
      </div>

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
            setFlyTo({
              center: flyTo?.center ?? INDUSTRIAL_VIEW.center,
              zoom: flyTo?.zoom ?? INDUSTRIAL_VIEW.zoom,
              pitch: v === '3d' ? DEFAULT_PITCH_3D : 0,
              bearing: v === '3d' ? DEFAULT_BEARING_3D : 0,
              nonce: Date.now(),
            });
          }}
        />
        <ToolButton label="Fit to selected site" disabled={!selected && !gis.selectedOsm} onClick={focusSelected} icon={<LocateFixed size={16} />} />
        <ToolButton label="Regional overview" onClick={goRegional} icon={<Globe size={16} />} />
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
      {hasRightPanel && (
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
                  <dt className="text-xs text-subtle">Approx. total area</dt>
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
              osmBuilding={gis.selectedOsm}
              onClose={() => gis.clearSelection()}
              onOpenBuilding={openBuilding}
              onCreateFromDrawn={(drawnSite) =>
                setCreateFrom({
                  label: drawnSite.label,
                  areaM2: drawnSite.areaM2,
                  ring: drawnSite.ring,
                  defaultMode: 'FUTURE',
                  subtitle: `${drawnSite.label} · ${f.number(drawnSite.areaM2)} m² (planar estimate)`,
                })
              }
              onCreateFromOsm={(osm) =>
                setCreateFrom({
                  label: osm.name ?? `OSM building #${String(osm.osmId)}`,
                  areaM2: osm.areaM2,
                  ring: osm.ring,
                  defaultMode: 'EXISTING',
                  subtitle: `${osm.name ?? `Building #${String(osm.osmId)}`} · ${osm.areaM2 != null ? `~${f.number(osm.areaM2)} m²` : 'area unknown'} (OSM footprint estimate)`,
                })
              }
              onRemoveDrawn={gis.removeDrawnSite}
            />
          )}
        </div>
      )}

      {/* Bottom bar: offline + compact notice (kept clear of bottom-right MapLibre attribution/controls) */}
      <div className={cn('pointer-events-none absolute left-3 bottom-3 z-10 flex max-w-[calc(100%-24px)] flex-col items-start gap-1.5 max-md:bottom-2', showPanel && 'xl:left-[300px]')}>
        {offline ? (
          <div role="status" className="pointer-events-auto flex items-center gap-2 rounded-md bg-surface px-3 py-1.5 text-xs text-ink shadow-pop">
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
          <button type="button" className="pointer-events-auto rounded-md bg-surface/90 px-3 py-1.5 text-xs text-muted shadow-pop hover:text-ink" onClick={() => setForceOffline(true)}>
            Simulate offline map
          </button>
        )}
        <span className="rounded-md bg-black/65 px-2.5 py-1 text-[11px] text-[#cbd5e1]">Simulated demo geometry · OSM estimates</span>
      </div>

      {/* Create-from-site dialog */}
      <CreateProjectDialog
        site={createFrom}
        onClose={() => setCreateFrom(null)}
        onCreate={(name, mode) => {
          if (!createFrom) return;
          const p = createProject({
            name: name.trim() || createFrom.label,
            mode,
            siteLabel: createFrom.label,
            polygon: createFrom.ring,
            areaM2: createFrom.areaM2 ?? undefined,
          });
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

function CreateProjectDialog({ site, onClose, onCreate }: { site: CreateSiteDraft | null; onClose: () => void; onCreate: (name: string, mode: 'EXISTING' | 'FUTURE') => void }) {
  const [name, setName] = useState('');
  const [mode, setMode] = useState<'EXISTING' | 'FUTURE'>('FUTURE');

  useEffect(() => {
    if (site) {
      setMode(site.defaultMode);
      setName('');
    }
  }, [site]);

  return (
    <Dialog
      open={!!site}
      onClose={onClose}
      title="Create project from site"
      description={site?.subtitle}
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
