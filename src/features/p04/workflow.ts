import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { currentResetGeneration, registerReset, safeStorage } from '@/stores/reset';
import { getP04Context } from '@/services/p04/canonical';
import { useSession } from '@/stores/session';
import { emit } from '@/stores/events';
import {
  adoptionVersion,
  milestoneBlockers,
  reconcileMilestones,
  isMilestoneCurrent,
  type Pathway,
} from './adoptionRules';
import type { RevisionDraft } from '@/domain/monitoring/revisions';
import { monitoringEvidenceVersion } from '@/domain/monitoring/diagnosis';
import { useJourneys } from '@/services/p04/journeys';
import type { P04Request } from '@/services/p04/contracts';
import type { Observation } from '@/services/p04/canonical';
import { preferredScenario, requirePreferred } from '@/services/p04/inputs';
import { reconcilePendingRequests } from '@/services/p04/evidenceVersion';
import type { SupplierRoute } from '@/services/p04/suppliers';
import { evaluateSelectedSupplierQuote, type SupplierQuoteEvaluation } from '@/services/p04/quoteEvaluation';

export type LoanState =
  | 'MISSING_DOCUMENTS'
  | 'READY_FOR_SUBMISSION'
  | 'SUBMITTED_DEMO'
  | 'UNDER_REVIEW_DEMO'
  | 'ADDITIONAL_DOCUMENTS_REQUESTED'
  | 'INDICATIVE_OFFER_DEMO'
  | 'APPROVED_DEMO'
  | 'DECLINED_DEMO'
  | 'ACCEPTED_DEMO'
  | 'WITHDRAWN';
export interface Audit {
  at: string;
  actor: string;
  action: string;
  reason: string;
  snapshotId: string;
}
export interface Overlay {
  demoFastTrack?: import('@/services/p04/demoLifecycleTypes').DemoFastTrackRun;
  demoBusinessRecords?: import('@/services/p04/demoLifecycleTypes').DemoBusinessRecord[];
  demoOperationalReview?: import('@/services/p04/demoLifecycleTypes').DemoOperationalReview;
  supplierConfirmation?: { quoteId: string; supplierId: string; snapshotId: string; capexRm: number; annualOmRm: number; ppaRateRmPerKwh?: number; ppaTermYears?: number; simulated: true };
  integrationRequests?: P04Request[];
  externalBlockers?: string[];
  financeTermsRequireEvaluation?: boolean;
  revisionParentSnapshotId?: string;
  importedObservations?: Observation[];
  preferredSelection?: { at: string; reason: string };
  studioDecisionReviewId?: string;
  diagnosisActions?: Record<string, { action: string; reason: string; at: string; evidenceVersion: string }>;
  adoptionContext?: {
    pathway: Pathway;
    scenarioId: string;
    version: string;
    propertyMode: 'OWNED' | 'RENTED';
  };
  purchaseFundingEvidence?: string;
  ppaEvidence?: string;
  procurementEvidence?: string;
  procurementActivationEvidence?: string;
  rfqRecordId?: string;
  leaseResolutionEvidence?: string;
  rentalConsent?: string;
  milestoneRecords?: {
    id: string;
    version: string;
    status: 'COMPLETED' | 'NOT_APPLICABLE' | 'REVIEW_REQUIRED';
    evidence: string;
    at: string;
  }[];
  approvalHistory?: {
    version: string;
    decision: string;
    reason: string;
    at: string;
  }[];
  quoteEvaluations?: {
    id: string;
    quoteId: string;
    parentSnapshotId: string;
    scenarioVersion: string;
    resultSnapshotId?: string;
    supplierId?: string;
    rfqId?: string;
    procurementRoute?: SupplierRoute;
    ppaRateRmPerKwh?: number | null;
    ppaTermYears?: number | null;
    status: 'PENDING_P02' | 'EVALUATED' | 'EVALUATION_REQUIRED' | 'UNSUPPORTED' | 'STALE';
    financing?: SupplierQuoteEvaluation['financing'];
    evaluatedRevision?: number;
    evaluationMessage?: string;
    capexRm: number | null;
    createdAt: string;
  }[];
  alertSettings?: { version: number; coverage: number; threshold: number };
  snoozedEvents?: Record<string, string>;
  documents: string[];
  loan: LoanState;
  milestones: string[];
  review: string;
  landlord: string;
  rfq: string;
  inspection: string;
  contract: boolean;
  quoteDraft: string | null;
  revision: string;
  audit: Audit[];
  regulatoryEvidence?: boolean;
  installationEvidence?: {
    assetId: string;
    capacityKwp: number;
    date: string;
    proof: string;
    panelCount?: number;
    moduleW?: number;
    acCapacityKw?: number;
    annualForecastKwh?: number;
  };
  commissioningEvidence?: { date: string; proof: string };
  observationCorrections?: Record<
    string,
    {
      generationKwh: number | null;
      coveragePct: number;
      source: string;
      at: string;
      reason: string;
    }
  >;
  revisionDraft?: RevisionDraft;
  revisionHistory?: RevisionDraft[];
  decisionSnapshots?: {
    id: string;
    parentId: string;
    eventId: string;
    additionalKwp: number;
    proposedTotalKwp: number;
    installedKwp: 200;
    createdAt: string;
    status: 'APPROVED_INTERNAL_DEMO';
  }[];
}
export function initialOverlay(projectId: string, snapshotId?: string): Overlay {
  const c = getP04Context(projectId, 'BUSINESS', snapshotId);
  return {
    documents: c.inputOrigin ? [] :
      c.finance?.documents
        .filter((d) => d.state === 'RECEIVED_DEMO')
        .map((d) => d.name) ?? [],
    loan: 'MISSING_DOCUMENTS',
    milestones: ['MILE-01'],
    review: 'PENDING',
    landlord: 'PENDING',
    rfq: 'DRAFT',
    inspection: 'NOT_STARTED',
    contract: false,
    quoteDraft: null,
    revision: 'IN_REVIEW',
    audit: [],
    revisionParentSnapshotId: c.inputOrigin?.source.snapshotId,
    externalBlockers: [...new Set([...c.integrationBlockers, ...(c.supplied ? c.result?.blockers ?? [] : [])].filter((blocker) => blocker.severity === 'BLOCKING' && blocker.status !== 'RESOLVED').map((blocker) => blocker.id)), ...(c.supplied && ['INELIGIBLE', 'INSUFFICIENT_EVIDENCE'].includes(c.result?.screening ?? '') ? ['Evaluated scenario requires a supported new evaluation'] : [])],
  };
}
export const workflowKey = (projectId: string, snapshotId: string) =>
  `${projectId}:${snapshotId}`;
interface WorkflowStore {
  overlays: Record<string, Overlay>;
  update: (
    projectId: string,
    snapshotId: string,
    action: string,
    reason: string,
    change: (previous: Overlay) => Overlay,
  ) => void;
}
export const useWorkflow = create<WorkflowStore>()(
  persist(
    (set, get) => ({
      overlays: {},
      update: (projectId, snapshotId, action, reason, change) => {
        const role = useSession.getState().role;
        if (
          role === 'APPROVER' &&
          !['INTERNAL_DECISION', 'REVISION_DECISION', 'STUDIO_REVIEW_RECEIVED'].includes(action)
        )
          throw new Error('This workflow action requires a business editor.');
        const c = getP04Context(projectId, role, snapshotId);
        if (action === 'FINANCE_STATE_CHANGED') {
          const finance = c.finance;
          if (!finance || finance.requestedRm == null || finance.requestedRm <= 0 || finance.equityRm == null || finance.monthlyPaymentRm == null) throw new Error('Save complete evaluated financing amounts before progressing the application.');
        }
        if (!c.snapshots.some((s) => s.id === snapshotId))
          throw new Error('A saved, matching snapshot is required.');
        if (!reason.trim())
          throw new Error('Enter a reason or synthetic evidence reference.');
        const key = workflowKey(projectId, snapshotId);
        const previous = get().overlays[key] ?? initialOverlay(projectId, snapshotId);
        let next = reconcileMilestones(
          previous,
          change(structuredClone(previous)),
          snapshotId,
          reason,
        );
        if (next.installationEvidence && JSON.stringify(previous.installationEvidence) !== JSON.stringify(next.installationEvidence) && next.installationEvidence.capacityKwp !== c.result?.capacityKwp.value) throw new Error('Installation capacity must match this evaluated scenario version.');
        if (['FINANCE_STATE_CHANGED', 'RFQ_PREPARED', 'REVIEW_REQUESTED', 'INTERNAL_DECISION', 'INSTALLATION_EVIDENCE_RECORDED', 'COMMISSIONING_EVIDENCE_RECORDED'].includes(action)) requirePreferred(projectId, snapshotId);
        if ((preferredScenario(projectId)?.snapshotId === snapshotId || action === 'PREFERRED_SCENARIO_SELECTED')
          && (!c.snapshots[0]?.input.assets.some((asset) => asset.state === 'INSTALLED') || next.revisionParentSnapshotId)) {
          next = synchroniseMilestones(next);
        }
        next = reconcilePendingRequests(next);
        if (
          next.revisionDraft &&
          next.revisionDraft.evidenceVersion !== monitoringEvidenceVersion(next)
        ) {
          const d = next.revisionDraft;
          next = {
            ...next,
            revisionDraft: {
              ...d,
              requiresReevaluation: true,
              status: ['APPROVED_INTERNAL_DEMO', 'DECLINED'].includes(d.status)
                ? d.status
                : 'REEVALUATION_REQUIRED',
            },
          };
        }
        const audit = {
          at: new Date().toISOString(),
          actor: role,
          action,
          reason: reason.trim().slice(0, 240),
          snapshotId,
        };
        set((s) => ({
          overlays: {
            ...s.overlays,
            [key]: { ...next, audit: [audit, ...previous.audit] },
          },
        }));
        const type =
          action === 'QUOTE_CONFIRMED'
            ? 'QUOTE_CONFIRMED'
            : next.loan === 'DECLINED_DEMO' && previous.loan !== next.loan
              ? 'FINANCE_DECLINED'
              : ['OBSERVATION_IMPORTED', 'OBSERVATIONS_RECEIVED'].includes(action)
                ? 'OBSERVATION_IMPORTED'
                : next.revisionDraft?.status === 'APPROVED_INTERNAL_DEMO' &&
                    previous.revisionDraft?.status !== next.revisionDraft.status
                  ? 'REVISION_APPROVED'
                  : 'P04_WORKFLOW_CHANGED';
        emit({
          type,
          projectId,
          snapshotId,
          scenarioId: next.adoptionContext?.scenarioId ?? c.snapshots[0].input.scenarioId,
          revision: c.snapshots[0].input.revision,
          action,
        });
        const quoteDraft = next.quoteDraft;
        if (action === 'QUOTE_CONFIRMED' && quoteDraft && previous.quoteDraft !== quoteDraft &&
          next.quoteEvaluations?.some((entry) => entry.id === quoteDraft)) {
          const generation = currentResetGeneration();
          const recordEvaluation = (result: SupplierQuoteEvaluation | null, message?: string) => {
            const current = get().overlays[key];
            if (current?.quoteDraft !== quoteDraft || currentResetGeneration() !== generation) return;
            set((state) => ({ overlays: { ...state.overlays, [key]: {
              ...current,
              quoteEvaluations: current.quoteEvaluations?.map((entry) => entry.id === quoteDraft
                ? result
                  ? { ...entry, status: 'EVALUATED', financing: result.financing, evaluatedRevision: result.evaluation.revision }
                  : { ...entry, status: 'EVALUATION_REQUIRED', evaluationMessage: message }
                : entry),
            } } }));
          };
          void evaluateSelectedSupplierQuote(projectId, snapshotId, next)
            .then((result) => { if (result) recordEvaluation(result); })
            .catch((error: unknown) => recordEvaluation(null, error instanceof Error ? error.message : 'Quotation evaluation is unavailable.'));
        }
      },
    }),
    {
      name: 'enerpath:p04:workflow:v1',
      version: 1,
      storage: createJSONStorage(() => safeStorage),
    },
  ),
);
registerReset('p04:workflow', () => useWorkflow.setState({ overlays: {} }));
// Consent changes affect the rented projection only, including a new successor draft.
useJourneys.subscribe((state, previous) => {
  const changed = state.proposals.filter((proposal) => {
    const prior = previous.proposals.find((record) => record.id === proposal.id);
    return !prior || prior.status !== proposal.status;
  });
  for (const p of changed) {
  useWorkflow.setState((s) => ({
    overlays: Object.fromEntries(
      Object.entries(s.overlays).map(([key, o]) => {
        if (
          !key.startsWith(p.projectId + ':') ||
          o.adoptionContext?.scenarioId !== p.scenarioId ||
          o.adoptionContext.version !== p.scenarioVersion
        )
          return [key, o];
        return [
          key,
          reconcilePendingRequests(synchroniseMilestones(reconcileMilestones(
            o,
            { ...o, rentalConsent: p.status },
            p.scenarioVersion,
            `Landlord proposal ${p.id}: ${p.status}`,
          ))),
        ];
      }),
    ),
  }));
  }
});

const loanEdges: Record<LoanState, LoanState[]> = {
  MISSING_DOCUMENTS: ['READY_FOR_SUBMISSION'],
  READY_FOR_SUBMISSION: ['SUBMITTED_DEMO'],
  SUBMITTED_DEMO: ['UNDER_REVIEW_DEMO', 'WITHDRAWN'],
  UNDER_REVIEW_DEMO: [
    'ADDITIONAL_DOCUMENTS_REQUESTED',
    'INDICATIVE_OFFER_DEMO',
    'DECLINED_DEMO',
    'WITHDRAWN',
  ],
  ADDITIONAL_DOCUMENTS_REQUESTED: ['READY_FOR_SUBMISSION'],
  INDICATIVE_OFFER_DEMO: ['APPROVED_DEMO', 'DECLINED_DEMO', 'WITHDRAWN'],
  APPROVED_DEMO: ['ACCEPTED_DEMO', 'WITHDRAWN'],
  DECLINED_DEMO: [],
  ACCEPTED_DEMO: [],
  WITHDRAWN: [],
};
export function transitionLoan(
  o: Overlay,
  next: LoanState,
  required: number | readonly string[],
): Overlay {
  if (o.loan === next) return o;
  if (!loanEdges[o.loan].includes(next))
    throw new Error(
      'This transition is not available from the current application state.',
    );
  if (
    ['READY_FOR_SUBMISSION', 'SUBMITTED_DEMO'].includes(next) &&
    (typeof required === 'number' ? new Set(o.documents).size !== required : required.some((name) => !o.documents.includes(name)))
  )
    throw new Error('Complete the required evidence first.');
  if (['APPROVED_DEMO', 'ACCEPTED_DEMO'].includes(next) && o.financeTermsRequireEvaluation)
    throw new Error('Changed financing terms require a new saved financial evaluation before acceptance.');
  return { ...o, loan: next };
}
export const nextLoanStates = (o: Overlay) => loanEdges[o.loan];
export function synchroniseMilestones(o: Overlay): Overlay {
  let next = o;
  for (const id of ['MILE-02', 'MILE-03', 'MILE-04', 'MILE-05', 'MILE-06', 'MILE-07']) {
    if (milestoneBlockers(next, id).length === 0 && !isMilestoneCurrent(next, id)) next = completeMilestone(next, id, 'Derived from confirmed business conditions');
  }
  return next;
}
export function completeMilestone(
  o: Overlay,
  id: string,
  reason = 'Synthetic prerequisite evidence checked',
): Overlay {
  const missing = milestoneBlockers(o, id);
  if (missing.length) throw new Error(missing.join('; '));
  const notApplicable =
    ['MILE-03', 'MILE-04', 'MILE-07'].includes(id) && o.adoptionContext?.pathway === 'PROCUREMENT';
  return {
    ...o,
    milestones: [...new Set([...o.milestones, id])],
    milestoneRecords: [
      ...(o.milestoneRecords ?? []),
      {
        id,
        version: adoptionVersion(o),
        status: notApplicable ? 'NOT_APPLICABLE' : 'COMPLETED',
        evidence: JSON.stringify({
          reason,
          review: o.review,
          property:
            o.adoptionContext?.propertyMode === 'RENTED'
              ? o.rentalConsent
              : o.landlord,
          rfq: o.rfq,
          inspection: o.inspection,
          loan: o.loan,
          contract: o.contract,
          regulatory: o.regulatoryEvidence,
        }),
        at: new Date().toISOString(),
      },
    ],
  };
}
