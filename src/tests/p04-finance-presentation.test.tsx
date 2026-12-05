import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { routes } from '@/app/router';
import { resetDemo } from '@/stores/reset';
import { mockAdapter } from '@/services';

function TestRoutes() { return useRoutes(routes); }
beforeEach(() => { resetDemo(); mockAdapter.setLatency(0); });

describe('P04 finance presentation', () => {
  it('keeps incomplete maintenance out of the cost chart and opens the existing drawer from rows and actions', async () => {
    render(<MemoryRouter initialEntries={['/app/projects/PROJ-A/finance?workspace=workflow&tab=quotations']}><TestRoutes /></MemoryRouter>);
    const figure = await screen.findByRole('figure', { name: '10-year nominal CAPEX + O&M comparison' }, { timeout: 15000 });
    expect(figure.querySelector('[data-quote-cost="QUOTE-A"]')).toBeInTheDocument();
    expect(figure.querySelector('[data-quote-cost="QUOTE-C"]')).toBeInTheDocument();
    expect(figure.querySelector('[data-quote-cost="QUOTE-B"]')).toBeNull();
    expect(within(figure).getByText(/660,000\.00/)).toBeVisible();
    expect(within(figure).getByText(/661,500\.00/)).toBeVisible();
    expect(within(figure).getByText('Not comparable · missing O&M')).toBeVisible();
    const row = screen.getByRole('row', { name: /Installer B/ });
    expect(within(row).getByText('Missing')).toBeVisible();
    expect(row).not.toHaveTextContent('(fictional)');
    fireEvent.click(row);
    const drawer = screen.getByRole('dialog', { name: 'Installer B' });
    for (const name of ['Cost summary', 'Maintenance and warranty', 'Equipment and technical specifications', 'Commercial terms']) {
      expect(within(drawer).getByRole('heading', { name })).toBeVisible();
    }
    expect(within(drawer).getByText('Not comparable · missing O&M')).toBeVisible();
    fireEvent.click(within(drawer).getByRole('button', { name: 'Close details' }));
    fireEvent.click(screen.getByRole('button', { name: 'Details for Installer C' }));
    expect(within(screen.getByRole('dialog', { name: 'Installer C' })).getByText(/from year 6/)).toBeVisible();
  }, 20000);

  it('shows evidence readiness and icon actions while keeping source details collapsed', async () => {
    render(<MemoryRouter initialEntries={['/app/projects/PROJ-A/finance?workspace=workflow&tab=overview']}><TestRoutes /></MemoryRouter>);
    expect(await screen.findByRole('img', { name: '3 of 7 supporting documents received' }, { timeout: 15000 })).toBeVisible();
    expect(screen.getByRole('img', { name: /Requested funding:/ })).toBeVisible();
    expect(screen.getByRole('img', { name: /Monthly cost/ })).toBeVisible();
    expect(screen.queryByRole('radiogroup', { name: 'Funding visual' })).toBeNull();
    expect(screen.queryByText(/Execution records use the displayed saved version/)).toBeNull();
    expect(screen.queryByText('Source & assumptions')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Complete application evidence' }));
    const checkpoints = screen.getByRole('list', { name: 'Application status checkpoints' });
    expect(within(checkpoints).getByText('Evidence').closest('li')).toHaveAttribute('aria-current', 'step');
    expect(screen.getByRole('heading', { name: 'Application documents' })).toBeVisible();
    expect(screen.getByRole('progressbar', { name: 'Document preparation' })).toHaveAttribute('value', '3');
    fireEvent.click(screen.getByRole('button', { name: 'Continue checklist' }));
    expect(screen.getAllByRole('button', { name: 'Add supporting document' })[0]).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Details for Company profile' }));
    expect(screen.getByRole('dialog', { name: 'Company profile' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Close details' }));
    expect(screen.getAllByRole('button', { name: 'Remove document' })).toHaveLength(3);
    expect(screen.getAllByRole('button', { name: 'Add supporting document' })).toHaveLength(4);
  }, 20000);
});
