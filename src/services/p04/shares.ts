import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Role } from '@/contracts/domain';
import { registerReset, safeStorage } from '@/stores/reset';
import { getP04Context } from './canonical';
import { useSession } from '@/stores/session';
import {
  initialOverlay,
  useWorkflow,
  workflowKey,
  transitionLoan,
  type LoanState,
} from '@/features/p04/workflow';

export type Recipient = 'LANDLORD' | 'PROVIDER' | 'FINANCE' | 'APPROVER';
/** Explicit mock grant metadata; future production expiry is P05-owned. */
export const shareExpiresAt = '2027-01-05T23:59:59+08:00';
export interface SharedResponse {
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
interface ShareStore {
  responses: Record<string, SharedResponse>;
  revoked: string[];
  respond: (
    id: string,
    version: string,
    decision: string,
    reason: string,
  ) => void;
  revoke: (id: string) => void;
}
export const useShares = create<ShareStore>()(
  persist(
    (set, get) => ({
      responses: {},
      revoked: [],
      respond: (id, version, decision, reason) => {
        const g = demoGrants[id];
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
        const choices: Record<Recipient, string[]> = {
          LANDLORD: ['APPROVED_DEMO', 'DECLINED_DEMO', 'CHANGES_REQUESTED'],
          PROVIDER: ['QUOTE_SCOPE_RECEIVED', 'MORE_INFORMATION_REQUIRED'],
          FINANCE: [
            'INDICATIVE_OFFER_DEMO',
            'ADDITIONAL_DOCUMENTS_REQUESTED',
            'DECLINED_DEMO',
          ],
          APPROVER: ['APPROVED_DEMO', 'DECLINED_DEMO', 'CHANGES_REQUESTED'],
        };
        if (!choices[g.role].includes(decision))
          throw new Error('Unsupported recipient decision.');
        if (g.role === 'FINANCE' || g.role === 'APPROVER') {
          const key = workflowKey(g.projectId, g.version),
            previous =
              useWorkflow.getState().overlays[key] ??
              initialOverlay(g.projectId);
          if (
            g.role === 'APPROVER' &&
            (previous.review !== 'REQUESTED' || previous.quoteDraft)
          )
            throw new Error(
              'A current exact-version review request is required.',
            );
          const next =
            g.role === 'FINANCE'
              ? transitionLoan(previous, decision as LoanState, 7)
              : { ...previous, review: decision };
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
        set((s) => ({
          responses: {
            ...s.responses,
            [id]: {
              decision,
              reason: reason.slice(0, 240),
              at: new Date().toISOString(),
              role: g.role,
              version,
            },
          },
        }));
      },
      revoke: (id) => {
        if (useSession.getState().role !== 'BUSINESS' || !demoGrants[id])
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
  const g = demoGrants[id];
  if (
    !g ||
    now > Date.parse(shareExpiresAt) ||
    useShares.getState().revoked.includes(id) ||
    (role !== g.role && role !== 'BUSINESS')
  )
    throw new Error(
      'This demo grant is unknown, revoked or assigned to another role.',
    );
  const c = getP04Context(g.projectId, 'BUSINESS');
  const common = {
    ...g,
    shareId: id,
    capacityKwp: c.result?.capacityKwp.value,
    site: c.project.siteId,
    asOf: c.asOf,
    simulation: true,
  };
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
        'Monthly repayment': `${c.finance!.monthlyPaymentRm.toFixed(2)} MYR`,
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
