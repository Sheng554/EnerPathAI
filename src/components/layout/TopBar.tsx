import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Compass, Languages, Menu, RotateCcw, UserRound } from 'lucide-react';
import type { Role } from '@/contracts/domain';
import { homeForRole } from '@/app/navigation';
import { useActiveProject } from '@/features/projects/useProjectList';
import { useT } from '@/i18n';
import { useProjects } from '@/stores/projects';
import { ROLE_LABELS, useSession, type Lang } from '@/stores/session';
import { DataFreshness } from '../evidence/DataFreshness';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { ResetDemoDialog } from './ResetDemoDialog';

const selectCls =
  'h-9 rounded-[9px] border border-border bg-surface px-2.5 text-[13px] text-ink hover:border-border-strong focus:border-accent-strong focus:outline-none';

export function TopBar({ onMenu }: { onMenu: () => void }) {
  const t = useT();
  const navigate = useNavigate();
  const role = useSession((s) => s.role);
  const lang = useSession((s) => s.lang);
  const setRole = useSession((s) => s.setRole);
  const setLang = useSession((s) => s.setLang);
  const startTour = useSession((s) => s.startTour);
  const setActive = useProjects((s) => s.setActive);
  const { project, projects } = useActiveProject();
  const [resetOpen, setResetOpen] = useState(false);
  const business = role === 'BUSINESS' || role === 'APPROVER' || role === 'DEVELOPER';

  return (
    <header className="no-print flex h-14 shrink-0 items-center gap-2 border-b border-border bg-surface px-3 sm:px-4">
      <button type="button" className="rounded-lg p-2 text-muted hover:bg-surface-sunken lg:hidden" onClick={onMenu} aria-label="Open navigation">
        <Menu size={18} />
      </button>

      {business && (
        <label className="flex min-w-0 items-center gap-2">
          <span className="sr-only">{t('top.project')}</span>
          <select
            data-tour="project-switcher"
            className={`${selectCls} max-w-[46vw] truncate sm:max-w-[320px]`}
            value={project?.id ?? ''}
            onChange={(e) => {
              const id = e.target.value || null;
              setActive(id);
              if (id) {
                const m = window.location.pathname.match(/^\/app\/projects\/[^/]+\/(.+)$/);
                if (m) navigate(`/app/projects/${id}/${m[1]}`);
              }
            }}
          >
            <option value="">{t('top.noProject')}</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.id} · {p.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {project && (
        <Badge tone={project.mode === 'FUTURE' ? 'info' : 'accent'} className="hidden md:inline-flex">
          {t(`mode.${project.mode}` as const)}
        </Badge>
      )}
      <Badge tone="sim" title="All data synthetic">
        {t('demo.badge')}
      </Badge>
      <div className="hidden xl:block">
        <DataFreshness observedAt="2026-12-05" mode="FIXTURE" today="2026-12-05" />
      </div>

      <div className="ml-auto flex items-center gap-1.5">
        <Button size="sm" variant="ghost" icon={<Compass size={15} />} onClick={startTour} className="hidden md:inline-flex">
          {t('top.guidedTour')}
        </Button>
        <label className="hidden items-center gap-1 sm:flex">
          <Languages size={15} className="text-subtle" aria-hidden="true" />
          <span className="sr-only">{t('top.language')}</span>
          <select className={selectCls} value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
            <option value="en">EN</option>
            <option value="ms">BM</option>
          </select>
        </label>
        <label className="flex items-center gap-1" data-tour="role-switcher">
          <UserRound size={15} className="hidden text-subtle sm:block" aria-hidden="true" />
          <span className="sr-only">{t('top.role')}</span>
          <select
            className={`${selectCls} max-w-[150px] sm:max-w-none`}
            value={role}
            aria-describedby="role-note"
            onChange={(e) => {
              const r = e.target.value as Role;
              setRole(r);
              navigate(homeForRole(r));
            }}
          >
            {(Object.keys(ROLE_LABELS) as Role[]).map((r) => (
              <option key={r} value={r}>
                Demo: {ROLE_LABELS[r]}
              </option>
            ))}
          </select>
          <span id="role-note" className="sr-only">
            Prototype role switcher — not production authentication.
          </span>
        </label>
        <Button size="sm" variant="ghost" icon={<RotateCcw size={15} />} onClick={() => setResetOpen(true)} aria-label={t('top.resetDemo')}>
          <span className="hidden lg:inline">{t('top.resetDemo')}</span>
        </Button>
      </div>
      <ResetDemoDialog open={resetOpen} onClose={() => setResetOpen(false)} />
    </header>
  );
}
