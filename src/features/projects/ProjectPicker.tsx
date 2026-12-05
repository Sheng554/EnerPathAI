import { useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Factory, LandPlot } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/Card';
import { EmptyState } from '@/components/feedback/States';
import { ButtonLink } from '@/components/ui/Button';
import { SOLAR_LABEL, STATE_LABEL } from '@/domain/enterprise/factories';
import { useFactories } from '@/features/enterprise/useFactories';
import { useProjects } from '@/stores/projects';

/**
 * Shown for factory-scoped routes without a selected factory (§4.1). Lists
 * the enterprise's factories, not internal projects: PROJ-C is Factory 01's
 * simulated installed history and is reached through Factory 01.
 */
export function ProjectPicker({ title, description }: { title?: string; description?: string }) {
  const { section } = useParams();
  const navigate = useNavigate();
  const setActive = useProjects((s) => s.setActive);
  const factories = useFactories().filter((f) => f.projectId);
  const target = section ?? 'assessment';

  return (
    <div>
      <PageHeader eyebrow="Choose a factory" title={title ?? 'Select a factory to continue'} description={description ?? 'This page works on one factory at a time. Pick one here or on the factory map. No random demo data is loaded.'} />
      {factories.length === 0 ? (
        <EmptyState title="No factories yet" body="Open the factory map or start from the demo launcher." action={<ButtonLink to="/app/explore" variant="primary">Open factory map</ButtonLink>} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {factories.map((fac) => {
            const Icon = fac.state === 'PLANNED' ? LandPlot : Factory;
            // Monitoring lives on the factory's installed-history record when it has one.
            const projectId = target === 'monitor' && fac.historyProjectIds[0] ? fac.historyProjectIds[0] : fac.projectId!;
            return (
              <Card key={fac.id} className="p-0">
                <button
                  type="button"
                  className="flex w-full items-start gap-3 p-4 text-left hover:bg-surface-sunken"
                  onClick={() => {
                    setActive(projectId);
                    navigate(target === 'studio' ? `/app/factories/${fac.id}/studio` : `/app/projects/${projectId}/${target}`);
                  }}
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-strong">
                    <Icon size={19} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs text-subtle">{fac.code}</span>
                    <span className="block truncate text-sm font-semibold text-ink">{fac.name}</span>
                    <span className="mt-1.5 flex flex-wrap gap-1">
                      <Badge tone={fac.state === 'PLANNED' ? 'info' : 'accent'}>{STATE_LABEL[fac.state]}</Badge>
                      <Badge>{SOLAR_LABEL[fac.solar]}</Badge>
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
