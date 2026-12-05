/**
 * Compact single-row header (§4.1): enterprise name and workspace navigation,
 * language, help menu (guided tour, demo journeys) and account menu (demo
 * role, data freshness, reset). Secondary demo controls live in menus so
 * they never crowd the workspace.
 */
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, BookOpen, CircleHelp, Compass, Menu as MenuIcon, PlayCircle, RotateCcw, UserRound } from 'lucide-react';
import type { Role } from '@/contracts/domain';
import { homeForRole } from '@/app/navigation';
import { useActiveFactory, useFactories } from '@/features/enterprise/useFactories';
import { ENTERPRISE } from '@/domain/enterprise/factories';
import { useGis } from '@/stores/gis';
import { useFormat, useT } from '@/i18n';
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
  const factories = useFactories();
  const projectFactory = useActiveFactory();
  const selectedFactoryId = useGis((s) => s.selectedFactoryId);
  // A factory route (e.g. Factory 03, which has no project) names its own factory.
  const routeFactoryId = pathname.match(/^\/app\/factories\/([^/]+)/)?.[1];
  const mapFactory = pathname === '/app/explore' ? factories.find((f) => f.id === selectedFactoryId) : null;
  const active = (routeFactoryId && factories.find((f) => f.id === routeFactoryId)) || mapFactory || projectFactory;
  const [resetOpen, setResetOpen] = useState(false);
  const business = role === 'BUSINESS' || role === 'APPROVER' || role === 'DEVELOPER';

  return (
    <header className={cn(mapWorkspace && "solar-topbar", "no-print flex h-14 shrink-0 items-center gap-2 border-b border-border bg-surface px-3 sm:px-5")}>
      <button type="button" className={cn(iconBtn, !mapWorkspace && 'lg:hidden')} onClick={onMenu} aria-label="Open navigation">
        <MenuIcon size={18} />
      </button>

      {business ? (
        <div className="flex min-w-0 items-center">
          <button
            type="button"
            className="flex min-w-0 items-center gap-2 rounded-md px-1.5 py-1 hover:bg-surface-sunken"
            aria-label={`Back from ${ENTERPRISE.name}`}
            title="Back"
            onClick={() => ((window.history.state?.idx ?? 0) > 0 ? navigate(-1) : navigate(homeForRole(role)))}
          >
            <ArrowLeft size={17} className="shrink-0 text-ink" aria-hidden="true" />
            <span className="truncate text-[15px] font-medium text-ink">{ENTERPRISE.name}</span>
          </button>
        </div>
      ) : (
        <span className="truncate text-[14px] font-semibold text-ink">{ROLE_LABELS[role]}</span>
      )}
      {mapWorkspace && <nav aria-label="Workspace" className="solar-workspace-nav">
        <button type="button" onClick={() => navigate('/app/explore')}>Factory map</button>
        <span>/</span>
        <button type="button" disabled={!active} onClick={() => active && navigate(`/app/factories/${active.id}/studio`)}>{active ? `${active.code} · System design` : 'System design'}</button>
      </nav>}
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
