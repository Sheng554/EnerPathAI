import { afterEach, describe, expect, it } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, Outlet } from 'react-router-dom';
import FinanceHubPage from '@/features/finance/FinanceHubPage';
import { services, mockAdapter } from '@/services';
import { resetDemo } from '@/stores/reset';
afterEach(() => act(() => resetDemo()));
describe('Finance Hub simulator interaction', () => {
  it('keeps numeric controls mounted and focused while results recalculate', async () => {
    mockAdapter.setLatency(0);
    const project = (await services.listProjects({role:'BUSINESS'})).find(project => project.id === 'PROJ-A')!;
    const view = render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><Routes><Route element={<Outlet context={project} />}><Route index element={<FinanceHubPage />} /></Route></Routes></MemoryRouter>);
    const capacity = await screen.findByLabelText('PV capacity (kWp DC)');
    mockAdapter.setLatency(20);
    const user = userEvent.setup();
    await user.clear(capacity);
    await user.type(capacity, '150');
    expect(screen.getByLabelText('PV capacity (kWp DC)')).toBe(capacity);
    expect(capacity).toHaveFocus();
    expect(capacity).toHaveValue(150);
    await waitFor(() => expect(screen.getAllByText('RM450,000.00').length).toBeGreaterThan(0));
    view.unmount();
    mockAdapter.setLatency(0);
  });
});
