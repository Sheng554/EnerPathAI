/**
 * Explore Johor (FR-004–FR-009): primary multi-scale GIS workspace covering all
 * of Johor (DOSM state/districts, verified OSM industrial parks, real 2D/3D
 * OpenFreeMap building footprints, and priority Kulai–Sedenak pilot areas).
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
import {
  JOHOR_DISTRICTS,
  JOHOR_INDUSTRIAL_PARKS,
  JOHOR_STATE,
  type Bbox4,
  type JohorIndustrialParkFeature,
  type JohorRegionFeature,
} from './johorData';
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

type SearchHit =
  | { kind: 'site'; id: string; label: string; meta: string; color: string; feature: MapFeature }
  | { kind: 'park'; id: string; label: string; meta: string; color: string; region: JohorIndustrialParkFeature }
  | { kind: 'district'; id: string; label: string; meta: string; color: string; region: JohorRegionFeature };

export const LAYER_META: { id: LayerId; label: string; color: string; note?: string; disabled?: boolean }[] = [
  { id: 'osm-buildings', label: 'OSM buildings (2D / 3D)', color: MAP_COLORS.osmBuildingMid, note: 'Live map' },
  { id: 'industrial-parks', label: 'Industrial parks (OSM)', color: MAP_COLORS.parkFill, note: '22 mapped' },
  { id: 'districts', label: 'Johor districts (DOSM)', color: MAP_COLORS.districtLine, note: 'Zoom ≤ 13' },
  { id: 'existing-buildings', label: 'Screened demo site (sim.)', color: MAP_COLORS.existing },
  { id: 'development-plots', label: 'Development plots (sim.)', color: MAP_COLORS.plot },
  { id: 'proposed-developments', label: 'Proposed developments (sim.)', color: MAP_COLORS.proposed },
  { id: 'zones', label: 'JS-SEZ official flags', color: MAP_COLORS.zone, note: 'Open GeoJSON unavailable', disabled: true },
  { id: 'solar-resource', label: 'Solar spatial raster', color: MAP_COLORS.solar, note: 'Assumed 1,350 kWh/kWp only', disabled: true },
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
  const [currentZoom, setCurrentZoom] = useState<number>(INDUSTRIAL_VIEW.zoom);
  const [viewScope, setViewScope] = useState<'johor' | 'indahpura' | 'sedenak'>('indahpura');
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

  const flyPoint = useCallback(
    (center: LonLat, zoom: number, pitch = gis.view3d ? DEFAULT_PITCH_3D : 0, bearing = gis.view3d ? DEFAULT_BEARING_3D : 0) => {
      setFlyTo({ kind: 'point', center, zoom, pitch, bearing, nonce: Date.now() });
      setFocus(zoom >= 13.5 ? center : null);
    },
    [gis.view3d],
  );

  const flyBounds = useCallback((bounds: Bbox4, maxZoom = 14, pitch = 0, bearing = 0) => {
    setFlyTo({ kind: 'bounds', bounds, padding: 48, maxZoom, pitch, bearing, nonce: Date.now() });
    setFocus(maxZoom >= 13 ? [(bounds[0] + bounds[2]) / 2, (bounds[1] + bounds[3]) / 2] : null);
  }, []);

  const goJohorOverview = useCallback(() => {
    setViewScope('johor');
    flyBounds(JOHOR_STATE.bbox, 10, 0, 0);
  }, [flyBounds]);

  const goIndahpura = useCallback(() => {
    setViewScope('indahpura');
    flyPoint(INDUSTRIAL_VIEW.center, INDUSTRIAL_VIEW.zoom);
  }, [flyPoint]);

  const goSedenak = useCallback(() => {
    setViewScope('sedenak');
    const sedenak = byId.get('FEAT-PLOT-B')?.anchor ?? ([103.444806, 1.675083] as LonLat);
    flyPoint(sedenak, d?.siteBZoom ?? 15);
  }, [byId, d?.siteBZoom, flyPoint]);

  const focusFeature = (feat: MapFeature) => {
    gis.select(feat.id);
    if (d) {
      setViewScope(feat.siteId === 'SITE-B' ? 'sedenak' : 'indahpura');
      flyPoint(feat.anchor, feat.layer === 'existing-buildings' ? d.siteAZoom : d.siteBZoom);
    }
  };

  const focusRegion = (region: JohorRegionFeature) => {
    gis.selectRegion(region);
    if (region.kind === 'district') {
      setViewScope('johor');
      flyBounds(region.bbox, 12, 0, 0);
    } else {
      setViewScope(region.id === 'OSM-PARK-1544740078' ? 'sedenak' : region.id === 'OSM-PARK-1073599516' ? 'indahpura' : 'johor');
      flyBounds(region.bbox, 14.5, 0, 0);
    }
  };

  const exploreParkBuildings = (park: JohorIndustrialParkFeature) => {
    gis.selectRegion(park);
    setViewScope(park.id === 'OSM-PARK-1544740078' ? 'sedenak' : park.id === 'OSM-PARK-1073599516' ? 'indahpura' : 'johor');
    flyPoint(park.anchor, 14.6);
  };

  const focusSelected = () => {
    if (selected) focusFeature(selected);
    else if (gis.selectedOsm) flyPoint(gis.selectedOsm.anchor, 16);
    else if (gis.selectedRegion) focusRegion(gis.selectedRegion);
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

  const onRegionClick = (region: JohorRegionFeature) => {
    if (drawing || gis.multiSelectMode) return;
    gis.selectRegion(region);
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

  const searchResults = useMemo<SearchHit[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const hits: SearchHit[] = [];
    for (const feat of all) {
      if (`${feat.name} ${feat.projectId ?? ''} ${feat.siteId ?? ''}`.toLowerCase().includes(q)) {
        hits.push({
          kind: 'site',
          id: feat.id,
          label: feat.name,
          meta: feat.projectId ?? 'Demo site',
          color: LAYER_META.find((l) => l.id === feat.layer)?.color ?? MAP_COLORS.regional,
          feature: feat,
        });
      }
    }
    for (const park of JOHOR_INDUSTRIAL_PARKS) {
      if (`${park.name} ${park.district} ${park.osmName}`.toLowerCase().includes(q)) {
        hits.push({
          kind: 'park',
          id: park.id,
          label: park.name,
          meta: `${park.district} · park`,
          color: park.pilot ? MAP_COLORS.existing : MAP_COLORS.parkFill,
          region: park,
        });
      }
    }
    for (const dist of JOHOR_DISTRICTS) {
      if (`${dist.name} district`.toLowerCase().includes(q)) {
        hits.push({
          kind: 'district',
          id: dist.id,
          label: `${dist.name} District`,
          meta: 'District · DOSM',
          color: MAP_COLORS.districtLine,
          region: dist,
        });
      }
    }
    return hits.slice(0, 8);
  }, [query, all]);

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
  const hasRightPanel = Boolean(selected || selectedDrawn || gis.selectedOsm || gis.selectedRegion || gis.multiSelectMode);
  const scaleLabel = currentZoom < 10.5 ? 'Johor overview' : currentZoom < 13.5 ? 'Regional zones' : 'Building scale';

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
            selectedRegion={gis.selectedRegion}
            multiIds={gis.multiSelectIds}
            multiOsmBuildings={gis.multiOsmBuildings}
            view3d={gis.view3d}
            drawing={drawing}
            draftRing={draft}
            flyTo={flyTo}
            onFeatureClick={onFeatureClick}
            onOsmBuildingClick={onOsmBuildingClick}
            onRegionClick={onRegionClick}
            onMapClick={(p) => setDraft((r) => [...r, p])}
            onMapDoubleClick={finishDrawing}
            onZoomChange={setCurrentZoom}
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
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h1 className="text-[15px] font-semibold text-ink">{t('explore.title')}</h1>
              {!offline && <div className="text-[11px] text-subtle">{scaleLabel} · z{currentZoom.toFixed(1)}</div>}
            </div>
            <button type="button" aria-label="Hide map panel" onClick={() => setPanelOpen(false)} className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-muted hover:bg-surface-sunken" disabled={tourActive}>
              <PanelLeftClose size={16} />
            </button>
          </div>
          <label className="relative block">
            <span className="sr-only">{t('explore.search')}</span>
            <Search size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-subtle" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Johor district, park or site"
              className="h-9 w-full rounded-md border border-border bg-surface-sunken pl-8 pr-3 text-[13px] outline-none focus:border-accent-strong"
            />
          </label>
          {searchResults.length > 0 && (
            <ul className="mt-2 max-h-56 overflow-y-auto" role="listbox" aria-label="Search results">
              {searchResults.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] hover:bg-surface-sunken"
                    onClick={() => {
                      if (r.kind === 'site') focusFeature(r.feature);
                      else focusRegion(r.region);
                      setQuery('');
                    }}
                  >
                    <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: r.color }} />
                    <span className="min-w-0 flex-1 truncate">{r.label}</span>
                    <span className="shrink-0 text-[10px] text-subtle">{r.meta}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {query.trim() && searchResults.length === 0 && (
            <p className="mt-2 text-xs text-subtle">No matching district, industrial park or site. Click any grey OSM building or draw your own boundary.</p>
          )}
        </div>

        <div className="pointer-events-auto flex min-h-0 flex-col overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface shadow-pop xl:rounded-none xl:border-0 xl:shadow-none" data-tour="layers">
          <button type="button" className="flex items-center gap-2 px-3 py-2.5 text-left" aria-expanded={layersOpen} onClick={() => setLayersOpen((v) => !v)}>
            <Layers size={15} className="text-accent-strong" />
            <span className="flex-1 text-[13px] font-semibold text-ink">{t('explore.layers')}</span>
            <span className="text-xs text-subtle">{layersOpen ? 'Hide' : 'Show'}</span>
          </button>
          {layersOpen && (
            <ul className="min-h-0 overflow-y-auto border-t border-border px-2 py-1.5">
              {LAYER_META.filter((l) => role !== 'REGIONAL' || ['districts', 'industrial-parks', 'osm-buildings', 'zones', 'solar-resource'].includes(l.id)).map((l) => (
                <li key={l.id}>
                  <label className={cn('flex items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-[13px]', l.disabled ? 'opacity-55' : 'cursor-pointer hover:bg-surface-sunken')}>
                    <input type="checkbox" className="h-4 w-4 accent-[#d97706]" checked={!l.disabled && gis.layers[l.id]} disabled={l.disabled} onChange={() => gis.toggleLayer(l.id)} />
                    <span className="h-3 w-3 shrink-0 rounded-[3px] border border-black/15" style={{ background: l.color }} />
                    <span className="min-w-0 flex-1 truncate text-ink">{l.label}</span>
                    {l.note && <span className="shrink-0 text-[10px] text-subtle">{l.note}</span>}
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
            DOSM districts &amp; OSM parks/buildings are public boundaries. Dashed outlines = simulated geometry.
          </div>
        </div>
      </aside>

      {/* Top-right multi-scale navigation + Map options */}
      <div className="absolute right-3 top-3 z-20 flex flex-wrap items-center justify-end gap-2">
        <div className="flex items-center rounded-md border border-border bg-surface p-0.5 text-[12px] shadow-pop" role="group" aria-label="Extent navigation">
          <button
            type="button"
            onClick={goJohorOverview}
            aria-pressed={viewScope === 'johor'}
            className={cn('flex items-center gap-1 rounded px-2.5 py-1 font-medium transition-colors', viewScope === 'johor' ? 'bg-ink text-white' : 'text-muted hover:text-ink')}
          >
            <Globe size={13} /> Johor
          </button>
          <button
            type="button"
            onClick={goIndahpura}
            aria-pressed={viewScope === 'indahpura'}
            className={cn('rounded px-2.5 py-1 font-medium transition-colors', viewScope === 'indahpura' ? 'bg-ink text-white' : 'text-muted hover:text-ink')}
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
              kind: 'point',
              center: flyTo && flyTo.kind === 'point' ? flyTo.center : INDUSTRIAL_VIEW.center,
              zoom: flyTo && flyTo.kind === 'point' ? flyTo.zoom : INDUSTRIAL_VIEW.zoom,
              pitch: v === '3d' ? DEFAULT_PITCH_3D : 0,
              bearing: v === '3d' ? DEFAULT_BEARING_3D : 0,
              nonce: Date.now(),
            });
          }}
        />
        <ToolButton label="Fit to selected site" disabled={!selected && !gis.selectedOsm && !gis.selectedRegion} onClick={focusSelected} icon={<LocateFixed size={16} />} />
        <ToolButton label="Johor overview" onClick={goJohorOverview} icon={<Globe size={16} />} />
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
              region={gis.selectedRegion}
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
              onZoomToRegion={focusRegion}
              onExploreParkBuildings={exploreParkBuildings}
              onSelectRegion={focusRegion}
            />
          )}
        </div>
      )}

      {/* Bottom bar: offline + compact notice */}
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
        <span className="rounded-md bg-black/65 px-2.5 py-1 text-[11px] text-[#cbd5e1]">DOSM boundaries · OSM estimates · Simulated demo sites</span>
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
