import { useState } from 'react';
import { FastForward, LoaderCircle, CheckCircle2, AlertTriangle } from 'lucide-react';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { fastTrackBlocker, fastTrackDemoEnabled, runAdoptionFastTrack } from '@/services/p04/demoFastTrack';
import { advanceOperationalDemo, operationalDemoBlocker } from '@/services/p04/operationalDemo';
import type { Workspace } from './ui';
import type { P04Identity } from '@/services/p04/contracts';
import { reportReadiness } from '@/services/p04/reportReadiness';
import { useJourneys } from '@/services/p04/journeys';
import { ReportAvailabilityIcon } from './ReportAvailability';

const sourceFor = (w: Workspace): P04Identity => ({ projectId: w.project.id, scenarioId: w.c.snapshots[0]?.input.scenarioId ?? '', snapshotId: w.snapshotId, revision: w.c.snapshots[0]?.input.revision ?? 0 });

export function FastTrackAdoption({ w }: { w: Workspace }) {
  const [confirm, setConfirm] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(''), [includeMonitoring, setIncludeMonitoring] = useState(true);
  if (!fastTrackDemoEnabled()) return null;
  const source = sourceFor(w), blocker = fastTrackBlocker(source);
  const run = async () => {
    setConfirm(false); setBusy(true); setError('');
    try { await runAdoptionFastTrack(source, true, { includeOperationalMonitoring: includeMonitoring }); }
    catch (caught) { setError(caught instanceof Error ? caught.message : 'Review the current workflow before continuing.'); }
    finally { setBusy(false); }
  };
  return <div className="flex flex-col items-end gap-1">
    <Button size="sm" style={{ borderRadius: 8 }} icon={busy ? <LoaderCircle size={15} className="animate-spin" /> : <FastForward size={15} />} disabled={busy || !!blocker} title={blocker ?? 'Generate simulated business records for this approved version'} aria-describedby={blocker ? 'fast-track-help' : undefined} onClick={() => setConfirm(true)}>{busy ? 'Fast-tracking…' : w.o.demoFastTrack?.status === 'COMPLETED' ? 'Fast-track complete' : 'Fast-track adoption'}</Button>
    {blocker && w.o.demoFastTrack?.status !== 'COMPLETED' && <span id="fast-track-help" className="max-w-64 text-right text-[11px] leading-4 text-muted">{blocker}</span>}
    {error && <p role="alert" className="max-w-sm text-xs text-danger">{error}</p>}
    <Dialog open={confirm} onClose={() => setConfirm(false)} title="Fast-track adoption?" description="Demo only · your internal approval remains unchanged." size="sm" footer={<><Button size="sm" onClick={() => setConfirm(false)}>Cancel</Button><Button size="sm" variant="primary" icon={<FastForward size={15} />} onClick={run}>Run demo workflow</Button></>}>
      <p className="text-sm text-muted">Create simulated property, supplier, funding and implementation records for this approved {w.c.result?.capacityKwp.value ?? 0} kWp plan. Unresolved conditions stop the workflow.</p>
      <p className="mt-3 text-xs text-muted">Installation and commissioning are separate. The saved design, approval and project identity are preserved.</p>
      <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-surface-sunken p-3 text-sm"><input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-accent-strong" checked={includeMonitoring} onChange={(event) => setIncludeMonitoring(event.target.checked)} /><span>Include operational monitoring demonstration<span className="mt-1 block text-xs leading-5 text-muted">Explicitly advance to a compatible future period after commissioning. Incompatible or missing readings keep Outcome verification pending.</span></span></label>
    </Dialog>
  </div>;
}

export function OperationalDemoAction({ w }: { w: Workspace }) {
  const [confirm, setConfirm] = useState(false), [error, setError] = useState('');
  if (!fastTrackDemoEnabled() || !w.o.commissioningEvidence) return null;
  const source = sourceFor(w), blocker = operationalDemoBlocker(source);
  return <div className="flex flex-col items-end gap-1">
    <Button size="sm" style={{ borderRadius: 8 }} icon={<FastForward size={15} />} disabled={!!blocker} title={blocker ?? 'Explicitly load compatible future simulated monitoring records'} onClick={() => setConfirm(true)}>{w.o.demoOperationalReview ? 'Operational demo loaded' : 'Advance to operational review'}</Button>
    {blocker && !w.o.demoOperationalReview && <span className="max-w-72 text-right text-[11px] leading-4 text-muted">{blocker}</span>}
    {error && <p role="alert" className="max-w-sm text-xs text-danger">{error}</p>}
    <Dialog open={confirm} onClose={() => setConfirm(false)} title="Advance to operational review?" description="Load a compatible future simulation. Keep the installed system and approved forecast." size="sm" footer={<><Button size="sm" onClick={() => setConfirm(false)}>Cancel</Button><Button size="sm" variant="primary" onClick={() => { setError(''); try { advanceOperationalDemo(source, true); setConfirm(false); } catch (caught) { setError(caught instanceof Error ? caught.message : 'Compatible observations are required.'); setConfirm(false); } }}>Load operational demo</Button></>}>
      <p className="text-sm text-muted">Adds supported simulated monthly readings dated after commissioning. Existing readings are preserved. This does not change the selected project or install expansion capacity.</p>
    </Dialog>
  </div>;
}

export function FastTrackProgress({ w }: { w: Workspace }) {
  useJourneys((state) => state.rfqs);
  useJourneys((state) => state.proposals);
  const run = w.o.demoFastTrack;
  if (!run) return null;
  const summary = reportReadiness(run.source);
  const Icon = run.status === 'RUNNING' ? LoaderCircle : run.status === 'BLOCKED' ? AlertTriangle : CheckCircle2;
  return <section aria-label="Demo fast-track progress" aria-live="polite" className="rounded-xl border border-border bg-surface px-4 py-3">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="flex items-center gap-2 text-sm font-semibold"><Icon size={17} className={run.status === 'BLOCKED' ? 'text-warning' : run.status === 'RUNNING' ? 'animate-spin text-accent-strong' : 'text-accent-strong'} />{run.status === 'BLOCKED' ? 'Fast-track paused' : run.status === 'COMPLETED' ? 'Demo lifecycle recorded' : 'Fast-tracking adoption'}</p><p className="mt-1 text-xs text-muted">{run.blocker ?? run.step}</p></div>{run.status === 'COMPLETED' && w.o.commissioningEvidence && <ButtonLink size="sm" to={`${w.base}/monitor?snapshot=${encodeURIComponent(w.snapshotId)}`}>Energy Monitor</ButtonLink>}</div>
    {run.operationalNotice && <p role="status" className="mt-2 text-xs text-warning">{run.operationalNotice}</p>}
    {run.status === 'BLOCKED' && run.blocker?.startsWith('Exact saved financial inputs are missing') && <div className="mt-3 flex flex-wrap items-center gap-3"><ButtonLink size="sm" to={`${w.base}/studio?snapshot=${encodeURIComponent(w.snapshotId)}`}>Energy Studio</ButtonLink><p className="text-xs text-muted">Restore this saved version to a draft, wait for evaluation, save a new version and request internal approval.</p></div>}
    {run.status === 'RUNNING' && <progress aria-label="Completed fast-track operations" value={run.completed.length} max={w.o.adoptionContext?.pathway === 'PROCUREMENT' ? 6 : run.includeOperationalMonitoring ? 10 : 9} className="mt-3 h-1.5 w-full accent-accent-strong" />}
    {run.status !== 'RUNNING' && <div className="mt-3 border-t border-border pt-3"><div className="flex flex-wrap items-center justify-between gap-3"><div role="group" aria-label="Report readiness summary" className="flex flex-wrap gap-4 text-xs"><span className="text-success">Ready: <strong>{summary.ready}</strong></span><span className="text-warning">Pending: <strong>{summary.pending}</strong></span><span className="text-muted">Not applicable: <strong>{summary.notApplicable}</strong></span></div><ButtonLink size="sm" to={`${w.base}/reports?snapshot=${encodeURIComponent(w.snapshotId)}`}>Report Centre</ButtonLink></div><details className="mt-3 text-xs text-muted"><summary className="cursor-pointer font-medium">All eight reports</summary><ul className="mt-2 grid gap-2 sm:grid-cols-2">{summary.reports.map((report) => <li key={report.id} className="flex items-center gap-2"><ReportAvailabilityIcon state={report.state} /><span>{report.title} · {report.state}</span></li>)}</ul></details></div>}
    {!!w.o.demoBusinessRecords?.length && <details className="mt-3 text-xs text-muted"><summary className="cursor-pointer font-medium">Simulated completion records ({w.o.demoBusinessRecords.length})</summary><ul className="mt-2 grid gap-2 sm:grid-cols-2">{w.o.demoBusinessRecords.map((record) => <li key={record.id}>{record.operation.replaceAll('_', ' ').toLowerCase()} · {record.simulated ? 'simulated' : ''}</li>)}</ul></details>}
  </section>;
}
