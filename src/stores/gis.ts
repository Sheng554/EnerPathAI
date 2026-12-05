/**
 * Per-account GIS UI state (FR-004/005/009). Preserves camera, selection,
 * drawn sites and active layers per account across modules and refreshes
 * without cross-account data leakage. Layer toggles never clear the selection.
 */
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { LonLat } from '@/domain/geometry/polygon';
import { DEFAULT_ACCOUNT_PROJECT_ID } from '@/features/accounts/accounts';
import type { GeoPolygon, JohorRegionFeature } from '@/features/gis/johorData';
import { registerReset, safeStorage, STORAGE_PREFIX } from './reset';

export type LayerId =
  | 'osm-buildings'
  | 'industrial-parks'
  | 'districts'
  | 'existing-buildings'
  | 'development-plots'
  | 'proposed-developments'
  | 'zones'
  | 'solar-resource'
  | 'land-use'
  | 'flood'
  | 'regional-aggregate';

export const DEFAULT_LAYERS: Record<LayerId, boolean> = {
  'osm-buildings': true,
  'industrial-parks': true,
  districts: true,
  'existing-buildings': true,
  'development-plots': true,
  'proposed-developments': true,
  zones: false,
  'solar-resource': false,
  'land-use': false,
  flood: false,
  'regional-aggregate': false,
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
  geometry: GeoPolygon;
  ring: LonLat[];
  anchor: LonLat;
  isMultiPolygon: boolean;
  sourceLabel: string;
}

export interface MapCameraState {
  center: LonLat;
  zoom: number;
  pitch: number;
  bearing: number;
}

export interface AccountGisSnapshot {
  camera: MapCameraState | null;
  layers: Record<LayerId, boolean>;
  selectedFeatureId: string | null;
  selectedOsm: OsmBuildingSelection | null;
  selectedRegion: JohorRegionFeature | null;
  multiSelectIds: string[];
  multiOsmBuildings: Record<string, OsmBuildingSelection>;
  multiSelectMode: boolean;
  drawnSites: DrawnSite[];
  view3d: boolean;
}

export const GIS_PERSIST_VERSION = 4;

export function sanitizeGisLayers(raw?: Partial<Record<LayerId, unknown>> | null): Record<LayerId, boolean> {
  const next = { ...DEFAULT_LAYERS };
  if (!raw || typeof raw !== 'object') return next;
  for (const key of Object.keys(DEFAULT_LAYERS) as LayerId[]) {
    if (typeof raw[key] === 'boolean') next[key] = raw[key] as boolean;
  }
  return next;
}

function emptySnapshot(overrides: Partial<AccountGisSnapshot> = {}): AccountGisSnapshot {
  return {
    camera: null,
    layers: { ...DEFAULT_LAYERS },
    selectedFeatureId: null,
    selectedOsm: null,
    selectedRegion: null,
    multiSelectIds: [],
    multiOsmBuildings: {},
    multiSelectMode: false,
    drawnSites: [],
    view3d: true,
    ...overrides,
  };
}

function pickSnapshot(s: AccountGisSnapshot): AccountGisSnapshot {
  return {
    camera: s.camera,
    layers: s.layers,
    selectedFeatureId: s.selectedFeatureId,
    selectedOsm: s.selectedOsm,
    selectedRegion: s.selectedRegion,
    multiSelectIds: s.multiSelectIds,
    multiOsmBuildings: s.multiOsmBuildings,
    multiSelectMode: s.multiSelectMode,
    drawnSites: s.drawnSites,
    view3d: s.view3d,
  };
}

interface GisState extends AccountGisSnapshot {
  activeAccountId: string;
  byAccount: Record<string, AccountGisSnapshot>;
  switchAccount: (projectId: string) => void;
  setCamera: (camera: MapCameraState | null) => void;
  toggleLayer: (id: LayerId) => void;
  select: (id: string | null) => void;
  selectOsm: (b: OsmBuildingSelection | null) => void;
  selectRegion: (r: JohorRegionFeature | null) => void;
  toggleMulti: (id: string) => void;
  toggleMultiOsm: (b: OsmBuildingSelection) => void;
  setMultiSelectMode: (v: boolean) => void;
  clearSelection: () => void;
  addDrawnSite: (s: DrawnSite) => void;
  removeDrawnSite: (id: string) => void;
  setView3d: (v: boolean) => void;
}

const initialSnapshot = emptySnapshot();

const initial = {
  ...initialSnapshot,
  activeAccountId: DEFAULT_ACCOUNT_PROJECT_ID,
  byAccount: {} as Record<string, AccountGisSnapshot>,
};

export const useGis = create<GisState>()(
  persist(
    (set) => {
      const updateActive = (fn: (s: GisState) => Partial<AccountGisSnapshot>) =>
        set((s) => {
          const patch = fn(s);
          const nextSnap = pickSnapshot({ ...s, ...patch });
          return {
            ...patch,
            byAccount: {
              ...s.byAccount,
              [s.activeAccountId]: nextSnap,
            },
          };
        });

      return {
        ...initial,
        switchAccount: (projectId) =>
          set((s) => {
            if (!projectId || projectId === s.activeAccountId) return s;
            const savedCurrent = pickSnapshot(s);
            const nextByAccount = { ...s.byAccount, [s.activeAccountId]: savedCurrent };
            const target = nextByAccount[projectId] ? pickSnapshot(nextByAccount[projectId]) : emptySnapshot();
            return {
              ...target,
              activeAccountId: projectId,
              byAccount: { ...nextByAccount, [projectId]: target },
            };
          }),
        setCamera: (camera) => updateActive(() => ({ camera })),
        toggleLayer: (id) => updateActive((s) => ({ layers: { ...s.layers, [id]: !s.layers[id] } })),
        select: (selectedFeatureId) => updateActive(() => ({ selectedFeatureId, selectedOsm: null, selectedRegion: null })),
        selectOsm: (selectedOsm) => updateActive(() => ({ selectedOsm, selectedFeatureId: selectedOsm ? selectedOsm.id : null, selectedRegion: null })),
        selectRegion: (selectedRegion) => updateActive(() => ({ selectedRegion, selectedFeatureId: selectedRegion ? selectedRegion.id : null, selectedOsm: null })),
        toggleMulti: (id) =>
          updateActive((s) => ({
            multiSelectIds: s.multiSelectIds.includes(id) ? s.multiSelectIds.filter((x) => x !== id) : [...s.multiSelectIds, id],
          })),
        toggleMultiOsm: (b) =>
          updateActive((s) => {
            const exists = s.multiSelectIds.includes(b.id);
            const nextIds = exists ? s.multiSelectIds.filter((x) => x !== b.id) : [...s.multiSelectIds, b.id];
            const nextMap = { ...s.multiOsmBuildings };
            if (exists) delete nextMap[b.id];
            else nextMap[b.id] = b;
            return { multiSelectIds: nextIds, multiOsmBuildings: nextMap };
          }),
        setMultiSelectMode: (multiSelectMode) => updateActive(() => ({ multiSelectMode, multiSelectIds: [], multiOsmBuildings: {} })),
        clearSelection: () => updateActive(() => ({ selectedFeatureId: null, selectedOsm: null, selectedRegion: null, multiSelectIds: [], multiOsmBuildings: {} })),
        addDrawnSite: (site) => updateActive((s) => ({ drawnSites: [...s.drawnSites, site], selectedFeatureId: site.id, selectedOsm: null, selectedRegion: null })),
        removeDrawnSite: (id) =>
          updateActive((s) => ({
            drawnSites: s.drawnSites.filter((d) => d.id !== id),
            selectedFeatureId: s.selectedFeatureId === id ? null : s.selectedFeatureId,
          })),
        setView3d: (view3d) => updateActive(() => ({ view3d })),
      };
    },
    {
      name: `${STORAGE_PREFIX}p01:gis`,
      version: GIS_PERSIST_VERSION,
      storage: createJSONStorage(() => safeStorage),
      partialize: (s) => ({
        activeAccountId: s.activeAccountId,
        byAccount: { ...s.byAccount, [s.activeAccountId]: pickSnapshot(s) },
        camera: s.camera,
        layers: s.layers,
        selectedFeatureId: s.selectedFeatureId,
        selectedOsm: s.selectedOsm,
        selectedRegion: s.selectedRegion,
        view3d: s.view3d,
        drawnSites: s.drawnSites,
      }),
      migrate: (persisted, version) => {
        const prev = (persisted ?? {}) as Partial<GisState>;
        const drawnSites = Array.isArray(prev.drawnSites) ? prev.drawnSites : [];
        const view3d = typeof prev.view3d === 'boolean' ? prev.view3d : true;
        if (version < GIS_PERSIST_VERSION) {
          const snap = emptySnapshot({ layers: { ...DEFAULT_LAYERS }, view3d, drawnSites });
          return {
            ...snap,
            activeAccountId: DEFAULT_ACCOUNT_PROJECT_ID,
            byAccount: { [DEFAULT_ACCOUNT_PROJECT_ID]: snap },
          };
        }
        return prev;
      },
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<GisState>;
        const accountId = p.activeAccountId || current.activeAccountId;
        const sanitizedByAccount: Record<string, AccountGisSnapshot> = {};
        if (p.byAccount && typeof p.byAccount === 'object') {
          for (const [k, v] of Object.entries(p.byAccount)) {
            if (!v || typeof v !== 'object') continue;
            sanitizedByAccount[k] = emptySnapshot({
              ...v,
              layers: sanitizeGisLayers(v.layers),
              drawnSites: Array.isArray(v.drawnSites) ? v.drawnSites : [],
              view3d: typeof v.view3d === 'boolean' ? v.view3d : true,
            });
          }
        }
        const activeSnap =
          sanitizedByAccount[accountId] ??
          emptySnapshot({
            camera: p.camera ?? null,
            layers: sanitizeGisLayers(p.layers),
            selectedFeatureId: p.selectedFeatureId ?? null,
            selectedOsm: p.selectedOsm ?? null,
            selectedRegion: p.selectedRegion ?? null,
            drawnSites: Array.isArray(p.drawnSites) ? p.drawnSites : [],
            view3d: typeof p.view3d === 'boolean' ? p.view3d : true,
          });
        sanitizedByAccount[accountId] = activeSnap;
        return {
          ...current,
          ...activeSnap,
          activeAccountId: accountId,
          byAccount: sanitizedByAccount,
        };
      },
    },
  ),
);

registerReset('p01:gis', () => useGis.setState({ ...initial, byAccount: {} }));
