import type { Blocker } from '@/contracts/domain';
import type { ScenarioDraftInput } from '@/services/contracts/ServiceAdapter';
import type raw from '@/fixtures/enerpath.v1.json';
import type { Snapshot, Observation } from './canonical';
import type { RevisionHandoff } from '@/domain/monitoring/revisions';
import type { FinanceOffer, Recipient } from './shares';

/** P03 owns saved snapshots; P04 consumes an immutable, evaluated version. */
export interface P04Identity {
  projectId: string;
  scenarioId: string;
  snapshotId: string;
  revision: number;
}
export interface P04Input {
  contractVersion: 'P04-1';
  project: (typeof raw)['projects'][number];
  site: (typeof raw)['sites'][number];
  saved: Snapshot;
  assessment?: ScenarioDraftInput;
  policyBlockers: Blocker[];
  observations: Observation[];
  commissioningDate?: string;
  finance?: (typeof raw)['financeApplication'];
  evaluatedLoanTerms?: FinanceOffer;
  monthlyCosts?: { beforeSolarRm: number | null; afterSolarRm: number | null; monthlyDebtRm: number | null; monthlyOmRm: number | null; assumptions: string[] };
  origin?: { requestId: string; source: P04Identity };
  suppliers?: (typeof raw)['quotes'];
  landlord?: (typeof raw)['landlordProposal'];
  alternatives?: (typeof raw)['scenarioResults'];
}
export type P04RequestDetail =
  | { kind: 'QUOTE_EVALUATION'; quoteId: string; capexRm: number | null; annualOmRm: number | null; includedOmYears: number | null; ppaRateRmPerKwh?: number | null; confirmedAssumptions: string[] }
  | { kind: 'FINANCING_TERMS'; offer: FinanceOffer }
  | { kind: 'ALTERNATIVE_PATHWAY'; scenarioId: string }
  | { kind: 'EXPANSION_REVISION'; handoff: RevisionHandoff }
  | { kind: 'STAKEHOLDER_SHARING'; recipient: Recipient; purpose: string; fields: Record<string, string | number>; expiresAt: string };
export interface P04Request {
  contractVersion: 'P04-1';
  id: string;
  source: P04Identity;
  evidenceVersion: string;
  detail: P04RequestDetail;
  status: 'PENDING_EXTERNAL' | 'EVALUATED' | 'UNSUPPORTED' | 'STALE';
  reason: string;
  createdAt: string;
  resultSnapshotId?: string;
}
export interface P04EvaluationReturn {
  contractVersion: 'P04-1';
  requestId: string;
  source: P04Identity;
  evidenceVersion: string;
  status: 'EVALUATED' | 'UNSUPPORTED';
  saved?: P04Input;
  note: string;
}
export interface P04ObservationBatch {
  source: P04Identity;
  sourceLabel: string;
  records: Observation[];
}
export interface P04SharingContext {
  shareId: string;
  role: Recipient;
  source: P04Identity;
  expiresAt: string;
  revoked: boolean;
  fields: Record<string, string | number>;
}
export interface P04AdoptionStatus {
  source: P04Identity;
  review: string;
  financingReady: boolean;
  milestones: { id: string; current: boolean; blockers: string[] }[];
  installed: { capacityKwp: number | null; commissioningDate: string | null; assetIds: string[] };
}
/** P05 authorises and redacts this input; P04 checks local identity/expiry only. */
export function validateSharingContext(context: P04SharingContext, role: Recipient, now = Date.now()): P04SharingContext {
  if (!context.shareId || context.revoked || context.role !== role || !Number.isFinite(Date.parse(context.expiresAt)) || Date.parse(context.expiresAt) <= now || !context.source.projectId || !context.source.scenarioId || !context.source.snapshotId || !Number.isInteger(context.source.revision) || context.source.revision < 1) throw new Error('Sharing context is expired, revoked, mismatched or incomplete.');
  if (Object.keys(context.fields).some((field) => /bank statement|raw bill|available.?cash|working capital|password/i.test(field))) throw new Error('Confidential fields are outside stakeholder scope.');
  return structuredClone(context);
}
