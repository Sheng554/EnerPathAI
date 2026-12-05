import { useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Building2, Factory, LandPlot } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/Card';
import { EmptyState, LoadingBlock } from '@/components/feedback/States';
import { ButtonLink } from '@/components/ui/Button';
import { useT } from '@/i18n';
import { useProjects } from '@/stores/projects';
import { useProjectList } from './useProjectList';

/** Shown for project-scoped routes without a selected project (§4.1). */
export function ProjectPicker({ title, description }: { title?: string; description?: string }) {
  const t = useT();
  const { section } = useParams();
  const navigate = useNavigate();
  const setActive = useProjects((s) => s.setActive);
  const { projects, status } = useProjectList();
  const target = section ?? 'assessment';

  return (
    <div>
      <PageHeader eyebrow="Choose a project" title={title ?? 'Select a project to continue'} description={description ?? 'Project-scoped pages need a selected project. No random demo data is loaded.'} />
      {status === 'loading' ? (
        <LoadingBlock />
      ) : projects.length === 0 ? (
        <EmptyState title="No projects yet" body="Create a project or start from the demo launcher." action={<ButtonLink to="/demo" variant="primary">Open demo launcher</ButtonLink>} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => {
            const Icon = p.mode === 'FUTURE' ? LandPlot : p.status === 'SIMULATED_INSTALLED' ? Building2 : Factory;
            return (
              <Card key={p.id} className="p-0">
                <button
                  type="button"
                  className="flex w-full items-start gap-3 p-4 text-left hover:bg-surface-sunken"
                  onClick={() => {
                    setActive(p.id);
                    navigate(`/app/projects/${p.id}/${target}`);
                  }}
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-strong">
                    <Icon size={19} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs text-subtle">{p.siteLabel}</span>
                    <span className="block truncate text-sm font-semibold text-ink">{p.name}</span>
                    <span className="mt-1.5 flex flex-wrap gap-1">
                      <Badge tone={p.mode === 'FUTURE' ? 'info' : 'accent'}>{t(`mode.${p.mode}` as const)}</Badge>
                      <Badge>{p.lifecycleStage}</Badge>
                    </span>
                  </span>
                  <ArrowRight size={16} className="mt-1 text-subtle" />
                </button>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
