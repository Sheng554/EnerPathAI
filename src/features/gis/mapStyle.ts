/**
 * Dark GIS basemap (spec §5.1). Open, keyless sources only (NFR-030):
 * CARTO Dark Matter vector style + OpenFreeMap (OpenMapTiles) buildings for
 * 2D/3D footprint & extrusion rendering. Attribution is preserved (NFR-031).
 */
import type { LonLat } from '@/domain/geometry/polygon';

export const BASEMAP_STYLE_URL = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';
export const OSM_BUILDINGS_TILEJSON = 'https://tiles.openfreemap.org/planet';
export const BASEMAP_ATTRIBUTION =
  '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors · © <a href="https://carto.com/attributions" target="_blank" rel="noreferrer">CARTO</a> · <a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a>';

export const DEFAULT_PITCH_3D = 55;
export const DEFAULT_BEARING_3D = -20;

/** Initial Explore Johor camera: i-Park@Indahpura industrial park at zoom 14.6, pitch 55°, bearing -20°. */
export const INDUSTRIAL_VIEW = {
  center: [103.60736, 1.63656] as LonLat,
  zoom: 14.6,
  pitch: DEFAULT_PITCH_3D,
  bearing: DEFAULT_BEARING_3D,
};

/**
 * Professional dark GIS palette:
 * - Clearly visible architectural grey for real OSM buildings
 * - Crisp amber/orange for selected or genuinely assessed sites
 * - Muted secondary hues and dashed outlines for SIMULATED geometry
 */
export const MAP_COLORS = {
  existing: '#f97316', // Account own building highlight (stronger orange)
  plot: '#ea580c', // Account development plot (warm orange)
  proposed: '#60a5fa', // Draft / hypothetical development (steel blue)
  zone: '#818cf8', // Schematic industrial context (subtle indigo)
  solar: '#eab308', // Assumed solar grid (subtle gold)
  regional: '#fb923c', // Regional aggregate cohort (warm orange)
  projectBoundaryFill: '#f97316', // Active project industrial park / site subtle translucent fill
  projectBoundaryLine: '#fb923c', // Active project industrial park / site amber-orange outline
  districtLine: '#64748b', // Official DOSM district boundary
  stateLine: '#94a3b8', // Official DOSM state boundary
  parkFill: '#38bdf8', // Verified OSM industrial park polygon
  parkLine: '#67e8f9',
  drawn: '#fbbf24', // User-drawn boundary
  selected: '#f59e0b', // Selected unassessed building / region highlight
  selectedOutline: '#fef08a', // Crisp selection outline
  osmBuilding: '#525c68', // Clearly visible grey (2D & base)
  osmBuildingMid: '#5f6a77',
  osmBuildingTall: '#6f7c8c',
  osmBuildingOutline: '#738090',
};

export const STYLE_TIMEOUT_MS = 9000;
