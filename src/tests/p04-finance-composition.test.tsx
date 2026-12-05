import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation, useRoutes } from 'react-router-dom';
import { routes } from '@/app/router';
import { resetDemo } from '@/stores/reset';
import { mockAdapter } from '@/services';
import { useP02Drafts, draftKey } from '@/stores/p02Drafts';
import { getP04Context } from '@/services/p04/canonical';
import { useStudio } from '@/features/studio/studioStore';
import { useProjects } from '@/stores/projects';
vi.mock('@/features/studio/StudioScene', () => ({ default: () => null }));
function NavigationProbe() {
  const location = useLocation();
  return <output data-testid="navigation-context">{JSON.stringify({ pathname: location.pathname, state: location.state })}</output>;
}
function TestRoutes() {
  return useRoutes(routes);
}
beforeEach(() => {
  resetDemo();
  mockAdapter.setLatency(0);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});
afterEach(() => { mockAdapter.setLatency(0); vi.restoreAllMocks(); });
describe('P02/P04 shared Finance route after main merge', () => {
  it('keeps the teammate simulator as default and retains both areas when switching', async () => {
    render(
      <MemoryRouter initialEntries={['/app/projects/PROJ-A/finance']}>
        <TestRoutes />
        <NavigationProbe />
      </MemoryRouter>,
    );
    const capacity = await screen.findByLabelText(
      'PV capacity (kWp DC)',
      {},
      { timeout: 15000 },
    );
    const header = screen.getByRole('heading', {
      name: 'Finance Hub',
      level: 1,
    });
    expect(
      screen.getAllByRole('heading', {
        name: 'Finance Hub',
        level: 1,
        hidden: true,
      }),
    ).toHaveLength(1);
    const disclaimer = screen.getByText(
      'Prototype with synthetic data. Not a bank offer, regulatory approval, engineering design or real company record.',
    );
    expect(disclaimer).not.toBeVisible();
    fireEvent.click(screen.getByText('Demo mode'));
    expect(disclaimer).toBeVisible();
    fireEvent.keyDown(disclaimer, { key: 'Escape' });
    expect(disclaimer).not.toBeVisible();
    expect(
      screen.getByRole('tab', { name: 'Financial modelling' }),
    ).toHaveAttribute('aria-selected', 'true');
    const toolbar = within(screen.getByRole('navigation', { name: 'Finance workspace navigation' }));
    expect(toolbar.getByRole('link', { name: 'Policy Centre' })).toHaveAttribute('href', '/app/projects/PROJ-A/policy');
    expect(screen.getAllByRole('link', { name: 'Energy Studio' })).toHaveLength(1);
    expect(toolbar.getByRole('link', { name: 'Energy Studio' })).toHaveAttribute('href', '/app/projects/PROJ-A/studio');
    fireEvent.change(capacity, { target: { value: '150' } });
    await waitFor(
      () =>
        expect(screen.getAllByText('RM450,000.00').length).toBeGreaterThan(0),
      { timeout: 10000 },
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Financing execution' }));
    await screen.findByRole('tab', { name: /Application/ }, { timeout: 10000 });
    expect(toolbar.queryByRole('link', { name: 'Policy Centre' })).toBeNull();
    expect(screen.getAllByRole('link', { name: 'Energy Studio' })).toHaveLength(1);
    expect(screen.getByRole('heading', { name: 'Finance Hub', level: 1 })).toBe(
      header,
    );
    expect(
      screen.getAllByRole('heading', {
        name: 'Finance Hub',
        level: 1,
        hidden: true,
      }),
    ).toHaveLength(1);
    const savedLoan = screen
      .getAllByText(/480,000\.00/)
      .find((element) => !element.closest('[hidden]'));
    expect(savedLoan).toBeDefined();
    expect(savedLoan).toBeVisible();
    fireEvent.click(screen.getByRole('tab', { name: /Application/ }));
    fireEvent.click(screen.getByRole('tab', { name: 'Financial modelling' }));
    expect(screen.getByLabelText('PV capacity (kWp DC)')).toBe(capacity);
    expect(capacity).toHaveValue(150);
    fireEvent.click(screen.getByRole('tab', { name: 'Financing execution' }));
    expect(screen.getByRole('tab', { name: /Application/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(
      screen.getByRole('heading', { name: 'Application journey' }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole('tab', { name: 'Financial modelling' }));
    const revision = useP02Drafts.getState().records[draftKey('PROJ-A', 'P-LOAN')].revision;
    fireEvent.click(toolbar.getByRole('link', { name: 'Policy Centre' }));
    expect(JSON.parse(screen.getByTestId('navigation-context').textContent!)).toEqual({
      pathname: '/app/projects/PROJ-A/policy',
      state: { financeContext: { projectId: 'PROJ-A', scenarioId: 'P-LOAN', revision, workspace: 'model' } },
    });
  }, 30000);

  it('carries the saved execution version to Energy Studio without changing the source pack', async () => {
    render(<MemoryRouter initialEntries={['/app/projects/PROJ-A/finance?workspace=workflow']}>
      <TestRoutes /><NavigationProbe />
    </MemoryRouter>);
    await screen.findByRole('tab', { name: /Application/ }, { timeout: 15000 });
    const snapshot = getP04Context('PROJ-A', 'BUSINESS').snapshots[0];
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Finance workspace navigation' })).getByRole('link', { name: 'Energy Studio' }));
    expect(JSON.parse(screen.getByTestId('navigation-context').textContent!)).toEqual({
      pathname: '/app/projects/PROJ-A/studio',
      state: { financeContext: { projectId: 'PROJ-A', scenarioId: snapshot.input.scenarioId,
        revision: snapshot.input.revision, snapshotId: snapshot.id, workspace: 'workflow' } },
    });
    expect(getP04Context('PROJ-A', 'BUSINESS').snapshots[0]).toBe(snapshot);
    // The Studio route is lazy-loaded; assert its UI is mounted before checking its store.
    await screen.findByRole('button', { name: 'Roof Plan' }, { timeout: 15000 });
    await waitFor(() => expect(useStudio.getState().pathway?.id).toBe('P-LOAN'));
    await waitFor(() => expect(useStudio.getState().evaluation.status).toBe('fixture'));
  }, 30000);

  it('opens a selected non-default modelling pathway rather than the previous Studio pathway', async () => {
    useProjects.getState().selectScenario('PROJ-A', 'P-PPA');
    render(<MemoryRouter initialEntries={['/app/projects/PROJ-A/finance']}>
      <TestRoutes /><NavigationProbe />
    </MemoryRouter>);
    await screen.findByLabelText('PV capacity (kWp DC)', {}, { timeout: 15000 });
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Finance workspace navigation' })).getByRole('link', { name: 'Energy Studio' }));
    await screen.findByRole('button', { name: 'Roof Plan' }, { timeout: 15000 });
    await waitFor(() => expect(useStudio.getState().pathway?.id).toBe('P-PPA'));
    expect(useProjects.getState().scenarioSelections['PROJ-A']).toBe('P-PPA');
    const context = JSON.parse(screen.getByTestId('navigation-context').textContent!).state.financeContext;
    expect(context).toEqual({ projectId: 'PROJ-A', scenarioId: 'P-PPA', revision: 1, workspace: 'model' });
    await waitFor(() => expect(useStudio.getState().evaluation.status).toBe('fixture'));
  }, 30000);
});
