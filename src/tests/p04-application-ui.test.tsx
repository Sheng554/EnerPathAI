import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { routes } from '@/app/router';
import { resetDemo } from '@/stores/reset';
import { mockAdapter } from '@/services';
import { initialOverlay, useWorkflow, type LoanState } from '@/features/p04/workflow';
import { getP04Context } from '@/services/p04/canonical';
function TestRoutes() { return useRoutes(routes); }
beforeEach(() => { resetDemo(); mockAdapter.setLatency(0); });
const open = () => render(<MemoryRouter initialEntries={['/app/projects/PROJ-A/finance?workspace=workflow&tab=application']}><TestRoutes /></MemoryRouter>);
function confirm(button: HTMLElement) {
  fireEvent.click(button);
  const dialog = screen.getByRole('dialog');
  fireEvent.change(within(dialog).getByRole('textbox'), { target: { value: 'Supporting document checked' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm action' }));
}
describe('Application document preparation and journey', () => {
  it('keeps add/remove/details working and updates accessible icon states', async () => {
    open();
    await screen.findByRole('heading', { name: 'Application documents' }, { timeout: 15000 });
    const row = within(screen.getByRole('region', { name: 'Application documents' })).getByText('Company profile').closest('li')!;
    expect(within(row).getByRole('img', { name: 'Company profile: Received, verification pending' })).toHaveAttribute('title', 'Received · verification pending');
    expect(within(row).queryByText('Received')).toBeNull();
    confirm(within(row).getByRole('button', { name: 'Remove document' }));
    expect(within(row).getByRole('img', { name: 'Company profile: Missing' })).toBeVisible();
    expect(screen.getByRole('progressbar', { name: 'Document preparation' })).toHaveAttribute('value', '2');
    confirm(within(row).getByRole('button', { name: 'Add supporting document' }));
    expect(within(row).getByRole('img', { name: /Company profile: Received/ })).toBeVisible();
    fireEvent.click(within(row).getByRole('button', { name: 'Details for Company profile' }));
    expect(screen.getByRole('dialog', { name: 'Company profile' })).toBeVisible();
    expect(useWorkflow.getState().overlays['PROJ-A:SNAP-A-001'].loan).toBe('MISSING_DOCUMENTS');
  }, 20000);
  it.each([
    ['READY_FOR_SUBMISSION', 'Submission', 'In progress'],
    ['SUBMITTED_DEMO', 'Lender review', 'Awaiting review'],
    ['UNDER_REVIEW_DEMO', 'Lender review', 'In progress'],
    ['ADDITIONAL_DOCUMENTS_REQUESTED', 'Evidence', 'In progress'],
    ['APPROVED_DEMO', 'Decision', 'Completed'],
    ['DECLINED_DEMO', 'Decision', 'Declined'],
    ['WITHDRAWN', 'Submission', 'Withdrawn'],
  ])('reflects %s without transitioning the workflow', async (loan, stage, status) => {
    const overlay = initialOverlay('PROJ-A');
    overlay.loan = loan as LoanState;
    if (loan !== 'ADDITIONAL_DOCUMENTS_REQUESTED') overlay.documents = getP04Context('PROJ-A', 'BUSINESS').finance!.documents.map((d) => d.name);
    useWorkflow.setState({ overlays: { 'PROJ-A:SNAP-A-001': overlay } });
    open();
    const steps = await screen.findByRole('list', { name: 'Application status checkpoints' }, { timeout: 15000 });
    const current = within(steps).getByText(stage).closest('li')!;
    expect(current).toHaveAttribute('aria-current', 'step');
    expect(within(current).getByText(status)).toBeVisible();
    expect(screen.getByRole('region', { name: 'Current action' })).toBeVisible();
    expect(useWorkflow.getState().overlays['PROJ-A:SNAP-A-001'].loan).toBe(loan);
  }, 20000);
});
