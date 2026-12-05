/**
 * P05 privacy + consent + audit store (FR-096–FR-100). Private-by-default:
 * the demo enterprise contributes to regional aggregates only after explicit
 * opt-in. Revocation stops future contribution; prior exports are not recalled.
 */
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { getFixture } from '@/fixtures/loader';
import type { CohortMember, InterventionControls } from '@/domain/regional';
import { registerReset, safeStorage } from './reset';
import { useSession } from './session';

/** Cohort member that represents the signed-in demo enterprise. */
export const OWN_COHORT_ID = 'REG-01';

export interface AuditEntry {
  id: string;
  at: string;
  actorRole: string;
  action: string;
  objectId: string;
  version: string;
  reason: string;
}

export interface SavedIntervention {
  name: string;
  controls: InterventionControls;
  savedAt: string;
}

interface PrivacyState {
  shareRegional: boolean;
  /** Fields the user chose to include in the aggregate contribution. */
  contributionFields: string[];
  audit: AuditEntry[];
  savedInterventions: SavedIntervention[];
  grantRegional: (fields: string[]) => void;
  revokeRegional: (reason?: string) => void;
  log: (e: Omit<AuditEntry, 'id' | 'at' | 'actorRole'> & { actorRole?: string }) => void;
  saveIntervention: (s: SavedIntervention) => void;
}

const seedAudit: AuditEntry[] = [
  { id: 'AUD-001', at: '2026-12-05T09:00:00+08:00', actorRole: 'BUSINESS', action: 'SCENARIO_SAVED', objectId: 'PROJ-A', version: 'SNAP-A-001', reason: 'Original plan saved for review' },
  { id: 'AUD-002', at: '2026-12-05T09:05:00+08:00', actorRole: 'POLICY_ADMIN', action: 'POLICY_VERSION_PUBLISHED', objectId: 'ATAP-2026', version: 'ATAP-2026', reason: 'Demo policy version active' },
  { id: 'AUD-003', at: '2026-12-05T09:10:00+08:00', actorRole: 'BUSINESS', action: 'DOCUMENT_SHARED', objectId: 'DEMO-SHARE-LAND-A', version: 'DEMO-LAND-A-r1', reason: 'Landlord proposal shared (scoped)' },
];

const initial = () => ({
  shareRegional: false,
  contributionFields: [] as string[],
  audit: seedAudit,
  savedInterventions: [] as SavedIntervention[],
});

let seq = 100;
const nextId = () => `AUD-${++seq}`;

export const usePrivacy = create<PrivacyState>()(
  persist(
    (set) => ({
      ...initial(),
      log: (e) =>
        set((s) => ({
          audit: [{ id: nextId(), at: new Date().toISOString(), actorRole: e.actorRole ?? useSession.getState().role, action: e.action, objectId: e.objectId, version: e.version, reason: e.reason }, ...s.audit],
        })),
      grantRegional: (fields) => {
        set({ shareRegional: true, contributionFields: fields });
        usePrivacy.getState().log({ action: 'CONSENT_GRANTED', objectId: 'CONSENT-A', version: 'regional-aggregate-v1', reason: `Opt-in: ${fields.join(', ')}` });
      },
      revokeRegional: (reason = 'User revoked regional contribution') => {
        set({ shareRegional: false, contributionFields: [] });
        usePrivacy.getState().log({ action: 'CONSENT_REVOKED', objectId: 'CONSENT-A', version: 'regional-aggregate-v1', reason });
      },
      saveIntervention: (si) => {
        set((s) => ({ savedInterventions: [si, ...s.savedInterventions.filter((x) => x.name !== si.name)] }));
        usePrivacy.getState().log({ action: 'INTERVENTION_SAVED', objectId: si.name, version: 'intervention-v1', reason: 'Named aggregate scenario saved' });
      },
    }),
    { name: 'enerpath:p05:privacy:v1', version: 1, storage: createJSONStorage(() => safeStorage) },
  ),
);
registerReset('p05:privacy', () => usePrivacy.setState(initial()));

/** Synthetic cohort (engine-only). Never rendered row-by-row in any UI. */
export function regionalCohort(): CohortMember[] {
  return (getFixture() as unknown as { regionalEngineOnlySyntheticCohort: CohortMember[] }).regionalEngineOnlySyntheticCohort;
}

/** Ids excluded from aggregates given the current consent state. */
export function excludedCohortIds(shareRegional: boolean): string[] {
  return shareRegional ? [] : [OWN_COHORT_ID];
}
