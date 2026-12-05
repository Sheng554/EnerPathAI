/**
 * Enterprise factory map (FR-004–FR-009, P03 phase "single enterprise,
 * multi-factory map"). The map is the main entry point: it highlights every
 * factory of the current enterprise, fits to all matching factories, filters
 * and searches them, and opens a selected factory's Studio.
 *
 * Basemap style, analytical layers, filters and selection are independent:
 * changing one never resets the others. Offline uses the schematic map.
 */
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Box,
  Compass,
  Orbit,
  RotateCcw,
  RotateCw,
  Square,
  Trees,
  Building,
  Crosshair,
  Eraser,
  Expand,
  Factory as FactoryIcon,
  Layers,
  LocateFixed,
  MousePointerClick,
  PencilLine,
  PanelLeftClose,
  PanelLeftOpen,
  Scan,
  Search,
  Sun,
  SquareStack,
  WifiOff,
  X,
} from 'lucide-react';
import type { LonLat } from '@/domain/geometry/polygon';
import { fromLocalMetres } from '@/domain/geometry/polygon';
import { validatePolygon } from '@/domain/geometry/polygon';
import { summarisePortfolio } from '@/domain/portfolio/summary';
import {
  ENTERPRISE,
  factoryBounds,
  factoryForFeature,
  filterFactories,
  isFilterActive,
  SOLAR_LABEL,
  STATE_LABEL,
  type Factory,
} from '@/domain/enterprise/factories';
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
import { useFactories } from '@/features/enterprise/useFactories';
import { FactorySummary } from '@/features/enterprise/FactorySummary';
import { SchematicMap } from './SchematicMap';
import { SitePanel } from './SitePanel';
import { BASEMAPS, basemap, MAP_COLORS } from './mapStyle';
import type { CameraCommand, FactoryMarker, FeatureEmphasis, FlyTarget } from './MapView';
import { useSiteDesign, type SiteDesign } from './useSiteDesign';
import { SITE_MIN_ZOOM } from './siteLayer';
import { ACCESS_RAMP } from './siteDesign';

const MapView = lazy(() => import('./MapView'));
const BuildingView = lazy(() => import('./BuildingView'));

/** Analytical layers backed by the existing (synthetic, labelled) map features. */
export const LAYER_META: { id: LayerId; label: string; color: string; note?: string; disabled?: boolean }[] = [
  { id: 'existing-buildings', label: 'Existing buildings', color: MAP_COLORS.existing },
  { id: 'development-plots', label: 'Development plots', color: MAP_COLORS.plot },
  { id: 'proposed-developments', label: 'Proposed developments', color: MAP_COLORS.proposed },
  { id: 'zones', label: 'Industrial zones (schematic)', color: MAP_COLORS.zone },
  { id: 'solar-resource', label: 'Solar potential', color: MAP_COLORS.solar, note: 'Demo / assumed' },
  { id: 'osm-buildings', label: 'OSM building context', color: '#5b6b62', note: '3D style only' },
  { id: 'land-use', label: 'Land use', color: '#8aa', note: 'No authorised source', disabled: true },
  { id: 'flood', label: 'Flood risk', color: '#5af', note: 'No authorised source', disabled: true },
];

/** Datasets requested for the map that have no authorised source yet. Never shown with invented values. */
const UNAVAILABLE_DATASETS: { label: string; reason: string }[] = [
  { label: 'Population', reason: 'No authorised population dataset loaded' },
  { label: 'Energy demand', reason: 'Needs assessed evidence per factory; not mapped' },
];

const ZOOM: Record<Factory['state'], number> = { EXISTING: 16, PLANNED: 15 };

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
  const factories = useFactories();
  const enterprise = factories.length > 0;

  const features = useAsync((_s) => services.getMapFeatures({ role }), [role]);
  const defaults = useAsync((_s) => services.getMapDefaults(), []);
  const [unavailable, setUnavailable] = useState<string | null>(null);
  const offline = forceOffline || !!unavailable;

  const [drawing, setDrawing] = useState(false);
  const [draft, setDraft] = useState<LonLat[]>([]);
  const [drawError, setDrawError] = useState<string | null>(null);
  const [flyTo, setFlyTo] = useState<FlyTarget | null>(null);
  const [focus, setFocus] = useState<LonLat | null>(null);
  const [createFrom, setCreateFrom] = useState<DrawnSite | null>(null);
  const [layersOpen, setLayersOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const [toolsOpen, setToolsOpen] = useState(false);
  const tourActive = useSession((s) => s.tourActive);
  const showPanel = panelOpen || tourActive;
  const buildingSite = params.get('building');

  const all = useMemo(() => features.data ?? [], [features.data]);
  const byId = useMemo(() => new Map(all.map((x) => [x.id, x])), [all]);
  const filter = gis.factoryFilter;
  const matching = useMemo(() => filterFactories(factories, filter), [factories, filter]);
  const matchingIds = useMemo(() => new Set(matching.map((x) => x.id)), [matching]);
  const selectedFactory = factories.find((x) => x.id === gis.selectedFactoryId) ?? null;
  const selected = gis.selectedFeatureId ? byId.get(gis.selectedFeatureId) ?? null : null;
  const selectedDrawn = gis.selectedFeatureId ? gis.drawnSites.find((d) => d.id === gis.selectedFeatureId) ?? null : null;
  // 3D environment: factory models + roof design (Factory 01/02 geometry; Factory 03 model only).
  const siteDesigns = useSiteDesign(factories, all, selectedFactory?.id ?? null);
  const visibleSites = useMemo(() => siteDesigns.filter((x) => matchingIds.has(x.factoryId)), [siteDesigns, matchingIds]);
  const siteSpecs = useMemo(() => visibleSites.map((x) => x.spec), [visibleSites]);
  const modelFeatureIds = useMemo(() => visibleSites.filter((x) => x.spec.modelUrl).map((x) => x.featureId), [visibleSites]);
  const selectedDesign = selectedFactory ? (siteDesigns.find((x) => x.factoryId === selectedFactory.id) ?? null) : null;
  const [zoom, setZoom] = useState<number>(gis.camera?.zoom ?? 0);
  const [camCmd, setCamCmd] = useState<(CameraCommand & { nonce: number }) | null>(null);
  const [orbiting, setOrbiting] = useState(false);
  const [treeCount, setTreeCount] = useState(0);
  const cam = (c: CameraCommand) => setCamCmd({ ...c, nonce: Date.now() });
  // 3D environment boundary: every enterprise factory (not just filtered ones), plus ~2 km of context.
  const enterpriseBounds = useMemo<[LonLat, LonLat] | null>(() => {
    const b = factoryBounds(factories);
    if (!b) return null;
    const pad = 0.02;
    return [[b[0][0] - pad, b[0][1] - pad], [b[1][0] + pad, b[1][1] + pad]];
  }, [factories]);
  const d = defaults.data;
  const style = basemap(gis.mapStyle);

  // Emphasis: focused factory bright, other factories subdued, filtered-out factories ghosted.
  const emphasis = useMemo<FeatureEmphasis>(() => {
    const out: FeatureEmphasis = {};
    for (const fac of factories) {
      for (const fid of fac.featureIds) {
        out[fid] = !matchingIds.has(fac.id) ? -1 : selectedFactory ? (fac.id === selectedFactory.id ? 2 : 0) : 1;
      }
    }
    return out;
  }, [factories, matchingIds, selectedFactory]);

  const factoryMarkers = useMemo<FactoryMarker[]>(
    () =>
      factories.map((fac) => ({
        id: fac.id,
        code: fac.code,
        subtitle: `${STATE_LABEL[fac.state]} · ${fac.solar === 'INSTALLED' ? 'solar installed' : 'no solar'}${fac.provenance === 'SYNTHETIC_DEMO' ? ' · demo record' : ''}`,
        anchor: fac.anchor,
        emphasis: !matchingIds.has(fac.id) ? 'hidden' : selectedFactory ? (fac.id === selectedFactory.id ? 'selected' : 'dimmed') : 'normal',
      })),
    [factories, matchingIds, selectedFactory],
  );

  const fly = useCallback(
    (center: LonLat, zoom: number) => {
      setFlyTo({ center, zoom, pitch: style.threeD ? 55 : 0, bearing: style.threeD ? -20 : 0, nonce: Date.now() });
      setFocus(zoom >= 14 ? center : null);
    },
    [style.threeD],
  );

  /** "All factories": clear the focus and fit the camera to every matching factory. */
  const fitAll = useCallback(
    (list: Factory[] = matching) => {
      gis.selectFactory(null);
      const b = factoryBounds(list);
      setFocus(null);
      if (!b) return;
      if (list.length === 1) return fly(list[0].anchor, ZOOM[list[0].state]);
      setFlyTo({ center: list[0].anchor, zoom: 11, bounds: b, pitch: style.threeD ? 45 : 0, bearing: style.threeD ? -15 : 0, nonce: Date.now() });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [matching, style.threeD, fly],
  );

  /** Fly to a factory's roof (3D environment), framing the building at an oblique angle. */
  const zoomToRoof = (site: SiteDesign) => {
    const centre = fromLocalMetres([[site.spec.width / 2, -site.spec.depth / 2]], site.spec.origin)[0];
    // Fit the building into the screen gap left between the side panels.
    const mapW = (document.querySelector('[data-tour="map"]') as HTMLElement | null)?.clientWidth ?? window.innerWidth;
    let left = showPanel ? 320 : 0;
    let right = 350;
    if (mapW - left - right < 320) left = right = 0; // too narrow: centre on the whole map
    const avail = Math.max(240, mapW - left - right);
    const diag = Math.hypot(site.spec.width, site.spec.depth) * 1.25;
    const mpp = diag / (avail * 0.85);
    const zoomFit = Math.log2((156543.03 * Math.cos((centre[1] * Math.PI) / 180)) / mpp);
    const zoom = Math.min(18.6, Math.max(16.5, zoomFit));
    setFlyTo({ center: centre, zoom, pitch: 58, bearing: -28, padding: { top: 60, bottom: 60, left, right }, nonce: Date.now() });
    setFocus(centre);
  };

  const focusFactory = (fac: Factory, featureId?: string | null) => {
    gis.selectFactory(fac.id, featureId ?? fac.featureIds[0] ?? null);
    const site = siteDesigns.find((x) => x.factoryId === fac.id);
    if (style.threeD && !offline && site) return zoomToRoof(site);
    fly(fac.anchor, ZOOM[fac.state]);
  };

  // First visit (no saved camera): open on all enterprise factories.
  const fitted = useRef(false);
  useEffect(() => {
    if (fitted.current || !d || !factories.length || features.status !== 'success') return;
    fitted.current = true;
    if (!gis.camera) fitAll(factories);
    else if (offline && selectedFactory) setFocus(selectedFactory.anchor);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d, factories, features.status]);

  const onFeatureClick = (id: string | null) => {
    if (drawing) return;
    if (!id) return gis.multiSelectMode ? undefined : gis.clearSelection();
    if (gis.multiSelectMode) return gis.toggleMulti(id);
    const fac = factoryForFeature(factories, id);
    if (fac) return gis.selectFactory(fac.id, id);
    gis.selectFactory(null);
    gis.select(id);
  };

  const onFactoryClick = (id: string) => {
    const fac = factories.find((x) => x.id === id);
    if (fac) focusFactory(fac);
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

  const multi = useMemo(() => {
    const picks = gis.multiSelectIds.map((id) => byId.get(id) ?? gis.drawnSites.find((x) => x.id === id)).filter(Boolean) as (MapFeature | DrawnSite)[];
    return summarisePortfolio(
      picks.map((p) => ('layer' in p ? { siteId: p.siteId ?? p.id, areaM2: p.areaM2, annualDemandKwh: null } : { siteId: p.id, areaM2: p.areaM2, annualDemandKwh: null })),
    );
  }, [gis.multiSelectIds, byId, gis.drawnSites]);

  const closeBuilding = () => setParams((p) => (p.delete('building'), p));
  const openBuilding = (siteId: string) => setParams((p) => (p.set('building', siteId), p));
  const rightPanel = !!(selectedFactory || selected || selectedDrawn || gis.multiSelectMode);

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
          emphasis={emphasis}
          factoryMarkers={factoryMarkers}
          focus={focus}
          drawing={drawing}
          draftRing={draft}
          onFeatureClick={onFeatureClick}
          onFactoryClick={onFactoryClick}
          onMapClick={(p) => setDraft((r) => [...r, p])}
          onMapDoubleClick={finishDrawing}
        />
      ) : (
        <Suspense fallback={<div className="absolute inset-0 grid place-items-center text-sm text-[#87938b]">{t('common.loading')}</div>}>
          <MapView
            center={d.center}
            zoom={d.zoom}
            initialCamera={gis.camera}
            mapStyle={style.id}
            features={all}
            drawnSites={gis.drawnSites}
            layers={gis.layers}
            selectedId={gis.selectedFeatureId}
            multiIds={gis.multiSelectIds}
            emphasis={emphasis}
            drawing={drawing}
            draftRing={draft}
            flyTo={flyTo}
            factoryMarkers={factoryMarkers}
            onFeatureClick={onFeatureClick}
            onFactoryClick={onFactoryClick}
            onMapClick={(p) => setDraft((r) => [...r, p])}
            onMapDoubleClick={finishDrawing}
            onCamera={gis.setCamera}
            onUnavailable={setUnavailable}
            sites={siteSpecs}
            siteOptions={gis.siteDesign}
            modelFeatureIds={modelFeatureIds}
            onZoom={setZoom}
            hideMarkerIds={zoom >= 17 && gis.siteDesign.models ? visibleSites.filter((x) => x.spec.modelUrl).map((x) => x.factoryId) : []}
            cameraCommand={camCmd}
            maxBounds={style.threeD ? enterpriseBounds : null}
            onOrbitChange={setOrbiting}
            onSceneryCount={setTreeCount}
          />
        </Suspense>
      )}

      {/* Left panel: enterprise factories, map style, layers */}
      {!showPanel && (
        <button type="button" aria-label="Show map panel" onClick={() => setPanelOpen(true)} className="absolute left-3 top-3 z-10 flex h-9 items-center gap-2 rounded-md border border-border bg-surface px-3 text-[13px] text-ink shadow-pop">
          <PanelLeftOpen size={16} /> {enterprise ? 'Factories' : t('explore.title')}
        </button>
      )}
      <aside aria-label="Map panel" className={cn('absolute left-3 top-3 bottom-14 z-10 flex w-[300px] max-w-[calc(100%-24px)] flex-col overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface shadow-pop max-md:bottom-[45%]', !showPanel && 'hidden')}>
        <div className="border-b border-border p-3">
          <div className="mb-2 flex items-start justify-between gap-2">
            <div className="min-w-0">
              {enterprise ? (
                <>
                  <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-subtle">
                    <Building size={12} /> Enterprise
                    <span className="rounded bg-sim-soft px-1 text-[10px] normal-case tracking-normal text-sim">Demo</span>
                  </div>
                  <h1 className="truncate text-[15px] font-semibold text-ink">{ENTERPRISE.name}</h1>
                </>
              ) : (
                <h1 className="text-[15px] font-semibold text-ink">{t('explore.title')}</h1>
              )}
            </div>
            <button type="button" aria-label="Hide map panel" onClick={() => setPanelOpen(false)} className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-muted hover:bg-surface-sunken" disabled={tourActive}>
              <PanelLeftClose size={16} />
            </button>
          </div>

          {enterprise && (
            <>
              <label className="relative block">
                <span className="sr-only">Search factories</span>
                <Search size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-subtle" />
                <input
                  type="search"
                  value={filter.query}
                  onChange={(e) => gis.setFactoryFilter({ query: e.target.value })}
                  placeholder="Search factories"
                  className="h-9 w-full rounded-md border border-border bg-surface-sunken pl-8 pr-3 text-[13px] outline-none focus:border-accent-strong"
                />
              </label>
              <div className="mt-2 flex flex-col gap-1.5">
                <SegmentedControl
                  label="Factory status"
                  size="sm"
                  value={filter.state}
                  options={[
                    { value: 'ALL', label: 'All' },
                    { value: 'EXISTING', label: 'Existing' },
                    { value: 'PLANNED', label: 'Planned' },
                  ]}
                  onChange={(v) => gis.setFactoryFilter({ state: v })}
                />
                <SegmentedControl
                  label="Solar status"
                  size="sm"
                  value={filter.solar}
                  options={[
                    { value: 'ALL', label: 'Any solar' },
                    { value: 'INSTALLED', label: 'Installed' },
                    { value: 'NOT_INSTALLED', label: 'Not installed' },
                  ]}
                  onChange={(v) => gis.setFactoryFilter({ solar: v })}
                />
              </div>
            </>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {enterprise && (
            <section aria-label="Factories" className="border-b border-border p-2">
              <div className="flex items-center justify-between px-1.5 pb-1.5">
                <span className="text-[12px] text-muted" role="status" aria-live="polite">
                  {matching.length} of {factories.length} factories
                </span>
                <button
                  type="button"
                  onClick={() => fitAll()}
                  disabled={!matching.length}
                  aria-pressed={!selectedFactory}
                  className={cn('inline-flex h-7 items-center gap-1 rounded-md px-2 text-[12px] font-medium disabled:opacity-40', !selectedFactory ? 'bg-accent-soft text-accent-strong' : 'text-ink hover:bg-surface-sunken')}
                >
                  <Scan size={13} /> All factories
                </button>
              </div>
              {matching.length === 0 ? (
                <div className="rounded-lg bg-surface-sunken px-3 py-4 text-center text-[12.5px] text-muted">
                  <p className="font-medium text-ink">No factories match these filters.</p>
                  <button type="button" className="mt-1.5 font-medium text-accent-strong underline" onClick={gis.resetFactoryFilter}>
                    Clear filters
                  </button>
                </div>
              ) : (
                <ul className="space-y-1">
                  {matching.map((fac) => {
                    const on = fac.id === selectedFactory?.id;
                    return (
                      <li key={fac.id}>
                        <button
                          type="button"
                          aria-pressed={on}
                          onClick={() => focusFactory(fac)}
                          className={cn('flex w-full items-start gap-2.5 rounded-lg px-2 py-2 text-left', on ? 'bg-accent-soft' : 'hover:bg-surface-sunken', selectedFactory && !on && 'opacity-70')}
                        >
                          <FactoryIcon size={15} className={cn('mt-0.5 shrink-0', on ? 'text-accent-strong' : 'text-subtle')} />
                          <span className="min-w-0 flex-1">
                            <span className="block text-[13px] font-semibold text-ink">{fac.code}</span>
                            <span className="block truncate text-[11.5px] text-muted">
                              {STATE_LABEL[fac.state]} · {SOLAR_LABEL[fac.solar]}
                              {fac.provenance === 'SYNTHETIC_DEMO' ? ' · demo record' : ''}
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              {isFilterActive(filter) && matching.length > 0 && (
                <button type="button" className="mt-1 px-1.5 text-[12px] font-medium text-accent-strong underline" onClick={gis.resetFactoryFilter}>
                  Clear filters
                </button>
              )}
            </section>
          )}

          {/* Basemap style (presentation only) */}
          <section aria-label="Map style" className="border-b border-border p-3">
            <h2 className="mb-1.5 text-[12px] font-semibold text-ink">Map style</h2>
            <div role="radiogroup" aria-label="Map style" className="grid grid-cols-2 gap-1">
              {BASEMAPS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  role="radio"
                  aria-checked={style.id === b.id}
                  disabled={!!b.unavailable || offline}
                  title={b.unavailable ?? b.description}
                  onClick={() => {
                    gis.setMapStyle(b.id);
                    // Entering the 3D environment with a factory selected: go straight to its site.
                    if (b.threeD && !style.threeD && selectedDesign) zoomToRoof(selectedDesign);
                  }}
                  className={cn(
                    'rounded-md border px-2 py-1.5 text-left text-[12px] disabled:cursor-not-allowed disabled:opacity-50',
                    style.id === b.id ? 'border-accent-strong bg-accent-soft font-medium text-ink' : 'border-border text-muted hover:bg-surface-sunken',
                  )}
                >
                  {b.label}
                  {b.unavailable && <span className="block text-[10px] leading-tight text-subtle">Unavailable</span>}
                </button>
              ))}
            </div>
            {BASEMAPS.filter((b) => b.unavailable).map((b) => (
              <p key={b.id} className="mt-1.5 text-[11px] leading-snug text-subtle">
                {b.label}: {b.unavailable}
              </p>
            ))}
            {style.threeD && !offline && (
              <fieldset className="mt-2.5">
                <legend className="mb-1 text-[11.5px] font-medium text-ink">3D site design</legend>
                <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[12px] text-muted">
                  {(
                    [
                      ['models', 'Hi3D models'],
                      ['solarAccess', 'Solar access'],
                      ['panels', 'Panels'],
                      ['dimensions', 'Dimensions'],
                      ['scenery', '3D scenery'],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="flex items-center gap-1.5">
                      <input type="checkbox" className="accent-[var(--color-accent-strong)]" checked={gis.siteDesign[key]} onChange={(e) => gis.setSiteDesign({ [key]: e.target.checked })} />
                      {label}
                    </label>
                  ))}
                </div>
                <p className="mt-1 text-[10.5px] leading-snug text-subtle">Shown from zoom {SITE_MIN_ZOOM}. Select a factory to zoom to its roof.</p>
              </fieldset>
            )}
          </section>

          {/* Analytical layers (independent from style) */}
          <section data-tour="layers">
            <button type="button" className="flex w-full items-center gap-2 px-3 py-2.5 text-left" aria-expanded={layersOpen} onClick={() => setLayersOpen((v) => !v)}>
              <Layers size={15} className="text-accent-strong" />
              <span className="flex-1 text-[13px] font-semibold text-ink">{t('explore.layers')}</span>
              <span className="text-xs text-subtle">{layersOpen ? 'Hide' : 'Show'}</span>
            </button>
            {layersOpen && (
              <ul className="border-t border-border px-2 py-1.5">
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
                {UNAVAILABLE_DATASETS.map((u) => (
                  <li key={u.label}>
                    <div className="flex items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-[13px] opacity-50" title={u.reason}>
                      <input type="checkbox" className="h-4 w-4" disabled checked={false} readOnly aria-label={`${u.label} (unavailable)`} />
                      <span className="h-3 w-3 shrink-0 rounded-[3px] border border-dashed border-subtle" />
                      <span className="min-w-0 flex-1 truncate text-ink">{u.label}</span>
                      <span className="text-[10px] text-subtle">Unavailable</span>
                    </div>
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
              Dashed outlines = simulated geometry. Population and energy demand have no authorised dataset, so no values are drawn. Changing style, layers or filters keeps your factory selection.
            </div>
          </section>
        </div>
      </aside>

      {/* Toolbar */}
      <button type="button" aria-expanded={toolsOpen} aria-controls="map-tools" onClick={() => setToolsOpen((v) => !v)} className="absolute right-3 top-3 z-20 flex h-9 items-center gap-2 rounded-md border border-border bg-surface px-3 text-[13px] font-medium text-ink shadow-pop">
        <Layers size={15} /> Map tools
      </button>
      <div id="map-tools" className={cn('absolute right-3 top-14 z-20 flex max-w-[calc(100%-24px)] flex-wrap items-center gap-1 rounded-md border border-border bg-surface p-1 shadow-pop', !toolsOpen && 'hidden')} role="toolbar" aria-label="Map tools">
        <ToolButton label="Fit to selected factory" disabled={!selectedFactory && !selected} onClick={() => (selectedFactory ? focusFactory(selectedFactory) : selected && fly(selected.anchor, 15))} icon={<LocateFixed size={16} />} />
        <ToolButton label="All factories" onClick={() => fitAll()} icon={<Scan size={16} />} />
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

      {/* 3D site design: KPI bar (size / production / offset / access) and solar-access legend */}
      {style.threeD && !offline && selectedDesign?.kpis && zoom >= SITE_MIN_ZOOM && (
        <div role="status" aria-label="Site design summary" className="absolute left-1/2 top-3 z-10 hidden -translate-x-1/2 items-stretch divide-x divide-border rounded-md border border-border bg-surface text-ink shadow-pop xl:flex">
          {[
            ['Size', `${selectedDesign.kpis.kwp.toLocaleString(undefined, { maximumFractionDigits: 1 })} kWp`],
            ['Production', `${Math.round(selectedDesign.kpis.annualKwh / 1000).toLocaleString()} MWh/yr`],
            ['Offset', `${(selectedDesign.kpis.offset * 100).toFixed(1)}%`],
            ['Solar access', selectedDesign.access == null ? '-' : `${(selectedDesign.access * 100).toFixed(1)}%`],
          ].map(([k, v]) => (
            <div key={k} className="px-3 py-1.5">
              <div className="text-[10px] uppercase tracking-wide text-subtle">{k}</div>
              <div className="text-[13px] font-semibold tabular-nums">{v}</div>
            </div>
          ))}
          <div className="flex items-center px-2.5 text-[10.5px] leading-tight text-subtle">
            Assumed yield
            <br />
            modelled shading
          </div>
        </div>
      )}
      {style.threeD && !offline && zoom >= SITE_MIN_ZOOM && (gis.siteDesign.scenery || (gis.siteDesign.solarAccess && visibleSites.some((x) => x.spec.design?.grid))) && (
        <div className="absolute bottom-[104px] left-1/2 z-10 max-w-[calc(100%-24px)] -translate-x-1/2 rounded-md border border-border bg-surface px-2.5 py-1.5 text-[11px] text-muted shadow-pop">
          {gis.siteDesign.solarAccess && visibleSites.some((x) => x.spec.design?.grid) && (
          <>
          <div className="flex items-center gap-1.5">
            <Sun size={12} className="text-warning" /> Modelled solar access (geometric)
          </div>
          <div className="mt-1 flex items-center gap-1">
            <span>100%</span>
            <span className="flex h-2 w-32 overflow-hidden rounded-sm" aria-hidden>
              {ACCESS_RAMP.map((c) => (
                <span key={c} className="flex-1" style={{ background: c }} />
              ))}
            </span>
            <span>85% or less</span>
          </div>
          </>
          )}
          {gis.siteDesign.scenery && (
            <div className="mt-1 flex items-center gap-1.5 first:mt-0" title="Palms stand on OSM orchard/plantation polygons and trees on OSM wood, park, grass and along OSM roads; their exact positions are generated. The yard, cars and trucks around each factory are illustrative only.">
              <Trees size={12} className="text-success" />
              <span>
                Scenery: {treeCount ? `${treeCount.toLocaleString()} ` : ''}Hi3D props · buildings on real Overture Maps footprints (© OpenStreetMap contributors, Microsoft, Google; type and model illustrative) · trees and vehicles on OSM vegetation and roads, positions generated
              </span>
            </div>
          )}
        </div>
      )}

      {/* 3D view controls: 2D/3D, rotate, orbit, north */}
      {style.threeD && !offline && (
        <div role="toolbar" aria-label="3D view" className="absolute bottom-14 left-1/2 z-10 flex -translate-x-1/2 items-center gap-0.5 rounded-md border border-border bg-surface p-1 shadow-pop">
          <ViewButton label="2D top view" onClick={() => cam({ kind: 'top' })} icon={<Square size={15} />} text="2D" />
          <ViewButton label="3D tilted view" onClick={() => cam({ kind: 'tilt' })} icon={<Box size={15} />} text="3D" />
          <span className="mx-0.5 h-5 w-px bg-border" aria-hidden />
          <ViewButton label="Rotate left 45°" onClick={() => cam({ kind: 'rotate', deg: -45 })} icon={<RotateCcw size={15} />} />
          <ViewButton label="Rotate right 45°" onClick={() => cam({ kind: 'rotate', deg: 45 })} icon={<RotateCw size={15} />} />
          <ViewButton label={orbiting ? 'Stop orbit' : 'Orbit around the view'} active={orbiting} onClick={() => cam({ kind: 'orbit', on: !orbiting })} icon={<Orbit size={15} />} text={orbiting ? 'Stop' : 'Orbit'} />
          <ViewButton label="Face north" onClick={() => cam({ kind: 'north' })} icon={<Compass size={15} />} />
        </div>
      )}

      {/* 3D environment, zoomed out: say where the 3D detail is */}
      {style.threeD && !offline && zoom < SITE_MIN_ZOOM && !drawing && (
        <div role="status" className="absolute left-1/2 top-3 z-10 flex max-w-[calc(100%-24px)] -translate-x-1/2 items-center gap-2 rounded-md border border-border bg-surface px-3 py-1.5 text-[12px] text-muted shadow-pop">
          <Box size={14} className="shrink-0 text-accent-strong" />
          <span>Zoom in to see factories, trees and roof designs in 3D</span>
          {(selectedDesign ?? visibleSites[0]) && (
            <button type="button" className="shrink-0 font-medium text-accent-strong underline" onClick={() => {
              const site = selectedDesign ?? visibleSites[0];
              const fac = factories.find((x) => x.id === site.factoryId);
              if (fac) focusFactory(fac);
            }}>
              Show {factories.find((x) => x.id === (selectedDesign ?? visibleSites[0]).factoryId)?.code ?? 'factory'}
            </button>
          )}
        </div>
      )}

      {/* Right panel */}
      {rightPanel && (
        <div className="absolute right-3 top-14 bottom-14 z-10 w-[332px] max-w-[calc(100%-24px)] max-md:inset-x-3 max-md:top-auto max-md:bottom-28 max-md:h-[40%] max-md:w-auto">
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
          ) : selectedFactory ? (
            <FactorySummary
              factory={selectedFactory}
              onClose={() => gis.clearSelection()}
              design={selectedDesign}
              onZoomRoof={selectedDesign && style.threeD && !offline ? () => zoomToRoof(selectedDesign) : undefined}
            />
          ) : (
            <SitePanel feature={selected} drawn={selectedDrawn} onClose={() => gis.select(null)} onOpenBuilding={openBuilding} onCreateFromDrawn={setCreateFrom} onRemoveDrawn={gis.removeDrawnSite} />
          )}
        </div>
      )}

      {/* Bottom bar: offline + provenance */}
      <div className={cn('absolute bottom-3 left-3 right-3 z-10 flex flex-wrap items-center gap-2 max-md:bottom-2', showPanel && 'md:left-[316px]', rightPanel && 'lg:right-[348px]')}>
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
        <span className="rounded-md bg-black/60 px-3 py-1.5 text-[11px] text-[#c8d3cb]">Demo enterprise and factories are synthetic · locations approximate · not cadastral</span>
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

      {/* Read-only building preview for non-factory sites */}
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
      className={cn('grid h-9 w-9 place-items-center rounded-sm text-ink transition-colors disabled:opacity-40', active ? 'bg-accent text-accent-ink' : 'hover:bg-surface-sunken')}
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
      title="Add drawn site to your enterprise"
      description={site ? `${site.label} · ${f.number(site.areaM2)} m² (planar estimate)` : undefined}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" icon={<Box size={15} />} onClick={() => onCreate(name, mode)}>
            Add and start assessment
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <TextInput label="Site name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Kulai warehouse rooftop" />
        <SegmentedControl
          label="Factory state"
          value={mode}
          options={[
            { value: 'EXISTING', label: 'Existing building' },
            { value: 'FUTURE', label: 'Planned development' },
          ]}
          onChange={setMode}
        />
        <p className="text-xs text-muted">No data is invented: the new site starts with every field unknown.</p>
      </div>
    </Dialog>
  );
}

function ViewButton({ label, onClick, icon, text, active }: { label: string; onClick: () => void; icon: React.ReactNode; text?: string; active?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      onClick={onClick}
      className={cn('inline-flex h-8 items-center gap-1 rounded px-2 text-[12px] font-medium', active ? 'bg-accent-soft text-ink' : 'text-muted hover:bg-surface-sunken hover:text-ink')}
    >
      {icon}
      {text && <span>{text}</span>}
    </button>
  );
}
