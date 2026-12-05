import { lazy, Suspense, useEffect, useState, useSyncExternalStore } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import type { ProjectSummary } from '@/contracts/domain';
import { useProjects } from '@/stores/projects';
import { useT } from '@/i18n';
import { getP04Context } from '@/services/p04/canonical';
import { inputVersion, preferredScenario, subscribeInputs } from '@/services/p04/inputs';
import { ButtonLink } from '@/components/ui/Button';
import { Boxes, ScrollText } from 'lucide-react';
import { useP02Drafts, draftKey } from '@/stores/p02Drafts';
import { useAssessment } from '@/stores/assessment';
import { FinanceDemoBadge } from './FinanceDemoBadge';
import { Tabs } from '@/components/ui/Tabs';
import { LoadingBlock } from '@/components/feedback/States';
import { P04Scope } from './Scope';
import { businessName, scenarioName } from './presentation';

const FinancialModel = lazy(() => import('@/features/finance/FinanceHubPage'));
const FinancingExecution = lazy(() => import('./FinancePage'));
type Area = 'model' | 'workflow';

/** Composition only: each member keeps their own page, state and styles. */
export default function FinanceWorkspace() {
  const project = useOutletContext<ProjectSummary>();
  const t = useT();
  const selectedScenario = useProjects(
    (s) => s.scenarioSelections[project.id] ?? project.selectedScenarioId,
  );
  const draftRevision = useP02Drafts(
    (s) => s.records[draftKey(project.id, selectedScenario)]?.revision ?? 1,
  );
  const assessmentRevision = useAssessment(
    (s) => s.drafts[project.id]?.revision ?? 1,
  );
  const [params, setParams] = useSearchParams();
  useSyncExternalStore(subscribeInputs, inputVersion, inputVersion);
  const executionSnapshot = params.get('snapshot') ?? preferredScenario(project.id)?.snapshotId;
  const explicit = params.get('workspace');
  const executionLink = ['overview', 'application', 'quotations'].includes(
    params.get('tab') ?? '',
  );
  const area: Area =
    explicit === 'model'
      ? 'model'
      : explicit === 'workflow' || executionLink
        ? 'workflow'
        : 'model';
  let displayedScenario = selectedScenario;
  if (area === 'workflow' && !project.isUserCreated) {
    displayedScenario = getP04Context(project.id, 'BUSINESS', executionSnapshot).project
      .selectedScenarioId;
  }
  const savedVersion = area === 'workflow' && !project.isUserCreated
    ? getP04Context(project.id, 'BUSINESS', executionSnapshot).snapshots[0]
    : undefined;
  // A source reference only: navigation never rewrites a draft or saved snapshot.
  const financeContext = {
    projectId: project.id,
    scenarioId: displayedScenario,
    revision: area === 'model'
      ? Math.max(draftRevision, assessmentRevision)
      : savedVersion?.input.revision,
    snapshotId: savedVersion?.id,
    workspace: area,
  };
  const [visited, setVisited] = useState({
    model: area === 'model',
    workflow: area === 'workflow',
  });
  useEffect(() => {
    setVisited((previous) =>
      previous[area] ? previous : { ...previous, [area]: true },
    );
  }, [area]);
  const changeArea = (value: Area) =>
    setParams((previous) => {
      previous.set('workspace', value);
      if (value === 'workflow' && !executionLink)
        previous.set('tab', 'overview');
      return previous;
    });
  return (
    <div className="min-w-0">
      <header className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="relative flex flex-wrap items-center gap-2">
            <h1 className="text-[30px] font-bold leading-tight tracking-tight text-ink sm:text-[34px]">
              {t('nav.finance')}
            </h1>
            <FinanceDemoBadge />
          </div>
          <p className="mt-2 break-words text-[13px] leading-5 text-muted">
            {businessName(project.name)}{' '}
            <span className="font-medium text-ink">
              · {scenarioName(displayedScenario)}
            </span>
          </p>
        </div>
      <nav aria-label="Finance workspace navigation" className="ml-auto flex min-h-8 flex-wrap justify-end gap-2">
        {area === 'model' && (
          <ButtonLink size="sm" style={{ borderRadius: 8 }} icon={<ScrollText size={14} aria-hidden="true" />}
            to={`/app/projects/${project.id}/policy`} state={{ financeContext }}>
            Policy Centre
          </ButtonLink>
        )}
        <ButtonLink size="sm" style={{ borderRadius: 8 }} icon={<Boxes size={14} aria-hidden="true" />}
          to={`/app/projects/${project.id}/studio`} state={{ financeContext }}>
          Energy Studio
        </ButtonLink>
      </nav>
      </header>
      <div data-tour="finance-areas">
        <Tabs
          label="Finance areas"
          value={area}
          onChange={changeArea}
          equalWidth
          className="p04-main-finance-tabs mb-5 rounded-t-md bg-surface [&>button]:py-3 [&>button[aria-selected=true]]:bg-accent-soft"
          tabs={[
            { value: 'model', label: 'Financial modelling' },
            { value: 'workflow', label: 'Financing execution' },
          ]}
        />
      </div>
      <div hidden={area !== 'model'}>
        {(area === 'model' || visited.model) && (
          <Suspense fallback={<LoadingBlock rows={4} />}>
            <FinancialModel showHeader={false} />
          </Suspense>
        )}
      </div>
      <div hidden={area !== 'workflow'}>
        {(area === 'workflow' || visited.workflow) && (
          <Suspense fallback={<LoadingBlock rows={4} />}>
            <P04Scope>
              <FinancingExecution showHeader={false} />
            </P04Scope>
          </Suspense>
        )}
      </div>
    </div>
  );
}
