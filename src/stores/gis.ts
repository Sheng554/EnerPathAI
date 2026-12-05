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

interface GisState {
  layers: Record<LayerId, boolean>;
  selectedFeatureId: string | null;
  multiSelectIds: string[];
  multiSelectMode: boolean;
  drawnSites: DrawnSite[];
  view3d: boolean;
  toggleLayer: (id: LayerId) => void;
  select: (id: string | null) => void;
  toggleMulti: (id: string) => void;
  setMultiSelectMode: (v: boolean) => void;
  clearSelection: () => void;
  addDrawnSite: (s: DrawnSite) => void;
  removeDrawnSite: (id: string) => void;
  setView3d: (v: boolean) => void;
}

const initial = {
  layers: DEFAULT_LAYERS,
  selectedFeatureId: null,
  multiSelectIds: [],
  multiSelectMode: false,
  drawnSites: [],
  view3d: true,
};

export const useGis = create<GisState>()(
  persist(
    (set) => ({
      ...initial,
      toggleLayer: (id) => set((s) => ({ layers: { ...s.layers, [id]: !s.layers[id] } })),
      select: (selectedFeatureId) => set({ selectedFeatureId }),
      toggleMulti: (id) =>
        set((s) => ({
          multiSelectIds: s.multiSelectIds.includes(id) ? s.multiSelectIds.filter((x) => x !== id) : [...s.multiSelectIds, id],
        })),
      setMultiSelectMode: (multiSelectMode) => set({ multiSelectMode, multiSelectIds: [] }),
      clearSelection: () => set({ selectedFeatureId: null, multiSelectIds: [] }),
      addDrawnSite: (site) => set((s) => ({ drawnSites: [...s.drawnSites, site], selectedFeatureId: site.id })),
      removeDrawnSite: (id) =>
        set((s) => ({ drawnSites: s.drawnSites.filter((d) => d.id !== id), selectedFeatureId: s.selectedFeatureId === id ? null : s.selectedFeatureId })),
      setView3d: (view3d) => set({ view3d }),
    }),
    {
      name: `${STORAGE_PREFIX}p01:gis`,
      storage: createJSONStorage(() => safeStorage),
      partialize: (s) => ({ layers: s.layers, view3d: s.view3d, drawnSites: s.drawnSites }),
    },
  ),
);

registerReset('p01:gis', () => useGis.setState({ ...initial }));
