import { NavLink, useLocation } from 'react-router-dom';
import { Leaf } from 'lucide-react';
import { navForRole, type NavItem } from '@/app/navigation';
import { useT } from '@/i18n';
import { useProjects } from '@/stores/projects';
import { useSession } from '@/stores/session';
import { cn } from '../ui/cn';

export function hrefFor(item: NavItem, activeProjectId: string | null): string {
  if (!item.projectScoped) return item.path;
  return activeProjectId ? `/app/projects/${activeProjectId}/${item.path}` : `/app/pick/${item.path}`;
}

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const t = useT();
  const role = useSession((s) => s.role);
  const activeProjectId = useProjects((s) => s.activeProjectId);
  const { pathname } = useLocation();
  const items = navForRole(role);
  const sections: { id: NavItem['section']; label: string }[] = [
    { id: 'workspace', label: t('nav.section.workspace') },
    { id: 'project', label: t('nav.section.project') },
    { id: 'account', label: t('nav.section.account') },
  ];

  return (
    <nav aria-label="Main" className="flex h-full flex-col">
      <NavLink to="/" className="flex items-center gap-2.5 px-5 pb-5 pt-5" onClick={onNavigate}>
        <span className="grid h-8 w-8 place-items-center rounded-[9px] bg-ink text-accent">
          <Leaf size={17} strokeWidth={2.4} />
        </span>
        <span className="leading-tight">
          <span className="block text-[15px] font-semibold text-ink">{t('app.name')}</span>
          <span className="block text-[11px] text-muted">{t('app.tagline')}</span>
        </span>
      </NavLink>
      <div className="flex-1 space-y-5 overflow-y-auto px-3 pb-4">
        {sections.map((sec) => {
          const list = items.filter((i) => i.section === sec.id);
          if (!list.length) return null;
          return (
            <div key={sec.id}>
              <div className="px-2 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-subtle">{sec.label}</div>
              <ul className="space-y-0.5">
                {list.map((item) => {
                  const href = hrefFor(item, activeProjectId);
                  const active =
                    item.path === '/app'
                      ? pathname === '/app'
                      : item.projectScoped
                        ? pathname.includes(`/${item.path}`) && (pathname.startsWith('/app/projects/') || pathname.startsWith('/app/pick/'))
                        : pathname === item.path || pathname.startsWith(`${item.path}/`);
                  const Icon = item.icon;
                  return (
                    <li key={item.key}>
                      <NavLink
                        to={href}
                        onClick={onNavigate}
                        aria-current={active ? 'page' : undefined}
                        className={cn(
                          'group flex items-center gap-2.5 rounded-[9px] px-2.5 py-2 text-[13.5px] transition-colors',
                          active ? 'bg-accent-soft font-medium text-ink' : 'text-muted hover:bg-surface-sunken hover:text-ink',
                        )}
                      >
                        <Icon size={17} className={active ? 'text-accent-strong' : 'text-subtle group-hover:text-ink'} aria-hidden="true" />
                        <span className="flex-1 truncate">{t(item.labelKey)}</span>
                        {item.owner !== 'P01' && <span className="text-[10px] text-subtle" title={`Owned by ${item.owner}`}>{item.owner}</span>}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
      <div className="border-t border-border px-5 py-3 text-[11px] leading-snug text-subtle">
        Prototype · local fixtures only
        <br />
        ENERPATH-FIXTURE-1.0.0
      </div>
    </nav>
  );
}
