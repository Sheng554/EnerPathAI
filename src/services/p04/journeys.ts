import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { registerReset, safeStorage } from '@/stores/reset';
import { useSession } from '@/stores/session';
import { getP04Context } from './canonical';
import { preferredScenario, requirePreferred } from './inputs';
import { legacyDemoSupplier, matchSuppliers, publicSupplier, type SupplierRoute } from './suppliers';
import { resolveProcurementPlan } from './procurementPlan';

export interface ProposalTerms {
  layoutEvidence: string;
  roofAccess: string;
  maintenance: string;
  insurance: string;
  ownership: string;
  endOfLease: string;
  supportingEvidence: string;
}
export const emptyProposalTerms: ProposalTerms = {
  layoutEvidence:
    'MISSING — schematic only; authorised installation layout required',
  roofAccess:
    'Proposed roof access and usage rights — landlord agreement required',
  maintenance: 'Unagreed — responsible party and access procedure required',
  insurance: 'Unagreed — insurance scope and responsible party required',
  ownership: 'Unagreed — asset ownership and transfer terms required',
  endOfLease:
    'Unagreed — renewal, removal and reinstatement arrangements required',
  supportingEvidence: 'MISSING — no signed contractual evidence supplied',
};
export type ProposalStatus =
  | 'DRAFT'
  | 'SUBMITTED_DEMO'
  | 'PENDING'
  | 'APPROVED_DEMO'
  | 'DECLINED_DEMO'
  | 'CHANGES_REQUESTED';
export interface LandlordProposal {
  id: string;
  projectId: string;
  scenarioId: string;
  scenarioVersion: string;
  version: number;
  predecessorId?: string;
  shareId: string;
  status: ProposalStatus;
  createdAt: string;
  reason: string;
  capacityKwp: number;
  panels: string;
  leaseEnd: string;
  ppaEnd: string;
  leaseStart: string;
  ppaStart: string;
  termGapYears: number;
  terms: ProposalTerms;
  history: { status: ProposalStatus; at: string; reason: string }[];
}
export interface RFQ {
  responseStatus?: 'QUOTE_SCOPE_RECEIVED' | 'MORE_INFORMATION_REQUIRED';
  id: string;
  projectId: string;
  scenarioId: string;
  scenarioVersion: string;
  version: number;
  shareId: string;
  recipient: string;
  providerId: string;
  supplierId?: string;
  route?: SupplierRoute;
  scenarioRevision?: number;
  deadline: string;
  capacityKwp: number;
  annualGenerationKwh: number | null;
  equipment: string;
  warranty: string;
  site: string;
  status: 'SUBMITTED_DEMO';
  createdAt: string;
  reason: string;
}
export interface QuotationInput {
  simulation?: { runId: string; snapshotId: string };
  capexRm: number | null;
  equipment: string;
  maintenance: string;
  annualOmRm: number | null;
  includedOmYears: number | null;
  warranty: string;
  exclusions: string;
  missingScope: string;
  payment: string;
  ppaRateRmPerKwh?: number | null;
  ppaTermYears?: number | null;
}
export interface DemoQuotation extends QuotationInput {
  id: string;
  version: number;
  rfqId: string;
  projectId: string;
  scenarioVersion: string;
  provider: string;
  supplierId?: string;
  route?: SupplierRoute;
  scenarioId?: string;
  scenarioRevision?: number;
  capacityKwp: number;
  createdAt: string;
}
function business() {
  if (!['BUSINESS', 'DEVELOPER'].includes(useSession.getState().role))
    throw new Error('A business editor must prepare and submit this request.');
}
function reasonRequired(reason: string) {
  if (!reason.trim()) throw new Error('A reason is required.');
}
function panelScope(c: ReturnType<typeof getP04Context>) {
  const panels = c.snapshots[0]?.input.assets.filter((asset) => asset.kind === 'PV' && asset.state === 'PROPOSED') ?? [];
  return panels.length ? panels.map((asset) => `${asset.quantity ?? 'Unspecified quantity'} × ${asset.unitRatingW ?? 'unspecified'} W`).join('; ') : 'Panel specifications not supplied';
}
interface Journeys {
  proposals: LandlordProposal[];
  rfqs: RFQ[];
  quotations: DemoQuotation[];
  supplierShortlists: Record<string, string[]>;
  saveSupplierShortlist: (key: string, supplierId: string) => void;
  createProposal: (
    terms: ProposalTerms,
    reason: string,
    predecessorId?: string,
    source?: import('./contracts').P04Identity,
  ) => LandlordProposal;
  submitProposal: (id: string, reason: string) => void;
  createRfq: (
    projectId: string,
    snapshotId: string,
    providerId: string,
    deadline: string,
    warranty: string,
    reason: string,
  ) => RFQ;
  createRfqs: (
    projectId: string, snapshotId: string, providerIds: string[], deadline: string, warranty: string, reason: string,
  ) => RFQ[];
}
export const useJourneys = create<Journeys>()(
  persist(
    (set, get) => ({
      proposals: [],
      rfqs: [],
      quotations: [],
      supplierShortlists: {},
      saveSupplierShortlist: (key, supplierId) => {
        business();
        if (!publicSupplier(supplierId)) throw new Error('Choose a public supplier from the catalogue.');
        set(({ supplierShortlists }) => {
          const current = supplierShortlists[key] ?? [];
          return { supplierShortlists: { ...supplierShortlists, [key]: current.includes(supplierId)
            ? current.filter((id) => id !== supplierId) : [...current, supplierId] } };
        });
      },
      createProposal: (terms, reason, predecessorId, source) => {
        business();
        reasonRequired(reason);
        const projectId = source?.projectId ?? 'PROJ-A';
        const selected = preferredScenario(projectId);
        if (!selected || (source && (source.snapshotId !== selected.snapshotId || source.scenarioId !== selected.scenarioId || source.revision !== selected.revision))) throw new Error('Select the matching saved scenario before a landlord request.');
        const context = getP04Context(projectId, 'BUSINESS', selected.snapshotId);
        if (!source && context.snapshots[0].input.financingModel !== 'PPA') throw new Error('Select an evaluated, saved PPA scenario as preferred before a landlord request.');
        if (source && context.site.ownership.value !== 'RENTED') throw new Error('Landlord consent applies only to rented property.');
        const latest = get().proposals.filter((proposal) => proposal.projectId === projectId && proposal.scenarioVersion === selected.snapshotId).at(-1);
        if (
          latest &&
          (latest.id !== predecessorId ||
            !['CHANGES_REQUESTED', 'DECLINED_DEMO', 'APPROVED_DEMO'].includes(
              latest.status,
            ))
        )
          throw new Error(
            'Respond to the current proposal before creating its successor.',
          );
        if (!latest && predecessorId) throw new Error('Unknown predecessor.');
        if (Object.values(terms).some((v) => !v.trim()))
          throw new Error(
            'State each responsibility or explicitly mark it missing / unagreed.',
          );
        const c = context,
          l = c.landlord!,
          version = get().proposals.length + 1;
        if (!l) throw new Error('Supply the applicable landlord commercial context before preparing a property request.');
        if (c.result?.capacityKwp.value == null || c.result.capacityKwp.value <= 0) throw new Error('Evaluated proposed capacity required for a property request.');
        const at = new Date().toISOString();
        const p: LandlordProposal = {
          id: `DEMO-LAND-${projectId === 'PROJ-A' ? 'A' : projectId}-r${version}`,
          projectId,
          scenarioId: selected.scenarioId,
          scenarioVersion: selected.snapshotId,
          version,
          predecessorId,
          shareId: `DEMO-SHARE-LAND-${projectId === 'PROJ-A' ? 'A' : projectId}-r${version}`,
          status: 'DRAFT',
          createdAt: at,
          reason,
          capacityKwp: c.result!.capacityKwp.value,
          panels: `${panelScope(c)}; equipment model and engineering verification required`,
          leaseStart: c.snapshots[0].input.implementationDate ?? c.asOf,
          ppaStart: c.snapshots[0].input.implementationDate ?? c.asOf,
          leaseEnd: l.leaseEnd,
          ppaEnd: l.ppaTermEnd,
          termGapYears: l.termGapYears,
          terms: structuredClone(terms),
          history: [{ status: 'DRAFT', at, reason }],
        };
        set({ proposals: [...get().proposals, p] });
        return p;
      },
      submitProposal: (id, reason) => {
        business();
        reasonRequired(reason);
        const p = get().proposals.find((proposal) => proposal.id === id);
        if (!p || get().proposals.filter((proposal) => proposal.projectId === p.projectId && proposal.scenarioVersion === p.scenarioVersion).at(-1)?.id !== id || p.status !== 'DRAFT')
          throw new Error('Only the latest draft may be submitted.');
        requirePreferred(p.projectId, p.scenarioVersion);
        const at = new Date().toISOString();
        set({
          proposals: get().proposals.map((v) =>
            v.id !== id
              ? v
              : {
                  ...v,
                  status: 'PENDING',
                  history: [
                    ...v.history,
                    { status: 'SUBMITTED_DEMO', at, reason },
                    {
                      status: 'PENDING',
                      at,
                      reason: 'Awaiting assigned landlord response',
                    },
                  ],
                },
          ),
        });
      },
      createRfq: (projectId, snapshotId, providerId, deadline, warranty, reason) =>
        get().createRfqs(projectId, snapshotId, [providerId], deadline, warranty, reason)[0],
      createRfqs: (
        projectId,
        snapshotId,
        providerIds,
        deadline,
        warranty,
        reason,
      ) => {
        business();
        reasonRequired(reason);
        requirePreferred(projectId, snapshotId);
        const plan = resolveProcurementPlan(projectId, snapshotId, useSession.getState().role);
        if (plan.generationKwh == null || !Number.isFinite(plan.generationKwh)) throw new Error('Evaluated capacity and generation scope required for an RFQ.');
        const candidates = new Map(matchSuppliers(plan).map(({ supplier }) => [supplier.id, supplier]));
        const recipients = new Map<string, { id: string; name: string }>();
        for (const id of providerIds) {
          const legacy = projectId === 'PROJ-A' && plan.route === 'purchase' ? legacyDemoSupplier(id) : undefined;
          const supplier = candidates.get(id) ?? legacy;
          if (!supplier) throw new Error('Choose a supplier for the saved solar scenario.');
          recipients.set(supplier.id, supplier);
        }
        if (!recipients.size)
          throw new Error('Choose a supplier for the saved solar scenario.');
        const requestedDay = new Date(deadline + 'T00:00:00Z');
        if (
          !/^\d{4}-\d{2}-\d{2}$/.test(deadline) ||
          !Number.isFinite(requestedDay.getTime()) ||
          requestedDay.toISOString().slice(0, 10) !== deadline ||
          deadline < plan.context.asOf ||
          !warranty.trim()
        )
          throw new Error(
            'A valid deadline on/after the demo data date and warranty scope are required.',
          );
        const rfqs = get().rfqs;
        const lastVersion = rfqs.reduce((max, rfq) => rfq.projectId === projectId ? Math.max(max, rfq.version) : max, 0);
        const created = [...recipients.values()].map(({ id: supplierId, name }, index): RFQ => {
          const version = lastVersion + index + 1;
          return {
            id: `DEMO-RFQ-${projectId}-${version}`,
            version,
            projectId,
            scenarioId: plan.scenarioId,
            scenarioVersion: snapshotId,
            scenarioRevision: plan.revision,
            route: plan.route,
            shareId: `DEMO-SHARE-RFQ-${projectId}-${version}`,
            recipient: name,
            providerId: supplierId,
            supplierId,
            deadline,
            warranty,
            capacityKwp: plan.capacity,
            annualGenerationKwh: plan.generationKwh,
            equipment:
              'Confirm module and inverter specifications, structural and electrical scope, and exclusions',
            site: plan.context.project.siteId,
            status: 'SUBMITTED_DEMO',
            createdAt: new Date().toISOString(),
            reason,
          };
        });
        set({ rfqs: [...rfqs, ...created] });
        return created;
      },
    }),
    {
      name: 'enerpath:p04:journeys:v1',
      version: 1,
      storage: createJSONStorage(() => safeStorage),
    },
  ),
);
registerReset('p04:journeys', () =>
  useJourneys.setState({ proposals: [], rfqs: [], quotations: [], supplierShortlists: {} }),
);

/** Only a consent response is resolved. The lease gap and engineering permissions remain independent. */
export function rentalConsent(proposals: LandlordProposal[]) {
  const latest = proposals.at(-1);
  return {
    scenarioId: 'P-PPA',
    proposalId: latest?.id,
    consentBlocker:
      latest?.status === 'APPROVED_DEMO' ? 'RESOLVED_DEMO' : 'OPEN',
    leaseCondition: 'OPEN',
    technicalCondition: 'OPEN',
    regulatoryCondition: 'OPEN',
  };
}
export function proposalFields(
  p: LandlordProposal,
): Record<string, string | number> {
  return {
    'Proposal version': p.id,
    'Scenario version': p.scenarioVersion,
    'Proposed capacity (kWp DC)': p.capacityKwp,
    'Panel specifications': p.panels,
    'Layout evidence': p.terms.layoutEvidence,
    'Roof access / usage rights': p.terms.roofAccess,
    'Lease start': p.leaseStart,
    'Lease end': p.leaseEnd,
    'PPA start': p.ppaStart,
    'PPA end': p.ppaEnd,
    'Contract gap (years)': p.termGapYears,
    Maintenance: p.terms.maintenance,
    Insurance: p.terms.insurance,
    'Asset ownership': p.terms.ownership,
    'End-of-lease arrangements': p.terms.endOfLease,
    'Supporting evidence': p.terms.supportingEvidence,
    'Terms status':
      'Proposed / unverified; landlord consent does not resolve engineering, regulatory or lease conditions',
  };
}
export function rfqFields(r: RFQ): Record<string, string | number> {
  return {
    'RFQ ID': r.id,
    'RFQ version': r.version,
    'Scenario version': r.scenarioVersion,
    Recipient: r.recipient,
    Deadline: r.deadline,
    Site: r.site,
    'Capacity (kWp DC)': r.capacityKwp,
    'Modelled generation (kWh/year)': r.annualGenerationKwh ?? 'Not available',
    ...(r.route ? { 'Delivery model': r.route === 'ppa' ? 'Solar PPA' : 'Equipment purchase' } : {}),
    Equipment: r.equipment,
    'Warranty requested': r.warranty,
  };
}
