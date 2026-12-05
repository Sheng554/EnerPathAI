/**
 * Route table (§4). P01 owns the shell and its own pages; other packages
 * replace the IntegrationPlaceholder element for their routes — paths,
 * guards and project context stay unchanged.
 */
import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, Navigate, useOutletContext, type RouteObject } from 'react-router-dom';
import type { ProjectSummary } from '@/contracts/domain';
import { AppShell } from '@/components/layout/AppShell';
import { LoadingBlock } from '@/components/feedback/States';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState } from '@/components/feedback/States';
import { IntegrationPlaceholder } from '@/features/integration/IntegrationPlaceholder';
import { ProjectScope } from '@/features/projects/ProjectScope';
import { ProjectPicker } from '@/features/projects/ProjectPicker';
import { RouteErrorBoundary } from './ErrorBoundary';

const LandingPage = lazy(() => import('@/features/landing/LandingPage'));
const DemoLauncher = lazy(() => import('@/features/landing/DemoLauncher'));
const OverviewPage = lazy(() => import('@/features/overview/OverviewPage'));
const ProjectsPage = lazy(() => import('@/features/projects/ProjectsPage'));
const ExplorePage = lazy(() => import('@/features/gis/ExplorePage'));
const BuildingView = lazy(() => import('@/features/gis/BuildingView'));
const AssessmentPage = lazy(() => import('@/features/assessment/AssessmentPage'));
const EvidenceReviewPage = lazy(() => import('@/features/assessment/EvidenceReviewPage'));

const page = (node: ReactNode) => <Suspense fallback={<LoadingBlock rows={4} />}>{node}</Suspense>;

const StudioPage = lazy(() => import('@/features/studio/StudioPage'));

function StudioSlot() {
  const project = useOutletContext<ProjectSummary>();
  // P03: Project A has the first interactive Studio workflow; B/C keep the P01 preview until their flows land.
  if (project.siteId === 'SITE-A' && !project.isUserCreated) return page(<StudioPage project={project} />);
  return (
    <IntegrationPlaceholder
      owner="P03"
      title="Energy Studio"
      route="/app/projects/:id/studio"
      frs="FR-041–FR-060"
      description="Preview your building in 3D. Layout editing and shading analysis will be added here."
      contracts={['ServiceAdapter.getSiteGeometry', 'SiteGeometry', 'features/gis/buildingModel', 'ScenarioResult']}
    >
      {project.isUserCreated ? (
        <EmptyState title="No building model yet" body="Projects created from a drawn boundary don't have a 3D building model yet." />
      ) : (
        page(<BuildingView siteId={project.siteId} embedded />)
      )}
    </IntegrationPlaceholder>
  );
}

const slot = (owner: 'P02' | 'P03' | 'P04' | 'P05', title: string, route: string, frs: string, description: string, contracts: string[]) => (
  <IntegrationPlaceholder owner={owner} title={title} route={route} frs={frs} description={description} contracts={contracts} />
);

function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-20">
      <EmptyState title="Page not found" body="The link may be outdated. Return to the start or open the demo launcher." action={<ButtonLink to="/" variant="primary">Go home</ButtonLink>} />
    </div>
  );
}

export const routes: RouteObject[] = [
  { path: '/', element: page(<LandingPage />), errorElement: <RouteErrorBoundary /> },
  { path: '/demo', element: page(<DemoLauncher />), errorElement: <RouteErrorBoundary /> },
  {
    element: <AppShell />,
    errorElement: <RouteErrorBoundary />,
    children: [
      { path: '/app', element: page(<OverviewPage />) },
      { path: '/app/projects', element: page(<ProjectsPage />) },
      { path: '/app/explore', element: page(<ExplorePage />) },
      { path: '/app/pick/:section', element: <ProjectPicker /> },
      {
        path: '/app/projects/:id',
        element: <ProjectScope />,
        children: [
          { index: true, element: <Navigate to="assessment" replace /> },
          { path: 'assessment', element: page(<AssessmentPage />) },
          { path: 'assessment/review', element: page(<EvidenceReviewPage />) },
          { path: 'studio', element: <StudioSlot /> },
          { path: 'policy', element: slot('P02', 'Policy Centre', '/app/projects/:id/policy', 'FR-061–FR-075', 'Check which programmes and incentives your project may qualify for, and what is blocking it.', ['RuleCheck', 'Blocker', 'EvaluateRequest']) },
          { path: 'finance', element: slot('P02', 'Finance Hub', '/app/projects/:id/finance', 'FR-076–FR-090', 'Compare financing pathways, upfront cost and long-term cash flow.', ['ScenarioResult', 'ServiceAdapter.evaluateScenario', 'domain/finance/deployable']) },
          { path: 'adoption', element: slot('P04', 'Adoption', '/app/projects/:id/adoption', 'FR-091–FR-095', 'Plan approvals, milestones and stakeholder sign-off.', ['ServiceAdapter.getRoadmap', 'ServiceAdapter.getPathways']) },
          { path: 'monitor', element: slot('P04', 'Energy Monitor', '/app/projects/:id/monitor', 'FR-096–FR-100', 'Track predicted versus actual performance for installed systems.', ['ServiceAdapter.getObservationSummary']) },
          { path: 'reports', element: slot('P04', 'Reports', '/app/projects/:id/reports', 'FR-101–FR-105', 'Create shareable reports with every figure labelled by evidence quality.', ['ScenarioResult', 'EvidenceRef']) },
        ],
      },
      { path: '/app/privacy', element: slot('P05', 'Privacy & consent', '/app/privacy', 'FR-106–FR-107', 'Manage consent and control how your data is shared.', ['CONSENT_CHANGED event']) },
      { path: '/regional', element: slot('P05', 'Regional overview', '/regional', 'FR-111–FR-120', 'Privacy-safe regional indicators aggregated across participating sites.', ['RoleScope', 'MapFeature (regional-aggregate)']) },
      { path: '/regional/map', element: page(<ExplorePage />) },
      { path: '/regional/interventions', element: slot('P05', 'Intervention lab', '/regional/interventions', 'FR-121–FR-125', 'Explore regional intervention scenarios.', ['RoleScope']) },
      { path: '/regional/development', element: slot('P05', 'Development portfolio', '/regional/development', 'FR-126–FR-130', 'Portfolio view for developers and park operators.', ['ProjectSummary', 'MapFeature']) },
      { path: '/admin/policies', element: slot('P02', 'Policy administration', '/admin/policies', 'FR-131–FR-135', 'Maintain versioned policy and tariff rules.', ['RuleCheck']) },
      { path: '/shared/:shareId', element: slot('P05', 'Shared proposal', '/shared/:shareId', 'FR-136–FR-140', 'A read-only proposal shared with landlords, providers and financiers.', ['ProjectSummary', 'ScenarioResult']) },
    ],
  },
  { path: '*', element: <NotFound /> },
];

export const router = () => createBrowserRouter(routes);

