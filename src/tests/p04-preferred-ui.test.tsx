import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { routes } from '@/app/router';
import { resetDemo } from '@/stores/reset';
import { useSnapshots } from '@/features/studio/snapshots';
import { GOLDEN_INPUT_HASH } from '@/services/contracts/ServiceAdapter';
import { preferredScenario } from '@/services/p04/inputs';
import { services, mockAdapter } from '@/services';
import { mockPreferredScenario } from '@/services/p04/mockInputs';
import { useWorkflow } from '@/features/p04/workflow';
import { recordInstallation, recordCommissioning } from '@/services/p04/commands';
function App() { return useRoutes(routes); }
beforeEach(() => { resetDemo(); mockAdapter.setLatency(0); });
describe('Preferred scenario adoption entry', () => {
  it('opens Adoption from the real P03 saved decision review without prior internal approval', async () => {
    const response = await services.evaluateScenario({ projectId: 'PROJ-A', scenarioId: 'P-LOAN', revision: 1, inputHash: GOLDEN_INPUT_HASH });
    const saved = useSnapshots.getState().save({ name: 'Studio decision review', projectId: 'PROJ-A', scenarioId: 'P-LOAN', revision: 1, pathway: null,
      edit: { layout: null, overrides: {}, tenure: 'RECORDED' }, assumptions: {}, horizonYears: 25, policyVersionIds: ['ATAP-2026'], tariffVersionId: 'TARIFF-DEMO-01',
      calculationVersion: response.result!.calculationVersion, result: response.result! });
    const view = render(<MemoryRouter initialEntries={['/app/projects/PROJ-A/adoption']}><App /></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'Select a saved scenario for implementation' })).toBeVisible();
    act(() => { useSnapshots.getState().startReview(saved.id); });
    expect(await screen.findByRole('heading', { name: 'Adoption roadmap' })).toBeVisible();
    expect(preferredScenario('PROJ-A')?.snapshotId).toBe(saved.id);
    expect(useWorkflow.getState().overlays[`PROJ-A:${saved.id}`].review).toBe('REVIEW_REQUIRED');
    view.unmount();
    render(<MemoryRouter initialEntries={['/app/projects/PROJ-A/adoption']}><App /></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'Adoption roadmap' })).toBeVisible();
    expect(useWorkflow.getState().overlays[`PROJ-A:${saved.id}`].audit).toHaveLength(1);
  });
  it('opens the newly commissioned project monitoring workspace without inventing readings', async () => {
    mockPreferredScenario();
    const update = useWorkflow.getState().update;
    update('PROJ-A', 'SNAP-A-001', 'CONFIRMED_PREREQUISITES', 'Verified prerequisites', (o) => ({ ...o, review: 'APPROVED_DEMO', landlord: 'OWNED_VERIFIED_DEMO', rfq: 'PREPARED_DEMO', inspection: 'PASS_DEMO', loan: 'ACCEPTED_DEMO', contract: true, regulatoryEvidence: true }));
    update('PROJ-A', 'SNAP-A-001', 'INSTALLATION_EVIDENCE_RECORDED', 'Installed array checked', (o) => recordInstallation(o, { assetId: 'DEMO-A', capacityKwp: 200, date: '2027-01-02', proof: 'Installed array evidence' }));
    update('PROJ-A', 'SNAP-A-001', 'COMMISSIONING_EVIDENCE_RECORDED', 'Commissioning checked', (o) => recordCommissioning(o, '2027-01-03', 'Commissioning evidence'));
    render(<MemoryRouter initialEntries={['/app/projects/PROJ-A/monitor']}><App /></MemoryRouter>);
    await screen.findByRole('heading', { name: 'Energy Monitor' }, { timeout: 15000 });
    expect(screen.getByRole('heading', { name: 'Ready for generation records' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Performance Alerts' })).toBeNull();
    expect(screen.getByRole('link', { name: 'View commissioning record' })).toHaveAttribute('href', '/app/projects/PROJ-A/adoption?snapshot=SNAP-A-001');
  }, 25000);
  it('keeps sidebar access but shows an empty state until mock P03 explicitly supplies preferred selection', async () => {
    render(<MemoryRouter initialEntries={['/app/projects/PROJ-A/adoption']}><App /></MemoryRouter>);
    await screen.findByRole('heading', { name: 'Adoption Workspace' }, { timeout: 15000 });
    expect(screen.getByRole('heading', { name: 'Choose a preferred scenario' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Adoption roadmap' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Adoption' })).toHaveAttribute('href', '/app/projects/PROJ-A/adoption');
    expect(screen.getAllByRole('link', { name: 'Energy Studio' }).some((link) => link.getAttribute('href') === '/app/projects/PROJ-A/studio')).toBe(true);
    act(() => { mockPreferredScenario(); });
    expect(await screen.findByRole('heading', { name: 'Adoption roadmap' }, { timeout: 15000 })).toBeVisible();
    expect(screen.getByText('Preferred', { exact: true })).toBeVisible();
    expect(screen.getByText('Approval required')).toBeVisible();
    expect(useWorkflow.getState().overlays['PROJ-A:SNAP-A-001'].review).not.toBe('APPROVED_DEMO');
    fireEvent.click(screen.getByRole('button', { name: /Internal review/ }));
    expect(screen.getByRole('button', { name: 'Request review' })).toBeEnabled();
  }, 25000);
});
