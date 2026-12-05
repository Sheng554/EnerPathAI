import { beforeEach, describe, expect, it } from 'vitest';
import { resetDemo } from '@/stores/reset';
import { services, mockAdapter } from '@/services';
import { GOLDEN_INPUT_HASH } from '@/services/contracts/ServiceAdapter';
import { p04Integration, identityFor } from '@/services/p04/integration';
import { inputFromStudioSnapshot } from '@/services/p04/studioInput';
import { validateSharingContext } from '@/services/p04/contracts';
import { preferredScenario, externalInput } from '@/services/p04/inputs';
import { initialOverlay, useWorkflow } from '@/features/p04/workflow';
import { milestoneBlockers } from '@/features/p04/adoptionRules';
import { readAssumptions } from '@/features/studio/assumptions';
import type { StudioSnapshot } from '@/features/studio/snapshots';

beforeEach(() => { resetDemo(); mockAdapter.setLatency(0); });
async function studioInput() {
  const context = p04Integration.context('PROJ-A', 'SNAP-A-001');
  const response = await services.evaluateScenario({ projectId: 'PROJ-A', scenarioId: 'P-LOAN', revision: 1, inputHash: GOLDEN_INPUT_HASH });
  const evaluatedInput = await services.getScenarioDraft('PROJ-A', 'P-LOAN');
  const studio: StudioSnapshot = { id: 'P03-SAVED-INPUT', name: 'Explicitly saved design', projectId: 'PROJ-A', scenarioId: 'P-LOAN', revision: 1, createdAt: '2026-12-05T10:00:00Z', pathway: null,
    edit: { layout: null, overrides: {}, tenure: 'RECORDED' }, assumptions: readAssumptions(evaluatedInput!), horizonYears: 25, policyVersionIds: ['ATAP-2026'], tariffVersionId: 'TARIFF-DEMO-01', calculationVersion: response.result!.calculationVersion, result: response.result! };
  return { context, studio, input: inputFromStudioSnapshot(studio, { ...context, input: context.saved.input }) };
}
describe('P04 producer/consumer contracts', () => {
  it('consumes shared P02 results and P03 snapshot types without implicit adoption or approval', async () => {
    const { input, studio } = await studioInput();
    p04Integration.provideInput(input);
    expect(preferredScenario('PROJ-A')).toBeUndefined();
    expect(useWorkflow.getState().overlays['PROJ-A:P03-SAVED-INPUT']).toBeUndefined();
    p04Integration.selectPreferred(identityFor('PROJ-A', studio.id), 'User explicitly selected preferred version');
    const o = useWorkflow.getState().overlays['PROJ-A:P03-SAVED-INPUT'];
    expect(o.review).not.toBe('APPROVED_DEMO');
    expect(milestoneBlockers(o, 'MILE-06')).toContain('Unresolved policy blockers require external review');
    expect(Object.isFrozen(externalInput('PROJ-A', studio.id)!.saved)).toBe(true);
  });
  it('rejects invalid identities, unsaved inputs, mutated historical snapshots and invalid results', async () => {
    const { input, context, studio } = await studioInput();
    expect(() => inputFromStudioSnapshot({ ...studio, revision: 8 }, { ...context, input: context.saved.input })).toThrow(/same saved revision/);
    expect(() => inputFromStudioSnapshot({ ...studio, policyVersionIds: ['WRONG-POLICY'] }, { ...context, input: context.saved.input })).toThrow(/same saved revision/);
    expect(() => p04Integration.provideInput({ ...input, saved: { ...input.saved, status: 'DRAFT' } })).toThrow();
    const wrongProject = structuredClone(input); wrongProject.saved.result.projectId = 'PROJ-C';
    expect(() => p04Integration.provideInput(wrongProject)).toThrow();
    const invalid = structuredClone(input); invalid.saved.result.annualNetRm.value = NaN;
    expect(() => p04Integration.provideInput(invalid)).toThrow(/finite/);
    const wrongDebt = structuredClone(input); wrongDebt.finance!.monthlyPaymentRm += 1;
    expect(() => p04Integration.provideInput(wrongDebt)).toThrow(/debt service/);
    const wrongMonthly = structuredClone(input); wrongMonthly.monthlyCosts = { beforeSolarRm: NaN, afterSolarRm: null, monthlyDebtRm: null, monthlyOmRm: null, assumptions: [] };
    expect(() => p04Integration.provideInput(wrongMonthly)).toThrow(/Monthly costs/);
    p04Integration.provideInput(input);
    const changed = structuredClone(input); changed.saved.result.annualNetRm.value = 99999;
    expect(() => p04Integration.provideInput(changed)).toThrow(/immutable/);
  });
  it('keeps unsupported evaluation pending human resolution without fabricated results', () => {
    const source = identityFor('PROJ-A', 'SNAP-A-001');
    const request = p04Integration.request(source, { kind: 'ALTERNATIVE_PATHWAY', scenarioId: 'UNSUPPORTED' }, 'Request supported evaluation');
    p04Integration.receiveEvaluation({ contractVersion: 'P04-1', requestId: request.id, source, evidenceVersion: request.evidenceVersion, status: 'UNSUPPORTED', note: 'No compatible engine result available' });
    expect(useWorkflow.getState().overlays['PROJ-A:SNAP-A-001'].integrationRequests?.[0].status).toBe('UNSUPPORTED');
    expect(Object.keys(useWorkflow.getState().overlays)).toEqual(['PROJ-A:SNAP-A-001']);
    expect(initialOverlay('PROJ-A').review).toBe('PENDING');
  });
  it('validates authorised stakeholder input with expiry, role and redacted scope', () => {
    const context = { shareId: 'P05-GRANT-1', role: 'PROVIDER' as const, source: identityFor('PROJ-A', 'SNAP-A-001'), expiresAt: '2027-01-01T00:00:00Z', revoked: false, fields: { 'Requested capacity': 200 } };
    const now = Date.parse('2026-12-05T00:00:00Z');
    expect(validateSharingContext(context, 'PROVIDER', now).fields).toEqual(context.fields);
    expect(() => validateSharingContext(context, 'FINANCE', now)).toThrow();
    expect(() => validateSharingContext({ ...context, revoked: true }, 'PROVIDER', now)).toThrow();
    expect(() => validateSharingContext(context, 'PROVIDER', Date.parse('2028-01-01'))).toThrow();
    expect(() => validateSharingContext({ ...context, fields: { 'Bank statements': 'confidential' } }, 'PROVIDER', now)).toThrow(/Confidential/);
  });
});
