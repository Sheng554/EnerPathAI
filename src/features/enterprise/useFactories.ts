/**
 * Account-scoped factory list for the single enterprise workspace, plus the
 * factory that owns the active project (so PROJ-C resolves to Factory 01).
 */
import { useMemo } from 'react';
import { centroid } from '@/domain/geometry/polygon';
import { factoriesForAccount, factoryForProject, type Factory } from '@/domain/enterprise/factories';
import { useProjects } from '@/stores/projects';
import { useSession } from '@/stores/session';

export function useFactories(): Factory[] {
  const role = useSession((s) => s.role);
  const userProjects = useProjects((s) => s.userProjects);
  const archivedIds = useProjects((s) => s.archivedIds);
  return useMemo(
    () =>
      factoriesForAccount(
        role,
        userProjects
          .filter((p) => !archivedIds.includes(p.id))
          .map((p) => ({ id: p.id, siteId: p.siteId, name: p.name, mode: p.mode, anchor: p.polygon?.length ? centroid(p.polygon) : null })),
      ),
    [role, userProjects, archivedIds],
  );
}

export function useActiveFactory(): Factory | null {
  const factories = useFactories();
  const activeProjectId = useProjects((s) => s.activeProjectId);
  return useMemo(() => factoryForProject(factories, activeProjectId), [factories, activeProjectId]);
}
