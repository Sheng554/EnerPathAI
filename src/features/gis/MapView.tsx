/**
 * MapLibre map (FR-004/005/006/007). Pan/zoom/rotate/pitch, layer toggles,
 * click selection, polygon drawing and fly-to. Calls onUnavailable when the
 * network style or WebGL fails so the page can switch to the schematic map
 * (FR-008). Lazy-loaded with the Explore route (NFR-010).
 */
import { useEffect, useRef } from 'react';
import maplibregl, { type GeoJSONSource, type Map as MLMap, type MapLayerMouseEvent } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { LonLat } from '@/domain/geometry/polygon';
import type { MapFeature } from '@/services/contracts/ServiceAdapter';
import type { DrawnSite, LayerId } from '@/stores/gis';
import { BASEMAP_ATTRIBUTION, BASEMAP_STYLE_URL, MAP_COLORS, OSM_BUILDINGS_TILEJSON, STYLE_TIMEOUT_MS } from './mapStyle';

export interface FlyTarget {
  center: LonLat;
  zoom: number;
  pitch?: number;
  bearing?: number;
  nonce: number;
}

export interface MapViewProps {
  center: LonLat;
  zoom: number;
  features: MapFeature[];
  drawnSites: DrawnSite[];
  layers: Record<LayerId, boolean>;
  selectedId: string | null;
  multiIds: string[];
  view3d: boolean;
  drawing: boolean;
  draftRing: LonLat[];
  flyTo: FlyTarget | null;
  callouts: { id: string; anchor: LonLat; title: string; subtitle: string }[];
  onFeatureClick: (id: string | null) => void;
  onMapClick: (lngLat: LonLat) => void;
  onMapDoubleClick: () => void;
  onUnavailable: (reason: string) => void;
}

const FEATURE_LAYERS = ['ep-fill', 'ep-extrude', 'drawn-fill'];

function toFC(features: MapFeature[], drawn: DrawnSite[]) {
  return {
    type: 'FeatureCollection' as const,
    features: [
      ...features.map((f) => ({
        type: 'Feature' as const,
        id: f.id,
        properties: { id: f.id, layer: f.layer, status: f.geometryStatus, height: f.heightM ?? 0, name: f.name },
        geometry: { type: 'Polygon' as const, coordinates: [f.ring] },
      })),
      ...drawn.map((d) => ({
        type: 'Feature' as const,
        id: d.id,
        properties: { id: d.id, layer: 'drawn', status: 'USER', height: 0, name: d.label },
        geometry: { type: 'Polygon' as const, coordinates: [d.ring] },
      })),
    ],
  };
}

export default function MapView(props: MapViewProps) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const loaded = useRef(false);
  const markers = useRef<maplibregl.Marker[]>([]);
  const latest = useRef(props);
  latest.current = props;

  // ── init ────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!container.current) return;
    let map: MLMap;
    try {
      map = new maplibregl.Map({
        container: container.current,
        style: BASEMAP_STYLE_URL,
        center: props.center,
        zoom: props.zoom,
        pitch: props.view3d ? 45 : 0,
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
    map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: BASEMAP_ATTRIBUTION }), 'bottom-right');
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');

    const timeout = window.setTimeout(() => {
      if (!loaded.current) latest.current.onUnavailable('Map style did not load in time (network unavailable).');
    }, STYLE_TIMEOUT_MS);

    map.on('error', (e) => {
      const msg = (e as { error?: Error }).error?.message ?? 'Map error';
      // Before load: basemap failure → fallback. After load: tolerate tile errors.
      if (!loaded.current && !/openfreemap/i.test(msg)) latest.current.onUnavailable(msg);
    });

    map.on('load', () => {
      loaded.current = true;
      window.clearTimeout(timeout);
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

      map.addSource('ep', { type: 'geojson', data: toFC(latest.current.features, latest.current.drawnSites), promoteId: 'id' });
      map.addSource('draft', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });

      const colorByLayer: maplibregl.ExpressionSpecification = [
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
      map.addLayer({
        id: 'ep-fill',
        type: 'fill',
        source: 'ep',
        filter: ['!=', ['get', 'layer'], 'existing-buildings'],
        paint: {
          'fill-color': colorByLayer,
          'fill-opacity': ['match', ['get', 'layer'], 'zones', 0.06, 'solar-resource', 0.1, 'regional-aggregate', 0.25, 0.18],
        },
      });
      map.addLayer({
        id: 'ep-extrude',
        type: 'fill-extrusion',
        source: 'ep',
        filter: ['in', ['get', 'layer'], ['literal', ['existing-buildings', 'proposed-developments']]],
        paint: {
          'fill-extrusion-color': colorByLayer,
          'fill-extrusion-height': ['get', 'height'],
          'fill-extrusion-opacity': 0.8,
        },
      });
      // SIMULATED geometry: dashed outline; user-drawn: dotted white (FR-007).
      map.addLayer({
        id: 'ep-line',
        type: 'line',
        source: 'ep',
        paint: { 'line-color': colorByLayer, 'line-width': 1.6, 'line-dasharray': [3, 2] },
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

      syncAll(map);
    });

    const onClick = (e: MapLayerMouseEvent | maplibregl.MapMouseEvent) => {
      const p = latest.current;
      if (p.drawing) {
        p.onMapClick([e.lngLat.lng, e.lngLat.lat]);
        return;
      }
      const hits = map.queryRenderedFeatures(e.point, { layers: FEATURE_LAYERS.filter((l) => map.getLayer(l)) });
      // Prefer the most specific (smallest) feature under the cursor.
      const ids = hits.map((h) => String(h.properties?.id));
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
      const hits = latest.current.drawing ? [] : map.queryRenderedFeatures(e.point, { layers: FEATURE_LAYERS.filter((l) => map.getLayer(l)) });
      map.getCanvas().style.cursor = latest.current.drawing ? 'crosshair' : hits.length ? 'pointer' : '';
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

  function syncAll(map: MLMap) {
    const p = latest.current;
    (map.getSource('ep') as GeoJSONSource | undefined)?.setData(toFC(p.features, p.drawnSites));
    const vis = (on: boolean) => (on ? 'visible' : 'none');
    const visibleLayers = Object.entries(p.layers).filter(([, v]) => v).map(([k]) => k);
    const filter: maplibregl.FilterSpecification = ['in', ['get', 'layer'], ['literal', [...visibleLayers, 'drawn']]];
    map.setFilter('ep-fill', ['all', ['!=', ['get', 'layer'], 'existing-buildings'], filter]);
    map.setFilter('ep-line', filter);
    map.setFilter('ep-extrude', ['all', ['in', ['get', 'layer'], ['literal', ['existing-buildings', 'proposed-developments']]], filter]);
    if (map.getLayer('ep-extrude')) map.setLayoutProperty('ep-extrude', 'visibility', vis(p.view3d));
    if (map.getLayer('osm-buildings')) map.setLayoutProperty('osm-buildings', 'visibility', vis(p.layers['osm-buildings'] && p.view3d));
    const sel = [p.selectedId, ...p.multiIds].filter(Boolean) as string[];
    map.setFilter('ep-selected', ['in', ['get', 'id'], ['literal', sel]]);
    // Existing buildings in 2D need a fill too.
    if (!p.view3d) map.setFilter('ep-fill', filter);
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
  }, [props.features, props.drawnSites, props.layers, props.selectedId, props.multiIds, props.view3d, props.draftRing]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ pitch: props.view3d ? 50 : 0, bearing: props.view3d ? map.getBearing() : 0, duration: 600 });
  }, [props.view3d]);

  useEffect(() => {
    const map = mapRef.current;
    const f = props.flyTo;
    if (!map || !f) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    map.flyTo({ center: f.center, zoom: f.zoom, pitch: f.pitch ?? map.getPitch(), bearing: f.bearing ?? map.getBearing(), duration: reduce ? 0 : 1600, essential: true });
  }, [props.flyTo]);

  // Callout markers (image-1 style labels)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    markers.current.forEach((m) => m.remove());
    markers.current = props.callouts.map((c) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'ep-callout';
      el.setAttribute('aria-label', `${c.title}. ${c.subtitle}`);
      el.innerHTML = `<span style="display:flex;align-items:center;gap:6px;background:rgba(12,17,15,.88);border:1px solid ${MAP_COLORS.existing};color:#eaffdf;border-radius:8px;padding:4px 8px;font:500 11px/1.25 Inter,system-ui,sans-serif;white-space:nowrap;box-shadow:0 4px 14px rgba(0,0,0,.4)"><span style="width:7px;height:7px;border-radius:99px;background:${MAP_COLORS.existing};box-shadow:0 0 0 3px rgba(124,240,74,.25)"></span><span><strong style="font-weight:600">${escapeHtml(c.title)}</strong><br/><span style="color:#a9c79c">${escapeHtml(c.subtitle)}</span></span></span>`;
      el.style.cssText = 'background:none;border:0;padding:0;cursor:pointer';
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        latest.current.onFeatureClick(c.id);
      });
      return new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, -6] }).setLngLat(c.anchor).addTo(map);
    });
  }, [props.callouts]);

  // Wrapper keeps absolute sizing: maplibre sets position:relative on its own container.
  return (
    <div className="absolute inset-0">
      <div ref={container} className="h-full w-full" role="application" aria-label="Interactive map of Johor demo sites" tabIndex={0} />
    </div>
  );
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch] as string);
}
