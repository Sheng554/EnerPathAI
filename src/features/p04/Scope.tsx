import { Fragment, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { externalInputs, inputVersion, preferredScenario, subscribeInputs } from '@/services/p04/inputs';
import { ButtonLink } from '@/components/ui/Button';
import { useSession } from '@/stores/session';
import type { ProjectSummary } from '@/contracts/domain';
import { EmptyState } from '@/components/feedback/States';
import './workspace.css';
import { useSnapshots } from '@/features/studio/snapshots';
import { receiveStudioEntry } from '@/services/p04/studioEntry';
/** Remount local forms on access-context changes; shared shell and project selection stay P01-owned. */
export function P04Scope({ children }: { children: ReactNode }) {
  const project = useOutletContext<ProjectSummary | undefined>(),
    { id, shareId, eventId } = useParams(),
    role = useSession((s) => s.role);
  const [params] = useSearchParams();
  useSyncExternalStore(subscribeInputs, inputVersion, inputVersion);
  const snapshots = useSnapshots((s) => s.snapshots), reviews = useSnapshots((s) => s.reviews);
  const projectId = project?.id ?? id ?? '';
  const requested = params.get('snapshot') ?? undefined;
  const [entryError, setEntryError] = useState<string | null>(null);
  useEffect(() => {
    if (!['BUSINESS', 'DEVELOPER', 'APPROVER'].includes(role)) return;
    try {
      const entry = receiveStudioEntry(projectId, snapshots, reviews, requested);
      setEntryError(entry.state === 'INVALID' ? 'The selected review does not match a saved evaluation. Select a valid saved version in Energy Studio.' : null);
    } catch (error) { setEntryError(error instanceof Error ? error.message : 'The selected scenario could not be loaded.'); }
  }, [projectId, snapshots, reviews, requested, role]);
  if (entryError) return <EmptyState title="Review selected scenario" body={entryError} action={<ButtonLink to={`/app/projects/${projectId}/studio`}>Energy Studio</ButtonLink>} />;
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
