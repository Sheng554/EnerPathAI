import { mockPreferredScenario } from '@/services/p04/mockInputs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { routes } from '@/app/router';
import { resetDemo } from '@/stores/reset';
import { useSession } from '@/stores/session';
import { useJourneys, rentalConsent } from '@/services/p04/journeys';
import { useWorkflow } from '@/features/p04/workflow';
function TestRoutes() {
  return useRoutes(routes);
}
const open = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <TestRoutes />
    </MemoryRouter>,
  );
function confirm(name: string) {
  fireEvent.click(screen.getByRole('button', { name }));
  const dialog = screen.getByRole('dialog', { name });
  fireEvent.change(within(dialog).getByRole('textbox'), {
    target: { value: 'Synthetic cross-role integration evidence' },
  });
  fireEvent.click(
    within(dialog).getByRole('button', { name: 'Confirm action' }),
  );
}
async function property() {
  await screen.findByRole(
    'heading',
    { name: 'Adoption Workspace' },
    { timeout: 10000 },
  );
  fireEvent.click(
    screen.getByRole('button', { name: /Property confirmation/ }),
  );
  fireEvent.click(screen.getByText(/Rental \/ PPA proposal/));
}
beforeEach(() => { resetDemo(); mockPreferredScenario(); });
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
describe('P04 cross-role UI journeys', () => {
  it('creates, submits and resubmits an actual landlord proposal after requested changes', async () => {
    mockPreferredScenario('PROJ-A', 'P-PPA');
    let view = open('/app/projects/PROJ-A/adoption');
    await property();
    fireEvent.click(
      screen.getByRole('button', { name: 'Create landlord proposal' }),
    );
    confirm('Save proposal draft');
    confirm('Confirm submission');
    const first = useJourneys.getState().proposals[0];
    expect(first.status).toBe('PENDING');
    view.unmount();
    useSession.setState({ role: 'LANDLORD' });
    view = open('/shared/' + first.shareId);
    await screen.findByRole(
      'heading',
      { name: 'Shared proposal' },
      { timeout: 10000 },
    );
    confirm('changes requested');
    expect(useJourneys.getState().proposals[0].status).toBe(
      'CHANGES_REQUESTED',
    );
    view.unmount();
    useSession.setState({ role: 'BUSINESS' });
    view = open('/app/projects/PROJ-A/adoption');
    await property();
    fireEvent.click(screen.getByRole('button', { name: 'Revise proposal' }));
    fireEvent.change(
      screen.getByRole('textbox', { name: 'End-of-lease arrangements' }),
      { target: { value: 'Proposed removal terms, pending signed agreement' } },
    );
    confirm('Save successor draft');
    confirm('Confirm submission');
    const second = useJourneys.getState().proposals.at(-1)!;
    expect(second.predecessorId).toBe(first.id);
    view.unmount();
    useSession.setState({ role: 'LANDLORD' });
    view = open('/shared/' + second.shareId);
    await screen.findByRole(
      'heading',
      { name: 'Shared proposal' },
      { timeout: 10000 },
    );
    confirm('approved (simulated)');
    expect(rentalConsent(useJourneys.getState().proposals).consentBlocker).toBe(
      'RESOLVED_DEMO',
    );
    expect(
      useWorkflow.getState().overlays['PROJ-A:SNAP-A-001']?.landlord,
    ).not.toBe('APPROVED_DEMO');
    view.unmount();
  }, 25000);
  it('submits RFQ, receives structured provider fields and selects the quotation in Finance', async () => {
    const NativeURL = URL;
    vi.stubGlobal(
      'URL',
      class extends NativeURL {
        static createObjectURL = vi.fn(() => 'blob:demo');
        static revokeObjectURL = vi.fn();
      },
    );
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    let view = open('/app/projects/PROJ-A/adoption');
    await screen.findByRole(
      'heading',
      { name: 'Adoption Workspace' },
      { timeout: 10000 },
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Technical assessment and RFQ/ }),
    );
    fireEvent.change(screen.getByLabelText('Requested quote deadline'), {
      target: { value: '2026-12-31' },
    });
    fireEvent.change(
      screen.getByRole('textbox', { name: 'Warranty / service requirement' }),
      { target: { value: 'Synthetic service scope' } },
    );
    confirm('Submit & export scoped RFQ');
    const rfq = useJourneys.getState().rfqs[0];
    view.unmount();
    useSession.setState({ role: 'PROVIDER' });
    view = open('/shared/' + rfq.shareId);
    await screen.findByRole(
      'heading',
      { name: 'Shared proposal' },
      { timeout: 10000 },
    );
    fireEvent.change(screen.getByLabelText('CAPEX (MYR)'), {
      target: { value: '610000' },
    });
    for (const label of [
      'Equipment specifications',
      'Maintenance terms',
      'Warranty',
      'Exclusions',
      'Missing scope / unknowns',
      'Payment conditions',
    ])
      fireEvent.change(screen.getByRole('textbox', { name: label }), {
        target: { value: 'Synthetic ' + label },
      });
    confirm('Submit structured quotation');
    expect(useJourneys.getState().quotations).toHaveLength(1);
    view.unmount();
    useSession.setState({ role: 'BUSINESS' });
    view = open('/app/projects/PROJ-A/finance?tab=quotations');
    await screen.findByRole(
      'heading',
      { name: 'Finance Hub' },
      { timeout: 10000 },
    );
    expect(
      await screen.findByText(
        /Received quotations \(1\)/,
        {},
        { timeout: 10000 },
      ),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: 'Details for received quotation from Installer A' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Evaluate quotation' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'I reviewed the quotation scope and any missing terms.' }));
    confirm('Create evaluation draft');
    expect(
      useWorkflow
        .getState()
        .overlays['PROJ-A:SNAP-A-001'].quoteEvaluations?.at(-1)?.status,
    ).toBe('PENDING_P02');
    view.unmount();
    vi.restoreAllMocks();
  }, 25000);
  it('routes demand growth separately and keeps expansion out of missing-data review', async () => {
    const view = open('/app/projects/PROJ-C/monitor');
    await screen.findByRole(
      'heading',
      { name: 'Energy Monitor' },
      { timeout: 10000 },
    );
    fireEvent.click(screen.getByRole('link', { name: 'Review demand growth' }));
    await screen.findByRole(
      'heading',
      { name: 'Demand growth review' },
      { timeout: 10000 },
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Revision & review' }));
    expect(
      screen.getByRole('button', { name: 'Prepare Studio handoff' }),
    ).toBeEnabled();
    view.unmount();
    open('/app/projects/PROJ-C/monitor/review/DIAG-OBS-MISSING');
    await screen.findByRole(
      'heading',
      { name: 'Diagnosis & revision review' },
      { timeout: 10000 },
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Review & decision' }));
    expect(
      screen.queryByRole('button', { name: 'Prepare Studio handoff' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Review / correct readings' }),
    ).toHaveAttribute('href', expect.stringContaining('OBS-MISSING'));
  }, 15000);
});
