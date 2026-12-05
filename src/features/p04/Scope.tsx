import { Fragment, type ReactNode } from 'react';
import { useOutletContext, useParams } from 'react-router-dom';
import { useSession } from '@/stores/session';
import type { ProjectSummary } from '@/contracts/domain';
import { EmptyState } from '@/components/feedback/States';
import './workspace.css';
/** Remount local forms on access-context changes; shared shell and project selection stay P01-owned. */
export function P04Scope({ children }: { children: ReactNode }) {
  const project = useOutletContext<ProjectSummary | undefined>(),
    { id, shareId, eventId } = useParams(),
    role = useSession((s) => s.role);
  if (project?.isUserCreated)
    return (
      <EmptyState
        title="No evaluated P04 scenario yet"
        body="Complete the assessment and connect a saved evaluation before starting finance or adoption workflows."
      />
    );
  return (
    <Fragment key={`${id ?? shareId}:${eventId ?? ''}:${role}`}>
      <div className="p04-workspace">{children}</div>
    </Fragment>
  );
}
