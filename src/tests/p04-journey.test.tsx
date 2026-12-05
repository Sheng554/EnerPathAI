import { mockPreferredScenario } from '@/services/p04/mockInputs';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { routes } from '@/app/router';
import { resetDemo } from '@/stores/reset';
import { useWorkflow } from '@/features/p04/workflow';

beforeEach(() => { resetDemo(); mockPreferredScenario(); });
function TestRoutes() {
  return useRoutes(routes);
}
const confirm = (button: HTMLElement) => {
  fireEvent.click(button);
  const dialog = screen.getByRole('dialog');
  fireEvent.change(within(dialog).getByRole('textbox'), {
    target: { value: 'DEMO synthetic evidence' },
  });
  fireEvent.click(
    within(dialog).getByRole('button', { name: 'Confirm action' }),
  );
};
describe('P04 integrated journeys', () => {
  it('moves missing evidence through simulated decline and retains baseline', async () => {
    render(
      <MemoryRouter
        initialEntries={['/app/projects/PROJ-A/finance?tab=overview']}
      >
        <TestRoutes />
      </MemoryRouter>,
    );
    await screen.findByRole(
      'heading',
      { name: 'Finance Hub' },
      { timeout: 10000 },
    );
    fireEvent.click(
      await screen.findByRole(
        'tab',
        { name: /Application/ },
        { timeout: 10000 },
      ),
    );
    for (let i = 0; i < 4; i++)
      confirm(screen.getAllByRole('button', { name: 'Add supporting document' })[0]);
    for (const next of [
      'ready for submission',
      'submitted (simulated)',
      'under review (simulated)',
      'declined (simulated)',
    ])
      confirm(screen.getByRole('button', { name: next }));
    expect(
      await screen.findByRole('heading', {
        name: 'Financing declined — review another route',
      }),
    ).toBeInTheDocument();
    expect(useWorkflow.getState().overlays['PROJ-A:SNAP-A-001'].loan).toBe(
      'DECLINED_DEMO',
    );
  }, 15000);
  it('opens milestone details while retaining entered RFQ state', async () => {
    render(
      <MemoryRouter initialEntries={['/app/projects/PROJ-A/adoption']}>
        <TestRoutes />
      </MemoryRouter>,
    );
    await screen.findByRole('heading', { name: 'Adoption Workspace' });
    fireEvent.click(
      screen.getByRole('button', { name: /Technical assessment and RFQ/ }),
    );
    const input = screen.getByRole('textbox', {
      name: 'Warranty / service requirement',
    });
    fireEvent.change(input, { target: { value: 'DEMO service requirement' } });
    fireEvent.click(screen.getByRole('button', { name: 'Close details' }));
    fireEvent.click(
      screen.getByRole('button', { name: /Technical assessment and RFQ/ }),
    );
    expect(
      screen.getByRole('textbox', { name: 'Warranty / service requirement' }),
    ).toHaveValue('DEMO service requirement');
  }, 15000);
  it('opens the matching anomaly context and keeps missing data explicit', async () => {
    render(
      <MemoryRouter initialEntries={['/app/projects/PROJ-C/monitor']}>
        <TestRoutes />
      </MemoryRouter>,
    );
    await screen.findByRole('heading', { name: 'Energy Monitor' });
    const link = screen
      .getAllByRole('link', { name: 'Review event' })
      .find((el) => el.getAttribute('href')?.endsWith('DIAG-OBS-MISSING'))!;
    fireEvent.click(link);
    await screen.findByRole('heading', { name: 'Diagnosis & revision review' });
    expect(
      screen.getByText('Request complete readings', { selector: 'strong' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Review & decision' }));
    await waitFor(() => expect(screen.getByRole('link', { name: 'Review / correct readings' })).toHaveAttribute('href', '/app/projects/PROJ-C/monitor?tab=records&period=OBS-MISSING'));
  }, 15000);
});
