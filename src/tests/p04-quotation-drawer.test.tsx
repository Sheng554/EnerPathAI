import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { routes } from '@/app/router';
import { resetDemo } from '@/stores/reset';
import { mockAdapter } from '@/services';
import { getP04Context } from '@/services/p04/canonical';
import { useWorkflow } from '@/features/p04/workflow';
function TestRoutes() { return useRoutes(routes); }
beforeEach(() => { resetDemo(); mockAdapter.setLatency(0); });
const open = () => render(<MemoryRouter initialEntries={['/app/projects/PROJ-A/finance?workspace=workflow&tab=quotations']}><TestRoutes /></MemoryRouter>);

describe('Supplier drawer evaluation and FR-074 safeguards', () => {
  it('evaluates Quote B through the shared financial interface and requires assumptions before a separate draft', async () => {
    const original = getP04Context('PROJ-A', 'BUSINESS').snapshots[0];
    const originalContent = JSON.stringify(original);
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Details for Installer B' }, { timeout: 15000 }));
    expect(screen.queryByRole('heading', { name: 'Quote-based scenario draft' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Evaluate quotation' }));
    const table = screen.getByRole('table', { name: 'Quotation financial comparison' });
    const create = screen.getByRole('button', { name: 'Create scenario draft' });
    expect(create).toBeDisabled();
    await waitFor(() => expect(within(table).getByRole('row', { name: /Annual net benefit/ })).toHaveTextContent('41,772.41'));
    expect(within(table).getByRole('row', { name: /Upfront equity/ })).toHaveTextContent('110,000.00');
    expect(within(table).getByRole('row', { name: /Required financing/ })).toHaveTextContent('440,000.00');
    expect(within(table).getByRole('row', { name: /Annual maintenance/ })).toHaveTextContent('5,500.00');
    expect(create).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: 'I confirm the 1% annual O&M assumption for this draft.' }));
    expect(create).toBeEnabled();
    fireEvent.click(create);
    const dialog = screen.getByRole('dialog', { name: 'Create scenario draft' });
    fireEvent.change(within(dialog).getByRole('textbox'), { target: { value: 'Maintenance assumption confirmed for review' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm action' }));
    expect(useWorkflow.getState().overlays['PROJ-A:SNAP-A-001'].quoteDraft).toBe('P-QUOTE-B');
    expect(screen.getByText('Draft created. The original plan remains unchanged.')).toBeVisible();
    expect(getP04Context('PROJ-A', 'BUSINESS').snapshots[0]).toBe(original);
    expect(JSON.stringify(original)).toBe(originalContent);
  }, 20000);
  it('shows known Quote C costs without inventing equity, financing or savings', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Details for Installer C' }, { timeout: 15000 }));
    fireEvent.click(screen.getByRole('button', { name: 'Evaluate quotation' }));
    const table = screen.getByRole('table', { name: 'Quotation financial comparison' });
    await waitFor(() => expect(within(table).getByRole('row', { name: /^CAPEX/ })).toHaveTextContent('600,000.00'));
    for (const name of ['Upfront equity', 'Required financing', 'Annual net benefit']) {
      expect(within(table).getByRole('row', { name: new RegExp(name) })).toHaveTextContent('Requires evaluation');
    }
    expect(within(table).getByRole('row', { name: /Annual maintenance/ })).toHaveTextContent('6,300.00');
    expect(screen.queryByRole('button', { name: 'Create scenario draft' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Review in Energy Studio' })).toHaveAttribute('href', '/app/projects/PROJ-A/studio');
    expect(useWorkflow.getState().overlays['PROJ-A:SNAP-A-001']?.quoteDraft).toBeFalsy();
  }, 20000);
});
