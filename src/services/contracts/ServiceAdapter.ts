/**
 * Typed service boundary (§9.3, canonical §12). Features call ONLY this
 * interface; the mock implementation reads the canonical fixture and a future
 * HTTP adapter can replace it without touching pages.
 */
import type {
  AcquisitionTask,
  DataQuality,
  ExtractedField,
  ProjectMode,
  ProjectSummary,
  Role,
  ScenarioResult,
  SiteProfile,
} from '@/contracts/domain';
import type { FixtureBill, FixtureFutureDemandCase, FixtureGeometry, FixtureGeometryFuture, FixtureSiteContext, FixtureSource } from '@/contracts/fixture';
import type { LonLat } from '@/domain/geometry/polygon';

export type GeometryStatus = 'VERIFIED' | 'ESTIMATED' | 'SIMULATED';

export interface MapFeature {
  id: string;
  layer: 'existing-buildings' | 'development-plots' | 'proposed-developments' | 'zones' | 'solar-resource' | 'regional-aggregate';
  name: string;
  siteId?: string;
  projectId?: string;
  mode?: ProjectMode;
  geometryStatus: GeometryStatus;
  ring: LonLat[];
  anchor: LonLat;
  areaM2: number | null;
  heightM: number | null;
  sourceLabel: string;
  sourceUrl?: string;
  sourceDate?: string;
  planningStatus: string;
  /** Free-form properties for tooltips (no private data). */
  props: Record<string, string | number | null>;
}

export interface PublicReferenceCard {
  kind: 'company' | 'park';
  name: string;
  detail: string;
  source: string;
  disclaimer: string;
}

export interface SiteDetail {
  site: SiteProfile;
  context: FixtureSiteContext | null;
  publicReferences: PublicReferenceCard[];
  missingEvidence: string[];
  relatedAuthority: string | null;
}

export interface DemoDocument {
  id: string;
  name: string;
  kind: 'TNB_BILL';
  description: string;
  watermark: string;
}

export interface ExtractionResult {
  documentId: string;
  adapter: 'MOCK' | 'VERIFIED';
  label: string;
  status: 'REVIEW_REQUIRED' | 'NO_EXTRACTION';
  fields: ExtractedField[];
  bills: FixtureBill[];
}

export interface PathwayRef {
  id: string;
  rank: number;
  label: string;
  screening: string;
  reason: string;
}

/** inputHash for unedited canonical inputs — the only case the mock returns a fixture result for. */
export const GOLDEN_INPUT_HASH = 'FIXTURE';

export interface EvaluateRequest {
  projectId: string;
  scenarioId: string;
  revision: number;
  inputHash: string;
}

export interface EvaluateResponse {
  projectId: string;
  scenarioId: string;
  revision: number;
  source: 'FIXTURE' | 'COMPUTED' | 'UNSUPPORTED';
  result: ScenarioResult | null;
  note: string;
}

export interface ObservationSummary {
  id: string;
  period: string;
  baselineKwh: number | null;
  weatherAdjustedKwh: number | null;
  actualKwh: number | null;
  coveragePct: number;
}

/** Map camera defaults (canonical mapDefaults). */
export interface MapDefaults {
  center: LonLat;
  zoom: number;
  siteAZoom: number;
  siteBZoom: number;
  offlineFallback: string;
}

/** Synthetic local-metre building geometry for the 3D building view (P01 preview, P03 editor). */
/** Solar resource and demand inputs for a site design view. All values are fixture assumptions. */
export interface SiteResource {
  /** kWh/kWp/yr, assumed uniform for the site. */
  annualSpecificYield: number;
  /** kWh/kWp per month, Jan..Dec, assumed profile. */
  monthlySpecificYield: number[];
  annualDemandKwh: number;
  latitude: number;
  label: string;
}

export type SiteGeometry =
  | { siteId: string; kind: 'EXISTING'; anchor: LonLat; geometry: FixtureGeometry; proposedPanelCount: number; moduleW: number; obstacleLabel: string; resource: SiteResource }
  | { siteId: string; kind: 'FUTURE'; anchor: LonLat; geometry: FixtureGeometryFuture; proposedPanelCount: number; moduleW: number; obstacleLabel: string; resource: SiteResource };

export interface RoleScope {
  role: Role;
}

export interface ServiceAdapter {
  readonly kind: 'mock' | 'http';
  listProjects(scope: RoleScope): Promise<ProjectSummary[]>;
  getSite(siteId: string, scope: RoleScope): Promise<SiteDetail>;
  getMapFeatures(scope: RoleScope): Promise<MapFeature[]>;
  listDemoDocuments(projectId: string): Promise<DemoDocument[]>;
  extractDocument(req: { demoDocumentId: string } | { fileName: string; mimeType: string; sizeBytes: number }, signal?: AbortSignal): Promise<ExtractionResult>;
  getBills(projectId: string): Promise<FixtureBill[]>;
  enrichAssessment(projectId: string, mode: ProjectMode, signal?: AbortSignal): Promise<AcquisitionTask[]>;
  retryAcquisitionTask(projectId: string, taskId: string): Promise<AcquisitionTask>;
  getFutureDemandCases(projectId: string): Promise<FixtureFutureDemandCase[]>;
  /** Stub until P02 integrates: returns the fixture result for golden scenario IDs only. */
  evaluateScenario(req: EvaluateRequest, signal?: AbortSignal): Promise<EvaluateResponse>;
  getPathways(projectId: string): Promise<PathwayRef[]>;
  getRoadmap(projectId: string): Promise<{ id: string; title: string; status: string }[]>;
  getObservationSummary(projectId: string): Promise<ObservationSummary[]>;
  listSources(): Promise<FixtureSource[]>;
  getMapDefaults(): Promise<MapDefaults>;
  getSiteGeometry(siteId: string): Promise<SiteGeometry>;
}

/** Common evidence label used by adapters for fixture-backed values. */
export interface ProvenanceTag {
  quality: DataQuality;
  label: string;
}
