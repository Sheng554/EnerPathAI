import type { Overlay } from '@/features/p04/workflow';
import type { P04Identity, P04RequestDetail, P04Request, P04EvaluationReturn, P04Input, P04AdoptionStatus, P04ObservationBatch } from './contracts';
import { getP04Context } from './canonical';
import { initialOverlay, useWorkflow, workflowKey } from '@/features/p04/workflow';
import { externalInputs, supplyP04Input, validateP04Input, setPreferredScenario } from './inputs';
import { financingReady, isMilestoneCurrent, milestoneBlockers } from '@/features/p04/adoptionRules';
import { useSession } from '@/stores/session';
import { validateSharingContext } from './contracts';
import { createRevision, revisionHandoff } from '@/domain/monitoring/revisions';
import type { Role } from '@/contracts/domain';

export { workflowEvidenceVersion } from './evidenceVersion';
import { workflowEvidenceVersion } from './evidenceVersion';
const sameIdentity = (a: P04Identity, b: P04Identity) => a.projectId === b.projectId && a.scenarioId === b.scenarioId && a.snapshotId === b.snapshotId && a.revision === b.revision;
const pathwayFor = (input: P04Input['saved']['input']): 'LOAN' | 'PPA' | 'PROCUREMENT' | 'PURCHASE' => input.financingModel === 'PPA' ? 'PPA' : input.financingModel === 'PROCUREMENT' ? 'PROCUREMENT' : ['CASH', 'PURCHASE'].includes(input.financingModel) ? 'PURCHASE' : 'LOAN';
export function identityFor(projectId: string, snapshotId: string): P04Identity {
  const c = getP04Context(projectId, 'BUSINESS', snapshotId);
  const saved = c.snapshots.find((snapshot) => snapshot.id === snapshotId);
  if (!saved || saved.input.projectId !== projectId) throw new Error('A matching saved scenario version is required.');
  return { projectId, scenarioId: saved.input.scenarioId, snapshotId, revision: saved.input.revision };
}
export function requestRevision(o: Overlay, source: P04Identity, eventId: string, additionalKwp: 50 | 100, role: Role, reason: string, predecessorId?: string): Overlay {
  const revised = createRevision(o, source.projectId, source.snapshotId, eventId, additionalKwp, role, reason, predecessorId);
  return requestEvaluation(revised, source, { kind: 'EXPANSION_REVISION', handoff: revisionHandoff(revised.revisionDraft!) }, reason);
}
/** A purchase quote needs a positive capex; a PPA quote may instead carry a positive RM/kWh rate. */
const validCapex = (v: number | null | undefined) => v != null && Number.isFinite(v) && v > 0;
export function requestEvaluation(o: Overlay, source: P04Identity, detail: P04RequestDetail, reason: string): Overlay {
  const actual = identityFor(source.projectId, source.snapshotId);
  if (!sameIdentity(actual, source) || !reason.trim()) throw new Error('Matching request identity and reason required.');
  if (!['QUOTE_EVALUATION', 'FINANCING_TERMS', 'ALTERNATIVE_PATHWAY', 'EXPANSION_REVISION', 'STAKEHOLDER_SHARING'].includes(detail.kind)) throw new Error('Unsupported P04 request kind.');
  if (detail.kind === 'STAKEHOLDER_SHARING') {
    if (!detail.purpose.trim()) throw new Error('Stakeholder sharing purpose required.');
    validateSharingContext({ shareId: 'PENDING_AUTHORISATION', role: detail.recipient, source, fields: detail.fields, expiresAt: detail.expiresAt, revoked: false }, detail.recipient);
  }
  if (detail.kind === 'QUOTE_EVALUATION' && (!detail.quoteId || !detail.confirmedAssumptions.length || !(validCapex(detail.capexRm) || validCapex(detail.ppaRateRmPerKwh)))) throw new Error('Valid quotation and confirmed assumptions required.');
  if (detail.kind === 'EXPANSION_REVISION' && (!o.revisionDraft || detail.handoff.draftId !== o.revisionDraft.id || detail.handoff.revision !== o.revisionDraft.version || detail.handoff.parentSnapshotId !== source.snapshotId)) throw new Error('Matching revision handoff required.');
  if (detail.kind === 'FINANCING_TERMS' && (detail.offer.amountRm == null || detail.offer.amountRm <= 0 || !Number.isInteger(detail.offer.tenureMonths) || detail.offer.tenureMonths! <= 0 || detail.offer.annualRatePct == null || detail.offer.annualRatePct < 0 || !detail.offer.conditions.trim())) throw new Error('Valid financing terms required.');
  const evidenceVersion = workflowEvidenceVersion(o);
  if (o.integrationRequests?.some((request) => request.status === 'PENDING_EXTERNAL' && request.evidenceVersion === evidenceVersion && JSON.stringify(request.detail) === JSON.stringify(detail))) throw new Error('A matching evaluation request is already pending.');
  const request: P04Request = { contractVersion: 'P04-1', id: `P04-${source.projectId}-${source.snapshotId}-${(o.integrationRequests?.length ?? 0) + 1}`, source, evidenceVersion, detail: structuredClone(detail), status: 'PENDING_EXTERNAL', reason, createdAt: new Date().toISOString() };
  return { ...o, integrationRequests: [...(o.integrationRequests ?? []), request] };
}
export function validateEvaluationReturn(o: Overlay, response: P04EvaluationReturn) {
  const request = o.integrationRequests?.find((entry) => entry.id === response.requestId);
  if (!request || response.contractVersion !== 'P04-1' || request.status !== 'PENDING_EXTERNAL' || !sameIdentity(response.source, request.source)
    || response.evidenceVersion !== request.evidenceVersion || workflowEvidenceVersion(o) !== request.evidenceVersion || !response.note.trim()) throw new Error('Unknown, duplicate, mismatched or stale evaluation return.');
  if (request.detail.kind === 'STAKEHOLDER_SHARING') throw new Error('Sharing requires the authorised sharing port, not financial evaluation.');
  if (response.status === 'EVALUATED') {
    if (!response.saved) throw new Error('Evaluated saved scenario required.');
    validateP04Input(response.saved);
    const saved = response.saved.saved;
    if (saved.id === request.source.snapshotId || response.saved.project.id !== request.source.projectId || saved.input.projectId !== request.source.projectId) throw new Error('Evaluation must create a separate saved scenario for the source project.');
    if (saved.input.scenarioId === request.source.scenarioId && saved.input.revision <= request.source.revision) throw new Error('A changed scenario must use a newer evaluated revision.');
    if (request.detail.kind === 'QUOTE_EVALUATION' && saved.input.overrides.systemCapexRm !== request.detail.capexRm) throw new Error('Returned evaluation does not match the selected quotation cost.');
    if (request.detail.kind === 'FINANCING_TERMS') {
      const terms = response.saved.evaluatedLoanTerms;
      const offer = request.detail.offer;
      if (!terms || terms.amountRm !== offer.amountRm || terms.tenureMonths !== offer.tenureMonths || terms.annualRatePct !== offer.annualRatePct) throw new Error('Returned evaluation must use the requested financing terms.');
    }
    if (request.detail.kind === 'EXPANSION_REVISION' && (o.revisionDraft?.status !== 'APPROVED_INTERNAL_DEMO' || o.revisionDraft.requiresReevaluation)) throw new Error('Current accepted revision review required before adoption activation.');
    if (request.detail.kind === 'EXPANSION_REVISION' && saved.result.capacityKwp.value !== request.detail.handoff.changes.proposedTotalKwp) throw new Error('Returned design capacity must match the requested expansion.');
    if (response.saved.saved.input.assets.some((asset) => asset.state === 'INSTALLED' && !getP04Context(request.source.projectId, 'BUSINESS', request.source.snapshotId).snapshots[0].input.assets.some((original) => JSON.stringify(original) === JSON.stringify(asset)))) throw new Error('Evaluation cannot create or replace an installed asset.');
    const originalAssets = getP04Context(request.source.projectId, 'BUSINESS', request.source.snapshotId).snapshots[0].input.assets.filter((asset) => asset.state === 'INSTALLED');
    if (originalAssets.some((original) => !saved.input.assets.some((asset) => JSON.stringify(asset) === JSON.stringify(original)))) throw new Error('Evaluation must preserve the original installed assets.');
  } else if (response.status !== 'UNSUPPORTED' || response.saved) throw new Error('Unsupported evaluation must not fabricate a result.');
  return request;
}
export interface P04IntegrationAdapter {
  provideInput(input: P04Input): void;
  receiveObservations(batch: P04ObservationBatch, reason: string): void;
  selectPreferred(source: P04Identity, reason: string): void;
  request(source: P04Identity, detail: P04RequestDetail, reason: string): P04Request;
  receiveEvaluation(response: P04EvaluationReturn): void;
  context(projectId: string, snapshotId: string): P04Input;
  adoptionStatus(projectId: string, snapshotId: string): P04AdoptionStatus;
}
/** Isolated local transport. No automatic success response or duplicated P02 calculation. */
export function createMockP04Adapter(): P04IntegrationAdapter {
  return {
    provideInput(input) { supplyP04Input(input); },
    receiveObservations(batch, reason) {
      if (!sameIdentity(identityFor(batch.source.projectId, batch.source.snapshotId), batch.source) || !batch.sourceLabel.trim() || !batch.records.length) throw new Error('Matching observation source and generation evidence required.');
      const c = getP04Context(batch.source.projectId, 'BUSINESS', batch.source.snapshotId);
      useWorkflow.getState().update(batch.source.projectId, batch.source.snapshotId, 'OBSERVATIONS_RECEIVED', reason, (o) => {
        const commissioned = o.commissioningEvidence && isMilestoneCurrent(o, 'MILE-07') ? o.commissioningEvidence.date : c.snapshots[0].input.assets.some((asset) => asset.state === 'INSTALLED') && !o.revisionParentSnapshotId ? c.commissioningDate : undefined;
        if (!commissioned) throw new Error('Commissioning is required before monitoring records.');
        const previous = [...c.observations, ...(o.importedObservations ?? [])];
        const ids = new Set(previous.map((record) => record.id));
        const periods = new Set(previous.map((record) => record.periodStart.slice(0, 7)));
        for (const record of batch.records) {
          if (!record.id || ids.has(record.id) || periods.has(record.periodStart.slice(0, 7)) || record.siteId !== c.site.id || !Number.isFinite(Date.parse(record.periodStart)) || !Number.isFinite(Date.parse(record.periodEnd)) || record.periodStart > record.periodEnd || record.periodStart < commissioned || !Number.isFinite(record.baselineKwh) || record.baselineKwh <= 0 || (record.weatherAdjustedKwh != null && (!Number.isFinite(record.weatherAdjustedKwh) || record.weatherAdjustedKwh <= 0)) || !Number.isFinite(record.coveragePct) || record.coveragePct < 0 || record.coveragePct > 100 || (record.actualKwh != null && (!Number.isFinite(record.actualKwh) || record.actualKwh < 0))) throw new Error('Invalid, duplicate or pre-commissioning observation. Use an explicit correction for existing records.');
          ids.add(record.id); periods.add(record.periodStart.slice(0, 7));
        }
        return { ...o, importedObservations: [...(o.importedObservations ?? []), ...structuredClone(batch.records)] };
      });
    },
    selectPreferred(source, reason) {
      if (!['BUSINESS', 'DEVELOPER'].includes(useSession.getState().role) || !reason.trim() || !sameIdentity(identityFor(source.projectId, source.snapshotId), source)) throw new Error('Explicit authorised preferred selection and matching saved evaluation required.');
      const context = getP04Context(source.projectId, 'BUSINESS', source.snapshotId);
      if (context.snapshots[0]?.status !== 'SAVED' || !context.result?.calculationVersion) throw new Error('Evaluated saved scenario required.');
      const key = workflowKey(source.projectId, source.snapshotId);
      const existing = useWorkflow.getState().overlays[key];
      useWorkflow.getState().update(source.projectId, source.snapshotId, 'PREFERRED_SCENARIO_SELECTED', reason, (o) => ({ ...o,
        preferredSelection: { at: new Date().toISOString(), reason },
        adoptionContext: existing?.adoptionContext ?? { version: source.snapshotId, scenarioId: source.scenarioId, pathway: pathwayFor(context.snapshots[0].input), propertyMode: context.site.ownership.value === 'RENTED' ? 'RENTED' : 'OWNED' }, review: existing?.review ?? 'PENDING' }));
      setPreferredScenario(source);
    },
    request(source, detail, reason) {
      useWorkflow.getState().update(source.projectId, source.snapshotId, 'EVALUATION_REQUESTED', reason, (o) => requestEvaluation(o, source, detail, reason));
      return useWorkflow.getState().overlays[workflowKey(source.projectId, source.snapshotId)].integrationRequests!.at(-1)!;
    },
    receiveEvaluation(response) {
      if (!['BUSINESS', 'DEVELOPER'].includes(useSession.getState().role)) throw new Error('Authorised business integration context required.');
      if (response.saved) response = { ...response, saved: { ...response.saved, origin: { requestId: response.requestId, source: response.source } } };
      const key = workflowKey(response.source.projectId, response.source.snapshotId);
      const o = useWorkflow.getState().overlays[key] ?? initialOverlay(response.source.projectId, response.source.snapshotId);
      const requested = validateEvaluationReturn(o, response);
      if (response.saved && externalInputs(response.source.projectId).some((input) => input.saved.id === response.saved!.saved.id)) throw new Error('Result snapshot already registered.');
      if (response.saved && useWorkflow.getState().overlays[workflowKey(response.saved.project.id, response.saved.saved.id)]) throw new Error('Result workflow already exists.');
      if (response.saved) supplyP04Input(response.saved);
      useWorkflow.getState().update(response.source.projectId, response.source.snapshotId, 'EVALUATION_RETURNED', response.note, (current) => ({ ...current, integrationRequests: current.integrationRequests!.map((request) => request.id === response.requestId ? { ...request, status: response.status, resultSnapshotId: response.saved?.saved.id } : request), quoteEvaluations: current.quoteEvaluations?.map((evaluation) => requested.detail.kind === 'QUOTE_EVALUATION' && evaluation.quoteId === requested.detail.quoteId && evaluation.status === 'PENDING_P02' ? { ...evaluation, status: response.status, resultSnapshotId: response.saved?.saved.id } : evaluation) }));
    },
    context(projectId, snapshotId) {
      const c = getP04Context(projectId, 'BUSINESS', snapshotId);
      const saved = c.snapshots.find((snapshot) => snapshot.id === snapshotId);
      if (!saved) throw new Error('Unknown saved context.');
      const finance = c.finance;
      // The external contract still requires complete amounts; a preparation view is not an offer.
      const completeFinance = finance && finance.requestedRm != null && finance.equityRm != null &&
        finance.monthlyPaymentRm != null && finance.minOperatingReserveRm != null &&
        finance.liquidityAfterEquityRm != null && finance.cashPurchaseFundingGapRm != null
        ? { ...finance, requestedRm: finance.requestedRm, equityRm: finance.equityRm,
          monthlyPaymentRm: finance.monthlyPaymentRm, minOperatingReserveRm: finance.minOperatingReserveRm,
          liquidityAfterEquityRm: finance.liquidityAfterEquityRm, cashPurchaseFundingGapRm: finance.cashPurchaseFundingGapRm }
        : undefined;
      return { contractVersion: 'P04-1', project: c.project, site: c.site, saved, policyBlockers: c.integrationBlockers, observations: c.observations, commissioningDate: c.commissioningDate, ...(completeFinance ? { finance: completeFinance } : {}) };
    },
    adoptionStatus(projectId, snapshotId) {
      const c = getP04Context(projectId, 'BUSINESS', snapshotId);
      const o = useWorkflow.getState().overlays[workflowKey(projectId, snapshotId)] ?? initialOverlay(projectId, snapshotId);
      const assets = c.snapshots[0].input.assets.filter((asset) => asset.kind === 'PV' && asset.state === 'INSTALLED');
      const commissionedInstallation = !!o.installationEvidence && !!o.commissioningEvidence && Number.isFinite(Date.parse(o.commissioningEvidence.date)) && o.commissioningEvidence.date >= o.installationEvidence.date;
      return { source: identityFor(projectId, snapshotId), review: o.review, financingReady: financingReady(o), milestones: c.roadmap.map((milestone) => ({ id: milestone.id, current: isMilestoneCurrent(o, milestone.id), blockers: milestoneBlockers(o, milestone.id) })),
        installed: { capacityKwp: o.revisionParentSnapshotId && commissionedInstallation ? o.installationEvidence?.capacityKwp ?? null : assets.length ? assets.reduce((sum, asset) => sum + (asset.capacityKwp ?? 0), 0) : o.installationEvidence?.capacityKwp ?? null, commissioningDate: o.commissioningEvidence?.date ?? (assets.length ? c.commissioningDate ?? null : null), assetIds: [...assets.map((asset) => asset.id), ...(o.installationEvidence && commissionedInstallation ? [o.installationEvidence.assetId] : [])] } };
    },
  };
}
export const p04Integration = createMockP04Adapter();
