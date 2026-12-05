import { afterEach, beforeEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { routes } from '@/app/router';
import { resetDemo } from '@/stores/reset';
import { rfqFields, useJourneys } from '@/services/p04/journeys';
import { matchSuppliers } from '@/services/p04/suppliers';
import { mockPreferredScenario } from '@/services/p04/mockInputs';

function App() {
  return useRoutes(routes);
}

beforeEach(resetDemo);
afterEach(cleanup);

it('uses local public references for the 200 kWp shortlist and keeps the Sedenak award separate', () => {
  const kulai = matchSuppliers({ capacity: 200, future: false, route: 'purchase' });
  expect(kulai.find(({ supplier }) => supplier.id === 'solana-tec')?.closest).toBe(214.63);
  const sedenak = matchSuppliers({ capacity: 300, future: true, route: 'purchase' });
  expect(sedenak[0].supplier.id).toBe('pekat-solar');
  expect(sedenak[0].sedenakEvidence).toBe(true);
  expect(matchSuppliers({ capacity: 200, future: false, route: 'ppa' }).some(({ supplier }) => supplier.id === 'solana-tec')).toBe(false);
});

it('creates independent version-bound requests and rejects a malformed batch without partial writes', () => {
  mockPreferredScenario();
  const service = useJourneys.getState();
  expect(() => service.createRfqs('PROJ-A', 'SNAP-A-001', ['solana-tec', 'unknown'], '2027-01-01', 'O&M', 'Demo')).toThrow();
  expect(useJourneys.getState().rfqs).toHaveLength(0);
  const rfqs = service.createRfqs('PROJ-A', 'SNAP-A-001', ['solana-tec', 'pekat-solar', 'pekat-solar'], '2027-01-01', 'O&M', 'Demo');
  expect(rfqs.map((request) => request.providerId)).toEqual(['solana-tec', 'pekat-solar']);
  expect(new Set(rfqs.map((request) => request.shareId)).size).toBe(2);
  expect(JSON.stringify(rfqFields(rfqs[0]))).not.toContain(rfqs[1].recipient);
  expect(rfqs[0]).toMatchObject({ scenarioVersion: 'SNAP-A-001', capacityKwp: 200 });
});

it('carries a Finance Hub shortlist to the Adoption RFQ and preserves the saved version', async () => {
  mockPreferredScenario();
  render(<MemoryRouter initialEntries={['/app/projects/PROJ-A/finance?workspace=workflow&tab=quotations']}><App /></MemoryRouter>);
  await screen.findByRole('heading', { name: 'Solar suppliers' }, { timeout: 12000 });
  const suggested = screen.getByText('Suggested for this plan');
  expect(suggested.closest('.border-accent-strong')).toBeVisible();
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search solar suppliers' }), { target: { value: 'Solana' } });
  expect(screen.queryByText('Suggested for this plan')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Shortlist Solana Tec Sdn Bhd' }));
  fireEvent.click(screen.getByRole('link', { name: 'Continue to Adoption' }));
  const dialog = await screen.findByRole('dialog', {}, { timeout: 12000 });
  expect(within(dialog).getByRole('checkbox', { name: 'Solana Tec Sdn Bhd' })).toBeChecked();
  expect(within(dialog).getByText(/200 kWp DC/)).toBeVisible();
}, 20000);
