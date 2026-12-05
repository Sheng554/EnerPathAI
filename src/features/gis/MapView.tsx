/**
 * MapLibre map (FR-004/005/006/007). Pan/zoom/rotate/pitch, switchable
 * basemap styles, layer toggles, click selection, polygon drawing, factory
 * emphasis and fit-to-bounds. Calls onUnavailable when the network style or
 * WebGL fails so the page can switch to the schematic map (FR-008).
 * Lazy-loaded with the Explore route (NFR-010).
 */
import { useEffect, useRef, useState } from 'react';
import { Hand, Minus, Plus } from 'lucide-react';
import maplibregl, { type GeoJSONSource, type Map as MLMap, type MapLayerMouseEvent } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { LonLat } from '@/domain/geometry/polygon';
import type { MapFeature } from '@/services/contracts/ServiceAdapter';
import type { DrawnSite, LayerId, MapCamera, MapStyleId } from '@/stores/gis';
import { basemap, MAP_COLORS, OSM_BUILDINGS_TILEJSON, STYLE_TIMEOUT_MS } from './mapStyle';

export interface FlyTarget {
  center: LonLat;
  zoom: number;
  pitch?: number;
  bearing?: number;
  /** When set, fit these bounds instead of center/zoom. */
  bounds?: [LonLat, LonLat];
  nonce: number;
}

/** A factory marker on the enterprise map. */
export interface FactoryMarker {
  id: string;
  code: string;
  subtitle: string;
  anchor: LonLat;
  /** selected: the focused factory; normal: visible; dimmed: another factory is focused; hidden: filtered out. */
  emphasis: 'selected' | 'normal' | 'dimmed' | 'hidden';
}

/** Emphasis per map feature: 2 focused, 1 normal, 0 subdued, -1 filtered out. */
export type FeatureEmphasis = Record<string, 2 | 1 | 0 | -1>;

export interface MapViewProps {
  center: LonLat;
  zoom: number;
  initialCamera?: MapCamera | null;
  mapStyle: MapStyleId;
  features: MapFeature[];
  drawnSites: DrawnSite[];
  layers: Record<LayerId, boolean>;
  selectedId: string | null;
  multiIds: string[];
  emphasis: FeatureEmphasis;
  drawing: boolean;
  draftRing: LonLat[];
  flyTo: FlyTarget | null;
  factoryMarkers: FactoryMarker[];
  onFeatureClick: (id: string | null) => void;
  onFactoryClick: (id: string) => void;
  onMapClick: (lngLat: LonLat) => void;
  onMapDoubleClick: () => void;
  onCamera: (c: MapCamera) => void;
  onUnavailable: (reason: string) => void;
}

const FEATURE_LAYERS = ['ep-fill', 'ep-extrude', 'drawn-fill'];
const ROAD_RE = /road|street|highway|motorway|trunk|primary|secondary|tertiary|bridge|tunnel|transportation|path|rail/i;
const BOUNDARY_RE = /boundary|admin/i;
const BUILDING_RE = /building/i;

function toFC(features: MapFeature[], drawn: DrawnSite[], emphasis: FeatureEmphasis) {
  return {
    type: 'FeatureCollection' as const,
    features: [
      ...features.map((f) => ({
        type: 'Feature' as const,
        id: f.id,
        properties: { id: f.id, layer: f.layer, status: f.geometryStatus, height: f.heightM ?? 0, name: f.name, emph: emphasis[f.id] ?? 1 },
        geometry: { type: 'Polygon' as const, coordinates: [f.ring] },
      })),
      ...drawn.map((d) => ({
        type: 'Feature' as const,
        id: d.id,
        properties: { id: d.id, layer: 'drawn', status: 'USER', height: 0, name: d.label, emph: 1 },
        geometry: { type: 'Polygon' as const, coordinates: [d.ring] },
      })),
    ],
  };
}

export default function MapView(props: MapViewProps) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const loaded = useRef(false);
  const styleId = useRef<MapStyleId>(props.mapStyle);
  const markers = useRef<maplibregl.Marker[]>([]);
  const latest = useRef(props);
  latest.current = props;
  const [view, setView] = useState({ bearing: 0, pitch: 0 });
  const [pan, setPan] = useState(false);
  const panOnly = useRef(false);
  panOnly.current = pan;

  // ── init ────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!container.current) return;
    const cam = props.initialCamera;
    const b = basemap(props.mapStyle);
    let map: MLMap;
    try {
      map = new maplibregl.Map({
        container: container.current,
        style: b.url!,
        center: cam?.center ?? props.center,
        zoom: cam?.zoom ?? props.zoom,
        pitch: cam?.pitch ?? (b.threeD ? 50 : 0),
        bearing: cam?.bearing ?? (b.threeD ? -20 : 0),
        maxPitch: 70,
        attributionControl: false,
        doubleClickZoom: false,
      });
    } catch (e) {
      props.onUnavailable(e instanceof Error ? `WebGL unavailable: ${e.message}` : 'WebGL unavailable');
      return;
    }
    mapRef.current = map;
    if (import.meta.env.DEV) (window as unknown as { __epMap?: MLMap }).__epMap = map;
    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'top-right');
    const syncView = () => setView({ bearing: map.getBearing(), pitch: map.getPitch() });
    syncView();
    map.on('rotate', syncView);
    map.on('pitch', syncView);
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');

    const timeout = window.setTimeout(() => {
      if (!loaded.current) latest.current.onUnavailable('Map style did not load in time (network unavailable).');
    }, STYLE_TIMEOUT_MS);

    map.on('error', (e) => {
      const msg = (e as { error?: Error }).error?.message ?? 'Map error';
      // Before load: basemap failure → fallback. After load: tolerate tile errors.
      if (!loaded.current && !/openfreemap/i.test(msg)) latest.current.onUnavailable(msg);
    });

    // Fires on first load and after every setStyle(): overlays are re-added
    // on top of the new basemap, so selection and layers survive.
    map.on('style.load', () => {
      loaded.current = true;
      window.clearTimeout(timeout);
      addOverlays(map);
      applyBasemapTweaks(map);
      syncAll(map);
      // Keep source credits behind the information button instead of a text strip.
      // Wait for source metadata so MapLibre does not immediately reopen it.
      map.once('idle', () => {
        const credits = map.getContainer().querySelector('.maplibregl-ctrl-attrib');
        credits?.classList.remove('maplibregl-compact-show');
        credits?.removeAttribute('open');
      });
    });

    map.on('moveend', () => {
      const c = map.getCenter();
      latest.current.onCamera({ center: [c.lng, c.lat], zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() });
    });

    const onClick = (e: MapLayerMouseEvent | maplibregl.MapMouseEvent) => {
      const p = latest.current;
      if (p.drawing) {
        p.onMapClick([e.lngLat.lng, e.lngLat.lat]);
        return;
      }
      if (panOnly.current) return;
      const hits = map.queryRenderedFeatures(e.point, { layers: FEATURE_LAYERS.filter((l) => map.getLayer(l)) });
      // Prefer the most specific (smallest) feature under the cursor; ignore filtered-out factories.
      const ids = hits.map((h) => String(h.properties?.id)).filter((id) => (p.emphasis[id] ?? 1) >= 0);
      const rank = (id: string) => {
        const f = p.features.find((x) => x.id === id);
        return f?.areaM2 ?? (f ? Number.MAX_SAFE_INTEGER : 0);
      };
      ids.sort((a, b) => rank(a) - rank(b));
      p.onFeatureClick(ids[0] ?? null);
    };
    map.on('click', onClick);
    map.on('dblclick', (e) => {
      if (latest.current.drawing) {
        e.preventDefault();
        latest.current.onMapDoubleClick();
      }
    });
    map.on('mousemove', (e) => {
      const hits = latest.current.drawing || panOnly.current ? [] : map.queryRenderedFeatures(e.point, { layers: FEATURE_LAYERS.filter((l) => map.getLayer(l)) });
      map.getCanvas().style.cursor = latest.current.drawing ? 'crosshair' : panOnly.current ? 'grab' : hits.length ? 'pointer' : '';
    });

    return () => {
      window.clearTimeout(timeout);
      markers.current.forEach((m) => m.remove());
      map.remove();
      mapRef.current = null;
      loaded.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function addOverlays(map: MLMap) {
    if (map.getSource('ep')) return;
    try {
      map.addSource('osm3d', { type: 'vector', url: OSM_BUILDINGS_TILEJSON });
      map.addLayer({
        id: 'osm-buildings',
        type: 'fill-extrusion',
        source: 'osm3d',
        'source-layer': 'building',
        minzoom: 13,
        paint: {
          'fill-extrusion-color': MAP_COLORS.osmBuilding,
          'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 6],
          'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
          'fill-extrusion-opacity': 0.85,
        },
      });
    } catch {
      /* optional context layer */
    }

    const p = latest.current;
    map.addSource('ep', { type: 'geojson', data: toFC(p.features, p.drawnSites, p.emphasis), promoteId: 'id' });
    map.addSource('draft', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });

    const byLayer: maplibregl.ExpressionSpecification = [
      'match',
      ['get', 'layer'],
      'existing-buildings', MAP_COLORS.existing,
      'development-plots', MAP_COLORS.plot,
      'proposed-developments', MAP_COLORS.proposed,
      'zones', MAP_COLORS.zone,
      'solar-resource', MAP_COLORS.solar,
      'regional-aggregate', MAP_COLORS.regional,
      'drawn', MAP_COLORS.drawn,
      '#cccccc',
    ];
    // Subdued features keep their shape but lose their colour.
    const color: maplibregl.ExpressionSpecification = ['case', ['<=', ['get', 'emph'], 0], MAP_COLORS.dimmed, byLayer];
    map.addLayer({
      id: 'ep-fill',
      type: 'fill',
      source: 'ep',
      filter: ['!=', ['get', 'layer'], 'existing-buildings'],
      paint: {
        'fill-color': color,
        'fill-opacity': [
          'case',
          ['<', ['get', 'emph'], 0], 0.04,
          ['==', ['get', 'emph'], 0], 0.08,
          ['match', ['get', 'layer'], 'zones', 0.06, 'solar-resource', 0.1, 'regional-aggregate', 0.25, 0.18],
        ],
      },
    });
    map.addLayer({
      id: 'ep-extrude',
      type: 'fill-extrusion',
      source: 'ep',
      filter: ['in', ['get', 'layer'], ['literal', ['existing-buildings', 'proposed-developments']]],
      paint: {
        'fill-extrusion-color': color,
        'fill-extrusion-height': ['get', 'height'],
        'fill-extrusion-opacity': 0.85,
      },
    });
    // SIMULATED geometry: dashed outline; user-drawn: dotted white (FR-007).
    map.addLayer({
      id: 'ep-line',
      type: 'line',
      source: 'ep',
      paint: { 'line-color': color, 'line-width': ['case', ['<', ['get', 'emph'], 0], 0.6, 1.6], 'line-dasharray': [3, 2] },
    });
    map.addLayer({
      id: 'ep-selected',
      type: 'line',
      source: 'ep',
      filter: ['==', ['get', 'id'], ''],
      paint: { 'line-color': MAP_COLORS.selected, 'line-width': 3.5 },
    });
    map.addLayer({ id: 'draft-line', type: 'line', source: 'draft', paint: { 'line-color': '#ffffff', 'line-width': 2, 'line-dasharray': [1, 1] } });
    map.addLayer({ id: 'draft-pts', type: 'circle', source: 'draft', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': 4, 'circle-color': MAP_COLORS.selected, 'circle-stroke-color': '#0c110f', 'circle-stroke-width': 1.5 } });
  }

  /** Style-specific presentation of the basemap's own layers. */
  function applyBasemapTweaks(map: MLMap) {
    if (styleId.current !== 'dark-roads') return;
    for (const l of map.getStyle().layers ?? []) {
      if (l.id.startsWith('ep-') || l.id.startsWith('draft') || l.id === 'osm-buildings') continue;
      try {
        if (BUILDING_RE.test(l.id)) map.setLayoutProperty(l.id, 'visibility', 'none');
        else if (l.type === 'line' && BOUNDARY_RE.test(l.id)) {
          map.setPaintProperty(l.id, 'line-color', '#a98bea');
          map.setPaintProperty(l.id, 'line-opacity', 0.9);
        } else if (l.type === 'line' && ROAD_RE.test(l.id)) {
          map.setPaintProperty(l.id, 'line-color', '#7f9a8e');
          map.setPaintProperty(l.id, 'line-opacity', 0.95);
        }
      } catch {
        /* layer without that property */
      }
    }
  }

  function syncAll(map: MLMap) {
    const p = latest.current;
    if (!map.getSource('ep')) return;
    const threeD = basemap(p.mapStyle).threeD;
    (map.getSource('ep') as GeoJSONSource | undefined)?.setData(toFC(p.features, p.drawnSites, p.emphasis));
    const vis = (on: boolean) => (on ? 'visible' : 'none');
    const visibleLayers = Object.entries(p.layers).filter(([, v]) => v).map(([k]) => k);
    const filter: maplibregl.FilterSpecification = ['in', ['get', 'layer'], ['literal', [...visibleLayers, 'drawn']]];
    map.setFilter('ep-fill', ['all', ['!=', ['get', 'layer'], 'existing-buildings'], filter]);
    map.setFilter('ep-line', filter);
    map.setFilter('ep-extrude', ['all', ['in', ['get', 'layer'], ['literal', ['existing-buildings', 'proposed-developments']]], filter]);
    if (map.getLayer('ep-extrude')) map.setLayoutProperty('ep-extrude', 'visibility', vis(threeD));
    if (map.getLayer('osm-buildings')) map.setLayoutProperty('osm-buildings', 'visibility', vis(p.layers['osm-buildings'] && threeD));
    const sel = [p.selectedId, ...p.multiIds].filter(Boolean) as string[];
    map.setFilter('ep-selected', ['in', ['get', 'id'], ['literal', sel]]);
    // Without extrusions, buildings need a flat fill too.
    if (!threeD) map.setFilter('ep-fill', filter);
    const ring = p.draftRing;
    (map.getSource('draft') as GeoJSONSource | undefined)?.setData({
      type: 'FeatureCollection',
      features: [
        ...(ring.length > 1 ? [{ type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: ring } }] : []),
        ...ring.map((c) => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'Point' as const, coordinates: c } })),
      ],
    });
  }

  // ── sync props → map ────────────────────────────────────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (map && loaded.current) syncAll(map);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.features, props.drawnSites, props.layers, props.selectedId, props.multiIds, props.emphasis, props.draftRing]);

  // Basemap style: swap the style, keep camera; overlays are re-added on style.load.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || styleId.current === props.mapStyle) return;
    const next = basemap(props.mapStyle);
    styleId.current = props.mapStyle;
    // Always rebuild (even for the same document) so tweaks from the previous preset are undone.
    map.setStyle(next.url!, { diff: false });
    map.easeTo({ pitch: next.threeD ? 50 : 0, bearing: next.threeD ? map.getBearing() || -20 : 0, duration: 600 });
  }, [props.mapStyle]);

  useEffect(() => {
    const map = mapRef.current;
    const f = props.flyTo;
    if (!map || !f) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (f.bounds) {
      // Leave room for the left panel and for marker labels, which extend right of their pin.
      const w = map.getContainer().clientWidth;
      const h = map.getContainer().clientHeight;
      const padding = { top: Math.min(110, h * 0.18), bottom: Math.min(90, h * 0.15), left: Math.min(340, w * 0.4), right: Math.min(230, w * 0.28) };
      map.fitBounds(f.bounds, { padding, maxZoom: 15, pitch: f.pitch ?? map.getPitch(), bearing: f.bearing ?? map.getBearing(), duration: reduce ? 0 : 1400 });
      return;
    }
    map.flyTo({ center: f.center, zoom: f.zoom, pitch: f.pitch ?? map.getPitch(), bearing: f.bearing ?? map.getBearing(), duration: reduce ? 0 : 1600, essential: true });
  }, [props.flyTo]);

  // Factory markers: every enterprise factory is labelled; focus subdues others.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    markers.current.forEach((m) => m.remove());
    markers.current = props.factoryMarkers
      .filter((c) => c.emphasis !== 'hidden')
      .map((c) => {
        const sel = c.emphasis === 'selected';
        const dim = c.emphasis === 'dimmed';
        const accent = sel ? MAP_COLORS.selected : MAP_COLORS.existing;
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'ep-callout';
        el.setAttribute('aria-label', `${c.code}. ${c.subtitle}${sel ? '. Selected' : ''}`);
        el.setAttribute('aria-pressed', String(sel));
        el.innerHTML = `<span style="display:flex;align-items:center;gap:6px;background:rgba(12,17,15,${dim ? '.6' : '.9'});border:1px solid ${dim ? '#3b4540' : accent};color:${dim ? '#9aa79f' : '#eaffdf'};border-radius:8px;padding:${sel ? '5px 9px' : '4px 8px'};font:500 11px/1.25 Inter,system-ui,sans-serif;white-space:nowrap;box-shadow:0 4px 14px rgba(0,0,0,.4)"><span style="width:7px;height:7px;border-radius:99px;background:${dim ? '#6b766f' : accent};box-shadow:0 0 0 3px ${dim ? 'transparent' : 'rgba(124,240,74,.25)'}"></span><span><strong style="font-weight:600">${escapeHtml(c.code)}</strong><br/><span style="color:${dim ? '#7d8a82' : '#a9c79c'}">${escapeHtml(c.subtitle)}</span></span></span>`;
        el.style.cssText = `background:none;border:0;padding:0;cursor:pointer;opacity:${dim ? 0.75 : 1};z-index:${sel ? 3 : 1}`;
        el.addEventListener('click', (ev) => {
          ev.stopPropagation();
          latest.current.onFactoryClick(c.id);
        });
        return new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, -6] }).setLngLat(c.anchor).addTo(map);
      });
  }, [props.factoryMarkers]);

  // Wrapper keeps absolute sizing: maplibre sets position:relative on its own container.
  const threeD = view.pitch > 5;
  const ease = (o: maplibregl.EaseToOptions) => mapRef.current?.easeTo({ duration: 500, ...o });
  return (
    <div className="absolute inset-0">
      <div ref={container} className="h-full w-full" role="application" aria-label="Interactive map of enterprise factories" tabIndex={0} />
      {/* Bottom-right navigation: compass with 2D/3D switch, then pan / zoom. */}
      <div className="solar-map-nav" role="toolbar" aria-label="Map navigation">
        <div className="solar-compass">
          <button
            type="button"
            className="solar-compass-ring"
            aria-label="Reset to north"
            title="Reset to north"
            style={{ transform: `rotate(${-view.bearing}deg)` }}
            onClick={() => ease({ bearing: 0 })}
          >
            <span className="solar-compass-needle" />
          </button>
          <button
            type="button"
            className="solar-compass-mode"
            aria-label={threeD ? 'Switch to 2D top-down view' : 'Switch to 3D view'}
            title={threeD ? 'Switch to 2D' : 'Switch to 3D'}
            onClick={() => ease(threeD ? { pitch: 0, bearing: 0 } : { pitch: 55, bearing: view.bearing || -20 })}
          >
            {threeD ? '2D' : '3D'}
          </button>
        </div>
        <div className="solar-map-zoom">
          <button type="button" aria-label="Pan only, no selection" title="Pan" aria-pressed={pan} onClick={() => setPan((v) => !v)}><Hand size={17} /></button>
          <button type="button" aria-label="Zoom out" title="Zoom out" onClick={() => mapRef.current?.zoomOut()}><Minus size={17} /></button>
          <button type="button" aria-label="Zoom in" title="Zoom in" onClick={() => mapRef.current?.zoomIn()}><Plus size={17} /></button>
        </div>
      </div>
    </div>
  );
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch] as string);
}
