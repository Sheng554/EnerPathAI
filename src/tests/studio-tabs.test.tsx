import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { resetDemo } from '@/stores/reset';
import { readScenarioDraft } from '@/stores/p02Drafts';
import { getFixture } from '@/fixtures/loader';
import { toSceneModel, type SceneModel } from '@/features/gis/buildingModel';
import { applyTenure, useStudio, type StudioPathway } from '@/features/studio/studioStore';
import { BlockersTab, PolicyTab, isPropertyBlocker, milestoneState } from '@/features/studio/StudioTabs';
import { services } from '@/services';
import type { Blocker } from '@/contracts/domain';

function modelA(panels = 400): SceneModel {
  return toSceneModel({ siteId: 'SITE-A', kind: 'EXISTING', anchor: [0, 0], geometry: getFixture().geometry, proposedPanelCount: panels, moduleW: 500, obstacleLabel: 'x' } as never);
}
const LOAN: StudioPathway = { id: 'P-LOAN', kind: 'ROOFTOP_OWNED', label: 'loan', canonicalPanels: 400 };
const GET: StudioPathway = { id: 'P-GET', kind: 'PROCUREMENT', label: 'GET', canonicalPanels: 0 };

async function loanStudio() {
  useStudio.getState().init('PROJ-A', modelA(), 500);
  useStudio.getState().selectPathway(LOAN);
  await useStudio.getState().evaluate();
}

describe('P03 ownership what-if (FR-059, FR-045)', () => {
  beforeEach(() => resetDemo());

  it('applyTenure copies the input and never verifies property rights', async () => {
    const base = (await services.getScenarioDraft('PROJ-A', 'P-LOAN'))!;
    const rented = applyTenure(base, 'RENTED_NO_CONSENT');
    expect(rented.policyInput).toMatchObject({ ownership: 'RENTED', consent: 'PENDING', propertyRightsVerified: false });
    expect(base.policyInput.ownership).toBe('OWNED');
    expect(applyTenure(base, 'RENTED_SIMULATED_CONSENT').policyInput).toMatchObject({ consent: 'GRANTED', propertyRightsVerified: false });
    expect(applyTenure(base, 'RECORDED')).toBe(base);
  });

  it('rented with no consent makes the installation conditional with a property blocker, without saving a draft', async () => {
    await loanStudio();
    expect(useStudio.getState().recorded).toEqual({ ownership: 'OWNED', consent: 'GRANTED' });
    const layout = useStudio.getState().layout;
    const rev = useStudio.getState().revision;
    useStudio.getState().setTenure('RENTED_NO_CONSENT');
    expect(useStudio.getState().revision).toBe(rev + 1);
    await waitFor(() => expect(useStudio.getState().evaluation.status).toBe('computed'));
    const ev = useStudio.getState().evaluation;
    expect(ev.tenure).toBe('RENTED_NO_CONSENT');
    expect(ev.result!.readyToCommit).toBe(false);
    expect(ev.result!.ruleChecks.find((r) => r.ruleId === 'PROPERTY')?.status).toBe('CONDITIONAL');
    expect(ev.result!.blockers.some(isPropertyBlocker)).toBe(true);
    // Layout is still explorable and the shared draft / actual record are untouched.
    expect(useStudio.getState().layout).toEqual(layout);
    expect(readScenarioDraft('PROJ-A', 'P-LOAN')).toBeFalsy();
  });

  it('simulated consent still leaves real consent unverified; switching back re-evaluates the recorded case', async () => {
    await loanStudio();
    useStudio.getState().setTenure('RENTED_SIMULATED_CONSENT');
    await waitFor(() => expect(useStudio.getState().evaluation.tenure).toBe('RENTED_SIMULATED_CONSENT'));
    expect(useStudio.getState().evaluation.result!.readyToCommit).toBe(false);
    useStudio.getState().setTenure('RECORDED');
    await waitFor(() => expect(useStudio.getState().evaluation.status).toBe('fixture'));
    expect(useStudio.getState().evaluation.revision).toBe(useStudio.getState().revision);
  });

  it('keeps the what-if across pathway switches and clears it on reset draft', async () => {
    await loanStudio();
    useStudio.getState().setTenure('RENTED_NO_CONSENT');
    useStudio.getState().selectPathway(GET);
    expect(useStudio.getState().tenure).toBe('RENTED_NO_CONSENT');
    useStudio.getState().resetDraft();
    expect(useStudio.getState().tenure).toBe('RECORDED');
  });
});

describe('P03 Studio tabs (FR-058)', () => {
  beforeEach(() => resetDemo());

  it('policy and blockers tabs read the current revision and do not change it', async () => {
    await loanStudio();
    useStudio.getState().setTenure('RENTED_NO_CONSENT');
    await waitFor(() => expect(useStudio.getState().evaluation.status).toBe('computed'));
    const { revision, layout } = useStudio.getState();
    const { unmount } = render(<MemoryRouter><PolicyTab projectId="PROJ-A" /></MemoryRouter>);
    expect(screen.getAllByText(/Conditional/).length).toBeGreaterThan(0);
    expect(screen.getByText(/not official approval/)).toBeTruthy();
    unmount();
    render(<MemoryRouter><BlockersTab pathways={[LOAN, GET]} /></MemoryRouter>);
    expect(useStudio.getState().revision).toBe(revision);
    expect(useStudio.getState().layout).toEqual(layout);
    fireEvent.click(screen.getAllByRole('button', { name: 'Simulate if resolved' })[0]);
    expect(useStudio.getState().tenure).toBe('RENTED_SIMULATED_CONSENT');
  });

  it('shows recalculating instead of a stale result', async () => {
    await loanStudio();
    useStudio.setState((s) => ({ revision: s.revision + 1 }));
    render(<MemoryRouter><PolicyTab projectId="PROJ-A" /></MemoryRouter>);
    expect(screen.getByText(/Recalculating revision/)).toBeTruthy();
  });

  it('roadmap milestones are blocked only by a matching open blocking blocker', () => {
    const b: Blocker = { id: 'BL-P02-PROPERTY-X', category: 'Property rights and consent', severity: 'BLOCKING', status: 'OPEN', ownerRole: 'LANDLORD', requiredEvidence: [], nextActions: ['Request consent'], affectedScenarioIds: [] };
    expect(milestoneState({ title: 'Property confirmation', status: 'PENDING' }, [b]).state).toBe('BLOCKED');
    expect(milestoneState({ title: 'Financing arrangement', status: 'PENDING' }, [b]).state).toBe('PENDING');
    expect(milestoneState({ title: 'Assessment', status: 'COMPLETED_DEMO' }, [b]).state).toBe('DONE');
    expect(milestoneState({ title: 'Property confirmation', status: 'PENDING' }, [{ ...b, severity: 'REVIEW' }]).state).toBe('PENDING');
  });
});
