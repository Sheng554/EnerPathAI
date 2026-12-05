/**
 * GIS UI state (FR-004/005/009). Layer toggles never clear the selection.
 */
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { LonLat } from '@/domain/geometry/polygon';
import { registerReset, safeStorage, STORAGE_PREFIX } from './reset';

export type LayerId =
  | 'existing-buildings'
  | 'development-plots'
  | 'proposed-developments'
  | 'zones'
  | 'solar-resource'
  | 'land-use'
  | 'flood'
  | 'regional-aggregate'
  | 'osm-buildings';

export const DEFAULT_LAYERS: Record<LayerId, boolean> = {
  'existing-buildings': true,
  'development-plots': true,
  'proposed-developments': true,
  zones: false,
  'solar-resource': false,
  'land-use': false,
  flood: false,
  'regional-aggregate': false,
  'osm-buildings': true,
};

export interface DrawnSite {
  id: string;
  ring: LonLat[];
  areaM2: number;
  label: string;
}

export interface OsmBuildingSelection {
  id: string;
  osmId: number | string;
  name: string | null;
  areaM2: number | null;
  estimatedHeightM: number | null;
  ring: LonLat[];
  anchor: LonLat;
  isMultiPolygon: boolean;
  sourceLabel: string;
}

export const GIS_PERSIST_VERSION = 2;

export function sanitizeGisLayers(raw?: Partial<Record<LayerId, unknown>> | null): Record<LayerId, boolean> {
  const next = { ...DEFAULT_LAYERS };
  if (!raw || typeof raw !== 'object') return next;
  for (const key of Object.keys(DEFAULT_LAYERS) as LayerId[]) {
    if (typeof raw[key] === 'boolean') next[key] = raw[key] as boolean;
  }
  return next;
}

interface GisState {
  layers: Record<LayerId, boolean>;
  selectedFeatureId: string | null;
  selectedOsm: OsmBuildingSelection | null;
  multiSelectIds: string[];
  multiOsmBuildings: Record<string, OsmBuildingSelection>;
  multiSelectMode: boolean;
  drawnSites: DrawnSite[];
  view3d: boolean;
  toggleLayer: (id: LayerId) => void;
  select: (id: string | null) => void;
  selectOsm: (b: OsmBuildingSelection | null) => void;
  toggleMulti: (id: string) => void;
  toggleMultiOsm: (b: OsmBuildingSelection) => void;
  setMultiSelectMode: (v: boolean) => void;
  clearSelection: () => void;
  addDrawnSite: (s: DrawnSite) => void;
  removeDrawnSite: (id: string) => void;
  setView3d: (v: boolean) => void;
}

const initial = {
  layers: DEFAULT_LAYERS,
  selectedFeatureId: null as string | null,
  selectedOsm: null as OsmBuildingSelection | null,
  multiSelectIds: [] as string[],
  multiOsmBuildings: {} as Record<string, OsmBuildingSelection>,
  multiSelectMode: false,
  drawnSites: [] as DrawnSite[],
  view3d: true,
};

export const useGis = create<GisState>()(
  persist(
    (set) => ({
      ...initial,
      toggleLayer: (id) => set((s) => ({ layers: { ...s.layers, [id]: !s.layers[id] } })),
      select: (selectedFeatureId) => set({ selectedFeatureId, selectedOsm: null }),
      selectOsm: (selectedOsm) => set({ selectedOsm, selectedFeatureId: selectedOsm ? selectedOsm.id : null }),
      toggleMulti: (id) =>
        set((s) => ({
          multiSelectIds: s.multiSelectIds.includes(id) ? s.multiSelectIds.filter((x) => x !== id) : [...s.multiSelectIds, id],
        })),
      toggleMultiOsm: (b) =>
        set((s) => {
          const exists = s.multiSelectIds.includes(b.id);
          const nextIds = exists ? s.multiSelectIds.filter((x) => x !== b.id) : [...s.multiSelectIds, b.id];
          const nextMap = { ...s.multiOsmBuildings };
          if (exists) delete nextMap[b.id];
          else nextMap[b.id] = b;
          return { multiSelectIds: nextIds, multiOsmBuildings: nextMap };
        }),
      setMultiSelectMode: (multiSelectMode) => set({ multiSelectMode, multiSelectIds: [], multiOsmBuildings: {} }),
      clearSelection: () => set({ selectedFeatureId: null, selectedOsm: null, multiSelectIds: [], multiOsmBuildings: {} }),
      addDrawnSite: (site) => set((s) => ({ drawnSites: [...s.drawnSites, site], selectedFeatureId: site.id, selectedOsm: null })),
      removeDrawnSite: (id) =>
        set((s) => ({
          drawnSites: s.drawnSites.filter((d) => d.id !== id),
          selectedFeatureId: s.selectedFeatureId === id ? null : s.selectedFeatureId,
        })),
      setView3d: (view3d) => set({ view3d }),
    }),
    {
      name: `${STORAGE_PREFIX}p01:gis`,
      version: GIS_PERSIST_VERSION,
      storage: createJSONStorage(() => safeStorage),
      partialize: (s) => ({ layers: s.layers, view3d: s.view3d, drawnSites: s.drawnSites }),
      migrate: (persisted, version) => {
        const prev = (persisted ?? {}) as Partial<Pick<GisState, 'layers' | 'view3d' | 'drawnSites'>>;
        const drawnSites = Array.isArray(prev.drawnSites) ? prev.drawnSites : [];
        const view3d = typeof prev.view3d === 'boolean' ? prev.view3d : true;
        if (version < GIS_PERSIST_VERSION) {
          // Drop legacy persisted layer toggles so synthetic grids (zones, solar-resource) stay off by default.
          return { layers: { ...DEFAULT_LAYERS }, view3d, drawnSites };
        }
        return { layers: sanitizeGisLayers(prev.layers), view3d, drawnSites };
      },
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<Pick<GisState, 'layers' | 'view3d' | 'drawnSites'>>;
        return {
          ...current,
          layers: sanitizeGisLayers(p.layers),
          view3d: typeof p.view3d === 'boolean' ? p.view3d : current.view3d,
          drawnSites: Array.isArray(p.drawnSites) ? p.drawnSites : current.drawnSites,
        };
      },
    },
  ),
);

registerReset('p01:gis', () => useGis.setState({ ...initial }));
