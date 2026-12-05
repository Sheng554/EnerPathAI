/**
 * P01 component / integration acceptance tests (TC-01–03, TC-21–25 UI side).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Sidebar } from '@/components/layout/Sidebar';
import { TopBar } from '@/components/layout/TopBar';
import { RoleGuard } from '@/components/layout/RoleGuard';
import { navForRole } from '@/app/navigation';
import { useSession } from '@/stores/session';
import { DEFAULT_LAYERS, GIS_PERSIST_VERSION, useGis } from '@/stores/gis';
import { SitePanel } from '@/features/gis/SitePanel';
import { JOHOR_DISTRICTS, JOHOR_INDUSTRIAL_PARKS, JOHOR_STATE, resolveProjectBoundary } from '@/features/gis/johorData';
import { accountForProject } from '@/features/accounts/accounts';
import { useProjects } from '@/stores/projects';
import { useAssessment } from '@/stores/assessment';
import { useDocuments } from '@/stores/documents';
import { resetDemo, currentResetGeneration } from '@/stores/reset';
import { recentEvents } from '@/stores/events';
import { validateStep } from '@/domain/assessment/validation';
import { validateUpload } from '@/domain/documents/upload';
import { DocumentsStep } from '@/features/assessment/DocumentsStep';
import { seedAnswers } from '@/features/assessment/seed';
import { isEdited } from '@/features/assessment/EvidenceReviewPage';
import { panelCentres, roofRectAreaM2, toSceneModel } from '@/features/gis/buildingModel';
import { MockServiceAdapter } from '@/services/mock/MockServiceAdapter';
import { getFixture } from '@/fixtures/loader';
import { translate } from '@/i18n';

const svc = new MockServiceAdapter({ latencyMs: 0 });

function resetStores() {
  act(() => {
    resetDemo();
    useSession.setState({ role: 'BUSINESS', lang: 'en' });
  });
}

beforeEach(resetStores);

describe('role-aware navigation (FR-001, NFR-021)', () => {
  it('switching role updates the menu', () => {
    render(
      <MemoryRouter>
        <Sidebar />
      </MemoryRouter>,
    );
    const nav = screen.getByRole('navigation', { name: 'Main' });
    fireEvent.click(within(nav).getByRole('button', { name: 'Energy Planning' }));
    expect(within(nav).getByText('Assessment')).toBeInTheDocument();
    expect(within(nav).queryByText('Regional Overview')).not.toBeInTheDocument();
    act(() => useSession.getState().setRole('REGIONAL'));
    expect(within(nav).getByText('Regional Overview')).toBeInTheDocument();
    expect(within(nav).queryByText('Assessment')).not.toBeInTheDocument();
  });

  it('direct route to an unauthorised page shows the guard, not the page', () => {
    act(() => useSession.getState().setRole('REGIONAL'));
    render(
      <MemoryRouter initialEntries={['/app/projects/PROJ-A/assessment']}>
        <Routes>
          <Route
            path="*"
            element={
              <RoleGuard>
                <div>secret assessment</div>
              </RoleGuard>
            }
          />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.queryByText('secret assessment')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /go to my workspace/i })).toHaveAttribute('href', '/regional');
  });

  it('project links without an active project go to the picker', () => {
    render(
      <MemoryRouter>
        <Sidebar />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Energy Planning' }));
    expect(screen.getByRole('link', { name: /Assessment/ })).toHaveAttribute('href', '/app/pick/assessment');
    act(() => useProjects.getState().setActive('PROJ-A'));
    expect(screen.getByRole('link', { name: /Assessment/ })).toHaveAttribute('href', '/app/projects/PROJ-A/assessment');
  });
});

describe('grouped sidebar', () => {
  it('omits Overview and Projects, makes Explore Johor first, and auto-expands active group', () => {
    const bizNav = navForRole('BUSINESS');
    expect(bizNav[0].key).toBe('explore');
    expect(bizNav.some((n) => n.key === 'overview' || n.key === 'projects')).toBe(false);

    render(
      <MemoryRouter initialEntries={['/app/projects/PROJ-A/assessment']}>
        <Sidebar />
      </MemoryRouter>,
    );
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(nav).queryByText('Overview')).not.toBeInTheDocument();
    expect(within(nav).queryByText('Projects')).not.toBeInTheDocument();
    expect(within(nav).getByText('Explore Johor')).toBeInTheDocument();
    expect(within(nav).getByRole('button', { name: 'Energy Planning' })).toHaveAttribute('aria-expanded', 'true');
    expect(within(nav).getByRole('button', { name: 'Policy & Finance' })).toHaveAttribute('aria-expanded', 'false');
    expect(within(nav).getByRole('button', { name: 'Energy Operations' })).toHaveAttribute('aria-expanded', 'false');
    const current = nav.querySelectorAll('[aria-current="page"]');
    expect(current).toHaveLength(1);
    expect(current[0]).toHaveTextContent('Assessment');
    expect(within(nav).getByText('Privacy')).toBeInTheDocument();
    expect(nav.textContent).not.toMatch(/P0[1-5]/);
  });

  it('groups toggle open, /app redirects to /app/explore, and rail collapses to icons', () => {
    const onToggle = vi.fn();
    const { rerender } = render(
      <MemoryRouter initialEntries={['/app']}>
        <Routes>
          <Route path="/app" element={<Navigate to="/app/explore" replace />} />
          <Route path="/app/explore" element={<Sidebar onToggleCollapsed={onToggle} />} />
        </Routes>
      </MemoryRouter>,
    );
    const finance = screen.getByRole('button', { name: 'Policy & Finance' });
    expect(screen.queryByText('Finance Hub')).not.toBeInTheDocument();
    fireEvent.click(finance);
    expect(finance).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Finance Hub')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
    expect(onToggle).toHaveBeenCalledTimes(1);
    rerender(
      <MemoryRouter initialEntries={['/app/explore']}>
        <Sidebar collapsed onToggleCollapsed={onToggle} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('button', { name: 'Expand sidebar' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Explore Johor' })).toHaveAttribute('aria-current', 'page');
  });
});

describe('GIS state (FR-004/005/009)', () => {
  it('toggling a layer keeps the selection', () => {
    act(() => useGis.getState().select('FEAT-BUILDING-A'));
    act(() => useGis.getState().toggleLayer('existing-buildings'));
    expect(useGis.getState().layers['existing-buildings']).toBe(false);
    expect(useGis.getState().selectedFeatureId).toBe('FEAT-BUILDING-A');
  });

  it('map defaults and building geometry come from the canonical fixture', async () => {
    const d = await svc.getMapDefaults();
    expect(d).toMatchObject({ center: [103.53, 1.65], zoom: 11, siteAZoom: 16, siteBZoom: 15 });
    const g = await svc.getSiteGeometry('SITE-A');
    const m = toSceneModel(g);
    expect([m.width, m.depth, m.height]).toEqual([64, 50, 10]);
    expect(m.panelCount).toBe(400); // 200 kWp ÷ 500 W
    expect(roofRectAreaM2(m)).toBe(1800);
  });

  it('panel placement follows the canonical formula', async () => {
    const m = toSceneModel(await svc.getSiteGeometry('SITE-A'));
    const c = panelCentres(m);
    expect(c[0]).toEqual([2 + 0.5 * 1.2, 10.15, 2 + 0.5 * 2.5]);
    // i = 51 → column 1, row 1
    expect(c[51][0]).toBeCloseTo(2 + 1.5 * 1.2);
    expect(c[51][2]).toBeCloseTo(2 + 1.5 * 2.5);
    expect(c.every(([x, , z]) => x <= 62 && z <= 32)).toBe(true);
  });

  it('future building geometry uses GEOM-B', async () => {
    const m = toSceneModel(await svc.getSiteGeometry('SITE-B'));
    expect([m.width, m.depth, m.height, m.panelCount]).toEqual([80, 60, 12, 600]);
    expect(m.neighbour).toMatchObject({ width: 30, depth: 15, height: 24 });
  });

  it('migrates legacy persisted GIS layers to disable dominant synthetic grids', async () => {
    localStorage.setItem(
      'enerpath:p01:gis',
      JSON.stringify({
        state: {
          layers: { ...DEFAULT_LAYERS, zones: true, 'solar-resource': true, 'osm-buildings': false },
          view3d: true,
          drawnSites: [{ id: 'DRAWN-01', ring: [[103.6, 1.63], [103.601, 1.63], [103.601, 1.631], [103.6, 1.63]], areaM2: 12300, label: 'Legacy drawn' }],
        },
        version: 0,
      }),
    );
    await useGis.persist.rehydrate();
    const state = useGis.getState();
    expect(useGis.persist.getOptions().version).toBe(GIS_PERSIST_VERSION);
    expect(state.layers.zones).toBe(false);
    expect(state.layers['solar-resource']).toBe(false);
    expect(state.layers['osm-buildings']).toBe(true);
    expect(state.drawnSites).toHaveLength(1);
  });

  it('OSM building selection keeps across layer toggles and renders truthful attribution in SitePanel', () => {
    const ring = [[103.61, 1.637], [103.611, 1.637], [103.611, 1.638], [103.61, 1.638], [103.61, 1.637]] as [number, number][];
    const osm = {
      id: 'OSM-2327396622-103.61050_1.63750',
      osmId: 2327396622,
      name: null,
      areaM2: 4820,
      estimatedHeightM: 10,
      geometry: { type: 'Polygon' as const, coordinates: [ring] },
      ring,
      anchor: [103.6105, 1.6375] as [number, number],
      isMultiPolygon: false,
      sourceLabel: 'OpenFreeMap / OpenStreetMap building footprint',
    };
    act(() => useGis.getState().selectOsm(osm));
    act(() => useGis.getState().toggleLayer('osm-buildings'));
    expect(useGis.getState().selectedOsm?.osmId).toBe(2327396622);

    const onCreateFromOsm = vi.fn();
    render(
      <MemoryRouter>
        <SitePanel
          feature={null}
          drawn={null}
          osmBuilding={osm}
          region={null}
          onClose={vi.fn()}
          onOpenBuilding={vi.fn()}
          onCreateFromDrawn={vi.fn()}
          onCreateFromOsm={onCreateFromOsm}
          onRemoveDrawn={vi.fn()}
        />
      </MemoryRouter>,
    );
    expect(screen.getByText('Building #2327396622')).toBeInTheDocument();
    expect(screen.getByText('~4,820 m²')).toBeInTheDocument();
    expect(screen.getByText('~10 m')).toBeInTheDocument();
    expect(screen.getAllByText('Not assessed').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole('link', { name: /OpenStreetMap contributors/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /OpenFreeMap/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Create account project from building/i }));
    expect(onCreateFromOsm).toHaveBeenCalledWith(osm);

    act(() => resetDemo());
    expect(useGis.getState().selectedOsm).toBeNull();
  });

  it('verified Johor boundaries and OSM industrial parks render cleanly with source attribution', () => {
    expect(JOHOR_STATE.name).toBe('Johor');
    expect(JOHOR_DISTRICTS).toHaveLength(10);
    expect(JOHOR_INDUSTRIAL_PARKS.length).toBeGreaterThanOrEqual(20);
    const kulai = JOHOR_DISTRICTS.find((d) => d.name === 'Kulai')!;
    const onZoom = vi.fn();
    render(
      <MemoryRouter>
        <SitePanel
          feature={null}
          drawn={null}
          osmBuilding={null}
          region={kulai}
          onClose={vi.fn()}
          onOpenBuilding={vi.fn()}
          onCreateFromDrawn={vi.fn()}
          onCreateFromOsm={vi.fn()}
          onRemoveDrawn={vi.fn()}
          onZoomToRegion={onZoom}
        />
      </MemoryRouter>,
    );
    expect(screen.getByText('Kulai District')).toBeInTheDocument();
    expect(screen.getByText('Verified · DOSM')).toBeInTheDocument();
    expect(screen.getByText(/JS-SEZ boundary limitation/i)).toBeInTheDocument();
    expect(screen.getByText('i-Park@Indahpura')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Zoom to district boundary/i }));
    expect(onZoom).toHaveBeenCalledWith(kulai);
  });

  it('per-account GIS isolation keeps camera, selection and layers separate across accounts', async () => {
    const projects = await svc.listProjects({ role: 'BUSINESS' });
    expect(projects).toHaveLength(3);
    const accounts = projects.map(accountForProject);
    expect(accounts.map((a) => [a.accountId, a.projectId])).toEqual([
      ['ACC-A', 'PROJ-A'],
      ['ACC-B', 'PROJ-B'],
      ['ACC-C', 'PROJ-C'],
    ]);

    act(() => {
      useGis.getState().switchAccount('PROJ-A');
      useGis.getState().select('FEAT-BUILDING-A');
      useGis.getState().setCamera({ center: [103.60736, 1.63656], zoom: 15.2, pitch: 55, bearing: -20 });
      useGis.getState().toggleLayer('districts');
      useGis.getState().switchAccount('PROJ-B');
    });
    expect(useGis.getState().activeAccountId).toBe('PROJ-B');
    expect(useGis.getState().selectedFeatureId).toBeNull();
    expect(useGis.getState().camera).toBeNull();
    expect(useGis.getState().layers.districts).toBe(true);

    act(() => {
      useGis.getState().select('FEAT-PLOT-B');
      useGis.getState().setCamera({ center: [103.4448, 1.6751], zoom: 15.0, pitch: 55, bearing: -20 });
      useGis.getState().switchAccount('PROJ-A');
    });
    expect(useGis.getState().selectedFeatureId).toBe('FEAT-BUILDING-A');
    expect(useGis.getState().camera?.center[0]).toBeCloseTo(103.60736, 4);
    expect(useGis.getState().layers.districts).toBe(false);
  });

  it('contextual SitePanel renders energy data, recommendations and direct module CTAs for PROJ-A', async () => {
    const featA = (await svc.getMapFeatures({ role: 'BUSINESS' })).find((f) => f.id === 'FEAT-BUILDING-A')!;
    render(
      <MemoryRouter>
        <SitePanel
          feature={featA}
          drawn={null}
          osmBuilding={null}
          region={null}
          onClose={vi.fn()}
          onOpenBuilding={vi.fn()}
          onCreateFromDrawn={vi.fn()}
          onCreateFromOsm={vi.fn()}
          onRemoveDrawn={vi.fn()}
        />
      </MemoryRouter>,
    );
    expect(await screen.findByText('200 kWp')).toBeInTheDocument();
    expect(screen.getByText('270,000 kWh/yr')).toBeInTheDocument();
    expect(screen.getByText(/Best lifecycle value within cash limit/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Open Smart Assessment/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Energy Studio/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Evidence Review/i })).toBeInTheDocument();
  });

  it('TopBar shows static company/project header and Switch Account inside top-right profile menu', async () => {
    act(() => {
      useProjects.getState().setActive('PROJ-A');
      useGis.getState().switchAccount('PROJ-A');
      useGis.getState().setCamera({ center: [103.60736, 1.63656], zoom: 15.6, pitch: 55, bearing: -20 });
      useGis.getState().switchAccount('PROJ-B');
      useGis.getState().setCamera({ center: [103.4431, 1.6745], zoom: 15.6, pitch: 55, bearing: -20 });
      useGis.getState().switchAccount('PROJ-A');
    });
    render(
      <MemoryRouter initialEntries={['/app/explore']}>
        <TopBar onMenu={vi.fn()} mapWorkspace />
      </MemoryRouter>,
    );
    const header = screen.getByRole('banner');
    expect(await within(header).findByText('Kulai Precision Sdn Bhd')).toBeInTheDocument();
    expect(within(header).queryByRole('button', { name: 'Switch account' })).not.toBeInTheDocument();

    fireEvent.click(within(header).getByRole('button', { name: 'Account' }));
    const sedenakItem = await screen.findByRole('menuitemradio', { name: /Sedenak Future Holdings/i });
    fireEvent.click(sedenakItem);

    expect(useProjects.getState().activeProjectId).toBe('PROJ-B');
    expect(useGis.getState().activeAccountId).toBe('PROJ-B');
    expect(useGis.getState().camera?.center[0]).toBeCloseTo(103.4431, 4);
  });

  it('resolveProjectBoundary maps canonical industrial parks and custom site geometries without invention', () => {
    expect(resolveProjectBoundary('PROJ-A')).toMatchObject({ id: 'OSM-PARK-1073599516', kind: 'park', label: 'i-Park@Indahpura' });
    expect(resolveProjectBoundary('PROJ-B')).toMatchObject({
      id: 'OSM-PARK-1544740078',
      kind: 'park',
      label: 'Ibrahim Technopolis (IBTEC / Sedenak)',
    });
    expect(resolveProjectBoundary('PROJ-C')).toMatchObject({ id: 'OSM-PARK-1073599516', kind: 'park', label: 'i-Park@Indahpura' });

    const insideIndahpura: [number, number][] = [
      [103.607, 1.636],
      [103.608, 1.636],
      [103.608, 1.637],
      [103.607, 1.636],
    ];
    expect(resolveProjectBoundary('PROJ-U1', { sitePolygon: insideIndahpura })).toMatchObject({
      id: 'OSM-PARK-1073599516',
      kind: 'park',
    });

    const outsideParks: [number, number][] = [
      [103.75, 1.48],
      [103.751, 1.48],
      [103.751, 1.481],
      [103.75, 1.48],
    ];
    const customSite = resolveProjectBoundary('PROJ-U2', { sitePolygon: outsideParks });
    expect(customSite).toMatchObject({ id: 'PROJ-U2', kind: 'site', geometry: { type: 'Polygon' } });
  });
});

describe('assessment provenance (FR-013/014/019)', () => {
  it('seeds only canonical values and keeps their evidence', async () => {
    const detail = await svc.getSite('SITE-A', { role: 'BUSINESS' });
    const a = seedAnswers(detail, 'EXISTING');
    expect(a.annualDemandKwh).toMatchObject({ value: 1200000, quality: 'ASSUMED' });
    expect(a.directTnbAccount?.value).toBe('YES');
    expect(a.leaseEnd).toBeUndefined(); // null in fixture → left unanswered, never invented
    const b = seedAnswers(await svc.getSite('SITE-B', { role: 'BUSINESS' }), 'FUTURE');
    expect(b).toMatchObject({ proposedAreaM2: { value: 12000 }, developmentStage: { value: 'PLANNING' }, commissioningDate: { value: '2029-01-01' }, demandCase: { value: 'BASE' } });
    expect(b.consent).toBeUndefined(); // UNKNOWN is not an option → not coerced
  });

  it('a user correction retains the original value and emits an event', async () => {
    const detail = await svc.getSite('SITE-A', { role: 'BUSINESS' });
    act(() => useAssessment.getState().initDraft('PROJ-A', 'EXISTING', seedAnswers(detail, 'EXISTING')));
    expect(isEdited(useAssessment.getState().drafts['PROJ-A'])).toBe(false);
    act(() => useAssessment.getState().setAnswer('PROJ-A', 'annualDemandKwh', 1250000));
    const ans = useAssessment.getState().drafts['PROJ-A'].answers.annualDemandKwh;
    expect(ans).toMatchObject({ value: 1250000, origin: 'USER', original: { value: 1200000, quality: 'ASSUMED' } });
    expect(recentEvents()[0].event).toMatchObject({ type: 'ASSESSMENT_INPUT_CHANGED', projectId: 'PROJ-A', field: 'annualDemandKwh' });
    expect(isEdited(useAssessment.getState().drafts['PROJ-A'])).toBe(true);
  });

  it('a bill field correction keeps the extracted original', async () => {
    const res = await svc.extractDocument({ demoDocumentId: 'DOC-BILL-A-12' });
    act(() => {
      useAssessment.getState().initDraft('PROJ-A', 'EXISTING', {});
      useAssessment.getState().setExtraction('PROJ-A', { documentId: res.documentId, label: res.label, adapter: res.adapter, fields: res.fields, confirmed: false }, res.bills);
    });
    const key = res.fields.find((f) => typeof f.originalValue === 'number')!.key;
    const original = res.fields.find((f) => f.key === key)!.originalValue;
    act(() => useAssessment.getState().correctField('PROJ-A', key, 999));
    const fld = useAssessment.getState().drafts['PROJ-A'].extraction!.fields.find((f) => f.key === key)!;
    expect(fld).toMatchObject({ originalValue: original, correctedValue: 999, status: 'CORRECTED' });
  });

  it('future mode never requires a bill; existing mode needs a bill or Quick Scan', () => {
    expect(validateStep('documents', { mode: 'FUTURE', answers: {}, billConfirmed: false, quickScan: false }).valid).toBe(true);
    expect(validateStep('documents', { mode: 'EXISTING', answers: {}, billConfirmed: false, quickScan: false }).valid).toBe(false);
    expect(validateStep('documents', { mode: 'EXISTING', answers: {}, billConfirmed: false, quickScan: true }).valid).toBe(true);
  });
});

describe('documents step (FR-011/012/016, NFR-022)', () => {
  function renderDocs(mode: 'EXISTING' | 'FUTURE') {
    act(() => useAssessment.getState().initDraft('PROJ-A', mode, {}));
    const draft = useAssessment.getState().drafts['PROJ-A'];
    return render(
      <MemoryRouter>
        <DocumentsStep draft={draft} mode={mode} />
      </MemoryRouter>,
    );
  }

  it('future mode explains that no bill is needed', () => {
    renderDocs('FUTURE');
    expect(screen.getByText(/does not need an electricity bill/i)).toBeInTheDocument();
  });

  it('camera permission denial shows an upload fallback', async () => {
    const getUserMedia = vi.fn().mockRejectedValue(new DOMException('denied', 'NotAllowedError'));
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia }, configurable: true });
    renderDocs('EXISTING');
    fireEvent.click(screen.getByRole('button', { name: /scan with camera/i }));
    expect(await screen.findByText(/camera unavailable or permission denied/i)).toBeInTheDocument();
  });

  it('rejects unsupported and oversized files before calling the adapter', () => {
    expect(validateUpload({ name: 'x.exe', type: 'application/x-msdownload', size: 10 })).toBe('UNSUPPORTED_TYPE');
    expect(validateUpload({ name: 'big.pdf', type: 'application/pdf', size: 11 * 1024 * 1024 })).toBe('TOO_LARGE');
    expect(validateUpload({ name: 'bill.pdf', type: 'application/pdf', size: 1024 })).toBeNull();
    renderDocs('EXISTING');
    const input = screen.getByTestId('file-input') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(['MZ'], 'virus.exe', { type: 'application/x-msdownload' })] } });
    expect(screen.getByText(/unsupported file type/i)).toBeInTheDocument();
  });

  it('an arbitrary file gets no invented extraction', async () => {
    renderDocs('EXISTING');
    const input = screen.getByTestId('file-input') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(['%PDF'], 'my-bill.pdf', { type: 'application/pdf' })] } });
    expect(await screen.findByText(/no automatic extraction available/i)).toBeInTheDocument();
  });

  it('uploaded files are never written to localStorage', () => {
    act(() => useDocuments.getState().add({ id: 'U1', projectId: 'PROJ-A', name: 'secret.pdf', kind: 'OTHER', sizeBytes: 1, mimeType: 'application/pdf', isDemo: false, status: 'UPLOADED' }));
    const dump = Object.keys(localStorage).map((k) => localStorage.getItem(k)).join('');
    expect(dump).not.toContain('secret.pdf');
  });
});

describe('demo reset and i18n (FR-108/109)', () => {
  it('reset clears persisted state and bumps the generation', () => {
    act(() => {
      useProjects.getState().setActive('PROJ-A');
      useProjects.getState().createProject({ name: 'Temp', mode: 'FUTURE', siteLabel: 'x' });
      useGis.getState().select('FEAT-BUILDING-A');
      useAssessment.getState().initDraft('PROJ-A', 'EXISTING', {});
    });
    const gen = currentResetGeneration();
    act(() => {
      resetDemo();
    });
    expect(currentResetGeneration()).toBe(gen + 1);
    expect(useProjects.getState().userProjects).toEqual([]);
    expect(useProjects.getState().activeProjectId).toBeNull();
    expect(useGis.getState().selectedFeatureId).toBeNull();
    expect(useAssessment.getState().drafts).toEqual({});
    expect(Object.keys(localStorage).filter((k) => k.startsWith('enerpath:') && localStorage.getItem(k)?.includes('Temp'))).toEqual([]);
  });

  it('switching language keeps assessment state', () => {
    act(() => {
      useAssessment.getState().initDraft('PROJ-A', 'EXISTING', {});
      useAssessment.getState().setAnswer('PROJ-A', 'industry', 'Plastics');
    });
    render(
      <MemoryRouter>
        <Sidebar />
      </MemoryRouter>,
    );
    expect(screen.getByText('Explore Johor')).toBeInTheDocument();
    act(() => useSession.getState().setLang('ms'));
    expect(screen.getByText('Teroka Johor')).toBeInTheDocument();
    expect(useAssessment.getState().drafts['PROJ-A'].answers.industry.value).toBe('Plastics');
    expect(translate('ms', 'common.next')).toBeTruthy();
  });
});

describe('canonical KPIs stay intact', () => {
  it('fixture result for unedited PROJ-A matches canonical capacity', async () => {
    const r = await svc.evaluateScenario({ projectId: 'PROJ-A', scenarioId: 'P-LOAN', revision: 1, inputHash: 'FIXTURE' });
    const canonical = getFixture().scenarioResults.find((x) => x.projectId === 'PROJ-A' && x.scenarioId === 'P-LOAN')!;
    expect(r.source).toBe('FIXTURE');
    expect(r.result?.capacityKwp.value).toBe(canonical.capacityKwp.value);
    await waitFor(() => expect(r.result?.npvRm.value).toBe(canonical.npvRm.value));
  });
});
