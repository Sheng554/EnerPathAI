/**
 * Dark GIS basemap (spec §5.1). Open, keyless sources only (NFR-030):
 * CARTO Dark Matter vector style + OpenFreeMap (OpenMapTiles) buildings for
 * 3D extrusion context. Attribution is preserved (NFR-031).
 */
export const BASEMAP_STYLE_URL = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';
export const OSM_BUILDINGS_TILEJSON = 'https://tiles.openfreemap.org/planet';
export const BASEMAP_ATTRIBUTION =
  '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors · © <a href="https://carto.com/attributions" target="_blank" rel="noreferrer">CARTO</a> · <a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a>';

/** Map layer palette — lime for selected/primary, distinct dashes for SIMULATED. */
export const MAP_COLORS = {
  existing: '#7cf04a',
  plot: '#f5b544',
  proposed: '#5aa9ff',
  zone: '#b48cff',
  solar: '#ffd166',
  regional: '#ff7a59',
  drawn: '#ffffff',
  selected: '#d9ff3f',
  osmBuilding: '#2a332e',
};

export const STYLE_TIMEOUT_MS = 9000;
