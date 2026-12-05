import { Fragment, useSyncExternalStore, type ReactNode } from 'react';
import { useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { externalInputs, inputVersion, preferredScenario, subscribeInputs } from '@/services/p04/inputs';
import { ButtonLink } from '@/components/ui/Button';
import { useSession } from '@/stores/session';
import type { ProjectSummary } from '@/contracts/domain';
import { EmptyState } from '@/components/feedback/States';
import './workspace.css';
/** Remount local forms on access-context changes; shared shell and project selection stay P01-owned. */
export function P04Scope({ children }: { children: ReactNode }) {
  const project = useOutletContext<ProjectSummary | undefined>(),
    { id, shareId, eventId } = useParams(),
    role = useSession((s) => s.role);
  const [params] = useSearchParams();
  useSyncExternalStore(subscribeInputs, inputVersion, inputVersion);
  const selected = params.get('snapshot') ?? preferredScenario(project?.id ?? id ?? '')?.snapshotId;
  if (project?.isUserCreated && !externalInputs(project.id).length)
    return (
      <EmptyState
        title="No evaluated plan yet"
        body="Complete the assessment and connect a saved evaluation before starting finance or adoption workflows."
        action={<ButtonLink to={`/app/projects/${project.id}/studio`}>Energy Studio</ButtonLink>}
      />
    );
  return (
    <Fragment key={`${id ?? shareId}:${eventId ?? ''}:${role}:${selected ?? ''}`}>
      <div className="p04-workspace">{children}</div>
    </Fragment>
  );
}
