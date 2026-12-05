import { mockPreferredScenario } from '@/services/p04/mockInputs';
import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useRoutes, useLocation } from 'react-router-dom';
import { routes } from '@/app/router';
import { resetDemo } from '@/stores/reset';
import { mockAdapter } from '@/services';
import { getP04Context } from '@/services/p04/canonical';
import { initialOverlay, completeMilestone, useWorkflow, type Overlay } from '@/features/p04/workflow';
import { createRevision, decideRevision } from '@/domain/monitoring/revisions';
import { demandGrowthEventId } from '@/domain/monitoring/diagnosis';
function TestRoutes() { return useRoutes(routes); }
function LocationProbe() { return <output data-testid="route">{useLocation().pathname}</output>; }
const open = (id: string) => render(<MemoryRouter initialEntries={[`/app/projects/${id}/adoption`]}><TestRoutes /><LocationProbe /></MemoryRouter>);
beforeEach(() => { resetDemo(); mockAdapter.setLatency(0); });
function confirm(name: string) {
  fireEvent.click(screen.getByRole('button', { name }));
  const dialog = screen.getByRole('dialog', { name });
  fireEvent.change(within(dialog).getByRole('textbox'), { target: { value: 'Installation evidence checked for this project' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm action' }));
}
function installationReady(): Overlay {
  let overlay: Overlay = { ...initialOverlay('PROJ-A'), review: 'APPROVED_DEMO', landlord: 'OWNED_VERIFIED_DEMO', rfq: 'PREPARED_DEMO', inspection: 'PASS_DEMO', loan: 'ACCEPTED_DEMO', contract: true, regulatoryEvidence: true };
  for (const id of ['MILE-02', 'MILE-03', 'MILE-04', 'MILE-05', 'MILE-06']) overlay = completeMilestone(overlay, id, 'Recorded project prerequisites');
  return overlay;
}

describe('Consistent adoption lifecycle workspace', () => {
  it('retains the operational roadmap without inventing historical approvals', async () => {
    const snapshot = getP04Context('PROJ-C', 'BUSINESS').snapshots[0];
    const original = JSON.stringify(snapshot);
    open('PROJ-C');
    await screen.findByRole('heading', { name: 'Adoption Workspace' }, { timeout: 15000 });
    expect(screen.getByText('Operational')).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Adoption roadmap' })).toBeVisible();
    expect(screen.getAllByText('History unavailable')).toHaveLength(5);
    expect(screen.queryByText('Completed', { exact: true })).toBeNull();
    const summary = within(screen.getByRole('region', { name: 'Installed system overview' }));
    expect(summary.getByText('200 kWp DC')).toBeVisible();
    expect(summary.getByText('400')).toBeVisible();
    expect(summary.getByText('2027-01-01')).toBeVisible();
    expect(summary.getByText('2 / 8 stages evidenced')).toBeVisible();
    expect(summary.getByRole('link', { name: 'Energy Monitor' })).toHaveAttribute('href', '/app/projects/PROJ-C/monitor');
    expect(summary.getByRole('link', { name: 'Outcome report' })).toHaveAttribute('href', '/app/projects/PROJ-C/reports?template=MONITOR&snapshot=SNAP-C-001');
    for (const [name, unavailable] of [
      ['Internal review', 'Historical approval record not available'],
      ['Financing arrangement', 'Historical financing record not available'],
      ['Property confirmation', 'Historical consent record not available'],
      ['Technical assessment and RFQ', 'Historical technical request not available'],
    ]) {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(name) }));
      const drawer = screen.getByRole('dialog', { name });
      expect(within(drawer).getByText('Read-only history')).toBeVisible();
      expect(within(drawer).getByText(unavailable)).toBeVisible();
      expect(within(drawer).queryByRole('textbox')).toBeNull();
      expect(within(drawer).queryByRole('button', { name: 'Record milestone after checking prerequisites' })).toBeNull();
      fireEvent.click(within(drawer).getByRole('button', { name: 'Close details' }));
    }
    expect(JSON.stringify(snapshot)).toBe(original);
    expect(useWorkflow.getState().overlays['PROJ-C:SNAP-C-001']).toBeUndefined();
    fireEvent.click(summary.getByRole('link', { name: 'Energy Monitor' }));
    await screen.findByRole('heading', { name: 'Energy Monitor' }, { timeout: 15000 });
    expect(screen.getByTestId('route')).toHaveTextContent('/app/projects/PROJ-C/monitor');
  }, 25000);

  it('keeps installation, commissioning and operational readiness separate without switching projects', async () => {
    mockPreferredScenario();
    useWorkflow.setState({ overlays: { 'PROJ-A:SNAP-A-001': installationReady() } });
    open('PROJ-A');
    await screen.findByRole('heading', { name: 'Adoption Workspace' }, { timeout: 15000 });
    expect(screen.getByText('Installing')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /Commissioning \/ metering/ }));
    expect(screen.getByRole('button', { name: 'Record installation proof' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Evidence date'), { target: { value: '2027-01-02' } });
    fireEvent.change(screen.getByLabelText('Asset reference (DEMO- prefix required)'), { target: { value: 'DEMO-ASSET-INSTALLED-A' } });
    confirm('Record installation proof');
    expect(screen.getByText('Commissioning pending')).toBeVisible();
    expect(screen.queryByText('Operational', { exact: true })).toBeNull();
    expect(screen.getByTestId('route')).toHaveTextContent('/app/projects/PROJ-A/adoption');
    // Existing commissioning validation still rejects a date before installation.
    fireEvent.change(screen.getByLabelText('Evidence date'), { target: { value: '2027-01-01' } });
    confirm('Record commissioning proof');
    const invalid = screen.getByRole('dialog', { name: 'Record commissioning proof' });
    expect(within(invalid).getByRole('alert')).toHaveTextContent('Commissioning cannot precede installation.');
    fireEvent.click(within(invalid).getByRole('button', { name: 'Cancel' }));
    fireEvent.change(screen.getByLabelText('Evidence date'), { target: { value: '2027-01-03' } });
    confirm('Record commissioning proof');
    expect(screen.getByText('Commissioning completed')).toBeVisible();
    expect(screen.queryByText('Operational', { exact: true })).toBeNull();
    expect(useWorkflow.getState().overlays['PROJ-A:SNAP-A-001'].milestones).toContain('MILE-07');
    fireEvent.click(screen.getByRole('button', { name: 'Close details' }));
    fireEvent.click(screen.getByRole('button', { name: /Monitor and verify/ }));
    expect(within(screen.getByRole('dialog')).getByRole('link', { name: 'Energy Monitor' })).toHaveAttribute('href', '/app/projects/PROJ-A/monitor');
    confirm('Record milestone after checking prerequisites');
    expect(screen.getByText('Operational')).toBeVisible();
    expect(screen.getByTestId('route')).toHaveTextContent('/app/projects/PROJ-A/adoption');
    fireEvent.click(screen.getByRole('button', { name: 'Close details' }));
    fireEvent.click(screen.getByRole('button', { name: /Internal review/ }));
    const history = screen.getByRole('dialog', { name: 'Internal review' });
    expect(within(history).getByText('Read-only history')).toBeVisible();
    expect(within(history).getByText(/completed ·/)).toBeVisible();
    expect(within(history).queryByRole('button', { name: 'Approve version' })).toBeNull();
    expect(useWorkflow.getState().overlays['PROJ-C:SNAP-C-001']).toBeUndefined();
  }, 25000);

  it('keeps an approved expansion separate from the original installed history and capacity', async () => {
    const snapshot = getP04Context('PROJ-C', 'BUSINESS').snapshots[0];
    const original = JSON.stringify(snapshot);
    let overlay = initialOverlay('PROJ-C');
    overlay = createRevision(overlay, 'PROJ-C', 'SNAP-C-001', demandGrowthEventId, 50, 'BUSINESS', 'Expansion under separate review');
    overlay = decideRevision(overlay, demandGrowthEventId, 'BUSINESS', 'REQUESTED');
    overlay = decideRevision(overlay, demandGrowthEventId, 'APPROVER', 'APPROVED_INTERNAL_DEMO', true, 'Continue evaluation only');
    // Even imported receipts for the expansion cannot complete the parent roadmap.
    overlay.approvalHistory = [{ version: overlay.revisionDraft!.id, decision: 'APPROVED_DEMO', reason: 'Expansion only', at: '2026-12-05T10:00:00Z' }];
    overlay.milestoneRecords = [{ id: 'MILE-02', version: overlay.revisionDraft!.id, status: 'COMPLETED', evidence: 'Expansion only', at: '2026-12-05T10:00:00Z' }];
    useWorkflow.setState({ overlays: { 'PROJ-C:SNAP-C-001': overlay } });
    open('PROJ-C');
    await screen.findByRole('heading', { name: 'Adoption Workspace' }, { timeout: 15000 });
    const summary = within(screen.getByRole('region', { name: 'Installed system overview' }));
    expect(summary.getByText('200 kWp DC')).toBeVisible();
    expect(summary.getByText('400')).toBeVisible();
    const proposal = screen.getByText(/Expansion proposal/).closest('details')!;
    expect(proposal).not.toHaveAttribute('open');
    fireEvent.click(within(proposal).getByText(/Expansion proposal/));
    expect(within(proposal).getByText(/250 kWp proposed/)).toBeVisible();
    expect(within(proposal).getByRole('link', { name: 'Review expansion' })).toHaveAttribute('href', `/app/projects/PROJ-C/monitor/review/${demandGrowthEventId}`);
    fireEvent.click(screen.getByRole('button', { name: /Internal review/ }));
    expect(within(screen.getByRole('dialog')).getByText('Historical approval record not available')).toBeVisible();
    expect(overlay.review).toBe('PENDING');
    expect(JSON.stringify(snapshot)).toBe(original);
  }, 25000);
});
