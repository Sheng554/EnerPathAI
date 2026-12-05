/**
 * Route table (§4). P01 owns the shell and its own pages; other packages
 * replace the IntegrationPlaceholder element for their routes — paths,
 * guards and project context stay unchanged.
 */
import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, Navigate, type RouteObject } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { LoadingBlock } from '@/components/feedback/States';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState } from '@/components/feedback/States';
import { IntegrationPlaceholder } from '@/features/integration/IntegrationPlaceholder';
import { ProjectScope } from '@/features/projects/ProjectScope';
import { ProjectPicker } from '@/features/projects/ProjectPicker';
import { FactoryStudioRoute, StudioSlot } from '@/features/enterprise/FactoryStudio';
import { RouteErrorBoundary } from './ErrorBoundary';
import { P04Scope } from '@/features/p04/Scope';

const LandingPage = lazy(() => import('@/features/landing/LandingPage'));
const DemoLauncher = lazy(() => import('@/features/landing/DemoLauncher'));
const OverviewPage = lazy(() => import('@/features/overview/OverviewPage'));
const ExplorePage = lazy(() => import('@/features/gis/ExplorePage'));
const AssessmentPage = lazy(() => import('@/features/assessment/AssessmentPage'));
const EvidenceReviewPage = lazy(() => import('@/features/assessment/EvidenceReviewPage'));
const FinanceWorkspace = lazy(() => import('@/features/p04/FinanceWorkspace'));
const AdoptionPage = lazy(() => import('@/features/p04/AdoptionPage'));
const SharedPage = lazy(() => import('@/features/p04/SharedPage'));
const MonitorPage = lazy(() => import('@/features/p04/MonitorPage'));
const ReviewPage = lazy(() => import('@/features/p04/ReviewPage'));
const ReportsPage = lazy(() => import('@/features/p04/ReportsPage'));
const PolicyCentrePage = lazy(() => import('@/features/policy/PolicyCentrePage'));
const PolicyAdminListPage = lazy(() => import('@/features/policy/PolicyAdminPage').then((module) => ({ default: module.PolicyAdminListPage })));
const PolicyAdminDetailPage = lazy(() => import('@/features/policy/PolicyAdminPage').then((module) => ({ default: module.PolicyAdminDetailPage })));

const page = (node: ReactNode) => <Suspense fallback={<LoadingBlock rows={4} />}>{node}</Suspense>;
const p04 = (node: ReactNode) => page(<P04Scope>{node}</P04Scope>);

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
      // No user-facing project list: old links land on the enterprise factory map.
      { path: '/app/projects', element: <Navigate to="/app/explore" replace /> },
      { path: '/app/factories/:factoryId/studio', element: <FactoryStudioRoute /> },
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
          { path: 'policy', element: page(<PolicyCentrePage />) },
          // Preserve P02 modelling and P04 execution behind the shared Finance entry.
          { path: 'finance', element: page(<FinanceWorkspace />) },
          { path: 'adoption', element: p04(<AdoptionPage />) },
          { path: 'monitor', element: p04(<MonitorPage />) },
          { path: 'monitor/review/:eventId', element: p04(<ReviewPage />) },
          { path: 'reports', element: p04(<ReportsPage />) },
        ],
      },
      { path: '/app/privacy', element: slot('P05', 'Privacy & consent', '/app/privacy', 'FR-106–FR-107', 'Manage consent and control how your data is shared.', ['CONSENT_CHANGED event']) },
      { path: '/regional', element: slot('P05', 'Regional overview', '/regional', 'FR-111–FR-120', 'Privacy-safe regional indicators aggregated across participating sites.', ['RoleScope', 'MapFeature (regional-aggregate)']) },
      { path: '/regional/map', element: page(<ExplorePage />) },
      { path: '/regional/interventions', element: slot('P05', 'Intervention lab', '/regional/interventions', 'FR-121–FR-125', 'Explore regional intervention scenarios.', ['RoleScope']) },
      { path: '/regional/development', element: slot('P05', 'Development portfolio', '/regional/development', 'FR-126–FR-130', 'Portfolio view for developers and park operators.', ['ProjectSummary', 'MapFeature']) },
      { path: '/admin/policies', element: page(<PolicyAdminListPage />) },
      { path: '/admin/policies/:id', element: page(<PolicyAdminDetailPage />) },
      // Temporary scoped P04 content host; replace its demo grant adapter with P05 enforcement.
      { path: '/shared/:shareId', element: p04(<SharedPage />) },
    ],
  },
  { path: '*', element: <NotFound /> },
];

export const router = () => createBrowserRouter(routes);

