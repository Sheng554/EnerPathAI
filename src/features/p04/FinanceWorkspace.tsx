import { lazy, Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Tabs } from '@/components/ui/Tabs';
import { LoadingBlock } from '@/components/feedback/States';
import { P04Scope } from './Scope';

const FinancialModel = lazy(() => import('@/features/finance/FinanceHubPage'));
const FinancingExecution = lazy(() => import('./FinancePage'));
type Area = 'model' | 'workflow';

/** Composition only: each member keeps their own page, state and styles. */
export default function FinanceWorkspace() {
  const [params, setParams] = useSearchParams();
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
      <Tabs
        label="Finance areas"
        value={area}
        onChange={changeArea}
        className="mb-5"
        tabs={[
          { value: 'model', label: 'Financial modelling' },
          { value: 'workflow', label: 'Financing execution' },
        ]}
      />
      <div hidden={area !== 'model'}>
        {(area === 'model' || visited.model) && (
          <Suspense fallback={<LoadingBlock rows={4} />}>
            <FinancialModel />
          </Suspense>
        )}
      </div>
      <div hidden={area !== 'workflow'}>
        {(area === 'workflow' || visited.workflow) && (
          <Suspense fallback={<LoadingBlock rows={4} />}>
            <P04Scope>
              <p role="note" className="mb-4 text-xs text-muted">
                Execution records use the displayed saved version. Edited
                financial models require a saved, evaluated version before
                adoption approval.
              </p>
              <FinancingExecution />
            </P04Scope>
          </Suspense>
        )}
      </div>
    </div>
  );
}
