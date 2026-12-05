import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { MessageSquareText } from 'lucide-react';
import { useT } from '@/i18n';
import { SimulationBanner } from '../evidence/SimulationBanner';
import { GuidedTour } from './GuidedTour';
import { RoleGuard } from './RoleGuard';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

/** Shared shell (§4.1): sidebar, top bar, demo banner, Copilot trigger slot. */
export function AppShell() {
  const t = useT();
  const { pathname } = useLocation();
  const [drawer, setDrawer] = useState(false);
  const fullBleed = pathname === '/app/explore' || pathname === '/regional/map';

  useEffect(() => setDrawer(false), [pathname]);

  return (
    <div className="flex h-full bg-canvas">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[200] focus:rounded-lg focus:bg-ink focus:px-3 focus:py-2 focus:text-white">
        Skip to content
      </a>
      <aside className="no-print hidden w-[244px] shrink-0 border-r border-border bg-surface lg:block">
        <Sidebar />
      </aside>
      {drawer && (
        <div className="fixed inset-0 z-[90] lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setDrawer(false)} />
          <aside className="absolute inset-y-0 left-0 w-[264px] bg-surface shadow-[var(--shadow-pop)]">
            <Sidebar onNavigate={() => setDrawer(false)} />
          </aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar onMenu={() => setDrawer(true)} />
        <main id="main" className={fullBleed ? 'relative min-h-0 flex-1' : 'min-h-0 flex-1 overflow-y-auto'}>
          <RoleGuard>
            {fullBleed ? (
              <Outlet />
            ) : (
              <div className="mx-auto w-full max-w-[1320px] px-4 py-6 sm:px-6 lg:px-8">
                <SimulationBanner kind="demo" className="no-print mb-5">
                  {t('demo.banner')}
                </SimulationBanner>
                <Outlet />
              </div>
            )}
          </RoleGuard>
        </main>
      </div>
      {!fullBleed && (
        <button
          type="button"
          disabled
          title="Copilot drawer is provided by Package 04 at integration"
          className="no-print fixed bottom-5 right-5 z-40 inline-flex h-11 items-center gap-2 rounded-full border border-border bg-surface px-4 text-[13px] font-medium text-muted shadow-[var(--shadow-pop)]"
        >
          <MessageSquareText size={16} className="text-accent-strong" />
          Copilot <span className="text-[10px] text-subtle">P04</span>
        </button>
      )}
      <GuidedTour />
    </div>
  );
}
