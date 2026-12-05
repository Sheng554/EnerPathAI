/**
 * MapLibre multi-scale GIS map (FR-004/005/006/007):
 * - Project-focused entry via fitBounds() on the active account's geometry
 * - Johor Overview: official DOSM state & 10 district polygons
 * - Regional Exploration: verified OSM industrial park polygons
 * - Building Exploration: real 2D/3D OpenFreeMap building footprints with
 *   exact GeoJSON selection isolation (never highlights unrelated buildings)
 * Lazy-loaded with Explore (NFR-010); falls back to SchematicMap (FR-008).
 */
import { useEffect, useRef } from 'react';
import maplibregl, { type GeoJSONSource, type Map as MLMap, type MapLayerMouseEvent, type PaddingOptions } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  centroid,
  geometryAnchor,
  geometryAreaM2,
  largestOuterRing,
  pickClickedPolygon,
  type LonLat,
} from '@/domain/geometry/polygon';
import type { MapFeature } from '@/services/contracts/ServiceAdapter';
import type { DrawnSite, LayerId, MapCameraState, OsmBuildingSelection } from '@/stores/gis';
import {
  findRegionById,
  toDistrictLabelsGeoJSON,
  toDistrictsGeoJSON,
  toParkLabelsGeoJSON,
  toParksGeoJSON,
  toStateGeoJSON,
  type Bbox4,
  type GeoPolygon,
  type JohorRegionFeature,
  type ProjectBoundaryFeature,
} from './johorData';
import {
  BASEMAP_ATTRIBUTION,
  BASEMAP_STYLE_URL,
  DEFAULT_BEARING_3D,
  DEFAULT_PITCH_3D,
  MAP_COLORS,
  OSM_BUILDINGS_TILEJSON,
  STYLE_TIMEOUT_MS,
} from './mapStyle';

export type FlyTarget =
  | { kind: 'point'; center: LonLat; zoom: number; pitch?: number; bearing?: number; nonce: number }
  | { kind: 'bounds'; bounds: Bbox4; padding?: number | PaddingOptions; maxZoom?: number; pitch?: number; bearing?: number; nonce: number };

export interface MapViewProps {
  center: LonLat;
  zoom: number;
  pitch?: number;
  bearing?: number;
  initialBounds?: Bbox4 | null;
  initialPadding?: PaddingOptions;
  leftPanelOpen?: boolean;
  rightPanelOpen?: boolean;
  features: MapFeature[];
  drawnSites: DrawnSite[];
  layers: Record<LayerId, boolean>;
  selectedId: string | null;
  selectedOsm: OsmBuildingSelection | null;
  selectedRegion: JohorRegionFeature | null;
  projectBoundary: ProjectBoundaryFeature | null;
  multiIds: string[];
  multiOsmBuildings: Record<string, OsmBuildingSelection>;
  view3d: boolean;
  drawing: boolean;
  draftRing: LonLat[];
  flyTo: FlyTarget | null;
  onFeatureClick: (id: string | null) => void;
  onOsmBuildingClick: (building: OsmBuildingSelection) => void;
  onRegionClick: (region: JohorRegionFeature) => void;
  onMapClick: (lngLat: LonLat) => void;
  onMapDoubleClick: () => void;
  onZoomChange?: (zoom: number) => void;
  onCameraChange?: (cam: MapCameraState) => void;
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

function toSelectedOsmFC(selectedOsm: OsmBuildingSelection | null, multiOsmBuildings: Record<string, OsmBuildingSelection>) {
  const byId = new Map<string, OsmBuildingSelection>();
  if (selectedOsm) byId.set(selectedOsm.id, selectedOsm);
  for (const b of Object.values(multiOsmBuildings)) byId.set(b.id, b);
  return {
    type: 'FeatureCollection' as const,
    features: [...byId.values()].map((b) => ({
      type: 'Feature' as const,
      id: b.id,
      properties: {
        id: b.id,
        height: (b.estimatedHeightM ?? 5) + 0.15,
      },
      geometry: b.geometry,
    })),
  };
}

function toSelectedRegionFC(region: JohorRegionFeature | null) {
  return {
    type: 'FeatureCollection' as const,
    features: region
      ? [
          {
            type: 'Feature' as const,
            id: region.id,
            properties: { id: region.id, name: region.name },
            geometry: region.geometry,
          },
        ]
      : [],
  };
}

function toProjectBoundaryFC(boundary: ProjectBoundaryFeature | null) {
  return {
    type: 'FeatureCollection' as const,
    features: boundary
      ? [
          {
            type: 'Feature' as const,
            id: boundary.id,
            properties: { id: boundary.id, label: boundary.label, kind: boundary.kind },
            geometry: boundary.geometry,
          },
        ]
      : [],
  };
}

function toAnchorsFC(features: MapFeature[], layers: Record<LayerId, boolean>) {
  return {
    type: 'FeatureCollection' as const,
    features: features
      .filter((f) => layers[f.layer as LayerId] !== false && (Boolean(f.projectId) || f.layer === 'regional-aggregate'))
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
        label: selectedOsm.name ? `${selectedOsm.name} · ${areaTxt}` : `Selected · ${areaTxt}`,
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

  // Label only the primary project asset(s) to avoid crowding
  const primaryProjectFeat = features.find((f) => f.projectId && f.id !== 'FEAT-NEIGHBOUR-B' && f.id !== 'FEAT-PROPOSED-B') ?? features.find((f) => f.projectId);
  if (primaryProjectFeat && layers[primaryProjectFeat.layer as LayerId] !== false && zoom >= 12.2) {
    const shortName =
      primaryProjectFeat.id === 'FEAT-BUILDING-A'
        ? zoom < 13.5
          ? 'i-Park@Indahpura (pilot)'
          : 'Project building · simulated'
        : primaryProjectFeat.id === 'FEAT-BUILDING-C'
          ? zoom < 13.5
            ? 'Installed PV site (pilot)'
            : 'Installed system · simulated'
          : primaryProjectFeat.id === 'FEAT-PLOT-B'
            ? zoom < 13.5
              ? 'EBP9 Sedenak (pilot)'
              : 'Development plot · simulated'
            : primaryProjectFeat.name;
    items.push({
      type: 'Feature',
      properties: {
        id: primaryProjectFeat.id,
        label: shortName,
        kind: primaryProjectFeat.id === selectedId ? 'selected' : 'assessed',
        sortKey: primaryProjectFeat.id === selectedId ? 1 : 2,
      },
      geometry: { type: 'Point', coordinates: primaryProjectFeat.anchor },
    });
  }

  return { type: 'FeatureCollection' as const, features: items };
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
      const b = props.initialBounds;
      map = new maplibregl.Map({
        container: container.current,
        style: BASEMAP_STYLE_URL,
        ...(b
          ? {
              bounds: [
                [b[0], b[1]],
                [b[2], b[3]],
              ] as [[number, number], [number, number]],
              fitBoundsOptions: { padding: props.initialPadding ?? 140, maxZoom: 15.6, pitch: initPitch, bearing: initBearing },
            }
          : {
              center: props.center,
              zoom: props.zoom,
            }),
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
      if (!loaded.current && !/openfreemap/i.test(msg)) latest.current.onUnavailable(msg);
    });

    map.on('load', () => {
      loaded.current = true;
      window.clearTimeout(timeout);
      latest.current.onZoomChange?.(map.getZoom());
      const c = map.getCenter();
      latest.current.onCameraChange?.({ center: [c.lng, c.lat], zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() });

      try {
        map.setLight({ anchor: 'viewport', color: '#ffffff', intensity: 0.35, position: [1.5, 180, 35] });
      } catch {
        /* optional */
      }

      for (const baseLayer of ['building', 'building-top']) {
        if (map.getLayer(baseLayer)) map.setLayoutProperty(baseLayer, 'visibility', 'none');
      }

      const styleLayers = map.getStyle().layers ?? [];
      const firstSymbolId = styleLayers.find((l) => l.type === 'symbol')?.id;

      // ── Verified DOSM Johor state & 10 districts ──────────────────────────
      map.addSource('johor-state', { type: 'geojson', data: toStateGeoJSON() });
      map.addSource('johor-districts', { type: 'geojson', data: toDistrictsGeoJSON() });
      map.addSource('johor-district-labels', { type: 'geojson', data: toDistrictLabelsGeoJSON() });

      map.addLayer(
        {
          id: 'johor-districts-fill',
          type: 'fill',
          source: 'johor-districts',
          maxzoom: 13.2,
          paint: {
            'fill-color': '#334155',
            'fill-opacity': ['interpolate', ['linear'], ['zoom'], 8, 0.08, 12.0, 0.05, 13.0, 0],
          },
        },
        firstSymbolId,
      );
      map.addLayer(
        {
          id: 'johor-districts-line',
          type: 'line',
          source: 'johor-districts',
          maxzoom: 13.4,
          paint: {
            'line-color': MAP_COLORS.districtLine,
            'line-width': ['interpolate', ['linear'], ['zoom'], 8, 1.3, 12, 1.0],
            'line-opacity': ['interpolate', ['linear'], ['zoom'], 8, 0.75, 12.2, 0.55, 13.2, 0],
          },
        },
        firstSymbolId,
      );
      map.addLayer(
        {
          id: 'johor-state-line',
          type: 'line',
          source: 'johor-state',
          paint: {
            'line-color': MAP_COLORS.stateLine,
            'line-width': ['interpolate', ['linear'], ['zoom'], 8, 1.8, 12, 1.2],
            'line-opacity': ['interpolate', ['linear'], ['zoom'], 8, 0.85, 13.5, 0.3],
          },
        },
        firstSymbolId,
      );

      // ── Verified OSM Industrial Parks ─────────────────────────────────────
      map.addSource('johor-parks', { type: 'geojson', data: toParksGeoJSON() });
      map.addSource('johor-park-labels', { type: 'geojson', data: toParkLabelsGeoJSON() });
      map.addSource('ep-project-boundary', { type: 'geojson', data: toProjectBoundaryFC(latest.current.projectBoundary) });
      map.addSource('ep-selected-region', { type: 'geojson', data: toSelectedRegionFC(latest.current.selectedRegion) });

      map.addLayer(
        {
          id: 'johor-parks-fill',
          type: 'fill',
          source: 'johor-parks',
          minzoom: 9.2,
          paint: {
            'fill-color': MAP_COLORS.parkFill,
            'fill-opacity': ['interpolate', ['linear'], ['zoom'], 9.5, 0.1, 13.0, 0.06, 14.5, 0.015],
          },
        },
        firstSymbolId,
      );
      map.addLayer(
        {
          id: 'johor-parks-line',
          type: 'line',
          source: 'johor-parks',
          minzoom: 9.2,
          paint: {
            'line-color': MAP_COLORS.parkLine,
            'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1.0, 14, 1.2],
            'line-opacity': ['interpolate', ['linear'], ['zoom'], 9.5, 0.65, 14.5, 0.32],
          },
        },
        firstSymbolId,
      );

      map.addLayer(
        {
          id: 'ep-project-boundary-fill',
          type: 'fill',
          source: 'ep-project-boundary',
          paint: {
            'fill-color': MAP_COLORS.projectBoundaryFill,
            'fill-opacity': ['interpolate', ['linear'], ['zoom'], 8.5, 0.14, 13.5, 0.09, 16, 0.07],
          },
        },
        firstSymbolId,
      );
      map.addLayer(
        {
          id: 'ep-project-boundary-line',
          type: 'line',
          source: 'ep-project-boundary',
          paint: {
            'line-color': MAP_COLORS.projectBoundaryLine,
            'line-width': ['interpolate', ['linear'], ['zoom'], 8.5, 2.0, 13, 2.4, 15.6, 2.8],
            'line-opacity': 0.96,
          },
        },
        firstSymbolId,
      );

      map.addLayer(
        {
          id: 'ep-selected-region-fill',
          type: 'fill',
          source: 'ep-selected-region',
          paint: {
            'fill-color': MAP_COLORS.selected,
            'fill-opacity': ['interpolate', ['linear'], ['zoom'], 8, 0.14, 14.5, 0.05],
          },
        },
        firstSymbolId,
      );
      map.addLayer(
        {
          id: 'ep-selected-region-line',
          type: 'line',
          source: 'ep-selected-region',
          paint: {
            'line-color': MAP_COLORS.selectedOutline,
            'line-width': 1.8,
            'line-opacity': 0.9,
          },
        },
        firstSymbolId,
      );

      // ── OpenFreeMap real OSM 2D/3D buildings (muted grey context) ─────────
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
      } catch {
        /* optional context layer */
      }

      // ── Exact clicked OSM building highlight (distinct thin outline) ──────
      map.addSource('ep-selected-osm', {
        type: 'geojson',
        data: toSelectedOsmFC(latest.current.selectedOsm, latest.current.multiOsmBuildings),
        promoteId: 'id',
      });
      map.addLayer(
        {
          id: 'ep-selected-osm-2d',
          type: 'fill',
          source: 'ep-selected-osm',
          paint: { 'fill-color': '#786246', 'fill-opacity': 0.72 },
        },
        firstSymbolId,
      );
      map.addLayer(
        {
          id: 'ep-selected-osm-3d',
          type: 'fill-extrusion',
          source: 'ep-selected-osm',
          paint: {
            'fill-extrusion-color': '#856b49',
            'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13, 0, 13.8, ['get', 'height']],
            'fill-extrusion-opacity': 0.88,
            'fill-extrusion-vertical-gradient': true,
          },
        },
        firstSymbolId,
      );
      map.addLayer(
        {
          id: 'ep-selected-osm-line',
          type: 'line',
          source: 'ep-selected-osm',
          paint: { 'line-color': MAP_COLORS.selectedOutline, 'line-width': 1.9, 'line-opacity': 0.98 },
        },
        firstSymbolId,
      );

      // ── Active account project assets & user-drawn sites (amber/orange) ───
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
        'regional-aggregate',
        MAP_COLORS.regional,
        'drawn',
        MAP_COLORS.drawn,
        MAP_COLORS.existing,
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
              'development-plots',
              0.16,
              'regional-aggregate',
              0.22,
              'existing-buildings',
              0.42,
              'drawn',
              0.3,
              0.22,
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
            'fill-extrusion-opacity': 0.95,
          },
        },
        firstSymbolId,
      );
      map.addLayer(
        {
          id: 'ep-line',
          type: 'line',
          source: 'ep',
          paint: {
            'line-color': colorByLayer,
            'line-width': 1.4,
            'line-dasharray': [3, 2],
            'line-opacity': 0.85,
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
          paint: { 'line-color': '#fde68a', 'line-width': 2.0, 'line-opacity': 0.98 },
        },
        firstSymbolId,
      );
      map.addLayer(
        {
          id: 'ep-anchors',
          type: 'circle',
          source: 'ep-anchors',
          paint: {
            'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 5, 13, 6.5],
            'circle-color': ['match', ['get', 'layer'], 'existing-buildings', MAP_COLORS.existing, 'regional-aggregate', MAP_COLORS.regional, MAP_COLORS.plot],
            'circle-stroke-color': '#0d1114',
            'circle-stroke-width': 1.6,
            'circle-opacity': ['interpolate', ['linear'], ['zoom'], 12.6, 0.95, 13.4, 0],
            'circle-stroke-opacity': ['interpolate', ['linear'], ['zoom'], 12.6, 0.95, 13.4, 0],
          },
        },
        firstSymbolId,
      );

      // ── Collision-aware multi-scale labels ────────────────────────────────
      map.addLayer({
        id: 'johor-district-labels',
        type: 'symbol',
        source: 'johor-district-labels',
        minzoom: 7.5,
        maxzoom: 12.4,
        layout: {
          'text-field': ['get', 'name'],
          'text-font': ['Montserrat SemiBold', 'Open Sans Bold', 'Noto Sans Regular'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 8, 10.5, 11.5, 12],
          'text-padding': 8,
          'text-allow-overlap': false,
          'text-optional': true,
        },
        paint: {
          'text-color': '#94a3b8',
          'text-halo-color': 'rgba(11, 14, 18, 0.92)',
          'text-halo-width': 1.6,
        },
      });
      map.addLayer({
        id: 'johor-park-labels',
        type: 'symbol',
        source: 'johor-park-labels',
        minzoom: 10.4,
        maxzoom: 15.2,
        layout: {
          'text-field': ['get', 'name'],
          'text-font': ['Montserrat Medium', 'Open Sans Regular', 'Noto Sans Regular'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 10.5, 10, 14, 11.5],
          'text-padding': 8,
          'text-allow-overlap': false,
          'text-optional': true,
          'symbol-sort-key': ['get', 'sortKey'],
        },
        paint: {
          'text-color': ['case', ['get', 'pilot'], '#fde68a', '#bae6fd'],
          'text-halo-color': 'rgba(11, 14, 18, 0.92)',
          'text-halo-width': 1.6,
        },
      });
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
      const z = map.getZoom();
      latest.current.onZoomChange?.(z);
      const p = latest.current;
      (map.getSource('ep-labels') as GeoJSONSource | undefined)?.setData(
        toLabelsFC(p.features, p.drawnSites, p.layers, p.selectedId, p.selectedOsm, z),
      );
    });

    map.on('moveend', () => {
      if (!loaded.current) return;
      const c = map.getCenter();
      latest.current.onCameraChange?.({
        center: [c.lng, c.lat],
        zoom: map.getZoom(),
        pitch: map.getPitch(),
        bearing: map.getBearing(),
      });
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

      if (map.getZoom() >= 13) {
        const osmHits = map.queryRenderedFeatures(e.point, { layers: OSM_HIT_LAYERS.filter((l) => map.getLayer(l)) });
        const hit = osmHits.find((h) => h.geometry && (h.geometry.type === 'Polygon' || h.geometry.type === 'MultiPolygon'));
        if (hit && hit.id != null) {
          const rawGeom = hit.geometry as GeoPolygon;
          const geom = pickClickedPolygon(rawGeom, [e.lngLat.lng, e.lngLat.lat]);
          const area = Math.round(geometryAreaM2(geom));
          const ring = largestOuterRing(geom);
          const anchor = geometryAnchor(geom);
          const rawHeight = hit.properties?.render_height ?? hit.properties?.height;
          const estimatedHeightM =
            typeof rawHeight === 'number' && Number.isFinite(rawHeight) && rawHeight > 0 ? Math.round(rawHeight * 10) / 10 : null;
          const rawName = hit.properties?.name;
          const name = typeof rawName === 'string' && rawName.trim() ? rawName.trim() : null;
          const uid = `OSM-${String(hit.id)}-${anchor[0].toFixed(5)}_${anchor[1].toFixed(5)}`;
          p.onOsmBuildingClick({
            id: uid,
            osmId: hit.id,
            name,
            areaM2: area >= 1 ? area : null,
            estimatedHeightM,
            geometry: geom,
            ring,
            anchor,
            isMultiPolygon: false,
            sourceLabel: 'OpenFreeMap / OpenStreetMap building footprint',
          });
          return;
        }
      }

      const regionLayers = ['johor-parks-fill', 'johor-districts-fill'].filter((l) => map.getLayer(l));
      const regionHits = map.queryRenderedFeatures(e.point, { layers: regionLayers });
      const parkHit = regionHits.find((h) => h.properties?.kind === 'park');
      const distHit = regionHits.find((h) => h.properties?.kind === 'district');
      const chosen = parkHit ?? distHit;
      if (chosen?.properties?.id) {
        const reg = findRegionById(String(chosen.properties.id));
        if (reg) {
          p.onRegionClick(reg);
          return;
        }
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
      const queryLayers = [
        ...EP_HIT_LAYERS,
        ...(map.getZoom() >= 13 ? OSM_HIT_LAYERS : []),
        'johor-parks-fill',
        'johor-districts-fill',
      ].filter((l) => map.getLayer(l));
      const hits = map.queryRenderedFeatures(e.point, { layers: queryLayers });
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
    (map.getSource('ep-selected-osm') as GeoJSONSource | undefined)?.setData(
      toSelectedOsmFC(p.selectedOsm, p.multiOsmBuildings),
    );
    (map.getSource('ep-project-boundary') as GeoJSONSource | undefined)?.setData(toProjectBoundaryFC(p.projectBoundary));
    (map.getSource('ep-selected-region') as GeoJSONSource | undefined)?.setData(toSelectedRegionFC(p.selectedRegion));

    const vis = (on: boolean) => (on ? 'visible' : 'none');
    const visibleLayers = Object.entries(p.layers)
      .filter(([, v]) => v)
      .map(([k]) => k);
    const filter: maplibregl.FilterSpecification = ['in', ['get', 'layer'], ['literal', [...visibleLayers, 'drawn']]];
    map.setFilter('ep-fill', p.view3d ? ['all', ['!=', ['get', 'layer'], 'existing-buildings'], filter] : filter);
    map.setFilter('ep-line', filter);
    map.setFilter('ep-extrude', ['all', ['in', ['get', 'layer'], ['literal', ['existing-buildings', 'proposed-developments']]], filter]);
    if (map.getLayer('ep-extrude')) map.setLayoutProperty('ep-extrude', 'visibility', vis(p.view3d));

    const distOn = p.layers.districts;
    for (const l of ['johor-districts-fill', 'johor-districts-line', 'johor-district-labels']) {
      if (map.getLayer(l)) map.setLayoutProperty(l, 'visibility', vis(distOn));
    }

    const parksOn = p.layers['industrial-parks'];
    for (const l of ['johor-parks-fill', 'johor-parks-line', 'johor-park-labels']) {
      if (map.getLayer(l)) map.setLayoutProperty(l, 'visibility', vis(parksOn));
    }

    const osmOn = p.layers['osm-buildings'];
    if (map.getLayer('osm-buildings-2d')) {
      map.setLayoutProperty('osm-buildings-2d', 'visibility', vis(osmOn));
      map.setPaintProperty('osm-buildings-2d', 'fill-opacity', p.view3d ? 0.02 : ['interpolate', ['linear'], ['zoom'], 13, 0, 13.8, 0.86]);
    }
    if (map.getLayer('osm-buildings-3d')) map.setLayoutProperty('osm-buildings-3d', 'visibility', vis(osmOn && p.view3d));
    if (map.getLayer('osm-buildings-outline')) map.setLayoutProperty('osm-buildings-outline', 'visibility', vis(osmOn));
    if (map.getLayer('ep-selected-osm-2d')) map.setLayoutProperty('ep-selected-osm-2d', 'visibility', vis(osmOn && !p.view3d));
    if (map.getLayer('ep-selected-osm-3d')) map.setLayoutProperty('ep-selected-osm-3d', 'visibility', vis(osmOn && p.view3d));
    if (map.getLayer('ep-selected-osm-line')) map.setLayoutProperty('ep-selected-osm-line', 'visibility', vis(osmOn));

    const sel = [p.selectedId, ...p.multiIds].filter(
      (id): id is string => Boolean(id && !id.startsWith('OSM-') && !id.startsWith('DOSM-')),
    );
    map.setFilter('ep-selected', sel.length ? ['in', ['get', 'id'], ['literal', sel]] : ['literal', false]);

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
  }, [
    props.features,
    props.drawnSites,
    props.layers,
    props.selectedId,
    props.selectedOsm,
    props.selectedRegion,
    props.projectBoundary,
    props.multiIds,
    props.multiOsmBuildings,
    props.view3d,
    props.draftRing,
  ]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || prevView3d.current === props.view3d) return;
    prevView3d.current = props.view3d;
    const bearing = props.view3d ? (map.getBearing() === 0 ? DEFAULT_BEARING_3D : map.getBearing()) : 0;
    map.easeTo({ pitch: props.view3d ? DEFAULT_PITCH_3D : 0, bearing, duration: 550 });
  }, [props.view3d]);

  // Keep selected building visible inside unobstructed viewport when right panel opens
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded.current || !props.rightPanelOpen) return;
    const anchor: LonLat | null =
      props.selectedOsm?.anchor ??
      props.features.find((f) => f.id === props.selectedId)?.anchor ??
      (props.selectedId
        ? (() => {
            const d = props.drawnSites.find((x) => x.id === props.selectedId);
            return d ? centroid(d.ring) : null;
          })()
        : null);
    if (!anchor) return;
    const rect = map.getCanvas().getBoundingClientRect();
    if (rect.width < 700) return;
    const pt = map.project(anchor);
    const minX = props.leftPanelOpen ? 310 : 40;
    const maxX = rect.width - 360;
    if (pt.x < minX || pt.x > maxX || pt.y < 60 || pt.y > rect.height - 60) {
      map.easeTo({
        center: anchor,
        padding: { left: props.leftPanelOpen ? 300 : 24, right: 348, top: 48, bottom: 48 },
        duration: 450,
        essential: true,
      });
    }
  }, [props.rightPanelOpen, props.leftPanelOpen, props.selectedId, props.selectedOsm, props.features, props.drawnSites]);

  useEffect(() => {
    const map = mapRef.current;
    const f = props.flyTo;
    if (!map || !f) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = reduce ? 0 : 1200;
    if (f.kind === 'bounds') {
      map.fitBounds(
        [
          [f.bounds[0], f.bounds[1]],
          [f.bounds[2], f.bounds[3]],
        ],
        {
          padding: f.padding ?? 48,
          maxZoom: f.maxZoom ?? 15.6,
          pitch: f.pitch ?? 0,
          bearing: f.bearing ?? 0,
          duration,
          essential: true,
        },
      );
    } else {
      map.flyTo({
        center: f.center,
        zoom: f.zoom,
        pitch: f.pitch ?? map.getPitch(),
        bearing: f.bearing ?? map.getBearing(),
        duration,
        essential: true,
      });
    }
  }, [props.flyTo]);

  return (
    <div className="absolute inset-0">
      <div ref={container} className="h-full w-full" role="application" aria-label="Interactive multi-scale GIS map of Johor" tabIndex={0} />
    </div>
  );
}
