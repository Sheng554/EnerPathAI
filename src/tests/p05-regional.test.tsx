import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { routes } from '@/app/router';
import { resetDemo } from '@/stores/reset';
import { useSession } from '@/stores/session';
import { usePrivacy, regionalCohort } from '@/stores/privacy';
import { useShares } from '@/services/p04/shares';
import { getFixture } from '@/fixtures/loader';
import { aggregate, DEFAULT_CONTROLS, regionalExportCsv, simulateIntervention } from '@/domain/regional';

const fx = getFixture() as unknown as {
  regionalAggregates: Record<string, unknown>[];
  interventionCases: Record<string, unknown>[];
  regionalConsentRevocation: { aggregateAfter: Record<string, unknown> };
};
const cohort = regionalCohort();
const ALL = { zoneId: 'ALL', segment: 'ALL' };

function TestRoutes() {
  return useRoutes(routes);
}
const open = (path: string) => render(<MemoryRouter initialEntries={[path]}><TestRoutes /></MemoryRouter>);

beforeEach(() => resetDemo());

describe('P05 regional domain (TC-19/TC-20)', () => {
  it('matches canonical aggregates per zone', () => {
    for (const exp of fx.regionalAggregates.filter((a) => a.zoneId !== 'SMALL_TEST')) {
      const a = aggregate(cohort, { zoneId: exp.zoneId as string, segment: 'ALL' });
      expect(a.groupCount).toBe(exp.groupCount);
      expect(a.feasible).toBe(exp.feasible);
      expect(a.implemented).toBe(exp.implemented);
      expect(a.potentialCapacityKwp).toBe(exp.potentialCapacityKwp);
      expect(a.barrierCounts).toEqual(exp.barrierCounts);
    }
  });

  it('suppresses groups under 5 (FR-102)', () => {
    const a = aggregate(cohort, { zoneId: 'ALL', segment: 'SMALL_TEST' });
    expect(a.suppressed).toBe(true);
    expect(a.groupCount).toBeNull();
    expect(Object.values(a.barrierCounts).every((v) => v === null)).toBe(true);
  });

  it('revocation recomputes the aggregate (FR-098)', () => {
    const a = aggregate(cohort, ALL, ['REG-01']);
    const exp = fx.regionalConsentRevocation.aggregateAfter;
    expect(a.groupCount).toBe(exp.groupCount);
    expect(a.feasible).toBe(exp.feasible);
    expect(a.potentialCapacityKwp).toBe(exp.potentialCapacityKwp);
  });

  it('reproduces canonical intervention cases with unique beneficiaries (FR-104)', () => {
    for (const c of fx.interventionCases) {
      const r = simulateIntervention(cohort, { ...DEFAULT_CONTROLS, fundRm: c.fundRm as number, landlordMediation: c.landlordMediation as boolean, policyAdvisory: c.policyAdvisory as boolean });
      expect(r.uniqueBusinessesTouched).toBe(c.uniqueBusinessesTouched);
      expect(r.newlyDecisionReady).toBe(c.newlyFeasible);
      expect(r.additionalReadyCapacityKwp).toBe(c.additionalFeasibleCapacityKwp);
      expect(r.readyTotal).toBe(c.newFeasibleTotal);
      expect(r.remainingBarrierCounts).toEqual(c.remainingBarrierCounts);
    }
  });

  it('never double counts overlapping barriers', () => {
    const r = simulateIntervention(cohort, { ...DEFAULT_CONTROLS, fundRm: 1e6, landlordMediation: true, policyAdvisory: true, technicalInspections: 99 });
    const blocked = cohort.filter((m) => m.barriers.length > 0).length;
    expect(r.uniqueBusinessesTouched).toBe(blocked);
    expect(r.newlyDecisionReady).toBe(blocked);
  });

  it('export omits suppressed cells and private fields (FR-107)', () => {
    const csv = regionalExportCsv([aggregate(cohort, ALL), aggregate(cohort, { zoneId: 'ALL', segment: 'SMALL_TEST' })]);
    expect(csv.split('\n')).toHaveLength(2);
    expect(csv).not.toMatch(/SMALL_TEST|REG-|companyName|bill|account/i);
  });
});

describe('P05 screens', () => {
  it('regional overview shows synthetic label and suppresses small groups', async () => {
    useSession.setState({ role: 'REGIONAL' });
    open('/regional');
    await screen.findByRole('heading', { name: 'Regional overview' }, { timeout: 10000 });
    expect(screen.getAllByText(/Synthetic aggregate data/).length).toBeGreaterThan(0);
    fireEvent.change(screen.getByLabelText('Industry group'), { target: { value: 'SMALL_TEST' } });
    expect(screen.getByText(/fewer than 5 contributing organisations/)).toBeInTheDocument();
    expect(screen.queryByText(/REG-0/)).toBeNull();
  });

  it('intervention lab distinguishes readiness from adoption', async () => {
    useSession.setState({ role: 'REGIONAL' });
    open('/regional/interventions');
    await screen.findByRole('heading', { name: 'Intervention lab' }, { timeout: 10000 });
    fireEvent.click(screen.getByLabelText(/Landlord mediation/));
    const outcome = screen.getByRole('region', { name: 'Intervention outcome' });
    expect(within(outcome).getByText('Unique businesses touched')).toBeInTheDocument();
    expect(screen.getByText(/does not mean any contract is signed/)).toBeInTheDocument();
  });

  it('development portfolio compares low/base/high', async () => {
    useSession.setState({ role: 'DEVELOPER' });
    open('/regional/development');
    await screen.findByRole('heading', { name: 'Development portfolio' }, { timeout: 10000 });
    fireEvent.click(screen.getByRole('radio', { name: 'High' }));
    expect(screen.getByRole('radio', { name: 'High' })).toHaveAttribute('aria-checked', 'true');
  });

  it('privacy: private by default, opt in via preview, revoke and audit', async () => {
    useSession.setState({ role: 'BUSINESS' });
    open('/app/privacy');
    await screen.findByRole('heading', { name: 'Privacy & consent' }, { timeout: 10000 });
    expect(usePrivacy.getState().shareRegional).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Preview & opt in' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /I consent/ }));
    expect(usePrivacy.getState().shareRegional).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Revoke regional sharing' }));
    expect(usePrivacy.getState().shareRegional).toBe(false);
    const actions = usePrivacy.getState().audit.map((a) => a.action);
    expect(actions).toEqual(expect.arrayContaining(['CONSENT_GRANTED', 'CONSENT_REVOKED']));
    fireEvent.click(screen.getAllByRole('button', { name: 'Revoke' })[0]);
    expect(useShares.getState().revoked).toContain('DEMO-SHARE-LAND-A');
  });
});
