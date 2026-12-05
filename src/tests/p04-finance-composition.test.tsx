import { beforeEach, afterEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { routes } from '@/app/router';
import { resetDemo } from '@/stores/reset';
import { mockAdapter } from '@/services';
function TestRoutes() {
  return useRoutes(routes);
}
beforeEach(() => {
  resetDemo();
  mockAdapter.setLatency(0);
});
afterEach(() => mockAdapter.setLatency(0));
describe('P02/P04 shared Finance route after main merge', () => {
  it('keeps the teammate simulator as default and retains both areas when switching', async () => {
    render(
      <MemoryRouter initialEntries={['/app/projects/PROJ-A/finance']}>
        <TestRoutes />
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
    fireEvent.change(capacity, { target: { value: '150' } });
    await waitFor(
      () =>
        expect(screen.getAllByText('RM450,000.00').length).toBeGreaterThan(0),
      { timeout: 10000 },
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Financing execution' }));
    await screen.findByRole('tab', { name: /Application/ }, { timeout: 10000 });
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
  }, 30000);
});
