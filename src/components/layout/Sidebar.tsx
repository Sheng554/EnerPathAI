/**
 * Role- and project-aware sidebar (FR-001, §4.1). Workspace items are always
 * visible; planning / policy & finance / operations groups collapse, with the
 * group containing the active route expanded automatically. Desktop can
 * switch to an icon-only rail; mobile uses the drawer in AppShell.
 */
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { NAV_GROUPS, isNavActive, navForRole, type NavGroupId, type NavItem } from '@/app/navigation';
import { useT } from '@/i18n';
import { useProjects } from '@/stores/projects';
import { useSession } from '@/stores/session';
import { BrandMark } from '../brand/BrandMark';
import { cn } from '../ui/cn';

export function hrefFor(item: NavItem, activeProjectId: string | null): string {
  if (!item.projectScoped) return item.path;
  return activeProjectId ? `/app/projects/${activeProjectId}/${item.path}` : `/app/pick/${item.path}`;
}

export function Sidebar({ onNavigate, collapsed = false, onToggleCollapsed }: { onNavigate?: () => void; collapsed?: boolean; onToggleCollapsed?: () => void }) {
  const t = useT();
  const role = useSession((s) => s.role);
  const activeProjectId = useProjects((s) => s.activeProjectId);
  const { pathname } = useLocation();
  const items = navForRole(role);
  const activeKey = items.find((i) => isNavActive(i, pathname))?.key ?? null;
  const activeGroup = items.find((i) => i.key === activeKey)?.group ?? null;
  const [open, setOpen] = useState<Partial<Record<NavGroupId, boolean>>>({});

  // Auto-expand the group that contains the current route.
  useEffect(() => {
    if (activeGroup) setOpen((o) => (o[activeGroup] ? o : { ...o, [activeGroup]: true }));
  }, [activeGroup]);

  const link = (item: NavItem, nested = false) => {
    const active = item.key === activeKey;
    const Icon = item.icon;
    const label = t(item.labelKey);
    return (
      <li key={item.key}>
        <Link
          to={hrefFor(item, activeProjectId)}
          onClick={onNavigate}
          aria-current={active ? 'page' : undefined}
          title={collapsed ? label : undefined}
          aria-label={collapsed ? label : undefined}
          className={cn(
            'group relative flex items-center gap-2.5 rounded-md text-[13.5px] transition-colors',
            collapsed ? 'h-10 w-10 justify-center' : cn('py-[7px] pr-2.5', nested ? 'pl-[30px]' : 'pl-2.5'),
            active ? 'bg-accent-soft font-medium text-ink' : 'text-muted hover:bg-surface-sunken hover:text-ink',
          )}
        >
          {active && !collapsed && <span aria-hidden="true" className="absolute inset-y-1.5 left-0 w-[3px] rounded-full bg-accent-strong" />}
          <Icon size={nested ? 16 : 17} className={cn('shrink-0', active ? 'text-accent-strong' : 'text-subtle group-hover:text-ink')} aria-hidden="true" />
          {!collapsed && <span className="truncate">{label}</span>}
        </Link>
      </li>
    );
  };

  const groups = NAV_GROUPS.map((g) => ({ ...g, list: items.filter((i) => i.group === g.id) })).filter((g) => g.list.length);
  const main = groups.filter((g) => g.id !== 'account');
  const account = groups.find((g) => g.id === 'account');

  return (
    <nav aria-label="Main" className="flex h-full flex-col">
      <div className={cn('flex h-14 shrink-0 items-center border-b border-border', collapsed ? 'justify-center px-2' : 'px-4')}>
        <Link to="/app/explore" onClick={onNavigate} aria-label={t('app.name')} className="rounded-lg">
          <BrandMark compact={collapsed} />
        </Link>
      </div>

      <div className={cn('flex-1 overflow-y-auto py-3', collapsed ? 'px-2' : 'px-3')}>
        {main.map((g, gi) => {
          if (collapsed) {
            return (
              <ul key={g.id} className={cn('flex flex-col items-center gap-1', gi > 0 && 'mt-2 border-t border-border pt-2')} aria-label={t(g.labelKey)}>
                {g.list.map((i) => link(i))}
              </ul>
            );
          }
          if (!g.collapsible) {
            return (
              <div key={g.id} className={gi > 0 ? 'mt-4' : undefined}>
                <div className="px-2.5 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-subtle">{t(g.labelKey)}</div>
                <ul className="space-y-0.5">{g.list.map((i) => link(i))}</ul>
              </div>
            );
          }
          const isOpen = !!open[g.id];
          const containsActive = g.id === activeGroup;
          const panelId = `nav-group-${g.id}`;
          return (
            <div key={g.id} className="mt-1 first:mt-0">
              {gi === 1 && <div className="mx-2.5 mb-2 mt-3 h-px bg-border" aria-hidden="true" />}
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpen((o) => ({ ...o, [g.id]: !isOpen }))}
                className={cn(
                  'flex w-full items-center gap-2 rounded-md px-2.5 py-[7px] text-left text-[13px] font-medium transition-colors hover:bg-surface-sunken',
                  containsActive && !isOpen ? 'text-ink' : 'text-muted',
                )}
              >
                <span className="flex-1 truncate">{t(g.labelKey)}</span>
                {containsActive && !isOpen && <span className="h-1.5 w-1.5 rounded-full bg-accent-strong" aria-hidden="true" />}
                <ChevronDown size={15} className={cn('shrink-0 text-subtle transition-transform', isOpen && 'rotate-180')} aria-hidden="true" />
              </button>
              {isOpen && (
                <ul id={panelId} className="mt-0.5 space-y-0.5">
                  {g.list.map((i) => link(i, true))}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      <div className={cn('shrink-0 border-t border-border py-2', collapsed ? 'px-2' : 'px-3')}>
        {account && <ul className={cn(collapsed && 'flex flex-col items-center')}>{account.list.map((i) => link(i))}</ul>}
        {onToggleCollapsed && (
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label={collapsed ? t('nav.expand') : t('nav.collapse')}
            title={collapsed ? t('nav.expand') : t('nav.collapse')}
            className={cn(
              'mt-1 flex items-center gap-2.5 rounded-md text-[13px] text-muted hover:bg-surface-sunken hover:text-ink',
              collapsed ? 'mx-auto h-10 w-10 justify-center' : 'w-full px-2.5 py-[7px]',
            )}
          >
            {collapsed ? <PanelLeftOpen size={17} aria-hidden="true" /> : <PanelLeftClose size={17} aria-hidden="true" />}
            {!collapsed && <span>{t('nav.collapse')}</span>}
          </button>
        )}
      </div>
    </nav>
  );
}
