/**
 * Compact single-row header (§4.1): enterprise name + factory selector,
 * language, help menu (guided tour, demo journeys) and account menu (demo
 * role, data freshness, reset). Secondary demo controls live in menus so
 * they never crowd the workspace.
 */
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { BookOpen, Building, ChevronDown, CircleHelp, Compass, Factory as FactoryIcon, Map as MapIcon, Menu as MenuIcon, PlayCircle, RotateCcw, UserRound } from 'lucide-react';
import type { Role } from '@/contracts/domain';
import { homeForRole } from '@/app/navigation';
import { useActiveFactory, useFactories } from '@/features/enterprise/useFactories';
import { ENTERPRISE, SOLAR_LABEL, STATE_LABEL, type Factory } from '@/domain/enterprise/factories';
import { useGis } from '@/stores/gis';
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
  const factories = useFactories();
  const projectFactory = useActiveFactory();
  // A factory route (e.g. Factory 03, which has no project) names its own factory.
  const routeFactoryId = pathname.match(/^\/app\/factories\/([^/]+)/)?.[1];
  const active = (routeFactoryId && factories.find((f) => f.id === routeFactoryId)) || projectFactory;
  const selectFactory = useGis((s) => s.selectFactory);
  const [resetOpen, setResetOpen] = useState(false);
  const business = role === 'BUSINESS' || role === 'APPROVER' || role === 'DEVELOPER';

  /**
   * Switching factory keeps the current section when the target factory has
   * a project; otherwise (demo record) it focuses the factory on the map.
   */
  const switchFactory = (fac: Factory) => {
    selectFactory(fac.id, fac.featureIds[0] ?? null);
    if (!fac.projectId) {
      navigate('/app/explore');
      return;
    }
    setActive(fac.projectId);
    const m = pathname.match(/^\/app\/(?:projects\/[^/]+|factories\/[^/]+)\/(.+)$/);
    if (m) navigate(m[1] === 'studio' ? `/app/factories/${fac.id}/studio` : `/app/projects/${fac.projectId}/${m[1]}`);
  };
  return (
    <header className={cn(mapWorkspace && "solar-topbar", "no-print flex h-14 shrink-0 items-center gap-2 border-b border-border bg-surface px-3 sm:px-5")}>
      <button type="button" className={cn(iconBtn, !mapWorkspace && 'lg:hidden')} onClick={onMenu} aria-label="Open navigation">
        <MenuIcon size={18} />
      </button>

      {business ? (
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="hidden min-w-0 items-center gap-1.5 sm:flex" title={ENTERPRISE.note}>
            <Building size={15} className="shrink-0 text-subtle" aria-hidden="true" />
            <span className="truncate text-[14px] font-semibold text-ink">{ENTERPRISE.name}</span>
            <span className="rounded bg-sim-soft px-1 text-[10px] font-medium text-sim">Demo</span>
            <span className="text-subtle" aria-hidden="true">/</span>
          </span>
          <Menu
            label={t('top.factory')}
            align="start"
            width="w-[min(360px,calc(100vw-80px))]"
            dataTour="factory-switcher"
            triggerClassName="flex h-9 min-w-0 max-w-[min(360px,46vw)] items-center gap-2 rounded-md px-2 text-left hover:bg-surface-sunken"
            trigger={
              <>
                <FactoryIcon size={15} className="shrink-0 text-accent-strong" aria-hidden="true" />
                <span className="min-w-0 truncate text-[14px] font-medium text-ink">{active ? active.code : t('top.noFactory')}</span>
                {active && <span className="hidden shrink-0 text-xs text-subtle md:inline">· {STATE_LABEL[active.state]}</span>}
                <ChevronDown size={15} className="shrink-0 text-subtle" aria-hidden="true" />
              </>
            }
          >
            {(close) => (
              <>
                <MenuLabel>{ENTERPRISE.name} · factories</MenuLabel>
                {factories.map((fac) => (
                  <MenuItem key={fac.id} checked={fac.id === active?.id} hint={`${STATE_LABEL[fac.state]} · ${SOLAR_LABEL[fac.solar]}${fac.provenance === 'SYNTHETIC_DEMO' ? ' · demo record' : ''}`} onSelect={() => (switchFactory(fac), close())}>
                    {fac.code}
                  </MenuItem>
                ))}
                <MenuSeparator />
                <MenuItem icon={<MapIcon size={15} />} onSelect={() => (close(), selectFactory(null), navigate('/app/explore'))}>
                  {t('top.allFactories')}
                </MenuItem>
              </>
            )}
          </Menu>
        </div>
      ) : (
        <span className="truncate text-[14px] font-semibold text-ink">{ROLE_LABELS[role]}</span>
      )}
      {mapWorkspace && <nav aria-label="Workspace" className="solar-workspace-nav">
        <button type="button" onClick={() => navigate('/app/explore')}>Factory map <ChevronDown size={12} /></button>
        <span>/</span>
        <button type="button" disabled={!active} onClick={() => active && navigate(`/app/factories/${active.id}/studio`)}>System design <ChevronDown size={12} /></button>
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
