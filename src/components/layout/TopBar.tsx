/**
 * Compact single-row header (§4.1): project switcher with subtle mode,
 * language, help menu (guided tour, demo journeys) and account menu (demo
 * role, data freshness, reset). Secondary demo controls live in menus so
 * they never crowd the workspace.
 */
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { BookOpen, ChevronDown, CircleHelp, Compass, FolderKanban, Menu as MenuIcon, PlayCircle, RotateCcw, UserRound } from 'lucide-react';
import type { Role } from '@/contracts/domain';
import { homeForRole } from '@/app/navigation';
import { useActiveProject } from '@/features/projects/useProjectList';
import { useFormat, useT } from '@/i18n';
import { useProjects } from '@/stores/projects';
import { ROLE_LABELS, useSession, type Lang } from '@/stores/session';
import { Menu, MenuItem, MenuLabel, MenuSeparator } from '../ui/Menu';
import { cn } from '../ui/cn';
import { ResetDemoDialog } from './ResetDemoDialog';

const iconBtn = 'grid h-9 w-9 place-items-center rounded-md text-muted hover:bg-surface-sunken hover:text-ink';

/** Data as-of date of the canonical dataset; shown inside the account menu. */
const DATA_AS_OF = '2026-12-05';

function initials(role: Role) {
  return ROLE_LABELS[role]
    .split(/[\s/]+/)
    .filter((w) => /^[A-Z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0])
    .join('');
}

export function TopBar({ onMenu, mapWorkspace = false }: { onMenu: () => void; mapWorkspace?: boolean }) {
  const t = useT();
  const f = useFormat();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const role = useSession((s) => s.role);
  const lang = useSession((s) => s.lang);
  const setRole = useSession((s) => s.setRole);
  const setLang = useSession((s) => s.setLang);
  const startTour = useSession((s) => s.startTour);
  const setActive = useProjects((s) => s.setActive);
  const { project, projects } = useActiveProject();
  const [resetOpen, setResetOpen] = useState(false);
  const business = role === 'BUSINESS' || role === 'APPROVER' || role === 'DEVELOPER';

  const switchProject = (id: string | null) => {
    setActive(id);
    if (!id) return;
    const m = pathname.match(/^\/app\/projects\/[^/]+\/(.+)$/);
    if (m) navigate(`/app/projects/${id}/${m[1]}`);
  };

  return (
    <header className="no-print flex h-14 shrink-0 items-center gap-2 border-b border-border bg-surface px-3 sm:px-5">
      <button type="button" className={cn(iconBtn, !mapWorkspace && 'lg:hidden')} onClick={onMenu} aria-label="Open navigation">
        <MenuIcon size={18} />
      </button>

      {business ? (
        <Menu
          label={t('top.project')}
          align="start"
          width="w-[min(340px,calc(100vw-80px))]"
          dataTour="project-switcher"
          triggerClassName="flex h-9 min-w-0 max-w-[min(420px,52vw)] items-center gap-2 rounded-md px-2.5 text-left hover:bg-surface-sunken"
          trigger={
            <>
              <span className="min-w-0">
                <span className="block truncate text-[14px] font-semibold text-ink">{project?.name ?? t('top.noProject')}</span>
              </span>
              {project && <span className="hidden shrink-0 text-xs text-subtle md:inline">· {t(`mode.${project.mode}` as const)}</span>}
              <ChevronDown size={15} className="shrink-0 text-subtle" aria-hidden="true" />
            </>
          }
        >
          {(close) => (
            <>
              <MenuLabel>{t('nav.projects')}</MenuLabel>
              {projects.map((p) => (
                <MenuItem key={p.id} checked={p.id === project?.id} hint={`${t(`mode.${p.mode}` as const)} · ${p.siteLabel}`} onSelect={() => (switchProject(p.id), close())}>
                  {p.name}
                </MenuItem>
              ))}
              <MenuSeparator />
              <MenuItem icon={<FolderKanban size={15} />} onSelect={() => (close(), navigate('/app/projects'))}>
                {t('top.allProjects')}
              </MenuItem>
            </>
          )}
        </Menu>
      ) : (
        <span className="truncate text-[14px] font-semibold text-ink">{ROLE_LABELS[role]}</span>
      )}

      <div className="ml-auto flex shrink-0 items-center gap-0.5">
        <label className="relative">
          <span className="sr-only">{t('top.language')}</span>
          <select
            value={lang}
            onChange={(e) => setLang(e.target.value as Lang)}
            className="h-9 cursor-pointer appearance-none rounded-md bg-transparent px-2.5 text-[13px] font-medium text-muted hover:bg-surface-sunken hover:text-ink focus:outline-none"
          >
            <option value="en">EN</option>
            <option value="ms">BM</option>
          </select>
        </label>

        <Menu label={t('top.help')} triggerClassName={iconBtn} trigger={<CircleHelp size={18} aria-hidden="true" />}>
          {(close) => (
            <>
              <MenuItem icon={<Compass size={15} />} hint="Walk through the key screens" onSelect={() => (close(), startTour())}>
                {t('top.guidedTour')}
              </MenuItem>
              <MenuItem icon={<PlayCircle size={15} />} hint="Existing, future, installed, regional" onSelect={() => (close(), navigate('/demo'))}>
                {t('top.demoJourneys')}
              </MenuItem>
              <MenuSeparator />
              <div className="flex gap-2.5 px-3 py-2 text-xs text-muted">
                <BookOpen size={14} className="mt-0.5 shrink-0 text-subtle" aria-hidden="true" />
                <span>Every figure shows whether it is verified, estimated, assumed or missing. Click a badge to see its source.</span>
              </div>
            </>
          )}
        </Menu>

        <Menu
          label={t('top.account')}
          dataTour="role-switcher"
          width="w-72"
          triggerClassName="ml-1 grid h-8 w-8 place-items-center rounded-full bg-ink text-[11px] font-semibold text-accent ring-offset-2 hover:ring-2 hover:ring-border-strong"
          trigger={<span aria-hidden="true">{initials(role) || <UserRound size={15} />}</span>}
        >
          {(close) => (
            <>
              <div className="border-b border-border px-3 pb-2.5 pt-1.5">
                <div className="truncate text-[13px] font-semibold text-ink">{ROLE_LABELS[role]}</div>
                <div className="text-xs text-muted">
                  {t('top.dataNote')} · {f.date(DATA_AS_OF)}
                </div>
              </div>
              <MenuLabel>{t('top.switchRole')}</MenuLabel>
              <div className="max-h-[40vh] overflow-y-auto">
                {(Object.keys(ROLE_LABELS) as Role[]).map((r) => (
                  <MenuItem
                    key={r}
                    checked={r === role}
                    onSelect={() => {
                      close();
                      if (r === role) return;
                      setRole(r);
                      navigate(homeForRole(r));
                    }}
                  >
                    {ROLE_LABELS[r]}
                  </MenuItem>
                ))}
              </div>
              <p className="px-3 pb-1 pt-0.5 text-[11px] text-subtle">
                Role switching previews permissions; it is not sign-in security.
              </p>
              <MenuSeparator />
              <MenuItem icon={<RotateCcw size={15} />} danger onSelect={() => (close(), setResetOpen(true))}>
                {t('top.resetDemo')}…
              </MenuItem>
            </>
          )}
        </Menu>
      </div>
      <ResetDemoDialog open={resetOpen} onClose={() => setResetOpen(false)} />
    </header>
  );
}
