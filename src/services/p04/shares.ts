import { reconcilePendingRequests } from './evidenceVersion';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Role } from '@/contracts/domain';
import { registerReset, safeStorage } from '@/stores/reset';
import { getP04Context } from './canonical';
import { useSession } from '@/stores/session';
import {
  useJourneys,
  proposalFields,
  rfqFields,
  type QuotationInput,
} from './journeys';
import { reconcileMilestones } from '@/features/p04/adoptionRules';
import { preferredScenario, requirePreferred } from './inputs';
import { identityFor, requestEvaluation } from './integration';
import { emit } from '@/stores/events';
import { synchroniseMilestones } from '@/features/p04/workflow';
import {
  initialOverlay,
  useWorkflow,
  workflowKey,
  transitionLoan,
  type LoanState,
} from '@/features/p04/workflow';

export type Recipient = 'LANDLORD' | 'PROVIDER' | 'FINANCE' | 'APPROVER';
export interface FinanceOffer {
  amountRm: number | null;
  tenureMonths: number | null;
  annualRatePct: number | null;
  conditions: string;
}
/** Explicit mock grant metadata; future production expiry is P05-owned. */
export const shareExpiresAt = '2027-01-05T23:59:59+08:00';
export interface SharedResponse {
  financeOffer?: FinanceOffer;
  decision: string;
  reason: string;
  at: string;
  role: Recipient;
  version: string;
}
export const demoGrants: Record<
  string,
  { role: Recipient; projectId: string; scenarioId: string; version: string }
> = {
  'DEMO-SHARE-LAND-A': {
    role: 'LANDLORD',
    projectId: 'PROJ-A',
    scenarioId: 'P-PPA',
    version: 'DEMO-LAND-A-r1',
  },
  'DEMO-SHARE-PROVIDER-A': {
    role: 'PROVIDER',
    projectId: 'PROJ-A',
    scenarioId: 'P-LOAN',
    version: 'SNAP-A-001',
  },
  'DEMO-SHARE-FINANCE-A': {
    role: 'FINANCE',
    projectId: 'PROJ-A',
    scenarioId: 'P-LOAN',
    version: 'SNAP-A-001',
  },
  'DEMO-SHARE-APPROVER-A': {
    role: 'APPROVER',
    projectId: 'PROJ-A',
    scenarioId: 'P-LOAN',
    version: 'SNAP-A-001',
  },
};
/** Discover requests from their real versioned records; switching roles creates no request. */
export function workflowGrants() {
  return Object.entries(useWorkflow.getState().overlays).flatMap(([key, overlay]) => {
    const separator = key.indexOf(':');
    if (separator < 0) return [];
    const projectId = key.slice(0, separator), version = key.slice(separator + 1);
    try {
      const c = getP04Context(projectId, 'BUSINESS', version);
      const saved = c.snapshots.find((snapshot) => snapshot.id === version);
      if (!saved) return [];
      const context = { projectId, scenarioId: saved.input.scenarioId, version };
      const grants: { id: string; role: Recipient; projectId: string; scenarioId: string; version: string }[] = [];
      if (overlay.review !== 'PENDING') grants.push({ ...context, id: `P04-REVIEW-${projectId}-${version}`, role: 'APPROVER' });
      if (c.finance && !['MISSING_DOCUMENTS', 'READY_FOR_SUBMISSION'].includes(overlay.loan)) grants.push({ ...context, id: `P04-FINANCE-${projectId}-${version}`, role: 'FINANCE' });
      return grants;
    } catch { return []; }
  });
}
export function resolveGrant(id: string) {
  const j = useJourneys.getState();
  const p = j.proposals.find((p) => p.shareId === id && p.status !== 'DRAFT');
  if (p)
    return {
      role: 'LANDLORD' as const,
      projectId: p.projectId,
      scenarioId: p.scenarioId,
      version: p.id,
    };
  const r = j.rfqs.find((r) => r.shareId === id);
  if (r)
    return {
      role: 'PROVIDER' as const,
      projectId: r.projectId,
      scenarioId: r.scenarioId,
      version: r.id,
    };
  return workflowGrants().find((grant) => grant.id === id) ?? demoGrants[id];
}
interface ShareStore {
  responses: Record<string, SharedResponse>;
  revoked: string[];
  respond: (
    id: string,
    version: string,
    decision: string,
    reason: string,
    quotation?: QuotationInput,
    financeOffer?: FinanceOffer,
  ) => void;
  revoke: (id: string) => void;
}
export const useShares = create<ShareStore>()(
  persist(
    (set, get) => ({
      responses: {},
      revoked: [],
      respond: (id, version, decision, reason, quotation, financeOffer) => {
        const g = resolveGrant(id);
        if (
          !g ||
          Date.now() > Date.parse(shareExpiresAt) ||
          get().revoked.includes(id) ||
          g.role !== useSession.getState().role ||
          g.version !== version
        )
          throw new Error('Recipient, grant or version mismatch.');
        if (get().responses[id])
          throw new Error(
            'This version already has a response. A new revision is required.',
          );
        if (!reason.trim()) throw new Error('A response reason is required.');
        if (demoGrants[id] && ['LANDLORD', 'PROVIDER'].includes(g.role))
          throw new Error(
            'This seeded example is read-only. The business must create and submit a versioned proposal or RFQ first.',
          );
        const choices: Record<Recipient, string[]> = {
          LANDLORD: ['APPROVED_DEMO', 'DECLINED_DEMO', 'CHANGES_REQUESTED'],
          PROVIDER: ['QUOTE_SCOPE_RECEIVED', 'MORE_INFORMATION_REQUIRED'],
          FINANCE: [
            'UNDER_REVIEW_DEMO',
            'INDICATIVE_OFFER_DEMO',
            'ADDITIONAL_DOCUMENTS_REQUESTED',
            'DECLINED_DEMO',
          ],
          APPROVER: ['APPROVED_DEMO', 'DECLINED_DEMO', 'CHANGES_REQUESTED'],
        };
        if (!choices[g.role].includes(decision))
          throw new Error('Unsupported recipient decision.');
        if (
          g.role === 'FINANCE' &&
          decision === 'INDICATIVE_OFFER_DEMO' &&
          (!financeOffer ||
            financeOffer.amountRm == null ||
            !Number.isFinite(financeOffer.amountRm) ||
            financeOffer.amountRm <= 0 ||
            financeOffer.tenureMonths == null ||
            !Number.isInteger(financeOffer.tenureMonths) ||
            financeOffer.tenureMonths <= 0 ||
            financeOffer.annualRatePct == null ||
            !Number.isFinite(financeOffer.annualRatePct) ||
            financeOffer.annualRatePct < 0 ||
            !financeOffer.conditions.trim())
        )
          throw new Error(
            'A structured indicative amount, tenure, rate and conditions are required.',
          );
        const journeys = useJourneys.getState();
        const proposal = journeys.proposals.find((p) => p.shareId === id);
        const rfq = journeys.rfqs.find((r) => r.shareId === id);
        if (
          proposal &&
          (proposal.status !== 'PENDING' ||
            journeys.proposals.filter((record) => record.projectId === proposal.projectId && record.scenarioVersion === proposal.scenarioVersion).at(-1)?.id !== proposal.id)
        )
          throw new Error('This proposal was superseded or already answered.');
        if (rfq && decision === 'QUOTE_SCOPE_RECEIVED') {
          const ppa = rfq.route === 'ppa';
          const invalidCapex = quotation?.capexRm != null && (!Number.isFinite(quotation.capexRm) || quotation.capexRm <= 0);
          const invalidPpaRate = quotation?.ppaRateRmPerKwh != null && (!Number.isFinite(quotation.ppaRateRmPerKwh) || quotation.ppaRateRmPerKwh <= 0);
          const invalidPpaTerm = quotation?.ppaTermYears != null && (!Number.isSafeInteger(quotation.ppaTermYears) || quotation.ppaTermYears <= 0);
          if (
            !quotation ||
            (!ppa && quotation.capexRm == null) ||
            invalidCapex || invalidPpaRate || invalidPpaTerm ||
            (!ppa && (quotation.ppaRateRmPerKwh != null || quotation.ppaTermYears != null)) ||
            [
              quotation.equipment,
              quotation.maintenance,
              quotation.warranty,
              quotation.exclusions,
              quotation.missingScope,
              quotation.payment,
            ].some((v) => !v?.trim()) ||
            (quotation.annualOmRm != null &&
              (!Number.isFinite(quotation.annualOmRm) ||
                quotation.annualOmRm < 0)) ||
            (quotation.includedOmYears != null &&
              (!Number.isInteger(quotation.includedOmYears) ||
                quotation.includedOmYears < 0 ||
                quotation.includedOmYears > 25))
          )
            throw new Error(
              'Supply valid terms for this procurement model and mark unknown scope explicitly.',
            );
        }
        if (g.role === 'FINANCE' || g.role === 'APPROVER') {
          requirePreferred(g.projectId, g.version);
          const key = workflowKey(g.projectId, g.version),
            previous =
              useWorkflow.getState().overlays[key] ??
              initialOverlay(g.projectId);
          if (
            g.role === 'APPROVER' &&
            (previous.review !== 'REQUESTED' ||
              previous.quoteDraft ||
              (previous.adoptionContext &&
                previous.adoptionContext.version !== g.version))
          )
            throw new Error(
              'A current exact-version review request is required.',
            );
          let next =
            g.role === 'FINANCE'
              ? reconcileMilestones(
                  previous,
                  transitionLoan(previous, decision as LoanState, 7),
                  g.version,
                  reason,
                )
              : reconcileMilestones(
                  previous,
                  { ...previous, review: decision },
                  g.version,
                  reason,
                );
          if (g.role === 'FINANCE' && financeOffer && decision === 'INDICATIVE_OFFER_DEMO') {
            const terms = getP04Context(g.projectId, 'BUSINESS', g.version).loanTerms;
            const changed = !terms || terms.amountRm !== financeOffer.amountRm || terms.tenureMonths !== financeOffer.tenureMonths || terms.annualRatePct !== financeOffer.annualRatePct;
            next = { ...next, financeTermsRequireEvaluation: changed };
            if (changed) next = requestEvaluation(next, identityFor(g.projectId, g.version), { kind: 'FINANCING_TERMS', offer: financeOffer }, reason);
          }
          next = reconcilePendingRequests(synchroniseMilestones(next));
          useWorkflow.setState((s) => ({
            overlays: {
              ...s.overlays,
              [key]: {
                ...next,
                audit: [
                  {
                    action: 'STAKEHOLDER_RESPONSE',
                    actor: g.role,
                    at: new Date().toISOString(),
                    reason: reason.slice(0, 240),
                    snapshotId: g.version,
                  },
                  ...previous.audit,
                ],
              },
            },
          }));
        }
        if (proposal) {
          useJourneys.setState({
            proposals: journeys.proposals.map((p) =>
              p.id === proposal.id
                ? {
                    ...p,
                    status: decision as
                      | 'APPROVED_DEMO'
                      | 'DECLINED_DEMO'
                      | 'CHANGES_REQUESTED',
                    history: [
                      ...p.history,
                      {
                        status: decision as
                          | 'APPROVED_DEMO'
                          | 'DECLINED_DEMO'
                          | 'CHANGES_REQUESTED',
                        at: new Date().toISOString(),
                        reason,
                      },
                    ],
                  }
                : p,
            ),
          });
        }
        if (rfq && quotation && decision === 'QUOTE_SCOPE_RECEIVED')
          useJourneys.setState({
            quotations: [
              ...journeys.quotations,
              {
                ...structuredClone(quotation),
                id: `DEMO-QUOTE-${rfq.id}`,
                version: 1,
                rfqId: rfq.id,
                projectId: rfq.projectId,
                scenarioId: rfq.scenarioId,
                scenarioRevision: rfq.scenarioRevision,
                scenarioVersion: rfq.scenarioVersion,
                supplierId: rfq.supplierId ?? rfq.providerId,
                route: rfq.route,
                provider: rfq.recipient,
                capacityKwp: rfq.capacityKwp,
                createdAt: new Date().toISOString(),
              },
            ],
          });
        if (rfq) useJourneys.setState((state) => ({ rfqs: state.rfqs.map((request) => request.id === rfq.id ? { ...request, responseStatus: decision as 'QUOTE_SCOPE_RECEIVED' | 'MORE_INFORMATION_REQUIRED' } : request) }));
        if (decision !== 'UNDER_REVIEW_DEMO') set((s) => ({
          responses: {
            ...s.responses,
            [id]: {
              decision,
              reason: reason.slice(0, 240),
              at: new Date().toISOString(),
              role: g.role,
              version,
              ...(g.role === 'FINANCE' && financeOffer
                ? { financeOffer: structuredClone(financeOffer) }
                : {}),
            },
          },
        }));
        emit({ type: 'P04_WORKFLOW_CHANGED', projectId: g.projectId, scenarioId: g.scenarioId, snapshotId: rfq?.scenarioVersion ?? proposal?.scenarioVersion ?? g.version, revision: rfq?.version ?? proposal?.version ?? 1, action: `STAKEHOLDER_${g.role}_${decision}` });
      },
      revoke: (id) => {
        if (useSession.getState().role !== 'BUSINESS' || !resolveGrant(id))
          throw new Error(
            'Only the demo business owner can revoke an assigned grant.',
          );
        set((s) => ({ revoked: [...new Set([...s.revoked, id])] }));
      },
    }),
    {
      name: 'enerpath:p04:shares:v1',
      version: 1,
      storage: createJSONStorage(() => safeStorage),
    },
  ),
);
registerReset('p04:shares', () =>
  useShares.setState({ responses: {}, revoked: [] }),
);

/** Temporary P05 grant adapter. Return an allowlisted DTO, never the business fixture. */
export function sharedProposal(id: string, role: Role, now = Date.now()) {
  const g = resolveGrant(id);
  if (
    !g ||
    now > Date.parse(shareExpiresAt) ||
    useShares.getState().revoked.includes(id) ||
    (role !== g.role && role !== 'BUSINESS')
  )
    throw new Error(
      'This demo grant is unknown, revoked or assigned to another role.',
    );
  const proposal = useJourneys.getState().proposals.find((record) => record.shareId === id);
  const rfq = useJourneys.getState().rfqs.find((record) => record.shareId === id);
  const c = getP04Context(g.projectId, 'BUSINESS', proposal?.scenarioVersion ?? rfq?.scenarioVersion ?? g.version);
  const overlay = useWorkflow.getState().overlays[workflowKey(g.projectId, g.version)];
  const current = preferredScenario(g.projectId)?.snapshotId === g.version;
  const actionable = proposal
    ? proposal.status === 'PENDING' && useJourneys.getState().proposals.filter((record) => record.projectId === proposal.projectId && record.scenarioVersion === proposal.scenarioVersion).at(-1)?.id === proposal.id
    : rfq ? !rfq.responseStatus
      : g.role === 'APPROVER' ? current && overlay?.review === 'REQUESTED' && !overlay.quoteDraft
        : g.role === 'FINANCE' ? current && !!overlay && ['SUBMITTED_DEMO', 'UNDER_REVIEW_DEMO'].includes(overlay.loan)
          : false;
  const common = {
    ...g,
    shareId: id,
    capacityKwp: proposal?.capacityKwp ?? rfq?.capacityKwp ?? c.result?.capacityKwp.value,
    site: c.project.siteId,
    asOf: c.asOf,
    simulation: true,
    actionable,
    loanState: overlay?.loan,
  };
  if (proposal) return { ...common, fields: proposalFields(proposal) };
  if (rfq) return { ...common, capacityKwp: rfq.capacityKwp, site: rfq.site, fields: rfqFields(rfq) };
  if (g.role === 'LANDLORD')
    return {
      ...common,
      fields: {
        'Lease ends': c.landlord!.leaseEnd,
        'PPA ends': c.landlord!.ppaTermEnd,
        'Term gap': `${c.landlord!.termGapYears} years`,
        Responsibilities: c.landlord!.required.join('; '),
      },
    };
  if (g.role === 'PROVIDER')
    return {
      ...common,
      fields: {
        'Requested capacity': `${c.result?.capacityKwp.value} kWp DC`,
        'Modelled annual generation': `${c.result?.annualGenerationKwh.value} kWh`,
        'Required review':
          'Equipment, maintenance, warranties, exclusions and payment schedule',
      },
    };
  if (g.role === 'FINANCE')
    return {
      ...common,
      fields: {
        'Requested financing': `${c.finance!.requestedRm} MYR`,
        'Monthly repayment': c.finance?.monthlyPaymentRm == null ? 'Not evaluated' : `${c.finance.monthlyPaymentRm.toFixed(2)} MYR`,
        Purpose:
          'Indicative finance response; no disbursement or actual approval',
      },
    };
  return {
    ...common,
    fields: {
      Snapshot: g.version,
      Screening: c.result!.screening,
      'Commitment readiness': 'Conditional; external evidence remains required',
    },
  };
}
