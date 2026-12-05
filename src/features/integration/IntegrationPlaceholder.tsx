/**
 * Placeholder for routes owned by other packages. The owning package replaces
 * the element in src/app/router.tsx; the shell, guard and project context stay
 * unchanged.
 *
 * Developer metadata (owner, requirement IDs, route, shared contracts) is kept
 * as props for code navigation and documented in docs/p01-handoff.md, but is
 * intentionally NOT rendered: end users only see a clean "coming soon" state.
 */
import type { ReactNode } from 'react';
import { useOutletContext } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import { Hourglass } from 'lucide-react';
import type { ProjectSummary } from '@/contracts/domain';
import { PageHeader } from '@/components/ui/Card';
import type { PackageId } from '@/app/navigation';

export interface PlaceholderMeta {
  owner: PackageId;
  route: string;
  frs: string;
  contracts: string[];
}

export function IntegrationPlaceholder({
  title,
  description,
  highlights = [],
  icon: Icon = Hourglass,
  children,
}: PlaceholderMeta & {
  title: string;
  description: string;
  highlights?: string[];
  icon?: LucideIcon;
  children?: ReactNode;
}) {
  const project = useOutletContext<ProjectSummary | undefined>();
  return (
    <div>
      <PageHeader eyebrow={project?.name} title={title} description={description} />
      {children ?? (
        <section className="rounded-[var(--radius-card)] border border-border bg-surface px-6 py-12 text-center shadow-card">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-accent-soft text-accent-strong">
            <Icon size={22} aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-[15px] font-semibold text-ink">{title} is on its way</h2>
          <p className="mx-auto mt-1.5 max-w-md text-[13px] text-muted">This module isn't available in this preview yet. Your project, assessment and evidence are saved and will carry over.</p>
          {highlights.length > 0 && (
            <ul className="mx-auto mt-6 grid max-w-xl gap-2 text-left text-[13px] sm:grid-cols-2">
              {highlights.map((h) => (
                <li key={h} className="flex items-start gap-2 rounded-lg bg-surface-sunken px-3 py-2 text-ink">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent-strong" aria-hidden="true" />
                  {h}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
