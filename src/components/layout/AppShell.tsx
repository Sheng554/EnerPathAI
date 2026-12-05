import { lazy, Suspense, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { FlaskConical, X } from 'lucide-react';
import { useT } from '@/i18n';
import { useSession } from '@/stores/session';
import { cn } from '../ui/cn';
import { GuidedTour } from './GuidedTour';
import { RoleGuard } from './RoleGuard';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
const P04Copilot = lazy(() => import('@/features/p04/Copilot'));

/**
 * Shared shell (§4.1): sidebar (collapsible rail on desktop, drawer on
 * mobile), compact top bar, one concise prototype notice, Copilot trigger.
 */
export function AppShell() {
  const t = useT();
  const { pathname } = useLocation();
  const role = useSession((s) => s.role);
  const [drawer, setDrawer] = useState(false);
  const collapsed = useSession((s) => s.sidebarCollapsed);
  const setCollapsed = useSession((s) => s.setSidebarCollapsed);
  const noticeDismissed = useSession((s) => s.noticeDismissed);
  const dismissNotice = useSession((s) => s.dismissNotice);
  // P04 pages expose the same notice through their compact Demo mode indicator.
  // Other members' pages keep the existing shell notice.
  const financeHeaderNotice = /^\/app\/projects\/[^/]+\/(finance|adoption|monitor(?:\/review\/[^/]+)?|reports)\/?$/.test(pathname)
    || /^\/shared(?:\/[^/]+)?\/?$/.test(pathname);
  // Map and Studio are full-bleed workspaces: the viewport gets the screen.
  const fullBleed = pathname === '/app/explore' || pathname === '/regional/map' || /^\/app\/(projects|factories)\/[^/]+\/studio$/.test(pathname);

  useEffect(() => setDrawer(false), [pathname]);
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setDrawer(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [drawer]);

  return (
    <div className={cn("flex h-full bg-canvas", fullBleed && "solar-workspace")}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[200] focus:rounded-lg focus:bg-ink focus:px-3 focus:py-2 focus:text-white">
        Skip to content
      </a>
      <aside className={cn('no-print hidden shrink-0 border-r border-border bg-surface transition-[width] duration-200', !fullBleed && 'lg:block', collapsed ? 'w-[64px]' : 'w-[240px]')}>
        <Sidebar collapsed={collapsed} onToggleCollapsed={() => setCollapsed(!collapsed)} />
      </aside>
      {drawer && (
        <div className={cn('fixed inset-0 z-[90]', !fullBleed && 'lg:hidden')} role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setDrawer(false)} />
          <aside className="absolute inset-y-0 left-0 w-[272px] max-w-[85vw] bg-surface shadow-[var(--shadow-pop)]">
            <button type="button" onClick={() => setDrawer(false)} aria-label="Close navigation" className="absolute right-2 top-3 z-10 grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-surface-sunken">
              <X size={17} />
            </button>
            <Sidebar onNavigate={() => setDrawer(false)} />
          </aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar onMenu={() => setDrawer(true)} mapWorkspace={fullBleed} />
        <main id="main" className={fullBleed ? 'relative min-h-0 flex-1' : 'min-h-0 flex-1 overflow-y-auto pb-24'}>
          <RoleGuard>
            {fullBleed ? (
              <Outlet />
            ) : (
              <div className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
                {!noticeDismissed && !financeHeaderNotice && (
                  <div role="note" className="no-print mb-6 flex items-center gap-2.5 rounded-xl border border-border bg-surface px-3.5 py-2 text-[12.5px] text-muted">
                    <FlaskConical size={14} className="shrink-0 text-sim" aria-hidden="true" />
                    <span className="min-w-0 flex-1">{t('demo.banner')}</span>
                    <button type="button" onClick={dismissNotice} aria-label="Dismiss notice" className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-subtle hover:bg-surface-sunken hover:text-ink">
                      <X size={14} />
                    </button>
                  </div>
                )}
                <Outlet />
              </div>
            )}
          </RoleGuard>
        </main>
      </div>
      {!fullBleed && (
        <Suspense fallback={null}><P04Copilot key={`${role}:${pathname.match(/^\/app\/projects\/([^/]+)/)?.[1] ?? 'none'}`} /></Suspense>
      )}
      <GuidedTour />
    </div>
  );
}
