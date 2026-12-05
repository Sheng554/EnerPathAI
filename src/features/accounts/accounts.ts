/**
 * 1:1 demo account mapping over canonical and user-created projects.
 * Keeps canonical project IDs, fixtures and total project count unchanged.
 */
import type { ProjectSummary } from '@/contracts/domain';

export const DEFAULT_ACCOUNT_PROJECT_ID = 'PROJ-A';

export interface DemoAccount {
  accountId: string;
  projectId: string;
  accountName: string;
  subtitle: string;
  badge: string;
}

const CANONICAL_ACCOUNTS: Record<string, Omit<DemoAccount, 'projectId'>> = {
  'PROJ-A': {
    accountId: 'ACC-A',
    accountName: 'Kulai Precision Sdn Bhd',
    subtitle: 'Existing SME · i-Park@Indahpura',
    badge: 'Existing',
  },
  'PROJ-B': {
    accountId: 'ACC-B',
    accountName: 'Sedenak Future Holdings',
    subtitle: 'Future plot · IBTEC Sedenak',
    badge: 'Future',
  },
  'PROJ-C': {
    accountId: 'ACC-C',
    accountName: 'Kulai Precision (Installed)',
    subtitle: 'Monitored PV · i-Park@Indahpura',
    badge: 'Installed',
  },
};

export function accountForProject(project: ProjectSummary): DemoAccount {
  const canonical = CANONICAL_ACCOUNTS[project.id];
  if (canonical) return { ...canonical, projectId: project.id };
  return {
    accountId: `ACC-${project.id}`,
    projectId: project.id,
    accountName: project.name,
    subtitle: `${project.mode === 'FUTURE' ? 'Future' : 'Existing'} · ${project.siteLabel}`,
    badge: 'Custom',
  };
}
