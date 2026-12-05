import { beforeEach, describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import { mockAdapter } from '@/services';
import { resetDemo } from '@/stores/reset';
import { FastTrackAdoption, FastTrackProgress, OperationalDemoAction } from '@/features/p04/FastTrackAdoption';
import { useP04 } from '@/features/p04/ui';
import { getP04Context } from '@/services/p04/canonical';
import { fastTrackSource, manuallyApprove } from './p04-fast-track.helpers';

beforeEach(() => { resetDemo(); mockAdapter.setLatency(0); });
function Controls() {
  const w = useP04();
  return <><FastTrackAdoption w={w} /><FastTrackProgress w={w} /><OperationalDemoAction w={w} /><output data-testid="observation-count">{w.o.importedObservations?.length ?? 0}</output></>;
}
function open() {
  const project = getP04Context('PROJ-A', 'BUSINESS').project;
  return render(<MemoryRouter><Routes><Route element={<Outlet context={project} />}><Route path="/" element={<Controls />} /></Route></Routes></MemoryRouter>);
}
describe('Fast-track confirmation and disclosure', () => {
  it('explains the disabled action and enables it only after the manual approval', async () => {
    const { source } = await fastTrackSource(); open();
    expect(screen.getByRole('button', { name: 'Fast-track adoption' })).toBeDisabled();
    expect(screen.getByText(/Complete internal approval manually/)).toBeVisible();
    act(() => manuallyApprove(source));
    expect(screen.getByRole('button', { name: 'Fast-track adoption' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Fast-track adoption' }));
    const dialog = screen.getByRole('dialog', { name: 'Fast-track adoption?' });
    expect(within(dialog).getByText(/Installation and commissioning are separate/)).toBeVisible();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('region', { name: 'Demo fast-track progress' })).toBeNull();
  });
  it('preserves the separate operational action when the optional monitoring demonstration is unchecked', async () => {
    const { source } = await fastTrackSource(); manuallyApprove(source); open();
    fireEvent.click(screen.getByRole('button', { name: 'Fast-track adoption' }));
    const option = screen.getByRole('checkbox', { name: /Include operational monitoring demonstration/ });
    expect(option).toBeChecked();
    fireEvent.click(option);
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Run demo workflow' }));
    await screen.findByText('Demo lifecycle recorded', {}, { timeout: 5000 });
    expect(screen.getByTestId('observation-count')).toHaveTextContent('0');
    expect(screen.getByRole('button', { name: 'Fast-track complete' })).toBeDisabled();
    expect(screen.getByRole('link', { name: 'Energy Monitor' })).toHaveAttribute('href', `/app/projects/PROJ-A/monitor?snapshot=${source.snapshotId}`);
    fireEvent.click(screen.getByRole('button', { name: 'Advance to operational review' }));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Advance to operational review?' })).getByRole('button', { name: 'Load operational demo' }));
    await waitFor(() => expect(screen.getByTestId('observation-count')).toHaveTextContent('4'));
    expect(screen.getByRole('button', { name: 'Operational demo loaded' })).toBeDisabled();
  });
  it('includes future monitoring and all report readiness counts in one confirmation by default', async () => {
    const { source } = await fastTrackSource(); manuallyApprove(source); open();
    fireEvent.click(screen.getByRole('button', { name: 'Fast-track adoption' }));
    expect(screen.getByRole('checkbox', { name: /Include operational monitoring demonstration/ })).toBeChecked();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Run demo workflow' }));
    await screen.findByText('Demo lifecycle recorded', {}, { timeout: 5000 });
    expect(screen.getByTestId('observation-count')).toHaveTextContent('4');
    const summary = screen.getByRole('group', { name: 'Report readiness summary' });
    expect(summary).toHaveTextContent('Ready: 7'); expect(summary).toHaveTextContent('Pending: 0'); expect(summary).toHaveTextContent('Not applicable: 1');
    expect(screen.getByRole('link', { name: 'Report Centre' })).toHaveAttribute('href', `/app/projects/PROJ-A/reports?snapshot=${source.snapshotId}`);
  });
});
