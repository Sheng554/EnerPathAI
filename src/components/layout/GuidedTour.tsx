/**
 * Guided tour (§6.01): highlights real working controls, supports
 * next/back/skip/restart and never approves anything on the user's behalf.
 */
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Compass, X } from 'lucide-react';
import { useT } from '@/i18n';
import { useProjects } from '@/stores/projects';
import { useSession } from '@/stores/session';
import { Button } from '../ui/Button';

interface TourStep {
  route: string;
  target: string;
  title: string;
  body: string;
}

export const TOUR_STEPS: TourStep[] = [
  {
    route: '/app/explore',
    target: '[data-tour="map"]',
    title: 'Explore Johor',
    body: 'Your account-focused GIS workspace. Opens fitted to your active account’s site and industrial park boundary; use Project Focus, Johor overview or the top-right profile menu to switch accounts.',
  },
  {
    route: '/app/explore',
    target: '[data-tour="layers"]',
    title: 'Layers and boundaries',
    body: 'Toggle OSM buildings, mapped industrial parks, Johor districts and your account’s amber assets. Official JS-SEZ polygons and spatial solar rasters are marked unavailable rather than fabricated.',
  },
  {
    route: '/app/projects/PROJ-A/assessment',
    target: '[data-tour="stepper"]',
    title: 'Smart Assessment',
    body: 'Six steps with save-and-resume. Required fields depend on mode — Future Development never needs a bill.',
  },
  {
    route: '/app/projects/PROJ-A/assessment',
    target: '[data-tour="questions"]',
    title: 'Adaptive questions',
    body: 'Missing high-impact inputs are ranked with the reason and affected pathways. You can answer “I don’t know” without fabricating a value.',
  },
  {
    route: '/app/projects/PROJ-A/assessment/review',
    target: '[data-tour="evidence-table"]',
    title: 'Evidence review',
    body: 'Every material input shows provenance and quality. Corrections keep the original value. Pathway results appear once inputs are ready.',
  },
  {
    route: '/app/projects/PROJ-A/assessment/review',
    target: '[data-tour="role-switcher"]',
    title: 'Account, role and demo menu',
    body: 'Open the top-right profile menu to switch accounts, preview demo roles, see data freshness or reset the demo. Role switching previews permissions; it is not sign-in security.',
  },
];

export function GuidedTour() {
  const t = useT();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const active = useSession((s) => s.tourActive);
  const stepIdx = useSession((s) => s.tourStep);
  const setStep = useSession((s) => s.setTourStep);
  const end = useSession((s) => s.endTour);
  const setActiveProject = useProjects((s) => s.setActive);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const step = TOUR_STEPS[stepIdx];

  useEffect(() => {
    if (!active || !step) return;
    if (step.route.includes('PROJ-A')) setActiveProject('PROJ-A');
    if (pathname !== step.route) navigate(step.route);
  }, [active, step, pathname, navigate, setActiveProject]);

  useEffect(() => {
    if (!active || !step) return;
    let raf = 0;
    const measure = () => {
      const el = document.querySelector(step.target);
      setRect(el ? el.getBoundingClientRect() : null);
      raf = window.setTimeout(measure, 400) as unknown as number;
    };
    measure();
    return () => clearTimeout(raf);
  }, [active, step, pathname]);

  if (!active || !step) return null;
  const last = stepIdx === TOUR_STEPS.length - 1;

  return (
    <>
      {rect && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-[150] rounded-xl ring-4 ring-accent ring-offset-2 ring-offset-transparent transition-all"
          style={{ left: rect.left - 4, top: rect.top - 4, width: rect.width + 8, height: rect.height + 8 }}
        />
      )}
      <div role="dialog" aria-label="Guided tour" className="fixed bottom-5 left-5 z-[160] w-[min(360px,calc(100vw-40px))] rounded-2xl border border-border bg-surface p-4 shadow-[var(--shadow-pop)]">
        <div className="mb-2 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-accent-strong">
            <Compass size={14} /> {t('top.guidedTour')} · {stepIdx + 1}/{TOUR_STEPS.length}
          </span>
          <button type="button" onClick={end} aria-label={t('common.skip')} className="rounded p-1 text-muted hover:bg-surface-sunken">
            <X size={15} />
          </button>
        </div>
        <h3 className="text-[15px] font-semibold text-ink">{step.title}</h3>
        <p className="mt-1 text-[13px] text-muted">{step.body}</p>
        {!rect && <p className="mt-2 text-xs text-warning">Control not visible on this screen size — continue with Next.</p>}
        <div className="mt-4 flex items-center justify-between gap-2">
          <div className="flex gap-1">
            <Button size="sm" variant="ghost" onClick={end}>
              {t('common.skip')}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setStep(0)}>
              Restart
            </Button>
          </div>
          <div className="flex gap-1.5">
            <Button size="sm" disabled={stepIdx === 0} onClick={() => setStep(stepIdx - 1)}>
              {t('common.back')}
            </Button>
            <Button size="sm" variant="primary" onClick={() => (last ? end() : setStep(stepIdx + 1))}>
              {last ? 'Finish' : t('common.next')}
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
