/**
 * P03 phase: single enterprise workspace, multi-factory map, building → Studio.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import {
  CANONICAL_FACTORIES,
  DEFAULT_FILTER,
  factoriesForAccount,
  factoryBounds,
  factoryForFeature,
  factoryForProject,
  filterFactories,
} from '@/domain/enterprise/factories';
import { NAV_ITEMS, homeForRole, navForRole } from '@/app/navigation';
import { routes } from '@/app/router';
import { TopBar } from '@/components/layout/TopBar';
import { Sidebar } from '@/components/layout/Sidebar';
import { FactoryStudioRoute } from '@/features/enterprise/FactoryStudio';
import { shellForFactory } from '@/features/enterprise/factoryShells';
import { BASEMAPS, basemap } from '@/features/gis/mapStyle';
import { MockServiceAdapter } from '@/services/mock/MockServiceAdapter';
import { useGis } from '@/stores/gis';
import { useProjects } from '@/stores/projects';
import { resetDemo } from '@/stores/reset';
import { useSession } from '@/stores/session';
import { useStudio } from '@/features/studio/studioStore';

const svc = new MockServiceAdapter({ latencyMs: 0 });

beforeEach(() => {
  act(() => {
    resetDemo();
    useSession.setState({ role: 'BUSINESS', lang: 'en' });
  });
});

describe('enterprise factory model', () => {
  it('one enterprise with three factories; PROJ-C is Factory 01 history, not a factory', () => {
    const list = factoriesForAccount('BUSINESS');
    expect(list.map((f) => f.code)).toEqual(['Factory 01', 'Factory 02', 'Factory 03']);
    expect(list.map((f) => f.projectId)).toEqual(['PROJ-A', 'PROJ-B', null]);
    expect(list.some((f) => f.projectId === 'PROJ-C')).toBe(false);
    expect(factoryForProject(list, 'PROJ-C')?.id).toBe('FAC-01');
    expect(factoryForProject(list, 'PROJ-A')?.id).toBe('FAC-01');
  });

  it('is account-scoped: non-enterprise roles see no factories', () => {
    expect(factoriesForAccount('REGIONAL')).toEqual([]);
    expect(factoriesForAccount('LANDLORD')).toEqual([]);
    expect(factoriesForAccount('APPROVER')).toHaveLength(3);
  });

  it('filters by state, solar and search, and reports empty results', () => {
    const list = CANONICAL_FACTORIES;
    expect(filterFactories(list, { ...DEFAULT_FILTER, state: 'PLANNED' }).map((f) => f.id)).toEqual(['FAC-02']);
    expect(filterFactories(list, { ...DEFAULT_FILTER, solar: 'INSTALLED' }).map((f) => f.id)).toEqual(['FAC-03']);
    expect(filterFactories(list, { ...DEFAULT_FILTER, query: 'factory 02' }).map((f) => f.id)).toEqual(['FAC-02']);
    expect(filterFactories(list, { ...DEFAULT_FILTER, state: 'PLANNED', solar: 'INSTALLED' })).toEqual([]);
  });

  it('"All factories" bounds contain every matching factory, single factory gets a minimum span', () => {
    const b = factoryBounds(CANONICAL_FACTORIES)!;
    for (const f of CANONICAL_FACTORIES) {
      expect(f.anchor[0]).toBeGreaterThanOrEqual(b[0][0]);
      expect(f.anchor[0]).toBeLessThanOrEqual(b[1][0]);
      expect(f.anchor[1]).toBeGreaterThanOrEqual(b[0][1]);
      expect(f.anchor[1]).toBeLessThanOrEqual(b[1][1]);
    }
    const one = factoryBounds([CANONICAL_FACTORIES[0]])!;
    expect(one[1][0] - one[0][0]).toBeCloseTo(0.01, 6);
    expect(factoryBounds([])).toBeNull();
  });

  it('only Factory 01 claims the interactive Studio; others are read-only previews with their own shells', () => {
    const [a, b, c] = CANONICAL_FACTORIES;
    expect(a.studio).toBe('INTERACTIVE');
    expect(b.studio).toBe('PREVIEW');
    expect(c.studio).toBe('PREVIEW');
    // Each preview factory has its own Hi3D shell, never Factory A's model.
    const sb = shellForFactory('FAC-02')!;
    const sc = shellForFactory('FAC-03')!;
    expect([sb.lengthM, sb.widthM, sb.heightM]).toEqual([80, 60, 12]);
    expect([sc.lengthM, sc.widthM, sc.heightM]).toEqual([50, 40, 9]);
    expect(new Set([sb.url, sc.url, '/models/factory-a-v2.glb']).size).toBe(3);
    expect(shellForFactory('FAC-01')).toBeNull();
    expect(c.provenance).toBe('SYNTHETIC_DEMO');
    expect(c.name).toMatch(/synthetic demo record/i);
    expect(c.locationLabel).toMatch(/not an address/i);
  });

  it('map features: demo factory is labelled synthetic and hidden from regional/stakeholder roles', async () => {
    const biz = await svc.getMapFeatures({ role: 'BUSINESS' });
    const demo = biz.find((f) => f.id === 'FEAT-DEMO-03')!;
    expect(demo.geometryStatus).toBe('SIMULATED');
    expect(demo.sourceLabel).toMatch(/not a real or Beyonics facility/i);
    expect(factoryForFeature(CANONICAL_FACTORIES, 'FEAT-DEMO-03')?.id).toBe('FAC-03');
    expect(factoryForFeature(CANONICAL_FACTORIES, 'FEAT-PLOT-B')?.id).toBe('FAC-02');
    expect(factoryForFeature(CANONICAL_FACTORIES, 'FEAT-NEIGHBOUR-B')).toBeNull();
    expect((await svc.getMapFeatures({ role: 'REGIONAL' })).some((f) => f.id === 'FEAT-DEMO-03')).toBe(false);
    expect((await svc.getMapFeatures({ role: 'LANDLORD' })).some((f) => f.id === 'FEAT-DEMO-03')).toBe(false);
    // Canonical projects are untouched.
    expect((await svc.listProjects({ role: 'BUSINESS' })).map((p) => p.id)).toEqual(['PROJ-A', 'PROJ-B', 'PROJ-C']);
  });
});

describe('no user-facing project list', () => {
  it('navigation has no Projects item and the business home is the factory map', () => {
    expect(NAV_ITEMS.some((n) => n.path === '/app/projects')).toBe(false);
    expect(navForRole('BUSINESS')[0].key).toBe('explore');
    expect(homeForRole('BUSINESS')).toBe('/app/explore');
  });

  it('/, /app and /app/projects redirect directly to the factory map', () => {
    const root = routes.find((r) => r.path === '/')!;
    expect((root.element as { props: { to: string } }).props.to).toBe('/app/explore');
    const shell = routes.find((r) => r.children)!;
    const appIndex = shell.children!.find((r) => r.path === '/app')!;
    expect((appIndex.element as { props: { to: string } }).props.to).toBe('/app/explore');
    const legacy = shell.children!.find((r) => r.path === '/app/projects')!;
    expect((legacy.element as { props: { to: string } }).props.to).toBe('/app/explore');
    expect(shell.children!.some((r) => r.path === '/app/factories/:factoryId/studio')).toBe(true);
  });

  it('header shows the enterprise without a factory dropdown or Demo badge', () => {
    act(() => useProjects.getState().setActive('PROJ-C'));
    render(
      <MemoryRouter>
        <TopBar onMenu={() => {}} />
        <Sidebar />
      </MemoryRouter>,
    );
    expect(screen.getByText('Kulai Precision Components')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Factory' })).not.toBeInTheDocument();
    expect(screen.queryByText('Demo', { exact: true })).not.toBeInTheDocument();
    expect(screen.queryByText('Projects')).not.toBeInTheDocument();
    expect(screen.queryByText(/All projects/)).not.toBeInTheDocument();
  });
});

describe('map state independence', () => {
  it('changing style, layers and filters keeps the factory selection and Studio scenario', () => {
    const studioBefore = useStudio.getState();
    act(() => {
      useGis.getState().selectFactory('FAC-01', 'FEAT-BUILDING-A');
      useGis.getState().setMapStyle('dark-roads');
      useGis.getState().toggleLayer('zones');
      useGis.getState().setFactoryFilter({ solar: 'NOT_INSTALLED' });
      useGis.getState().setMapStyle('light');
    });
    const g = useGis.getState();
    expect(g.selectedFactoryId).toBe('FAC-01');
    expect(g.selectedFeatureId).toBe('FEAT-BUILDING-A');
    expect(g.factoryFilter.solar).toBe('NOT_INSTALLED');
    expect(g.layers.zones).toBe(true);
    expect(useStudio.getState().revision).toBe(studioBefore.revision);
    expect(useStudio.getState().layout).toBe(studioBefore.layout);
  });

  it('camera and selection survive leaving the map (persisted store)', () => {
    act(() => {
      useGis.getState().setCamera({ center: [103.6, 1.63], zoom: 15.5, pitch: 50, bearing: -20 });
      useGis.getState().selectFactory('FAC-02', 'FEAT-PROPOSED-B');
    });
    const saved = JSON.parse(localStorage.getItem('enerpath:p01:gis') ?? '{}').state;
    expect(saved.camera.zoom).toBe(15.5);
    expect(saved.selectedFactoryId).toBe('FAC-02');
    expect(saved.mapStyle).toBeDefined();
  });

  it('satellite is offered only when a licensed source is configured', () => {
    const sat = BASEMAPS.find((b) => b.id === 'satellite')!;
    expect(sat.unavailable).toMatch(/no licensed satellite/i);
    expect(basemap('satellite').id).toBe('3d');
  });
});

describe('factory Studio routing', () => {
  it('a factory without engineering geometry gets a read-only preview, not Factory A', () => {
    render(
      <MemoryRouter initialEntries={['/app/factories/FAC-03/studio']}>
        <Routes>
          <Route path="/app/factories/:factoryId/studio" element={<FactoryStudioRoute />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('Preview · read-only')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Factory 03/ })).toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent(/not measured assets/i);
    expect(screen.queryByText(/PV-ARRAY-A1/)).not.toBeInTheDocument();
    // Returning to the map restores this factory as the selection.
    expect(useGis.getState().selectedFactoryId).toBe('FAC-03');
    expect(screen.getByRole('link', { name: 'Back to factory map' })).toHaveAttribute('href', '/app/explore');
  });

  it('the header names the factory in a factory route, even without a project', () => {
    act(() => useProjects.getState().setActive('PROJ-B'));
    render(
      <MemoryRouter initialEntries={['/app/factories/FAC-03/studio']}>
        <TopBar onMenu={() => {}} mapWorkspace />
      </MemoryRouter>,
    );
    expect(screen.getByRole('button', { name: 'Factory 03 · System design' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Factory' })).not.toBeInTheDocument();
  });

  it('an unknown factory shows an unavailable state', () => {
    render(
      <MemoryRouter initialEntries={['/app/factories/FAC-99/studio']}>
        <Routes>
          <Route path="/app/factories/:factoryId/studio" element={<FactoryStudioRoute />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('Studio unavailable')).toBeInTheDocument();
  });

  it('a factory with a project redirects to its own Studio', () => {
    render(
      <MemoryRouter initialEntries={['/app/factories/FAC-01/studio']}>
        <Routes>
          <Route path="/app/factories/:factoryId/studio" element={<FactoryStudioRoute />} />
          <Route path="/app/projects/:id/studio" element={<div>studio for project</div>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('studio for project')).toBeInTheDocument();
  });
});
