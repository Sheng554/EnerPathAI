/**
 * Factory → Studio routing. Each factory opens its own Studio; only a
 * factory with a supported model gets the interactive editor. Others show
 * an honest preview or unavailable state, never Factory A's model under a
 * different name.
 */
import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { Navigate, useOutletContext, useParams } from 'react-router-dom';
import { ArrowLeft, BoxSelect, History } from 'lucide-react';
import type { ProjectSummary } from '@/contracts/domain';
import { factoryForProject, SOLAR_LABEL, STATE_LABEL, type Factory } from '@/domain/enterprise/factories';
import { Badge } from '@/components/ui/Badge';
import { ButtonLink } from '@/components/ui/Button';
import { LoadingBlock } from '@/components/feedback/States';
import { useGis } from '@/stores/gis';
import { useFactories } from './useFactories';
import { shellForFactory } from './factoryShells';
import { getFixture } from '@/fixtures/loader';

const StudioPage = lazy(() => import('@/features/studio/StudioPage'));
const BuildingView = lazy(() => import('@/features/gis/BuildingView'));
const FactoryShellView = lazy(() => import('./FactoryShellView'));

const loading = <LoadingBlock rows={4} />;

/** Studio route under /app/projects/:id/studio. */
export function StudioSlot() {
  const project = useOutletContext<ProjectSummary>();
  const factories = useFactories();
  const factory = factoryForProject(factories, project.id);

  if (factory && factory.projectId !== project.id) {
    // History project (PROJ-C): part of a factory's lifecycle, not a building of its own.
    return (
      <StudioState factory={factory} title="Simulated installed history" icon={<History size={20} />}>
        <p>
          {project.id} holds {factory.code}’s simulated installed lifecycle (monitoring history). It is not a separate building, so it has no Studio model of
          its own.
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <ButtonLink to={`/app/factories/${factory.id}/studio`} variant="primary">
            Open {factory.code} Studio
          </ButtonLink>
          <ButtonLink to={`/app/projects/${project.id}/monitor`}>View monitoring history</ButtonLink>
        </div>
      </StudioState>
    );
  }

  if (factory?.studio === 'INTERACTIVE') {
    return (
      <Suspense fallback={loading}>
        <StudioPage project={project} factory={factory} />
      </Suspense>
    );
  }

  if (factory?.studio === 'PREVIEW') return <ShellPreview factory={factory} />;

  return <StudioUnavailable factory={factory} fallbackName={project.name} />;
}

/** /app/factories/:factoryId/studio: resolves a factory to its Studio. */
export function FactoryStudioRoute() {
  const { factoryId } = useParams();
  const factories = useFactories();
  const factory = factories.find((f) => f.id === factoryId) ?? null;
  if (factory?.projectId) return <Navigate to={`/app/projects/${factory.projectId}/studio`} replace />;
  if (factory?.studio === 'PREVIEW') return <ShellPreview factory={factory} />;
  return <StudioUnavailable factory={factory} fallbackName={factoryId ?? 'Unknown factory'} />;
}

/**
 * Read-only Studio for factories without engineering roof geometry: a large
 * Hi3D visual shell (when one exists) plus, for canonical sites, the
 * schematic massing. No layout editing, capacity or evaluation is offered.
 */
function ShellPreview({ factory }: { factory: Factory }) {
  const shell = shellForFactory(factory.id);
  return (
    <div className="flex h-full flex-col gap-2 overflow-y-auto p-2 sm:p-3">
      <StudioHeader factory={factory}>
        <span className="rounded-full border border-border px-2.5 py-1 text-xs text-muted">Preview · read-only</span>
      </StudioHeader>
      <p role="note" className="rounded-[var(--radius-card)] border border-border bg-surface px-3 py-2 text-[12.5px] text-muted">
        {factory.studioNote}
      </p>
      {shell ? (
        <Suspense fallback={loading}>
          <FactoryShellView shell={shell} className="min-h-[520px] flex-1" usableRoofRect={usableRoofFor(factory.id)} />
        </Suspense>
      ) : (
        <p className="rounded-[var(--radius-card)] border border-border bg-surface p-6 text-center text-[13px] text-muted">No 3D model exists for this factory.</p>
      )}
      {factory.siteId && (
        <details className="rounded-[var(--radius-card)] border border-border bg-surface p-3">
          <summary className="cursor-pointer text-[13px] font-medium text-ink">Schematic massing (simulated site geometry)</summary>
          <div className="mt-3">
            <Suspense fallback={loading}>
              <BuildingView siteId={factory.siteId} embedded />
            </Suspense>
          </div>
        </details>
      )}
    </div>
  );
}

/** Engineering usable-roof rectangle for a shell, when the factory has draft geometry (FAC-02 → GEOM-B). */
function usableRoofFor(factoryId: string): [number, number, number, number] | undefined {
  return factoryId === 'FAC-02' ? getFixture().geometryFuture.usableRoofRectXZ : undefined;
}

function StudioUnavailable({ factory, fallbackName }: { factory: Factory | null; fallbackName: string }) {
  return (
    <StudioState factory={factory} fallbackName={fallbackName} title="Studio unavailable" icon={<BoxSelect size={20} />}>
      <p>{factory ? factory.studioNote : 'This factory is not part of your enterprise workspace.'}</p>
      <p className="mt-1 text-xs text-subtle">No placeholder model is shown, so nothing here can be mistaken for this factory’s real building.</p>
    </StudioState>
  );
}

function StudioState({
  factory,
  fallbackName,
  title,
  icon,
  wide,
  children,
}: {
  factory: Factory | null;
  fallbackName?: string;
  title: string;
  icon: ReactNode;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="h-full overflow-y-auto px-4 py-5 sm:px-6">
      <div className={wide ? 'mx-auto max-w-[1280px]' : 'mx-auto max-w-2xl'}>
        <StudioHeader factory={factory} fallbackName={fallbackName} />
        <section className="mt-4 rounded-[var(--radius-card)] border border-border bg-surface px-6 py-8 text-center text-[13px] text-muted shadow-card">
          <span className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-surface-sunken text-subtle">{icon}</span>
          <h2 className="mt-3 text-[15px] font-semibold text-ink">{title}</h2>
          <div className="mx-auto mt-1.5 max-w-xl">{children}</div>
        </section>
      </div>
    </div>
  );
}

export function StudioHeader({ factory, fallbackName, children }: { factory: Factory | null; fallbackName?: string; children?: ReactNode }) {
  // Whatever way the Studio was reached, "Map" returns with this factory selected.
  const selectFactory = useGis((s) => s.selectFactory);
  const selectedId = useGis((s) => s.selectedFactoryId);
  useEffect(() => {
    if (factory && selectedId !== factory.id) selectFactory(factory.id, factory.featureIds[0]);
  }, [factory, selectedId, selectFactory]);
  return (
    <header className="flex flex-wrap items-center gap-3 rounded-[var(--radius-card)] border border-border bg-surface px-3 py-2.5">
      <ButtonLink to="/app/explore" size="sm" variant="ghost" icon={<ArrowLeft size={15} />} aria-label="Back to factory map">
        Map
      </ButtonLink>
      <div className="min-w-[14rem] flex-1">
        <div className="text-[11px] uppercase tracking-wide text-subtle">Energy Studio{factory ? ` · ${factory.code}` : ''}</div>
        <h1 className="truncate text-[15px] font-semibold text-ink">{factory?.name ?? fallbackName}</h1>
      </div>
      {factory && (
        <span className="flex flex-wrap gap-1">
          <Badge tone={factory.state === 'PLANNED' ? 'info' : 'accent'}>{STATE_LABEL[factory.state]}</Badge>
          <Badge>{SOLAR_LABEL[factory.solar]}</Badge>
          {factory.provenance !== 'USER_DRAFT' && <Badge tone="sim">Demo data</Badge>}
        </span>
      )}
      {children}
    </header>
  );
}
