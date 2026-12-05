/**
 * MapLibre map (FR-004/005/006/007). Pan/zoom/rotate/pitch, layer toggles,
 * real OSM 2D/3D building footprints & selection, polygon drawing and fly-to.
 * Calls onUnavailable when the network style or WebGL fails so the page can
 * switch to the schematic map (FR-008). Lazy-loaded with Explore (NFR-010).
 */
import { useEffect, useRef } from 'react';
import maplibregl, { type GeoJSONSource, type Map as MLMap, type MapLayerMouseEvent } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  centroid,
  geometryAnchor,
  geometryAreaM2,
  largestOuterRing,
  type LonLat,
} from '@/domain/geometry/polygon';
import type { MapFeature } from '@/services/contracts/ServiceAdapter';
import type { DrawnSite, LayerId, OsmBuildingSelection } from '@/stores/gis';
import {
  BASEMAP_ATTRIBUTION,
  BASEMAP_STYLE_URL,
  DEFAULT_BEARING_3D,
  DEFAULT_PITCH_3D,
  MAP_COLORS,
  OSM_BUILDINGS_TILEJSON,
  STYLE_TIMEOUT_MS,
} from './mapStyle';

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
  pitch?: number;
  bearing?: number;
  features: MapFeature[];
  drawnSites: DrawnSite[];
  layers: Record<LayerId, boolean>;
  selectedId: string | null;
  selectedOsm: OsmBuildingSelection | null;
  multiIds: string[];
  multiOsmIds: (number | string)[];
  view3d: boolean;
  drawing: boolean;
  draftRing: LonLat[];
  flyTo: FlyTarget | null;
  onFeatureClick: (id: string | null) => void;
  onOsmBuildingClick: (building: OsmBuildingSelection) => void;
  onMapClick: (lngLat: LonLat) => void;
  onMapDoubleClick: () => void;
  onUnavailable: (reason: string) => void;
}

const EP_HIT_LAYERS = ['ep-anchors', 'ep-fill', 'ep-extrude', 'drawn-fill'];
const OSM_HIT_LAYERS = ['osm-buildings-3d', 'osm-buildings-2d'];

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

function toAnchorsFC(features: MapFeature[], layers: Record<LayerId, boolean>) {
  const anchorIds = new Set(['FEAT-BUILDING-A', 'FEAT-PLOT-B']);
  return {
    type: 'FeatureCollection' as const,
    features: features
      .filter((f) => layers[f.layer as LayerId] !== false && (anchorIds.has(f.id) || f.layer === 'regional-aggregate'))
      .map((f) => ({
        type: 'Feature' as const,
        id: f.id,
        properties: { id: f.id, layer: f.layer },
        geometry: { type: 'Point' as const, coordinates: f.anchor },
      })),
  };
}

function toLabelsFC(
  features: MapFeature[],
  drawn: DrawnSite[],
  layers: Record<LayerId, boolean>,
  selectedId: string | null,
  selectedOsm: OsmBuildingSelection | null,
  zoom: number,
) {
  const items: {
    type: 'Feature';
    properties: { id: string; label: string; kind: string; sortKey: number };
    geometry: { type: 'Point'; coordinates: LonLat };
  }[] = [];

  if (selectedOsm && layers['osm-buildings']) {
    const areaTxt = selectedOsm.areaM2 != null ? `~${Math.round(selectedOsm.areaM2).toLocaleString('en-MY')} m²` : 'OSM footprint';
    items.push({
      type: 'Feature',
      properties: {
        id: selectedOsm.id,
        label: selectedOsm.name ? `${selectedOsm.name} · ${areaTxt}` : `Selected building · ${areaTxt}`,
        kind: 'selected',
        sortKey: 1,
      },
      geometry: { type: 'Point', coordinates: selectedOsm.anchor },
    });
  }

  const selDrawn = selectedId ? drawn.find((d) => d.id === selectedId) : null;
  if (selDrawn) {
    items.push({
      type: 'Feature',
      properties: {
        id: selDrawn.id,
        label: `${selDrawn.label} · ~${Math.round(selDrawn.areaM2).toLocaleString('en-MY')} m²`,
        kind: 'selected',
        sortKey: 1,
      },
      geometry: { type: 'Point', coordinates: centroid(selDrawn.ring) },
    });
  }

  const featA = features.find((f) => f.id === 'FEAT-BUILDING-A');
  if (featA && layers[featA.layer as LayerId] !== false) {
    items.push({
      type: 'Feature',
      properties: {
        id: featA.id,
        label: zoom < 13.5 ? 'i-Park@Indahpura (approx.)' : 'Kulai demo site · simulated',
        kind: featA.id === selectedId ? 'selected' : 'assessed',
        sortKey: featA.id === selectedId ? 1 : 2,
      },
      geometry: { type: 'Point', coordinates: featA.anchor },
    });
  }

  const featB = features.find((f) => f.id === 'FEAT-PLOT-B');
  if (featB && layers[featB.layer as LayerId] !== false) {
    items.push({
      type: 'Feature',
      properties: {
        id: featB.id,
        label: zoom < 13.5 ? 'EBP9 Sedenak (approx.)' : 'Plot B · simulated',
        kind: featB.id === selectedId ? 'selected' : 'plot',
        sortKey: featB.id === selectedId ? 1 : 3,
      },
      geometry: { type: 'Point', coordinates: featB.anchor },
    });
  }

  return { type: 'FeatureCollection' as const, features: items };
}

function osmColorExpr(selIds: (number | string)[], base: maplibregl.ExpressionSpecification | string): maplibregl.ExpressionSpecification | string {
  if (!selIds.length) return base;
  return ['case', ['in', ['id'], ['literal', selIds]], MAP_COLORS.selected, base];
}

export default function MapView(props: MapViewProps) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const loaded = useRef(false);
  const prevView3d = useRef(props.view3d);
  const latest = useRef(props);
  latest.current = props;

  // ── init ────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!container.current) return;
    let map: MLMap;
    const initPitch = props.pitch ?? (props.view3d ? DEFAULT_PITCH_3D : 0);
    const initBearing = props.bearing ?? (props.view3d ? DEFAULT_BEARING_3D : 0);
    try {
      map = new maplibregl.Map({
        container: container.current,
        style: BASEMAP_STYLE_URL,
        center: props.center,
        zoom: props.zoom,
        pitch: initPitch,
        bearing: initBearing,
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
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-right');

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

      // Subtle directional light makes grey 3D building walls crisp on dark tiles.
      try {
        map.setLight({ anchor: 'viewport', color: '#ffffff', intensity: 0.35, position: [1.5, 180, 35] });
      } catch {
        /* optional */
      }

      // Hide CARTO's offset building shadow layers so OpenFreeMap footprints stay crisp.
      for (const baseLayer of ['building', 'building-top']) {
        if (map.getLayer(baseLayer)) map.setLayoutProperty(baseLayer, 'visibility', 'none');
      }

      const styleLayers = map.getStyle().layers ?? [];
      const firstSymbolId = styleLayers.find((l) => l.type === 'symbol')?.id;

      try {
        map.addSource('osm3d', { type: 'vector', url: OSM_BUILDINGS_TILEJSON });
        map.addLayer(
          {
            id: 'osm-buildings-2d',
            type: 'fill',
            source: 'osm3d',
            'source-layer': 'building',
            minzoom: 13,
            filter: ['!=', ['get', 'hide_3d'], true],
            paint: {
              'fill-color': MAP_COLORS.osmBuilding,
              'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0, 13.8, 0.86],
            },
          },
          firstSymbolId,
        );
        map.addLayer(
          {
            id: 'osm-buildings-outline',
            type: 'line',
            source: 'osm3d',
            'source-layer': 'building',
            minzoom: 13.5,
            filter: ['!=', ['get', 'hide_3d'], true],
            paint: {
              'line-color': MAP_COLORS.osmBuildingOutline,
              'line-width': ['interpolate', ['linear'], ['zoom'], 13.5, 0.4, 16, 0.9],
              'line-opacity': ['interpolate', ['linear'], ['zoom'], 13.5, 0, 14.2, 0.45],
            },
          },
          firstSymbolId,
        );
        map.addLayer(
          {
            id: 'osm-buildings-3d',
            type: 'fill-extrusion',
            source: 'osm3d',
            'source-layer': 'building',
            minzoom: 13,
            filter: ['!=', ['get', 'hide_3d'], true],
            paint: {
              'fill-extrusion-color': [
                'interpolate',
                ['linear'],
                ['coalesce', ['get', 'render_height'], 5],
                4,
                MAP_COLORS.osmBuilding,
                12,
                MAP_COLORS.osmBuildingMid,
                24,
                MAP_COLORS.osmBuildingTall,
              ],
              'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13, 0, 13.8, ['coalesce', ['get', 'render_height'], 5]],
              'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
              'fill-extrusion-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0, 13.8, 0.9],
              'fill-extrusion-vertical-gradient': true,
            },
          },
          firstSymbolId,
        );
        map.addLayer(
          {
            id: 'osm-buildings-selected-line',
            type: 'line',
            source: 'osm3d',
            'source-layer': 'building',
            minzoom: 13,
            filter: ['literal', false],
            paint: {
              'line-color': MAP_COLORS.selectedOutline,
              'line-width': 2.2,
              'line-opacity': 0.95,
            },
          },
          firstSymbolId,
        );
      } catch {
        /* optional context layer */
      }

      map.addSource('ep', { type: 'geojson', data: toFC(latest.current.features, latest.current.drawnSites), promoteId: 'id' });
      map.addSource('ep-anchors', { type: 'geojson', data: toAnchorsFC(latest.current.features, latest.current.layers) });
      map.addSource('ep-labels', {
        type: 'geojson',
        data: toLabelsFC(latest.current.features, latest.current.drawnSites, latest.current.layers, latest.current.selectedId, latest.current.selectedOsm, map.getZoom()),
      });
      map.addSource('draft', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });

      const colorByLayer: maplibregl.ExpressionSpecification = [
        'match',
        ['get', 'layer'],
        'existing-buildings',
        MAP_COLORS.existing,
        'development-plots',
        MAP_COLORS.plot,
        'proposed-developments',
        MAP_COLORS.proposed,
        'zones',
        MAP_COLORS.zone,
        'solar-resource',
        MAP_COLORS.solar,
        'regional-aggregate',
        MAP_COLORS.regional,
        'drawn',
        MAP_COLORS.drawn,
        '#cccccc',
      ];
      map.addLayer(
        {
          id: 'ep-fill',
          type: 'fill',
          source: 'ep',
          filter: ['!=', ['get', 'layer'], 'existing-buildings'],
          paint: {
            'fill-color': colorByLayer,
            'fill-opacity': [
              'match',
              ['get', 'layer'],
              'zones',
              0.04,
              'solar-resource',
              0.05,
              'development-plots',
              0.08,
              'regional-aggregate',
              0.22,
              'existing-buildings',
              0.35,
              'drawn',
              0.28,
              0.16,
            ],
          },
        },
        firstSymbolId,
      );
      map.addLayer(
        {
          id: 'ep-extrude',
          type: 'fill-extrusion',
          source: 'ep',
          filter: ['in', ['get', 'layer'], ['literal', ['existing-buildings', 'proposed-developments']]],
          paint: {
            'fill-extrusion-color': colorByLayer,
            'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13, 0, 13.8, ['get', 'height']],
            'fill-extrusion-opacity': 0.85,
          },
        },
        firstSymbolId,
      );
      // SIMULATED geometry: subtle dashed outline; user-drawn: dotted amber-white (FR-007).
      map.addLayer(
        {
          id: 'ep-line',
          type: 'line',
          source: 'ep',
          paint: {
            'line-color': colorByLayer,
            'line-width': ['match', ['get', 'layer'], 'zones', 1.0, 'solar-resource', 0.9, 1.4],
            'line-dasharray': [3, 2],
            'line-opacity': ['match', ['get', 'layer'], 'zones', 0.45, 'solar-resource', 0.4, 0.85],
          },
        },
        firstSymbolId,
      );
      map.addLayer(
        {
          id: 'ep-selected',
          type: 'line',
          source: 'ep',
          filter: ['literal', false],
          paint: { 'line-color': MAP_COLORS.selectedOutline, 'line-width': 2.4 },
        },
        firstSymbolId,
      );
      map.addLayer(
        {
          id: 'ep-anchors',
          type: 'circle',
          source: 'ep-anchors',
          paint: {
            'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 5, 13, 6],
            'circle-color': ['match', ['get', 'layer'], 'existing-buildings', MAP_COLORS.existing, 'regional-aggregate', MAP_COLORS.regional, MAP_COLORS.plot],
            'circle-stroke-color': '#0d1114',
            'circle-stroke-width': 1.8,
            'circle-opacity': ['interpolate', ['linear'], ['zoom'], 12.6, 0.95, 13.4, 0],
            'circle-stroke-opacity': ['interpolate', ['linear'], ['zoom'], 12.6, 0.95, 13.4, 0],
          },
        },
        firstSymbolId,
      );
      map.addLayer({
        id: 'ep-labels',
        type: 'symbol',
        source: 'ep-labels',
        layout: {
          'text-field': ['get', 'label'],
          'text-font': ['Montserrat Medium', 'Open Sans Regular', 'Noto Sans Regular'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 11, 10.5, 15, 11.5],
          'text-variable-anchor': ['top', 'bottom', 'left', 'right'],
          'text-radial-offset': 0.9,
          'text-padding': 8,
          'text-allow-overlap': false,
          'text-ignore-placement': false,
          'text-optional': true,
          'symbol-sort-key': ['get', 'sortKey'],
        },
        paint: {
          'text-color': ['match', ['get', 'kind'], 'selected', '#fde68a', 'assessed', '#fbbf24', '#cbd5e1'],
          'text-halo-color': 'rgba(11, 14, 18, 0.92)',
          'text-halo-width': 1.6,
        },
      });
      map.addLayer({ id: 'draft-line', type: 'line', source: 'draft', paint: { 'line-color': '#ffffff', 'line-width': 1.8, 'line-dasharray': [1, 1] } });
      map.addLayer({
        id: 'draft-pts',
        type: 'circle',
        source: 'draft',
        filter: ['==', ['geometry-type'], 'Point'],
        paint: { 'circle-radius': 4, 'circle-color': MAP_COLORS.selected, 'circle-stroke-color': '#0c110f', 'circle-stroke-width': 1.5 },
      });

      syncAll(map);
    });

    map.on('zoomend', () => {
      if (!loaded.current) return;
      const p = latest.current;
      (map.getSource('ep-labels') as GeoJSONSource | undefined)?.setData(
        toLabelsFC(p.features, p.drawnSites, p.layers, p.selectedId, p.selectedOsm, map.getZoom()),
      );
    });

    const onClick = (e: MapLayerMouseEvent | maplibregl.MapMouseEvent) => {
      const p = latest.current;
      if (p.drawing) {
        p.onMapClick([e.lngLat.lng, e.lngLat.lat]);
        return;
      }

      const epHits = map.queryRenderedFeatures(e.point, { layers: EP_HIT_LAYERS.filter((l) => map.getLayer(l)) });
      if (epHits.length > 0) {
        const ids = epHits.map((h) => String(h.properties?.id ?? h.id));
        const rank = (id: string) => {
          const f = p.features.find((x) => x.id === id);
          return f?.areaM2 ?? (f ? Number.MAX_SAFE_INTEGER : 0);
        };
        ids.sort((a, b) => rank(a) - rank(b));
        p.onFeatureClick(ids[0] ?? null);
        return;
      }

      const osmHits = map.queryRenderedFeatures(e.point, { layers: OSM_HIT_LAYERS.filter((l) => map.getLayer(l)) });
      const hit = osmHits.find((h) => h.geometry && (h.geometry.type === 'Polygon' || h.geometry.type === 'MultiPolygon'));
      if (hit && hit.id != null) {
        const geom = hit.geometry as { type: 'Polygon'; coordinates: LonLat[][] } | { type: 'MultiPolygon'; coordinates: LonLat[][][] };
        const area = Math.round(geometryAreaM2(geom));
        const ring = largestOuterRing(geom);
        const anchor = geometryAnchor(geom);
        const rawHeight = hit.properties?.render_height ?? hit.properties?.height;
        const estimatedHeightM =
          typeof rawHeight === 'number' && Number.isFinite(rawHeight) && rawHeight > 0 ? Math.round(rawHeight * 10) / 10 : null;
        const rawName = hit.properties?.name;
        const name = typeof rawName === 'string' && rawName.trim() ? rawName.trim() : null;
        p.onOsmBuildingClick({
          id: `OSM-${String(hit.id)}`,
          osmId: hit.id,
          name,
          areaM2: area >= 1 ? area : null,
          estimatedHeightM,
          ring,
          anchor,
          isMultiPolygon: geom.type === 'MultiPolygon',
          sourceLabel: 'OpenFreeMap / OpenStreetMap building footprint',
        });
        return;
      }

      p.onFeatureClick(null);
    };
    map.on('click', onClick);
    map.on('dblclick', (e) => {
      if (latest.current.drawing) {
        e.preventDefault();
        latest.current.onMapDoubleClick();
      }
    });
    map.on('mousemove', (e) => {
      const p = latest.current;
      if (p.drawing) {
        map.getCanvas().style.cursor = 'crosshair';
        return;
      }
      const hits = map.queryRenderedFeatures(e.point, {
        layers: [...EP_HIT_LAYERS, ...OSM_HIT_LAYERS].filter((l) => map.getLayer(l)),
      });
      map.getCanvas().style.cursor = hits.length ? 'pointer' : '';
    });

    return () => {
      window.clearTimeout(timeout);
      map.remove();
      mapRef.current = null;
      loaded.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function syncAll(map: MLMap) {
    const p = latest.current;
    (map.getSource('ep') as GeoJSONSource | undefined)?.setData(toFC(p.features, p.drawnSites));
    (map.getSource('ep-anchors') as GeoJSONSource | undefined)?.setData(toAnchorsFC(p.features, p.layers));
    (map.getSource('ep-labels') as GeoJSONSource | undefined)?.setData(
      toLabelsFC(p.features, p.drawnSites, p.layers, p.selectedId, p.selectedOsm, map.getZoom()),
    );

    const vis = (on: boolean) => (on ? 'visible' : 'none');
    const visibleLayers = Object.entries(p.layers)
      .filter(([, v]) => v)
      .map(([k]) => k);
    const filter: maplibregl.FilterSpecification = ['in', ['get', 'layer'], ['literal', [...visibleLayers, 'drawn']]];
    map.setFilter('ep-fill', p.view3d ? ['all', ['!=', ['get', 'layer'], 'existing-buildings'], filter] : filter);
    map.setFilter('ep-line', filter);
    map.setFilter('ep-extrude', ['all', ['in', ['get', 'layer'], ['literal', ['existing-buildings', 'proposed-developments']]], filter]);
    if (map.getLayer('ep-extrude')) map.setLayoutProperty('ep-extrude', 'visibility', vis(p.view3d));

    const osmOn = p.layers['osm-buildings'];
    // Keep 2D footprint layer rendered (nearly transparent in 3D) so queryRenderedFeatures reliably hits footprints at any pitch.
    if (map.getLayer('osm-buildings-2d')) {
      map.setLayoutProperty('osm-buildings-2d', 'visibility', vis(osmOn));
      map.setPaintProperty('osm-buildings-2d', 'fill-opacity', p.view3d ? 0.02 : ['interpolate', ['linear'], ['zoom'], 13, 0, 13.8, 0.86]);
    }
    if (map.getLayer('osm-buildings-3d')) map.setLayoutProperty('osm-buildings-3d', 'visibility', vis(osmOn && p.view3d));
    if (map.getLayer('osm-buildings-outline')) map.setLayoutProperty('osm-buildings-outline', 'visibility', vis(osmOn));
    if (map.getLayer('osm-buildings-selected-line')) map.setLayoutProperty('osm-buildings-selected-line', 'visibility', vis(osmOn));

    const sel = [p.selectedId, ...p.multiIds].filter((id): id is string => Boolean(id && !id.startsWith('OSM-')));
    map.setFilter('ep-selected', sel.length ? ['in', ['get', 'id'], ['literal', sel]] : ['literal', false]);

    const selOsmIds = [...new Set([p.selectedOsm?.osmId, ...p.multiOsmIds].filter((v): v is number | string => v != null))];
    if (map.getLayer('osm-buildings-2d')) {
      map.setPaintProperty('osm-buildings-2d', 'fill-color', osmColorExpr(selOsmIds, MAP_COLORS.osmBuilding));
    }
    if (map.getLayer('osm-buildings-3d')) {
      const base3d: maplibregl.ExpressionSpecification = [
        'interpolate',
        ['linear'],
        ['coalesce', ['get', 'render_height'], 5],
        4,
        MAP_COLORS.osmBuilding,
        12,
        MAP_COLORS.osmBuildingMid,
        24,
        MAP_COLORS.osmBuildingTall,
      ];
      map.setPaintProperty('osm-buildings-3d', 'fill-extrusion-color', osmColorExpr(selOsmIds, base3d));
    }
    if (map.getLayer('osm-buildings-selected-line')) {
      map.setFilter('osm-buildings-selected-line', selOsmIds.length ? ['in', ['id'], ['literal', selOsmIds]] : ['literal', false]);
    }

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
  }, [props.features, props.drawnSites, props.layers, props.selectedId, props.selectedOsm, props.multiIds, props.multiOsmIds, props.view3d, props.draftRing]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || prevView3d.current === props.view3d) return;
    prevView3d.current = props.view3d;
    const bearing = props.view3d ? (map.getBearing() === 0 ? DEFAULT_BEARING_3D : map.getBearing()) : 0;
    map.easeTo({ pitch: props.view3d ? DEFAULT_PITCH_3D : 0, bearing, duration: 550 });
  }, [props.view3d]);

  useEffect(() => {
    const map = mapRef.current;
    const f = props.flyTo;
    if (!map || !f) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    map.flyTo({ center: f.center, zoom: f.zoom, pitch: f.pitch ?? map.getPitch(), bearing: f.bearing ?? map.getBearing(), duration: reduce ? 0 : 1400, essential: true });
  }, [props.flyTo]);

  // Wrapper keeps absolute sizing: maplibre sets position:relative on its own container.
  return (
    <div className="absolute inset-0">
      <div ref={container} className="h-full w-full" role="application" aria-label="Interactive map of Johor demo sites" tabIndex={0} />
    </div>
  );
}
