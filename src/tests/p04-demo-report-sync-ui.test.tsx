import { beforeEach, expect, it } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import ReportsPage from '@/features/p04/ReportsPage';
import { resetDemo } from '@/stores/reset';
import { mockAdapter } from '@/services';
import { getP04Context } from '@/services/p04/canonical';
import { reportTemplates } from '@/services/p04/reports';
import { runAdoptionFastTrack } from '@/services/p04/demoFastTrack';
import { fastTrackSource, manuallyApprove } from './p04-fast-track.helpers';

beforeEach(() => { resetDemo(); mockAdapter.setLatency(0); });
function open() {
  const project = { ...getP04Context('PROJ-A', 'BUSINESS').project, name: 'Kulai Precision Components' };
  return render(<MemoryRouter><Routes><Route element={<Outlet context={project} />}><Route path="/" element={<ReportsPage />} /></Route></Routes></MemoryRouter>);
}

it('reactively updates report indicators after fast-track and previews every report type', async () => {
  const { source } = await fastTrackSource(); manuallyApprove(source); open();
  expect(screen.getByRole('button', { name: 'Outcome verification: Pending' })).toBeVisible();
  await act(async () => { await runAdoptionFastTrack(source, true, { includeOperationalMonitoring: true }); });
  await waitFor(() => expect(screen.getByRole('button', { name: 'Outcome verification: Ready' })).toBeVisible());
  for (const template of reportTemplates) {
    const state = template.id === 'LANDLORD' ? 'Not applicable' : 'Ready';
    fireEvent.click(screen.getByRole('button', { name: `${template.title}: ${state}` }));
    if (state === 'Ready') {
      expect(screen.getByRole('article', { name: template.title })).toBeVisible();
      expect(screen.getByRole('button', { name: 'Export / print' })).toBeEnabled();
    } else {
      expect(screen.getByLabelText('Not applicable summary')).toBeVisible();
      expect(screen.queryByRole('button', { name: 'Export / print' })).toBeNull();
    }
  }
});

it('previews rented property consent using the matching request', async () => {
  const { source } = await fastTrackSource({ rented: true }); manuallyApprove(source);
  await runAdoptionFastTrack(source, true, { includeOperationalMonitoring: true }); open();
  fireEvent.click(screen.getByRole('button', { name: 'Property consent: Ready' }));
  expect(screen.getByRole('article', { name: 'Property consent' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Export / print' })).toBeEnabled();
});
