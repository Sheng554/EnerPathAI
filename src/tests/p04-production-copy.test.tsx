import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { routes } from '@/app/router';
import { resetDemo } from '@/stores/reset';
import { mockAdapter } from '@/services';
import { makeReport } from '@/services/p04/reports';
import { reportHtml } from '@/features/p04/exportDocument';

function TestRoutes() { return useRoutes(routes); }
beforeEach(() => { resetDemo(); mockAdapter.setLatency(0); });

describe('P04 business-facing copy and internal traceability', () => {
  it.each([
    ['/app/projects/PROJ-A/finance?workspace=workflow', 'Finance Hub'],
    ['/app/projects/PROJ-A/adoption', 'Adoption Workspace'],
    ['/app/projects/PROJ-C/monitor', 'Energy Monitor'],
    ['/app/projects/PROJ-C/monitor/review/DIAG-OBS-MISSING', 'Diagnosis & revision review'],
    ['/app/projects/PROJ-A/reports', 'Report Centre'],
    ['/shared/DEMO-SHARE-PROVIDER-A', 'Shared proposal'],
  ])('keeps implementation metadata out of %s', async (path, title) => {
    render(<MemoryRouter initialEntries={[path]}><TestRoutes /></MemoryRouter>);
    await screen.findByRole('heading', { name: title, level: 1 }, { timeout: 15000 });
    const main = within(screen.getByRole('main'));
    expect(main.getAllByText('Demo mode')).toHaveLength(1);
    for (const node of main.queryAllByText(/SNAP-[AC]-001|PROJ-[ABC]|ENERPATH-FIXTURE|canonical|synthetic|mock adapter|P02|P03/i)) {
      expect(node).not.toBeVisible();
    }
    expect(main.queryByText('Source & assumptions')).toBeNull();
  });

  it('preserves original identifiers and limitations in the exported report DTO', () => {
    const report = makeReport('PROJ-A', 'SNAP-A-001', 'FINANCE', 'BUSINESS');
    expect(report.projectId).toBe('PROJ-A');
    expect(report.sourceId).toBe('SNAP-A-001');
    expect(report.calculationVersion).toBeTruthy();
    expect(report.assumptionSet).toBeTruthy();
    expect(report.limitations.some((line) => /Synthetic/.test(line))).toBe(true);
    expect(reportHtml(report)).toContain('SNAP-A-001');
    expect(report.fields['Monthly debt (MYR)']).toBeCloseTo(5091.14, 2);
  });
});
