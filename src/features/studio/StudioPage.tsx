/**
 * P03 Energy Studio (Project A first workflow):
 * original factory → select pathway → proposed panels → synchronised 3D +
 * SVG Roof Plan → valid/invalid drag → numeric capacity in whole panels.
 */
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Box, Columns2, Factory, Map as MapIcon, Maximize, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen, PanelTop, Redo2, RotateCcw, RotateCw, ScanLine, Undo2, Plus, Minus, ShoppingBag, SunMedium, TriangleAlert } from 'lucide-react';
import type { ProjectSummary } from '@/contracts/domain';
import type { Factory as FactoryRecord } from '@/domain/enterprise/factories';
import { StudioHeader } from '@/features/enterprise/FactoryStudio';
import { services } from '@/services';
import { useAsync } from '@/hooks/useAsync';
import { useFormat } from '@/i18n';
import { Button } from '@/components/ui/Button';
import { cn } from '@/components/ui/cn';
import { ErrorState, Skeleton } from '@/components/feedback/States';
import { SimulationBanner } from '@/components/evidence/SimulationBanner';
import { toSceneModel } from '@/features/gis/buildingModel';
import { capacityKwp, checkLayout, maxPanelsFromOrigin, panelsForCapacity, rows } from './layout';
import RoofPlan from './RoofPlan';
import { useStudio, type PathwayKind, type StudioPathway } from './studioStore';
import { Tabs } from '@/components/ui/Tabs';
import { BlockersTab, FinanceTab, OwnershipControl, PolicyTab, RoadmapTab, type StudioTab } from './StudioTabs';
import { AssumptionsPanel, ChangeExplanationPanel, VersionsPanel, effectiveAssumptions } from './StudioPanels';

const StudioTimeline = lazy(() => import('./StudioTimeline'));
import type { CameraView } from './StudioScene';

const StudioScene = lazy(() => import('./StudioScene'));

function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

const KIND: Record<string, PathwayKind> = { 'P-LOAN': 'ROOFTOP_OWNED', 'P-CASH': 'ROOFTOP_OWNED', 'P-PPA': 'ROOFTOP_PPA', 'P-GET': 'PROCUREMENT' };
type ViewMode = 'split' | '3d' | 'plan';

export default function StudioPage({ project: projectProp, factory = null }: { project?: ProjectSummary; factory?: FactoryRecord | null }) {
  const outlet = useOutletContext<ProjectSummary | undefined>();
  const project = projectProp ?? outlet!;
  const f = useFormat();
  const geo = useAsync((_s) => services.getSiteGeometry(project.siteId), [project.siteId]);
  const paths = useAsync((_s) => services.getPathways(project.id), [project.id]);
  const model = useMemo(() => (geo.data ? toSceneModel(geo.data) : null), [geo.data]);
  const webgl = useMemo(hasWebGL, []);
  // 3D-first: a large viewport by default; Split and Roof Plan are optional.
  const [view, setView] = useState<ViewMode>(webgl ? '3d' : 'plan');
  // On narrow screens the panels start collapsed so the viewport leads.
  const wide = typeof window === 'undefined' || window.matchMedia?.('(min-width: 1024px)').matches !== false;
  const [showPaths, setShowPaths] = useState(wide);
  const [showInspector, setShowInspector] = useState(wide);
  const [cam, setCam] = useState<CameraView>('iso');
  const [nonce, setNonce] = useState(0);
  const [showUsable, setShowUsable] = useState(true);
  const [showDims, setShowDims] = useState(true);
  const [showObstacles, setShowObstacles] = useState(true);
  const [shellFailed, setShellFailed] = useState(false);
  // Tab choice is view state only: switching never touches the scenario, layout or revision (FR-058).
  const [tab, setTab] = useState<StudioTab>('inspector');
  // FR-054: before/after shares the same canvas, so the camera is preserved.
  const [showBefore, setShowBefore] = useState(false);
  const [stagePv, setStagePv] = useState<boolean | null>(null);
  const onStagePv = useCallback((v: boolean | null) => setStagePv(v), []);
  const hideProposed = showBefore || stagePv === false;

  const st = useStudio();
  // Undo / redo shortcuts (FR-053); ignored while typing in a field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
      if (!(e.ctrlKey || e.metaKey)) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) { e.preventDefault(); useStudio.getState().undo(); }
      else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); useStudio.getState().redo(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    if (model && geo.data) st.init(project.id, model, geo.data.moduleW);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model, project.id]);

  const pathways: StudioPathway[] = useMemo(
    () =>
      (paths.data ?? []).map((p) => ({
        id: p.id,
        label: p.label,
        kind: KIND[p.id] ?? 'ROOFTOP_OWNED',
        canonicalPanels: KIND[p.id] === 'PROCUREMENT' ? 0 : (geo.data?.proposedPanelCount ?? 0),
      })),
    [paths.data, geo.data],
  );

  if (geo.status === 'error') return <ErrorState error={geo.error} onRetry={geo.reload} />;
  if (!model || !geo.data || st.projectId !== project.id) return <Skeleton className="m-3 h-[640px]" />;

  const layout = st.layout;
  const check = layout ? checkLayout(model, layout) : null;
  const panels = layout?.panelCount ?? 0;
  const designKwp = capacityKwp(panels, st.moduleW);
  const maxPanels = layout ? maxPanelsFromOrigin(model, layout) : 0;
  const ev = st.evaluation;
  const evCurrent = ev.revision === st.revision;
  const res = evCurrent && (ev.status === 'fixture' || ev.status === 'computed') ? ev.result : null;

  const kpiSub = res ? 'Evaluated' : statusSub(ev.status, evCurrent);
  const assumptionsNow = effectiveAssumptions(st.assumptionBase, st.overrides);
  const capex = assumptionsNow.capexRmPerKwp ?? null;
  const specYield = assumptionsNow.specificYield ?? null;
  return (
    <div className="flex h-full min-h-0 flex-col gap-2 overflow-y-auto p-2 sm:p-3">
      <StudioHeader factory={factory} fallbackName={project.name}>
        <span className="rounded-full bg-surface-sunken px-2.5 py-1 text-xs text-muted">
          {st.pathway ? `Draft · ${st.pathway.id}` : 'Original factory'} · revision {st.revision}
        </span>
        <Button size="sm" variant="secondary" icon={<Undo2 size={14} />} onClick={st.undo} disabled={st.past.length === 0} title="Undo (Ctrl+Z)">Undo</Button>
        <Button size="sm" variant="secondary" icon={<Redo2 size={14} />} onClick={st.redo} disabled={st.future.length === 0} title="Redo (Ctrl+Y)">Redo</Button>
        <Button size="sm" variant="secondary" icon={<RotateCcw size={14} />} onClick={st.resetDraft} disabled={!st.pathway}>
          Reset draft
        </Button>
      </StudioHeader>

      {/* KPI strip: geometry capacity always; evaluated KPIs only for the current revision */}
      <section aria-label="Scenario results" className="grid shrink-0 grid-cols-3 gap-1.5 lg:grid-cols-6">
        <Kpi label="Design capacity (geometry)" value={`${f.number(designKwp, 1)} kWp`} sub={`${f.number(panels)} × ${st.moduleW} W panels`} />
        <Kpi label="Annual generation" value={res ? f.kwh(res.annualGenerationKwh.value) : '—'} sub={kpiSub} muted={!res} />
        <Kpi label="Upfront" value={res ? f.rm(res.upfrontRm.value, 0) : '—'} sub={kpiSub} muted={!res} />
        <Kpi label="Annual net cash flow" value={res ? f.rm(res.annualNetRm.value, 0) : '—'} sub={kpiSub} muted={!res} />
        <Kpi label="Physical on-site renewable share" value={res ? f.pct(res.renewableSharePct.value, 1) : '—'} sub={res && (res.contractualClaimPct?.value ?? 0) > 0 ? `${f.pct(res.contractualClaimPct!.value, 1)} conditional contractual claim · certificate review required` : kpiSub} muted={!res} />
        <Kpi label="Screening" value={res ? res.screening.replace(/_/g, ' ') : '—'} sub={res ? `${ev.status === 'computed' ? 'Computed' : 'Fixture'} · rev ${ev.revision}` : kpiSub} muted={!res} />
      </section>
      {evCurrent && ev.status === 'unsupported' && (
        <SimulationBanner kind="warning" className="shrink-0">
          <strong>Unsupported / awaiting evaluation.</strong> This draft (revision {st.revision}) has no supported typed evaluation. Earlier results are not shown as if they were recalculated.
        </SimulationBanner>
      )}
      {st.tenure !== 'RECORDED' && (
        <SimulationBanner kind="warning" className="shrink-0">
          <strong>Ownership what-if: {st.tenure === 'RENTED_NO_CONSENT' ? 'rented, no owner consent' : 'rented, simulated consent'}.</strong>{' '}
          {layout ? 'The proposed array is shown as conditional. ' : ''}This changes the evaluation only; the saved draft and the actual consent record are unchanged.
        </SimulationBanner>
      )}
      {evCurrent && ev.status === 'error' && <SimulationBanner kind="warning" className="shrink-0">Evaluation failed: {ev.note}. The draft is kept; approval stays unavailable.</SimulationBanner>}

      <div className="flex min-h-[520px] flex-1 gap-2 max-lg:flex-col">
        {/* Pathways (collapsible) */}
        {showPaths && (
          <aside id="studio-pathways" aria-label="Pathways" className="flex shrink-0 flex-col gap-2 overflow-y-auto rounded-[var(--radius-card)] border border-border bg-surface p-3 lg:w-[248px]">
            <div className="flex items-center justify-between">
              <h2 className="text-[11px] font-semibold uppercase tracking-wide text-subtle">Pathways</h2>
              <button type="button" aria-label="Hide pathways panel" onClick={() => setShowPaths(false)} className="grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-surface-sunken">
                <PanelLeftClose size={15} />
              </button>
            </div>
            <PathCard active={!st.pathway} icon={<Factory size={16} />} title="Original baseline" body="Existing factory, no proposed assets." onClick={() => st.selectPathway(null)} />
            {paths.status === 'loading' && <Skeleton className="h-24" />}
            {pathways.map((p, i) => (
              <PathCard
                key={p.id}
                active={st.pathway?.id === p.id}
                icon={p.kind === 'PROCUREMENT' ? <ShoppingBag size={16} /> : <SunMedium size={16} />}
                title={`Top ${i + 1} · ${p.id}`}
                body={p.label}
                tag={p.kind === 'ROOFTOP_PPA' ? 'Rooftop PV · provider-owned (PPA)' : p.kind === 'PROCUREMENT' ? 'Contract only · no panels' : 'Rooftop PV · owned'}
                onClick={() => st.selectPathway(p)}
              />
            ))}
          </aside>
        )}

        {/* Viewport: 3D by default; Split and Roof Plan are optional */}
        <section aria-label="Site views" className="order-first flex min-h-[460px] min-w-0 flex-1 lg:order-none flex-col overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface">
          <div className="flex flex-wrap items-center gap-1.5 border-b border-border px-2 py-1.5">
            <PanelToggle open={showPaths} onClick={() => setShowPaths((v) => !v)} label="Pathways" controls="studio-pathways" side="left" />
            <span className="mx-0.5 h-5 w-px bg-border" />
            <Seg active={view === '3d'} onClick={() => setView('3d')} disabled={!webgl} icon={<Box size={14} />} label="3D" />
            <Seg active={view === 'split'} onClick={() => setView('split')} disabled={!webgl} icon={<Columns2 size={14} />} label="Split" />
            <Seg active={view === 'plan'} onClick={() => setView('plan')} icon={<MapIcon size={14} />} label="Roof Plan" />
            <span className="mx-0.5 h-5 w-px bg-border" />
            <Seg active={showBefore} onClick={() => setShowBefore(true)} disabled={!st.pathway} icon={<Factory size={14} />} label="Before" />
            <Seg active={!showBefore} onClick={() => setShowBefore(false)} icon={<SunMedium size={14} />} label="After" />
            {view !== 'plan' && (
              <>
                <span className="mx-0.5 h-5 w-px bg-border" />
                {(
                  [
                    ['iso', 'Fit building', <Maximize size={14} key="i" />],
                    ['top', 'Top', <PanelTop size={14} key="t" />],
                    ['front', 'Front', <ScanLine size={14} key="f" />],
                  ] as const
                ).map(([k, label, icon]) => (
                  <Seg key={k} active={cam === k} onClick={() => (setCam(k), setNonce((n) => n + 1))} icon={icon} label={label} />
                ))}
              </>
            )}
            <span className="flex-1" />
            <Toggle on={showUsable} onClick={() => setShowUsable((v) => !v)} label="Usable zone" />
            <Toggle on={showDims} onClick={() => setShowDims((v) => !v)} label="Dimensions" />
            <Toggle on={showObstacles} onClick={() => setShowObstacles((v) => !v)} label="Obstacles" />
            <span className="mx-0.5 h-5 w-px bg-border" />
            <PanelToggle open={showInspector} onClick={() => setShowInspector((v) => !v)} label="Inspector" controls="studio-inspector" side="right" />
          </div>
          {!webgl && <SimulationBanner kind="offline" className="m-2">3D needs WebGL, which is unavailable here. The Roof Plan offers the same editing.</SimulationBanner>}
          {shellFailed && <SimulationBanner kind="offline" className="m-2">The Hi3D building model could not load; a simple block is shown. Geometry and editing are unaffected.</SimulationBanner>}
          <div className={cn('grid min-h-0 flex-1', view === 'split' ? 'grid-rows-2 xl:grid-cols-2 xl:grid-rows-1' : 'grid-cols-1')}>
            {view !== 'plan' && webgl && (
              <div className="relative min-h-[300px]">
                <Suspense fallback={<Skeleton className="absolute inset-4" />}>
                  <StudioScene model={model} view={cam} nonce={nonce} showUsable={showUsable} showObstacles={showObstacles} showDims={showDims} hideProposed={hideProposed} onShellError={() => setShellFailed(true)} />
                </Suspense>
                <span className="pointer-events-none absolute bottom-2 left-2 max-w-[calc(100%-16px)] truncate rounded-full bg-surface/90 px-2.5 py-1 text-[11px] text-ink shadow-card">
                  {model.width} × {model.depth} × {model.height} m · drag the array to move it · schematic demo site, AI-generated Hi3D shell (not a survey)
                </span>
              </div>
            )}
            {view !== '3d' && (
              <div className={cn('relative min-h-[300px]', view === 'split' && 'border-t border-border xl:border-l xl:border-t-0')}>
                <RoofPlan model={model} hideProposed={hideProposed} />
              </div>
            )}
          </div>
          {hideProposed && st.pathway && (
            <div className="border-t border-border bg-surface-sunken px-3 py-1.5 text-[12px] text-muted" role="status">
              {showBefore ? `Before: the original factory (revision ${st.revision} baseline view). Same camera; switch to After to see the ${st.pathway.id} draft.` : 'Stage view: the proposed PV is not yet installed at this projected stage.'}
            </div>
          )}
          {st.rejection && (
            <div role="alert" className="flex items-start gap-2 border-t border-border bg-danger-soft px-3 py-2 text-[13px] text-danger">
              <TriangleAlert size={15} className="mt-0.5 shrink-0" /> {st.rejection}
            </div>
          )}
        </section>

        {/* Inspector (collapsible) */}
        {showInspector && (
          <aside id="studio-inspector" aria-label="Inspector" className="shrink-0 space-y-3 overflow-y-auto rounded-[var(--radius-card)] border border-border bg-surface p-3.5 lg:w-[340px]">
            <div className="flex items-center justify-between">
              <h2 className="text-[11px] font-semibold uppercase tracking-wide text-subtle">Scenario panels</h2>
              <button type="button" aria-label="Hide inspector panel" onClick={() => setShowInspector(false)} className="grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-surface-sunken">
                <PanelRightClose size={15} />
              </button>
            </div>
            <Tabs
              label="Scenario panels"
              value={tab}
              onChange={setTab}
              className="-mx-1 overflow-x-auto [&>button]:px-2"
              tabs={[
                { value: 'inspector', label: 'Inspector' },
                { value: 'policy', label: 'Policy' },
                { value: 'finance', label: 'Finance' },
                { value: 'blockers', label: 'Blockers', count: res ? res.blockers.length : undefined },
                { value: 'roadmap', label: 'Roadmap' },
                { value: 'assumptions', label: 'Assumptions', count: Object.keys(st.overrides).length || undefined },
                { value: 'versions', label: 'Versions' },
              ]}
            />
            <div role="tabpanel" aria-label={tab} className="space-y-3">
            {tab === 'policy' && <PolicyTab projectId={project.id} />}
            {tab === 'finance' && <FinanceTab projectId={project.id} pathway={st.pathway} />}
            {tab === 'blockers' && <BlockersTab pathways={pathways} />}
            {tab === 'roadmap' && <RoadmapTab projectId={project.id} />}
            {tab === 'assumptions' && <AssumptionsPanel />}
            {tab === 'versions' && <VersionsPanel projectId={project.id} projectName={factory?.name ?? project.name} />}
            {tab === 'inspector' && (<>
            {!st.pathway && <p className="text-[13px] text-muted">Original factory. Select a pathway to add proposed assets.</p>}
            {st.pathway?.kind === 'PROCUREMENT' && (
              <p className="text-[13px] text-muted">
                {st.pathway.id} is a contractual green-electricity route: certificates and a supply contract, with no physical change to the factory. No panels are drawn.
              </p>
            )}
            {layout && check && (
              <>
                <dl className="divide-y divide-border text-[13px]">
                  <Row k="Object" v={`PV-ARRAY-A1 · ${st.pathway?.kind === 'ROOFTOP_PPA' ? 'provider-owned' : 'proposed'}`} />
                  {st.tenure !== 'RECORDED' && <Row k="Installation status" v="Conditional · owner consent" good={false} />}
                  <Row k="Panels" v={`${f.number(panels)} (${layout.columns} × ${rows(layout)} grid)`} />
                  <Row k="Module rating" v={`${st.moduleW} W (ASSUME-01)`} />
                  <Row k="DC capacity" v={`${f.number(designKwp, 1)} kWp`} />
                  <Row k="Origin (NW corner)" v={`${layout.originX.toFixed(1)} m E, ${layout.originZ.toFixed(1)} m S`} />
                  <Row k="Tilt / azimuth" v="~10° / facing south (illustrative)" />
                  <Row k="Placement" v={check.valid ? 'Valid · inside usable roof' : 'Invalid'} good={check.valid} />
                  <Row k="Cost estimate" v={capex ? `${f.rm(designKwp * capex, 0)} (${f.number(capex)} RM/kWp)` : 'Unknown'} />
                  <Row k="Est. yield (year 1)" v={specYield ? `${f.kwh(designKwp * specYield)} (${f.number(specYield)} kWh/kWp)` : 'Unknown'} />
                  <Row k="Source" v="Studio layout on GEOM-A · ASSUME-01" />
                </dl>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Edit array">
                  <Button size="sm" variant="secondary" icon={<Plus size={13} />} onClick={() => st.addRow()}>Add row</Button>
                  <Button size="sm" variant="secondary" icon={<Minus size={13} />} onClick={() => st.removeRow()} disabled={rows(layout) <= 1}>Remove row</Button>
                  <Button size="sm" variant="secondary" icon={<RotateCw size={13} />} onClick={() => st.rotate()}>Rotate 90°</Button>
                </div>
                <p className="text-[11px] text-subtle">Rotate re-arranges the block (columns ↔ rows); module tilt and azimuth assumptions are unchanged, so yield per kWp is unchanged.</p>
                <CapacityEditor
                  key={`${st.revision}-${panels}`}
                  panels={panels}
                  moduleW={st.moduleW}
                  maxPanels={maxPanels}
                  onApply={(n) => st.commitLayout({ ...layout, panelCount: n }, `A ${n}-panel array does not fit from the current origin.`)}
                />
              </>
            )}
            <div className="rounded-lg border border-border bg-surface-sunken p-3 text-[12px] text-muted">
              <div className="font-medium text-ink">Evaluation</div>
              {!evCurrent || ev.status === 'pending' ? (
                <p>Recalculating revision {st.revision}…</p>
              ) : ev.status === 'fixture' ? (
                <p>Canonical fixture result for {ev.result?.scenarioId}, revision {ev.revision}. Matches the unedited scenario only.</p>
              ) : ev.status === 'computed' ? (
                <p>Computed from the current panel layout and scenario inputs, revision {ev.revision}. Policy screening remains preliminary.</p>
              ) : ev.status === 'unsupported' ? (
                <p>Unsupported / awaiting evaluation (revision {ev.revision}). {ev.note}</p>
              ) : ev.status === 'error' ? (
                <p>Failed: {ev.note}</p>
              ) : (
                <p>Not evaluated.</p>
              )}
            </div>
            <ChangeExplanationPanel />
            <OwnershipControl />
            </>)}
            </div>
          </aside>
        )}
      </div>
      <Suspense fallback={<Skeleton className="h-40 shrink-0" />}>
        <StudioTimeline future={project.mode === 'FUTURE'} onStagePv={onStagePv} />
      </Suspense>
    </div>
  );
}

function statusSub(s: string, current: boolean) {
  if (!current || s === 'pending') return 'Recalculating…';
  if (s === 'unsupported') return 'Unsupported / awaiting evaluation';
  if (s === 'error') return 'Evaluation failed';
  return 'Not evaluated';
}

function Kpi({ label, value, sub, muted }: { label: string; value: string; sub: string; muted?: boolean }) {
  return (
    <div className="min-w-0 rounded-[var(--radius-card)] border border-border bg-surface px-3 py-2.5">
      <div className="text-[11px] text-subtle">{label}</div>
      <div className={cn('mt-0.5 break-words text-[15px] font-semibold [overflow-wrap:anywhere] sm:text-[17px]', muted ? 'text-subtle' : 'text-ink')}>{value}</div>
      <div className={cn('text-[11px]', sub.startsWith('Unsupported') ? 'text-warning' : 'text-muted')}>{sub}</div>
    </div>
  );
}

function PathCard({ active, icon, title, body, tag, onClick }: { active: boolean; icon: React.ReactNode; title: string; body: string; tag?: string; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick} className={cn('w-full rounded-xl border p-3 text-left transition-colors', active ? 'border-accent bg-accent-soft' : 'border-border hover:bg-surface-sunken')}>
      <div className="flex items-center gap-2 text-[13px] font-semibold text-ink">
        {icon}
        {title}
      </div>
      <p className="mt-1 text-[12px] leading-snug text-muted">{body}</p>
      {tag && <span className="mt-1.5 inline-block rounded-full bg-surface-sunken px-2 py-0.5 text-[11px] text-muted">{tag}</span>}
    </button>
  );
}

function Seg({ active, onClick, icon, label, disabled }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string; disabled?: boolean }) {
  return (
    <button type="button" aria-pressed={active} disabled={disabled} onClick={onClick} className={cn('inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12px] disabled:opacity-40', active ? 'bg-ink text-white' : 'text-muted hover:bg-surface-sunken')}>
      {icon}
      {label}
    </button>
  );
}

function PanelToggle({ open, onClick, label, controls, side }: { open: boolean; onClick: () => void; label: string; controls: string; side: 'left' | 'right' }) {
  const Icon = side === 'left' ? (open ? PanelLeftClose : PanelLeftOpen) : open ? PanelRightClose : PanelRightOpen;
  return (
    <button type="button" aria-expanded={open} aria-controls={controls} onClick={onClick} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12px] text-muted hover:bg-surface-sunken hover:text-ink">
      <Icon size={14} aria-hidden="true" />
      {label}
    </button>
  );
}

function Toggle({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={cn('rounded-md px-2 py-1 text-[12px]', on ? 'bg-accent-soft text-accent-strong' : 'text-muted hover:bg-surface-sunken')}>
      {label}
    </button>
  );
}

function Row({ k, v, good }: { k: string; v: string; good?: boolean }) {
  return (
    <div className="flex justify-between gap-2 py-1.5">
      <dt className="text-muted">{k}</dt>
      <dd className={cn('text-right font-medium', good === false ? 'text-danger' : good ? 'text-success' : 'text-ink')}>{v}</dd>
    </div>
  );
}

function CapacityEditor({ panels, moduleW, maxPanels, onApply }: { panels: number; moduleW: number; maxPanels: number; onApply: (n: number) => void }) {
  const [kwp, setKwp] = useState(String(capacityKwp(panels, moduleW)));
  const req = Number(kwp);
  const r = panelsForCapacity(req, moduleW, maxPanels);
  const changed = r.panels !== panels;
  return (
    <form
      noValidate
      className="space-y-2 rounded-lg border border-border p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (r.panels > 0 && changed) onApply(r.panels);
      }}
    >
      <label htmlFor="cap-kwp" className="block text-[12px] font-medium text-ink">
        Capacity (kWp, whole panels)
      </label>
      <div className="flex gap-2">
        <input
          id="cap-kwp"
          type="number"
          inputMode="decimal"
          min={0}
          step="any"
          value={kwp}
          onChange={(e) => setKwp(e.target.value)}
          className="h-9 w-full rounded-md border border-border-strong bg-surface px-2 text-sm"
        />
        <Button type="submit" size="sm" variant="primary" disabled={!changed || r.panels === 0}>
          Apply
        </Button>
      </div>
      <p className="text-[11px] text-muted" aria-live="polite">
        {kwp === '' || !Number.isFinite(req)
          ? 'Enter a capacity.'
          : r.panels === 0
            ? 'Below one panel; enter at least ' + moduleW / 1000 + ' kWp.'
            : `${r.panels} panels = ${r.achievableKwp} kWp${!r.exact ? ` (achievable; ${req} kWp is not a whole number of ${moduleW} W panels)` : ''}${r.clamped ? ` · limited to ${maxPanels} panels that fit from this origin` : ''}.`}
      </p>
    </form>
  );
}
