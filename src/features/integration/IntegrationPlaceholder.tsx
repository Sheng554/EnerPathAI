/**
 * Placeholder for routes owned by other packages (charter: "navigation and
 * role-specific placeholder routes are available for integration"). The
 * owning package replaces the element in src/app/router.tsx; the shell,
 * guard and project context stay unchanged.
 */
import type { ReactNode } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Plug } from 'lucide-react';
import type { ProjectSummary } from '@/contracts/domain';
import { Badge } from '@/components/ui/Badge';
import { Card, CardBody, PageHeader } from '@/components/ui/Card';
import type { PackageId } from '@/app/navigation';

export function IntegrationPlaceholder({
  owner,
  title,
  route,
  frs,
  description,
  contracts,
  children,
}: {
  owner: PackageId;
  title: string;
  route: string;
  frs: string;
  description: string;
  contracts: string[];
  children?: ReactNode;
}) {
  const project = useOutletContext<ProjectSummary | undefined>();
  return (
    <div>
      <PageHeader
        eyebrow={`Integration slot · ${owner}`}
        title={title}
        description={description}
        actions={<Badge tone="info" icon={<Plug size={11} />}>Owned by {owner}</Badge>}
      />
      <Card>
        <CardBody className="grid gap-4 text-[13px] md:grid-cols-3">
          <div>
            <div className="text-xs text-subtle">Route</div>
            <code className="font-mono text-ink">{route}</code>
          </div>
          <div>
            <div className="text-xs text-subtle">Requirements</div>
            <div className="text-ink">{frs}</div>
          </div>
          <div>
            <div className="text-xs text-subtle">Project context (from P01)</div>
            <div className="text-ink">{project ? `${project.id} · scenario ${project.selectedScenarioId || '—'}` : 'Not project-scoped'}</div>
          </div>
          <div className="md:col-span-3">
            <div className="mb-1 text-xs text-subtle">Shared contracts available</div>
            <div className="flex flex-wrap gap-1.5">
              {contracts.map((c) => (
                <code key={c} className="rounded-md bg-surface-sunken px-1.5 py-0.5 font-mono text-xs text-ink">
                  {c}
                </code>
              ))}
            </div>
          </div>
        </CardBody>
      </Card>
      {children && <div className="mt-5">{children}</div>}
    </div>
  );
}
