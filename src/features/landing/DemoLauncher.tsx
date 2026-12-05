/**
 * Demo launcher (FR-108/109/110): each journey loads its canonical project
 * and role in one click; reset needs confirmation; guided tour starts here.
 */
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandMark } from '@/components/brand/BrandMark';
import { ArrowLeft, BarChart3, Building2, Compass, Factory, LandPlot, RotateCcw } from 'lucide-react';
import type { Role } from '@/contracts/domain';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { PageHeader } from '@/components/ui/Card';
import { SimulationBanner } from '@/components/evidence/SimulationBanner';
import { ResetDemoDialog } from '@/components/layout/ResetDemoDialog';
import { ROLE_LABELS, useSession } from '@/stores/session';
import { useGis } from '@/stores/gis';
import { useProjects } from '@/stores/projects';
import { useT } from '@/i18n';

export interface DemoJourney {
  key: string;
  title: string;
  body: string;
  role: Role;
  projectId: string | null;
  to: string;
  icon: typeof Factory;
  tags: string[];
}

export const DEMO_JOURNEYS: DemoJourney[] = [
  {
    key: 'existing',
    title: 'Existing SME factory',
    body: 'A synthetic SME factory at i-Park@Indahpura. Upload the demo TNB bill, review extracted fields and resolve evidence gaps.',
    role: 'BUSINESS',
    projectId: 'PROJ-A',
    to: '/app/projects/PROJ-A/assessment',
    icon: Factory,
    tags: ['Existing business', 'TNB bill'],
  },
  {
    key: 'future',
    title: 'Future development plot',
    body: 'A simulated plot at EBP9 / IBTEC Sedenak. Plan without a bill using low / base / high demand cases.',
    role: 'DEVELOPER',
    projectId: 'PROJ-B',
    to: '/app/projects/PROJ-B/assessment',
    icon: LandPlot,
    tags: ['Future development', 'No bill needed'],
  },
  {
    key: 'installed',
    title: 'Installed system (simulated)',
    body: 'A site with a simulated installed PV system. Predicted vs actual monitoring is kept separate.',
    role: 'BUSINESS',
    projectId: 'PROJ-C',
    to: '/app/projects/PROJ-C/monitor',
    icon: Building2,
    tags: ['Monitoring'],
  },
  {
    key: 'irda',
    title: 'IRDA regional analyst',
    body: 'Aggregated, privacy-safe regional view. No enterprise site is identifiable.',
    role: 'REGIONAL',
    projectId: null,
    to: '/regional',
    icon: BarChart3,
    tags: ['Aggregated data'],
  },
];

export default function DemoLauncher() {
  const t = useT();
  const navigate = useNavigate();
  const setRole = useSession((s) => s.setRole);
  const startTour = useSession((s) => s.startTour);
  const setActive = useProjects((s) => s.setActive);
  const switchGisAccount = useGis((s) => s.switchAccount);
  const [reset, setReset] = useState(false);

  const launch = (j: DemoJourney) => {
    setRole(j.role);
    setActive(j.projectId);
    if (j.projectId) switchGisAccount(j.projectId);
    navigate(j.to);
  };

  return (
    <div className="min-h-full bg-canvas">
      <div className="mx-auto max-w-[1100px] px-5 py-8">
        <div className="mb-6 flex items-center justify-between">
          <Link to="/" aria-label="EnerPath AI home" className="rounded-lg">
            <BrandMark />
          </Link>
          <ButtonLink to="/" variant="ghost" size="sm" icon={<ArrowLeft size={15} />}>
            Home
          </ButtonLink>
        </div>
        <PageHeader
          eyebrow="Demo launcher"
          title="Choose a demo journey"
          description="Each journey opens a sample project with the right role in one click. All data is synthetic."
          actions={
            <>
              <Button
                icon={<Compass size={15} />}
                onClick={() => {
                  setRole('BUSINESS');
                  setActive('PROJ-A');
                  switchGisAccount('PROJ-A');
                  startTour();
                  navigate('/app/explore');
                }}
              >
                {t('top.guidedTour')}
              </Button>
              <Button variant="ghost" icon={<RotateCcw size={15} />} onClick={() => setReset(true)}>
                {t('top.resetDemo')}
              </Button>
            </>
          }
        />
        <div className="grid gap-4 md:grid-cols-2">
          {DEMO_JOURNEYS.map((j) => (
            <button
              key={j.key}
              type="button"
              onClick={() => launch(j)}
              className="group flex flex-col rounded-[var(--radius-card)] border border-border bg-surface p-5 text-left shadow-card transition-colors hover:border-accent-strong focus-visible:border-accent-strong"
              aria-label={`Launch ${j.title}`}
            >
              <div className="flex items-start gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-strong">
                  <j.icon size={20} />
                </span>
                <div className="flex-1">
                  <div className="text-[15px] font-semibold text-ink">{j.title}</div>
                  <div className="text-xs text-subtle">
                    {ROLE_LABELS[j.role]}
                                      </div>
                </div>
              </div>
              <p className="mt-3 text-[13px] leading-relaxed text-muted">{j.body}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {j.tags.map((x) => (
                  <Badge key={x}>{x}</Badge>
                ))}
              </div>
              <span className="mt-4 inline-flex h-9 w-fit items-center rounded-[10px] bg-accent px-3.5 text-[13px] font-medium text-accent-ink group-hover:bg-accent-hover">Launch journey</span>
            </button>
          ))}
        </div>
        <SimulationBanner kind="demo" className="mt-6">
          {t('demo.banner')}
        </SimulationBanner>
      </div>
      <ResetDemoDialog open={reset} onClose={() => setReset(false)} />
    </div>
  );
}
